"use client";

import Image from "next/image";
import { FormEvent, useMemo, useState } from "react";

import { buildHtmlReport, buildReportFileName } from "@/lib/report/htmlReport";
import type { Finding, ScanReport, Severity } from "@/lib/scanner/types";

import styles from "./page.module.css";

const defaultProjectPath = "demo:broken-next-app";
const severityOrder: Severity[] = ["critical", "warning", "pass", "info"];
const coverageItems = ["Secrets", "Auth", "Payments", "AI cost", "Supabase"];
const workflowItems = [
  {
    title: "Point at a repo",
    text: "Use the hosted demo, paste a public GitHub URL, or run locally for private disk paths.",
  },
  {
    title: "Trace launch risks",
    text: "The scanner checks files for exposed keys, weak routes, unsigned webhooks, and uncapped AI calls.",
  },
  {
    title: "Ship with fixes",
    text: "Every finding returns impact, evidence, and a fix prompt you can hand back to an agent.",
  },
];
const severityLabels: Record<Severity, string> = {
  critical: "Critical",
  warning: "Warning",
  pass: "Passed",
  info: "Info",
};

type ScanState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; report: ScanReport }
  | { status: "error"; message: string };

export default function Home() {
  const [projectPath, setProjectPath] = useState(defaultProjectPath);
  const [scanState, setScanState] = useState<ScanState>({ status: "idle" });
  const [copyStatus, setCopyStatus] = useState<{
    id: string;
    status: "copied" | "failed";
  } | null>(null);

  const groupedFindings = useMemo(() => {
    if (scanState.status !== "success") {
      return null;
    }

    return scanState.report.findings.reduce<Record<Severity, Finding[]>>(
      (groups, finding) => {
        groups[finding.severity].push(finding);
        return groups;
      },
      {
        critical: [],
        warning: [],
        info: [],
        pass: [],
      },
    );
  }, [scanState]);

  async function runScan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setScanState({ status: "loading" });

    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ projectPath }),
      });
      const data = (await response.json()) as ScanReport | { error?: string };

      if (!response.ok) {
        throw new Error("error" in data && data.error ? data.error : "Scan failed.");
      }

      setScanState({ status: "success", report: data as ScanReport });
    } catch (error) {
      setScanState({
        status: "error",
        message:
          error instanceof Error
            ? error.message
            : "LaunchGuard could not complete the scan.",
      });
    }
  }

  async function copyFixPrompt(finding: Finding) {
    const copied = await copyText(finding.fixPrompt);
    setCopyStatus({ id: finding.id, status: copied ? "copied" : "failed" });
    window.setTimeout(() => setCopyStatus(null), 1600);
  }

  function downloadReport(reportToDownload: ScanReport) {
    const html = buildHtmlReport(reportToDownload);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = buildReportFileName(reportToDownload);
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const report = scanState.status === "success" ? scanState.report : null;
  const scoreTone = report
    ? report.score >= 80
      ? "scoreGood"
      : report.score >= 55
        ? "scoreWarn"
        : "scoreDanger"
    : "scoreNeutral";

  return (
    <main className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>LG</span>
          <span className={styles.brandName}>LaunchGuard</span>
        </div>
        <nav className={styles.navLinks} aria-label="Primary navigation">
          <a href="#scan">Scan</a>
          <a href="#report">Report</a>
          <a href="#workflow">Workflow</a>
        </nav>
        <span className={styles.localBadge}>Public demo</span>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>Pre-deploy risk scanner</p>
          <h1>
            Find <em>launch blockers</em> before{" "}
            <span>AI-built apps</span> go live.
          </h1>
          <p className={styles.heroText}>
            LaunchGuard turns a codebase into a{" "}
            <em className={styles.textFlourish}>plain-English</em> launch
            report: secrets, auth gaps, payment webhooks, AI spend controls,
            and the fix prompts to clean them up.
          </p>

          <form id="scan" className={styles.commandPanel} onSubmit={runScan}>
            <div className={styles.commandHeader}>
              <span className={styles.liveDot} />
              <div>
                <p className={styles.commandTitle}>Scan launch risk</p>
                <p className={styles.commandMeta}>Demo, public GitHub, or localhost path</p>
              </div>
            </div>
            <label className={styles.pathLabel} htmlFor="projectPath">
              Scan target
            </label>
            <div className={styles.pathControl}>
              <input
                id="projectPath"
                placeholder="https://github.com/owner/repo"
                value={projectPath}
                onChange={(event) => setProjectPath(event.target.value)}
                spellCheck={false}
              />
              <button type="submit" disabled={scanState.status === "loading"}>
                <span>{scanState.status === "loading" ? "Scanning" : "Run scan"}</span>
              </button>
            </div>
            <p className={styles.pathHint}>
              Public hosting accepts <code>demo:broken-next-app</code> or a
              public GitHub repo URL. Localhost can still scan real folders.
            </p>
          </form>

          <div className={styles.coverageRail} aria-label="Scan coverage">
            {coverageItems.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        </div>

        <div className={styles.visualStage} aria-label="Repository risk map preview">
          <Image
            className={styles.heroImage}
            src="/launchguard-risk-map.png"
            alt="Abstract repository scan map with risk markers and deployment checks"
            width={1717}
            height={916}
            priority
          />
          <div className={styles.visualOverlay}>
            <span>Demo report</span>
            <strong>4 critical</strong>
            <small>2 warnings / 6 files</small>
          </div>
        </div>
      </section>

      {scanState.status === "error" ? (
        <section className={styles.errorPanel}>{scanState.message}</section>
      ) : null}

      {report ? (
        <section id="report" className={styles.report}>
          <div className={styles.reportHero}>
            <div>
              <p className={styles.eyebrow}>Report</p>
              <h2>{report.score}/100 launch score</h2>
              <p className={styles.reportMeta}>
                {report.fileCount} files scanned in {report.durationMs}ms
              </p>
              <button
                className={styles.downloadButton}
                type="button"
                onClick={() => downloadReport(report)}
              >
                Download HTML report
              </button>
            </div>
            <div
              className={`${styles.scoreDial} ${styles[scoreTone]}`}
              aria-label="Launch score"
            >
              <span>{report.score}</span>
              <small>score</small>
            </div>
            <div className={styles.scanDetails}>
              <div>
                <span>Scanned</span>
                <strong>{formatBytes(report.scannedBytes)}</strong>
              </div>
              <div>
                <span>Skipped</span>
                <strong>{report.skippedFileCount}</strong>
              </div>
              <div>
                <span>Checked at</span>
                <strong>{formatScanTime(report.scannedAt)}</strong>
              </div>
            </div>
          </div>

          <div className={styles.metricsGrid}>
            {severityOrder.map((severity) => (
              <div className={styles.metric} key={severity}>
                <span className={`${styles.dot} ${styles[severity]}`} />
                <span className={styles.metricValue}>
                  {report.summary[severity]}
                </span>
                <span className={styles.metricLabel}>{severityLabels[severity]}</span>
              </div>
            ))}
          </div>

          {groupedFindings
            ? severityOrder.map((severity) =>
                groupedFindings[severity].length > 0 ? (
                  <section
                    className={styles.findingGroup}
                    data-severity={severity}
                    key={severity}
                  >
                    <div className={styles.groupHeader}>
                      <h3>{severityLabels[severity]}</h3>
                      <span>{groupedFindings[severity].length}</span>
                    </div>
                    <div className={styles.findingsList}>
                      {groupedFindings[severity].map((finding) => (
                        <article
                          className={styles.finding}
                          data-severity={finding.severity}
                          key={finding.id}
                        >
                          <div className={styles.findingTop}>
                            <span
                              className={`${styles.badge} ${styles[finding.severity]}`}
                            >
                              {severityLabels[finding.severity]}
                            </span>
                            <span className={styles.category}>{finding.category}</span>
                          </div>
                          <h4>{finding.title}</h4>
                          {finding.file ? (
                            <p className={styles.fileRef}>
                              {finding.file}
                              {finding.line ? `:${finding.line}` : ""}
                            </p>
                          ) : null}
                          {finding.evidence ? (
                            <pre className={styles.evidence}>{finding.evidence}</pre>
                          ) : null}
                          <p>{finding.impact}</p>
                          <button
                            className={styles.copyButton}
                            type="button"
                            onClick={() => copyFixPrompt(finding)}
                          >
                            {copyStatus?.id === finding.id
                              ? copyStatus.status === "copied"
                                ? "Copied"
                                : "Copy failed"
                              : "Copy fix prompt"}
                          </button>
                        </article>
                      ))}
                    </div>
                  </section>
                ) : null,
              )
            : null}
        </section>
      ) : null}

      <section id="workflow" className={styles.workflow}>
        <div>
          <p className={styles.eyebrow}>How it becomes the real product</p>
          <h2>
            From <em>repo</em> to launch report.
          </h2>
        </div>
        <div className={styles.workflowGrid}>
          {workflowItems.map((item) => (
            <article className={styles.workflowItem} key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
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

function formatScanTime(isoDate: string) {
  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(isoDate));
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.append(textarea);
    textarea.select();

    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      textarea.remove();
    }
  }
}
