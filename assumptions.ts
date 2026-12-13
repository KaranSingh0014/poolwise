import { defaultFeeSharePct } from "@/lib/lp-math";
import type { Assumptions, PoolBundle, PositionFlags } from "@/lib/types";

export const FALLBACK_FEE_PERCENT = 0.25;

export type InitialPosition = {
  assumptions: Assumptions;
  flags: PositionFlags;
};

type SearchValue = string | string[] | undefined;
export type SearchParams = Record<string, SearchValue>;

function first(value: SearchValue): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function parsed(value: string | undefined): number | null {
  if (value == null) return null;
  const text = value.trim();
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

export function defaultAssumptions(bundle: PoolBundle): Assumptions {
  return {
    capitalUsd: 1000,
    lowerPct: -15,
    upperPct: 30,
    feePercent: bundle.feePercent ?? FALLBACK_FEE_PERCENT,
    feeSharePct: defaultFeeSharePct(1000, bundle.reserveUsd),
    slippageBps: 0,
    hedgeRatioPct: bundle.perp ? 100 : 0,
  };
}

export function assumptionsFromSearch(
  bundle: PoolBundle,
  search: SearchParams,
): InitialPosition {
  const base = defaultAssumptions(bundle);
  const capital = parsed(first(search.c));
  const lower = parsed(first(search.lo));
  const upper = parsed(first(search.hi));
  const fee = parsed(first(search.fee));
  const share = parsed(first(search.share));
  const slip = parsed(first(search.slip));
  const hedge = parsed(first(search.hedge));
  const capitalUsd = capital ?? base.capitalUsd;

  return {
    assumptions: {
      capitalUsd,
      lowerPct: lower ?? base.lowerPct,
      upperPct: upper ?? base.upperPct,
      feePercent: fee ?? base.feePercent,
      feeSharePct: share ?? defaultFeeSharePct(capitalUsd, bundle.reserveUsd),
      slippageBps: slip ?? base.slippageBps,
      hedgeRatioPct: hedge ?? base.hedgeRatioPct,
    },
    flags: {
      feeShareIsDefault: share == null,
      feeIsObserved: bundle.feePercent != null && fee == null,
    },
  };
}

export function assumptionsToQuery(
  assumptions: Assumptions,
  flags: PositionFlags,
): string {
  const params = new URLSearchParams();
  params.set("c", String(assumptions.capitalUsd));
  params.set("lo", String(assumptions.lowerPct));
  params.set("hi", String(assumptions.upperPct));
  params.set("fee", String(assumptions.feePercent));
  if (!flags.feeShareIsDefault) params.set("share", String(assumptions.feeSharePct));
  params.set("slip", String(assumptions.slippageBps));
  params.set("hedge", String(assumptions.hedgeRatioPct));
  return params.toString();
}

const LOOSE = /^-?\d*\.?\d*$/;

export function parseLoose(raw: string): number | null {
  const text = raw.trim();
  if (!LOOSE.test(text) || text === "" || text === "-" || text === "." || text === "-.") {
    return null;
  }
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}
