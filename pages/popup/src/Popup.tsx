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

  useEffect(() => {
    // Load opponent data from storage
    chrome.storage.local.get(["currentOpponent"], result => {
      if (result.currentOpponent) {
        setOpponentData(result.currentOpponent);
      }
    });
  }, []);


  const openChessCom = () => {
    chrome.tabs.create({ url: "https://www.chess.com" });
  };

  return (
    <div
      className={cn(
        "flex h-full min-h-[200px] w-[300px] flex-col items-center justify-between p-4",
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
        <div className="mb-4 text-center">
          <h2 className={cn("text-lg font-semibold", isLight ? "text-gray-900" : "text-white")}>
            Opponent: {opponentData.username}
          </h2>
          {opponentData.data?.profile?.avatar && (
            <img
              src={opponentData.data.profile.avatar}
              alt="Opponent Avatar"
              className="mt-2 h-20 w-20 rounded-full"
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
      ) : (
        <p className={cn("mb-4 text-sm", isLight ? "text-gray-600" : "text-gray-400")}>
          Start a game on chess.com to see opponent info
        </p>
      )}

      <footer className="flex w-full flex-col gap-2">
        <button
          onClick={openChessCom}
          className={cn(
            "w-full rounded px-4 py-2 font-semibold",
            isLight
              ? "bg-blue-500 text-white hover:bg-blue-600"
              : "bg-blue-700 text-white hover:bg-blue-800",
          )}>
          Open Chess.com
        </button>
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
