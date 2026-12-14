export type GameMode = "single" | "versus";
export type Difficulty = "standard" | "veteran" | "architect";
export type MatchStatus = "SERVE" | "PLAYING" | "PAUSED" | "GAME_OVER";
export type PlayerSide = "left" | "right";

export interface Vector2D {
  x: number;
  y: number;
}

export interface Paddle {
  x: number;
  y: number;
  width: number;
  height: number;
  vy: number;
  speed: number;
}

export interface Ball {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
}

export interface PongConfig {
  arenaWidth: number;
  arenaHeight: number;
  paddleWidth: number;
  paddleHeight: number;
  paddleMargin: number;
  paddleSpeed: number;
  ballRadius: number;
  initialBallSpeed: number;
  maxBallSpeed: number;
  speedIncrement: number;
  maxBounceAngleRad: number;
  winningScore: number;
  winByTwo: boolean;
  fixedDt: number;
}

export interface InputAxis {
  leftAxis: number; // -1..1
  rightAxis: number; // -1..1
  leftTargetY: number | null;
}

export type PhysicsEvent =
  | { type: "WALL_HIT" }
  | { type: "PADDLE_HIT"; side: PlayerSide; normalizedOffset: number }
  | { type: "SCORE"; scorer: PlayerSide };

export interface PongSnapshot {
  status: MatchStatus;
  mode: GameMode;
  difficulty: Difficulty;
  leftPaddle: Readonly<Paddle>;
  rightPaddle: Readonly<Paddle>;
  ball: Readonly<Ball>;
  trail: ReadonlyArray<Vector2D>;
  scoreLeft: number;
  scoreRight: number;
  servingSide: PlayerSide;
  winner: PlayerSide | null;
  rallyHits: number;
}
