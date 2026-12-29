import { toKagiSeries, toRenkoBars, type KagiLine, type RenkoBar } from "@quantwave/charts";
import { Kagi, Renko } from "@quantwave/wasm";

/**
 * Non-time-based Renko bricks and Kagi yin/yang lines.
 * Both emit variable-length arrays (0, 1, or many elements per input bar).
 */
export function buildPriceStructureSeries(
  closes: Float64Array,
  boxSize: number,
  reversal: number,
): { renko: RenkoBar[]; kagi: KagiLine[] } {
  const renko = new Renko(boxSize);
  const kagi = new Kagi(reversal);
  try {
    return {
      renko: toRenkoBars(renko.evalBatch(closes)),
      kagi: toKagiSeries(kagi.evalBatch(closes)),
    };
  } finally {
    renko.free();
    kagi.free();
  }
}
