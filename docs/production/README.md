# NOOL production delivery

Updated: 4 December 2026 · Business timezone: Asia/Dubai

**Objective:** move the NOOL experience into a maintained application with a responsive customer storefront, secure customer and staff access, durable order requests, and WhatsApp-assisted confirmation. The first commercial release is a NOOL-operated reseller with three boutiques and a target of 50 physical units available in Dubai.

The user authorized implementation, deployment, browser review, testing, and fixes after the initial architecture planning. Authorization to implement does not establish that infrastructure or launch evidence already exists.

## Read in this order

| Document | Purpose |
| --- | --- |
| [Production plan](plan.md) | Scope, journeys, backend responsibilities, phases, ownership, launch gates |
| [Architecture decisions](decisions.md) | Current implementation choices and alternatives |
| [Delivery backlog](backlog.md) | Testable work items with dependencies and completion evidence |
| [Deployment and readiness report](deployment-readiness.md) | Environment facts, deployment record, known blockers, test and release evidence |
| [Preview test guide](preview-test-guide.md) | Customer/staff routes and repeatable review steps |
| [Prior preview audit](prior-preview-audit.md) | What can be reused from the recovered catalogue pilot |
| [Integration architecture review](integration-review.md) | Concrete code/configuration observations and their release status |
| [Independent architecture review](architecture-review-2026-12-04.md) | Earlier review and primary documentation references |

## Current architectural baseline

One deployable Next.js application at `apps/web`, with routes under `src/app`, shared UI under `src/components`, server adapters under `src/lib/server`, browser helpers under `src/lib/client`, and validated contracts in `src/lib/contracts.ts`. Public/customer and `/admin` routes have separate access boundaries. Business modules and data access stay behind server boundaries. PostgreSQL/Auth/Storage are managed services once provisioned. The single-app decision supersedes the earlier review's preferred two-app topology; see ADR-001.

The existing static prototype remains reference material during implementation. Its sample artists, products, prices, follower counts, and delivery estimates are not approved inventory. The December 1 UX acceptance remains useful for regression coverage, but is not evidence for authentication, stock integrity, or order persistence.

## Status semantics

- **Implemented:** code exists and is connected to the intended route/module.
- **Verified locally:** named checks passed in the documented local environment.
- **Verified on hosted preview:** named checks passed on the recorded deployment.
- **Verified against live provider:** tests passed against the named configured service and appropriate nonproduction data.
- **Production ready:** all launch gates passed and the release record identifies the exact deployed commit and operational owners.
- **Blocked:** a required dependency or verification is absent. A mocked or closed state does not resolve a live-provider blocker.

At documentation creation, no live database configuration had been verified. Check the readiness report for the latest observed state. Never imply that a successful frontend deployment demonstrates successful backend provisioning.

## Delivered preview evidence

- [Latest deployment and completed scenario report](test-report-2026-12-04.md)
- [User testing guide with current preview link](user-testing.md)
- [Provider activation instructions](../../supabase/README.md)
