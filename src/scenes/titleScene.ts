import { Overlay } from "../ui/hud";
import type { GameContext } from "./context";
import { LevelScene } from "./levelScene";
import type { GameScene } from "./scene";

/** Pantalla de título: el nivel corre de fondo con el vecino haciendo su rutina. */
export class TitleScene implements GameScene {
  private readonly backdrop: LevelScene;
  private readonly overlay: Overlay;

  constructor(private readonly ctx: GameContext) {
    const level = ctx.levels[0];
    if (!level) throw new Error("No hay niveles");
    this.backdrop = new LevelScene(ctx, level, true);
    this.overlay = new Overlay(
      ctx.ui,
      `<h1>Jodas al Vecino</h1>
       <h2>Nivel 1 · ${level.name}</h2>
       <p>${level.intro}</p>
       <ul class="keys">
         <li><b>A / D</b> o flechas: caminar</li>
         <li><b>W / S</b> en la escalera: subir y bajar</li>
         <li><b>E</b> o espacio: agarrar, preparar bromas, esconderse</li>
       </ul>
       <p class="press">[Enter] Empezar</p>`,
      "title",
    );
  }

  /** Se resuelve cuando el nivel de fondo terminó de cargar modelos. */
  get ready(): Promise<void> {
    return this.backdrop.ready;
  }

  update(dt: number): void {
    this.backdrop.update(dt);
    if (this.ctx.keyboard.consumePress("Enter") || this.ctx.keyboard.consumePress("Space")) {
      const level = this.ctx.levels[0];
      if (level) this.ctx.manager.switchTo(new LevelScene(this.ctx, level));
    }
  }

  render(): void {
    this.backdrop.render();
  }

  dispose(): void {
    this.overlay.dispose();
    this.backdrop.dispose();
  }
}
