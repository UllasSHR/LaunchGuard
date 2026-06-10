# LaunchGuard Razorpay Setup

Use Razorpay Payment Links for the first $9 Fix Pack sales. This avoids a
checkout SDK, webhooks, login, and storage until the offer has demand.

## Dashboard Setup

1. Create or finish the Razorpay account/KYC.
2. Enable International Payments if you want buyers outside India to pay.
3. Create a Standard Payment Link for the LaunchGuard Launch Fix Pack.
4. Set the amount to `$9` if USD is enabled, or the INR equivalent if Razorpay
   only allows INR on the account.
5. Ask for customer email, repo URL or scan report, stack, and main launch worry.
6. If Razorpay shows a callback/redirect option, set it to:

```text
https://your-domain.com/fix-pack/success
```

## App Setup

Add these environment variables in Vercel:

```env
FIX_PACK_PAYMENT_URL=https://rzp.io/...
FIX_PACK_DELIVERY_EMAIL=you@example.com
```

Then redeploy the site. Paid-plan buttons send buyers through
`/fix-pack/checkout`, which redirects to Razorpay when
`FIX_PACK_PAYMENT_URL` is configured.

## Delivery Flow

1. Buyer pays through the Razorpay Payment Link.
2. Buyer lands on `/fix-pack/success` or receives the repo-details instruction.
3. Buyer sends repo URL, downloaded scanner report, stack, and main worry.
4. Deliver a private interactive HTML Fix Pack report within 48 hours.
5. Offer the 30-day refund guarantee if the report gives no useful fix or risk
   insight.

## References

- Razorpay Payment Links can be created from the Dashboard or API:
  https://razorpay.com/docs/payments/payment-links/create/
- Razorpay Payment Links support `callback_url` and `callback_method` in the API:
  https://razorpay.com/docs/api/payments/payment-links/create-standard/
- Razorpay International Payments docs:
  https://razorpay.com/docs/payments/payments/international-payments/
