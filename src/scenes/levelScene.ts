import { createGameState, NO_INPUT, type GameState, type InputState } from "../game/state";
import { FIXED_DT, stepGame } from "../game/update";
import type { LevelDef } from "../levels/types";
import { LevelView } from "../render/levelView";
import { Hud, Overlay } from "../ui/hud";
import type { GameContext } from "./context";
import type { GameScene } from "./scene";

const MAX_STEPS_PER_FRAME = 10;

/** Un nivel jugable: simulación a paso fijo + vista Babylon + HUD. */
export class LevelScene implements GameScene {
  readonly state: GameState;
  private readonly view: LevelView;
  private readonly hud: Hud | null;
  private overlay: Overlay | null = null;
  private accumulator = 0;
  /** Si está en false, el loop no avanza la simulación (lo usan las pruebas automáticas). */
  simulate = true;

  constructor(
    private readonly ctx: GameContext,
    private readonly level: LevelDef,
    private readonly attract = false,
  ) {
    this.state = createGameState(structuredClone(level));
    this.view = new LevelView(ctx.engine, this.state);
    this.hud = attract ? null : new Hud(ctx.ui);
    ctx.keyboard.clearPresses();
  }

  /** Se resuelve cuando la vista terminó de cargar modelos. */
  get ready(): Promise<void> {
    return this.view.ready;
  }

  /** Avanza la simulación `steps` pasos con una entrada dada. */
  step(input: InputState, steps = 1): void {
    for (let i = 0; i < steps; i++) {
      const before = this.state.status;
      stepGame(this.state, input);
      this.hud?.handleEvents(this.state, this.state.events);
      if (before === "playing" && this.state.status !== "playing") this.showEnd();
      input = { ...input, interact: false };
    }
  }

  update(dt: number): void {
    if (this.simulate && this.state.status === "playing") {
      this.accumulator = Math.min(this.accumulator + dt, FIXED_DT * MAX_STEPS_PER_FRAME);
      while (this.accumulator >= FIXED_DT) {
        this.step(this.attract ? NO_INPUT : this.ctx.keyboard.read());
        this.accumulator -= FIXED_DT;
      }
    }
    this.view.sync(dt);
    this.hud?.update(this.state, dt);

    if (this.state.status !== "playing" && !this.attract) {
      if (this.ctx.keyboard.consumePress("Enter") || this.ctx.keyboard.consumePress("KeyR")) {
        this.ctx.manager.switchTo(new LevelScene(this.ctx, this.level));
      }
    }
  }

  private showEnd(): void {
    if (this.attract) return;
    const result = this.state.result;
    if (this.state.status === "won" && result) {
      const stars = "★".repeat(result.stars) + "☆".repeat(3 - result.stars);
      this.overlay = new Overlay(
        this.ctx.ui,
        `<h1>¡Rajaste!</h1>
         <div class="stars">${stars}</div>
         <table>
           <tr><td>Bromas</td><td>${result.prankPoints}</td></tr>
           <tr><td>Combos</td><td>${result.comboBonus}</td></tr>
           <tr><td>Bonus por tiempo</td><td>${result.timeBonus}</td></tr>
           <tr class="total"><td>Total</td><td>${result.total}</td></tr>
         </table>
         <p class="press">[Enter] Jugar de nuevo</p>`,
        "end won",
      );
    } else {
      this.overlay = new Overlay(
        this.ctx.ui,
        `<h1>¡Te agarró!</h1>
         <p>${this.level.neighbour.name} te llevó de la oreja hasta tu casa.</p>
         <p class="press">[Enter] Reintentar</p>`,
        "end lost",
      );
    }
  }

  render(): void {
    this.view.render();
  }

  dispose(): void {
    this.overlay?.dispose();
    this.hud?.dispose();
    this.view.dispose();
  }
}
