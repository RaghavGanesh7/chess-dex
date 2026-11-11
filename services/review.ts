import { analyzeGame } from "./engineAnalysisService";
import { sanMoves } from "./pgnLite";
import type { GameAnalysisResult, MoveAnalysis } from "./engineAnalysisService";
import type { GameSummary } from "./types";

/**
 * Post-game review of a FINISHED game. The engine is only ever given games
 * that came back from the platforms' archives of completed games; ChessDex
 * never evaluates a position from a game in progress.
 */

export interface KeyMistake {
  moveNumber: number;
  played: string;
  better: string;
  quality: MoveAnalysis["quality"];
  pawnsLost: number;
}

export interface ReviewSummary {
  accuracy: number;
  /** One sentence on where the game turned. */
  line: string;
  mistakes: KeyMistake[];
  counts: { blunders: number; mistakes: number; inaccuracies: number };
  cached: boolean;
}

const MAX_LOSS = 350;

const toMistake = (move: MoveAnalysis): KeyMistake => ({
  moveNumber: move.moveNumber,
  played: move.move,
  better: move.bestMove && move.bestMove !== move.move ? move.bestMove : "",
  quality: move.quality,
  pawnsLost: Math.round(move.cpLoss / 10) / 10,
});

export const summarizeReview = (
  analysis: GameAnalysisResult,
  game: Pick<GameSummary, "result">,
): ReviewSummary => {
  const serious = analysis.moveAnalyses
    .filter((move) => move.cpLoss >= 100)
    .sort((a, b) => b.cpLoss - a.cpLoss);
  const worst = serious[0];
  let line: string;
  if (worst) {
    const size =
      worst.cpLoss >= MAX_LOSS
        ? "3.5 pawns or more"
        : `about ${(worst.cpLoss / 100).toFixed(1)} pawns`;
    const better =
      worst.bestMove && worst.bestMove !== worst.move
        ? ` (${worst.bestMove} was better)`
        : "";
    // A lost advantage and a lost equal game read differently.
    const from =
      worst.evalBefore >= 150
        ? "gave back a winning position"
        : worst.evalAfter <= -150
          ? "left you clearly worse"
          : "cost you";
    line =
      from === "cost you"
        ? `The game turned on move ${worst.moveNumber}: ${worst.move} cost you ${size}${better}.`
        : `The game turned on move ${worst.moveNumber}: ${worst.move} ${from}, losing ${size}${better}.`;
  } else if (game.result === "win") {
    line = "No serious mistakes from you: a clean win.";
  } else if (game.result === "draw") {
    line = "No serious mistakes from you: a well-held game.";
  } else {
    line = `No single turning point: the position slipped gradually (about ${(analysis.averageCpLoss / 100).toFixed(2)} pawns per move).`;
  }

  return {
    accuracy: analysis.accuracy,
    line,
    mistakes: serious.slice(0, 3).map(toMistake),
    counts: {
      blunders: analysis.summary.blunders,
      mistakes: analysis.summary.mistakes,
      inaccuracies: analysis.summary.inaccuracies,
    },
    cached: analysis.isCached ?? false,
  };
};

export const reviewGame = async (
  game: GameSummary,
  onProgress?: (done: number, total: number) => void,
): Promise<ReviewSummary> => {
  if (!game.pgn) throw new Error("The moves of this game are not available.");
  const analysis = await analyzeGame(
    game.pgn,
    game.color,
    onProgress,
    game.platform,
  );
  return summarizeReview(analysis, game);
};

/** Opens the full game in Lichess's free analysis board. */
export const lichessAnalysisUrl = (game: GameSummary): string => {
  if (game.platform === "lichess") return `${game.url}/${game.color}`;
  const moves = game.pgn ? sanMoves(game.pgn) : [];
  return `https://lichess.org/analysis/pgn/${encodeURIComponent(moves.join(" "))}?color=${game.color}`;
};
