import { EngineInsightsList } from './components/features/EngineInsightsList';
import { GMProfileCard } from './components/features/GMProfileCard';
import { OpeningTheoryCard } from './components/features/OpeningTheoryCard';
import { ThemeSwitcher } from './components/ui/ThemeSwitcher';
import { WinProgressBackground } from './components/ui/WinProgressBackground';
import { fetchChessComRecentGames } from '../../../services/apiService';
import { analyzeGame } from '../../../services/engineAnalysisService';
import { fetchLichessRecentGames } from '../../../services/lichessApiService';
import { analyzeGames } from '../../../services/pgnAnalysisService';
import { analyzePgn, analyzeMultipleGames } from '../../../services/pgnAnalyticsService';
import { withErrorBoundary, withSuspense } from '@extension/shared';
import { ErrorDisplay, LoadingSpinner } from '@extension/ui';
import { useEffect, useState } from 'react';
import type { ChessComPlayerData, ChessComGame } from '../../../services/apiService';
import type { GameAnalysisResult } from '../../../services/engineAnalysisService';
import type { PlayerAnalysis } from '../../../services/pgnAnalysisService';
import type { PgnAnalyticsProfile, GameInput } from '../../../services/pgnAnalyticsService';

type ThemeOption = 'cyan' | 'violet' | 'emerald';
type TabOption = 'overview' | 'analysis';

const Popup = () => {
  const [opponentData, setOpponentData] = useState<{
    username: string;
    data: ChessComPlayerData;
    platform?: 'chesscom' | 'lichess';
  } | null>(null);

  const [analysis, setAnalysis] = useState<PlayerAnalysis | null>(null);
  const [isCurrentTabSupported, setIsCurrentTabSupported] = useState(false);

  // Game analysis state
  const [gameAnalysis, setGameAnalysis] = useState<GameAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState({ current: 0, total: 0 });

  // Advanced analytics state
  const [, setAdvancedAnalytics] = useState<PgnAnalyticsProfile | null>(null);
  const [, setIsAdvancedAnalyzing] = useState(false);

  // Opponent tendencies state
  const [opponentTendencies, setOpponentTendencies] = useState<PgnAnalyticsProfile | null>(null);
  const [isAnalyzingOpponent, setIsAnalyzingOpponent] = useState(false);
  const [, setOpponentAnalysisProgress] = useState({ current: 0, total: 0 });

  const [myUsername, setMyUsername] = useState<string | null>(null);
  const [myRecentGames, setMyRecentGames] = useState<ChessComGame[]>([]);

  // UI State
  const [activeTab, setActiveTab] = useState<TabOption>('overview');
  const [theme, setTheme] = useState<ThemeOption>('cyan');

  // Load theme from storage
  useEffect(() => {
    chrome.storage.local.get(['theme'], (result) => {
      if (result.theme) {
        setTheme(result.theme as ThemeOption);
      }
    });
  }, []);

  const handleThemeChange = (newTheme: ThemeOption) => {
    setTheme(newTheme);
    void chrome.storage.local.set({ theme: newTheme });
  };

  const lastGame = myRecentGames.length > 0 ? myRecentGames[0] : null;

  const getUserColorInGame = () => {
    if (!lastGame) return null;

    if (myUsername) {
      if (lastGame.white.username.toLowerCase() === myUsername.toLowerCase()) return 'white';
      if (lastGame.black.username.toLowerCase() === myUsername.toLowerCase()) return 'black';
    }

    if (opponentData) {
      const opponentUsername = opponentData.username.toLowerCase();
      if (lastGame.white.username.toLowerCase() === opponentUsername) {
        return 'black';
      }
      return 'white';
    }

    return 'white';
  };

  const userColorInLastGame = getUserColorInGame();

  useEffect(() => {
    const getCurrentTab = async () => {
      const queryOptions = { active: true, lastFocusedWindow: true };
      const [tab] = await chrome.tabs.query(queryOptions);
      return tab;
    };

    void getCurrentTab().then((tab) => {
      const isSupported = tab?.url?.includes('chess.com') || tab?.url?.includes('lichess.org') || false;
      setIsCurrentTabSupported(isSupported);
    });

    const loadOpponentData = () => {
      chrome.storage.local.get(['currentOpponent', 'myUsername'], (result) => {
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
        setGameAnalysis(null);
        setAdvancedAnalytics(null);
        setOpponentTendencies(null);
      }
    };

    chrome.storage.onChanged.addListener(listener);

    return () => {
      chrome.storage.onChanged.removeListener(listener);
    };
  }, []);

  // Fetch recent games
  useEffect(() => {
    if (!myUsername) {
      setMyRecentGames([]);
      return;
    }

    const fetchMyGames = async () => {
      try {
        if (opponentData?.platform === 'lichess') {
          const games = await fetchLichessRecentGames(myUsername, 10);
          setMyRecentGames(games);
        } else {
          const games = await fetchChessComRecentGames(myUsername, 10);
          setMyRecentGames(games);
        }
      } catch (error) {
        console.error('[ChessDex] Failed to fetch user games:', error);
        setMyRecentGames([]);
      }
    };

    void fetchMyGames();
  }, [myUsername, opponentData?.platform]);

  const startAnalysis = async () => {
    if (!lastGame || !userColorInLastGame) return;

    setIsAnalyzing(true);
    setGameAnalysis(null);
    setAdvancedAnalytics(null);

    try {
      const platform = opponentData?.platform || (lastGame.url.includes('lichess') ? 'lichess' : 'chesscom');
      const result = await analyzeGame(
        lastGame.pgn,
        userColorInLastGame,
        (current, total) => setAnalysisProgress({ current, total }),
        platform
      );
      setGameAnalysis(result);

      setIsAdvancedAnalyzing(true);
      try {
        const advancedResult = await analyzePgn(lastGame.pgn, userColorInLastGame, { depth: 12 });
        setAdvancedAnalytics(advancedResult);
      } catch (advError) {
        console.error('[ChessDex] Advanced analytics error:', advError);
      } finally {
        setIsAdvancedAnalyzing(false);
      }
    } catch (error) {
      console.error('[ChessDex] Analysis error:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const analyzeOpponentTendencies = async () => {
    if (!opponentData?.data?.recentGames || opponentData.data.recentGames.length === 0) return;

    setIsAnalyzingOpponent(true);
    setOpponentTendencies(null);

    try {
      const gamesToAnalyze = opponentData.data.recentGames.slice(0, 20);

      const gameInputs: GameInput[] = gamesToAnalyze.map((game) => {
        const opponentUsername = opponentData.username.toLowerCase();
        const playerColor: 'white' | 'black' =
          game.white.username.toLowerCase() === opponentUsername ? 'white' : 'black';
        return { pgn: game.pgn, playerColor };
      });

      const result = await analyzeMultipleGames(gameInputs, {
        depth: 10,
        onProgress: (current, total) => setOpponentAnalysisProgress({ current, total }),
      });

      setOpponentTendencies(result);
    } catch (error) {
      console.error('[ChessDex] Opponent analysis error:', error);
    } finally {
      setIsAnalyzingOpponent(false);
    }
  };

  const openSupportedPage = () => {
    void chrome.tabs.create({ url: 'https://www.chess.com' });
  };

  // Landing Screen
  if (!isCurrentTabSupported) {
    return (
      <div className="w-[360px] h-[600px] flex flex-col items-center justify-center bg-slate-950 text-white relative overflow-hidden font-sans" data-theme={theme}>
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_0%,rgba(var(--color-primary-500),0.15),transparent_70%)]" />
        <div className="absolute bottom-0 right-0 w-[200px] h-[200px] bg-primary-600/10 blur-[80px] rounded-full" />

        <div className="z-10 flex flex-col items-center gap-6 p-8 text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/25 animate-pulse">
            <span className="text-4xl">♟️</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-black tracking-tight text-white">ChessDex</h1>
            <p className="text-sm text-slate-400 font-medium leading-relaxed">
              Navigate to Chess.com or Lichess.org to activate<br />your analysis companion.
            </p>
          </div>

          <button
            onClick={openSupportedPage}
            className="group relative px-6 py-3 rounded-full bg-slate-900 border border-primary-500/30 text-primary-300 text-sm font-bold tracking-wide transition-all hover:bg-primary-600 hover:text-white hover:border-transparent hover:shadow-[0_0_20px_rgba(var(--color-primary-500),0.4)]"
          >
            OPEN CHESS.COM
            <div className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/10 group-hover:ring-0" />
          </button>
        </div>

        <ThemeSwitcher currentTheme={theme} onThemeChange={handleThemeChange} />
      </div>
    );
  }

  // --- Main UI ---
  const winRate = analysis ? Math.round(analysis.winRate.total) : 50;

  return (
    <div className="w-[360px] h-[600px] text-slate-200 font-sans overflow-hidden flex flex-col relative shadow-2xl rounded-3xl border border-white/10" data-theme={theme}>
      <WinProgressBackground winProb={winRate} />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/20 via-slate-950/40 to-slate-950/90 pointer-events-none z-0" />

      <ThemeSwitcher currentTheme={theme} onThemeChange={handleThemeChange} />

      <div className="relative z-20 flex flex-col h-full">

        {/* 1. Profile Section */}
        <div className="p-4 pt-6 shrink-0">
          <GMProfileCard opponentData={opponentData} analysis={analysis} />
        </div>

        {/* 2. Navigation Tabs */}
        <div className="px-4 pb-2 shrink-0">
          <div className="flex p-1 bg-slate-950/60 rounded-xl border border-white/10 backdrop-blur-md">
            {(['overview', 'analysis'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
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
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-700/50 backdrop-blur-sm flex flex-col">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Win Rate</span>
                  <span className={`text-2xl font-black ${winRate >= 50 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {analysis ? `${Math.round(analysis.winRate.total)}%` : '--'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-700/50 backdrop-blur-sm flex flex-col">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Avg Moves</span>
                  <span className="text-2xl font-black text-slate-200">
                    {analysis?.averageMoves || '--'}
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
