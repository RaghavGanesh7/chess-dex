import type {
  CardChip,
  CardView,
  ChipId,
  Color,
  DexEntry,
  EndingBreakdown,
  GameSummary,
  OpeningStat,
  Outcome,
  PlayerProfile,
  ScoutReport,
  Signal,
  TimeClass,
  TypeBadge,
} from "./types";
import { dexKey } from "./types";

/**
 * Pure scouting logic: turns a profile and a list of finished games into a
 * report, and a report into the small view model the in-page card renders.
 * No network, no storage, no chess engine.
 */

const DAY = 86_400_000;
const HOUR = 3_600_000;
/** Below this many games, type badges are not shown. */
export const MIN_GAMES_FOR_BADGES = 10;
const MIN_CLASS_GAMES = 5;

export const TIME_CLASS_LABEL: Record<TimeClass, string> = {
  bullet: "Bullet",
  blitz: "Blitz",
  rapid: "Rapid",
  daily: "Daily",
  classical: "Classical",
};

const pct = (part: number, whole: number): number =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

const emptyEndings = (): EndingBreakdown => ({
  checkmate: 0,
  resign: 0,
  timeout: 0,
  abandon: 0,
  other: 0,
});

const mostCommon = <T extends string>(values: T[]): T | null => {
  const counts = new Map<T, number>();
  let best: T | null = null;
  for (const value of values) {
    const next = (counts.get(value) ?? 0) + 1;
    counts.set(value, next);
    if (best === null || next > (counts.get(best) ?? 0)) best = value;
  }
  return best;
};

export const formatAge = (
  joinedAt: number | undefined,
  now: number,
): string | null => {
  if (!joinedAt) return null;
  const days = Math.max(0, Math.floor((now - joinedAt) / DAY));
  if (days < 1) return "today";
  if (days < 60) return `${days} day${days === 1 ? "" : "s"}`;
  const months = Math.floor(days / 30.44);
  if (months < 24) return `${months} mo`;
  return `${Math.floor(days / 365.25)} yr`;
};

const openingStats = (games: GameSummary[], color: Color): OpeningStat[] => {
  const mine = games.filter((game) => game.color === color);
  const groups = new Map<string, OpeningStat>();
  for (const game of mine) {
    if (!game.opening) continue;
    const stat = groups.get(game.opening.name) ?? {
      name: game.opening.name,
      eco: game.opening.eco,
      url: game.opening.url,
      games: 0,
      wins: 0,
      winRate: 0,
      share: 0,
    };
    stat.games += 1;
    if (game.result === "win") stat.wins += 1;
    groups.set(stat.name, stat);
  }
  return [...groups.values()]
    .map((stat) => ({
      ...stat,
      winRate: pct(stat.wins, stat.games),
      share: pct(stat.games, mine.length),
    }))
    .sort((a, b) => b.games - a.games)
    .slice(0, 3);
};

const buildSignals = (
  report: Omit<ScoutReport, "signals" | "badges" | "verdict">,
  now: number,
): Signal[] => {
  const signals: Signal[] = [];
  const { profile, rating, ratingChange, sampleSize, record } = report;
  const label = TIME_CLASS_LABEL[report.timeClass].toLowerCase();

  if (profile.flaggedByPlatform) {
    signals.push({
      id: "platform-flag",
      label: "Flagged by platform",
      detail: "The platform has marked this account for a rules violation.",
    });
  }
  if (profile.joinedAt && now - profile.joinedAt < 30 * DAY) {
    signals.push({
      id: "new-account",
      label: "New account",
      detail: `Created ${formatAge(profile.joinedAt, now)} ago.`,
    });
  }
  if (ratingChange && ratingChange.points >= 150 && ratingChange.days <= 30) {
    signals.push({
      id: "rating-jump",
      label: "Fast climb",
      detail: `Up ${ratingChange.points} points in ${Math.max(1, ratingChange.days)} day${ratingChange.days === 1 ? "" : "s"}.`,
    });
  }
  if (sampleSize >= 20 && report.winRate >= 75) {
    signals.push({
      id: "high-winrate",
      label: "High win rate",
      detail: `Won ${record.win} of the last ${sampleSize} ${label} games.`,
    });
  }
  if (rating?.best && rating.best - rating.current >= 200) {
    signals.push({
      id: "below-peak",
      label: "Well below peak",
      detail: `Peak ${rating.best}, now ${rating.current}.`,
    });
  }
  if (
    rating &&
    ((rating.games !== undefined && rating.games < 30) || rating.provisional)
  ) {
    signals.push({
      id: "few-games",
      label: "Few rated games",
      detail:
        rating.games !== undefined
          ? `Only ${rating.games} rated ${label} games, so the rating is still settling.`
          : "The rating is still provisional.",
    });
  }
  return signals;
};

const buildBadges = (
  report: Omit<ScoutReport, "signals" | "badges" | "verdict">,
  sample: GameSummary[],
): TypeBadge[] => {
  if (report.sampleSize < MIN_GAMES_FOR_BADGES) return [];
  const badges: TypeBadge[] = [];
  const { record, wins, losses, avgMoves, byColor, openings } = report;

  if (record.win >= 5 && wins.timeout / record.win >= 0.3) {
    badges.push({
      id: "flagger",
      label: "Flagger",
      basis: `${pct(wins.timeout, record.win)}% of wins come on time.`,
    });
  }
  if (record.loss >= 5 && losses.timeout / record.loss >= 0.3) {
    badges.push({
      id: "clock-burner",
      label: "Clock Burner",
      basis: `${pct(losses.timeout, record.loss)}% of losses are on time.`,
    });
  }
  if (avgMoves >= 45)
    badges.push({
      id: "grinder",
      label: "Grinder",
      basis: `Games average ${avgMoves} moves.`,
    });
  if (avgMoves > 0 && avgMoves <= 24) {
    badges.push({
      id: "sprinter",
      label: "Sprinter",
      basis: `Games average ${avgMoves} moves.`,
    });
  }
  const gambits = sample.filter(
    (game) => game.opening && /gambit/i.test(game.opening.name),
  ).length;
  if (gambits / sample.length >= 0.25) {
    badges.push({
      id: "gambiteer",
      label: "Gambiteer",
      basis: `Plays a gambit in ${pct(gambits, sample.length)}% of games.`,
    });
  }
  for (const color of ["white", "black"] as const) {
    const top = openings[color][0];
    if (top && byColor[color].games >= 6 && top.share >= 60) {
      badges.push({
        id: "specialist",
        label: "Specialist",
        basis: `Plays the ${top.name} in ${top.share}% of games as ${color === "white" ? "White" : "Black"}.`,
      });
      break;
    }
  }
  if (record.loss >= 6 && losses.resign / record.loss <= 0.2) {
    badges.push({
      id: "never-resigns",
      label: "Never Resigns",
      basis: `Resigned in ${losses.resign} of ${record.loss} losses.`,
    });
  } else if (record.loss >= 6 && losses.resign / record.loss >= 0.75) {
    badges.push({
      id: "quick-resigner",
      label: "Quick to Resign",
      basis: `Resigned in ${losses.resign} of ${record.loss} losses.`,
    });
  }
  if (byColor.white.games >= 6 && byColor.black.games >= 6) {
    const gap = byColor.white.winRate - byColor.black.winRate;
    if (Math.abs(gap) >= 25) {
      badges.push({
        id: gap > 0 ? "white-specialist" : "black-specialist",
        label: gap > 0 ? "Stronger as White" : "Stronger as Black",
        basis: `Wins ${byColor.white.winRate}% as White and ${byColor.black.winRate}% as Black.`,
      });
    }
  }
  return badges.slice(0, 4);
};

const buildVerdict = (report: Omit<ScoutReport, "verdict">): string => {
  const parts: string[] = [];
  const {
    streak,
    sessionGames,
    record,
    wins,
    losses,
    signals,
    form,
    sampleSize,
  } = report;

  if (report.gamesUnavailable) return "Recent games could not be loaded";
  if (sampleSize === 0) return "No recent games to go on";

  if (streak && streak.count >= 3 && streak.type !== "draw") {
    parts.push(
      `on a ${streak.count}-game ${streak.type === "win" ? "winning" : "losing"} streak`,
    );
  }
  if (sessionGames >= 8)
    parts.push(`${sessionGames} games in the last 3 hours`);
  if (record.loss >= 5 && losses.timeout / record.loss >= 0.3)
    parts.push("often loses on time");
  if (record.win >= 5 && wins.timeout / record.win >= 0.3)
    parts.push("wins a lot on time");
  if (record.loss >= 5 && losses.abandon / record.loss >= 0.15)
    parts.push("sometimes abandons games");
  for (const signal of signals) {
    if (signal.id === "new-account") parts.push("new account");
    if (signal.id === "rating-jump") parts.push("rating climbing fast");
    if (signal.id === "high-winrate") parts.push("winning most games lately");
  }

  if (parts.length === 0) {
    if (sampleSize < MIN_CLASS_GAMES)
      return `Only ${sampleSize} recent game${sampleSize === 1 ? "" : "s"} to go on`;
    const recent = form.slice(0, 10);
    const w = recent.filter((r) => r === "win").length;
    const l = recent.filter((r) => r === "loss").length;
    const d = recent.length - w - l;
    return `Won ${w}, lost ${l}${d ? `, drew ${d}` : ""} of the last ${recent.length}`;
  }
  const text = parts.slice(0, 3).join(" · ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export interface ScoutContext {
  /** The profile loaded but the recent games did not. */
  gamesUnavailable?: boolean;
  timeClass?: TimeClass | null;
  me?: string | null;
  now?: number;
}

export const buildReport = (
  profile: PlayerProfile,
  games: GameSummary[],
  context: ScoutContext = {},
): ScoutReport => {
  const now = context.now ?? Date.now();
  const sorted = [...games].sort((a, b) => b.endTime - a.endTime);

  let timeClass = context.timeClass ?? null;
  let timeClassSource: ScoutReport["timeClassSource"] = "page";
  if (!timeClass) {
    timeClassSource = "recent-games";
    timeClass =
      mostCommon(sorted.slice(0, 10).map((game) => game.timeClass)) ??
      (Object.keys(profile.ratings)[0] as TimeClass | undefined) ??
      "blitz";
  }

  const inClass = sorted.filter((game) => game.timeClass === timeClass);
  const sampleMixed =
    inClass.length < MIN_CLASS_GAMES && sorted.length > inClass.length;
  const sample = sampleMixed ? sorted : inClass;

  const record = { win: 0, loss: 0, draw: 0 };
  const wins = emptyEndings();
  const losses = emptyEndings();
  const colorTally = {
    white: { games: 0, wins: 0 },
    black: { games: 0, wins: 0 },
  };
  let plies = 0;
  for (const game of sample) {
    record[game.result] += 1;
    colorTally[game.color].games += 1;
    plies += game.plies;
    if (game.result === "win") {
      colorTally[game.color].wins += 1;
      if (game.endReason !== "draw") wins[game.endReason] += 1;
    } else if (game.result === "loss" && game.endReason !== "draw") {
      losses[game.endReason] += 1;
    }
  }

  const form: Outcome[] = sample.slice(0, 10).map((game) => game.result);
  let streak: ScoutReport["streak"] = null;
  if (form.length > 0) {
    let count = 1;
    while (count < sample.length && sample[count].result === sample[0].result)
      count += 1;
    streak = { type: sample[0].result, count };
  }

  let ratingChange: ScoutReport["ratingChange"] = null;
  const rated = inClass.filter(
    (game) => game.playerRating !== null && now - game.endTime <= 30 * DAY,
  );
  if (rated.length >= 5) {
    const newest = rated[0];
    const oldest = rated[rated.length - 1];
    ratingChange = {
      points: (newest.playerRating ?? 0) - (oldest.playerRating ?? 0),
      days: Math.max(1, Math.round((newest.endTime - oldest.endTime) / DAY)),
    };
  }

  let recentVsMe: ScoutReport["recentVsMe"] = null;
  const me = context.me?.trim().toLowerCase();
  if (me && me !== profile.username.toLowerCase()) {
    const versus = sorted.filter((game) => game.opponent.toLowerCase() === me);
    if (versus.length > 0) {
      recentVsMe = { win: 0, loss: 0, draw: 0 };
      // Their loss is the user's win.
      for (const game of versus) {
        recentVsMe[
          game.result === "win"
            ? "loss"
            : game.result === "loss"
              ? "win"
              : "draw"
        ] += 1;
      }
    }
  }

  const base = {
    profile,
    timeClass,
    timeClassSource,
    rating: profile.ratings[timeClass] ?? null,
    sampleSize: sample.length,
    sampleMixed,
    totalFetched: sorted.length,
    gamesUnavailable: context.gamesUnavailable ?? false,
    form,
    streak,
    record,
    winRate: pct(record.win, sample.length),
    byColor: {
      white: {
        games: colorTally.white.games,
        winRate: pct(colorTally.white.wins, colorTally.white.games),
      },
      black: {
        games: colorTally.black.games,
        winRate: pct(colorTally.black.wins, colorTally.black.games),
      },
    },
    wins,
    losses,
    avgMoves: sample.length ? Math.round(plies / sample.length / 2) : 0,
    openings: {
      white: openingStats(sample, "white"),
      black: openingStats(sample, "black"),
    },
    ratingChange,
    sessionGames: sorted.filter((game) => now - game.endTime <= 3 * HOUR)
      .length,
    recentVsMe,
    fetchedAt: now,
  };
  const signals = buildSignals(base, now);
  const badges = buildBadges(base, sample);
  const withSignals = { ...base, signals, badges };
  return { ...withSignals, verdict: buildVerdict(withSignals) };
};

/* ------------------------------------------------------------------ card -- */

const lossSummary = (report: ScoutReport): string | null => {
  const total = report.record.loss;
  if (total < 3) return null;
  const parts: Array<[string, number]> = [
    ["time", report.losses.timeout],
    ["resign", report.losses.resign],
    ["mate", report.losses.checkmate],
    ["abandon", report.losses.abandon],
  ];
  return parts
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([name, count]) => `${pct(count, total)}% ${name}`)
    .join(" · ");
};

export const h2hText = (h2h: {
  win: number;
  loss: number;
  draw: number;
}): string => `${h2h.win}W ${h2h.loss}L ${h2h.draw}D`;

export interface CardOptions {
  myColor?: Color | null;
  entry?: DexEntry | null;
  chips?: Record<ChipId, boolean>;
  now?: number;
}

export const toCardView = (
  report: ScoutReport,
  options: CardOptions = {},
): CardView => {
  const now = options.now ?? Date.now();
  const { profile, rating, timeClass } = report;
  const chips: CardChip[] = [];
  const classLabel = TIME_CLASS_LABEL[timeClass];

  if (rating) {
    const details = [
      rating.best ? `Peak ${rating.best}` : null,
      rating.games !== undefined ? `${rating.games} rated games` : null,
      rating.provisional ? "provisional" : null,
    ].filter(Boolean);
    chips.push({
      id: "rating",
      label: classLabel,
      value:
        rating.best && rating.best > rating.current
          ? `${rating.current} · peak ${rating.best}`
          : `${rating.current}`,
      title: details.join(" · ") || undefined,
    });
  } else {
    chips.push({
      id: "rating",
      label: classLabel,
      value: "Unrated",
      title: `No ${classLabel.toLowerCase()} rating yet`,
    });
  }

  if (report.form.length > 0) {
    const won = report.form.filter((result) => result === "win").length;
    const lost = report.form.filter((result) => result === "loss").length;
    const drawn = report.form.length - won - lost;
    chips.push({
      id: "form",
      label: `Last ${report.form.length}`,
      value: `${won}W ${lost}L${drawn ? ` ${drawn}D` : ""}`,
      dots: report.form,
      title: `Newest first. Over all ${report.sampleSize} games: ${report.record.win} won, ${report.record.loss} lost, ${report.record.draw} drawn (${report.winRate}% wins)`,
    });
  }

  const age = formatAge(profile.joinedAt, now);
  if (age) {
    const isNew =
      profile.joinedAt !== undefined && now - profile.joinedAt < 30 * DAY;
    chips.push({
      id: "age",
      label: "Account",
      value: age,
      tone: isNew ? "warn" : "neutral",
      title: profile.joinedAt
        ? `Joined ${new Date(profile.joinedAt).toLocaleDateString()}`
        : undefined,
    });
  }

  const lossText = lossSummary(report);
  if (lossText) {
    chips.push({
      id: "endings",
      label: "Losses",
      value: lossText,
      title: `How their ${report.record.loss} losses ended`,
    });
  }

  // The opponent plays the opposite colour to the user.
  const theirColor: Color =
    options.myColor === "white"
      ? "black"
      : options.myColor === "black"
        ? "white"
        : "white";
  const top =
    report.openings[theirColor][0] ??
    (options.myColor ? undefined : report.openings.black[0]);
  if (top) {
    const asColor = report.openings[theirColor][0] ? theirColor : "black";
    chips.push({
      id: "opening",
      label: asColor === "white" ? "As White" : "As Black",
      value: `${top.name} ${top.share}%`,
      href: top.url,
      title: `${top.games} of ${report.byColor[asColor].games} games as ${asColor === "white" ? "White" : "Black"}, wins ${top.winRate}%`,
    });
  }

  if (report.signals.length > 0) {
    chips.push({
      id: "signals",
      label: "Signals",
      value: report.signals.map((signal) => signal.label).join(" · "),
      tone: "warn",
      title: report.signals
        .map((signal) => `${signal.label}: ${signal.detail}`)
        .join("\n"),
    });
  }

  const entry = options.entry ?? null;
  const saved = entry ? entry.h2h.win + entry.h2h.loss + entry.h2h.draw : 0;
  const h2h = saved > 0 && entry ? entry.h2h : report.recentVsMe;
  if (h2h) {
    chips.push({
      id: "h2h",
      label: "You vs them",
      value: h2hText(h2h),
      tone:
        h2h.win > h2h.loss ? "good" : h2h.win < h2h.loss ? "bad" : "neutral",
      title: "Your record against this player",
    });
  }

  const enabled = options.chips;
  const visible = enabled
    ? chips.filter((chip) => enabled[chip.id] !== false)
    : chips;
  const previous = entry ? entry.encounters.length - 1 : 0;

  return {
    key: dexKey(profile.platform, profile.username),
    username: profile.username,
    platform: profile.platform,
    verdict: report.verdict,
    chips: visible,
    pill: rating ? `${rating.current}` : classLabel,
    pillDots: report.form.slice(0, 5),
    seenBefore:
      entry && previous > 0
        ? {
            entryNo: entry.entryNo,
            times: previous,
            h2h: h2hText(entry.h2h),
            tags: entry.tags,
            note: entry.note,
          }
        : null,
    entryNo: entry?.entryNo ?? null,
    sampleNote: report.gamesUnavailable
      ? "Recent games unavailable right now"
      : report.sampleMixed
        ? `${report.sampleSize} recent games, all time controls`
        : `${report.sampleSize} recent ${classLabel.toLowerCase()} games`,
  };
};
