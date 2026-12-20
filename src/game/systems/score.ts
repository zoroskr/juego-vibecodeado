import type { GameResult, GameState } from "../state";

export function computeResult(state: GameState): GameResult {
  const { scoring } = state.level;
  const { prankPoints, comboBonus } = state.score;
  const timeBonus =
    state.status === "won"
      ? Math.max(0, Math.round((scoring.parTimeSeconds - state.time) * scoring.timeBonusPerSecond))
      : 0;
  const total = state.status === "won" ? prankPoints + comboBonus + timeBonus : 0;
  const stars = scoring.starThresholds.filter((threshold) => total >= threshold).length;
  return { prankPoints, comboBonus, timeBonus, total, stars };
}
