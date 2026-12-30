# otpmm hosted portal

Deploy the repository root as Next.js on Vercel. The public homepage routes to /portal in production. Local developers can visit /portal with a separate Neon development branch. The SQLite sandbox remains available at / during local development only. Never import its test data into production.

## Configuration

- DATABASE_URL is the Neon pooled connection URL. The first sign-in page request creates the isolated otpmm schema and tables if absent. The database role needs CREATE privileges for initial setup. No existing SQLite data is copied. DATABASE_URL_UNPOOLED is reserved for future migration tooling.
- Set APP_URL to https://otpmm.com and configure the same host as the canonical domain. Register https://otpmm.com/api/auth/callback/google in Google OAuth with GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.
- Set ADMIN_EMAIL to a single trusted Google email. Only a verified Google identity can match. Password accounts are separate, unverified, and never administrators. Sessions are opaque, expire in 24 hours and are stored hashed. Password recovery is not enabled.
- For synthetic receipts, set R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY. Use a private R2 Standard bucket with bucket-scoped object read/write. R2_API_TOKEN is an alternative REST credential. Uploads are limited to 800 KB per file, 12 MP input and 10,000 receipt slots in the hosted database. Check for abandoned pending uploads and account-wide quotas separately.
- PING_API_KEY enables the PingOTP catalog with catalog:read access. 5SIM catalog access is public. Provider selection is read-only.

## Operating the beta

Use one sign-in method consistently. Submit a unique synthetic reference in Wallet and review it in Admin. Approved credits allow test orders. Refunds post a compensating credit. Prices are configurable test units only. No deposits, purchases, provider numbers or SMS messages are real. No environment flag can enable live transfers. Support replies appear in the portal. Never submit real receipts or credentials.

Run npm test and npm run build. Authentication tests use a mock database. Exercise real Neon transactions, Google OAuth and bucket permissions separately before any production use. Resend, Redis, scheduled jobs, live suppliers, and payment collection are pending. The privacy and terms pages are draft notices for the test portal.

## Dashboard
Visit /admin after signing in with the configured Google administrator. Pricing lets you add manual rows or override a provider pair. Enter original cost and either a fixed profit or a percentage of cost. Selling prices round to whole test credits. Provider cost is entered manually. The displayed profit is planned gross profit per order, not realized income. Settings controls registration, country, default price, visibility, and test operations. Customer adjustments require a reason. No real payments are collected.

## Bulk pricing and reporting
In Admin > All prices, verify the units of the guest price feed against your supplier account before selecting USD or RUB. Supply MMK per unit and a fixed MMK profit or a percentage of rounded cost. The server takes the lowest in-stock quote, rounds converted cost up to whole MMK, then adds profit. Individual 5SIM markups replace the global markup. A 90-second in-memory cache is used per server instance. When quotes or exchange configuration are missing, those listings cannot be ordered. SMS ordering is paused. Wallet amounts are MMK.

Reports use order creation time and current refund status. Gross profit excludes records without cost snapshots and does not deduct fees. Manual deposits require a verified transaction reference. Admin > Settings controls public transfer instructions. No payment gateway is connected. First database initialization archives legacy activity for deposits and orders and all prior ledger entries in otpmm.test_archive_v1. This is a one-time transaction.
