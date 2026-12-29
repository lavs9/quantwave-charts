# quantwave-charts

Charting library adapters (`@quantwave/charts`) and an interactive demo powered by [`quantwave`](https://github.com/lavs9/quantwave)'s WebAssembly engine (`@quantwave/wasm`).

Keeping charting UI, Vite, and chart-library dependencies in this separate pnpm workspace keeps the core Rust/Python `quantwave` repository lean.

## Workspace Layout

- **`packages/charts` (`@quantwave/charts`)**: Zero-runtime-dependency TypeScript adapters for:
  - **TradingView Lightweight Charts** (`toLineData`, `toHistogramData`, `toSuperTrendSeries`, `toBandData`, `toMarketStructureMarkers`, `toHarmonicMarkers`, `toRenkoBars`, `toKagiSeries`)
  - **uPlot** (`toUPlotAlignedData`)
  - **ECharts** (`toEChartsSeries`, `toEChartsOption`)
  - **WASM buffer & metadata helpers** (`unpackFlatFloat64`, `parseMetadata`, `groupByPane`)
- **`apps/demo` (`@quantwave/demo`)**: Minimal Vite + Lightweight Charts interactive demo.

## Quick Start

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm dev
```

## Using with `@quantwave/wasm`

`@quantwave/wasm` is published on npm (built with `wasm-pack --target bundler`). Pass `evalBatch()` `Float64Array` outputs directly into the adapters:

```ts
import { SuperTrend, metadata } from "@quantwave/wasm";
import { groupByPane, parseMetadata, toSuperTrendSeries } from "@quantwave/charts";

const panes = groupByPane(parseMetadata(metadata()));
const st = new SuperTrend(10, 3.0);
try {
  const series = toSuperTrendSeries(times, st.evalBatch(highs, lows, closes));
} finally {
  st.free();
}
```

With Vite, enable [`vite-plugin-wasm`](https://www.npmjs.com/package/vite-plugin-wasm) and `build: { target: "esnext" }` (see `apps/demo/vite.config.ts`).

## Releases

Tagged releases (`v*`) run [`.github/workflows/release.yml`](.github/workflows/release.yml), which builds, typechecks, tests, and publishes `@quantwave/charts` to npm via OIDC Trusted Publishing with provenance, then creates a GitHub Release.

## License

MIT
