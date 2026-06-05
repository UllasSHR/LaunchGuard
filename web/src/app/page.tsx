"use client";

import { FormEvent, useMemo, useState } from "react";

import type { Finding, ScanReport, Severity } from "@/lib/scanner/types";

import styles from "./page.module.css";

const defaultProjectPath = "../fixtures/broken-next-app";
const severityOrder: Severity[] = ["critical", "warning", "pass", "info"];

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

  return (
    <main className={styles.shell}>
      <section className={styles.scanPanel}>
        <div className={styles.brandBlock}>
          <p className={styles.eyebrow}>LaunchGuard V1</p>
          <h1>Local launch-readiness scanner</h1>
        </div>

        <form className={styles.scanForm} onSubmit={runScan}>
          <label className={styles.pathLabel} htmlFor="projectPath">
            Project path
          </label>
          <div className={styles.pathRow}>
            <input
              id="projectPath"
              value={projectPath}
              onChange={(event) => setProjectPath(event.target.value)}
              spellCheck={false}
            />
            <button type="submit" disabled={scanState.status === "loading"}>
              {scanState.status === "loading" ? "Scanning" : "Scan"}
            </button>
          </div>
        </form>
      </section>

      {scanState.status === "error" ? (
        <section className={styles.errorPanel}>{scanState.message}</section>
      ) : null}

      {scanState.status === "success" ? (
        <section className={styles.report}>
          <div className={styles.reportHeader}>
            <div>
              <p className={styles.eyebrow}>Report</p>
              <h2>{scanState.report.score}/100 launch score</h2>
              <p className={styles.reportMeta}>
                {scanState.report.fileCount} files scanned in{" "}
                {scanState.report.durationMs}ms
              </p>
            </div>
            <div className={styles.scoreDial} aria-label="Launch score">
              {scanState.report.score}
            </div>
          </div>

          <div className={styles.metricsGrid}>
            {severityOrder.map((severity) => (
              <div className={styles.metric} key={severity}>
                <span className={`${styles.dot} ${styles[severity]}`} />
                <span className={styles.metricValue}>
                  {scanState.report.summary[severity]}
                </span>
                <span className={styles.metricLabel}>{severity}</span>
              </div>
            ))}
          </div>

          {groupedFindings
            ? severityOrder.map((severity) =>
                groupedFindings[severity].length > 0 ? (
                  <section className={styles.findingGroup} key={severity}>
                    <h3>{severity}</h3>
                    <div className={styles.findingsList}>
                      {groupedFindings[severity].map((finding) => (
                        <article className={styles.finding} key={finding.id}>
                          <div className={styles.findingTop}>
                            <span
                              className={`${styles.badge} ${styles[finding.severity]}`}
                            >
                              {finding.severity}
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
    </main>
  );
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
