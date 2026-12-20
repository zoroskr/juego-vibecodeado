import { describe, expect, it } from "vitest";
import { findLevelErrors, loadLevel } from "../src/levels/validate";
import { level01 } from "./helpers";

describe("niveles como datos", () => {
  it("el nivel 1 es válido", () => {
    expect(findLevelErrors(level01())).toEqual([]);
  });

  it("todos los modelos 3D que usa el nivel existen", () => {
    const level = level01();
    const models = [
      level.neighbour.look.model,
      ...level.props.flatMap((p) => (p.model?.endsWith(".glb") ? [p.model] : [])),
    ];
    const available = Object.keys(import.meta.glob("../src/assets/models/**/*.glb")).map((p) =>
      p.replace("../src/assets/models/", ""),
    );
    for (const model of models) expect(available, model).toContain(model);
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

  it("exige una puerta en cada borde entre cuartos y sólo ahí", () => {
    const level = level01();
    level.doors = level.doors.filter((door) => door.id !== "living-kitchen");
    level.doors.push({ id: "mal-puesta", floor: 0, x: 7 });
    const errors = findLevelErrors(level);
    expect(errors.some((e) => e.includes("falta una puerta") && e.includes("x=12"))).toBe(true);
    expect(errors.some((e) => e.includes("mal-puesta"))).toBe(true);
  });
});
