export type Zone = "below" | "in" | "above";

export type Inventory = {
  liquidity: number;
  base: number;
  quote: number;
  zone: Zone;
};

/**
 * Uniswap v3 inventory for a static range.
 * Price is quote tokens per base token. In this app that quote is USD,
 * which is exact only when the pool quote is a stablecoin.
 * Token0 = base, token1 = quote.
 */
export function amountsPerLiquidity(
  price: number,
  lower: number,
  upper: number,
): { base: number; quote: number; zone: Zone } {
  if (!(price > 0) || !(lower > 0) || !(upper > lower)) {
    throw new Error("Range prices must be positive and ordered.");
  }
  const sqrt = Math.sqrt;
  if (price <= lower) {
    return {
      base: 1 / sqrt(lower) - 1 / sqrt(upper),
      quote: 0,
      zone: "below",
    };
  }
  if (price >= upper) {
    return {
      base: 0,
      quote: sqrt(upper) - sqrt(lower),
      zone: "above",
    };
  }
  return {
    base: 1 / sqrt(price) - 1 / sqrt(upper),
    quote: sqrt(price) - sqrt(lower),
    zone: "in",
  };
}

export function inventoryAt(
  price: number,
  lower: number,
  upper: number,
  capitalUsd: number,
): Inventory {
  const atEntry = amountsPerLiquidity(price, lower, upper);
  const valuePerL = atEntry.base * price + atEntry.quote;
  if (!(valuePerL > 0) || !(capitalUsd > 0)) {
    throw new Error("Capital and entry price must produce a position.");
  }
  const liquidity = capitalUsd / valuePerL;
  return {
    liquidity,
    base: liquidity * atEntry.base,
    quote: liquidity * atEntry.quote,
    zone: atEntry.zone,
  };
}

export function positionValue(
  liquidity: number,
  price: number,
  lower: number,
  upper: number,
): { valueUsd: number; zone: Zone } {
  const amounts = amountsPerLiquidity(price, lower, upper);
  return {
    valueUsd: liquidity * amounts.base * price + liquidity * amounts.quote,
    zone: amounts.zone,
  };
}

export function rangeAround(entry: number, lowerPct: number, upperPct: number) {
  return {
    lower: entry * (1 + lowerPct / 100),
    upper: entry * (1 + upperPct / 100),
  };
}

/**
 * Latest funding_rate from CoinGecko is treated as percent per interval.
 * 0.01 means 0.01%, which matches venue displays and CoinGecko's own
 * examples near a few thousandths of a percent.
 * A short receives this cashflow when the rate is positive.
 */
export function fundingCashflow(input: {
  notionalUsd: number;
  fundingRatePercent: number;
  hours: number;
  intervalHours: number;
}): number {
  if (!(input.notionalUsd > 0) || !(input.intervalHours > 0) || !(input.hours > 0)) {
    return 0;
  }
  const intervals = input.hours / input.intervalHours;
  return input.notionalUsd * (input.fundingRatePercent / 100) * intervals;
}

/** Price PnL of a short perp on the base token. Positive when price falls. */
export function shortPriceOffset(
  notionalUsd: number,
  entry: number,
  end: number,
): number {
  if (!(notionalUsd > 0) || !(entry > 0) || !(end > 0)) return 0;
  return notionalUsd * ((entry - end) / entry);
}

export function defaultFeeSharePct(
  capitalUsd: number,
  reserveUsd: number | null,
): number {
  if (!(capitalUsd > 0) || reserveUsd == null || !(reserveUsd > 0)) return 0;
  return Math.min(50, (capitalUsd / (reserveUsd + capitalUsd)) * 100);
}
