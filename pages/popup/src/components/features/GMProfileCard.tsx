import { GlassCard } from '../ui/GlassCard';
import type { ChessComPlayerData } from '../../../../../services/apiService';
import type { PlayerAnalysis } from '../../../../../services/pgnAnalysisService';

interface GMProfileCardProps {
    opponentData: {
        username: string;
        data: ChessComPlayerData;
        platform?: 'chesscom' | 'lichess';
    } | null;
    analysis: PlayerAnalysis | null;
}

export const GMProfileCard = ({ opponentData, analysis }: GMProfileCardProps) => {
    const platformName = opponentData?.platform === 'lichess' ? 'Lichess.org' : 'Chess.com';
    const platformColor = opponentData?.platform === 'lichess' 
        ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' 
        : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';

    const targetUser = opponentData?.username?.trim().toLowerCase() || '';

    return (
        <GlassCard className="p-4 flex flex-col gap-4 bg-gradient-to-br from-primary-900/40 via-primary-950/40 to-slate-900/40 border-primary-500/20">
            {/* Top Row: Identity */}
            <div className="flex items-center gap-4">
                {/* Avatar with Status Ring */}
                <div className="relative group">
                    <div className="absolute -inset-0.5 bg-gradient-to-br from-primary-400 to-primary-600 rounded-2xl blur opacity-60 group-hover:opacity-100 transition duration-500" />
                    <div className="relative w-16 h-16 rounded-2xl overflow-hidden border-2 border-primary-400/30 bg-slate-900 shadow-xl">
                        {opponentData?.data?.profile?.avatar ? (
                            <img
                                src={opponentData.data.profile.avatar}
                                alt="Opponent"
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center bg-slate-800 text-2xl text-slate-600 font-black">
                                {opponentData?.username ? opponentData.username.charAt(0).toUpperCase() : '?'}
                            </div>
                        )}
                    </div>
                    {/* Online Status Dot */}
                    <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 border-2 border-slate-950 rounded-full shadow-lg shadow-emerald-500/50" />
                </div>

                {/* Name & Title */}
                <div className="flex-1 min-w-0 flex flex-col justify-center">
                    <div className="flex items-center gap-2">
                        <h2 className="text-xl font-black text-white tracking-tight truncate leading-tight font-display drop-shadow-md">
                            {opponentData?.username || "Opponent"}
                        </h2>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${platformColor}`}>
                            {platformName}
                        </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-medium text-primary-200 mt-1">
                        {opponentData?.data?.profile?.country && (
                            <span className="flex items-center gap-1 bg-primary-500/20 px-1.5 py-0.5 rounded border border-primary-400/20">
                                <span className="text-[10px] opacity-90 text-primary-100">{opponentData.data.profile.country.split('/').pop()?.toUpperCase() || "INT"}</span>
                            </span>
                        )}
                        <span className="text-primary-300 font-mono text-[10px] tracking-wide uppercase font-bold">
                            {analysis?.playstyle || "ANALYZING..."}
                        </span>
                    </div>
                </div>
            </div>

            {/* Bottom Row: Key Metrics */}
            <div className="grid grid-cols-2 gap-2 mt-1">
                {/* Rating Display */}
                <div className="bg-primary-950/40 rounded-lg p-2 border border-primary-500/20 flex flex-col shadow-inner shadow-black/20">
                    <span className="text-[9px] font-bold text-primary-300 uppercase tracking-wider mb-0.5">Rating</span>
                    <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-black text-white tracking-tighter drop-shadow-sm">
                            {opponentData?.data?.stats.chess_rapid?.last?.rating ||
                             opponentData?.data?.stats.chess_blitz?.last?.rating ||
                             opponentData?.data?.stats.chess_bullet?.last?.rating || "---"}
                        </span>
                        {opponentData?.data?.stats.chess_rapid?.best?.rating && (
                            <span className="text-[9px] text-emerald-300 font-bold bg-emerald-500/20 px-1 rounded border border-emerald-500/20">
                                Peak: {opponentData.data.stats.chess_rapid.best.rating}
                            </span>
                        )}
                    </div>
                </div>

                {/* Recent Form Display */}
                <div className="bg-slate-900/40 rounded-lg p-2 border border-primary-500/20 flex flex-col justify-center shadow-inner shadow-black/20">
                    <span className="text-[9px] font-bold text-primary-300 uppercase tracking-wider mb-1.5">Recent Form</span>
                    <div className="flex gap-1.5">
                        {opponentData?.data?.recentGames && opponentData.data.recentGames.length > 0 ? (
                            opponentData.data.recentGames.slice(0, 5).map((game, i) => {
                                const whiteUser = game.white.username.trim().toLowerCase();
                                const blackUser = game.black.username.trim().toLowerCase();

                                const isWin = (whiteUser === targetUser && game.white.result === 'win') ||
                                    (blackUser === targetUser && game.black.result === 'win');
                                const isLoss = (whiteUser === targetUser && ['checkmated', 'resigned', 'timeout', 'abandoned'].includes(game.white.result)) ||
                                    (blackUser === targetUser && ['checkmated', 'resigned', 'timeout', 'abandoned'].includes(game.black.result));

                                const colorClass = isWin ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]' : isLoss ? 'bg-rose-500 opacity-80' : 'bg-slate-600 opacity-50';

                                return (
                                    <div key={i} className={`flex-1 h-1.5 rounded-full ${colorClass}`} />
                                );
                            })
                        ) : (
                            <div className="text-[10px] text-slate-400 italic">No recent games</div>
                        )}
                    </div>
                </div>
            </div>
        </GlassCard>
    );
};
