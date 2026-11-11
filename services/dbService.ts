export interface CachedFenEval {
  fen: string;
  depth: number;
  score: number;
  bestMove: string;
  timestamp: number;
}

export interface CachedGameAnalysis {
  gameId: string;
  platform: "chesscom" | "lichess";
  playerColor: "white" | "black";
  accuracy: number;
  averageCpLoss: number;
  summary: {
    best: number;
    excellent: number;
    good: number;
    inaccuracies: number;
    mistakes: number;
    blunders: number;
  };
  moveAnalyses: Array<{
    moveNumber: number;
    move: string;
    playerColor: "white" | "black";
    evalBefore: number;
    evalAfter: number;
    bestMove: string;
    quality:
      | "best"
      | "excellent"
      | "good"
      | "inaccuracy"
      | "mistake"
      | "blunder";
    cpLoss: number;
  }>;
  timestamp: number;
}

const DB_NAME = "ChessDexDB";
const DB_VERSION = 6; // Bumped when cached evaluations must be discarded (6: review depth and accuracy changed)
const STORE_FEN_EVALS = "fen_evaluations";
const STORE_GAME_ANALYSES = "game_analyses";

class DBService {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(
          new Error(
            "[ChessDex] IndexedDB is not supported in this environment",
          ),
        );
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        if (db.objectStoreNames.contains(STORE_FEN_EVALS)) {
          db.deleteObjectStore(STORE_FEN_EVALS);
        }
        db.createObjectStore(STORE_FEN_EVALS, { keyPath: "fen" });

        if (db.objectStoreNames.contains(STORE_GAME_ANALYSES)) {
          db.deleteObjectStore(STORE_GAME_ANALYSES);
        }
        db.createObjectStore(STORE_GAME_ANALYSES, { keyPath: "gameId" });
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        console.error("[ChessDex] IndexedDB failed to open:", request.error);
        reject(request.error);
      };
    });

    return this.dbPromise;
  }

  async getFenEval(fen: string): Promise<CachedFenEval | null> {
    try {
      const db = await this.getDB();
      return new Promise((resolve) => {
        const transaction = db.transaction(STORE_FEN_EVALS, "readonly");
        const store = transaction.objectStore(STORE_FEN_EVALS);
        const request = store.get(fen);

        request.onsuccess = () => {
          resolve((request.result as CachedFenEval) || null);
        };

        request.onerror = () => {
          resolve(null);
        };
      });
    } catch {
      return null;
    }
  }

  async setFenEval(evalData: CachedFenEval): Promise<void> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_FEN_EVALS, "readwrite");
        const store = transaction.objectStore(STORE_FEN_EVALS);
        const request = store.put(evalData);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.warn("[ChessDex] Failed to save FEN eval to cache:", error);
    }
  }

  async getGameAnalysis(gameId: string): Promise<CachedGameAnalysis | null> {
    try {
      const db = await this.getDB();
      return new Promise((resolve) => {
        const transaction = db.transaction(STORE_GAME_ANALYSES, "readonly");
        const store = transaction.objectStore(STORE_GAME_ANALYSES);
        const request = store.get(gameId);

        request.onsuccess = () => {
          const res = request.result as CachedGameAnalysis;
          if (
            res &&
            res.moveAnalyses &&
            res.moveAnalyses.length > 0 &&
            res.accuracy > 0
          ) {
            resolve(res);
          } else {
            resolve(null);
          }
        };

        request.onerror = () => {
          resolve(null);
        };
      });
    } catch {
      return null;
    }
  }

  async setGameAnalysis(analysisData: CachedGameAnalysis): Promise<void> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_GAME_ANALYSES, "readwrite");
        const store = transaction.objectStore(STORE_GAME_ANALYSES);
        const request = store.put(analysisData);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.warn("[ChessDex] Failed to save game analysis to cache:", error);
    }
  }

  async clearCache(): Promise<void> {
    try {
      const db = await this.getDB();
      const tx1 = db.transaction(STORE_FEN_EVALS, "readwrite");
      tx1.objectStore(STORE_FEN_EVALS).clear();
      const tx2 = db.transaction(STORE_GAME_ANALYSES, "readwrite");
      tx2.objectStore(STORE_GAME_ANALYSES).clear();
    } catch (err) {
      console.warn("[ChessDex] Failed to clear cache:", err);
    }
  }
}

export const dbService = new DBService();
