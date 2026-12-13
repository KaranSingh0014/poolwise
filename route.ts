import { NextResponse } from "next/server";

import { cleanQuery, isSolanaAddress } from "@/lib/address";
import { searchPools } from "@/lib/market";
import { allowRequest, clientKey } from "@/lib/rate-limit";

export async function GET(request: Request) {
  if (!allowRequest(clientKey(request))) {
    return NextResponse.json(
      { error: "Too many searches. Wait a minute and try again." },
      { status: 429 },
    );
  }

  const raw = new URL(request.url).searchParams.get("q") ?? "";
  const query = cleanQuery(raw);
  if (!query) {
    return NextResponse.json(
      { error: "Enter at least two letters, or paste a pool address." },
      { status: 400 },
    );
  }
  if (isSolanaAddress(query)) {
    return NextResponse.json({ redirect: `/pools/${query}` });
  }

  try {
    const pools = await searchPools(query);
    return NextResponse.json({ pools });
  } catch {
    return NextResponse.json({ error: "Pool search is unavailable." }, { status: 502 });
  }
}
