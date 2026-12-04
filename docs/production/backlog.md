# NOOL delivery backlog

Updated: 4 December 2026

This is the implementation backlog. Items start **planned**; only the lead changes status after linking evidence. No item is completed solely because a plan, mock, test name, or screen exists.

Priority: P0 blocks live ordering; P1 is needed for normal operation; P2 is later improvement.

| ID | Priority | Work item | Depends on | Completion evidence |
| --- | --- | --- | --- | --- |
| F01 | P0 | Next.js app at `apps/web`, reproducible dependency lock and runtime pin | — | Clean install/build from committed inputs |
| F02 | P0 | Server-only data/identity boundary and validated env config | F01 | Client bundle inspection and missing-config failure checks |
| F03 | P0 | CI checks and repository/deployment protections | F01 | Passed checks plus provider settings evidence |
| F04 | P0 | Isolated nonproduction and production provider resources | Business account/region | Verified project IDs, no secret values in report |
| F05 | P0 | Versioned schema, constraints, grants, policies | F04 | Migration from empty DB and actor-policy tests |
| U01 | P1 | Responsive home, catalogue, boutique and product views | F01 | 320/390/768/desktop visual and navigation evidence |
| U02 | P0 | Exact variant selection, fulfilment mode and availability | F05, C01 | No invalid/unavailable choice shown as confirmed stock |
| U03 | P1 | Bag quantities/removal/recovery and local non-sensitive state | U02 | Refresh, quantity bounds, removal/undo checks |
| U04 | P0 | Keyboard, focus, reduced motion, form errors | U01–U03 | Manual accessibility checks and relevant automated scan |
| A01 | P0 | Customer managed email-code login/session/logout | F02, F04 | Hosted provider happy/error/revocation tests |
| A02 | P0 | Invite-only staff membership and required MFA | A01, F05 | Direct staff endpoint denied without role/MFA |
| A03 | P0 | Own-request reads and guest access/claim design | A01, O01 | Cross-customer/guessing/expired-capability tests |
| A04 | P1 | Account recovery and staff offboarding | A02 | Revoke user/role and confirm API denial |
| C01 | P0 | Boutique/product/variant schema and admin editing | A02, F05 | Staff can create reviewed variants without public leaks |
| C02 | P0 | Photography permission and controlled approved-media provisioning | C01 | Only permitted publishable assets enter the public catalogue bucket; URL boundary verified; private drafts kept outside that bucket |
| C03 | P0 | Publication workflow and sample/live separation | C01–C02 | Only approved real records enter live catalogue |
| C04 | P1 | CSV import dry run with row errors and batch audit | C01 | Duplicate/invalid variant data rejected before publish |
| I01 | P0 | Variant-level Dubai quantities and movement ledger | C01 | Reconcile expected 50 physical units against variants |
| I02 | P0 | Transactional confirm/reserve/release rules | I01, O02 | Two competing last-unit confirmations cannot oversell |
| I03 | P1 | Stock adjustment reasons and made-to-order lead times | I01 | Audited adjustment; no fake Dubai stock for MTO |
| O01 | P0 | Durable order-request endpoint and item snapshots | F05, U02 | Saved request survives refresh/process/network interruption |
| O02 | P0 | Server pricing, validation and idempotency | O01 | Tampered price rejected/recomputed; retries do not duplicate |
| O03 | P0 | Verified WhatsApp destination and truthful continuation UI | O01, business number | Correct destination on mobile/desktop; no false sent state |
| O04 | P0 | Admin inbox and allowed order-state transitions | A02, O01 | New request visible, invalid transitions rejected |
| O05 | P0 | Separate request/payment/fulfilment states and audit | O04, I02 | State history reconciles with stock and actor |
| O06 | P1 | Retry/copy fallback and unconfirmed-request reconciliation | O03–O04 | WhatsApp unavailable/abandoned flow remains recoverable |
| S01 | P0 | Endpoint authorization, CSRF/origin, body limits, safe errors | F02, A01–A03, O01 | Direct HTTP negative matrix with actor/environment recorded |
| S02 | P0 | Distributed abuse limits for auth/order/admin-sensitive flows | F04, O01 | Burst/retry behavior; no in-memory-only production limits |
| S03 | P0 | Secrets/dependency/client-bundle scan and no PII in logs | F01–F02 | Reported scope and actual scan results |
| S04 | P0 | Private/public cache isolation | A01, C03 | Two sessions cannot receive another user's content/token |
| R01 | P0 | Error/uptime monitoring and operational owner | F04 | Deliberate nonproduction failure produces actionable alert |
| R02 | P0 | Database backup/restore and media recovery | F04–F05, C02 | Restore rehearsal with measured outcome |
| R03 | P0 | Staged deployment and rollback rehearsal | F03, R02 | Exact commit/deployment IDs and compatibility evidence |
| Q01 | P0 | Automated domain and integration tests | O02, I02, A02 | Output retained for money, idempotency, concurrency and access |
| Q02 | P0 | Hosted browser test matrix and fixes | U01–U04, O03 | Screenshots/observed steps; defects fixed and retested |
| Q03 | P0 | Real iOS Safari/Android Chrome and WhatsApp checks | Q02, O03 | Actual device names, browsers, results |
| Q04 | P0 | Commercial launch-readiness review | All P0, business policies | Every gate evidenced; no unresolved blocker silently waived |
| P201 | P2 | Payments via hosted payment provider checkout | Q04, new commerce review | Payment/refund/webhook/financial reconciliation specification |
| P202 | P2 | Boutique self-service and role scoping | Q04, operations need | Tenant isolation and reviewed onboarding design |
| P203 | P2 | Automated WhatsApp notifications | Q04, provider approvals | Consent/templates, verified webhooks, durable retries |

## Release-critical dependencies

Live provider configuration → schema/policies → real identity and persistence → staff confirmation/stock integrity → hosted negative tests → recovery and device evidence → production launch.

Frontend design/build work can proceed in parallel with provider setup. Clearly labelled fixtures help preview the experience but cannot satisfy identity, order persistence, stock, or recovery gates.

## Defect handling

Record each defect with scenario, expected/observed result, environment, severity, fix commit, and retest result. Security/access/data-loss/oversell defects block launch. Cosmetic defects may be deferred only when the lead records user impact and follow-up ownership.
