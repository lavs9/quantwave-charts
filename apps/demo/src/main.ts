import { toHistogramData, toLineData, type OhlcBar } from "@quantwave/charts";
import { createChart, type Time } from "lightweight-charts";

function generateBars(count: number): OhlcBar[] {
  const start = 1_735_689_600;
  let price = 100;
  const bars: OhlcBar[] = [];
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i * 0.25) * 1.4 + Math.cos(i * 0.11) * 0.8;
    const open = price;
    const close = Math.max(20, price + wave * 0.6);
    const high = Math.max(open, close) + 0.6 + (i % 3) * 0.2;
    const low = Math.min(open, close) - 0.6 - (i % 4) * 0.15;
    bars.push({ time: start + i * 3600, open, high, low, close });
    price = close;
  }
  return bars;
}

// Placeholder EMA + momentum series used until `@quantwave/wasm` is installed from npm.
function computeSampleEma(closes: readonly number[], period: number): Float64Array {
  const out = new Float64Array(closes.length);
  const k = 2 / (period + 1);
  let ema = closes[0] ?? 0;
  for (let i = 0; i < closes.length; i++) {
    const c = closes[i] ?? ema;
    ema = i === 0 ? c : c * k + ema * (1 - k);
    out[i] = i + 1 < period ? Number.NaN : ema;
  }
  return out;
}

const bars = generateBars(160);
const times = bars.map((b) => b.time);
const closes = bars.map((b) => b.close);
const ema20 = computeSampleEma(closes, 20);
const momentum = Float64Array.from(closes, (c, i) => (i === 0 ? Number.NaN : c - (closes[i - 1] ?? c)));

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

const emaSeries = mainChart.addLineSeries({ color: "#38bdf8", lineWidth: 2 });
emaSeries.setData(toLineData(times, ema20).map((p) => ({ time: p.time as Time, value: p.value })));
mainChart.timeScale().fitContent();

const subChart = createChart(subEl, {
  layout: { background: { color: "#0b0f17" }, textColor: "#cbd5e1" },
  grid: { vertLines: { color: "#1e293b" }, horzLines: { color: "#1e293b" } },
});
const hist = subChart.addHistogramSeries();
hist.setData(
  toHistogramData(times, momentum).map((p) => ({
    time: p.time as Time,
    value: p.value,
    color: p.color,
  })),
);
subChart.timeScale().fitContent();
