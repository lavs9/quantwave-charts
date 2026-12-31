# Examples

Standalone TypeScript recipes demonstrating `@quantwave/wasm` + `@quantwave/charts`.

| Example | What it shows |
|---|---|
| [`lightweight-charts.ts`](lightweight-charts.ts) | Multi-pane **Lightweight Charts v5** (`addSeries`, `createSeriesMarkers`): candles, split `SuperTrend`, `Bbands`, `Ema`, `Rsi`, BOS, and harmonic markers |
| [`lightweight-charts-v4.ts`](lightweight-charts-v4.ts) | Legacy **Lightweight Charts v4** (`addLineSeries`, `addCandlestickSeries`, `series.setMarkers`) reference script |
| [`streaming-live.ts`](streaming-live.ts) | Historical `evalBatch()` → live intra-candle `preview()` → bar-close `next()` → `reset()` with guaranteed bit-identical state |
| [`uplot-and-echarts.ts`](uplot-and-echarts.ts) | Columnar `toUPlotAlignedData` and metadata-driven dual-axis `toEChartsOption` |
| [`renko-kagi.ts`](renko-kagi.ts) | Variable-length `Renko` bricks and `Kagi` yin/yang lines |
| [`metadata-picker.ts`](metadata-picker.ts) | Filtering and grouping all 242 metadata entries (201 WASM-bound indicators) into overlay vs subpane pickers |
| [`web-worker.ts`](web-worker.ts) | Typed Web Worker offload with zero-copy `Transferable` `Float64Array` results |

For a runnable Vite app, run `pnpm dev` from the repository root (`apps/demo`).
