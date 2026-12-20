import type { GameState, Walker } from "../state";

/** Distancia a la que una puerta se abre sola cuando alguien se acerca. */
export const DOOR_TRIGGER = 1.1;
/** Cuánto de la apertura (0..1) avanza por segundo. */
export const DOOR_SPEED = 4;

function nearDoor(walker: Walker, floor: number, x: number): boolean {
  return !walker.climb && walker.pos.floor === floor && Math.abs(walker.pos.x - x) <= DOOR_TRIGGER;
}

/**
 * Abre las puertas cuando alguien pasa y las cierra cuando se aleja. No traban el paso: sirven
 * para marcar los cuartos y como aviso de que alguien viene.
 */
export function updateDoors(state: GameState, dt: number): void {
  const { player, neighbour } = state;
  const walkers = player.hiddenIn === null ? [player, neighbour] : [neighbour];
  for (const door of state.level.doors) {
    const doorState = state.doors[door.id];
    if (!doorState) continue;
    const opener = walkers.find((w) => nearDoor(w, door.floor, door.x));
    if (opener && doorState.open === 0) {
      // Se abre empujando, hacia el lado contrario de quien llega.
      doorState.side = opener.pos.x <= door.x ? 1 : -1;
    }
    const target = opener ? 1 : 0;
    const step = DOOR_SPEED * dt;
    doorState.open =
      doorState.open < target
        ? Math.min(target, doorState.open + step)
        : Math.max(target, doorState.open - step);
  }
}
