import { EntryNotes } from "./EntryNotes";
import { Button, Empty, inputClass, Record3, selectClass, Tag } from "./ui";
import { deleteEntry } from "../../../../services/dex";
import { TIME_CLASS_LABEL } from "../../../../services/scout";
import { useDex } from "../hooks";
import { entryNumber, flag, PLATFORM_LABEL, profileUrl, timeAgo } from "../lib";
import { useMemo, useState } from "react";
import type { DexEntry, Platform } from "../../../../services/types";

type SortKey = "recent" | "played" | "number" | "rating";

const RESULT_LABEL = { win: "Won", loss: "Lost", draw: "Drew" } as const;
const RESULT_CLASS = {
  win: "text-good",
  loss: "text-bad",
  draw: "text-muted",
} as const;

const EntryDetail = ({
  entry,
  onScout,
  onClose,
}: {
  entry: DexEntry;
  onScout?: (entry: DexEntry) => void;
  onClose: () => void;
}) => {
  const [confirming, setConfirming] = useState(false);
  const encounters = [...entry.encounters].reverse();

  return (
    <article
      className="rounded-lg border border-line bg-surface p-3"
      aria-label={`Dex entry for ${entry.username}`}
    >
      <header className="mb-3 flex items-center gap-3 border-b border-line pb-3">
        <div className="rounded-md bg-dex px-2 py-1 text-sm font-bold tabular-nums text-white">
          {entryNumber(entry.entryNo)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {entry.snapshot.title ? (
              <Tag tone="dex">{entry.snapshot.title}</Tag>
            ) : null}
            <a
              href={profileUrl(entry.platform, entry.username)}
              target="_blank"
              rel="noreferrer"
              className="truncate text-base font-semibold text-fg no-underline hover:underline"
            >
              {entry.username}
            </a>
            <span aria-hidden="true">{flag(entry.snapshot.country)}</span>
          </div>
          <p className="text-xs text-muted">
            {PLATFORM_LABEL[entry.platform]}
            {entry.snapshot.rating
              ? ` · ${entry.snapshot.rating}${entry.snapshot.timeClass ? ` ${TIME_CLASS_LABEL[entry.snapshot.timeClass].toLowerCase()}` : ""}`
              : ""}
            {` · first met ${timeAgo(entry.firstSeen)}`}
          </p>
        </div>
        <button
          type="button"
          className="rounded px-2 py-1 text-sm text-muted hover:bg-raised hover:text-fg"
          onClick={onClose}
          aria-label="Close entry"
        >
          ✕
        </button>
      </header>

      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span>
          <span className="text-muted">Your record </span>
          <Record3 {...entry.h2h} />
        </span>
        <span className="text-muted">
          {entry.encounters.length} meeting
          {entry.encounters.length === 1 ? "" : "s"}
        </span>
      </div>

      {entry.snapshot.badges.length > 0 ? (
        <div className="mb-3">
          <h3 className="mb-1 text-xs font-medium text-muted">Type</h3>
          <ul className="space-y-1">
            {entry.snapshot.badges.map((badge) => (
              <li key={badge.id} className="flex items-baseline gap-2 text-sm">
                <Tag tone="dex">{badge.label}</Tag>
                <span className="text-muted">{badge.basis}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mb-3">
        <EntryNotes entry={entry} />
      </div>

      <div className="mb-3">
        <h3 className="mb-1 text-xs font-medium text-muted">Games</h3>
        <ul className="max-h-56 divide-y divide-line overflow-y-auto text-sm">
          {encounters.map((encounter) => (
            <li
              key={encounter.gameId}
              className="flex items-baseline justify-between gap-2 py-1"
            >
              <span>
                {encounter.result ? (
                  <span
                    className={`font-medium ${RESULT_CLASS[encounter.result]}`}
                  >
                    {RESULT_LABEL[encounter.result]}
                  </span>
                ) : (
                  <span className="text-muted">Result pending</span>
                )}
                <span className="text-muted">
                  {encounter.myColor
                    ? ` as ${encounter.myColor === "white" ? "White" : "Black"}`
                    : ""}
                  {encounter.timeClass
                    ? ` · ${TIME_CLASS_LABEL[encounter.timeClass]}`
                    : ""}
                  {encounter.opponentRating
                    ? ` · they were ${encounter.opponentRating}`
                    : ""}
                </span>
              </span>
              <span className="shrink-0 text-xs text-muted">
                {encounter.url ? (
                  <a href={encounter.url} target="_blank" rel="noreferrer">
                    {timeAgo(encounter.at)}
                  </a>
                ) : (
                  timeAgo(encounter.at)
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {onScout ? (
          <Button variant="primary" onClick={() => onScout(entry)}>
            Scout now
          </Button>
        ) : null}
        {confirming ? (
          <>
            <Button
              variant="danger"
              onClick={() => {
                void deleteEntry(entry.key);
                onClose();
              }}
            >
              Yes, delete {entry.username}
            </Button>
            <Button onClick={() => setConfirming(false)}>Keep</Button>
          </>
        ) : (
          <Button variant="danger" onClick={() => setConfirming(true)}>
            Delete entry
          </Button>
        )}
      </div>
    </article>
  );
};

const EntryRow = ({
  entry,
  selected,
  onSelect,
}: {
  entry: DexEntry;
  selected: boolean;
  onSelect: () => void;
}) => (
  <li>
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-center gap-2.5 rounded-md border px-2.5 py-2 text-left hover:bg-raised ${selected ? "border-accent bg-raised" : "border-line bg-surface"}`}
    >
      <span className="w-11 shrink-0 text-sm font-semibold tabular-nums text-dex">
        {entryNumber(entry.entryNo)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-fg">
            {entry.username}
          </span>
          {entry.snapshot.rating ? (
            <span className="shrink-0 text-xs tabular-nums text-muted">
              {entry.snapshot.rating}
            </span>
          ) : null}
        </span>
        <span className="flex flex-wrap items-center gap-1 text-xs text-muted">
          <span>{PLATFORM_LABEL[entry.platform]}</span>
          <span>· {timeAgo(entry.lastSeen)}</span>
          {entry.snapshot.badges.slice(0, 2).map((badge) => (
            <Tag key={badge.id} tone="dex">
              {badge.label}
            </Tag>
          ))}
          {entry.tags.slice(0, 3).map((tag) => (
            <Tag key={tag}>#{tag}</Tag>
          ))}
        </span>
      </span>
      <span className="shrink-0 text-sm">
        <Record3 {...entry.h2h} />
      </span>
    </button>
  </li>
);

/** The collection of every opponent faced. `wide` lays list and detail side by side. */
export const DexView = ({
  wide = false,
  onScout,
}: {
  wide?: boolean;
  onScout?: (entry: DexEntry) => void;
}) => {
  const { entries, loaded } = useDex();
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [tag, setTag] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const allTags = useMemo(
    () => [...new Set(entries.flatMap((entry) => entry.tags))].sort(),
    [entries],
  );
  const totals = useMemo(
    () =>
      entries.reduce(
        (sum, entry) => ({
          win: sum.win + entry.h2h.win,
          loss: sum.loss + entry.h2h.loss,
          draw: sum.draw + entry.h2h.draw,
        }),
        { win: 0, loss: 0, draw: 0 },
      ),
    [entries],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = entries.filter(
      (entry) =>
        (platform === "all" || entry.platform === platform) &&
        (!tag || entry.tags.includes(tag)) &&
        (!needle ||
          entry.username.toLowerCase().includes(needle) ||
          entry.note.toLowerCase().includes(needle) ||
          entry.tags.some((existing) =>
            existing.toLowerCase().includes(needle),
          ) ||
          entry.snapshot.badges.some((badge) =>
            badge.label.toLowerCase().includes(needle),
          )),
    );
    const by: Record<SortKey, (a: DexEntry, b: DexEntry) => number> = {
      recent: (a, b) => b.lastSeen - a.lastSeen,
      played: (a, b) =>
        b.encounters.length - a.encounters.length || b.lastSeen - a.lastSeen,
      number: (a, b) => a.entryNo - b.entryNo,
      rating: (a, b) => (b.snapshot.rating ?? 0) - (a.snapshot.rating ?? 0),
    };
    return filtered.sort(by[sort]);
  }, [entries, platform, query, sort, tag]);

  const selected = entries.find((entry) => entry.key === selectedKey) ?? null;

  if (loaded && entries.length === 0) {
    return (
      <Empty title="Your Dex is empty">
        Play a game on Chess.com or Lichess. Each opponent you face is saved
        here with your record against them, and you can add notes and tags.
      </Empty>
    );
  }

  const list = (
    <div className="min-w-0 space-y-2">
      <div className="rounded-lg border border-line bg-surface p-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm">
            <span className="text-lg font-bold tabular-nums text-dex">
              {entries.length}
            </span>{" "}
            <span className="text-muted">
              opponent{entries.length === 1 ? "" : "s"} seen
            </span>
          </p>
          <p className="text-sm">
            <span className="text-muted">Overall </span>
            <Record3 {...totals} />
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <input
          className={`${inputClass} min-w-[9rem] flex-1`}
          type="search"
          value={query}
          placeholder="Search names, notes, tags"
          aria-label="Search the Dex"
          onChange={(event) => setQuery(event.target.value)}
        />
        <select
          className={selectClass}
          value={platform}
          aria-label="Site"
          onChange={(event) =>
            setPlatform(event.target.value as Platform | "all")
          }
        >
          <option value="all">All sites</option>
          <option value="chesscom">Chess.com</option>
          <option value="lichess">Lichess</option>
        </select>
        {allTags.length > 0 ? (
          <select
            className={selectClass}
            value={tag}
            aria-label="Tag"
            onChange={(event) => setTag(event.target.value)}
          >
            <option value="">All tags</option>
            {allTags.map((existing) => (
              <option key={existing} value={existing}>
                #{existing}
              </option>
            ))}
          </select>
        ) : null}
        <select
          className={selectClass}
          value={sort}
          aria-label="Sort by"
          onChange={(event) => setSort(event.target.value as SortKey)}
        >
          <option value="recent">Most recent</option>
          <option value="played">Most played</option>
          <option value="number">Entry number</option>
          <option value="rating">Rating</option>
        </select>
      </div>
      {visible.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">No entries match.</p>
      ) : (
        <ul className="space-y-1.5">
          {visible.map((entry) => (
            <EntryRow
              key={entry.key}
              entry={entry}
              selected={entry.key === selectedKey}
              onSelect={() =>
                setSelectedKey(entry.key === selectedKey ? null : entry.key)
              }
            />
          ))}
        </ul>
      )}
    </div>
  );

  if (wide) {
    return (
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        {list}
        <div className="md:sticky md:top-4 md:self-start">
          {selected ? (
            <EntryDetail
              entry={selected}
              onScout={onScout}
              onClose={() => setSelectedKey(null)}
            />
          ) : (
            <Empty title="Pick an opponent">
              Select an entry to see your games, notes and tags.
            </Empty>
          )}
        </div>
      </div>
    );
  }

  return selected ? (
    <EntryDetail
      entry={selected}
      onScout={onScout}
      onClose={() => setSelectedKey(null)}
    />
  ) : (
    list
  );
};
