import type { IndicatorMetadata } from "../types.js";

export interface EChartsLineSeries {
  readonly name: string;
  readonly type: "line";
  readonly yAxisIndex: number;
  readonly showSymbol: boolean;
  readonly data: Array<number | null>;
}

export interface EChartsMultiPaneOption {
  readonly xAxis: { readonly type: "category"; readonly data: string[] };
  readonly yAxis: Array<{ readonly scale: boolean }>;
  readonly series: EChartsLineSeries[];
}

/**
 * Convert a single `Float64Array` indicator channel to an ECharts line series,
 * mapping non-finite warmup values to `null`.
 */
export function toEChartsSeries(
  name: string,
  values: ArrayLike<number>,
  yAxisIndex = 0,
): EChartsLineSeries {
  const data = Array.from({ length: values.length }, (_, i) => {
    const v = values[i];
    return v !== undefined && Number.isFinite(v) ? v : null;
  });
  return {
    name,
    type: "line",
    yAxisIndex,
    showSymbol: false,
    data,
  };
}

/**
 * Build a minimal two-axis ECharts option routing each indicator automatically
 * to axis `0` (`overlay`) or axis `1` (`subpane`) via `@quantwave/wasm` metadata.
 */
export function toEChartsOption(
  labels: readonly string[],
  indicators: readonly { readonly meta: IndicatorMetadata; readonly values: ArrayLike<number> }[],
): EChartsMultiPaneOption {
  return {
    xAxis: { type: "category", data: [...labels] },
    yAxis: [{ scale: true }, { scale: true }],
    series: indicators.map(({ meta, values }) =>
      toEChartsSeries(meta.slug, values, meta.pane === "overlay" ? 0 : 1),
    ),
  };
}
