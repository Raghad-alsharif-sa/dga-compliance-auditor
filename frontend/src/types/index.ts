// DGA Compliance Auditor — Type Definitions

export interface ScanResult {
  id?: number;
  title: string;
  h1Count: number;
  imagesCount: number;
  imagesWithoutAlt: number;
  buttonsWithoutText: number;
  inputsWithoutLabel: number;
  hasRTL: boolean;
  url?: string;
  scanDate?: string;
}

export interface ComplianceScore {
  overall: number;
  accessibility: number;
  rtl: number;
  typography: number;
  components: number | null;
  colors: number | null;
  spacing: number | null;
}

export interface Violation {
  id: string;
  standard: string; // e.g. "3.1.1"
  description: string;
  severity: "critical" | "high" | "medium" | "low";
  page: string;
  count: number;
  status: "pending" | "in_progress" | "fixed";
  category: ViolationCategory;
  fix?: string;
}

export type ViolationCategory =
  | "accessibility"
  | "rtl"
  | "typography"
  | "components"
  | "colors"
  | "spacing"
  | "navigation"
  | "forms";

export interface PageSummary {
  url: string;
  score: number;
  violationCount: number;
  lastScanned: string;
}

export interface RecentScan {
  id: string;
  url: string;
  score: number;
  violations: number;
  date: string;
  status: "good" | "warning" | "critical";
}

// AI recommendation interfaces
export interface AIRecommendation {
  id: string;
  priority: "high" | "medium" | "low";
  title: string;
  description: string;
  estimatedImpact: string;
  effort: "low" | "medium" | "high";
  category: ViolationCategory;
  relatedStandards: string[];
}

export interface ComplianceRoadmap {
  phase: number;
  title: string;
  duration: string;
  tasks: string[];
  expectedScore: number;
}

// n8n/workflow interfaces
export interface WorkflowConfig {
  scheduleAudits: boolean;
  cronExpression?: string;
  notifyEmail?: string;
  n8nWebhook?: string;
  generatePdfReport: boolean;
}

export interface ReportConfig {
  title: string;
  includeViolations: boolean;
  includeRecommendations: boolean;
  includeBenchmark: boolean;
  format: "pdf" | "html" | "json";
}

// ─── Reports (backed by SQLite `reports` table) ───
export interface ReportContent {
  score: ComplianceScore;
  violationsCount: number;
  violations: Violation[];
  recommendations?: AIRecommendation[];
  scanUrl: string;
  scanDate?: string;
  generatedPdfPath?: string;
}

export interface Report {
  id: number;
  scan_id: number;
  scan_url: string;
  title: string;
  type: string;
  status: "ready" | "generating" | "scheduled";
  content: ReportContent;
  created_at: string;
}

// ─── Benchmark (backed by SQLite `benchmark_scans` table) ───
export interface BenchmarkSite {
  name: string;
  url: string;
  category: string;
}

export interface BenchmarkScan extends Partial<ScanResult> {
  id: number;
  name: string;
  url: string;
  category: string;
  status: "success" | "failed";
  error_message?: string | null;
}
