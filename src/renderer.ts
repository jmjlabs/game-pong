import type { PongConfig, PongSnapshot } from "./types";

const PALETTE = {
  charcoal: "#111312",
  paper: "#FAF9F6",
  emeraldDeep: "#1B634B",
  emeraldBright: "#56C29C",
  gridMuted: "#262A28",
};

export class CanvasRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly config: PongConfig;

  constructor(canvas: HTMLCanvasElement, config: PongConfig) {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Unable to initialize 2D rendering context");
    }
    this.ctx = ctx;
    this.config = config;
    this.configureDpi(canvas);
  }

  private configureDpi(canvas: HTMLCanvasElement): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = this.config.arenaWidth * dpr;
    canvas.height = this.config.arenaHeight * dpr;
    this.ctx.scale(dpr, dpr);
  }

  public render(snapshot: PongSnapshot, alpha: number): void {
    const { ctx, config } = this;
    const w = config.arenaWidth;
    const h = config.arenaHeight;

    // Matte charcoal field
    ctx.fillStyle = PALETTE.charcoal;
    ctx.fillRect(0, 0, w, h);

    // Center net dashed divider
    ctx.strokeStyle = PALETTE.gridMuted;
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 16);
    ctx.lineTo(w / 2, h - 16);
    ctx.stroke();
    ctx.setLineDash([]);

    // Scoreboard typography
    ctx.fillStyle = PALETTE.paper;
    ctx.font = '700 54px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.textAlign = "right";
    ctx.fillText(String(snapshot.scoreLeft), w / 2 - 44, 68);
    ctx.textAlign = "left";
    ctx.fillText(String(snapshot.scoreRight), w / 2 + 44, 68);

    // Player labels
    ctx.fillStyle = PALETTE.emeraldBright;
    ctx.font = '500 12px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.textAlign = "right";
    ctx.fillText("P1", w / 2 - 44, 88);
    ctx.textAlign = "left";
    ctx.fillText(
      snapshot.mode === "single" ? `AI:${snapshot.difficulty.toUpperCase()}` : "P2",
      w / 2 + 44,
      88
    );

    // Motion trail
    for (let i = 0; i < snapshot.trail.length; i++) {
      const pt = snapshot.trail[i];
      if (!pt) continue;
      const ratio = (i + 1) / (snapshot.trail.length + 1);
      ctx.globalAlpha = ratio * 0.28;
      ctx.fillStyle = PALETTE.emeraldBright;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, snapshot.ball.radius * ratio, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Paddles
    ctx.fillStyle = PALETTE.paper;
    ctx.fillRect(
      snapshot.leftPaddle.x,
      snapshot.leftPaddle.y,
      snapshot.leftPaddle.width,
      snapshot.leftPaddle.height
    );

    ctx.fillStyle = snapshot.mode === "single" ? PALETTE.emeraldBright : PALETTE.paper;
    ctx.fillRect(
      snapshot.rightPaddle.x,
      snapshot.rightPaddle.y,
      snapshot.rightPaddle.width,
      snapshot.rightPaddle.height
    );

    // Interpolated ball position
    const interpX =
      snapshot.ball.prevX + (snapshot.ball.x - snapshot.ball.prevX) * alpha;
    const interpY =
      snapshot.ball.prevY + (snapshot.ball.y - snapshot.ball.prevY) * alpha;

    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.arc(interpX, interpY, snapshot.ball.radius, 0, Math.PI * 2);
    ctx.fill();

    // State overlays
    if (snapshot.status !== "PLAYING") {
      this.drawOverlayBanner(snapshot);
    }
  }

  private drawOverlayBanner(snapshot: PongSnapshot): void {
    const { ctx, config } = this;
    const cx = config.arenaWidth / 2;
    const cy = config.arenaHeight / 2 + 78;

    let headline = "";
    let subline = "";

    if (snapshot.status === "SERVE") {
      headline = `SERVE: ${snapshot.servingSide.toUpperCase()}`;
      subline = "Press SPACE or Tap Arena to Launch";
    } else if (snapshot.status === "PAUSED") {
      headline = "MATCH PAUSED";
      subline = "Press SPACE or P to Resume";
    } else if (snapshot.status === "GAME_OVER") {
      const winnerLabel =
        snapshot.winner === "left"
          ? "PLAYER 1 WINS"
          : snapshot.mode === "single"
            ? "AI ARCHITECT WINS"
            : "PLAYER 2 WINS";
      headline = winnerLabel;
      subline = "Press SPACE or Click New Match";
    }

    ctx.fillStyle = PALETTE.charcoal;
    ctx.fillRect(cx - 210, cy - 38, 420, 74);
    ctx.strokeStyle = PALETTE.emeraldBright;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 210, cy - 38, 420, 74);

    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.paper;
    ctx.font = '700 18px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.fillText(headline, cx, cy - 8);

    ctx.fillStyle = PALETTE.emeraldBright;
    ctx.font = '400 13px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.fillText(subline, cx, cy + 18);
  }
}
