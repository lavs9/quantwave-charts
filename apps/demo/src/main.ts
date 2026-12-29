import {
  groupByPane,
  parseMetadata,
  toHarmonicMarkers,
  toLineData,
  toMarketStructureMarkers,
  toSuperTrendSeries,
  type OhlcBar,
} from "@quantwave/charts";
import {
  Ema,
  HarmonicScanner,
  MarketStructure,
  Rsi,
  SuperTrend,
  harmonicKindName,
  indicatorCount,
  metadata,
} from "@quantwave/wasm";
import { createChart, LineStyle, type SeriesMarker, type Time } from "lightweight-charts";

function generateBars(count: number): OhlcBar[] {
  const start = 1_735_689_600;
  let price = 100;
  const bars: OhlcBar[] = [];
  for (let i = 0; i < count; i++) {
    const wave =
      Math.sin(i * 0.22) * 1.6 + Math.cos(i * 0.09) * 1.1 + Math.sin(i * 0.03) * 0.9;
    const open = price;
    const close = Math.max(20, price + wave * 0.65);
    const high = Math.max(open, close) + 0.6 + (i % 3) * 0.2;
    const low = Math.min(open, close) - 0.6 - (i % 4) * 0.15;
    bars.push({ time: start + i * 3600, open, high, low, close });
    price = close;
  }
  return bars;
}

const bars = generateBars(240);
const times = bars.map((b) => b.time);
const highs = Float64Array.from(bars, (b) => b.high);
const lows = Float64Array.from(bars, (b) => b.low);
const closes = Float64Array.from(bars, (b) => b.close);

const st = new SuperTrend(10, 3.0);
const ema = new Ema(20);
const rsi = new Rsi(14);
const ms = new MarketStructure(3);
const scanner = new HarmonicScanner(2);

let stFlat: Float64Array;
let emaFlat: Float64Array;
let rsiFlat: Float64Array;
let msFlat: Float64Array;
let harmFlat: Float64Array;

try {
  stFlat = st.evalBatch(highs, lows, closes);
  emaFlat = ema.evalBatch(closes);
  rsiFlat = rsi.evalBatch(closes);
  msFlat = ms.evalBatch(highs, lows);
  harmFlat = scanner.evalBatch(highs, lows);
} finally {
  st.free();
  ema.free();
  rsi.free();
  ms.free();
  scanner.free();
}

const panes = groupByPane(parseMetadata(metadata()));
const stSeries = toSuperTrendSeries(times, stFlat);
const emaPoints = toLineData(times, emaFlat);
const rsiPoints = toLineData(times, rsiFlat);
const markers = [
  ...toMarketStructureMarkers(times, msFlat),
  ...toHarmonicMarkers(times, harmFlat, { kindName: harmonicKindName }),
].sort((a, b) => a.time - b.time);

const statusEl = document.getElementById("status");
if (statusEl) {
  statusEl.textContent = `@quantwave/wasm: ${indicatorCount()} indicators (${panes.overlay.length} overlay / ${panes.subpane.length} subpane) • ${markers.length} BOS/harmonic markers`;
}

const chartEl = document.getElementById("chart");
const subEl = document.getElementById("subpane");
if (!chartEl || !subEl) {
  throw new Error("Missing chart container elements");
}

const mainChart = createChart(chartEl, {
  layout: { background: { color: "#0b0f17" }, textColor: "#cbd5e1" },
  grid: { vertLines: { color: "#1e293b" }, horzLines: { color: "#1e293b" } },
});

const candles = mainChart.addCandlestickSeries();
candles.setData(bars.map((b) => ({ ...b, time: b.time as Time })));
candles.setMarkers(
  markers.map(
    (m): SeriesMarker<Time> => ({
      time: m.time as Time,
      position: m.position,
      color: m.color,
      shape: m.shape,
      text: m.text,
    }),
  ),
);

const stUp = mainChart.addLineSeries({ color: "#22c55e", lineWidth: 2, priceLineVisible: false });
stUp.setData(stSeries.up.map((p) => ({ time: p.time as Time, value: p.value })));

const stDown = mainChart.addLineSeries({ color: "#ef4444", lineWidth: 2, priceLineVisible: false });
stDown.setData(stSeries.down.map((p) => ({ time: p.time as Time, value: p.value })));

const emaSeries = mainChart.addLineSeries({ color: "#38bdf8", lineWidth: 2, priceLineVisible: false });
emaSeries.setData(emaPoints.map((p) => ({ time: p.time as Time, value: p.value })));
mainChart.timeScale().fitContent();

const subChart = createChart(subEl, {
  layout: { background: { color: "#0b0f17" }, textColor: "#cbd5e1" },
  grid: { vertLines: { color: "#1e293b" }, horzLines: { color: "#1e293b" } },
});
const rsiSeries = subChart.addLineSeries({ color: "#a78bfa", lineWidth: 2 });
rsiSeries.setData(rsiPoints.map((p) => ({ time: p.time as Time, value: p.value })));
rsiSeries.createPriceLine({
  price: 70,
  color: "#ef5350",
  lineWidth: 1,
  lineStyle: LineStyle.Dashed,
  axisLabelVisible: true,
  title: "OB",
});
rsiSeries.createPriceLine({
  price: 30,
  color: "#26a69a",
  lineWidth: 1,
  lineStyle: LineStyle.Dashed,
  axisLabelVisible: true,
  title: "OS",
});
subChart.timeScale().fitContent();
