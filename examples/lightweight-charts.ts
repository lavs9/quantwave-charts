import {
  toBandData,
  toHarmonicMarkers,
  toLineData,
  toMarketStructureMarkers,
  toSuperTrendSeries,
  type OhlcBar,
} from "@quantwave/charts";
import {
  Bbands,
  Ema,
  HarmonicScanner,
  MarketStructure,
  Rsi,
  SuperTrend,
  harmonicKindName,
} from "@quantwave/wasm";
import {
  CandlestickSeries,
  createChart,
  createSeriesMarkers,
  LineSeries,
  LineStyle,
  type SeriesMarker,
  type Time,
} from "lightweight-charts";

/**
 * TradingView Lightweight Charts v5 example (uses `addSeries` and `createSeriesMarkers`).
 * For Lightweight Charts v4, see `./lightweight-charts-v4.ts`.
 */
export function mountMultiPaneChart(
  mainEl: HTMLElement,
  subEl: HTMLElement,
  bars: readonly OhlcBar[],
): () => void {
  const times = bars.map((b) => b.time);
  const highs = Float64Array.from(bars, (b) => b.high);
  const lows = Float64Array.from(bars, (b) => b.low);
  const closes = Float64Array.from(bars, (b) => b.close);

  const st = new SuperTrend(10, 3.0);
  const bb = new Bbands(20, 2.0, 2.0);
  const ema = new Ema(20);
  const rsi = new Rsi(14);
  const ms = new MarketStructure(3);
  const scanner = new HarmonicScanner(2);

  let stFlat: Float64Array;
  let bbFlat: Float64Array;
  let emaFlat: Float64Array;
  let rsiFlat: Float64Array;
  let msFlat: Float64Array;
  let harmFlat: Float64Array;

  try {
    stFlat = st.evalBatch(highs, lows, closes);
    bbFlat = bb.evalBatch(closes);
    emaFlat = ema.evalBatch(closes);
    rsiFlat = rsi.evalBatch(closes);
    msFlat = ms.evalBatch(highs, lows);
    harmFlat = scanner.evalBatch(highs, lows);
  } finally {
    st.free();
    bb.free();
    ema.free();
    rsi.free();
    ms.free();
    scanner.free();
  }

  const mainChart = createChart(mainEl);
  const candles = mainChart.addSeries(CandlestickSeries);
  candles.setData(bars.map((b) => ({ ...b, time: b.time as Time })));

  // Lightweight Charts requires markers sorted strictly ascending by time.
  const markers: SeriesMarker<Time>[] = [
    ...toMarketStructureMarkers(times, msFlat),
    ...toHarmonicMarkers(times, harmFlat, { kindName: harmonicKindName }),
  ]
    .sort((a, b) => a.time - b.time)
    .map((m) => ({ ...m, time: m.time as Time }));
  createSeriesMarkers(candles, markers);

  const stSeries = toSuperTrendSeries(times, stFlat);
  mainChart
    .addSeries(LineSeries, { color: "#22c55e", lineWidth: 2, priceLineVisible: false })
    .setData(stSeries.up.map((p) => ({ time: p.time as Time, value: p.value })));
  mainChart
    .addSeries(LineSeries, { color: "#ef4444", lineWidth: 2, priceLineVisible: false })
    .setData(stSeries.down.map((p) => ({ time: p.time as Time, value: p.value })));

  const bands = toBandData(times, bbFlat);
  mainChart
    .addSeries(LineSeries, {
      color: "rgba(148,163,184,0.45)",
      lineWidth: 1,
      priceLineVisible: false,
    })
    .setData(bands.upper.map((p) => ({ time: p.time as Time, value: p.value })));
  mainChart
    .addSeries(LineSeries, {
      color: "rgba(148,163,184,0.45)",
      lineWidth: 1,
      priceLineVisible: false,
    })
    .setData(bands.lower.map((p) => ({ time: p.time as Time, value: p.value })));

  mainChart
    .addSeries(LineSeries, { color: "#38bdf8", lineWidth: 2, priceLineVisible: false })
    .setData(toLineData(times, emaFlat).map((p) => ({ time: p.time as Time, value: p.value })));
  mainChart.timeScale().fitContent();

  const subChart = createChart(subEl);
  const rsiSeries = subChart.addSeries(LineSeries, { color: "#a78bfa", lineWidth: 2 });
  rsiSeries.setData(toLineData(times, rsiFlat).map((p) => ({ time: p.time as Time, value: p.value })));
  rsiSeries.createPriceLine({ price: 70, color: "#ef5350", lineWidth: 1, lineStyle: LineStyle.Dashed });
  rsiSeries.createPriceLine({ price: 30, color: "#26a69a", lineWidth: 1, lineStyle: LineStyle.Dashed });
  subChart.timeScale().fitContent();

  return () => {
    mainChart.remove();
    subChart.remove();
  };
}
