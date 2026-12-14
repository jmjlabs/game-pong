import type { Ball, Paddle, PhysicsEvent, PlayerSide, PongConfig } from "./types";

export const DEFAULT_PONG_CONFIG: PongConfig = {
  arenaWidth: 960,
  arenaHeight: 560,
  paddleWidth: 14,
  paddleHeight: 92,
  paddleMargin: 28,
  paddleSpeed: 540,
  ballRadius: 8,
  initialBallSpeed: 460,
  maxBallSpeed: 980,
  speedIncrement: 28,
  maxBounceAngleRad: (58 * Math.PI) / 180,
  winningScore: 11,
  winByTwo: true,
  fixedDt: 1 / 120,
};

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function updatePaddle(
  paddle: Paddle,
  axis: number,
  targetY: number | null,
  dt: number,
  arenaHeight: number
): void {
  const prevY = paddle.y;

  if (targetY !== null) {
    const desiredTop = targetY - paddle.height / 2;
    const diff = desiredTop - paddle.y;
    const maxStep = paddle.speed * 1.45 * dt;
    paddle.y += clamp(diff, -maxStep, maxStep);
  } else {
    paddle.y += clamp(axis, -1, 1) * paddle.speed * dt;
  }

  paddle.y = clamp(paddle.y, 0, arenaHeight - paddle.height);
  paddle.vy = dt > 0 ? (paddle.y - prevY) / dt : 0;
}

/**
 * Advances ball using sub-stepped swept integration to guarantee zero tunneling
 * even when ball velocity exceeds paddle width per frame.
 */
export function stepBallPhysics(
  ball: Ball,
  leftPaddle: Paddle,
  rightPaddle: Paddle,
  config: PongConfig,
  dt: number
): PhysicsEvent[] {
  const events: PhysicsEvent[] = [];
  ball.prevX = ball.x;
  ball.prevY = ball.y;

  const totalDisplacement = Math.hypot(ball.vx * dt, ball.vy * dt);
  const maxStepDistance = Math.max(2, Math.min(config.ballRadius, config.paddleWidth * 0.5));
  const subSteps = Math.max(1, Math.ceil(totalDisplacement / maxStepDistance));
  const subDt = dt / subSteps;

  for (let i = 0; i < subSteps; i++) {
    ball.x += ball.vx * subDt;
    ball.y += ball.vy * subDt;

    // Top and bottom boundary reflection
    if (ball.y - ball.radius <= 0 && ball.vy < 0) {
      ball.y = ball.radius;
      ball.vy = -ball.vy;
      events.push({ type: "WALL_HIT" });
    } else if (ball.y + ball.radius >= config.arenaHeight && ball.vy > 0) {
      ball.y = config.arenaHeight - ball.radius;
      ball.vy = -ball.vy;
      events.push({ type: "WALL_HIT" });
    }

    // Left paddle collision
    if (ball.vx < 0 && intersectsPaddle(ball, leftPaddle)) {
      const event = deflectFromPaddle(ball, leftPaddle, "left", config);
      events.push(event);
      continue;
    }

    // Right paddle collision
    if (ball.vx > 0 && intersectsPaddle(ball, rightPaddle)) {
      const event = deflectFromPaddle(ball, rightPaddle, "right", config);
      events.push(event);
      continue;
    }

    // Scoring plane checks
    if (ball.x + ball.radius < 0) {
      events.push({ type: "SCORE", scorer: "right" });
      break;
    }
    if (ball.x - ball.radius > config.arenaWidth) {
      events.push({ type: "SCORE", scorer: "left" });
      break;
    }
  }

  return events;
}

export function intersectsPaddle(ball: Ball, paddle: Paddle): boolean {
  const closestX = clamp(ball.x, paddle.x, paddle.x + paddle.width);
  const closestY = clamp(ball.y, paddle.y, paddle.y + paddle.height);
  const dx = ball.x - closestX;
  const dy = ball.y - closestY;
  return dx * dx + dy * dy <= ball.radius * ball.radius;
}

function deflectFromPaddle(
  ball: Ball,
  paddle: Paddle,
  side: PlayerSide,
  config: PongConfig
): PhysicsEvent {
  const paddleCenterY = paddle.y + paddle.height / 2;
  const relativeY = ball.y - paddleCenterY;
  const normalizedOffset = clamp(relativeY / (paddle.height / 2), -1, 1);

  // Subtle paddle momentum transfer adds tactical control without breaking angle bounds
  const spinBias = clamp(paddle.vy / (config.paddleSpeed * 3), -0.18, 0.18);
  const bounceAngle = clamp(
    normalizedOffset * config.maxBounceAngleRad + spinBias,
    -config.maxBounceAngleRad,
    config.maxBounceAngleRad
  );

  ball.speed = Math.min(config.maxBallSpeed, ball.speed + config.speedIncrement);
  const horizontalDir = side === "left" ? 1 : -1;

  ball.vx = horizontalDir * ball.speed * Math.cos(bounceAngle);
  ball.vy = ball.speed * Math.sin(bounceAngle);

  if (side === "left") {
    ball.x = paddle.x + paddle.width + ball.radius + 0.5;
  } else {
    ball.x = paddle.x - ball.radius - 0.5;
  }

  return {
    type: "PADDLE_HIT",
    side,
    normalizedOffset,
  };
}
