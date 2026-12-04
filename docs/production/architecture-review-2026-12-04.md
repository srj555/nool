# NOOL production architecture review

Date: 4 December 2026 (Asia/Dubai)

Reviewer role: principal architecture review performed by an independent AI engineering workstream. This is a design review, not an external architect certification, penetration test, or production readiness signoff.

> Historical design review: ADR-001 in `decisions.md` supersedes the preferred two-app topology below. The implemented first phase uses one Next.js app at `apps/web`; the remaining launch gates and limitations still apply.

## Disposition

**Proceed with the production foundation design, subject to the launch gates below. The currently inspected prototype is not a production commerce system.**

Use a small TypeScript workspace, two web entry points for shoppers and staff, shared server-only commerce modules, and one managed PostgreSQL system of record. Keep the first release limited to curated catalogue, customer account access, controlled staff administration, durable order requests, and human confirmation through NOOL's WhatsApp number. Avoid a separately deployed API service, microservices, marketplace settlements, and seller self-service in this release.

The earlier project target is **three boutiques and 50 physical units available in Dubai**, not necessarily 50 styles. Distinguish product styles, sellable size/colour variants, and physical quantities in every import and dashboard.

## Evidence reviewed

Read-only inspection of `srj555/nool` on 4 December 2026 covered `README.md`, `app.js`, `vercel.json`, and `docs/uat-2026-12-01.md`.

| Observed state | Architectural implication |
| --- | --- |
| Static React 18.3.1 prototype with an embedded template renderer | Preserve design intent; rebuild domain and data boundaries with a maintained application framework. |
| Six sample artists and twelve sample products in `app.js` | No evidence these records are approved boutique inventory. Do not promote sample products or synthetic followers into production. |
| `wa(t)` builds a generic `https://wa.me/?text=` composer | A production order needs an explicit merchant destination and durable reference. This helper does not route to the business. |
| Checkout creates an in-memory `DEMO-` reference | It does not persist, reserve inventory, record payment, or create a merchant order. |
| Browser storage remembers non-sensitive shopping preferences | This can inform guest cart behavior; it cannot be a stock, account, or order database. |
| December 1 acceptance covers a 56 CSS pixel header, reduced motion, navigation, cart, dialogs, and demo checkout | Treat these as UX regression requirements, not commerce acceptance evidence. |
| December 1 acceptance explicitly excludes backend, login, payments, order service, and cross-device account sync | A production release requires separate verification for those concerns. |

Source links:

- [Repository README](https://github.com/srj555/nool/blob/main/README.md)
- [Prototype application](https://github.com/srj555/nool/blob/main/app.js)
- [December 1 acceptance](https://github.com/srj555/nool/blob/main/docs/uat-2026-12-01.md)

The lead also located an earlier protected preview with `/studio` and a launch plan explicitly saying there was no live database. Its source is a **candidate for reuse only**. Review the actual implementation, migrations, dependencies, and authorization before incorporating it. No assumption is made here that that preview supplies a working backend.

## Technology decision

| Option | Benefits for NOOL | Costs and limits | Decision |
| --- | --- | --- | --- |
| Shopify with a theme | Mature catalogue, staff administration, inventory, orders, and future checkout; lowest custom operational burden | Bespoke boutique storytelling and request-first workflows may require theme/app work; platform commercial costs and policies apply | Strong alternative if quickest retail launch and least engineering ownership are primary. |
| Next.js storefront with Shopify commerce | Custom NOOL experience plus managed commerce | Two integration surfaces, platform costs, account/checkout handoff work; custom WhatsApp request tracking remains | Reconsider before building complex payment, returns, promotions, or fulfilment logic. |
| Next.js, TypeScript, managed PostgreSQL/Auth/Storage | Best fit for existing custom experience and tightly scoped request-first ordering; ownership of data and workflow | NOOL owns stock concurrency, authorization, operations, and tests; managed services do not make the application secure automatically | **Recommended within the current requested scope.** |
| Medusa with a custom storefront | Reusable commerce modules and workflows; greater extensibility for complex commerce | More backend concepts and operational surface; server/worker/database/Redis setup or managed hosting | Defer until actual commerce complexity warrants it; not justified by three boutiques alone. |

This recommendation is an architectural judgment. A 50-unit launch does not itself require a custom commerce engine. The reason to use the custom stack is the requested NOOL experience and controlled workflow, coupled with a commitment to maintain it. If that maintenance commitment disappears, prefer managed commerce.

Official product evidence: Shopify documents separate Storefront and Customer Account APIs; Medusa documents HTTP, workflow, module, and database layers. These confirm capabilities, not a performance or cost comparison. See [Shopify headless overview](https://shopify.dev/docs/storefronts/headless/overview) and [Medusa architecture](https://docs.medusajs.com/learn/introduction/architecture).

### Concrete stack policy

- Next.js App Router and TypeScript, using an actively supported stable release with the latest verified security fixes at implementation time. The inspected Next.js policy currently lists 16.x as Active LTS; do not use canary builds in production or invent a patch version in the plan.
- Managed PostgreSQL, Auth, and Storage through Supabase, subject to region and commercial-plan selection. PostgreSQL supplies transactional stock and order integrity.
- Vercel hosting for the web entry points, with functions placed close to the chosen database region. Use a plan suitable for commercial production.
- CSS/Tailwind and a small accessible component set; keep UI dependencies limited. Preserve NOOL's compact header, typography, and deliberate motion.
- SQL migrations as the authoritative database change history. Use one migration tool. Do not maintain conflicting Supabase SQL and ORM migration histories.
- Runtime schema validation at each public boundary. Keep business computations in pure tested modules and private data access in server-only modules.
- A maintained transactional email provider for login codes/links and operational fallback once selected; configure domain authentication and delivery testing before launch.
- Error monitoring and uptime checks with redacted personal data. Select providers and budgets during foundation work instead of adding multiple overlapping analytics products.

Source: [Next.js support policy](https://nextjs.org/support-policy). Exact dependency versions remain an implementation deliverable recorded in the lockfile and software inventory.

## Application and backend boundaries

Recommended deployment topology:

1. **Storefront:** mobile responsive public catalogue, product/variant pages, bag, customer login, account, and order-request submission.
2. **Admin:** separate staff origin and build, invite-only staff access with mandatory MFA, catalogue approval, variant stock, order management, and audit history.
3. **Shared backend code:** catalogue, pricing, order requests, stock, fulfilment, and authorization modules imported only into server code. Thin route handlers or server actions call these modules.
4. **Managed services:** PostgreSQL, identity, object storage, delivery services, and monitoring. The browser does not receive service credentials or wholesale-cost records.

This does not require a third independently deployed API application. Each web entry point exposes only its own necessary server handlers and uses the shared implementation. Authorization must happen at every sensitive server operation. A separate admin origin limits accidental cross-contamination of bundles and browser context; it is not an authorization mechanism.

For a genuinely one-person implementation, a single Next.js app with protected `/admin` routes is also viable. Two apps incur an extra build/deployment configuration cost. The preferred two-app arrangement is a modest isolation choice, not an excuse to create additional services.

Next.js recommends a server-only data-access layer that performs authorization and returns minimal data. Its server actions are reachable HTTP entry points requiring normal validation and access checks. See [Next.js data security](https://nextjs.org/docs/app/guides/data-security).

### Suggested repository layout

| Path | Ownership and purpose |
| --- | --- |
| `apps/storefront/` | Customer web application and customer-facing server entry points |
| `apps/admin/` | Staff console and staff-only server entry points |
| `packages/domain/` | Pure money, stock, order-state, variant, and lead-time rules |
| `packages/server/` | Server-only authorization, data access, transactions, and provider adapters |
| `packages/contracts/` | Validated public/admin request and response schemas, explicitly separated |
| `packages/ui/` | Shared accessible primitives and NOOL design tokens |
| `packages/config/` | Shared TypeScript and tooling configuration |
| `supabase/migrations/` | Schema, constraints, policies, functions, and grants |
| `supabase/tests/` | Authorization-policy and transactional integrity tests |
| `tests/e2e/` | Critical shopper and administrator flows |
| `tests/fixtures/` | Clearly synthetic data and media |
| `docs/adr/` | Architecture decisions and alternatives |
| `docs/runbooks/` | Deploy, rollback, restore, incident, and staff recovery instructions |
| `docs/acceptance/` | Release evidence and launch gates |
| `.github/` | CI, dependency updates, issue/PR templates, and ownership rules |

Use pnpm workspaces initially. A task runner can be added if actual build times justify it. Avoid empty packages with no responsibility, unnecessary abstraction, and a new framework for each layer.

### Existing versus new repository

Prefer evolving the accepted `srj555/nool` repository through an isolated `production-foundation` branch and draft PR. Preserve the prototype on its current deployment until deliberate cutover. This keeps the project history and collaboration in one place.

A separate private repository is reasonable if closed-source ownership is a business preference, but it is not necessary for application security. Do not pretend that an unavailable create-repository operation succeeded. If the existing repository remains public, commit only code, configuration templates, documentation, and synthetic fixtures. Keep actual supplier costs, contracts, customer data, production exports, and credentials outside it.

Branch protection, required checks, protected production deployment, and ownership settings must be configured and then verified. A file describing a ruleset does not enforce it. A `CODEOWNERS` file is useful only when the corresponding review rules are active.

## Data decisions that should survive later phases

- Separate boutique, product/style, variant, stock location, and physical inventory quantities. Preserve old prototype IDs only in a migration mapping if useful.
- Make Dubai-ready stock and made-to-order supply distinct fulfilment modes. Made-to-order availability is not an invented stock quantity.
- Store retail price, supplier cost, currency, and captured FX assumptions separately. Represent money in currency minor units; calculate with explicit rounding rules.
- Keep private supplier cost and margin data separate from publicly readable catalogue projections. Row-level access control alone is not a column-redaction policy.
- Snapshot the offered retail prices, product/variant labels, delivery quote, and applicable policy version on each request/order. Catalogue edits must not rewrite historical agreements.
- Use an append-only stock movement ledger and auditable adjustment reasons. Exact reservation behavior belongs in the commerce state machine.
- Use random internal identifiers and a human-readable order reference. A reference alone must never authorize access to customer data.
- Handle order/request status, payment status, and fulfilment status separately. A WhatsApp click is neither a delivered message nor a confirmed sale.
- Track media permission evidence, scope, expiry/withdrawal, and publication eligibility. Sample artwork must not enter the real catalogue by default.
- Store time in UTC; present operational dates in Asia/Dubai and distinguish working-day lead times from calendar-day promises.
- Version import schemas. Validate, show a dry run, reject ambiguous variants, and audit each import batch before publishing.

## Environments and deployment

| Environment | Data | Access | Release behavior |
| --- | --- | --- | --- |
| Local development | Synthetic local database and fixtures | Developer machine | Repeatable setup with no production credentials |
| PR preview | Isolated nonproduction data or a safe synthetic shared environment | Protected preview | Automatic build; no production customer data or messaging destination |
| Staging | Separate managed project and storage | Restricted team/tester access | Integration, migration, and acceptance rehearsals |
| Production | Approved inventory and real customer requests | Public storefront; private staff console | Protected release workflow and evidence-based promotion |

Do not silently let previews connect to the production database. If staging is shared, PRs with incompatible migrations require an isolated database branch or project. Preview protection is access control, while `noindex` only manages search indexing.

Deploy sequence: required checks → staging migrations → staging acceptance → production backup check → backward-compatible production migration → staged production build with production configuration → smoke verification → domain promotion → monitored observation period.

The build promoted to customers must be the production-configured artifact that passed the release smoke check. Build-time environment variables and provider callbacks make a random preview URL unsuitable as a blind promotion target.

Vercel supports staged production builds and promotion without a rebuild. Rollback reassigns traffic to an existing deployment; it does not rebuild environment variables. A separate architectural consequence is that application rollback cannot reverse PostgreSQL schema/data changes. Use expand/contract migrations, and retain compatibility with the previous application during the rollback window. See [Vercel promotion documentation](https://vercel.com/docs/deployments/promoting-a-deployment).

## Region, backup, and operations decisions

The inspected Supabase region list includes Mumbai but no UAE-hosted region. Its region choice cannot be changed in-place. Select an explicit region only after latency checks, data-processing requirements, and processor review. If strict UAE-only residency is required, this proposed hosted database choice must change; do not describe a non-UAE region as compliant by default. See [Supabase regions](https://supabase.com/docs/guides/platform/regions).

Set Vercel's function region deliberately near the database; defaults can otherwise place compute far from data. This is a latency and cost decision, not a guarantee of regional data residency across logs, CDN, identity, email, and backups. See [Vercel function regions](https://vercel.com/docs/functions/configuring-functions/region).

Database backups and object/media backups need separate plans. Supabase's database backups do not include Storage API objects. Define the recovery point and recovery time objectives in the production budget, test restoring a representative database and catalogue media, and retain restoration evidence. Daily backups alone imply potentially substantial same-day loss. See [Supabase backups](https://supabase.com/docs/guides/platform/backups).

Current Vercel Terms section 4 limits Hobby to personal or noncommercial use. NOOL should budget an appropriate commercial hosting plan. The current Hobby documentation page omits this sentence, so cite the Terms rather than an outdated plan summary. See [Vercel Terms](https://vercel.com/legal/terms).

## Launch gates and unresolved decisions

The architecture is acceptable for implementation only after the lead records the chosen database/auth pattern and confirms provider access. It is not cleared for live customer data until these gates pass:

1. Merchant WhatsApp number, primary domain, business operator, staff accounts, and supported delivery area are verified.
2. At least the intended launch inventory is real, variant-level quantities reconcile to 50 physical Dubai units if that remains the target, and publication rights are documented.
3. Customer-to-customer and customer-to-staff access tests prove isolation; staff MFA and removal are tested against direct API access.
4. Server-computed totals, idempotency, stale catalogue handling, and competing stock requests behave correctly.
5. A saved order request survives refresh, network interruption, duplicate submission, and failure to open WhatsApp.
6. Admin can recover and reconcile requests that never become a WhatsApp conversation, without claiming they were sent or confirmed.
7. Staging and production are isolated, secret scanning is clean, dependency/security checks pass, and no demo data is published.
8. Database and media restore rehearsals pass; rollback is rehearsed with the current migration state.
9. Real iOS Safari and Android Chrome checks pass, including keyboard, screen reader essentials, safe areas, WhatsApp handoff, and slow connections.
10. Launch policies, residency choice, retention, customer notices, and commercial operating requirements have designated business owners.

Open business decisions should not block writing the foundation: exact merchant number, final domain, staff email addresses, operating hours, stock reservation duration, guest request follow-up policy, delivery/pricing rules, actual boutique agreements, and monthly operating budget. They do block a claim that the system is ready for a public production launch.

## Deferred complexity

Reassess architecture before adding online payments, partial refunds, mixed-boutique split fulfilment, automated seller settlement, international expansion, or boutique self-service. At that stage compare extending the existing modules against adopting managed commerce or Medusa. Do not assume a provider swap is free merely because adapters exist.

Phase 1 does not need Kubernetes, microservices, Kafka, Elasticsearch, a native mobile app, a seller payout system, an AI recommendation service, a separate headless CMS, or an independent API server. Add a queue/worker only when an asynchronous job has a clear retry/durability requirement. If automated notifications are introduced, use a transactional outbox or equivalent durable mechanism rather than fire-and-forget work after a serverless response.

## Review outcome register

| Finding | Severity | Resolution |
| --- | --- | --- |
| Prototype checkout is purely local | Launch blocker | Replace with transactional order-request persistence. |
| Generic WhatsApp composer has no merchant destination | Launch blocker | Verified configured business destination and durable reference. |
| Existing sample catalogue cannot be production seed | Launch blocker | Explicit approved-data import and synthetic-fixture separation. |
| Customer/admin routes alone do not enforce permission | Launch blocker | Server authorization, tested data policies, staff MFA, audit. |
| Database backup does not protect catalogue image objects | High | Independent media backup and restore exercise. |
| Public repo can accidentally expose costs or actual customer data | High | Only synthetic fixtures; business records and credentials outside Git. |
| Two web apps introduce deployment coordination | Medium | Small shared modules, compatible migrations, independent smoke checks. |
| Full commerce backend would exceed current need | Medium | Request-first domain, later decision gate before payment complexity. |
| Prior preview architecture may be reusable | Unverified | Audit implementation before adoption; no assumed backend completion. |

Overall: **design accepted with conditions for implementation; production release remains blocked pending implementation and recorded verification.**
