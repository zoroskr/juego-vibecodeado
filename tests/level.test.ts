import { describe, expect, it } from "vitest";
import { findLevelErrors, loadLevel } from "../src/levels/validate";
import { level01 } from "./helpers";

describe("niveles como datos", () => {
  it("el nivel 1 es válido", () => {
    expect(findLevelErrors(level01())).toEqual([]);
  });

  it("detecta referencias rotas y posiciones fuera de la casa", () => {
    const level = level01();
    level.neighbour.routine.push("no-existe");
    level.items[0]!.x = 99;
    const first = level.pranks[0]!;
    first.itemId = "fantasma";
    const errors = findLevelErrors(level);
    expect(errors.some((e) => e.includes("no-existe"))).toBe(true);
    expect(errors.some((e) => e.includes("x=99"))).toBe(true);
    expect(errors.some((e) => e.includes("fantasma"))).toBe(true);
    expect(() => loadLevel(level)).toThrow(/Nivel inválido/);
  });

  it("detecta habitaciones que no cubren el piso", () => {
    const level = level01();
    level.house.floors[0]!.rooms[0]!.x1 = 4;
    expect(findLevelErrors(level).some((e) => e.includes("hueco"))).toBe(true);
  });
});
