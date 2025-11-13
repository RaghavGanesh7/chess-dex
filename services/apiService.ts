import axios from 'axios';

// Chess.com API service
// Documentation: https://www.chess.com/news/view/published-data-api

interface ChessComProfile {
  player_id: number;
  '@id': string;
  url: string;
  username: string;
  followers: number;
  country: string;
  location?: string;
  last_online: number;
  joined: number;
  status: string;
  is_streamer: boolean;
  verified: boolean;
  league?: string;
  avatar: string;
}

interface ChessComStats {
  chess_daily?: {
    last: {
      rating: number;
      date: number;
      rd: number;
    };
    best: {
      rating: number;
      date: number;
      game: string;
    };
    record: {
      win: number;
      loss: number;
      draw: number;
    };
  };
  chess_rapid?: {
    last: {
      rating: number;
      date: number;
      rd: number;
    };
    best: {
      rating: number;
      date: number;
      game: string;
    };
    record: {
      win: number;
      loss: number;
      draw: number;
    };
  };
  chess_bullet?: {
    last: {
      rating: number;
      date: number;
      rd: number;
    };
    best: {
      rating: number;
      date: number;
      game: string;
    };
    record: {
      win: number;
      loss: number;
      draw: number;
    };
  };
  chess_blitz?: {
    last: {
      rating: number;
      date: number;
      rd: number;
    };
    best: {
      rating: number;
      date: number;
      game: string;
    };
    record: {
      win: number;
      loss: number;
      draw: number;
    };
  };
}

export interface ChessComGame {
  url: string;
  pgn: string;
  time_control: string;
  end_time: number;
  rated: boolean;
  tcn: string;
  uuid: string;
  initial_setup: string;
  fen: string;
  time_class: string;
  rules: string;
  white: {
    rating: number;
    result: string;
    '@id': string;
    username: string;
    uuid: string;
  };
  black: {
    rating: number;
    result: string;
    '@id': string;
    username: string;
    uuid: string;
  };
}

export interface ChessComArchive {
  games: ChessComGame[];
}

export interface ChessComPlayerData {
  profile: ChessComProfile;
  stats: ChessComStats;
  recentGames?: ChessComGame[];
}

/**
 * Fetch player profile from Chess.com API
 */
export const fetchChessComProfile = async (
  username: string
): Promise<ChessComProfile> => {
  try {
    const response = await axios.get(
      `https://api.chess.com/pub/player/${username}`
    );
    return response.data;
  } catch (error) {
    console.error('Failed to fetch player profile:', error);
    throw new Error('Failed to fetch player profile');
  }
};

/**
 * Fetch player stats from Chess.com API
 */
export const fetchChessComStats = async (
  username: string
): Promise<ChessComStats> => {
  try {
    const response = await axios.get(
      `https://api.chess.com/pub/player/${username}/stats`
    );
    return response.data;
  } catch (error) {
    console.error('Failed to fetch player stats:', error);
    throw new Error('Failed to fetch player stats');
  }
};

/**
 * Fetch list of game archives for a player
 */
export const fetchChessComArchives = async (
  username: string
): Promise<string[]> => {
  try {
    const response = await axios.get(
      `https://api.chess.com/pub/player/${username}/games/archives`
    );
    return response.data.archives || [];
  } catch (error) {
    console.error('Failed to fetch game archives:', error);
    throw new Error('Failed to fetch game archives');
  }
};

/**
 * Fetch games from a specific archive URL
 */
export const fetchChessComArchiveGames = async (
  archiveUrl: string
): Promise<ChessComGame[]> => {
  try {
    const response = await axios.get(archiveUrl);
    return response.data.games || [];
  } catch (error) {
    console.error('Failed to fetch archive games:', error);
    throw new Error('Failed to fetch archive games');
  }
};

/**
 * Fetch the last N games for a player
 */
export const fetchChessComRecentGames = async (
  username: string,
  limit: number = 100
): Promise<ChessComGame[]> => {
  try {
    // Get list of all archives
    const archives = await fetchChessComArchives(username);

    if (archives.length === 0) {
      return [];
    }

    // Start from most recent archives and fetch until we have enough games
    const games: ChessComGame[] = [];
    const sortedArchives = [...archives].reverse(); // Most recent first

    for (const archiveUrl of sortedArchives) {
      if (games.length >= limit) {
        break;
      }

      const archiveGames = await fetchChessComArchiveGames(archiveUrl);
      games.push(...archiveGames);
    }

    // Return only the requested number of most recent games
    return games.slice(-limit).reverse();
  } catch (error) {
    console.error('Failed to fetch recent games:', error);
    throw new Error('Failed to fetch recent games');
  }
};

/**
 * Fetch complete player data (profile + stats + recent games)
 */
export const fetchChessComPlayer = async (
  username: string,
  includeGames: boolean = true,
  gamesLimit: number = 100
): Promise<ChessComPlayerData> => {
  try {
    const promises: [
      Promise<ChessComProfile>,
      Promise<ChessComStats>,
      Promise<ChessComGame[]>?,
    ] = [fetchChessComProfile(username), fetchChessComStats(username)];

    if (includeGames) {
      promises.push(fetchChessComRecentGames(username, gamesLimit));
    }

    const results = await Promise.all(promises);
    const [profile, stats, recentGames] = results;

    return { profile, stats, recentGames };
  } catch (error) {
    console.error('Failed to fetch player data:', error);
    throw new Error('Failed to fetch player data');
  }
};
