import React from 'react';

type Theme = 'cyan' | 'violet' | 'emerald';

interface ThemeSwitcherProps {
    currentTheme: Theme;
    onThemeChange: (theme: Theme) => void;
}

export const ThemeSwitcher = ({ currentTheme, onThemeChange }: ThemeSwitcherProps) => {
    return (
        <div className="absolute bottom-4 right-4 z-50 flex gap-1 p-1 rounded-full bg-slate-900/80 border border-slate-700 backdrop-blur-md shadow-lg">
            <button
                onClick={() => onThemeChange('cyan')}
                className={`w-4 h-4 rounded-full transition-all duration-300 border ${currentTheme === 'cyan'
                        ? 'bg-cyan-500 border-white shadow-[0_0_8px_rgba(6,182,212,0.6)] scale-110'
                        : 'bg-cyan-900/50 border-transparent hover:bg-cyan-500/50'
                    }`}
                title="Cyan Theme"
            />
            <button
                onClick={() => onThemeChange('violet')}
                className={`w-4 h-4 rounded-full transition-all duration-300 border ${currentTheme === 'violet'
                        ? 'bg-violet-500 border-white shadow-[0_0_8px_rgba(139,92,246,0.6)] scale-110'
                        : 'bg-violet-900/50 border-transparent hover:bg-violet-500/50'
                    }`}
                title="Violet Theme"
            />
            <button
                onClick={() => onThemeChange('emerald')}
                className={`w-4 h-4 rounded-full transition-all duration-300 border ${currentTheme === 'emerald'
                        ? 'bg-emerald-500 border-white shadow-[0_0_8px_rgba(16,185,129,0.6)] scale-110'
                        : 'bg-emerald-900/50 border-transparent hover:bg-emerald-500/50'
                    }`}
                title="Emerald Theme"
            />
        </div>
    );
};
