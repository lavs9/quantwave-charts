import { toSuperTrendSeries, type OhlcBar } from "@quantwave/charts";
import { SuperTrend } from "@quantwave/wasm";

/**
 * Live streaming lifecycle:
 * 1. `evalBatch()` once for history (1 JS<->WASM crossing).
 * 2. `preview()` on every intra-candle tick (non-mutating Clone).
 * 3. `next()` only when the bar closes (bit-identical state advance).
 * 4. `reset()` when replaying or changing feed data.
 */
export function createLiveSuperTrend(period = 10, multiplier = 3.0) {
  const st = new SuperTrend(period, multiplier);

  return {
    loadHistory(bars: readonly OhlcBar[]) {
      const times = bars.map((b) => b.time);
      const highs = Float64Array.from(bars, (b) => b.high);
      const lows = Float64Array.from(bars, (b) => b.low);
      const closes = Float64Array.from(bars, (b) => b.close);
      return toSuperTrendSeries(times, st.evalBatch(highs, lows, closes));
    },

    onIntraCandleTick(high: number, low: number, close: number) {
      const [value, direction] = st.preview(high, low, close);
      return { value: value ?? Number.NaN, direction: (direction ?? 1) >= 0 ? 1 : -1 } as const;
    },

    onBarClose(high: number, low: number, close: number) {
      const [value, direction] = st.next(high, low, close);
      return { value: value ?? Number.NaN, direction: (direction ?? 1) >= 0 ? 1 : -1 } as const;
    },

    reset() {
      st.reset();
    },

    dispose() {
      st.free();
    },
  };
}
