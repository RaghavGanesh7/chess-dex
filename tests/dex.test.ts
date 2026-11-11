import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearDex,
  exportDex,
  getAllEntries,
  getEntry,
  importDex,
  reconcileWithGames,
  recordEncounter,
  updateEntry,
} from "../services/dex";
import type { GameSummary } from "../services/types";

const T0 = 1_794_000_000_000;

const myGame = (overrides: Partial<GameSummary>): GameSummary => ({
  id: "100",
  url: "https://www.chess.com/game/live/100",
  platform: "chesscom",
  endTime: T0 + 600_000,
  timeClass: "blitz",
  rated: true,
  color: "white",
  opponent: "Rival",
  playerRating: 1200,
  opponentRating: 1180,
  result: "win",
  endReason: "resign",
  plies: 60,
  opening: null,
  ...overrides,
});

beforeEach(async () => {
  await clearDex();
});

describe("the Dex", () => {
  it("numbers opponents in the order they are first met", async () => {
    const a = await recordEncounter({
      platform: "chesscom",
      username: "Rival",
      gameId: "100",
      at: T0,
    });
    const b = await recordEncounter({
      platform: "lichess",
      username: "Other",
      gameId: "abcd1234",
      at: T0 + 1,
    });
    expect([a.entryNo, b.entryNo]).toEqual([1, 2]);
    expect(a.key).toBe("chesscom:rival");
  });

  it("counts the same game once, however often the page reports it", async () => {
    await recordEncounter({
      platform: "chesscom",
      username: "Rival",
      gameId: "100",
      at: T0,
    });
    await recordEncounter({
      platform: "chesscom",
      username: "rival",
      gameId: "100",
      at: T0 + 5000,
    });
    const entry = await recordEncounter({
      platform: "chesscom",
      username: "Rival",
      gameId: "101",
      at: T0 + 900_000,
    });
    expect(entry.encounters.map((encounter) => encounter.gameId)).toEqual([
      "100",
      "101",
    ]);
    expect(await getAllEntries()).toHaveLength(1);
  });

  it("merges a sighting without a game id into the game that follows", async () => {
    await recordEncounter({
      platform: "chesscom",
      username: "Rival",
      gameId: null,
      at: T0,
    });
    await recordEncounter({
      platform: "chesscom",
      username: "Rival",
      gameId: null,
      at: T0 + 30_000,
    });
    const entry = await recordEncounter({
      platform: "chesscom",
      username: "Rival",
      gameId: "100",
      at: T0 + 60_000,
    });
    expect(entry.encounters).toHaveLength(1);
    expect(entry.encounters[0].gameId).toBe("100");
  });

  it("fills in results from the user’s finished games and keeps the head-to-head", async () => {
    await recordEncounter({
      platform: "chesscom",
      username: "Rival",
      gameId: "100",
      at: T0,
    });
    await recordEncounter({
      platform: "chesscom",
      username: "Rival",
      gameId: "101",
      at: T0 + 900_000,
    });
    const changed = await reconcileWithGames("chesscom", [
      myGame({ id: "100", result: "win" }),
      myGame({
        id: "101",
        result: "loss",
        color: "black",
        endTime: T0 + 1_500_000,
      }),
      myGame({ id: "555", opponent: "Stranger" }),
    ]);
    expect(changed).toBe(1);
    const entry = await getEntry("chesscom:rival");
    expect(entry?.h2h).toEqual({ win: 1, loss: 1, draw: 0 });
    expect(entry?.encounters[1]).toMatchObject({
      result: "loss",
      myColor: "black",
      timeClass: "blitz",
    });
    // Strangers are not added: the Dex only holds opponents the card was shown for.
    expect(await getEntry("chesscom:stranger")).toBeUndefined();
    // Running it again changes nothing.
    expect(
      await reconcileWithGames("chesscom", [
        myGame({ id: "100", result: "win" }),
      ]),
    ).toBe(0);
  });

  it("adds later games against a known opponent, but not games from before they were met", async () => {
    await recordEncounter({
      platform: "chesscom",
      username: "Rival",
      gameId: "100",
      at: T0,
    });
    await reconcileWithGames("chesscom", [
      myGame({ id: "90", endTime: T0 - 86_400_000, result: "loss" }),
      myGame({ id: "100", result: "draw", endReason: "draw" }),
      myGame({ id: "120", endTime: T0 + 3_600_000, result: "win" }),
    ]);
    const entry = await getEntry("chesscom:rival");
    expect(entry?.encounters.map((encounter) => encounter.gameId)).toEqual([
      "100",
      "120",
    ]);
    expect(entry?.h2h).toEqual({ win: 1, loss: 0, draw: 1 });
  });

  it("keeps notes and tags tidy", async () => {
    await recordEncounter({
      platform: "chesscom",
      username: "Rival",
      gameId: "100",
      at: T0,
    });
    const entry = await updateEntry("chesscom:rival", {
      note: "plays the London",
      tags: [" rematch ", "rematch", "", "tough"],
    });
    expect(entry?.note).toBe("plays the London");
    expect(entry?.tags).toEqual(["rematch", "tough"]);
    expect(await updateEntry("chesscom:nobody", { note: "x" })).toBeUndefined();
  });

  it("round-trips through export and import without losing notes or double-counting games", async () => {
    await recordEncounter({
      platform: "chesscom",
      username: "Rival",
      gameId: "100",
      at: T0,
    });
    await reconcileWithGames("chesscom", [
      myGame({ id: "100", result: "win" }),
    ]);
    await updateEntry("chesscom:rival", { note: "keep me", tags: ["tough"] });
    const backup = JSON.parse(JSON.stringify(await exportDex()));

    await clearDex();
    expect(await importDex(backup)).toBe(1);
    expect(await importDex(backup)).toBe(1);
    const entry = await getEntry("chesscom:rival");
    expect(entry).toMatchObject({
      note: "keep me",
      tags: ["tough"],
      entryNo: 1,
      h2h: { win: 1, loss: 0, draw: 0 },
    });
    expect(entry?.encounters).toHaveLength(1);
  });

  it("rejects files that are not a Dex export", async () => {
    await expect(importDex({ hello: "world" })).rejects.toThrow(
      "not a ChessDex export",
    );
    expect(await importDex({ entries: [{ nonsense: true }, null, "x"] })).toBe(
      0,
    );
  });
});
