import { groupByPane, parseMetadata, type IndicatorMetadata } from "@quantwave/charts";
import { indicatorCount, metadata } from "@quantwave/wasm";

export interface IndicatorCatalog {
  readonly totalRegistered: number;
  readonly overlay: readonly IndicatorMetadata[];
  readonly subpane: readonly IndicatorMetadata[];
  readonly byCategory: Readonly<Record<string, IndicatorMetadata[]>>;
}

/**
 * Build a UI indicator picker directly from `@quantwave/wasm`'s runtime metadata.
 * Defaults to WASM-bound indicators only (`boundOnly = true`).
 */
export function buildIndicatorCatalog(): IndicatorCatalog {
  const all = parseMetadata(metadata());
  const panes = groupByPane(all, true);
  const byCategory: Record<string, IndicatorMetadata[]> = {};

  for (const entry of [...panes.overlay, ...panes.subpane]) {
    (byCategory[entry.category] ??= []).push(entry);
  }

  return {
    totalRegistered: indicatorCount(),
    overlay: panes.overlay,
    subpane: panes.subpane,
    byCategory,
  };
}
