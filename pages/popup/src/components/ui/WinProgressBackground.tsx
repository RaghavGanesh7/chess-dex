interface WinProgressBackgroundProps {
    winProb: number; // 0 to 100
}

export const WinProgressBackground = ({ winProb }: WinProgressBackgroundProps) => {
    const widthPercentage = Math.min(100, Math.max(0, winProb));

    return (
        <div className="absolute inset-0 w-full h-full pointer-events-none bg-slate-950 overflow-hidden">
            {/* Data Layer: The Emerald Fill (Left side) */}
            <div
                className="absolute top-0 left-0 h-full bg-gradient-to-r from-emerald-600/90 via-emerald-500/70 to-emerald-400/40 transition-all duration-1000 ease-out will-change-[width] shadow-[0_0_30px_rgba(16,185,129,0.4)]"
                style={{ width: `${widthPercentage}%` }}
            >
                {/* Leading Edge Highlight */}
                <div className="absolute top-0 right-0 h-full w-[2px] bg-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.9)]" />

                {/* Subtle texture inside the fill */}
                <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay" />
            </div>

            {/* Global Vignette */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,transparent_0%,rgba(2,6,23,0.6)_100%)]" />
        </div>
    );
};
