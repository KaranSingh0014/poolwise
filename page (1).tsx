import Link from "next/link";
import { Suspense } from "react";

import { MemoSkeleton } from "@/components/memo-skeleton";
import { PoolConsole } from "@/components/pool-console";
import { isSolanaAddress } from "@/lib/address";
import { assumptionsFromSearch } from "@/lib/assumptions";
import { getPool } from "@/lib/market";

export const metadata = {
  title: "Pool memo",
};

type PoolPageProps = {
  params: Promise<{ address: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function Page(props: PoolPageProps) {
  return (
    <Suspense fallback={<MemoSkeleton />}>
      <PoolLoader params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function PoolLoader({
  params,
  searchParams,
}: PoolPageProps) {
  const { address } = await params;
  const query = await searchParams;
  if (!isSolanaAddress(address)) {
    return (
      <div className="max-w-xl">
        <h1 className="font-heading text-4xl">That is not a pool address</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Solana pool addresses are base58. Paste one from GeckoTerminal, or go back and search.
        </p>
        <Link href="/" className="mt-4 inline-block text-sm underline">
          Back to pools
        </Link>
      </div>
    );
  }

  const loaded = await getPool(address);
  if (!loaded.ok) {
    return (
      <div className="max-w-xl">
        <h1 className="font-heading text-4xl">
          {loaded.reason === "not_found" ? "Pool not found" : "CoinGecko did not answer"}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {loaded.reason === "not_found"
            ? "No Solana pool came back for that address."
            : "The pool read failed or was rate limited. Wait a minute, then reload. The sample memo still works."}
        </p>
        <div className="mt-4 flex gap-4 text-sm">
          <Link href="/" className="underline">
            Back to pools
          </Link>
          <Link href="/preview" className="underline">
            Sample memo
          </Link>
        </div>
      </div>
    );
  }

  const initial = assumptionsFromSearch(loaded.bundle, query);
  return (
    <PoolConsole
      key={`${address}?${new URLSearchParams(
        Object.entries(query).flatMap(([key, value]) => {
          if (typeof value === "string") return [[key, value]];
          if (Array.isArray(value) && value[0]) return [[key, value[0]]];
          return [];
        }),
      ).toString()}`}
      bundle={loaded.bundle}
      initial={initial}
    />
  );
}
