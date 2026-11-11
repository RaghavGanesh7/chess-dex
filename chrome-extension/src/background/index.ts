import {
  getEntry,
  recordEncounter,
  reconcileWithGames,
} from "../../../services/dex";
import { buildReport, toCardView } from "../../../services/scout";
import {
  loadMyGames,
  loadPlayer,
  resolveTimeClass,
} from "../../../services/scoutService";
import { getMe, getSettings, setMe } from "../../../services/settings";
import { dexKey } from "../../../services/types";
import type {
  CurrentScout,
  Platform,
  RuntimeMessage,
  ScoutRequest,
  ScoutResponse,
  TabMessage,
} from "../../../services/types";

/**
 * Background service worker. All network requests and analysis happen here so
 * the scripts injected into Chess.com and Lichess stay tiny.
 */

const SUPPORTED = /^https:\/\/(www\.chess\.com|lichess\.org)\//;
const RECONCILE_GAP = 60_000;
const lastReconcile: Partial<Record<Platform, number>> = {};

const saveCurrent = async (current: CurrentScout): Promise<void> => {
  try {
    await chrome.storage.session.set({ currentScout: current });
  } catch {
    // The side panel simply shows nothing new.
  }
};

const reconcile = async (platform: Platform, force = false): Promise<void> => {
  const now = Date.now();
  if (!force && now - (lastReconcile[platform] ?? 0) < RECONCILE_GAP) return;
  lastReconcile[platform] = now;
  const me = (await getMe())[platform];
  if (!me) return;
  try {
    await reconcileWithGames(platform, await loadMyGames(platform, me));
  } catch (error) {
    console.debug("[ChessDex] Could not update Dex results:", error);
  }
};

const handleScout = async (request: ScoutRequest): Promise<ScoutResponse> => {
  const settings = await getSettings();
  const stored = await getMe();
  let myName = stored[request.platform] ?? null;
  let spectating = request.spectating ?? false;

  // Lichess states who is logged in. On Chess.com the player at the bottom of
  // the board is taken to be the user, but only from a game that is being
  // played: a finished game opened before the user is known could be anyone's.
  if (request.me) {
    if (myName) {
      if (myName.toLowerCase() !== request.me.toLowerCase()) spectating = true;
    } else if (
      !spectating &&
      (request.platform === "lichess" || request.inProgress)
    ) {
      myName = request.me;
      await setMe(request.platform, request.me);
    } else {
      spectating = true;
    }
  }
  if (myName && myName.toLowerCase() === request.username.toLowerCase())
    spectating = true;

  try {
    const data = await loadPlayer(
      request.platform,
      request.username,
      request.force,
    );
    const timeClass = resolveTimeClass(
      data.profile,
      request.timeClass,
      request.shownRating,
    );
    const report = buildReport(data.profile, data.games, {
      timeClass,
      me: myName,
      gamesUnavailable: data.gamesUnavailable,
    });
    const key = dexKey(request.platform, data.profile.username);

    const entry =
      !spectating && settings.recordDex
        ? await recordEncounter({
            platform: request.platform,
            username: data.profile.username,
            gameId: request.gameId ?? null,
            encounter: {
              timeClass: report.timeClass,
              myColor: request.myColor ?? undefined,
              opponentRating: report.rating?.current ?? null,
            },
            snapshot: {
              avatar: data.profile.avatar,
              title: data.profile.title,
              country: data.profile.country,
              rating: report.rating?.current,
              timeClass: report.timeClass,
              badges: report.badges,
              joinedAt: data.profile.joinedAt,
            },
          })
        : ((await getEntry(key)) ?? null);

    await saveCurrent({ request, report, at: Date.now() });
    if (!spectating) void reconcile(request.platform);
    return {
      ok: true,
      card: toCardView(report, {
        myColor: request.myColor,
        entry,
        chips: settings.chips,
      }),
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Something went wrong while loading this player.";
    await saveCurrent({
      request,
      report: null,
      error: message,
      at: Date.now(),
    });
    return { ok: false, error: message };
  }
};

chrome.runtime.onMessage.addListener(
  (message: RuntimeMessage, sender, sendResponse) => {
    switch (message?.type) {
      case "scout":
        void handleScout(message).then(sendResponse);
        return true;
      case "gameOver":
        // Archives lag a little behind the end of a game.
        setTimeout(() => void reconcile(message.platform, true), 20_000);
        void chrome.storage.session
          .set({ lastGameOver: { platform: message.platform, at: Date.now() } })
          .catch(() => undefined);
        return false;
      case "reconcile":
        void Promise.all([reconcile("chesscom"), reconcile("lichess")]).then(
          () => sendResponse({ ok: true }),
        );
        return true;
      case "openPanel":
        // Must run inside the click that sent the message.
        if (sender.tab?.id !== undefined && chrome.sidePanel?.open) {
          void chrome.sidePanel
            .open({ tabId: sender.tab.id })
            .catch(() => undefined);
        }
        return false;
      case "getMe":
        void getMe().then(sendResponse);
        return true;
      default:
        return false;
    }
  },
);

const tell = (tabId: number, message: TabMessage): void => {
  chrome.tabs.sendMessage(tabId, message).catch(() => undefined);
};

// Chess.com changes games without reloading the page; let its content script know.
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url && SUPPORTED.test(changeInfo.url))
    tell(tabId, { type: "urlChanged" });
});

chrome.commands?.onCommand.addListener((command, tab) => {
  if (command === "toggle-card" && tab?.id !== undefined)
    tell(tab.id, { type: "toggleCard" });
});

chrome.runtime.onInstalled.addListener((details) => {
  void chrome.sidePanel
    ?.setPanelBehavior({ openPanelOnActionClick: false })
    .catch(() => undefined);

  if (details.reason === "install") {
    void chrome.tabs.create({ url: chrome.runtime.getURL("app/welcome.html") });
    return;
  }
  if (details.reason === "update") {
    // Carry the username over from versions before 1.0 and drop their leftovers.
    void chrome.storage.local
      .get(["myUsername", "platform", "whatsNewSeen"])
      .then(async (old) => {
        if (typeof old.myUsername === "string" && old.myUsername) {
          const platform: Platform =
            old.platform === "lichess" ? "lichess" : "chesscom";
          if (!(await getMe())[platform]) await setMe(platform, old.myUsername);
        }
        await chrome.storage.local.remove([
          "currentOpponent",
          "myUsername",
          "platform",
          "theme",
        ]);
        if (
          !old.whatsNewSeen &&
          details.previousVersion &&
          details.previousVersion.startsWith("0.")
        ) {
          await chrome.storage.local.set({ whatsNew: true });
        }
      });
  }
});
