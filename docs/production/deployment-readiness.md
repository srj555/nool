# NOOL deployment readiness

Updated: 4 December 2026, Dubai time.

## Release decision

**Protected preview available for review. Commercial launch is not cleared.** The source is implemented and reviewed, local automated checks pass, and hosted visual QA has exercised the sample shopping and access-gate flows. Real authentication, order persistence, merchant messaging, inventory and recovery still require a configured provider and business acceptance.

The authoritative scenario evidence and exact deployed revision are in [test-report-2026-12-04.md](test-report-2026-12-04.md). The [testing guide](user-testing.md) explains what the user can test now and which checks become possible after setup.

## Delivered structure and access

| Area | Delivered location / route |
| --- | --- |
| Source | `srj555/nool`, branch `production/architecture-plan-2026-12-04`, draft PR #1 |
| Application | `apps/web`; Next.js/TypeScript, Node 24.x |
| Customer | `/`, `/shop`, `/boutiques`, `/product/[slug]`, `/bag`, `/login`, `/account`, `/request/[id]` |
| Staff | `/admin/login`, `/admin`; invited email OTP plus TOTP, no shared password |
| Server | `apps/web/src/lib/server`, `apps/web/src/app/api` |
| Database | `supabase/migrations/202612040001_commerce_foundation.sql` |
| Provider activation | [supabase/README.md](../../supabase/README.md), `apps/web/.env.example` |
| Verification | `apps/web/tests`, `.github/workflows/nool-quality.yml`, this report and the scenario report |
| Review | [integration-review.md](integration-review.md), [architecture decisions](decisions.md) |

The original static prototype remains at the repository root. The Vercel project retains its original root defaults while this PR is a draft. The reviewed Next preview was explicitly deployed with root `apps/web`, framework `nextjs`, Node `24.x`, and region `bom1`. Use the exact immutable deployment URL in the test report; an automatic root build or unrelated branch alias is not evidence that the new app was deployed. Production cutover must deliberately update project defaults and verify the resulting production deployment.

## Verification summary

| Layer | Result | What it establishes |
| --- | --- | --- |
| Typecheck and optimized build | PASS | All current app routes compile |
| Automated tests | 24 PASS, 0 FAIL | Domain/API behavior and actual migration behavior in local PGlite with synthetic identity claims |
| Dependency audit | PASS at audit time | No known production-package vulnerabilities reported; not a security certification |
| GitHub CI | PASS on reviewed revisions | Clean dependency installation, typecheck, tests, audit and production build |
| Architecture review | Closed-preview accepted | AR01–AR20 resolved in source; independent AI source review, not a penetration test |
| Hosted browser | Sample storefront, bag, state persistence and setup gates exercised | Actual rendered/interactive preview behavior; see scenario-specific results |
| Hosted provider | BLOCKED | No configured Supabase/auth/SMTP integration has been exercised |
| Public production promotion | NOT PERFORMED | Existing prototype URL has not been replaced with live commerce |

A controlled-width `/qa` frame tests the actual responsive application. It is available only in the branch-scoped QA preview when commerce is disabled. It is not a physical device emulator. Real device, keyboard, app handoff and performance tests remain separate.

## Launch gates

| Gate | Status / required evidence |
| --- | --- |
| Dedicated staging and production backend | BLOCKED: provision in the owner's account; record region and processor/hosting choices |
| Real migration and provider key mode | BLOCKED: apply once in an isolated project, verify permissions/RPC behavior on actual provider |
| Customer email OTP | BLOCKED: SMTP, authenticated sender and numeric-code template; test wrong/expired/replayed codes and recovery |
| Staff identity and MFA | BLOCKED: first owner email/user ID, deliberate membership, actual TOTP enrolment, expiry and revocation tests |
| Merchant WhatsApp | BLOCKED: real business number; match DB and environment; send and confirm receipt on physical merchant device |
| Actual catalogue and stock | BLOCKED: approved partners and SKUs, photography rights, physical count; target is three boutiques and at least 50 sellable dresses, not 50 styles |
| Customer privacy / ownership | Local negative tests pass; live cross-account/guest recovery and cookie behavior still required |
| Final-item concurrency | Local transaction invariants pass; simultaneous separate-connection hosted test still required |
| Media | Approved images uploaded manually; no in-app upload/processing pipeline. Public derivatives and private originals must be separated |
| Backup / recovery | BLOCKED: database restoration and object-storage restoration rehearsed separately |
| Operations | BLOCKED: alert routing, support ownership, cancellation/fulfilment/reconciliation procedures, incident drills |
| Business/policies | BLOCKED: legal/business identity, delivery/returns terms, privacy/retention and invoice requirements accepted by business owner |
| Physical Android / iPhone | NOT RUN: safe areas, keyboard, scrolling, accessibility and WhatsApp handoff |
| Load / performance / independent security testing | NOT RUN: no measured uptime/latency or security-certification claim |

## Enablement procedure

1. Complete the provider setup in [supabase/README.md](../../supabase/README.md) using separate staging and production resources. Store real credentials only in the appropriate encrypted provider environment.
2. Create and verify the owner identity, add its protected staff membership, and test email OTP plus authenticator access. No public customer signup can assign a staff role.
3. Upload approved derivatives to the `catalogue` bucket, keep private materials elsewhere, create approved boutiques/products and reconcile physical/reserved counts.
4. Verify the merchant business number. The application environment and private database commerce settings both default closed; both must agree before enabling ordering. The server suppresses WhatsApp links when the destinations disagree.
5. Run real-provider acceptance, interrupted-response recovery, separate-connection inventory competition, physical WhatsApp receipt, restore and rollback exercises.
6. Configure the actual production domain/origin, hosting defaults and approved commercial plans; build a production-configured deployment. Record its commit, migration version and rollback target.
7. Promote only after evidence clears the launch gates, smoke-test the resulting alias, and monitor errors and reconciliation.

## Rollback and incident procedure

Route traffic back to a recorded compatible deployment for an application regression. Do not drop tables, delete inventory or erase order history to roll back UI code. If persistence or inventory integrity is uncertain, stop new requests and preserve saved records for reconciliation.

To suspend all request acceptance, close the **private database commerce gate** as well as the application environment flag. Environment-only closure does not disable direct authenticated provider RPC calls. For an access incident, revoke affected memberships/sessions, preserve audit evidence and follow the provider recovery procedure.

| Operational evidence | Status |
| --- | --- |
| Immutable preview revision / deployment | Recorded in the test report |
| Production-compatible rollback target and rehearsal | Pending before production promotion |
| Database restore / recovery window | Not exercised |
| Media restore | Not exercised |
| Named operational owner / escalation route | Business input required |

This is an engineering readiness record. It is not an external security certification, legal approval, or a guarantee of complete security.
