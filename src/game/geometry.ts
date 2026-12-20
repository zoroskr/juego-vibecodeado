import type { LevelDef, Pos, RoomDef, StairsDef } from "../levels/types";
import type { Walker } from "./state";

export const ARRIVE_EPSILON = 0.05;

export function roomAt(level: LevelDef, pos: Pos): RoomDef | undefined {
  const rooms = level.house.floors[pos.floor]?.rooms ?? [];
  return rooms.find((room) => pos.x >= room.x0 && pos.x < room.x1) ?? rooms[rooms.length - 1];
}

export function findStairs(level: LevelDef, id: string): StairsDef {
  const stairs = level.stairs.find((s) => s.id === id);
  if (!stairs) throw new Error(`Escalera "${id}" no existe`);
  return stairs;
}

/** Posición continua (x, altura en pisos) de un caminante, interpolando en la escalera. */
export function continuousPos(level: LevelDef, walker: Walker): { x: number; floor: number } {
  if (!walker.climb) return { x: walker.pos.x, floor: walker.pos.floor };
  const stairs = findStairs(level, walker.climb.stairsId);
  const t = walker.climb.direction === "up" ? walker.climb.progress : 1 - walker.climb.progress;
  return {
    x: stairs.lowerX + (stairs.upperX - stairs.lowerX) * t,
    floor: stairs.lowerFloor + t,
  };
}

function stairsLength(level: LevelDef, stairs: StairsDef): number {
  return Math.hypot(stairs.upperX - stairs.lowerX, level.house.floorHeight);
}

function startClimb(walker: Walker, stairs: StairsDef, direction: "up" | "down"): void {
  walker.climb = { stairsId: stairs.id, direction, progress: 0 };
  const dx = stairs.upperX - stairs.lowerX;
  const sign = direction === "up" ? Math.sign(dx) : -Math.sign(dx);
  if (sign !== 0) walker.facing = sign > 0 ? 1 : -1;
}

/** Avanza un tramo de escalera. Devuelve true si terminó de subir o bajar. */
export function advanceClimb(level: LevelDef, walker: Walker, speed: number, dt: number): boolean {
  if (!walker.climb) return true;
  const stairs = findStairs(level, walker.climb.stairsId);
  walker.climb.progress += (speed * dt) / stairsLength(level, stairs);
  if (walker.climb.progress < 1) return false;
  walker.pos =
    walker.climb.direction === "up"
      ? { floor: stairs.lowerFloor + 1, x: stairs.upperX }
      : { floor: stairs.lowerFloor, x: stairs.lowerX };
  walker.climb = null;
  return true;
}

/** Escalera usable desde la posición actual en la dirección pedida, si está cerca. */
export function stairsAt(
  level: LevelDef,
  pos: Pos,
  direction: "up" | "down",
  reach: number,
): StairsDef | undefined {
  return level.stairs.find((s) =>
    direction === "up"
      ? s.lowerFloor === pos.floor && Math.abs(s.lowerX - pos.x) <= reach
      : s.lowerFloor + 1 === pos.floor && Math.abs(s.upperX - pos.x) <= reach,
  );
}

export function tryStartClimb(
  level: LevelDef,
  walker: Walker,
  direction: "up" | "down",
  reach: number,
): boolean {
  const stairs = stairsAt(level, walker.pos, direction, reach);
  if (!stairs) return false;
  startClimb(walker, stairs, direction);
  return true;
}

/**
 * Mueve a un caminante hacia un destino, usando escaleras si está en otro piso.
 * Devuelve true cuando llegó.
 */
export function walkToward(
  level: LevelDef,
  walker: Walker,
  target: Pos,
  speed: number,
  dt: number,
): boolean {
  if (walker.climb) {
    advanceClimb(level, walker, speed, dt);
    return false;
  }

  let goalX = target.x;
  let stairsToTake: { stairs: StairsDef; direction: "up" | "down" } | null = null;
  if (target.floor !== walker.pos.floor) {
    const direction = target.floor > walker.pos.floor ? "up" : "down";
    const stairs = level.stairs.find((s) =>
      direction === "up"
        ? s.lowerFloor === walker.pos.floor
        : s.lowerFloor + 1 === walker.pos.floor,
    );
    if (!stairs) return false;
    goalX = direction === "up" ? stairs.lowerX : stairs.upperX;
    stairsToTake = { stairs, direction };
  }

  const dx = goalX - walker.pos.x;
  const step = speed * dt;
  if (Math.abs(dx) > ARRIVE_EPSILON) walker.facing = dx > 0 ? 1 : -1;
  if (Math.abs(dx) <= step) {
    walker.pos.x = goalX;
    if (stairsToTake) {
      startClimb(walker, stairsToTake.stairs, stairsToTake.direction);
      return false;
    }
    return true;
  }
  walker.pos.x += Math.sign(dx) * step;
  return false;
}

export function samePlace(a: Pos, b: Pos, tolerance: number): boolean {
  return a.floor === b.floor && Math.abs(a.x - b.x) <= tolerance;
}
