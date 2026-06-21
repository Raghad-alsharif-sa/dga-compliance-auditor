// components/TrendLine.tsx — SVG sparkline for compliance trend
interface Props {
  data: number[];
  labels?: string[];
  color?: string;
  height?: number;
}

export default function TrendLine({
  data,
  labels,
  color = "var(--dga-primary-600)",
  height = 120,
}: Props) {
  if (!data.length) return null;

  const width = 400;
  const pad = { top: 16, bottom: 32, left: 8, right: 8 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const min = Math.min(...data) - 5;
  const max = Math.max(...data) + 5;
  const range = max - min || 1;

  const points = data.map((v, i) => ({
    x: pad.left + (i / (data.length - 1 || 1)) * plotW,
    y: pad.top + (1 - (v - min) / range) * plotH,
    value: v,
  }));

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - pad.bottom} L ${points[0].x} ${height - pad.bottom} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      role="img"
      aria-label="منحنى تطور الامتثال"
      style={{ overflow: "visible" }}
    >
      <defs>
        <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.15} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>

      {/* Grid lines */}
      {[0, 25, 50, 75, 100].map(v => {
        const y = pad.top + (1 - (v - min) / range) * plotH;
        if (y < pad.top || y > height - pad.bottom) return null;
        return (
          <g key={v}>
            <line x1={pad.left} y1={y} x2={width - pad.right} y2={y}
              stroke="var(--dga-neutral-100)" strokeWidth={1} />
            <text x={pad.left - 4} y={y + 4} textAnchor="end"
              fontSize={9} fill="var(--dga-neutral-400)" fontFamily="var(--dga-font)">
              {v}%
            </text>
          </g>
        );
      })}

      {/* Area fill */}
      <path d={areaPath} fill="url(#trendGrad)" />

      {/* Line */}
      <path d={linePath} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />

      {/* Points */}
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={4} fill={color} stroke="white" strokeWidth={2} />
          {labels && labels[i] && (
            <text x={p.x} y={height - pad.bottom + 14} textAnchor="middle"
              fontSize={9} fill="var(--dga-neutral-400)" fontFamily="var(--dga-font)">
              {labels[i]}
            </text>
          )}
        </g>
      ))}

      {/* Value labels */}
      {points.map((p, i) => (
        <text key={`v${i}`} x={p.x} y={p.y - 8} textAnchor="middle"
          fontSize={10} fontWeight="700" fill={color} fontFamily="var(--dga-font)">
          {p.value}%
        </text>
      ))}
    </svg>
  );
}
