import { decide, type Decision } from "@/lib/decision";
import { buildScenarios, type Scenario } from "@/lib/scenarios";
import type {
  Assumptions,
  DataMode,
  LiquidityRead,
  PerpQuote,
  PositionFlags,
} from "@/lib/types";
import { blankLiquidity } from "@/lib/types";
import type { Candle } from "@/lib/types";

export type ReportInput = {
  mode: DataMode;
  assumptions: Assumptions;
  flags: PositionFlags;
  candles: Candle[];
  reserveUsd: number | null;
  perp: PerpQuote | null;
  baseIsStable: boolean;
  quoteIsStable: boolean;
  baseSymbol: string;
  quoteSymbol: string;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  honeypot: string | null;
  gtScore: number | null;
  historyHours: number | null;
  lastCandleAgeHours: number | null;
  liquidity?: LiquidityRead;
};

export type Report = {
  ready: boolean;
  errors: string[];
  scenarios: Scenario[];
  primaryId: string | null;
  stressId: string | null;
  decision: Decision | null;
};

export function validateAssumptions(assumptions: Assumptions): string[] {
  const errors: string[] = [];
  if (!(assumptions.capitalUsd >= 1) || assumptions.capitalUsd > 1_000_000_000) {
    errors.push("Capital has to sit between $1 and $1,000,000,000.");
  }
  if (!(assumptions.lowerPct < 0) || assumptions.lowerPct < -90) {
    errors.push("The lower edge has to be below the start price, and no wider than −90%.");
  }
  if (!(assumptions.upperPct > 0) || assumptions.upperPct > 400) {
    errors.push("The upper edge has to be above the start price, and no wider than +400%.");
  }
  if (!(assumptions.feePercent >= 0) || assumptions.feePercent > 10) {
    errors.push("Fee has to be between 0% and 10%.");
  }
  if (!(assumptions.feeSharePct >= 0) || assumptions.feeSharePct > 100) {
    errors.push("Fee share has to be between 0% and 100% of pool fees.");
  }
  if (!(assumptions.slippageBps >= 0) || assumptions.slippageBps > 500) {
    errors.push("Exit slippage has to be between 0 and 500 bps.");
  }
  if (!(assumptions.hedgeRatioPct >= 0) || assumptions.hedgeRatioPct > 100) {
    errors.push("Hedge ratio has to be between 0% and 100%.");
  }
  return errors;
}

export function buildReport(input: ReportInput): Report {
  const errors = validateAssumptions(input.assumptions);
  if (errors.length > 0) {
    return {
      ready: false,
      errors,
      scenarios: [],
      primaryId: null,
      stressId: null,
      decision: null,
    };
  }

  const built = buildScenarios(input.candles, input.assumptions, input.perp);
  const primary = built.scenarios.find((scenario) => scenario.id === built.primaryId) ?? null;
  const stress = built.scenarios.find((scenario) => scenario.id === built.stressId) ?? null;
  const historyHours =
    input.historyHours ??
    (input.candles.length >= 2
      ? (input.candles[input.candles.length - 1]!.t - input.candles[0]!.t) / 3600
      : null);

  return {
    ready: true,
    errors: [],
    scenarios: built.scenarios,
    primaryId: built.primaryId,
    stressId: built.stressId,
    decision: decide({
      mode: input.mode,
      capitalUsd: input.assumptions.capitalUsd,
      reserveUsd: input.reserveUsd,
      baseIsStable: input.baseIsStable,
      quoteIsStable: input.quoteIsStable,
      baseSymbol: input.baseSymbol,
      quoteSymbol: input.quoteSymbol,
      mintAuthority: input.mintAuthority,
      freezeAuthority: input.freezeAuthority,
      honeypot: input.honeypot,
      gtScore: input.gtScore,
      historyHours,
      lastCandleAgeHours: input.lastCandleAgeHours,
      feeShareIsDefault: input.flags.feeShareIsDefault,
      feeIsObserved: input.flags.feeIsObserved,
      perp: input.perp,
      liquidity: input.liquidity ?? blankLiquidity("needs_key"),
      primary,
      stress,
    }),
  };
}
