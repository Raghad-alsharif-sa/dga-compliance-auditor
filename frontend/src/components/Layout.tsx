// components/Layout.tsx — DGA Government Portal Layout
import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

const navItems = [
  { path: "/",          label: "الرئيسية" },
  { path: "/results",   label: "نتائج التدقيق" },
  { path: "/violations",label: "استكشاف المخالفات" },
  { path: "/page-details", label: "تفاصيل الصفحات" },
  { path: "/ai",        label: "توصيات الذكاء الاصطناعي" },
  { path: "/benchmark", label: "مقارنة المواقع" },
  { path: "/reports",   label: "التقارير" },
];

export default function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div style={{ minHeight: "100vh", background: "var(--dga-bg)", direction: "rtl" }}>
      {/* Top Navigation Header */}
      <header
        role="banner"
        style={{
          background: "var(--dga-surface)",
          borderBottom: "1px solid var(--dga-border)",
          boxShadow: "var(--shadow-sm)",
          position: "sticky",
          top: 0,
          zIndex: 50,
        }}
      >
        <div style={{
          maxWidth: 1280,
          margin: "0 auto",
          padding: "0 var(--space-6)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          height: 64,
          gap: "var(--space-6)",
        }}>
          {/* Logo */}
          <Link
            to="/"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-3)",
              flexShrink: 0,
            }}
            aria-label="DGA Compliance Auditor — الرئيسية"
          >
            <div style={{
              width: 36,
              height: 36,
              background: "linear-gradient(135deg, var(--dga-primary-600), var(--dga-primary-400))",
              borderRadius: "var(--radius-sm)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, color: "var(--dga-neutral-900)", lineHeight: 1.2 }}>DGA</div>
              <div style={{ fontSize: 11, color: "var(--dga-neutral-500)", lineHeight: 1.2 }}>Compliance Auditor</div>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav
            role="navigation"
            aria-label="القائمة الرئيسية"
            style={{
              display: "flex",
              gap: "var(--space-1)",
              flex: 1,
              justifyContent: "center",
            }}
            className="desktop-nav"
          >
            {navItems.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? "page" : undefined}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "var(--radius-sm)",
                    fontSize: 13,
                    fontWeight: active ? 600 : 400,
                    color: active ? "var(--dga-primary-600)" : "var(--dga-neutral-600)",
                    background: active ? "var(--dga-primary-50)" : "transparent",
                    transition: "all 0.15s ease",
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", flexShrink: 0 }}>
            <button
              aria-label="اللغة الإنجليزية (غير متوفرة حالياً)"
              disabled
              title="الدعم متعدد اللغات غير متوفر بعد"
              style={{
                background: "none",
                border: "1px solid var(--dga-border)",
                borderRadius: "var(--radius-sm)",
                padding: "4px 10px",
                fontSize: 12,
                color: "var(--dga-neutral-300)",
                cursor: "not-allowed",
              }}
            >
              EN
            </button>

            {/* Mobile hamburger */}
            <button
              aria-label="فتح القائمة"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(!mobileOpen)}
              className="mobile-menu-btn"
              style={{
                background: "none",
                border: "none",
                padding: "var(--space-2)",
                color: "var(--dga-neutral-600)",
                display: "none",
              }}
            >
              <svg width="20" height="20" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                  d={mobileOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Nav Sheet */}
        {mobileOpen && (
          <div
            role="dialog"
            aria-label="القائمة الجانبية"
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.4)",
              zIndex: 100,
            }}
            onClick={() => setMobileOpen(false)}
          >
            <nav
              onClick={(e) => e.stopPropagation()}
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                width: 280,
                background: "var(--dga-surface)",
                padding: "var(--space-6)",
                display: "flex",
                flexDirection: "column",
                gap: "var(--space-2)",
                overflowY: "auto",
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 16, marginBottom: "var(--space-4)", color: "var(--dga-neutral-900)" }}>
                القائمة
              </div>
              {navItems.map((item) => {
                const active = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileOpen(false)}
                    style={{
                      padding: "10px 14px",
                      borderRadius: "var(--radius-md)",
                      fontSize: 14,
                      fontWeight: active ? 600 : 400,
                      color: active ? "var(--dga-primary-600)" : "var(--dga-neutral-700)",
                      background: active ? "var(--dga-primary-50)" : "transparent",
                    }}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      {/* Page Content */}
      <main id="main-content" style={{ flex: 1 }}>
        {children}
      </main>

      {/* Footer */}
      <footer
        role="contentinfo"
        style={{
          background: "var(--dga-surface)",
          borderTop: "1px solid var(--dga-border)",
          padding: "var(--space-6)",
          marginTop: "auto",
        }}
      >
        <div style={{
          maxWidth: 1280,
          margin: "0 auto",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "var(--space-4)",
        }}>
          <div style={{ display: "flex", gap: "var(--space-6)" }}>
            <span style={{ fontSize: 12, color: "var(--dga-neutral-500)" }}>سياسة الخصوصية</span>
            <span style={{ fontSize: 12, color: "var(--dga-neutral-500)" }}>الشروط والأحكام</span>
            <span style={{ fontSize: 12, color: "var(--dga-neutral-500)" }}>الدعم والمساعدة</span>
          </div>
          <div style={{ fontSize: 12, color: "var(--dga-neutral-400)" }}>
            © 2026 هيئة الحكومة الرقمية — DGA Compliance Auditor
          </div>
        </div>
      </footer>

      <style>{`
        @media (max-width: 900px) {
          .desktop-nav { display: none !important; }
          .mobile-menu-btn { display: flex !important; }
        }
      `}</style>
    </div>
  );
}
