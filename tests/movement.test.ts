import { describe, expect, it } from "vitest";
import { continuousPos, walkToward } from "../src/game/geometry";
import { newGame, parkNeighbour, run } from "./helpers";

describe("movimiento del pibe", () => {
  it("camina a los costados sin salirse de la casa", () => {
    const state = newGame();
    parkNeighbour(state);
    run(state, 0.5, { right: true });
    expect(state.player.pos.x).toBeCloseTo(0.8 + 2, 1);
    run(state, 5, { left: true });
    expect(state.player.pos.x).toBeCloseTo(0.3);
  });

  it("sube y baja la escalera solo si está al pie", () => {
    const state = newGame();
    parkNeighbour(state);
    run(state, 0.2, { up: true });
    expect(state.player.climb).toBeNull();

    state.player.pos.x = 3.5;
    run(state, 0.1, { up: true });
    expect(state.player.climb?.direction).toBe("up");
    run(state, 2);
    expect(state.player.pos).toEqual({ floor: 1, x: 7 });

    run(state, 0.1, { down: true });
    run(state, 2);
    expect(state.player.pos).toEqual({ floor: 0, x: 3.5 });
  });

  it("en la escalera la posición se interpola entre pisos", () => {
    const state = newGame();
    state.player.climb = { stairsId: "main", direction: "up", progress: 0.5 };
    const pos = continuousPos(state.level, state.player);
    expect(pos.floor).toBeCloseTo(0.5);
    expect(pos.x).toBeCloseTo(5.25);
  });

  it("walkToward usa la escalera para cambiar de piso", () => {
    const state = newGame();
    const walker = state.neighbour;
    walker.pos = { floor: 0, x: 15 };
    let arrived = false;
    for (let i = 0; i < 60 * 20 && !arrived; i++) {
      arrived = walkToward(state.level, walker, { floor: 1, x: 12 }, 2, 1 / 60);
    }
    expect(arrived).toBe(true);
    expect(walker.pos).toEqual({ floor: 1, x: 12 });
  });
});
