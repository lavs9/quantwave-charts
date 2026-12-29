/**
 * Columnar aligned-data adapter for uPlot.
 */

export type UPlotAlignedData = [number[], ...(Array<number | null>)[]];

/**
 * Build uPlot `AlignedData` (`[timestamps, series0, series1, ...]`), converting
 * non-finite warmup values (`NaN`/`Infinity`) to `null`.
 */
export function toUPlotAlignedData(
  times: ArrayLike<number>,
  seriesList: readonly ArrayLike<number>[],
): UPlotAlignedData {
  const n = times.length;
  const ts = Array.from({ length: n }, (_, i) => times[i]!);
  const cols = seriesList.map((s) =>
    Array.from({ length: n }, (_, i) => {
      const v = s[i];
      return v !== undefined && Number.isFinite(v) ? v : null;
    }),
  );
  return [ts, ...cols];
}
