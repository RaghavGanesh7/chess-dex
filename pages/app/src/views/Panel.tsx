import { DexView } from "../components/DexView";
import { ReviewCard } from "../components/ReviewCard";
import { ScoutView } from "../components/ScoutView";
import { SettingsView } from "../components/SettingsView";
import { Logo } from "../components/ui";
import {
  scoutPlayer,
  useCurrentScout,
  useDex,
  useMe,
  useSettings,
} from "../hooks";
import { extensionPage, openTab } from "../lib";
import { useEffect, useState } from "react";
import type { Platform } from "../../../../services/types";

type Tab = "scout" | "dex" | "settings";

const TABS: Array<[Tab, string]> = [
  ["scout", "Scout"],
  ["dex", "Dex"],
  ["settings", "Settings"],
];

export const Panel = () => {
  const [tab, setTab] = useState<Tab>(() =>
    location.hash === "#settings"
      ? "settings"
      : location.hash === "#dex"
        ? "dex"
        : "scout",
  );
  const [settings] = useSettings();
  const [me] = useMe();
  const current = useCurrentScout();
  const { entries } = useDex();
  const [whatsNew, setWhatsNew] = useState(false);

  useEffect(() => {
    // Fill in results of recent games whenever the panel is opened.
    void chrome.runtime
      .sendMessage({ type: "reconcile" })
      .catch(() => undefined);
    void chrome.storage.local
      .get("whatsNew")
      .then((stored) => setWhatsNew(stored.whatsNew === true));
  }, []);

  const dismissWhatsNew = () => {
    setWhatsNew(false);
    void chrome.storage.local.set({ whatsNew: false, whatsNewSeen: true });
  };

  const reviewPlatform: Platform =
    current?.request.platform ??
    (me.chesscom ? "chesscom" : me.lichess ? "lichess" : "chesscom");

  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-page px-3 pt-3">
        <div className="mb-2 flex items-center gap-2">
          <Logo />
          <h1 className="text-base font-semibold">ChessDex</h1>
          <span className="flex-1" />
          <button
            type="button"
            className="text-xs text-accent underline"
            onClick={() => openTab(extensionPage("dex.html"))}
          >
            Open full page
          </button>
        </div>
        <div
          role="tablist"
          aria-label="ChessDex sections"
          className="flex gap-1"
        >
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              onClick={() => setTab(id)}
              className={`-mb-px rounded-t-md border border-b-0 px-3 py-1.5 text-sm font-medium ${tab === id ? "border-line bg-surface text-fg" : "border-transparent text-muted hover:text-fg"}`}
            >
              {label}
              {id === "dex" && entries.length > 0 ? (
                <span className="ml-1 tabular-nums text-muted">
                  {entries.length}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </header>

      <main
        id={`panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="flex-1 space-y-3 p-3"
      >
        {whatsNew ? (
          <div className="rounded-lg border border-accent bg-surface p-3 text-sm">
            <p className="font-semibold">ChessDex 1.0</p>
            <p className="mt-1 text-muted">
              Opponent stats now appear on the game page itself, the full report
              lives in this side panel, and every opponent you face is saved to
              your Dex.
            </p>
            <button
              type="button"
              className="mt-1 text-accent underline"
              onClick={dismissWhatsNew}
            >
              Got it
            </button>
          </div>
        ) : null}
        {tab === "scout" ? (
          <>
            <ScoutView />
            <ReviewCard
              me={me}
              platform={reviewPlatform}
              auto={settings.autoReview}
            />
          </>
        ) : null}
        {tab === "dex" ? (
          <DexView
            onScout={(entry) => {
              void scoutPlayer(entry.platform, entry.username);
              setTab("scout");
            }}
          />
        ) : null}
        {tab === "settings" ? <SettingsView /> : null}
      </main>
    </div>
  );
};
