import { findStairs, roomAt, samePlace, walkToward } from "../geometry";
import type { GameState } from "../state";
import { canNeighbourSeePlayer } from "./detection";

export const CATCH_DISTANCE = 0.6;
export const SEARCH_SECONDS = 3;
/** Si te vio por última vez a esta distancia de una puerta o escalera, te sigue por ahí. */
export const FOLLOW_REACH = 1.5;
/** Cuánto entra al cuarto de al lado cuando te sigue por una puerta. */
const FOLLOW_STEP = 0.6;

/**
 * Mientras te persigue, si te vio salir por una puerta o subirte a la escalera, va detrás tuyo
 * en vez de quedarse en la puerta. Al entrar al otro cuarto, si estás ahí a la vista, te sigue
 * corriendo; si te escondiste antes de que entre, te busca y se rinde.
 */
function followTrail(state: GameState): void {
  const { player, neighbour: n, level } = state;
  const last = n.lastSeen;
  if (n.mode !== "chasing" || !last || player.hiddenIn !== null) return;

  if (player.climb) {
    const stairs = findStairs(level, player.climb.stairsId);
    const up = player.climb.direction === "up";
    const from = up
      ? { floor: stairs.lowerFloor, x: stairs.lowerX }
      : { floor: stairs.lowerFloor + 1, x: stairs.upperX };
    const to = up
      ? { floor: stairs.lowerFloor + 1, x: stairs.upperX }
      : { floor: stairs.lowerFloor, x: stairs.lowerX };
    if (samePlace(last, from, FOLLOW_REACH)) n.lastSeen = to;
    return;
  }

  if (player.pos.floor !== last.floor) return;
  const lastRoom = roomAt(level, last)?.id;
  const playerRoom = roomAt(level, player.pos)?.id;
  if (lastRoom === playerRoom) return;
  for (const door of level.doors) {
    if (door.floor !== last.floor || Math.abs(door.x - last.x) > FOLLOW_REACH) continue;
    const left = roomAt(level, { floor: door.floor, x: door.x - 0.01 })?.id;
    const right = roomAt(level, { floor: door.floor, x: door.x + 0.01 })?.id;
    const side =
      right === playerRoom && left === lastRoom
        ? 1
        : left === playerRoom && right === lastRoom
          ? -1
          : 0;
    if (side !== 0) {
      n.lastSeen = { floor: door.floor, x: door.x + side * FOLLOW_STEP };
      return;
    }
  }
}

function currentRoutine(state: GameState): string[] {
  const def = state.level.neighbour;
  return state.neighbour.angry ? def.angryRoutine : def.routine;
}

export function currentWaypoint(state: GameState): GameState["level"]["waypoints"][number] {
  const routine = currentRoutine(state);
  const id = routine[state.neighbour.routineIndex % routine.length];
  const wp = state.level.waypoints.find((w) => w.id === id);
  if (!wp) throw new Error(`Waypoint "${String(id)}" no existe`);
  return wp;
}

function catchPlayer(state: GameState): void {
  state.status = "lost";
  state.neighbour.bubble = "¡TE AGARRÉ, MOCOSO!";
  state.events.push({ type: "caught" });
}

/** Rutina, persecución y búsqueda del vecino. Devuelve el waypoint al que acaba de llegar. */
export function updateNeighbour(state: GameState, dt: number): string | null {
  const n = state.neighbour;
  const def = state.level.neighbour;
  const player = state.player;

  if (n.mode === "stunned") {
    n.timer -= dt;
    if (n.timer <= 0) {
      n.mode = "walking";
      n.bubble = "¡¿Quién fue?!";
    }
    return null;
  }

  const sees = canNeighbourSeePlayer(state);
  if (sees) {
    if (n.mode !== "chasing") {
      state.events.push({ type: "spotted" });
      n.bubble = "¡EH! ¡¿Qué hacés en mi casa?!";
    }
    n.mode = "chasing";
    n.lastSeen = { ...player.pos };
  } else {
    followTrail(state);
  }

  switch (n.mode) {
    case "chasing": {
      const target = n.lastSeen ?? player.pos;
      const arrived = walkToward(state.level, n, target, def.chaseSpeed, dt);
      if (sees && !player.climb && samePlace(n.pos, player.pos, CATCH_DISTANCE)) {
        catchPlayer(state);
      } else if (arrived) {
        if (player.hiddenIn !== null && player.seenHiding && samePlace(n.pos, player.pos, 1)) {
          catchPlayer(state);
        } else {
          n.mode = "searching";
          n.timer = SEARCH_SECONDS;
          n.bubble = "¿Dónde se metió?";
        }
      }
      return null;
    }
    case "searching": {
      n.timer -= dt;
      if (Math.floor(n.timer * 1.5) % 2 === 0) n.facing = n.facing === 1 ? -1 : 1;
      if (n.timer <= 0) {
        n.mode = "walking";
        n.lastSeen = null;
        n.bubble = null;
        state.events.push({ type: "lostTrack" });
      }
      return null;
    }
    case "waiting": {
      n.timer -= dt;
      if (n.timer <= 0) {
        n.routineIndex = (n.routineIndex + 1) % currentRoutine(state).length;
        n.mode = "walking";
        n.bubble = null;
      }
      return null;
    }
    case "walking": {
      const wp = currentWaypoint(state);
      const speed = n.angry ? def.angrySpeed : def.speed;
      if (walkToward(state.level, n, wp, speed, dt)) {
        n.mode = "waiting";
        n.timer = wp.waitSeconds;
        n.bubble = wp.activity;
        return wp.id;
      }
      return null;
    }
  }
}
