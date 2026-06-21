import sqlite3 from "sqlite3";

const db = new sqlite3.Database("./database.db");

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS scans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT,
      title TEXT,
      h1Count INTEGER,
      imagesCount INTEGER,
      imagesWithoutAlt INTEGER,
      buttonsWithoutText INTEGER,
      inputsWithoutLabel INTEGER,
      hasRTL INTEGER,
      scanDate DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Reports — generated snapshots of a scan's compliance results.
  // scan_id references the scans table so a report can always be traced
  // back to the exact scan data it was generated from.
  db.run(`
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scan_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ready',
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (scan_id) REFERENCES scans(id)
    )
  `);

  // Benchmark scans — real Playwright scans of known reference sites
  // (universities / government portals), stored separately from
  // user-initiated scans so the Benchmark page can compare against them
  // without polluting the main scan history. Metric columns are
  // nullable because a failed scan stores no measurements — only the
  // failure reason — rather than fabricated zeros or placeholders.
  db.run(`
    CREATE TABLE IF NOT EXISTS benchmark_scans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      category TEXT,
      status TEXT NOT NULL DEFAULT 'success',
      error_message TEXT,
      title TEXT,
      h1Count INTEGER,
      imagesCount INTEGER,
      imagesWithoutAlt INTEGER,
      buttonsWithoutText INTEGER,
      inputsWithoutLabel INTEGER,
      hasRTL INTEGER,
      scanDate DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
});

export default db;
