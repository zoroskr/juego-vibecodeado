import { Engine } from "@babylonjs/core";
import { NO_INPUT, type GameState, type InputState } from "./game/state";
import { Keyboard } from "./input/keyboard";
import { LEVELS } from "./levels";
import type { GameContext } from "./scenes/context";
import { LevelScene } from "./scenes/levelScene";
import { SceneManager } from "./scenes/scene";
import { TitleScene } from "./scenes/titleScene";
import "./style.css";

/** API de depuración para pruebas automáticas y capturas (sólo con ?debug en la URL). */
interface DebugApi {
  start(): void;
  state(): GameState | null;
  /** Pausa el loop y avanza la simulación a mano. */
  advance(seconds: number, input?: Partial<InputState>): void;
  press(): void;
  renderFrames(count: number): void;
  /** Espera a que el nivel activo termine de cargar sus modelos 3D. */
  ready(): Promise<void>;
}

declare global {
  interface Window {
    __game?: DebugApi;
  }
}

function boot(): void {
  const canvas = document.querySelector<HTMLCanvasElement>("#game");
  const ui = document.querySelector<HTMLElement>("#ui");
  if (!canvas || !ui) throw new Error("Falta #game o #ui en index.html");

  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
  const manager = new SceneManager();
  const ctx: GameContext = { engine, keyboard: new Keyboard(window), ui, manager, levels: LEVELS };
  const params = new URLSearchParams(window.location.search);

  const firstLevel = LEVELS[0];
  if (!firstLevel) throw new Error("No hay niveles");
  manager.switchTo(params.has("play") ? new LevelScene(ctx, firstLevel) : new TitleScene(ctx));

  let paused = false;
  engine.runRenderLoop(() => {
    if (paused) return;
    manager.frame(Math.min(engine.getDeltaTime() / 1000, 0.1));
  });
  window.addEventListener("resize", () => {
    engine.resize();
  });

  if (params.has("debug")) {
    const level = (): LevelScene | null =>
      manager.active instanceof LevelScene ? manager.active : null;
    window.__game = {
      start: () => {
        manager.switchTo(new LevelScene(ctx, firstLevel));
      },
      state: () => level()?.state ?? null,
      advance: (seconds, input = {}) => {
        paused = true;
        const scene = level();
        if (!scene) return;
        scene.step({ ...NO_INPUT, ...input }, Math.round(seconds * 60));
      },
      press: () => {
        paused = true;
        level()?.step({ ...NO_INPUT, interact: true });
      },
      ready: () => {
        const active = manager.active;
        return active instanceof LevelScene || active instanceof TitleScene
          ? active.ready
          : Promise.resolve();
      },
      renderFrames: (count) => {
        paused = true;
        for (let i = 0; i < count; i++) manager.frame(1 / 60);
      },
    };
  }
}

boot();
