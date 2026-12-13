import {
  fundingCashflow,
  inventoryAt,
  positionValue,
  rangeAround,
  shortPriceOffset,
} from "@/lib/lp-math";
import type { Assumptions, Candle, PerpQuote } from "@/lib/types";

export type ScenarioKind = "replay" | "illustration";

export type Scenario = {
  id: string;
  name: string;
  kind: ScenarioKind;
  note: string;
  startPrice: number;
  endPrice: number;
  priceChangePct: number;
  hours: number;
  candles: number;
  candlesInRange: number;
  inRangeShare: number;
  feesUsd: number;
  /** End value of the position minus the capital you put in, before fees. */
  valueVsCapitalUsd: number;
  /** End value minus the value of still holding the entry tokens. This is impermanent loss before fees. */
  divergenceUsd: number;
  slippageUsd: number;
  /** Fees plus divergence minus the exit haircut. Positive means the replay beat holding the entry tokens. */
  lpNetUsd: number;
  entryBaseUsd: number;
  hedgeNotionalUsd: number;
  hedgePriceOffsetUsd: number;
  fundingCashflowUsd: number;
  combinedUsd: number;
  windowStart: number;
  windowEnd: number;
};

export function sliceByHours(candles: Candle[], hours: number): Candle[] {
  if (candles.length === 0) return [];
  const end = candles[candles.length - 1]!.t;
  const start = end - hours * 3600;
  const sliced = candles.filter((candle) => candle.t >= start);
  return sliced.length >= 2 ? sliced : candles.slice(-2);
}

export function replayWindow(
  candles: Candle[],
  assumptions: Assumptions,
  perp: PerpQuote | null,
  meta: { id: string; name: string; kind: ScenarioKind; note: string },
): Scenario | null {
  if (candles.length < 2) return null;
  const startPrice = candles[0]!.c;
  const endPrice = candles[candles.length - 1]!.c;
  if (!(startPrice > 0) || !(endPrice > 0)) return null;

  const { lower, upper } = rangeAround(
    startPrice,
    assumptions.lowerPct,
    assumptions.upperPct,
  );
  if (!(lower > 0) || !(upper > lower) || !(startPrice > lower && startPrice < upper)) {
    return null;
  }

  const entry = inventoryAt(startPrice, lower, upper, assumptions.capitalUsd);
  const ending = positionValue(entry.liquidity, endPrice, lower, upper);
  const hodl = entry.base * endPrice + entry.quote;
  const divergenceUsd = ending.valueUsd - hodl;
  const valueVsCapitalUsd = ending.valueUsd - assumptions.capitalUsd;
  const feeRate = assumptions.feePercent / 100;
  const share = assumptions.feeSharePct / 100;
  let feesUsd = 0;
  let candlesInRange = 0;
  for (const candle of candles) {
    if (candle.c >= lower && candle.c <= upper) {
      candlesInRange += 1;
      if (candle.v > 0 && feeRate > 0 && share > 0) {
        feesUsd += candle.v * feeRate * share;
      }
    }
  }

  const hours = Math.max(1, (candles[candles.length - 1]!.t - candles[0]!.t) / 3600);
  const slippageUsd = assumptions.capitalUsd * (assumptions.slippageBps / 10_000);
  const lpNetUsd = divergenceUsd + feesUsd - slippageUsd;
  const entryBaseUsd = entry.base * startPrice;
  const hedgeNotionalUsd = entryBaseUsd * (assumptions.hedgeRatioPct / 100);
  const hedgePriceOffsetUsd = shortPriceOffset(hedgeNotionalUsd, startPrice, endPrice);
  const fundingCashflowUsd = perp
    ? fundingCashflow({
        notionalUsd: hedgeNotionalUsd,
        fundingRatePercent: perp.fundingRatePercent,
        hours,
        intervalHours: perp.fundingIntervalHours,
      })
    : 0;

  return {
    ...meta,
    startPrice,
    endPrice,
    priceChangePct: (endPrice / startPrice - 1) * 100,
    hours,
    candles: candles.length,
    candlesInRange,
    inRangeShare: candlesInRange / candles.length,
    feesUsd,
    valueVsCapitalUsd,
    divergenceUsd,
    slippageUsd,
    lpNetUsd,
    entryBaseUsd,
    hedgeNotionalUsd,
    hedgePriceOffsetUsd,
    fundingCashflowUsd,
    combinedUsd: lpNetUsd + hedgePriceOffsetUsd + fundingCashflowUsd,
    windowStart: candles[0]!.t,
    windowEnd: candles[candles.length - 1]!.t,
  };
}

function spanHours(candles: Candle[]): number {
  if (candles.length < 2) return 0;
  return (candles[candles.length - 1]!.t - candles[0]!.t) / 3600;
}

function extremeWindow(
  candles: Candle[],
  hours: number,
  direction: "min" | "max",
): Candle[] | null {
  if (candles.length < 3 || spanHours(candles) < 12) return null;
  let best: { i: number; j: number; change: number } | null = null;
  for (let i = 0; i < candles.length - 1; i++) {
    const target = candles[i]!.t + hours * 3600;
    let j = i + 1;
    while (j + 1 < candles.length && candles[j + 1]!.t <= target) j += 1;
    const elapsed = (candles[j]!.t - candles[i]!.t) / 3600;
    if (elapsed < hours * 0.6) continue;
    const start = candles[i]!.c;
    const end = candles[j]!.c;
    if (!(start > 0) || !(end > 0)) continue;
    const change = end / start - 1;
    if (
      !best ||
      (direction === "min" ? change < best.change : change > best.change)
    ) {
      best = { i, j, change };
    }
  }
  if (!best) return null;
  return candles.slice(best.i, best.j + 1);
}

function flatIllustration(
  candles: Candle[],
  assumptions: Assumptions,
  perp: PerpQuote | null,
  hours: number,
): Scenario | null {
  const active = candles.filter((candle) => candle.v > 0);
  if (active.length === 0) return null;
  const mean = active.reduce((sum, candle) => sum + candle.v, 0) / active.length;
  const price = candles[candles.length - 1]!.c;
  if (!(price > 0)) return null;
  const end = candles[candles.length - 1]!.t;
  const start = end - hours * 3600;
  const steps = Math.min(168, Math.max(2, Math.round(hours)));
  const series: Candle[] = [];
  for (let i = 0; i < steps; i++) {
    series.push({
      t: Math.round(start + (i * (end - start)) / (steps - 1)),
      o: price,
      h: price,
      l: price,
      c: price,
      v: (mean * hours) / steps,
    });
  }
  return replayWindow(series, assumptions, perp, {
    id: "flat",
    name: "Flat price, typical volume",
    kind: "illustration",
    note: "Constructed, not a replay. Price stays at the latest close. Volume is the mean of hours that traded, spread across the window. A short has no price offset on this row, so the hedge column is funding only.",
  });
}

export function buildScenarios(
  candles: Candle[],
  assumptions: Assumptions,
  perp: PerpQuote | null,
): { scenarios: Scenario[]; primaryId: string | null; stressId: string | null } {
  const ordered = [...candles].sort((a, b) => a.t - b.t);
  const span = spanHours(ordered);
  const scenarios: Scenario[] = [];

  const push = (
    window: Candle[],
    meta: { id: string; name: string; kind: ScenarioKind; note: string },
  ) => {
    const scenario = replayWindow(window, assumptions, perp, meta);
    if (scenario) scenarios.push(scenario);
  };

  if (span >= 24 * 7) {
    push(sliceByHours(ordered, 24 * 7), {
      id: "recent-7d",
      name: "Last 7 days",
      kind: "replay",
      note: "The range is placed around the price at the start of this window, using the width you set. It is the same shape, not a forecast.",
    });
  }
  if (span >= 24 * 28) {
    push(sliceByHours(ordered, 24 * 30), {
      id: "recent-30d",
      name: "Last 30 days",
      kind: "replay",
      note: "Same range shape, recentered on this window's first close.",
    });
  }
  if (span < 24 * 7 || (span >= 24 * 7 && span < 24 * 28 && span > 24 * 10)) {
    push(ordered, {
      id: "recorded",
      name: span < 24 * 7 ? "All recorded hours" : "Full recorded history",
      kind: "replay",
      note: "Every hourly candle returned for this pool. Empty swap hours are included when the API fills them.",
    });
  }

  const drop = extremeWindow(ordered, 72, "min");
  if (drop) {
    push(drop, {
      id: "stress-drop",
      name: "Steepest 72h drop",
      kind: "replay",
      note: "The 72-hour stretch in this history with the lowest end price relative to its start.",
    });
  }
  const rise = extremeWindow(ordered, 72, "max");
  if (rise) {
    push(rise, {
      id: "stress-rise",
      name: "Steepest 72h rise",
      kind: "replay",
      note: "The 72-hour stretch with the highest end price relative to its start. A short hedge loses money on this path.",
    });
  }

  const flatHours = span >= 24 * 7 ? 24 * 7 : Math.max(24, span);
  const flat = flatIllustration(ordered, assumptions, perp, flatHours);
  if (flat) scenarios.push(flat);

  const primary =
    scenarios.find((scenario) => scenario.id === "recent-7d") ??
    scenarios.find((scenario) => scenario.id === "recorded") ??
    null;
  const stress = scenarios.find((scenario) => scenario.id === "stress-drop") ?? null;

  return {
    scenarios,
    primaryId: primary?.id ?? null,
    stressId: stress?.id ?? null,
  };
}
