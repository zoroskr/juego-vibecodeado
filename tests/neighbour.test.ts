import { describe, expect, it } from "vitest";
import { currentWaypoint } from "../src/game/systems/neighbour";
import { canNeighbourSeePlayer } from "../src/game/systems/vision";
import { newGame, press, run } from "./helpers";

describe("rutina del vecino", () => {
  it("recorre su rutina en orden y espera en cada punto", () => {
    const state = newGame();
    run(state, 0.1);
    expect(state.neighbour.mode).toBe("waiting");
    expect(state.neighbour.bubble).toBe("Mira la tele");
    run(state, 6);
    expect(currentWaypoint(state).id).toBe("fridge");
    run(state, 4);
    expect(state.neighbour.pos).toEqual({ floor: 0, x: 15 });
    expect(state.neighbour.mode).toBe("waiting");
  });
});

describe("visión y persecución", () => {
  it("no ve a través de las paredes de otra habitación", () => {
    const state = newGame();
    state.neighbour.facing = -1;
    expect(canNeighbourSeePlayer(state)).toBe(false); // jugador en la entrada, vecino en el living
  });

  it("ve al pibe adelante suyo en la misma habitación y lo persigue hasta agarrarlo", () => {
    const state = newGame();
    state.player.pos = { floor: 0, x: 7 };
    state.neighbour.facing = -1;
    expect(canNeighbourSeePlayer(state)).toBe(true);
    run(state, 0.1);
    expect(state.neighbour.mode).toBe("chasing");
    expect(
      state.events.some((e) => e.type === "spotted") || state.neighbour.mode === "chasing",
    ).toBe(true);
    run(state, 3);
    expect(state.status).toBe("lost");
  });

  it("no ve lo que tiene lejos a la espalda", () => {
    const state = newGame();
    state.player.pos = { floor: 0, x: 6 };
    state.neighbour.facing = 1;
    expect(canNeighbourSeePlayer(state)).toBe(false);
  });

  it("si te escondés lejos de su vista, te busca y se rinde", () => {
    const state = newGame();
    state.player.pos = { floor: 0, x: 6.3 }; // al lado de la cortina, 2.7 m del vecino
    state.neighbour.facing = 1; // mirando para el otro lado
    press(state); // se esconde sin que lo vean
    expect(state.player.hiddenIn).toBe("curtain");
    state.neighbour.mode = "chasing";
    state.neighbour.lastSeen = { floor: 0, x: 8 };
    run(state, 6);
    expect(state.status).toBe("playing");
    expect(state.neighbour.mode).not.toBe("chasing");
  });

  it("si te ve meterte al escondite, te encuentra", () => {
    const state = newGame();
    state.player.pos = { floor: 0, x: 6.3 };
    state.neighbour.facing = -1;
    state.neighbour.mode = "waiting";
    state.neighbour.timer = 100;
    press(state);
    expect(state.player.hiddenIn).toBe("curtain");
    expect(state.player.seenHiding).toBe(true);
    run(state, 5);
    expect(state.status).toBe("lost");
  });
});
