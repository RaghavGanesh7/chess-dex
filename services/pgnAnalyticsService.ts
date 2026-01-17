import { Chess } from 'chess.js';
import { parsePgn } from './pgnParserService';

export type PlayerColor = 'white' | 'black';

// Inline Stockfish engine using Worker (same pattern as engineAnalysisService.ts)
// This avoids importing the stockfish package which doesn't work with Vite bundler
class StockfishEngine {
  private worker: Worker | null = null;
  private isReady: boolean = false;
  private listeners: Set<(line: string) => void> = new Set();
  private queue: Promise<void> = Promise.resolve();

  async init(): Promise<void> {
    if (this.worker) return;

    const stockfishUrl = chrome.runtime.getURL(
      'stockfish/stockfish-17.1-lite-single-03e3232.js'
    );

    return new Promise((resolve, reject) => {
      try {
        this.worker = new Worker(stockfishUrl);

        this.worker.onmessage = (e: MessageEvent) => {
          const line = e.data as string;
          for (const listener of this.listeners) {
            listener(line);
          }
        };

        this.worker.onerror = (error) => {
          console.error('[ChessDex] Stockfish worker error:', error);
          reject(error);
        };

        this.send('uci');

        this.waitForLine((line) => line === 'uciok').then(() => {
          this.send('setoption name UCI_AnalyseMode value true');
          this.send('setoption name MultiPV value 1');
          this.send('setoption name Threads value 1');
          this.send('isready');

          this.waitForLine((line) => line === 'readyok').then(() => {
            this.isReady = true;
            resolve();
          });
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  private send(command: string): void {
    if (this.worker) {
      this.worker.postMessage(command);
    }
  }

  private waitForLine(
    predicate: (line: string) => boolean,
    timeoutMs: number = 10000
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const listener = (line: string) => {
        if (predicate(line)) {
          if (timeoutId) {
            clearTimeout(timeoutId);
          }
          this.listeners.delete(listener);
          resolve(line);
        }
      };

      this.listeners.add(listener);

      timeoutId = setTimeout(() => {
        this.listeners.delete(listener);
        reject(new Error('[ChessDex] Stockfish timed out'));
      }, timeoutMs);
    });
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  async evaluate(
    fen: string,
    depth: number = 15
  ): Promise<{ score: number; bestMove: string }> {
    return this.enqueue(
      () =>
        new Promise((resolve) => {
          let bestMove = '';
          let score = 0;

          const listener = (line: string) => {
            if (line.startsWith('info')) {
              if (line.includes('score cp')) {
                const cpMatch = line.match(/score cp (-?\d+)/);
                if (cpMatch) {
                  score = parseInt(cpMatch[1], 10);
                }
              } else if (line.includes('score mate')) {
                const mateMatch = line.match(/score mate (-?\d+)/);
                if (mateMatch) {
                  const mateIn = parseInt(mateMatch[1], 10);
                  score = mateIn > 0 ? 10000 - mateIn * 100 : -10000 - mateIn * 100;
                }
              }

              const pvMatch = line.match(/ pv (\S+)/);
              if (pvMatch) {
                bestMove = pvMatch[1];
              }
            }

            if (line.startsWith('bestmove')) {
              const moveMatch = line.match(/bestmove (\S+)/);
              if (moveMatch && moveMatch[1] !== '(none)') {
                bestMove = moveMatch[1];
              }
              this.listeners.delete(listener);
              resolve({ score, bestMove: bestMove || '' });
            }
          };

          this.listeners.add(listener);
          this.send(`position fen ${fen}`);
          this.send(`go depth ${depth}`);
        })
    );
  }

  terminate(): void {
    if (this.worker) {
      this.send('quit');
      this.worker.terminate();
      this.worker = null;
      this.isReady = false;
    }
  }
}

export interface TimeScrambleStats {
  panicRate: string;
  avgCpLossUnder30s: number;
  avgCpLossOver2m: number;
}

export interface OpeningStats {
  topOpening: string;
  topOpeningAccuracy: string;
  topOpeningGames: number;
  prepLevel: 'High' | 'Low' | 'N/A';
  openingAcpl: number | null;
}

// Popular openings with their ECO code ranges
const POPULAR_OPENINGS: { name: string; ecoStart: string; ecoEnd: string }[] = [
  { name: 'Sicilian', ecoStart: 'B20', ecoEnd: 'B99' },
  { name: 'French', ecoStart: 'C00', ecoEnd: 'C19' },
  { name: 'Caro-Kann', ecoStart: 'B10', ecoEnd: 'B19' },
  { name: 'Italian', ecoStart: 'C50', ecoEnd: 'C59' },
  { name: 'Ruy Lopez', ecoStart: 'C60', ecoEnd: 'C99' },
  { name: 'Queens Gambit', ecoStart: 'D06', ecoEnd: 'D69' },
  { name: 'Kings Indian', ecoStart: 'E60', ecoEnd: 'E99' },
  { name: 'Nimzo-Indian', ecoStart: 'E20', ecoEnd: 'E59' },
  { name: 'English', ecoStart: 'A10', ecoEnd: 'A39' },
  { name: 'Scotch', ecoStart: 'C44', ecoEnd: 'C45' },
  { name: 'Petrov', ecoStart: 'C42', ecoEnd: 'C43' },
  { name: 'Scandinavian', ecoStart: 'B01', ecoEnd: 'B01' },
  { name: 'Pirc', ecoStart: 'B07', ecoEnd: 'B09' },
  { name: 'London', ecoStart: 'D00', ecoEnd: 'D05' },
  { name: 'Slav', ecoStart: 'D10', ecoEnd: 'D19' },
];

const getOpeningFromEco = (eco: string | undefined): string | null => {
  if (!eco || eco.length < 2) return null;
  
  for (const opening of POPULAR_OPENINGS) {
    const ecoLetter = eco[0];
    const ecoNum = parseInt(eco.substring(1), 10);
    const startLetter = opening.ecoStart[0];
    const startNum = parseInt(opening.ecoStart.substring(1), 10);
    const endLetter = opening.ecoEnd[0];
    const endNum = parseInt(opening.ecoEnd.substring(1), 10);
    
    // Check if ECO falls within range
    if (ecoLetter >= startLetter && ecoLetter <= endLetter) {
      if (ecoLetter === startLetter && ecoLetter === endLetter) {
        // Same letter, check number range
        if (ecoNum >= startNum && ecoNum <= endNum) {
          return opening.name;
        }
      } else if (ecoLetter === startLetter && ecoNum >= startNum) {
        return opening.name;
      } else if (ecoLetter === endLetter && ecoNum <= endNum) {
        return opening.name;
      } else if (ecoLetter > startLetter && ecoLetter < endLetter) {
        return opening.name;
      }
    }
  }
  
  return null;
};

export interface EndgameStats {
  minorPieceSkill: 'Strong' | 'Weak' | 'N/A';
  conversionRate: string;
}

export interface PgnAnalyticsProfile {
  timeScramble: TimeScrambleStats;
  opening: OpeningStats;
  endgame: EndgameStats;
  gamesAnalyzed?: number;
}

export interface GameInput {
  pgn: string;
  playerColor: PlayerColor;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const roundTo1 = (value: number): number => Math.round(value * 10) / 10;

const formatPercent = (value: number): string =>
  `${Math.round(clamp(value, 0, 100))}%`;

const getSideToMove = (fen: string): PlayerColor =>
  fen.split(' ')[1] === 'b' ? 'black' : 'white';

const toPlayerScore = (
  score: number,
  sideToMove: PlayerColor,
  playerColor: PlayerColor
): number => {
  const whiteScore = sideToMove === 'white' ? score : -score;
  return playerColor === 'white' ? whiteScore : -whiteScore;
};

const getPlayerResult = (
  result: string | undefined,
  playerColor: PlayerColor
): 'win' | 'loss' | 'draw' | 'unknown' => {
  if (!result) return 'unknown';
  if (result === '1-0') return playerColor === 'white' ? 'win' : 'loss';
  if (result === '0-1') return playerColor === 'black' ? 'win' : 'loss';
  if (result === '1/2-1/2') return 'draw';
  return 'unknown';
};

export const isMinorPieceEndgame = (fen: string): boolean => {
  const board = fen.split(' ')[0];
  const hasQueen = /[qQ]/.test(board);
  const hasRook = /[rR]/.test(board);
  const hasMinor = /[bBnN]/.test(board);
  return !hasQueen && !hasRook && hasMinor;
};

// Broader endgame detection: any position with reduced material (no queens, or at most 1 rook per side)
export const isEndgamePosition = (fen: string): boolean => {
  const board = fen.split(' ')[0];
  const queenCount = (board.match(/[qQ]/g) || []).length;
  const rookCount = (board.match(/[rR]/g) || []).length;
  const minorCount = (board.match(/[bBnN]/g) || []).length;
  const pawnCount = (board.match(/[pP]/g) || []).length;
  
  // Endgame if: no queens, or very few pieces total
  const totalPieces = queenCount + rookCount + minorCount;
  
  // No queens and limited material
  if (queenCount === 0 && totalPieces <= 4) return true;
  
  // Very few pieces overall (late endgame)
  if (totalPieces <= 2 && pawnCount <= 4) return true;
  
  return false;
};

export const analyzePgn = async (
  pgn: string,
  playerColor: PlayerColor,
  options?: { depth?: number }
): Promise<PgnAnalyticsProfile> => {
  const parsed = parsePgn(pgn);
  const chess = new Chess();

  try {
    chess.loadPgn(pgn);
  } catch (error) {
    console.error('[ChessDex] Failed to load PGN:', error);
    throw new Error('[ChessDex] Failed to load PGN for analytics');
  }

  const history = chess.history({ verbose: true });
  chess.reset();

  const positions: string[] = [chess.fen()];
  for (const move of history) {
    chess.move(move.san);
    positions.push(chess.fen());
  }

  const engine = new StockfishEngine();
  const depth = options?.depth ?? 17;

  let scrambleMoveCount = 0;
  let scrambleCpLossTotal = 0;
  let scrambleBlunders = 0;
  let calmMoveCount = 0;
  let calmCpLossTotal = 0;
  let openingMoveCount = 0;
  let openingCpLossTotal = 0;
  let playerMoveIndex = 0;
  let endgameOpportunity = false;

  const openingName = getOpeningFromEco(parsed.headers.ECO);

  await engine.init();
  try {
    for (let i = 0; i < history.length; i++) {
      const moveColor: PlayerColor = i % 2 === 0 ? 'white' : 'black';
      if (moveColor !== playerColor) continue;

      const positionBefore = positions[i];
      const positionAfter = positions[i + 1];
      const clockSeconds = parsed.moves[i]?.clockSeconds ?? null;

      playerMoveIndex += 1;

      const evalBefore = await engine.evaluate(positionBefore, depth);
      const evalAfter = await engine.evaluate(positionAfter, depth);

      const evalBeforePlayer = toPlayerScore(
        evalBefore.score,
        getSideToMove(positionBefore),
        playerColor
      );
      const evalAfterPlayer = toPlayerScore(
        evalAfter.score,
        getSideToMove(positionAfter),
        playerColor
      );

      const cpLoss = Math.max(0, evalBeforePlayer - evalAfterPlayer);

      if (clockSeconds !== null) {
        if (clockSeconds < 30) {
          scrambleMoveCount += 1;
          scrambleCpLossTotal += cpLoss;
          if (cpLoss > 200) {
            scrambleBlunders += 1;
          }
        } else if (clockSeconds > 120) {
          calmMoveCount += 1;
          calmCpLossTotal += cpLoss;
        }
      }

      // Track opening accuracy for first 12 moves
      if (openingName && playerMoveIndex <= 12) {
        openingMoveCount += 1;
        openingCpLossTotal += cpLoss;
      }

      if (!endgameOpportunity) {
        const isEndgame = isEndgamePosition(positionAfter) || isMinorPieceEndgame(positionAfter);
        const hasAdvantage = evalAfterPlayer >= 150; // +1.5 pawn advantage
        if (isEndgame && hasAdvantage) {
          endgameOpportunity = true;
        }
      }
    }
  } finally {
    engine.terminate();
  }

  const avgCpLossUnder30s =
    scrambleMoveCount > 0
      ? roundTo1(scrambleCpLossTotal / scrambleMoveCount)
      : 0;
  const avgCpLossOver2m =
    calmMoveCount > 0 ? roundTo1(calmCpLossTotal / calmMoveCount) : 0;
  const panicRate =
    scrambleMoveCount > 0
      ? formatPercent((scrambleBlunders / scrambleMoveCount) * 100)
      : '0%';

  const openingAcpl =
    openingName && openingMoveCount > 0
      ? roundTo1(openingCpLossTotal / openingMoveCount)
      : null;
  const openingAccuracy =
    openingAcpl !== null
      ? formatPercent(100 - openingAcpl)
      : 'N/A';
  const prepLevel: OpeningStats['prepLevel'] = openingName
    ? openingAcpl !== null && openingAcpl < 15
      ? 'High'
      : 'Low'
    : 'N/A';

  const playerResult = getPlayerResult(parsed.headers.Result, playerColor);
  const conversionRate = endgameOpportunity
    ? formatPercent(playerResult === 'win' ? 100 : 0)
    : 'N/A';
  const minorPieceSkill: EndgameStats['minorPieceSkill'] = endgameOpportunity
    ? playerResult === 'win'
      ? 'Strong'
      : 'Weak'
    : 'N/A';

  return {
    timeScramble: {
      panicRate,
      avgCpLossUnder30s,
      avgCpLossOver2m,
    },
    opening: {
      topOpening: openingName || 'N/A',
      topOpeningAccuracy: openingAccuracy,
      topOpeningGames: openingName ? 1 : 0,
      prepLevel,
      openingAcpl,
    },
    endgame: {
      minorPieceSkill,
      conversionRate,
    },
  };
};

/**
 * Analyze multiple games and aggregate statistics.
 * This gives more meaningful data across 15-20 games.
 */
export const analyzeMultipleGames = async (
  games: GameInput[],
  options?: {
    depth?: number;
    onProgress?: (current: number, total: number) => void;
  }
): Promise<PgnAnalyticsProfile> => {
  const depth = options?.depth ?? 12; // Lower depth for multiple games
  const engine = new StockfishEngine();

  // Aggregate counters
  let totalScrambleMoves = 0;
  let totalScrambleCpLoss = 0;
  let totalScrambleBlunders = 0;
  let totalCalmMoves = 0;
  let totalCalmCpLoss = 0;
  let endgameOpportunities = 0;
  let endgameConversions = 0;
  let gamesAnalyzed = 0;

  // Track openings: { openingName: { games: number, moves: number, cpLoss: number } }
  const openingStats: Map<string, { games: number; moves: number; cpLoss: number }> = new Map();

  await engine.init();

  try {
    for (let gameIdx = 0; gameIdx < games.length; gameIdx++) {
      const { pgn, playerColor } = games[gameIdx];

      if (options?.onProgress) {
        options.onProgress(gameIdx + 1, games.length);
      }

      const parsed = parsePgn(pgn);
      const chess = new Chess();

      try {
        chess.loadPgn(pgn);
      } catch (error) {
        console.warn('[ChessDex] Skipping invalid PGN:', error);
        continue;
      }

      const history = chess.history({ verbose: true });
      chess.reset();

      const positions: string[] = [chess.fen()];
      for (const move of history) {
        chess.move(move.san);
        positions.push(chess.fen());
      }

      const openingName = getOpeningFromEco(parsed.headers.ECO);
      let playerMoveIndex = 0;
      let gameHadEndgameOpportunity = false;
      let gameOpeningCpLoss = 0;
      let gameOpeningMoves = 0;

      for (let i = 0; i < history.length; i++) {
        const moveColor: PlayerColor = i % 2 === 0 ? 'white' : 'black';
        if (moveColor !== playerColor) continue;

        const positionBefore = positions[i];
        const positionAfter = positions[i + 1];
        const clockSeconds = parsed.moves[i]?.clockSeconds ?? null;

        playerMoveIndex += 1;

        const evalBefore = await engine.evaluate(positionBefore, depth);
        const evalAfter = await engine.evaluate(positionAfter, depth);

        const evalBeforePlayer = toPlayerScore(
          evalBefore.score,
          getSideToMove(positionBefore),
          playerColor
        );
        const evalAfterPlayer = toPlayerScore(
          evalAfter.score,
          getSideToMove(positionAfter),
          playerColor
        );

        const cpLoss = Math.max(0, evalBeforePlayer - evalAfterPlayer);

        // Time scramble stats
        if (clockSeconds !== null) {
          if (clockSeconds < 30) {
            totalScrambleMoves += 1;
            totalScrambleCpLoss += cpLoss;
            if (cpLoss > 200) {
              totalScrambleBlunders += 1;
            }
          } else if (clockSeconds > 120) {
            totalCalmMoves += 1;
            totalCalmCpLoss += cpLoss;
          }
        }

        // Opening stats (first 12 moves)
        if (openingName && playerMoveIndex <= 12) {
          gameOpeningCpLoss += cpLoss;
          gameOpeningMoves += 1;
        }

        // Endgame detection - check for any endgame position with advantage
        if (!gameHadEndgameOpportunity) {
          const isEndgame = isEndgamePosition(positionAfter) || isMinorPieceEndgame(positionAfter);
          const hasAdvantage = evalAfterPlayer >= 150; // +1.5 pawn advantage
          if (isEndgame && hasAdvantage) {
            gameHadEndgameOpportunity = true;
          }
        }
      }

      // Aggregate opening stats for this game
      if (openingName && gameOpeningMoves > 0) {
        const existing = openingStats.get(openingName) || { games: 0, moves: 0, cpLoss: 0 };
        openingStats.set(openingName, {
          games: existing.games + 1,
          moves: existing.moves + gameOpeningMoves,
          cpLoss: existing.cpLoss + gameOpeningCpLoss,
        });
      }

      // Track endgame opportunities and conversions per game
      if (gameHadEndgameOpportunity) {
        endgameOpportunities += 1;
        const playerResult = getPlayerResult(parsed.headers.Result, playerColor);
        if (playerResult === 'win') {
          endgameConversions += 1;
        }
      }

      gamesAnalyzed += 1;
    }
  } finally {
    engine.terminate();
  }

  // Compute aggregated stats
  const avgCpLossUnder30s =
    totalScrambleMoves > 0
      ? roundTo1(totalScrambleCpLoss / totalScrambleMoves)
      : 0;
  const avgCpLossOver2m =
    totalCalmMoves > 0 ? roundTo1(totalCalmCpLoss / totalCalmMoves) : 0;
  const panicRate =
    totalScrambleMoves > 0
      ? formatPercent((totalScrambleBlunders / totalScrambleMoves) * 100)
      : '0%';

  // Find top opening by game count
  let topOpening = 'N/A';
  let topOpeningGames = 0;
  let topOpeningAcpl: number | null = null;
  
  for (const [name, stats] of openingStats.entries()) {
    if (stats.games > topOpeningGames) {
      topOpeningGames = stats.games;
      topOpening = name;
      topOpeningAcpl = stats.moves > 0 ? roundTo1(stats.cpLoss / stats.moves) : null;
    }
  }

  const topOpeningAccuracy =
    topOpeningAcpl !== null ? formatPercent(100 - topOpeningAcpl) : 'N/A';
  const prepLevel: OpeningStats['prepLevel'] =
    topOpeningAcpl !== null
      ? topOpeningAcpl < 15
        ? 'High'
        : 'Low'
      : 'N/A';

  const conversionRate =
    endgameOpportunities > 0
      ? formatPercent((endgameConversions / endgameOpportunities) * 100)
      : 'N/A';
  const minorPieceSkill: EndgameStats['minorPieceSkill'] =
    endgameOpportunities > 0
      ? endgameConversions / endgameOpportunities >= 0.6
        ? 'Strong'
        : 'Weak'
      : 'N/A';

  return {
    timeScramble: {
      panicRate,
      avgCpLossUnder30s,
      avgCpLossOver2m,
    },
    opening: {
      topOpening,
      topOpeningAccuracy,
      topOpeningGames,
      prepLevel,
      openingAcpl: topOpeningAcpl,
    },
    endgame: {
      minorPieceSkill,
      conversionRate,
    },
    gamesAnalyzed,
  };
};

export class AnalyzerService {
  async analyzePgn(
    pgn: string,
    playerColor: PlayerColor,
    options?: { depth?: number }
  ): Promise<PgnAnalyticsProfile> {
    return analyzePgn(pgn, playerColor, options);
  }

  async analyzeMultipleGames(
    games: GameInput[],
    options?: {
      depth?: number;
      onProgress?: (current: number, total: number) => void;
    }
  ): Promise<PgnAnalyticsProfile> {
    return analyzeMultipleGames(games, options);
  }
}
