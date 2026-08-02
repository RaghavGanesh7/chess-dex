import { Chess } from 'chess.js';
import type { ChessComGame, ChessComPlayerData } from './apiService';

export interface LichessUser {
  id: string;
  username: string;
  online?: boolean;
  createdAt?: number;
  perfs?: {
    bullet?: { rating: number; games: number };
    blitz?: { rating: number; games: number };
    rapid?: { rating: number; games: number };
    classical?: { rating: number; games: number };
  };
}

/**
 * Fetch player profile from Lichess API
 */
export async function fetchLichessProfile(username: string): Promise<LichessUser> {
  const isComputerOrAnon =
    !username ||
    username.toLowerCase().startsWith('stockfish') ||
    username.toLowerCase().includes('anonymous') ||
    username.toLowerCase().includes('computer');

  if (isComputerOrAnon) {
    return {
      id: username.toLowerCase().replace(/\s+/g, '-'),
      username,
      createdAt: Date.now(),
    };
  }

  const url = `https://lichess.org/api/user/${encodeURIComponent(username)}`;
  try {
    const response = await fetch(url);
    if (!response.ok) {
      return {
        id: username.toLowerCase(),
        username,
        createdAt: Date.now(),
      };
    }
    return await response.json();
  } catch {
    return {
      id: username.toLowerCase(),
      username,
      createdAt: Date.now(),
    };
  }
}

/**
 * Construct valid PGN from moves string if PGN body is not directly available
 */
function buildPgnFromMoves(movesStr?: string, white = 'White', black = 'Black'): string {
  if (!movesStr) return '';
  try {
    const chess = new Chess();
    const moves = movesStr.trim().split(/\s+/);
    for (const m of moves) {
      if (m) chess.move(m);
    }
    chess.header('Event', 'Lichess Game', 'White', white, 'Black', black);
    return chess.pgn();
  } catch {
    return movesStr || '';
  }
}

/**
 * Fetch recent games from Lichess API in NDJSON format
 */
export async function fetchLichessRecentGames(
  username: string,
  limit = 50
): Promise<ChessComGame[]> {
  const isComputerOrAnon =
    !username ||
    username.toLowerCase().startsWith('stockfish') ||
    username.toLowerCase().includes('anonymous') ||
    username.toLowerCase().includes('computer');

  if (isComputerOrAnon) {
    return [];
  }

  const url = `https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=${limit}&opening=true&pgnInBody=true`;
  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/x-ndjson',
      },
    });

    if (!response.ok) {
      return [];
    }

    const text = await response.text();
    const lines = text.trim().split('\n').filter((l) => l.trim().length > 0);
    const games: ChessComGame[] = [];

    for (const line of lines) {
      try {
        const g = JSON.parse(line);
        const isWhite = g.players?.white?.user?.name?.toLowerCase() === username.toLowerCase();
        const whiteUsername = g.players?.white?.user?.name || (isWhite ? username : 'Opponent');
        const blackUsername = g.players?.black?.user?.name || (!isWhite ? username : 'Opponent');

        const pgnString = g.pgn || buildPgnFromMoves(g.moves, whiteUsername, blackUsername);

        const gameObj: ChessComGame = {
          url: `https://lichess.org/${g.id}`,
          pgn: pgnString,
          time_control: g.speed || 'blitz',
          end_time: Math.floor((g.createdAt || Date.now()) / 1000),
          rated: g.rated ?? true,
          tcn: g.id,
          uuid: g.id,
          initial_setup: '',
          fen: g.lastMove ? '' : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
          time_class: g.speed || 'blitz',
          rules: 'chess',
          white: {
            rating: g.players?.white?.rating || 1500,
            result: g.winner === 'white' ? 'win' : g.winner === 'black' ? 'checkmated' : 'draw',
            '@id': `https://lichess.org/@/${whiteUsername}`,
            username: whiteUsername,
            uuid: whiteUsername,
          },
          black: {
            rating: g.players?.black?.rating || 1500,
            result: g.winner === 'black' ? 'win' : g.winner === 'white' ? 'checkmated' : 'draw',
            '@id': `https://lichess.org/@/${blackUsername}`,
            username: blackUsername,
            uuid: blackUsername,
          },
        };

        games.push(gameObj);
      } catch {
        // Skip invalid line
      }
    }

    return games;
  } catch {
    return [];
  }
}

/**
 * Fetch normalized Lichess player data compatible with ChessDex components
 */
export async function fetchLichessPlayer(
  username: string,
  limit = 50
): Promise<ChessComPlayerData & { platform: 'lichess' }> {
  const profile = await fetchLichessProfile(username);
  const recentGames = await fetchLichessRecentGames(username, limit);

  const stats = {
    chess_blitz: profile.perfs?.blitz
      ? {
          last: { rating: profile.perfs.blitz.rating, date: Date.now(), rd: 0 },
          best: { rating: profile.perfs.blitz.rating, date: Date.now(), game: '' },
          record: { win: 0, loss: 0, draw: 0 },
        }
      : undefined,
    chess_rapid: profile.perfs?.rapid
      ? {
          last: { rating: profile.perfs.rapid.rating, date: Date.now(), rd: 0 },
          best: { rating: profile.perfs.rapid.rating, date: Date.now(), game: '' },
          record: { win: 0, loss: 0, draw: 0 },
        }
      : undefined,
    chess_bullet: profile.perfs?.bullet
      ? {
          last: { rating: profile.perfs.bullet.rating, date: Date.now(), rd: 0 },
          best: { rating: profile.perfs.bullet.rating, date: Date.now(), game: '' },
          record: { win: 0, loss: 0, draw: 0 },
        }
      : undefined,
  };

  return {
    platform: 'lichess',
    profile: {
      player_id: parseInt(profile.id, 36) || 0,
      '@id': `https://lichess.org/@/${profile.username}`,
      url: `https://lichess.org/@/${profile.username}`,
      username: profile.username,
      followers: 0,
      country: 'Lichess',
      last_online: Date.now(),
      joined: profile.createdAt || Date.now(),
      status: 'premium',
      is_streamer: false,
      verified: false,
      avatar: '',
    },
    stats,
    recentGames,
  };
}
