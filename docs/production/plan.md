# NOOL end-to-end production plan

Updated: 4 December 2026 · Implementation plan and release contract

## 1. Commercial first release

NOOL curates products from three Kerala boutiques and sells to customers in Dubai. The operating target is **50 physical units ready in Dubai**, reconciled by sellable variant. The number of styles may be smaller. Selected products may separately support made-to-order requests with clear lead times.

Customers browse, choose exact variants, submit an order request, and continue to NOOL's WhatsApp Business number. NOOL staff confirms availability, the final delivery arrangement, payment method, and fulfilment. The database is the record of the request and subsequent operator actions.

### Included

- Mobile responsive storefront, boutique stories, category/search/filter navigation, product galleries, size guidance, variant availability, bag, and order-request form.
- Optional customer login and own-request history; guest request flow remains available when the request and follow-up policy is approved.
- Staff `/admin` login, catalogue approval, variant inventory, orders, status management, and audit history.
- Persistent requests with server-calculated prices, idempotency, clear acknowledgement, and explicit WhatsApp continuation.
- Secure hosted application, isolated environments, provider configuration, monitoring, recoverable data, and documented release evidence.

### Deferred

Online card collection, stored payment details, automated vendor payouts, seller self-service, native mobile apps, loyalty, complex promotions, public reviews, AI recommendations, and international fulfilment. Reassess commerce-platform choice before adding complex payment/refund/settlement behavior.

## 2. Customer experience

| Stage | Behavior | Acceptance condition |
| --- | --- | --- |
| Discover | Browse approved boutiques and products; search and filter without login | Unpublished/sample records cannot appear in the live catalogue |
| Inspect | Product photos, material, fit, size information, AED price, source boutique | Selected variant and fulfilment mode are unambiguous |
| Choose | Select size/colour and quantity | Unavailable variant cannot be presented as confirmed stock |
| Bag | Edit quantities, remove/undo, see estimates and delivery conditions | Totals are clearly estimates until server validation; no client price authority |
| Identify | Guest request or optional customer sign-in | Login is usable on mobile; no shared account information |
| Request | Submit validated contact and item information | Server commits the request exactly once for the idempotency key |
| Continue | Show reference and open verified business WhatsApp with short message | Open/click is not shown as sent, delivered, accepted, paid, or reserved |
| Recover | Retry opening WhatsApp or copy reference/message | Request remains recoverable even when WhatsApp is unavailable |
| Follow | Customer sees only their own approved status information | Random/guessed references reveal no personal or order data |

Preserve the compact 56px NOOL header, accessible dialogs, visible focus, independent browsing continuity where practical, and reduced-motion support. Desktop must use the additional width rather than stretch a narrow phone frame indefinitely.

### WhatsApp contract

1. The server validates product/variant IDs, quantities, current publication, current prices, stock rules, and delivery rules.
2. A transaction stores the request and item snapshots. Its acknowledgement is returned only after commit.
3. The UI shows the durable reference and a separate **Continue in WhatsApp** action.
4. The generated message includes the reference and a concise item summary. Avoid full addresses, credentials, or privileged guest access tokens in a WhatsApp URL.
5. The customer must send the message in WhatsApp. The application cannot claim message delivery from a click-to-chat link.
6. Staff reconciles the reference in admin, verifies supply, and records confirmation or rejection.

The target merchant number is held in both server configuration and the private database commerce setting; acceptance must require the verified values to match. The prototype's generic share composer is not an ordering endpoint. Automation through the WhatsApp Business Platform is a later integration with its own consent, webhook, retry, and policy requirements.

## 3. Customer and staff identity

| Actor | Allowed access | Required safeguards |
| --- | --- | --- |
| Anonymous shopper | Published catalogue; limited guest request submission | Server validation, abuse limits, no order lookup by reference alone |
| Customer | Verified identity and own requests/orders | Ownership checks, no access to costs or other customers |
| Catalogue staff | Assigned catalogue tasks | Explicit staff membership, MFA, audit, minimal permission |
| Order operator | Necessary request details, confirmation and fulfilment tasks | MFA, limited customer data, audited state transitions |
| Owner | Operator/catalogue actions; controlled provider setup for staff and business settings | MFA, controlled provisioning, recovery procedure |

Use managed authentication with emailed numeric codes; there are no shared staff passwords. Invited staff must also verify an authenticator code. The application wraps managed-provider tokens in an encrypted server cookie; it does not implement password storage or issue its own identity tokens. That envelope requires expiry, refresh, revocation, size-limit, and rotation review. Public customer registration never grants a staff role. A route redirect is a user-experience feature; server operations and database policies enforce access independently.

The current integration keeps provider access/refresh tokens behind server-mediated endpoints. Customer sessions have an absolute seven-day application deadline; staff access additionally requires a server-registered provider session with an eight-hour deadline and `aal2` verification at the database boundary. Real provider refresh, MFA, revocation, and recovery remain acceptance tests. Staff provisioning and settings changes are controlled provider-console tasks, not an implemented in-app user-management screen.

Guest requests use a random capability in an encrypted HttpOnly cookie, acknowledged before the first order write, with a 30-day deadline. Only its hash is stored against the request. A human-readable reference is not an access credential. The same browser may recover its guest request after sign-in using that capability; the current implementation does not automatically attach a guest request to an account based on matching email.

## 4. Staff operations

The implemented workspace groups **Overview**, **Requests & orders**, and **The collection**, including boutique onboarding and product drafts/publication. A secured inventory-adjustment API exists; a dedicated inventory editor, full product editor, staff administration, and business-settings screens remain backlog items. Initial daily workflow:

1. Review new order requests and unconfirmed WhatsApp handoffs.
2. Match the received WhatsApp reference, verify variant availability and delivery expectations.
3. Accept or reject using an enforced state transition; record the operator and reason.
4. Reserve stock on confirmation and decrement physical stock on dispatch, within database transactions.
5. Verify any externally agreed payment through the operating process. The website records that it collected no payment; it has no payment capture or paid-status editor in this release.
6. Mark fulfilment, dispatch/delivery, cancellation, and release of unused reservations.

Product publication requires complete public information, exact variants, approved retail price, applicable delivery lead time, and photography permission evidence. Wholesale costs and margin calculations stay in staff-only data projections. Do not expose them merely because they sit in a product record.

### Stock policy

An unconfirmed request is not automatically a sale. The implemented rule is that requests do not reserve stock; operator confirmation atomically reserves available stock and explicitly communicates the confirmed quantity. Cancellation releases reservations, while dispatch reduces both physical and reserved counts. Public availability is physical minus reserved quantity. This avoids abandoned WhatsApp handoffs silently holding scarce stock. The business owner must accept the policy before launch, and the storefront must clearly say requests are subject to confirmation.

If short automated holds are introduced, add expiry, transactional creation/release, rate limits, and a bounded cleanup process. Test competing confirmations of the last unit. No implementation may decrement stock with a client-side calculation or a read-then-write sequence without concurrency control.

## 5. Data model and backend responsibilities

| Domain | Required records and invariants |
| --- | --- |
| Boutique | Stable ID, display details, agreement/publication state, internal contacts separated |
| Product | Style identity, public content, category, publication state, media metadata |
| Variant | SKU, size, colour, product ID, fulfilment mode; unique normalized identity |
| Inventory | One implicit Dubai location initially; physical/reserved quantities and auditable movement/adjustment records |
| Pricing | Retail amount/currency, private wholesale cost, explicit rounding; snapshots on request |
| Media | Object key, alt text, permission evidence/status, publication eligibility |
| Request/order | Internal ID, public reference, actor/guest ownership, current state, time and policy version |
| Request items | Variant/product snapshot, quantity, validated unit price, fulfilment/lead-time snapshot |
| Events | Append-only actor/action/time/reason records for material changes |
| Identity | Customer profile and explicit staff membership; no client-controlled role escalation |

Use integer currency minor units. Store timestamps in UTC and present operating dates in Asia/Dubai. Retain the original INR supplier amount and captured conversion assumption when needed, without confusing supplier cost with customer AED price.

Keep catalogue reads cacheable only when public. Customer/admin/auth responses must not enter shared public caches. Keep secrets and privileged adapters out of client bundles. Public endpoints reject invalid quantities, oversized bodies, unknown fields where appropriate, stale IDs, and unauthorized operations with safe errors. The same security-critical ordering, staff-session and abuse policies must hold for directly callable database RPCs; hiding their application routes is insufficient.

## 6. Repository and deployment design

The accepted implementation is one deployable application at `apps/web`. Route handlers/server actions stay thin; validated domain modules and server-only data access handle behavior. See [ADR-001](decisions.md#adr-001-one-deployable-modular-application-for-phase-1).

Keep the existing prototype visible only as reference or explicitly labelled preview. No production database seeds come from its fictional catalogue.

| Environment | Required isolation |
| --- | --- |
| Local | Synthetic fixtures and local/test database; no production keys |
| Preview | Restricted access where business data is present; no production database or real notification destination |
| Staging | Dedicated provider configuration and synthetic test accounts/inventory |
| Production | Approved data, verified merchant configuration, controlled release identity |

Build from the lockfile, run required gates, stage a production-configured deployment, verify it, and then promote. Use expand/contract migrations so the previous application remains compatible during the rollback window. Application rollback does not undo database changes.

## 7. Delivery sequence

| Stage | Engineering outcome | Release gate |
| --- | --- | --- |
| Foundation | Next.js application, dependency locks, module boundaries, CI, env validation | Reproducible build; no secrets; closed state with missing providers |
| Catalogue and design | Responsive approved catalogue contract, detail/bag UX, staff layout | Mobile/desktop accessibility and browsing checks |
| Identity | Customer flow, invite-only staff, MFA, recovery and access policies | Direct API isolation tests against configured provider |
| Orders and stock | Durable requests, idempotency, pricing snapshots, staff confirmation | Duplicate/network/concurrency/failure tests |
| Operations | Catalogue import/publication, inventory ledger, audit, monitoring | Three boutiques; 50 physical units if launch target remains; permissions verified |
| Hosted release | Staging acceptance, real-device checks, backup/restore, rollout | Readiness report contains evidence for every blocking gate |

These are dependency stages, not promised dates. Work can overlap where independent. Root owns final integration; architecture, commerce, security, and QA reviews should each name unresolved blockers rather than silently accepting assumptions.

## 8. Test and launch contract

Required test groups:

- Customer happy path and errors, including unavailable variants, invalid contacts, empty bag, returning from WhatsApp, duplicate submit, and provider outage.
- Anonymous/customer/staff direct endpoint access; customer-to-customer isolation; role revocation; MFA enforcement; login/recovery abuse controls.
- Price tampering, stale price, integer/quantity bounds, idempotency replay, and competing confirmation of the last unit.
- Catalogue permission/publication, stock adjustments, made-to-order lead times, archive/unpublish behavior, and import dry run.
- Responsive checks at 320, 390, 768, and wide desktop; real iOS Safari/Android Chrome; keyboard, focus, screen-reader essentials, reduced motion.
- Deployment configuration, secret/client-bundle checks, dependency review, monitoring, database restore, media restore, and rollback rehearsal.

Log each test as **pass, fail, blocked, or not run**, with environment and evidence. Browser simulation, mocked provider checks, and real provider checks are distinct. “All scenarios” means the explicit agreed test matrix, not a claim that every possible behavior has been tested.

## 9. Business inputs needed before accepting real orders

Verified merchant WhatsApp number; final domain; named staff accounts and operational owner; licensed business identity and published policies; actual boutique inventory and photography rights; delivery areas/prices/timings; payment/confirmation/cancellation policy; data retention; provider region and commercial budget.

Implementation and a clearly closed preview can proceed while these inputs are pending. Do not fabricate them, silently substitute the user's personal number, or represent a frontend deployment as a commercially ready store.
