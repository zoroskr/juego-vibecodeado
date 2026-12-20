import { describe, expect, it } from "vitest";
import { currentWaypoint } from "../src/game/systems/neighbour";
import { canNeighbourSeePlayer } from "../src/game/systems/detection";
import { newGame, parkNeighbour, press, run } from "./helpers";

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

describe("detección por cuarto y persecución", () => {
  it("no te ve si estás en otro cuarto", () => {
    const state = newGame();
    expect(canNeighbourSeePlayer(state)).toBe(false); // jugador en la entrada, vecino en el living
  });

  it("si estás en su mismo cuarto te ve, aunque esté de espaldas, y te corre hasta agarrarte", () => {
    const state = newGame();
    state.player.pos = { floor: 0, x: 11.5 };
    state.neighbour.facing = -1; // mirando para el otro lado
    expect(canNeighbourSeePlayer(state)).toBe(true);
    run(state, 0.1);
    expect(state.neighbour.mode).toBe("chasing");
    run(state, 3);
    expect(state.status).toBe("lost");
  });

  it("no hay distancia de visión: te ve de punta a punta del cuarto", () => {
    const state = newGame();
    state.neighbour.pos = { floor: 0, x: 12.2 };
    state.player.pos = { floor: 0, x: 19.8 };
    expect(canNeighbourSeePlayer(state)).toBe(true);
  });

  it("no te ve si estás escondido", () => {
    const state = newGame();
    state.player.pos = { floor: 0, x: 6.3 };
    state.player.hiddenIn = "curtain";
    expect(canNeighbourSeePlayer(state)).toBe(false);
  });

  it("si te escondés antes de que entre al cuarto, te busca y se rinde", () => {
    const state = newGame();
    state.neighbour.pos = { floor: 0, x: 15 }; // en la cocina
    state.neighbour.mode = "waiting";
    state.neighbour.timer = 1;
    state.player.pos = { floor: 0, x: 6.3 };
    press(state); // se esconde en la cortina sin que lo vea
    expect(state.player.hiddenIn).toBe("curtain");
    expect(state.player.seenHiding).toBe(false);
    state.neighbour.mode = "chasing";
    state.neighbour.lastSeen = { floor: 0, x: 8 };
    run(state, 6);
    expect(state.status).toBe("playing");
    expect(state.neighbour.mode).not.toBe("chasing");
  });

  it("si te escondés con él en el mismo cuarto, te vio y te encuentra", () => {
    const state = newGame();
    state.player.pos = { floor: 0, x: 6.3 };
    state.neighbour.mode = "waiting";
    state.neighbour.timer = 100;
    press(state);
    expect(state.player.hiddenIn).toBe("curtain");
    expect(state.player.seenHiding).toBe(true);
    run(state, 5);
    expect(state.status).toBe("lost");
  });

  it("si salís corriendo por la puerta, te sigue al cuarto de al lado", () => {
    const state = newGame();
    state.neighbour.mode = "waiting";
    state.neighbour.timer = 100;
    state.player.pos = { floor: 0, x: 5.4 };
    run(state, 0.1);
    expect(state.neighbour.mode).toBe("chasing");
    run(state, 1.5, { left: true }); // se va a la entrada
    expect(state.player.pos.x).toBeLessThan(5);
    run(state, 6);
    expect(state.status).toBe("lost");
  });

  it("si subís la escalera mientras te corre, sube atrás tuyo", () => {
    const state = newGame();
    state.neighbour.pos = { floor: 0, x: 1 };
    state.neighbour.mode = "waiting";
    state.neighbour.timer = 100;
    state.player.pos = { floor: 0, x: 3.5 };
    run(state, 0.05);
    expect(state.neighbour.mode).toBe("chasing");
    run(state, 0.3, { up: true });
    expect(state.player.climb).not.toBeNull();
    run(state, 8);
    expect(state.player.pos.floor).toBe(1);
    expect(state.status).toBe("lost");
  });
});

describe("puertas", () => {
  it("se abre cuando alguien pasa, hacia el cuarto al que entra, y se cierra después", () => {
    const state = newGame();
    parkNeighbour(state);
    state.player.pos = { floor: 0, x: 3 };
    run(state, 0.6, { right: true }); // llega a la puerta de la entrada al living
    const door = state.doors["hall-living"]!;
    expect(door.open).toBe(1);
    expect(door.side).toBe(1);
    run(state, 2, { right: true }); // sigue de largo hasta el fondo del living
    run(state, 1);
    expect(door.open).toBe(0);
  });

  it("también la abre el vecino cuando cambia de cuarto", () => {
    const state = newGame();
    run(state, 6.2); // termina de mirar la tele y va a la heladera
    run(state, 1.2);
    expect(state.doors["living-kitchen"]!.open).toBeGreaterThan(0);
    expect(state.doors["living-kitchen"]!.side).toBe(1);
  });
});
