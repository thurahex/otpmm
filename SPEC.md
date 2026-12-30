```
You are a senior full-stack software engineer, SaaS architect,
UI/UX designer, and database engineer.

Build a production-ready, professional, customizable SMS service
management and reseller platform called "otpmm" for Myanmar.

The platform must be extremely fast, mobile-first, modern,
minimalist, scalable, secure, and easy to manage.

Build a real working application with a complete backend,
database, authentication, administration system, payment
management, and provider integration architecture.

Do not create only a frontend demonstration.

==================================================
1. PROJECT OVERVIEW
==================================================

Default brand: otpmm
Default currency: MMK
Default language: Myanmar
Secondary language: English
Default timezone: Asia/Yangon

The business provides authorized temporary SMS receiving
services through approved third-party suppliers.

Customers can manage their accounts, deposit funds,
browse available services, purchase permitted services,
view their orders, and receive customer support.

Administrators must be able to manage the entire business
without modifying source code.

Design the platform as a fully customizable white-label SaaS.

Only integrate providers that authorize commercial resale.
Enforce applicable provider policies and prohibit fraudulent
verification, impersonation, account takeover, and abuse.

==================================================
2. TECHNOLOGY STACK
==================================================

Use current stable and compatible versions.

Frontend:
- Next.js App Router
- TypeScript strict mode
- Tailwind CSS
- shadcn/ui
- Lucide React
- Motion for subtle animations
- Recharts
- React Hook Form
- Zod
- TanStack Query when appropriate

Backend:
- Next.js Route Handlers
- Server Actions where appropriate
- REST API architecture
- Modular service architecture
- Background job support
- Webhook support

Database:
- Neon PostgreSQL
- Prisma ORM
- Connection pooling
- Database migrations

Authentication:
- Auth.js
- Google OAuth
- Email and password
- Argon2id password hashing
- Email verification
- Password reset
- Two-factor authentication
- Secure session management

Infrastructure:
- Vercel deployment
- Cloudflare R2 for uploaded files
- Upstash Redis for caching and rate limiting
- Resend for transactional emails
- Docker support for VPS deployment

Keep infrastructure requirements affordable.

Avoid unnecessary dependencies and expensive services.

==================================================
3. DESIGN SYSTEM
==================================================

Create a premium SaaS interface inspired by the visual
quality of Stripe, Linear, Vercel, and modern fintech apps.

The design must feel trustworthy, lightweight, polished,
and professionally designed.

Avoid:
- Excessive gradients
- Oversized headings
- Excessively rounded cards
- Large empty banners
- Too many nested cards
- Cluttered dashboards
- Excessive borders
- Heavy shadows
- Unnecessary animations
- Horizontal scrolling on mobile
- Multiple visible scrollbars
- Oversized icons
- Excessive use of emojis
- Generic AI-generated landing page appearance

Default light theme:

Background: #F8FAFC
Surface: #FFFFFF
Primary: #2563EB
Primary hover: #1D4ED8
Text primary: #0F172A
Text secondary: #64748B
Border: #E2E8F0
Success: #16A34A
Warning: #D97706
Danger: #DC2626

Default dark theme:

Background: #09090B
Surface: #111113
Secondary surface: #18181B
Primary: #3B82F6
Text primary: #FAFAFA
Text secondary: #A1A1AA
Border: #27272A

Use CSS variables for every design token.

Support:
- Light mode
- Dark mode
- System preference
- Admin-customizable brand colors
- Custom border radius
- Custom typography
- Custom logo
- Custom favicon

Layout specifications:

- Desktop sidebar width: 240px
- Collapsed sidebar width: 68px
- Header height: 64px
- Maximum content width: 1440px
- Desktop page padding: 24–32px
- Mobile page padding: 16px
- Card padding: 16–24px
- Card radius: 10–14px
- Input height: 44px
- Minimum touch target: 44px
- Consistent 4px spacing scale

Use subtle transitions between 150ms and 220ms.

==================================================
4. TYPOGRAPHY AND MYANMAR LANGUAGE
==================================================

English font:
- Inter or Geist Sans

Myanmar font:
- Noto Sans Myanmar
- Myanmar Text as fallback

Use optimized self-hosted fonts where possible.

Typography must be carefully adjusted for Myanmar Unicode.

Desktop:
- Page heading: 24–28px
- Section heading: 18–20px
- Body: 14–16px
- Secondary text: 13–14px

Mobile:
- Page heading: 20–24px
- Section heading: 16–18px
- Body: 14–16px
- Secondary text: 13–14px

Myanmar text:
- Line height: 1.8–2
- Normal letter spacing
- Avoid excessive bold text
- Prevent clipping of Myanmar characters
- Avoid uppercase transformations
- Maintain sufficient vertical padding

Use natural, human-friendly Myanmar translations.

Examples:

Dashboard — ပင်မစာမျက်နှာ
Wallet — လက်ကျန်ငွေ
Deposit — ငွေဖြည့်ရန်
Orders — အော်ဒါများ
Transactions — ငွေစာရင်း
Support — အကူအညီ
Settings — ဆက်တင်များ
Sign in — အကောင့်ဝင်ရန်
Sign out — အကောင့်မှထွက်ရန်

Every customer-facing page must support both languages.

Store language preference across sessions.

==================================================
5. PUBLIC WEBSITE
==================================================

Create the following pages:

- Home
- Services
- Pricing
- How it works
- FAQ
- About
- Contact
- Service status
- Terms of service
- Privacy policy
- Refund policy
- Acceptable use policy
- Sign in
- Register

Homepage structure:

1. Minimal navigation header
2. Compact hero section
3. Main service search
4. Featured authorized services
5. How it works
6. Supported payment methods
7. Frequently asked questions
8. Customer support CTA
9. Professional footer

Keep the homepage compact and conversion-focused.

Do not display fabricated statistics, fake testimonials,
fake customer numbers, or fake provider partnerships.

All homepage sections must be editable from the admin panel.

==================================================
6. CUSTOMER DASHBOARD
==================================================

Desktop navigation:

- Overview
- Services
- My Orders
- Wallet
- Deposit
- Transactions
- Notifications
- Support
- Settings

Dashboard overview:

- Available balance
- Total spending
- Completed orders
- Pending orders
- Recent transactions
- Recent orders
- Quick actions
- Announcements
- System status

Display monetary values clearly:

12,500 MMK

Provide:
- Balance visibility toggle
- Quick deposit button
- Notification indicator
- Language selector
- Theme switcher
- User profile menu

Avoid unnecessary charts on the customer dashboard.

==================================================
7. MOBILE EXPERIENCE
==================================================

Mobile is the primary target.

The application must feel like a native mobile app.

Use a fixed bottom navigation:

- Home
- Services
- Orders
- Wallet
- Account

Requirements:

- Safe-area support
- Sticky compact header
- Responsive bottom sheets
- Mobile-friendly search
- Large touch targets
- Proper keyboard handling
- No horizontal overflow
- No overlapping buttons
- No nested scrolling problems
- No unnecessary desktop tables on mobile
- Convert tables into structured mobile cards
- Skeleton loading states
- Offline and connection error states
- Pull-to-refresh where appropriate

Test at:

320px
360px
375px
390px
412px
430px
768px
1024px
1440px
1920px

Ensure excellent usability on low-cost Android phones
and slow mobile internet connections.

==================================================
8. SERVICE CATALOG
==================================================

Create a professional service catalog.

Features:

- Search
- Category filtering
- Country filtering
- Price filtering
- Favorites
- Recently viewed services
- Availability indicators
- Service descriptions
- Service restrictions
- Refund eligibility
- Estimated availability
- Clear MMK pricing

Services must be configurable from the admin dashboard.

Only display approved and active services.

Show clear service conditions before purchase.

Do not expose supplier credentials, internal costs,
supplier balances, or private configuration to customers.

==================================================
9. ORDER MANAGEMENT
==================================================

Create a complete order management system for approved
services and authorized customer use.

Order information:

- Unique order ID
- Customer ID
- Service
- Country
- Purchase price
- Payment status
- Order status
- Creation time
- Expiration time
- Completion time
- Refund eligibility
- Support reference

Supported statuses:

- Pending
- Processing
- Active
- Completed
- Expired
- Cancelled
- Refunded
- Failed
- Under review

Requirements:

- Server-controlled order lifecycle
- Idempotent order creation
- Duplicate charge prevention
- Authorized customer access only
- Accurate expiration handling
- Clear failure messages
- Automatic reconciliation
- Transaction-safe refunds
- Order history
- Search and filters

Sensitive SMS content must only be available to the
authorized customer for the permitted order duration.

Never store sensitive message content in analytics,
application logs, emails, or administrative exports.

==================================================
10. PROVIDER MANAGEMENT
==================================================

Build a modular provider management system.

Planned providers:

- PingOTP
- 5SIM
- VMOS Cloud

Create a provider abstraction layer so additional
approved providers can be integrated later.

Provider configuration:

- Provider name
- Display name
- Provider logo
- API documentation URL
- Encrypted credentials
- Connection status
- Account balance
- Supported currency
- Service availability
- Maintenance status
- Last synchronization time
- Error statistics
- Commercial authorization status
- Enabled or disabled status

Admin capabilities:

- Add provider
- Edit provider
- Disable provider
- Test approved API connectivity
- Synchronize approved service catalogs
- View supplier expenses
- Configure low-balance notifications
- Monitor provider health
- Review integration errors

Use official provider documentation only.

Never invent API endpoints or response formats.

Keep unverified integrations disabled.

VMOS one-time SMS integration must remain disabled
until its official API access is confirmed.

Create a realistic mock provider for local development
and automated testing.

Do not make real purchases during development or tests.

Do not expose provider API keys to the browser.

==================================================
11. WALLET AND FINANCIAL SYSTEM
==================================================

Build a reliable financial ledger.

Features:

- Available balance
- Reserved balance
- Pending deposits
- Completed deposits
- Purchase deductions
- Refunds
- Promotional credits
- Administrative adjustments
- Full transaction history

Financial requirements:

- Use integer MMK amounts
- Use precise database decimals for foreign currency
- Never use floating-point arithmetic for money
- Use immutable double-entry ledger records
- Atomic database transactions
- Unique transaction references
- Idempotency keys
- Concurrent purchase protection
- Prevent negative balances
- Prevent duplicate refunds
- Balance reconciliation
- Complete financial audit history

Every balance adjustment must include:

- Reference ID
- Previous balance
- Adjustment amount
- Updated balance
- Reason
- Actor
- Timestamp

No administrator may directly overwrite balances.

All adjustments must create auditable ledger entries.

==================================================
12. MYANMAR PAYMENT SYSTEM
==================================================

Support configurable payment methods:

- KBZPay
- WavePay
- AYA Pay
- Bank transfer
- Approved payment gateway integrations

Manual payment workflow:

1. Customer selects payment method.
2. Customer enters deposit amount.
3. Display merchant payment information.
4. Display merchant QR code when configured.
5. Customer submits transaction reference.
6. Customer uploads payment evidence.
7. Administrator reviews the payment.
8. Administrator verifies settlement independently.
9. Approved payment credits the customer wallet.
10. Customer receives confirmation.

Payment statuses:

- Pending
- Reviewing
- Approved
- Rejected
- Expired
- Reversed

Payment security:

- Duplicate payment reference detection
- Private receipt storage
- Secure signed file access
- File type and size validation
- Admin approval history
- Rejection reasons
- Verified payment gateway callbacks
- Webhook signature verification
- Duplicate webhook prevention

Never automatically approve payments based only
on uploaded screenshots.

Admin payment configuration:

- Payment method name
- Merchant account name
- Merchant account number
- QR code
- Payment instructions
- Minimum deposit
- Maximum deposit
- Processing fee
- Daily limit
- Enabled status
- Display priority

Keep live payment processing disabled until merchant
approval and applicable requirements are confirmed.

==================================================
13. PRICING AND PROFIT MANAGEMENT
==================================================

Build a flexible pricing engine.

Admin pricing controls:

- Default exchange rate
- Manual USD to MMK rate
- Percentage markup
- Fixed MMK markup
- Minimum profit
- Minimum selling price
- Service-specific pricing
- Country-specific pricing
- Customer tier pricing
- Promotional pricing
- Custom rounding rules
- Bulk price updates

Pricing example:

Supplier cost: $0.05
Exchange rate: 4,500 MMK
Base cost: 225 MMK
Markup: 50%
Calculated price: 337.5 MMK
Rounded selling price: 350 MMK

Support rounding to:

- 1 MMK
- 10 MMK
- 50 MMK
- 100 MMK

Include a live pricing calculator in the admin panel.

Show:

- Supplier cost
- Exchange rate
- Selling price
- Estimated gross profit
- Gross margin
- Payment processing cost
- Estimated net contribution

Save the complete pricing snapshot with each order.

Existing completed orders must never change when
exchange rates or pricing rules are updated.

==================================================
14. PROFESSIONAL ADMIN PANEL
==================================================

Create a powerful, clean, independent admin dashboard.

Route: /admin

Use a collapsible sidebar with grouped navigation.

OVERVIEW
- Dashboard
- Analytics
- Live activity
- System health

BUSINESS
- Orders
- Customers
- Services
- Countries
- Categories
- Providers
- Pricing rules

FINANCE
- Deposits
- Transactions
- Wallet adjustments
- Refunds
- Payment methods
- Exchange rates
- Revenue reports
- Expenses
- Reconciliation

MARKETING
- Promotions
- Coupons
- Announcements
- Notifications
- Referral settings

CUSTOMER SUPPORT
- Tickets
- Conversations
- Support categories
- Saved replies
- FAQ management

CONTENT MANAGEMENT
- Homepage
- Navigation
- Footer
- Static pages
- Blog
- Media library
- Translation management
- SEO settings

CUSTOMIZATION
- Branding
- Themes
- Typography
- Layout
- Email templates

SYSTEM
- General settings
- Admin users
- Roles and permissions
- Security
- Audit logs
- API configuration
- Background jobs
- Maintenance mode
- Data retention
- Backup management

Every navigation item must open a functioning page.

==================================================
15. ADMIN DASHBOARD ANALYTICS
==================================================

Display accurate database-driven statistics.

KPI cards:

- Today's revenue
- Today's gross profit
- Total customers
- New registrations
- Completed orders
- Failed orders
- Pending deposits
- Refund amount
- Customer wallet liabilities
- Supplier balances

Charts:

- Revenue and profit
- Daily orders
- Customer growth
- Deposit trends
- Refund trends
- Provider reliability
- Popular approved services
- Payment method distribution

Date filters:

- Today
- Yesterday
- Last 7 days
- Last 30 days
- This month
- Last month
- This year
- Custom date range

Provide:

- Period comparison
- CSV export
- Filtered reports
- Responsive charts
- Accurate tooltips
- Empty states

Distinguish wallet deposits from earned revenue.

Do not count customer deposits as business profit.

==================================================
16. CUSTOMER MANAGEMENT
==================================================

Admin customer table:

- Customer ID
- Name
- Email
- Registration date
- Available balance
- Total spending
- Total deposits
- Total orders
- Account status
- Last active time

Features:

- Search
- Advanced filters
- Server-side pagination
- Sortable columns
- Customer details
- Transaction history
- Order history
- Support tickets
- Internal notes
- Account suspension
- Account restoration
- Session revocation
- Customer tier management
- Audited balance adjustments
- Account deletion requests
- Risk review

Customer statuses:

- Active
- Unverified
- Restricted
- Suspended
- Banned
- Under review

Do not allow administrators to view customer passwords,
authentication secrets, or private verification codes.

==================================================
17. ADMIN ROLES AND PERMISSIONS
==================================================

Implement granular role-based access control.

Default roles:

1. Super Admin
2. Administrator
3. Finance Manager
4. Customer Support
5. Content Manager
6. Analyst
7. Auditor

Allow custom roles.

Permission examples:

- customers.read
- customers.update
- customers.suspend
- orders.read
- orders.manage
- deposits.review
- deposits.approve
- refunds.approve
- wallet.adjust
- providers.manage
- pricing.manage
- reports.read
- reports.export
- settings.manage
- roles.manage
- audit.read

Enforce permissions on the server.

Never rely only on hidden frontend buttons.

Require additional confirmation for high-impact changes.

Require reauthentication for sensitive financial actions.

Support configurable dual approval for large adjustments.

==================================================
18. WHITE-LABEL CUSTOMIZATION
==================================================

Administrators must be able to customize the website
without editing source code.

Brand settings:

- Website name
- Business name
- Logo
- Dark logo
- Favicon
- Default language
- Currency
- Timezone
- Contact email
- Telegram contact
- Facebook page
- Messenger link
- Support hours
- Social links

Appearance settings:

- Primary color
- Secondary color
- Background color
- Sidebar color
- Button style
- Border radius
- Font family
- Font size
- Card density
- Header layout
- Footer layout
- Dark mode
- Homepage section visibility

Include a live preview.

Provide:

- Save draft
- Publish changes
- Reset to default
- Theme presets
- Configuration history
- Restore previous configuration

Validate color contrast and prevent unreadable themes.

==================================================
19. CONTENT MANAGEMENT SYSTEM
==================================================

Build a lightweight CMS.

Admin can manage:

- Homepage hero
- Banners
- Announcement bars
- Featured services
- FAQ
- About page
- Contact page
- Terms and policies
- Help articles
- Blog posts
- Navigation menus
- Footer links

Support:

- Rich-text editing
- Myanmar and English content
- Image uploads
- Drafts
- Scheduled publishing
- SEO metadata
- Slug customization
- Content preview
- Revision history

Sanitize rich-text content before rendering.

==================================================
20. SUPPORT AND NOTIFICATIONS
==================================================

Customer support system:

- Create support ticket
- Order-related tickets
- Payment-related tickets
- Attachments
- Conversation history
- Ticket assignment
- Priorities
- Internal admin notes
- Saved replies
- Ticket status
- Customer satisfaction feedback

Notification channels:

- In-app notifications
- Email notifications
- Optional Telegram admin alerts

Admin notification events:

- New deposit request
- New support ticket
- Low supplier balance
- Payment failure
- Provider outage
- Suspicious activity
- Background job failure
- Financial reconciliation mismatch

Never include sensitive verification messages or
credentials in notifications.

==================================================
21. DATABASE ARCHITECTURE
==================================================

Design a normalized Prisma schema including:

- User
- Account
- Session
- VerificationToken
- UserProfile
- Role
- Permission
- RolePermission
- UserRole
- Wallet
- LedgerAccount
- LedgerTransaction
- LedgerEntry
- Deposit
- PaymentMethod
- PaymentEvent
- Refund
- Order
- OrderEvent
- Service
- ServiceCategory
- Country
- Provider
- ProviderService
- ProviderHealth
- PricingRule
- PriceSnapshot
- ExchangeRate
- Coupon
- CouponRedemption
- Announcement
- Notification
- SupportTicket
- SupportMessage
- AdminNote
- AuditLog
- SystemSetting
- ThemeSetting
- ContentPage
- ContentRevision
- Translation
- MediaAsset
- WebhookEvent
- BackgroundJob
- SecurityEvent

Requirements:

- Appropriate unique constraints
- Foreign keys
- Database indexes
- Pagination-friendly queries
- UTC timestamps
- Soft deletion where appropriate
- Transaction consistency
- Immutable financial records
- Data retention policies
- Safe migration strategy

Provide a development seed script.

Never create hardcoded production admin credentials.

==================================================
22. SECURITY AND PRIVACY
==================================================

Implement production-grade security.

- Secure HTTP-only cookies
- CSRF protection
- XSS prevention
- Input validation
- SQL injection prevention
- Server-side authorization
- API rate limiting
- Login attempt limits
- Session expiration
- Session revocation
- Mandatory admin 2FA
- Secure password reset
- Encrypted provider credentials
- Secrets stored outside source code
- Content Security Policy
- Secure file uploads
- Signed webhook verification
- Idempotency protection
- Sensitive log redaction
- Audit logging
- Dependency scanning
- Abuse reporting
- Restricted service policies

Ensure customers cannot access another customer's
orders, funds, private information, or support tickets.

Create configurable financial and account risk controls.

Prohibit unauthorized account access, fraudulent
registrations, identity verification evasion, and spam.

Implement a privacy-first data retention policy.

==================================================
23. PERFORMANCE OPTIMIZATION
==================================================

Target excellent performance on Myanmar mobile networks.

Requirements:

- Server Components by default
- Minimal client-side JavaScript
- Route-level code splitting
- Lazy loading
- Optimized images
- Optimized Myanmar fonts
- Database connection pooling
- Indexed queries
- Server-side pagination
- Cached public catalog
- Debounced search
- Efficient background tasks
- Skeleton loading
- Request deduplication
- Avoid unnecessary polling
- Avoid unnecessary rerenders
- Never cache private financial information publicly

Performance targets:

- Lighthouse performance: 90+
- Accessibility: 95+
- Best practices: 95+
- SEO: 95+ for public pages
- LCP below 2.5 seconds
- CLS below 0.1
- INP below 200ms

Measure and report actual results.
Do not claim unverified scores.

==================================================
24. PROJECT FOLDER STRUCTURE
==================================================

Use a clean, modular structure.

src/
  app/
    (public)/
    (auth)/
    (dashboard)/
    admin/
    api/
  components/
    ui/
    common/
    layout/
    dashboard/
    admin/
    forms/
    charts/
  features/
    auth/
    users/
    wallet/
    payments/
    orders/
    services/
    providers/
    pricing/
    support/
    notifications/
    analytics/
    cms/
    settings/
  lib/
    database/
    auth/
    security/
    cache/
    storage/
    validations/
    utils/
  server/
    services/
    repositories/
    jobs/
    policies/
  hooks/
  types/
  i18n/
    en.json
    my.json
  styles/

prisma/
  schema.prisma
  migrations/
  seed.ts

public/
  fonts/
  images/

tests/
  unit/
  integration/
  e2e/

docs/

Keep business logic separate from UI components.

==================================================
25. TESTING REQUIREMENTS
==================================================

Use Vitest and Playwright.

Test:

- Registration
- Authentication
- Google sign-in
- Password reset
- Administrator permissions
- Customer data isolation
- Deposit approval
- Duplicate deposit prevention
- Wallet calculations
- Concurrent balance operations
- Refund processing
- Duplicate refund prevention
- Pricing calculations
- Provider mock integration
- Invalid webhook rejection
- Search and filtering
- Language switching
- Dark mode
- Mobile layouts
- Admin customization
- Theme persistence
- Financial reconciliation

Run:

- TypeScript checks
- ESLint
- Unit tests
- Integration tests
- End-to-end tests
- Production build

Fix errors before declaring completion.

==================================================
26. DEVELOPMENT MODE
==================================================

Provide a fully functional demonstration environment.

Include:

- Mock provider
- Simulated orders
- Simulated payment approvals
- Sample services
- Sample customers
- Sample financial records
- Sample support tickets
- Sample analytics
- Configurable demonstration administrator

Clearly label all simulated data.

Development mode must never make actual purchases,
send real verification requests, or process real payments.

Ensure demonstration data cannot accidentally become
production data.

==================================================
27. DEPLOYMENT AND DOCUMENTATION
==================================================

Generate:

- README.md
- .env.example
- Dockerfile
- docker-compose.yml
- Database setup guide
- Neon setup guide
- Vercel deployment guide
- VPS deployment guide
- Google OAuth setup guide
- Admin setup guide
- Provider integration guide
- Payment configuration guide
- Backup and restoration guide
- Security checklist
- Production launch checklist
- API documentation

Environment variables should include:

DATABASE_URL=
DIRECT_URL=
AUTH_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
RESEND_API_KEY=
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
ENCRYPTION_KEY=
CRON_SECRET=
APP_URL=
APP_ENV=
DEMO_MODE=true

Never commit real credentials.

==================================================
28. IMPLEMENTATION PHASES
==================================================

Phase 1:
Project initialization, design system, database,
authentication, responsive layouts, and localization.

Phase 2:
Customer dashboard, catalog, orders, and wallet.

Phase 3:
Complete administration panel, roles, customer management,
financial ledger, payments, and refund management.

Phase 4:
Provider abstraction, approved integrations,
pricing engine, and background jobs.

Phase 5:
White-label customization, CMS, notifications,
support system, and analytics.

Phase 6:
Security review, automated testing, performance
optimization, mobile testing, and documentation.

Complete each phase with working code.

Maintain a PROGRESS.md file to track implementation.

Continue through the phases without repeatedly asking
for confirmation on routine implementation decisions.

If credentials or commercial authorization are missing,
continue implementing independent functionality using
mock services and document the remaining dependency.

==================================================
29. FINAL ACCEPTANCE REQUIREMENTS
==================================================

The finished application must have:

- Professional modern UI
- Fully responsive mobile experience
- Myanmar and English translations
- Functional authentication
- Working customer dashboard
- Complete admin management
- Working database
- Accurate financial ledger
- Payment review system
- Configurable pricing
- Provider management
- Order management
- Customer management
- Role-based permissions
- White-label customization
- Support system
- Real analytics from stored data
- Light and dark modes
- Working development environment
- Production build verification
- Complete documentation

No dead buttons.
No broken navigation.
No fake production integrations.
No hardcoded production statistics.
No exposed secrets.
No unfinished placeholder pages.
No unnecessary horizontal scrollbars.
No duplicate components.
No unhandled financial errors.

Prioritize maintainability, security, speed,
clean typography, and exceptional mobile usability.

Start implementing the project now.

First inspect the existing repository if available.
Preserve existing working functionality.
Create the implementation plan and then execute it.

Do not stop after creating the landing page.
Deliver the complete working application.
```
