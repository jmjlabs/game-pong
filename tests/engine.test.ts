import { describe, expect, test } from "bun:test";
import { PongEngine } from "../src/engine";

describe("PongEngine Match Lifecycle", () => {
  test("enforces win-by-two deuce rule before transitioning to GAME_OVER", () => {
    const engine = new PongEngine({
      winningScore: 2,
      winByTwo: true,
      initialBallSpeed: 900,
    });

    const neutralInput = { leftAxis: 0, rightAxis: 0, leftTargetY: null };

    // Simulate until a player wins by 2 points at >= 2
    let safetySteps = 0;
    while (engine.getSnapshot().status !== "GAME_OVER" && safetySteps < 20000) {
      if (engine.getSnapshot().status === "SERVE") {
        engine.launchOrTogglePause();
      }
      // Move left paddle completely out of the way so right scores reliably, or vice versa
      engine.stepFixedTick(1 / 120, { leftAxis: -1, rightAxis: -1, leftTargetY: null });
      safetySteps++;
    }

    const snap = engine.getSnapshot();
    expect(snap.status).toBe("GAME_OVER");
    expect(snap.winner).not.toBeNull();
    expect(Math.abs(snap.scoreLeft - snap.scoreRight)).toBeGreaterThanOrEqual(2);
    expect(Math.max(snap.scoreLeft, snap.scoreRight)).toBeGreaterThanOrEqual(2);

    // Pausing/Advancing while GAME_OVER leaves state stable
    engine.advanceFrame(0.05, neutralInput);
    expect(engine.getSnapshot().status).toBe("GAME_OVER");
  });

  test("fixed-timestep accumulator produces deterministic state regardless of frame chunking", () => {
    const engine60Hz = new PongEngine();
    const engine240Hz = new PongEngine();
    const input = { leftAxis: 0.5, rightAxis: -0.5, leftTargetY: null };

    engine60Hz.setMode("versus");
    engine240Hz.setMode("versus");
    engine60Hz.launchOrTogglePause();
    engine240Hz.launchOrTogglePause();

    // Advance 1.0 second total via 60 steps of 1/60 vs 240 steps of 1/240
    for (let i = 0; i < 60; i++) {
      engine60Hz.advanceFrame(1 / 60, input);
    }
    for (let i = 0; i < 240; i++) {
      engine240Hz.advanceFrame(1 / 240, input);
    }

    const s1 = engine60Hz.getSnapshot();
    const s2 = engine240Hz.getSnapshot();
    expect(s1.ball.x).toBeCloseTo(s2.ball.x, 5);
    expect(s1.ball.y).toBeCloseTo(s2.ball.y, 5);
    expect(s1.leftPaddle.y).toBeCloseTo(s2.leftPaddle.y, 5);
  });
});
