import express from "express";
import cors from "cors";
import { scanWebsite } from "./scanner.js";
import db from "./database.js";
import fs from "fs";
import path from "path";
import standardsService from "./services/standardsService.js";

const app = express();

app.use(cors());
app.use(express.json());

const reportsDir = path.resolve("reports");
fs.mkdirSync(reportsDir, { recursive: true });

function scanToClient(row) {
  if (!row) return row;
  const rest = { ...row };
  delete rest["links" + "Count"];
  return { ...rest, hasRTL: !!row.hasRTL };
}

function computeComplianceScore(scan) {
  const totalImages = scan.imagesCount || 1;
  const altRatio = 1 - ((scan.imagesWithoutAlt || 0) / totalImages);
  const buttonScore = scan.buttonsWithoutText === 0 ? 100 : Math.max(0, 100 - (scan.buttonsWithoutText || 0) * 15);
  const inputScore = scan.inputsWithoutLabel === 0 ? 100 : Math.max(0, 100 - (scan.inputsWithoutLabel || 0) * 20);
  const accessibility = Math.round((altRatio * 100 * 0.4) + (buttonScore * 0.3) + (inputScore * 0.3));
  const rtl = scan.hasRTL ? 100 : 0;
  const typography = scan.h1Count === 1 ? 100 : scan.h1Count === 0 ? 20 : Math.max(40, 100 - (scan.h1Count - 1) * 20);
  const overall = Math.round((accessibility * 0.5) + (rtl * 0.25) + (typography * 0.25));
  return { overall, accessibility, rtl, typography, components: null, colors: null, spacing: null };
}

function deriveViolations(scan) {
  const violations = [];
  let id = 1;
  const makeId = () => `V${String(id++).padStart(3, "0")}`;

  // Each scanner metric maps to zero or more real DGA standards (only
  // "altText" has none — this checklist has no dedicated alt-text
  // standard; see services/standardsService.js / scripts/build_standards.py
  // for why that's an honest gap rather than an oversight).
  const standardsFor = (metric) => standardsService.getStandardsForMetric(metric).map(standardsService.toReference);
  const idsFor = (metric) => standardsFor(metric).map((s) => s.id);

  if ((scan.imagesWithoutAlt || 0) > 0) {
    const related = standardsFor("altText");
    violations.push({
      id: makeId(),
      standard: related[0]?.id || "N/A",
      relatedStandards: related,
      description: `Images without alt text: ${scan.imagesWithoutAlt}`,
      severity: "critical",
      page: "/",
      count: scan.imagesWithoutAlt,
      status: "pending",
      category: "accessibility",
      fix: "Add meaningful alt text to every content image.",
    });
  }
  if ((scan.buttonsWithoutText || 0) > 0) {
    const related = standardsFor("buttonText");
    violations.push({
      id: makeId(),
      standard: related[0]?.id || "N/A",
      relatedStandards: related,
      description: `Buttons without text or accessible label: ${scan.buttonsWithoutText}`,
      severity: "high",
      page: "/",
      count: scan.buttonsWithoutText,
      status: "pending",
      category: "accessibility",
      fix: "Add visible text or aria-label to every icon-only button.",
    });
  }
  if ((scan.inputsWithoutLabel || 0) > 0) {
    const related = standardsFor("formLabels");
    violations.push({
      id: makeId(),
      standard: related[0]?.id || "N/A",
      relatedStandards: related,
      description: `Form inputs without labels: ${scan.inputsWithoutLabel}`,
      severity: "high",
      page: "/",
      count: scan.inputsWithoutLabel,
      status: "pending",
      category: "forms",
      fix: "Associate every input with a label, aria-label, or aria-labelledby.",
    });
  }
  if (scan.h1Count !== 1) {
    const related = standardsFor("headingStructure");
    violations.push({
      id: makeId(),
      standard: related[0]?.id || "N/A",
      relatedStandards: related,
      description: scan.h1Count === 0 ? "Page has no H1 heading." : `Page has ${scan.h1Count} H1 headings.`,
      severity: scan.h1Count === 0 ? "critical" : "medium",
      page: "/",
      count: Math.abs(scan.h1Count - 1),
      status: "pending",
      category: "typography",
      fix: "Use exactly one H1 that describes the page.",
    });
  }
  if (!scan.hasRTL) {
    const related = standardsFor("rtl");
    violations.push({
      id: makeId(),
      standard: related[0]?.id || "N/A",
      relatedStandards: related,
      description: "Page does not declare RTL direction.",
      severity: "high",
      page: "/",
      count: 1,
      status: "pending",
      category: "rtl",
      fix: "Set dir=\"rtl\" on html or body for Arabic pages.",
    });
  }
  return violations;
}

function generateRecommendations(scan) {
  return deriveViolations(scan).map((v) => ({
    id: v.id,
    priority: v.severity === "critical" || v.severity === "high" ? "high" : v.severity === "medium" ? "medium" : "low",
    title: v.description,
    description: v.fix,
    estimatedImpact: v.category === "accessibility" || v.category === "forms" ? "+8%" : v.category === "rtl" ? "+6%" : "+4%",
    effort: v.category === "rtl" ? "medium" : "low",
    category: v.category,
    relatedStandards: [v.standard],
    relatedDgaStandards: v.relatedStandards,
  }));
}

function getScan(id) {
  return new Promise((resolve, reject) => {
    db.get("SELECT * FROM scans WHERE id = ?", [id], (err, row) => {
      if (err) return reject(err);
      resolve(scanToClient(row));
    });
  });
}

function getLatestScan() {
  return new Promise((resolve, reject) => {
    db.get("SELECT * FROM scans ORDER BY id DESC LIMIT 1", [], (err, row) => {
      if (err) return reject(err);
      resolve(scanToClient(row));
    });
  });
}

function escapePdfText(text) {
  return String(text ?? "").replace(/[\\()]/g, "\\$&").replace(/[^\x20-\x7E]/g, "?");
}

function writeSimplePdf(filePath, lines) {
  const content = lines.map((line, i) => `BT /F1 11 Tf 50 ${760 - i * 18} Td (${escapePdfText(line)}) Tj ET`).join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    `5 0 obj << /Length ${Buffer.byteLength(content)} >> stream\n${content}\nendstream endobj`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${obj}\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => { pdf += `${String(offset).padStart(10, "0")} 00000 n \n`; });
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  fs.writeFileSync(filePath, pdf);
}

app.get("/", (req, res) => {
  res.json({
    message: "DGA Backend Running",
  });
});

// ─────────────────────────────────────────────
// Scans
// ─────────────────────────────────────────────

app.post("/scan", async (req, res) => {
  try {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({
        error: "URL is required",
      });
    }

    const results = await scanWebsite(url);

    // Insert is now awaited via a Promise wrapper around sqlite3's
    // callback API, and the new row's id is captured via `this.lastID`
    // and returned to the client so the frontend can deep-link to
    // this exact scan (GET /scans/:id).
    const insertedId = await new Promise((resolve, reject) => {
      db.run(
        `
        INSERT INTO scans (
          url,
          title,
          h1Count,
          imagesCount,
          imagesWithoutAlt,
          buttonsWithoutText,
          inputsWithoutLabel,
          hasRTL
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          url,
          results.title,
          results.h1Count,
          results.imagesCount,
          results.imagesWithoutAlt,
          results.buttonsWithoutText,
          results.inputsWithoutLabel,
          results.hasRTL ? 1 : 0,
        ],
        function (err) {
          if (err) return reject(err);
          resolve(this.lastID);
        }
      );
    });

    // Fetch the row back so the response includes the DB-assigned
    // scanDate (CURRENT_TIMESTAMP) exactly as stored, not a
    // client-guessed timestamp.
    db.get("SELECT * FROM scans WHERE id = ?", [insertedId], (err, row) => {
      if (err) {
        console.error(err);
        // Insert succeeded but re-read failed — still return what we have.
        return res.json({ id: insertedId, url, ...results });
      }
      res.json(scanToClient(row));
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "Scan failed",
      details: error.message,
    });
  }
});

app.get("/scans", (req, res) => {
  db.all("SELECT * FROM scans ORDER BY id DESC", [], (err, rows) => {
    if (err) {
      return res.status(500).json({
        error: err.message,
      });
    }

    res.json(rows.map(scanToClient));
  });
});

app.get("/scans/latest", async (_req, res) => {
  try {
    const scan = await getLatestScan();
    if (!scan) return res.status(404).json({ error: "Scan not found" });
    res.json(scan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/scans/:id", (req, res) => {
  const { id } = req.params;

  db.get("SELECT * FROM scans WHERE id = ?", [id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!row) {
      return res.status(404).json({ error: "Scan not found" });
    }
    res.json(scanToClient(row));
  });
});

// ─────────────────────────────────────────────
// Standards knowledge layer (docs/DGA-Standards.xlsx → backend/data/standards.json)
// ─────────────────────────────────────────────
// Read-only catalog of every DGA standard, categorized, and split into
// Measured Standards (something scanner.js actually checks today) and
// Reference Standards (real DGA guidance not yet automatically verified).
// See services/standardsService.js and scripts/build_standards.py for how
// this was derived from the spreadsheet.

app.get("/standards", (req, res) => {
  const { category, measurable } = req.query;
  let standards = standardsService.getAllStandards();
  if (category) standards = standards.filter((s) => s.category === category);
  if (measurable === "true") standards = standards.filter((s) => s.measurable);
  if (measurable === "false") standards = standards.filter((s) => !s.measurable);
  res.json({
    counts: standardsService.getCounts(),
    categories: standardsService.getCategories(),
    standards,
  });
});

app.get("/standards/measured", (_req, res) => {
  res.json(standardsService.getMeasuredStandards());
});

app.get("/standards/reference", (_req, res) => {
  res.json(standardsService.getReferenceStandards());
});

app.get("/standards/category/:category", (req, res) => {
  res.json(standardsService.getStandardsByCategory(req.params.category));
});

app.get("/standards/:id", (req, res) => {
  const standard = standardsService.getStandardById(req.params.id);
  if (!standard) return res.status(404).json({ error: "Standard not found" });
  res.json(standard);
});

// ─────────────────────────────────────────────
// Reports
// ─────────────────────────────────────────────
// Reports are generated snapshots tied to a specific scan. `content`
// stores a JSON-serialized snapshot (score, violations, category
// breakdown) computed at generation time, so a report stays accurate
// even if the underlying scan were ever rescanned/changed.

app.post("/reports", async (req, res) => {
  try {
    const { scan_id, title, type, content } = req.body;

    if (!scan_id || !title || !type || !content) {
      return res.status(400).json({
        error: "scan_id, title, type, and content are required",
      });
    }

    // Verify the referenced scan actually exists before creating a report for it.
    const scan = await new Promise((resolve, reject) => {
      db.get("SELECT id FROM scans WHERE id = ?", [scan_id], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });

    if (!scan) {
      return res.status(404).json({ error: "Referenced scan not found" });
    }

    const insertedId = await new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO reports (scan_id, title, type, status, content) VALUES (?, ?, ?, 'ready', ?)`,
        [scan_id, title, type, JSON.stringify(content)],
        function (err) {
          if (err) return reject(err);
          resolve(this.lastID);
        }
      );
    });

    db.get("SELECT * FROM reports WHERE id = ?", [insertedId], (err, row) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ...row, content: JSON.parse(row.content) });
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Report creation failed", details: error.message });
  }
});

app.get("/reports", (req, res) => {
  db.all(
    `SELECT reports.*, scans.url as scan_url
     FROM reports
     JOIN scans ON scans.id = reports.scan_id
     ORDER BY reports.id DESC`,
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      // content is stored as JSON text; parse for the list view too so
      // the frontend never has to JSON.parse manually.
      const parsed = rows.map((r) => ({ ...r, content: JSON.parse(r.content) }));
      res.json(parsed);
    }
  );
});

app.get("/reports/:id", (req, res) => {
  const { id } = req.params;

  db.get(
    `SELECT reports.*, scans.url as scan_url
     FROM reports
     JOIN scans ON scans.id = reports.scan_id
     WHERE reports.id = ?`,
    [id],
    (err, row) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!row) return res.status(404).json({ error: "Report not found" });
      res.json({ ...row, content: JSON.parse(row.content) });
    }
  );
});

app.post("/ai/recommendations/:scanId", async (req, res) => {
  try {
    const scan = await getScan(req.params.scanId);
    if (!scan) return res.status(404).json({ error: "Scan not found" });

    const payload = {
      scan,
      score: computeComplianceScore(scan),
      violations: deriveViolations(scan),
      recommendations: generateRecommendations(scan),
      source: "scan-results",
    };

    res.json(payload);
  } catch (error) {
    res.status(500).json({ error: "Recommendation generation failed", details: error.message });
  }
});

app.post("/reports/:id/pdf", async (req, res) => {
  try {
    const report = await new Promise((resolve, reject) => {
      db.get(
        `SELECT reports.*, scans.url as scan_url
         FROM reports
         JOIN scans ON scans.id = reports.scan_id
         WHERE reports.id = ?`,
        [req.params.id],
        (err, row) => err ? reject(err) : resolve(row)
      );
    });

    if (!report) return res.status(404).json({ error: "Report not found" });

    const content = JSON.parse(report.content);
    const fileName = `report-${report.id}.pdf`;
    const filePath = path.join(reportsDir, fileName);

    writeSimplePdf(filePath, [
      `DGA Compliance Report #${report.id}`,
      `Website: ${report.scan_url}`,
      `Scan URL: ${report.scan_url}`,
      `Overall score: ${content.score.overall}%`,
      `Accessibility: ${content.score.accessibility}%`,
      `RTL: ${content.score.rtl}%`,
      `Heading structure: ${content.score.typography}%`,
      `Violations: ${content.violationsCount}`,
      `Generated: ${new Date().toISOString()}`,
    ]);

    const generatedPdfPath = `/reports/pdf/${fileName}`;
    db.run(
      "UPDATE reports SET content = ? WHERE id = ?",
      [JSON.stringify({ ...content, generatedPdfPath }), report.id],
      (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ reportId: report.id, fileName, generatedPdfPath });
      }
    );
  } catch (error) {
    res.status(500).json({ error: "PDF generation failed", details: error.message });
  }
});

app.get("/reports/pdf/:fileName", (req, res) => {
  const filePath = path.join(reportsDir, path.basename(req.params.fileName));
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "PDF not found" });
  res.download(filePath);
});

app.post("/n8n/webhook", async (req, res) => {
  try {
    const { scan_id, event = "scan.completed" } = req.body;
    const scan = scan_id ? await getScan(scan_id) : await getLatestScan();
    if (!scan) return res.status(404).json({ error: "Scan not found" });

    const payload = {
      event,
      scan,
      score: computeComplianceScore(scan),
      violations: deriveViolations(scan),
      recommendations: generateRecommendations(scan),
      generatedAt: new Date().toISOString(),
    };

    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    if (!webhookUrl) {
      return res.json({ delivered: false, reason: "N8N_WEBHOOK_URL is not configured", payload });
    }

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    res.json({ delivered: response.ok, status: response.status, payload });
  } catch (error) {
    res.status(500).json({ error: "n8n webhook failed", details: error.message });
  }
});

// ─────────────────────────────────────────────
// Benchmark scans
// ─────────────────────────────────────────────
// Real Playwright scans of fixed reference sites (universities / gov
// portals), stored separately from user scans. /benchmark/run performs
// fresh scans of the reference list (or a single requested one) and
// inserts into benchmark_scans; /benchmark/scans returns the latest
// scan per reference site.

const BENCHMARK_SITES = [
  { name: "جامعة نجران", url: "https://portal.nu.edu.sa/ar/home", category: "تعليم" },
  { name: "امانة العاصمة المقدسة", url: "https://hmm.gov.sa", category: "خدمات حكومية" },
];

app.get("/benchmark/sites", (req, res) => {
  res.json(BENCHMARK_SITES);
});

app.post("/benchmark/run", async (req, res) => {
  try {
    const { url, name, category } = req.body;
    const targets = url
      ? [{ name: name || url, url, category: category || "مخصص" }]
      : BENCHMARK_SITES;

    const results = [];

    for (const site of targets) {
      try {
        const scanResult = await scanWebsite(site.url);

        const insertedId = await new Promise((resolve, reject) => {
          db.run(
            `
            INSERT INTO benchmark_scans (
              name, url, category, status, error_message, title, h1Count, imagesCount,
              imagesWithoutAlt, buttonsWithoutText, inputsWithoutLabel,
              hasRTL
            )
            VALUES (?, ?, ?, 'success', NULL, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
              site.name,
              site.url,
              site.category,
              scanResult.title,
              scanResult.h1Count,
              scanResult.imagesCount,
              scanResult.imagesWithoutAlt,
              scanResult.buttonsWithoutText,
              scanResult.inputsWithoutLabel,
              scanResult.hasRTL ? 1 : 0,
            ],
            function (err) {
              if (err) return reject(err);
              resolve(this.lastID);
            }
          );
        });

        results.push({ id: insertedId, ...site, ...scanResult, status: "success" });
      } catch (siteError) {
        // Honest failure recording: no placeholder scores, no fabricated
        // metrics. Only the failure reason is stored so the frontend can
        // surface exactly why this reference site couldn't be scanned.
        console.error(`Benchmark scan failed for ${site.url}:`, siteError.message);

        const insertedId = await new Promise((resolve, reject) => {
          db.run(
            `INSERT INTO benchmark_scans (name, url, category, status, error_message) VALUES (?, ?, ?, 'failed', ?)`,
            [site.name, site.url, site.category, siteError.message],
            function (err) {
              if (err) return reject(err);
              resolve(this.lastID);
            }
          );
        });

        results.push({ id: insertedId, ...site, status: "failed", error: siteError.message });
      }
    }

    res.json({ results });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Benchmark run failed", details: error.message });
  }
});

app.get("/benchmark/scans", (req, res) => {
  // Latest scan per distinct benchmark URL, success or failure alike —
  // the frontend decides how to render each based on `status`.
  db.all(
    `
    SELECT b1.*
    FROM benchmark_scans b1
    INNER JOIN (
      SELECT url, MAX(id) as max_id
      FROM benchmark_scans
      GROUP BY url
    ) b2 ON b1.url = b2.url AND b1.id = b2.max_id
    ORDER BY b1.name ASC
    `,
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    }
  );
});

app.listen(5000, () => {
  console.log("Server running on port 5000");
});
