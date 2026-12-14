import { describe, expect, test } from "bun:test";
import { DEFAULT_PONG_CONFIG, stepBallPhysics, updatePaddle } from "../src/physics";
import type { Ball, Paddle } from "../src/types";

function makePaddle(x: number, y: number): Paddle {
  return {
    x,
    y,
    width: DEFAULT_PONG_CONFIG.paddleWidth,
    height: DEFAULT_PONG_CONFIG.paddleHeight,
    vy: 0,
    speed: DEFAULT_PONG_CONFIG.paddleSpeed,
  };
}

describe("Pong Physics Engine", () => {
  test("reflects cleanly off top and bottom arena walls", () => {
    const left = makePaddle(28, 220);
    const right = makePaddle(918, 220);
    const ball: Ball = {
      x: 400,
      y: 4,
      prevX: 400,
      prevY: 10,
      vx: 250,
      vy: -300,
      radius: 8,
      speed: 390,
    };

    const events = stepBallPhysics(ball, left, right, DEFAULT_PONG_CONFIG, 1 / 60);
    expect(events.some((e) => e.type === "WALL_HIT")).toBe(true);
    expect(ball.vy).toBeGreaterThan(0);
    expect(ball.y).toBeGreaterThanOrEqual(ball.radius);
  });

  test("prevents high-velocity tunneling through thin paddle via sub-stepping", () => {
    const left = makePaddle(28, 200);
    const right = makePaddle(918, 200);
    // Ball moving left at 2400 px/s across a 1/30s frame (80px jump > 14px paddle width)
    const ball: Ball = {
      x: 70,
      y: 240,
      prevX: 70,
      prevY: 240,
      vx: -2400,
      vy: 0,
      radius: 8,
      speed: 2400,
    };

    const events = stepBallPhysics(ball, left, right, DEFAULT_PONG_CONFIG, 1 / 30);
    expect(events.some((e) => e.type === "PADDLE_HIT")).toBe(true);
    expect(ball.vx).toBeGreaterThan(0);
  });

  test("paddle edge hits produce steeper vertical deflection than center hits", () => {
    const left = makePaddle(28, 200);
    const right = makePaddle(918, 200);

    const centerBall: Ball = {
      x: 48,
      y: left.y + left.height / 2,
      prevX: 48,
      prevY: left.y + left.height / 2,
      vx: -500,
      vy: 0,
      radius: 8,
      speed: 500,
    };

    const edgeBall: Ball = {
      x: 48,
      y: left.y + left.height - 2,
      prevX: 48,
      prevY: left.y + left.height - 2,
      vx: -500,
      vy: 0,
      radius: 8,
      speed: 500,
    };

    stepBallPhysics(centerBall, left, right, DEFAULT_PONG_CONFIG, 1 / 60);
    stepBallPhysics(edgeBall, left, right, DEFAULT_PONG_CONFIG, 1 / 60);

    expect(Math.abs(centerBall.vy)).toBeLessThan(5);
    expect(edgeBall.vy).toBeGreaterThan(200);
  });

  test("clamps paddle coordinates within arena bounds", () => {
    const paddle = makePaddle(28, 4);
    updatePaddle(paddle, -1, null, 0.5, DEFAULT_PONG_CONFIG.arenaHeight);
    expect(paddle.y).toBe(0);

    updatePaddle(paddle, 1, null, 5.0, DEFAULT_PONG_CONFIG.arenaHeight);
    expect(paddle.y).toBe(DEFAULT_PONG_CONFIG.arenaHeight - paddle.height);
  });
});
