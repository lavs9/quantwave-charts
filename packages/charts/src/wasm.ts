import type { IndicatorMetadata, PaneKind } from "./types.js";

/**
 * Unpack a flat row-major `Float64Array` returned by `@quantwave/wasm`'s
 * `evalBatch()` into one `Float64Array` per output channel.
 *
 * Example: MACD with `outputCount = 3` returns `[macd0, sig0, hist0, macd1, ...]`.
 */
export function unpackFlatFloat64(flat: Float64Array, outputCount: number): Float64Array[] {
  if (!Number.isInteger(outputCount) || outputCount <= 0) {
    throw new RangeError(`outputCount must be a positive integer, got ${outputCount}`);
  }
  if (flat.length % outputCount !== 0) {
    throw new RangeError(
      `flat length ${flat.length} is not divisible by outputCount ${outputCount}`,
    );
  }
  const bars = flat.length / outputCount;
  const channels: Float64Array[] = Array.from(
    { length: outputCount },
    () => new Float64Array(bars),
  );
  for (let i = 0; i < bars; i++) {
    const base = i * outputCount;
    for (let c = 0; c < outputCount; c++) {
      channels[c]![i] = flat[base + c]!;
    }
  }
  return channels;
}

/**
 * Parse the compact JSON string emitted by `@quantwave/wasm`'s `metadata()`.
 */
export function parseMetadata(rawJson: string): IndicatorMetadata[] {
  const parsed: unknown = JSON.parse(rawJson);
  if (!Array.isArray(parsed)) {
    throw new TypeError("metadata JSON must decode to an array");
  }
  return parsed as IndicatorMetadata[];
}

/**
 * Filter metadata entries bound in WASM and grouped by chart pane (`overlay` vs `subpane`).
 */
export function groupByPane(
  entries: readonly IndicatorMetadata[],
  boundOnly = true,
): Record<PaneKind, IndicatorMetadata[]> {
  const out: Record<PaneKind, IndicatorMetadata[]> = { overlay: [], subpane: [] };
  for (const entry of entries) {
    if (boundOnly && !entry.wasmClass) {
      continue;
    }
    out[entry.pane].push(entry);
  }
  return out;
}
