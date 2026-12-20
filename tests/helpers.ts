import { LEVELS } from "../src/levels";
import type { LevelDef } from "../src/levels/types";
import { createGameState, NO_INPUT, type GameState, type InputState } from "../src/game/state";
import { stepGame } from "../src/game/update";

export function level01(): LevelDef {
  const level = LEVELS[0];
  if (!level) throw new Error("falta el nivel 1");
  return structuredClone(level);
}

export function newGame(): GameState {
  return createGameState(level01());
}

/** Corre la simulación `seconds` segundos con la misma entrada. */
export function run(state: GameState, seconds: number, input: Partial<InputState> = {}): void {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps && state.status === "playing"; i++) {
    stepGame(state, { ...NO_INPUT, ...input });
  }
}

export function press(state: GameState): void {
  stepGame(state, { ...NO_INPUT, interact: true });
}

/** Saca al vecino del medio para probar cosas del jugador sin que lo vea. */
export function parkNeighbour(state: GameState): void {
  state.neighbour.pos = { floor: 1, x: 19 };
  state.neighbour.facing = 1;
  state.neighbour.mode = "waiting";
  state.neighbour.timer = 9999;
}
