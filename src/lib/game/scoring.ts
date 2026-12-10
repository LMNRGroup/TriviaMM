import type { Player, WinnerType } from "@/lib/types/game";

export function calculatePoints(responseTimeMs: number | null, isCorrect: boolean) {
  if (!isCorrect || responseTimeMs === null) {
    return 0;
  }

  return 1;
}

export function average(values: number[]) {
  if (values.length === 0) {
    return null;
  }

  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

/** Match-wide mean response time across finalized questions in the round. */
export function matchAverageResponseMs(
  player: Pick<Player, "matchResponseTimeSumMs" | "matchResponseTimeCount"> | null | undefined,
): number | null {
  if (!player) {
    return null;
  }

  const count = player.matchResponseTimeCount ?? 0;
  if (count <= 0) {
    return null;
  }

  const sum = player.matchResponseTimeSumMs ?? 0;
  return sum / count;
}

export function determineBattleWinner(input: {
  player1Score: number;
  player2Score: number;
  player1CorrectCount: number;
  player2CorrectCount: number;
  player1AverageMs: number | null;
  player2AverageMs: number | null;
  player1TotalMs?: number | null;
  player2TotalMs?: number | null;
}): WinnerType {
  if (input.player1Score !== input.player2Score) {
    return input.player1Score > input.player2Score ? "player1" : "player2";
  }

  if (input.player1CorrectCount !== input.player2CorrectCount) {
    return input.player1CorrectCount > input.player2CorrectCount ? "player1" : "player2";
  }

  if (input.player1TotalMs != null && input.player2TotalMs != null && input.player1TotalMs !== input.player2TotalMs) {
    return input.player1TotalMs < input.player2TotalMs ? "player1" : "player2";
  }

  if (input.player1AverageMs !== null && input.player2AverageMs !== null && input.player1AverageMs !== input.player2AverageMs) {
    return input.player1AverageMs < input.player2AverageMs ? "player1" : "player2";
  }

  return "tie";
}
