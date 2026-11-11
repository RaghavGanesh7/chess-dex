import { SampleCard } from "../components/SampleCard";
import { Button, inputClass, Logo } from "../components/ui";
import { useMe, useSettings } from "../hooks";
import { openTab } from "../lib";
import { useEffect, useState } from "react";
import type { Platform } from "../../../../services/types";

const Step = ({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
}) => (
  <li className="flex gap-3">
    <span
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-dex text-xs font-bold text-white"
      aria-hidden="true"
    >
      {n}
    </span>
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="text-sm text-muted">{children}</p>
    </div>
  </li>
);

/** Shown once after install. One screen: what you get, what is read, where to try it. */
export const Welcome = () => {
  const [, update, loaded] = useSettings();
  const [me, saveMe] = useMe();
  const [names, setNames] = useState<Record<Platform, string>>({
    chesscom: "",
    lichess: "",
  });

  useEffect(() => {
    if (loaded) update({ welcomed: true });
  }, [loaded, update]);

  useEffect(
    () => setNames({ chesscom: me.chesscom ?? "", lichess: me.lichess ?? "" }),
    [me],
  );

  const field = (platform: Platform, label: string) => (
    <div>
      <label
        htmlFor={`welcome-${platform}`}
        className="mb-1 block text-xs font-medium text-muted"
      >
        {label}
      </label>
      <input
        id={`welcome-${platform}`}
        className={inputClass}
        value={names[platform]}
        placeholder="Optional"
        autoComplete="off"
        spellCheck={false}
        onChange={(event) =>
          setNames((current) => ({
            ...current,
            [platform]: event.target.value,
          }))
        }
        onBlur={() =>
          names[platform].trim() !== (me[platform] ?? "") &&
          saveMe(platform, names[platform])
        }
      />
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <header className="mb-6 flex items-center gap-3">
        <Logo size={40} />
        <div>
          <h1 className="text-2xl font-bold leading-tight">
            Welcome to ChessDex
          </h1>
          <p className="text-sm text-muted">
            Know who you are playing in two seconds.
          </p>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="what">
          <h2 id="what" className="mb-2 text-base font-semibold">
            What you will see
          </h2>
          <SampleCard />
          <ol className="mt-4 space-y-3">
            <Step n={1} title="Open a game">
              On Chess.com or Lichess. A small pill appears beside your
              opponent’s name and the card opens near the board.
            </Step>
            <Step n={2} title="Read the verdict">
              One line on their form, then rating, account age, how they lose,
              and their usual opening against your colour.
            </Step>
            <Step n={3} title="Build your Dex">
              Every opponent is saved with your record against them. Add notes
              and tags; you will be told when you meet again.
            </Step>
          </ol>
        </section>

        <div className="space-y-6">
          <section
            aria-labelledby="privacy"
            className="rounded-lg border border-line bg-surface p-4"
          >
            <h2 id="privacy" className="mb-2 text-base font-semibold">
              What ChessDex reads
            </h2>
            <ul className="list-disc space-y-1.5 pl-4 text-sm">
              <li>The usernames shown on the game page you have open.</li>
              <li>
                Public profiles and finished games, from the official Chess.com
                and Lichess public data.
              </li>
            </ul>
            <h3 className="mb-1 mt-3 text-sm font-semibold">
              What it never does
            </h3>
            <ul className="list-disc space-y-1.5 pl-4 text-sm">
              <li>
                It never sends your data anywhere. Your Dex, notes and settings
                stay in this browser.
              </li>
              <li>
                It never reads your password, messages, or anything on other
                websites.
              </li>
              <li>
                It never analyses a game in progress. The engine reviews
                finished games only.
              </li>
            </ul>
          </section>

          <section
            aria-labelledby="you"
            className="rounded-lg border border-line bg-surface p-4"
          >
            <h2 id="you" className="mb-1 text-base font-semibold">
              Your usernames
            </h2>
            <p className="mb-2 text-sm text-muted">
              Optional. ChessDex picks them up from your first game if you leave
              these blank.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {field("chesscom", "Chess.com")}
              {field("lichess", "Lichess")}
            </div>
          </section>

          <section aria-labelledby="try">
            <h2 id="try" className="mb-2 text-base font-semibold">
              Try it now
            </h2>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => openTab("https://lichess.org/tv")}
              >
                Watch a live game on Lichess
              </Button>
              <Button
                onClick={() => openTab("https://www.chess.com/play/online")}
              >
                Play on Chess.com
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted">
              The live game is a quick demo: the card shows the player at the
              top of the board. Press Alt+Shift+D to hide or show it. If you
              would rather see nothing until a game is over, turn on “Hide
              during the game” in the ChessDex settings.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
