# otpmm live portal

Next.js customer and admin portal for selling virtual numbers from 5SIM. Deploy the repository root on Vercel with a Neon database. The hosted workflow at `/portal` is the live application. The SQLite sandbox at `/` is local-only test data and never feeds production.

## What works

- Customer password and Google sign-in, saved services, wallet ledger, manual top-up requests with optional private receipt uploads, support tickets and notifications.
- Marketplace catalog with a service → country → operator flow, searchable selectors, operator cards, delivery-rate bars, live stock, MMK prices, Recommended / Best rate / Low price badges, and sorting. Mobile keeps typed service and country search lists while operators stay in the buy table.
- Orders workspace with **Active orders** and **Order History** views. Active cards show service, operator, price, countdown, live SMS code, copy buttons, a “Can’t receive SMS?” cancel flow and **Complete order**. History has pending / received / finished / timeout / canceled / banned / review / all tabs, number or order-ID search, service and date filters, page sizes, and pagination.
- Admin treasury summary shows approved deposit totals and total customer wallet balances in MMK, with a USDT equivalent at the admin-configured summary rate (or the USD rate from All prices when its currency is USD). It is display-only and does not add a customer USDT checkout.
- Live 5SIM purchasing. The server validates the customer's quote, reserves wallet funds atomically, buys a number through the official 5SIM API, and stores the assigned phone number and SMS messages with the order.
- Real-time order updates while an order is being prepared or waiting for SMS. The orders page polls every 2.5 seconds, shows the code as soon as it arrives, and stops polling once no active order remains.
- Cancel before an SMS arrives. The supplier is asked to cancel first; the customer's wallet is credited only after 5SIM confirms a cancel or timeout without SMS.
- Finish an order after the SMS arrives. The supplier order is completed and the order moves to `completed`.
- Admin supplier connection check, order/SMS inspection, live purchasing toggle, emergency pause, and a guarded release action for held funds when an ambiguous supplier call left no linked supplier order.
- Revenue reports use the actual supplier purchase price when it differs from the quoted price. The customer's sale price is fixed at checkout.

Manual top-up review, not automated payment collection, is still how wallet funds are added. Pending deposits remain in Admin > Deposits until a verified reference is approved.

## Configuration

Set these in Vercel Project Settings or `.env.local` for local development:

- `DATABASE_URL` — Neon pooled connection URL. The first portal request creates the isolated `otpmm` schema and runs additive order-column migrations. The database role needs CREATE privileges for initial setup. Existing legacy test finance records are archived once into `otpmm.test_archive_v1`; no SQLite test data is copied.
- `APP_URL` — public HTTPS origin, for example `https://otpmm.com`. Register `https://otpmm.com/api/auth/callback/google` in Google OAuth.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` — Google sign-in.
- `ADMIN_EMAIL` — one trusted Google email. Only a verified Google identity with this exact email is an administrator. Password accounts cannot become administrators.
- `FIVESIM_API_KEY` — the API token from the 5SIM account settings. **Required for live purchases.** It is read only on the server and is never sent to the browser. Use an account with sufficient supplier balance.
- `PING_API_KEY` — optional PingOTP catalog read key. PingOTP is catalog-only; live checkout currently supports 5SIM.
- `R2_ACCOUNT_ID`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` (or `R2_API_TOKEN`) — private Cloudflare R2 bucket for synthetic transfer receipts.
- `CRON_SECRET`, `AUTH_URL`, `AUTH_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `RESEND_API_KEY`, `ENCRYPTION_KEY` — reserved/optional in the current build; no scheduled job or email sender is required for checkout.

## First live setup

1. Fund the 5SIM account and put its API token in `FIVESIM_API_KEY`, then redeploy. Sign in at `/portal` with the Google account matching `ADMIN_EMAIL`.
2. Open `/admin?section=rates`. Confirm the guest price feed currency (`USD` or `RUB`), the MMK exchange rate, and the profit rule. All 5SIM sell prices come from this live feed plus the configured markup. The feed prefers in-stock operators with at least 30% measured delivery and takes the cheapest reliable one. Purchases target that operator explicitly.
3. Open `/admin?section=settings`. Enable **5SIM listings** and **Live number purchases**, leave the portal unpaused, and click **Check 5SIM connection**. Fix the key or account balance if the check fails.
4. Configure at least one manual top-up method in `/admin?section=payments`. Add wallet funds through a verified deposit, or use Customers > Record transaction for an adjustment.
5. Test a small order from `/portal`. Keep the Orders page open: the number appears first, then the SMS code appears automatically.

Default settings for a fresh database have live purchases enabled. The old test-portal `options.orders=false` value is ignored; use the new **Live number purchases** switch, the per-provider toggle or the emergency pause to control checkout. The emergency pause and the per-provider toggle always win.

## Order lifecycle

| State | Meaning |
| --- | --- |
| `buying` | Wallet funds are reserved and the 5SIM purchase is in flight. The customer cannot be charged twice. |
| `waiting` | 5SIM assigned a number. The portal polls its status for SMS. The customer may cancel before SMS. |
| `received` | At least one SMS is stored. The customer sees the code and can finish the order. |
| `completed` | The customer/supplier finished the order. The sale counts in reports. |
| `refunded` | The supplier confirmed cancel/timeout without SMS (or a definite purchase rejection), and the wallet was credited once. |
| `banned` | 5SIM reported the number as already used. Under 5SIM rules this is not refundable. Support can handle a dispute separately. |
| `review` | The supplier response was ambiguous. Funds stay held until an administrator checks 5SIM. This avoids refunding a purchase that actually succeeded. |

Automatic refunds happen only when 5SIM confirms `CANCELED` or `TIMEOUT` with no SMS, or when 5SIM definitely rejects a purchase before assigning a number. A delivered SMS is never auto-refunded. A `BANNED` order is not auto-refunded.

For a held `buying`/`review` order with no linked supplier order ID, an administrator can open the order in `/admin?section=order`, verify in the 5SIM dashboard that no number or order exists for the wallet charge, and use **Release held funds**. `buying` orders do not become releaseable until they are at least two minutes old, so an in-flight purchase cannot be released by mistake. The action requires the verification checkbox and writes an audit entry. Do not release funds while a 5SIM order is linked.

## 5SIM API used

The server adapter is in [fivesim.mjs](<lib/fivesim.mjs>). It follows the official documentation:

- `GET /v1/user/profile` — admin connection and balance check.
- `GET /v1/user/buy/activation/{country}/{operator}/{product}?maxPrice={quotedPrice}` — purchase the selected delivery-rated operator. `operator=any` with `maxPrice` remains the fallback when no operator is known.
- `GET /v1/user/check/{id}` — poll status and SMS.
- `GET /v1/user/cancel/{id}` — cancel before SMS.
- `GET /v1/user/finish/{id}` — complete after SMS.

Headers are `Authorization: Bearer <FIVESIM_API_KEY>` and `Accept: application/json`. Supplier responses are classified as definite rejection or ambiguous outcome; ambiguous purchase calls go to `review` instead of auto-refunding. SMS text is capped before storage. The guest price feed is public and cached in memory for 90 seconds per server instance.

Operator selection ignores offers below 30% measured delivery when a reliable offer exists, so the lowest headline price cannot route a purchase to an operator with a near-zero success rate. If all measured rates are below that threshold, the best measured rate wins; if rates are omitted, the cheapest in-stock offer is used.

The marketplace reads `/api/catalog` with `provider=standard` and one of `scope=services`, `scope=countries&product=…` or `scope=operators&id=<country>&product=…`. Prices are calculated per operator, and the checkout form carries the chosen operator. If a saved listing has no operator, the server uses the same delivery-rated default selection.

See the official docs at <https://5sim.net/docs>.

## Verification and tests

```bash
npm test
npm run build
```

`npm test` runs the unit tests in-process, including fake-transport tests for supplier URL construction, error classification, status-to-refund rules, quote conversion and privacy. They never call the authenticated supplier API and never spend money. A funded real 5SIM purchase must be checked separately after setting `FIVESIM_API_KEY` and configuring a live test deployment.

The existing test coverage does not replace a real Neon transaction test. Before opening to customers, verify on a preview deployment: one approved deposit, one successful purchase, one customer cancel, one SMS arrival, one timeout/refund, and the admin release path. Google OAuth and R2 permissions also need separate real-account checks.

## Security notes

- Never put `FIVESIM_API_KEY` or `DATABASE_URL` in `NEXT_PUBLIC_*` variables or client code.
- Live orders revalidate the current server quote at checkout and charge that fresh server price. The browser-submitted price is never trusted. If the wallet balance is insufficient for the current quote, checkout is rejected before any wallet debit.
- Each order request uses a UUID-backed unique request key and an atomic wallet debit, preventing duplicate purchases and duplicate refunds on retries.
- Sessions are opaque, hashed in the database, and expire after 24 hours. Password accounts are unverified and never administrators.
- Administrator Google login requires a TOTP authenticator code. The first admin sign-in after this feature deploys enters a forced setup screen; save the one-time recovery codes shown there. Sessions carry an MFA flag, so the admin flag is never granted from Google identity alone.
- Existing admin sessions created before MFA was enabled are treated as normal customer sessions. Sign out and sign in again to complete the authenticator challenge.
- Local customer accounts can change their own password from the Security tab. Administrator Google accounts may optionally set/change an email password there; password admin login still requires TOTP. A password change revokes all other sessions and issues a fresh session.
- Customer and admin order access is scoped by user id. The public order-update endpoint returns only a revision, not phone numbers or SMS content.
- The local SQLite sandbox and its simulated ledger are not connected to a supplier order adapter.

## Administrator 2FA and passwords

- Open `/portal?tab=security` while signed in to change a password or review security status. Administrators also get an **Account security** link from `/admin`.
- TOTP codes are six digits, rotate every 30 seconds, accept one adjacent step of clock drift, and cannot be replayed after a successful login.
- Setup shows a scannable QR code for Google Authenticator, a manual Base32 key, a direct `otpauth://` link and eight single-use recovery codes. Recovery codes are stored only as SHA-256 hashes after setup. Use the recovery-code form on `/mfa` if the authenticator is lost.
- MFA challenges expire after 10 minutes and are rate limited. Admin sessions expire after 24 hours.
