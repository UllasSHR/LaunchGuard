import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import styles from "../../page.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Fix Pack Checkout | LaunchGuard",
  description: "Buy the LaunchGuard Fix Pack.",
  robots: {
    index: false,
    follow: false,
  },
};

const paymentUrl = getHttpUrl(
  process.env.FIX_PACK_PAYMENT_URL ||
    process.env.NEXT_PUBLIC_FIX_PACK_PAYMENT_URL ||
    "",
);
const deliveryEmail =
  process.env.FIX_PACK_DELIVERY_EMAIL ||
  process.env.NEXT_PUBLIC_FIX_PACK_DELIVERY_EMAIL ||
  "";

export default function FixPackCheckoutPage() {
  if (paymentUrl) {
    redirect(paymentUrl);
  }

  const mailtoHref = deliveryEmail
    ? `mailto:${deliveryEmail.trim()}?subject=${encodeURIComponent(
        "LaunchGuard Fix Pack request",
      )}&body=${encodeURIComponent(
        "I want the $9 LaunchGuard Launch Fix Pack.\n\nRepo / scan target:\nStack:\nMain launch worry:\n",
      )}`
    : "";

  return (
    <main className={`${styles.shell} ${styles.successPage}`}>
      <section className={styles.successHero}>
        <p className={styles.eyebrow}>Fix Pack checkout</p>
        <h1>Checkout is almost connected.</h1>
        <p>
          The paid Fix Pack button is wired to this checkout page, but the live
          Razorpay Payment Link has not been added to the deployment environment
          yet.
        </p>
        <div className={styles.successActions}>
          {mailtoHref ? (
            <a className={styles.primaryLink} href={mailtoHref}>
              Send Fix Pack request
            </a>
          ) : null}
          <Link className={styles.secondaryLink} href="/#pricing">
            Back to Fix Pack
          </Link>
          <Link className={styles.secondaryLink} href="/fix-pack/sample-report">
            View sample report
          </Link>
        </div>
      </section>

      <section className={styles.successGrid}>
        <article>
          <h2>Required env var</h2>
          <p>
            Add <code>FIX_PACK_PAYMENT_URL</code> in Vercel with your Razorpay
            Payment Link URL, then redeploy.
          </p>
        </article>
        <article>
          <h2>Razorpay redirect</h2>
          <p>
            In Razorpay, set the payment success redirect to{" "}
            <code>/fix-pack/success</code> on your live LaunchGuard domain.
          </p>
        </article>
        <article>
          <h2>Launch state</h2>
          <p>
            The app is safe to deploy now, but paid checkout is not live until
            Razorpay provides the final payment link.
          </p>
        </article>
      </section>
    </main>
  );
}

function getHttpUrl(rawValue: string) {
  const value = rawValue.trim();

  if (!value) {
    return "";
  }

  try {
    const url = new URL(value);

    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.toString();
    }
  } catch {
    return "";
  }

  return "";
}
