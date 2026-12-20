import { roomAt } from "../geometry";
import type { GameState } from "../state";

/**
 * ¿El vecino detecta al pibe en este momento? No hay cono ni distancia: alcanza con que estén
 * los dos en el mismo cuarto (las puertas delimitan los cuartos) y que el pibe no esté escondido.
 */
export function canNeighbourSeePlayer(state: GameState): boolean {
  const { player, neighbour, level } = state;
  if (neighbour.mode === "stunned" || neighbour.climb || player.climb) return false;
  if (player.hiddenIn !== null) return false;
  if (player.pos.floor !== neighbour.pos.floor) return false;
  return roomAt(level, player.pos)?.id === roomAt(level, neighbour.pos)?.id;
}
