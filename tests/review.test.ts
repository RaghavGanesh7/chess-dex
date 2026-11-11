import { describe, expect, it } from "vitest";
import { lichessAnalysisUrl, summarizeReview } from "../services/review";
import type {
  GameAnalysisResult,
  MoveAnalysis,
} from "../services/engineAnalysisService";
import type { GameSummary } from "../services/types";

const move = (
  moveNumber: number,
  cpLoss: number,
  overrides: Partial<MoveAnalysis> = {},
): MoveAnalysis => ({
  moveNumber,
  move: `M${moveNumber}`,
  playerColor: "white",
  evalBefore: 30,
  evalAfter: 30 - cpLoss,
  bestMove: `B${moveNumber}`,
  quality: cpLoss > 200 ? "blunder" : cpLoss > 100 ? "mistake" : "good",
  cpLoss,
  ...overrides,
});

const analysis = (moves: MoveAnalysis[]): GameAnalysisResult => ({
  accuracy: 81.4,
  moveAnalyses: moves,
  summary: {
    best: 0,
    excellent: 0,
    good: moves.filter((m) => m.quality === "good").length,
    inaccuracies: 0,
    mistakes: moves.filter((m) => m.quality === "mistake").length,
    blunders: moves.filter((m) => m.quality === "blunder").length,
  },
  averageCpLoss: 42,
});

describe("summarizeReview", () => {
  it("names the move where the game turned and lists the worst mistakes first", () => {
    const review = summarizeReview(
      analysis([
        move(5, 20),
        move(12, 150),
        move(23, 310),
        move(30, 120),
        move(31, 105),
      ]),
      { result: "loss" },
    );
    expect(review.line).toBe(
      "The game turned on move 23: M23 left you clearly worse, losing about 3.1 pawns (B23 was better).",
    );
    expect(review.mistakes.map((m) => m.moveNumber)).toEqual([23, 12, 30]);
    expect(review.mistakes[0]).toMatchObject({
      played: "M23",
      better: "B23",
      pawnsLost: 3.1,
    });
    expect(review.counts).toEqual({
      blunders: 1,
      mistakes: 3,
      inaccuracies: 0,
    });
  });

  it("says when a winning position was given back", () => {
    const review = summarizeReview(
      analysis([move(18, 350, { evalBefore: 400, evalAfter: 50 })]),
      { result: "loss" },
    );
    expect(review.line).toContain(
      "gave back a winning position, losing 3.5 pawns or more",
    );
  });

  it("has something true to say when there was no single mistake", () => {
    expect(
      summarizeReview(analysis([move(1, 10), move(2, 30)]), { result: "win" })
        .line,
    ).toBe("No serious mistakes from you: a clean win.");
    expect(
      summarizeReview(analysis([move(1, 10)]), { result: "loss" }).line,
    ).toMatch(/^No single turning point/);
    expect(
      summarizeReview(analysis([move(1, 10)]), { result: "win" }).mistakes,
    ).toEqual([]);
  });
});

describe("lichessAnalysisUrl", () => {
  const base: GameSummary = {
    id: "1",
    url: "https://www.chess.com/game/live/1",
    platform: "chesscom",
    endTime: 0,
    timeClass: "blitz",
    rated: true,
    color: "black",
    opponent: "x",
    playerRating: null,
    opponentRating: null,
    result: "win",
    endReason: "resign",
    plies: 3,
    opening: null,
    pgn: '[White "a"]\n\n1. e4 {[%clk 0:03:00]} 1... c5 {[%clk 0:02:59]} 2. Nf3 0-1',
  };

  it("hands a Chess.com game to the Lichess analysis board", () => {
    expect(lichessAnalysisUrl(base)).toBe(
      "https://lichess.org/analysis/pgn/e4%20c5%20Nf3?color=black",
    );
  });

  it("links a Lichess game directly", () => {
    expect(
      lichessAnalysisUrl({
        ...base,
        platform: "lichess",
        url: "https://lichess.org/abcd1234",
      }),
    ).toBe("https://lichess.org/abcd1234/black");
  });
});

describe("accuracy", () => {
  it("scores a move by the winning chance it gave up", async () => {
    const { moveAccuracy, winChance } = await import(
      "../services/engineAnalysisService"
    );
    expect(winChance(0)).toBe(50);
    expect(winChance(300)).toBeGreaterThan(74);
    expect(winChance(-300)).toBeLessThan(26);
    expect(moveAccuracy(30, 30)).toBeCloseTo(100, 0);
    // Ten centipawns in an equal position barely matters.
    expect(moveAccuracy(20, 10)).toBeGreaterThan(95);
    // Hanging a piece from an equal position is a very bad move.
    expect(moveAccuracy(0, -300)).toBeLessThan(40);
    // Giving up 300 centipawns when already completely winning costs little winning chance.
    expect(moveAccuracy(1000, 700)).toBeGreaterThan(moveAccuracy(0, -300));
    // An improving evaluation never scores above 100.
    expect(moveAccuracy(-50, 80)).toBeLessThanOrEqual(100);
  });
});
