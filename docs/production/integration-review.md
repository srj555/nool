# Production integration architecture review

Started: 4 December 2026 · Reviewer: independent AI architecture workstream

## Scope and present disposition

Reviewed the emerging application package/configuration, nonce proxy, viewport helper, initial server adapters/contracts, and CI setup. This is an implementation review in progress. Full provider authorization and database behavior remain unverified until the live integration matrix runs.

**Disposition:** continue implementation and preview verification. Commercial launch remains blocked by the readiness report. Configuration observations below are concrete review tasks, not proof of exploitation or a claim that the final integrated code still contains them.

## Review observations to reconcile before release

| ID | Concern | Required resolution/evidence | Status at initial review |
| --- | --- | --- | --- |
| AR01 | Per-request nonce CSP and static HTML can be incompatible | All nonce-bearing HTML must be dynamically rendered; test hydration under production build | Sent to lead |
| AR02 | Viewport helper blocks live commerce, but initial proxy relaxed frame policy from QA flag alone | Use the same `QA enabled && commerce disabled` condition in helper and headers | Sent to lead |
| AR03 | Node engine range covered majors 22–26 while CI used 24 and types used 26 | Align declared runtime/types/CI/deployment and record actual runtime | Sent to lead |
| AR04 | Browser connection CSP permits only same origin | Keep auth server-mediated, or explicitly document and narrowly permit the verified provider path | Verify at integration |
| AR05 | Supabase image allowlist initially covered all project hostnames | Prefer exact configured project origin for external media; verify no unrestricted remote proxy | Verify when provider selected |
| AR06 | Required CI with event path filters can omit a status on docs-only PRs | Always-run required gate or verified equivalent check strategy | Sent to lead |
| AR07 | Server provider fetch initially allowed normal redirects | Reject unexpected redirects while sending provider credentials | Sent to backend owner |
| AR08 | Encrypted session envelope is custom application code | Review expiry, token verification/refresh, revocation, cookie size, key rotation and failure behavior | Backend owner to verify |
| AR09 | Legacy and modern Supabase keys have different header behavior | Test selected key mode on actual configured provider; do not infer success from mocks | Live-provider blocker |
| AR10 | Mutable stock and prices must remain database authoritative | Exercise transaction/idempotency/concurrency and access-policy tests | Pending schema/tests |

## Boundaries accepted so far

- One deployable Next.js app with `/admin` route organization is reasonable for the initial team if every sensitive server operation enforces access independently.
- `server-only` marks configuration and provider adapters; secrets are not part of the public contract.
- The public contract separates preview/live modes and sample/database catalogue sources.
- Money is represented in integer AED fils, and the request accepts variant IDs and quantities rather than arbitrary client line prices.
- Request and quote/confirmation transitions are designed separately; WhatsApp text explicitly requests confirmation instead of claiming a completed sale.
- Missing provider configuration raises a service-unavailable response rather than acknowledging a fake saved order.
- The viewport review page labels itself as a browser layout test; it must not be reported as physical-device evidence.

## Final review record

Complete after code stabilization: exact files/commit reviewed, AR01–AR10 resolution, tests personally inspected, known remaining provider/business blockers, and final review disposition.
