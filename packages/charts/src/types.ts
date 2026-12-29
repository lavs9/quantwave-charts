/**
 * Shared types for QuantWave WebAssembly indicator outputs and chart adapters.
 */

export type PaneKind = "overlay" | "subpane";

/**
 * Shape of each entry returned by `@quantwave/wasm`'s `JSON.parse(metadata())`.
 */
export interface IndicatorMetadata {
  readonly slug: string;
  readonly category: string;
  readonly pane: PaneKind;
  readonly inputs: readonly string[];
  readonly outputs: readonly string[];
  readonly warmup: number | null;
  readonly params: Readonly<Record<string, number | string | boolean>>;
  readonly wasmClass?: string;
}

/**
 * Generic timestamped line point compatible with Lightweight Charts `LineData`.
 */
export interface LinePoint {
  readonly time: number;
  readonly value: number;
}

/**
 * Timestamped histogram point compatible with Lightweight Charts `HistogramData`.
 */
export interface HistogramPoint {
  readonly time: number;
  readonly value: number;
  readonly color?: string;
}

/**
 * Timestamped marker compatible with Lightweight Charts `SeriesMarker`.
 */
export interface ChartMarker {
  readonly time: number;
  readonly position: "aboveBar" | "belowBar" | "inBar";
  readonly color: string;
  readonly shape: "arrowUp" | "arrowDown" | "circle" | "square";
  readonly text: string;
}

/**
 * Flattened Renko brick emitted by `@quantwave/wasm` `Renko.next`/`evalBatch`.
 */
export interface RenkoBar {
  readonly index: number;
  readonly open: number;
  readonly close: number;
  readonly direction: 1 | -1;
}

/**
 * Flattened Kagi line emitted by `@quantwave/wasm` `Kagi.next`/`evalBatch`.
 */
export interface KagiLine {
  readonly index: number;
  readonly open: number;
  readonly close: number;
  readonly direction: 1 | -1;
  readonly thickness: "yang" | "yin";
}

/**
 * Minimal OHLC bar structure consumed by demo and adapters.
 */
export interface OhlcBar {
  readonly time: number;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume?: number;
}
