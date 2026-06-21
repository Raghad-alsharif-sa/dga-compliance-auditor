// components/ViolationDistribution.tsx — SVG donut chart for violation severity
import type { Violation } from "../types";
import { getSeverityColor, getSeverityLabel } from "../services/compliance";

interface Props {
  violations: Violation[];
}

const SEVERITIES: Violation["severity"][] = ["critical", "high", "medium", "low"];

export default function ViolationDistribution({ violations }: Props) {
  const total = violations.length || 1;
  const counts = SEVERITIES.reduce((acc, s) => {
    acc[s] = violations.filter(v => v.severity === s).length;
    return acc;
  }, {} as Record<string, number>);

  // Build donut arcs
  const size = 160;
  const cx = size / 2, cy = size / 2, r = 60, innerR = 40;
  let startAngle = -90;

  const arcs = SEVERITIES.map(s => {
    const pct = counts[s] / total;
    const angle = pct * 360;
    const arc = describeArc(cx, cy, r, startAngle, startAngle + angle);
    const result = { severity: s, pct, arc, angle, startAngle, count: counts[s] };
    startAngle += angle;
    return result;
  }).filter(a => a.count > 0);

  return (
    <div style={{ display: "flex", gap: "var(--space-6)", alignItems: "center", flexWrap: "wrap" }}>
      <svg
        width={size}
        height={size}
        role="img"
        aria-label="توزيع المخالفات حسب المستوى"
        style={{ flexShrink: 0 }}
      >
        {arcs.length === 0 ? (
          <circle cx={cx} cy={cy} r={r} fill="var(--dga-neutral-100)" />
        ) : (
          arcs.map(a => (
            <path
              key={a.severity}
              d={a.arc}
              fill="none"
              stroke={getSeverityColor(a.severity)}
              strokeWidth={r - innerR}
            />
          ))
        )}
        {/* Center total */}
        <text x={cx} y={cy - 8} textAnchor="middle" fontSize={24} fontWeight="700"
          fill="var(--dga-neutral-900)" fontFamily="var(--dga-font)">
          {violations.length}
        </text>
        <text x={cx} y={cy + 14} textAnchor="middle" fontSize={11}
          fill="var(--dga-neutral-500)" fontFamily="var(--dga-font)">
          إجمالي المخالفات
        </text>
      </svg>

      {/* Legend */}
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)", flex: 1, minWidth: 140 }}>
        {SEVERITIES.map(s => {
          const count = counts[s];
          const pct = Math.round((count / (violations.length || 1)) * 100);
          return (
            <div key={s} style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
              <span style={{
                width: 10, height: 10, borderRadius: 2,
                background: getSeverityColor(s), flexShrink: 0,
              }} aria-hidden="true" />
              <span style={{ fontSize: 12, color: "var(--dga-neutral-600)", flex: 1 }}>
                {getSeverityLabel(s)}
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, color: "var(--dga-neutral-800)" }}>
                {count}
              </span>
              <span style={{ fontSize: 11, color: "var(--dga-neutral-400)" }}>
                ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const gap = 0.5;
  const s = polarToCartesian(cx, cy, r, startAngle + gap);
  const e = polarToCartesian(cx, cy, r, endAngle - gap);
  const large = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}
