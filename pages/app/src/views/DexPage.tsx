import { DexView } from "../components/DexView";
import { SettingsView } from "../components/SettingsView";
import { Logo } from "../components/ui";
import { useSettings } from "../hooks";
import { profileUrl } from "../lib";
import { useEffect, useState } from "react";

type Tab = "dex" | "settings";

/** Full-page view of the collection, opened from the popup or the side panel. */
export const DexPage = () => {
  useSettings();
  const [tab, setTab] = useState<Tab>(() =>
    location.hash === "#settings" ? "settings" : "dex",
  );

  useEffect(() => {
    void chrome.runtime
      .sendMessage({ type: "reconcile" })
      .catch(() => undefined);
    const onHash = () =>
      setTab(location.hash === "#settings" ? "settings" : "dex");
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-10">
      <header className="mb-4 border-b-4 border-dex py-4">
        <div className="flex items-center gap-3">
          <Logo size={32} />
          <div>
            <h1 className="text-xl font-bold leading-tight">My Dex</h1>
            <p className="text-sm text-muted">
              Every opponent you have faced, with your record, notes and tags.
            </p>
          </div>
          <span className="flex-1" />
          <nav aria-label="Sections" className="flex gap-1">
            {(["dex", "settings"] as const).map((id) => (
              <a
                key={id}
                href={`#${id}`}
                aria-current={tab === id ? "page" : undefined}
                className={`rounded-md px-3 py-1.5 text-sm font-medium no-underline ${tab === id ? "bg-raised text-fg" : "text-muted hover:text-fg"}`}
              >
                {id === "dex" ? "Collection" : "Settings"}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main>
        {tab === "dex" ? (
          <DexView
            wide
            onScout={(entry) =>
              window.open(
                profileUrl(entry.platform, entry.username),
                "_blank",
                "noopener",
              )
            }
          />
        ) : (
          <div className="max-w-xl">
            <SettingsView />
          </div>
        )}
      </main>
    </div>
  );
};
