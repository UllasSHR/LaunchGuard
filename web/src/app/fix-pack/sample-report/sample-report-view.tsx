"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import styles from "../../page.module.css";

type SectionKey =
  | "verdict"
  | "fixes"
  | "scanner"
  | "blind-spots"
  | "prompts"
  | "verify"
  | "terms";

const sections: { key: SectionKey; label: string }[] = [
  { key: "verdict", label: "Verdict" },
  { key: "fixes", label: "Top fixes" },
  { key: "scanner", label: "Scanner" },
  { key: "blind-spots", label: "Blind spots" },
  { key: "prompts", label: "Prompts" },
  { key: "verify", label: "Verify" },
  { key: "terms", label: "Terms" },
];

const scoreCards = [
  { label: "Critical", value: "2", tone: "danger" },
  { label: "Warnings", value: "3", tone: "warn" },
  { label: "Fix order", value: "7", tone: "info" },
  { label: "Ready after", value: "checks", tone: "ok" },
];

const riskAreas = [
  { label: "Payment entitlements", level: 92, tone: "danger" },
  { label: "Supabase row ownership", level: 78, tone: "warn" },
  { label: "AI cost controls", level: 64, tone: "warn" },
  { label: "Secret exposure", level: 24, tone: "ok" },
];

const topFixes = [
  {
    title: "Stop granting credits before payment proof",
    area: "Payments",
    tone: "danger",
    reason:
      "The route mutates user credits before the payment status is verified. A forged request could unlock paid usage.",
    prompt:
      "You are fixing a Next.js payment entitlement bug. Read app/api/checkout/route.ts and app/api/razorpay/webhook/route.ts. Move every credit/plan update behind a verified Razorpay payment or signed webhook check. Reject unsigned requests before any database write. Return the smallest patch and one regression test.",
  },
  {
    title: "Prove Supabase rows are user-owned",
    area: "Database",
    tone: "warn",
    reason:
      "The scanner sees Supabase usage, but static code cannot prove RLS policies prevent one user from reading another user's reports.",
    prompt:
      "Audit Supabase access for report ownership. List every table touched by report generation. For each table, confirm RLS is enabled and policies compare auth.uid() to the owner column. Add a failing test or SQL check that tries to read another user's row.",
  },
  {
    title: "Put a hard cap before paid AI calls",
    area: "AI cost",
    tone: "warn",
    reason:
      "The route checks auth but does not clearly cap input length, output tokens, or per-user frequency before provider calls.",
    prompt:
      "Add AI cost controls before provider calls. Enforce auth, per-user rate limit, max input length, and max output tokens before calling the model. Keep the patch minimal and add verification steps I can run locally.",
  },
];

const scannerFindings = [
  "Mutating API route has no obvious signed payment verification.",
  "AI endpoint has auth signal but no clear token cap.",
  "No client-side secret patterns detected in scanned files.",
];

const blindSpots = [
  "RLS policy correctness inside Supabase dashboard",
  "Whether Razorpay international payments are enabled on the live account",
  "Private environment variables configured on Vercel production",
  "Whether uploads or generated reports can leak between users",
];

const verificationSteps = [
  "Try a fake payment callback and confirm the app does not grant access.",
  "Create two test users and confirm each can only read their own reports.",
  "Send a huge prompt and confirm the route rejects or truncates before model call.",
  "Run one paid happy-path checkout and verify the report access/read-back flow.",
];

export function SampleFixPackReport() {
  const [activeKey, setActiveKey] = useState<SectionKey>("verdict");
  const [copiedPrompt, setCopiedPrompt] = useState<string | null>(null);
  const activeLabel = useMemo(
    () => sections.find((section) => section.key === activeKey)?.label ?? "Verdict",
    [activeKey],
  );

  async function copyPrompt(title: string, prompt: string) {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(title);
      window.setTimeout(() => setCopiedPrompt(null), 1400);
    } catch {
      setCopiedPrompt(null);
    }
  }

  return (
    <main className={`${styles.shell} ${styles.sampleReportPage}`}>
      <header className={styles.sampleReportTopbar}>
        <Link className={styles.brand} href="/">
          <span className={styles.brandMark} aria-hidden="true">LG</span>
          <span className={styles.brandName}>LaunchGuard</span>
        </Link>
        <div className={styles.sampleReportTopActions}>
          <Link href="/fix-pack/checkout">Buy Fix Pack</Link>
          <Link href="/">Run scan</Link>
        </div>
      </header>

      <section className={styles.sampleReportHero}>
        <div>
          <p className={styles.eyebrow}>Sample paid HTML report</p>
          <h1>
            Your repo, turned into a <em>fix plan.</em>
          </h1>
          <p>
            This is the kind of private interactive report a Fix Pack buyer gets:
            a verdict, prioritized risks, scanner evidence, blind spots, agent
            prompts, and verification steps.
          </p>
        </div>

        <aside className={styles.reportSnapshot} aria-label="Sample report snapshot">
          <span>github.com/example/ai-saas</span>
          <strong>Do not launch yet</strong>
          <p>Fix payment access and database ownership first.</p>
        </aside>
      </section>

      <section className={styles.sampleReportSummary} aria-label="Report summary">
        {scoreCards.map((card) => (
          <article data-tone={card.tone} key={card.label}>
            <span>{card.label}</span>
            <strong>{card.value}</strong>
          </article>
        ))}
      </section>

      <section className={styles.sampleReportLayout}>
        <nav className={styles.reportTabs} aria-label="Fix Pack report sections">
          {sections.map((section) => (
            <button
              className={activeKey === section.key ? styles.activeReportTab : ""}
              key={section.key}
              type="button"
              onClick={() => setActiveKey(section.key)}
            >
              {section.label}
            </button>
          ))}
        </nav>

        <article className={styles.reportPanel}>
          <div className={styles.reportPanelHeader}>
            <span>Section</span>
            <h2>{activeLabel}</h2>
          </div>
          {renderSection(activeKey, copiedPrompt, copyPrompt)}
        </article>
      </section>
    </main>
  );
}

function renderSection(
  activeKey: SectionKey,
  copiedPrompt: string | null,
  copyPrompt: (title: string, prompt: string) => Promise<void>,
) {
  if (activeKey === "verdict") {
    return (
      <div className={styles.verdictGrid}>
        <div className={styles.verdictCard}>
          <span>Launch decision</span>
          <strong>Ship after 3 fixes, not today.</strong>
          <p>
            The scanner found enough payment and AI-cost risk that the safest
            decision is to fix the top issues, then re-scan and manually verify.
          </p>
        </div>
        <div className={styles.riskRadar}>
          {riskAreas.map((risk) => (
            <div className={styles.radarRow} data-tone={risk.tone} key={risk.label}>
              <span>{risk.label}</span>
              <div>
                <i style={{ width: `${risk.level}%` }} />
              </div>
              <strong>{risk.level}%</strong>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeKey === "fixes") {
    return (
      <div className={styles.fixCards}>
        {topFixes.map((fix, index) => (
          <section className={styles.fixCard} data-tone={fix.tone} key={fix.title}>
            <span>Fix {index + 1} / {fix.area}</span>
            <h3>{fix.title}</h3>
            <p>{fix.reason}</p>
          </section>
        ))}
      </div>
    );
  }

  if (activeKey === "scanner") {
    return (
      <div className={styles.reportList}>
        {scannerFindings.map((finding) => (
          <p key={finding}>{finding}</p>
        ))}
      </div>
    );
  }

  if (activeKey === "blind-spots") {
    return (
      <div className={styles.reportList}>
        {blindSpots.map((spot) => (
          <p key={spot}>{spot}</p>
        ))}
      </div>
    );
  }

  if (activeKey === "prompts") {
    return (
      <div className={styles.promptGrid}>
        {topFixes.map((fix) => (
          <section className={styles.promptCard} key={fix.title}>
            <div>
              <span>{fix.area}</span>
              <h3>{fix.title}</h3>
            </div>
            <pre>{fix.prompt}</pre>
            <button type="button" onClick={() => copyPrompt(fix.title, fix.prompt)}>
              {copiedPrompt === fix.title ? "Copied" : "Copy prompt"}
            </button>
          </section>
        ))}
      </div>
    );
  }

  if (activeKey === "verify") {
    return (
      <div className={styles.verificationGrid}>
        {verificationSteps.map((step, index) => (
          <p key={step}>
            <span>{index + 1}</span>
            {step}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div className={styles.reportTerms}>
      <h3>30-day refund guarantee</h3>
      <p>
        If the Fix Pack does not give at least one useful fix, prompt, or launch
        risk insight, ask for a refund within 30 days.
      </p>
      <h3>Not a full security audit</h3>
      <p>
        Treat this as a practical pre-launch review. You still need to verify
        fixes in your own app, database, payment provider, and deployment.
      </p>
    </div>
  );
}
