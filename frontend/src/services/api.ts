// services/api.ts — Centralized backend client
// Single source of truth for the API base URL and all fetch calls,
// so pages don't each hardcode "http://localhost:5000".

import type { ScanResult, Report, ReportContent, BenchmarkSite, BenchmarkScan, AIRecommendation, Violation, ComplianceScore } from "../types";

const API_BASE = "http://localhost:5000";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `طلب فشل: ${res.status}`);
  }
  return res.json();
}

export const scanApi = {
  run: (url: string) =>
    request<ScanResult>("/scan", { method: "POST", body: JSON.stringify({ url }) }),

  list: () => request<ScanResult[]>("/scans"),

  get: (id: number | string) => request<ScanResult>(`/scans/${id}`),

  latest: () => request<ScanResult>("/scans/latest"),
};

export const reportsApi = {
  create: (scan_id: number, title: string, type: string, content: ReportContent) =>
    request<Report>("/reports", {
      method: "POST",
      body: JSON.stringify({ scan_id, title, type, content }),
    }),

  list: () => request<Report[]>("/reports"),

  get: (id: number | string) => request<Report>(`/reports/${id}`),

  generatePdf: (id: number | string) =>
    request<{ reportId: number; fileName: string; generatedPdfPath: string }>(`/reports/${id}/pdf`, { method: "POST" }),
};

export const benchmarkApi = {
  sites: () => request<BenchmarkSite[]>("/benchmark/sites"),

  run: (site?: { url: string; name?: string; category?: string }) =>
    request<{ results: BenchmarkScan[] }>(
      "/benchmark/run",
      { method: "POST", body: JSON.stringify(site || {}) }
    ),

  scans: () => request<BenchmarkScan[]>("/benchmark/scans"),
};

export const aiApi = {
  recommendations: (scanId: number | string) =>
    request<{
      scan: ScanResult;
      score: ComplianceScore;
      violations: Violation[];
      recommendations: AIRecommendation[];
      source: "scan-results";
    }>(`/ai/recommendations/${scanId}`, { method: "POST" }),
};

export const n8nApi = {
  trigger: (scan_id?: number, event = "scan.completed") =>
    request<{ delivered: boolean; reason?: string; status?: number; payload: unknown }>("/n8n/webhook", {
      method: "POST",
      body: JSON.stringify({ scan_id, event }),
    }),
};
