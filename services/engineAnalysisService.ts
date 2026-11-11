/* eslint-disable import-x/exports-last */
import { Chess } from "chess.js";
import { dbService, type CachedGameAnalysis } from "./dbService";

export interface MoveAnalysis {
  moveNumber: number;
  move: string;
  playerColor: "white" | "black";
  evalBefore: number;
  evalAfter: number;
  bestMove: string;
  quality: "best" | "excellent" | "good" | "inaccuracy" | "mistake" | "blunder";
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
  isCached?: boolean;
}

type PlayerColor = "white" | "black";

/** Search depth for the post-game review. */
const REVIEW_DEPTH = 12;

class StockfishEngineInstance {
  private worker: Worker | null = null;
  private isReady = false;
  private listeners: Set<(line: string) => void> = new Set();
  private queue: Promise<void> = Promise.resolve();

  async init(): Promise<void> {
    if (this.worker) return;

    let stockfishUrl = "";
    if (
      typeof chrome !== "undefined" &&
      chrome.runtime &&
      chrome.runtime.getURL
    ) {
      stockfishUrl = chrome.runtime.getURL(
        "stockfish/stockfish-17.1-lite-single-03e3232.js",
      );
    } else {
      stockfishUrl = "/stockfish/stockfish-17.1-lite-single-03e3232.js";
    }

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
          console.error("[ChessDex] Stockfish worker error:", error);
          reject(error);
        };

        this.send("uci");

        this.waitForLine((line) => line === "uciok", 10000)
          .then(() => {
            this.send("setoption name UCI_AnalyseMode value true");
            this.send("setoption name MultiPV value 1");
            this.send("setoption name Threads value 1");
            this.send("isready");

            this.waitForLine((line) => line === "readyok", 10000).then(() => {
              this.isReady = true;
              resolve();
            });
          })
          .catch((err) => reject(err));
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
    timeoutMs = 10000,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const listener = (line: string) => {
        if (predicate(line)) {
          if (timeoutId) clearTimeout(timeoutId);
          this.listeners.delete(listener);
          resolve(line);
        }
      };

      this.listeners.add(listener);

      timeoutId = setTimeout(() => {
        this.listeners.delete(listener);
        reject(new Error("[ChessDex] Engine timed out waiting for output"));
      }, timeoutMs);
    });
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async evaluateFen(
    fen: string,
    depth = 10,
  ): Promise<{ score: number; bestMove: string }> {
    if (!this.worker || !this.isReady) {
      await this.init();
    }

    return this.enqueue(async () => {
      this.send("isready");
      try {
        await this.waitForLine((line) => line === "readyok", 3000);
      } catch {
        // Continue if readyok flushes
      }

      return new Promise<{ score: number; bestMove: string }>((resolve) => {
        let bestMove = "";
        let lastScore = 0;
        let timeoutId: ReturnType<typeof setTimeout> | null = null;

        const listener = (line: string) => {
          if (line.startsWith("info")) {
            if (line.includes("score cp")) {
              const cpMatch = line.match(/score cp (-?\d+)/);
              if (cpMatch) {
                lastScore = parseInt(cpMatch[1], 10);
              }
            } else if (line.includes("score mate")) {
              const mateMatch = line.match(/score mate (-?\d+)/);
              if (mateMatch) {
                const mateIn = parseInt(mateMatch[1], 10);
                lastScore =
                  mateIn > 0 ? 10000 - mateIn * 100 : -10000 - mateIn * 100;
              }
            }

            const pvMatch = line.match(/ pv (\S+)/);
            if (pvMatch) {
              bestMove = pvMatch[1];
            }
          }

          if (line.startsWith("bestmove")) {
            if (timeoutId) clearTimeout(timeoutId);
            const moveMatch = line.match(/bestmove (\S+)/);
            if (moveMatch && moveMatch[1] !== "(none)") {
              bestMove = moveMatch[1];
            }
            this.listeners.delete(listener);
            resolve({ score: lastScore, bestMove: bestMove || "" });
          }
        };

        this.listeners.add(listener);

        // Fallback timeout in case bestmove isn't emitted within 8 seconds
        timeoutId = setTimeout(() => {
          this.listeners.delete(listener);
          resolve({ score: lastScore, bestMove: bestMove || "" });
        }, 8000);

        this.send(`position fen ${fen}`);
        this.send(`go depth ${depth}`);
      });
    });
  }

  terminate(): void {
    if (this.worker) {
      this.send("quit");
      this.worker.terminate();
      this.worker = null;
      this.isReady = false;
    }
  }
}

function getSideToMove(fen: string): PlayerColor {
  const parts = fen.split(" ");
  return parts[1] === "b" ? "black" : "white";
}

function toPlayerScore(
  score: number,
  sideToMove: PlayerColor,
  playerColor: PlayerColor,
): number {
  const whiteScore = sideToMove === "white" ? score : -score;
  return playerColor === "white" ? whiteScore : -whiteScore;
}

/**
 * Move quality classification thresholds (in centipawns)
 */
function classifyMove(cpLoss: number): MoveAnalysis["quality"] {
  if (cpLoss <= 10) return "best";
  if (cpLoss <= 25) return "excellent";
  if (cpLoss <= 50) return "good";
  if (cpLoss <= 100) return "inaccuracy";
  if (cpLoss <= 200) return "mistake";
  return "blunder";
}

/** Winning chance (0-100) for a centipawn evaluation, from the side being scored. */
export function winChance(centipawns: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * centipawns)) - 1);
}

/** Accuracy (0-100) of one move, from the evaluation before and after it. */
export function moveAccuracy(evalBefore: number, evalAfter: number): number {
  const lost = Math.max(0, winChance(evalBefore) - winChance(evalAfter));
  return Math.max(
    0,
    Math.min(100, 103.1668 * Math.exp(-0.04354 * lost) - 3.1669),
  );
}

function uciToSan(chess: Chess, uciMove: string): string {
  if (!uciMove) return "";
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

function generateGameKey(pgn: string, playerColor: string): string {
  let hash = 0;
  const str = `${pgn.trim()}_${playerColor}`;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return `game_${Math.abs(hash)}`;
}

export async function analyzeGame(
  pgn: string,
  playerColor: "white" | "black",
  onProgress?: (progress: number, total: number) => void,
  platform: "chesscom" | "lichess" = "chesscom",
): Promise<GameAnalysisResult> {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch (error) {
    console.error("[ChessDex] Failed to load PGN for analysis:", error);
    throw new Error("[ChessDex] Failed to load PGN for analysis");
  }

  const history = chess.history({ verbose: true });
  if (history.length === 0) {
    throw new Error("[ChessDex] PGN contains no moves for analysis");
  }

  const gameKey = generateGameKey(pgn, playerColor);

  // 1. Check cache (only accept valid non-empty cached game analysis with >0 accuracy)
  const cachedGame = await dbService.getGameAnalysis(gameKey);
  if (
    cachedGame &&
    cachedGame.moveAnalyses &&
    cachedGame.moveAnalyses.length > 0 &&
    cachedGame.accuracy > 0
  ) {
    if (onProgress) {
      onProgress(
        cachedGame.moveAnalyses.length,
        cachedGame.moveAnalyses.length,
      );
    }
    return {
      accuracy: cachedGame.accuracy,
      moveAnalyses: cachedGame.moveAnalyses,
      summary: cachedGame.summary,
      averageCpLoss: cachedGame.averageCpLoss,
      isCached: true,
    };
  }

  // 2. Build positions array
  const positions: string[] = [];
  chess.reset();
  positions.push(chess.fen());
  for (const move of history) {
    chess.move(move.san);
    positions.push(chess.fen());
  }

  // 3. Prepare move pairs for player
  const movePairs: { index: number; beforeFen: string; afterFen: string }[] =
    [];
  for (let i = 0; i < history.length; i++) {
    const isWhiteMove = i % 2 === 0;
    const moveColor = isWhiteMove ? "white" : "black";
    if (moveColor === playerColor) {
      movePairs.push({
        index: i,
        beforeFen: positions[i],
        afterFen: positions[i + 1],
      });
    }
  }

  if (movePairs.length === 0) {
    throw new Error("[ChessDex] No player moves found in game");
  }

  // 4. Run one Stockfish instance over the finished game
  const engine = new StockfishEngineInstance();
  await engine.init();

  const moveAnalyses: MoveAnalysis[] = [];
  let totalCpLoss = 0;
  const summary = {
    best: 0,
    excellent: 0,
    good: 0,
    inaccuracies: 0,
    mistakes: 0,
    blunders: 0,
  };

  try {
    for (let k = 0; k < movePairs.length; k++) {
      const pair = movePairs[k];
      if (onProgress) {
        onProgress(k + 1, movePairs.length);
      }

      // Check cached FENs or evaluate
      let evalBeforeObj = await dbService.getFenEval(pair.beforeFen);
      if (!evalBeforeObj) {
        const res = await engine.evaluateFen(pair.beforeFen, REVIEW_DEPTH);
        evalBeforeObj = {
          fen: pair.beforeFen,
          depth: REVIEW_DEPTH,
          score: res.score,
          bestMove: res.bestMove,
          timestamp: Date.now(),
        };
        void dbService.setFenEval(evalBeforeObj);
      }

      let evalAfterObj = await dbService.getFenEval(pair.afterFen);
      if (!evalAfterObj) {
        const res = await engine.evaluateFen(pair.afterFen, REVIEW_DEPTH);
        evalAfterObj = {
          fen: pair.afterFen,
          depth: REVIEW_DEPTH,
          score: res.score,
          bestMove: res.bestMove,
          timestamp: Date.now(),
        };
        void dbService.setFenEval(evalAfterObj);
      }

      const move = history[pair.index];
      const sideToMoveBefore = getSideToMove(pair.beforeFen);
      const sideToMoveAfter = getSideToMove(pair.afterFen);

      const rawEvalBeforePlayer = toPlayerScore(
        evalBeforeObj.score,
        sideToMoveBefore,
        playerColor,
      );
      const rawEvalAfterPlayer = toPlayerScore(
        evalAfterObj.score,
        sideToMoveAfter,
        playerColor,
      );

      // Clamp evaluations to [-1000, +1000] centipawns
      const clampedBefore = Math.max(
        -1000,
        Math.min(1000, rawEvalBeforePlayer),
      );
      const clampedAfter = Math.max(-1000, Math.min(1000, rawEvalAfterPlayer));

      // Calculate centipawn loss capped at max 350 cp per move
      const rawCpLoss = Math.max(0, clampedBefore - clampedAfter);
      const cpLoss = Math.min(350, rawCpLoss);

      const quality = classifyMove(cpLoss);

      const analysis: MoveAnalysis = {
        moveNumber: Math.floor(pair.index / 2) + 1,
        move: move.san,
        playerColor,
        evalBefore: clampedBefore,
        evalAfter: clampedAfter,
        bestMove: uciToSan(new Chess(pair.beforeFen), evalBeforeObj.bestMove),
        quality,
        cpLoss,
      };

      moveAnalyses.push(analysis);
      totalCpLoss += cpLoss;

      switch (quality) {
        case "best":
          summary.best++;
          break;
        case "excellent":
          summary.excellent++;
          break;
        case "good":
          summary.good++;
          break;
        case "inaccuracy":
          summary.inaccuracies++;
          break;
        case "mistake":
          summary.mistakes++;
          break;
        case "blunder":
          summary.blunders++;
          break;
      }
    }
  } finally {
    engine.terminate();
  }

  // Accuracy as Lichess publishes it: each move is scored by how much winning chance it gave up,
  // and the game's accuracy is the average of those scores.
  const acpl = movePairs.length > 0 ? totalCpLoss / movePairs.length : 0;
  const accuracy =
    moveAnalyses.length > 0
      ? moveAnalyses.reduce(
          (sum, move) => sum + moveAccuracy(move.evalBefore, move.evalAfter),
          0,
        ) / moveAnalyses.length
      : 0;

  const result: GameAnalysisResult = {
    accuracy: Math.round(accuracy * 10) / 10,
    moveAnalyses,
    summary,
    averageCpLoss: Math.round(acpl * 10) / 10,
    isCached: false,
  };

  // Cache final game analysis result only if valid
  if (result.accuracy > 0) {
    const cacheData: CachedGameAnalysis = {
      gameId: gameKey,
      platform,
      playerColor,
      accuracy: result.accuracy,
      averageCpLoss: result.averageCpLoss,
      summary: result.summary,
      moveAnalyses: result.moveAnalyses,
      timestamp: Date.now(),
    };
    void dbService.setGameAnalysis(cacheData);
  }

  return result;
}
