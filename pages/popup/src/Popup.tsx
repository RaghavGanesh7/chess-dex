
import { fetchChessComRecentGames } from "../../../services/apiService";
import { analyzeGame } from "../../../services/engineAnalysisService";
import { analyzeGames } from "../../../services/pgnAnalysisService";
import { analyzePgn, analyzeMultipleGames } from "../../../services/pgnAnalyticsService";
import {
  withErrorBoundary,
  withSuspense,
} from "@extension/shared";
import { ErrorDisplay, LoadingSpinner } from "@extension/ui";
import { useEffect, useState } from "react";
import type { ChessComPlayerData, ChessComGame } from "../../../services/apiService";
import type { GameAnalysisResult } from "../../../services/engineAnalysisService";
import type { PlayerAnalysis } from "../../../services/pgnAnalysisService";
import type { PgnAnalyticsProfile, GameInput } from "../../../services/pgnAnalyticsService";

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

  // Advanced analytics state (time scramble, opening, endgame) - for MY game
  const [advancedAnalytics, setAdvancedAnalytics] = useState<PgnAnalyticsProfile | null>(null);
  const [isAdvancedAnalyzing, setIsAdvancedAnalyzing] = useState(false);

  // Opponent tendencies state (multi-game analysis)
  const [opponentTendencies, setOpponentTendencies] = useState<PgnAnalyticsProfile | null>(null);
  const [isAnalyzingOpponent, setIsAnalyzingOpponent] = useState(false);
  const [opponentAnalysisProgress, setOpponentAnalysisProgress] = useState({ current: 0, total: 0 });

  const [myUsername, setMyUsername] = useState<string | null>(null);
  const [myRecentGames, setMyRecentGames] = useState<ChessComGame[]>([]);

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
        setAdvancedAnalytics(null);
        setOpponentTendencies(null);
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
      try {
        const games = await fetchChessComRecentGames(myUsername, 10);
        setMyRecentGames(games);
      } catch (error) {
        console.error('[ChessDex] Failed to fetch user games:', error);
        setMyRecentGames([]);
      }
    };

    fetchMyGames();
  }, [myUsername]);

  const startAnalysis = async () => {
    if (!lastGame || !userColorInLastGame) return;

    setIsAnalyzing(true);
    setAnalysisError(null);
    setGameAnalysis(null);
    setAdvancedAnalytics(null);

    try {
      const result = await analyzeGame(
        lastGame.pgn,
        userColorInLastGame,
        (current, total) => setAnalysisProgress({ current, total })
      );
      setGameAnalysis(result);

      // Run advanced analytics (time scramble, opening, endgame)
      setIsAdvancedAnalyzing(true);
      try {
        const advancedResult = await analyzePgn(lastGame.pgn, userColorInLastGame, { depth: 12 });
        setAdvancedAnalytics(advancedResult);
      } catch (advError) {
        console.error('[ChessDex] Advanced analytics error:', advError);
        // Don't fail the whole analysis if advanced fails
      } finally {
        setIsAdvancedAnalyzing(false);
      }
    } catch (error) {
      console.error('[ChessDex] Analysis error:', error);
      setAnalysisError(error instanceof Error ? error.message : 'Analysis failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Analyze opponent's last 15-20 games for tendencies
  const analyzeOpponentTendencies = async () => {
    if (!opponentData?.data?.recentGames || opponentData.data.recentGames.length === 0) return;

    setIsAnalyzingOpponent(true);
    setOpponentTendencies(null);

    try {
      // Take last 15-20 games
      const gamesToAnalyze = opponentData.data.recentGames.slice(0, 20);

      // Convert to GameInput format - opponent plays in all their games
      const gameInputs: GameInput[] = gamesToAnalyze.map(game => {
        const opponentUsername = opponentData.username.toLowerCase();
        const playerColor: 'white' | 'black' =
          game.white.username.toLowerCase() === opponentUsername ? 'white' : 'black';
        return { pgn: game.pgn, playerColor };
      });

      const result = await analyzeMultipleGames(gameInputs, {
        depth: 10, // Lower depth for faster multi-game analysis
        onProgress: (current, total) => setOpponentAnalysisProgress({ current, total }),
      });

      setOpponentTendencies(result);
    } catch (error) {
      console.error('[ChessDex] Opponent analysis error:', error);
    } finally {
      setIsAnalyzingOpponent(false);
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

  // New UI State
  const [activeTab, setActiveTab] = useState<'overview' | 'openings' | 'analysis'>('overview');

  // --- Helper Components for the new UI ---

  const StatCard = ({ label, value, subValue, colorClass = "text-white" }: { label: string, value: string | number, subValue?: string, colorClass?: string }) => (
    <div className="flex flex-col gap-1 p-3 rounded-xl bg-slate-900/50 border border-slate-700/50 backdrop-blur-md">
      <span className="text-[10px] font-medium text-slate-400 tracking-wider uppercase">{label}</span>
      <div className="flex items-baseline gap-2">
        <span className={`text-xl font-black ${colorClass}`}>{value}</span>
        {subValue && <span className="text-[10px] text-slate-500 font-medium">{subValue}</span>}
      </div>
    </div>
  );

  const ProgressBar = ({ label, value, max = 100, color = "bg-indigo-500" }: { label: string, value: number, max?: number, color?: string }) => {
    const percentage = Math.min(100, Math.max(0, (value / max) * 100));
    return (
      <div className="flex flex-col gap-1 w-full">
        <div className="flex justify-between items-end">
          <span className="text-[10px] font-medium text-slate-400">{label}</span>
          <span className="text-[10px] font-bold text-slate-200">{value}%</span>
        </div>
        <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden border border-slate-700/30">
          <div
            className={`h-full ${color} transition-all duration-1000 ease-out`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    );
  };

  // Landing Screen
  if (!isCurrentTabChessCom) {
    return (
      <div className="w-[360px] h-[600px] flex flex-col items-center justify-center bg-slate-950 text-white relative overflow-hidden font-sans">
        {/* Background Gradients */}
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_0%,rgba(79,70,229,0.15),transparent_70%)]" />
        <div className="absolute bottom-0 right-0 w-[200px] h-[200px] bg-violet-600/10 blur-[80px] rounded-full" />

        <div className="z-10 flex flex-col items-center gap-6 p-8 text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/25 animate-pulse">
            <span className="text-4xl">♟️</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-black tracking-tight text-white">ChessDex</h1>
            <p className="text-sm text-slate-400 font-medium leading-relaxed">
              Navigate to Chess.com to activate<br />your analysis companion.
            </p>
          </div>

          <button
            onClick={openChessCom}
            className="group relative px-6 py-3 rounded-full bg-slate-900 border border-indigo-500/30 text-indigo-300 text-sm font-bold tracking-wide transition-all hover:bg-indigo-600 hover:text-white hover:border-transparent hover:shadow-[0_0_20px_rgba(79,70,229,0.4)]"
          >
            LAUNCH CHESS.COM
            <div className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/10 group-hover:ring-0" />
          </button>
        </div>
      </div>
    );
  }

  // --- Main UI ---
  const winRate = analysis ? Math.round(analysis.winRate.total) : 0;
  const accuracy = gameAnalysis ? Math.round(gameAnalysis.accuracy) : 0;

  return (
    <div className="w-[360px] h-[600px] bg-slate-950 text-slate-200 font-sans overflow-hidden flex flex-col relative shadow-2xl">
      {/* Global Background Effects */}
      <div className="absolute -top-32 -right-32 w-64 h-64 bg-indigo-600/20 blur-[100px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-full h-32 bg-gradient-to-t from-slate-950 to-transparent pointer-events-none z-10" />

      {/* --- HEADER --- */}
      <div className="relative z-20 p-6 flex flex-col gap-6 bg-gradient-to-b from-slate-900/80 to-slate-950/0 backdrop-blur-sm border-b border-white/5">

        {/* Top Bar: Identity */}
        <div className="flex items-center gap-5">
          {/* Avatar Container */}
          <div className="relative group">
            <div className="absolute -inset-0.5 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl blur opacity-60 group-hover:opacity-100 transition duration-500" />
            <div className="relative w-[72px] h-[72px] rounded-2xl overflow-hidden border-2 border-slate-800 bg-slate-900 shadow-xl">
              {opponentData?.data?.profile?.avatar ? (
                <img src={opponentData.data.profile.avatar} alt="Opponent" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-slate-800 text-2xl text-slate-600 font-black">?</div>
              )}
            </div>
            {/* Online Status Dot */}
            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-slate-950 rounded-full shadow-lg" />
          </div>

          {/* Name & Title */}
          <div className="flex-1 min-w-0 flex flex-col justify-center">
            <h2 className="text-xl font-black text-white tracking-tight truncate leading-tight">
              {opponentData?.username || "Opponent"}
            </h2>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
              {opponentData?.data?.profile?.country && (
                <span className="flex items-center gap-1">
                  <span className="w-3 h-2 bg-slate-700 rounded-sm overflow-hidden inline-block" /> {/* Flag placeholder */}
                  {opponentData.data.profile.country.split('/').pop()?.toUpperCase()}
                </span>
              )}
              <span className="w-1 h-1 rounded-full bg-slate-600" />
              <span className="text-indigo-400">
                {analysis?.playstyle || "Unknown Style"}
              </span>
            </div>
          </div>
        </div>

        {/* Rating & Recent Form Strip */}
        <div className="flex items-end justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">Rapid Rating</span>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-black text-white tracking-tighter shadow-black drop-shadow-lg">
                {opponentData?.data?.stats.chess_rapid?.last?.rating || "---"}
              </span>
              {/* Peak Rating Pill */}
              {opponentData?.data?.stats.chess_rapid?.best?.rating && (
                <div className="px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-700/50 flex items-center gap-1 mb-1.5">
                  <span className="text-[8px] text-emerald-400">▲</span>
                  <span className="text-[10px] font-bold text-slate-300">{opponentData.data.stats.chess_rapid.best.rating}</span>
                </div>
              )}
            </div>
          </div>

          {/* Last Games Strip */}
          <div className="flex gap-1.5 pb-1.5">
            {opponentData?.data?.recentGames && opponentData.data.recentGames.slice(0, 6).map((game, i) => {
              const isWin = (game.white.username.toLowerCase() === opponentData?.username.toLowerCase() && game.white.result === 'win') ||
                (game.black.username.toLowerCase() === opponentData?.username.toLowerCase() && game.black.result === 'win');
              const isLoss = (game.white.username.toLowerCase() === opponentData?.username.toLowerCase() && ['checkmated', 'resigned', 'timeout', 'abandoned'].includes(game.white.result)) ||
                (game.black.username.toLowerCase() === opponentData?.username.toLowerCase() && ['checkmated', 'resigned', 'timeout', 'abandoned'].includes(game.black.result));

              const colorClass = isWin ? 'bg-emerald-500' : isLoss ? 'bg-rose-500' : 'bg-slate-600';

              return (
                <div key={i} className={`w-1.5 h-6 rounded-full ${colorClass} bg-opacity-80 shadow-[0_0_8px_rgba(0,0,0,0.5)]`} />
              );
            })}
          </div>
        </div>
      </div>

      {/* --- NAVIGATION TABS --- */}
      <div className="relative z-20 flex p-1 mx-6 mt-0 bg-slate-900/50 rounded-lg p-1 border border-white/5 backdrop-blur-md">
        {['overview', 'openings', 'analysis'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as any)}
            className={`flex-1 py-1.5 text-[10px] font-bold uppercase tracking-widest rounded-md transition-all duration-300 ${activeTab === tab
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
              }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* --- SCROLLABLE CONTENT --- */}
      <div className="flex-1 overflow-y-auto px-6 py-6 pb-20 custom-scrollbar relative z-10">

        {/* TAB: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 gap-3">
              <StatCard
                label="Avg Moves"
                value={analysis?.averageMoves || "-"}
                colorClass="text-slate-200"
              />
              <StatCard
                label="Win Rate"
                value={winRate + '%'}
                colorClass={winRate > 55 ? "text-emerald-400" : winRate < 45 ? "text-rose-400" : "text-amber-400"}
              />
              <StatCard
                label="As White"
                value={analysis ? Math.round(analysis.winRate.white) + '%' : "-"}
                subValue="win rate"
              />
              <StatCard
                label="As Black"
                value={analysis ? Math.round(analysis.winRate.black) + '%' : "-"}
                subValue="win rate"
              />
            </div>

            {/* Performance Bars */}
            <div className="space-y-4 p-4 rounded-xl bg-slate-900/40 border border-white/5 backdrop-blur-sm">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">Performance Metrics</h3>
              <ProgressBar
                label="Draw Rate"
                value={analysis ? Math.round(analysis.drawRate) : 0}
                color="bg-slate-500"
              />
              <ProgressBar
                label="Loss Rate"
                value={analysis ? Math.round(analysis.lossRate) : 0}
                color="bg-rose-500"
              />
            </div>

            {/* Most Played Opening */}
            <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-900/20 to-violet-900/20 border border-indigo-500/20 backdrop-blur-sm relative overflow-hidden">
              <div className="absolute top-0 right-0 p-3 opacity-10">
                <span className="text-5xl">📖</span>
              </div>
              <div className="relative z-10">
                <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-widest">Favorite Opening</span>
                <div className="mt-1 text-lg font-black text-white leading-tight">
                  {analysis?.mostPlayedOpening || "Analyzing..."}
                </div>
                <div className="mt-3 flex gap-2">
                  <span className="px-2 py-1 rounded bg-slate-900/50 border border-white/10 text-[10px] text-slate-300">
                    Solid
                  </span>
                  <span className="px-2 py-1 rounded bg-slate-900/50 border border-white/10 text-[10px] text-slate-300">
                    Positional
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: OPENINGS */}
        {activeTab === 'openings' && (
          <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="text-center py-8">
              <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mx-auto mb-3 text-2xl">
                🚧
              </div>
              <h3 className="text-sm font-bold text-slate-300">Detailed Openings</h3>
              <p className="text-xs text-slate-500 mt-1">
                Coming in next update. <br /> Currently available in Overview.
              </p>
            </div>
            {/* Reuse existing opening stats if available or just placeholders for now */}
            {analysis?.mostPlayedOpening && (
              <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-bold text-white text-sm">{analysis.mostPlayedOpening}</h4>
                  <span className="px-1.5 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] font-bold rounded">Top Pick</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full w-[65%]" />
                </div>
                <div className="flex justify-between mt-1.5 text-[10px] text-slate-400">
                  <span>Win Rate</span>
                  <span>65%</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: ANALYSIS */}
        {activeTab === 'analysis' && (
          <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">

            {/* My Last Game Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Last Game Review</h3>
                {lastGame && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                    {userColorInLastGame?.toUpperCase()}
                  </span>
                )}
              </div>

              {!lastGame ? (
                <div className="p-6 rounded-xl bg-slate-900/30 border border-dashed border-slate-700 text-center text-slate-500 text-xs">
                  No recent game found.
                </div>
              ) : !gameAnalysis && !isAnalyzing ? (
                <button
                  onClick={startAnalysis}
                  className="w-full py-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 border border-indigo-400/20 text-white text-sm font-black tracking-wide shadow-lg shadow-indigo-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                >
                  ANALYZE NOW
                </button>
              ) : isAnalyzing ? (
                <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-700 space-y-3">
                  <div className="flex justify-between text-xs font-medium text-indigo-300">
                    <span>Analyzing Game...</span>
                    <span>{Math.round((analysisProgress.total > 0 ? (analysisProgress.current / analysisProgress.total) * 100 : 0))}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 animate-pulse" style={{ width: `${(analysisProgress.current / analysisProgress.total) * 100}%` }} />
                  </div>
                </div>
              ) : gameAnalysis ? (
                <div className="space-y-3">
                  {/* Accuracy Card */}
                  <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-900/20 to-teal-900/20 border border-emerald-500/20 flex flex-col items-center justify-center gap-1">
                    <span className="text-[10px] font-bold text-emerald-300 uppercase tracking-wider">Accuracy</span>
                    <span className="text-4xl font-black text-white drop-shadow-md">{gameAnalysis.accuracy}%</span>
                  </div>

                  {/* Quality Breakdown */}
                  <div className="grid grid-cols-3 gap-2">
                    {['blunder', 'mistake', 'inaccuracy'].map(type => {
                      const count = gameAnalysis.moveAnalyses.filter(m => m.quality === type).length;
                      if (count === 0) return null;
                      const color = type === 'blunder' ? 'text-rose-500' : type === 'mistake' ? 'text-orange-500' : 'text-yellow-500';
                      const bg = type === 'blunder' ? 'bg-rose-500/10' : type === 'mistake' ? 'bg-orange-500/10' : 'bg-yellow-500/10';
                      return (
                        <div key={type} className={`px-2 py-2 rounded-lg ${bg} flex flex-col items-center border border-white/5`}>
                          <span className={`text-lg font-black ${color}`}>{count}</span>
                          <span className={`text-[8px] font-bold uppercase opacity-80 ${color}`}>{type}s</span>
                        </div>
                      )
                    })}
                    <div className="col-span-3 pt-2">
                      <button
                        onClick={() => chrome.tabs.create({ url: lastGame.url })}
                        className="w-full py-2 text-[10px] font-bold text-slate-400 bg-slate-800/50 hover:bg-slate-800 rounded transition-colors"
                      >
                        VIEW GAME ON CHESS.COM
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Opponent Tendencies Section */}
            <div className="space-y-3 pt-4 border-t border-slate-800/50">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Opponent Intelligence</h3>

              {!opponentTendencies && !isAnalyzingOpponent ? (
                <button
                  onClick={analyzeOpponentTendencies}
                  className="w-full py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold hover:bg-slate-700 transition-colors"
                >
                  SCAN TENDENCIES ({Math.min(20, opponentData?.data?.recentGames?.length || 0)} GAMES)
                </button>
              ) : isAnalyzingOpponent ? (
                <div className="text-center p-4">
                  <span className="text-xs font-medium text-slate-400 animate-pulse">Scanning opponent games...</span>
                </div>
              ) : opponentTendencies ? (
                <div className="grid grid-cols-2 gap-3">
                  {/* Time Panic */}
                  <div className="col-span-2 p-3 rounded-xl bg-rose-900/10 border border-rose-500/20">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-bold text-rose-300">PANIC RATE</span>
                      <span className="text-xs font-black text-white">{opponentTendencies.timeScramble.panicRate}</span>
                    </div>
                    <div className="text-[9px] text-slate-400 leading-tight">
                      Likelihood to blunder in low time (&lt; 30s)
                    </div>
                  </div>
                  {/* Endgame Skill */}
                  <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800">
                    <span className="text-[9px] font-bold text-slate-500 block mb-1">ENDGAME</span>
                    <span className={`text-sm font-bold ${opponentTendencies.endgame.minorPieceSkill === 'Strong' ? 'text-emerald-400' : 'text-slate-300'}`}>
                      {opponentTendencies.endgame.minorPieceSkill}
                    </span>
                  </div>
                  {/* Prep Level */}
                  <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800">
                    <span className="text-[9px] font-bold text-slate-500 block mb-1">OPENING PREP</span>
                    <span className="text-sm font-bold text-indigo-300">
                      {opponentTendencies.opening.prepLevel}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

          </div>
        )}
      </div>

    </div>
  );
};


export default withErrorBoundary(
  withSuspense(Popup, <LoadingSpinner />),
  ErrorDisplay,
);
