---
name: quantwave-charts
description: Browser/TypeScript charting integration with @quantwave/wasm (201 Rust/WASM indicators) and @quantwave/charts (Lightweight Charts, uPlot, ECharts adapters). Trigger when importing @quantwave/wasm or @quantwave/charts, configuring Vite/Webpack WASM builds, calling evalBatch/preview/next/reset/metadata, or rendering SuperTrend, Bbands, MACD, MarketStructure, HarmonicScanner, Renko, or Kagi.
---

# quantwave-charts

`@quantwave/wasm` runs **201 streaming Rust indicators** (`~218 KiB` gzipped) in browsers with bit-identical parity to Python/Rust `quantwave`. `@quantwave/charts` provides zero-runtime-dependency TypeScript adapters for **TradingView Lightweight Charts**, **uPlot**, and **ECharts**.

References:
- Integration patterns & bundler configs → [../../docs/recipes.md](../../docs/recipes.md)
- Complete API reference → [../../docs/api.md](../../docs/api.md)
- Detailed silent traps → [PITFALLS.md](PITFALLS.md)
- Measured benchmarks & bundle breakdown → [../../docs/performance.md](../../docs/performance.md)
- Standalone examples → [../../examples/README.md](../../examples/README.md)

## Workflow

1. **Configure bundler for `--target bundler` (NO `init()` export).**
   - Vite 5/6: `vite-plugin-wasm`, `build: { target: "esnext" }`, `optimizeDeps: { exclude: ["@quantwave/wasm"] }`.
   - Next.js / Webpack 5: `experiments: { asyncWebAssembly: true }`, client-only import (`"use client"` / Web Worker).
   *Done when:* you import `{ SuperTrend, ... } from "@quantwave/wasm"` directly without calling `await init()`.
2. **Use `evalBatch()` for history, `preview()` for ticks, `next()` on bar close.**
   Pass `Float64Array` buffers to `evalBatch()` (1 JS↔WASM crossing). Never loop `next()` over historical arrays (6.4× slower on `SuperTrend`).
   *Done when:* historical load calls `evalBatch()` once and live ticks call `preview()`.
3. **Free every WASM instance.**
   Wrap construction and evaluation in `try { ... } finally { ind.free(); }` (or `using ind = new ...` when `Symbol.dispose` is supported). Keep one instance per `(symbol, timeframe, indicator, params)` when streaming.
   *Done when:* no WASM object leaks across re-renders or parameter changes.
4. **Adapt outputs with `@quantwave/charts` helpers and respect strides.**
   Use `metadata()` + `groupByPane(parseMetadata(metadata()))` to place overlays vs subpanes automatically. Verify multi-output strides before slicing flat row-major arrays.
   *Done when:* warmup `NaN`s are skipped (Lightweight Charts) or converted to `null` (uPlot/ECharts).
5. **Sort markers ascending by `time` (Lightweight Charts v4 & v5).**
   Always `.sort((a, b) => a.time - b.time)` after merging `toMarketStructureMarkers` and `toHarmonicMarkers`. In **v5**, pass them to `createSeriesMarkers(candles, markers)` (and add series via `addSeries(LineSeries, ...)` / `addSeries(CandlestickSeries)`). In **v4**, use `candles.setMarkers(markers)` and `addLineSeries(...)`.
   *Done when:* merged markers are strictly non-decreasing in timestamp order and match the target Lightweight Charts major version.

## Flat Row-Major Stride Reference

| Indicator | `evalBatch` inputs | Stride | Layout | Adapter |
|---|---|---:|---|---|
| `SuperTrend(period, mult)` | `(highs, lows, closes)` | `2` | `[value, direction]` | `toSuperTrendSeries` |
| `Bbands(period, nbUp, nbDn)` | `(closes)` | `3` | `[upper, middle, lower]` | `toBandData` |
| `Macd(fast, slow, signal)` | `(closes)` | `3` | `[macd, signal, hist]` | `unpackFlatFloat64(flat, Macd.outputCount())` |
| `MarketStructure(strength)` | `(highs, lows)` | `12` | `[bias, hi, hiBar, lo, loBar, hasFlip, bearish, price, bar, strength, depth, idx]` | `toMarketStructureMarkers` |
| `HarmonicScanner(strength)` | `(highs, lows)` | `15` | `[kind, isBull, xBar..dPrice, score, przLow, przHigh]` (variable count) | `toHarmonicMarkers(..., { kindName: harmonicKindName })` |
| `Renko(boxSize)` | `(closes)` | `3` | `[open, close, direction]` (variable count) | `toRenkoBars` |
| `Kagi(reversal)` | `(prices)` | `4` | `[open, close, direction, thickness]` (variable count) | `toKagiSeries` |

## Common Traps

- **Calling `await init()` on `@quantwave/wasm`:** Fails — the npm package uses `wasm-pack --target bundler`, not `--target web`.
- **Passing 2 args to `Bbands`:** Signature is `new Bbands(period, nb_dev_up, nb_dev_dn)` (3 args).
- **Passing `closes` to `Ichimoku`:** Signature is `ichimoku.evalBatch(highs, lows)` (2 arrays only).
- **Passing raw `NaN` to uPlot or ECharts:** Always convert warmup `NaN`s via `toUPlotAlignedData` / `toEChartsSeries`.
- **Missing `free()` in React `useEffect` / re-render loops:** Leaks Rust linear memory quickly on parameter sliders.
- **Assuming `Renko` / `Kagi` / `HarmonicScanner` length matches `bars.length`:** They are event-driven and emit variable-length arrays.
