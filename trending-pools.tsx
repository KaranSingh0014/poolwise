import { PoolList } from "@/components/pool-list";
import { getTrending } from "@/lib/market";

export async function TrendingPools() {
  let pools: Awaited<ReturnType<typeof getTrending>> = [];
  try {
    pools = await getTrending();
  } catch {
    pools = [];
  }

  if (pools.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Trending pools did not load. Search above, open one of the starter pools, or read the
        sample memo.
      </p>
    );
  }

  return <PoolList pools={pools} />;
}
