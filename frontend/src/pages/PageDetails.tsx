// pages/PageDetails.tsx — Detailed Page Analysis
import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import ScoreRing from "../components/ScoreRing";
import SeverityBadge from "../components/SeverityBadge";
import { computeComplianceScore, getCategoryLabel } from "../services/compliance";
import type { ScanResult, Violation } from "../types";
import { aiApi, scanApi } from "../services/api";

// ─────────────────────────────────────────────────────────────
// Real DGA standards (backend standards knowledge layer)
// ─────────────────────────────────────────────────────────────
// Violations are sourced from POST /ai/recommendations/:scanId, which
// derives them against the real DGA standards catalog
// (backend/data/standards.json) instead of the old local placeholder
// generator (services/compliance.ts deriveViolations + hardcoded
// "3.1.1" / "39" / etc. ids in StandardsPanel below). Each violation
// carries a `relatedStandards` array with the real standard
// id/title/category/referenceUrl. The measurable-standards catalog
// (GET /standards/measured) is fetched separately to drive
// StandardsPanel's pass/fail list. Kept local to this file to stay
// within this pass's allowed file list.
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

// A measured standard is "compliant" for the current scan when the scan
// metric it's tied to (standard.measuredBy) passes. Mirrors the exact
// pass/fail rules backend/server.js uses to derive violations, matching
// AuditResults.tsx's isMeasuredStandardCompliant so the two pages agree.
function isMeasuredStandardCompliant(standard: DGAMeasuredStandard, scan: ScanResult): boolean | null {
  switch (standard.measuredBy) {
    case "rtl": return !!scan.hasRTL;
    case "headingStructure": return scan.h1Count === 1;
    case "buttonText": return (scan.buttonsWithoutText || 0) === 0;
    case "formLabels": return (scan.inputsWithoutLabel || 0) === 0;
    default: return null;
  }
}

export default function PageDetails() {
  useEffect(() => { document.title = "تفاصيل الصفحة — DGA Compliance Auditor"; }, []);
  const [activeTab, setActiveTab] = useState(0);

  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(true);

  // Real violations for this scan, derived server-side against the
  // actual DGA standards catalog (real id/title/category/referenceUrl
  // attached to each via relatedStandards), replacing the old
  // deriveViolations(scanResult) placeholder-code generator.
  const [violations, setViolations] = useState<ViolationWithStandards[]>([]);

  // Full catalog of the real, automatically-measurable DGA standards
  // (GET /standards/measured) — used by StandardsPanel instead of the
  // old hardcoded placeholder array of fake standards.
  const [measuredStandards, setMeasuredStandards] = useState<DGAMeasuredStandard[]>([]);

  useEffect(() => {
    scanApi.latest()
      .then(setScanResult)
      .catch(() => setScanResult(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/standards/measured`)
      .then((r) => r.json())
      .then((data: DGAMeasuredStandard[]) => setMeasuredStandards(data))
      .catch(() => setMeasuredStandards([]));
  }, []);

  useEffect(() => {
    if (scanResult?.id === undefined) {
      setViolations([]);
      return;
    }
    aiApi.recommendations(scanResult.id)
      .then((data) => setViolations((data.violations as ViolationWithStandards[]) || []))
      .catch(() => setViolations([]));
  }, [scanResult?.id]);

  if (loading) {
    return (
      <Layout>
        <div style={{ textAlign: "center", padding: "var(--space-16)", color: "var(--dga-neutral-400)" }}>
          جاري تحميل بيانات الصفحة من الخادم...
        </div>
      </Layout>
    );
  }

  if (!scanResult) {
    return (
      <Layout>
        <div style={{ maxWidth: 480, margin: "var(--space-16) auto", textAlign: "center", padding: "var(--space-6)" }}>
          <div style={{ fontSize: 64, marginBottom: "var(--space-4)" }}>📄</div>
          <h1 style={{ fontSize: 22, color: "var(--dga-neutral-800)", marginBottom: "var(--space-3)" }}>لا توجد بيانات صفحة</h1>
          <p style={{ color: "var(--dga-neutral-500)", marginBottom: "var(--space-6)" }}>
            قم بإجراء فحص لموقع أولاً
          </p>
          <a href="/" style={{
            display: "inline-block", background: "var(--dga-primary-600)", color: "#fff",
            borderRadius: "var(--radius-md)", padding: "10px var(--space-6)", fontSize: 14, fontWeight: 600,
          }}>الرئيسية</a>
        </div>
      </Layout>
    );
  }

  const scores = computeComplianceScore(scanResult);

  return (
    <Layout>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "var(--space-8) var(--space-6)" }}>

        {/* Breadcrumb */}
        <nav aria-label="مسار التصفح" style={{ marginBottom: "var(--space-5)" }}>
          <ol style={{ display: "flex", gap: 8, listStyle: "none", fontSize: 13 }}>
            <li><a href="/" style={{ color: "var(--dga-primary-600)" }}>الرئيسية</a></li>
            <li style={{ color: "var(--dga-neutral-400)" }}>›</li>
            <li><a href="/results" style={{ color: "var(--dga-primary-600)" }}>تفاصيل الصفحات</a></li>
            <li style={{ color: "var(--dga-neutral-400)" }}>›</li>
            <li style={{ color: "var(--dga-neutral-800)", fontWeight: 600 }} aria-current="page">
              {scanResult.url || "/"}
            </li>
          </ol>
        </nav>

        {/* Page Title Row */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "flex-start",
          marginBottom: "var(--space-6)", gap: "var(--space-4)", flexWrap: "wrap",
        }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--dga-neutral-900)", marginBottom: 6 }}>
              {scanResult.url || "/"}
            </h1>
            {scanResult.url && (
              <a href={scanResult.url} target="_blank" rel="noopener noreferrer"
                style={{ fontSize: 13, color: "var(--dga-primary-600)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                {scanResult.url}
                <svg width="12" height="12" fill="none" viewBox="0 0 24 24" aria-label="رابط خارجي">
                  <path stroke="currentColor" strokeWidth="2" d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/>
                </svg>
              </a>
            )}
          </div>
          <div style={{ display: "flex", gap: "var(--space-3)" }}>
            <button
              onClick={() => setActiveTab(4)}
              style={{
                background: "var(--dga-neutral-100)", color: "var(--dga-neutral-700)",
                border: "none", borderRadius: "var(--radius-md)",
                padding: "9px var(--space-4)", fontSize: 13, fontWeight: 600, cursor: "pointer",
              }}>
              📷 لقطة شاشة
            </button>
            <button
              onClick={() => window.print()}
              style={{
                background: "var(--dga-primary-600)", color: "#fff",
                border: "none", borderRadius: "var(--radius-md)",
                padding: "9px var(--space-4)", fontSize: 13, fontWeight: 600, cursor: "pointer",
              }}>
              ⬇ تصدير الصفحة
            </button>
          </div>
        </div>

        {/* ═══ TABS ═══ */}
        <PageTabs
          scanResult={scanResult}
          scores={scores}
          violations={violations}
          measuredStandards={measuredStandards}
          activeTab={activeTab}
          onTabChange={setActiveTab}
        />

      </div>
    </Layout>
  );
}

function PageTabs({ scanResult, scores, violations, measuredStandards, activeTab, onTabChange }: {
  scanResult: ScanResult;
  scores: ReturnType<typeof computeComplianceScore>;
  violations: ViolationWithStandards[];
  measuredStandards: DGAMeasuredStandard[];
  activeTab: number;
  onTabChange: (i: number) => void;
}) {
  const tab = activeTab;
  const setTab = onTabChange;
  const tabs = ["ملخص الصفحة", `المخالفات (${violations.length})`, "مقاييس الوصول", "المعايير", "لقطة شاشة"];

  return (
    <div>
      <div role="tablist" aria-label="أقسام تفاصيل الصفحة" style={{
        display: "flex", background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
        border: "1px solid var(--dga-border)", overflow: "hidden",
        boxShadow: "var(--shadow-sm)", marginBottom: "var(--space-6)",
      }}>
        {tabs.map((t, i) => (
          <button key={t} role="tab" aria-selected={tab === i}
            onClick={() => setTab(i)}
            style={{
              flex: 1, padding: "13px var(--space-3)", fontSize: 13,
              fontWeight: tab === i ? 700 : 400,
              color: tab === i ? "var(--dga-primary-600)" : "var(--dga-neutral-500)",
              background: tab === i ? "var(--dga-primary-50)" : "transparent",
              border: "none", cursor: "pointer",
              borderBottom: tab === i ? "2px solid var(--dga-primary-600)" : "2px solid transparent",
            }}>{t}</button>
        ))}
      </div>

      {tab === 0 && <SummaryPanel scanResult={scanResult} scores={scores} violations={violations} />}
      {tab === 1 && <ViolationsPanel violations={violations} />}
      {tab === 2 && <AccessibilityPanel scanResult={scanResult} />}
      {tab === 3 && <StandardsPanel scanResult={scanResult} measuredStandards={measuredStandards} />}
      {tab === 4 && <ScreenshotPanel url={scanResult.url} />}
    </div>
  );
}

function SummaryPanel({ scanResult, scores, violations }: {
  scanResult: ScanResult;
  scores: ReturnType<typeof computeComplianceScore>;
  violations: ViolationWithStandards[];
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "2fr 3fr", gap: "var(--space-6)" }}>
      {/* Left — Score */}
      <div style={{
        background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
        padding: "var(--space-6)", border: "1px solid var(--dga-border)",
        display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-6)",
      }}>
        <ScoreRing score={scores.overall} size={140} label="مستوى الصفحة" />

        <dl style={{ width: "100%" }}>
          {[
            { label: "العنوان",      value: scanResult.title || "—" },
            { label: "تاريخ الفحص",  value: scanResult.scanDate ? new Date(scanResult.scanDate).toLocaleDateString("ar-SA") : "—" },
            { label: "دعم RTL",      value: scanResult.hasRTL ? "✓ مدعوم" : "✗ غير مدعوم" },
            { label: "عدد العناصر المفحوصة", value: String(scanResult.imagesCount + scanResult.buttonsWithoutText + scanResult.inputsWithoutLabel + scanResult.h1Count + 1) },
          ].map(({ label, value }) => (
            <div key={label} style={{
              display: "flex", justifyContent: "space-between",
              padding: "8px 0", borderBottom: "1px solid var(--dga-border-light)",
              fontSize: 13,
            }}>
              <dt style={{ color: "var(--dga-neutral-500)" }}>{label}</dt>
              <dd style={{ color: "var(--dga-neutral-800)", fontWeight: 500 }}>{value}</dd>
            </div>
          ))}
        </dl>

        <p style={{ fontSize: 11, color: "var(--dga-neutral-400)", textAlign: "center" }}>
          حجم الصفحة ووقت التحميل غير مقاسين حالياً من قبل ماسح Playwright
        </p>

        <a href="/violations" style={{
          display: "block", width: "100%", textAlign: "center",
          background: "var(--dga-primary-50)", color: "var(--dga-primary-600)",
          borderRadius: "var(--radius-md)", padding: "10px",
          fontSize: 13, fontWeight: 600,
        }}>
          ← عرض جميع المخالفات
        </a>
      </div>

      {/* Right — Page Info + violations summary */}
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
        <div style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
          padding: "var(--space-5)", border: "1px solid var(--dga-border)",
        }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: "var(--space-4)", color: "var(--dga-neutral-800)" }}>
            معلومات الصفحة
          </h2>
          <dl style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-3)" }}>
            {[
              { label: "العنوان",      value: scanResult.title || "—" },
              { label: "عدد H1",       value: String(scanResult.h1Count) },
              { label: "إجمالي الصور",value: String(scanResult.imagesCount) },
              { label: "الصور بدون Alt",value: String(scanResult.imagesWithoutAlt) },
              { label: "دعم RTL",      value: scanResult.hasRTL ? "✓ مدعوم" : "✗ غير مدعوم" },
            ].map(({ label, value }) => (
              <div key={label} style={{ background: "var(--dga-neutral-50)", borderRadius: "var(--radius-sm)", padding: "var(--space-3)" }}>
                <dt style={{ fontSize: 11, color: "var(--dga-neutral-500)", marginBottom: 2 }}>{label}</dt>
                <dd style={{ fontSize: 14, fontWeight: 700, color: "var(--dga-neutral-800)" }}>{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Violations by category */}
        <div style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
          padding: "var(--space-5)", border: "1px solid var(--dga-border)",
        }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: "var(--space-4)", color: "var(--dga-neutral-800)" }}>
            المخالفات حسب المستوى
          </h2>
          {violations.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--dga-success-600)", fontWeight: 600 }}>✓ لا توجد مخالفات</p>
          ) : (
            violations.map(v => (
              <div key={v.id} style={{
                display: "flex", alignItems: "center", gap: "var(--space-3)",
                padding: "10px 0", borderBottom: "1px solid var(--dga-border-light)",
              }}>
                <SeverityBadge severity={v.severity} />
                <span style={{ flex: 1, fontSize: 13, color: "var(--dga-neutral-700)" }}>{v.description}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--dga-neutral-800)" }}>{v.count}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function ViolationsPanel({ violations }: { violations: ViolationWithStandards[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      {violations.length === 0 ? (
        <div style={{
          background: "var(--dga-success-50)", borderRadius: "var(--radius-lg)",
          padding: "var(--space-10)", textAlign: "center",
          border: "1px solid var(--dga-success-100)",
        }}>
          <div style={{ fontSize: 40, marginBottom: "var(--space-3)" }}>✅</div>
          <p style={{ color: "var(--dga-success-700)", fontWeight: 600 }}>لا توجد مخالفات في هذه الصفحة</p>
        </div>
      ) : violations.map(v => (
        <div key={v.id} style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
          padding: "var(--space-5)", border: "1px solid var(--dga-border)",
        }}>
          <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap", marginBottom: "var(--space-3)" }}>
            <SeverityBadge severity={v.severity} />
            <span style={{ fontSize: 11, color: "var(--dga-neutral-400)", background: "var(--dga-neutral-100)", padding: "2px 8px", borderRadius: "var(--radius-sm)" }}>
              {getCategoryLabel(v.category)}
            </span>
          </div>
          <p style={{ fontSize: 14, color: "var(--dga-neutral-800)", fontWeight: 500, marginBottom: "var(--space-2)" }}>
            {v.description}
          </p>
          {v.fix && (
            <div style={{
              background: "var(--dga-success-50)", borderRadius: "var(--radius-sm)",
              padding: "var(--space-3) var(--space-4)", fontSize: 13, color: "var(--dga-success-700)",
              marginBottom: (v.relatedStandards?.length ?? 0) > 0 ? "var(--space-3)" : 0,
            }}>
              💡 <strong>الإصلاح المقترح:</strong> {v.fix}
            </div>
          )}
          {(v.relatedStandards?.length ?? 0) > 0 && (
            <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
              {v.relatedStandards!.map(s => (
                <div key={s.id} style={{
                  display: "flex", alignItems: "center", gap: 6,
                  background: "var(--dga-neutral-50)", borderRadius: "var(--radius-sm)",
                  padding: "4px 10px", border: "1px solid var(--dga-border-light)",
                }}>
                  <code style={{ fontSize: 11, color: "var(--dga-primary-600)", fontWeight: 700 }}>{s.id}</code>
                  <span style={{ fontSize: 12, color: "var(--dga-neutral-700)" }}>{s.title}</span>
                  {s.referenceUrl && (
                    <a href={s.referenceUrl} target="_blank" rel="noopener noreferrer"
                      style={{ fontSize: 11, color: "var(--dga-primary-600)" }}>↗</a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function AccessibilityPanel({ scanResult }: { scanResult: ScanResult }) {
  const metrics = [
    { label: "الصور مع نص بديل",   value: `${scanResult.imagesCount - scanResult.imagesWithoutAlt} / ${scanResult.imagesCount}`, ok: scanResult.imagesWithoutAlt === 0 },
    { label: "الأزرار مع نص",      value: `${scanResult.buttonsWithoutText === 0 ? "✓ جميعها" : `${scanResult.buttonsWithoutText} بدون نص`}`, ok: scanResult.buttonsWithoutText === 0 },
    { label: "الحقول مع تسمية",    value: `${scanResult.inputsWithoutLabel === 0 ? "✓ جميعها" : `${scanResult.inputsWithoutLabel} بدون تسمية`}`, ok: scanResult.inputsWithoutLabel === 0 },
    { label: "عنصر H1",           value: scanResult.h1Count === 1 ? "✓ عنصر واحد" : `${scanResult.h1Count} عناصر`, ok: scanResult.h1Count === 1 },
    { label: "دعم RTL",            value: scanResult.hasRTL ? "✓ مدعوم" : "✗ غير مدعوم", ok: scanResult.hasRTL },
  ];

  return (
    <div style={{
      background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
      padding: "var(--space-6)", border: "1px solid var(--dga-border)",
    }}>
      <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: "var(--space-5)", color: "var(--dga-neutral-800)" }}>
        مقاييس إمكانية الوصول
      </h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "var(--space-4)" }}>
        {metrics.map(({ label, value, ok }) => (
          <div key={label} style={{
            background: ok ? "var(--dga-success-50)" : "var(--dga-error-50)",
            borderRadius: "var(--radius-md)", padding: "var(--space-4)",
            border: `1px solid ${ok ? "var(--dga-success-100)" : "var(--dga-error-100)"}`,
          }}>
            <div style={{ fontSize: 11, color: "var(--dga-neutral-500)", marginBottom: 4 }}>{label}</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: ok ? "var(--dga-success-700)" : "var(--dga-error-700)" }}>
              {value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StandardsPanel({ scanResult, measuredStandards }: { scanResult: ScanResult; measuredStandards: DGAMeasuredStandard[] }) {
  // Only standards the Playwright scanner can actually measure are
  // shown here (GET /standards/measured — the real DGA-3, DGA-12,
  // DGA-34, DGA-39 catalog entries, not a hardcoded placeholder array
  // of fake ids like "3.1.1" / "39"). Standards like color tokens,
  // typography variants, spacing, and navigation-header compliance
  // require visual/design-system inspection the current scanner does
  // not perform, so they are intentionally omitted rather than
  // reported with a fabricated status.
  return (
    <div style={{
      background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
      padding: "var(--space-6)", border: "1px solid var(--dga-border)",
    }}>
      <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: "var(--space-2)", color: "var(--dga-neutral-800)" }}>
        المعايير القابلة للقياس آلياً
      </h2>
      <p style={{ fontSize: 12, color: "var(--dga-neutral-400)", marginBottom: "var(--space-5)" }}>
        تعرض هذه القائمة فقط معايير DGA الحقيقية التي يستطيع ماسح Playwright التحقق منها مباشرة من محتوى الصفحة.
        معايير أخرى مثل الألوان والخطوط والمسافات تتطلب مراجعة تصميمية يدوية وليست متوفرة هنا حالياً.
      </p>
      {measuredStandards.length === 0 ? (
        <p style={{ fontSize: 13, color: "var(--dga-neutral-400)" }}>جارٍ تحميل كتالوج المعايير من الخادم...</p>
      ) : measuredStandards.map(s => {
        const status = isMeasuredStandardCompliant(s, scanResult);
        return (
          <div key={s.id} style={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            padding: "12px 0", borderBottom: "1px solid var(--dga-border-light)", gap: "var(--space-4)",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", minWidth: 0 }}>
              <code style={{ fontSize: 11, color: "var(--dga-primary-600)", background: "var(--dga-primary-50)", padding: "2px 8px", borderRadius: 4, flexShrink: 0 }}>
                {s.id}
              </code>
              <span style={{
                fontSize: 11, color: "var(--dga-neutral-500)", background: "var(--dga-neutral-100)",
                padding: "2px 8px", borderRadius: "var(--radius-sm)", flexShrink: 0,
              }}>{dgaCategoryLabel(s.category)}</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, color: "var(--dga-neutral-700)", fontWeight: 500 }}>{s.title}</div>
                {s.referenceUrl ? (
                  <a href={s.referenceUrl} target="_blank" rel="noopener noreferrer"
                    style={{ fontSize: 11, color: "var(--dga-primary-600)" }}>عرض دليل التصميم ↗</a>
                ) : (
                  <span style={{ fontSize: 11, color: "var(--dga-neutral-400)" }}>لا يوجد رابط مرجعي لهذا المعيار</span>
                )}
              </div>
            </div>
            <span style={{
              fontSize: 11, fontWeight: 600, flexShrink: 0,
              color: status ? "var(--dga-success-600)" : "var(--dga-error-600)",
              background: status ? "var(--dga-success-50)" : "var(--dga-error-50)",
              padding: "3px 10px", borderRadius: "var(--radius-full)",
            }}>
              {status ? "✓ مطابق" : "✗ غير مطابق"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ScreenshotPanel({ url }: { url?: string }) {
  return (
    <div style={{
      background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
      padding: "var(--space-6)", border: "1px solid var(--dga-border)",
      textAlign: "center",
    }}>
      <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: "var(--space-5)", color: "var(--dga-neutral-800)" }}>
        لقطة شاشة
      </h2>
      <div style={{
        background: "var(--dga-neutral-50)", borderRadius: "var(--radius-lg)",
        border: "2px dashed var(--dga-border)", padding: "var(--space-16)",
        color: "var(--dga-neutral-400)", fontSize: 14,
      }}>
        <div style={{ fontSize: 48, marginBottom: "var(--space-4)" }}>📸</div>
        <p style={{ fontWeight: 500 }}>لقطة الشاشة: غير مقاس</p>
        <p style={{ fontSize: 12, marginTop: 4 }}>
          ماسح هذا الإصدار محدود إلى RTL و Alt Text وتسميات النماذج ونص الأزرار وبنية العناوين.
        </p>
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" style={{
            display: "inline-block", marginTop: "var(--space-4)",
            color: "var(--dga-primary-600)", fontSize: 13, fontWeight: 500,
          }}>
            زيارة الموقع →
          </a>
        )}
      </div>
    </div>
  );
}
