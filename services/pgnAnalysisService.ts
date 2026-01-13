import { Chess } from 'chess.js';
import { ChessComGame } from './apiService';
import { OPENINGS } from './openings';

export interface PlayerAnalysis {
  totalGames: number;
  gamesAsWhite: number;
  gamesAsBlack: number;
  winRate: {
    white: number;
    black: number;
    total: number;
  };
  drawRate: number;
  lossRate: number;
  playstyle: 'Aggressive' | 'Defensive' | 'Positional' | 'Balanced';
  mostPlayedOpening: string;
  averageMoves: number;
  longestGame: number;
  shortestGame: number;
}

export const analyzeGames = (
  games: ChessComGame[],
  username: string
): PlayerAnalysis => {
  if (!games || games.length === 0) {
    return {
      totalGames: 0,
      gamesAsWhite: 0,
      gamesAsBlack: 0,
      winRate: { white: 0, black: 0, total: 0 },
      drawRate: 0,
      lossRate: 0,
      playstyle: 'Balanced',
      mostPlayedOpening: 'N/A',
      averageMoves: 0,
      longestGame: 0,
      shortestGame: 0,
    };
  }

  let whiteWins = 0;
  let blackWins = 0;
  let whiteGames = 0;
  let blackGames = 0;
  let totalMoves = 0;
  let aggressiveGames = 0;
  let defensiveGames = 0;
  let draws = 0;
  let losses = 0;
  let longestGame = 0;
  let shortestGame = Infinity;

  const openings: { [key: string]: number } = {};

  games.forEach((game) => {
    const chess = new Chess();
    try {
      chess.loadPgn(game.pgn);
    } catch (e) {
      console.error('Error parsing PGN:', e);
      return;
    }

    // Win Rate
    const isWhite =
      game.white.username.toLowerCase() === username.toLowerCase();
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

    // Track longest and shortest games
    longestGame = Math.max(longestGame, history.length);
    shortestGame = Math.min(shortestGame, history.length);

    // Track draws and losses
    const playerResult = isWhite ? game.white.result : game.black.result;
    if (
      playerResult === 'agreed' ||
      playerResult === 'repetition' ||
      playerResult === 'stalemate' ||
      playerResult === 'insufficient'
    ) {
      draws++;
    } else if (playerResult !== 'win') {
      losses++;
    }

    // Opening (Algebraic Notation)
    let openingName = 'Unknown';
    const moveString = history.join(' ');

    // Try to match against known openings to get the canonical move sequence
    for (const key of Object.keys(OPENINGS)) {
      if (moveString.startsWith(key)) {
        openingName = key;
        break;
      }
    }

    // Fallback to first 4 moves if no known opening found
    if (openingName === 'Unknown' && history.length > 0) {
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
    const isWin =
      (isWhite && game.white.result === 'win') ||
      (!isWhite && game.black.result === 'win');

    if (moveCount < 25 && isWin) {
      aggressiveGames++;
    } else if (
      moveCount > 60 ||
      game.white.result === 'agreed' ||
      game.white.result === 'repetition'
    ) {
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
      console.log(mostPlayedOpening);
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
    gamesAsWhite: whiteGames,
    gamesAsBlack: blackGames,
    winRate: {
      white: whiteGames ? (whiteWins / whiteGames) * 100 : 0,
      black: blackGames ? (blackWins / blackGames) * 100 : 0,
      total: ((whiteWins + blackWins) / games.length) * 100,
    },
    drawRate: (draws / games.length) * 100,
    lossRate: (losses / games.length) * 100,
    playstyle,
    mostPlayedOpening,
    averageMoves: Math.round(totalMoves / games.length),
    longestGame,
    shortestGame: shortestGame === Infinity ? 0 : shortestGame,
  };
};
