export const STARTERS = [
  {
    address: "B9QY4sJCyt6XRDSFdaGqpvKwXchQerC7LRmUpfoJoEma",
    name: "NBR / SOL",
    role: "Long tail",
    note: "PumpSwap, created 12 Dec 2026. No CoinGecko coin id, so no perp is applied. Liquidity events can load when an Analyst key is set. Both tokens move.",
  },
  {
    address: "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE",
    name: "SOL / USDC",
    role: "Hedge comparison",
    note: "Orca. Deep reserve, stable quote, SOL perps are listed. Liquidity events are not published for Orca, and the memo says so.",
  },
  {
    address: "5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9",
    name: "Bonk / SOL",
    role: "Both volatile",
    note: "Orca. The USD replay mixes two moving tokens. BONK perps may be listed. Liquidity events do not cover Orca.",
  },
] as const;
