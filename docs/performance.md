# Performance & Library Comparison

All timings below were measured locally on Apple Silicon (Node `v26.12.0`, median over repeated runs, **100,000 bars**) comparing `@quantwave/wasm@0.14.1` and `@quantwave/charts@0.1.0` against pure-JS technical analysis packages.

## 1. Indicator Throughput (100,000 Bars, Median ms)

| Indicator | `@quantwave/wasm` `evalBatch` | `wasm.next` loop | Hand-written JS | `technicalindicators` | `trading-signals` | Speedup (`evalBatch` vs JS TA libs) |
|---|---:|---:|---:|---:|---:|---|
| `BBands(20, 2, 2)` | **1.21 ms** | — | — | 67.13 ms | — | **55.5×** vs `technicalindicators` |
| `RSI(14)` | **0.50 ms** | — | 0.55 ms | 10.72 ms | 14.03 ms | **21.4×** / **28.1×** |
| `SMA(20)` | **0.51 ms** | 0.95 ms | 0.18 ms | 5.37 ms | 3.84 ms | **10.5×** / **7.5×** |
| `EMA(20)` | **0.26 ms** | — | 0.19 ms | 1.93 ms | 1.92 ms | **7.4×** / **7.4×** |
| `MACD(12, 26, 9)` | **3.00 ms** | — | — | 8.27 ms | — | **2.8×** vs `technicalindicators` |
| `SuperTrend(10, 3)` | **1.36 ms** | 8.74 ms | — | — | — | **6.4×** faster from batching |
| `HarmonicScanner(2)` | **3.64 ms** | — | — | — | — | Unique Rust/WASM capability |

### Key takeaways
- **Why `evalBatch()` matters:** Crossing the JS↔WASM boundary once per 100k bars instead of 100k times gives a **6.4×** speedup on `SuperTrend` and **~2×** on `SMA`.
- **Where V8 wins:** For trivial single-loop math (`SMA`, `EMA`), hand-written JS has zero WASM copy/boundary overhead (`0.18–0.19 ms`). `@quantwave/wasm` wins decisively when you need **bit-identical parity with Python/Rust backtests**, **multi-output/stateful indicators** (`BBands`, `RSI`, `MACD`, `SuperTrend`, Ehlers DSP, `MarketStructure`, `HarmonicScanner`), or **zero-drift live `preview()`** streaming.
- **Live streaming tick latency:** `SuperTrend.preview()` ran at **0.18 µs/tick (~5.4M ticks/sec)** without mutating state.

## 2. `@quantwave/charts` Adapter Cost (100,000 Bars, Median ms)

| Adapter | Output | Median time |
|---|---|---:|
| `toLineData(times, values)` | Lightweight Charts `LinePoint[]` | **0.60 ms** |
| `toSuperTrendSeries(times, flat)` | Split `up` / `down` / `line` + `direction: Int8Array` | **1.80 ms** |
| `toEChartsSeries(name, values)` | ECharts `data: (number \| null)[]` | **2.19 ms** |
| `toUPlotAlignedData(times, seriesList)` | uPlot columnar `AlignedData` | **4.59 ms** |

## 3. Bundle Size Breakdown

| Artifact | Raw | Gzip | Notes |
|---|---:|---:|---|
| `@quantwave/wasm` (`quantwave_wasm_bg.wasm`) | 1,109,893 B | **222,969 B (~218 KiB)** | 201 indicators + 242 metadata entries; `nalgebra`, `statrs`, `chrono` stripped via `default-features = false` (budget: 512 KiB) |
| `@quantwave/charts` | 28.4 kB unpacked | **6.7 kB packed** | Zero runtime dependencies |
| `apps/demo` JS bundle (`index.js`, incl. Lightweight Charts 4.2.3) | 191.66 kB | **56.41 kB** | Built with Vite 6 + `vite-plugin-wasm` |

## 4. How This Compares to Charting Libraries

`@quantwave/wasm` + `@quantwave/charts` is **not a replacement renderer** — it is the **compute + adapter layer** that feeds renderers:

| Library | Primary layer | How QuantWave complements it |
|---|---|---|
| **TradingView Lightweight Charts** | Canvas renderer (no built-in TA indicators) | First-class adapters for lines, histograms, split `SuperTrend`, bands, and `BOS`/harmonic markers |
| **Vela (LuxAlgo)** | WebGL2 renderer + optional JS/Worker PineTS scripting | Supply 201 compiled Rust/WASM indicators with Python/Rust backtest parity instead of re-implementing math in JS |
| **uPlot** | Ultra-fast columnar canvas renderer | `toUPlotAlignedData` maps `Float64Array` outputs and `NaN` warmup values straight to uPlot `AlignedData` |
| **ECharts** | Feature-rich dashboard / multi-axis charting | `toEChartsOption` auto-routes overlays vs oscillators using `@quantwave/wasm` `metadata()` |

## 5. Reproducing

To re-run a quick local timing check with Vite/Node against `@quantwave/wasm` and `@quantwave/charts`, build `quantwave-wasm` for Node (`./scripts/test_wasm.sh` in [`quantwave`](https://github.com/lavs9/quantwave)) and compare `evalBatch()` against `next()` loops using `performance.now()` after a few warmup iterations.
