import { computeAiAxis } from "./ai";
import { DEFAULT_PONG_CONFIG, stepBallPhysics, updatePaddle } from "./physics";
import type {
  Ball,
  Difficulty,
  GameMode,
  InputAxis,
  MatchStatus,
  Paddle,
  PhysicsEvent,
  PlayerSide,
  PongConfig,
  PongSnapshot,
  Vector2D,
} from "./types";

const MAX_TRAIL_LENGTH = 10;

export class PongEngine {
  private readonly config: PongConfig;
  private mode: GameMode = "single";
  private difficulty: Difficulty = "veteran";
  private status: MatchStatus = "SERVE";
  private accumulator = 0;

  private leftPaddle: Paddle;
  private rightPaddle: Paddle;
  private ball: Ball;
  private trail: Vector2D[] = [];

  private scoreLeft = 0;
  private scoreRight = 0;
  private servingSide: PlayerSide = "left";
  private winner: PlayerSide | null = null;
  private rallyHits = 0;
  private serveAngleSeed = 0;

  private readonly eventListeners: Array<(event: PhysicsEvent) => void> = [];

  constructor(overrides: Partial<PongConfig> = {}) {
    this.config = { ...DEFAULT_PONG_CONFIG, ...overrides };
    this.leftPaddle = this.createPaddle("left");
    this.rightPaddle = this.createPaddle("right");
    this.ball = this.createCenteredBall("left");
  }

  public onPhysicsEvent(listener: (event: PhysicsEvent) => void): void {
    this.eventListeners.push(listener);
  }

  public getConfig(): Readonly<PongConfig> {
    return this.config;
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.resetMatch();
  }

  public setDifficulty(difficulty: Difficulty): void {
    this.difficulty = difficulty;
  }

  public resetMatch(): void {
    this.scoreLeft = 0;
    this.scoreRight = 0;
    this.winner = null;
    this.servingSide = "left";
    this.accumulator = 0;
    this.rallyHits = 0;
    this.leftPaddle = this.createPaddle("left");
    this.rightPaddle = this.createPaddle("right");
    this.ball = this.createCenteredBall(this.servingSide);
    this.trail = [];
    this.status = "SERVE";
  }

  public launchOrTogglePause(): void {
    if (this.status === "SERVE") {
      this.status = "PLAYING";
      return;
    }
    if (this.status === "PLAYING") {
      this.status = "PAUSED";
      return;
    }
    if (this.status === "PAUSED") {
      this.status = "PLAYING";
      return;
    }
    if (this.status === "GAME_OVER") {
      this.resetMatch();
      this.status = "PLAYING";
    }
  }

  /**
   * Advances simulation using a fixed-timestep accumulator so game speed and
   * collision geometry are identical across 60Hz, 120Hz, and 240Hz displays.
   */
  public advanceFrame(elapsedSeconds: number, input: InputAxis): number {
    const clampedElapsed = Math.min(Math.max(0, elapsedSeconds), 0.1);
    if (this.status === "PAUSED" || this.status === "GAME_OVER") {
      return 0;
    }

    this.accumulator += clampedElapsed;
    const dt = this.config.fixedDt;

    while (this.accumulator >= dt) {
      this.stepFixedTick(dt, input);
      this.accumulator -= dt;
      if (this.status !== "PLAYING" && this.status !== "SERVE") {
        this.accumulator = 0;
        break;
      }
    }

    return this.accumulator / dt;
  }

  public stepFixedTick(dt: number, input: InputAxis): void {
    updatePaddle(
      this.leftPaddle,
      input.leftAxis,
      input.leftTargetY,
      dt,
      this.config.arenaHeight
    );

    const rightAxis =
      this.mode === "single"
        ? computeAiAxis(this.ball, this.rightPaddle, this.config, this.difficulty)
        : input.rightAxis;

    updatePaddle(this.rightPaddle, rightAxis, null, dt, this.config.arenaHeight);

    if (this.status !== "PLAYING") {
      return;
    }

    this.trail.push({ x: this.ball.x, y: this.ball.y });
    if (this.trail.length > MAX_TRAIL_LENGTH) {
      this.trail.shift();
    }

    const events = stepBallPhysics(
      this.ball,
      this.leftPaddle,
      this.rightPaddle,
      this.config,
      dt
    );

    for (const ev of events) {
      for (const listener of this.eventListeners) {
        listener(ev);
      }

      if (ev.type === "PADDLE_HIT") {
        this.rallyHits += 1;
      } else if (ev.type === "SCORE") {
        this.handlePointScored(ev.scorer);
        break;
      }
    }
  }

  private handlePointScored(scorer: PlayerSide): void {
    if (scorer === "left") {
      this.scoreLeft += 1;
    } else {
      this.scoreRight += 1;
    }

    this.rallyHits = 0;
    this.trail = [];

    if (this.checkVictory()) {
      this.status = "GAME_OVER";
      return;
    }

    const totalPoints = this.scoreLeft + this.scoreRight;
    this.servingSide = Math.floor(totalPoints / 2) % 2 === 0 ? "left" : "right";
    this.ball = this.createCenteredBall(this.servingSide);
    this.status = "SERVE";
  }

  private checkVictory(): boolean {
    const target = this.config.winningScore;
    const margin = this.config.winByTwo ? 2 : 1;

    if (this.scoreLeft >= target && this.scoreLeft - this.scoreRight >= margin) {
      this.winner = "left";
      return true;
    }
    if (this.scoreRight >= target && this.scoreRight - this.scoreLeft >= margin) {
      this.winner = "right";
      return true;
    }
    return false;
  }

  private createPaddle(side: PlayerSide): Paddle {
    const x =
      side === "left"
        ? this.config.paddleMargin
        : this.config.arenaWidth - this.config.paddleMargin - this.config.paddleWidth;
    const y = (this.config.arenaHeight - this.config.paddleHeight) / 2;
    return {
      x,
      y,
      width: this.config.paddleWidth,
      height: this.config.paddleHeight,
      vy: 0,
      speed: this.config.paddleSpeed,
    };
  }

  private createCenteredBall(serveToward: PlayerSide): Ball {
    const cx = this.config.arenaWidth / 2;
    const cy = this.config.arenaHeight / 2;
    // Deterministic alternating serve angles avoid monotone horizontal stalemates
    const angleCycle = [-0.28, 0.24, -0.16, 0.31, 0.14, -0.22];
    const angle = angleCycle[this.serveAngleSeed % angleCycle.length] ?? 0.2;
    this.serveAngleSeed += 1;

    const dir = serveToward === "left" ? -1 : 1;
    const speed = this.config.initialBallSpeed;

    return {
      x: cx,
      y: cy,
      prevX: cx,
      prevY: cy,
      vx: dir * speed * Math.cos(angle),
      vy: speed * Math.sin(angle),
      radius: this.config.ballRadius,
      speed,
    };
  }

  public getSnapshot(): PongSnapshot {
    return {
      status: this.status,
      mode: this.mode,
      difficulty: this.difficulty,
      leftPaddle: { ...this.leftPaddle },
      rightPaddle: { ...this.rightPaddle },
      ball: { ...this.ball },
      trail: [...this.trail],
      scoreLeft: this.scoreLeft,
      scoreRight: this.scoreRight,
      servingSide: this.servingSide,
      winner: this.winner,
      rallyHits: this.rallyHits,
    };
  }
}
