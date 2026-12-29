# `@quantwave/charts` API Reference

All exports from `@quantwave/charts` (`packages/charts/src/index.ts`). Zero runtime dependencies; TypeScript declarations are bundled.

## WASM Buffer & Metadata Helpers (`wasm.ts`)

### `unpackFlatFloat64(flat: Float64Array, outputCount: number): Float64Array[]`
Splits a flat row-major buffer emitted by `@quantwave/wasm`'s `evalBatch()` into one `Float64Array` per channel. Throws `RangeError` if `flat.length % outputCount !== 0`.

### `parseMetadata(rawJson: string): IndicatorMetadata[]`
Parses the JSON string returned by `@quantwave/wasm`'s `metadata()`. Throws `TypeError` if the decoded value is not an array.

### `groupByPane(entries: readonly IndicatorMetadata[], boundOnly = true): Record<"overlay" | "subpane", IndicatorMetadata[]>`
Groups indicator metadata entries into `overlay` and `subpane` buckets. When `boundOnly = true` (default), excludes entries without a `wasmClass`.

---

## TradingView Lightweight Charts Adapters (`adapters/lightweight-charts.ts`)

### `toLineData(times, values): LinePoint[]`
Converts a single output channel into `{ time, value }[]`, skipping non-finite (`NaN`/`Infinity`) warmup bars.

### `toHistogramData(times, values, upColor = "#26a69a", downColor = "#ef5350"): HistogramPoint[]`
Converts a single output channel into `{ time, value, color }[]`, coloring `>= 0` with `upColor` and `< 0` with `downColor`.

### `toSuperTrendSeries(times, flatOutput): SuperTrendSeries`
Unpacks flat `SuperTrend.evalBatch()` (`[value, direction]`, stride `2`) into `{ line, up, down, direction: Int8Array }` for regime-colored rendering.

### `toBandData(times, flatOutput): BandSeries`
Unpacks flat 3-channel band output (e.g. `Bbands.evalBatch()`, stride `3`) into `{ upper, middle, lower }`.

### `toMarketStructureMarkers(times, flatOutput, bullColor = "#26a69a", bearColor = "#ef5350"): ChartMarker[]`
Converts flat `MarketStructure.evalBatch()` rows (stride `12`) into Break-of-Structure (`BOS↑` / `BOS↓`) markers whenever `has_flip === 1`.

### `toHarmonicMarkers(times, flatPatterns, options): ChartMarker[]`
Converts variable-length `HarmonicScanner.evalBatch()` outputs (default stride `15`) into completion-bar markers using `options.kindName(code)` (pass `harmonicKindName` from `@quantwave/wasm`).

### `toRenkoBars(flatBricks): RenkoBar[]`
Unpacks flat `Renko.evalBatch()` bricks (stride `3`) into `{ index, open, close, direction }[]`.

### `toKagiSeries(flatLines): KagiLine[]`
Unpacks flat `Kagi.evalBatch()` lines (stride `4`) into `{ index, open, close, direction, thickness: "yang" | "yin" }[]`.

---

## uPlot Adapter (`adapters/uplot.ts`)

### `toUPlotAlignedData(times, seriesList): UPlotAlignedData`
Builds columnar `[timestamps, ...series]` with non-finite warmup values converted to `null` for uPlot.

---

## ECharts Adapters (`adapters/echarts.ts`)

### `toEChartsSeries(name, values, yAxisIndex = 0): EChartsLineSeries`
Converts a single channel into an ECharts line series (`showSymbol: false`, `NaN` → `null`).

### `toEChartsOption(labels, indicators): EChartsMultiPaneOption`
Routes each `{ meta, values }` automatically to `yAxisIndex: 0` (`overlay`) or `yAxisIndex: 1` (`subpane`).

---

## Core Types (`types.ts`)
- `PaneKind = "overlay" | "subpane"`
- `IndicatorMetadata`
- `LinePoint`, `HistogramPoint`, `ChartMarker`
- `RenkoBar`, `KagiLine`
- `OhlcBar`
