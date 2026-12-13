const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isSolanaAddress(value: string): boolean {
  return BASE58.test(value);
}

export function cleanQuery(raw: string): string | null {
  const q = raw.trim().replace(/\s+/g, " ").slice(0, 80);
  if (q.length < 2) return null;
  if (!/^[A-Za-z0-9 $./_-]+$/.test(q)) return null;
  return q;
}
