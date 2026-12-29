import type { ChartMarker, HistogramPoint, KagiLine, LinePoint, RenkoBar } from "../types.js";
import { unpackFlatFloat64 } from "../wasm.js";

export interface SuperTrendSeries {
  readonly line: LinePoint[];
  readonly up: LinePoint[];
  readonly down: LinePoint[];
  readonly direction: Int8Array;
}

export interface BandSeries {
  readonly upper: LinePoint[];
  readonly middle: LinePoint[];
  readonly lower: LinePoint[];
}

export interface HarmonicMarkerOptions {
  readonly kindName: (code: number) => string;
  readonly stride?: number;
  readonly bullColor?: string;
  readonly bearColor?: string;
}

/**
 * Convert a single `Float64Array` indicator output to Lightweight Charts `LineData`,
 * skipping non-finite warmup bars (`NaN`/`Infinity`).
 */
export function toLineData(times: ArrayLike<number>, values: ArrayLike<number>): LinePoint[] {
  const n = Math.min(times.length, values.length);
  const out: LinePoint[] = [];
  for (let i = 0; i < n; i++) {
    const t = times[i];
    const v = values[i];
    if (t !== undefined && v !== undefined && Number.isFinite(v)) {
      out.push({ time: t, value: v });
    }
  }
  return out;
}

/**
 * Convert a single `Float64Array` output to Lightweight Charts `HistogramData`
 * with configurable up/down coloring.
 */
export function toHistogramData(
  times: ArrayLike<number>,
  values: ArrayLike<number>,
  upColor = "#26a69a",
  downColor = "#ef5350",
): HistogramPoint[] {
  const n = Math.min(times.length, values.length);
  const out: HistogramPoint[] = [];
  for (let i = 0; i < n; i++) {
    const t = times[i];
    const v = values[i];
    if (t !== undefined && v !== undefined && Number.isFinite(v)) {
      out.push({ time: t, value: v, color: v >= 0 ? upColor : downColor });
    }
  }
  return out;
}

/**
 * Unpack flat `SuperTrend.evalBatch()` output (`[val, dir, ...]`) into
 * combined and regime-split Lightweight Charts line series.
 */
export function toSuperTrendSeries(
  times: ArrayLike<number>,
  flatOutput: Float64Array,
): SuperTrendSeries {
  const [vals, dirs] = unpackFlatFloat64(flatOutput, 2);
  const n = Math.min(times.length, vals!.length);
  const line: LinePoint[] = [];
  const up: LinePoint[] = [];
  const down: LinePoint[] = [];
  const direction = new Int8Array(n);

  for (let i = 0; i < n; i++) {
    const t = times[i]!;
    const v = vals![i]!;
    const d = dirs![i]!;
    const dirSign: 1 | -1 = d >= 0 ? 1 : -1;
    direction[i] = dirSign;
    if (Number.isFinite(v)) {
      line.push({ time: t, value: v });
      if (dirSign === 1) {
        up.push({ time: t, value: v });
      } else {
        down.push({ time: t, value: v });
      }
    }
  }
  return { line, up, down, direction };
}

/**
 * Unpack flat 3-channel band output (e.g. `Bbands.evalBatch()` `[upper, middle, lower, ...]`).
 */
export function toBandData(times: ArrayLike<number>, flatOutput: Float64Array): BandSeries {
  const [upper, middle, lower] = unpackFlatFloat64(flatOutput, 3);
  return {
    upper: toLineData(times, upper!),
    middle: toLineData(times, middle!),
    lower: toLineData(times, lower!),
  };
}

/**
 * Convert flat `MarketStructure.evalBatch()` output (12 fields per bar) into
 * Lightweight Charts markers for Break-of-Structure / flip events.
 */
export function toMarketStructureMarkers(
  times: ArrayLike<number>,
  flatOutput: Float64Array,
  bullColor = "#26a69a",
  bearColor = "#ef5350",
): ChartMarker[] {
  const stride = 12;
  if (flatOutput.length % stride !== 0) {
    throw new RangeError(
      `MarketStructure output length ${flatOutput.length} is not divisible by ${stride}`,
    );
  }
  const bars = flatOutput.length / stride;
  const markers: ChartMarker[] = [];
  for (let i = 0; i < bars && i < times.length; i++) {
    const base = i * stride;
    const hasFlip = flatOutput[base + 5] === 1;
    if (!hasFlip) {
      continue;
    }
    const bearish = flatOutput[base + 6] === 1;
    const strength = flatOutput[base + 9] ?? 0;
    markers.push({
      time: times[i]!,
      position: bearish ? "aboveBar" : "belowBar",
      color: bearish ? bearColor : bullColor,
      shape: bearish ? "arrowDown" : "arrowUp",
      text: bearish ? `BOS↓ (${strength})` : `BOS↑ (${strength})`,
    });
  }
  return markers;
}

/**
 * Convert flat `HarmonicScanner.evalBatch()` output (15 fields per pattern) into
 * Lightweight Charts markers placed at each pattern's completion bar (`d_bar`).
 */
export function toHarmonicMarkers(
  times: ArrayLike<number>,
  flatPatterns: Float64Array,
  options: HarmonicMarkerOptions,
): ChartMarker[] {
  const stride = options.stride ?? 15;
  if (flatPatterns.length % stride !== 0) {
    throw new RangeError(
      `HarmonicScanner output length ${flatPatterns.length} is not divisible by ${stride}`,
    );
  }
  const bullColor = options.bullColor ?? "#22c55e";
  const bearColor = options.bearColor ?? "#f43f5e";
  const markers: ChartMarker[] = [];

  for (let i = 0; i < flatPatterns.length; i += stride) {
    const kindCode = flatPatterns[i]!;
    const isBull = flatPatterns[i + 1] === 1;
    const dBar = Math.trunc(flatPatterns[i + 10]!);
    const score = flatPatterns[i + 12]!;
    const t = times[dBar];
    if (t === undefined) {
      continue;
    }
    const label = options.kindName(kindCode);
    markers.push({
      time: t,
      position: isBull ? "belowBar" : "aboveBar",
      color: isBull ? bullColor : bearColor,
      shape: isBull ? "arrowUp" : "arrowDown",
      text: `${label} ${Math.round(score * 100)}%`,
    });
  }
  return markers;
}

/**
 * Unpack flat `Renko.evalBatch()` output (`[open, close, direction, ...]`).
 */
export function toRenkoBars(flatBricks: Float64Array): RenkoBar[] {
  const stride = 3;
  if (flatBricks.length % stride !== 0) {
    throw new RangeError(`Renko output length ${flatBricks.length} is not divisible by ${stride}`);
  }
  const out: RenkoBar[] = [];
  for (let i = 0; i < flatBricks.length; i += stride) {
    out.push({
      index: i / stride,
      open: flatBricks[i]!,
      close: flatBricks[i + 1]!,
      direction: flatBricks[i + 2]! >= 0 ? 1 : -1,
    });
  }
  return out;
}

/**
 * Unpack flat `Kagi.evalBatch()` output (`[open, close, direction, thickness, ...]`).
 */
export function toKagiSeries(flatLines: Float64Array): KagiLine[] {
  const stride = 4;
  if (flatLines.length % stride !== 0) {
    throw new RangeError(`Kagi output length ${flatLines.length} is not divisible by ${stride}`);
  }
  const out: KagiLine[] = [];
  for (let i = 0; i < flatLines.length; i += stride) {
    out.push({
      index: i / stride,
      open: flatLines[i]!,
      close: flatLines[i + 1]!,
      direction: flatLines[i + 2]! >= 0 ? 1 : -1,
      thickness: flatLines[i + 3]! >= 1 ? "yang" : "yin",
    });
  }
  return out;
}
