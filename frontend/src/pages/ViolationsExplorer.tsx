// pages/ViolationsExplorer.tsx — Full Violations Explorer
import { useState, useMemo, useEffect } from "react";
import Layout from "../components/Layout";
import SeverityBadge from "../components/SeverityBadge";
import { getCategoryLabel } from "../services/compliance";
import type { Violation, ScanResult, ViolationCategory } from "../types";
import { aiApi, scanApi } from "../services/api";

const ALL = "all";

// ─────────────────────────────────────────────────────────────
// Real DGA standards (backend standards knowledge layer)
// ─────────────────────────────────────────────────────────────
// Violations are now sourced from POST /ai/recommendations/:scanId,
// which derives them against the real DGA standards catalog
// (backend/data/standards.json) instead of the old local placeholder
// codes ("3.1.1", "2.4.7", ...). Each violation carries a
// `relatedStandards` array with the real standard id/title/category/
// referenceUrl. Kept local to this file to stay within this pass's
// allowed file list.
interface DGAStandardRef {
  id: string;
  title: string;
  titleEn?: string;
  category: string;
  referenceUrl: string | null;
}

interface ViolationWithStandards extends Violation {
  relatedStandards?: DGAStandardRef[];
}

const DGA_CATEGORY_LABELS: Record<string, string> = {
  accessibility: "إمكانية الوصول",
  colors: "الألوان",
  typography: "الطباعة",
  spacing: "المسافات",
  components: "المكونات",
  navigation: "التنقل",
  forms: "النماذج",
  layout: "التخطيط",
};
const dgaCategoryLabel = (category: string) => DGA_CATEGORY_LABELS[category] || category;

// Same "ID + category chip + title + reference link" presentation used by
// StandardCard in AuditResults.tsx, reused here for each violation's real
// related DGA standards instead of the old bare <code>{v.standard}</code>
// placeholder badge.
function StandardChips({ standards }: { standards: DGAStandardRef[] }) {
  if (standards.length === 0) {
    return (
      <span style={{
        fontSize: 11, color: "var(--dga-neutral-400)",
        background: "var(--dga-neutral-100)", padding: "2px 8px",
        borderRadius: "var(--radius-sm)",
      }}>لا يوجد معيار DGA مطابق</span>
    );
  }
  return (
    <>
      {standards.map(s => (
        <div key={s.id} style={{
          display: "flex", flexDirection: "column", gap: 4,
          background: "var(--dga-neutral-50)", borderRadius: "var(--radius-md)",
          padding: "var(--space-3)", border: "1px solid var(--dga-border-light)",
          minWidth: 220,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
            <code style={{
              fontSize: 11, fontWeight: 700, color: "var(--dga-primary-600)",
              background: "var(--dga-primary-50)", padding: "2px 8px", borderRadius: 4,
            }}>{s.id}</code>
            <span style={{
              fontSize: 11, color: "var(--dga-neutral-500)",
              background: "var(--dga-neutral-100)", padding: "2px 8px", borderRadius: "var(--radius-sm)",
            }}>{dgaCategoryLabel(s.category)}</span>
          </div>
          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--dga-neutral-800)", lineHeight: 1.5 }}>
            {s.title}
          </div>
          {s.referenceUrl ? (
            <a href={s.referenceUrl} target="_blank" rel="noopener noreferrer"
              style={{ fontSize: 11, color: "var(--dga-primary-600)" }}>
              عرض دليل التصميم ↗
            </a>
          ) : (
            <span style={{ fontSize: 11, color: "var(--dga-neutral-400)" }}>لا يوجد رابط مرجعي لهذا المعيار</span>
          )}
        </div>
      ))}
    </>
  );
}

export default function ViolationsExplorer() {
  const [search,   setSearch]   = useState("");
  const [severity, setSeverity] = useState<string>(ALL);
  const [category, setCategory] = useState<string>(ALL);
  const [status,   setStatus]   = useState<string>(ALL);
  const [page,     setPage]     = useState(1);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [allViolations, setAllViolations] = useState<ViolationWithStandards[]>([]);
  const [loading, setLoading] = useState(true);
  const PAGE_SIZE = 10;

  useEffect(() => { document.title = "استكشاف المخالفات — DGA Compliance Auditor"; }, []);

  useEffect(() => {
    scanApi.latest()
      .then(setScanResult)
      .catch(() => setScanResult(null))
      .finally(() => setLoading(false));
  }, []);

  // Real violations for the latest scan, derived server-side against the
  // actual DGA standards catalog — each carries its real standard
  // id/title/category/referenceUrl via relatedStandards.
  useEffect(() => {
    if (scanResult?.id === undefined) {
      setAllViolations([]);
      return;
    }
    aiApi.recommendations(scanResult.id)
      .then((data) => setAllViolations((data.violations as ViolationWithStandards[]) || []))
      .catch(() => setAllViolations([]));
  }, [scanResult?.id]);

  const filtered = useMemo(() => {
    return allViolations.filter(v => {
      if (search   && !v.description.includes(search) && !v.standard.includes(search)) return false;
      if (severity !== ALL && v.severity !== severity) return false;
      if (category !== ALL && v.category !== category) return false;
      if (status   !== ALL && v.status   !== status)   return false;
      return true;
    });
  }, [allViolations, search, severity, category, status]);

  const paged        = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalPages   = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const categories   = [...new Set(allViolations.map(v => v.category))] as ViolationCategory[];

  const handleSearch = (v: string) => { setSearch(v); setPage(1); };

  return (
    <Layout>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "var(--space-8) var(--space-6)" }}>

        {/* Breadcrumb */}
        <nav aria-label="مسار التصفح" style={{ marginBottom: "var(--space-6)" }}>
          <ol style={{ display: "flex", gap: 8, listStyle: "none", fontSize: 13 }}>
            <li><a href="/" style={{ color: "var(--dga-primary-600)" }}>الرئيسية</a></li>
            <li style={{ color: "var(--dga-neutral-400)" }}>›</li>
            <li style={{ color: "var(--dga-neutral-800)", fontWeight: 600 }} aria-current="page">استكشاف المخالفات</li>
          </ol>
        </nav>

        {/* Page Header */}
        <div style={{ marginBottom: "var(--space-6)" }}>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--dga-neutral-900)" }}>
            استكشاف المخالفات
          </h1>
          <p style={{ fontSize: 13, color: "var(--dga-neutral-500)", marginTop: 4 }}>
            إجمالي المخالفات: <strong>{allViolations.length}</strong>
          </p>
        </div>

        {/* Filters Bar */}
        <div style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
          padding: "var(--space-4) var(--space-5)",
          border: "1px solid var(--dga-border)", marginBottom: "var(--space-6)",
          display: "flex", gap: "var(--space-3)", flexWrap: "wrap", alignItems: "center",
        }}>
          {/* Search */}
          <div style={{ position: "relative", flex: 2, minWidth: 200 }}>
            <label htmlFor="vio-search" className="sr-only">بحث في المخالفات</label>
            <svg width="14" height="14" fill="none" viewBox="0 0 24 24" aria-hidden="true"
              style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", color: "var(--dga-neutral-400)" }}>
              <path stroke="currentColor" strokeWidth="2" d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z"/>
            </svg>
            <input
              id="vio-search"
              type="search"
              value={search}
              onChange={e => handleSearch(e.target.value)}
              placeholder="بحث في المخالفات..."
              style={{
                width: "100%", padding: "9px 36px 9px 12px",
                borderRadius: "var(--radius-md)", border: "1px solid var(--dga-border)",
                fontSize: 13, outline: "none", boxSizing: "border-box",
              }}
            />
          </div>

          {/* Severity Filter */}
          <div>
            <label htmlFor="sev-filter" className="sr-only">تصفية حسب المستوى</label>
            <select
              id="sev-filter"
              value={severity}
              onChange={e => { setSeverity(e.target.value); setPage(1); }}
              style={selectStyle}
            >
              <option value={ALL}>جميع المستويات</option>
              <option value="critical">حرجة</option>
              <option value="high">عالية</option>
              <option value="medium">متوسطة</option>
              <option value="low">منخفضة</option>
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <label htmlFor="cat-filter" className="sr-only">تصفية حسب الفئة</label>
            <select
              id="cat-filter"
              value={category}
              onChange={e => { setCategory(e.target.value); setPage(1); }}
              style={selectStyle}
            >
              <option value={ALL}>جميع الفئات</option>
              {categories.map(c => (
                <option key={c} value={c}>{getCategoryLabel(c)}</option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <label htmlFor="sta-filter" className="sr-only">تصفية حسب الحالة</label>
            <select
              id="sta-filter"
              value={status}
              onChange={e => { setStatus(e.target.value); setPage(1); }}
              style={selectStyle}
            >
              <option value={ALL}>جميع الحالات</option>
              <option value="pending">قيد المراجعة</option>
              <option value="in_progress">قيد المعالجة</option>
              <option value="fixed">تم الإصلاح</option>
            </select>
          </div>

          {(search || severity !== ALL || category !== ALL || status !== ALL) && (
            <button
              onClick={() => { setSearch(""); setSeverity(ALL); setCategory(ALL); setStatus(ALL); setPage(1); }}
              style={{
                background: "var(--dga-error-50)", color: "var(--dga-error-600)",
                border: "none", borderRadius: "var(--radius-sm)",
                padding: "8px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer",
              }}
              aria-label="مسح الفلاتر"
            >
              ✕ مسح الفلاتر
            </button>
          )}
        </div>

        {/* Violations Grid */}
        {loading ? (
          <EmptyState icon="⏳" title="جاري التحميل" desc="جاري تحميل أحدث فحص من الخادم" />
        ) : !scanResult ? (
          <EmptyState
            icon="🔍"
            title="لا توجد بيانات فحص"
            desc="قم بإجراء فحص لموقع أولاً من الصفحة الرئيسية"
            action={{ label: "ابدأ تدقيقاً", href: "/" }}
          />
        ) : filtered.length === 0 ? (
          <EmptyState icon="✅" title="لا توجد مخالفات" desc="لا توجد مخالفات مطابقة لمعايير التصفية الحالية" />
        ) : (
          <>
            <div style={{
              fontSize: 13, color: "var(--dga-neutral-500)",
              marginBottom: "var(--space-4)",
            }}>
              عرض {(page-1)*PAGE_SIZE+1} - {Math.min(page*PAGE_SIZE, filtered.length)} من {filtered.length} مخالفة
            </div>

            {/* Cards */}
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)", marginBottom: "var(--space-6)" }}>
              {paged.map(v => <ViolationCard key={v.id} violation={v} />)}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <nav aria-label="ترقيم الصفحات" style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "var(--space-4) 0",
              }}>
                <span style={{ fontSize: 13, color: "var(--dga-neutral-500)" }}>
                  الصفحة {page} من {totalPages}
                </span>
                <ol style={{ display: "flex", gap: 6, listStyle: "none" }}>
                  <li>
                    <button onClick={() => setPage(p => Math.max(1,p-1))} disabled={page===1}
                      style={pgBtn(false, page===1)}>السابق</button>
                  </li>
                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => (
                    <li key={i+1}>
                      <button onClick={() => setPage(i+1)} aria-current={page===i+1 ? "page" : undefined}
                        style={pgBtn(page===i+1, false)}>{i+1}</button>
                    </li>
                  ))}
                  <li>
                    <button onClick={() => setPage(p => Math.min(totalPages,p+1))} disabled={page===totalPages}
                      style={pgBtn(false, page===totalPages)}>التالي</button>
                  </li>
                </ol>
              </nav>
            )}
          </>
        )}
      </div>

      <style>{`.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}`}</style>
    </Layout>
  );
}

function ViolationCard({ violation: v }: { violation: ViolationWithStandards }) {
  const [expanded, setExpanded] = useState(false);
  const relatedStandards = v.relatedStandards || [];

  return (
    <article
      style={{
        background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
        border: "1px solid var(--dga-border)", overflow: "hidden",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div style={{
        display: "flex", alignItems: "flex-start", gap: "var(--space-4)",
        padding: "var(--space-5)",
      }}>
        {/* Severity Indicator */}
        <div style={{
          width: 4, height: "auto", alignSelf: "stretch",
          background: v.severity === "critical" ? "var(--dga-error-500)" :
                      v.severity === "high"     ? "var(--dga-warning-500)" :
                      v.severity === "medium"   ? "var(--dga-info-500)" :
                                                  "var(--dga-success-500)",
          borderRadius: "var(--radius-full)", flexShrink: 0,
        }} aria-hidden="true" />

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", flexWrap: "wrap", marginBottom: "var(--space-2)" }}>
            <SeverityBadge severity={v.severity} />
            <span style={{
              fontSize: 11, color: "var(--dga-neutral-500)",
              background: "var(--dga-neutral-100)", padding: "2px 8px",
              borderRadius: "var(--radius-sm)",
            }}>{getCategoryLabel(v.category)}</span>
          </div>

          <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--dga-neutral-800)", marginBottom: "var(--space-2)", lineHeight: 1.5 }}>
            {v.description}
          </h3>

          <div style={{ display: "flex", gap: "var(--space-6)", flexWrap: "wrap", marginBottom: "var(--space-3)" }}>
            <div style={{ fontSize: 12, color: "var(--dga-neutral-500)" }}>
              <span style={{ fontWeight: 500 }}>الصفحة: </span>
              <code style={{ color: "var(--dga-primary-600)", fontSize: 11 }}>{v.page}</code>
            </div>
            <div style={{ fontSize: 12, color: "var(--dga-neutral-500)" }}>
              <span style={{ fontWeight: 500 }}>عدد التكرارات: </span>
              <strong style={{ color: "var(--dga-neutral-800)" }}>{v.count}</strong>
            </div>
            <StatusPill status={v.status} />
          </div>

          {/* Real DGA standard(s) related to this violation — id, title,
              category, and reference URL, replacing the old bare
              <code>{v.standard}</code> placeholder code. */}
          <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
            <StandardChips standards={relatedStandards} />
          </div>
        </div>

        <button
          onClick={() => setExpanded(e => !e)}
          aria-expanded={expanded}
          aria-controls={`fix-${v.id}`}
          style={{
            background: "var(--dga-neutral-100)", border: "none",
            borderRadius: "var(--radius-sm)", padding: "6px 12px",
            fontSize: 12, cursor: "pointer", color: "var(--dga-neutral-600)",
            whiteSpace: "nowrap", flexShrink: 0,
          }}
        >
          {expanded ? "إخفاء ▲" : "التفاصيل ▼"}
        </button>
      </div>

      {/* Fix suggestion */}
      {expanded && v.fix && (
        <div
          id={`fix-${v.id}`}
          style={{
            background: "var(--dga-success-50)", borderTop: "1px solid var(--dga-border)",
            padding: "var(--space-4) var(--space-5)",
          }}
        >
          <div style={{ display: "flex", gap: "var(--space-3)", alignItems: "flex-start" }}>
            <span style={{
              background: "var(--dga-success-100)", color: "var(--dga-success-700)",
              borderRadius: "var(--radius-sm)", padding: "4px 10px",
              fontSize: 11, fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0,
            }}>
              💡 اقتراح الإصلاح
            </span>
            <p style={{ fontSize: 13, color: "var(--dga-neutral-700)", lineHeight: 1.6 }}>{v.fix}</p>
          </div>
        </div>
      )}
    </article>
  );
}

function StatusPill({ status }: { status: Violation["status"] }) {
  const map = {
    pending:     { label: "قيد المراجعة", c: "var(--dga-warning-600)", bg: "var(--dga-warning-50)" },
    in_progress: { label: "قيد المعالجة", c: "var(--dga-info-600)",    bg: "var(--dga-info-50)"    },
    fixed:       { label: "تم الإصلاح",   c: "var(--dga-success-600)", bg: "var(--dga-success-50)" },
  };
  const { label, c, bg } = map[status];
  return (
    <span style={{ fontSize: 11, fontWeight: 600, color: c, background: bg,
      padding: "2px 8px", borderRadius: "var(--radius-full)" }}>
      {label}
    </span>
  );
}

function EmptyState({ icon, title, desc, action }: {
  icon: string; title: string; desc: string;
  action?: { label: string; href: string };
}) {
  return (
    <div style={{
      background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
      padding: "var(--space-16)", textAlign: "center",
      border: "1px solid var(--dga-border)",
    }}>
      <div style={{ fontSize: 48, marginBottom: "var(--space-4)" }}>{icon}</div>
      <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--dga-neutral-800)", marginBottom: "var(--space-2)" }}>{title}</h2>
      <p style={{ fontSize: 14, color: "var(--dga-neutral-500)", marginBottom: action ? "var(--space-6)" : 0 }}>{desc}</p>
      {action && (
        <a href={action.href} style={{
          display: "inline-block", background: "var(--dga-primary-600)", color: "#fff",
          borderRadius: "var(--radius-md)", padding: "10px var(--space-6)",
          fontSize: 14, fontWeight: 600,
        }}>{action.label}</a>
      )}
    </div>
  );
}

const selectStyle: React.CSSProperties = {
  padding: "8px 12px", borderRadius: "var(--radius-md)",
  border: "1px solid var(--dga-border)", fontSize: 13,
  color: "var(--dga-neutral-700)", background: "var(--dga-surface)",
  outline: "none", cursor: "pointer",
};

function pgBtn(active: boolean, disabled: boolean): React.CSSProperties {
  return {
    padding: "5px 11px", borderRadius: "var(--radius-sm)", fontSize: 12,
    fontWeight: active ? 700 : 400,
    border: active ? "2px solid var(--dga-primary-600)" : "1px solid var(--dga-border)",
    background: active ? "var(--dga-primary-50)" : "var(--dga-surface)",
    color: disabled ? "var(--dga-neutral-300)" : active ? "var(--dga-primary-600)" : "var(--dga-neutral-600)",
    cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1,
  };
}
