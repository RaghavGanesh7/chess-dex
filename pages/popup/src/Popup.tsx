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
      const queryOptions = { active: true, lastFocusedWindow: true };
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
    <div className="pokedex-container h-full min-h-[450px] w-[320px] p-2">
      {/* Top Section: Camera and Lights */}
      <div className="pokedex-top">
        <div className="camera-lens"></div>
        <div className="indicator-lights">
          <div className="light red"></div>
          <div className="light yellow"></div>
          <div className="light green"></div>
        </div>
      </div>

      {/* Screen Area */}
      <div className="pokedex-screen-container">
        <div className={cn("pokedex-screen", opponentData ? "active" : "")}>
          {opponentData ? (
            <div className="flex w-full flex-col items-center">
              <div className="mb-2 flex items-center gap-2">
                <h2 className="text-lg font-bold text-black">
                  {opponentData.username}
                </h2>
                {opponentData.data?.profile?.country && (
                  <span className="text-xs text-gray-700">
                    ({opponentData.data.profile.country.slice(-2)})
                  </span>
                )}
              </div>

              {opponentData.data?.profile?.avatar ? (
                <img
                  src={opponentData.data.profile.avatar}
                  alt="Opponent Avatar"
                  className="mb-4 h-24 w-24 border-4 border-gray-400 bg-white object-cover"
                />
              ) : (
                <div className="mb-4 flex h-24 w-24 items-center justify-center border-4 border-gray-400 bg-white text-4xl">
                  ?
                </div>
              )}

              <div className="w-full space-y-1 px-2">
                {/* Stats as Progress Bars */}
                <div className="stat-row">
                  <span className="stat-label text-black">RAPID</span>
                  <div className="stat-bar-container">
                    <div
                      className="stat-bar-fill"
                      style={{ width: `${Math.min((opponentData.data.stats.chess_rapid?.last?.rating || 0) / 3000 * 100, 100)}%` }}
                    ></div>
                  </div>
                  <span className="ml-1 text-xs font-bold text-black">{opponentData.data.stats.chess_rapid?.last?.rating || "N/A"}</span>
                </div>
                <div className="stat-row">
                  <span className="stat-label text-black">BLITZ</span>
                  <div className="stat-bar-container">
                    <div
                      className="stat-bar-fill"
                      style={{ width: `${Math.min((opponentData.data.stats.chess_blitz?.last?.rating || 0) / 3000 * 100, 100)}%`, backgroundColor: '#ffcc00' }}
                    ></div>
                  </div>
                  <span className="ml-1 text-xs font-bold text-black">{opponentData.data.stats.chess_blitz?.last?.rating || "N/A"}</span>
                </div>
                <div className="stat-row">
                  <span className="stat-label text-black">BULLET</span>
                  <div className="stat-bar-container">
                    <div
                      className="stat-bar-fill"
                      style={{ width: `${Math.min((opponentData.data.stats.chess_bullet?.last?.rating || 0) / 3000 * 100, 100)}%`, backgroundColor: '#ff5500' }}
                    ></div>
                  </div>
                  <span className="ml-1 text-xs font-bold text-black">{opponentData.data.stats.chess_bullet?.last?.rating || "N/A"}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center text-green-500">
              <p className="mb-2 text-sm">SCANNING FOR OPPONENT...</p>
              <p className="text-xs">Start a game on Chess.com</p>
            </div>
          )}
        </div>
      </div>

      {/* Controls Area */}
      <div className="pokedex-controls mt-2 px-2">
        <div className="d-pad">
          <button className="d-pad-btn d-pad-up"></button>
          <button className="d-pad-btn d-pad-right"></button>
          <button className="d-pad-btn d-pad-down"></button>
          <button className="d-pad-btn d-pad-left"></button>
          <div className="d-pad-center"></div>
        </div>

        <div className="flex flex-col gap-2">
          {opponentData?.data?.recentGames && (
            <button
              onClick={() => setShowGames(!showGames)}
              className="rounded bg-blue-500 px-2 py-1 text-xs font-bold text-white shadow-md active:translate-y-0.5"
            >
              {showGames ? "HIDE GAMES" : "SHOW GAMES"}
            </button>
          )}
          {isCurrentTabChessCom && (
            <button
              onClick={openChessCom}
              className="rounded bg-green-600 px-2 py-1 text-xs font-bold text-white shadow-md active:translate-y-0.5"
            >
              OPEN CHESS.COM
            </button>
          )}
        </div>
      </div>

      {/* Recent Games List (Overlay or separate section) */}
      {showGames && opponentData?.data?.recentGames && (
        <div className="absolute bottom-4 left-4 right-4 top-20 overflow-y-auto rounded border-2 border-gray-700 bg-white p-2 shadow-lg z-10">
          <div className="mb-2 flex justify-between">
            <h3 className="font-bold text-black">Recent Games</h3>
            <button onClick={() => setShowGames(false)} className="text-red-500 font-bold">X</button>
          </div>
          <button
            onClick={copyAllPGNs}
            className="mb-2 w-full rounded bg-purple-600 px-2 py-1 text-xs font-bold text-white"
          >
            COPY ALL PGNs
          </button>
          <div className="space-y-2">
            {opponentData.data.recentGames.map((game, index) => (
              <div key={game.uuid} className="rounded border border-gray-300 bg-gray-100 p-2 text-xs text-black">
                <p className="font-bold">Game {index + 1} - {game.time_class}</p>
                <p>{game.white.username} vs {game.black.username}</p>
                <p>{new Date(game.end_time * 1000).toLocaleDateString()}</p>
                <button
                  onClick={() => copyPGN(game.pgn)}
                  className="mt-1 w-full rounded bg-blue-500 px-1 py-0.5 text-white hover:bg-blue-600"
                >
                  Copy PGN
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default withErrorBoundary(
  withSuspense(Popup, <LoadingSpinner />),
  ErrorDisplay,
);
