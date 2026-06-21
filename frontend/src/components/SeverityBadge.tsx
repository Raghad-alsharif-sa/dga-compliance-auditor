// components/SeverityBadge.tsx — DGA Severity Badge
import { getSeverityColor, getSeverityBg, getSeverityLabel } from "../services/compliance";
import type { Violation } from "../types";

interface Props {
  severity: Violation["severity"];
  showDot?: boolean;
}

export default function SeverityBadge({ severity, showDot = true }: Props) {
  return (
    <span
      role="status"
      aria-label={`مستوى الخطورة: ${getSeverityLabel(severity)}`}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "3px 10px",
        borderRadius: "var(--radius-full)",
        fontSize: 11,
        fontWeight: 600,
        color: getSeverityColor(severity),
        background: getSeverityBg(severity),
        whiteSpace: "nowrap",
      }}
    >
      {showDot && (
        <span style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: getSeverityColor(severity),
          flexShrink: 0,
        }} aria-hidden="true" />
      )}
      {getSeverityLabel(severity)}
    </span>
  );
}
