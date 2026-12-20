import type { InputState } from "../game/state";

const LEFT = new Set(["ArrowLeft", "KeyA"]);
const RIGHT = new Set(["ArrowRight", "KeyD"]);
const UP = new Set(["ArrowUp", "KeyW"]);
const DOWN = new Set(["ArrowDown", "KeyS"]);
const INTERACT = new Set(["KeyE", "Space"]);

/** Teclado: estado de teclas mantenidas + flanco de la tecla de acción. */
export class Keyboard {
  private readonly held = new Set<string>();
  private interactQueued = false;
  private readonly pressedOnce = new Set<string>();

  constructor(private readonly target: Window) {
    target.addEventListener("keydown", this.onDown);
    target.addEventListener("keyup", this.onUp);
    target.addEventListener("blur", this.onBlur);
  }

  private readonly onDown = (event: KeyboardEvent): void => {
    if (!event.repeat) {
      if (INTERACT.has(event.code)) this.interactQueued = true;
      this.pressedOnce.add(event.code);
    }
    this.held.add(event.code);
    if (event.code === "Space" || event.code.startsWith("Arrow")) event.preventDefault();
  };

  private readonly onUp = (event: KeyboardEvent): void => {
    this.held.delete(event.code);
  };

  private readonly onBlur = (): void => {
    this.held.clear();
  };

  private any(codes: Set<string>): boolean {
    for (const code of codes) if (this.held.has(code)) return true;
    return false;
  }

  /** Lee la entrada del paso actual y consume el flanco de acción. */
  read(): InputState {
    const input: InputState = {
      left: this.any(LEFT),
      right: this.any(RIGHT),
      up: this.any(UP),
      down: this.any(DOWN),
      interact: this.interactQueued,
    };
    this.interactQueued = false;
    return input;
  }

  /** ¿Se apretó esta tecla desde la última consulta? (para menús) */
  consumePress(code: string): boolean {
    const had = this.pressedOnce.has(code);
    this.pressedOnce.delete(code);
    return had;
  }

  clearPresses(): void {
    this.pressedOnce.clear();
    this.interactQueued = false;
  }

  dispose(): void {
    this.target.removeEventListener("keydown", this.onDown);
    this.target.removeEventListener("keyup", this.onUp);
    this.target.removeEventListener("blur", this.onBlur);
  }
}
