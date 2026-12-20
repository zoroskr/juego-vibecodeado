import type { Engine } from "@babylonjs/core";
import type { Keyboard } from "../input/keyboard";
import type { LevelDef } from "../levels/types";
import type { SceneManager } from "./scene";

/** Lo que comparten todas las escenas. */
export interface GameContext {
  engine: Engine;
  keyboard: Keyboard;
  ui: HTMLElement;
  manager: SceneManager;
  levels: readonly LevelDef[];
}
