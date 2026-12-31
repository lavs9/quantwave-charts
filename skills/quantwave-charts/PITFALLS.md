# `@quantwave/charts` & `@quantwave/wasm` Pitfalls

Detailed silent traps beyond the quick checklist in [SKILL.md](SKILL.md).

## 1. Calling `await init()` Fails on `@quantwave/wasm`
The npm package is compiled with `wasm-pack --target bundler`. There is **no** default `init()` export.
- **Fix:** import classes directly (`import { SuperTrend } from "@quantwave/wasm"`) and enable `vite-plugin-wasm` + `build: { target: "esnext" }` in Vite (or `experiments: { asyncWebAssembly: true }` in Webpack/Next.js).

## 2. Memory Leaks in React / Parameter Sliders
Rust structs allocated by `new SuperTrend(...)` live on the WASM linear memory heap and are **not** reliably garbage-collected immediately by JS.
- **Fix:** wrap one-shot batch computations in `try { ... } finally { ind.free(); }`, and clean up persistent streaming instances in React `useEffect` return callbacks or `beforeunload`.

## 3. Mixing Historical `evalBatch()` with a Fresh `next()` Instance
If you run `evalBatch()` on instance `A`, then construct a new instance `B` for live ticks, `B` starts cold and silently disagrees with history.
- **Fix:** keep the **same** instance that executed `evalBatch()` for subsequent `preview()` and `next()` calls (see [`apps/demo/src/main.ts`](../../apps/demo/src/main.ts)).

## 4. Unsorted Markers & v4 vs v5 API in Lightweight Charts
Merging `toMarketStructureMarkers()` and `toHarmonicMarkers()` produces out-of-order timestamps.
- **Fix:** always `.sort((a, b) => a.time - b.time)` before calling `createSeriesMarkers(candles, markers)` (v5) or `candles.setMarkers(markers)` (v4).
- **v5 vs v4:** `@quantwave/charts` adapters return plain objects compatible with both majors. Use [`examples/lightweight-charts.ts`](../../examples/lightweight-charts.ts) for v5 (`addSeries(LineSeries, ...)`) and [`examples/lightweight-charts-v4.ts`](../../examples/lightweight-charts-v4.ts) for v4 (`addLineSeries(...)`).

## 5. Multi-Input / Multi-Arg Surprises
- `Bbands`: `new Bbands(period, nb_dev_up, nb_dev_dn)` (**3 args**, not 2).
- `WaveTrend`: `new WaveTrend(n1, n2, n3)` (**3 args**).
- `Ichimoku`: `ichimoku.evalBatch(highs, lows)` (**2 arrays only**, no `closes`).
- `MarketStructure` & `HarmonicScanner`: `(highs, lows)` only.
- `Renko` & `Kagi`: single array `(closes)` / `(prices)`, and emit **variable-length** output buffers.

## 6. Mismatched `Float64Array` Lengths
`evalBatch()` throws immediately if input arrays differ in length (e.g. `highs.length !== closes.length`). Slice all OHLC arrays to the same `n` before calling.

## 7. `NaN` vs `null` Across Renderers
- Lightweight Charts rejects `NaN` — use `toLineData` / `toHistogramData` / `toSuperTrendSeries` / `toBandData` (drops non-finite points).
- uPlot and ECharts expect `null` gaps — use `toUPlotAlignedData` / `toEChartsSeries` / `toEChartsOption`.
