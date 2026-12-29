import { Bbands, Rsi, SuperTrend } from "@quantwave/wasm";

export type WorkerRequest =
  | {
      id: number;
      kind: "supertrend";
      highs: Float64Array;
      lows: Float64Array;
      closes: Float64Array;
      period: number;
      multiplier: number;
    }
  | {
      id: number;
      kind: "bbands";
      closes: Float64Array;
      period: number;
      stdDev: number;
    }
  | {
      id: number;
      kind: "rsi";
      closes: Float64Array;
      period: number;
    };

export interface WorkerResponse {
  id: number;
  flat: Float64Array;
}

/**
 * Zero-copy Web Worker handler keeping the UI thread at 60 FPS for 100k+ bars.
 * Instantiate in Vite with:
 *   `new Worker(new URL("./web-worker.ts", import.meta.url), { type: "module" })`
 */
self.addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  let flat: Float64Array;

  switch (req.kind) {
    case "supertrend": {
      const ind = new SuperTrend(req.period, req.multiplier);
      try {
        flat = ind.evalBatch(req.highs, req.lows, req.closes);
      } finally {
        ind.free();
      }
      break;
    }
    case "bbands": {
      const ind = new Bbands(req.period, req.stdDev, req.stdDev);
      try {
        flat = ind.evalBatch(req.closes);
      } finally {
        ind.free();
      }
      break;
    }
    case "rsi": {
      const ind = new Rsi(req.period);
      try {
        flat = ind.evalBatch(req.closes);
      } finally {
        ind.free();
      }
      break;
    }
  }

  const msg: WorkerResponse = { id: req.id, flat };
  // Transfer the underlying ArrayBuffer instead of cloning it across threads.
  (self as unknown as Worker).postMessage(msg, [flat.buffer]);
});
