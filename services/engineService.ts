import stockfish from 'stockfish';

export interface EngineEvaluation {
  score: number;
  bestMove: string;
}

type StockfishLineHandler = (line: string) => void;

type StockfishInstance = {
  postMessage: (command: string) => void;
  onmessage: ((event: MessageEvent<string> | string) => void) | null;
  terminate?: () => void;
};

export class EngineService {
  private engine: StockfishInstance | null = null;
  private isReady = false;
  private listeners: Set<StockfishLineHandler> = new Set();
  private queue: Promise<void> = Promise.resolve();

  async init(): Promise<void> {
    if (this.engine) return;

    const engine = stockfish() as unknown as StockfishInstance;
    this.engine = engine;

    engine.onmessage = (event) => {
      const line = typeof event === 'string' ? event : event.data;
      for (const listener of this.listeners) {
        listener(line);
      }
    };

    this.send('uci');

    await this.waitForLine((line) => line === 'uciok');
    this.send('setoption name UCI_AnalyseMode value true');
    this.send('setoption name MultiPV value 1');
    this.send('setoption name Threads value 1');
    this.send('isready');
    await this.waitForLine((line) => line === 'readyok');

    this.isReady = true;
  }

  private send(command: string): void {
    if (!this.engine) return;
    this.engine.postMessage(command);
  }

  private waitForLine(
    predicate: (line: string) => boolean,
    timeoutMs: number = 10000
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const listener: StockfishLineHandler = (line) => {
        if (predicate(line)) {
          if (timeoutId) clearTimeout(timeoutId);
          this.listeners.delete(listener);
          resolve(line);
        }
      };

      this.listeners.add(listener);

      timeoutId = setTimeout(() => {
        this.listeners.delete(listener);
        reject(new Error('[ChessDex] Stockfish timed out waiting for response'));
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

  async evaluateFen(fen: string, depth: number = 15): Promise<EngineEvaluation> {
    if (!this.engine || !this.isReady) {
      await this.init();
    }

    return this.enqueue(
      () =>
        new Promise((resolve) => {
          let bestMove = '';
          let score = 0;

          const listener: StockfishLineHandler = (line) => {
            if (line.startsWith('info')) {
              if (line.includes('score cp')) {
                const cpMatch = line.match(/score cp (-?\d+)/);
                if (cpMatch) {
                  score = Number.parseInt(cpMatch[1], 10);
                }
              } else if (line.includes('score mate')) {
                const mateMatch = line.match(/score mate (-?\d+)/);
                if (mateMatch) {
                  const mateIn = Number.parseInt(mateMatch[1], 10);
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
    if (!this.engine) return;
    this.send('quit');
    if (typeof this.engine.terminate === 'function') {
      this.engine.terminate();
    }
    this.engine = null;
    this.isReady = false;
  }
}
