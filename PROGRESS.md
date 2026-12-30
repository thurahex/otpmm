# otpmm

Plan: Neon portal and authentication → customer wallet and manual deposits → admin review → live 5SIM purchasing → real-time SMS → admin operations → tests and production build.

## Current milestone

- Hosted portal: Next.js App Router, Neon schema migrations, opaque hashed sessions, Google and password sign-in, Myanmar/English, themes. The local SQLite page remains a sandbox-only test tool.
- Customer flow: marketplace-style live 5SIM catalog (service → country → operator with rates, stock and price), atomic wallet reserve, real supplier purchase on the chosen delivery-rated operator, phone and SMS display, cancel and finish actions.
- Real-time updates: authenticated `/api/orders` polls active supplier orders and updates stored status/SMS; the portal refreshes when an order state changes.
- Orders workspace: Active orders cards with countdowns, copyable number and SMS, cancel/complete actions, plus Order History status tabs, search, service/date filters and pagination modeled on the 5SIM workflow.
- Refund accounting: wallet credit is posted once only after a supplier-confirmed cancel/timeout without SMS or a definite purchase rejection. Ambiguous outcomes stay in `review` for admin reconciliation.
- Admin: supplier connection/balance check, live purchase toggle, emergency pause, order/supplier inspection, SMS history, guarded held-funds release, manual deposit review, reports using actual supplier cost when available.
- Account security: mandatory TOTP 2FA and one-time recovery codes for administrator Google login, MFA-gated admin sessions, admin password set/change, customer password change with session revocation, and a Security tab.
- Admin treasury summary: approved deposits and total customer wallet balances in MMK and USDT equivalent, using a private admin-only USDT rate.
- Tests: `npm test` passes the local unit suite, including fake 5SIM transport tests and lifecycle/refund tests. `npm run build` passes.

## Still requires real deployment credentials

- No `FIVESIM_API_KEY` is present in this workspace, so a funded live purchase, real SMS delivery, supplier cancel/finish and timeout refund have not been exercised against the real supplier API here.
- Neon migrations and transactions, Google OAuth, R2 receipt storage and Vercel production deployment must be checked with the real project credentials.
- Payment collection remains manual deposit review; there is no automatic payment gateway.
- Scheduled background reconciliation/webhooks are not required for the page-open flow but would be the next hardening step for orders left while all customers are offline.
