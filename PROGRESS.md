# otpmm
Plan: local database and authentication → customer transactions → admin reviews → simulated provider → branding and tickets → tests and production build.
See SPEC.md for full acceptance criteria.

## Local milestone
- Phase 1 partial. Next.js, strict TS, CSS, SQLite, Argon2id, sessions, Myanmar and English, themes. Pending Prisma/Neon, Auth.js, Google, email verification, recovery, MFA, design system and complete localization.
- Phase 2 partial. Catalog, simulated purchases, history and wallet. No phone allocation or SMS delivery.
- Phase 3 partial. Admin/customer split, account suspension, manual test deposits, atomic ledger, refunds, recent audit. Pending granular roles, payment evidence, reconciliation, pagination and exports.
- Phase 4 partial. Editable fixed prices and simulated orders only. Provider adapters, policies, credentials, webhooks, retries and jobs outstanding.
- Phase 5 partial. Brand and notice editing, ticket threads and counts. Full CMS, notifications, attachments and reporting outstanding.
- Phase 6 partial. Production build passed. Node test passed for authorization, balance, duplicate operations, support and suspension. Local HTTP 200 for Myanmar sign-in and English dark customer/admin routes. Mobile visual checks, browser form tests, production hardening, deployment and external services remain unverified.

Hosted beta: Neon portal, Google and password sessions, saved items, test ledger, tickets, admin queue, S3-compatible receipts and public notices. See README for the remaining integration and verification work.
