/** Posición lógica: piso (0 = planta baja) y coordenada horizontal en metros. */
export interface Pos {
  floor: number;
  x: number;
}

export type WallpaperStyle = "plain" | "stripes" | "dots" | "diamonds" | "tiles";
export type FloorStyle = "wood" | "tiles" | "carpet";

export interface RoomDef {
  id: string;
  name: string;
  x0: number;
  x1: number;
  wallColor: string;
  /** Dibujo del empapelado (por defecto liso). */
  wallpaper?: WallpaperStyle;
  /** Tipo de piso (por defecto madera). */
  floorStyle?: FloorStyle;
  floorColor?: string;
  /** Centros (x) de las ventanas en la pared del fondo. */
  windows?: number[];
}

/**
 * Puerta en el tabique entre dos cuartos del mismo piso. Se abre sola cuando alguien pasa y
 * marca el límite entre cuartos: el vecino sólo te ve si estás en su mismo cuarto.
 */
export interface DoorDef {
  id: string;
  floor: number;
  /** Tiene que coincidir con el borde entre dos cuartos (`x1` de uno y `x0` del siguiente). */
  x: number;
  /** Color de la hoja (por defecto madera). */
  color?: string;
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

/** Mueble o adorno. Si tiene `model`, se dibuja con ese modelo 3D dentro de su caja. */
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
  /** Color de la caja de reemplazo si no hay modelo (o mientras carga). */
  color?: string;
  /**
   * Modelo .glb dentro de `src/assets/models/` (por ejemplo "kaykit-furniture/couch.glb"), o un
   * objeto dibujado por código: "@curtain".
   */
  model?: string;
  /** Giro en grados alrededor del eje vertical. */
  rotation?: number;
  /** Altura sobre el piso (cuadros, estantes de pared). */
  elevation?: number;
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
  /** Pose del vecino mientras espera acá (por defecto parado). */
  pose?: WaypointPose;
}

export type WaypointPose = "stand" | "sit" | "sleep";

/** Aspecto de un personaje 3D (modelo glTF animado). */
export interface CharacterLookDef {
  /** Modelo .glb dentro de `src/assets/models/`. */
  model: string;
  /** Altura en metros. */
  height: number;
  /** Ancho relativo (1 = normal, más = más panzón). */
  girth: number;
  /** Color por nombre de material del modelo (por ejemplo "Shirt": "#ffffff"). */
  colors: Record<string, string>;
  /** Materiales cuyas mallas no se dibujan (por ejemplo, un sombrero). */
  hide: string[];
}

export interface NeighbourDef {
  name: string;
  look: CharacterLookDef;
  start: Pos;
  speed: number;
  angrySpeed: number;
  chaseSpeed: number;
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
  doors: DoorDef[];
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
