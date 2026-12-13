import type { Decision } from "@/lib/decision";
import type { Report } from "@/lib/engine";
import { formatPct, formatPrice, formatUsd, formatUtc } from "@/lib/format";
import type { Scenario } from "@/lib/scenarios";
import type { Assumptions, PoolBundle, PositionFlags } from "@/lib/types";

export const METHOD = [
  "This is a hypothetical position. CoinGecko reports pool price, volume, liquidity, and derivatives. It does not report your concentrated-liquidity ticks, your fee tier, or fees you have already earned. None of the fee numbers are realized revenue.",
  "Each historical row recenters the same range width on that window's first close and holds it there. It is a replay, not a forecast of the next week.",
  "Divergence versus hold is the end value of that position minus the value of still holding the tokens it started with. That is impermanent loss before fees. It depends on the end price. The path only affects fees and time in range.",
  "Value versus capital is the end value minus the dollars you put in, before fees. It can be largely negative while divergence versus hold is small, because holding the coins would have lost money too. The perp what-if is aimed at that price exposure.",
  "Estimated fees are candle volume × fee × your fee share, and only while the candle close is inside the range. The default fee share is capital ÷ (capital + reserve). It ignores how concentrated you are. Active liquidity at your ticks is not in the CoinGecko payload, so the default does not guess a boost.",
  "Exit slippage is a flat haircut you type. It is not a simulated curve.",
  "The hedge is a linear short of the base-token inventory at the start of the window. It does not match the curved payoff of the range, and it does not hedge a volatile quote token. Funding is the latest CoinGecko print, held constant, and kept as its own cashflow. A positive rate means the short receives. The interval is assumed to be 8 hours, or 1 hour if the venue name contains Hyperliquid. Historical funding is not in this memo.",
  "The call is a fixed rule list, in order: structural exit flags, then a hedge test on the steepest 72-hour drop, then reduce flags, otherwise watch. A reduce flag includes liquidity leaving during that stress window, when Analyst liquidity events overlap it. Sample data, a stablecoin base, or less than two days of candles lowers confidence.",
  "Liquidity events are Analyst-only and, on Solana, only PumpSwap and Meteora DAMM v2. Other DEXes get an explicit gap. Wallet addresses from those events are not stored.",
];

function line(label: string, value: string): string {
  return `- ${label}: ${value}`;
}

function scenarioLine(scenario: Scenario): string {
  return [
    `### ${scenario.name} (${scenario.kind})`,
    scenario.note,
    line("Price", `${formatPrice(scenario.startPrice)} → ${formatPrice(scenario.endPrice)} (${formatPct(scenario.priceChangePct)})`),
    line("Candles in range", `${scenario.candlesInRange} / ${scenario.candles}`),
    line("Value vs capital", formatUsd(scenario.valueVsCapitalUsd, true)),
    line("Estimated fees", formatUsd(scenario.feesUsd, true)),
    line("Divergence vs hold", formatUsd(scenario.divergenceUsd, true)),
    line("Exit haircut", formatUsd(-scenario.slippageUsd, true)),
    line("Net vs hold", formatUsd(scenario.lpNetUsd, true)),
    line("Hedge price offset", formatUsd(scenario.hedgePriceOffsetUsd, true)),
    line("Funding cashflow to the short", formatUsd(scenario.fundingCashflowUsd, true)),
    line("Combined vs hold", formatUsd(scenario.combinedUsd, true)),
    "",
  ].join("\n");
}

export function renderMemo(
  bundle: PoolBundle,
  assumptions: Assumptions,
  flags: PositionFlags,
  report: Report,
): string {
  const decision: Decision | null = report.decision;
  const lines = [
    `# PoolWise memo · ${bundle.name}`,
    "",
    "Read-only. Not a forecast, not realized PnL, and not an instruction to trade.",
    "",
    "Data by Coingecko API.",
    "",
    `Snapshot: ${formatUtc(bundle.fetchedAt)}`,
    `Mode: ${bundle.mode}`,
    "",
    "## Observed",
    line("Pool", bundle.address),
    line("DEX", bundle.dex ?? "—"),
    line("Price", formatPrice(bundle.priceUsd)),
    line("Reserve", formatUsd(bundle.reserveUsd)),
    line("Volume 24h", formatUsd(bundle.volumeH24Usd)),
    line("Base", `${bundle.base.symbol} ${bundle.base.coinId ?? "no coin id"}`),
    line("Quote", `${bundle.quote.symbol} ${bundle.quote.coinId ?? "no coin id"}`),
    line("Mint authority", bundle.base.mintAuthority ?? "not in payload"),
    line("Freeze authority", bundle.base.freezeAuthority ?? "not in payload"),
    line(
      "Perp",
      bundle.perp
        ? `${bundle.perp.market} ${bundle.perp.symbol} funding ${bundle.perp.fundingRatePercent}%`
        : "none applied",
    ),
    line(
      "Liquidity events",
      `${bundle.liquidity.status} · adds ${formatUsd(bundle.liquidity.addedUsd)} · removes ${formatUsd(bundle.liquidity.removedUsd)} · ${bundle.liquidity.eventCount} rows`,
    ),
    "",
    "## Your assumptions",
    line("Capital", formatUsd(assumptions.capitalUsd)),
    line("Range", `${formatPct(assumptions.lowerPct, 2)} to ${formatPct(assumptions.upperPct, 2)} around each window's start`),
    line("Fee", `${assumptions.feePercent}% ${flags.feeIsObserved ? "(from the pool payload)" : "(assumed)"}`),
    line(
      "Fee share",
      `${assumptions.feeSharePct}% of pool fees while in range ${flags.feeShareIsDefault ? "(reserve pro-rata default)" : "(set by you)"}`,
    ),
    line("Exit slippage", `${assumptions.slippageBps} bps`),
    line("Hedge ratio", `${assumptions.hedgeRatioPct}% of entry base inventory`),
    "",
    "## Derived call",
    decision
      ? `${decision.action.toUpperCase()} · ${decision.confidence} confidence · rule ${decision.rule}\n\n${decision.headline}`
      : report.errors.join("\n"),
    "",
    "## Scenarios",
    "",
    ...report.scenarios.map(scenarioLine),
    "## Why",
    ...(decision?.signals.map((signal) => `- (${signal.level}) ${signal.text}`) ?? []),
    "",
    "## Gaps",
    ...bundle.coverageGaps.map((gap) => `- ${gap.text}`),
    "",
    "## Method",
    ...METHOD.map((paragraph) => paragraph),
    "",
    "## Sources",
    ...bundle.sources.map((source) => `- ${source.label}: ${source.endpoint} on ${source.host}`),
    "",
  ];
  return lines.join("\n");
}
