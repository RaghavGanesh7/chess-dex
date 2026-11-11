import { dexKey } from "./types";
import type { DexEntry, Encounter, GameSummary, Platform } from "./types";

/**
 * The Dex: every opponent the user has faced, kept in IndexedDB inside the
 * extension's own origin. Nothing here leaves the browser.
 */

const DB_NAME = "ChessDexCollection";
const DB_VERSION = 1;
const STORE = "entries";
const MAX_ENCOUNTERS = 200;
const REV_KEY = "dexRev";

let dbPromise: Promise<IDBDatabase> | null = null;

const openDb = (): Promise<IDBDatabase> => {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE))
        db.createObjectStore(STORE, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Could not open the Dex database."));
    };
  });
  return dbPromise;
};

const run = async <T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> => {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error ?? new Error("Dex transaction failed."));
    tx.onabort = () =>
      reject(tx.error ?? new Error("Dex transaction aborted."));
  });
};

/** Lets open pages know the Dex changed, without holding the data in storage. */
const touch = (): void => {
  try {
    void chrome.storage.local.set({ [REV_KEY]: Date.now() });
  } catch {
    // Not running inside the extension (tests).
  }
};

export const onDexChanged = (listener: () => void): (() => void) => {
  const handler = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) => {
    if (area === "local" && changes[REV_KEY]) listener();
  };
  chrome.storage.onChanged.addListener(handler);
  return () => chrome.storage.onChanged.removeListener(handler);
};

export const getEntry = (key: string): Promise<DexEntry | undefined> =>
  run<DexEntry | undefined>("readonly", (store) => store.get(key));

export const getAllEntries = (): Promise<DexEntry[]> =>
  run<DexEntry[]>("readonly", (store) => store.getAll());

const put = async (entry: DexEntry): Promise<void> => {
  await run("readwrite", (store) => store.put(entry));
};

export const tallyH2h = (encounters: Encounter[]): DexEntry["h2h"] => {
  const h2h = { win: 0, loss: 0, draw: 0 };
  for (const encounter of encounters)
    if (encounter.result) h2h[encounter.result] += 1;
  return h2h;
};

export interface EncounterInput {
  platform: Platform;
  username: string;
  gameId: string | null;
  at?: number;
  snapshot?: Partial<DexEntry["snapshot"]>;
  encounter?: Partial<Encounter>;
}

/**
 * Adds an encounter, creating the entry on first meeting. A game that was
 * already recorded (same id, or an id-less sighting minutes ago) is not counted twice.
 */
export const recordEncounter = async (
  input: EncounterInput,
): Promise<DexEntry> => {
  const at = input.at ?? Date.now();
  const key = dexKey(input.platform, input.username);
  let entry = await getEntry(key);
  if (!entry) {
    const all = await getAllEntries();
    entry = {
      key,
      platform: input.platform,
      username: input.username,
      entryNo:
        all.reduce((max, existing) => Math.max(max, existing.entryNo), 0) + 1,
      firstSeen: at,
      lastSeen: at,
      encounters: [],
      h2h: { win: 0, loss: 0, draw: 0 },
      note: "",
      tags: [],
      snapshot: { badges: [] },
    };
  }

  const gameId = input.gameId ?? `seen-${at}`;
  const last = entry.encounters[entry.encounters.length - 1];
  const duplicate = input.gameId
    ? entry.encounters.some((encounter) => encounter.gameId === input.gameId)
    : last !== undefined && !last.result && at - last.at < 15 * 60_000;
  if (!duplicate) {
    // A real id replaces an id-less sighting of the same game from moments ago.
    if (
      input.gameId &&
      last &&
      last.gameId.startsWith("seen-") &&
      !last.result &&
      at - last.at < 15 * 60_000
    ) {
      last.gameId = input.gameId;
      Object.assign(last, input.encounter ?? {});
    } else {
      entry.encounters.push({ gameId, at, ...(input.encounter ?? {}) });
    }
    if (entry.encounters.length > MAX_ENCOUNTERS)
      entry.encounters = entry.encounters.slice(-MAX_ENCOUNTERS);
  }
  entry.username = input.username;
  entry.lastSeen = Math.max(entry.lastSeen, at);
  entry.snapshot = { ...entry.snapshot, ...(input.snapshot ?? {}) };
  entry.h2h = tallyH2h(entry.encounters);
  await put(entry);
  touch();
  return entry;
};

/**
 * Fills in results from the user's own finished games. Returns how many
 * encounters were resolved or added.
 */
export const reconcileWithGames = async (
  platform: Platform,
  myGames: GameSummary[],
): Promise<number> => {
  const entries = (await getAllEntries()).filter(
    (entry) => entry.platform === platform,
  );
  let changed = 0;
  for (const entry of entries) {
    const versus = myGames.filter(
      (game) => game.opponent.toLowerCase() === entry.username.toLowerCase(),
    );
    if (versus.length === 0) continue;
    let dirty = false;
    for (const game of versus) {
      let encounter = entry.encounters.find(
        (candidate) => candidate.gameId === game.id,
      );
      if (!encounter) {
        // An id-less sighting shortly before this game ended is the same game.
        encounter = entry.encounters.find(
          (candidate) =>
            candidate.gameId.startsWith("seen-") &&
            !candidate.result &&
            game.endTime >= candidate.at - 60_000 &&
            game.endTime - candidate.at < 6 * 3_600_000,
        );
      }
      if (!encounter) {
        // Only games played since the opponent entered the Dex are added.
        if (game.endTime < entry.firstSeen - 60_000) continue;
        encounter = { gameId: game.id, at: game.endTime };
        entry.encounters.push(encounter);
        dirty = true;
      }
      if (encounter.result !== game.result || encounter.gameId !== game.id) {
        encounter.gameId = game.id;
        encounter.result = game.result;
        encounter.url = game.url;
        encounter.timeClass = game.timeClass;
        encounter.myColor = game.color;
        encounter.opponentRating = game.opponentRating;
        dirty = true;
      }
    }
    if (dirty) {
      entry.encounters.sort((a, b) => a.at - b.at);
      entry.h2h = tallyH2h(entry.encounters);
      await put(entry);
      changed += 1;
    }
  }
  if (changed > 0) touch();
  return changed;
};

export const updateEntry = async (
  key: string,
  patch: Partial<Pick<DexEntry, "note" | "tags">>,
): Promise<DexEntry | undefined> => {
  const entry = await getEntry(key);
  if (!entry) return undefined;
  if (patch.note !== undefined) entry.note = patch.note.slice(0, 2000);
  if (patch.tags !== undefined) {
    entry.tags = [
      ...new Set(
        patch.tags.map((tag) => tag.trim().slice(0, 30)).filter(Boolean),
      ),
    ].slice(0, 12);
  }
  await put(entry);
  touch();
  return entry;
};

export const deleteEntry = async (key: string): Promise<void> => {
  await run("readwrite", (store) => store.delete(key));
  touch();
};

export const clearDex = async (): Promise<void> => {
  await run("readwrite", (store) => store.clear());
  touch();
};

export interface DexExport {
  app: "ChessDex";
  version: 1;
  exportedAt: number;
  entries: DexEntry[];
}

export const exportDex = async (): Promise<DexExport> => ({
  app: "ChessDex",
  version: 1,
  exportedAt: Date.now(),
  entries: await getAllEntries(),
});

const isEntry = (value: unknown): value is DexEntry => {
  const entry = value as DexEntry;
  return (
    !!entry &&
    typeof entry.key === "string" &&
    typeof entry.username === "string" &&
    (entry.platform === "chesscom" || entry.platform === "lichess") &&
    Array.isArray(entry.encounters)
  );
};

/** Merges an export into the Dex. Existing notes and tags are kept; encounters are unioned by game id. */
export const importDex = async (data: unknown): Promise<number> => {
  const entries = (data as DexExport)?.entries;
  if (!Array.isArray(entries))
    throw new Error("This file is not a ChessDex export.");
  const existing = new Map(
    (await getAllEntries()).map((entry) => [entry.key, entry]),
  );
  let nextNo =
    [...existing.values()].reduce(
      (max, entry) => Math.max(max, entry.entryNo),
      0,
    ) + 1;
  let imported = 0;
  for (const incoming of entries) {
    if (!isEntry(incoming)) continue;
    const key = dexKey(incoming.platform, incoming.username);
    const current = existing.get(key);
    const encounters = [...(current?.encounters ?? [])];
    for (const encounter of incoming.encounters) {
      if (
        !encounter ||
        typeof encounter.gameId !== "string" ||
        typeof encounter.at !== "number"
      )
        continue;
      if (!encounters.some((known) => known.gameId === encounter.gameId))
        encounters.push(encounter);
    }
    encounters.sort((a, b) => a.at - b.at);
    const merged: DexEntry = {
      key,
      platform: incoming.platform,
      username: incoming.username,
      entryNo: current?.entryNo ?? nextNo++,
      firstSeen: Math.min(
        current?.firstSeen ?? Infinity,
        Number(incoming.firstSeen) || Date.now(),
      ),
      lastSeen: Math.max(
        current?.lastSeen ?? 0,
        Number(incoming.lastSeen) || 0,
      ),
      encounters: encounters.slice(-MAX_ENCOUNTERS),
      h2h: tallyH2h(encounters),
      note: current?.note || String(incoming.note ?? "").slice(0, 2000),
      tags: [
        ...new Set([
          ...(current?.tags ?? []),
          ...(Array.isArray(incoming.tags) ? incoming.tags.map(String) : []),
        ]),
      ].slice(0, 12),
      snapshot: {
        ...(incoming.snapshot ?? {}),
        ...(current?.snapshot ?? {}),
        badges: current?.snapshot.badges ?? incoming.snapshot?.badges ?? [],
      },
    };
    await put(merged);
    existing.set(key, merged);
    imported += 1;
  }
  if (imported > 0) touch();
  return imported;
};
