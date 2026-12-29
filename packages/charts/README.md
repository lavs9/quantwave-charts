# @quantwave/charts

Zero-runtime-dependency TypeScript charting adapters for [`@quantwave/wasm`](https://www.npmjs.com/package/@quantwave/wasm), supporting **TradingView Lightweight Charts**, **uPlot**, and **ECharts**.

## Install

```bash
npm install @quantwave/charts @quantwave/wasm
```

## Usage

```ts
import { SuperTrend, metadata } from "@quantwave/wasm";
import { groupByPane, parseMetadata, toSuperTrendSeries } from "@quantwave/charts";

const panes = groupByPane(parseMetadata(metadata()));
const st = new SuperTrend(10, 3.0);
try {
  const series = toSuperTrendSeries(times, st.evalBatch(highs, lows, closes));
  // series.up, series.down, series.line, series.direction
} finally {
  st.free();
}
```

With Vite, enable [`vite-plugin-wasm`](https://www.npmjs.com/package/vite-plugin-wasm) and `build: { target: "esnext" }`.

## Exports

- **Lightweight Charts:** `toLineData`, `toHistogramData`, `toSuperTrendSeries`, `toBandData`, `toMarketStructureMarkers`, `toHarmonicMarkers`, `toRenkoBars`, `toKagiSeries`
- **uPlot:** `toUPlotAlignedData`
- **ECharts:** `toEChartsSeries`, `toEChartsOption`
- **WASM helpers:** `unpackFlatFloat64`, `parseMetadata`, `groupByPane`

## License

MIT — see [quantwave-charts](https://github.com/lavs9/quantwave-charts).
