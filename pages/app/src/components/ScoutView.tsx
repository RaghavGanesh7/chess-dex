import { EntryNotes } from "./EntryNotes";
import {
  Button,
  Empty,
  FormDots,
  inputClass,
  Record3,
  Section,
  selectClass,
  Tag,
} from "./ui";
import { getEntry, onDexChanged } from "../../../../services/dex";
import {
  MIN_GAMES_FOR_BADGES,
  TIME_CLASS_LABEL,
} from "../../../../services/scout";
import { dexKey } from "../../../../services/types";
import { scoutPlayer, useCurrentScout } from "../hooks";
import { entryNumber, flag, pct, PLATFORM_LABEL, timeAgo } from "../lib";
import { useEffect, useState } from "react";
import type {
  DexEntry,
  EndingBreakdown,
  OpeningStat,
  Platform,
  ScoutReport,
  TimeClass,
} from "../../../../services/types";
import type { FormEvent } from "react";

const PlayerSearch = ({ defaultPlatform }: { defaultPlatform: Platform }) => {
  const [platform, setPlatform] = useState<Platform>(defaultPlatform);
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => setPlatform(defaultPlatform), [defaultPlatform]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!username.trim() || busy) return;
    setBusy(true);
    try {
      await scoutPlayer(platform, username.trim());
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="flex gap-1.5"
      role="search"
      aria-label="Scout any player"
    >
      <select
        className={selectClass}
        value={platform}
        aria-label="Site"
        onChange={(event) => setPlatform(event.target.value as Platform)}
      >
        <option value="chesscom">Chess.com</option>
        <option value="lichess">Lichess</option>
      </select>
      <input
        className={inputClass}
        value={username}
        placeholder="Scout any username"
        aria-label="Username"
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => setUsername(event.target.value)}
      />
      <Button
        type="submit"
        variant="primary"
        disabled={busy || !username.trim()}
      >
        {busy ? "…" : "Scout"}
      </Button>
    </form>
  );
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-xs text-muted">{label}</dt>
    <dd className="text-sm font-medium text-fg">{value}</dd>
  </div>
);

const EndingsTable = ({ report }: { report: ScoutReport }) => {
  const columns: Array<[keyof EndingBreakdown, string]> = [
    ["checkmate", "Checkmate"],
    ["resign", "Resignation"],
    ["timeout", "On time"],
    ["abandon", "Abandoned"],
  ];
  const rows: Array<[string, EndingBreakdown, number]> = [
    ["Wins", report.wins, report.record.win],
    ["Losses", report.losses, report.record.loss],
  ];
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-xs text-muted">
          <th className="py-1 text-left font-medium" scope="col">
            <span className="sr-only">Result</span>
          </th>
          {columns.map(([key, label]) => (
            <th key={key} className="py-1 text-right font-medium" scope="col">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, breakdown, total]) => (
          <tr key={label} className="border-t border-line">
            <th className="py-1 text-left font-medium" scope="row">
              {label} <span className="font-normal text-muted">({total})</span>
            </th>
            {columns.map(([key]) => (
              <td key={key} className="py-1 text-right tabular-nums">
                {total > 0 ? `${pct(breakdown[key], total)}%` : "–"}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const OpeningList = ({
  title,
  openings,
  highlight,
}: {
  title: string;
  openings: OpeningStat[];
  highlight: boolean;
}) => (
  <div>
    <h3 className="mb-1 text-xs font-medium text-muted">
      {title}
      {highlight ? <span className="ml-1 text-fg">· this game</span> : null}
    </h3>
    {openings.length === 0 ? (
      <p className="text-sm text-muted">No games.</p>
    ) : (
      <ul className="space-y-1">
        {openings.map((opening) => (
          <li
            key={opening.name}
            className="flex items-baseline justify-between gap-2 text-sm"
          >
            {opening.url ? (
              <a
                href={opening.url}
                target="_blank"
                rel="noreferrer"
                className="truncate"
              >
                {opening.name}
              </a>
            ) : (
              <span className="truncate">{opening.name}</span>
            )}
            <span className="shrink-0 text-xs tabular-nums text-muted">
              {opening.share}% of games · wins {opening.winRate}%
            </span>
          </li>
        ))}
      </ul>
    )}
  </div>
);

const Report = ({
  report,
  entry,
  myColor,
}: {
  report: ScoutReport;
  entry: DexEntry | null;
  myColor?: string | null;
}) => {
  const { profile, timeClass } = report;
  const classLabel = TIME_CLASS_LABEL[timeClass];
  const ratingClasses = Object.keys(profile.ratings) as TimeClass[];
  const theirColor =
    myColor === "white" ? "black" : myColor === "black" ? "white" : null;

  return (
    <div className="space-y-3">
      <section className="rounded-lg border border-line bg-surface p-3">
        <div className="flex items-center gap-3">
          {profile.avatar ? (
            <img
              src={profile.avatar}
              alt=""
              width={44}
              height={44}
              className="h-11 w-11 rounded-md object-cover"
            />
          ) : (
            <div
              className="flex h-11 w-11 items-center justify-center rounded-md bg-raised text-lg font-semibold text-muted"
              aria-hidden="true"
            >
              {profile.username.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              {profile.title ? <Tag tone="dex">{profile.title}</Tag> : null}
              <a
                href={profile.url}
                target="_blank"
                rel="noreferrer"
                className="truncate text-base font-semibold text-fg no-underline hover:underline"
              >
                {profile.username}
              </a>
              <span aria-hidden="true">{flag(profile.country)}</span>
            </div>
            <p className="text-xs text-muted">
              {PLATFORM_LABEL[profile.platform]}
              {profile.joinedAt
                ? ` · joined ${new Date(profile.joinedAt).toLocaleDateString(undefined, { month: "short", year: "numeric" })}`
                : ""}
            </p>
          </div>
          {entry ? (
            <div className="text-right">
              <div className="text-sm font-semibold text-dex">
                {entryNumber(entry.entryNo)}
              </div>
              <div className="text-xs text-muted">
                seen {entry.encounters.length}×
              </div>
            </div>
          ) : null}
        </div>
        <p className="mt-3 text-base font-semibold leading-snug text-fg">
          {report.verdict}
        </p>
        {report.gamesUnavailable ? (
          <p className="mt-0.5 text-xs text-warn">
            The site did not return this player’s recent games. Ratings below
            are still current; try Refresh in a minute.
          </p>
        ) : (
          <p className="mt-0.5 text-xs text-muted">
            Based on {report.sampleSize} recent{" "}
            {report.sampleMixed
              ? "games across all time controls"
              : `${classLabel.toLowerCase()} games`}
            {report.timeClassSource === "recent-games"
              ? " (time control guessed from their recent games)"
              : ""}
            .
          </p>
        )}
      </section>

      <Section title="Ratings">
        {ratingClasses.length === 0 ? (
          <p className="text-sm text-muted">No rated games yet.</p>
        ) : (
          <dl className="grid grid-cols-2 gap-2">
            {ratingClasses.map((key) => {
              const rating = profile.ratings[key];
              if (!rating) return null;
              const active = key === timeClass;
              return (
                <div
                  key={key}
                  className={`rounded-md border p-2 ${active ? "border-accent" : "border-line"}`}
                >
                  <dt className="text-xs text-muted">
                    {TIME_CLASS_LABEL[key]}
                    {active
                      ? report.timeClassSource === "page"
                        ? " · this game"
                        : " · played most lately"
                      : ""}
                  </dt>
                  <dd className="text-lg font-semibold tabular-nums leading-tight">
                    {rating.current}
                    {rating.provisional ? (
                      <span className="text-sm text-muted">?</span>
                    ) : null}
                  </dd>
                  <dd className="text-xs text-muted">
                    {[
                      rating.best ? `peak ${rating.best}` : null,
                      rating.games !== undefined
                        ? `${rating.games} games`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || " "}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </Section>

      <Section title="Recent form" note={`${report.sampleSize} games`}>
        {report.sampleSize === 0 ? (
          <p className="text-sm text-muted">No recent games.</p>
        ) : (
          <>
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <FormDots results={report.form} />
              <Record3 {...report.record} />
              <span className="text-sm text-muted">{report.winRate}% wins</span>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
              {report.streak && report.streak.count >= 2 ? (
                <Stat
                  label="Current streak"
                  value={`${report.streak.count} ${report.streak.type === "win" ? "wins" : report.streak.type === "loss" ? "losses" : "draws"}`}
                />
              ) : null}
              <Stat
                label="As White"
                value={`${report.byColor.white.winRate}% wins (${report.byColor.white.games})`}
              />
              <Stat
                label="As Black"
                value={`${report.byColor.black.winRate}% wins (${report.byColor.black.games})`}
              />
              <Stat label="Average game" value={`${report.avgMoves} moves`} />
              {report.ratingChange ? (
                <Stat
                  label="Rating trend"
                  value={`${report.ratingChange.points >= 0 ? "+" : ""}${report.ratingChange.points} in ${report.ratingChange.days} day${report.ratingChange.days === 1 ? "" : "s"}`}
                />
              ) : null}
              {report.sessionGames > 0 ? (
                <Stat
                  label="Last 3 hours"
                  value={`${report.sessionGames} game${report.sessionGames === 1 ? "" : "s"}`}
                />
              ) : null}
            </dl>
          </>
        )}
      </Section>

      {report.signals.length > 0 ? (
        <Section title="Account signals">
          <ul className="space-y-1.5">
            {report.signals.map((signal) => (
              <li key={signal.id} className="text-sm">
                <span className="font-medium text-warn">{signal.label}.</span>{" "}
                <span className="text-fg">{signal.detail}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            Signals are plain facts about the account. They are not evidence of
            cheating.
          </p>
        </Section>
      ) : null}

      <Section title="Player type">
        {report.sampleSize < MIN_GAMES_FOR_BADGES ? (
          <p className="text-sm text-muted">
            Needs at least {MIN_GAMES_FOR_BADGES} games to say. Only{" "}
            {report.sampleSize} so far.
          </p>
        ) : report.badges.length === 0 ? (
          <p className="text-sm text-muted">
            Nothing stands out: an all-round player.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {report.badges.map((badge) => (
              <li key={badge.id} className="flex items-baseline gap-2 text-sm">
                <Tag tone="dex">{badge.label}</Tag>
                <span className="text-muted">{badge.basis}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {report.sampleSize > 0 ? (
        <Section title="How their games end">
          <EndingsTable report={report} />
        </Section>
      ) : null}

      <Section title="Openings">
        <div className="space-y-3">
          <OpeningList
            title="As White"
            openings={report.openings.white}
            highlight={theirColor === "white"}
          />
          <OpeningList
            title="As Black"
            openings={report.openings.black}
            highlight={theirColor === "black"}
          />
        </div>
      </Section>

      {entry ? (
        <Section title="Your history" note={<Record3 {...entry.h2h} />}>
          <p className="mb-2 text-sm text-muted">
            Met {entry.encounters.length} time
            {entry.encounters.length === 1 ? "" : "s"}, first{" "}
            {timeAgo(entry.firstSeen)}.
          </p>
          <EntryNotes entry={entry} />
        </Section>
      ) : report.recentVsMe ? (
        <Section title="Your history" note={<Record3 {...report.recentVsMe} />}>
          <p className="text-sm text-muted">
            From their recent games against you.
          </p>
        </Section>
      ) : null}
    </div>
  );
};

export const ScoutView = () => {
  const current = useCurrentScout();
  const [entry, setEntry] = useState<DexEntry | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const key = current?.report
    ? dexKey(current.report.profile.platform, current.report.profile.username)
    : null;
  useEffect(() => {
    if (!key) {
      setEntry(null);
      return;
    }
    const load = () =>
      void getEntry(key).then((found) => setEntry(found ?? null));
    load();
    return onDexChanged(load);
  }, [key]);

  const refresh = async () => {
    if (!current) return;
    setRefreshing(true);
    try {
      await chrome.runtime.sendMessage({
        ...current.request,
        force: true,
        spectating: true,
      });
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-3">
      <PlayerSearch defaultPlatform={current?.request.platform ?? "chesscom"} />
      {!current ? (
        <Empty title="No opponent yet">
          Open a game on Chess.com or Lichess and the report appears here, or
          look up any username above.
        </Empty>
      ) : current.report ? (
        <>
          <Report
            report={current.report}
            entry={entry}
            myColor={current.request.myColor}
          />
          <div className="flex items-center justify-between text-xs text-muted">
            <span>
              Updated {timeAgo(current.report.fetchedAt)} from public data.
            </span>
            <Button onClick={() => void refresh()} disabled={refreshing}>
              {refreshing ? "Refreshing…" : "Refresh"}
            </Button>
          </div>
        </>
      ) : (
        <Empty title={`Couldn’t load ${current.request.username}`}>
          <p>{current.error}</p>
          <Button
            className="mt-2"
            onClick={() => void refresh()}
            disabled={refreshing}
          >
            Try again
          </Button>
        </Empty>
      )}
    </div>
  );
};
