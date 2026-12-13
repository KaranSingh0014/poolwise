import { inventoryAt, positionValue, rangeAround, shortPriceOffset } from "@/lib/lp-math";

export type CurvePoint = {
  price: number;
  lpUsd: number;
  hedgeUsd: number;
  combinedUsd: number;
};

/** Value of the position and a linear short across prices. Fees and funding are not on the curve. */
export function hedgeCurve(input: {
  entry: number;
  lowerPct: number;
  upperPct: number;
  capitalUsd: number;
  hedgeRatioPct: number;
  steps?: number;
}): CurvePoint[] {
  const { entry, lowerPct, upperPct, capitalUsd, hedgeRatioPct } = input;
  if (!(entry > 0) || !(capitalUsd > 0) || !(lowerPct < 0) || !(upperPct > 0)) return [];
  const { lower, upper } = rangeAround(entry, lowerPct, upperPct);
  const inventory = inventoryAt(entry, lower, upper, capitalUsd);
  const notional = inventory.base * entry * (Math.min(100, Math.max(0, hedgeRatioPct)) / 100);
  const steps = input.steps ?? 48;
  const min = lower * 0.72;
  const max = upper * 1.28;
  const points: CurvePoint[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const price = min + ((max - min) * i) / steps;
    const lpUsd = positionValue(inventory.liquidity, price, lower, upper).valueUsd - capitalUsd;
    const hedgeUsd = notional > 0 ? shortPriceOffset(notional, entry, price) : 0;
    points.push({ price, lpUsd, hedgeUsd, combinedUsd: lpUsd + hedgeUsd });
  }
  return points;
}

export type RebalanceMove = {
  oldBase: number;
  newBase: number;
  oldQuote: number;
  newQuote: number;
  swapUsd: number;
  slippageUsd: number;
};

/**
 * Cost of changing inventory from one range to another at the current price.
 * Both ranges are worth the capital before slippage. The swap is the base-token
 * difference, haircut by the slippage you typed. It is not a routed quote.
 */
export function rebalanceMove(input: {
  price: number;
  capitalUsd: number;
  fromLowerPct: number;
  fromUpperPct: number;
  toLowerPct: number;
  toUpperPct: number;
  slippageBps: number;
}): RebalanceMove | null {
  const { price, capitalUsd, fromLowerPct, fromUpperPct, toLowerPct, toUpperPct, slippageBps } = input;
  if (!(price > 0) || !(capitalUsd > 0)) return null;
  if (!(fromLowerPct < 0) || !(fromUpperPct > 0) || !(toLowerPct < 0) || !(toUpperPct > 0)) return null;
  const from = rangeAround(price, fromLowerPct, fromUpperPct);
  const to = rangeAround(price, toLowerPct, toUpperPct);
  const oldInv = inventoryAt(price, from.lower, from.upper, capitalUsd);
  const newInv = inventoryAt(price, to.lower, to.upper, capitalUsd);
  const swapUsd = Math.abs(newInv.base - oldInv.base) * price;
  const bps = Number.isFinite(slippageBps) ? Math.max(0, slippageBps) : 0;
  return {
    oldBase: oldInv.base,
    newBase: newInv.base,
    oldQuote: oldInv.quote,
    newQuote: newInv.quote,
    swapUsd,
    slippageUsd: swapUsd * (bps / 10_000),
  };
}
