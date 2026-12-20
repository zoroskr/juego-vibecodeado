import { describe, expect, it } from "vitest";
import { findInteraction } from "../src/game/systems/player";
import { newGame, parkNeighbour, press, run } from "./helpers";

describe("bromas", () => {
  it("agarrar la banana y armar la cáscara en el pasillo", () => {
    const state = newGame();
    parkNeighbour(state);
    state.player.pos = { floor: 0, x: 17.6 };
    expect(findInteraction(state)?.kind).toBe("pickUp");
    press(state);
    expect(state.player.inventory).toEqual(["banana"]);

    state.player.pos = { floor: 1, x: 8.5 };
    expect(findInteraction(state)?.kind).toBe("arm");
    press(state);
    expect(state.pranks["banana-peel"]).toBe("armed");
    expect(state.player.inventory).toEqual([]);
  });

  it("la cáscara se activa cuando el vecino pasa, y él se enoja y cambia de rutina", () => {
    const state = newGame();
    state.pranks["banana-peel"] = "armed";
    state.player.pos = { floor: 0, x: 19.3 };
    state.player.hiddenIn = "pantry";
    // La rutina tranquila lo lleva del sillón a la heladera y después a la cama, pasando por el pasillo.
    run(state, 30);
    expect(state.pranks["banana-peel"]).toBe("done");
    expect(state.neighbour.angry).toBe(true);
    expect(state.score.prankPoints).toBe(100);
  });

  it("combo: pegamento justo después de la cáscara da puntos extra", () => {
    const state = newGame();
    state.pranks["banana-peel"] = "armed";
    state.pranks["glue-armchair"] = "armed";
    state.player.pos = { floor: 0, x: 19.3 };
    state.player.hiddenIn = "pantry";
    run(state, 60);
    expect(state.pranks["banana-peel"]).toBe("done");
    expect(state.pranks["glue-armchair"]).toBe("done");
    expect(state.score.combos).toBe(1);
    expect(state.score.comboBonus).toBe(100);
  });

  it("no podés irte sin hacer al menos una broma; después sí, con puntaje y estrellas", () => {
    const state = newGame();
    parkNeighbour(state);
    state.player.pos = { floor: 0, x: 0.6 };
    expect(findInteraction(state)?.kind).toBe("blockedExit");
    press(state);
    expect(state.status).toBe("playing");

    state.pranks["banana-peel"] = "done";
    state.score.prankPoints = 100;
    press(state);
    expect(state.status).toBe("won");
    expect(state.result?.total).toBeGreaterThanOrEqual(100);
    expect(state.result?.stars).toBeGreaterThanOrEqual(1);
  });
});
