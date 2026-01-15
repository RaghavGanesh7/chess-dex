import "@src/Popup.css";
import { fetchChessComRecentGames } from "../../../services/apiService";
import { analyzeGame } from "../../../services/engineAnalysisService";
import { analyzeGames } from "../../../services/pgnAnalysisService";
import {
  withErrorBoundary,
  withSuspense,
} from "@extension/shared";
import { ErrorDisplay, LoadingSpinner } from "@extension/ui";
import { useEffect, useState } from "react";
import type { ChessComPlayerData, ChessComGame } from "../../../services/apiService";
import type { GameAnalysisResult } from "../../../services/engineAnalysisService";
import type { PlayerAnalysis } from "../../../services/pgnAnalysisService";

const Popup = () => {

  const [opponentData, setOpponentData] = useState<{
    username: string;
    data: ChessComPlayerData;
  } | null>(null);

  const [analysis, setAnalysis] = useState<PlayerAnalysis | null>(null);

  const [showGames, setShowGames] = useState(false);
  const [isCurrentTabChessCom, setIsCurrentTabChessCom] = useState(false);

  // Game analysis state
  const [gameAnalysis, setGameAnalysis] = useState<GameAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState({ current: 0, total: 0 });
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [myUsername, setMyUsername] = useState<string | null>(null);
  const [myRecentGames, setMyRecentGames] = useState<ChessComGame[]>([]);
  const [isLoadingMyGames, setIsLoadingMyGames] = useState(false);

  // Get the last game the user played (first game in their recent games)
  const lastGame = myRecentGames.length > 0 ? myRecentGames[0] : null;

  // Determine user's color in the last game (user is the one NOT the opponent)
  const getUserColorInGame = () => {
    if (!lastGame) return null;

    // If we have myUsername, use it to determine color
    if (myUsername) {
      if (lastGame.white.username.toLowerCase() === myUsername.toLowerCase()) return 'white';
      if (lastGame.black.username.toLowerCase() === myUsername.toLowerCase()) return 'black';
    }

    // Fallback: assume user is NOT the opponent we are looking at
    if (opponentData) {
      const opponentUsername = opponentData.username.toLowerCase();
      if (lastGame.white.username.toLowerCase() === opponentUsername) {
        return 'black'; // User played as black
      } else {
        return 'white'; // User played as white
      }
    }

    return 'white'; // Default fallback
  };

  const userColorInLastGame = getUserColorInGame();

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
      chrome.storage.local.get(["currentOpponent", "myUsername"], result => {
        if (result.myUsername) {
          setMyUsername(result.myUsername);
        }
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
      if (changes.myUsername) {
        setMyUsername(changes.myUsername.newValue || null);
      }
      if (changes.currentOpponent) {
        const newData = changes.currentOpponent.newValue;
        setOpponentData(newData || null);
        if (newData && newData.data.recentGames) {
          setAnalysis(analyzeGames(newData.data.recentGames, newData.username));
        } else {
          setAnalysis(null);
        }
        // Reset analysis when opponent changes
        setGameAnalysis(null);
        setAnalysisError(null);
      }
    };

    chrome.storage.onChanged.addListener(listener);

    return () => {
      chrome.storage.onChanged.removeListener(listener);
    };
  }, []);

  // Fetch user's recent games when myUsername is available
  useEffect(() => {
    if (!myUsername) {
      setMyRecentGames([]);
      return;
    }

    const fetchMyGames = async () => {
      setIsLoadingMyGames(true);
      try {
        const games = await fetchChessComRecentGames(myUsername, 10);
        setMyRecentGames(games);
      } catch (error) {
        console.error('[ChessDex] Failed to fetch user games:', error);
        setMyRecentGames([]);
      } finally {
        setIsLoadingMyGames(false);
      }
    };

    fetchMyGames();
  }, [myUsername]);

  const startAnalysis = async () => {
    if (!lastGame || !userColorInLastGame) return;

    setIsAnalyzing(true);
    setAnalysisError(null);
    setGameAnalysis(null);

    try {
      const result = await analyzeGame(
        lastGame.pgn,
        userColorInLastGame,
        (current, total) => setAnalysisProgress({ current, total })
      );
      setGameAnalysis(result);
    } catch (error) {
      console.error('[ChessDex] Analysis error:', error);
      setAnalysisError(error instanceof Error ? error.message : 'Analysis failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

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

  // Helper to get color for move quality
  const getQualityColor = (quality: string) => {
    switch (quality) {
      case 'best': return '#1baca6';
      case 'excellent': return '#96bc4b';
      case 'good': return '#a3a3a3';
      case 'inaccuracy': return '#f7c631';
      case 'mistake': return '#e58f2a';
      case 'blunder': return '#ca3531';
      default: return '#a3a3a3';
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

        {/* My Game Analysis Section */}
        <div className="section my-analysis-section">
          <div className="section-label">MY GAME ANALYSIS</div>

          {!lastGame ? (
            <div className="analysis-placeholder">
              <div className="retro-input small-text">No game detected yet. Play a game on chess.com!</div>
            </div>
          ) : !gameAnalysis && !isAnalyzing ? (
            <div className="analysis-actions">
              <button onClick={startAnalysis} className="retro-btn primary">
                ANALYZE LAST GAME
              </button>
              <div className="game-info">
                Played as {userColorInLastGame?.toUpperCase()}
              </div>
            </div>
          ) : isAnalyzing ? (
            <div className="analysis-loading">
              <div className="loading-text">Analyzing...</div>
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${analysisProgress.total > 0 ? (analysisProgress.current / analysisProgress.total) * 100 : 0}%` }}
                />
              </div>
              <div className="progress-text">
                {analysisProgress.current} / {analysisProgress.total} moves
              </div>
            </div>
          ) : analysisError ? (
            <div className="analysis-error">
              <div className="error-text">{analysisError}</div>
              <button onClick={startAnalysis} className="retro-btn">RETRY</button>
            </div>
          ) : gameAnalysis ? (
            <div className="analysis-results">
              <div className="accuracy-display">
                <div className="accuracy-label">ACCURACY</div>
                <div className="accuracy-value" style={{
                  color: gameAnalysis.accuracy >= 90 ? '#1baca6' :
                    gameAnalysis.accuracy >= 70 ? '#96bc4b' :
                      gameAnalysis.accuracy >= 50 ? '#f7c631' : '#ca3531'
                }}>
                  {gameAnalysis.accuracy}%
                </div>
              </div>

              <div className="move-summary">
                {['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder'].map((quality, index) => {
                  const moves = gameAnalysis.moveAnalyses
                    .filter(m => m.quality === quality)
                    .map(m => m.moveNumber);

                  if (moves.length === 0 && index > 2) return null; // Hide bad moves if 0, show good ones always

                  const getIcon = () => {
                    switch (quality) {
                      case 'best': return '★';
                      case 'excellent': return '✓';
                      case 'good': return '○';
                      case 'inaccuracy': return '?!';
                      case 'mistake': return '?';
                      case 'blunder': return '??';
                      default: return '';
                    }
                  };

                  return (
                    <div key={quality} className="quality-row-container" style={{ display: 'flex', alignItems: 'center', marginBottom: '4px', flexWrap: 'wrap' }}>
                      <span className="quality-badge" style={{ backgroundColor: getQualityColor(quality), marginRight: '8px' }}>
                        {getIcon()} {moves.length}
                      </span>
                      <div className="move-links" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {moves.map(m => (
                          <a
                            key={m}
                            href="#"
                            onClick={(e) => {
                              e.preventDefault();
                              const ply = (m - 1) * 2 + (userColorInLastGame === 'white' ? 1 : 2);
                              chrome.tabs.create({ url: `${lastGame?.url}?move=${ply}` });
                            }}
                            className="move-link"
                            style={{
                              color: getQualityColor(quality),
                              fontSize: '10px',
                              textDecoration: 'underline',
                              cursor: 'pointer',
                              fontFamily: "'Press Start 2P', monospace"
                            }}
                          >
                            {m}
                          </a>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="avg-cpl">
                Avg. CP Loss: {gameAnalysis.averageCpLoss}
              </div>
            </div>
          ) : null}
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
            {opponentData.data.recentGames.map((game) => (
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
