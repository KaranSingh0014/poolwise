import type { Scenario } from "@/lib/scenarios";
import type { DataMode, LiquidityRead, PerpQuote } from "@/lib/types";

export type Action = "watch" | "reduce" | "hedge" | "exit";

export type Signal = {
  id: string;
  level: "support" | "concern" | "limit";
  text: string;
  evidence: string[];
};

export type Decision = {
  action: Action;
  headline: string;
  rule: string;
  confidence: "low" | "medium" | "high";
  signals: Signal[];
};

export type DecisionInput = {
  mode: DataMode;
  capitalUsd: number;
  reserveUsd: number | null;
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
  feeShareIsDefault: boolean;
  feeIsObserved: boolean;
  perp: PerpQuote | null;
  liquidity: LiquidityRead;
  primary: Scenario | null;
  stress: Scenario | null;
};

const EXIT_IDS = ["honeypot", "mint", "freeze", "thin", "huge", "dead"] as const;
const REDUCE_IDS = [
  "stable-base",
  "out-of-range",
  "large",
  "fees-thin",
  "quiet",
  "gt-low",
  "hedge-expensive",
  "liquidity-flight",
] as const;

function flag(value: string | null): string {
  return (value ?? "").trim().toLowerCase();
}

function money(value: number): string {
  const abs = Math.abs(value);
  const body =
    abs >= 1000
      ? `$${abs.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
      : `$${abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (value > 0) return `+${body}`;
  if (value < 0) return `−${body}`;
  return body;
}

export function hedgeRatioPct(stress: Scenario | null): number {
  if (!stress || !(stress.entryBaseUsd > 0)) return 0;
  return (stress.hedgeNotionalUsd / stress.entryBaseUsd) * 100;
}

export function decide(input: DecisionInput): Decision {
  const signals: Signal[] = [];
  const add = (signal: Signal) => {
    signals.push(signal);
  };

  if (input.mode === "sample") {
    add({
      id: "sample",
      level: "limit",
      text: "This memo is sample data. The call shows how the rules read a fictional pool. It is not a market.",
      evidence: ["obs-freshness"],
    });
  }

  const mint = flag(input.mintAuthority);
  const freeze = flag(input.freezeAuthority);
  const honeypot = flag(input.honeypot);

  if (mint === "yes") {
    add({
      id: "mint",
      level: "concern",
      text: "Mint authority is still enabled, so supply can change under the position.",
      evidence: ["obs-mint"],
    });
  } else if (mint === "no") {
    add({
      id: "mint-off",
      level: "support",
      text: "Mint authority is off in the token info payload.",
      evidence: ["obs-mint"],
    });
  } else {
    add({
      id: "mint-unknown",
      level: "limit",
      text: "Mint authority was not in the token info response.",
      evidence: ["obs-mint"],
    });
  }

  if (freeze === "yes") {
    add({
      id: "freeze",
      level: "concern",
      text: "Freeze authority is still enabled, so the token can be frozen.",
      evidence: ["obs-freeze"],
    });
  } else if (freeze === "no") {
    add({
      id: "freeze-off",
      level: "support",
      text: "Freeze authority is off in the token info payload.",
      evidence: ["obs-freeze"],
    });
  }

  if (honeypot === "yes") {
    add({
      id: "honeypot",
      level: "concern",
      text: "Token info marks this asset as a honeypot.",
      evidence: ["obs-honeypot"],
    });
  }

  if (input.gtScore != null && input.gtScore < 40) {
    add({
      id: "gt-low",
      level: "concern",
      text: `GeckoTerminal score is ${input.gtScore.toFixed(0)}. That is a quality score, not a proof of safety, and it is low.`,
      evidence: ["obs-gt"],
    });
  } else if (input.gtScore != null) {
    add({
      id: "gt",
      level: "support",
      text: `GeckoTerminal score is ${input.gtScore.toFixed(0)}.`,
      evidence: ["obs-gt"],
    });
  }

  const reserve = input.reserveUsd;
  const capital = input.capitalUsd;
  const size = reserve != null && reserve > 0 ? capital / reserve : null;

  if (reserve != null && reserve < 20_000) {
    add({
      id: "thin",
      level: "concern",
      text: "Reserve is under $20,000. A liquidity position of any serious size is the pool.",
      evidence: ["obs-reserve"],
    });
  } else if (size != null && size > 0.5) {
    add({
      id: "huge",
      level: "concern",
      text: "This capital is more than half the current reserve.",
      evidence: ["obs-reserve"],
    });
  } else if (size != null && size > 0.05) {
    add({
      id: "large",
      level: "concern",
      text: "This capital is more than 5% of the current reserve. Swaps would lean on your liquidity.",
      evidence: ["obs-reserve"],
    });
  } else if (size != null) {
    add({
      id: "small",
      level: "support",
      text: "The position is under 5% of the current reserve.",
      evidence: ["obs-reserve"],
    });
  }

  if (input.lastCandleAgeHours != null && input.lastCandleAgeHours > 24 * 7) {
    add({
      id: "dead",
      level: "concern",
      text: "The last candle is more than 7 days older than the snapshot.",
      evidence: ["obs-freshness"],
    });
  } else if (input.lastCandleAgeHours != null && input.lastCandleAgeHours > 24) {
    add({
      id: "quiet",
      level: "concern",
      text: "The last candle is more than a day older than the snapshot.",
      evidence: ["obs-freshness"],
    });
  }

  if (input.baseIsStable) {
    add({
      id: "stable-base",
      level: "concern",
      text: `${input.baseSymbol} is a stablecoin, so this USD chart barely moves. The risky inventory may be ${input.quoteSymbol}, and these scenarios do not price that leg.`,
      evidence: ["obs-price", "obs-quote"],
    });
  } else if (!input.quoteIsStable) {
    add({
      id: "volatile-quote",
      level: "limit",
      text: `${input.quoteSymbol} is not a stablecoin. Divergence is estimated as if USD were the quote, using the base token's USD price. That mixes two risks and is not the pool's onchain payoff.`,
      evidence: ["obs-quote"],
    });
  } else {
    add({
      id: "stable-quote",
      level: "support",
      text: `${input.quoteSymbol} is treated as a stable quote, so the USD series is a fair stand-in for pool price.`,
      evidence: ["obs-quote"],
    });
  }

  if (!input.feeIsObserved) {
    add({
      id: "fee-assumed",
      level: "limit",
      text: "The pool payload has no fee tier. The fee percent in the form is your assumption.",
      evidence: ["obs-fee"],
    });
  }

  if (input.feeShareIsDefault) {
    add({
      id: "share-default",
      level: "limit",
      text: "Fee share is still the default: your capital divided by capital plus reserve. Concentrated liquidity can earn a larger share while in range. CoinGecko does not report active liquidity at your ticks, so this default does not invent that boost. Fee coverage is not used as a reason to reduce until you set a share.",
      evidence: ["obs-reserve"],
    });
  }

  const primary = input.primary;
  const stress = input.stress;

  if (input.historyHours != null && input.historyHours < 24) {
    add({
      id: "short-history",
      level: "limit",
      text: "Less than a day of candles came back. Performance rules are a sketch.",
      evidence: ["obs-chart"],
    });
  }

  if (primary) {
    if (primary.inRangeShare >= 0.7) {
      add({
        id: "in-range",
        level: "support",
        text: `${primary.name} kept ${(primary.inRangeShare * 100).toFixed(0)}% of candle closes inside the range.`,
        evidence: ["obs-chart"],
      });
    } else if (primary.inRangeShare < 0.45) {
      add({
        id: "out-of-range",
        level: "concern",
        text: `${primary.name} left only ${(primary.inRangeShare * 100).toFixed(0)}% of candle closes inside the range.`,
        evidence: ["obs-chart"],
      });
    }
  } else {
    add({
      id: "no-history",
      level: "limit",
      text: "No price history was available, so there is no replay.",
      evidence: ["obs-chart"],
    });
  }

  if (!input.feeShareIsDefault && primary && primary.divergenceUsd < -0.02 * capital) {
    const coverage = primary.feesUsd / Math.abs(primary.divergenceUsd);
    if (coverage >= 0.5) {
      add({
        id: "fees-cover",
        level: "support",
        text: `Under your fee share, estimated fees on ${primary.name} cover ${(coverage * 100).toFixed(0)}% of the divergence versus holding the entry tokens.`,
        evidence: ["obs-volume"],
      });
    } else if (coverage < 0.25) {
      add({
        id: "fees-thin",
        level: "concern",
        text: `Under your fee share, estimated fees on ${primary.name} cover ${(coverage * 100).toFixed(0)}% of the divergence versus holding the entry tokens.`,
        evidence: ["obs-volume"],
      });
    }
  }

  const ratio = hedgeRatioPct(stress);
  const hedgeOk = hedgeClears(input, stress);
  if (input.perp && stress && !input.baseIsStable) {
    if (ratio <= 0) {
      add({
        id: "hedge-off",
        level: "limit",
        text: `A perp is listed (${input.perp.market} ${input.perp.symbol}) and the hedge ratio is 0%, so the table does not include one. The latest funding print is ${input.perp.fundingRatePercent.toFixed(4)}% per assumed interval.`,
        evidence: ["obs-perp"],
      });
    } else if (hedgeOk) {
      add({
        id: "hedge-helps",
        level: "support",
        text: `On ${stress.name}, the short at your hedge ratio offsets ${money(stress.hedgePriceOffsetUsd)} of price move. Funding cashflow to that short, at the latest rate held constant, is ${money(stress.fundingCashflowUsd)}.`,
        evidence: ["obs-perp", "obs-chart"],
      });
    } else if (
      stress.priceChangePct <= -8 &&
      stress.hedgePriceOffsetUsd > 0 &&
      stress.fundingCashflowUsd < -0.5 * stress.hedgePriceOffsetUsd
    ) {
      add({
        id: "hedge-expensive",
        level: "concern",
        text: `On ${stress.name} the short would have gained on price, but the latest funding print costs more than half of that offset. Funding is kept separate from the price offset so that cost stays visible.`,
        evidence: ["obs-perp"],
      });
    } else {
      add({
        id: "hedge-quiet",
        level: "limit",
        text: `A perp is listed on ${input.perp.market} (${input.perp.symbol}). It is not the call from this history: the recorded drop is small, the recent range did not hold, or the short would not have been paid.`,
        evidence: ["obs-perp"],
      });
    }
  } else if (!input.perp && !input.baseIsStable) {
    add({
      id: "no-perp",
      level: "limit",
      text: `No perpetual traded in the last day was matched to ${input.baseSymbol}. That does not prove a venue has none. No hedge is assumed.`,
      evidence: ["obs-perp"],
    });
  }

  const flow = liquidityFlow(input.liquidity, input.stress, input.reserveUsd);
  if (input.liquidity.status === "needs_key") {
    add({
      id: "liquidity-key",
      level: "limit",
      text: "Liquidity adds and removes were not read. That CoinGecko endpoint is Analyst-only, and it only covers PumpSwap and Meteora DAMM v2.",
      evidence: ["obs-liquidity"],
    });
  } else if (input.liquidity.status === "unsupported") {
    add({
      id: "liquidity-dex",
      level: "limit",
      text: "This DEX is outside CoinGecko's liquidity-events coverage. The memo uses price and volume only. Coverage today is PumpSwap and Meteora DAMM v2.",
      evidence: ["obs-liquidity"],
    });
  } else if (input.liquidity.status === "failed") {
    add({
      id: "liquidity-failed",
      level: "limit",
      text: "The liquidity-events request failed. Price history is still in the memo.",
      evidence: ["obs-liquidity"],
    });
  } else if (input.liquidity.status === "empty") {
    add({
      id: "liquidity-empty",
      level: "limit",
      text: "The liquidity-events endpoint returned no rows for this pool.",
      evidence: ["obs-liquidity"],
    });
  } else if (flow.flight) {
    add({
      id: "liquidity-flight",
      level: "concern",
      text: `During ${flow.where}, recorded removes were ${money(flow.removed)} and adds were ${money(flow.added)}. Liquidity was leaving faster than it arrived.`,
      evidence: ["obs-liquidity", "obs-chart"],
    });
  } else if (flow.where === "outside") {
    add({
      id: "liquidity-uncovered",
      level: "limit",
      text: "The liquidity events that came back do not overlap the stress window, so they do not change the call.",
      evidence: ["obs-liquidity"],
    });
  } else if (input.liquidity.status === "loaded" || input.liquidity.status === "sample") {
    add({
      id: "liquidity-calm",
      level: "support",
      text: `During ${flow.where}, removes were ${money(flow.removed)} and adds were ${money(flow.added)}. That page does not show liquidity fleeing.`,
      evidence: ["obs-liquidity"],
    });
  }

  add({
    id: "funding-method",
    level: "limit",
    text: "Funding, when shown, is the latest CoinGecko print held flat across the window. It is not the funding that actually printed during that history. The interval is 8 hours, or 1 hour when the venue name contains Hyperliquid. The rate is read as percent: 0.01 means 0.01%.",
    evidence: ["obs-perp"],
  });

  const structural = EXIT_IDS.some((id) => signals.some((signal) => signal.id === id));
  let action: Action = "watch";
  let rule = "range-held";
  let headline =
    "Nothing in the snapshot forces an exit. The recent range held often enough, and the position is small beside the pool.";

  if (structural) {
    action = "exit";
    rule = EXIT_IDS.find((id) => signals.some((signal) => signal.id === id)) ?? "structural";
    headline = exitHeadline(rule);
  } else if (hedgeOk && stress) {
    action = "hedge";
    rule = "stress-hedge-beats-funding";
    headline = `On ${stress.name}, a short of the base inventory at your hedge ratio would have offset more of the price drop than the latest funding print would have cost. That short does not hedge the curved concentrated-liquidity payoff, and it does not remove divergence versus holding both tokens.`;
  } else {
    const reduce = REDUCE_IDS.find((id) => signals.some((signal) => signal.id === id));
    if (reduce) {
      action = "reduce";
      rule = reduce;
      headline = reduceHeadline(reduce);
    }
  }

  if (input.historyHours != null && input.historyHours < 24 && action !== "exit") {
    headline = `${headline} History is shorter than a day, so treat the call as a sketch.`;
  }

  return {
    action,
    headline,
    rule,
    confidence: confidenceOf(input, action),
    signals,
  };
}

function hedgeClears(input: DecisionInput, stress: Scenario | null): boolean {
  if (!stress || !input.perp || input.baseIsStable) return false;
  if (!input.primary || input.primary.inRangeShare < 0.5) return false;
  if (!(stress.hedgeNotionalUsd > 0)) return false;
  if (stress.priceChangePct > -8) return false;
  if (!(stress.hedgePriceOffsetUsd > 0)) return false;
  if (stress.hedgePriceOffsetUsd < 0.03 * input.capitalUsd) return false;
  if (stress.fundingCashflowUsd < -0.5 * stress.hedgePriceOffsetUsd) return false;
  return true;
}

function exitHeadline(rule: string): string {
  switch (rule) {
    case "honeypot":
      return "Token info flags a honeypot. Exit is the call. A hedge does not fix a token you may not be able to sell.";
    case "mint":
      return "Mint authority is still on. This memo treats that as a reason to exit rather than a range to optimize.";
    case "freeze":
      return "Freeze authority is still on. A freeze can trap the inventory. Exit is the call.";
    case "thin":
      return "The pool is too thin to treat a liquidity position as a strategy. Exit, or wait for a deeper book.";
    case "huge":
      return "This capital would be most of the pool. Exit this size. The book cannot hold it.";
    case "dead":
      return "The pool has not printed a candle in more than a week. There is no live market here to provide against.";
    default:
      return "A structural flag in the snapshot says exit.";
  }
}

function reduceHeadline(rule: string): string {
  switch (rule) {
    case "stable-base":
      return "Do not size a position from this memo. Open the pool where the volatile token is the base. This chart cannot see that risk.";
    case "out-of-range":
      return "Reduce size or widen the range. The recent replay spent too much time outside it, so fees were off while the inventory was fully one token.";
    case "large":
      return "Reduce size. The position is large next to the reserve, so you would be a meaningful share of every swap.";
    case "fees-thin":
      return "Reduce, or question the fee share. Under the share you set, estimated fees did not keep up with divergence versus holding the entry tokens.";
    case "quiet":
      return "Reduce or wait. The pool has been quiet for more than a day, so the fee side of the story is stale.";
    case "gt-low":
      return "Reduce. The GeckoTerminal score is low, and the history does not argue for a full position.";
    case "hedge-expensive":
      return "Reduce rather than hedge. The recorded drop was real, and the latest funding print would have eaten most of what a short gave back.";
    case "liquidity-flight":
      return "Reduce. While price was under stress, recorded liquidity removes were much larger than adds. The pool was losing inventory.";
    default:
      return "Reduce. The recorded path does not pay for the price risk at this size.";
  }
}

function liquidityFlow(
  read: LiquidityRead,
  stress: Scenario | null,
  reserveUsd: number | null,
): { flight: boolean; removed: number; added: number; where: string } {
  if (read.status !== "loaded" && read.status !== "sample") {
    return { flight: false, removed: 0, added: 0, where: "none" };
  }
  const start = stress?.windowStart ?? null;
  const end = stress?.windowEnd ?? null;
  const inWindow =
    start != null && end != null
      ? read.events.filter((event) => event.unix >= start && event.unix <= end)
      : [];
  const rows = inWindow.length > 0 ? inWindow : null;
  if (!rows) {
    return { flight: false, removed: read.removedUsd, added: read.addedUsd, where: "outside" };
  }
  const removed = rows.filter((event) => event.kind === "remove").reduce((sum, event) => sum + event.volumeUsd, 0);
  const added = rows.filter((event) => event.kind === "add").reduce((sum, event) => sum + event.volumeUsd, 0);
  const bigEnough = removed >= 25_000 && (reserveUsd == null || removed >= 0.08 * reserveUsd);
  const flight = removed >= 2 * Math.max(added, 1) && bigEnough;
  return { flight, removed, added, where: stress?.name ?? "the stress window" };
}

function confidenceOf(input: DecisionInput, action: Action): Decision["confidence"] {
  if (input.mode === "sample" || input.baseIsStable) return "low";
  if (input.historyHours == null || input.historyHours < 48) return "low";
  if (
    action !== "exit" &&
    input.quoteIsStable &&
    input.historyHours >= 24 * 7 &&
    (flag(input.mintAuthority) === "yes" || flag(input.mintAuthority) === "no")
  ) {
    return "high";
  }
  return "medium";
}
