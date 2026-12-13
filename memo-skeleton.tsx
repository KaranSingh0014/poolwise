export function MemoSkeleton() {
  return (
    <div className="py-6">
      <div className="h-8 w-56 animate-pulse bg-white/10" />
      <p className="mt-4 text-sm text-muted-foreground">Reading the pool from CoinGecko…</p>
      <div className="mt-6 h-48 animate-pulse bg-white/5" />
    </div>
  );
}
