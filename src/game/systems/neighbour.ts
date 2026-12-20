import { samePlace, walkToward } from "../geometry";
import type { GameState } from "../state";
import { canNeighbourSeePlayer } from "./vision";

export const CATCH_DISTANCE = 0.6;
export const SEARCH_SECONDS = 3;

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
    if (n.mode !== "chasing") state.events.push({ type: "spotted" });
    n.mode = "chasing";
    n.lastSeen = { ...player.pos };
    n.bubble = "¡EH! ¡¿Qué hacés en mi casa?!";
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
