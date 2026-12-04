# NOOL deployment and readiness report

Report started: 4 December 2026 · Status: implementation in progress

## Release conclusion

**Commercial order acceptance is not yet cleared.** At report creation, live database/auth/storage configuration had not been verified. The deployment and test tables below must be updated with actual evidence. A working frontend preview may be delivered for review while real ordering/admin mutations remain closed.

This report distinguishes code implementation, local verification, hosted preview verification, and live-provider verification. Do not replace “blocked” with “pass” when a test was only mocked or inspected.

## Implementation identity

| Field | Recorded value |
| --- | --- |
| Repository | `srj555/nool` |
| Implementation branch at report creation | `production/architecture-plan-2026-12-04` |
| Application root | `apps/web` |
| Framework selected by root | Next.js 16.5.0 and React 19.3.1; versions observed in application package manifest |
| Source commit tested | Pending final integration |
| Hosted deployment ID | Pending |
| Hosted deployment URL | Pending |
| Production alias/cutover | Pending; must record explicit observed state |
| Database/auth/storage project | Not verified at report creation |
| Merchant WhatsApp destination | Not verified at report creation |
| Actual launch catalogue | Not verified at report creation |

## Environment observations

| Environment | App state | Backend state | Data mode | Verified by |
| --- | --- | --- | --- | --- |
| Local | Root reports dev server on port 3000; integration underway | Pending | Synthetic only until configured | Server launch is not functional-test evidence |
| Hosted preview | Pending deployment | Pending | Closed or explicitly synthetic | Pending |
| Staging provider | Not verified | Not verified | Synthetic | Pending |
| Production | Not cleared | Not verified | No new live-order claim | Pending |

Record provider resource identifiers and configuration-key names only. Never include secret values, customer personal data, privileged links, or database connection credentials.

## Provider boundary status

Backend code may be implemented conditionally while provider configuration is absent. Track these separately:

| Capability | Code | Hosted provider exercise |
| --- | --- | --- |
| Auth/session and staff access | Email OTP, server session, staff membership and TOTP endpoints/forms present; source reviewed | Blocked until dedicated provider configured |
| Catalogue and inventory | Sample/live separation, catalogue/product RPCs and schema present; adjustments being integrated | Blocked until migrations and approved data exist |
| Durable order requests | Server validation, snapshot/idempotency RPC, quote/confirmation/status code present; recovery fixes in progress | Blocked until persistence can be exercised |
| WhatsApp destination | Verified-format configuration boundary and reference/message builder present | Blocked until merchant number verified |
| Media upload | No in-app upload endpoint; approved media must be provisioned in provider console | Blocked pending real media/permissions/storage |

The flag-only `/qa` helper uses real app routes in fixed-width iframes when commerce is disabled. It is not a handset emulator or evidence of physical-device behavior. Performance and availability figures remain targets unless a measured result is linked.

## Provider setup required before identity/order acceptance

1. Provision the dedicated project and select/approve its region; apply the reviewed migration in the isolated environment.
2. Configure the exact project URL, public/secret key mode, strong session secret, application origin, and environment flags without committing secret values.
3. Configure custom SMTP/sender-domain authentication and email templates containing the numeric OTP token expected by the login form. Test expired/wrong/replayed codes; a default magic-link email alone does not satisfy the numeric-code form.
4. Provision each staff membership deliberately and enroll TOTP MFA. No shared password or automatic customer-to-staff promotion. Verify removal and session expiry against direct endpoints/RPCs.
5. Create the approved public catalogue-media bucket and upload only publishable, permitted assets. Private draft media needs separate protected storage; no in-app upload service is claimed.
6. Import actual boutiques/variants and reconcile available quantities to the physical/committed stock policy. Configure and verify the merchant WhatsApp number before enabling commerce.
7. Run hosted-provider and recovery tests. Do not turn configuration presence into a claim that these tests passed.

## Automated test evidence

| Area | Command/suite | Result | Environment and evidence |
| --- | --- | --- | --- |
| Dependency installation | Pending | Not run in this report | — |
| Type/build validation | Pending | Not run in this report | — |
| Domain rules and money | Pending | Not run in this report | — |
| Order validation/idempotency | Pending | Not run in this report | — |
| Stock concurrency | Pending | Blocked pending implementation/provider | — |
| Customer/staff policy isolation | Pending | Blocked pending configured provider | — |
| Secret/dependency checks | Pending | Not run in this report | — |
| Existing prototype regression | Pending | Not run in this report | — |
| Static internal route targets | Read-only scan of literal component links against page routes | Passed: 14 page routes present; no unmatched literal internal link targets | Source inspection only; does not replace browser clicks |

## Browser and scenario evidence

| Scenario | Required outcome | Result | Evidence/defect |
| --- | --- | --- | --- |
| Home/catalogue at 320px | Readable, no horizontal overflow, usable navigation | Not run | — |
| Product and bag at 390px | Variant and primary actions usable; totals clear | Not run | — |
| Tablet/desktop | Content uses space coherently; no phone-only clipping | Not run | — |
| Search/filter/deep link/back | State and route remain coherent | Not run | — |
| Empty/invalid request | Actionable errors and focus placement | Not run | — |
| Auth unconfigured | Clear unavailable state; no fabricated session | Not run | — |
| Admin unauthorized | Data/actions denied on page and direct endpoint | Not run | — |
| Request unconfigured | No fabricated persisted order or sent message | Not run | — |
| Valid request | Commit acknowledged, reference retained | Blocked pending live backend | — |
| Duplicate/retry request | Same acknowledged request; no duplicate | Blocked pending live backend | — |
| Last-unit competing confirmations | At most one accepted reservation | Blocked pending live backend | — |
| WhatsApp continuation | Correct destination; send remains user's action | Blocked pending verified number | — |
| WhatsApp unavailable/return | Copy/retry works; saved request retained | Pending | — |
| Keyboard/focus/reduced motion | Operable controls, visible focus, motion preference | Not run | — |
| Real iOS/Android | Safe areas, keyboard, scroll, handoff verified | Not run | Physical-device evidence required |
| Runtime console/network | No severe app errors; expected errors handled | Not run | — |

## Independent review verification limits

The architecture workstream inspected the current source and confirmed that literal internal links had matching page routes. Its read-only local HTTP attempt at 14:10 UTC could not reach the development server, so it recorded no HTTP passes. The lead’s build, automated-test, and hosted-browser evidence must be added separately. This unreachable development listener was not classified as an application defect.

## Defects and corrections

| ID | Severity | Observed issue | Fix | Retest | Status |
| --- | --- | --- | --- | --- | --- |
| — | — | No findings recorded yet | — | — | Pending QA |

## Deployment procedure

1. Record the exact commit, lockfile, environment and selected deployment target.
2. Verify commercial plan, deployment protection, domains, callback URLs, secrets separation, and function/database region choices.
3. Run required checks and stage database changes in the isolated nonproduction provider.
4. Run hosted integration and browser acceptance with synthetic data. Resolve blocking defects.
5. Verify backups and compatible migrations before production change. Keep an exact rollback deployment recorded.
6. Build a staged production-configured artifact; do not assume a preview build has production configuration.
7. Smoke-check catalogue, auth, authorized admin, saved request and operational observability without sending unsolicited messages or creating misleading sales records.
8. Promote only when launch gates pass, then record observed alias/deployment state and monitor failures.

## Rollback and incident runbook

For a broken application release, route traffic back to the recorded compatible deployment. Stop accepting new requests if persistence or stock integrity is uncertain; preserve the already saved records for reconciliation. Do not drop schemas or delete inventory/media to roll back UI code.

For a data/security incident, restrict affected capabilities, revoke compromised access, preserve audit evidence, and restore/reconcile using the documented recovery process. Database and media restoration are separate operations. Restoration must be rehearsed before it is described as reliable.

| Recovery evidence | Status |
| --- | --- |
| Known-good deployment ID and commit | Pending |
| Application rollback rehearsal | Pending |
| Database restore rehearsal and recovery window | Pending |
| Catalogue media restore rehearsal | Pending |
| Operational owner and escalation path | Pending |

## Launch gate register

| Gate | Status | Release consequence |
| --- | --- | --- |
| Real provider database/auth/storage configured | Blocked/unverified | No real account/admin/order claims |
| Verified NOOL WhatsApp number | Blocked/unverified | No actual merchant routing |
| Three boutiques and real variant inventory approved | Blocked/unverified | No launch-stock claim |
| Media rights and publication validation | Blocked/unverified | No real catalogue publication |
| Staff MFA and direct authorization tests | Blocked/unverified | No live staff console access |
| Server pricing, idempotency and stock concurrency | Blocked/unverified | No commercial order acceptance |
| Customer privacy/ownership and guest retrieval | Blocked/unverified | No personal-data order history |
| Hosted QA, real device and failure-path checks | Pending | No completed all-scenarios claim |
| Backups, media recovery, rollback and monitoring | Pending | No operational readiness claim |
| Business identity, delivery, returns, privacy and retention | Business input required | No commercial launch clearance |

## Final signoff record

To be completed after integration: source commit; deployment URL/ID; test totals and failures; architecture/security/commerce review dispositions; unresolved risks; approved business configuration; named operational owner; final launch/closed-preview decision.

AI review results must be labelled as such. This record is not an external security certification, an independent penetration-test report, or a guarantee of complete security.
