import { formatPrice, formatUsd } from "@/lib/format";
import type { CurvePoint } from "@/lib/desk";

export function HedgeCurve({
  points,
  entry,
  lower,
  upper,
}: {
  points: CurvePoint[];
  entry: number;
  lower: number | null;
  upper: number | null;
}) {
  if (points.length < 2) {
    return <p className="text-sm text-muted-foreground">Set a valid range to draw the hedge curve.</p>;
  }

  const width = 640;
  const height = 260;
  const pad = { l: 56, r: 12, t: 16, b: 28 };
  const values = points.flatMap((point) => [point.lpUsd, point.hedgeUsd, point.combinedUsd]);
  let min = Math.min(...values, 0);
  let max = Math.max(...values, 0);
  if (max - min < 1) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min -= span * 0.08;
  max += span * 0.08;
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const xAt = (price: number) => {
    const first = points[0]!.price;
    const last = points[points.length - 1]!.price;
    return pad.l + ((price - first) / (last - first)) * innerW;
  };
  const yAt = (value: number) => pad.t + ((max - value) / (max - min)) * innerH;
  const path = (key: "lpUsd" | "hedgeUsd" | "combinedUsd") =>
    points
      .map((point, index) => `${index === 0 ? "M" : "L"}${xAt(point.price).toFixed(1)},${yAt(point[key]).toFixed(1)}`)
      .join(" ");
  const zero = yAt(0);

  return (
    <figure>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Position value, short offset, and the two combined, across prices">
        <line x1={pad.l} x2={width - pad.r} y1={zero} y2={zero} stroke="#93a4bd" strokeOpacity="0.35" />
        {lower != null ? (
          <line x1={xAt(lower)} x2={xAt(lower)} y1={pad.t} y2={height - pad.b} stroke="#ffc56b" strokeDasharray="3 4" strokeOpacity="0.8" />
        ) : null}
        {upper != null ? (
          <line x1={xAt(upper)} x2={xAt(upper)} y1={pad.t} y2={height - pad.b} stroke="#ffc56b" strokeDasharray="3 4" strokeOpacity="0.8" />
        ) : null}
        <line x1={xAt(entry)} x2={xAt(entry)} y1={pad.t} y2={height - pad.b} stroke="#60a5fa" strokeOpacity="0.45" />
        <path d={path("lpUsd")} fill="none" stroke="#7ee7ff" strokeWidth="2" />
        <path d={path("hedgeUsd")} fill="none" stroke="#c9b6ff" strokeWidth="2" />
        <path d={path("combinedUsd")} fill="none" stroke="#f5d76e" strokeWidth="2.4" />
        <text x={pad.l} y={height - 8} fontSize="10" fill="#93a4bd">{formatPrice(points[0]!.price)}</text>
        <text x={width - pad.r} y={height - 8} textAnchor="end" fontSize="10" fill="#93a4bd">{formatPrice(points[points.length - 1]!.price)}</text>
        <text x={pad.l - 6} y={yAt(max)} textAnchor="end" fontSize="10" fill="#93a4bd">{formatUsd(max, true)}</text>
        <text x={pad.l - 6} y={yAt(min)} textAnchor="end" fontSize="10" fill="#93a4bd">{formatUsd(min, true)}</text>
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span><i className="mr-1 inline-block h-0.5 w-4 bg-[#7ee7ff] align-middle" /> LP vs capital</span>
        <span><i className="mr-1 inline-block h-0.5 w-4 bg-[#c9b6ff] align-middle" /> Short price offset</span>
        <span><i className="mr-1 inline-block h-0.5 w-4 bg-[#f5d76e] align-middle" /> Combined</span>
        <span>Amber dashes are the range. The blue line is the latest price.</span>
      </figcaption>
    </figure>
  );
}
