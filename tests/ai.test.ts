import { describe, expect, test } from "bun:test";
import { computeAiAxis, predictInterceptY } from "../src/ai";
import { DEFAULT_PONG_CONFIG } from "../src/physics";
import type { Ball, Paddle } from "../src/types";

describe("Predictive Trajectory AI", () => {
  test("computes exact straight-line intercept without wall bounce", () => {
    const ball: Ball = {
      x: 400,
      y: 200,
      prevX: 400,
      prevY: 200,
      vx: 500,
      vy: 100,
      radius: 8,
      speed: 510,
    };
    // 500px horizontal distance -> 1.0s travel -> y = 200 + 100 = 300
    const y = predictInterceptY(ball, 900, 560);
    expect(y).toBeCloseTo(300, 4);
  });

  test("accurately folds trajectory across top/bottom wall reflections", () => {
    const ball: Ball = {
      x: 400,
      y: 500,
      prevX: 400,
      prevY: 500,
      vx: 500,
      vy: 200,
      radius: 10,
      speed: 538,
    };
    // arenaHeight = 560, radius = 10 -> bottom bounce plane at y = 550
    // distance to targetX=900 is 500px -> t=1.0s -> +200px vertical travel:
    // +50px hits y=550, remaining 150px reflects upward -> y = 550 - 150 = 400
    const y = predictInterceptY(ball, 900, 560);
    expect(y).toBeCloseTo(400, 4);
  });

  test("returns zero axis inside deadzone to eliminate paddle jitter", () => {
    const ball: Ball = {
      x: 700,
      y: 280,
      prevX: 700,
      prevY: 280,
      vx: 400,
      vy: 0,
      radius: 8,
      speed: 400,
    };
    const paddle: Paddle = {
      x: 918,
      y: 280 - 46 + 2, // within 2px of exact center
      width: 14,
      height: 92,
      vy: 0,
      speed: 540,
    };

    const axis = computeAiAxis(ball, paddle, DEFAULT_PONG_CONFIG, "veteran");
    expect(axis).toBe(0);
  });
});
