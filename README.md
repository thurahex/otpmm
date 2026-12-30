# otpmm

## Storage plan

Neon PostgreSQL is the selected production database for accounts, orders, wallet entries and receipt metadata. The local sandbox still uses SQLite. The public catalog has no wallet or receipt access.

Use a private Cloudflare R2 Standard bucket for receipt images. Keep public access off. Set R2_ACCOUNT_ID, R2_BUCKET_NAME and R2_API_TOKEN in .env.local using a server-only Cloudflare API token with bucket item read/write access. Never expose the token in client code. Use synthetic receipts in this sandbox.

Attach one JPEG, PNG or WebP file up to 800 KB and 12 megapixels to a pending deposit. The server re-encodes it as WebP. The 8 GB reservation limit applies to this database only. Check account-wide R2 usage and operations separately. If cleanup fails, reconcile receipts with ready=0 against the private bucket before removing reservations.

Local SMS reseller workflow sandbox. Use synthetic data only. No provider or payment requests leave the app.

## Run on Windows

Use Node 26.13.1 and npm 11. Dependencies are installed in this workspace. On a fresh checkout install dependencies with npm ci. The lockfile was prepared offline on Windows x64 and may need regeneration for other platforms.

    npm run dev -- --hostname 127.0.0.1

Open http://127.0.0.1:3000 and register with a test email and a password of at least 12 characters. Choose EN for English. To promote a registered local account, verify the email belongs to your test user and run from the project root

    node admin.mjs admin@example.test

Sign in again after promotion. Use another browser profile for the customer. Request 1000 test credits with a unique reference like TEST-0001. Approve in Admin. Buy a simulated service and check Orders and Wallet. Refund in Admin. Use Support to test threaded replies.

## Verify

    npm test
    npm run build
    npm start -- --hostname 127.0.0.1

SQLite initializes otpmm.sqlite in the working directory. Stop the app before copying the database for backup or restoration. Keep the file private. Amounts are integer MMK. Ledger credits and debits are recorded in the same transaction as status updates. Dates currently display in UTC.

## Scope

The app runs locally with Node SQLite, Argon2id, cookie sessions and Next server actions. No external secrets required. APP_URL controls secure cookie handling for HTTPS. Do not expose this sandbox publicly. Email ownership is unverified, local session controls are limited and all approvals create test credits. See PROGRESS.md for release gaps.

## Hosted catalog
Vercel root directory is catalog with framework Other. The read-only /api/catalog endpoint accepts provider=5sim with optional country id or provider=pingotp with optional service id. Configure PING_API_KEY in Vercel with catalog:read only and redeploy. No keys belong in the frontend. Stock is indicative and cached for five minutes. The separate root Next application remains local only.
