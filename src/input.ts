import type { InputAxis } from "./types";

export class InputController {
  private readonly pressed = new Set<string>();
  private pointerTargetY: number | null = null;
  private readonly canvas: HTMLCanvasElement;
  private readonly logicalHeight: number;
  private readonly onPrimaryAction: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    logicalHeight: number,
    onPrimaryAction: () => void
  ) {
    this.canvas = canvas;
    this.logicalHeight = logicalHeight;
    this.onPrimaryAction = onPrimaryAction;
    this.attach();
  }

  private attach(): void {
    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      if ((e.code === "Space" || e.code === "KeyP") && !e.repeat) {
        this.onPrimaryAction();
        return;
      }
      if (e.code === "KeyW" || e.code === "KeyS") {
        this.pointerTargetY = null;
      }
      this.pressed.add(e.code);
    });

    window.addEventListener("keyup", (e) => {
      this.pressed.delete(e.code);
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      this.updatePointer(e);
      this.onPrimaryActionIfServing();
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (e.buttons > 0 || e.pointerType === "touch") {
        this.updatePointer(e);
      }
    });

    this.canvas.addEventListener("pointerup", () => {
      this.pointerTargetY = null;
    });
  }

  private onPrimaryActionCallbackGuard: (() => boolean) | null = null;

  public setServeCheck(isServing: () => boolean): void {
    this.onPrimaryActionCallbackGuard = isServing;
  }

  private onPrimaryActionIfServing(): void {
    if (this.onPrimaryActionCallbackGuard && this.onPrimaryActionCallbackGuard()) {
      this.onPrimaryAction();
    }
  }

  private updatePointer(e: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.height <= 0) return;
    const normY = (e.clientY - rect.top) / rect.height;
    this.pointerTargetY = normY * this.logicalHeight;
  }

  public readAxes(): InputAxis {
    let leftAxis = 0;
    if (this.pressed.has("KeyW")) leftAxis -= 1;
    if (this.pressed.has("KeyS")) leftAxis += 1;

    let rightAxis = 0;
    if (this.pressed.has("ArrowUp")) rightAxis -= 1;
    if (this.pressed.has("ArrowDown")) rightAxis += 1;

    return {
      leftAxis,
      rightAxis,
      leftTargetY: this.pointerTargetY,
    };
  }
}
