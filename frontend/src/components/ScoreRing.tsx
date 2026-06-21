// components/ScoreRing.tsx — Circular compliance score indicator
import { getScoreStatus } from "../services/compliance";

interface Props {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export default function ScoreRing({ score, size = 96, strokeWidth = 8, label }: Props) {
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const progress = circumference * (1 - score / 100);
  const { color, label: statusLabel } = getScoreStatus(score);

  return (
    <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`نسبة الامتثال: ${score}%`}
        style={{ transform: "rotate(-90deg)" }}
      >
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--dga-neutral-100)"
          strokeWidth={strokeWidth}
        />
        {/* Progress */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={progress}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
        {/* Center text — rotated back */}
        <text
          x="50%"
          y="50%"
          textAnchor="middle"
          dominantBaseline="middle"
          style={{ transform: `rotate(90deg)`, transformOrigin: "center", transformBox: "fill-box" }}
          fill="var(--dga-neutral-900)"
          fontSize={size > 80 ? 20 : 14}
          fontWeight="700"
          fontFamily="var(--dga-font)"
        >
          {score}%
        </text>
      </svg>
      {label && (
        <span style={{ fontSize: 12, color: "var(--dga-neutral-500)", textAlign: "center" }}>{label}</span>
      )}
      <span style={{
        fontSize: 11,
        fontWeight: 600,
        color,
        background: getScoreStatus(score).bg,
        padding: "2px 8px",
        borderRadius: "var(--radius-full)",
      }}>
        {statusLabel}
      </span>
    </div>
  );
}
