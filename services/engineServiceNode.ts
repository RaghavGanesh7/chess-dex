/**
 * Node.js-compatible Stockfish engine service.
 * Uses child_process to spawn the stockfish CLI binary.
 * For browser/extension contexts, use engineService.ts instead.
 */
import { spawn } from 'child_process';
import type { ChildProcessWithoutNullStreams } from 'child_process';

export interface EngineEvaluation {
  score: number;
  bestMove: string;
}

type LineHandler = (line: string) => void;

export class EngineServiceNode {
  private process: ChildProcessWithoutNullStreams | null = null;
  private isReady = false;
  private listeners: Set<LineHandler> = new Set();
  private queue: Promise<void> = Promise.resolve();
  private buffer = '';

  async init(): Promise<void> {
    if (this.process) return;

    return new Promise((resolve, reject) => {
      // Try common stockfish binary locations
      const stockfishPaths = [
        'stockfish',
        '/usr/local/bin/stockfish',
        '/usr/bin/stockfish',
        '/opt/homebrew/bin/stockfish',
      ];

      let launched = false;
      for (const path of stockfishPaths) {
        if (launched) break;
        try {
          this.process = spawn(path, [], {
            stdio: ['pipe', 'pipe', 'pipe'],
          });
          launched = true;
        } catch {
          continue;
        }
      }

      if (!this.process) {
        reject(new Error('Could not find stockfish binary'));
        return;
      }

      this.process.stdout.on('data', (data: Buffer) => {
        this.buffer += data.toString();
        const lines = this.buffer.split('\n');
        this.buffer = lines.pop() || '';
        for (const line of lines) {
          for (const listener of this.listeners) {
            listener(line);
          }
        }
      });

      this.process.stderr.on('data', (data: Buffer) => {
        console.error('[Stockfish stderr]', data.toString());
      });

      this.process.on('error', (err) => {
        reject(err);
      });

      this.process.on('close', (code) => {
        if (code !== 0 && code !== null) {
          console.error(`[Stockfish] Process exited with code ${code}`);
        }
        this.process = null;
        this.isReady = false;
      });

      this.send('uci');

      this.waitForLine((line) => line === 'uciok')
        .then(() => {
          this.send('setoption name UCI_AnalyseMode value true');
          this.send('setoption name MultiPV value 1');
          this.send('setoption name Threads value 1');
          this.send('isready');
          return this.waitForLine((line) => line === 'readyok');
        })
        .then(() => {
          this.isReady = true;
          resolve();
        })
        .catch(reject);
    });
  }

  private send(command: string): void {
    if (!this.process) return;
    this.process.stdin.write(command + '\n');
  }

  private waitForLine(
    predicate: (line: string) => boolean,
    timeoutMs: number = 10000
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const listener: LineHandler = (line) => {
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
    if (!this.process || !this.isReady) {
      await this.init();
    }

    return this.enqueue(
      () =>
        new Promise((resolve) => {
          let bestMove = '';
          let score = 0;

          const listener: LineHandler = (line) => {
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
    if (!this.process) return;
    this.send('quit');
    this.process.kill();
    this.process = null;
    this.isReady = false;
  }
}
