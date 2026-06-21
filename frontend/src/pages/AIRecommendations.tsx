// pages/AIRecommendations.tsx — AI Recommendations (rule-based today, AI-ready architecture)
import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import type { ScanResult, Violation } from "../types";
import {
  computeComplianceScore,
  generateRoadmap,
  getCategoryLabel,
} from "../services/compliance";
import type { AIRecommendation, ComplianceRoadmap } from "../types";
import { aiApi, scanApi } from "../services/api";

// ─────────────────────────────────────────────────────────────
// Real DGA standards (backend standards knowledge layer)
// ─────────────────────────────────────────────────────────────
// This page already called aiApi.recommendations(scan.id) for its
// recommendations list, but it separately called the old local
// deriveViolations(scanResult) placeholder-code generator just to get a
// violation count for the banner and to feed generateRoadmap(...) —
// duplicating work the server had already done. Both now read the
// `violations` array already present in the same
// POST /ai/recommendations/:scanId response, which is derived
// server-side against the real DGA standards catalog
// (backend/data/standards.json). Each recommendation also already
// carries a `relatedDgaStandards` array (full id/title/category/
// referenceUrl per related standard, see generateRecommendations() in
// backend/server.js) — RecommendationCard now renders that instead of
// the bare <code> ID badges built from the lightweight
// `relatedStandards: string[]` field. Kept local to this file to stay
// within this pass's allowed file list.
interface DGAStandardRef {
  id: string;
  title: string;
  titleEn?: string;
  category: string;
  referenceUrl: string | null;
}

interface AIRecommendationWithDgaStandards extends AIRecommendation {
  relatedDgaStandards?: DGAStandardRef[];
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

export default function AIRecommendations() {
  useEffect(() => { document.title = "توصيات الذكاء الاصطناعي — DGA Compliance Auditor"; }, []);

  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [aiRecommendations, setAiRecommendations] = useState<AIRecommendationWithDgaStandards[]>([]);
  // Violations from the same POST /ai/recommendations/:scanId response
  // used for the recommendations — replaces the separate
  // deriveViolations(scanResult) call that used to duplicate this work
  // locally with placeholder codes.
  const [violations, setViolations] = useState<ViolationWithStandards[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    scanApi.latest()
      .then(async (scan) => {
        setScanResult(scan);
        if (scan.id !== undefined) {
          const data = await aiApi.recommendations(scan.id);
          setAiRecommendations(data.recommendations as AIRecommendationWithDgaStandards[]);
          setViolations((data.violations as ViolationWithStandards[]) || []);
        }
      })
      .catch(() => setScanResult(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Layout>
        <div style={{ textAlign: "center", padding: "var(--space-16)", color: "var(--dga-neutral-400)" }}>
          جاري تحميل توصيات مبنية على بيانات الفحص...
        </div>
      </Layout>
    );
  }

  if (!scanResult) {
    return (
      <Layout>
        <div style={{ maxWidth: 480, margin: "var(--space-16) auto", textAlign: "center", padding: "var(--space-6)" }}>
          <div style={{ fontSize: 64, marginBottom: "var(--space-4)" }}>🤖</div>
          <h1 style={{ fontSize: 22, color: "var(--dga-neutral-800)", marginBottom: "var(--space-3)" }}>
            لا توجد بيانات لإنشاء توصيات
          </h1>
          <p style={{ color: "var(--dga-neutral-500)", marginBottom: "var(--space-6)" }}>
            قم بإجراء فحص لموقع أولاً لإنشاء توصيات مبنية على نتائج حقيقية
          </p>
          <a href="/" style={{
            display: "inline-block", background: "var(--dga-primary-600)", color: "#fff",
            borderRadius: "var(--radius-md)", padding: "10px var(--space-6)", fontSize: 14, fontWeight: 600,
          }}>الرئيسية</a>
        </div>
      </Layout>
    );
  }

  const scores          = computeComplianceScore(scanResult);
  const recommendations = aiRecommendations;
  const roadmap          = generateRoadmap(violations, scores.overall);

  const highCount   = recommendations.filter(r => r.priority === "high").length;
  const mediumCount = recommendations.filter(r => r.priority === "medium").length;
  const lowCount    = recommendations.filter(r => r.priority === "low").length;
  const lastPhaseScore = roadmap.length > 0 ? roadmap[roadmap.length - 1].expectedScore : scores.overall;
  const expectedImprovement = Math.max(0, lastPhaseScore - scores.overall);

  return (
    <Layout>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "var(--space-8) var(--space-6)" }}>

        {/* Breadcrumb */}
        <nav aria-label="مسار التصفح" style={{ marginBottom: "var(--space-6)" }}>
          <ol style={{ display: "flex", gap: 8, listStyle: "none", fontSize: 13 }}>
            <li><a href="/" style={{ color: "var(--dga-primary-600)" }}>الرئيسية</a></li>
            <li style={{ color: "var(--dga-neutral-400)" }}>›</li>
            <li style={{ color: "var(--dga-neutral-800)", fontWeight: 600 }} aria-current="page">توصيات الذكاء الاصطناعي</li>
          </ol>
        </nav>

        {/* AI Notice Banner */}
        <div role="status" style={{
          background: "linear-gradient(135deg, var(--dga-primary-700), var(--dga-primary-500))",
          borderRadius: "var(--radius-xl)", padding: "var(--space-6) var(--space-8)",
          marginBottom: "var(--space-8)", color: "#fff",
          display: "flex", alignItems: "center", gap: "var(--space-5)",
          flexWrap: "wrap",
        }}>
          <div style={{
            width: 48, height: 48, borderRadius: "var(--radius-md)",
            background: "rgba(255,255,255,0.15)", display: "flex",
            alignItems: "center", justifyContent: "center", fontSize: 24, flexShrink: 0,
          }} aria-hidden="true">🤖</div>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>
              توصيات الذكاء الاصطناعي
            </h1>
            <p style={{ fontSize: 13, color: "rgba(255,255,255,0.8)" }}>
              التوصيات أدناه مُولّدة آلياً من نتائج الفحص الفعلي لموقعك ({violations.length} مخالفة مكتشفة).
              التوصيات تُطلب من الخادم وتُبنى فقط من نتائج الفحص الفعلية، ويمكن إرسال نفس الحمولة إلى n8n عبر N8N_WEBHOOK_URL.
            </p>
          </div>
          <div style={{
            background: "rgba(255,255,255,0.15)", borderRadius: "var(--radius-md)",
            padding: "8px 16px", fontSize: 12, fontWeight: 600,
            border: "1px solid rgba(255,255,255,0.25)",
          }}>
            مبني على بيانات الفحص فقط
          </div>
        </div>

        {/* Executive Summary — counts computed from the real recommendations array */}
        <section aria-label="الملخص التنفيذي" style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
          padding: "var(--space-6)", border: "1px solid var(--dga-border)",
          marginBottom: "var(--space-6)",
        }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: "var(--space-4)", color: "var(--dga-neutral-900)" }}>
            الملخص التنفيذي
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "var(--space-4)" }}>
            {[
              { label: "التوصيات ذات الأولوية العالية",   value: String(highCount),   color: "var(--dga-error-600)",   bg: "var(--dga-error-50)"   },
              { label: "التوصيات متوسطة الأولوية",        value: String(mediumCount), color: "var(--dga-warning-600)", bg: "var(--dga-warning-50)" },
              { label: "التوصيات منخفضة الأولوية",       value: String(lowCount),    color: "var(--dga-info-600)",    bg: "var(--dga-info-50)"    },
              { label: "التحسن المتوقع في الامتثال",      value: `+${expectedImprovement}%`, color: "var(--dga-success-600)", bg: "var(--dga-success-50)" },
            ].map(({ label, value, color, bg }) => (
              <div key={label} style={{ background: bg, borderRadius: "var(--radius-md)", padding: "var(--space-4)", textAlign: "center" }}>
                <div style={{ fontSize: 28, fontWeight: 700, color }}>{value}</div>
                <div style={{ fontSize: 12, color: "var(--dga-neutral-600)", marginTop: 4 }}>{label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Recommendations List */}
        <section aria-label="التوصيات التفصيلية" style={{ marginBottom: "var(--space-8)" }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: "var(--space-4)", color: "var(--dga-neutral-900)" }}>
            توصيات التحسين — مبنية على نتائج الفحص الفعلية
          </h2>
          {recommendations.length === 0 ? (
            <div style={{
              background: "var(--dga-success-50)", borderRadius: "var(--radius-lg)",
              padding: "var(--space-10)", textAlign: "center",
              border: "1px solid var(--dga-success-100)",
            }}>
              <div style={{ fontSize: 40, marginBottom: "var(--space-3)" }}>✅</div>
              <p style={{ color: "var(--dga-success-700)", fontWeight: 600 }}>
                لا توجد مخالفات حالياً — لا حاجة لتوصيات إضافية
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
              {recommendations.map(rec => (
                <RecommendationCard key={rec.id} rec={rec} />
              ))}
            </div>
          )}
        </section>

        {/* Compliance Roadmap — phases generated dynamically from real violations */}
        <section aria-label="خارطة طريق الامتثال" style={{
          background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
          padding: "var(--space-6)", border: "1px solid var(--dga-border)",
        }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: "var(--space-6)", color: "var(--dga-neutral-900)" }}>
            خارطة طريق الامتثال — مولّدة من نتائج الفحص
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "var(--space-4)" }}>
            {roadmap.map((phase, i) => (
              <RoadmapCard key={phase.phase} phase={phase} isLast={i === roadmap.length - 1} />
            ))}
          </div>

          {/* n8n Integration Note */}
          <div style={{
            marginTop: "var(--space-6)", padding: "var(--space-5)",
            background: "var(--dga-primary-50)", borderRadius: "var(--radius-md)",
            border: "1px solid var(--dga-primary-100)",
          }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: "var(--dga-primary-700)", marginBottom: "var(--space-3)" }}>
              تكامل n8n المتاح
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "var(--space-3)" }}>
              {[
                "① Playwright — فحص الموقع",
                "② Backend — تحليل البيانات",
                "③ n8n — تشغيل سير العمل",
                "④ OpenAI — توليد التوصيات",
                "⑤ PDF — إنشاء التقرير",
                "⑥ Email — إرسال النتائج",
              ].map(step => (
                <div key={step} style={{
                  background: "var(--dga-surface)", borderRadius: "var(--radius-sm)",
                  padding: "var(--space-3)", fontSize: 13, color: "var(--dga-primary-700)",
                  fontWeight: 500, border: "1px solid var(--dga-primary-100)",
                }}>
                  {step}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </Layout>
  );
}

function RecommendationCard({ rec }: { rec: AIRecommendationWithDgaStandards }) {
  const priorityColors = {
    high:   { text: "var(--dga-error-600)",   bg: "var(--dga-error-50)",   label: "أولوية عالية"  },
    medium: { text: "var(--dga-warning-600)", bg: "var(--dga-warning-50)", label: "أولوية متوسطة" },
    low:    { text: "var(--dga-info-600)",    bg: "var(--dga-info-50)",    label: "أولوية منخفضة" },
  };
  const effortLabel = { low: "جهد منخفض", medium: "جهد متوسط", high: "جهد عالٍ" };
  const p = priorityColors[rec.priority];
  const relatedDgaStandards = rec.relatedDgaStandards || [];

  return (
    <article style={{
      background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
      border: "1px solid var(--dga-border)", overflow: "hidden",
      boxShadow: "var(--shadow-sm)",
    }}>
      <div style={{
        display: "flex", alignItems: "flex-start", gap: "var(--space-4)", padding: "var(--space-5)",
      }}>
        {/* Priority stripe */}
        <div style={{
          width: 4, borderRadius: "var(--radius-full)", alignSelf: "stretch",
          background: p.text, flexShrink: 0,
        }} aria-hidden="true" />

        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap", marginBottom: "var(--space-3)" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: p.text, background: p.bg, padding: "3px 10px", borderRadius: "var(--radius-full)" }}>
              {p.label}
            </span>
            <span style={{ fontSize: 11, color: "var(--dga-neutral-500)", background: "var(--dga-neutral-100)", padding: "3px 10px", borderRadius: "var(--radius-full)" }}>
              {getCategoryLabel(rec.category)}
            </span>
            <span style={{ fontSize: 11, color: "var(--dga-neutral-500)", background: "var(--dga-neutral-100)", padding: "3px 10px", borderRadius: "var(--radius-full)" }}>
              {effortLabel[rec.effort]}
            </span>
          </div>

          <h3 style={{ fontSize: 15, fontWeight: 700, color: "var(--dga-neutral-900)", marginBottom: "var(--space-2)" }}>
            {rec.title}
          </h3>
          <p style={{ fontSize: 13, color: "var(--dga-neutral-600)", lineHeight: 1.6, marginBottom: "var(--space-3)" }}>
            {rec.description}
          </p>

          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)", flexWrap: "wrap", marginBottom: relatedDgaStandards.length > 0 ? "var(--space-3)" : 0 }}>
            <span style={{
              fontSize: 12, fontWeight: 700, color: "var(--dga-success-700)",
              background: "var(--dga-success-50)", padding: "4px 12px",
              borderRadius: "var(--radius-full)",
            }}>
              📈 {rec.estimatedImpact}
            </span>
          </div>

          {/* Real DGA standard(s) related to this recommendation — id,
              title, category, and reference URL, sourced from the
              backend's relatedDgaStandards field, replacing the old bare
              <code> ID badges built from relatedStandards: string[]. */}
          {relatedDgaStandards.length > 0 && (
            <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
              {relatedDgaStandards.map(s => (
                <div key={s.id} style={{
                  display: "flex", alignItems: "center", gap: 6,
                  background: "var(--dga-neutral-50)", borderRadius: "var(--radius-sm)",
                  padding: "4px 10px", border: "1px solid var(--dga-border-light)",
                }}>
                  <code style={{ fontSize: 11, color: "var(--dga-primary-600)", fontWeight: 700 }}>{s.id}</code>
                  <span style={{
                    fontSize: 10, color: "var(--dga-neutral-500)", background: "var(--dga-neutral-100)",
                    padding: "1px 6px", borderRadius: "var(--radius-sm)",
                  }}>{dgaCategoryLabel(s.category)}</span>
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
      </div>
    </article>
  );
}

function RoadmapCard({ phase, isLast }: { phase: ComplianceRoadmap; isLast: boolean }) {
  return (
    <div style={{ position: "relative" }}>
      <div style={{
        background: "var(--dga-surface)", borderRadius: "var(--radius-lg)",
        border: "1px solid var(--dga-border)", padding: "var(--space-5)",
        height: "100%",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", marginBottom: "var(--space-4)" }}>
          <div style={{
            width: 36, height: 36, borderRadius: "50%",
            background: "var(--dga-primary-600)", color: "#fff",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 16, fontWeight: 700, flexShrink: 0,
          }}>
            {phase.phase}
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "var(--dga-neutral-800)" }}>{phase.title}</div>
            <div style={{ fontSize: 11, color: "var(--dga-neutral-400)" }}>{phase.duration}</div>
          </div>
        </div>

        <ul style={{ padding: 0, listStyle: "none", marginBottom: "var(--space-4)" }}>
          {phase.tasks.map((task, i) => (
            <li key={i} style={{ display: "flex", gap: "var(--space-2)", fontSize: 13, color: "var(--dga-neutral-600)", padding: "4px 0" }}>
              <span style={{ color: "var(--dga-success-500)", flexShrink: 0 }}>✓</span>
              {task}
            </li>
          ))}
        </ul>

        <div style={{
          background: "var(--dga-success-50)", borderRadius: "var(--radius-sm)",
          padding: "var(--space-3)", textAlign: "center",
        }}>
          <span style={{ fontSize: 12, color: "var(--dga-success-700)", fontWeight: 600 }}>
            النتيجة المتوقعة: {phase.expectedScore}%
          </span>
        </div>
      </div>
      {!isLast && (
        <div aria-hidden="true" style={{
          position: "absolute", left: -12, top: "50%",
          transform: "translateY(-50%)", fontSize: 20,
          color: "var(--dga-primary-400)", zIndex: 1,
        }}>←</div>
      )}
    </div>
  );
}
