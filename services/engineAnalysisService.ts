/* eslint-disable import-x/exports-last */
import { Chess } from 'chess.js';

export interface MoveAnalysis {
  moveNumber: number;
  move: string;
  playerColor: 'white' | 'black';
  evalBefore: number;
  evalAfter: number;
  bestMove: string;
  quality: 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';
  cpLoss: number;
}

export interface GameAnalysisResult {
  accuracy: number;
  moveAnalyses: MoveAnalysis[];
  summary: {
    best: number;
    excellent: number;
    good: number;
    inaccuracies: number;
    mistakes: number;
    blunders: number;
  };
  averageCpLoss: number;
}

// Thresholds for move quality classification (in centipawns)
const THRESHOLDS = {
  BEST: 0, // 0 cp loss = best move
  EXCELLENT: 10, // 1-10 cp loss = excellent
  GOOD: 25, // 11-25 cp loss = good
  INACCURACY: 50, // 26-50 cp loss = inaccuracy
  MISTAKE: 100, // 51-100 cp loss = mistake
  // > 100 cp loss = blunder
};

class StockfishEngine {
  private worker: Worker | null = null;
  private isReady: boolean = false;
  private listeners: Set<(line: string) => void> = new Set();
  private queue: Promise<void> = Promise.resolve();

  async init(): Promise<void> {
    if (this.worker) return;

    // In Chrome extension context, we need to use the bundled Stockfish
    // The stockfish files should be in the extension's web accessible resources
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

        // Send UCI initialization commands
        this.send('uci');

        // Wait for uciok, then set options and send isready
        this.waitForLine((line) => line === 'uciok').then(() => {
          // Configure engine for analysis
          this.send('setoption name UCI_AnalyseMode value true');
          this.send('setoption name MultiPV value 1');
          this.send('setoption name Threads value 1');
          this.send('isready');

          this.waitForLine((line) => line === 'readyok').then(() => {
            console.log('[ChessDex] Stockfish engine ready');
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
        reject(
          new Error('[ChessDex] Stockfish timed out waiting for response')
        );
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
                  score =
                    mateIn > 0 ? 10000 - mateIn * 100 : -10000 - mateIn * 100;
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

type PlayerColor = 'white' | 'black';

function getSideToMove(fen: string): PlayerColor {
  const parts = fen.split(' ');
  return parts[1] === 'b' ? 'black' : 'white';
}

function toPlayerScore(
  score: number,
  sideToMove: PlayerColor,
  playerColor: PlayerColor
): number {
  const whiteScore = sideToMove === 'white' ? score : -score;
  return playerColor === 'white' ? whiteScore : -whiteScore;
}

function classifyMove(cpLoss: number): MoveAnalysis['quality'] {
  const absLoss = Math.abs(cpLoss);
  if (absLoss <= THRESHOLDS.BEST) return 'best';
  if (absLoss <= THRESHOLDS.EXCELLENT) return 'excellent';
  if (absLoss <= THRESHOLDS.GOOD) return 'good';
  if (absLoss <= THRESHOLDS.INACCURACY) return 'inaccuracy';
  if (absLoss <= THRESHOLDS.MISTAKE) return 'mistake';
  return 'blunder';
}

// Convert UCI move format (e.g., e2e4) to SAN (e.g., e4)
function uciToSan(chess: Chess, uciMove: string): string {
  try {
    const tempChess = new Chess(chess.fen());
    const move = tempChess.move({
      from: uciMove.substring(0, 2),
      to: uciMove.substring(2, 4),
      promotion: uciMove.length > 4 ? uciMove[4] : undefined,
    });
    return move ? move.san : uciMove;
  } catch {
    return uciMove;
  }
}

export async function analyzeGame(
  pgn: string,
  playerColor: 'white' | 'black',
  onProgress?: (progress: number, total: number) => void
): Promise<GameAnalysisResult> {
  const engine = new StockfishEngine();
  await engine.init();

  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch (error) {
    console.error('[ChessDex] Failed to load PGN for analysis:', error);
    engine.terminate();
    throw new Error('[ChessDex] Failed to load PGN for analysis');
  }

  // Get all moves
  const history = chess.history({ verbose: true });
  const positions: string[] = [];

  // Reset and collect positions before each move
  chess.reset();
  positions.push(chess.fen());

  for (const move of history) {
    chess.move(move.san);
    positions.push(chess.fen());
  }

  const moveAnalyses: MoveAnalysis[] = [];
  let totalCpLoss = 0;
  let playerMoveCount = 0;

  const summary = {
    best: 0,
    excellent: 0,
    good: 0,
    inaccuracies: 0,
    mistakes: 0,
    blunders: 0,
  };

  try {
    // Analyze each position
    for (let i = 0; i < history.length; i++) {
      const move = history[i];
      const isWhiteMove = i % 2 === 0;
      const moveColor = isWhiteMove ? 'white' : 'black';

      // Only analyze player's moves for accuracy
      if (moveColor !== playerColor) {
        continue;
      }

      playerMoveCount++;

      if (onProgress) {
        onProgress(playerMoveCount, Math.ceil(history.length / 2));
      }

      const positionBefore = positions[i];
      const positionAfter = positions[i + 1];
      const sideToMoveBefore = getSideToMove(positionBefore);
      const sideToMoveAfter = getSideToMove(positionAfter);

      // Get evaluation of best line from the position before the move
      const evalBefore = await engine.evaluate(positionBefore, 20);

      // Get evaluation of the position after the played move
      const evalAfter = await engine.evaluate(positionAfter, 20);

      const evalBeforePlayer = toPlayerScore(
        evalBefore.score,
        sideToMoveBefore,
        playerColor
      );
      const evalAfterPlayer = toPlayerScore(
        evalAfter.score,
        sideToMoveAfter,
        playerColor
      );

      // Centipawn loss is the drop from best line to played move
      const cpLoss = Math.max(0, evalBeforePlayer - evalAfterPlayer);
      const quality = classifyMove(cpLoss);

      const analysis: MoveAnalysis = {
        moveNumber: Math.floor(i / 2) + 1,
        move: move.san,
        playerColor,
        evalBefore: evalBeforePlayer,
        evalAfter: evalAfterPlayer,
        bestMove: uciToSan(new Chess(positionBefore), evalBefore.bestMove),
        quality,
        cpLoss,
      };

      moveAnalyses.push(analysis);
      totalCpLoss += cpLoss;

      // Update summary
      switch (quality) {
        case 'best':
          summary.best++;
          break;
        case 'excellent':
          summary.excellent++;
          break;
        case 'good':
          summary.good++;
          break;
        case 'inaccuracy':
          summary.inaccuracies++;
          break;
        case 'mistake':
          summary.mistakes++;
          break;
        case 'blunder':
          summary.blunders++;
          break;
      }
    }
  } finally {
    engine.terminate();
  }

  // Calculate accuracy using a formula similar to chess.com
  // Accuracy = 103.1668 * exp(-0.04354 * ACPL) - 3.1668
  // Where ACPL is Average Centipawn Loss
  const acpl = playerMoveCount > 0 ? totalCpLoss / playerMoveCount : 0;
  let accuracy = 103.1668 * Math.exp(-0.04354 * acpl) - 3.1668;
  accuracy = Math.max(0, Math.min(100, accuracy)); // Clamp between 0-100

  return {
    accuracy: Math.round(accuracy * 10) / 10,
    moveAnalyses,
    summary,
    averageCpLoss: Math.round(acpl * 10) / 10,
  };
}
