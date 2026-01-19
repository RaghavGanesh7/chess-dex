import React from 'react';
// import { GlassCard } from '../ui/GlassCard'; // We might nest GlassCards or just use styled divs
import type { GameAnalysisResult } from '../../../../../services/engineAnalysisService';
import type { PgnAnalyticsProfile } from '../../../../../services/pgnAnalyticsService';
import type { ChessComGame } from '../../../../../services/apiService';

interface EngineInsightsListProps {
    gameAnalysis: GameAnalysisResult | null;
    isAnalyzing: boolean;
    analysisProgress: { current: number; total: number };
    opponentTendencies: PgnAnalyticsProfile | null;
    isAnalyzingOpponent: boolean;
    onStartAnalysis: () => void;
    onAnalyzeOpponent: () => void;
    lastGame: ChessComGame | null;
    userColor: string | null;
}

export const EngineInsightsList = ({
    gameAnalysis,
    isAnalyzing,
    analysisProgress,
    opponentTendencies,
    isAnalyzingOpponent,
    onStartAnalysis,
    onAnalyzeOpponent,
    lastGame,
    userColor
}: EngineInsightsListProps) => {

    const getQualityColor = (quality: string) => {
        switch (quality) {
            case 'blunder': return 'text-rose-500';
            case 'mistake': return 'text-orange-500';
            case 'inaccuracy': return 'text-yellow-500';
            default: return 'text-slate-400';
        }
    };

    return (
        <div className="flex flex-col gap-6 ">

            {/* --- OPPONENT TENDENCIES SECTION (Primary Option) --- */}
            <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                    <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Opponent Intelligence</h3>
                    {opponentTendencies && (
                        <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                            READY
                        </span>
                    )}
                </div>

                {!opponentTendencies && !isAnalyzingOpponent ? (
                    <button
                        onClick={onAnalyzeOpponent}
                        className="w-full py-4 rounded-xl bg-gradient-to-r from-primary-600 to-primary-500 border border-primary-400/20 text-white text-sm font-black tracking-wide shadow-lg shadow-primary-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all group overflow-hidden relative"
                    >
                        <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 decoration-clone" />
                        <span className="relative z-10 flex items-center justify-center gap-2">
                            <span>🔍</span> SCAN PLAYSTYLE
                        </span>
                    </button>
                ) : isAnalyzingOpponent ? (
                    <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-700 flex items-center justify-center gap-3">
                        <div className="w-4 h-4 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs font-medium text-slate-400">Profiling Opponent...</span>
                    </div>
                ) : opponentTendencies ? (
                    <div className="grid grid-cols-2 gap-3 animate-in fade-in slide-in-from-bottom-2 duration-500 delay-100">
                        {/* Time Panic - Keep Rose/Red as it's a warning */}
                        <div className="col-span-2 p-3 rounded-xl bg-gradient-to-r from-rose-900/40 to-red-900/20 border border-rose-500/30 flex flex-col gap-1 shadow-md shadow-rose-900/10">
                            <div className="flex justify-between items-center">
                                <span className="text-[10px] font-bold text-rose-300 uppercase tracking-wider">Panic Rate</span>
                                <span className="text-xs font-black text-white bg-rose-500/20 px-1.5 rounded">{opponentTendencies.timeScramble.panicRate}</span>
                            </div>
                            <div className="w-full bg-slate-800/50 h-1.5 rounded-full overflow-hidden mt-1">
                                <div className="bg-rose-500 h-full shadow-[0_0_8px_rgba(244,63,94,0.6)]" style={{ width: opponentTendencies.timeScramble.panicRate }} />
                            </div>
                            <p className="text-[9px] text-rose-200/70 mt-0.5 font-medium">High blunder probability under 30s</p>
                        </div>

                        {/* Endgame Skill - Use Primary so it matches theme */}
                        <div className="p-3 rounded-xl bg-primary-900/20 border border-primary-500/20 shadow-sm">
                            <span className="text-[9px] font-bold text-primary-300/80 block mb-1 uppercase tracking-wider">Endgame</span>
                            <span className={`text-sm font-black ${opponentTendencies.endgame.minorPieceSkill === 'Strong' ? 'text-primary-300' : 'text-slate-200'}`}>
                                {opponentTendencies.endgame.minorPieceSkill}
                            </span>
                        </div>

                        {/* Opening Prep - Keep Amber for caution/neutral */}
                        <div className="p-3 rounded-xl bg-amber-900/20 border border-amber-500/20 shadow-sm">
                            <span className="text-[9px] font-bold text-amber-300/80 block mb-1 uppercase tracking-wider">Opening Prep</span>
                            <span className="text-sm font-black text-amber-200">
                                {opponentTendencies.opening.prepLevel}
                            </span>
                        </div>
                    </div>
                ) : null}
            </div>

            {/* --- LAST GAME RECAP SECTION (Secondary Option) --- */}
            <div className="space-y-3 pt-6 border-t border-slate-800/50">
                <div className="flex items-center justify-between px-1">
                    <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Last Game Review</h3>
                    {lastGame && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                            {userColor?.toUpperCase()}
                        </span>
                    )}
                </div>

                {!lastGame ? (
                    <div className="p-6 rounded-xl bg-slate-900/30 border border-dashed border-slate-700 text-center text-slate-500 text-xs">
                        No recent game found.
                    </div>
                ) : !gameAnalysis && !isAnalyzing ? (
                    <div className="space-y-2">
                        <button
                            onClick={onStartAnalysis}
                            className="w-full py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold hover:bg-slate-700 transition-colors flex items-center justify-center gap-2 group"
                        >
                            <span>⚡</span> ANALYZE NOW
                        </button>
                        <p className="text-[9px] text-center text-slate-500 font-medium leading-tight">
                            Runs Stockfish 17 Lite @ Depth 17. Browser-based analysis may vary from cloud engines.
                        </p>
                    </div>

                ) : isAnalyzing ? (
                    <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-700 space-y-3 relative overflow-hidden">
                        <div className="flex justify-between text-xs font-medium text-primary-300 relative z-10">
                            <span>Deep Engine Analysis...</span>
                            <span>{Math.round((analysisProgress.total > 0 ? (analysisProgress.current / analysisProgress.total) * 100 : 0))}%</span>
                        </div>
                        <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden relative z-10">
                            <div className="h-full bg-primary-500 animate-pulse transition-all duration-300" style={{ width: `${(analysisProgress.current / analysisProgress.total) * 100}%` }} />
                        </div>
                        {/* Loading shimmer */}
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent skew-x-12 animate-shimmer pointer-events-none" />
                    </div>
                ) : gameAnalysis ? (
                    <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-500">
                        {/* Accuracy Hero Card - Use Primary for consistent branding */}
                        <div className="p-4 rounded-xl bg-gradient-to-br from-primary-900/60 to-primary-800/60 border border-primary-500/30 flex flex-col items-center justify-center gap-1 relative overflow-hidden shadow-lg shadow-primary-900/20">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-primary-500/20 blur-[50px] rounded-full pointer-events-none" />
                            <span className="text-[10px] font-bold text-primary-300 uppercase tracking-wider relative z-10">Accuracy</span>
                            <span className="text-5xl font-black text-white drop-shadow-xl relative z-10 tracking-tighter">{gameAnalysis.accuracy}%</span>
                        </div>

                        {/* Move Quality Grid */}
                        <div className="grid grid-cols-3 gap-2">
                            {['blunder', 'mistake', 'inaccuracy'].map(type => {
                                const count = gameAnalysis.moveAnalyses.filter(m => m.quality === type).length;
                                // Always render the grid, even if 0, for consistent layout - or gray out
                                const color = type === 'blunder' ? 'text-rose-200' : type === 'mistake' ? 'text-amber-200' : 'text-yellow-200';
                                const bg = type === 'blunder' ? 'bg-rose-600/30 border-rose-500/40' : type === 'mistake' ? 'bg-amber-600/30 border-amber-500/40' : 'bg-yellow-600/30 border-yellow-500/40';
                                const labelColor = type === 'blunder' ? 'text-rose-300' : type === 'mistake' ? 'text-amber-300' : 'text-yellow-300';

                                return (
                                    <div key={type} className={`px-2 py-3 rounded-xl ${bg} flex flex-col items-center border shadow-md ${count === 0 ? 'opacity-40 grayscale-[0.5]' : ''}`}>
                                        <span className={`text-xl font-black ${color} drop-shadow-sm`}>{count}</span>
                                        <span className={`text-[8px] font-bold uppercase opacity-90 ${labelColor}`}>{type}s</span>
                                    </div>
                                )
                            })}
                        </div>

                        <button
                            onClick={() => chrome.tabs.create({ url: lastGame.url })}
                            className="w-full py-2.5 text-[10px] font-bold text-primary-100 bg-primary-600/80 border border-primary-400/30 hover:bg-primary-500 rounded-lg transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary-900/30"
                        >
                            <span>↗</span> OPEN ON CHESS.COM
                        </button>
                    </div>
                ) : null}
            </div>

        </div>
    );
};
