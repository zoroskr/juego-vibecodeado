import type { LevelDef, Pos } from "../levels/types";

/** Tramo de escalera en curso: `progress` va de 0 a 1. */
export interface Climb {
  stairsId: string;
  direction: "up" | "down";
  progress: number;
}

/** Algo que camina por la casa: el pibe o el vecino. */
export interface Walker {
  pos: Pos;
  climb: Climb | null;
  facing: 1 | -1;
}

export interface PlayerState extends Walker {
  inventory: string[];
  hiddenIn: string | null;
  /** Se escondió con el vecino en el mismo cuarto: lo vio y el escondite no sirve. */
  seenHiding: boolean;
}

export type NeighbourMode = "walking" | "waiting" | "stunned" | "chasing" | "searching";

export interface NeighbourState extends Walker {
  mode: NeighbourMode;
  angry: boolean;
  routineIndex: number;
  timer: number;
  lastSeen: Pos | null;
  /** Texto del globito sobre la cabeza (actividad, reacción, "¡Eh!"). */
  bubble: string | null;
}

export type ItemStatus = "inWorld" | "held" | "used";
export type PrankStatus = "pending" | "armed" | "done";

/** Estado de una puerta: cuánto está abierta (0..1) y hacia qué lado gira la hoja. */
export interface DoorState {
  open: number;
  side: 1 | -1;
}

export type GameStatus = "playing" | "won" | "lost";

export type GameEvent =
  | { type: "pickedUp"; itemId: string }
  | { type: "prankArmed"; prankId: string }
  | { type: "prankTriggered"; prankId: string; combo: boolean }
  | { type: "spotted" }
  | { type: "lostTrack" }
  | { type: "hid"; spotId: string }
  | { type: "unhid" }
  | { type: "caught" }
  | { type: "escaped" }
  | { type: "hint"; text: string };

export interface ScoreState {
  prankPoints: number;
  comboBonus: number;
  combos: number;
  lastPrankTime: number | null;
}

export interface GameResult {
  prankPoints: number;
  comboBonus: number;
  timeBonus: number;
  total: number;
  stars: number;
}

export interface GameState {
  level: LevelDef;
  time: number;
  status: GameStatus;
  player: PlayerState;
  neighbour: NeighbourState;
  items: Record<string, ItemStatus>;
  pranks: Record<string, PrankStatus>;
  doors: Record<string, DoorState>;
  score: ScoreState;
  /** Eventos del último paso de simulación, para sonido, HUD y efectos. */
  events: GameEvent[];
  result: GameResult | null;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  /** Se presionó la tecla de acción en este paso (flanco, no mantenida). */
  interact: boolean;
}

export const NO_INPUT: InputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  interact: false,
};

export function createGameState(level: LevelDef): GameState {
  return {
    level,
    time: 0,
    status: "playing",
    player: {
      pos: { ...level.player.start },
      climb: null,
      facing: 1,
      inventory: [],
      hiddenIn: null,
      seenHiding: false,
    },
    neighbour: {
      pos: { ...level.neighbour.start },
      climb: null,
      facing: -1,
      mode: "walking",
      angry: false,
      routineIndex: 0,
      timer: 0,
      lastSeen: null,
      bubble: null,
    },
    items: Object.fromEntries(level.items.map((item) => [item.id, "inWorld" as const])),
    pranks: Object.fromEntries(level.pranks.map((prank) => [prank.id, "pending" as const])),
    doors: Object.fromEntries(
      level.doors.map((door) => [door.id, { open: 0, side: 1 } satisfies DoorState]),
    ),
    score: { prankPoints: 0, comboBonus: 0, combos: 0, lastPrankTime: null },
    events: [],
    result: null,
  };
}
