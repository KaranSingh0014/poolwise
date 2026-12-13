import Link from "next/link";

import { formatCompact, formatPct, formatPrice } from "@/lib/format";
import type { PoolSummary } from "@/lib/types";

export function PoolList({ pools }: { pools: PoolSummary[] }) {
  if (pools.length === 0) {
    return <p className="text-sm text-muted-foreground">No pools matched.</p>;
  }

  return (
    <ul className="divide-y divide-white/10 border border-white/10 bg-card">
      {pools.map((pool) => (
        <li key={pool.address}>
          <Link
            href={`/pools/${pool.address}`}
            className="flex flex-col gap-1 px-4 py-3 hover:bg-white/5 sm:flex-row sm:items-center sm:justify-between"
          >
            <span>
              <span className="block font-medium">{pool.name}</span>
              <span className="text-xs text-muted-foreground">{pool.dex ?? "Unknown DEX"}</span>
            </span>
            <span className="font-mono text-xs text-foreground sm:text-right">
              <span className="block">{formatPrice(pool.priceUsd)} · {formatPct(pool.change24hPct)} 24h</span>
              <span className="block text-muted-foreground">
                {formatCompact(pool.reserveUsd)} reserve · {formatCompact(pool.volume24hUsd)} volume
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
