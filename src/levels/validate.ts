import type { LevelDef, Pos } from "./types";

/**
 * Revisa que un nivel cargado desde datos sea coherente: referencias que existen,
 * posiciones dentro de la casa y rutinas no vacías. Devuelve la lista de errores.
 */
export function findLevelErrors(level: LevelDef): string[] {
  const errors: string[] = [];
  const floorCount = level.house.floors.length;
  const width = level.house.width;

  const checkPos = (what: string, pos: Pos): void => {
    if (!Number.isInteger(pos.floor) || pos.floor < 0 || pos.floor >= floorCount) {
      errors.push(`${what}: piso ${pos.floor} no existe`);
    }
    if (pos.x < 0 || pos.x > width) {
      errors.push(`${what}: x=${pos.x} está fuera de la casa (0..${width})`);
    }
  };

  const checkUnique = (what: string, ids: string[]): void => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) errors.push(`${what}: id repetido "${id}"`);
      seen.add(id);
    }
  };

  level.house.floors.forEach((floor, index) => {
    const rooms = [...floor.rooms].sort((a, b) => a.x0 - b.x0);
    let cursor = 0;
    for (const room of rooms) {
      if (room.x0 !== cursor)
        errors.push(`piso ${index}: hueco o superposición antes de "${room.id}"`);
      if (room.x1 <= room.x0) errors.push(`piso ${index}: "${room.id}" tiene ancho inválido`);
      cursor = room.x1;
    }
    for (const room of rooms) {
      for (const x of room.windows ?? []) {
        if (x - 0.6 < room.x0 || x + 0.6 > room.x1) {
          errors.push(`"${room.id}": la ventana en x=${x} no entra en la habitación`);
        }
      }
    }
    if (cursor !== width) errors.push(`piso ${index}: las habitaciones no cubren todo el ancho`);
  });

  // Puertas: una en cada borde entre dos cuartos del mismo piso, y sólo ahí.
  checkUnique(
    "puertas",
    level.doors.map((door) => door.id),
  );
  level.house.floors.forEach((floor, index) => {
    const boundaries = floor.rooms.map((room) => room.x0).filter((x) => x > 0);
    const doors = level.doors.filter((door) => door.floor === index);
    for (const x of boundaries) {
      const count = doors.filter((door) => door.x === x).length;
      if (count === 0) errors.push(`piso ${index}: falta una puerta entre cuartos en x=${x}`);
      if (count > 1) errors.push(`piso ${index}: hay ${count} puertas en x=${x}`);
    }
  });
  for (const door of level.doors) {
    checkPos(`puerta ${door.id}`, door);
    const floor = level.house.floors[door.floor];
    if (floor && !floor.rooms.some((room) => room.x0 === door.x && door.x > 0)) {
      errors.push(`puerta ${door.id}: x=${door.x} no está en el borde entre dos cuartos`);
    }
  }

  for (const stairs of level.stairs) {
    checkPos(`escalera ${stairs.id} (abajo)`, { floor: stairs.lowerFloor, x: stairs.lowerX });
    checkPos(`escalera ${stairs.id} (arriba)`, { floor: stairs.lowerFloor + 1, x: stairs.upperX });
  }

  const itemIds = new Set(level.items.map((item) => item.id));
  const waypointIds = new Set(level.waypoints.map((wp) => wp.id));
  checkUnique(
    "items",
    level.items.map((item) => item.id),
  );
  checkUnique(
    "bromas",
    level.pranks.map((prank) => prank.id),
  );
  checkUnique(
    "waypoints",
    level.waypoints.map((wp) => wp.id),
  );
  checkUnique(
    "escondites",
    level.hidingSpots.map((spot) => spot.id),
  );

  for (const item of level.items) checkPos(`item ${item.id}`, item);
  for (const spot of level.hidingSpots) checkPos(`escondite ${spot.id}`, spot);
  for (const wp of level.waypoints) {
    checkPos(`waypoint ${wp.id}`, wp);
    if (wp.waitSeconds < 0) errors.push(`waypoint ${wp.id}: espera negativa`);
  }
  checkUnique(
    "muebles",
    level.props.map((prop) => prop.id),
  );
  for (const prop of level.props) {
    checkPos(`mueble ${prop.id}`, prop);
    if (prop.model === undefined && prop.color === undefined) {
      errors.push(`mueble ${prop.id}: necesita "model" o "color"`);
    }
    if (prop.model !== undefined && !/(\.glb$)|(^@[a-z]+$)/.test(prop.model)) {
      errors.push(`mueble ${prop.id}: el modelo "${prop.model}" no es .glb ni un objeto "@nombre"`);
    }
    if (prop.width <= 0 || prop.height <= 0 || prop.depth <= 0) {
      errors.push(`mueble ${prop.id}: medidas inválidas`);
    }
  }

  for (const prank of level.pranks) {
    checkPos(`broma ${prank.id}`, prank);
    if (!itemIds.has(prank.itemId))
      errors.push(`broma ${prank.id}: item "${prank.itemId}" no existe`);
    if (prank.trigger.kind === "waypoint" && !waypointIds.has(prank.trigger.waypointId)) {
      errors.push(`broma ${prank.id}: waypoint "${prank.trigger.waypointId}" no existe`);
    }
  }

  const { neighbour } = level;
  checkPos("vecino (inicio)", neighbour.start);
  if (!neighbour.look.model.endsWith(".glb")) errors.push("vecino: el modelo no es .glb");
  if (neighbour.look.height <= 0 || neighbour.look.girth <= 0)
    errors.push("vecino: medidas inválidas");
  for (const [name, routine] of [
    ["rutina", neighbour.routine],
    ["rutina enojada", neighbour.angryRoutine],
  ] as const) {
    if (routine.length === 0) errors.push(`vecino: ${name} vacía`);
    for (const id of routine) {
      if (!waypointIds.has(id)) errors.push(`vecino: ${name} usa waypoint "${id}" que no existe`);
    }
  }

  checkPos("jugador (inicio)", level.player.start);
  checkPos("salida", level.exit);

  const [one, two, three] = level.scoring.starThresholds;
  if (!(one <= two && two <= three))
    errors.push("puntaje: los umbrales de estrellas deben ser crecientes");

  return errors;
}

/** Convierte datos crudos (JSON) en un nivel tipado, o falla con todos los errores juntos. */
export function loadLevel(raw: unknown): LevelDef {
  const level = raw as LevelDef;
  const errors = findLevelErrors(level);
  if (errors.length > 0) {
    throw new Error(`Nivel inválido "${level.id}":\n- ${errors.join("\n- ")}`);
  }
  return level;
}
