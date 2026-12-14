# game-pong

Deterministic fixed-timestep HTML5 Canvas arcade table-tennis engine written in strict TypeScript, featuring sub-stepped anti-tunneling collision physics, closed-form trajectory AI, temporal render interpolation, and procedural Web Audio synthesis.

Live Demo: https://jmjlabs.github.io/game-pong/

---

## Architecture & Data Flow

```text
+------------------------+                      +-------------------------------+
|  PongInputController   |                      |        Trajectory AI          |
| (W/S, Arrows, Pointer) |                      | (Triangle-Wave Fold + Deadzone)
+-----------+------------+                      +---------------+---------------+
            |                                                   |
            +-------------------------+-------------------------+
                                      |
                                      v
+-------------------------------------------------------------------------------+
|                     PongEngine (120 Hz Fixed Accumulator)                     |
|  [FSM: READY -> SERVE -> RALLY <-> PAUSED -> MATCH_OVER]                      |
|  - Clamps frame dt <= 100 ms; steps fixed dt = 1/120s                         |
|  - Sub-steps physics to prevent high-velocity paddle tunneling                |
|  - Manages 2-point serve rotation & win-by-two deuce scoring                  |
+-------------------+---------------------------------------+-------------------+
                    |                                       |
                    v                                       v
     +------------------------------+       +-------------------------------+
     |       PongPhysics Core       |       |     PongRenderer (Canvas 2D)  |
     | - Circle-to-AABB deflection  |       | - HiDPI devicePixelRatio scale|
     | - Spin-weighted bounce angle |       | - Temporal lerp (alpha)       |
     +------------------------------+       +-------------------------------+
```

---

## Module Responsibilities

| Module | Path | Responsibility |
| --- | --- | --- |
| Types & Contracts | `src/types.ts` | Immutable snapshot interfaces, physics event discriminated unions, and engine configuration parameters. |
| Physics Core | `src/physics.ts` | Sub-stepped ball kinematics, circle-to-AABB paddle intersection, spin-weighted deflection math, and boundary reflection. |
| Trajectory AI | `src/ai.ts` | Closed-form wall-reflection intercept calculation using triangle-wave coordinate folding with deadzone stabilization. |
| Simulation Engine | `src/engine.ts` | 120 Hz fixed-timestep accumulator, match finite-state machine, table-tennis 2-point serve rotation, and win-by-two scoring. |
| Canvas Renderer | `src/renderer.ts` | `devicePixelRatio`-aware 2D Canvas rendering with temporal interpolation (`alpha`) and editorial `#111312` / `#FAF9F6` palette. |
| Input Controller | `src/input.ts` | Simultaneous `W`/`S`, `ArrowUp`/`ArrowDown`, and unified touch/mouse pointer tracking normalized to logical arena coordinates. |
| Audio Synthesizer | `src/audio.ts` | Asset-free procedural Web Audio oscillator cues for paddle deflections, wall impacts, and point transitions. |

---

## Design Decisions & Trade-offs

- **120 Hz Fixed-Timestep Accumulator vs. Variable `dt` Integration:**
  - **Decision:** Decouple simulation ticks (`dt = 1 / 120s`) from `requestAnimationFrame` cadence and pass residual `alpha` to the renderer.
  - **Trade-off:** Requires maintaining `prevX` / `prevY` state for visual interpolation, but guarantees identical collision geometry and speed curves across 60 Hz laptops and 240 Hz monitors.
- **Closed-Form Triangle-Wave Folding vs. Iterative Raycasting for AI:**
  - **Decision:** Solve multi-bounce ball-wall reflections analytically in $O(1)$ arithmetic rather than simulating lookahead ticks per frame.
  - **Trade-off:** Assumes constant ball velocity until paddle arrival, which is exact in frictionless table-tennis space and keeps AI CPU cost negligible.
- **Adaptive Sub-Stepping vs. Continuous Swept Minkowski Raycasts:**
  - **Decision:** Partition high-velocity ticks into spatial sub-steps bounded by $\min(r_{\text{ball}}, 0.5 \cdot w_{\text{paddle}})$.
  - **Trade-off:** Performs 2–3 lightweight AABB checks at peak rally speeds (`980 px/s`), eliminating thin-paddle tunneling with simpler, easily verifiable code paths.

---

## Time & Space Complexity

| Operation | Time Complexity | Space Complexity | Notes |
| --- | --- | --- | --- |
| Fixed Physics Tick | $O(k)$ | $O(1)$ | $k = \lceil \frac{\Vert\mathbf{v}\Vert \cdot \Delta t}{\min(r, w/2)} \rceil \le 3$ sub-steps at max velocity. |
| AI Trajectory Prediction | $O(1)$ | $O(1)$ | Closed-form modular folding over effective arena height. |
| Motion Trail Buffer | $O(T)$ | $O(T)$ | Bounded ring/FIFO slice of $T = 10$ recent coordinates. |
| Frame Render Pass | $O(T)$ | $O(1)$ | Immediate-mode Canvas 2D draw calls with zero per-frame DOM mutations. |

---

## Edge Cases Handled

- **High-Velocity Paddle Tunneling:** Sub-stepped integration prevents the ball from skipping across the 14 px paddle thickness when speed ramps toward `980 px/s`.
- **Background Tab `requestAnimationFrame` Spikes:** Frame delta time is clamped to `100 ms` maximum so returning from an inactive browser tab never triggers a spiral-of-death physics burst.
- **Paddle Corner Grazing & Double-Hit Rebound:** Post-deflection positional ejection (`paddle.x + paddle.width + radius + 0.5`) ensures the ball exits the paddle hitbox immediately and cannot re-collide on the next sub-step.
- **AI Micro-Oscillation Jitter:** Configurable proportional gain paired with a deadzone threshold keeps the AI paddle stationary once aligned with the predicted intercept.
- **Deuce / Win-by-Two Scoring:** Match continues seamlessly past 11 points (`10–10`, `11–11`, etc.) until a contestant secures a clear 2-point lead.
- **Headless / Restricted Audio Environments:** Web Audio initialization is lazily deferred to user interaction and safely no-ops during `bun test` or muted sessions.

---

## Usage & Verification Commands

```bash
# Install dependencies
bun install

# Typecheck strict TypeScript (zero emit)
make lint

# Run unit & integration test suite
make test

# Build production static bundle into ./dist
make build

# Preview production bundle locally
make serve
```

---

## Key Engineering Learnings

- **Temporal Interpolation Eliminates Micro-Stutter:** Running a 120 Hz simulation on a 144 Hz display produces beat-frequency stutter unless the ball's rendered coordinates linearly interpolate between `prev` and `current` using the accumulator remainder.
- **Paddle Velocity Transfer Adds Expressive Skill Ceiling:** Mixing a bounded fraction (`±0.18 rad`) of vertical paddle velocity into the position-based bounce angle allows skilled players to "cut" shots past an opponent without creating unreturnable vertical trajectories.
- **Deterministic Serve Angle Cycling:** Purely horizontal serves allow stationary stalemates; cycling deterministic non-zero serve angles forces immediate lateral engagement while keeping automated integration tests reproducible.

---

## License

MIT License © 2026 Jinto Josan / jmjlabs
