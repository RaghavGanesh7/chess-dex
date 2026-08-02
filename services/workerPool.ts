export interface FenEvalTask {
  fen: string;
  depth: number;
}

export interface FenEvalResult {
  fen: string;
  score: number;
  bestMove: string;
}

class SingleWorkerInstance {
  private worker: Worker | null = null;
  private isReady = false;
  private listeners: Set<(line: string) => void> = new Set();

  async init(stockfishUrl: string): Promise<void> {
    if (this.worker) return;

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
          console.error('[ChessDex] Worker Pool instance error:', error);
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
    timeoutMs = 10000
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
        reject(new Error('[ChessDex] Worker timed out waiting for line'));
      }, timeoutMs);
    });
  }

  async evaluate(fen: string, depth = 15): Promise<{ score: number; bestMove: string }> {
    return new Promise((resolve) => {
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
    });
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

export class StockfishWorkerPool {
  private workers: SingleWorkerInstance[] = [];
  private poolSize: number;
  private isInitialized = false;

  constructor(poolSize?: number) {
    const defaultConcurrency = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency || 2) : 2;
    // Cap pool size between 2 and 4 to balance performance and memory
    this.poolSize = poolSize || Math.min(4, Math.max(2, Math.floor(defaultConcurrency / 2)));
  }

  async init(): Promise<void> {
    if (this.isInitialized) return;

    let stockfishUrl = '';
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
      stockfishUrl = chrome.runtime.getURL('stockfish/stockfish-17.1-lite-single-03e3232.js');
    } else {
      stockfishUrl = '/stockfish/stockfish-17.1-lite-single-03e3232.js';
    }

    const initPromises: Promise<void>[] = [];
    for (let i = 0; i < this.poolSize; i++) {
      const worker = new SingleWorkerInstance();
      this.workers.push(worker);
      initPromises.push(worker.init(stockfishUrl));
    }

    await Promise.all(initPromises);
    this.isInitialized = true;
    console.log(`[ChessDex] Stockfish Worker Pool initialized with ${this.poolSize} parallel workers`);
  }

  /**
   * Evaluate a batch of FEN positions in parallel across worker pool
   */
  async evaluateBatch(
    tasks: FenEvalTask[],
    onTaskComplete?: (completedCount: number, totalCount: number) => void
  ): Promise<Map<string, FenEvalResult>> {
    if (!this.isInitialized) {
      await this.init();
    }

    const resultsMap = new Map<string, FenEvalResult>();
    if (tasks.length === 0) return resultsMap;

    let nextTaskIndex = 0;
    let completedCount = 0;

    const workerTasks = this.workers.map(async (worker) => {
      while (nextTaskIndex < tasks.length) {
        const currentIndex = nextTaskIndex++;
        const task = tasks[currentIndex];

        try {
          const res = await worker.evaluate(task.fen, task.depth);
          resultsMap.set(task.fen, {
            fen: task.fen,
            score: res.score,
            bestMove: res.bestMove,
          });
        } catch (err) {
          console.error(`[ChessDex] Failed to evaluate FEN: ${task.fen}`, err);
          resultsMap.set(task.fen, {
            fen: task.fen,
            score: 0,
            bestMove: '',
          });
        }

        completedCount++;
        if (onTaskComplete) {
          onTaskComplete(completedCount, tasks.length);
        }
      }
    });

    await Promise.all(workerTasks);
    return resultsMap;
  }

  terminate(): void {
    for (const worker of this.workers) {
      worker.terminate();
    }
    this.workers = [];
    this.isInitialized = false;
  }
}
