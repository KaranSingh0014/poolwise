import { formatPrice, formatUtc } from "@/lib/format";
import type { Candle } from "@/lib/types";

export function PriceChart({
  candles,
  lowerPct,
  upperPct,
  stressStart,
  stressEnd,
}: {
  candles: Candle[];
  lowerPct: number | null;
  upperPct: number | null;
  stressStart: number | null;
  stressEnd: number | null;
}) {
  if (candles.length < 2) {
    return (
      <p className="text-sm text-muted-foreground">
        No hourly candles in this snapshot, so there is nothing to shade.
      </p>
    );
  }

  const width = 800;
  const height = 320;
  const pad = { l: 64, r: 14, t: 14, b: 26 };
  const plotH = 206;
  const volTop = pad.t + plotH + 18;
  const volH = 48;
  const lastCandle = candles[candles.length - 1]!;
  const lastPrice = lastCandle.c;
  const showRange = lowerPct != null && upperPct != null && lowerPct < 0 && upperPct > 0;
  const lower = showRange ? lastPrice * (1 + lowerPct / 100) : null;
  const upper = showRange ? lastPrice * (1 + upperPct / 100) : null;
  const lows = candles.map((candle) => candle.l);
  const highs = candles.map((candle) => candle.h);
  let min = Math.min(...lows);
  let max = Math.max(...highs);
  const span = Math.max(max - min, max * 0.04);
  if (lower != null && lower > min - span * 1.5) min = Math.min(min, lower);
  if (upper != null && upper < max + span * 1.5) max = Math.max(max, upper);
  const domainPad = (max - min) * 0.08 || max * 0.02;
  min -= domainPad;
  max += domainPad;

  const innerW = width - pad.l - pad.r;
  const xAt = (index: number) => pad.l + (index / (candles.length - 1)) * innerW;
  const yAt = (price: number) => pad.t + ((max - price) / (max - min)) * plotH;
  const line = candles
    .map((candle, index) => `${index === 0 ? "M" : "L"}${xAt(index).toFixed(2)},${yAt(candle.c).toFixed(2)}`)
    .join(" ");
  const maxVol = Math.max(...candles.map((candle) => candle.v), 1);
  const stressIndexes = candles
    .map((candle, index) => ({ candle, index }))
    .filter(
      ({ candle }) =>
        stressStart != null &&
        stressEnd != null &&
        candle.t >= stressStart &&
        candle.t <= stressEnd,
    );
  const ticks = [0, 0.35, 0.7, 1].map((t) => min + (max - min) * (1 - t));
  const first = candles[0]!;
  const mid = candles[Math.floor(candles.length / 2)]!;

  return (
    <figure>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Base token price from ${formatPrice(first.c)} to ${formatPrice(lastPrice)}. The band is your range around the latest price. The shaded stretch is the steepest 72 hour drop when one was found.`}
        className="h-auto w-full"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={pad.l}
              x2={width - pad.r}
              y1={yAt(tick)}
              y2={yAt(tick)}
              stroke="#7ee7ff"
              strokeOpacity="0.12"
            />
            <text x={pad.l - 8} y={yAt(tick) + 3} textAnchor="end" fontSize="10" fill="#93a4bd">
              {formatPrice(tick)}
            </text>
          </g>
        ))}
        {stressIndexes.length > 1 ? (
          <rect
            x={xAt(stressIndexes[0]!.index)}
            y={pad.t}
            width={Math.max(2, xAt(stressIndexes[stressIndexes.length - 1]!.index) - xAt(stressIndexes[0]!.index))}
            height={plotH}
            fill="#ff6b7a"
            opacity="0.13"
          />
        ) : null}
        {lower != null && lower > min && lower < max ? (
          <line
            x1={pad.l}
            x2={width - pad.r}
            y1={yAt(lower)}
            y2={yAt(lower)}
            stroke="#ffc56b"
            strokeDasharray="4 4"
          />
        ) : null}
        {upper != null && upper > min && upper < max ? (
          <line
            x1={pad.l}
            x2={width - pad.r}
            y1={yAt(upper)}
            y2={yAt(upper)}
            stroke="#ffc56b"
            strokeDasharray="4 4"
          />
        ) : null}
        <path d={line} fill="none" stroke="#7ee7ff" strokeWidth="1.7" />
        {candles.map((candle, index) => {
          const barH = (candle.v / maxVol) * volH;
          const barW = Math.max(0.6, innerW / candles.length - 0.35);
          return (
            <rect
              key={candle.t}
              x={xAt(index) - barW / 2}
              y={volTop + volH - barH}
              width={barW}
              height={barH}
              fill="#c9b6ff"
              opacity="0.45"
            />
          );
        })}
        <text x={pad.l} y={height - 6} fontSize="10" fill="#93a4bd">
          {formatUtc(first.t)}
        </text>
        <text x={xAt(Math.floor(candles.length / 2))} y={height - 6} textAnchor="middle" fontSize="10" fill="#93a4bd">
          {formatUtc(mid.t)}
        </text>
        <text x={width - pad.r} y={height - 6} textAnchor="end" fontSize="10" fill="#93a4bd">
          {formatUtc(lastCandle.t)}
        </text>
      </svg>
      <figcaption className="mt-2 text-xs leading-5 text-muted-foreground">
        Cyan is the base token in USD.
        {lower != null && upper != null
          ? ` Amber dashes are your range around the latest price (${formatPrice(lower)} to ${formatPrice(upper)}).`
          : " The range is hidden until it sits below and above the latest price."}{" "}
        The red wash is the steepest 72-hour drop in this history. Bars are hourly volume.
      </figcaption>
    </figure>
  );
}
