import type { Finding, ScanReport, Severity } from "@/lib/scanner/types";

const severityOrder: Severity[] = ["critical", "warning", "pass", "info"];

const severityLabels: Record<Severity, string> = {
  critical: "Critical",
  warning: "Warning",
  pass: "Passed",
  info: "Info",
};

const severityDescriptions: Record<Severity, string> = {
  critical: "Fix before launch",
  warning: "Review before launch",
  pass: "Looks okay",
  info: "Useful context",
};

export function buildReportFileName(report: ScanReport) {
  const targetSlug = report.projectPath
    .replace(/^https?:\/\//, "")
    .replace(/^github:\/\//, "")
    .replace(/^github:/, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 54);
  const date = report.scannedAt.slice(0, 10);

  return `launchguard-${targetSlug || "report"}-${date}.html`;
}

export function buildHtmlReport(report: ScanReport) {
  const groupedFindings = groupFindings(report.findings);
  const importantFindings = report.findings.filter((finding) =>
    ["critical", "warning"].includes(finding.severity),
  );
  const title = `${report.score}/100 LaunchGuard report`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #060914;
      --panel: #101729;
      --panel-strong: #151d33;
      --ink: #f8fafc;
      --muted: #9ba8c6;
      --line: rgba(148, 163, 184, 0.22);
      --accent: #66e8d1;
      --critical: #fb3f6c;
      --warning: #f59e0b;
      --pass: #34d399;
      --info: #60a5fa;
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      background:
        radial-gradient(circle at top right, rgba(102, 232, 209, 0.1), transparent 34rem),
        linear-gradient(180deg, #0b1020 0%, var(--bg) 42%, #071426 100%);
      color: var(--ink);
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      line-height: 1.55;
    }

    main {
      width: min(1080px, calc(100% - 32px));
      margin: 0 auto;
      padding: 48px 0 72px;
    }

    header {
      display: grid;
      gap: 20px;
      border: 1px solid var(--line);
      border-radius: 12px;
      background: linear-gradient(135deg, rgba(21, 29, 51, 0.94), rgba(8, 12, 24, 0.94));
      padding: 28px;
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.35);
    }

    .kicker,
    .label,
    .badge,
    .meta span {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      letter-spacing: 0.02em;
      text-transform: uppercase;
    }

    .kicker {
      color: var(--accent);
      font-size: 0.78rem;
      font-weight: 800;
    }

    h1, h2, h3, p { margin: 0; }

    h1 {
      max-width: 780px;
      font-family: Georgia, "Times New Roman", serif;
      font-size: clamp(2.4rem, 7vw, 4.9rem);
      font-weight: 800;
      line-height: 0.95;
    }

    h1 em {
      color: var(--accent);
      font-style: italic;
    }

    .target {
      color: var(--muted);
      overflow-wrap: anywhere;
      font-size: 1rem;
    }

    .summary {
      display: grid;
      grid-template-columns: minmax(210px, 0.8fr) repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin: 18px 0 24px;
    }

    .score,
    .metric,
    .finding,
    .empty {
      border: 1px solid var(--line);
      border-radius: 10px;
      background: rgba(11, 16, 30, 0.86);
    }

    .score {
      display: grid;
      place-content: center;
      min-height: 132px;
      text-align: center;
    }

    .score strong {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 3.25rem;
      font-style: italic;
      line-height: 1;
    }

    .score span,
    .metric span,
    .meta span,
    .empty {
      color: var(--muted);
    }

    .metric {
      display: grid;
      align-content: center;
      gap: 4px;
      min-height: 132px;
      padding: 18px;
    }

    .metric strong {
      font-size: 2rem;
      line-height: 1;
    }

    .meta {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin-top: 18px;
    }

    .meta div {
      border-top: 1px solid var(--line);
      padding-top: 12px;
    }

    .meta strong {
      display: block;
      margin-top: 4px;
    }

    section {
      display: grid;
      gap: 14px;
      margin-top: 30px;
    }

    h2 {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 2rem;
      font-style: italic;
      line-height: 1.1;
    }

    .finding {
      position: relative;
      display: grid;
      gap: 10px;
      overflow: hidden;
      padding: 18px 18px 18px 22px;
    }

    .finding::before {
      position: absolute;
      inset: 0 auto 0 0;
      width: 5px;
      background: var(--info);
      content: "";
    }

    .finding[data-severity="critical"]::before { background: var(--critical); }
    .finding[data-severity="warning"]::before { background: var(--warning); }
    .finding[data-severity="pass"]::before { background: var(--pass); }
    .finding[data-severity="info"]::before { background: var(--info); }

    .findingTop {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }

    .badge {
      border-radius: 999px;
      background: var(--info);
      color: #06101d;
      padding: 4px 9px;
      font-size: 0.72rem;
      font-weight: 900;
    }

    .badge.critical { background: var(--critical); }
    .badge.warning { background: var(--warning); }
    .badge.pass { background: var(--pass); }
    .badge.info { background: var(--info); }

    .category,
    .file,
    .impact,
    .fix {
      color: var(--muted);
    }

    .file,
    pre {
      overflow-wrap: anywhere;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.88rem;
    }

    pre {
      overflow-x: auto;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: rgba(2, 6, 23, 0.78);
      color: #dbeafe;
      padding: 12px;
      white-space: pre-wrap;
    }

    .fix {
      border-left: 1px solid var(--line);
      padding-left: 12px;
    }

    .empty {
      padding: 18px;
    }

    footer {
      margin-top: 34px;
      border-top: 1px solid var(--line);
      color: var(--muted);
      padding-top: 18px;
      font-size: 0.9rem;
    }

    @media (max-width: 780px) {
      main { width: min(100% - 24px, 1080px); padding-top: 28px; }
      header { padding: 20px; }
      .summary,
      .meta { grid-template-columns: 1fr 1fr; }
      .score { grid-column: 1 / -1; }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <p class="kicker">LaunchGuard report</p>
      <h1><em>${escapeHtml(String(report.score))}/100</em> launch score</h1>
      <p class="target">${escapeHtml(report.projectPath)}</p>
      <div class="meta">
        <div><span>Scanned</span><strong>${escapeHtml(formatScanDate(report.scannedAt))}</strong></div>
        <div><span>Files</span><strong>${report.fileCount}</strong></div>
        <div><span>Skipped</span><strong>${report.skippedFileCount}</strong></div>
        <div><span>Bytes</span><strong>${escapeHtml(formatBytes(report.scannedBytes))}</strong></div>
      </div>
    </header>

    <div class="summary">
      <div class="score"><strong>${report.score}</strong><span>launch score</span></div>
      ${severityOrder
        .map(
          (severity) => `<div class="metric">
            <span class="label">${severityLabels[severity]}</span>
            <strong>${report.summary[severity]}</strong>
            <span>${severityDescriptions[severity]}</span>
          </div>`,
        )
        .join("")}
    </div>

    <section>
      <h2>Fix First</h2>
      ${importantFindings.length > 0 ? importantFindings.map(renderFinding).join("") : `<p class="empty">No critical or warning findings were detected in this scan.</p>`}
    </section>

    <section>
      <h2>Full Findings</h2>
      ${severityOrder
        .map((severity) =>
          groupedFindings[severity].length > 0
            ? `<h3>${severityLabels[severity]}</h3>${groupedFindings[severity].map(renderFinding).join("")}`
            : "",
        )
        .join("")}
    </section>

    <footer>
      Generated by LaunchGuard. Treat heuristic scanner results as a launch checklist, not as a complete security audit.
    </footer>
  </main>
</body>
</html>`;
}

function renderFinding(finding: Finding) {
  const fileRef = finding.file
    ? `${finding.file}${finding.line ? `:${finding.line}` : ""}`
    : "";

  return `<article class="finding" data-severity="${finding.severity}">
    <div class="findingTop">
      <span class="badge ${finding.severity}">${severityLabels[finding.severity]}</span>
      <span class="category">${escapeHtml(finding.category)}</span>
    </div>
    <h3>${escapeHtml(finding.title)}</h3>
    ${fileRef ? `<p class="file">${escapeHtml(fileRef)}</p>` : ""}
    ${finding.evidence ? `<pre>${escapeHtml(finding.evidence)}</pre>` : ""}
    <p class="impact">${escapeHtml(finding.impact)}</p>
    <p class="fix"><strong>Fix prompt:</strong> ${escapeHtml(finding.fixPrompt)}</p>
  </article>`;
}

function groupFindings(findings: Finding[]) {
  return findings.reduce<Record<Severity, Finding[]>>(
    (groups, finding) => {
      groups[finding.severity].push(finding);
      return groups;
    },
    {
      critical: [],
      warning: [],
      pass: [],
      info: [],
    },
  );
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatBytes(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatScanDate(isoDate: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(isoDate));
}
