import { createCard } from "./card";
import { DEFAULT_SETTINGS } from "../../../services/types";
import type { SiteAdapter } from "./selectors";
import type {
  RuntimeMessage,
  ScoutRequest,
  ScoutResponse,
  Settings,
  TabMessage,
} from "../../../services/types";

/**
 * Content script core. It only reads a few elements, asks the background
 * worker for a ready-made card, and draws it. It does nothing at all on pages
 * that are not games, and never polls.
 */

const WAIT_FOR_PAGE_MS = 20_000;
const NOT_DETECTED_MS = 10_000;
const CHECK_GAP_MS = 500;

export const start = (site: SiteAdapter): void => {
  let settings: Settings = DEFAULT_SETTINGS;
  let alive = true;
  let currentKey = "";
  let manualName: string | null = null;
  let over: boolean | null = null;
  let checkTimer = 0;
  let askTimer = 0;
  let pageObserver: MutationObserver | null = null;
  let barObserver: MutationObserver | null = null;
  let observed: Element[] = [];

  const send = <T>(message: RuntimeMessage): Promise<T | undefined> =>
    chrome.runtime.sendMessage(message).catch(() => {
      // The extension was updated or removed while this tab stayed open.
      if (!chrome.runtime?.id) stop();
      return undefined;
    }) as Promise<T | undefined>;

  const ui = createCard({
    anchors: () => ({
      bar: site.playerBar(document),
      limit: site.pillLimit(document),
      below: site.cardAnchor(document),
      over: site.overlayAnchor(document),
    }),
    settings: () => settings,
    openPanel: () => void send({ type: "openPanel" }),
    savePosition: (position) => {
      settings = {
        ...settings,
        cardPosition: "custom",
        customPosition: position,
      };
      void chrome.storage.local.set({ settings });
    },
    profileUrl: (username) =>
      site.platform === "lichess"
        ? `https://lichess.org/@/${encodeURIComponent(username)}`
        : `https://www.chess.com/member/${encodeURIComponent(username)}`,
  });

  const scout = (username: string, force = false): void => {
    const loggedIn = site.loggedInUser(document);
    const bottom = site.bottomPlayer(document);
    // Lichess states who is logged in; on Chess.com the player at the bottom of the board is the user.
    const watching =
      site.statesLoggedInUser &&
      (!loggedIn || bottom?.toLowerCase() !== loggedIn.toLowerCase());
    const request: ScoutRequest = {
      type: "scout",
      platform: site.platform,
      username,
      me: site.statesLoggedInUser ? loggedIn : bottom,
      gameId: site.gameId(location.pathname),
      timeClass: site.timeClass(document, location.pathname),
      shownRating: site.shownRating(document),
      myColor: site.myColor(document),
      // Typed-in lookups and games being watched are not the user's own games.
      inProgress: !site.isGameOver(document),
      spectating: manualName !== null || watching || site.isLoggedOut(document),
      force,
    };
    const key = currentKey;
    ui.loading(username);
    void send<ScoutResponse>(request).then((response) => {
      if (!alive || key !== currentKey || !response) return;
      if (response.ok) ui.show(response.card);
      else ui.error(username, response.error, () => scout(username, true));
    });
  };

  const disconnectBars = (): void => {
    barObserver?.disconnect();
    barObserver = null;
    observed = [];
  };

  const reset = (): void => {
    clearTimeout(askTimer);
    askTimer = 0;
    currentKey = "";
    manualName = null;
    over = null;
    pageObserver?.disconnect();
    pageObserver = null;
    disconnectBars();
    ui.remove();
  };

  const queueCheck = (): void => {
    if (!checkTimer) checkTimer = window.setTimeout(check, CHECK_GAP_MS);
  };

  const watch = (): void => {
    const targets = site.watched(document);
    if (
      targets.length === observed.length &&
      targets.every((target, i) => target === observed[i])
    )
      return;
    disconnectBars();
    observed = targets;
    barObserver = new MutationObserver(queueCheck);
    for (const target of targets) {
      barObserver.observe(target, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["class", "href"],
      });
    }
  };

  /** One short-lived observer until the page has drawn its player bar. */
  const waitForPage = (): void => {
    if (pageObserver) return;
    pageObserver = new MutationObserver(queueCheck);
    pageObserver.observe(document.body, { childList: true, subtree: true });
    const waiting = pageObserver;
    setTimeout(() => {
      if (pageObserver === waiting) {
        waiting.disconnect();
        pageObserver = null;
      }
    }, WAIT_FOR_PAGE_MS);
  };

  function check(): void {
    checkTimer = 0;
    if (!alive) return;
    if (!settings.enabled || !site.isGamePage(location.pathname)) {
      reset();
      return;
    }
    if (!site.playerBar(document)) {
      waitForPage();
      return;
    }
    pageObserver?.disconnect();
    pageObserver = null;
    watch();

    const username = manualName ?? site.opponent(document);
    if (!username) {
      // Only a specific game with no readable opponent counts as a detection failure.
      if (
        !askTimer &&
        !currentKey &&
        site.isConcreteGame(location.pathname) &&
        site.platform === "chesscom"
      ) {
        askTimer = window.setTimeout(() => {
          askTimer = 0;
          if (alive && !currentKey && !site.opponent(document)) {
            ui.ask((name) => {
              manualName = name;
              check();
            });
          }
        }, NOT_DETECTED_MS);
      }
      return;
    }
    clearTimeout(askTimer);
    askTimer = 0;

    const nowOver = site.isGameOver(document);
    ui.setHeld(settings.hideDuringGame && !nowOver);
    if (over === false && nowOver)
      void send({
        type: "gameOver",
        platform: site.platform,
        gameId: site.gameId(location.pathname),
      });
    over = nowOver;

    const key = `${username.toLowerCase()}|${site.gameId(location.pathname) ?? ""}`;
    if (key !== currentKey) {
      currentKey = key;
      scout(username);
    } else {
      ui.place();
    }
  }

  const onNavigate = (): void => {
    manualName = null;
    queueCheck();
  };

  const onMessage = (message: TabMessage): void => {
    if (message?.type === "urlChanged") onNavigate();
    else if (message?.type === "toggleCard") ui.toggle();
  };

  const onStorage = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ): void => {
    if (area !== "local" || !changes.settings) return;
    const previous = settings;
    settings = {
      ...DEFAULT_SETTINGS,
      ...(changes.settings.newValue as Partial<Settings>),
    };
    settings.chips = { ...DEFAULT_SETTINGS.chips, ...settings.chips };
    // A change to which chips are shown needs a fresh card from the background worker.
    if (JSON.stringify(previous.chips) !== JSON.stringify(settings.chips))
      currentKey = "";
    queueCheck();
  };

  function stop(): void {
    alive = false;
    reset();
    try {
      chrome.runtime.onMessage.removeListener(onMessage);
      chrome.storage.onChanged.removeListener(onStorage);
    } catch {
      // Already gone.
    }
  }

  chrome.runtime.onMessage.addListener(onMessage);
  chrome.storage.onChanged.addListener(onStorage);
  addEventListener("popstate", onNavigate);
  // Same-document navigations, where the browser supports the Navigation API.
  (
    window as unknown as { navigation?: EventTarget }
  ).navigation?.addEventListener("navigatesuccess", onNavigate);

  void chrome.storage.local.get("settings").then((stored) => {
    const saved = stored.settings as Partial<Settings> | undefined;
    settings = {
      ...DEFAULT_SETTINGS,
      ...saved,
      chips: { ...DEFAULT_SETTINGS.chips, ...saved?.chips },
    };
    check();
  });
};
