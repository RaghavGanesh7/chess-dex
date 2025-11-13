import "@src/Popup.css";
import { t } from "@extension/i18n";
import {
  useStorage,
  withErrorBoundary,
  withSuspense,
} from "@extension/shared";
import { exampleThemeStorage } from "@extension/storage";
import { cn, ErrorDisplay, LoadingSpinner, ToggleButton } from "@extension/ui";
import { useEffect, useState } from "react";
import type { ChessComPlayerData } from "../../../services/apiService";

const Popup = () => {
  const { isLight } = useStorage(exampleThemeStorage);

  const [opponentData, setOpponentData] = useState<{
    username: string;
    data: ChessComPlayerData;
  } | null>(null);

  const [showGames, setShowGames] = useState(false);
  const [isCurrentTabChessCom, setIsCurrentTabChessCom] = useState(false);

  useEffect(() => {

      const getCurrentTab = async () => {
      const  queryOptions = { active: true, lastFocusedWindow: true };
      // `tab` will either be a `tabs.Tab` instance or `undefined`.
      const [tab] = await chrome.tabs.query(queryOptions);
      return tab;
    }

    getCurrentTab().then(tab => {
      console.log(tab);
      setIsCurrentTabChessCom(tab?.url?.includes('chess.com') || false);
    });

    // Load opponent data from storage
    const loadOpponentData = () => {
      chrome.storage.local.get(["currentOpponent"], result => {
        if (result.currentOpponent) {
          console.log(result);
          setOpponentData(result.currentOpponent);
        } else {
          setOpponentData(null);
        }
      });
    };

    // Initial load
    loadOpponentData();

    // Listen for storage changes
    const listener = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes.currentOpponent) {
        setOpponentData(changes.currentOpponent.newValue || null);
      }
    };

    chrome.storage.onChanged.addListener(listener);

    return () => {
      chrome.storage.onChanged.removeListener(listener);
    };
  }, []);

  const openChessCom = () => {
    chrome.tabs.create({ url: "https://www.chess.com" });
  };

  const copyPGN = (pgn: string) => {
    navigator.clipboard.writeText(pgn);
    console.log("PGN copied to clipboard");
  };

  const copyAllPGNs = () => {
    if (opponentData?.data?.recentGames) {
      const allPGNs = opponentData.data.recentGames
        .map((game, index) => `// Game ${index + 1}\n${game.pgn}`)
        .join("\n\n");
      navigator.clipboard.writeText(allPGNs);
      console.log("All PGNs copied to clipboard");
    }
  };

  return (
    <div
      className={cn(
        "flex h-full min-h-[400px] w-[400px] flex-col p-4",
        isLight ? "bg-white" : "bg-gray-900",
      )}>
      <header className="mb-4 text-center">
        <h1 className={cn("text-2xl font-bold", isLight ? "text-gray-900" : "text-white")}>
          ChessDex
        </h1>
        <p className={cn("text-sm", isLight ? "text-gray-600" : "text-gray-400")}>
          Your companion in the world of chess
        </p>
      </header>

      {opponentData ? (
        <div className="mb-4 flex-1 overflow-y-auto">
          <div className="mb-4 text-center">
            <h2 className={cn("text-lg font-semibold", isLight ? "text-gray-900" : "text-white")}>
              Opponent: {opponentData.username}
            </h2>
            {opponentData.data?.profile?.avatar && (
              <img
                src={opponentData.data.profile.avatar}
                alt="Opponent Avatar"
                className="mx-auto mt-2 h-20 w-20 rounded-full"
              />
            )}
            {opponentData.data?.stats && (
              <div className={cn("mt-2 text-sm", isLight ? "text-gray-700" : "text-gray-300")}>
                {opponentData.data.stats.chess_rapid?.last?.rating && (
                  <p>Rapid: {opponentData.data.stats.chess_rapid.last.rating}</p>
                )}
                {opponentData.data.stats.chess_blitz?.last?.rating && (
                  <p>Blitz: {opponentData.data.stats.chess_blitz.last.rating}</p>
                )}
                {opponentData.data.stats.chess_bullet?.last?.rating && (
                  <p>Bullet: {opponentData.data.stats.chess_bullet.last.rating}</p>
                )}
              </div>
            )}
          </div>

          {opponentData.data?.recentGames && opponentData.data.recentGames.length > 0 && (
            <div className="mt-4">
              <button
                onClick={() => setShowGames(!showGames)}
                className={cn(
                  "mb-2 w-full rounded px-4 py-2 font-semibold",
                  isLight
                    ? "bg-green-500 text-white hover:bg-green-600"
                    : "bg-green-700 text-white hover:bg-green-800",
                )}>
                {showGames ? "Hide" : "Show"} Recent Games ({opponentData.data.recentGames.length})
              </button>

              {showGames && (
                <div className="space-y-2">
                  <button
                    onClick={copyAllPGNs}
                    className={cn(
                      "mb-2 w-full rounded px-3 py-1 text-sm font-semibold",
                      isLight
                        ? "bg-purple-500 text-white hover:bg-purple-600"
                        : "bg-purple-700 text-white hover:bg-purple-800",
                    )}>
                    Copy All PGNs
                  </button>

                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {opponentData.data.recentGames.map((game, index) => (
                      <div
                        key={game.uuid}
                        className={cn(
                          "rounded border p-2",
                          isLight ? "border-gray-300 bg-gray-50" : "border-gray-700 bg-gray-800",
                        )}>
                        <div className={cn("text-xs", isLight ? "text-gray-700" : "text-gray-300")}>
                          <p className="font-semibold">
                            Game {index + 1} - {game.time_class}
                          </p>
                          <p>
                            {game.white.username} vs {game.black.username}
                          </p>
                          <p>Date: {new Date(game.end_time * 1000).toLocaleDateString()}</p>
                        </div>
                        <button
                          onClick={() => copyPGN(game.pgn)}
                          className={cn(
                            "mt-1 w-full rounded px-2 py-1 text-xs",
                            isLight
                              ? "bg-blue-400 text-white hover:bg-blue-500"
                              : "bg-blue-600 text-white hover:bg-blue-700",
                          )}>
                          Copy PGN
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className={cn("mb-4 text-sm", isLight ? "text-gray-600" : "text-gray-400")}>
          Start a game on chess.com to see opponent info
        </p>
      )}

      <footer className="mt-auto flex flex-col gap-2 pt-4">
        {isCurrentTabChessCom &&<button
          onClick={openChessCom}
          className={cn(
            "w-full rounded px-4 py-2 font-semibold",
            isLight
              ? "bg-blue-500 text-white hover:bg-blue-600"
              : "bg-blue-700 text-white hover:bg-blue-800",
          )}>
          Open Chess.com
        </button>}
        <ToggleButton>
          {t("toggleTheme")} {isLight ? "🌙" : "☀️"}
        </ToggleButton>
      </footer>
    </div>
  );
};

export default withErrorBoundary(
  withSuspense(Popup, <LoadingSpinner />),
  ErrorDisplay,
);
