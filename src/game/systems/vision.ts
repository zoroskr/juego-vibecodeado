import { roomAt } from "../geometry";
import type { GameState } from "../state";

/** Cuánto ve el vecino a sus espaldas (lo "siente" si lo tiene pegado). */
export const BEHIND_SENSE = 0.8;

/** ¿El vecino ve al pibe en este momento? Misma habitación, delante suyo y dentro del alcance. */
export function canNeighbourSeePlayer(state: GameState): boolean {
  const { player, neighbour, level } = state;
  if (neighbour.mode === "stunned" || neighbour.climb || player.climb) return false;
  if (player.hiddenIn !== null) return false;
  if (player.pos.floor !== neighbour.pos.floor) return false;
  if (roomAt(level, player.pos)?.id !== roomAt(level, neighbour.pos)?.id) return false;
  const ahead = (player.pos.x - neighbour.pos.x) * neighbour.facing;
  return ahead >= -BEHIND_SENSE && ahead <= level.neighbour.visionRange;
}

/** Tramo de piso que cubre la mirada del vecino, recortado a su habitación (para dibujarlo). */
export function visionSpan(state: GameState): { floor: number; x0: number; x1: number } | null {
  const { neighbour, level } = state;
  if (neighbour.mode === "stunned" || neighbour.climb) return null;
  const room = roomAt(level, neighbour.pos);
  if (!room) return null;
  const far = neighbour.pos.x + neighbour.facing * level.neighbour.visionRange;
  const near = neighbour.pos.x - neighbour.facing * BEHIND_SENSE;
  const x0 = Math.max(room.x0, Math.min(far, near));
  const x1 = Math.min(room.x1, Math.max(far, near));
  return { floor: neighbour.pos.floor, x0, x1 };
}
