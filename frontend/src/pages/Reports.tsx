// pages/Reports.tsx — Reports page, backed by SQLite `reports` table
import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { computeComplianceScore } from "../services/compliance";
import { aiApi, reportsApi, scanApi, n8nApi } from "../services/api";
import type { ScanResult, Report, Violation } from "../types";

// ─────────────────────────────────────────────────────────────
// Real DGA standards (backend standards knowledge layer)
// ─────────────────────────────────────────────────────────────
// Violations are sourced from POST /ai/recommendations/:scanId, which
// derives them against the real DGA standards catalog
// (backend/data/standards.json) instead of the old local placeholder
// generator (services/compliance.ts deriveViolations). Each violation
// carries a `relatedStandards` array with the real standard
// id/title/category/referenceUrl — this is what now gets persisted into
// new reports via reportsApi.create(...), so newly generated reports
// store real DGA standard data instead of placeholder codes. Older
// reports created before this change won't have `relatedStandards` in
// their stored JSON, so every read of it below falls back gracefully
// (empty array) rather than assuming it's present. Kept local to this
// file to stay within this pass's allowed file list.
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

export default function Reports() {
  useEffect(() => { document.title = "التقارير — DGA Compliance Auditor"; }, []);

  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<Report | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);

  // Real violations for the latest scan, derived server-side against the
  // actual DGA standards catalog (real id/title/category/referenceUrl
  // attached to each via relatedStandards), replacing the old
  // deriveViolations(scanResult) placeholder-code generator. This is the
  // same array that gets persisted into new reports below.
  const [violations, setViolations] = useState<ViolationWithStandards[]>([]);

  const scores = scanResult ? computeComplianceScore(scanResult) : null;

  const loadReports = () => {
    setLoading(true);
    reportsApi.list()
      .then(setReports)
      .catch((e) => setError(e instanceof Error ? e.message : "فشل تحميل التقارير"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReports();
    scanApi.latest().then(setScanResult).catch(() => setScanResult(null));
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

  const handleGenerateReport = async () => {
    if (!scanResult || !scores || scanResult.id === undefined) {
      setError("لا يمكن إنشاء تقرير دون فحص محفوظ في قاعدة البيانات. قم بإجراء فحص جديد أولاً.");
      return;
    }
    setGenerating(true);
    setError("");
    try {
      await reportsApi.create(
        scanResult.id,
        `تقرير امتثال — ${scanResult.url || scanResult.title || "موقع"}`,
        "امتثال شامل",
        {
          score: scores,
          violationsCount: violations.length,
          violations,
          scanUrl: scanResult.url || "",
          scanDate: scanResult.scanDate,
        }
      );
      await n8nApi.trigger(scanResult.id, "report.created").catch(() => null);
      loadReports();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "فشل إنشاء التقرير");
    } finally {
      setGenerating(false);
    }
  };

  const handleGeneratePdf = async (report: Report) => {
    setPdfGenerating(report.id);
    setError("");
    try {
      const pdf = await reportsApi.generatePdf(report.id);
      loadReports();
      window.open(`http://localhost:5000${pdf.generatedPdfPath}`, "_blank", "noopener,noreferrer");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "فشل إنشاء ملف PDF");
    } finally {
      setPdfGenerating(null);
    }
  };

  return (
    <Layout>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "var(--space-8) var(--space-6)" }}>

        {/* Breadcrumb */}
        <nav aria-label="مسار التصفح" style={{ marginBottom: "var(--space-6)" }}>
          <ol style={{ display: "flex", gap: 8, listStyle: "none", fontSize: 13 }}>
            <li><a href="/" style={{ color: "var(--dga-primary-600)" }}>الرئيسية</a></li>
            <li style={{ color: "var(--dga-neutral-400)" }}>›</li>
            <li style={{ color: "var(--dga-neutral-800)", fontWeight: 600 }} aria-current="page">التقارير</li>
          </ol>
        </nav>

        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "var(--space-8)", flexWrap: "wrap", gap: "var(--space-4)" }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--dga-neutral-900)", marginBottom: 6 }}>التقارير</h1>
            <p style={{ fontSize: 13, color: "var(--dga-neutral-500)" }}>
              التقارير المُنشأة تُخزَّن في قاعدة البيانات ويمكن الرجوع إليها لاحقاً
            </p>
          </div>
          <button
            onClick={handleGenerateReport}
            disabled={generating || !scanResult}
            style={{
              background: !scanResult ? "var(--dga-neutral-200)" : "var(--dga-primary-600)",
              color: !scanResult ? "var(--dga-neutral-500)" : "#fff",
              border: "none", borderRadius: "var(--radius-md)",
              padding: "10px var(--space-5)", fontSize: 13, fontWeight: 600,
              cursor: !scanResult || generating ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", gap: 8,
            }}
            title={!scanResult ? "قم بإجراء فحص أولاً" : undefined}
          >
            {generating ? "جارٍ الإنشاء..." : (
              <>
                <svg width="14" height="14" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke="currentColor" strokeWidth="2" d="M12 15V3m0 12l-4-4m4 4l4-4M2 17l.621 2.485A2 2 0 004.561 21h14.878a2 2 0 001.94-1.515L22 17"/>
                </svg>
                إنشاء تقرير من آخر فحص
              </>
            )}
          </button>
        </div>

        {error && (
          <div role="alert" style={{
            background: "var(--dga-error-50)", color: "var(--dga-error-700)",
            borderRadius: "var(--radius-md)", padding: "var(--space-4)",
            marginBottom: "var(--space-6)", fontSize: 13,
          }}>
            ⚠ {error}
          </div>
        )}

        {/* Quick Report Card — only shown when a scan is loaded */}
        {scanResult && scores && (
          <div style={{
            background: "linear-gradient(135deg, var(--dga-primary-50), var(--dga-primary-100))",
            borderRadius: "var(--radius-xl)", padding: "var(--space-6)",
            border: "1px solid var(--dga-primary-200)", marginBottom: "var(--space-8)",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "var(--space-4)" }}>
              <div>
                <div style={{ fontSize: 11, color: "var(--dga-primary-600)", fontWeight: 600, marginBottom: 4 }}>
                  أحدث فحص
                </div>
                <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--dga-primary-800)", marginBottom: 4 }}>
                  {scanResult.url || "الموقع المفحوص"}
                </h2>
                <p style={{ fontSize: 13, color: "var(--dga-primary-600)" }}>
                  نسبة الامتثال: <strong>{scores.overall}%</strong> — {violations.length} مخالفة
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Reports List */}
        <div style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-xl)",
          border: "1px solid var(--dga-border)", overflow: "hidden",
          marginBottom: "var(--space-8)",
        }}>
          <div style={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            padding: "var(--space-5) var(--space-6)",
            borderBottom: "1px solid var(--dga-border)",
          }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: "var(--dga-neutral-800)" }}>قائمة التقارير</h2>
            <span style={{ fontSize: 12, color: "var(--dga-neutral-400)" }}>{reports.length} تقرير</span>
          </div>

          {loading ? (
            <div style={{ padding: "var(--space-10)", textAlign: "center", color: "var(--dga-neutral-400)", fontSize: 13 }}>
              جارٍ التحميل...
            </div>
          ) : reports.length === 0 ? (
            <div style={{ padding: "var(--space-10)", textAlign: "center", color: "var(--dga-neutral-400)" }}>
              <div style={{ fontSize: 40, marginBottom: "var(--space-3)" }}>📭</div>
              <p style={{ fontSize: 13 }}>لا توجد تقارير بعد — أنشئ أول تقرير من آخر فحص أعلاه</p>
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse" }} aria-label="قائمة التقارير">
              <thead>
                <tr style={{ background: "var(--dga-neutral-50)" }}>
                  {["اسم التقرير","الموقع","التاريخ","النوع","نسبة الامتثال","المخالفات","الإجراءات"].map(h => (
                    <th key={h} style={{
                      padding: "10px 16px", textAlign: "right", fontSize: 12,
                      fontWeight: 600, color: "var(--dga-neutral-500)",
                      borderBottom: "2px solid var(--dga-border)",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {reports.map((report, i) => (
                  <tr key={report.id} style={{
                    borderBottom: "1px solid var(--dga-border-light)",
                    background: i % 2 === 0 ? "var(--dga-surface)" : "var(--dga-neutral-50)",
                  }}>
                    <td style={{ padding: "14px 16px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
                        <span style={{ fontSize: 20 }} aria-hidden="true">📊</span>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--dga-neutral-800)" }}>{report.title}</div>
                      </div>
                    </td>
                    <td style={{ padding: "14px 16px", fontSize: 12, color: "var(--dga-neutral-500)" }}>{report.scan_url}</td>
                    <td style={{ padding: "14px 16px", fontSize: 12, color: "var(--dga-neutral-500)" }}>
                      {new Date(report.created_at).toLocaleDateString("ar-SA", { year: "numeric", month: "long", day: "numeric" })}
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <span style={{
                        fontSize: 11, background: "var(--dga-neutral-100)",
                        color: "var(--dga-neutral-600)", padding: "3px 9px",
                        borderRadius: "var(--radius-full)",
                      }}>{report.type}</span>
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <span style={{
                        fontSize: 12, fontWeight: 700,
                        color: report.content.score.overall >= 70 ? "var(--dga-success-600)" : "var(--dga-warning-600)",
                      }}>
                        {report.content.score.overall}%
                      </span>
                    </td>
                    <td style={{ padding: "14px 16px", fontSize: 12, color: "var(--dga-neutral-500)", textAlign: "center" }}>
                      {report.content.violationsCount}
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <button
                        onClick={() => setViewing(report)}
                        style={{
                          background: "none", border: "none", color: "var(--dga-primary-600)",
                          fontSize: 12, cursor: "pointer", fontWeight: 500, padding: "4px 0",
                        }}
                      >👁 عرض</button>
                      <button
                        onClick={() => handleGeneratePdf(report)}
                        disabled={pdfGenerating === report.id}
                        style={{
                          background: "none", border: "none", color: "var(--dga-primary-600)",
                          fontSize: 12, cursor: pdfGenerating === report.id ? "not-allowed" : "pointer", fontWeight: 500, padding: "4px 8px",
                        }}
                      >{pdfGenerating === report.id ? "PDF..." : "PDF"}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* n8n Integration */}
        <div style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-xl)",
          padding: "var(--space-6)", border: "1px solid var(--dga-border)",
        }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: "var(--space-5)", color: "var(--dga-neutral-800)" }}>
            تكامل n8n و PDF
          </h2>
          <p style={{ fontSize: 13, color: "var(--dga-neutral-500)", marginBottom: "var(--space-5)", lineHeight: 1.7 }}>
            التقارير تُحفظ في SQLite من نتائج الفحص الفعلية، ويمكن إنشاء PDF من زر كل تقرير. عند ضبط N8N_WEBHOOK_URL يرسل الخادم حمولة الفحص والتوصيات إلى n8n.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "var(--space-4)" }}>
            {[
              { icon: "🤖", title: "توليد تقارير بالذكاء الاصطناعي",  desc: "تحليل تلقائي عبر OpenAI" },
              { icon: "📧", title: "إرسال بريد إلكتروني",             desc: "جدولة وإرسال تلقائي" },
              { icon: "📅", title: "فحص مجدول",                       desc: "فحص دوري بـ cron" },
              { icon: "📤", title: "تصدير PDF",                        desc: "تقارير احترافية جاهزة" },
            ].map(f => (
              <div key={f.title} style={{
                background: "var(--dga-neutral-50)", borderRadius: "var(--radius-md)",
                padding: "var(--space-4)", border: "1px solid var(--dga-border)",
              }}>
                <div style={{ fontSize: 24, marginBottom: "var(--space-2)" }}>{f.icon}</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--dga-neutral-800)", marginBottom: 4 }}>{f.title}</div>
                <div style={{ fontSize: 12, color: "var(--dga-neutral-500)" }}>{f.desc}</div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* View Report Modal */}
      {viewing && <ReportViewer report={viewing} onClose={() => setViewing(null)} />}
    </Layout>
  );
}

function ReportViewer({ report, onClose }: { report: Report; onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`عرض التقرير: ${report.title}`}
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "var(--space-6)", zIndex: 1000,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-xl)",
          maxWidth: 640, width: "100%", maxHeight: "85vh", overflowY: "auto",
          padding: "var(--space-6)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "var(--space-5)" }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--dga-neutral-900)" }}>{report.title}</h2>
            <p style={{ fontSize: 12, color: "var(--dga-neutral-500)", marginTop: 4 }}>
              {report.scan_url} — {new Date(report.created_at).toLocaleDateString("ar-SA")}
            </p>
          </div>
          <button onClick={onClose} aria-label="إغلاق" style={{
            background: "var(--dga-neutral-100)", border: "none", borderRadius: "var(--radius-sm)",
            width: 28, height: 28, cursor: "pointer", fontSize: 14,
          }}>✕</button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "var(--space-3)", marginBottom: "var(--space-5)" }}>
          <MiniStat label="الامتثال العام" value={`${report.content.score.overall}%`} />
          <MiniStat label="إمكانية الوصول" value={`${report.content.score.accessibility}%`} />
          <MiniStat label="عدد المخالفات" value={String(report.content.violationsCount)} />
        </div>

        <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: "var(--space-3)", color: "var(--dga-neutral-800)" }}>
          المخالفات المسجلة في هذا التقرير
        </h3>
        {report.content.violations.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--dga-success-600)" }}>✓ لا توجد مخالفات</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            {(report.content.violations as ViolationWithStandards[]).map(v => {
              // Older reports (generated before this pass) won't have
              // relatedStandards in their stored JSON — fall back to an
              // empty array rather than assuming it's present.
              const relatedStandards = v.relatedStandards || [];
              return (
                <div key={v.id} style={{
                  fontSize: 12, color: "var(--dga-neutral-700)",
                  background: "var(--dga-neutral-50)", borderRadius: "var(--radius-sm)",
                  padding: "var(--space-3)",
                }}>
                  <p style={{ marginBottom: relatedStandards.length > 0 ? "var(--space-2)" : 0 }}>
                    {v.description}
                  </p>
                  {relatedStandards.length > 0 ? (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {relatedStandards.map(s => (
                        <div key={s.id} style={{
                          display: "flex", alignItems: "center", gap: 6,
                          background: "var(--dga-surface)", borderRadius: "var(--radius-sm)",
                          padding: "3px 8px", border: "1px solid var(--dga-border-light)",
                        }}>
                          <code style={{ fontSize: 11, color: "var(--dga-primary-600)", fontWeight: 700 }}>{s.id}</code>
                          <span style={{
                            fontSize: 10, color: "var(--dga-neutral-500)", background: "var(--dga-neutral-100)",
                            padding: "1px 6px", borderRadius: "var(--radius-sm)",
                          }}>{dgaCategoryLabel(s.category)}</span>
                          <span style={{ fontSize: 11, color: "var(--dga-neutral-700)" }}>{s.title}</span>
                          {s.referenceUrl && (
                            <a href={s.referenceUrl} target="_blank" rel="noopener noreferrer"
                              style={{ fontSize: 11, color: "var(--dga-primary-600)" }}>↗</a>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span style={{ fontSize: 11, color: "var(--dga-neutral-400)" }}>
                      لا تتوفر بيانات معايير DGA الحقيقية لهذا التقرير (تم إنشاؤه قبل هذا التحديث)
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ background: "var(--dga-neutral-50)", borderRadius: "var(--radius-md)", padding: "var(--space-3)", textAlign: "center" }}>
      <div style={{ fontSize: 18, fontWeight: 700, color: "var(--dga-neutral-900)" }}>{value}</div>
      <div style={{ fontSize: 11, color: "var(--dga-neutral-500)", marginTop: 2 }}>{label}</div>
    </div>
  );
}
