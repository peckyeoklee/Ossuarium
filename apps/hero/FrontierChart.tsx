import "./hero.css";

export interface ChartPoint {
  cost: number;
  minutes: number;
}

interface Props {
  title: string;
  xLabel: string;
  yLabel: string;
  limitLabel: string;
  points: readonly ChartPoint[];
  current: ChartPoint | null;
  limit: number;
  format: (cost: number) => string;
  onPick?: (point: ChartPoint) => void;
}

const W = 560;
const H = 300;
const M = { left: 48, right: 16, top: 16, bottom: 44 };

function ticks(max: number, count = 5): number[] {
  const raw = max / count;
  const step = [1, 2, 5, 10, 20, 25, 50, 100].find((s) => s >= raw) ?? Math.ceil(raw / 100) * 100;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

const same = (a: ChartPoint | null, b: ChartPoint) => a !== null && a.cost === b.cost && a.minutes === b.minutes;

export function FrontierChart({ title, xLabel, yLabel, limitLabel, points, current, limit, format, onPick }: Props) {
  const xTicks = ticks(Math.max(4, ...points.map((p) => p.cost)));
  const yTicks = ticks(Math.max(10, limit, ...points.map((p) => p.minutes)));
  const xMax = xTicks.at(-1)! || 1;
  const yMax = yTicks.at(-1)! || 1;
  const x = (cost: number) => M.left + (cost / xMax) * (W - M.left - M.right);
  const y = (minutes: number) => H - M.bottom - (minutes / yMax) * (H - M.top - M.bottom);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.cost)},${y(p.minutes)}`).join(" ");
  const describe = (p: ChartPoint) => `${format(p.cost)}, ${p.minutes} min`;

  return (
    <figure className="hero-chart">
      <figcaption>{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        {yTicks.map((t) => (
          <g key={`y${t}`}>
            <line className="hero-grid" x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
            <text className="hero-tick" x={M.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">
              {t}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={`x${t}`} className="hero-tick" x={x(t)} y={H - M.bottom + 18} textAnchor="middle">
            {t}
          </text>
        ))}
        <text className="hero-axis" x={(M.left + W - M.right) / 2} y={H - 6} textAnchor="middle">
          {xLabel}
        </text>
        <text className="hero-axis" transform={`translate(12 ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle">
          {yLabel}
        </text>
        <line className="hero-limit" x1={M.left} x2={W - M.right} y1={y(limit)} y2={y(limit)} />
        <text className="hero-limit-label" x={W - M.right} y={y(limit) - 6} textAnchor="end">
          {limitLabel}
        </text>
        <path className="hero-line" d={path} />
        {points.map((p) => (
          <g
            key={`${p.cost}/${p.minutes}`}
            className={`hero-dot${same(current, p) ? " is-current" : ""}${p.minutes > limit ? " is-over" : ""}`}
            role={onPick ? "button" : undefined}
            tabIndex={onPick ? 0 : undefined}
            aria-label={describe(p)}
            onClick={() => onPick?.(p)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onPick?.(p)}
          >
            <title>{describe(p)}</title>
            <circle className="hero-hit" cx={x(p.cost)} cy={y(p.minutes)} r={14} />
            <circle className="hero-mark" cx={x(p.cost)} cy={y(p.minutes)} r={same(current, p) ? 8 : 5} />
          </g>
        ))}
        {current && (
          <text
            className="hero-current-label"
            x={x(current.cost) + (x(current.cost) > W * 0.7 ? -14 : 14)}
            y={y(current.minutes) - 12}
            textAnchor={x(current.cost) > W * 0.7 ? "end" : "start"}
          >
            {describe(current)}
          </text>
        )}
      </svg>
    </figure>
  );
}
