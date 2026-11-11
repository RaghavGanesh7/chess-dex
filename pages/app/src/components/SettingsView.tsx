import { Button, inputClass, Section, Toggle } from "./ui";
import { clearDex, exportDex, importDex } from "../../../../services/dex";
import { useDex, useMe, useSettings } from "../hooks";
import { openTab } from "../lib";
import { useEffect, useRef, useState } from "react";
import type {
  CardPosition,
  ChipId,
  Platform,
  ThemeChoice,
} from "../../../../services/types";
import type { ChangeEvent } from "react";

const CHIP_LABELS: Array<[ChipId, string, string]> = [
  ["rating", "Rating and peak", "For the time control being played"],
  ["form", "Recent form", "The last ten results, newest first"],
  ["age", "Account age", "How long the account has existed"],
  ["endings", "How their losses end", "On time, by resignation, by checkmate"],
  ["opening", "Top opening", "Their most-played opening against your colour"],
  ["signals", "Account signals", "New account, fast climb, unusual win rate"],
  ["h2h", "Your record", "Your results against this player"],
];

const UsernameField = ({
  platform,
  label,
  value,
  onSave,
}: {
  platform: Platform;
  label: string;
  value: string;
  onSave: (platform: Platform, username: string) => void;
}) => {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const id = `me-${platform}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-muted">
        {label}
      </label>
      <input
        id={id}
        className={inputClass}
        value={draft}
        placeholder="Detected automatically from your games"
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => draft.trim() !== value && onSave(platform, draft)}
      />
    </div>
  );
};

export const SettingsView = () => {
  const [settings, update] = useSettings();
  const [me, saveMe] = useMe();
  const { entries } = useDex();
  const [message, setMessage] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const download = async () => {
    const data = await exportDex();
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `chessdex-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage(`Exported ${data.entries.length} entries.`);
  };

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const count = await importDex(JSON.parse(await file.text()));
      setMessage(`Imported ${count} entries.`);
    } catch (cause) {
      setMessage(
        cause instanceof Error
          ? cause.message
          : "That file could not be imported.",
      );
    }
  };

  return (
    <div className="space-y-3">
      <Section title="Card">
        <Toggle
          label="Show the card on game pages"
          checked={settings.enabled}
          onChange={(enabled) => update({ enabled })}
        />
        <Toggle
          label="Hide during the game, show after"
          hint="Nothing about your opponent is shown until the game is over."
          checked={settings.hideDuringGame}
          onChange={(hideDuringGame) => update({ hideDuringGame })}
        />
        <Toggle
          label="Start collapsed"
          hint="Only the small pill beside the opponent’s name is shown until you click it."
          checked={settings.collapsedByDefault}
          onChange={(collapsedByDefault) => update({ collapsedByDefault })}
        />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="card-position"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Card position
            </label>
            <select
              id="card-position"
              className={inputClass}
              value={settings.cardPosition}
              onChange={(event) =>
                update({ cardPosition: event.target.value as CardPosition })
              }
            >
              <option value="auto">Automatic (near the board)</option>
              <option value="top-right">Top right</option>
              <option value="bottom-right">Bottom right</option>
              <option value="bottom-left">Bottom left</option>
              {settings.customPosition ? (
                <option value="custom">Where I dragged it</option>
              ) : null}
            </select>
          </div>
          <div>
            <label
              htmlFor="theme"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Theme
            </label>
            <select
              id="theme"
              className={inputClass}
              value={settings.theme}
              onChange={(event) =>
                update({ theme: event.target.value as ThemeChoice })
              }
            >
              <option value="auto">Match the site</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">
          Drag the card by its top edge to move it. Press Alt+Shift+D to show or
          hide it.{" "}
          <button
            type="button"
            className="text-accent underline"
            onClick={() => openTab("chrome://extensions/shortcuts")}
          >
            Change the shortcut
          </button>
        </p>
      </Section>

      <Section title="What the card shows">
        {CHIP_LABELS.map(([id, label, hint]) => (
          <Toggle
            key={id}
            label={label}
            hint={hint}
            checked={settings.chips[id]}
            onChange={(on) =>
              update({ chips: { ...settings.chips, [id]: on } })
            }
          />
        ))}
      </Section>

      <Section title="You">
        <div className="space-y-2">
          <UsernameField
            platform="chesscom"
            label="Your Chess.com username"
            value={me.chesscom ?? ""}
            onSave={saveMe}
          />
          <UsernameField
            platform="lichess"
            label="Your Lichess username"
            value={me.lichess ?? ""}
            onSave={saveMe}
          />
        </div>
        <p className="mt-2 text-xs text-muted">
          Used to work out your record against each opponent and to review your
          own finished games.
        </p>
        <div className="mt-1">
          <Toggle
            label="Review my game when it ends"
            hint="Runs while the side panel is open, on the finished game only."
            checked={settings.autoReview}
            onChange={(autoReview) => update({ autoReview })}
          />
        </div>
      </Section>

      <Section
        title="Your Dex"
        note={`${entries.length} entr${entries.length === 1 ? "y" : "ies"}`}
      >
        <Toggle
          label="Save opponents to my Dex"
          hint="Turn off to scout without keeping a record."
          checked={settings.recordDex}
          onChange={(recordDex) => update({ recordDex })}
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Button
            onClick={() => void download()}
            disabled={entries.length === 0}
          >
            Export
          </Button>
          <Button onClick={() => fileInput.current?.click()}>Import</Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Import a Dex file"
            onChange={(event) => void upload(event)}
          />
          {confirmClear ? (
            <>
              <Button
                variant="danger"
                onClick={() => {
                  void clearDex().then(() => setMessage("Dex cleared."));
                  setConfirmClear(false);
                }}
              >
                Yes, delete all {entries.length}
              </Button>
              <Button onClick={() => setConfirmClear(false)}>Keep</Button>
            </>
          ) : (
            <Button
              variant="danger"
              onClick={() => setConfirmClear(true)}
              disabled={entries.length === 0}
            >
              Clear Dex
            </Button>
          )}
        </div>
        {message ? (
          <p className="mt-2 text-xs text-muted" role="status">
            {message}
          </p>
        ) : null}
      </Section>

      <Section title="Privacy and fair play">
        <ul className="list-disc space-y-1 pl-4 text-sm text-muted">
          <li>
            ChessDex reads only public profile and game data from Chess.com and
            Lichess.
          </li>
          <li>
            Your Dex, notes and settings stay in this browser. There is no
            account and no server.
          </li>
          <li>
            The chess engine only ever looks at games that are already finished.
          </li>
        </ul>
      </Section>
    </div>
  );
};
