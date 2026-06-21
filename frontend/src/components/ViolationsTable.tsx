// components/ViolationsTable.tsx — DGA Violations Data Table
import { useState } from "react";
import SeverityBadge from "./SeverityBadge";
import { getCategoryLabel } from "../services/compliance";
import type { Violation } from "../types";

interface Props {
  violations: Violation[];
  showPagination?: boolean;
  pageSize?: number;
}

export default function ViolationsTable({ violations, showPagination = true, pageSize = 10 }: Props) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(violations.length / pageSize));
  const paged = violations.slice((page - 1) * pageSize, page * pageSize);

  const thStyle: React.CSSProperties = {
    padding: "12px 16px",
    textAlign: "right",
    fontSize: 12,
    fontWeight: 600,
    color: "var(--dga-neutral-500)",
    borderBottom: "2px solid var(--dga-border)",
    whiteSpace: "nowrap",
    background: "var(--dga-neutral-50)",
  };

  const tdStyle: React.CSSProperties = {
    padding: "12px 16px",
    fontSize: 13,
    color: "var(--dga-neutral-700)",
    borderBottom: "1px solid var(--dga-border-light)",
    verticalAlign: "middle",
  };

  if (violations.length === 0) {
    return (
      <div style={{
        textAlign: "center",
        padding: "var(--space-12)",
        color: "var(--dga-neutral-400)",
        fontSize: 14,
      }}>
        <div style={{ fontSize: 40, marginBottom: "var(--space-3)" }}>✓</div>
        لا توجد مخالفات
      </div>
    );
  }

  return (
    <div>
      <div style={{ overflowX: "auto" }}>
        <table
          style={{ width: "100%", borderCollapse: "collapse", minWidth: 700 }}
          role="grid"
          aria-label="جدول المخالفات"
        >
          <thead>
            <tr>
              <th style={thStyle}>المستوى</th>
              <th style={thStyle}>المعيار</th>
              <th style={thStyle}>الوصف</th>
              <th style={thStyle}>الصفحة</th>
              <th style={thStyle}>عدد المخالفات</th>
              <th style={thStyle}>الحالة</th>
              <th style={thStyle}>الإصلاح المقترح</th>
            </tr>
          </thead>
          <tbody>
            {paged.map((v, i) => (
              <tr
                key={v.id}
                style={{
                  background: i % 2 === 0 ? "var(--dga-surface)" : "var(--dga-neutral-50)",
                  transition: "background 0.15s",
                }}
              >
                <td style={tdStyle}>
                  <SeverityBadge severity={v.severity} />
                </td>
                <td style={{ ...tdStyle, fontFamily: "monospace", fontSize: 12, color: "var(--dga-primary-600)", fontWeight: 600 }}>
                  {v.standard}
                </td>
                <td style={{ ...tdStyle, maxWidth: 300 }}>
                  <div style={{ fontWeight: 500, color: "var(--dga-neutral-800)", marginBottom: 2 }}>
                    {v.description}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--dga-neutral-400)" }}>
                    {getCategoryLabel(v.category)}
                  </div>
                </td>
                <td style={{ ...tdStyle, fontFamily: "monospace", fontSize: 12 }}>
                  {v.page}
                </td>
                <td style={{ ...tdStyle, textAlign: "center", fontWeight: 700, color: "var(--dga-neutral-800)" }}>
                  {v.count}
                </td>
                <td style={tdStyle}>
                  <StatusBadge status={v.status} />
                </td>
                <td style={tdStyle}>
                  {v.fix && (
                    <span
                      title={v.fix}
                      aria-label={`اقتراح إصلاح: ${v.fix}`}
                      style={{
                        background: "var(--dga-primary-50)",
                        color: "var(--dga-primary-600)",
                        border: "none",
                        borderRadius: "var(--radius-sm)",
                        padding: "4px 10px",
                        fontSize: 11,
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        cursor: "help",
                      }}
                    >
                      💡 يوجد اقتراح إصلاح
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showPagination && totalPages > 1 && (
        <nav
          aria-label="ترقيم الصفحات"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "var(--space-4) var(--space-6)",
            borderTop: "1px solid var(--dga-border)",
          }}
        >
          <span style={{ fontSize: 12, color: "var(--dga-neutral-500)" }}>
            عرض {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, violations.length)} من {violations.length}
          </span>
          <ol style={{ display: "flex", gap: "var(--space-1)", listStyle: "none" }} role="list">
            <li>
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                aria-label="الصفحة السابقة"
                style={paginationBtnStyle(false, page === 1)}
              >
                السابق
              </button>
            </li>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const pg = i + 1;
              return (
                <li key={pg}>
                  <button
                    onClick={() => setPage(pg)}
                    aria-current={page === pg ? "page" : undefined}
                    aria-label={`الصفحة ${pg}`}
                    style={paginationBtnStyle(page === pg, false)}
                  >
                    {pg}
                  </button>
                </li>
              );
            })}
            {totalPages > 5 && <li><span style={{ padding: "4px 8px", color: "var(--dga-neutral-400)" }}>...</span></li>}
            <li>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                aria-label="الصفحة التالية"
                style={paginationBtnStyle(false, page === totalPages)}
              >
                التالي
              </button>
            </li>
          </ol>
        </nav>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: Violation["status"] }) {
  const map = {
    pending:     { label: "قيد المراجعة", color: "var(--dga-warning-600)", bg: "var(--dga-warning-50)" },
    in_progress: { label: "قيد المعالجة", color: "var(--dga-info-600)",    bg: "var(--dga-info-50)"    },
    fixed:       { label: "تم إصلاحه",    color: "var(--dga-success-600)", bg: "var(--dga-success-50)" },
  };
  const { label, color, bg } = map[status];
  return (
    <span style={{
      fontSize: 11, fontWeight: 600, color, background: bg,
      padding: "3px 8px", borderRadius: "var(--radius-full)",
    }}>
      {label}
    </span>
  );
}

function paginationBtnStyle(active: boolean, disabled: boolean): React.CSSProperties {
  return {
    padding: "4px 10px",
    borderRadius: "var(--radius-sm)",
    fontSize: 12,
    fontWeight: active ? 700 : 400,
    border: active ? "2px solid var(--dga-primary-600)" : "1px solid var(--dga-border)",
    background: active ? "var(--dga-primary-50)" : "var(--dga-surface)",
    color: active ? "var(--dga-primary-600)" : disabled ? "var(--dga-neutral-300)" : "var(--dga-neutral-600)",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.5 : 1,
  };
}
