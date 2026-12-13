import type { Candle, PoolBundle } from "@/lib/types";

const HOUR = 3600;
const END = 1797087600;
const COUNT = 24 * 20;

function priceAt(index: number): number {
  let price = 1;
  if (index < 80) price = 1;
  else if (index < 120) price = 1 - (0.22 * (index - 80)) / 40;
  else if (index < 200) price = 0.78;
  else if (index < 230) price = 0.78 + (0.22 * (index - 200)) / 30;
  else price = 1;
  const wobble = index >= 230 ? Math.sin(index / 9) * 0.02 : 0;
  return Math.max(0.05, price + wobble);
}

function volumeAt(index: number): number {
  if (index >= 80 && index < 200) return 180_000;
  return 42_000;
}

export function sampleCandles(): Candle[] {
  const start = END - (COUNT - 1) * HOUR;
  return Array.from({ length: COUNT }, (_, index) => {
    const close = priceAt(index);
    const open = index === 0 ? close : priceAt(index - 1);
    return {
      t: start + index * HOUR,
      o: open,
      h: Math.max(open, close) * 1.01,
      l: Math.min(open, close) * 0.99,
      c: close,
      v: volumeAt(index),
    };
  });
}

export function sampleBundle(): PoolBundle {
  const candles = sampleCandles();
  const last = candles[candles.length - 1]!;
  const first = candles[0]!;
  const fetchedAt = "2026-12-12T16:00:00.000Z";
  const fetchedSec = Date.parse(fetchedAt) / 1000;
  return {
    mode: "sample",
    address: "sample",
    name: "SAMPLE / USDC",
    dex: "Sample DEX",
    poolCreatedAt: "2026-11-01T00:00:00.000Z",
    poolAgeHours: (fetchedSec - Date.parse("2026-11-01T00:00:00.000Z") / 1000) / 3600,
    base: {
      address: "SampleBase111111111111111111111111111111111",
      symbol: "SAMPLE",
      name: "Sample Token",
      coinId: "sample-token",
      gtScore: 72,
      mintAuthority: "no",
      freezeAuthority: "no",
      honeypot: "unknown",
      holders: 18420,
      top10Pct: 28.4,
      holdersUpdatedAt: fetchedAt,
      infoLoaded: true,
    },
    quote: {
      address: "SampleUSDC11111111111111111111111111111111",
      symbol: "USDC",
      name: "USD Coin",
      coinId: "usd-coin",
      gtScore: null,
      mintAuthority: null,
      freezeAuthority: null,
      honeypot: null,
      holders: null,
      top10Pct: null,
      holdersUpdatedAt: null,
      infoLoaded: false,
    },
    priceUsd: last.c,
    quotePriceUsd: 1,
    changeH1Pct: ((last.c - candles[candles.length - 2]!.c) / candles[candles.length - 2]!.c) * 100,
    changeH24Pct: ((last.c - candles[candles.length - 25]!.c) / candles[candles.length - 25]!.c) * 100,
    reserveUsd: 420_000,
    volumeH1Usd: last.v,
    volumeH24Usd: candles.slice(-24).reduce((sum, candle) => sum + candle.v, 0),
    buys24h: 640,
    sells24h: 610,
    fdvUsd: 12_000_000,
    feePercent: null,
    baseIsStable: false,
    quoteIsStable: true,
    perp: {
      market: "Sample Futures",
      symbol: "SAMPLEUSDT",
      exchangeId: "sample_futures",
      coinId: "sample-token",
      contractType: "perpetual",
      fundingRatePercent: 0.01,
      openInterestUsd: 8_500_000,
      volume24hUsd: 22_000_000,
      basisPercent: 0.04,
      lastTradedAt: fetchedAt,
      otherPerpCount: 2,
      fundingIntervalHours: 8,
      aliasNote: null,
    },
    candles,
    trades: [
      { t: "2026-12-12T15:40:00.000Z", kind: "buy", volumeUsd: 4200, priceUsd: last.c },
      { t: "2026-12-12T15:22:00.000Z", kind: "sell", volumeUsd: 1800, priceUsd: last.c },
      { t: "2026-12-12T14:58:00.000Z", kind: "buy", volumeUsd: 960, priceUsd: last.c },
    ],
    liquidity: {
      status: "sample",
      addedUsd: 22_000,
      removedUsd: 320_000,
      eventCount: 3,
      coveredFrom: new Date(candles[90]!.t * 1000).toISOString(),
      coveredTo: new Date(candles[140]!.t * 1000).toISOString(),
      events: [140, 110, 90].map((index, order) => ({
        t: new Date(candles[index]!.t * 1000).toISOString(),
        unix: candles[index]!.t,
        kind: order === 2 ? "add" : "remove",
        volumeUsd: order === 2 ? 22_000 : order === 0 ? 180_000 : 140_000,
      })),
    },
    historyHours: (last.t - first.t) / 3600,
    lastCandleAgeHours: (fetchedSec - last.t) / 3600,
    sources: [
      {
        id: "sample",
        label: "Fictional snapshot",
        endpoint: "No request. These rows are generated in the app.",
        host: "local",
      },
      {
        id: "liquidity",
        label: "Fictional liquidity events",
        endpoint: "No request. Removes during the sample crash are invented.",
        host: "local",
      },
    ],
    coverageGaps: [
      {
        id: "sample",
        text: "Nothing on this page was read from CoinGecko. It exists so the memo can be read when live data is unavailable.",
      },
    ],
    fetchedAt,
  };
}
