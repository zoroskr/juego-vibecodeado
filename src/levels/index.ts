import level01 from "./level01.json";
import { loadLevel } from "./validate";
import type { LevelDef } from "./types";

export const LEVELS: readonly LevelDef[] = [loadLevel(level01)];
