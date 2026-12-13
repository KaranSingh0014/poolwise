const STABLE_IDS = new Set([
  "usd-coin",
  "tether",
  "dai",
  "paypal-usd",
  "usds",
  "first-digital-usd",
  "ethena-usde",
  "usd1-wlfi",
  "frax",
  "true-usd",
  "usdh",
]);

const STABLE_SYMBOLS = new Set([
  "USDC",
  "USDT",
  "DAI",
  "PYUSD",
  "USDS",
  "FDUSD",
  "USDE",
  "USD1",
  "FRAX",
  "TUSD",
  "UXD",
  "USDH",
]);

export function isStableToken(token: {
  coinId: string | null;
  symbol: string;
}): boolean {
  if (token.coinId && STABLE_IDS.has(token.coinId)) return true;
  return STABLE_SYMBOLS.has(token.symbol.replace(/^\$/, "").toUpperCase());
}

/** Perps list SOL, not the wrapped-SOL token id GeckoTerminal returns. */
export const PERP_COIN_ALIASES: Record<string, { id: string; note: string }> = {
  "wrapped-solana": {
    id: "solana",
    note: "The pool token's CoinGecko id is wrapped-solana, which has no derivatives listing. These perps are matched to solana.",
  },
};
