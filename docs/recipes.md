# Integration Recipes & Patterns

Copy-paste patterns for wiring `@quantwave/wasm` and `@quantwave/charts` into real web charting applications.

## 1. Execution Modes: `evalBatch()` vs `next()` vs `preview()`

| Mode | When to use | Mutates state? | JS↔WASM calls for 100k bars |
|---|---|---|---:|
| `evalBatch(...Float64Array)` | Historical load, timeframe switch, parameter slider re-run | **Yes** (advances to last bar) | **1** |
| `next(...)` | Candle **closed** on WebSocket stream | **Yes** | 100k (avoid for history) |
| `preview(...)` | Live **intra-candle** tick before bar close | **No** (evaluates via `Clone`) | 1 per tick |
| `reset()` | Re-run from scratch with the same constructor args | Resets to initial state | 1 |

Rule of thumb: **always call `evalBatch()` once for history, then `preview()` on every live tick, and `next()` only when the bar closes.** Because `evalBatch()` advances the exact same Rust `Next<T>` state machine as `next()`, the transition from historical to live is bit-identical.

## 2. Memory Lifecycle (`free()` vs `Symbol.dispose`)

Every WASM class allocates Rust state on the WASM linear memory heap. Free instances explicitly:

```ts
// Works everywhere (ES2022+)
const st = new SuperTrend(10, 3.0);
try {
  const flat = st.evalBatch(highs, lows, closes);
  // ...
} finally {
  st.free();
}

// TypeScript 5.2+ Explicit Resource Management (when runtime supports Symbol.dispose)
using ema = new Ema(20);
const vals = ema.evalBatch(closes);
```

Keep one instance **per `(symbol, timeframe, indicator, params)`** when streaming live bars.

## 3. TradingView Lightweight Charts (v5 & v4 Multi-Pane + Markers)

`@quantwave/charts` adapters emit plain `{ time, value }` / marker objects compatible with **both** Lightweight Charts **v4 and v5**:
- **v5 (default in `apps/demo`):** [`examples/lightweight-charts.ts`](../examples/lightweight-charts.ts) — uses `addSeries(CandlestickSeries)` / `addSeries(LineSeries, ...)` and `createSeriesMarkers(candles, markers)`.
- **v4 (legacy reference):** [`examples/lightweight-charts-v4.ts`](../examples/lightweight-charts-v4.ts) — uses `addCandlestickSeries()` / `addLineSeries(...)` and `candles.setMarkers(markers)`.

Key rules:

- **Warmup values:** `@quantwave/wasm` emits `NaN` for warmup bars; `toLineData`, `toHistogramData`, `toSuperTrendSeries`, and `toBandData` automatically drop non-finite points so Lightweight Charts never throws.
- **Regime-colored lines (`SuperTrend`):** Plot `stSeries.up` and `stSeries.down` as two separate `LineSeries` so uptrend and downtrend segments render green/red cleanly.
- **Markers MUST be sorted ascending by `time`:** When merging `toMarketStructureMarkers` and `toHarmonicMarkers`, always call `.sort((a, b) => a.time - b.time)` before passing them to `createSeriesMarkers` (v5) or `setMarkers` (v4).
- **Single-channel unpacking:** For `Macd` (`outputCount = 3`: `[macd, signal, hist]`), call `const [macd, signal, hist] = unpackFlatFloat64(flat, Macd.outputCount())`.

## 4. uPlot (High-Density Columnar Charts)

uPlot expects `[timestamps, series0, series1, ...]` with `null` (not `NaN`) for missing warmup samples:

```ts
import { Bbands } from "@quantwave/wasm";
import { toUPlotAlignedData, unpackFlatFloat64 } from "@quantwave/charts";

const bb = new Bbands(20, 2.0, 2.0);
try {
  const [upper, middle, lower] = unpackFlatFloat64(bb.evalBatch(closes), Bbands.outputCount());
  const aligned = toUPlotAlignedData(times, [closes, upper!, middle!, lower!]);
  // Pass `aligned` straight to `new uPlot(opts, aligned, container)`.
} finally {
  bb.free();
}
```

See [`examples/uplot-and-echarts.ts`](../examples/uplot-and-echarts.ts).

## 5. ECharts (Automatic Overlay vs Subpane Routing)

Use `@quantwave/wasm`'s `metadata()` to automatically route overlays to `yAxisIndex: 0` and oscillators to `yAxisIndex: 1`:

```ts
import { Ema, Rsi, metadata } from "@quantwave/wasm";
import { parseMetadata, toEChartsOption } from "@quantwave/charts";

const entries = parseMetadata(metadata());
const emaMeta = entries.find((m) => m.slug === "ema")!;
const rsiMeta = entries.find((m) => m.slug === "rsi")!;

const ema = new Ema(20);
const rsi = new Rsi(14);
try {
  const option = toEChartsOption(labels, [
    { meta: emaMeta, values: ema.evalBatch(closes) },
    { meta: rsiMeta, values: rsi.evalBatch(closes) },
  ]);
  // Pass `option` (merged with tooltip/grid/dataZoom) to `chart.setOption(...)`.
} finally {
  ema.free();
  rsi.free();
}
```

## 6. Non-Time-Based Charts (`Renko` & `Kagi`)

`Renko` and `Kagi` emit **variable-length** arrays (0, 1, or more bricks/lines per bar):

```ts
import { Kagi, Renko } from "@quantwave/wasm";
import { toKagiSeries, toRenkoBars } from "@quantwave/charts";

const renko = new Renko(1.5);
const kagi = new Kagi(2.0);
try {
  const bricks = toRenkoBars(renko.evalBatch(closes)); // { index, open, close, direction }[]
  const lines = toKagiSeries(kagi.evalBatch(closes));  // { index, open, close, direction, thickness }[]
} finally {
  renko.free();
  kagi.free();
}
```

See [`examples/renko-kagi.ts`](../examples/renko-kagi.ts).

## 7. Web Worker Offload (100k+ Bars at 60 FPS)

Move `@quantwave/wasm` computation into a dedicated module Worker and transfer `Float64Array` buffers with zero-copy transferables (`[buf.buffer]`):

```ts
// worker.ts — see examples/web-worker.ts for full typed protocol
self.postMessage({ id, flat }, { transfer: [flat.buffer] });
```

## 8. Bundler & Framework Compatibility

### Vite 5 / 6 / 8
```ts
// vite.config.ts
import { defineConfig } from "vite";
import wasm from "vite-plugin-wasm";

export default defineConfig({
  plugins: [wasm()],
  build: { target: "esnext" },
  optimizeDeps: { exclude: ["@quantwave/wasm"] },
});
```

### Next.js (App Router) / Webpack 5
```js
// next.config.mjs
export default {
  webpack(config) {
    config.experiments = { ...config.experiments, asyncWebAssembly: true };
    return config;
  },
};
```
Import `@quantwave/wasm` only inside `"use client"` components or Web Workers (or dynamically `await import("@quantwave/wasm")` in `useEffect`).

### Vela / Custom WebGL / Canvas Renderers
Renderers like **Vela** (LuxAlgo WebGL2), **Lightweight Charts**, **uPlot**, and **ECharts** handle GPU/canvas drawing. Compute indicator channels once in `@quantwave/wasm` (`Float64Array` — zero GC pressure), optionally unpack via `unpackFlatFloat64()`, and upload directly to your renderer's vertex buffers or series API.
