import "server-only";

import { cacheLife } from "next/cache";

import { isSolanaAddress } from "@/lib/address";
import { isStableToken, PERP_COIN_ALIASES } from "@/lib/stables";
import type {
  Candle,
  CoverageGap,
  DataMode,
  LiquidityEvent,
  LiquidityRead,
  PerpQuote,
  PoolBundle,
  PoolSummary,
  SourceRef,
  TokenSnapshot,
  TradePrint,
} from "@/lib/types";
import { blankLiquidity } from "@/lib/types";

const PUBLIC_ONCHAIN = "https://api.geckoterminal.com/api/v2";
const PUBLIC_MARKET = "https://api.coingecko.com/api/v3";
const PREFERRED_VENUES = new Set([
  "binance_futures",
  "bybit",
  "okx",
  "okex_swap",
  "bitget_futures",
  "hyperliquid",
]);

type Auth = {
  mode: Exclude<DataMode, "sample">;
  onchain: string;
  market: string;
  headers: Record<string, string>;
  onchainHost: string;
  marketHost: string;
};

export type PoolLoad =
  | { ok: true; bundle: PoolBundle }
  | { ok: false; reason: "not_found" | "unavailable" };

let bucket = 40;
let bucketAt = Date.now();

function takeToken(): boolean {
  const now = Date.now();
  bucket = Math.min(40, bucket + ((now - bucketAt) / 1000) * 8);
  bucketAt = now;
  if (bucket < 1) return false;
  bucket -= 1;
  return true;
}

function authFromEnv(): Auth {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) return publicAuth();
  const demo = process.env.COINGECKO_API_TIER === "demo";
  const root = demo ? "https://api.coingecko.com/api/v3" : "https://pro-api.coingecko.com/api/v3";
  return {
    mode: "keyed",
    onchain: `${root}/onchain`,
    market: root,
    headers: demo ? { "x-cg-demo-api-key": key } : { "x-cg-pro-api-key": key },
    onchainHost: demo ? "api.coingecko.com" : "pro-api.coingecko.com",
    marketHost: demo ? "api.coingecko.com" : "pro-api.coingecko.com",
  };
}

function publicAuth(): Auth {
  return {
    mode: "public",
    onchain: PUBLIC_ONCHAIN,
    market: PUBLIC_MARKET,
    headers: {},
    onchainHost: "api.geckoterminal.com",
    marketHost: "api.coingecko.com",
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }
  return null;
}

async function getJson(
  url: string,
  headers: Record<string, string>,
): Promise<{ status: number; body: unknown }> {
  if (!takeToken()) return { status: 429, body: null };
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "PoolWise/0.1",
        ...headers,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    const text = await response.text();
    if (!text) return { status: response.status, body: null };
    try {
      return { status: response.status, body: JSON.parse(text) as unknown };
    } catch {
      return { status: response.status, body: null };
    }
  } catch {
    return { status: 599, body: null };
  }
}

function source(id: string, label: string, endpoint: string, host: string): SourceRef {
  return { id, label, endpoint, host };
}

function emptyToken(address: string, symbol: string, name: string, coinId: string | null): TokenSnapshot {
  return {
    address,
    symbol,
    name,
    coinId,
    gtScore: null,
    mintAuthority: null,
    freezeAuthority: null,
    honeypot: null,
    holders: null,
    top10Pct: null,
    holdersUpdatedAt: null,
    infoLoaded: false,
  };
}

function applyTokenInfo(token: TokenSnapshot, body: unknown): TokenSnapshot {
  const data = asRecord(asRecord(body)?.data);
  const attributes = asRecord(data?.attributes);
  if (!attributes) return token;
  const holders = asRecord(attributes.holders);
  const distribution = asRecord(holders?.distribution_percentage);
  return {
    ...token,
    name: asString(attributes.name) ?? token.name,
    symbol: asString(attributes.symbol) ?? token.symbol,
    coinId: asString(attributes.coingecko_coin_id) ?? token.coinId,
    gtScore: asNumber(attributes.gt_score),
    mintAuthority: asString(attributes.mint_authority),
    freezeAuthority: asString(attributes.freeze_authority),
    honeypot: asString(attributes.is_honeypot),
    holders: asNumber(holders?.count),
    top10Pct: asNumber(distribution?.top_10),
    holdersUpdatedAt: asString(holders?.last_updated),
    infoLoaded: true,
  };
}

function dexLabel(id: string | null): string | null {
  if (!id) return null;
  return id.replaceAll("_", " ").replaceAll("-", " ");
}

function summaryFromItem(item: unknown): PoolSummary | null {
  const record = asRecord(item);
  const attributes = asRecord(record?.attributes);
  if (!attributes) return null;
  const address = asString(attributes.address);
  if (!address || !isSolanaAddress(address)) return null;
  const relationships = asRecord(record?.relationships);
  const dex = asRecord(asRecord(relationships?.dex)?.data);
  const volume = asRecord(attributes.volume_usd);
  const change = asRecord(attributes.price_change_percentage);
  return {
    address,
    name: asString(attributes.name) ?? address,
    dex: dexLabel(asString(dex?.id)),
    reserveUsd: asNumber(attributes.reserve_in_usd),
    volume24hUsd: asNumber(volume?.h24),
    priceUsd: asNumber(attributes.base_token_price_usd),
    change24hPct: asNumber(change?.h24),
  };
}

function parseCandles(body: unknown): Candle[] {
  const list = asRecord(asRecord(body)?.data)?.attributes;
  const rows = asRecord(list)?.ohlcv_list;
  if (!Array.isArray(rows)) return [];
  const candles: Candle[] = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const candle = {
      t: asNumber(row[0]),
      o: asNumber(row[1]),
      h: asNumber(row[2]),
      l: asNumber(row[3]),
      c: asNumber(row[4]),
      v: asNumber(row[5]),
    };
    if (
      candle.t == null ||
      candle.o == null ||
      candle.h == null ||
      candle.l == null ||
      candle.c == null ||
      candle.v == null ||
      !(candle.c > 0)
    ) {
      continue;
    }
    candles.push({
      t: candle.t,
      o: candle.o,
      h: candle.h,
      l: candle.l,
      c: candle.c,
      v: Math.max(0, candle.v),
    });
  }
  candles.sort((a, b) => a.t - b.t);
  const unique: Candle[] = [];
  for (const candle of candles) {
    const previous = unique[unique.length - 1];
    if (previous && previous.t === candle.t) unique[unique.length - 1] = candle;
    else unique.push(candle);
  }
  return unique.slice(-800);
}

function parseTrades(body: unknown, baseAddress: string): TradePrint[] {
  const rows = asRecord(body)?.data;
  if (!Array.isArray(rows)) return [];
  const trades: TradePrint[] = [];
  for (const row of rows) {
    const attributes = asRecord(asRecord(row)?.attributes);
    if (!attributes || attributes.is_anomalous === true) continue;
    const volume = asNumber(attributes.volume_in_usd);
    const when = asString(attributes.block_timestamp);
    const kind = asString(attributes.kind);
    if (volume == null || !when || !kind) continue;
    const from = asString(attributes.from_token_address);
    const price =
      from === baseAddress
        ? asNumber(attributes.price_from_in_usd)
        : asNumber(attributes.price_to_in_usd);
    trades.push({ t: when, kind, volumeUsd: volume, priceUsd: price });
    if (trades.length >= 8) break;
  }
  return trades;
}

type RawPerp = {
  market: string;
  symbol: string;
  exchangeId: string;
  coinId: string;
  contractType: string;
  funding: number;
  oi: number | null;
  volume: number | null;
  basis: number | null;
  last: number | null;
  expired: unknown;
};

function parseTicker(row: unknown): RawPerp | null {
  const record = asRecord(row);
  if (!record) return null;
  const funding = asNumber(record.funding_rate);
  if (funding == null) return null;
  return {
    market: asString(record.market) ?? "Unknown venue",
    symbol: asString(record.symbol) ?? "",
    exchangeId: asString(record.exchange_id) ?? "",
    coinId: asString(record.coin_id) ?? "",
    contractType: asString(record.contract_type) ?? "",
    funding,
    oi: asNumber(record.open_interest),
    volume: asNumber(record.volume_24h),
    basis: asNumber(record.basis),
    last: asNumber(record.last_traded_at),
    expired: record.expired_at,
  };
}

function fundingInterval(market: string, exchangeId: string): number {
  const blob = `${market} ${exchangeId}`.toLowerCase();
  return blob.includes("hyperliquid") ? 1 : 8;
}

function pickPerp(rows: RawPerp[], aliasNote: string | null): PerpQuote | null {
  const live = rows.filter(
    (row) => row.contractType === "perpetual" && (row.expired == null || row.expired === ""),
  );
  if (live.length === 0) return null;
  const preferred = live.filter((row) => PREFERRED_VENUES.has(row.exchangeId));
  const pool = (preferred.length > 0 ? preferred : live)
    .slice()
    .sort((a, b) => (b.oi ?? 0) - (a.oi ?? 0));
  const chosen = pool[0];
  if (!chosen) return null;
  return {
    market: chosen.market,
    symbol: chosen.symbol,
    exchangeId: chosen.exchangeId,
    coinId: chosen.coinId,
    contractType: chosen.contractType,
    fundingRatePercent: chosen.funding,
    openInterestUsd: chosen.oi,
    volume24hUsd: chosen.volume,
    basisPercent: chosen.basis,
    lastTradedAt: chosen.last ? new Date(chosen.last * 1000).toISOString() : null,
    otherPerpCount: Math.max(0, live.length - 1),
    fundingIntervalHours: fundingInterval(chosen.market, chosen.exchangeId),
    aliasNote,
  };
}

function coinIdOk(id: string): boolean {
  return /^[a-z0-9-]{1,80}$/.test(id);
}

async function fetchPerps(
  auth: Auth,
  coinId: string | null,
): Promise<{ perp: PerpQuote | null; failed: boolean; queried: string | null }> {
  if (!coinId || !coinIdOk(coinId)) return { perp: null, failed: false, queried: null };
  const load = async (id: string) => {
    const url = `${auth.market}/derivatives?coin_ids=${encodeURIComponent(id)}&contract_type=perpetual&per_page=250&order=open_interest_desc`;
    const response = await getJson(url, auth.headers);
    if (response.status !== 200 || !Array.isArray(response.body)) {
      return { rows: null as RawPerp[] | null, status: response.status };
    }
    return {
      rows: response.body.map(parseTicker).filter((row): row is RawPerp => row != null),
      status: response.status,
    };
  };

  const direct = await load(coinId);
  if (!direct.rows) return { perp: null, failed: true, queried: coinId };
  const alias = PERP_COIN_ALIASES[coinId];
  if (direct.rows.length === 0 && alias && coinIdOk(alias.id)) {
    const second = await load(alias.id);
    if (!second.rows) return { perp: null, failed: true, queried: alias.id };
    return { perp: pickPerp(second.rows, alias.note), failed: false, queried: alias.id };
  }
  return { perp: pickPerp(direct.rows, null), failed: false, queried: coinId };
}

function parseLiquidity(body: unknown): LiquidityEvent[] {
  const data = asRecord(body)?.data;
  if (!Array.isArray(data)) return [];
  const events: LiquidityEvent[] = [];
  for (const item of data) {
    const attributes = asRecord(asRecord(item)?.attributes);
    if (!attributes) continue;
    const kind = asString(attributes.kind);
    if (kind !== "add" && kind !== "remove") continue;
    const volume = asNumber(attributes.volume_in_usd);
    const stamp = asString(attributes.block_timestamp);
    if (volume == null || volume < 0 || !stamp) continue;
    const unix = Date.parse(stamp) / 1000;
    if (!Number.isFinite(unix)) continue;
    events.push({ t: stamp, unix, kind, volumeUsd: volume });
  }
  return events;
}

function summarizeLiquidity(events: LiquidityEvent[], status: LiquidityRead["status"]): LiquidityRead {
  const ordered = [...events].sort((a, b) => b.unix - a.unix).slice(0, 80);
  const addedUsd = ordered.filter((event) => event.kind === "add").reduce((sum, event) => sum + event.volumeUsd, 0);
  const removedUsd = ordered
    .filter((event) => event.kind === "remove")
    .reduce((sum, event) => sum + event.volumeUsd, 0);
  const newest = ordered[0];
  const oldest = ordered[ordered.length - 1];
  return {
    status,
    addedUsd,
    removedUsd,
    eventCount: ordered.length,
    coveredFrom: oldest ? oldest.t : null,
    coveredTo: newest ? newest.t : null,
    events: ordered,
  };
}

async function fetchLiquidity(auth: Auth, address: string): Promise<LiquidityRead> {
  if (auth.mode !== "keyed") return blankLiquidity("needs_key");
  const path = `/networks/solana/pools/${encodeURIComponent(address)}/liquidity_events?per_page=50`;
  const first = await getJson(`${auth.onchain}${path}`, auth.headers);
  if (first.status === 400) return blankLiquidity("unsupported");
  if (first.status === 401 || first.status === 403) return blankLiquidity("needs_key");
  if (first.status !== 200) return blankLiquidity("failed");
  let events = parseLiquidity(first.body);
  const cursor = asString(asRecord(asRecord(first.body)?.meta)?.next_cursor);
  if (cursor) {
    const second = await getJson(
      `${auth.onchain}${path}&cursor=${encodeURIComponent(cursor)}`,
      auth.headers,
    );
    if (second.status === 200) events = events.concat(parseLiquidity(second.body));
  }
  if (events.length === 0) return blankLiquidity("empty");
  return summarizeLiquidity(events, "loaded");
}

function feePercent(value: unknown): number | null {
  const number = asNumber(value);
  if (number == null || number < 0 || number > 10) return null;
  return number;
}

async function assemble(address: string, auth: Auth): Promise<PoolLoad> {
  const poolUrl = `${auth.onchain}/networks/solana/pools/${encodeURIComponent(address)}?include=base_token,quote_token,dex`;
  const poolResponse = await getJson(poolUrl, auth.headers);
  if (poolResponse.status === 404) return { ok: false, reason: "not_found" };
  if (poolResponse.status === 401 || poolResponse.status === 403) {
    return { ok: false, reason: "unavailable" };
  }
  if (poolResponse.status !== 200) return { ok: false, reason: "unavailable" };

  const root = asRecord(poolResponse.body);
  const data = asRecord(root?.data);
  const attributes = asRecord(data?.attributes);
  if (!data || !attributes) return { ok: false, reason: "not_found" };

  const included = new Map<string, Record<string, unknown>>();
  if (Array.isArray(root?.included)) {
    for (const item of root.included) {
      const record = asRecord(item);
      const id = asString(record?.id);
      if (record && id) included.set(id, record);
    }
  }

  const relationships = asRecord(data.relationships);
  const baseRel = asString(asRecord(asRecord(relationships?.base_token)?.data)?.id);
  const quoteRel = asString(asRecord(asRecord(relationships?.quote_token)?.data)?.id);
  const dexRel = asString(asRecord(asRecord(relationships?.dex)?.data)?.id);
  const baseAttr = asRecord(baseRel ? included.get(baseRel)?.attributes : null);
  const quoteAttr = asRecord(quoteRel ? included.get(quoteRel)?.attributes : null);
  const dexAttr = asRecord(dexRel ? included.get(dexRel)?.attributes : null);

  const baseAddress = asString(baseAttr?.address) ?? "";
  const quoteAddress = asString(quoteAttr?.address) ?? "";
  let base = emptyToken(
    baseAddress,
    asString(baseAttr?.symbol) ?? "BASE",
    asString(baseAttr?.name) ?? "Base",
    asString(baseAttr?.coingecko_coin_id),
  );
  let quote = emptyToken(
    quoteAddress,
    asString(quoteAttr?.symbol) ?? "QUOTE",
    asString(quoteAttr?.name) ?? "Quote",
    asString(quoteAttr?.coingecko_coin_id),
  );

  const ohlcvBase = `/networks/solana/pools/${encodeURIComponent(address)}/ohlcv/hour?aggregate=1&limit=744&currency=usd&token=base`;
  const ohlcvPath = `${ohlcvBase}&include_empty_intervals=true`;
  const tradePath = `/networks/solana/pools/${encodeURIComponent(address)}/trades`;
  const [ohlcvFirst, tradeResponse, baseInfo, quoteInfo] = await Promise.all([
    getJson(`${auth.onchain}${ohlcvPath}`, auth.headers),
    getJson(`${auth.onchain}${tradePath}`, auth.headers),
    baseAddress
      ? getJson(
          `${auth.onchain}/networks/solana/tokens/${encodeURIComponent(baseAddress)}/info`,
          auth.headers,
        )
      : Promise.resolve({ status: 404, body: null }),
    quoteAddress
      ? getJson(
          `${auth.onchain}/networks/solana/tokens/${encodeURIComponent(quoteAddress)}/info`,
          auth.headers,
        )
      : Promise.resolve({ status: 404, body: null }),
  ]);

  const ohlcvResponse =
    ohlcvFirst.status === 200
      ? ohlcvFirst
      : await getJson(`${auth.onchain}${ohlcvBase}`, auth.headers);

  if (baseInfo.status === 200) base = applyTokenInfo(base, baseInfo.body);
  if (quoteInfo.status === 200) quote = applyTokenInfo(quote, quoteInfo.body);

  const baseIsStable = isStableToken(base);
  const quoteIsStable = isStableToken(quote);
  const perpTarget = baseIsStable ? null : base.coinId;
  const perps = await fetchPerps(auth, perpTarget);

  const liquidity = await fetchLiquidity(auth, address);
  const candles = ohlcvResponse.status === 200 ? parseCandles(ohlcvResponse.body) : [];
  const fetchedAt = new Date().toISOString();
  const fetchedSec = Date.parse(fetchedAt) / 1000;
  const first = candles[0];
  const last = candles[candles.length - 1];
  const created = asString(attributes.pool_created_at);
  const volume = asRecord(attributes.volume_usd);
  const txns = asRecord(asRecord(attributes.transactions)?.h24);
  const change = asRecord(attributes.price_change_percentage);
  const gaps: CoverageGap[] = [];

  if (!base.infoLoaded) {
    gaps.push({
      id: "base-info",
      text: `Token info for ${base.symbol} did not load. Mint, freeze, and score are unknown.`,
    });
  }
  if (ohlcvResponse.status !== 200 || candles.length < 2) {
    gaps.push({
      id: "ohlcv",
      text: "Hourly price history did not load, so there is no replay.",
    });
  } else if (last && first && (last.t - first.t) / 3600 < 24 * 7) {
    gaps.push({
      id: "short-history",
      text: "The history that came back is shorter than 7 days.",
    });
  }
  if (feePercent(attributes.pool_fee_percentage) == null) {
    gaps.push({
      id: "fee",
      text: "pool_fee_percentage was empty. The fee tier is yours to assume.",
    });
  }
  if (!base.coinId) {
    gaps.push({
      id: "coin-id",
      text: `${base.symbol} has no CoinGecko coin id on the pool token, so derivatives were not queried. That is not proof that no venue lists a perp.`,
    });
  } else if (baseIsStable) {
    gaps.push({
      id: "stable-base",
      text: `${base.symbol} is a stablecoin. Perp listings for the quote token are not applied to this USD chart.`,
    });
  } else if (perps.failed) {
    gaps.push({
      id: "derivatives",
      text: "The derivatives ticker request failed. No hedge is assumed.",
    });
  } else if (!perps.perp) {
    gaps.push({
      id: "no-perp",
      text: `No perpetual matched coin id ${perps.queried ?? base.coinId}. No hedge is assumed.`,
    });
  }
  if (!quoteIsStable && !baseIsStable) {
    gaps.push({
      id: "volatile-quote",
      text: `${quote.symbol} is not a stablecoin. USD candles mix base and quote moves.`,
    });
  }
  if (liquidity.status === "needs_key") {
    gaps.push({
      id: "liquidity-key",
      text: "Liquidity events were not called. That endpoint needs an Analyst key and only covers PumpSwap and Meteora DAMM v2.",
    });
  } else if (liquidity.status === "unsupported") {
    gaps.push({
      id: "liquidity-dex",
      text: "CoinGecko returned 400 for liquidity events. That read covers PumpSwap and Meteora DAMM v2, and this pool is outside it.",
    });
  } else if (liquidity.status === "failed") {
    gaps.push({
      id: "liquidity-failed",
      text: "The liquidity-events request failed. Price history is still in the memo.",
    });
  } else if (liquidity.status === "empty") {
    gaps.push({
      id: "liquidity-empty",
      text: "The liquidity-events endpoint returned no rows for this pool.",
    });
  }

  const prefix = auth.mode === "keyed" ? "/onchain" : "";
  const sources: SourceRef[] = [
    source("pool", "Pool snapshot", `GET ${prefix}/networks/solana/pools/${address}`, auth.onchainHost),
    source("ohlcv", "Hourly OHLCV", `GET ${prefix}${ohlcvPath.split("?")[0]}`, auth.onchainHost),
    source("trades", "Recent trades", `GET ${prefix}${tradePath}`, auth.onchainHost),
    source(
      "token",
      "Base token info",
      `GET ${prefix}/networks/solana/tokens/${baseAddress || "{base}"}/info`,
      auth.onchainHost,
    ),
    source(
      "derivatives",
      "Derivatives tickers",
      `GET /derivatives?coin_ids=${perps.queried ?? "none"}&contract_type=perpetual`,
      auth.marketHost,
    ),
    source(
      "liquidity",
      "Liquidity events",
      auth.mode === "keyed"
        ? `GET ${prefix}/networks/solana/pools/${address}/liquidity_events`
        : "Not called. Analyst GET /onchain/networks/solana/pools/{pool}/liquidity_events",
      auth.mode === "keyed" ? auth.onchainHost : "pro-api.coingecko.com",
    ),
  ];

  const price = asNumber(attributes.base_token_price_usd) ?? last?.c ?? 0;
  if (!(price > 0)) return { ok: false, reason: "unavailable" };

  return {
    ok: true,
    bundle: {
      mode: auth.mode,
      address,
      name: asString(attributes.name) ?? `${base.symbol} / ${quote.symbol}`,
      dex: asString(dexAttr?.name) ?? dexLabel(dexRel),
      poolCreatedAt: created,
      poolAgeHours: created ? (fetchedSec - Date.parse(created) / 1000) / 3600 : null,
      base,
      quote,
      priceUsd: price,
      quotePriceUsd: asNumber(attributes.quote_token_price_usd),
      changeH1Pct: asNumber(change?.h1),
      changeH24Pct: asNumber(change?.h24),
      reserveUsd: asNumber(attributes.reserve_in_usd),
      volumeH1Usd: asNumber(volume?.h1),
      volumeH24Usd: asNumber(volume?.h24),
      buys24h: asNumber(txns?.buys),
      sells24h: asNumber(txns?.sells),
      fdvUsd: asNumber(attributes.fdv_usd),
      feePercent: feePercent(attributes.pool_fee_percentage),
      baseIsStable,
      quoteIsStable,
      perp: baseIsStable ? null : perps.perp,
      candles,
      trades: parseTrades(tradeResponse.body, baseAddress),
      liquidity,
      historyHours: first && last ? (last.t - first.t) / 3600 : null,
      lastCandleAgeHours: last ? (fetchedSec - last.t) / 3600 : null,
      sources,
      coverageGaps: gaps,
      fetchedAt,
    },
  };
}

async function loadPool(address: string): Promise<PoolLoad> {
  const primary = authFromEnv();
  const first = await assemble(address, primary);
  if (first.ok || first.reason === "not_found" || primary.mode === "public") return first;
  const fallback = await assemble(address, publicAuth());
  return fallback.ok ? fallback : first;
}

export async function getPool(address: string): Promise<PoolLoad> {
  "use cache";
  cacheLife({ stale: 20, revalidate: 45, expire: 180 });
  try {
    return await loadPool(address);
  } catch {
    console.error("pool load failed");
    return { ok: false, reason: "unavailable" };
  }
}

export async function searchPools(query: string): Promise<PoolSummary[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  const auth = authFromEnv();
  const path = `/search/pools?query=${encodeURIComponent(query)}&network=solana`;
  let response = await getJson(`${auth.onchain}${path}`, auth.headers);
  if ((response.status === 401 || response.status === 403) && auth.mode === "keyed") {
    const pub = publicAuth();
    response = await getJson(`${pub.onchain}${path}`, pub.headers);
  }
  const rows = asRecord(response.body)?.data;
  if (!Array.isArray(rows)) return [];
  return rows.map(summaryFromItem).filter((row): row is PoolSummary => row != null).slice(0, 8);
}

export async function getTrending(): Promise<PoolSummary[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  const auth = authFromEnv();
  const path = "/networks/solana/trending_pools?page=1";
  let response = await getJson(`${auth.onchain}${path}`, auth.headers);
  if ((response.status === 401 || response.status === 403) && auth.mode === "keyed") {
    const pub = publicAuth();
    response = await getJson(`${pub.onchain}${path}`, pub.headers);
  }
  const rows = asRecord(response.body)?.data;
  if (!Array.isArray(rows)) return [];
  return rows
    .map(summaryFromItem)
    .filter((row): row is PoolSummary => row != null && (row.reserveUsd ?? 0) > 0)
    .slice(0, 6);
}
