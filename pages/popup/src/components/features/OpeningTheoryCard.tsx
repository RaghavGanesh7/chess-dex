import React from 'react';
import { GlassCard } from '../ui/GlassCard';
import type { PlayerAnalysis } from '../../../../../services/pgnAnalysisService';

interface OpeningTheoryCardProps {
    analysis: PlayerAnalysis | null;
}

export const OpeningTheoryCard = ({ analysis }: OpeningTheoryCardProps) => {
    return (
        <GlassCard className="p-4 relative overflow-hidden group bg-gradient-to-br from-primary-900/40 via-primary-950/40 to-slate-900/20 border-primary-500/20">
            {/* Background Icon */}
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity duration-500 rotate-12">
                <span className="text-7xl grayscale-0">📖</span>
            </div>

            <div className="relative z-10 flex flex-col gap-3">
                <div className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-bold text-primary-300 uppercase tracking-widest">Favorite Opening</span>
                    {analysis?.mostPlayedOpening && analysis.mostPlayedOpening !== "N/A" && analysis.mostPlayedOpening !== "Unknown" ? (
                        <a
                            href={`https://www.chess.com/openings/${analysis.mostPlayedOpening.replace(/[']/g, "").replace(/\s+/g, "-")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xl font-black text-white leading-tight min-h-[1.75em] drop-shadow-md hover:text-primary-200 hover:underline transition-all cursor-pointer truncate block"
                            title="Learn this opening on Chess.com"
                        >
                            {analysis.mostPlayedOpening}
                        </a>
                    ) : (
                        <h3 className="text-xl font-black text-white leading-tight min-h-[1.75em] drop-shadow-md">
                            {analysis?.mostPlayedOpening || "Analyzing..."}
                        </h3>
                    )}
                </div>

                {analysis && (
                    <div className="flex gap-2">
                        {/* Tags - Mocked for now based on opening style if we had it, or generic chess terms */}
                        <span className="px-2.5 py-1 rounded-md bg-primary-500/20 border border-primary-400/30 text-[10px] font-bold text-primary-100 shadow-sm">
                            Solid
                        </span>
                        <span className="px-2.5 py-1 rounded-md bg-secondary-foreground/20 border border-secondary-foreground/30 text-[10px] font-bold text-slate-100 shadow-sm">
                            Positional
                        </span>
                    </div>
                )}

                {/* Mini Stat */}
                {analysis && (
                    <div className="mt-1 pt-3 border-t border-white/5 flex justify-between items-center text-[10px] text-primary-200/60">
                        <span className="font-medium">Win Rate with this opening</span>
                        <span className="font-bold text-emerald-300">65%</span>
                    </div>
                )}
            </div>
        </GlassCard>
    );
};
