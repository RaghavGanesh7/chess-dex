import "@src/Popup.css";
import {
  useStorage,
  withErrorBoundary,
  withSuspense,
} from "@extension/shared";
import { exampleThemeStorage } from "@extension/storage";
import { ErrorDisplay, LoadingSpinner } from "@extension/ui";
import { useEffect, useState } from "react";
import type { ChessComPlayerData } from "../../../services/apiService";
import { analyzeGames, PlayerAnalysis } from "../../../services/pgnAnalysisService";

const Popup = () => {
  const { isLight } = useStorage(exampleThemeStorage);

  const [opponentData, setOpponentData] = useState<{
    username: string;
    data: ChessComPlayerData;
  } | null>(null);

  const [analysis, setAnalysis] = useState<PlayerAnalysis | null>(null);

  const [showGames, setShowGames] = useState(false);
  const [isCurrentTabChessCom, setIsCurrentTabChessCom] = useState(false);

  useEffect(() => {
    const getCurrentTab = async () => {
      const queryOptions = { active: true, lastFocusedWindow: true };
      const [tab] = await chrome.tabs.query(queryOptions);
      return tab;
    }

    getCurrentTab().then(tab => {
      setIsCurrentTabChessCom(tab?.url?.includes('chess.com') || false);
    });

    const loadOpponentData = () => {
      chrome.storage.local.get(["currentOpponent"], result => {
        if (result.currentOpponent) {
          setOpponentData(result.currentOpponent);
          if (result.currentOpponent.data.recentGames) {
            setAnalysis(analyzeGames(result.currentOpponent.data.recentGames, result.currentOpponent.username));
          }
        } else {
          setOpponentData(null);
          setAnalysis(null);
        }
      });
    };

    loadOpponentData();

    const listener = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes.currentOpponent) {
        const newData = changes.currentOpponent.newValue;
        setOpponentData(newData || null);
        if (newData && newData.data.recentGames) {
          setAnalysis(analyzeGames(newData.data.recentGames, newData.username));
        } else {
          setAnalysis(null);
        }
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
  };

  const copyAllPGNs = () => {
    if (opponentData?.data?.recentGames) {
      const allPGNs = opponentData.data.recentGames
        .map((game, index) => `// Game ${index + 1}\n${game.pgn}`)
        .join("\n\n");
      navigator.clipboard.writeText(allPGNs);
    }
  };

  // Landing screen when not on chess.com
  if (!isCurrentTabChessCom) {
    return (
      <div className="popup-container">
        {/* Header */}
        <div className="header">
          <div className="header-title">ChessDex</div>
        </div>

        <div className="landing-screen">
          <div className="landing-content">
            <div className="landing-icon">♟️</div>
            <div className="landing-title">VISIT CHESS.COM</div>
            <div className="landing-subtitle">
              Open Chess.com to analyze opponents
            </div>
            <button onClick={openChessCom} className="retro-btn primary landing-btn">
              GO TO CHESS.COM
            </button>
          </div>
        </div>

        <div className="scanline"></div>
      </div>
    );
  }

  // Normal stats view when on chess.com
  return (
    <div className="popup-container">
      {/* Header */}
      <div className="header">
        <div className="header-title">ChessDex</div>
      </div>

      <div className="content-grid">
        {/* Profile Section */}
        <div className="profile-inline">
          <span className="username-inline">
            {opponentData?.username || "WAITING..."}
          </span>
        </div>

        {/* Stats Section */}
        <div className="section stats-section">
          <div className="section-label">STATS</div>
          <div className="stats-grid">
            <div className="stat-group">
              <label>RAPID</label>
              <div className="retro-input">
                {opponentData?.data?.stats.chess_rapid?.last?.rating || "N/A"}
              </div>
            </div>
            <div className="stat-group">
              <label>BLITZ</label>
              <div className="retro-input">
                {opponentData?.data?.stats.chess_blitz?.last?.rating || "N/A"}
              </div>
            </div>
            <div className="stat-group">
              <label>BULLET</label>
              <div className="retro-input">
                {opponentData?.data?.stats.chess_bullet?.last?.rating || "N/A"}
              </div>
            </div>
          </div>
        </div>

        {/* Analysis Section */}
        <div className="section analysis-section">
          <div className="section-label">ANALYSIS</div>
          <div className="stats-grid">
            <div className="stat-group">
              <label>PLAYSTYLE</label>
              <div className="retro-input small-text">
                {analysis?.playstyle || "N/A"}
              </div>
            </div>
            <div className="stat-group">
              <label>OPENING</label>
              <div className="retro-input small-text" title={analysis?.mostPlayedOpening}>
                {analysis?.mostPlayedOpening || "N/A"}
              </div>
            </div>
            <div className="stat-group">
              <label>AVG MOVES</label>
              <div className="retro-input small-text">
                {analysis?.averageMoves || "N/A"}
              </div>
            </div>
          </div>
        </div>

        {/* Win Rate Section */}
        <div className="section winrate-section">
          <div className="section-label">WIN RATES</div>
          <div className="stats-grid">
            <div className="stat-group">
              <label>AS WHITE</label>
              <div className="retro-input small-text">
                {analysis ? `${Math.round(analysis.winRate.white)}%` : "N/A"}
              </div>
            </div>
            <div className="stat-group">
              <label>AS BLACK</label>
              <div className="retro-input small-text">
                {analysis ? `${Math.round(analysis.winRate.black)}%` : "N/A"}
              </div>
            </div>
            <div className="stat-group">
              <label>OVERALL</label>
              <div className="retro-input small-text">
                {analysis ? `${Math.round(analysis.winRate.total)}%` : "N/A"}
              </div>
            </div>
          </div>
        </div>

        {/* Additional Stats Section */}
        <div className="section extra-stats-section">
          <div className="section-label">GAME STATS</div>
          <div className="stats-grid">
            <div className="stat-group">
              <label>DRAW RATE</label>
              <div className="retro-input small-text">
                {analysis ? `${Math.round(analysis.drawRate)}%` : "N/A"}
              </div>
            </div>
            <div className="stat-group">
              <label>LOSS RATE</label>
              <div className="retro-input small-text">
                {analysis ? `${Math.round(analysis.lossRate)}%` : "N/A"}
              </div>
            </div>
            <div className="stat-group">
              <label>GAMES (W/B)</label>
              <div className="retro-input small-text">
                {analysis ? `${analysis.gamesAsWhite}/${analysis.gamesAsBlack}` : "N/A"}
              </div>
            </div>
            <div className="stat-group">
              <label>LONGEST</label>
              <div className="retro-input small-text">
                {analysis?.longestGame ? `${analysis.longestGame} moves` : "N/A"}
              </div>
            </div>
            <div className="stat-group">
              <label>SHORTEST</label>
              <div className="retro-input small-text">
                {analysis?.shortestGame ? `${analysis.shortestGame} moves` : "N/A"}
              </div>
            </div>
          </div>
        </div>

        {/* Controls Section */}
        <div className="section controls-section">
          <div className="section-label">ACTIONS</div>
          <div className="controls-grid">
            {opponentData?.data?.recentGames && (
              <button onClick={() => setShowGames(!showGames)} className="retro-btn">
                {showGames ? "HIDE GAMES" : "SHOW GAMES"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Games Overlay */}
      {showGames && opponentData?.data?.recentGames && (
        <div className="games-overlay">
          <div className="overlay-header">
            <div className="section-label">RECENT GAMES</div>
            <button onClick={() => setShowGames(false)} className="close-btn">
              [X]
            </button>
          </div>
          <button
            onClick={copyAllPGNs}
            className="retro-btn full-width mb-2"
          >
            COPY ALL PGNs
          </button>
          <div className="games-list">
            {opponentData.data.recentGames.map((game, index) => (
              <div key={game.uuid} className="game-item">
                <div className="game-header">
                  <span className="game-type">{game.time_class.toUpperCase()}</span>
                  <span className="game-date">{new Date(game.end_time * 1000).toLocaleDateString()}</span>
                </div>
                <div className="game-players">
                  {game.white.username} vs {game.black.username}
                </div>
                <button
                  onClick={() => copyPGN(game.pgn)}
                  className="retro-btn small"
                >
                  COPY
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="scanline"></div>
    </div>
  );
};

export default withErrorBoundary(
  withSuspense(Popup, <LoadingSpinner />),
  ErrorDisplay,
);
