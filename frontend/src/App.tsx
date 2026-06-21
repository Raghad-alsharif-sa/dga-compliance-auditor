import { BrowserRouter, Routes, Route, Link, useLocation } from "react-router-dom";
import { useEffect } from "react";

import Dashboard from "./pages/Dashboard";
import AuditResults from "./pages/AuditResults";
import ViolationsExplorer from "./pages/ViolationsExplorer";
import PageDetails from "./pages/PageDetails";
import BenchmarkComparison from "./pages/BenchmarkComparison";
import AIRecommendations from "./pages/AIRecommendations";
import Reports from "./pages/Reports";

/** Scrolls to top and moves focus to main content on route change — supports keyboard/screen-reader users. */
function RouteAnnouncer() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const main = document.getElementById("main-content");
    if (main) main.setAttribute("tabIndex", "-1");
  }, [location.pathname]);
  return null;
}

function NotFound() {
  return (
    <div style={{
      minHeight: "60vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", textAlign: "center",
      padding: "var(--space-8)", direction: "rtl",
    }}>
      <div style={{ fontSize: 64, marginBottom: "var(--space-4)" }} aria-hidden="true">🔎</div>
      <h1 style={{ fontSize: 24, fontWeight: 700, color: "var(--dga-neutral-800)", marginBottom: "var(--space-3)" }}>
        404 — الصفحة غير موجودة
      </h1>
      <p style={{ color: "var(--dga-neutral-500)", marginBottom: "var(--space-6)" }}>
        تعذر العثور على الصفحة المطلوبة.
      </p>
      <Link to="/" style={{
        background: "var(--dga-primary-600)", color: "#fff",
        borderRadius: "var(--radius-md)", padding: "10px var(--space-6)",
        fontSize: 14, fontWeight: 600,
      }}>
        العودة إلى الرئيسية
      </Link>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      {/* Skip link — DGA accessibility requirement: keyboard users can bypass navigation */}
      <a
        href="#main-content"
        style={{
          position: "absolute",
          right: "var(--space-4)",
          top: "-100px",
          background: "var(--dga-primary-600)",
          color: "#fff",
          padding: "10px 20px",
          borderRadius: "var(--radius-md)",
          zIndex: 200,
          fontSize: 13,
          fontWeight: 600,
          transition: "top 0.2s ease",
        }}
        onFocus={(e) => { e.currentTarget.style.top = "var(--space-4)"; }}
        onBlur={(e) => { e.currentTarget.style.top = "-100px"; }}
      >
        تخطَ إلى المحتوى الرئيسي
      </a>

      <RouteAnnouncer />
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/results" element={<AuditResults />} />
        <Route path="/violations" element={<ViolationsExplorer />} />
        <Route path="/page-details" element={<PageDetails />} />
        <Route path="/benchmark" element={<BenchmarkComparison />} />
        <Route path="/ai" element={<AIRecommendations />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;