import { Button, Logo, Toggle } from "../components/ui";
import { useCurrentScout, useDex, useSettings } from "../hooks";
import { extensionPage, openTab } from "../lib";
import { useEffect, useState } from "react";

/** Toolbar popup: a launcher and the three switches people reach for most. */
export const Popup = () => {
  const [settings, update] = useSettings();
  const { entries } = useDex();
  const current = useCurrentScout();
  const [onSupportedSite, setOnSupportedSite] = useState<boolean | null>(null);

  useEffect(() => {
    // The URL is only visible for Chess.com and Lichess tabs, which is all that is needed.
    void chrome.tabs
      .query({ active: true, currentWindow: true })
      .then(([tab]) => {
        setOnSupportedSite(
          !!tab?.url &&
            /^https:\/\/(www\.chess\.com|lichess\.org)\//.test(tab.url),
        );
      });
  }, []);

  const openPanel = async () => {
    const window = await chrome.windows.getCurrent();
    if (window.id !== undefined)
      await chrome.sidePanel.open({ windowId: window.id });
    globalThis.close();
  };

  return (
    <div className="space-y-3 p-3">
      <header className="flex items-center gap-2">
        <Logo size={24} />
        <h1 className="text-base font-semibold">ChessDex</h1>
        <span className="flex-1" />
        <span className="text-xs text-muted">
          <span className="font-semibold tabular-nums text-dex">
            {entries.length}
          </span>{" "}
          in your Dex
        </span>
      </header>

      <p className="text-sm text-muted">
        {onSupportedSite === false
          ? "Open a game on Chess.com or Lichess. Your opponent’s card appears next to the board."
          : current?.report
            ? `Last scouted: ${current.report.profile.username}. ${current.report.verdict}.`
            : "Start or open a game and your opponent’s card appears next to the board."}
      </p>

      <div className="grid grid-cols-2 gap-1.5">
        <Button variant="primary" onClick={() => void openPanel()}>
          Open side panel
        </Button>
        <Button onClick={() => openTab(extensionPage("dex.html"))}>
          Open my Dex
        </Button>
      </div>

      {onSupportedSite === false ? (
        <div className="grid grid-cols-2 gap-1.5">
          <Button onClick={() => openTab("https://www.chess.com/play/online")}>
            Chess.com
          </Button>
          <Button onClick={() => openTab("https://lichess.org")}>
            Lichess
          </Button>
        </div>
      ) : null}

      <div className="rounded-lg border border-line bg-surface px-3 py-1.5">
        <Toggle
          label="Show the card"
          checked={settings.enabled}
          onChange={(enabled) => update({ enabled })}
        />
        <Toggle
          label="Hide during the game"
          checked={settings.hideDuringGame}
          onChange={(hideDuringGame) => update({ hideDuringGame })}
        />
        <Toggle
          label="Start collapsed"
          checked={settings.collapsedByDefault}
          onChange={(collapsedByDefault) => update({ collapsedByDefault })}
        />
      </div>

      <div className="flex justify-between text-xs">
        <button
          type="button"
          className="text-accent underline"
          onClick={() => openTab(`${extensionPage("dex.html")}#settings`)}
        >
          All settings
        </button>
        <button
          type="button"
          className="text-accent underline"
          onClick={() => openTab(extensionPage("welcome.html"))}
        >
          How it works
        </button>
      </div>
    </div>
  );
};
