
import React from 'react';

interface GlassCardProps {
    children: React.ReactNode;
    className?: string;
    onClick?: () => void;
    hoverEffect?: boolean;
}

export const GlassCard = ({ children, className = "", onClick, hoverEffect = false }: GlassCardProps) => {
    return (
        <div
            onClick={onClick}
            className={`
        relative overflow-hidden
        bg-black/30 backdrop-blur-xl 
        border border-white/10 
        rounded-xl
        transition-all duration-300
        ${hoverEffect ? 'hover:bg-white/5 hover:border-white/20 hover:shadow-[0_0_20px_rgba(255,255,255,0.05)] cursor-pointer' : ''}
        ${className}
      `}
        >
            {/* Ambient Glow - Subtle glare effect */}
            <div className="absolute -top-[50%] -left-[50%] w-[200%] h-[200%] bg-gradient-to-br from-white/5 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

            <div className="relative z-10">
                {children}
            </div>
        </div>
    );
};
