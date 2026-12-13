"use client";

import { useState } from "react";

import { HedgeCurve } from "@/components/hedge-curve";
import { PriceChart } from "@/components/price-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  assumptionsToQuery,
  defaultAssumptions,
  parseLoose,
  type InitialPosition,
} from "@/lib/assumptions";
import type { Action } from "@/lib/decision";
import { hedgeCurve, rebalanceMove } from "@/lib/desk";
import { buildReport } from "@/lib/engine";
import {
  formatCompact,
  formatCount,
  formatHours,
  formatInput,
  formatPct,
  formatPrice,
  formatUsd,
  formatUtc,
} from "@/lib/format";
import { defaultFeeSharePct } from "@/lib/lp-math";
import { METHOD, renderMemo } from "@/lib/memo";
import { isSolanaAddress } from "@/lib/address";
import type { PoolBundle } from "@/lib/types";

const STAMP: Record<Action, string> = {
  watch: "border-[#7ee7ff] text-[#7ee7ff] shadow-[0_0_28px_rgb(126_231_255/0.22)]",
  reduce: "border-[#ffc56b] text-[#ffc56b] shadow-[0_0_28px_rgb(255_197_107/0.18)]",
  hedge: "border-[#c9b6ff] text-[#c9b6ff] shadow-[0_0_28px_rgb(201_182_255/0.22)]",
  exit: "border-[#ff6b7a] text-[#ff6b7a] shadow-[0_0_28px_rgb(255_107_122/0.22)]",
};

const FIELD: Record<string, { sourceId: string; field: string }> = {
  "obs-freshness": { sourceId: "pool", field: "fetched at request time" },
  "obs-price": { sourceId: "pool", field: "base_token_price_usd · price_change_percentage" },
  "obs-reserve": { sourceId: "pool", field: "reserve_in_usd" },
  "obs-volume": { sourceId: "pool", field: "volume_usd.h24 · volume_usd.h1" },
  "obs-txns": { sourceId: "pool", field: "transactions.h24" },
  "obs-fee": { sourceId: "pool", field: "pool_fee_percentage" },
  "obs-quote": { sourceId: "pool", field: "quote_token" },
  "obs-gt": { sourceId: "token", field: "gt_score · holders.count" },
  "obs-mint": { sourceId: "token", field: "mint_authority · freeze_authority" },
  "obs-freeze": { sourceId: "token", field: "freeze_authority" },
  "obs-honeypot": { sourceId: "token", field: "is_honeypot · holders.distribution_percentage.top_10" },
  "obs-chart": { sourceId: "ohlcv", field: "ohlcv_list [t, o, h, l, c, v]" },
  "obs-perp": { sourceId: "derivatives", field: "funding_rate · open_interest" },
  "obs-liquidity": { sourceId: "liquidity", field: "kind · volume_in_usd · block_timestamp" },
};

export function PoolConsole({
  bundle,
  initial,
}: {
  bundle: PoolBundle;
  initial: InitialPosition;
}) {
  const [capital, setCapital] = useState(formatInput(initial.assumptions.capitalUsd, 2));
  const [lower, setLower] = useState(formatInput(initial.assumptions.lowerPct, 2));
  const [upper, setUpper] = useState(formatInput(initial.assumptions.upperPct, 2));
  const [fee, setFee] = useState(formatInput(initial.assumptions.feePercent, 4));
  const [share, setShare] = useState(formatInput(initial.assumptions.feeSharePct, 4));
  const [slip, setSlip] = useState(formatInput(initial.assumptions.slippageBps, 1));
  const [hedge, setHedge] = useState(formatInput(initial.assumptions.hedgeRatioPct, 1));
  const [altLower, setAltLower] = useState("-8");
  const [altUpper, setAltUpper] = useState("15");
  const [shareTouched, setShareTouched] = useState(!initial.flags.feeShareIsDefault);
  const [feeTouched, setFeeTouched] = useState(!initial.flags.feeIsObserved);
  const [hit, setHit] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [showApi, setShowApi] = useState(true);

  const capitalUsd = parseLoose(capital);
  const autoShare =
    capitalUsd != null ? defaultFeeSharePct(capitalUsd, bundle.reserveUsd) : 0;
  const shareValue = shareTouched ? share : formatInput(autoShare, 4);

  const assumptions = {
    capitalUsd: capitalUsd ?? Number.NaN,
    lowerPct: parseLoose(lower) ?? Number.NaN,
    upperPct: parseLoose(upper) ?? Number.NaN,
    feePercent: parseLoose(fee) ?? Number.NaN,
    feeSharePct: parseLoose(shareValue) ?? Number.NaN,
    slippageBps: parseLoose(slip) ?? Number.NaN,
    hedgeRatioPct: bundle.perp ? (parseLoose(hedge) ?? Number.NaN) : 0,
  };
  const flags = {
    feeShareIsDefault: !shareTouched,
    feeIsObserved: bundle.feePercent != null && !feeTouched,
  };

  const report = buildReport({
    mode: bundle.mode,
    assumptions,
    flags,
    candles: bundle.candles,
    reserveUsd: bundle.reserveUsd,
    perp: bundle.perp,
    baseIsStable: bundle.baseIsStable,
    quoteIsStable: bundle.quoteIsStable,
    baseSymbol: bundle.base.symbol,
    quoteSymbol: bundle.quote.symbol,
    mintAuthority: bundle.base.mintAuthority,
    freezeAuthority: bundle.base.freezeAuthority,
    honeypot: bundle.base.honeypot,
    gtScore: bundle.base.gtScore,
    historyHours: bundle.historyHours,
    lastCandleAgeHours: bundle.lastCandleAgeHours,
    liquidity: bundle.liquidity,
  });

  const lowerN = parseLoose(lower);
  const upperN = parseLoose(upper);
  const rangeOk = lowerN != null && upperN != null && lowerN < 0 && upperN > 0 && lowerN >= -90 && upperN <= 400;
  const bandLow = rangeOk ? bundle.priceUsd * (1 + lowerN / 100) : null;
  const bandHigh = rangeOk ? bundle.priceUsd * (1 + upperN / 100) : null;
  const altLowerN = parseLoose(altLower);
  const altUpperN = parseLoose(altUpper);
  const altOk =
    altLowerN != null &&
    altUpperN != null &&
    altLowerN < 0 &&
    altUpperN > 0 &&
    altLowerN >= -90 &&
    altUpperN <= 400;
  const altReport =
    report.ready && altOk
      ? buildReport({
          mode: bundle.mode,
          assumptions: { ...assumptions, lowerPct: altLowerN, upperPct: altUpperN },
          flags,
          candles: bundle.candles,
          reserveUsd: bundle.reserveUsd,
          perp: bundle.perp,
          baseIsStable: bundle.baseIsStable,
          quoteIsStable: bundle.quoteIsStable,
          baseSymbol: bundle.base.symbol,
          quoteSymbol: bundle.quote.symbol,
          mintAuthority: bundle.base.mintAuthority,
          freezeAuthority: bundle.base.freezeAuthority,
          honeypot: bundle.base.honeypot,
          gtScore: bundle.base.gtScore,
          historyHours: bundle.historyHours,
          lastCandleAgeHours: bundle.lastCandleAgeHours,
          liquidity: bundle.liquidity,
        })
      : null;
  const move =
    report.ready && altOk
      ? rebalanceMove({
          price: bundle.priceUsd,
          capitalUsd: assumptions.capitalUsd,
          fromLowerPct: assumptions.lowerPct,
          fromUpperPct: assumptions.upperPct,
          toLowerPct: altLowerN,
          toUpperPct: altUpperN,
          slippageBps: assumptions.slippageBps,
        })
      : null;
  const curve =
    rangeOk && capitalUsd != null
      ? hedgeCurve({
          entry: bundle.priceUsd,
          lowerPct: lowerN,
          upperPct: upperN,
          capitalUsd,
          hedgeRatioPct: bundle.perp ? (parseLoose(hedge) ?? 0) : 0,
        })
      : [];
  const currentPrimary = report.scenarios.find((scenario) => scenario.id === report.primaryId) ?? null;
  const nextPrimary = altReport?.scenarios.find((scenario) => scenario.id === altReport.primaryId) ?? null;
  const stress = report.scenarios.find((scenario) => scenario.id === report.stressId) ?? null;
  const turnover =
    bundle.reserveUsd && bundle.volumeH24Usd
      ? bundle.volumeH24Usd / bundle.reserveUsd
      : null;

  function apiLine(id: string): string | null {
    const spec = FIELD[id];
    if (!spec) return null;
    const source = bundle.sources.find((item) => item.id === spec.sourceId);
    if (!source) return spec.field;
    return `${source.endpoint} · ${spec.field} · ${source.host}`;
  }

  function focusEvidence(id: string) {
    const node = document.getElementById(id);
    if (!node) return;
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    setHit(id);
  }

  function reset() {
    const next = defaultAssumptions(bundle);
    setCapital(formatInput(next.capitalUsd, 2));
    setLower(formatInput(next.lowerPct, 2));
    setUpper(formatInput(next.upperPct, 2));
    setFee(formatInput(next.feePercent, 4));
    setShare(formatInput(next.feeSharePct, 4));
    setSlip(formatInput(next.slippageBps, 1));
    setHedge(formatInput(next.hedgeRatioPct, 1));
    setShareTouched(false);
    setFeeTouched(bundle.feePercent == null);
  }

  async function copyLink() {
    if (!report.ready) return;
    const url = new URL(window.location.href);
    url.search = assumptionsToQuery(assumptions, flags);
    await navigator.clipboard.writeText(url.toString());
    setCopied("link");
  }

  async function copyMemo() {
    if (!report.ready) return;
    await navigator.clipboard.writeText(renderMemo(bundle, assumptions, flags, report));
    setCopied("memo");
  }

  function downloadMemo() {
    if (!report.ready) return;
    const blob = new Blob([renderMemo(bundle, assumptions, flags, report)], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `poolwise-${bundle.base.symbol}-${bundle.quote.symbol}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <header>
        {bundle.mode === "sample" ? (
          <p className="mb-3 border border-[#ffc56b]/50 bg-[#24180c] px-3 py-2 text-sm">
            Sample data. These figures are invented so you can read the memo. They are not a
            CoinGecko snapshot and not a pool you can trade.
          </p>
        ) : (
          <p className="mb-3 text-sm">
            <span className="font-medium">Data by Coingecko API.</span>{" "}
            <span className="text-muted-foreground">
              {bundle.mode === "keyed"
                ? "Reads use a server-side CoinGecko key."
                : "Onchain history is from GeckoTerminal’s public API. Derivatives are from CoinGecko’s public API. No key is set on this server."}
            </span>
          </p>
        )}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
              {bundle.dex ?? "Solana pool"} · {bundle.base.symbol}/{bundle.quote.symbol}
            </p>
            <h1 className="font-heading text-4xl tracking-tight sm:text-5xl">{bundle.name}</h1>
            <p id="obs-freshness" className={`mt-2 text-sm text-muted-foreground ${hit === "obs-freshness" ? "evidence-hit" : ""}`}>
              Snapshot {formatUtc(bundle.fetchedAt)}
              {bundle.lastCandleAgeHours != null
                ? ` · last candle ${formatHours(bundle.lastCandleAgeHours)} before that`
                : ""}
              {bundle.historyHours != null ? ` · ${formatHours(bundle.historyHours)} of candles` : ""}
            </p>
            {showApi ? <p className="mt-1 break-all font-mono text-[11px] text-[#7ee7ff]/80">{apiLine("obs-freshness")}</p> : null}
          </div>
          <div className="no-print flex flex-wrap gap-2">
            {isSolanaAddress(bundle.address) ? (
              <Button
                variant="outline"
                nativeButton={false}
                render={
                  <a
                    href={`https://www.geckoterminal.com/solana/pools/${bundle.address}`}
                    target="_blank"
                    rel="noreferrer"
                  />
                }
              >
                GeckoTerminal
              </Button>
            ) : null}
            <Button variant="outline" onClick={copyLink} disabled={!report.ready}>
              {copied === "link" ? "Link copied" : "Copy link"}
            </Button>
            <Button variant="outline" onClick={copyMemo} disabled={!report.ready}>
              {copied === "memo" ? "Memo copied" : "Copy memo"}
            </Button>
            <Button variant="outline" onClick={downloadMemo} disabled={!report.ready}>
              Download
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              Print
            </Button>
            <Button variant={showApi ? "default" : "outline"} onClick={() => setShowApi((value) => !value)}>
              {showApi ? "API on" : "Show the API"}
            </Button>
          </div>
        </div>
      </header>

      <section className="border border-[#c9b6ff]/30 bg-[#14101f] p-4 sm:p-5" aria-live="polite">
        <p className="text-[11px] uppercase tracking-[0.16em] text-[#c9b6ff]">Derived estimate</p>
        {report.decision ? (
          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
            <div
              className={`inline-block w-fit border px-4 py-2 font-heading text-4xl uppercase tracking-[0.18em] ${STAMP[report.decision.action]}`}
            >
              {report.decision.action}
            </div>
            <div>
              <p className="text-sm uppercase tracking-[0.14em] text-muted-foreground">
                {report.decision.confidence} confidence · rule {report.decision.rule}
              </p>
              <p className="mt-1 max-w-3xl text-lg leading-7">{report.decision.headline}</p>
            </div>
          </div>
        ) : (
          <div className="mt-2">
            <p>Fix the position fields before the memo will make a call.</p>
            <ul className="mt-2 list-disc pl-5 text-sm text-[#ff8b96]">
              {report.errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="band-observed p-4 sm:p-5">
        <p className="text-[11px] uppercase tracking-[0.16em] text-[#7ee7ff]">Observed</p>
        <h2 className="font-heading mt-1 text-2xl">What the snapshot actually says</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric id="obs-price" hit={hit} showApi={showApi} api={apiLine("obs-price")} label="Base price" value={formatPrice(bundle.priceUsd)} detail={`${formatPct(bundle.changeH1Pct)} 1h · ${formatPct(bundle.changeH24Pct)} 24h`} />
          <Metric id="obs-reserve" hit={hit} showApi={showApi} api={apiLine("obs-reserve")} label="Reserve" value={formatCompact(bundle.reserveUsd)} detail={turnover != null ? `24h volume is ${turnover.toFixed(2)}× reserve` : "Reserve in USD"} />
          <Metric id="obs-volume" hit={hit} showApi={showApi} api={apiLine("obs-volume")} label="Volume" value={formatCompact(bundle.volumeH24Usd)} detail={`${formatCompact(bundle.volumeH1Usd)} in the last hour`} />
          <Metric id="obs-txns" hit={hit} showApi={showApi} api={apiLine("obs-txns")} label="Swaps, 24h" value={formatCount((bundle.buys24h ?? 0) + (bundle.sells24h ?? 0))} detail={`${formatCount(bundle.buys24h)} buys · ${formatCount(bundle.sells24h)} sells`} />
          <Metric id="obs-fee" hit={hit} showApi={showApi} api={apiLine("obs-fee")} label="Pool fee" value={bundle.feePercent != null ? `${bundle.feePercent}%` : "Not in payload"} detail={bundle.feePercent != null ? "Read from pool_fee_percentage" : "You have to assume a fee tier"} />
          <Metric id="obs-quote" hit={hit} showApi={showApi} api={apiLine("obs-quote")} label="Quote" value={bundle.quote.symbol} detail={bundle.quoteIsStable ? "Treated as a stablecoin" : "Not a stablecoin"} />
          <Metric id="obs-gt" hit={hit} showApi={showApi} api={apiLine("obs-gt")} label="GT score" value={bundle.base.gtScore != null ? bundle.base.gtScore.toFixed(0) : "—"} detail={bundle.base.holders != null ? `${formatCount(bundle.base.holders)} holders` : "Token info"} />
          <Metric id="obs-mint" hit={hit} showApi={showApi} api={apiLine("obs-mint")} label="Mint authority" value={bundle.base.mintAuthority ?? "Unknown"} detail={`Freeze: ${bundle.base.freezeAuthority ?? "unknown"}`} />
        </div>
        <p id="obs-freeze" className="sr-only">Freeze authority {bundle.base.freezeAuthority ?? "unknown"}</p>
        <p id="obs-honeypot" className="mt-3 text-sm text-muted-foreground">
          Honeypot flag: {bundle.base.honeypot ?? "not in payload"}.
          {bundle.base.top10Pct != null ? ` Top 10 holders: ${bundle.base.top10Pct.toFixed(1)}%.` : ""}
          {bundle.poolAgeHours != null ? ` Pool age at snapshot: ${formatHours(bundle.poolAgeHours)}.` : ""}
          {bundle.fdvUsd != null ? ` FDV ${formatCompact(bundle.fdvUsd)}.` : ""}
        </p>

        <div id="obs-chart" className={`mt-5 bg-white/5 p-3 ${hit === "obs-chart" ? "evidence-hit" : ""}`}>
          <PriceChart
            candles={bundle.candles}
            lowerPct={rangeOk ? lowerN : null}
            upperPct={rangeOk ? upperN : null}
            stressStart={stress?.windowStart ?? null}
            stressEnd={stress?.windowEnd ?? null}
          />
          {showApi ? <p className="mt-2 break-all font-mono text-[11px] text-[#7ee7ff]/80">{apiLine("obs-chart")}</p> : null}
        </div>

        {bundle.trades.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="mb-2 text-left text-xs uppercase tracking-[0.14em] text-muted-foreground">
                Recent swaps in the snapshot. Not your trades.
              </caption>
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="py-1 pr-3 font-medium">Time</th>
                  <th className="py-1 pr-3 font-medium">Side</th>
                  <th className="py-1 pr-3 font-medium">Size</th>
                  <th className="py-1 font-medium">Price</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {bundle.trades.map((trade) => (
                  <tr key={`${trade.t}-${trade.volumeUsd}`} className="border-t border-white/10">
                    <td className="py-1.5 pr-3">{formatUtc(trade.t)}</td>
                    <td className="py-1.5 pr-3">{trade.kind}</td>
                    <td className="py-1.5 pr-3">{formatUsd(trade.volumeUsd)}</td>
                    <td className="py-1.5">{formatPrice(trade.priceUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        <div id="obs-perp" className={`mt-4 border border-[#7ee7ff]/25 bg-white/5 p-3 ${hit === "obs-perp" ? "evidence-hit" : ""}`}>
          <h3 className="text-sm font-medium">Perp coverage</h3>
          {bundle.perp ? (
            <p className="mt-1 text-sm">
              {bundle.perp.market} {bundle.perp.symbol}. Funding {bundle.perp.fundingRatePercent.toFixed(4)}%
              per assumed {bundle.perp.fundingIntervalHours}h interval. Open interest {formatCompact(bundle.perp.openInterestUsd)}.
              {bundle.perp.otherPerpCount > 0
                ? ` ${bundle.perp.otherPerpCount} other perp markets traded in the last day.`
                : ""}
              {bundle.perp.aliasNote ? ` ${bundle.perp.aliasNote}` : ""}
              {bundle.perp.lastTradedAt ? ` Last trade ${formatUtc(bundle.perp.lastTradedAt)}.` : ""}
            </p>
          ) : (
            <p className="mt-1 text-sm">
              No perpetual is applied to this memo. A missing match is not proof that no venue lists one.
            </p>
          )}
          {showApi ? <p className="mt-2 break-all font-mono text-[11px] text-[#7ee7ff]/80">{apiLine("obs-perp")}</p> : null}
        </div>

        <div id="obs-liquidity" className={`mt-4 border border-[#7ee7ff]/25 bg-white/5 p-3 ${hit === "obs-liquidity" ? "evidence-hit" : ""}`}>
          <h3 className="text-sm font-medium">Liquidity events</h3>
          <p className="mt-1 text-sm">
            {bundle.liquidity.status === "loaded" || bundle.liquidity.status === "sample"
              ? `${bundle.liquidity.eventCount} rows. Adds ${formatUsd(bundle.liquidity.addedUsd)}. Removes ${formatUsd(bundle.liquidity.removedUsd)}.`
              : bundle.liquidity.status === "needs_key"
                ? "Not loaded. This read needs a CoinGecko Analyst key, and it only exists for PumpSwap and Meteora DAMM v2."
                : bundle.liquidity.status === "unsupported"
                  ? "This DEX is outside that endpoint. PumpSwap and Meteora DAMM v2 are the Solana venues it covers."
                  : bundle.liquidity.status === "empty"
                    ? "The endpoint returned no rows."
                    : bundle.liquidity.status === "failed"
                      ? "The request failed. Price history is still above."
                      : "Sample rows, invented for this memo."}
            {bundle.liquidity.coveredFrom && bundle.liquidity.coveredTo
              ? ` Covered ${formatUtc(bundle.liquidity.coveredFrom)} to ${formatUtc(bundle.liquidity.coveredTo)}.`
              : ""}
          </p>
          {bundle.liquidity.events.length > 0 ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th className="py-1 pr-3 font-medium">Time</th>
                    <th className="py-1 pr-3 font-medium">Kind</th>
                    <th className="py-1 font-medium">USD</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {bundle.liquidity.events.slice(0, 6).map((event) => (
                    <tr key={`${event.t}-${event.kind}-${event.volumeUsd}`} className="border-t border-white/10">
                      <td className="py-1.5 pr-3">{formatUtc(event.t)}</td>
                      <td className="py-1.5 pr-3">{event.kind}</td>
                      <td className="whitespace-nowrap py-1.5">{formatUsd(event.volumeUsd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {showApi ? <p className="mt-2 break-all font-mono text-[11px] text-[#7ee7ff]/80">{apiLine("obs-liquidity")}</p> : null}
        </div>
      </section>

      <section className="band-assumptions p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#ffc56b]">Your assumptions</p>
            <h2 className="font-heading mt-1 text-2xl">The position you are testing</h2>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              This is not read from a wallet. Replays place this same width around each window’s
              starting price.
              {bandLow != null && bandHigh != null
                ? ` Around the latest price, that is ${formatPrice(bandLow)} to ${formatPrice(bandHigh)}.`
                : " The range has to sit below and above the start price before it can be drawn."}
            </p>
          </div>
          <Button variant="outline" className="no-print" onClick={reset}>
            Reset
          </Button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field id="capital" label="Capital, USD" value={capital} onChange={setCapital} />
          <Field id="lower" label="Lower edge, % from start" value={lower} onChange={setLower} />
          <Field id="upper" label="Upper edge, % from start" value={upper} onChange={setUpper} />
          <Field
            id="fee"
            label={flags.feeIsObserved ? "Fee, % (from the pool)" : "Fee, % (assumed)"}
            value={fee}
            onChange={(value) => {
              setFeeTouched(true);
              setFee(value);
            }}
          />
          <Field
            id="share"
            label={flags.feeShareIsDefault ? "Fee share, % of pool fees (default)" : "Fee share, % of pool fees"}
            value={shareValue}
            onChange={(value) => {
              setShareTouched(true);
              setShare(value);
            }}
          />
          <Field id="slip" label="Exit slippage, bps" value={slip} onChange={setSlip} />
        </div>
        <div className="mt-4 max-w-md">
          <Label htmlFor="hedge">
            Hedge ratio, % of entry {bundle.base.symbol} inventory
            {bundle.perp ? "" : " (no perp applied)"}
          </Label>
          <div className="mt-3 flex items-center gap-3">
            <Slider
              min={0}
              max={100}
              step={5}
              value={[parseLoose(hedge) ?? 0]}
              disabled={!bundle.perp}
              onValueChange={(value) => {
                const next = Array.isArray(value) ? value[0] : value;
                if (typeof next === "number") setHedge(String(next));
              }}
              className="flex-1"
            />
            <Input
              id="hedge"
              value={bundle.perp ? hedge : "0"}
              disabled={!bundle.perp}
              onChange={(event) => setHedge(event.target.value)}
              className="h-10 w-20 bg-input font-mono"
              inputMode="decimal"
            />
          </div>
        </div>
        {report.errors.length > 0 ? (
          <ul className="mt-4 list-disc pl-5 text-sm text-[#ff8b96]">
            {report.errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="band-estimates p-4 sm:p-5">
        <p className="text-[11px] uppercase tracking-[0.16em] text-[#c9b6ff]">Derived estimates</p>
        <h2 className="font-heading mt-1 text-2xl">Replays under those assumptions</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Net versus hold can look small while the position is still down in dollars, because
          holding the coins would have been down too. The hedge offset is the dollar effect of
          the short. Funding is not folded into that offset.
        </p>
        {report.scenarios.length === 0 ? (
          <p className="mt-4 text-sm">No replay until the position fields are valid.</p>
        ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <caption className="sr-only">
              Scenario comparison of fees, divergence, and a separate hedge what-if
            </caption>
            <thead className="text-xs text-muted-foreground">
              <tr>
                {[
                  "Scenario",
                  "Price",
                  "In range",
                  "Value vs capital",
                  "Est. fees",
                  "Vs hold",
                  "Net vs hold",
                  "Hedge offset",
                  "Funding",
                  "Combined",
                ].map((heading) => (
                  <th key={heading} className="px-2 py-2 font-medium">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody className="font-mono text-[13px]">
              {report.scenarios.map((scenario) => (
                <tr key={scenario.id} className="border-t border-white/10 align-top">
                  <th className="px-2 py-2 text-left font-sans font-medium">
                    {scenario.name}
                    {scenario.id === report.primaryId ? <Badge variant="outline" className="ml-2">Primary</Badge> : null}
                    {scenario.id === report.stressId ? <Badge variant="outline" className="ml-2">Stress</Badge> : null}
                    <span className="mt-1 block font-sans text-xs font-normal text-muted-foreground">{scenario.note}</span>
                  </th>
                  <td className="whitespace-nowrap px-2 py-2">{formatPct(scenario.priceChangePct)}</td>
                  <td className="whitespace-nowrap px-2 py-2">{formatPct(scenario.inRangeShare * 100, 0)}</td>
                  <td className="whitespace-nowrap px-2 py-2">{formatUsd(scenario.valueVsCapitalUsd, true)}</td>
                  <td className="whitespace-nowrap px-2 py-2">{formatUsd(scenario.feesUsd, true)}</td>
                  <td className="whitespace-nowrap px-2 py-2">{formatUsd(scenario.divergenceUsd, true)}</td>
                  <td className="whitespace-nowrap px-2 py-2">{formatUsd(scenario.lpNetUsd, true)}</td>
                  <td className="whitespace-nowrap px-2 py-2">{formatUsd(scenario.hedgePriceOffsetUsd, true)}</td>
                  <td className="whitespace-nowrap px-2 py-2">{formatUsd(scenario.fundingCashflowUsd, true)}</td>
                  <td className="whitespace-nowrap px-2 py-2">{formatUsd(scenario.combinedUsd, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}

        <div id="rebalance" className="le-card mt-6 p-4 sm:p-5">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#60a5fa]">Rebalance simulator</p>
          <h3 className="font-heading mt-1 text-2xl">Compare this range with another</h3>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Same capital, same history, a different band. The swap figure is how much base token
            you would trade at the latest price to hold the new mix, haircut by your slippage.
            It is not a routed quote, and nothing is sent.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field id="alt-lower" label="New lower edge, % from latest" value={altLower} onChange={setAltLower} />
            <Field id="alt-upper" label="New upper edge, % from latest" value={altUpper} onChange={setAltUpper} />
          </div>
          {move && currentPrimary && nextPrimary ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metric id="reb-swap" hit={hit} showApi={false} api={null} label="Base to swap" value={formatUsd(move.swapUsd)} detail={`${formatUsd(move.slippageUsd)} slippage at ${formatInput(assumptions.slippageBps, 1)} bps`} />
              <Metric id="reb-in" hit={hit} showApi={false} api={null} label="In range, primary" value={`${(currentPrimary.inRangeShare * 100).toFixed(0)}% → ${(nextPrimary.inRangeShare * 100).toFixed(0)}%`} detail="Current band, then the new band" />
              <Metric id="reb-fees" hit={hit} showApi={false} api={null} label="Est. fees, primary" value={formatUsd(nextPrimary.feesUsd, true)} detail={`Current band ${formatUsd(currentPrimary.feesUsd, true)}`} />
              <Metric id="reb-div" hit={hit} showApi={false} api={null} label="Vs hold, primary" value={formatUsd(nextPrimary.divergenceUsd, true)} detail={`Current band ${formatUsd(currentPrimary.divergenceUsd, true)}`} />
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">Both ranges have to sit below and above the price.</p>
          )}
        </div>

        <div id="hedge-curve" className="le-card mt-4 p-4 sm:p-5">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#60a5fa]">Hedge calculator</p>
          <h3 className="font-heading mt-1 text-2xl">Value across prices</h3>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Cyan is the concentrated position versus the dollars you put in. Violet is the short’s
            price offset. Gold is the two added. Fees and funding are not on these lines. Funding
            stays in the table above.
          </p>
          <div className="mt-4">
            <HedgeCurve points={curve} entry={bundle.priceUsd} lower={bandLow} upper={bandHigh} />
          </div>
        </div>

        {report.decision ? (
          <div className="mt-6">
            <h3 className="font-heading text-xl">Why this call</h3>
            <ul className="mt-3 space-y-2">
              {report.decision.signals.map((signal) => (
                <li key={signal.id} className="flex gap-3 text-sm">
                  <span className="w-16 shrink-0 uppercase tracking-wide text-muted-foreground">{signal.level}</span>
                  <span>
                    {signal.text}{" "}
                    {signal.evidence.map((id) => (
                      <button
                        key={id}
                        type="button"
                        className="no-print mr-2 underline decoration-[#7ee7ff] underline-offset-2"
                        onClick={() => focusEvidence(id)}
                      >
                        {id.replace("obs-", "")}
                      </button>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {bundle.coverageGaps.length > 0 ? (
          <div className="mt-6">
            <h3 className="font-heading text-xl">Coverage gaps</h3>
            <ul className="mt-2 list-disc pl-5 text-sm">
              {bundle.coverageGaps.map((gap) => (
                <li key={gap.id}>{gap.text}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-medium">Method, in plain language</summary>
          <div className="mt-3 space-y-2 text-sm leading-6">
            {METHOD.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </details>

        <div className="mt-6">
          <h3 className="text-sm font-medium">Sources</h3>
          <ul className="mt-2 space-y-1 break-all font-mono text-xs text-muted-foreground">
            {bundle.sources.map((source) => (
              <li key={source.id}>
                {source.label}: {source.endpoint} · {source.host}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 h-10 bg-input font-mono"
        inputMode="decimal"
      />
    </div>
  );
}

function Metric({
  id,
  hit,
  showApi,
  api,
  label,
  value,
  detail,
}: {
  id: string;
  hit: string | null;
  showApi: boolean;
  api: string | null;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div id={id} className={`border border-white/10 bg-white/5 p-3 ${hit === id ? "evidence-hit" : ""}`}>
      <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-lg">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{detail}</div>
      {showApi && api ? <div className="mt-2 break-all font-mono text-[10px] leading-4 text-[#7ee7ff]/80">{api}</div> : null}
    </div>
  );
}
