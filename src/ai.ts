import { clamp } from "./physics";
import type { Ball, Difficulty, Paddle, PongConfig } from "./types";

interface DifficultyProfile {
  speedMultiplier: number;
  deadzonePx: number;
  predictionHorizonFactor: number;
  returnCenterSpeed: number;
}

const PROFILES: Record<Difficulty, DifficultyProfile> = {
  standard: {
    speedMultiplier: 0.68,
    deadzonePx: 18,
    predictionHorizonFactor: 0.55,
    returnCenterSpeed: 0.35,
  },
  veteran: {
    speedMultiplier: 0.88,
    deadzonePx: 10,
    predictionHorizonFactor: 0.85,
    returnCenterSpeed: 0.5,
  },
  architect: {
    speedMultiplier: 1.04,
    deadzonePx: 5,
    predictionHorizonFactor: 1.0,
    returnCenterSpeed: 0.7,
  },
};

/**
 * Analytically solves the exact Y coordinate where the ball will cross `targetX`,
 * accounting for arbitrary top/bottom wall reflections via triangle-wave folding.
 */
export function predictInterceptY(
  ball: Readonly<Ball>,
  targetX: number,
  arenaHeight: number
): number {
  if (ball.vx <= 0 || targetX <= ball.x) {
    return arenaHeight / 2;
  }

  const timeToIntercept = (targetX - ball.x) / ball.vx;
  const effectiveHeight = arenaHeight - 2 * ball.radius;
  if (effectiveHeight <= 0) {
    return arenaHeight / 2;
  }

  const rawY = ball.y - ball.radius + ball.vy * timeToIntercept;
  const period = 2 * effectiveHeight;
  const wrapped = ((rawY % period) + period) % period;
  const folded = wrapped <= effectiveHeight ? wrapped : period - wrapped;

  return folded + ball.radius;
}

/**
 * Computes normalized vertical axis [-1, 1] for the right-side AI paddle.
 */
export function computeAiAxis(
  ball: Readonly<Ball>,
  aiPaddle: Readonly<Paddle>,
  config: PongConfig,
  difficulty: Difficulty
): number {
  const profile = PROFILES[difficulty];
  const paddleCenterY = aiPaddle.y + aiPaddle.height / 2;
  const arenaCenterY = config.arenaHeight / 2;

  let desiredY: number;

  if (ball.vx > 0) {
    const exactY = predictInterceptY(ball, aiPaddle.x - ball.radius, config.arenaHeight);
    // Blend between direct ball tracking and full wall-reflection prediction by tier
    desiredY =
      ball.y * (1 - profile.predictionHorizonFactor) +
      exactY * profile.predictionHorizonFactor;
  } else {
    // Drift back toward neutral center guard stance while ball travels away
    const diffToCenter = arenaCenterY - paddleCenterY;
    if (Math.abs(diffToCenter) <= profile.deadzonePx * 1.5) {
      return 0;
    }
    return clamp(diffToCenter / 60, -1, 1) * profile.returnCenterSpeed;
  }

  const delta = desiredY - paddleCenterY;
  if (Math.abs(delta) <= profile.deadzonePx) {
    return 0;
  }

  const proportionalGain = clamp(delta / (aiPaddle.height * 0.35), -1, 1);
  return proportionalGain * profile.speedMultiplier;
}
