import {
  groupByPane,
  parseMetadata,
  toBandData,
  toHarmonicMarkers,
  toLineData,
  toMarketStructureMarkers,
  toSuperTrendSeries,
  type IndicatorMetadata,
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
  indicatorCount,
  metadata,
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

const byId = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
};

const statusEl = byId<HTMLSpanElement>("status");
const tickLogEl = byId<HTMLDivElement>("tick-log");
const barCountEl = byId<HTMLSelectElement>("bar-count");
const toggleSt = byId<HTMLInputElement>("toggle-st");
const toggleEma = byId<HTMLInputElement>("toggle-ema");
const toggleBb = byId<HTMLInputElement>("toggle-bb");
const toggleMarkers = byId<HTMLInputElement>("toggle-markers");
const toggleRsi = byId<HTMLInputElement>("toggle-rsi");
const btnPreview = byId<HTMLButtonElement>("btn-preview");
const btnCommit = byId<HTMLButtonElement>("btn-commit");
const btnCatalog = byId<HTMLButtonElement>("btn-catalog");
const catalogEl = byId<HTMLElement>("catalog");
const catalogSearchEl = byId<HTMLInputElement>("catalog-search");
const catalogGridEl = byId<HTMLDivElement>("catalog-grid");
const chartEl = byId<HTMLDivElement>("chart");
const subEl = byId<HTMLDivElement>("subpane");

const panes = groupByPane(parseMetadata(metadata()), true);
const boundCatalog: IndicatorMetadata[] = [...panes.overlay, ...panes.subpane].sort((a, b) =>
  a.slug.localeCompare(b.slug),
);

const mainChart = createChart(chartEl, {
  layout: { background: { color: "#0b0f17" }, textColor: "#cbd5e1" },
  grid: { vertLines: { color: "#1e293b" }, horzLines: { color: "#1e293b" } },
});
const candles = mainChart.addSeries(CandlestickSeries);
const candleMarkers = createSeriesMarkers(candles, []);
const stUp = mainChart.addSeries(LineSeries, {
  color: "#22c55e",
  lineWidth: 2,
  priceLineVisible: false,
});
const stDown = mainChart.addSeries(LineSeries, {
  color: "#ef4444",
  lineWidth: 2,
  priceLineVisible: false,
});
const emaSeries = mainChart.addSeries(LineSeries, {
  color: "#38bdf8",
  lineWidth: 2,
  priceLineVisible: false,
});
const bbUpper = mainChart.addSeries(LineSeries, {
  color: "rgba(148,163,184,0.5)",
  lineWidth: 1,
  priceLineVisible: false,
});
const bbLower = mainChart.addSeries(LineSeries, {
  color: "rgba(148,163,184,0.5)",
  lineWidth: 1,
  priceLineVisible: false,
});

const subChart = createChart(subEl, {
  layout: { background: { color: "#0b0f17" }, textColor: "#cbd5e1" },
  grid: { vertLines: { color: "#1e293b" }, horzLines: { color: "#1e293b" } },
});
const rsiSeries = subChart.addSeries(LineSeries, { color: "#a78bfa", lineWidth: 2 });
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

// Persistent live WASM instances kept aligned with the currently loaded bars.
let liveSt: SuperTrend | null = null;
let liveEma: Ema | null = null;
let liveRsi: Rsi | null = null;
let currentBars: OhlcBar[] = [];
let pendingBar: OhlcBar | null = null;
let lastMarkers: SeriesMarker<Time>[] = [];
let lastComputeMs = 0;

function freeLive() {
  liveSt?.free();
  liveEma?.free();
  liveRsi?.free();
  liveSt = null;
  liveEma = null;
  liveRsi = null;
}

function recompute(barCount: number) {
  freeLive();
  pendingBar = null;
  currentBars = generateBars(barCount);

  const times = currentBars.map((b) => b.time);
  const highs = Float64Array.from(currentBars, (b) => b.high);
  const lows = Float64Array.from(currentBars, (b) => b.low);
  const closes = Float64Array.from(currentBars, (b) => b.close);

  const t0 = performance.now();
  liveSt = new SuperTrend(10, 3.0);
  liveEma = new Ema(20);
  liveRsi = new Rsi(14);
  const bb = new Bbands(20, 2.0, 2.0);
  const ms = new MarketStructure(3);
  const scanner = new HarmonicScanner(2);

  let stFlat: Float64Array;
  let emaFlat: Float64Array;
  let rsiFlat: Float64Array;
  let bbFlat: Float64Array;
  let msFlat: Float64Array;
  let harmFlat: Float64Array;

  try {
    stFlat = liveSt.evalBatch(highs, lows, closes);
    emaFlat = liveEma.evalBatch(closes);
    rsiFlat = liveRsi.evalBatch(closes);
    bbFlat = bb.evalBatch(closes);
    msFlat = ms.evalBatch(highs, lows);
    harmFlat = scanner.evalBatch(highs, lows);
  } finally {
    bb.free();
    ms.free();
    scanner.free();
  }
  lastComputeMs = performance.now() - t0;

  candles.setData(currentBars.map((b) => ({ ...b, time: b.time as Time })));

  const stData = toSuperTrendSeries(times, stFlat);
  stUp.setData(stData.up.map((p) => ({ time: p.time as Time, value: p.value })));
  stDown.setData(stData.down.map((p) => ({ time: p.time as Time, value: p.value })));

  emaSeries.setData(toLineData(times, emaFlat).map((p) => ({ time: p.time as Time, value: p.value })));

  const bands = toBandData(times, bbFlat);
  bbUpper.setData(bands.upper.map((p) => ({ time: p.time as Time, value: p.value })));
  bbLower.setData(bands.lower.map((p) => ({ time: p.time as Time, value: p.value })));

  rsiSeries.setData(toLineData(times, rsiFlat).map((p) => ({ time: p.time as Time, value: p.value })));

  lastMarkers = [
    ...toMarketStructureMarkers(times, msFlat),
    ...toHarmonicMarkers(times, harmFlat, { kindName: harmonicKindName }),
  ]
    .sort((a, b) => a.time - b.time)
    .map((m) => ({
      time: m.time as Time,
      position: m.position,
      color: m.color,
      shape: m.shape,
      text: m.text,
    }));

  applyToggles();
  mainChart.timeScale().fitContent();
  subChart.timeScale().fitContent();
}

function applyToggles() {
  stUp.applyOptions({ visible: toggleSt.checked });
  stDown.applyOptions({ visible: toggleSt.checked });
  emaSeries.applyOptions({ visible: toggleEma.checked });
  bbUpper.applyOptions({ visible: toggleBb.checked });
  bbLower.applyOptions({ visible: toggleBb.checked });
  candleMarkers.setMarkers(toggleMarkers.checked ? lastMarkers : []);
  subEl.style.display = toggleRsi.checked ? "block" : "none";

  statusEl.textContent =
    `${currentBars.length.toLocaleString()} bars computed in ${lastComputeMs.toFixed(2)} ms (6 WASM indicators) • ` +
    `${boundCatalog.length}/${indicatorCount()} bound (${panes.overlay.length} overlay / ${panes.subpane.length} subpane) • ` +
    `${lastMarkers.length} markers`;
}

function nextSampleBar(prev: OhlcBar, drift: number): OhlcBar {
  const open = prev.close;
  const close = Math.max(20, open + drift);
  return {
    time: prev.time + 3600,
    open,
    high: Math.max(open, close) + 0.7,
    low: Math.min(open, close) - 0.5,
    close,
  };
}

function renderCatalog(query: string) {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? boundCatalog.filter(
        (m) => m.slug.toLowerCase().includes(q) || m.category.toLowerCase().includes(q),
      )
    : boundCatalog;

  catalogGridEl.innerHTML = filtered
    .map(
      (m) =>
        `<div class="catalog-item">` +
        `<strong>${m.wasmClass ?? m.slug}</strong>` +
        `<span class="badge ${m.pane}">${m.pane}</span>` +
        `<div style="color:#94a3b8;margin-top:3px;">${m.category} • in: ${m.inputs.join(", ")}</div>` +
        `</div>`,
    )
    .join("");
}

btnPreview.addEventListener("click", () => {
  if (!liveSt || !liveEma || !liveRsi || currentBars.length === 0) return;
  const prev = currentBars[currentBars.length - 1]!;
  const drift = (Math.random() - 0.45) * 4.0;
  pendingBar = nextSampleBar(prev, drift);

  const [stVal, stDir] = liveSt.preview(pendingBar.high, pendingBar.low, pendingBar.close);
  const emaVal = liveEma.preview(pendingBar.close);
  const rsiVal = liveRsi.preview(pendingBar.close);

  candles.update({ ...pendingBar, time: pendingBar.time as Time });
  tickLogEl.textContent =
    `preview() [NON-MUTATING] close=${pendingBar.close.toFixed(2)}  ` +
    `SuperTrend=${(stVal ?? Number.NaN).toFixed(2)} (${(stDir ?? 1) >= 0 ? "UP" : "DOWN"})  ` +
    `EMA20=${emaVal.toFixed(2)}  RSI14=${rsiVal.toFixed(2)}`;
});

btnCommit.addEventListener("click", () => {
  if (!liveSt || !liveEma || !liveRsi || currentBars.length === 0) return;
  const prev = currentBars[currentBars.length - 1]!;
  const bar = pendingBar ?? nextSampleBar(prev, (Math.random() - 0.45) * 4.0);
  pendingBar = null;
  currentBars.push(bar);

  const [stVal, stDir] = liveSt.next(bar.high, bar.low, bar.close);
  const emaVal = liveEma.next(bar.close);
  const rsiVal = liveRsi.next(bar.close);
  const t = bar.time as Time;

  candles.update({ ...bar, time: t });
  if (stVal !== undefined && Number.isFinite(stVal)) {
    ((stDir ?? 1) >= 0 ? stUp : stDown).update({ time: t, value: stVal });
  }
  if (Number.isFinite(emaVal)) emaSeries.update({ time: t, value: emaVal });
  if (Number.isFinite(rsiVal)) rsiSeries.update({ time: t, value: rsiVal });

  tickLogEl.textContent =
    `next() [COMMITTED bar #${currentBars.length}] close=${bar.close.toFixed(2)}  ` +
    `SuperTrend=${(stVal ?? Number.NaN).toFixed(2)} (${(stDir ?? 1) >= 0 ? "UP" : "DOWN"})  ` +
    `EMA20=${emaVal.toFixed(2)}  RSI14=${rsiVal.toFixed(2)}`;
});

btnCatalog.addEventListener("click", () => {
  catalogEl.classList.toggle("open");
  if (catalogEl.classList.contains("open")) {
    renderCatalog(catalogSearchEl.value);
  }
});
catalogSearchEl.addEventListener("input", () => renderCatalog(catalogSearchEl.value));
barCountEl.addEventListener("change", () => recompute(Number(barCountEl.value)));
for (const toggle of [toggleSt, toggleEma, toggleBb, toggleMarkers, toggleRsi]) {
  toggle.addEventListener("change", applyToggles);
}

recompute(Number(barCountEl.value));
window.addEventListener("beforeunload", freeLive);
