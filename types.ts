export type DataMode = "keyed" | "public" | "sample";

export type Candle = {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
};

export type TradePrint = {
  t: string;
  kind: string;
  volumeUsd: number;
  priceUsd: number | null;
};

export type TokenSnapshot = {
  address: string;
  symbol: string;
  name: string;
  coinId: string | null;
  gtScore: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  honeypot: string | null;
  holders: number | null;
  top10Pct: number | null;
  holdersUpdatedAt: string | null;
  infoLoaded: boolean;
};

export type PerpQuote = {
  market: string;
  symbol: string;
  exchangeId: string;
  coinId: string;
  contractType: string;
  fundingRatePercent: number;
  openInterestUsd: number | null;
  volume24hUsd: number | null;
  basisPercent: number | null;
  lastTradedAt: string | null;
  otherPerpCount: number;
  fundingIntervalHours: number;
  aliasNote: string | null;
};

export type SourceRef = {
  id: string;
  label: string;
  endpoint: string;
  host: string;
};

export type LiquidityStatus = "loaded" | "unsupported" | "empty" | "needs_key" | "failed" | "sample";

/** A pool add or remove. Wallet addresses are never stored. */
export type LiquidityEvent = {
  t: string;
  unix: number;
  kind: "add" | "remove";
  volumeUsd: number;
};

export type LiquidityRead = {
  status: LiquidityStatus;
  addedUsd: number;
  removedUsd: number;
  eventCount: number;
  coveredFrom: string | null;
  coveredTo: string | null;
  events: LiquidityEvent[];
};

export function blankLiquidity(status: LiquidityStatus): LiquidityRead {
  return {
    status,
    addedUsd: 0,
    removedUsd: 0,
    eventCount: 0,
    coveredFrom: null,
    coveredTo: null,
    events: [],
  };
}

export type CoverageGap = {
  id: string;
  text: string;
};

export type PoolBundle = {
  mode: DataMode;
  address: string;
  name: string;
  dex: string | null;
  poolCreatedAt: string | null;
  poolAgeHours: number | null;
  base: TokenSnapshot;
  quote: TokenSnapshot;
  priceUsd: number;
  quotePriceUsd: number | null;
  changeH1Pct: number | null;
  changeH24Pct: number | null;
  reserveUsd: number | null;
  volumeH1Usd: number | null;
  volumeH24Usd: number | null;
  buys24h: number | null;
  sells24h: number | null;
  fdvUsd: number | null;
  /** Observed pool fee in percent, when the payload includes one. 0.25 means 0.25%. */
  feePercent: number | null;
  baseIsStable: boolean;
  quoteIsStable: boolean;
  /** Perp used on the base-token scenarios. Null when none should be applied. */
  perp: PerpQuote | null;
  candles: Candle[];
  trades: TradePrint[];
  /** Analyst liquidity adds and removes. Empty, and labeled, when the key or the DEX cannot supply them. */
  liquidity: LiquidityRead;
  historyHours: number | null;
  lastCandleAgeHours: number | null;
  sources: SourceRef[];
  coverageGaps: CoverageGap[];
  fetchedAt: string;
};

export type PoolSummary = {
  address: string;
  name: string;
  dex: string | null;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  priceUsd: number | null;
  change24hPct: number | null;
};

export type Assumptions = {
  capitalUsd: number;
  /** Negative percent from the window's starting price. -15 means 15% below. */
  lowerPct: number;
  /** Positive percent from the window's starting price. */
  upperPct: number;
  /** Swap fee in percent. 0.25 means 0.25% per swap. */
  feePercent: number;
  /** Percent of pool swap fees earned while a candle close is inside the range. */
  feeSharePct: number;
  slippageBps: number;
  /** Short this percent of the entry base-token inventory. */
  hedgeRatioPct: number;
};

export type PositionFlags = {
  feeShareIsDefault: boolean;
  feeIsObserved: boolean;
};
