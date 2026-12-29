import {
  parseMetadata,
  toEChartsOption,
  toUPlotAlignedData,
  unpackFlatFloat64,
} from "@quantwave/charts";
import { Bbands, Ema, Macd, Rsi, metadata } from "@quantwave/wasm";

/**
 * Columnar payload ready for `new uPlot(opts, data, el)`.
 */
export function buildUPlotBollingerData(times: ArrayLike<number>, closes: Float64Array) {
  const bb = new Bbands(20, 2.0, 2.0);
  try {
    const [upper, middle, lower] = unpackFlatFloat64(bb.evalBatch(closes), Bbands.outputCount());
    return toUPlotAlignedData(times, [closes, upper!, middle!, lower!]);
  } finally {
    bb.free();
  }
}

/**
 * Multi-axis ECharts option routing overlay indicators to yAxisIndex 0
 * and subpane oscillators to yAxisIndex 1 automatically from `metadata()`.
 */
export function buildEChartsMultiPaneOption(labels: readonly string[], closes: Float64Array) {
  const entries = parseMetadata(metadata());
  const bySlug = new Map(entries.map((entry) => [entry.slug, entry]));
  const emaMeta = bySlug.get("ema");
  const rsiMeta = bySlug.get("rsi");
  const macdMeta = bySlug.get("macd");
  if (!emaMeta || !rsiMeta || !macdMeta) {
    throw new Error("Expected ema, rsi, and macd in @quantwave/wasm metadata");
  }

  const ema = new Ema(20);
  const rsi = new Rsi(14);
  const macd = new Macd(12, 26, 9);
  try {
    const emaVals = ema.evalBatch(closes);
    const rsiVals = rsi.evalBatch(closes);
    const [macdLine] = unpackFlatFloat64(macd.evalBatch(closes), Macd.outputCount());
    return toEChartsOption(labels, [
      { meta: emaMeta, values: emaVals },
      { meta: rsiMeta, values: rsiVals },
      { meta: macdMeta, values: macdLine! },
    ]);
  } finally {
    ema.free();
    rsi.free();
    macd.free();
  }
}
