# Recovered catalogue pilot: reuse audit

Reviewed: 4 December 2026 · Read-only source review

Source inspected locally: recovered earlier preview under `prior-preview/source`, including README, phase-one pilot plan, `api/pilot.js`, and `supabase/migrations/0001_pilot.sql`. No external service was mutated by this audit. No real database connection was established.

## Conclusion

**Reuse selected patterns and product lessons; do not adopt the pilot as a finished commerce backend.** The recovered implementation is a catalogue-only supplier/operator pilot. It intentionally has no orders, checkout, customer accounts, or payments. It does not meet the newly authorized WhatsApp ordering scope without substantial additions.

The source is more substantial than the public main branch, but it does not prove that its SQL, auth, storage, or tenant isolation ever ran against the hosted provider. Its own rollout plan requires that evidence.

## Useful patterns to preserve

| Pattern observed | Value |
| --- | --- |
| Disabled/missing backend returns a closed 503 state | Prevents synthetic fallback from masquerading as a live catalogue |
| `__Host-` secure, HttpOnly, strict cookie for the pilot access token | Clear server-managed session boundary for that narrow pilot |
| Explicit origin allowlist on mutations | Useful request-origin protection alongside a complete CSRF design |
| Membership fetched through user-scoped database access | Role removal can affect subsequent operations |
| Private storage plus publication/ownership checks before proxying media | Unpublished media is not intentionally public |
| Images decoded and normalized to WebP, dimensions/body size bounded | Sensible upload handling; strips metadata during re-encoding |
| SQL constraints, grants, row-level policies and transition guard | Defense beyond disabled UI controls |
| Public catalogue function returns an explicit field set | Reduces accidental private-field exposure |
| Published content and stock-availability edits have separate rules | Protects operator-approved catalogue content from arbitrary later edits |

These are observed design elements, not a statement that the whole implementation is secure or live-tested.

## Gaps against the present production goal

| Gap | Consequence |
| --- | --- |
| Size array and one availability label per product | No variant stock, physical inventory reconciliation, or stock concurrency |
| No order/request tables or endpoints | No durable request, idempotency, price snapshot, history, or WhatsApp reference |
| Supplier/operator roles only | Does not implement customer identities or current NOOL staff permission model |
| Operator MFA and recovery deferred in old plan | Cannot satisfy current staff security gate |
| One photo per product, no permission/audit schema | Insufficient production catalogue governance and gallery model |
| No stock movement or append-only action ledger | Difficult to reconcile inventory and operator changes |
| Manual auth session with up-to-one-hour access token and no refresh | Needs deliberate expiration, recovery and revocation UX before adoption |
| Provider rate limit passthrough, no observed app-wide durable abuse controls | Does not establish protection for order or upload abuse at production scope |
| Orphan image cleanup and restore deferred | Does not establish recoverable media operations |
| Public output capped at 100 products | Pilot limitation should not silently become a permanent commerce assumption |
| Old plan says 50 SKUs and private repo prerequisite | Superseded: current target is 50 physical Dubai units; code can remain public if business data/secrets are excluded |

## Migration recommendations

1. Keep the current Next.js application architecture and implement a documented provider adapter rather than copying the monolithic `action=` handler verbatim.
2. Reuse validation goals, safe image-normalization behavior, server membership verification, and controlled public projections where appropriate.
3. Write new versioned schema for products, variants, stock, requests/items, permissions, and events. Do not apply the pilot migration to a nonempty production database without a reviewed migration plan.
4. Keep real publication/permissions outside prototype fixtures. Do not promote recovered sample images or records without rights and inventory evidence.
5. Keep tests that demonstrate invariants, but rewrite them against the new interfaces and execute hosted-provider cases before claiming migration completion.
6. Treat the December 1 UX evidence as regression context only. Rerun the new responsive/auth/order experience and preserve fresh evidence.

## Review disposition

Pattern reuse: **accepted**. Wholesale backend reuse: **not recommended**. Hosted authentication/storage readiness: **unverified**. Production commerce readiness: **not established**.
