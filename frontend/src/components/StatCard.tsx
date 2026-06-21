// components/StatCard.tsx — DGA Statistics Card Component
import type { ReactNode } from "react";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: ReactNode;
  trend?: { value: string; positive: boolean };
  color?: "primary" | "success" | "warning" | "error" | "info";
  size?: "sm" | "md" | "lg";
}

const colorMap = {
  primary: { icon: "var(--dga-primary-100)", text: "var(--dga-primary-600)", border: "var(--dga-primary-100)" },
  success: { icon: "var(--dga-success-100)", text: "var(--dga-success-600)", border: "var(--dga-success-100)" },
  warning: { icon: "var(--dga-warning-100)", text: "var(--dga-warning-600)", border: "var(--dga-warning-100)" },
  error:   { icon: "var(--dga-error-100)",   text: "var(--dga-error-600)",   border: "var(--dga-error-100)"   },
  info:    { icon: "var(--dga-info-100)",     text: "var(--dga-info-600)",    border: "var(--dga-info-100)"    },
};

export default function StatCard({
  title, value, subtitle, icon, trend, color = "primary", size = "md",
}: StatCardProps) {
  const c = colorMap[color];
  const valueFontSize = size === "lg" ? 36 : size === "sm" ? 22 : 28;

  return (
    <div
      role="region"
      aria-label={title}
      style={{
        background: "var(--dga-surface)",
        borderRadius: "var(--radius-lg)",
        padding: size === "sm" ? "var(--space-4)" : "var(--space-6)",
        boxShadow: "var(--shadow-sm)",
        border: "1px solid var(--dga-border)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-3)",
        transition: "box-shadow 0.2s ease",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <span style={{
          fontSize: 13,
          color: "var(--dga-neutral-500)",
          fontWeight: 500,
          lineHeight: 1.4,
        }}>
          {title}
        </span>
        {icon && (
          <span style={{
            background: c.icon,
            borderRadius: "var(--radius-sm)",
            padding: "var(--space-2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: c.text,
          }}>
            {icon}
          </span>
        )}
      </div>

      <div style={{
        fontSize: valueFontSize,
        fontWeight: 700,
        color: "var(--dga-neutral-900)",
        lineHeight: 1,
        letterSpacing: "-0.5px",
      }}>
        {value}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
        {subtitle && (
          <span style={{ fontSize: 12, color: "var(--dga-neutral-400)" }}>{subtitle}</span>
        )}
        {trend && (
          <span style={{
            fontSize: 11,
            fontWeight: 600,
            color: trend.positive ? "var(--dga-success-600)" : "var(--dga-error-600)",
            background: trend.positive ? "var(--dga-success-50)" : "var(--dga-error-50)",
            padding: "2px 8px",
            borderRadius: "var(--radius-full)",
          }}>
            {trend.positive ? "↑" : "↓"} {trend.value}
          </span>
        )}
      </div>
    </div>
  );
}
