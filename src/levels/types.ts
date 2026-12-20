/** Posición lógica: piso (0 = planta baja) y coordenada horizontal en metros. */
export interface Pos {
  floor: number;
  x: number;
}

export interface RoomDef {
  id: string;
  name: string;
  x0: number;
  x1: number;
  wallColor: string;
}

export interface FloorDef {
  rooms: RoomDef[];
}

/** Escalera que une `lowerFloor` con `lowerFloor + 1`. */
export interface StairsDef {
  id: string;
  lowerFloor: number;
  lowerX: number;
  upperX: number;
}

/** Mueble decorativo hecho con formas simples. */
export interface PropDef {
  id: string;
  name: string;
  floor: number;
  x: number;
  width: number;
  height: number;
  depth: number;
  /** Profundidad del centro (0 = plano de los personajes, positivo = hacia la pared del fondo). */
  z: number;
  color: string;
}

export interface HidingSpotDef {
  id: string;
  name: string;
  floor: number;
  x: number;
}

export interface ItemDef {
  id: string;
  name: string;
  floor: number;
  x: number;
  /** Altura sobre el piso donde se dibuja (por ejemplo, arriba de una mesada). */
  elevation: number;
  /** Forma simple con la que se dibuja en el prototipo. */
  shape: "bar" | "tube";
  color: string;
}

export type PrankTrigger =
  /** Se activa cuando el vecino pasa caminando por el lugar de la broma. */
  | { kind: "walkOver" }
  /** Se activa cuando el vecino llega a un punto de su rutina. */
  | { kind: "waypoint"; waypointId: string };

export interface PrankDef {
  id: string;
  name: string;
  itemId: string;
  floor: number;
  x: number;
  trigger: PrankTrigger;
  points: number;
  reactionText: string;
  stunSeconds: number;
}

export interface WaypointDef {
  id: string;
  name: string;
  floor: number;
  x: number;
  waitSeconds: number;
  activity: string;
}

export interface NeighbourDef {
  name: string;
  start: Pos;
  speed: number;
  angrySpeed: number;
  chaseSpeed: number;
  visionRange: number;
  /** Ids de waypoints, en orden, para la rutina tranquila. */
  routine: string[];
  /** Rutina que sigue después de caer en una broma. */
  angryRoutine: string[];
}

export interface ScoringDef {
  comboWindowSeconds: number;
  comboBonus: number;
  parTimeSeconds: number;
  timeBonusPerSecond: number;
  /** Puntaje mínimo para 1, 2 y 3 estrellas. */
  starThresholds: [number, number, number];
}

export interface LevelDef {
  id: string;
  name: string;
  intro: string;
  house: {
    width: number;
    floorHeight: number;
    floors: FloorDef[];
  };
  stairs: StairsDef[];
  props: PropDef[];
  hidingSpots: HidingSpotDef[];
  items: ItemDef[];
  pranks: PrankDef[];
  waypoints: WaypointDef[];
  neighbour: NeighbourDef;
  player: { start: Pos; speed: number };
  exit: Pos;
  scoring: ScoringDef;
}
