import { describe, expect, it } from "vitest";
import { normalizeChessComGame } from "../services/chesscom";
import { normalizeLichessGame } from "../services/lichess";
import {
  getOpeningFromEco,
  openingFromChessComUrl,
  openingFromLichessName,
} from "../services/openings";
import {
  countPlies,
  pgnFromSanMoves,
  pgnHeader,
  sanMoves,
} from "../services/pgnLite";
import type { RawChessComGame } from "../services/chesscom";

const PGN = `[Event "Live Chess"]
[White "Hikaru"]
[Black "pouya21"]
[Result "1-0"]
[ECO "A36"]
[ECOUrl "https://www.chess.com/openings/English-Opening-Fianchetto-Ultra-Symmetrical-Line-5.d3-e6"]
[Termination "Hikaru won by resignation"]

1. c4 {[%clk 0:04:59.9]} 1... c5 {[%clk 0:04:58.7]} 2. g3 {[%clk 0:04:58.5]} 2... g6 {[%clk 0:04:57.9]} 3. Bg2 {[%clk 0:04:57.4]} 1-0`;

const rawGame = (
  overrides: Partial<RawChessComGame> = {},
): RawChessComGame => ({
  url: "https://www.chess.com/game/live/188647699045",
  pgn: PGN,
  end_time: 1794334422,
  rated: true,
  time_class: "blitz",
  rules: "chess",
  white: { rating: 3464, result: "win", username: "Hikaru" },
  black: { rating: 3093, result: "resigned", username: "pouya21" },
  ...overrides,
});

describe("PGN helpers", () => {
  it("reads headers and counts half-moves, ignoring clock comments", () => {
    expect(pgnHeader(PGN, "ECO")).toBe("A36");
    expect(sanMoves(PGN)).toEqual(["c4", "c5", "g3", "g6", "Bg2"]);
    expect(countPlies(PGN)).toBe(5);
    expect(countPlies("1.e4 e5 2.Nf3 Nc6 *")).toBe(4);
  });

  it("builds a loadable PGN from a move list", () => {
    expect(
      pgnFromSanMoves("e4 e5 Nf3", { White: "a", Black: "b", Result: "1-0" }),
    ).toBe('[White "a"]\n[Black "b"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 1-0');
  });
});

describe("opening names", () => {
  it("cuts a Chess.com opening URL down to the family", () => {
    const cases: Array<[string, string]> = [
      ["Sicilian-Defense-Open-Najdorf-Variation-6.Be2", "Sicilian Defense"],
      ["Kings-Indian-Defense-Normal-Variation", "King's Indian Defense"],
      [
        "Queens-Gambit-Declined-Three-Knights-Variation",
        "Queen's Gambit Declined",
      ],
      ["Queens-Gambit-Accepted", "Queen's Gambit Accepted"],
      ["Italian-Game-Two-Knights-Defense", "Italian Game"],
      ["London-System", "London System"],
      ["Caro-Kann-Defense-Advance-Variation", "Caro-Kann Defense"],
      ["Ruy-Lopez-Opening-Morphy-Defense", "Ruy Lopez"],
      ["Petrovs-Defense", "Petrov's Defense"],
      ["Nimzo-Indian-Defense-Normal-Variation", "Nimzo-Indian Defense"],
      ["Semi-Slav-Defense", "Semi-Slav Defense"],
      ["Old-Indian-Defense", "Old Indian Defense"],
      [
        "English-Opening-Fianchetto-Ultra-Symmetrical-Line-5.d3-e6",
        "English Opening",
      ],
    ];
    for (const [slug, name] of cases) {
      expect(
        openingFromChessComUrl(`https://www.chess.com/openings/${slug}`)?.name,
      ).toBe(name);
    }
    expect(
      openingFromChessComUrl(
        "https://www.chess.com/openings/Sicilian-Defense-Open",
      )?.url,
    ).toBe("https://www.chess.com/openings/Sicilian-Defense");
    expect(openingFromChessComUrl(undefined)).toBeNull();
  });

  it("takes the family from a Lichess name and falls back to ECO ranges", () => {
    expect(
      openingFromLichessName("Sicilian Defense: Najdorf Variation"),
    ).toEqual({
      name: "Sicilian Defense",
      url: "https://lichess.org/opening/Sicilian_Defense",
    });
    expect(getOpeningFromEco("B90")).toBe("Sicilian Defense");
    expect(getOpeningFromEco("C50")).toBe("Italian Game");
    expect(getOpeningFromEco("D85")).toBe("Grunfeld Defense");
    expect(getOpeningFromEco(undefined)).toBeNull();
  });
});

describe("Chess.com game normalisation", () => {
  it("describes a loss by resignation from the loser’s side", () => {
    const game = normalizeChessComGame(rawGame(), "pouya21");
    expect(game).toMatchObject({
      id: "188647699045",
      color: "black",
      result: "loss",
      endReason: "resign",
      opponent: "Hikaru",
      playerRating: 3093,
      opponentRating: 3464,
      timeClass: "blitz",
      plies: 5,
      opening: { name: "English Opening", eco: "A36" },
    });
    expect(game?.endTime).toBe(1794334422000);
    expect(game?.pgn).toBeUndefined();
  });

  it("describes the same game as a win, with the reason taken from the loser", () => {
    expect(normalizeChessComGame(rawGame(), "HIKARU")).toMatchObject({
      color: "white",
      result: "win",
      endReason: "resign",
    });
  });

  it("maps timeouts, abandonment and draws", () => {
    const flagged = rawGame({
      white: { result: "timeout", username: "a" },
      black: { result: "win", username: "b" },
    });
    expect(normalizeChessComGame(flagged, "a")).toMatchObject({
      result: "loss",
      endReason: "timeout",
    });
    expect(normalizeChessComGame(flagged, "b")).toMatchObject({
      result: "win",
      endReason: "timeout",
    });
    const left = rawGame({
      white: { result: "win", username: "a" },
      black: { result: "abandoned", username: "b" },
    });
    expect(normalizeChessComGame(left, "b")).toMatchObject({
      result: "loss",
      endReason: "abandon",
    });
    const drawn = rawGame({
      white: { result: "repetition", username: "a" },
      black: { result: "repetition", username: "b" },
    });
    expect(normalizeChessComGame(drawn, "a")).toMatchObject({
      result: "draw",
      endReason: "draw",
    });
  });

  it("skips variants and games the player was not in", () => {
    expect(
      normalizeChessComGame(rawGame({ rules: "chess960" }), "Hikaru"),
    ).toBeNull();
    expect(normalizeChessComGame(rawGame(), "someone_else")).toBeNull();
  });
});

describe("Lichess game normalisation", () => {
  const raw = {
    id: "V7GjQJad",
    rated: true,
    variant: "standard",
    speed: "blitz",
    createdAt: 1794337124485,
    lastMoveAt: 1794337488632,
    status: "outoftime",
    winner: "white" as const,
    players: {
      white: { user: { name: "Ivan124" }, rating: 2788 },
      black: { user: { name: "canc3111" }, rating: 2781 },
    },
    opening: {
      eco: "B54",
      name: "Sicilian Defense: Modern Variations, Main Line",
    },
    moves: "e4 c5 Nf3 d6",
  };

  it("normalises a finished game", () => {
    expect(normalizeLichessGame(raw, "canc3111")).toMatchObject({
      id: "V7GjQJad",
      url: "https://lichess.org/V7GjQJad",
      color: "black",
      result: "loss",
      endReason: "timeout",
      opponent: "Ivan124",
      timeClass: "blitz",
      plies: 4,
      opening: { name: "Sicilian Defense", eco: "B54" },
    });
  });

  it("never returns a game that is still being played", () => {
    expect(
      normalizeLichessGame(
        { ...raw, status: "started", winner: undefined },
        "canc3111",
      ),
    ).toBeNull();
    expect(
      normalizeLichessGame(
        { ...raw, status: "created", winner: undefined },
        "canc3111",
      ),
    ).toBeNull();
    expect(
      normalizeLichessGame(
        { ...raw, status: "aborted", winner: undefined },
        "canc3111",
      ),
    ).toBeNull();
  });

  it("skips variants and keeps a PGN only when asked", () => {
    expect(
      normalizeLichessGame({ ...raw, variant: "atomic" }, "canc3111"),
    ).toBeNull();
    expect(normalizeLichessGame(raw, "canc3111", true)?.pgn).toContain(
      "1. e4 c5 2. Nf3 d6 1-0",
    );
  });
});
