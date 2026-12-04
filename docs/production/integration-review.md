# Production integration architecture review

Updated: 4 December 2026 · Reviewer: independent AI architecture workstream

## Scope and present disposition

Reviewed the integrated application package/configuration, nonce proxy, viewport helper, server adapters/contracts, customer/staff state boundaries, CI setup, complete commerce migration, and automated test source. The backend workstream reports 24 tests passing and a passing typecheck after the final destination-match correction. The lead owns the final rerun, production build, hosted-browser checks, and deployment identity.

**Disposition:** suitable architecture for a closed, clearly labelled preview after the final application checks pass. The concrete source corrections AR01–AR20 are resolved or have an explicit verification/operational limitation below; no unresolved critical source defect was identified in this review. Commercial launch remains blocked by real-provider integration, business configuration, operational recovery, and device acceptance. No live security certification or completed provider authorization test is claimed.

## Review observations to reconcile before release

| ID | Concern | Resolution/evidence | Final source-review status |
| --- | --- | --- | --- |
| AR01 | Per-request nonce CSP and static HTML can be incompatible | Root layout now forces dynamic rendering and reads request headers; production hydration still needs browser evidence | Fixed in source; runtime check pending |
| AR02 | Initial proxy relaxed framing from QA flag alone | Proxy now uses the same QA-enabled/commerce-disabled condition as the helper | Fixed in source |
| AR03 | Initial Node engine/types/CI versions differed | Manifest now pins Node 24.x, types 24.x; CI uses 24 | Fixed in source; hosted runtime pending |
| AR04 | Browser connection CSP permits only same origin | Auth is server-mediated; browser calls only same-origin application endpoints | Source boundary accepted |
| AR05 | Image allowlist initially covered all Supabase projects | Config/proxy now derive the exact configured project host | Fixed in source |
| AR06 | Required CI could disappear on docs-only PRs | Event path filters removed; provider enforcement still must be configured | Fixed workflow; settings unverified |
| AR07 | Provider fetch initially followed redirects | Adapter now uses `redirect: 'error'` with exact configured origin and timeout | Fixed; source inspected |
| AR08 | Encrypted session envelope requires explicit lifecycle | Provider validates identity before decoded claims are used; refresh preserves absolute age; cookie-size cap and deadlines exist | Source accepted; actual provider lifecycle remains blocked |
| AR09 | Legacy and modern Supabase keys have different header behavior | Test selected key mode on actual configured provider; do not infer success from mocks | Live-provider blocker |
| AR10 | Mutable stock and prices must remain database authoritative | Schema checks every displayed line price, snapshots accepted prices, locks variants in stable order, and rolls back partial reservations | Fixed; local SQL tests reported pass; true parallel provider test pending |
| AR11 | Lost first response could lose guest identity and reload could lose idempotency key | Acknowledged guest bootstrap precedes write; opaque pending UUID persists in session storage; global uniqueness and valid guest-cookie recovery cover guest-to-login retry | Fixed; source and focused SQL test inspected |
| AR12 | Expired staff session could enter an unusable MFA loop | Session view clears an expired staff cookie and returns signed out; direct RPC independently enforces registered 8h session | Fixed; source and SQL expiry test inspected |
| AR13 | Provider outage could prevent local logout | Cookie clear runs in `finally`; result distinguishes local sign-out from remote revocation | Fixed; source inspected; provider-outage exercise pending |
| AR14 | Direct authenticated RPC can bypass application commerce/rate/session gates | Private DB settings default disabled; creation checks enablement/destination and serialized actor limit; every staff RPC checks active role, MFA and private server-registered 8h session | Fixed; source and direct-RPC denial tests inspected |
| AR15 | Confirm-time decrement makes stock_on_hand mean available stock | Physical and reserved quantities are distinct: confirm reserves, cancel releases, dispatch decrements both; adjustment cannot remove reserved units | Fixed; source and SQL lifecycle tests inspected |
| AR16 | Requests expire after 24h but expiry was not returned/displayed | DTO includes `expiresAt`; receipt/admin display Dubai deadline and expired actions are blocked | Fixed; source inspected |
| AR17 | Current catalogue media uses a public bucket, with no upload endpoint | Only approved media manually provisioned there; do not claim private draft uploads are implemented | Documented limitation |
| AR18 | Staff dashboard cache was not keyed to user/role | Data is keyed to user ID plus role, stale async responses discarded, principal changes clear selection/state; account records are similarly scoped | Fixed; source inspected |
| AR19 | Some form max lengths exceeded server validation | Description, size and delivery-note client limits aligned | Fixed; source inspected |
| AR20 | Config closed ordering for DB/env WhatsApp mismatch, but direct order POST did not compare both values | Request POST now checks the DB/env destination before acceptance; receipt/admin links use the same verified match or return no handoff link | Fixed; source and regression test inspected; 24 tests reported pass |

## Accepted implementation boundaries

- One deployable Next.js app with `/admin` route organization is reasonable for the initial team if every sensitive server operation enforces access independently.
- `server-only` marks configuration and provider adapters; secrets are not part of the public contract.
- The public contract separates preview/live modes and sample/database catalogue sources.
- Money is represented in integer AED fils, and the request accepts variant IDs and quantities rather than arbitrary client line prices.
- Request and quote/confirmation transitions are designed separately; WhatsApp text explicitly requests confirmation instead of claiming a completed sale.
- Missing provider configuration raises a service-unavailable response rather than acknowledging a fake saved order.
- The viewport review page labels itself as a browser layout test; it must not be reported as physical-device evidence.
- Catalogue staff receive no order/customer payload from the dashboard and cannot quote or confirm requests. Their public DTO never exposes supplier costs.
- Authenticated and anonymous roles have no direct table permissions. Bounded security-definer functions use an empty search path, explicit grants, and database-side authorization; private service-only helpers reject normal user roles.
- A human-readable reference is a support identifier, not an access credential. Account ownership or the encrypted same-browser guest capability controls retrieval; sign-in does not automatically claim a guest request by matching email.

## Independent SQL and test assessment

The reviewer read the full `202612040001_commerce_foundation.sql` migration and both test files. The local database tests execute the real migration in PGlite with fixture identity claims. They cover private/public grants, owner isolation, per-line price changes, idempotency conflicts, direct-RPC commerce/rate gates, staff role/MFA/session age, reservation/release/dispatch behavior, stale versions, expiry, publication checks, catalogue-role isolation, and rollback when a later item in a multi-line confirmation fails.

The final-unit test submits two calls to one PGlite database. PGlite serializes statements, so this verifies competing business outcomes on that local engine; it does **not** exercise simultaneous independent PostgreSQL sessions, hosted provider identity validation, connection isolation, or production latency. Those remain explicit launch gates. This reviewer inspected tests and owner-reported results rather than independently rerunning the same suite during the lead's final integration checks.

Operationally, the private database commerce setting is the authority for direct RPC acceptance. Closing only the application environment flag must not be described as disabling all provider RPC writes. The launch/incident procedure must close the database gate as well when order acceptance is suspended.

## Source reviewed

`apps/web/src/proxy.ts`, `next.config.ts`, package/runtime manifest, root layout, `/qa`, server environment/provider/session/http/rate-limit/API/domain modules, customer auth/account/bag/admin components, `supabase/migrations/202612040001_commerce_foundation.sql`, and both `apps/web/tests/*.test.ts` files. The migration was inspected, not run by this reviewer. Other workstreams own runtime/database execution and final deployment.

## Final review record

The exact delivered commit, hosted deployment, final test totals, and mobile layout retests belong in [deployment-readiness.md](deployment-readiness.md). This review applies to the source snapshot inspected on 4 December 2026; material subsequent changes require proportionate review. Provider-dependent gates remain open even when all local tests pass.
