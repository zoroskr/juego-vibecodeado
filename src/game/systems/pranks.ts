import type { PrankDef } from "../../levels/types";
import type { GameState } from "../state";

export const WALK_OVER_DISTANCE = 0.4;

function triggerPrank(state: GameState, prank: PrankDef): void {
  const n = state.neighbour;
  const { score } = state;
  state.pranks[prank.id] = "done";

  const combo =
    score.lastPrankTime !== null &&
    state.time - score.lastPrankTime <= state.level.scoring.comboWindowSeconds;
  score.prankPoints += prank.points;
  if (combo) {
    score.combos += 1;
    score.comboBonus += state.level.scoring.comboBonus;
  }
  score.lastPrankTime = state.time;

  n.mode = "stunned";
  n.timer = prank.stunSeconds;
  n.bubble = prank.reactionText;
  n.lastSeen = null;
  n.climb = null;
  n.pos = { floor: prank.floor, x: prank.x };
  // Se enoja: cambia a la rutina enojada desde el principio.
  n.angry = true;
  n.routineIndex = 0;
  state.events.push({ type: "prankTriggered", prankId: prank.id, combo });
}

/** Activa las bromas armadas según dónde está y qué hace el vecino. */
export function updatePranks(state: GameState, arrivedAt: string | null): void {
  const n = state.neighbour;
  if (n.mode === "stunned" || n.mode === "searching") return;
  for (const prank of state.level.pranks) {
    if (state.pranks[prank.id] !== "armed") continue;
    const fires =
      prank.trigger.kind === "walkOver"
        ? !n.climb &&
          n.pos.floor === prank.floor &&
          Math.abs(n.pos.x - prank.x) <= WALK_OVER_DISTANCE
        : arrivedAt === prank.trigger.waypointId;
    if (fires) {
      triggerPrank(state, prank);
      return;
    }
  }
}
