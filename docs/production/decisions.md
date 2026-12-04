# NOOL architecture decisions

Updated: 4 December 2026

These are current design decisions. Their implementation and verification status lives in the [readiness report](deployment-readiness.md).

## ADR-001: One deployable modular application for phase 1

**Decision:** one Next.js application at `apps/web`, with public/customer routes and an `/admin` boundary under `src/app`. UI lives in `src/components`; server adapters in `src/lib/server`; browser helpers in `src/lib/client`; validated contracts in `src/lib/contracts.ts`. Root `supabase/` owns migrations and `apps/web/tests` owns backend/domain tests. Share validated domain modules internally. Do not deploy a separate API service or a separate admin application initially.

**Why:** the small operating team and request-first scope benefit from one release unit, one environment configuration, and fewer deployment failure points. Route organization does not weaken a properly enforced server authorization model. The earlier architecture review preferred two application builds for origin isolation; this implementation intentionally accepts one origin in exchange for simpler operation.

**Required controls:** every staff handler verifies live staff permission and required MFA independently of page redirects. Staff data is never serialized into public components or cached responses. Customer registration cannot create staff membership. Cross-site request protection and safe cookie/session handling must cover mutating endpoints.

**Extraction path:** keep staff UI modules, domain contracts, and server data access separated. If staffing, deployment cadence, or isolation requirements change, move staff routes into a separate app while keeping shared domain contracts. This is an architectural option, not a claim of zero migration cost.

## ADR-002: Supported stable framework with explicit pins

Root selected Next.js **16.5.0** and React **19.3.1**, verified against npm at implementation kickoff. Use a committed lockfile and supported Node runtime. Record exact installed versions and relevant audit results in the release evidence. A version number alone is not proof that known vulnerabilities are absent; recheck advisories before production release.

Next.js's [support policy](https://nextjs.org/support-policy) recommends supported stable releases for production and discourages canary. The chosen package versions are implementation facts and must match the lockfile.

## ADR-003: Managed database and authentication

Use managed PostgreSQL/Auth/Storage, with Supabase the intended provider subject to account setup and region approval. SQL migrations own schema/policy changes. Do not fabricate an available connection or simulate successful persistence when configuration is absent.

Server writes validate input and execute transactions through a single reviewed path. If Supabase row-level policies are used, tests must exercise them with realistic actor credentials. A privileged service key bypasses normal row-level protections; it cannot be treated as evidence that policies are protecting that request.

The implementation uses Supabase email OTP and staff TOTP MFA through a server-mediated adapter. Managed access/refresh tokens are held in an AES-GCM encrypted HttpOnly cookie, with absolute application deadlines; the provider validates the access token before claims are used. Customer sessions expire after seven days. Staff RPCs additionally require active explicit membership, `aal2`, and an unexpired eight-hour session registered through a service-only helper after verified sign-in. No custom password storage and no staff role derived from user-editable metadata. Hosted verification of refresh, expiry, recovery and MFA remains required.

## ADR-004: Durable requests before WhatsApp handoff

Commit the request and item snapshot before showing the WhatsApp action. The database acknowledgement means the request was saved; it does not mean a WhatsApp message was sent or the order confirmed.

Commerce must be enabled both by the application environment and by the database setting that governs directly callable request RPCs. The database defaults to closed and enforces actor limits itself. Application request acceptance must verify that its destination equals the verified database WhatsApp number. Suspending all order acceptance requires closing the database gate as well as the application flag; a UI flag alone does not disable direct provider RPCs.

Click-to-chat uses a verified NOOL merchant number. The message contains a reference and concise item summary, excluding access credentials and unnecessary personal data. Provide retry/copy recovery. A network retry with the same idempotency key returns the same request rather than creating another one.

## ADR-005: Operator confirmation controls stock

Implemented initial policy: creating an unconfirmed request does not reserve stock. A permitted operator confirms availability and atomically reserves stock. Cancellation releases reserved quantity without increasing physical stock; dispatch decreases both physical and reserved counts; delivery does not decrement again. Customer copy explains that requests are subject to confirmation. This policy needs business acceptance and hosted integration tests before launch.

Inventory is tracked per variant for one implicit Dubai location. Public availability is physical `stock_on_hand` minus `reserved_quantity`; staff adjustments cannot reduce physical count below reservations. Made-to-order availability has separate lead times and supply rules. It is not represented as unlimited physical Dubai stock. Confirmation of competing requests must never oversell the last unit.

## ADR-006: Existing repository and isolated migration

Evolve `srj555/nool` on a production branch and review the changes. The current source repository is public; no production data, supplier agreements, actual wholesale catalogues, or credentials belong in Git.

The prototype's production alias stays tied to an explicit known deployment until cutover. Changing application root/build configuration is part of migration, not an incidental setup step. Branch/deployment protections must be verified on the provider, rather than inferred from files in `.github`.

## ADR-007: Closed operation when providers are absent

An unconfigured deployment must fail closed for real authentication, admin data, order persistence, and messaging. It may expose clearly labelled synthetic preview content for design review. Such content cannot claim live availability, successful saving, sent messages, or an authenticated staff session.

The `/qa` viewport helper is permitted only when `NOOL_QA_HARNESS=true` and commerce is disabled. It frames actual application routes at fixed widths; it is browser-layout evidence, not a physical-device test. Frame-policy relaxation must use the same combined condition.

Feature flags do not replace access controls. Demo routes/components must not provide a shortcut to privileged handlers, and tests must verify that production modes cannot silently fall back to fixtures.

## ADR-008: Environment and data isolation

Local, preview/staging, and production configurations have separate data and credentials. Never point a public PR preview at production. Protect previews containing nonpublic business information. Restrict callback URLs and origins to known deployment environments.

Select provider region after latency/data-processing review. [Supabase's inspected regions](https://supabase.com/docs/guides/platform/regions) include Mumbai but do not list UAE hosting. This proposal cannot be described as UAE-only hosting without a different verified setup.

## ADR-009: Public catalogue and private operations

Public DTOs contain only approved display fields. Private supplier costs, margins, customer addresses, audit data, and staff records stay in explicitly private data models/projections. Public catalogue caching and private account/admin responses use different policies; authenticated responses must not be served from shared public cache.

Current product APIs accept only URLs within the configured project’s public `catalogue` bucket; image upload itself is a provider-console prerequisite, not an implemented in-app upload service. Only approved publishable media belongs in that public bucket. Do not store private drafts there or claim that bucket URLs protect unpublished images. A future upload service needs validation, normalization, quotas, and recovery. Publishing requires photo permission evidence. Do not copy the prior sample images into a real catalogue by default.

## ADR-010: Observable and recoverable release

Release checks include redacted error monitoring, explicit failure states, transaction identifiers, backup/restore, and rollback. Define recovery objectives against the purchased service plan. [Supabase database backups](https://supabase.com/docs/guides/platform/backups) exclude Storage objects, so catalogue media needs separate recovery coverage.

Use backward-compatible migrations and a staged production build. [Vercel promotion](https://vercel.com/docs/deployments/promoting-a-deployment) can assign domains to a staged production deployment; application rollback does not reverse database state.

## ADR-011: Commerce platform reassessment before complexity grows

Custom request-first commerce is accepted for the present user-directed scope. Shopify remains an appropriate lower-maintenance alternative. Reassess Shopify/headless or Medusa before building complex payment capture, refunds, promotion rules, split fulfilment, or seller settlement.

References: [Shopify headless](https://shopify.dev/docs/storefronts/headless/overview), [Medusa architecture](https://docs.medusajs.com/learn/introduction/architecture), [Next.js data security](https://nextjs.org/docs/app/guides/data-security).

## ADR-012: Commercial hosting eligibility

Use a plan appropriate for the business. [Vercel Terms section 4](https://vercel.com/legal/terms) limits Hobby to personal/noncommercial use. Plan upgrades, domain purchases, and other spending need an identified account/budget; successful technical deployment does not prove commercial entitlement.
