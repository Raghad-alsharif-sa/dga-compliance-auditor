// pages/AuditResults.tsx — Full Audit Results Page
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import ScoreRing from "../components/ScoreRing";
import CategoryScores from "../components/CategoryScores";
import ViolationsTable from "../components/ViolationsTable";
import ViolationDistribution from "../components/ViolationDistribution";
import type { ScanResult, Violation } from "../types";
import { computeComplianceScore } from "../services/compliance";
import { aiApi, scanApi } from "../services/api";

// ─────────────────────────────────────────────────────────────
// Real DGA standards (backend standards knowledge layer)
// ─────────────────────────────────────────────────────────────
// The backend's POST /ai/recommendations/:scanId now derives violations
// against the real DGA standards catalog (backend/data/standards.json,
// generated from docs/DGA-Standards.xlsx) instead of the old hardcoded
// placeholder codes ("3.1.1", "2.4.7", ...). Each violation carries a
// `relatedStandards` array with the real standard id/title/category/
// referenceUrl, sourced from services/standardsService.js on the server.
// These shapes are kept local to this file (rather than added to
// ../types) to stay within this pass's allowed file list.
const API_BASE = "http://localhost:5000";

interface DGAStandardRef {
  id: string;
  title: string;
  titleEn?: string;
  category: string;
  referenceUrl: string | null;
}

interface DGAMeasuredStandard extends DGAStandardRef {
  measuredBy: string | null;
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

function dedupeStandards(standards: DGAStandardRef[]): DGAStandardRef[] {
  const map = new Map<string, DGAStandardRef>();
  for (const s of standards) if (s && !map.has(s.id)) map.set(s.id, s);
  return [...map.values()];
}

// A measured standard is "compliant" for the current scan when the scan
// metric it's tied to (standard.measuredBy) passes. Mirrors the exact
// pass/fail rules backend/server.js uses to derive violations, so this
// matches the live scan data rather than re-deriving fake state.
function isMeasuredStandardCompliant(standard: DGAMeasuredStandard, scan: ScanResult): boolean | null {
  switch (standard.measuredBy) {
    case "rtl": return !!scan.hasRTL;
    case "headingStructure": return scan.h1Count === 1;
    case "buttonText": return (scan.buttonsWithoutText || 0) === 0;
    case "formLabels": return (scan.inputsWithoutLabel || 0) === 0;
    default: return null;
  }
}

function StandardCard({ standard }: { standard: DGAStandardRef }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", gap: 6,
      background: "var(--dga-neutral-50)", borderRadius: "var(--radius-md)",
      padding: "var(--space-4)", border: "1px solid var(--dga-border-light)",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", flexWrap: "wrap" }}>
        <code style={{
          fontSize: 11, fontWeight: 700, color: "var(--dga-primary-600)",
          background: "var(--dga-primary-50)", padding: "2px 8px", borderRadius: 4,
        }}>{standard.id}</code>
        <span style={{
          fontSize: 11, color: "var(--dga-neutral-500)",
          background: "var(--dga-neutral-100)", padding: "2px 8px", borderRadius: "var(--radius-sm)",
        }}>{dgaCategoryLabel(standard.category)}</span>
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, color: "var(--dga-neutral-800)", lineHeight: 1.5 }}>
        {standard.title}
      </div>
      {standard.referenceUrl ? (
        <a href={standard.referenceUrl} target="_blank" rel="noopener noreferrer"
          style={{ fontSize: 12, color: "var(--dga-primary-600)" }}>
          عرض دليل التصميم ↗
        </a>
      ) : (
        <span style={{ fontSize: 11, color: "var(--dga-neutral-400)" }}>لا يوجد رابط مرجعي لهذا المعيار</span>
      )}
    </div>
  );
}

export default function AuditResults() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const scanId = searchParams.get("id");

  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [previousScan, setPreviousScan] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(!!scanId);
  const [loadError, setLoadError] = useState("");

  // Real violations + their related DGA standards, sourced from the
  // backend (POST /ai/recommendations/:scanId), not the old local
  // placeholder generator.
  const [violations, setViolations] = useState<ViolationWithStandards[]>([]);
  const [previousViolationsCount, setPreviousViolationsCount] = useState<number | null>(null);
  const [measuredStandards, setMeasuredStandards] = useState<DGAMeasuredStandard[]>([]);

  useEffect(() => {
    document.title = "نتائج التدقيق — DGA Compliance Auditor";
  }, []);

  // Full catalog of the real, automatically-measurable DGA standards
  // (GET /standards/measured) — used to compute "matched / unmatched"
  // counts against this scan instead of a hardcoded placeholder total.
  useEffect(() => {
    fetch(`${API_BASE}/standards/measured`)
      .then((r) => r.json())
      .then((data: DGAMeasuredStandard[]) => setMeasuredStandards(data))
      .catch(() => setMeasuredStandards([]));
  }, []);

  // If a specific scan id is requested via ?id=, fetch it from SQLite.
  // Without an id, load the latest persisted scan from the backend.
  useEffect(() => {
    if (!scanId) {
      setLoading(true);
      scanApi.latest()
        .then((data) => setScanResult(data))
        .catch((e) => setLoadError(e instanceof Error ? e.message : "تعذر تحميل الفحص المطلوب"))
        .finally(() => setLoading(false));
      return;
    }
    setLoading(true);
    scanApi.get(scanId)
      .then((data) => setScanResult(data))
      .catch((e) => setLoadError(e instanceof Error ? e.message : "تعذر تحميل الفحص المطلوب"))
      .finally(() => setLoading(false));
  }, [scanId]);

  // Real violations for this scan, derived server-side against the
  // actual DGA standards catalog (real id/title/category/referenceUrl
  // attached to each via relatedStandards).
  useEffect(() => {
    if (scanResult?.id === undefined) {
      setViolations([]);
      return;
    }
    aiApi.recommendations(scanResult.id)
      .then((data) => setViolations((data.violations as ViolationWithStandards[]) || []))
      .catch(() => setViolations([]));
  }, [scanResult?.id]);

  // Fetch full scan history once to compute a real percentage-change
  // badge against the previous scan of the same URL (no fabricated
  // trend numbers).
  useEffect(() => {
    if (!scanResult?.url) return;
    scanApi.list()
      .then((history) => {
        const prev = history.find(s => s.url === scanResult.url && s.id !== scanResult.id);
        setPreviousScan(prev || null);
      })
      .catch(() => setPreviousScan(null));
  }, [scanResult?.url, scanResult?.id]);

  // Real violation count for the previous scan (for the delta badge),
  // also sourced from the backend rather than re-derived locally.
  useEffect(() => {
    if (previousScan?.id === undefined) {
      setPreviousViolationsCount(null);
      return;
    }
    aiApi.recommendations(previousScan.id)
      .then((data) => setPreviousViolationsCount(data.violations.length))
      .catch(() => setPreviousViolationsCount(null));
  }, [previousScan?.id]);

  if (loading) {
    return (
      <Layout>
        <div style={{ textAlign: "center", padding: "var(--space-16)", color: "var(--dga-neutral-400)" }}>
          جارٍ تحميل نتائج الفحص...
        </div>
      </Layout>
    );
  }

  if (!scanResult || loadError) {
    return (
      <Layout>
        <div style={{
          maxWidth: 480, margin: "var(--space-16) auto", textAlign: "center",
          padding: "var(--space-6)",
        }}>
          <div style={{ fontSize: 64, marginBottom: "var(--space-4)" }}>🔍</div>
          <h1 style={{ fontSize: 24, color: "var(--dga-neutral-800)", marginBottom: "var(--space-3)" }}>
            {loadError || "لا توجد نتائج تدقيق"}
          </h1>
          <p style={{ color: "var(--dga-neutral-500)", marginBottom: "var(--space-6)" }}>
            قم بإجراء فحص لموقع أولاً من الصفحة الرئيسية
          </p>
          <button
            onClick={() => navigate("/")}
            style={{
              background: "var(--dga-primary-600)", color: "#fff",
              border: "none", borderRadius: "var(--radius-md)",
              padding: "12px var(--space-6)", fontSize: 14, fontWeight: 600,
              cursor: "pointer",
            }}
          >
            ابدأ تدقيقاً جديداً
          </button>
        </div>
      </Layout>
    );
  }

  const scores         = computeComplianceScore(scanResult);
  const previousScores = previousScan ? computeComplianceScore(previousScan) : null;
  const scoreDelta      = previousScores ? scores.overall - previousScores.overall : null;
  const violationsDelta = previousScan && previousViolationsCount !== null
    ? violations.length - previousViolationsCount
    : null;

  const scanDate   = scanResult.scanDate
    ? new Date(scanResult.scanDate).toLocaleDateString("ar-SA", {
        year: "numeric", month: "long", day: "numeric",
        hour: "2-digit", minute: "2-digit",
      })
    : "غير محدد";

  return (
    <Layout>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "var(--space-8) var(--space-6)" }}>

        {/* ═══ BREADCRUMB ═══ */}
        <nav aria-label="مسار التصفح" style={{ marginBottom: "var(--space-6)" }}>
          <ol style={{ display: "flex", gap: 8, listStyle: "none", fontSize: 13 }}>
            <li><a href="/" style={{ color: "var(--dga-primary-600)" }}>الرئيسية</a></li>
            <li style={{ color: "var(--dga-neutral-400)" }}>›</li>
            <li style={{ color: "var(--dga-neutral-500)" }} aria-current="page">نتائج التدقيق</li>
          </ol>
        </nav>

        {/* ═══ PAGE HEADER ═══ */}
        <div style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
          padding: "var(--space-6)", marginBottom: "var(--space-6)",
          border: "1px solid var(--dga-border)", boxShadow: "var(--shadow-sm)",
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "var(--space-4)" }}>
            <div style={{ display: "flex", gap: "var(--space-4)", alignItems: "flex-start" }}>
              <div style={{
                width: 48, height: 48, borderRadius: "var(--radius-md)",
                background: "var(--dga-primary-50)", display: "flex",
                alignItems: "center", justifyContent: "center",
                fontSize: 24, flexShrink: 0,
              }} aria-hidden="true">🌐</div>
              <div>
                <h1 style={{ fontSize: 20, fontWeight: 700, color: "var(--dga-neutral-900)", marginBottom: 4 }}>
                  {scanResult.title || scanResult.url || "الموقع المفحوص"}
                </h1>
                {scanResult.url && (
                  <a href={scanResult.url} target="_blank" rel="noopener noreferrer"
                    style={{ fontSize: 13, color: "var(--dga-primary-600)", display: "flex", alignItems: "center", gap: 4 }}>
                    {scanResult.url}
                    <svg width="12" height="12" fill="none" viewBox="0 0 24 24" aria-label="رابط خارجي">
                      <path stroke="currentColor" strokeWidth="2" d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/>
                    </svg>
                  </a>
                )}
                <div style={{ fontSize: 12, color: "var(--dga-neutral-400)", marginTop: 4 }}>
                  تاريخ التدقيق: {scanDate}
                </div>
              </div>
            </div>
            <button
              onClick={() => window.print()}
              style={{
                background: "var(--dga-primary-600)", color: "#fff",
                border: "none", borderRadius: "var(--radius-md)",
                padding: "10px var(--space-5)", fontSize: 13, fontWeight: 600,
                cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
              }}
              aria-label="تصدير التقرير"
            >
              <svg width="16" height="16" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke="currentColor" strokeWidth="2" d="M12 15V3m0 12l-4-4m4 4l4-4M2 17l.621 2.485A2 2 0 004.561 21h14.878a2 2 0 001.94-1.515L22 17"/>
              </svg>
              تصدير التقرير
            </button>
          </div>
        </div>

        {/* ═══ TABS ═══ */}
        <ResultTabs
          scanResult={scanResult}
          scores={scores}
          violations={violations}
          scoreDelta={scoreDelta}
          violationsDelta={violationsDelta}
          measuredStandards={measuredStandards}
        />

      </div>
    </Layout>
  );
}

function ResultTabs({ scanResult, scores, violations, scoreDelta, violationsDelta, measuredStandards }: {
  scanResult: ScanResult;
  scores: ReturnType<typeof computeComplianceScore>;
  violations: ViolationWithStandards[];
  scoreDelta: number | null;
  violationsDelta: number | null;
  measuredStandards: DGAMeasuredStandard[];
}) {
  const tabs = ["ملخص النتائج", "تفاصيل المعايير", "الصفحات المفحوصة", "معلومات الموقع"];
  const [active, setActive] = useState(0);

  return (
    <div>
      {/* Tab List */}
      <div
        role="tablist"
        aria-label="أقسام نتائج التدقيق"
        style={{
          display: "flex", gap: 0, marginBottom: "var(--space-6)",
          background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
          border: "1px solid var(--dga-border)", overflow: "hidden",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        {tabs.map((tab, i) => (
          <button
            key={tab}
            role="tab"
            aria-selected={active === i}
            aria-controls={`tab-panel-${i}`}
            id={`tab-${i}`}
            onClick={() => setActive(i)}
            style={{
              flex: 1, padding: "14px var(--space-4)", fontSize: 13, fontWeight: active === i ? 700 : 400,
              color: active === i ? "var(--dga-primary-600)" : "var(--dga-neutral-500)",
              background: active === i ? "var(--dga-primary-50)" : "transparent",
              border: "none", cursor: "pointer",
              borderBottom: active === i ? "2px solid var(--dga-primary-600)" : "2px solid transparent",
              transition: "all 0.15s",
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Panels */}
      <div role="tabpanel" id={`tab-panel-${active}`} aria-labelledby={`tab-${active}`}>
        {active === 0 && <SummaryTab scores={scores} violations={violations} scoreDelta={scoreDelta} violationsDelta={violationsDelta} measuredStandards={measuredStandards} scanResult={scanResult} />}
        {active === 1 && <StandardsTab violations={violations} />}
        {active === 2 && <PagesTab scanResult={scanResult} />}
        {active === 3 && <InfoTab scanResult={scanResult} />}
      </div>
    </div>
  );
}

function SummaryTab({ scores, violations, scoreDelta, violationsDelta, measuredStandards, scanResult }: {
  scores: ReturnType<typeof computeComplianceScore>;
  violations: ViolationWithStandards[];
  scoreDelta: number | null;
  violationsDelta: number | null;
  measuredStandards: DGAMeasuredStandard[];
  scanResult: ScanResult;
}) {
  // Matched / unmatched counts against the real measurable DGA standards
  // catalog (GET /standards/measured), not a hardcoded placeholder total.
  const matchedCount = measuredStandards.filter(s => isMeasuredStandardCompliant(s, scanResult) === true).length;
  const unmatchedCount = measuredStandards.filter(s => isMeasuredStandardCompliant(s, scanResult) === false).length;

  return (
    <div>
      {/* Score Cards */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
        gap: "var(--space-4)", marginBottom: "var(--space-6)",
      }}>
        <StatCard title="مستوى الامتثال العام" value={`${scores.overall}%`}
          trend={scoreDelta !== null ? { value: `${scoreDelta >= 0 ? "+" : ""}${scoreDelta}% عن الفحص السابق`, positive: scoreDelta >= 0 } : undefined}
          color={scores.overall >= 70 ? "success" : "warning"} />
        <StatCard title="إجمالي المخالفات" value={violations.length}
          subtitle="مخالفة"
          trend={violationsDelta !== null ? { value: `${violationsDelta >= 0 ? "+" : ""}${violationsDelta} عن الفحص السابق`, positive: violationsDelta <= 0 } : undefined}
          color="warning" />
        <StatCard title="إجمالي الصفحات" value="1" subtitle="صفحة مفحوصة" color="info" />
        <StatCard title="معايير DGA القابلة للقياس مطابقة"
          value={measuredStandards.length > 0 ? `${matchedCount} / ${measuredStandards.length}` : "—"}
          color="success" />
        <StatCard title="معايير DGA القابلة للقياس غير مطابقة"
          value={String(unmatchedCount)}
          color="error" />
      </div>

      {/* Charts Row */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-6)", marginBottom: "var(--space-6)" }}>
        <div style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
          padding: "var(--space-6)", border: "1px solid var(--dga-border)",
        }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: "var(--space-5)", color: "var(--dga-neutral-800)" }}>
            الامتثال حسب الفئة
          </h2>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: "var(--space-6)" }}>
            <ScoreRing score={scores.overall} size={120} label="الامتثال الكلي" />
          </div>
          <CategoryScores scores={scores} />
        </div>

        <div style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
          padding: "var(--space-6)", border: "1px solid var(--dga-border)",
        }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: "var(--space-5)", color: "var(--dga-neutral-800)" }}>
            توزيع المخالفات
          </h2>
          <ViolationDistribution violations={violations} />
        </div>
      </div>

      {/* Top Violations */}
      <div style={{
        background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
        padding: "var(--space-6)", border: "1px solid var(--dga-border)",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "var(--space-5)" }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: "var(--dga-neutral-800)" }}>أعلى المخالفات</h2>
          <a href="/violations" style={{ fontSize: 12, color: "var(--dga-primary-600)" }}>← عرض جميع المخالفات</a>
        </div>
        <ViolationsTable violations={violations.slice(0, 5)} showPagination={false} />
      </div>
    </div>
  );
}

function StandardsTab({ violations }: { violations: ViolationWithStandards[] }) {
  const relatedStandards = dedupeStandards(violations.flatMap(v => v.relatedStandards || []));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      <div style={{
        background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
        padding: "var(--space-6)", border: "1px solid var(--dga-border)",
      }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: "var(--space-5)", color: "var(--dga-neutral-800)" }}>
          تفاصيل المعايير والمخالفات
        </h2>
        <ViolationsTable violations={violations} />
      </div>

      {relatedStandards.length > 0 && (
        <div style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
          padding: "var(--space-6)", border: "1px solid var(--dga-border)",
        }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: "var(--space-2)", color: "var(--dga-neutral-800)" }}>
            معايير DGA المرتبطة
          </h2>
          <p style={{ fontSize: 12, color: "var(--dga-neutral-400)", marginBottom: "var(--space-5)" }}>
            بيانات حقيقية من كتالوج معايير هيئة الحكومة الرقمية (DGA-Standards.xlsx)، وليست رموزاً افتراضية.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            {relatedStandards.map(s => <StandardCard key={s.id} standard={s} />)}
          </div>
        </div>
      )}
    </div>
  );
}

function PagesTab({ scanResult }: { scanResult: ScanResult }) {
  return (
    <div style={{
      background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
      padding: "var(--space-6)", border: "1px solid var(--dga-border)",
    }}>
      <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: "var(--space-5)", color: "var(--dga-neutral-800)" }}>
        الصفحات المفحوصة
      </h2>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              {["الصفحة","عنوان الصفحة","عدد الروابط","دعم RTL","المخالفات"].map(h => (
                <th key={h} style={{
                  padding: "10px 14px", textAlign: "right", fontSize: 12,
                  fontWeight: 600, color: "var(--dga-neutral-500)",
                  borderBottom: "2px solid var(--dga-border)", background: "var(--dga-neutral-50)",
                }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: "12px 14px", fontSize: 13, borderBottom: "1px solid var(--dga-border-light)", fontFamily: "monospace", color: "var(--dga-primary-600)" }}>
                {scanResult.url || "/"}
              </td>
              <td style={{ padding: "12px 14px", fontSize: 13, borderBottom: "1px solid var(--dga-border-light)", color: "var(--dga-neutral-800)" }}>
                {scanResult.title || "—"}
              </td>
              <td style={{ padding: "12px 14px", borderBottom: "1px solid var(--dga-border-light)" }}>
                <span style={{
                  fontSize: 11, fontWeight: 600,
                  color: scanResult.hasRTL ? "var(--dga-success-600)" : "var(--dga-error-600)",
                  background: scanResult.hasRTL ? "var(--dga-success-50)" : "var(--dga-error-50)",
                  padding: "2px 8px", borderRadius: "var(--radius-full)",
                }}>
                  {scanResult.hasRTL ? "مدعوم" : "غير مدعوم"}
                </span>
              </td>
              <td style={{ padding: "12px 14px", fontSize: 13, borderBottom: "1px solid var(--dga-border-light)", textAlign: "center", fontWeight: 600, color: "var(--dga-error-600)" }}>
                {(scanResult.imagesWithoutAlt||0)+(scanResult.buttonsWithoutText||0)+(scanResult.inputsWithoutLabel||0)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function InfoTab({ scanResult }: { scanResult: ScanResult }) {
  const rows = [
    { label: "عنوان الصفحة",           value: scanResult.title },
    { label: "إجمالي الصور",           value: scanResult.imagesCount },
    { label: "صور بدون alt",           value: scanResult.imagesWithoutAlt },
    { label: "أزرار بدون نص",          value: scanResult.buttonsWithoutText },
    { label: "حقول بدون تسمية",        value: scanResult.inputsWithoutLabel },
    { label: "عدد عناصر H1",           value: scanResult.h1Count },
    { label: "دعم الاتجاه RTL",        value: scanResult.hasRTL ? "✓ مدعوم" : "✗ غير مدعوم" },
  ];

  return (
    <div style={{
      background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
      padding: "var(--space-6)", border: "1px solid var(--dga-border)",
    }}>
      <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: "var(--space-5)", color: "var(--dga-neutral-800)" }}>
        معلومات الموقع — بيانات الفحص الخام
      </h2>
      <dl>
        {rows.map(({ label, value }, i) => (
          <div key={label} style={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            padding: "12px 0",
            borderBottom: i < rows.length - 1 ? "1px solid var(--dga-border-light)" : "none",
          }}>
            <dt style={{ fontSize: 13, color: "var(--dga-neutral-500)", fontWeight: 500 }}>{label}</dt>
            <dd style={{ fontSize: 14, color: "var(--dga-neutral-800)", fontWeight: 600 }}>{String(value ?? "—")}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
