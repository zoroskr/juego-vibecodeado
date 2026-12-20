import { advanceClimb, samePlace, tryStartClimb } from "../geometry";
import type { GameState, InputState } from "../state";
import { canNeighbourSeePlayer } from "./vision";

export const INTERACT_REACH = 0.8;
export const STAIRS_REACH = 0.6;
const EDGE_MARGIN = 0.3;
/** Si se esconde con el vecino mirándolo más cerca que esto, el vecino lo encuentra. */
export const HIDE_SEEN_DISTANCE = 3;

export type Interaction =
  | { kind: "pickUp"; id: string; label: string }
  | { kind: "arm"; id: string; label: string }
  | { kind: "hide"; id: string; label: string }
  | { kind: "unhide"; label: string }
  | { kind: "exit"; label: string }
  | { kind: "blockedExit"; label: string };

/** Qué haría la tecla de acción ahora mismo. Lo usa la simulación y el HUD. */
export function findInteraction(state: GameState): Interaction | null {
  const { player, level } = state;
  if (player.climb) return null;
  if (player.hiddenIn !== null) return { kind: "unhide", label: "Salir del escondite" };
  const near = (pos: { floor: number; x: number }): boolean =>
    samePlace(player.pos, pos, INTERACT_REACH);

  for (const item of level.items) {
    if (state.items[item.id] === "inWorld" && near(item)) {
      return { kind: "pickUp", id: item.id, label: `Agarrar ${item.name.toLowerCase()}` };
    }
  }
  for (const prank of level.pranks) {
    if (
      state.pranks[prank.id] === "pending" &&
      player.inventory.includes(prank.itemId) &&
      near(prank)
    ) {
      return { kind: "arm", id: prank.id, label: `Preparar: ${prank.name}` };
    }
  }
  for (const spot of level.hidingSpots) {
    if (near(spot)) return { kind: "hide", id: spot.id, label: `Esconderse en ${spot.name}` };
  }
  if (near(level.exit)) {
    const anyDone = Object.values(state.pranks).some((status) => status === "done");
    return anyDone
      ? { kind: "exit", label: "Rajar de la casa" }
      : { kind: "blockedExit", label: "Antes de irte, hacele al menos una broma" };
  }
  return null;
}

function interact(state: GameState): void {
  const action = findInteraction(state);
  if (!action) return;
  const { player, neighbour } = state;
  switch (action.kind) {
    case "pickUp":
      state.items[action.id] = "held";
      player.inventory.push(action.id);
      state.events.push({ type: "pickedUp", itemId: action.id });
      return;
    case "arm": {
      const prank = state.level.pranks.find((p) => p.id === action.id);
      if (!prank) return;
      state.pranks[prank.id] = "armed";
      state.items[prank.itemId] = "used";
      player.inventory = player.inventory.filter((id) => id !== prank.itemId);
      state.events.push({ type: "prankArmed", prankId: prank.id });
      return;
    }
    case "hide":
      player.seenHiding =
        canNeighbourSeePlayer(state) && samePlace(player.pos, neighbour.pos, HIDE_SEEN_DISTANCE);
      player.hiddenIn = action.id;
      if (player.seenHiding) {
        // Lo vio meterse: va directo al escondite.
        if (neighbour.mode !== "chasing") state.events.push({ type: "spotted" });
        neighbour.mode = "chasing";
        neighbour.lastSeen = { ...player.pos };
        neighbour.bubble = "¡Te vi, te vi!";
      }
      state.events.push({ type: "hid", spotId: action.id });
      return;
    case "unhide":
      player.hiddenIn = null;
      player.seenHiding = false;
      state.events.push({ type: "unhid" });
      return;
    case "exit":
      state.status = "won";
      state.events.push({ type: "escaped" });
      return;
    case "blockedExit":
      state.events.push({ type: "hint", text: action.label });
      return;
  }
}

export function updatePlayer(state: GameState, input: InputState, dt: number): void {
  const { player, level } = state;
  const speed = level.player.speed;

  if (input.interact) interact(state);
  if (state.status !== "playing" || player.hiddenIn !== null) return;

  if (player.climb) {
    advanceClimb(level, player, speed, dt);
    return;
  }
  if (input.up && tryStartClimb(level, player, "up", STAIRS_REACH)) return;
  if (input.down && tryStartClimb(level, player, "down", STAIRS_REACH)) return;

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0) {
    player.facing = dir > 0 ? 1 : -1;
    player.pos.x = Math.min(
      level.house.width - EDGE_MARGIN,
      Math.max(EDGE_MARGIN, player.pos.x + dir * speed * dt),
    );
  }
}
