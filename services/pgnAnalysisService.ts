import { Chess } from 'chess.js';
import { ChessComGame } from './apiService';

export interface PlayerAnalysis {
  totalGames: number;
  winRate: {
    white: number;
    black: number;
    total: number;
  };
  playstyle: 'Aggressive' | 'Defensive' | 'Positional' | 'Balanced';
  mostPlayedOpening: string;
  averageMoves: number;
}

export const analyzeGames = (games: ChessComGame[], username: string): PlayerAnalysis => {
  if (!games || games.length === 0) {
    return {
      totalGames: 0,
      winRate: { white: 0, black: 0, total: 0 },
      playstyle: 'Balanced',
      mostPlayedOpening: 'N/A',
      averageMoves: 0,
    };
  }

  let whiteWins = 0;
  let blackWins = 0;
  let whiteGames = 0;
  let blackGames = 0;
  let totalMoves = 0;
  let aggressiveGames = 0;
  let defensiveGames = 0;
  
  const openings: { [key: string]: number } = {};

  games.forEach(game => {
    const chess = new Chess();
    try {
      chess.loadPgn(game.pgn);
    } catch (e) {
      console.error('Error parsing PGN:', e);
      return;
    }

    // Win Rate
    const isWhite = game.white.username.toLowerCase() === username.toLowerCase();
    if (isWhite) {
      whiteGames++;
      if (game.white.result === 'win') whiteWins++;
    } else {
      blackGames++;
      if (game.black.result === 'win') blackWins++;
    }

    // Moves
    const history = chess.history();
    totalMoves += history.length;

    // Opening (First 3 moves or PGN header if available)
    // Chess.js doesn't give ECO directly unless in header.
    // We'll try to get it from header or construct a simple string.
    const eco = chess.header()['ECO'];
    let openingName = eco || 'Unknown';
    
    // If no ECO, maybe use first few moves string
    if (!eco && history.length >= 2) {
        openingName = history.slice(0, 4).join(' ');
    }
    
    if (openingName !== 'Unknown') {
        openings[openingName] = (openings[openingName] || 0) + 1;
    }

    // Playstyle Heuristics
    // Aggressive: Short games (< 30 moves) with decisive result, or high capture rate (hard to calc without move parsing)
    // For now, let's use game length and result.
    // Short win = Aggressive?
    // Long draw = Defensive?
    // This is very rough.
    
    // Better heuristic: Check for early queen moves, gambits (sacrifices), or opposite side castling? Too complex for now.
    // Let's stick to game length + result type.
    
    const moveCount = history.length;
    const isWin = (isWhite && game.white.result === 'win') || (!isWhite && game.black.result === 'win');
    
    if (moveCount < 25 && isWin) {
        aggressiveGames++;
    } else if (moveCount > 60 || game.white.result === 'agreed' || game.white.result === 'repetition') {
        defensiveGames++;
    }
  });

  // Most Played Opening
  let mostPlayedOpening = 'N/A';
  let maxOpeningCount = 0;
  for (const [opening, count] of Object.entries(openings)) {
    if (count > maxOpeningCount) {
      maxOpeningCount = count;
      mostPlayedOpening = opening;
    }
  }

  // Playstyle
  let playstyle: PlayerAnalysis['playstyle'] = 'Balanced';
  if (aggressiveGames > games.length * 0.3) {
    playstyle = 'Aggressive';
  } else if (defensiveGames > games.length * 0.3) {
    playstyle = 'Defensive';
  } else if (totalMoves / games.length > 40) {
      playstyle = 'Positional';
  }

  return {
    totalGames: games.length,
    winRate: {
      white: whiteGames ? (whiteWins / whiteGames) * 100 : 0,
      black: blackGames ? (blackWins / blackGames) * 100 : 0,
      total: ((whiteWins + blackWins) / games.length) * 100,
    },
    playstyle,
    mostPlayedOpening,
    averageMoves: Math.round(totalMoves / games.length),
  };
};
