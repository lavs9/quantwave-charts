import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  groupByPane,
  parseMetadata,
  toBandData,
  toEChartsOption,
  toHarmonicMarkers,
  toHistogramData,
  toKagiSeries,
  toLineData,
  toMarketStructureMarkers,
  toRenkoBars,
  toSuperTrendSeries,
  toUPlotAlignedData,
  unpackFlatFloat64,
} from "../dist/index.js";

describe("@quantwave/charts adapters", () => {
  it("unpacks flat Float64Array buffers into channel arrays", () => {
    const flat = new Float64Array([1, 2, 3, 4, 5, 6]);
    const [a, b, c] = unpackFlatFloat64(flat, 3);
    assert.deepEqual(Array.from(a!), [1, 4]);
    assert.deepEqual(Array.from(b!), [2, 5]);
    assert.deepEqual(Array.from(c!), [3, 6]);
    assert.throws(() => unpackFlatFloat64(new Float64Array([1, 2, 3]), 2));
  });

  it("parses metadata JSON and groups bound indicators by pane", () => {
    const raw = JSON.stringify([
      {
        slug: "supertrend",
        category: "Classic",
        pane: "overlay",
        inputs: ["high", "low", "close"],
        outputs: ["value", "direction"],
        warmup: 10,
        params: { period: 10 },
        wasmClass: "SuperTrend",
      },
      {
        slug: "rsi",
        category: "Classic",
        pane: "subpane",
        inputs: ["close"],
        outputs: ["rsi"],
        warmup: 14,
        params: { period: 14 },
        wasmClass: "Rsi",
      },
      {
        slug: "unbound_only",
        category: "Other",
        pane: "subpane",
        inputs: ["close"],
        outputs: ["x"],
        warmup: null,
        params: {},
      },
    ]);
    const entries = parseMetadata(raw);
    const grouped = groupByPane(entries);
    assert.equal(grouped.overlay.length, 1);
    assert.equal(grouped.overlay[0]?.wasmClass, "SuperTrend");
    assert.equal(grouped.subpane.length, 1);
    assert.equal(grouped.subpane[0]?.wasmClass, "Rsi");
    assert.equal(groupByPane(entries, false).subpane.length, 2);
  });

  it("converts line, histogram, SuperTrend, and band outputs for Lightweight Charts", () => {
    const times = [100, 200, 300];
    const line = toLineData(times, [Number.NaN, 10.5, 11.2]);
    assert.deepEqual(line, [
      { time: 200, value: 10.5 },
      { time: 300, value: 11.2 },
    ]);

    const hist = toHistogramData(times, [-1, 0, 2]);
    assert.equal(hist[0]?.color, "#ef5350");
    assert.equal(hist[2]?.color, "#26a69a");

    const st = toSuperTrendSeries(times, new Float64Array([95, 1, 96, 1, 102, -1]));
    assert.equal(st.up.length, 2);
    assert.equal(st.down.length, 1);
    assert.deepEqual(Array.from(st.direction), [1, 1, -1]);

    const bands = toBandData(times, new Float64Array([10, 9, 8, 12, 10, 8, 14, 11, 8]));
    assert.equal(bands.upper.length, 3);
    assert.equal(bands.middle[1]?.value, 10);
    assert.equal(bands.lower[2]?.value, 8);
  });

  it("converts MarketStructure, HarmonicScanner, Renko, and Kagi flattened streams", () => {
    const times = [1, 2, 3];
    const msFlat = new Float64Array(24);
    msFlat[12 + 5] = 1; // has_flip on bar 1
    msFlat[12 + 6] = 1; // bearish
    msFlat[12 + 9] = 2; // flip_strength
    const bos = toMarketStructureMarkers(times, msFlat);
    assert.equal(bos.length, 1);
    assert.equal(bos[0]?.time, 2);
    assert.equal(bos[0]?.shape, "arrowDown");

    const harm = new Float64Array(15);
    harm[0] = 3; // gartley
    harm[1] = 1; // bull
    harm[10] = 2; // d_bar = 2
    harm[12] = 0.87; // score
    const hMarkers = toHarmonicMarkers(times, harm, { kindName: () => "gartley" });
    assert.equal(hMarkers.length, 1);
    assert.equal(hMarkers[0]?.time, 3);
    assert.equal(hMarkers[0]?.text, "gartley 87%");

    const renko = toRenkoBars(new Float64Array([100, 102, 1, 102, 100, -1]));
    assert.equal(renko.length, 2);
    assert.equal(renko[1]?.direction, -1);

    const kagi = toKagiSeries(new Float64Array([100, 105, 1, 1, 105, 99, -1, 0]));
    assert.equal(kagi[0]?.thickness, "yang");
    assert.equal(kagi[1]?.thickness, "yin");
  });

  it("builds uPlot columnar data and ECharts multi-pane options", () => {
    const u = toUPlotAlignedData([10, 20, 30], [[Number.NaN, 1.5, 2.5]]);
    assert.deepEqual(u, [
      [10, 20, 30],
      [null, 1.5, 2.5],
    ]);

    const opt = toEChartsOption(["t0", "t1"], [
      {
        meta: {
          slug: "ema",
          category: "Classic",
          pane: "overlay",
          inputs: ["close"],
          outputs: ["ema"],
          warmup: 2,
          params: {},
        },
        values: [1, 2],
      },
      {
        meta: {
          slug: "rsi",
          category: "Classic",
          pane: "subpane",
          inputs: ["close"],
          outputs: ["rsi"],
          warmup: 2,
          params: {},
        },
        values: [Number.NaN, 55],
      },
    ]);
    assert.equal(opt.series[0]?.yAxisIndex, 0);
    assert.equal(opt.series[1]?.yAxisIndex, 1);
    assert.deepEqual(opt.series[1]?.data, [null, 55]);
  });
});
