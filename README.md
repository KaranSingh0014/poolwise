# PoolWise

A read-only memo for one Solana liquidity pool. It lines up recorded price, volume, and liquidity with a position you describe, then asks whether a perp short would have offset a past drop without the funding eating the offset.

The call is one of **watch**, **reduce**, **hedge**, or **exit**. It is a rule list with the evidence attached. It is not a forecast, not realized profit, and not an instruction to trade. PoolWise does not send transactions.

## Run it

```bash
npm install
npm run dev
```

Open the app on port 3457. Search a Solana pool, paste a pool address, or start from SOL/USDC or Bonk/SOL. The sample memo at `/preview` works with no network.

```bash
npm test
npm run lint
npm run build
```

## How Coingecko API is used

Live memos call CoinGecko from the server. The browser never sees the key.

- Pool snapshot, hourly OHLCV, recent trades, and token info come from the onchain API. With a key those reads go to `pro-api.coingecko.com` (or `api.coingecko.com` when `COINGECKO_API_TIER=demo`). With no key they use the public GeckoTerminal host.
- Derivatives tickers supply funding rate and open interest for a matched perpetual. Wrapped SOL is queried as coin id `solana`. If nothing matches, no hedge is assumed.
- Liquidity events (`/onchain/networks/solana/pools/{address}/liquidity_events`) are Analyst-only and, on Solana, only return for PumpSwap and Meteora DAMM v2. Other DEXes and a missing key are labeled gaps. Wallet addresses from those events are not stored.
- The memo’s “Show the API” control prints the endpoint, field, and host under each figure. Live screens say “Data by Coingecko API.”

## How Solana is used

The product is a Solana pool memo. Network id is `solana`. You paste a pool address or pick a Solana pool from search and trending. Token safety (mint authority, freeze authority, honeypot flag, GT score) is read from that pool’s base token. The position itself stays hypothetical: CoinGecko does not report a wallet’s concentrated-liquidity ticks, so PoolWise does not send a transaction or connect a wallet.

## CoinGecko

Live pools use CoinGecko’s onchain data (GeckoTerminal) and the derivatives ticker list. Put a key in the server environment, never in client code:

```bash
cp .env.example .env.local
```

`COINGECKO_API_KEY` is read only on the server. Analyst and pro keys use `https://pro-api.coingecko.com` and the `x-cg-pro-api-key` header. Demo keys need `COINGECKO_API_TIER=demo`.

With no key, PoolWise uses the public GeckoTerminal API for pools and the public CoinGecko API for derivatives. If those fail, the pool page says so. The sample memo is labeled as fiction.

Show **Data by Coingecko API** on every live memo. Do not commit a key.

## What a number is

- **Observed.** Reserve, volume, swaps, token flags, candles, and a funding print, each with the endpoint that produced it.
- **Your assumptions.** Capital, range width, fee tier (unless the pool payload included one), fee share, exit slippage, and hedge ratio. CoinGecko does not know your concentrated-liquidity ticks or accrued fees.
- **Derived estimates.** Replays of that range on recorded windows, plus a flat illustration. Fees are volume × fee × your share, only while the candle close is inside the range. They are not called realized. Divergence versus hold is impermanent loss before fees. The hedge is a linear short of the base inventory. Funding is the latest print, held constant, and shown as its own cashflow.

The default fee share is capital ÷ (capital + reserve). It does not invent a concentration boost, because active liquidity at your ticks is not in the payload.

A positive funding rate means the short receives. The interval is assumed to be 8 hours, or 1 hour when the venue name contains Hyperliquid. Wrapped SOL is matched to the `solana` derivatives id, and the memo says so. If no perp matches, none is assumed.

## Share

Copy link stores the position in the query string. Copy memo and Download write the same arithmetic, the snapshot time, and the sources as Markdown. Print uses the browser.
