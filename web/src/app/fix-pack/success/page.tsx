import type { Metadata } from "next";
import Link from "next/link";

import styles from "../../page.module.css";

export const metadata: Metadata = {
  title: "Fix Pack Purchased | LaunchGuard",
  description: "Next steps after buying the LaunchGuard Fix Pack.",
};

const deliveryEmail =
  (
    process.env.FIX_PACK_DELIVERY_EMAIL ||
    process.env.NEXT_PUBLIC_FIX_PACK_DELIVERY_EMAIL ||
    ""
  ).trim();

export default function FixPackSuccessPage() {
  const mailtoHref = deliveryEmail
    ? `mailto:${deliveryEmail}?subject=${encodeURIComponent(
        "LaunchGuard Fix Pack delivery details",
      )}`
    : "";

  return (
    <main className={`${styles.shell} ${styles.successPage}`}>
      <section className={styles.successHero}>
        <p className={styles.eyebrow}>Fix Pack checkout</p>
        <h1>Payment received. Now send the repo details.</h1>
        <p>
          Reply with the public repo URL or downloaded scan report, your stack,
          and the thing you are most worried about before launch. The Fix Pack is
          delivered as a private interactive HTML report within 48 hours.
        </p>
        <div className={styles.successActions}>
          {deliveryEmail ? (
            <a className={styles.primaryLink} href={mailtoHref}>
              Send repo details
            </a>
          ) : null}
          <Link className={styles.secondaryLink} href="/fix-pack/sample-report">
            View sample report
          </Link>
          <Link className={styles.secondaryLink} href="/">
            Back to scanner
          </Link>
        </div>
      </section>

      <section className={styles.successGrid}>
        <article>
          <h2>What to send</h2>
          <ul>
            <li>Public GitHub repo URL or downloaded LaunchGuard HTML report</li>
            <li>Your stack: auth, database, payments, AI provider, deployment</li>
            <li>Any private risk you want checked manually before shipping</li>
          </ul>
        </article>
        <article>
          <h2>What you get</h2>
          <ul>
            <li>A private browser-openable HTML Fix Pack report</li>
            <li>Top launch risks ranked by what to fix first</li>
            <li>Agent-ready prompts tailored to the repo and stack</li>
            <li>Verification steps for auth, payments, AI cost, and data access</li>
          </ul>
        </article>
        <article>
          <h2>Payment note</h2>
          <p>
            Checkout availability, card approval, currency conversion, taxes,
            and bank fees are handled by the payment provider and can vary by
            buyer country.
          </p>
        </article>
      </section>

      <section className={styles.terms}>
        <div>
          <p className={styles.eyebrow}>Terms</p>
          <h2>30-day refund guarantee. Still not a full audit.</h2>
        </div>
        <div className={styles.termsGrid}>
          <article>
            <h3>Guarantee</h3>
            <p>
              Ask for a refund within 30 days if the Fix Pack does not give you
              at least one useful fix, prompt, or launch risk insight.
            </p>
          </article>
          <article>
            <h3>Scope</h3>
            <p>
              LaunchGuard is a practical pre-launch review. It can miss issues
              and does not replace a professional security audit.
            </p>
          </article>
          <article>
            <h3>Verification</h3>
            <p>
              You are responsible for testing fixes in your own app, database,
              payment provider, and deployment environment.
            </p>
          </article>
        </div>
      </section>
    </main>
  );
}
