// components/CategoryScores.tsx — horizontal bar scores for DGA categories
import type { ComplianceScore } from "../types";
import { getScoreStatus } from "../services/compliance";

interface Props {
  scores: ComplianceScore;
}

const categories: { key: keyof ComplianceScore; label: string }[] = [
  { key: "accessibility", label: "إمكانية الوصول" },
  { key: "rtl",           label: "الدعم العربي / RTL" },
  { key: "typography",   label: "الطباعة والنصوص" },
  { key: "components",   label: "المكونات والعناصر" },
  { key: "colors",       label: "الألوان والتباين" },
  { key: "spacing",      label: "المسافات والتخطيط" },
];

export default function CategoryScores({ scores }: Props) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      {categories.map(({ key, label }) => {
        const score = scores[key];
        if (score === null) {
          return (
            <div key={key}>
              <div style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: "var(--space-2)",
              }}>
                <span style={{ fontSize: 13, fontWeight: 500, color: "var(--dga-neutral-700)" }}>
                  {label}
                </span>
                <span style={{ fontSize: 13, fontWeight: 700, color: "var(--dga-neutral-400)" }}>
                  غير مقاس
                </span>
              </div>
              <div
                aria-label={`${label}: غير مقاس`}
                style={{
                  height: 8,
                  background: "var(--dga-neutral-100)",
                  borderRadius: "var(--radius-full)",
                }}
              />
            </div>
          );
        }
        const { color } = getScoreStatus(score);
        return (
          <div key={key}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: "var(--space-2)",
            }}>
              <span style={{ fontSize: 13, fontWeight: 500, color: "var(--dga-neutral-700)" }}>
                {label}
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, color }}>
                {score}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={score}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${label}: ${score}%`}
              style={{
                height: 8,
                background: "var(--dga-neutral-100)",
                borderRadius: "var(--radius-full)",
                overflow: "hidden",
              }}
            >
              <div style={{
                width: `${score}%`,
                height: "100%",
                background: color,
                borderRadius: "var(--radius-full)",
                transition: "width 0.6s ease",
              }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
