import { Button, Section } from "./ui";
import { lichessAnalysisUrl, reviewGame } from "../../../../services/review";
import { TIME_CLASS_LABEL } from "../../../../services/scout";
import { loadMyGames } from "../../../../services/scoutService";
import { useSessionValue } from "../hooks";
import { PLATFORM_LABEL, timeAgo } from "../lib";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReviewSummary } from "../../../../services/review";
import type { MyUsernames } from "../../../../services/settings";
import type { GameSummary, Platform } from "../../../../services/types";

const RESULT_WORD = { win: "Won", loss: "Lost", draw: "Drew" } as const;

/**
 * Review of the user's most recent finished game. Stockfish runs inside this
 * page on a game that is already over; it is never given a live position.
 */
export const ReviewCard = ({
  me,
  platform,
  auto,
}: {
  me: MyUsernames;
  platform: Platform;
  auto: boolean;
}) => {
  const username = me[platform];
  const [game, setGame] = useState<GameSummary | null>(null);
  const [status, setStatus] = useState<
    "idle" | "loading" | "reviewing" | "done" | "error"
  >("idle");
  const [progress, setProgress] = useState(0);
  const [review, setReview] = useState<ReviewSummary | null>(null);
  const [error, setError] = useState("");
  const running = useRef(false);
  const lastGameOver = useSessionValue<{ platform: Platform; at: number }>(
    "lastGameOver",
  );

  const loadLatest = useCallback(async (): Promise<GameSummary | null> => {
    if (!username) return null;
    const games = await loadMyGames(platform, username, true);
    return games.find((candidate) => candidate.pgn) ?? null;
  }, [platform, username]);

  const run = useCallback(async (target: GameSummary) => {
    if (running.current) return;
    running.current = true;
    setStatus("reviewing");
    setProgress(0);
    setError("");
    try {
      setReview(
        await reviewGame(target, (done, total) =>
          setProgress(total ? Math.round((done / total) * 100) : 0),
        ),
      );
      setStatus("done");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message.replace("[ChessDex] ", "")
          : "The review failed.",
      );
      setStatus("error");
    } finally {
      running.current = false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setGame(null);
    setReview(null);
    setStatus(username ? "loading" : "idle");
    if (!username) return;
    void loadLatest()
      .then((latest) => {
        if (cancelled) return;
        setGame(latest);
        setStatus("idle");
      })
      .catch(() => !cancelled && setStatus("idle"));
    return () => {
      cancelled = true;
    };
  }, [loadLatest, username]);

  // After a game ends, pick up the finished game once the archive has it.
  useEffect(() => {
    if (
      !lastGameOver ||
      lastGameOver.platform !== platform ||
      Date.now() - lastGameOver.at > 120_000
    )
      return;
    const timer = setTimeout(() => {
      void loadLatest().then((latest) => {
        if (!latest) return;
        setGame(latest);
        setReview(null);
        setStatus("idle");
        if (auto && latest.endTime > lastGameOver.at - 60_000) void run(latest);
      });
    }, 25_000);
    return () => clearTimeout(timer);
  }, [auto, lastGameOver, loadLatest, platform, run]);

  if (!username) {
    return (
      <Section title="Your last game">
        <p className="text-sm text-muted">
          Add your {PLATFORM_LABEL[platform]} username in Settings to review
          your own finished games.
        </p>
      </Section>
    );
  }

  return (
    <Section
      title="Your last game"
      note={game ? timeAgo(game.endTime) : undefined}
    >
      {status === "loading" ? (
        <p className="text-sm text-muted">Looking for your last game…</p>
      ) : !game ? (
        <p className="text-sm text-muted">
          No finished games found for {username}.
        </p>
      ) : (
        <div className="space-y-2">
          <p className="text-sm">
            <span
              className={
                game.result === "win"
                  ? "font-medium text-good"
                  : game.result === "loss"
                    ? "font-medium text-bad"
                    : "font-medium text-muted"
              }
            >
              {RESULT_WORD[game.result]}
            </span>{" "}
            as {game.color === "white" ? "White" : "Black"} against{" "}
            <span className="font-medium">{game.opponent}</span>
            <span className="text-muted">
              {" "}
              · {TIME_CLASS_LABEL[game.timeClass]} · {Math.ceil(game.plies / 2)}{" "}
              moves
            </span>
          </p>

          {status === "reviewing" ? (
            <div>
              <div
                className="h-1.5 overflow-hidden rounded bg-raised"
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Review progress"
              >
                <div
                  className="h-full bg-accent"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-muted">
                Reviewing the finished game… {progress}%
              </p>
            </div>
          ) : null}

          {status === "error" ? (
            <p className="text-sm text-bad">{error}</p>
          ) : null}

          {review && status === "done" ? (
            <div className="space-y-2">
              <p className="text-sm font-medium leading-snug">{review.line}</p>
              <p className="text-sm text-muted">
                Accuracy {review.accuracy}% · {review.counts.blunders} blunder
                {review.counts.blunders === 1 ? "" : "s"},{" "}
                {review.counts.mistakes} mistake
                {review.counts.mistakes === 1 ? "" : "s"},{" "}
                {review.counts.inaccuracies} inaccurac
                {review.counts.inaccuracies === 1 ? "y" : "ies"}
              </p>
              {review.mistakes.length > 0 ? (
                <div>
                  <h3 className="mb-1 text-xs font-medium text-muted">
                    Key mistakes
                  </h3>
                  <ul className="space-y-1 text-sm">
                    {review.mistakes.map((mistake) => (
                      <li
                        key={`${mistake.moveNumber}-${mistake.played}`}
                        className="flex items-baseline justify-between gap-2"
                      >
                        <span>
                          Move {mistake.moveNumber}:{" "}
                          <span className="font-medium">{mistake.played}</span>
                          {mistake.better ? (
                            <span className="text-muted">
                              {" "}
                              · better {mistake.better}
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 tabular-nums text-bad">
                          −{mistake.pawnsLost.toFixed(1)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-1.5">
            {status !== "reviewing" && status !== "done" ? (
              <Button variant="primary" onClick={() => void run(game)}>
                Review this game
              </Button>
            ) : null}
            <a
              className="rounded-md border border-line bg-surface px-3 py-1.5 text-sm font-medium text-fg no-underline hover:bg-raised"
              href={lichessAnalysisUrl(game)}
              target="_blank"
              rel="noreferrer"
            >
              Full analysis on Lichess
            </a>
            <a
              className="rounded-md border border-line bg-surface px-3 py-1.5 text-sm font-medium text-fg no-underline hover:bg-raised"
              href={game.url}
              target="_blank"
              rel="noreferrer"
            >
              Open game
            </a>
          </div>
        </div>
      )}
    </Section>
  );
};
