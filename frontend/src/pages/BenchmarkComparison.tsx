// pages/BenchmarkComparison.tsx — Benchmark Comparison against REAL scanned reference sites
// Reference sites (fixed, real, government/education): Najran University, Ministry of Hajj and Umrah.
// No fabricated, estimated, or simulated scores are ever displayed — a site that fails to scan
// shows its failure reason instead of a score.
import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import ScoreRing from "../components/ScoreRing";
import { computeComplianceScore } from "../services/compliance";
import { benchmarkApi, scanApi } from "../services/api";
import type { ScanResult, BenchmarkScan, BenchmarkSite } from "../types";

interface ComparisonRow {
  name: string;
  url: string;
  category: string;
  score: number;
  violations: number;
  isCurrent: boolean;
  rank: number;
  scores: ReturnType<typeof computeComplianceScore>;
}

function isScannable(b: BenchmarkScan): b is BenchmarkScan & ScanResult {
  return b.status === "success" && b.imagesCount !== undefined;
}

export default function BenchmarkComparison() {
  useEffect(() => { document.title = "مقارنة المواقع — DGA Compliance Auditor"; }, []);

  const [benchmarkScans, setBenchmarkScans] = useState<BenchmarkScan[]>([]);
  const [sites, setSites] = useState<BenchmarkSite[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [lastRunSummary, setLastRunSummary] = useState<{ succeeded: number; failed: number } | null>(null);

  const [scanResult, setScanResult] = useState<ScanResult | null>(null);

  const loadData = () => {
    setLoading(true);
    Promise.all([benchmarkApi.scans(), benchmarkApi.sites(), scanApi.latest().catch(() => null)])
      .then(([scans, siteList, latest]) => { setBenchmarkScans(scans); setSites(siteList); setScanResult(latest); })
      .catch((e) => setError(e instanceof Error ? e.message : "فشل تحميل بيانات المقارنة"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const handleRunBenchmarks = async () => {
    setRunning(true);
    setError("");
    setLastRunSummary(null);
    try {
      // Triggers REAL Playwright scans of the reference sites server-side;
      // results (success or failure) are persisted to benchmark_scans
      // before this call returns.
      const { results } = await benchmarkApi.run();
      const succeeded = results.filter(r => r.status === "success").length;
      const failed = results.filter(r => r.status === "failed").length;
      setLastRunSummary({ succeeded, failed });
      loadData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "فشل تشغيل الفحص المعياري. تأكد من أن الخادم يعمل ويمكنه الوصول للإنترنت.");
    } finally {
      setRunning(false);
    }
  };

  const successfulScans = benchmarkScans.filter(isScannable);
  const failedScans = benchmarkScans.filter(b => b.status === "failed");

  const currentScores = scanResult ? computeComplianceScore(scanResult) : null;

  const rows: ComparisonRow[] = [
    ...successfulScans.map(b => ({
      name: b.name,
      url: b.url,
      category: b.category,
      score: computeComplianceScore(b).overall,
      violations: (b.imagesWithoutAlt || 0) + (b.buttonsWithoutText || 0) + (b.inputsWithoutLabel || 0),
      isCurrent: false,
      rank: 0,
      scores: computeComplianceScore(b),
    })),
    ...(scanResult && currentScores ? [{
      name: "الموقع الحالي (المفحوص)",
      url: scanResult.url || "—",
      category: "—",
      score: currentScores.overall,
      violations: (scanResult.imagesWithoutAlt || 0) + (scanResult.buttonsWithoutText || 0) + (scanResult.inputsWithoutLabel || 0),
      isCurrent: true,
      rank: 0,
      scores: currentScores,
    }] : []),
  ].sort((a, b) => b.score - a.score).map((r, i) => ({ ...r, rank: i + 1 }));

  const refAvg = successfulScans.length > 0
    ? Math.round(successfulScans.reduce((s, b) => s + computeComplianceScore(b).overall, 0) / successfulScans.length)
    : null;

  return (
    <Layout>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "var(--space-8) var(--space-6)" }}>

        {/* Breadcrumb */}
        <nav aria-label="مسار التصفح" style={{ marginBottom: "var(--space-6)" }}>
          <ol style={{ display: "flex", gap: 8, listStyle: "none", fontSize: 13 }}>
            <li><a href="/" style={{ color: "var(--dga-primary-600)" }}>الرئيسية</a></li>
            <li style={{ color: "var(--dga-neutral-400)" }}>›</li>
            <li style={{ color: "var(--dga-neutral-800)", fontWeight: 600 }} aria-current="page">مقارنة المواقع</li>
          </ol>
        </nav>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "var(--space-4)", marginBottom: "var(--space-3)" }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--dga-neutral-900)", marginBottom: "var(--space-2)" }}>
              مقارنة معيارية بمواقع حكومية وتعليمية حقيقية
            </h1>
            <p style={{ fontSize: 13, color: "var(--dga-neutral-500)" }}>
              جميع نتائج المقارنة أدناه مأخوذة من فحوصات Playwright فعلية ومخزّنة في قاعدة البيانات — لا توجد بيانات افتراضية أو مقدّرة
            </p>
          </div>
          <button
            onClick={handleRunBenchmarks}
            disabled={running}
            style={{
              background: "var(--dga-primary-600)", color: "#fff",
              border: "none", borderRadius: "var(--radius-md)",
              padding: "10px var(--space-5)", fontSize: 13, fontWeight: 600,
              cursor: running ? "not-allowed" : "pointer",
              opacity: running ? 0.7 : 1,
              display: "flex", alignItems: "center", gap: 8, whiteSpace: "nowrap",
            }}
          >
            {running ? "جارٍ فحص المواقع المرجعية..." : "🔄 تشغيل الفحص المعياري"}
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

        {lastRunSummary && (
          <div role="status" style={{
            background: lastRunSummary.failed > 0 ? "var(--dga-warning-50)" : "var(--dga-success-50)",
            color: lastRunSummary.failed > 0 ? "var(--dga-warning-700)" : "var(--dga-success-700)",
            borderRadius: "var(--radius-md)", padding: "var(--space-4)",
            marginBottom: "var(--space-6)", fontSize: 13,
          }}>
            ✓ اكتمل الفحص: {lastRunSummary.succeeded} نجح
            {lastRunSummary.failed > 0 && ` — ${lastRunSummary.failed} فشل (انظر التفاصيل أدناه)`}
          </div>
        )}

        {/* Reference sites disclosure */}
        <div style={{
          background: "var(--dga-info-50)", borderRadius: "var(--radius-md)",
          padding: "var(--space-4)", marginBottom: "var(--space-6)",
          fontSize: 12, color: "var(--dga-info-700)",
        }}>
          <strong>المواقع المرجعية الثابتة المستخدمة في المقارنة: </strong>
          {sites.length > 0 ? sites.map(s => `${s.name} (${s.url})`).join(" — ") : "جامعة نجران (https://portal.nu.edu.sa/ar/home) — امانة العاصمة المقدسة(https://hmm.gov.sa)"}
        </div>

        {/* Failed scans — shown honestly with their real error reason, never as a fabricated score */}
        {failedScans.length > 0 && (
          <div style={{
            background: "var(--dga-error-50)", borderRadius: "var(--radius-md)",
            padding: "var(--space-4)", marginBottom: "var(--space-8)",
            border: "1px solid var(--dga-error-100)",
          }}>
            <h3 style={{ fontSize: 13, fontWeight: 700, color: "var(--dga-error-700)", marginBottom: "var(--space-3)" }}>
              ⚠ مواقع تعذّر فحصها
            </h3>
            {failedScans.map(f => (
              <div key={f.url} style={{ fontSize: 12, color: "var(--dga-error-700)", padding: "4px 0" }}>
                <strong>{f.name}</strong> ({f.url}) — {f.error_message || "سبب غير معروف"}
              </div>
            ))}
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: "center", padding: "var(--space-16)", color: "var(--dga-neutral-400)" }}>
            جارٍ تحميل بيانات المقارنة...
          </div>
        ) : successfulScans.length === 0 ? (
          <div style={{
            background: "var(--dga-surface)", borderRadius: "var(--radius-xl)",
            padding: "var(--space-16)", textAlign: "center",
            border: "1px solid var(--dga-border)",
          }}>
            <div style={{ fontSize: 48, marginBottom: "var(--space-4)" }}>📊</div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--dga-neutral-800)", marginBottom: "var(--space-2)" }}>
              لا توجد بيانات مقارنة ناجحة بعد
            </h2>
            <p style={{ fontSize: 14, color: "var(--dga-neutral-500)", marginBottom: "var(--space-6)" }}>
              اضغط "تشغيل الفحص المعياري" لتنفيذ فحص Playwright حقيقي على المواقع المرجعية الثابتة
              وتخزين النتائج في قاعدة البيانات. يتطلب هذا أن يكون الخادم المحلي متصلاً بالإنترنت.
            </p>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <div style={{
              display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "var(--space-4)", marginBottom: "var(--space-8)",
            }}>
              {[
                { label: "متوسط المواقع المرجعية", value: refAvg !== null ? `${refAvg}%` : "—", color: "var(--dga-primary-600)", bg: "var(--dga-primary-50)" },
                { label: "أعلى نسبة امتثال",      value: `${Math.max(...rows.map(r => r.score))}%`, color: "var(--dga-success-600)", bg: "var(--dga-success-50)" },
                { label: "عدد المواقع المقارنة",   value: String(rows.length), color: "var(--dga-info-600)", bg: "var(--dga-info-50)" },
                { label: "الموقع الحالي",          value: currentScores ? `${currentScores.overall}%` : "لم يُفحص بعد", color: "var(--dga-warning-600)", bg: "var(--dga-warning-50)" },
              ].map(({ label, value, color, bg }) => (
                <div key={label} style={{ background: bg, borderRadius: "var(--radius-lg)", padding: "var(--space-5)", textAlign: "center", border: `1px solid ${bg}` }}>
                  <div style={{ fontSize: 28, fontWeight: 700, color }}>{value}</div>
                  <div style={{ fontSize: 12, color: "var(--dga-neutral-600)", marginTop: 4 }}>{label}</div>
                </div>
              ))}
            </div>

            {/* Comparison Chart */}
            <div style={{
              background: "var(--dga-surface)", borderRadius: "var(--radius-xl)",
              padding: "var(--space-6)", border: "1px solid var(--dga-border)",
              marginBottom: "var(--space-6)",
            }}>
              <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: "var(--space-6)", color: "var(--dga-neutral-800)" }}>
                مخطط المقارنة — نسبة الامتثال (نتائج فحص فعلية)
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
                {rows.map(site => (
                  <div key={site.url} style={{ display: "flex", alignItems: "center", gap: "var(--space-4)" }}>
                    <div style={{
                      minWidth: 180, fontSize: 13,
                      fontWeight: site.isCurrent ? 700 : 400,
                      color: site.isCurrent ? "var(--dga-primary-600)" : "var(--dga-neutral-700)",
                    }}>
                      <span style={{
                        display: "inline-flex", alignItems: "center", justifyContent: "center",
                        width: 20, height: 20, borderRadius: "50%", fontSize: 11, fontWeight: 700,
                        background: site.isCurrent ? "var(--dga-primary-100)" : "var(--dga-neutral-100)",
                        color: site.isCurrent ? "var(--dga-primary-600)" : "var(--dga-neutral-500)",
                        marginLeft: 6,
                      }}>
                        {site.rank}
                      </span>
                      {site.name}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{
                        height: site.isCurrent ? 16 : 12,
                        background: "var(--dga-neutral-100)",
                        borderRadius: "var(--radius-full)", overflow: "hidden",
                      }}
                      role="progressbar"
                      aria-valuenow={site.score}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${site.name}: ${site.score}%`}
                      >
                        <div style={{
                          width: `${site.score}%`, height: "100%",
                          background: site.isCurrent
                            ? "linear-gradient(90deg, var(--dga-primary-600), var(--dga-primary-400))"
                            : "var(--dga-neutral-300)",
                          borderRadius: "var(--radius-full)",
                          transition: "width 0.8s ease",
                        }} />
                      </div>
                    </div>
                    <div style={{
                      minWidth: 48, textAlign: "center", fontSize: 14, fontWeight: 700,
                      color: site.isCurrent ? "var(--dga-primary-600)" : "var(--dga-neutral-700)",
                    }}>
                      {site.score}%
                    </div>
                  </div>
                ))}
              </div>

              {refAvg !== null && currentScores && (
                <div style={{
                  marginTop: "var(--space-4)", padding: "var(--space-3)",
                  background: "var(--dga-info-50)", borderRadius: "var(--radius-md)",
                  fontSize: 12, color: "var(--dga-info-700)",
                  display: "flex", alignItems: "center", gap: 8,
                }}>
                  <span>📊</span>
                  <span>متوسط المواقع المرجعية: <strong>{refAvg}%</strong></span>
                  <span style={{ marginRight: "auto" }}>
                    {currentScores.overall >= refAvg
                      ? <span style={{ color: "var(--dga-success-600)", fontWeight: 600 }}>✓ أعلى من المتوسط المرجعي</span>
                      : <span style={{ color: "var(--dga-error-600)", fontWeight: 600 }}>↓ أقل من المتوسط بـ {refAvg - currentScores.overall}%</span>
                    }
                  </span>
                </div>
              )}
            </div>

            {/* Detailed Comparison Table */}
            <div style={{
              background: "var(--dga-surface)", borderRadius: "var(--radius-xl)",
              border: "1px solid var(--dga-border)", overflow: "hidden",
              marginBottom: "var(--space-6)",
            }}>
              <div style={{ padding: "var(--space-5) var(--space-6)", borderBottom: "1px solid var(--dga-border)" }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, color: "var(--dga-neutral-800)" }}>جدول المقارنة التفصيلية</h2>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700 }} aria-label="مقارنة المواقع">
                  <thead>
                    <tr style={{ background: "var(--dga-neutral-50)" }}>
                      {["الترتيب","الموقع","التصنيف","الامتثال العام","إمكانية الوصول","RTL","الطباعة","المخالفات"].map(h => (
                        <th key={h} style={{
                          padding: "12px 16px", textAlign: "right", fontSize: 12,
                          fontWeight: 600, color: "var(--dga-neutral-500)",
                          borderBottom: "2px solid var(--dga-border)",
                        }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((site, i) => (
                      <tr key={site.url} style={{
                        background: site.isCurrent ? "var(--dga-primary-50)" : i % 2 === 0 ? "var(--dga-surface)" : "var(--dga-neutral-50)",
                        borderBottom: "1px solid var(--dga-border-light)",
                      }}>
                        <td style={{ padding: "12px 16px" }}>
                          <span style={{
                            display: "inline-flex", alignItems: "center", justifyContent: "center",
                            width: 28, height: 28, borderRadius: "50%", fontSize: 13, fontWeight: 700,
                            background: site.rank <= 3 ? ["var(--dga-warning-100)","var(--dga-neutral-100)","var(--dga-warning-50)"][site.rank-1] : "var(--dga-neutral-100)",
                            color: "var(--dga-neutral-700)",
                          }}>
                            {site.rank <= 3 ? ["🥇","🥈","🥉"][site.rank-1] : site.rank}
                          </span>
                        </td>
                        <td style={{ padding: "12px 16px" }}>
                          <div style={{ fontSize: 13, fontWeight: site.isCurrent ? 700 : 600, color: site.isCurrent ? "var(--dga-primary-700)" : "var(--dga-neutral-800)" }}>
                            {site.name}
                          </div>
                          <div style={{ fontSize: 11, color: "var(--dga-neutral-400)" }}>{site.url}</div>
                        </td>
                        <td style={{ padding: "12px 16px", fontSize: 12, color: "var(--dga-neutral-500)" }}>{site.category}</td>
                        <td style={{ padding: "12px 16px" }}><ScoreCell value={site.score} /></td>
                        <td style={{ padding: "12px 16px" }}><ScoreCell value={site.scores.accessibility} /></td>
                        <td style={{ padding: "12px 16px" }}><ScoreCell value={site.scores.rtl} /></td>
                        <td style={{ padding: "12px 16px" }}><ScoreCell value={site.scores.typography} /></td>
                        <td style={{ padding: "12px 16px", fontSize: 13, fontWeight: 600, color: "var(--dga-neutral-700)" }}>
                          {site.violations}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Score Rings Comparison */}
            <div style={{
              background: "var(--dga-surface)", borderRadius: "var(--radius-xl)",
              padding: "var(--space-6)", border: "1px solid var(--dga-border)",
            }}>
              <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: "var(--space-6)", color: "var(--dga-neutral-800)" }}>
                مقارنة النتائج الإجمالية
              </h2>
              <div style={{
                display: "flex", gap: "var(--space-8)", flexWrap: "wrap", justifyContent: "center",
              }}>
                {rows.map(site => (
                  <div key={site.url} style={{ textAlign: "center" }}>
                    <ScoreRing score={site.score} size={96} />
                    <div style={{
                      fontSize: 12, fontWeight: site.isCurrent ? 700 : 500,
                      color: site.isCurrent ? "var(--dga-primary-700)" : "var(--dga-neutral-600)",
                      marginTop: 8, maxWidth: 100,
                    }}>
                      {site.name}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

      </div>
    </Layout>
  );
}

function ScoreCell({ value }: { value: number }) {
  const color = value >= 85 ? "var(--dga-success-600)" : value >= 70 ? "var(--dga-warning-600)" : "var(--dga-error-600)";
  const bg    = value >= 85 ? "var(--dga-success-50)"  : value >= 70 ? "var(--dga-warning-50)"  : "var(--dga-error-50)";
  return (
    <span style={{ fontSize: 12, fontWeight: 700, color, background: bg, padding: "3px 8px", borderRadius: "var(--radius-full)" }}>
      {value}%
    </span>
  );
}
