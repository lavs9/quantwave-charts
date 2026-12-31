# quantwave-charts

[![npm @quantwave/charts](https://img.shields.io/npm/v/@quantwave/charts?label=%40quantwave%2Fcharts)](https://www.npmjs.com/package/@quantwave/charts)
[![npm @quantwave/wasm](https://img.shields.io/npm/v/@quantwave/wasm?label=%40quantwave%2Fwasm)](https://www.npmjs.com/package/@quantwave/wasm)
[![CI](https://github.com/lavs9/quantwave-charts/actions/workflows/ci.yml/badge.svg)](https://github.com/lavs9/quantwave-charts/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Zero-runtime-dependency TypeScript charting adapters (`@quantwave/charts`) and integration examples powered by [`quantwave`](https://github.com/lavs9/quantwave)'s WebAssembly engine (**`@quantwave/wasm`**: **201 bound streaming indicators**, **242 metadata entries**, **~218 KiB gzipped**).

```mermaid
flowchart LR
    W["@quantwave/wasm\n201 Rust/WASM indicators\n~218 KiB gzip"] -->|"Float64Array evalBatch()\nnext() / preview()"| A["@quantwave/charts\nZero-dep TS adapters\n6.7 kB packed"]
    A --> LWC["TradingView\nLightweight Charts"]
    A --> UP["uPlot\n(columnar)"]
    A --> EC["ECharts\n(multi-axis)"]
    A --> CUSTOM["Vela / WebGL / Canvas"]
```

## QuantWave Ecosystem

| Repo / Package | Role |
|---|---|
| [`quantwave`](https://github.com/lavs9/quantwave) (Rust + Python) | Pure Rust core (`Next<T>`), Polars `.ta`/`.bt`, backtester, Options India, causal ML primitives |
| [`@quantwave/wasm`](https://www.npmjs.com/package/@quantwave/wasm) (`quantwave-wasm/`) | 201 Rust/WASM indicators (`evalBatch`, `preview`, `reset`, `metadata()`) with zero Python runtime |
| **`quantwave-charts`** (this repo) | TypeScript adapters for Lightweight Charts, uPlot, and ECharts + demo + recipes + agent skill |
| [`quantwave-nn`](https://github.com/lavs9/quantwave-nn) (Python + PyTorch) | Learnable TIN/KAN/Fuzzy autograd layers, causal backbones, and `PSR`/`DSR`/`PBO` benchmarks |

## Install

```bash
npm install @quantwave/charts @quantwave/wasm
# or
pnpm add @quantwave/charts @quantwave/wasm
```

`@quantwave/wasm` is declared as an **optional `peerDependency`** (`>=0.14.1`), so `@quantwave/charts` has zero runtime dependencies and stays usable standalone if you already supply `Float64Array` series from a worker or backend.

## Workspace Layout

- **`packages/charts` (`@quantwave/charts`)** — TypeScript adapters:
  - **TradingView Lightweight Charts:** `toLineData`, `toHistogramData`, `toSuperTrendSeries`, `toBandData`, `toMarketStructureMarkers`, `toHarmonicMarkers`, `toRenkoBars`, `toKagiSeries`
  - **uPlot:** `toUPlotAlignedData`
  - **ECharts:** `toEChartsSeries`, `toEChartsOption`
  - **WASM buffer & metadata helpers:** `unpackFlatFloat64`, `parseMetadata`, `groupByPane`
- **`apps/demo` (`@quantwave/demo`)** — Live Vite 8 + Lightweight Charts v5 interactive demo running `SuperTrend`, `Ema`, `Rsi`, `Bbands`, `MarketStructure`, and `HarmonicScanner` via `@quantwave/wasm`.
- **`examples/`** — Copy-paste recipes covering Lightweight Charts (**v5** default + **v4** reference script), live `preview()`/`next()` streaming, uPlot, ECharts, Renko/Kagi, metadata-driven indicator pickers, and Web Worker offloading.
- **`docs/`** — [API Reference](docs/api.md), [Integration Recipes](docs/recipes.md), and [Performance & Comparison](docs/performance.md).
- **`skills/quantwave-charts/`** — Installable [Agent Skill](skills/quantwave-charts/SKILL.md) (+ [PITFALLS.md](skills/quantwave-charts/PITFALLS.md)) teaching coding agents the flat stride layouts, memory lifecycle, warmup traps, and bundler rules.

## Quick Start

```ts
import { SuperTrend, Ema, Rsi, metadata } from "@quantwave/wasm";
import {
  groupByPane,
  parseMetadata,
  toLineData,
  toSuperTrendSeries,
} from "@quantwave/charts";

const panes = groupByPane(parseMetadata(metadata())); // { overlay: [...], subpane: [...] }

const st = new SuperTrend(10, 3.0);
const ema = new Ema(20);
const rsi = new Rsi(14);
try {
  const stSeries = toSuperTrendSeries(times, st.evalBatch(highs, lows, closes));
  const emaLine = toLineData(times, ema.evalBatch(closes));
  const rsiLine = toLineData(times, rsi.evalBatch(closes));
} finally {
  // Always free WASM heap allocations when done (or use `using st = new SuperTrend(...)`).
  st.free();
  ema.free();
  rsi.free();
}
```

## Bundler & Runtime Compatibility

`@quantwave/wasm` ships as `wasm-pack --target bundler` (**no default `init()` export**):

| Environment | Setup |
|---|---|
| **Vite 5/6** | Add `vite-plugin-wasm`, set `build: { target: "esnext" }`, and `optimizeDeps: { exclude: ["@quantwave/wasm"] }` (see [`apps/demo/vite.config.ts`](apps/demo/vite.config.ts)). |
| **Webpack 5 / Next.js** | Enable `experiments: { asyncWebAssembly: true }`; import inside Client Components (`"use client"`) or Web Workers. |
| **esbuild** | Use a WASM loader plugin or bundle via Vite/Rollup. |
| **Raw Node.js (no bundler)** | Build `--target nodejs` from `quantwave` via `./scripts/test_wasm.sh` (or load inside Vitest/Vite). |

## Performance Snapshot (100k Bars, Apple Silicon, Node v26.12.0)

| Indicator | `@quantwave/wasm` `evalBatch` | `technicalindicators` | `trading-signals` | Speedup |
|---|---:|---:|---:|---:|
| `BBands(20, 2, 2)` | **1.21 ms** | 67.13 ms | — | **55.5×** |
| `RSI(14)` | **0.50 ms** | 10.72 ms | 14.03 ms | **21.4× / 28.1×** |
| `SMA(20)` | **0.51 ms** | 5.37 ms | 3.84 ms | **10.5× / 7.5×** |
| `EMA(20)` | **0.26 ms** | 1.93 ms | 1.92 ms | **7.4×** |
| `MACD(12, 26, 9)` | **3.00 ms** | 8.27 ms | — | **2.8×** |
| `SuperTrend(10, 3)` | **1.36 ms** | — | — | **6.4×** vs `wasm.next` (8.74 ms) |

Live `SuperTrend.preview()`: **0.18 µs/tick (~5.4M ticks/sec)**. Adapter conversion at 100k bars: LWC `toLineData` **0.60 ms**, `toSuperTrendSeries` **1.80 ms**, ECharts `toEChartsSeries` **2.19 ms**, uPlot `toUPlotAlignedData` **4.59 ms**.

→ [Full benchmarks, bundle breakdown & renderer comparison (Vela / LWC / uPlot / ECharts)](docs/performance.md)

## Development

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm dev
```

## Releases

Tagged releases (`v*`) run [`.github/workflows/release.yml`](.github/workflows/release.yml), which verifies the tag matches `packages/charts/package.json`, builds, typechecks, tests, publishes `@quantwave/charts` to npm via **OIDC Trusted Publishing with Sigstore provenance**, and creates a GitHub Release.

## License

MIT
