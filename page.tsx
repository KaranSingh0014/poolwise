import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { PoolSearch } from "@/components/pool-search";
import { TrendingPools } from "@/components/trending-pools";
import { STARTERS } from "@/lib/starters";

const SOL = STARTERS[1];
const NBR = STARTERS[0];

export default function Home() {
  return (
    <div className="space-y-20 pb-8">
      <section className="mx-auto max-w-4xl pt-6 text-center">
        <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-[#c5d4ea]">
          <span className="pulse-dot" />
          Read-only desk for one Solana pool
        </p>
        <h1 className="font-heading mt-6 text-5xl leading-[0.98] tracking-tight sm:text-6xl lg:text-7xl">
          A clearer read before you
          <span className="le-blue"> provide, hedge, or leave</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-[#9fb0c9]">
          PoolWise puts a pool’s recorded price, volume, and liquidity next to a position you
          describe. You get one call, a rebalance comparison, and a hedge curve. Funding stays
          in its own column.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={`/pools/${SOL.address}`}
            className="rounded-md bg-[#3b82f6] px-5 py-2.5 text-sm font-medium text-white shadow-[0_0_28px_rgb(59_130_246/0.45)] transition hover:bg-[#60a5fa]"
          >
            Open SOL / USDC
          </Link>
          <a href="#desk" className="px-3 py-2 text-sm text-[#9fb0c9] hover:text-white">
            Explore the desk ↓
          </a>
        </div>
        <div className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-2">
          {["Pool memo", "Rebalance simulator", "Hedge curve", "Liquidity events", "API trace"].map((chip) => (
            <span key={chip} className="rounded-md border border-white/10 bg-[#0c1424] px-3 py-1.5 text-xs text-[#c5d4ea]">
              {chip}
            </span>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3" aria-label="Desk preview">
        <Preview
          kicker="The call"
          title="Watch, reduce, hedge, or exit"
          body="Each reason points at the figure it came from. SOL / USDC is the hedge comparison. NBR / SOL is a long-tail pool with no matched perp."
          href={`/pools/${SOL.address}`}
          action="Open the SOL memo"
        >
          <div className="mt-4 inline-block border border-[#c9b6ff] px-4 py-2 font-heading text-3xl tracking-[0.16em] text-[#c9b6ff] shadow-[0_0_24px_rgb(201_182_255/0.25)]">
            HEDGE
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Illustration of the stamp. The live page computes its own.</p>
        </Preview>
        <Preview
          kicker="Rebalance"
          title="Two ranges, one history"
          body="See the base you would swap, the slippage haircut, and how fees and time-in-range change on the same candles."
          href={`/#rebalance`}
          action="How rebalance works"
        >
          <div className="mt-4 grid grid-cols-2 gap-2 text-left font-mono text-xs">
            <div className="rounded border border-white/10 bg-black/20 p-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Current</p>
              <p className="mt-1 text-[#7ee7ff]">−15% / +30%</p>
            </div>
            <div className="rounded border border-[#3b82f6]/40 bg-[#3b82f6]/10 p-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Proposed</p>
              <p className="mt-1 text-[#93c5fd]">−8% / +15%</p>
            </div>
          </div>
        </Preview>
        <Preview
          kicker="Hedge curve"
          title="LP, short, and the sum"
          body="A line across prices. The short is a straight offset. Fees and funding are not drawn onto it."
          href="/#hedge"
          action="How the curve works"
        >
          <svg viewBox="0 0 240 90" className="mt-3 h-24 w-full" aria-hidden>
            <path d="M8 70 C 60 68, 90 40, 140 28 S 210 18, 232 16" fill="none" stroke="#7ee7ff" strokeWidth="2" />
            <path d="M8 20 C 70 24, 120 48, 232 72" fill="none" stroke="#c9b6ff" strokeWidth="2" />
            <path d="M8 46 C 80 44, 140 40, 232 42" fill="none" stroke="#f5d76e" strokeWidth="2.2" />
          </svg>
        </Preview>
      </section>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-white/10 bg-white/10 md:grid-cols-4">
        {[
          ["4", "Calls"],
          ["2", "Planning tools"],
          ["1", "Chain: Solana"],
          ["0", "Transactions sent"],
        ].map(([value, label]) => (
          <div key={label} className="bg-[#070b14] px-4 py-5 text-center">
            <p className="font-heading text-3xl text-white">{value}</p>
            <p className="mt-1 text-xs uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
          </div>
        ))}
      </section>

      <section id="desk" className="scroll-mt-24">
        <p className="font-mono text-xs text-[#60a5fa]">01</p>
        <h2 className="font-heading mt-2 text-4xl tracking-tight">Plan the position before the capital moves</h2>
        <p className="mt-3 max-w-3xl text-[#9fb0c9]">
          Pick one pool. PoolWise loads reserve, volume, hourly candles, token flags, and a
          perpetual only when CoinGecko lists one. You type the capital and the band. The desk
          does not read a wallet.
        </p>
        <div id="open" className="scroll-mt-24 mt-8 grid gap-4 lg:grid-cols-2">
          {[NBR, SOL].map((starter) => (
            <Link key={starter.address} href={`/pools/${starter.address}`} className="le-card block p-5 text-left">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#ffc56b]">{starter.role}</p>
              <h3 className="font-heading mt-2 text-3xl">{starter.name}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{starter.note}</p>
              <p className="mt-4 text-sm text-[#93c5fd]">Open memo →</p>
            </Link>
          ))}
        </div>
        <div className="mt-8">
          <h3 className="font-heading text-2xl">Search any Solana pool</h3>
          <div className="mt-4">
            <PoolSearch />
          </div>
        </div>
      </section>

      <section className="scroll-mt-24">
        <p className="font-mono text-xs text-[#60a5fa]">02</p>
        <h2 className="font-heading mt-2 text-4xl tracking-tight">Four calls, and the reason under each</h2>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {[
            ["Watch", "Nothing in the snapshot forces a cut. The recent range held often enough, and the size is small beside the pool."],
            ["Reduce", "The range spent too much time outside, the book is quiet, fees under your own share did not cover the gap, or liquidity was leaving during the stress window."],
            ["Hedge", "A real perp exists, the recent range held, and on the steepest 72-hour drop the short’s price offset beat the latest funding print."],
            ["Exit", "Mint or freeze is still on, the token is flagged as a honeypot, the pool is too thin or too old, or your size would be most of the book."],
          ].map(([title, body]) => (
            <article key={title} className="le-card p-5">
              <h3 className="font-heading text-2xl tracking-[0.08em]">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#9fb0c9]">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="rebalance" className="scroll-mt-24">
        <p className="font-mono text-xs text-[#60a5fa]">03</p>
        <h2 className="font-heading mt-2 text-4xl tracking-tight">Rebalance simulator</h2>
        <p className="mt-3 max-w-3xl text-[#9fb0c9]">
          You set a second price band. PoolWise replays both bands on the same candles and
          estimates how much of the base token you would swap to hold the new mix. Slippage is
          the number you already typed. There is no swap quote and no transaction.
        </p>
        <div className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <article className="le-card p-5">
            <h3 className="font-heading text-2xl">What you compare</h3>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-[#c5d4ea]">
              <li>Time in range on the primary window, current band then proposed band.</li>
              <li>Estimated fees on that same window. They are volume times fee times your share, only while the close is inside the band.</li>
              <li>Divergence versus holding the entry tokens.</li>
              <li>Swap size at the latest price, and the slippage haircut on that size.</li>
            </ul>
          </article>
          <article className="le-card p-5">
            <h3 className="font-heading text-2xl">What it leaves out</h3>
            <p className="mt-3 text-sm leading-6 text-[#9fb0c9]">
              A real rebalance also pays the pool fee and walks the price. PoolWise does not
              simulate that curve. Active liquidity at your ticks is not in the CoinGecko
              payload, so the fee share is still your assumption. Open SOL / USDC and edit the
              new edges under the scenario table.
            </p>
            <Link href={`/pools/${SOL.address}#rebalance`} className="mt-4 inline-block text-sm text-[#93c5fd]">
              Try it on SOL / USDC →
            </Link>
          </article>
        </div>
      </section>

      <section id="hedge" className="scroll-mt-24">
        <p className="font-mono text-xs text-[#60a5fa]">04</p>
        <h2 className="font-heading mt-2 text-4xl tracking-tight">Hedge calculator</h2>
        <p className="mt-3 max-w-3xl text-[#9fb0c9]">
          Three lines across a span of prices. Cyan is the concentrated position versus the
          dollars you put in. Violet is a linear short of the entry base inventory. Gold is the
          sum. The short does not copy the curved payoff of the range.
        </p>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {[
            ["At the latest price", "Both lines start near zero. The position was built to be worth the capital you typed."],
            ["Below the band", "The position is all base token. A short gains as price falls. Gold is less down than cyan alone."],
            ["Above the band", "The position is all quote. The short loses. Funding is not on the chart. It stays in the scenario table."],
          ].map(([title, body]) => (
            <article key={title} className="le-card p-5">
              <h3 className="font-heading text-xl">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#9fb0c9]">{body}</p>
            </article>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          If CoinGecko has no perpetual for the base token, the violet line is flat at zero. A missing match is not proof that no venue lists one.
        </p>
      </section>

      <section id="method" className="scroll-mt-24">
        <p className="font-mono text-xs text-[#60a5fa]">05</p>
        <h2 className="font-heading mt-2 text-4xl tracking-tight">Three kinds of number, kept apart</h2>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          <article className="band-observed p-5">
            <h3 className="text-[11px] uppercase tracking-[0.16em] text-[#7ee7ff]">Observed</h3>
            <p className="mt-2 text-sm leading-6">Reserve, volume, swaps, token flags, candles, a funding print, and liquidity events when the DEX is covered. Turn on “API on” and each figure names its endpoint.</p>
          </article>
          <article className="band-assumptions p-5">
            <h3 className="text-[11px] uppercase tracking-[0.16em] text-[#ffc56b]">Your assumptions</h3>
            <p className="mt-2 text-sm leading-6">Capital, both edges, fee, fee share, slippage, and hedge ratio. CoinGecko does not know your ticks or the fees you have already earned.</p>
          </article>
          <article className="band-estimates p-5">
            <h3 className="text-[11px] uppercase tracking-[0.16em] text-[#c9b6ff]">Derived estimates</h3>
            <p className="mt-2 text-sm leading-6">Historical replays, the rebalance comparison, and the hedge curve. Fees are not called realized. Funding is the latest print, held flat.</p>
          </article>
        </div>
      </section>

      <section>
        <p className="font-mono text-xs text-[#60a5fa]">06</p>
        <h2 className="font-heading mt-2 text-4xl tracking-tight">A session, from search to memo</h2>
        <ol className="mt-6 space-y-4">
          {[
            ["Search or paste", "A Solana pool address goes straight to its memo. A name searches GeckoTerminal pools on Solana."],
            ["Read the snapshot", "Price, reserve, volume, mint, freeze, honeypot flag, and how old the last candle is. Data by Coingecko API."],
            ["Type the position", "Dollars, a band below and above the start, a fee if the pool did not include one, and the share of fees you assume."],
            ["Read the stamp", "Watch, reduce, hedge, or exit. Click a reason and the page scrolls to the observation."],
            ["Try the two tools", "Propose a tighter or wider band. Drag the hedge ratio and watch the gold line and the stamp."],
            ["Share the memo", "Copy the link, copy the markdown, or print. The file includes the snapshot time, the assumptions, and the sources."],
          ].map(([title, body], index) => (
            <li key={title} className="le-card flex gap-4 p-4 sm:p-5">
              <span className="font-mono text-sm text-[#60a5fa]">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="font-heading text-xl">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-[#9fb0c9]">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <p className="font-mono text-xs text-[#60a5fa]">07</p>
        <h2 className="font-heading mt-2 text-4xl tracking-tight">Pools moving right now</h2>
        <p className="mt-2 mb-4 max-w-3xl text-sm text-muted-foreground">
          Trending Solana pools. New meme pools are thin and young. Read the gaps before you trust the call.
        </p>
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading Solana pools…</p>}>
          <TrendingPools />
        </Suspense>
        <ul className="mt-6 grid gap-3 md:grid-cols-2">
          {STARTERS.slice(2).map((starter) => (
            <li key={starter.address} className="le-card p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#ffc56b]">{starter.role}</p>
              <Link href={`/pools/${starter.address}`} className="mt-1 block font-medium hover:text-[#93c5fd]">{starter.name}</Link>
              <p className="mt-1 text-sm text-muted-foreground">{starter.note}</p>
            </li>
          ))}
          <li className="le-card p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#c9b6ff]">Offline</p>
            <Link href="/preview" className="mt-1 block font-medium hover:text-[#93c5fd]">Sample memo</Link>
            <p className="mt-1 text-sm text-muted-foreground">
              Invented candles, a past drop, liquidity leaving, and a cheap funding print. Labeled as fiction.
            </p>
          </li>
        </ul>
      </section>

      <section id="limits" className="scroll-mt-24">
        <p className="font-mono text-xs text-[#60a5fa]">08</p>
        <h2 className="font-heading mt-2 text-4xl tracking-tight">Limits, said in the open</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {[
            ["Not your wallet", "Ticks, fee tier, and fees already earned are not in the market payload. You type them, or the fee is taken from the pool when the field is present."],
            ["Not every DEX has liquidity events", "That CoinGecko read covers PumpSwap and Meteora DAMM v2, and it needs an Analyst key. Orca is an explicit gap."],
            ["Not every token has a perp", "The desk looks up derivatives and names the venue. No match means no hedge line."],
            ["Not a forecast", "Replays use recorded hours. Funding is the latest print held constant, not the funding that printed in the past."],
          ].map(([title, body]) => (
            <article key={title} className="border border-white/10 p-5">
              <h3 className="font-heading text-xl">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#9fb0c9]">{body}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function Preview({
  kicker,
  title,
  body,
  href,
  action,
  children,
}: {
  kicker: string;
  title: string;
  body: string;
  href: string;
  action: string;
  children: ReactNode;
}) {
  return (
    <article className="le-card flex flex-col p-5 text-left">
      <p className="text-[11px] uppercase tracking-[0.16em] text-[#60a5fa]">{kicker}</p>
      <h2 className="font-heading mt-2 text-2xl">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-[#9fb0c9]">{body}</p>
      <div className="mt-auto">{children}</div>
      <Link href={href} className="mt-4 text-sm text-[#93c5fd]">{action} →</Link>
    </article>
  );
}
