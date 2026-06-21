// services/compliance.ts — DGA Compliance Scoring Engine
// Based on DGA Platforms Code (كود المنصات) standards

import type { ScanResult, ComplianceScore, Violation, ViolationCategory, AIRecommendation, ComplianceRoadmap } from "../types";

export function computeComplianceScore(scan: ScanResult): ComplianceScore {
  // Accessibility score — based on images alt, buttons text, inputs label
  const totalImages = scan.imagesCount || 1;
  const altRatio = 1 - (scan.imagesWithoutAlt / totalImages);
  const buttonScore = scan.buttonsWithoutText === 0 ? 100 : Math.max(0, 100 - scan.buttonsWithoutText * 15);
  const inputScore = scan.inputsWithoutLabel === 0 ? 100 : Math.max(0, 100 - scan.inputsWithoutLabel * 20);
  const accessibility = Math.round((altRatio * 100 * 0.4 + buttonScore * 0.3 + inputScore * 0.3));

  // RTL support
  const rtl = scan.hasRTL ? 100 : 0;

  // H1 check — should have exactly 1
  const h1Score = scan.h1Count === 1 ? 100 : scan.h1Count === 0 ? 20 : Math.max(40, 100 - (scan.h1Count - 1) * 20);
  const typography = h1Score;

  const components = null;
  const colors = null;
  const spacing = null;

  const overall = Math.round(
    accessibility * 0.50 +
    rtl * 0.25 +
    typography * 0.25
  );

  return { overall, accessibility, rtl, typography, components, colors, spacing };
}

export function deriveViolations(scan: ScanResult): Violation[] {
  const violations: Violation[] = [];
  let id = 1;

  const makeId = () => `V${String(id++).padStart(3, "0")}`;

  if (scan.imagesWithoutAlt > 0) {
    violations.push({
      id: makeId(),
      standard: "3.1.1",
      description: `نقص في نص بديل للصور المهمة — ${scan.imagesWithoutAlt} صور بدون ALT`,
      severity: "critical",
      page: "/",
      count: scan.imagesWithoutAlt,
      status: "pending",
      category: "accessibility",
      fix: "أضف خاصية alt وصفية لكل صورة تحمل معنى أو محتوى",
    });
  }

  if (scan.buttonsWithoutText > 0) {
    violations.push({
      id: makeId(),
      standard: "2.4.7",
      description: `أزرار بدون نص واضح أو وصف بديل — ${scan.buttonsWithoutText} أزرار`,
      severity: "high",
      page: "/",
      count: scan.buttonsWithoutText,
      status: "pending",
      category: "accessibility",
      fix: "أضف نصًا وصفيًا أو aria-label لكل زر بدون نص",
    });
  }

  if (scan.inputsWithoutLabel > 0) {
    violations.push({
      id: makeId(),
      standard: "1.4.3",
      description: `حقول إدخال بدون تسمية واضحة — ${scan.inputsWithoutLabel} حقول بدون label`,
      severity: "high",
      page: "/",
      count: scan.inputsWithoutLabel,
      status: "pending",
      category: "forms",
      fix: "ربط كل حقل إدخال بعنصر <label> أو استخدام aria-label",
    });
  }

  if (scan.h1Count !== 1) {
    violations.push({
      id: makeId(),
      standard: "2.1.1",
      description: scan.h1Count === 0
        ? "الصفحة لا تحتوي على عنصر عنوان رئيسي H1"
        : `الصفحة تحتوي على عدة عناصر H1 (${scan.h1Count}) بدلاً من عنصر واحد`,
      severity: scan.h1Count === 0 ? "critical" : "medium",
      page: "/",
      count: Math.abs(scan.h1Count - 1),
      status: "pending",
      category: "typography",
      fix: scan.h1Count === 0 ? "أضف عنصر H1 واحد في الصفحة" : "احتفظ بعنصر H1 واحد فقط في كل صفحة",
    });
  }

  if (!scan.hasRTL) {
    violations.push({
      id: makeId(),
      standard: "3.3.2",
      description: "تسميات النماذج غير واضحة — الصفحة لا تدعم اتجاه RTL",
      severity: "high",
      page: "/",
      count: 1,
      status: "pending",
      category: "rtl",
      fix: 'أضف dir="rtl" على عنصر <html> أو <body>',
    });
  }

  return violations;
}

export function getSeverityColor(severity: Violation["severity"]): string {
  switch (severity) {
    case "critical": return "var(--dga-error-600)";
    case "high":     return "var(--dga-warning-600)";
    case "medium":   return "var(--dga-info-600)";
    case "low":      return "var(--dga-success-600)";
  }
}

export function getSeverityBg(severity: Violation["severity"]): string {
  switch (severity) {
    case "critical": return "var(--dga-error-50)";
    case "high":     return "var(--dga-warning-50)";
    case "medium":   return "var(--dga-info-50)";
    case "low":      return "var(--dga-success-50)";
  }
}

export function getSeverityLabel(severity: Violation["severity"]): string {
  switch (severity) {
    case "critical": return "حرجة";
    case "high":     return "عالية";
    case "medium":   return "متوسطة";
    case "low":      return "منخفضة";
  }
}

export function getCategoryLabel(category: ViolationCategory): string {
  const map: Record<ViolationCategory, string> = {
    accessibility: "إمكانية الوصول",
    rtl:           "الدعم العربي",
    typography:    "الطباعة",
    components:    "المكونات",
    colors:        "الألوان",
    spacing:       "المسافات",
    navigation:    "التنقل",
    forms:         "النماذج",
  };
  return map[category];
}

export function getScoreStatus(score: number): { label: string; color: string; bg: string } {
  if (score >= 85) return { label: "جيد جداً", color: "var(--dga-success-600)", bg: "var(--dga-success-50)" };
  if (score >= 70) return { label: "جيد", color: "var(--dga-warning-600)", bg: "var(--dga-warning-50)" };
  if (score >= 50) return { label: "مقبول", color: "var(--dga-info-600)", bg: "var(--dga-info-50)" };
  return { label: "ضعيف", color: "var(--dga-error-600)", bg: "var(--dga-error-50)" };
}

// ─────────────────────────────────────────────────────────────
// Rule-based recommendation engine
// ─────────────────────────────────────────────────────────────
// Generates recommendations directly from the violations actually
// found in a scan — no static/hardcoded recommendation list. This is
// intentionally a deterministic rules engine (not an LLM call) so it
// stays accurate and free, while remaining the exact seam `aiService`
// will later replace/augment with real OpenAI-generated suggestions.

export function generateRecommendations(violations: Violation[]): AIRecommendation[] {
  return violations.map((v) => {
    const priority: AIRecommendation["priority"] =
      v.severity === "critical" || v.severity === "high" ? "high" :
      v.severity === "medium" ? "medium" : "low";

    const effort: AIRecommendation["effort"] =
      v.category === "rtl" ? "medium" :
      v.category === "accessibility" || v.category === "forms" ? "low" : "low";

    // Estimated impact is proportional to how many standards-points
    // this category contributes to computeComplianceScore's weighting,
    // scaled by how many instances of the violation exist.
    const weightByCategory: Record<string, number> = {
      accessibility: 0.35, forms: 0.35, rtl: 0.20, typography: 0.15,
      components: 0.15, colors: 0.10, spacing: 0.05, navigation: 0.10,
    };
    const weight = weightByCategory[v.category] ?? 0.1;
    const impactPct = Math.min(20, Math.max(2, Math.round(weight * v.count * 4)));

    return {
      id: v.id,
      priority,
      title: v.description,
      description: v.fix || "راجع المعيار المرتبط لمزيد من التفاصيل.",
      estimatedImpact: `+${impactPct}% في نسبة الامتثال`,
      effort,
      category: v.category,
      relatedStandards: [v.standard],
    };
  }).sort((a, b) => {
    const order = { high: 0, medium: 1, low: 2 };
    return order[a.priority] - order[b.priority];
  });
}

export function generateRoadmap(violations: Violation[], currentScore: number): ComplianceRoadmap[] {
  const critical = violations.filter(v => v.severity === "critical" || v.severity === "high");
  const medium   = violations.filter(v => v.severity === "medium");
  const low      = violations.filter(v => v.severity === "low");

  const phases: ComplianceRoadmap[] = [];
  let runningScore = currentScore;

  if (critical.length > 0) {
    runningScore = Math.min(100, runningScore + critical.length * 6);
    phases.push({
      phase: phases.length + 1,
      title: "الإصلاحات العاجلة",
      duration: "أسبوع 1-2",
      tasks: critical.map(v => v.description),
      expectedScore: Math.round(runningScore),
    });
  }

  if (medium.length > 0) {
    runningScore = Math.min(100, runningScore + medium.length * 4);
    phases.push({
      phase: phases.length + 1,
      title: "تحسينات الوصول والبنية",
      duration: "أسبوع 3-4",
      tasks: medium.map(v => v.description),
      expectedScore: Math.round(runningScore),
    });
  }

  if (low.length > 0) {
    runningScore = Math.min(100, runningScore + low.length * 2);
    phases.push({
      phase: phases.length + 1,
      title: "تحسينات إضافية",
      duration: "أسبوع 5-6",
      tasks: low.map(v => v.description),
      expectedScore: Math.round(runningScore),
    });
  }

  if (phases.length === 0) {
    phases.push({
      phase: 1,
      title: "الحفاظ على الامتثال",
      duration: "مستمر",
      tasks: ["لا توجد مخالفات حالياً — راقب الموقع دورياً للحفاظ على هذا المستوى"],
      expectedScore: currentScore,
    });
  }

  return phases;
}

// ─────────────────────────────────────────────────────────────
// Trend calculation from real scan history (GET /scans)
// ─────────────────────────────────────────────────────────────

export function computeTrendFromHistory(scans: ScanResult[]): { data: number[]; labels: string[] } {
  // scans is expected newest-first (as returned by GET /scans ORDER BY id DESC);
  // reverse to chronological order for a left-to-right trend line.
  const chronological = [...scans].reverse();
  const data = chronological.map(s => computeComplianceScore(s).overall);
  const labels = chronological.map(s =>
    s.scanDate
      ? new Date(s.scanDate).toLocaleDateString("ar-SA", { day: "numeric", month: "short" })
      : ""
  );
  return { data, labels };
}
