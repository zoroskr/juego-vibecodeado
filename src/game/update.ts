import type { GameState, InputState } from "./state";
import { updateDoors } from "./systems/doors";
import { updateNeighbour } from "./systems/neighbour";
import { updatePlayer } from "./systems/player";
import { updatePranks } from "./systems/pranks";
import { computeResult } from "./systems/score";

/** Paso fijo de simulación, en segundos. */
export const FIXED_DT = 1 / 60;

/** Avanza la simulación un paso. Es pura lógica: no toca Babylon ni el DOM. */
/** Función (y no comparación directa) porque los sistemas cambian el estado durante el paso. */
function isPlaying(state: GameState): boolean {
  return state.status === "playing";
}

export function stepGame(state: GameState, input: InputState, dt: number = FIXED_DT): void {
  state.events = [];
  if (!isPlaying(state)) return;
  state.time += dt;

  updatePlayer(state, input, dt);
  if (isPlaying(state)) {
    const arrivedAt = updateNeighbour(state, dt);
    if (isPlaying(state)) updatePranks(state, arrivedAt);
  }
  updateDoors(state, dt);
  if (!isPlaying(state)) state.result = computeResult(state);
}
