import { SoundSynthesizer } from "./audio";
import { PongEngine } from "./engine";
import { InputController } from "./input";
import { CanvasRenderer } from "./renderer";
import type { Difficulty, GameMode } from "./types";

function bootstrap(): void {
  const canvas = document.getElementById("pong-canvas") as HTMLCanvasElement | null;
  const modeSelect = document.getElementById("mode-select") as HTMLSelectElement | null;
  const difficultySelect = document.getElementById(
    "difficulty-select"
  ) as HTMLSelectElement | null;
  const difficultyWrap = document.getElementById("difficulty-wrap");
  const soundBtn = document.getElementById("sound-btn") as HTMLButtonElement | null;
  const resetBtn = document.getElementById("reset-btn") as HTMLButtonElement | null;
  const telemetry = document.getElementById("telemetry");

  if (!canvas) {
    throw new Error("Missing #pong-canvas element");
  }

  const engine = new PongEngine();
  const audio = new SoundSynthesizer();
  const renderer = new CanvasRenderer(canvas, engine.getConfig());
  const input = new InputController(
    canvas,
    engine.getConfig().arenaHeight,
    () => engine.launchOrTogglePause()
  );

  input.setServeCheck(() => {
    const status = engine.getSnapshot().status;
    return status === "SERVE" || status === "GAME_OVER";
  });

  engine.onPhysicsEvent((event) => {
    if (event.type === "PADDLE_HIT") {
      audio.playPaddleHit(event.normalizedOffset);
    } else if (event.type === "WALL_HIT") {
      audio.playWallHit();
    } else if (event.type === "SCORE") {
      audio.playScore();
    }
  });

  modeSelect?.addEventListener("change", () => {
    const mode = modeSelect.value as GameMode;
    engine.setMode(mode);
    if (difficultyWrap) {
      difficultyWrap.style.display = mode === "single" ? "flex" : "none";
    }
  });

  difficultySelect?.addEventListener("change", () => {
    engine.setDifficulty(difficultySelect.value as Difficulty);
  });

  soundBtn?.addEventListener("click", () => {
    const active = audio.toggle();
    soundBtn.textContent = `Audio: ${active ? "On" : "Off"}`;
  });

  resetBtn?.addEventListener("click", () => {
    engine.resetMatch();
  });

  let lastTimestamp = performance.now();

  const frame = (now: number): void => {
    const elapsedSec = (now - lastTimestamp) / 1000;
    lastTimestamp = now;

    const alpha = engine.advanceFrame(elapsedSec, input.readAxes());
    const snap = engine.getSnapshot();
    renderer.render(snap, alpha);

    if (telemetry) {
      const speedKmh = Math.round(snap.ball.speed);
      telemetry.textContent = `120 Hz Physics | Ball: ${speedKmh} px/s | Rally: ${snap.rallyHits}`;
    }

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  bootstrap();
}
