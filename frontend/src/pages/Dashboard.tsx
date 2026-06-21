// pages/Dashboard.tsx — DGA Compliance Auditor Dashboard
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import ScoreRing from "../components/ScoreRing";
import CategoryScores from "../components/CategoryScores";
import TrendLine from "../components/TrendLine";
import type { ScanResult, RecentScan } from "../types";
import { computeComplianceScore, computeTrendFromHistory } from "../services/compliance";
import { scanApi } from "../services/api";

export default function Dashboard() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recentScans, setRecentScans] = useState<RecentScan[]>([]);
  const [scanHistory, setScanHistory] = useState<ScanResult[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const navigate = useNavigate();

  const lastScan: ScanResult | null = scanHistory[0] || null;

  const scores = lastScan ? computeComplianceScore(lastScan) : null;

  // Real percentage change vs the previous scan of the same site, when
  // history is available. Falls back to no trend badge if there's
  // nothing to compare against — never a fabricated number.
  const previousScanOfSameUrl = lastScan
    ? scanHistory.find(s => s.url === lastScan.url && s.id !== lastScan.id)
    : undefined;
  const previousScore = previousScanOfSameUrl ? computeComplianceScore(previousScanOfSameUrl).overall : null;
  const scoreDelta = scores && previousScore !== null ? scores.overall - previousScore : null;

  const handleScan = async () => {
    if (!url.trim()) { setError("يرجى إدخال رابط الموقع"); return; }
    if (!url.startsWith("http")) { setError("يرجى إدخال رابط صحيح يبدأ بـ https://"); return; }
    setError("");
    setLoading(true);
    try {
      const data = await scanApi.run(url);
      navigate(data.id !== undefined ? `/results?id=${data.id}` : "/results");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "فشل التدقيق، تحقق من الاتصال بالخادم");
    } finally { setLoading(false); }
  };

  const handleKey = (e: React.KeyboardEvent) => { if (e.key === "Enter") handleScan(); };

  const handleViewScan = (scan: ScanResult) => {
    navigate(scan.id !== undefined ? `/results?id=${scan.id}` : "/results");
  };

  useEffect(() => {
    document.title = "الرئيسية — DGA Compliance Auditor";

    scanApi.list()
      .then((data) => {
        setScanHistory(data);

        const formatted: RecentScan[] = data.slice(0, 10).map((scan) => {
          const violations =
            (scan.imagesWithoutAlt || 0) +
            (scan.buttonsWithoutText || 0) +
            (scan.inputsWithoutLabel || 0);

          const score = computeComplianceScore(scan).overall;

          return {
            id: String(scan.id),
            url: scan.url || "",
            score,
            violations,
            date: scan.scanDate
              ? new Date(scan.scanDate).toLocaleDateString("ar-SA", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })
              : "—",
            status: score >= 80 ? "good" : score >= 60 ? "warning" : "critical",
          };
        });

        setRecentScans(formatted);
      })
      .catch(console.error)
      .finally(() => setHistoryLoaded(true));
  }, []);

  const { data: trendData, labels: trendLabels } = computeTrendFromHistory(scanHistory);

  return (
    <Layout>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "var(--space-8) var(--space-6)" }}>

        {/* ═══ HERO SCAN CARD ═══ */}
        <section
          aria-label="بدء تدقيق جديد"
          style={{
            background: "linear-gradient(135deg, var(--dga-primary-700) 0%, var(--dga-primary-500) 100%)",
            borderRadius: "var(--radius-xl)",
            padding: "var(--space-10) var(--space-8)",
            marginBottom: "var(--space-8)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {/* decorative rings */}
          <div aria-hidden="true" style={{
            position: "absolute", top: -60, left: -60,
            width: 240, height: 240, borderRadius: "50%",
            border: "1px solid rgba(255,255,255,0.08)",
          }} />
          <div aria-hidden="true" style={{
            position: "absolute", top: -30, left: -30,
            width: 160, height: 160, borderRadius: "50%",
            border: "1px solid rgba(255,255,255,0.1)",
          }} />

          <div style={{ position: "relative", zIndex: 1, maxWidth: 640 }}>
            <h1 style={{
              fontSize: 28, fontWeight: 700,
              color: "#fff", marginBottom: "var(--space-3)",
            }}>
              تدقيق موقع جديد
            </h1>
            <p style={{ color: "rgba(255,255,255,0.75)", fontSize: 14, marginBottom: "var(--space-6)" }}>
              أدخل رابط الموقع لتحليله وفق معايير DGA
            </p>

            <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: 240, position: "relative" }}>
                <label htmlFor="scan-url" style={{
                  position: "absolute", top: -20, right: 0,
                  fontSize: 11, color: "rgba(255,255,255,0.65)",
                }}>
                  رابط الموقع
                </label>
                <input
                  id="scan-url"
                  type="url"
                  value={url}
                  onChange={e => { setUrl(e.target.value); setError(""); }}
                  onKeyDown={handleKey}
                  placeholder="https://example.gov.sa"
                  aria-describedby={error ? "scan-error" : undefined}
                  aria-invalid={!!error}
                  style={{
                    width: "100%",
                    padding: "13px var(--space-4)",
                    borderRadius: "var(--radius-md)",
                    border: error ? "2px solid var(--dga-error-500)" : "2px solid rgba(255,255,255,0.25)",
                    background: "rgba(255,255,255,0.12)",
                    color: "#fff",
                    fontSize: 14,
                    outline: "none",
                    backdropFilter: "blur(4px)",
                    boxSizing: "border-box",
                  }}
                />
              </div>
              <button
                onClick={handleScan}
                disabled={loading}
                aria-busy={loading}
                style={{
                  background: "#fff",
                  color: "var(--dga-primary-700)",
                  border: "none",
                  borderRadius: "var(--radius-md)",
                  padding: "13px var(--space-6)",
                  fontWeight: 700, fontSize: 14,
                  cursor: loading ? "not-allowed" : "pointer",
                  opacity: loading ? 0.7 : 1,
                  whiteSpace: "nowrap",
                  display: "flex", alignItems: "center", gap: 8,
                  transition: "all 0.2s",
                  flexShrink: 0,
                }}
              >
                {loading ? (
                  <>
                    <span aria-hidden="true" style={{
                      width: 16, height: 16, border: "2px solid var(--dga-primary-300)",
                      borderTopColor: "var(--dga-primary-700)", borderRadius: "50%",
                      display: "inline-block", animation: "spin 0.8s linear infinite",
                    }} />
                    جارٍ التدقيق...
                  </>
                ) : (
                  <>
                    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                        d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z" />
                    </svg>
                    ابدأ التدقيق
                  </>
                )}
              </button>
            </div>

            {error && (
              <p id="scan-error" role="alert" style={{
                marginTop: "var(--space-3)", fontSize: 13,
                color: "var(--dga-error-100)",
              }}>
                ⚠ {error}
              </p>
            )}

            <p style={{ marginTop: "var(--space-4)", fontSize: 11, color: "rgba(255,255,255,0.5)" }}>
              يدعم بروتوكولات HTTPS ✓ &nbsp;|&nbsp; تحليل شامل لجميع المعايير الداخلية
            </p>
          </div>
        </section>

        {/* ═══ STATS GRID ═══ */}
        <section aria-label="ملخص الإحصائيات" style={{ marginBottom: "var(--space-8)" }}>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "var(--space-4)",
          }}>
            <StatCard
              title="مستوى الامتثال العام"
              value={scores ? `${scores.overall}%` : "—"}
              subtitle="آخر فحص"
              trend={scoreDelta !== null ? { value: `${scoreDelta >= 0 ? "+" : ""}${scoreDelta}% عن الفحص السابق`, positive: scoreDelta >= 0 } : undefined}
              color={scores && scores.overall >= 70 ? "success" : "warning"}
              icon={<IconShield />}
            />
            <StatCard
              title="إجمالي المخالفات"
              value={lastScan ? String(
                (lastScan.imagesWithoutAlt||0)+(lastScan.buttonsWithoutText||0)+(lastScan.inputsWithoutLabel||0)
              ) : "—"}
              subtitle="مخالفة"
              color="warning"
              icon={<IconAlert />}
            />
            <StatCard
              title="إجمالي عمليات التدقيق"
              value={historyLoaded ? String(scanHistory.length) : "—"}
              subtitle="عملية تدقيق مخزنة"
              color="info"
              icon={<IconDoc />}
            />
            <StatCard
              title="المعايير المطابقة"
              value={lastScan ? String(5 - new Set([
                lastScan.imagesWithoutAlt > 0 ? "3.1.1" : "",
                lastScan.buttonsWithoutText > 0 ? "2.4.7" : "",
                lastScan.inputsWithoutLabel > 0 ? "1.4.3" : "",
                lastScan.h1Count !== 1 ? "2.1.1" : "",
                !lastScan.hasRTL ? "39" : "",
              ].filter(Boolean)).size) : "—"}
              subtitle="من 5 معايير مقاسة"
              color="success"
              icon={<IconCheck />}
            />
            <StatCard
              title="المعايير غير المطابقة"
              value={lastScan ? String(new Set([
                lastScan.imagesWithoutAlt > 0 ? "3.1.1" : "",
                lastScan.buttonsWithoutText > 0 ? "2.4.7" : "",
                lastScan.inputsWithoutLabel > 0 ? "1.4.3" : "",
                lastScan.h1Count !== 1 ? "2.1.1" : "",
                !lastScan.hasRTL ? "39" : "",
              ].filter(Boolean)).size) : "—"}
              subtitle="من 5 معايير مقاسة"
              color="error"
              icon={<IconX />}
            />
          </div>
        </section>

        {/* ═══ MAIN CONTENT GRID ═══ */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "var(--space-6)",
          marginBottom: "var(--space-6)",
        }}>
          {/* Violation Distribution */}
          <div style={{
            background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
            padding: "var(--space-6)", boxShadow: "var(--shadow-sm)",
            border: "1px solid var(--dga-border)",
          }}>
            <SectionHeader title="توزيع المخالفات حسب المستوى" />
            {lastScan ? (
              <ViolDistMini scan={lastScan} />
            ) : (
              <EmptyState message="قم بفحص موقع للحصول على نتائج" />
            )}
          </div>

          {/* Trend — computed from real GET /scans history */}
          <div style={{
            background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
            padding: "var(--space-6)", boxShadow: "var(--shadow-sm)",
            border: "1px solid var(--dga-border)",
          }}>
            <SectionHeader title="تطور مستوى الامتثال" />
            {trendData.length >= 2 ? (
              <TrendLine data={trendData} labels={trendLabels} />
            ) : (
              <EmptyState message="يلزم وجود فحصين على الأقل لعرض منحنى التطور" />
            )}
          </div>
        </div>

        {/* ═══ CATEGORY + RECENT SCANS ═══ */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "2fr 3fr",
          gap: "var(--space-6)",
          marginBottom: "var(--space-6)",
        }}>
          {/* Category Scores */}
          {scores && (
            <div style={{
              background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
              padding: "var(--space-6)", boxShadow: "var(--shadow-sm)",
              border: "1px solid var(--dga-border)",
            }}>
              <SectionHeader title="نسبة الامتثال حسب الفئات" />
              <div style={{ marginTop: "var(--space-4)", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-6)" }}>
                <ScoreRing score={scores.overall} size={120} label="النتيجة الإجمالية" />
                <div style={{ width: "100%" }}>
                  <CategoryScores scores={scores} />
                </div>
              </div>
            </div>
          )}

          {/* Recent Scans — real data from SQLite via GET /scans */}
          <div style={{
            background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
            padding: "var(--space-6)", boxShadow: "var(--shadow-sm)",
            border: "1px solid var(--dga-border)",
            gridColumn: scores ? "auto" : "1 / -1",
          }}>
            <SectionHeader title="آخر عمليات التدقيق" actionLabel="عرض جميع عمليات التدقيق →" actionPath="/results" />
            {!historyLoaded ? (
              <EmptyState message="جارٍ تحميل السجل..." />
            ) : recentScans.length === 0 ? (
              <EmptyState message="لا توجد عمليات تدقيق سابقة — ابدأ أول فحص أعلاه" />
            ) : (
              <RecentScansTable scans={recentScans} scanHistory={scanHistory} onView={handleViewScan} />
            )}
          </div>
        </div>

      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (max-width: 768px) {
          section[aria-label="ملخص الإحصائيات"] > div { grid-template-columns: 1fr 1fr !important; }
        }
        @media (max-width: 640px) {
          div[style*="grid-template-columns: 1fr 1fr"] { grid-template-columns: 1fr !important; }
          div[style*="grid-template-columns: 2fr 3fr"] { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </Layout>
  );
}

function SectionHeader({ title, actionLabel, actionPath }: { title: string; actionLabel?: string; actionPath?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-4)" }}>
      <h2 style={{ fontSize: 15, fontWeight: 700, color: "var(--dga-neutral-800)" }}>{title}</h2>
      {actionLabel && actionPath && (
        <a href={actionPath} style={{ fontSize: 12, color: "var(--dga-primary-600)", fontWeight: 500 }}>
          {actionLabel}
        </a>
      )}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div style={{ textAlign: "center", padding: "var(--space-8)", color: "var(--dga-neutral-400)" }}>
      <div style={{ fontSize: 32, marginBottom: "var(--space-2)" }}>📊</div>
      <p style={{ fontSize: 13 }}>{message}</p>
    </div>
  );
}

function ViolDistMini({ scan }: { scan: ScanResult }) {
  const items = [
    { label: "حرجة (صور بدون ALT)",   count: scan.imagesWithoutAlt,    color: "var(--dga-error-600)"   },
    { label: "عالية (أزرار/حقول)",    count: scan.buttonsWithoutText + scan.inputsWithoutLabel, color: "var(--dga-warning-600)" },
    { label: "متوسطة (بنية العناوين)", count: scan.h1Count !== 1 ? 1 : 0, color: "var(--dga-info-600)" },
    { label: "منخفضة",                count: 0, color: "var(--dga-success-600)" },
  ];
  const total = items.reduce((s, i) => s + i.count, 0) || 1;
  return (
    <div style={{ display: "flex", gap: "var(--space-6)", alignItems: "center" }}>
      <div style={{ position: "relative", flexShrink: 0 }}>
        <svg width={140} height={140} viewBox="0 0 140 140" role="img" aria-label="توزيع المخالفات">
          {(() => {
            let offset = 0;
            const r = 50, circ = 2 * Math.PI * r;
            return items.map(item => {
              const dash = (item.count / total) * circ;
              const el = (
                <circle key={item.label} cx={70} cy={70} r={r}
                  fill="none" stroke={item.color} strokeWidth={20}
                  strokeDasharray={`${dash - 2} ${circ - dash + 2}`}
                  strokeDashoffset={-offset}
                  style={{ transform: "rotate(-90deg)", transformOrigin: "70px 70px" }}
                />
              );
              offset += dash;
              return el;
            });
          })()}
          <text x={70} y={64} textAnchor="middle" fontSize={22} fontWeight="700"
            fill="var(--dga-neutral-900)" fontFamily="var(--dga-font)">{scan.imagesWithoutAlt + scan.buttonsWithoutText + scan.inputsWithoutLabel + (scan.h1Count !== 1 ? 1 : 0)}</text>
          <text x={70} y={82} textAnchor="middle" fontSize={10}
            fill="var(--dga-neutral-500)" fontFamily="var(--dga-font)">مخالفة</text>
        </svg>
      </div>
      <div style={{ flex: 1 }}>
        {items.map(item => {
          const pct = Math.round((item.count / total) * 100);
          return (
            <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: item.color, flexShrink: 0 }} />
              <span style={{ fontSize: 12, color: "var(--dga-neutral-600)", flex: 1 }}>{item.label}</span>
              <span style={{ fontSize: 12, fontWeight: 700, color: "var(--dga-neutral-800)" }}>{item.count}</span>
              <span style={{ fontSize: 11, color: "var(--dga-neutral-400)" }}>({pct}%)</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RecentScansTable({ scans, scanHistory, onView }: { scans: RecentScan[]; scanHistory: ScanResult[]; onView: (scan: ScanResult) => void }) {
  const statusColor = { good: "var(--dga-success-600)", warning: "var(--dga-warning-600)", critical: "var(--dga-error-600)" };
  const statusBg    = { good: "var(--dga-success-50)",  warning: "var(--dga-warning-50)",  critical: "var(--dga-error-50)"   };
  const statusLabel = { good: "جيد", warning: "مقبول", critical: "ضعيف" };

  return (
    <table style={{ width: "100%", borderCollapse: "collapse" }} role="grid" aria-label="آخر عمليات التدقيق">
      <thead>
        <tr>
          {["الموقع","تاريخ التدقيق","المستوى","المخالفات","الوصف","الإجراء"].map(h => (
            <th key={h} style={{
              padding: "10px 12px", textAlign: "right",
              fontSize: 11, fontWeight: 600, color: "var(--dga-neutral-500)",
              borderBottom: "2px solid var(--dga-border)", background: "var(--dga-neutral-50)",
            }}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {scans.map(s => (
          <tr key={s.id} style={{ borderBottom: "1px solid var(--dga-border-light)" }}>
            <td style={{ padding: "12px", fontSize: 13, fontWeight: 600, color: "var(--dga-neutral-800)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{
                  width: 28, height: 28, borderRadius: "var(--radius-sm)",
                  background: "var(--dga-primary-50)", display: "flex",
                  alignItems: "center", justifyContent: "center",
                  color: "var(--dga-primary-600)", fontSize: 11, fontWeight: 700,
                  flexShrink: 0,
                }} aria-hidden="true">🌐</span>
                {s.url}
              </div>
            </td>
            <td style={{ padding: "12px", fontSize: 12, color: "var(--dga-neutral-500)" }}>{s.date}</td>
            <td style={{ padding: "12px" }}>
              <span style={{
                fontSize: 12, fontWeight: 700,
                color: statusColor[s.status], background: statusBg[s.status],
                padding: "3px 10px", borderRadius: "var(--radius-full)",
              }}>{s.score}%</span>
            </td>
            <td style={{ padding: "12px", fontSize: 13, color: "var(--dga-neutral-700)", textAlign: "center" }}>
              {s.violations.toLocaleString("ar")}
            </td>
            <td style={{ padding: "12px" }}>
              <span style={{
                fontSize: 11, fontWeight: 600,
                color: statusColor[s.status], background: statusBg[s.status],
                padding: "2px 8px", borderRadius: "var(--radius-full)",
              }}>{statusLabel[s.status]}</span>
            </td>
            <td style={{ padding: "12px" }}>
              <button
                aria-label={`عرض تفاصيل ${s.url}`}
                onClick={() => {
                  const full = scanHistory.find(sc => String(sc.id) === s.id);
                  if (full) onView(full);
                }}
                style={{
                  background: "none", border: "none",
                  color: "var(--dga-primary-600)", fontSize: 12,
                  cursor: "pointer", fontWeight: 500,
                  padding: "4px 0",
                }}
              >
                👁 عرض
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Icon components
function IconShield() {
  return <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>;
}
function IconAlert() {
  return <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13" stroke="currentColor" strokeWidth="2"/><line x1="12" y1="17" x2="12.01" y2="17" stroke="currentColor" strokeWidth="2"/></svg>;
}
function IconDoc() {
  return <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8" stroke="currentColor" strokeWidth="2"/></svg>;
}
function IconCheck() {
  return <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg>;
}
function IconX() {
  return <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" strokeWidth="2"/><line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="2"/></svg>;
}
