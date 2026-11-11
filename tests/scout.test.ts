import { describe, expect, it } from "vitest";
import { buildReport, formatAge, toCardView } from "../services/scout";
import { resolveTimeClass } from "../services/scoutService";
import type {
  EndReason,
  GameSummary,
  Outcome,
  PlayerProfile,
  TimeClass,
} from "../services/types";

const NOW = Date.UTC(2026, 10, 11, 12);
const DAY = 86_400_000;
const HOUR = 3_600_000;

const profile = (overrides: Partial<PlayerProfile> = {}): PlayerProfile => ({
  platform: "chesscom",
  username: "opp",
  url: "https://www.chess.com/member/opp",
  joinedAt: NOW - 800 * DAY,
  ratings: {
    blitz: { current: 1184, best: 1260, games: 900 },
    rapid: { current: 1350, best: 1400, games: 120 },
  },
  ...overrides,
});

let seq = 0;
const game = (
  result: Outcome,
  options: Partial<GameSummary> & {
    hoursAgo?: number;
    reason?: EndReason;
  } = {},
): GameSummary => {
  seq += 1;
  const { hoursAgo = seq * 5, reason, ...rest } = options;
  return {
    id: `g${seq}`,
    url: `https://www.chess.com/game/live/${seq}`,
    platform: "chesscom",
    endTime: NOW - hoursAgo * HOUR,
    timeClass: "blitz",
    rated: true,
    color: seq % 2 ? "white" : "black",
    opponent: `other${seq}`,
    playerRating: 1184,
    opponentRating: 1190,
    result,
    endReason: reason ?? (result === "draw" ? "draw" : "resign"),
    plies: 60,
    opening: {
      name: "Italian Game",
      url: "https://www.chess.com/openings/Italian-Game",
    },
    ...rest,
  };
};

const many = (
  results: Outcome[],
  options: Parameters<typeof game>[1] = {},
): GameSummary[] =>
  results.map((result, i) =>
    game(result, { hoursAgo: (i + 1) * 5, ...options }),
  );

describe("buildReport", () => {
  it("centres on the time control being played and reports its rating", () => {
    const games = [
      ...many(["win", "loss", "win", "win", "loss", "draw"]),
      ...many(["win", "win"], { timeClass: "rapid" }),
    ];
    const report = buildReport(profile(), games, {
      timeClass: "blitz",
      now: NOW,
    });
    expect(report.timeClass).toBe("blitz");
    expect(report.timeClassSource).toBe("page");
    expect(report.rating).toEqual({ current: 1184, best: 1260, games: 900 });
    expect(report.sampleSize).toBe(6);
    expect(report.sampleMixed).toBe(false);
    expect(report.record).toEqual({ win: 3, loss: 2, draw: 1 });
    expect(report.winRate).toBe(50);
  });

  it("guesses the time control from recent games when the page does not say", () => {
    const games = [
      ...many(["win", "loss", "win"], { timeClass: "rapid" }),
      ...many(["loss"], { hoursAgo: 90 }),
    ];
    const report = buildReport(profile(), games, { now: NOW });
    expect(report.timeClass).toBe("rapid");
    expect(report.timeClassSource).toBe("recent-games");
    expect(report.rating?.current).toBe(1350);
  });

  it("uses all games, and says so, when the time control has too few", () => {
    const games = [
      ...many(["win", "loss"]),
      ...many(["win", "win", "loss", "win"], { timeClass: "rapid" }),
    ];
    const report = buildReport(profile(), games, {
      timeClass: "blitz",
      now: NOW,
    });
    expect(report.sampleMixed).toBe(true);
    expect(report.sampleSize).toBe(6);
  });

  it("reports form newest first and the current streak", () => {
    const report = buildReport(
      profile(),
      many(["loss", "loss", "loss", "loss", "win", "draw", "win"]),
      { timeClass: "blitz", now: NOW },
    );
    expect(report.form.slice(0, 5)).toEqual([
      "loss",
      "loss",
      "loss",
      "loss",
      "win",
    ]);
    expect(report.streak).toEqual({ type: "loss", count: 4 });
    expect(report.verdict).toMatch(/^On a 4-game losing streak/);
  });

  it("counts how wins and losses end", () => {
    const games = [
      ...many(["loss", "loss", "loss"], { reason: "timeout" }),
      ...many(["loss", "loss"], { reason: "resign" }),
      ...many(["win", "win"], { reason: "checkmate" }),
    ];
    const report = buildReport(profile(), games, {
      timeClass: "blitz",
      now: NOW,
    });
    expect(report.losses).toMatchObject({ timeout: 3, resign: 2 });
    expect(report.wins).toMatchObject({ checkmate: 2 });
    expect(report.verdict).toBe("Often loses on time");
  });

  it("ranks openings per colour with share and win rate", () => {
    const games = [
      ...many(["win", "win", "loss"], {
        color: "black",
        opening: { name: "Caro-Kann Defense" },
      }),
      ...many(["loss"], {
        color: "black",
        opening: { name: "Sicilian Defense" },
      }),
      ...many(["win", "win"], {
        color: "white",
        opening: { name: "London System" },
      }),
    ];
    const report = buildReport(profile(), games, {
      timeClass: "blitz",
      now: NOW,
    });
    expect(report.openings.black[0]).toMatchObject({
      name: "Caro-Kann Defense",
      games: 3,
      share: 75,
      winRate: 67,
    });
    expect(report.openings.white[0]).toMatchObject({
      name: "London System",
      share: 100,
    });
  });

  it("finds the user’s record inside the opponent’s recent games", () => {
    const games = [
      ...many(["win", "loss"], { opponent: "Me" }),
      ...many(["win", "win", "win"]),
    ];
    const report = buildReport(profile(), games, {
      timeClass: "blitz",
      me: "me",
      now: NOW,
    });
    // Their win is my loss.
    expect(report.recentVsMe).toEqual({ win: 1, loss: 1, draw: 0 });
  });

  it("describes an unremarkable run plainly", () => {
    const report = buildReport(
      profile(),
      many(["win", "loss", "win", "draw", "loss", "win", "win"]),
      { timeClass: "blitz", now: NOW },
    );
    expect(report.verdict).toBe("Won 4, lost 2, drew 1 of the last 7");
  });

  it("still reports rating and age when the recent games could not be fetched", () => {
    const report = buildReport(profile(), [], {
      timeClass: "blitz",
      gamesUnavailable: true,
      now: NOW,
    });
    expect(report.verdict).toBe("Recent games could not be loaded");
    const card = toCardView(report, { now: NOW });
    expect(card.chips.map((chip) => chip.id)).toEqual(["rating", "age"]);
    expect(card.sampleNote).toBe("Recent games unavailable right now");
  });

  it("copes with a player who has no games", () => {
    const report = buildReport(profile({ ratings: {} }), [], { now: NOW });
    expect(report.sampleSize).toBe(0);
    expect(report.rating).toBeNull();
    expect(report.verdict).toBe("No recent games to go on");
    expect(report.badges).toEqual([]);
  });
});

describe("signals", () => {
  const ids = (report: ReturnType<typeof buildReport>) =>
    report.signals.map((signal) => signal.id);

  it("raises nothing for an ordinary established account", () => {
    const report = buildReport(
      profile({
        ratings: { blitz: { current: 1184, best: 1260, games: 900 } },
      }),
      many(["win", "loss", "win", "loss", "draw", "loss"]),
      {
        timeClass: "blitz",
        now: NOW,
      },
    );
    expect(ids(report)).toEqual([]);
  });

  it("notes a new account, a fast climb and an unusual win rate, without calling anyone a cheater", () => {
    const results: Outcome[] = Array.from({ length: 24 }, (_, i) =>
      i % 8 === 7 ? "loss" : "win",
    );
    const games = results.map((result, i) =>
      game(result, { hoursAgo: (i + 1) * 6, playerRating: 1500 - i * 10 }),
    );
    const report = buildReport(
      profile({
        joinedAt: NOW - 9 * DAY,
        ratings: { blitz: { current: 1500, games: 24 } },
      }),
      games,
      {
        timeClass: "blitz",
        now: NOW,
      },
    );
    expect(ids(report)).toEqual([
      "new-account",
      "rating-jump",
      "high-winrate",
      "few-games",
    ]);
    const text = JSON.stringify(report.signals) + report.verdict;
    expect(text).not.toMatch(/cheat|suspicious|smurf|risk/i);
  });

  it("notes a rating far below peak and a platform flag", () => {
    const report = buildReport(
      profile({
        flaggedByPlatform: true,
        ratings: { blitz: { current: 1000, best: 1400, games: 500 } },
      }),
      many(["win", "loss", "loss", "win", "loss"]),
      { timeClass: "blitz", now: NOW },
    );
    expect(ids(report)).toEqual(["platform-flag", "below-peak"]);
  });
});

describe("type badges", () => {
  it("shows none below ten games, whatever the stats say", () => {
    const report = buildReport(
      profile(),
      many(
        ["loss", "loss", "loss", "loss", "loss", "loss", "win", "win", "win"],
        { reason: "timeout" },
      ),
      {
        timeClass: "blitz",
        now: NOW,
      },
    );
    expect(report.sampleSize).toBe(9);
    expect(report.badges).toEqual([]);
  });

  it("derives badges from measured stats and states the basis", () => {
    const games = [
      ...many(["win", "win", "win", "win", "win", "win"], {
        reason: "timeout",
        plies: 100,
        color: "white",
        opening: { name: "London System" },
      }),
      ...many(["loss", "loss", "loss", "loss", "loss", "loss"], {
        reason: "checkmate",
        plies: 96,
        color: "black",
        opening: { name: "King's Gambit" },
      }),
    ];
    const report = buildReport(profile(), games, {
      timeClass: "blitz",
      now: NOW,
    });
    const labels = report.badges.map((badge) => badge.label);
    expect(labels).toContain("Flagger");
    expect(labels).toContain("Grinder");
    expect(report.badges.find((badge) => badge.id === "flagger")?.basis).toBe(
      "100% of wins come on time.",
    );
    expect(report.badges.length).toBeLessThanOrEqual(4);
    for (const badge of report.badges) expect(badge.basis).toMatch(/\d/);
  });
});

describe("toCardView", () => {
  const games = many(
    [
      "loss",
      "loss",
      "loss",
      "win",
      "draw",
      "win",
      "loss",
      "win",
      "win",
      "loss",
      "win",
      "loss",
    ],
    { color: "black", opening: { name: "Caro-Kann Defense", url: "u" } },
  );
  const report = buildReport(profile(), games, {
    timeClass: "blitz",
    now: NOW,
  });

  it("gives a verdict and at most the agreed chips", () => {
    const card = toCardView(report, { myColor: "white", now: NOW });
    expect(card.verdict).toBe(report.verdict);
    expect(card.chips.map((chip) => chip.id)).toEqual([
      "rating",
      "form",
      "age",
      "endings",
      "opening",
    ]);
    expect(card.chips[0]).toMatchObject({
      label: "Blitz",
      value: "1184 · peak 1260",
    });
    expect(card.chips[1].dots).toHaveLength(10);
    expect(card.chips[1]).toMatchObject({
      label: "Last 10",
      value: "4W 5L 1D",
    });
    expect(card.chips[2].value).toBe("2 yr");
    expect(card.pill).toBe("1184");
    expect(card.sampleNote).toBe("12 recent blitz games");
  });

  it("shows the opening they play against the user’s colour", () => {
    const opening = toCardView(report, {
      myColor: "white",
      now: NOW,
    }).chips.find((chip) => chip.id === "opening");
    expect(opening).toMatchObject({
      label: "As Black",
      value: "Caro-Kann Defense 100%",
      href: "u",
    });
  });

  it("respects the chips the user switched off", () => {
    const card = toCardView(report, {
      now: NOW,
      chips: {
        rating: true,
        form: false,
        age: false,
        endings: true,
        opening: false,
        signals: true,
        h2h: true,
      },
    });
    expect(card.chips.map((chip) => chip.id)).toEqual(["rating", "endings"]);
  });

  it("marks a rematch from the saved Dex entry", () => {
    const card = toCardView(report, {
      now: NOW,
      entry: {
        key: "chesscom:opp",
        platform: "chesscom",
        username: "opp",
        entryNo: 42,
        firstSeen: NOW - DAY,
        lastSeen: NOW,
        encounters: [
          { gameId: "1", at: NOW - DAY, result: "win" },
          { gameId: "2", at: NOW - HOUR, result: "loss" },
          { gameId: "3", at: NOW },
        ],
        h2h: { win: 1, loss: 1, draw: 0 },
        note: "likes the Caro",
        tags: ["rematch"],
        snapshot: { badges: [] },
      },
    });
    expect(card.entryNo).toBe(42);
    expect(card.seenBefore).toEqual({
      entryNo: 42,
      times: 2,
      h2h: "1W 1L 0D",
      tags: ["rematch"],
      note: "likes the Caro",
    });
    expect(card.chips.find((chip) => chip.id === "h2h")?.value).toBe(
      "1W 1L 0D",
    );
  });

  it("does not claim a rematch on a first meeting", () => {
    const card = toCardView(report, {
      now: NOW,
      entry: {
        key: "chesscom:opp",
        platform: "chesscom",
        username: "opp",
        entryNo: 7,
        firstSeen: NOW,
        lastSeen: NOW,
        encounters: [{ gameId: "1", at: NOW }],
        h2h: { win: 0, loss: 0, draw: 0 },
        note: "",
        tags: [],
        snapshot: { badges: [] },
      },
    });
    expect(card.seenBefore).toBeNull();
    expect(card.entryNo).toBe(7);
  });
});

describe("helpers", () => {
  it("formats account age", () => {
    expect(formatAge(NOW - 12 * DAY, NOW)).toBe("12 days");
    expect(formatAge(NOW - 200 * DAY, NOW)).toBe("6 mo");
    expect(formatAge(NOW - 1100 * DAY, NOW)).toBe("3 yr");
    expect(formatAge(undefined, NOW)).toBeNull();
  });

  it("matches the rating shown on the page to a time control", () => {
    const p = profile();
    expect(resolveTimeClass(p, "rapid", 1184)).toBe("rapid");
    expect(resolveTimeClass(p, null, 1184)).toBe("blitz");
    expect(resolveTimeClass(p, null, 1362)).toBe("rapid");
    expect(resolveTimeClass(p, null, 2000)).toBeNull();
    expect(resolveTimeClass(p, null, null)).toBeNull();
    const none: TimeClass | null = resolveTimeClass(
      profile({ ratings: {} }),
      null,
      1200,
    );
    expect(none).toBeNull();
  });
});
