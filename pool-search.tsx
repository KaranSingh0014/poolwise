"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { isSolanaAddress } from "@/lib/address";
import type { PoolSummary } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PoolList } from "@/components/pool-list";

export function PoolSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [pools, setPools] = useState<PoolSummary[] | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "empty">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    if (isSolanaAddress(trimmed)) {
      router.push(`/pools/${trimmed}`);
      return;
    }
    setStatus("loading");
    setMessage(null);
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
      const body = (await response.json()) as {
        pools?: PoolSummary[];
        error?: string;
        redirect?: string;
      };
      if (body.redirect) {
        router.push(body.redirect);
        return;
      }
      if (!response.ok) {
        setStatus("error");
        setMessage(body.error ?? "Search failed.");
        setPools(null);
        return;
      }
      const next = body.pools ?? [];
      setPools(next);
      setStatus(next.length === 0 ? "empty" : "idle");
    } catch {
      setStatus("error");
      setMessage("Search failed.");
      setPools(null);
    }
  }

  return (
    <div>
      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Label htmlFor="pool-query">Pool, token, or address</Label>
          <Input
            id="pool-query"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="SOL/USDC, BONK, or a pool address"
            className="mt-2 h-10 bg-input"
            autoComplete="off"
          />
        </div>
        <Button type="submit" size="lg" disabled={status === "loading"} className="h-10">
          {status === "loading" ? "Searching…" : "Find pool"}
        </Button>
      </form>
      {message ? <p className="mt-3 text-sm text-[#ff8b96]">{message}</p> : null}
      {status === "empty" ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Nothing matched. Try the token symbol, or paste the pool address from GeckoTerminal.
        </p>
      ) : null}
      {pools && pools.length > 0 ? (
        <div className="mt-4">
          <PoolList pools={pools} />
        </div>
      ) : null}
    </div>
  );
}
