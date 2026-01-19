import {
  withErrorBoundary,
  withSuspense,
} from "@extension/shared";
import { ErrorDisplay, LoadingSpinner } from "@extension/ui";
import { useEffect, useState } from "react";
import { fetchChessComRecentGames, type ChessComPlayerData, type ChessComGame } from "../../../services/apiService";
import { analyzeGame, type GameAnalysisResult } from "../../../services/engineAnalysisService";
import { analyzeGames, type PlayerAnalysis } from "../../../services/pgnAnalysisService";
import { analyzePgn, analyzeMultipleGames, type PgnAnalyticsProfile, type GameInput } from "../../../services/pgnAnalyticsService";

// UI Components
import { WinProgressBackground } from "./components/ui/WinProgressBackground";
import { GMProfileCard } from "./components/features/GMProfileCard";
import { OpeningTheoryCard } from "./components/features/OpeningTheoryCard";
import { EngineInsightsList } from "./components/features/EngineInsightsList";
import { ThemeSwitcher } from "./components/ui/ThemeSwitcher";

const Popup = () => {

  const [opponentData, setOpponentData] = useState<{
    username: string;
    data: ChessComPlayerData;
  } | null>(null);

  const [analysis, setAnalysis] = useState<PlayerAnalysis | null>(null);

  // const [showGames, setShowGames] = useState(false); // Unused in new UI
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

  // New UI State
  const [activeTab, setActiveTab] = useState<'overview' | 'analysis'>('overview');

  // Theme State
  const [theme, setTheme] = useState<'cyan' | 'violet' | 'emerald'>('cyan');

  // Load theme from storage on mount
  useEffect(() => {
    chrome.storage.local.get(['theme'], (result) => {
      if (result.theme) {
        setTheme(result.theme as any);
      }
    });
  }, []);

  const handleThemeChange = (newTheme: 'cyan' | 'violet' | 'emerald') => {
    setTheme(newTheme);
    chrome.storage.local.set({ theme: newTheme });
  };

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


  // Landing Screen
  if (!isCurrentTabChessCom) {
    return (
      <div className="w-[360px] h-[600px] flex flex-col items-center justify-center bg-slate-950 text-white relative overflow-hidden font-sans" data-theme={theme}>
        {/* Background Gradients */}
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_0%,rgba(var(--color-primary-500),0.15),transparent_70%)]" />
        <div className="absolute bottom-0 right-0 w-[200px] h-[200px] bg-primary-600/10 blur-[80px] rounded-full" />

        <div className="z-10 flex flex-col items-center gap-6 p-8 text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/25 animate-pulse">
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
            className="group relative px-6 py-3 rounded-full bg-slate-900 border border-primary-500/30 text-primary-300 text-sm font-bold tracking-wide transition-all hover:bg-primary-600 hover:text-white hover:border-transparent hover:shadow-[0_0_20px_rgba(var(--color-primary-500),0.4)]"
          >
            LAUNCH CHESS.COM
            <div className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/10 group-hover:ring-0" />
          </button>
        </div>

        <ThemeSwitcher currentTheme={theme} onThemeChange={handleThemeChange} />
      </div>
    );
  }

  // --- Main UI ---
  const winRate = analysis ? Math.round(analysis.winRate.total) : 50; // Default to 50 for visuals if loading

  return (
    <div className="w-[360px] h-[600px] text-slate-200 font-sans overflow-hidden flex flex-col relative shadow-2xl rounded-3xl border border-white/10" data-theme={theme}>
      {/* Dynamic Background */}
      <WinProgressBackground winProb={winRate} />

      {/* Global Vignette/Gradient overlay to ensure text readability */}
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/20 via-slate-950/40 to-slate-950/90 pointer-events-none z-0" />

      {/* Theme Switcher */}
      <ThemeSwitcher currentTheme={theme} onThemeChange={handleThemeChange} />

      {/* --- CONTENT Z-20 --- */}
      <div className="relative z-20 flex flex-col h-full">

        {/* 1. Profile Section */}
        <div className="p-4 pt-6 shrink-0">
          <GMProfileCard opponentData={opponentData} analysis={analysis} />
        </div>

        {/* 2. Navigation Tabs */}
        <div className="px-4 pb-2 shrink-0">
          <div className="flex p-1 bg-slate-950/60 rounded-xl border border-white/10 backdrop-blur-md">
            {['overview', 'analysis'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all duration-300 ${activeTab === tab
                  ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/20'
                  : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                  }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* 3. Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto px-4 pb-6 custom-scrollbar">

          {/* TAB: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Win Probability / Stats Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-700/50 backdrop-blur-sm flex flex-col">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Win Rate</span>
                  <span className={`text-2xl font-black ${winRate >= 50 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {analysis ? Math.round(analysis.winRate.total) + '%' : "--"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-700/50 backdrop-blur-sm flex flex-col">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Avg Moves</span>
                  <span className="text-2xl font-black text-slate-200">
                    {analysis?.averageMoves || "--"}
                  </span>
                </div>
              </div>

              <OpeningTheoryCard analysis={analysis} />

            </div>
          )}

          {/* TAB: ANALYSIS */}
          {activeTab === 'analysis' && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              <EngineInsightsList
                gameAnalysis={gameAnalysis}
                analysisProgress={analysisProgress}
                isAnalyzing={isAnalyzing}
                opponentTendencies={opponentTendencies}
                isAnalyzingOpponent={isAnalyzingOpponent}
                onStartAnalysis={startAnalysis}
                onAnalyzeOpponent={analyzeOpponentTendencies}
                lastGame={lastGame}
                userColor={userColorInLastGame}
              />
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default withErrorBoundary(
  withSuspense(Popup, <LoadingSpinner />),
  ErrorDisplay,
);
