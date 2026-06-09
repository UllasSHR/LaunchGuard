"use client";

import { FormEvent, useMemo, useState } from "react";

import { buildHtmlReport, buildReportFileName } from "@/lib/report/htmlReport";
import type { Finding, ScanReport, Severity } from "@/lib/scanner/types";

import styles from "./page.module.css";

const defaultProjectPath = "";
const severityOrder: Severity[] = ["critical", "warning", "pass", "info"];
const paidPlanItems = [
  "Top 3 launch risks ranked by what to fix first",
  "What is real, what to ignore, and what needs a manual check",
  "Agent-ready prompts tailored to your repo and stack",
  "Verification steps for auth, payments, AI cost, and data access",
  "One re-scan/read-back after fixes",
];
const blindSpotItems = [
  "Supabase RLS and row ownership",
  "Payment entitlement logic",
  "Private repo environment setup",
  "File uploads and user data access",
];
const workflowItems = [
  {
    title: "Scan for free",
    text: "Paste a public GitHub repo and see the obvious AI-app launch risks LaunchGuard catches automatically.",
  },
  {
    title: "Check the blind spots",
    text: "See what the scanner could not prove automatically, even when the detected findings look clean.",
  },
  {
    title: "Get the Fix Pack",
    text: "Use the $9 Launch Fix Pack to rank risks, paste tailored prompts into your agent, and verify before launch.",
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

  async function copyFixReportRequest() {
    const targetLine = projectPath.trim()
      ? `Repo / scan target: ${projectPath.trim()}`
      : "Repo / scan target: [paste public repo URL or say you have a private scan report]";
    const message = `I want the $9 LaunchGuard Launch Fix Pack.\n\n${targetLine}\n\nPlease review the detected risks, call out blind spots the scanner cannot prove automatically, rank the top things to fix before launch, and send agent-ready prompts plus verification steps I can use in Codex/Claude/Cursor.`;
    const copied = await copyText(message);
    setCopyStatus({
      id: "fix-report-request",
      status: copied ? "copied" : "failed",
    });
    window.setTimeout(() => setCopyStatus(null), 1800);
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
          <span className={styles.brandMark} aria-hidden="true">LG</span>
          <span className={styles.brandName}>LaunchGuard</span>
        </div>
        <nav className={styles.navLinks} aria-label="Primary navigation">
          <a href="#scan">Scan</a>
          <a href="#report">Report</a>
          <a href="#pricing">Fix Pack</a>
        </nav>
        <span className={styles.localBadge}>Fix Pack</span>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>For AI-built apps before launch</p>
          <h1>
            Scan your AI app. <em>Fix what matters.</em>
          </h1>
          <p className={styles.heroText}>
            Run a free repo scan for obvious AI-app launch risks. If you want a
            launch decision, get the <em className={styles.textFlourish}>Fix Pack</em>:
            top risks, scanner blind spots, agent prompts, and verification steps.
          </p>

          <div className={styles.heroActions}>
            <a className={styles.primaryLink} href="#scan">
              Run free scan
            </a>
            <a className={styles.secondaryLink} href="#pricing">
              See Fix Pack
            </a>
          </div>
        </div>

        <div className={styles.visualStage} aria-label="LaunchGuard scan preview">
          <div className={styles.previewHeader}>
            <span>LaunchGuard scanner</span>
          </div>
          <div className={styles.previewCard}>
            <div className={styles.previewWarning}>
              <span aria-hidden="true">!</span>
              <div>
                <strong>Warning</strong>
                <p>Route changes user credits before guard checks.</p>
              </div>
            </div>
            <pre className={styles.codePreview}>
              <code>
                <span className={styles.tokenKeyword}>export async function</span>{" "}
                <span className={styles.tokenFunction}>POST</span>
                <span className={styles.tokenMuted}>(req: Request) {"{"}</span>
                {"\n  "}
                <span className={styles.tokenKeyword}>const</span>{" "}
                <span className={styles.tokenVar}>body</span>{" "}
                <span className={styles.tokenMuted}>= await req.json();</span>
                {"\n\n  "}
                <span className={styles.tokenKeyword}>await</span>{" "}
                <span className={styles.tokenFunction}>chargeCredits</span>
                <span className={styles.tokenMuted}>(body.userId);</span>
                {"\n  "}
                <span className={styles.tokenKeyword}>const</span>{" "}
                <span className={styles.tokenVar}>result</span>{" "}
                <span className={styles.tokenMuted}>= await </span>
                <span className={styles.tokenFunction}>runAgent</span>
                <span className={styles.tokenMuted}>(body.task);</span>
                {"\n\n  "}
                <span className={styles.tokenKeyword}>return</span>{" "}
                <span className={styles.tokenFunction}>Response.json</span>
                <span className={styles.tokenMuted}>({"{"} result {"}"});</span>
                {"\n"}
                <span className={styles.tokenMuted}>{"}"}</span>
              </code>
            </pre>
            <div className={styles.fixNote}>
              <span>Fix Pack</span>
              <p>Get the exact agent prompt, patch order, and verification steps.</p>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.scanDock}>
        <form id="scan" className={styles.commandPanel} onSubmit={runScan}>
          <div className={styles.commandHeader}>
            <span className={styles.liveDot} />
            <div>
              <p className={styles.commandTitle}>Free automated scan</p>
              <p className={styles.commandMeta}>
                Find obvious issues. See blind spots. Buy the Fix Pack only if useful.
              </p>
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
            Public GitHub repos work here. Private projects can run locally and use the
            paid Launch Fix Pack from the scan output.
          </p>
        </form>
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
              <button
                className={styles.fixReportButton}
                type="button"
                onClick={copyFixReportRequest}
              >
                {copyStatus?.id === "fix-report-request"
                  ? copyStatus.status === "copied"
                    ? "Request copied"
                    : "Copy failed"
                  : "Get $9 Fix Pack"}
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

          <section className={styles.scanUpsell}>
            <div>
              <p className={styles.eyebrow}>What happens after the scan?</p>
              <h3>Clean scan does not always mean safe to launch.</h3>
              <p>
                The free scan shows detected risks. The $9 Launch Fix Pack ranks
                what matters, explains what the scanner could not prove, and
                gives you agent prompts plus verification steps.
              </p>
            </div>
            <button
              className={styles.primaryDarkButton}
              type="button"
              onClick={copyFixReportRequest}
            >
              {copyStatus?.id === "fix-report-request"
                ? copyStatus.status === "copied"
                  ? "Request copied"
                  : "Copy failed"
                : "Copy $9 Fix Pack request"}
            </button>
          </section>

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
                              : "Copy starter prompt"}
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

      <section id="pricing" className={styles.pricing}>
        <div className={styles.pricingIntro}>
          <p className={styles.eyebrow}>Paid plan</p>
          <h2>
            The free scan finds signals. The{" "}
            <em>$9 Launch Fix Pack</em> tells you what to fix first.
          </h2>
          <p>
            Built with AI and not sure what the scanner means? Send the repo or
            local scan report. You get a short pre-launch plan that separates
            real risks, false alarms, and blind spots before you ship.
          </p>
        </div>

        <div className={styles.positioningGrid}>
          <article>
            <span>Free scan detects</span>
            <h3>Obvious launch-risk signals</h3>
            <p>
              Secrets, unprotected routes, Stripe webhook mistakes, uncapped AI
              calls, and Supabase service-role exposure.
            </p>
          </article>
          <article>
            <span>$9 Fix Pack reviews</span>
            <h3>Blind spots the scanner cannot prove</h3>
            <div className={styles.blindSpotList}>
              {blindSpotItems.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </article>
        </div>

        <div className={styles.offerGrid}>
          <article className={styles.freePlan}>
            <span className={styles.planLabel}>Free</span>
            <h3>Automated scan</h3>
            <p>Best when you want a quick first pass on a public GitHub repo.</p>
            <strong>$0</strong>
            <ul>
              <li>Public GitHub repo scan</li>
              <li>Risk categories and launch score</li>
              <li>Starter prompts for detected findings</li>
            </ul>
            <a href="#scan">Run free scan</a>
          </article>

          <article className={styles.paidPlan}>
            <span className={styles.planLabel}>Launch price</span>
            <h3>Launch Fix Pack</h3>
            <p>
              Best when you want the scan translated into a clear fix order,
              tailored agent prompts, and proof that the fixes worked.
            </p>
            <strong>$9</strong>
            <ul>
              {paidPlanItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <button type="button" onClick={copyFixReportRequest}>
              {copyStatus?.id === "fix-report-request"
                ? copyStatus.status === "copied"
                  ? "Request copied"
                  : "Copy failed"
                : "Copy $9 Fix Pack request"}
            </button>
          </article>
        </div>

        <div className={styles.objectionGrid}>
          <article>
            <h3>Private repo?</h3>
            <p>
              Run LaunchGuard locally or send the generated report. Your code
              does not need to become public for the paid Launch Fix Pack.
            </p>
          </article>
          <article>
            <h3>Clean scan?</h3>
            <p>
              Use the paid pack to review the launch risks static checks cannot
              prove, like RLS, entitlements, and private data access.
            </p>
          </article>
          <article>
            <h3>Need proof?</h3>
            <p>
              Use the verification steps to confirm fixes in auth, payments, AI
              cost, and private data access before you ship.
            </p>
          </article>
        </div>
      </section>

      <section id="workflow" className={styles.workflow}>
        <div>
          <p className={styles.eyebrow}>How it works</p>
          <h2>
            From <em>repo</em> to launch decision.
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

      <section className={styles.terms}>
        <div>
          <p className={styles.eyebrow}>Terms</p>
          <h2>Practical launch review. Not a full security audit.</h2>
        </div>
        <div className={styles.termsGrid}>
          <article>
            <h3>Scope</h3>
            <p>
              LaunchGuard uses heuristic checks and human-readable review notes.
              It can miss issues and does not replace a professional security audit.
            </p>
          </article>
          <article>
            <h3>Use</h3>
            <p>
              Treat every finding as a launch checklist item. Verify fixes in your
              own app, database, payment provider, and deployment environment.
            </p>
          </article>
          <article>
            <h3>Guarantee</h3>
            <p>
              The Fix Pack includes a 30-day refund guarantee if it does not give
              you at least one useful fix or launch risk insight.
            </p>
          </article>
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
