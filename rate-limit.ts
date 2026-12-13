const WINDOW_MS = 60_000;
const LIMIT = 40;
const hits = new Map<string, { count: number; reset: number }>();

export function allowRequest(key: string): boolean {
  const now = Date.now();
  if (hits.size > 5_000) hits.clear();
  const row = hits.get(key);
  if (!row || now > row.reset) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS });
    return true;
  }
  row.count += 1;
  return row.count <= LIMIT;
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  return ip.slice(0, 64);
}
