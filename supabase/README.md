# Database and identity activation

The migration defines a production foundation. It has been exercised against a local PostgreSQL/WASM runtime using synthetic identities. **It has not been applied to a live Supabase project in this task.** The deployed preview must continue to show example catalogue data and reject live account/order writes until managed services are provisioned and validated.

## Apply and verify

1. Provision separate staging and production Supabase projects under the business owner's account. Record the chosen region, processor agreements, backup configuration and owner access. Do not put secrets in Git or chat.
2. Apply `migrations/202612040001_commerce_foundation.sql`, then `migrations/202612130001_admin_operations.sql`, through the authenticated Supabase migration workflow. Run them once, in order, on an empty NOOL project; they are not idempotent reset scripts. Preserve their recorded migration versions.
3. Put the values named in `apps/web/.env.example` in each corresponding deployment's environment. `APP_ORIGIN` is an exact trusted HTTPS origin. Only project hosts under `*.supabase.co` are accepted; custom provider domains require a reviewed code change. HTTP calls reject provider redirects.
4. Configure production SMTP and the Supabase email template to include the numeric `{{ .Token }}`. The UI accepts email OTP codes; an unmodified magic-link-only template does not meet this contract. Verify delivery, expiry, resend controls, wrong-code handling and account recovery using the actual provider.
5. Create the owner's managed identity, verify its email, then add its user UUID to `public.staff_members` with role `owner` using the protected provider administration console. There is no public staff signup or role assignment API. Staff use a fresh email OTP followed by TOTP enrolment/verification. Document owner identity verification and lost-factor recovery before launch.
6. Successfully completed server-managed OTP login registers a staff session in `private.staff_login_sessions`, linked to the provider JWT `session_id`, with an eight-hour maximum. Admin RPCs require that unexpired registration, current active staff membership and `aal2`. Public clients cannot register these sessions. Do not extend expired staff sessions manually to bypass sign-in.
7. Create a public Supabase Storage bucket named `catalogue`. Staff upload product photographs from the admin product screen; the server checks the file is a JPEG, PNG or WebP of at most 4 MB and stores it at `products/<random id>.<ext>` with the secret key. It does not scan for malware, strip metadata or resize, so export web-sized photographs without location data before uploading. A public bucket exposes every object whose URL is known. Private originals, draft photographs, agreement evidence and model consents belong in separate private storage. Configure object permissions and backup/restore separately from PostgreSQL backups.
8. Create verified boutiques and draft products through the admin UI. Owner acknowledgement of a seller agreement is required for an active boutique. Publishing requires active non-example boutique, approved photography, at least one image and active variants. Record real agreement/image permission evidence in the operational system; an acknowledgement checkbox is not that evidence.

## Admin workspace

`/admin` is one workspace with tabs filtered by role:

- **Owner:** everything, including team, settings, boutique costs and margins.
- **Operations:** today, orders (quote, confirm, pack, dispatch, deliver, cancel), stock counts and activity.
- **Catalogue:** today, products (including CSV import of drafts and photo upload), stock counts, boutiques and activity.

Every change goes through a role-checked database function and writes an audit event, shown under Activity. Stock changes always record a reason. Wholesale and landed costs are visible to owners only. Adding a team member requires that person to have signed in once so their account exists; an owner cannot demote or deactivate themselves or the last owner.

## Demo mode

Set `NOOL_DEMO_MODE=true` with the Supabase values empty (`npm run demo` locally) to run a practice store. The app then runs both migrations in an in-memory PGlite database seeded with made-up boutiques, 43 units of stock and orders at every stage. The admin page offers Owner, Operations and Catalogue buttons in place of sign-in, the banner says it is practice data, and the WhatsApp button points to a placeholder number. Email sign-in and photo upload are switched off. Data resets whenever the server restarts, and on serverless hosting each instance has its own copy, so treat it as a walkthrough, not a test of persistence. Never enable it on a deployment that serves real customers.

## Deliberate ordering activation

Ordering has two independent gates, both initially closed:

- App environment: `NOOL_COMMERCE_ENABLED=true` and a valid `NOOL_WHATSAPP_NUMBER`.
- Private database row: `private.commerce_settings.enabled=true` with the same confirmed business number in `whatsapp_number`.

Use the authenticated provider console/migration owner to set the database gate only after the launch checklist passes. The public config endpoint compares the database number to the environment number. The database create-request RPC enforces its own gate and rate limit, so an authenticated caller cannot bypass launch controls by skipping the website API. Disable the database gate immediately to stop requests from all clients. Disable the environment gate as well to update the storefront experience.

## Inventory semantics

`stock_on_hand` is the number of physical units. `reserved_quantity` is the subset committed to confirmed/packed orders. Public availability is `stock_on_hand - reserved_quantity`.

- A request or WhatsApp opening reserves nothing.
- Confirmation of an accepted quote atomically increases reservations.
- Cancellation before dispatch releases reservations once.
- Dispatch reduces physical and reserved units together.
- Delivery does not decrement stock again.
- A staff recount cannot reduce physical stock below current reservations.

Variant locks are acquired in stable ID order. Database functions fail as a transaction, so a later item shortage rolls back earlier line reservations. Quotes use the immutable item price snapshot created after per-line server-price comparison; confirmation honours that snapshot plus the quoted shipping charge. Requests expire after 24 hours and require a new request thereafter.

## Guest recovery and idempotency

The client must establish a secure guest cookie through `POST /api/guest/session` before creating a request. It retains a pending random idempotency UUID across ambiguous retries. Idempotency UUIDs are globally unique; the original guest cookie can recover a committed request even after signing in. A key alone cannot retrieve a request. Account matching by an unverified email or phone is never used. Clearing cookies may remove the customer's guest recovery capability; operations can assist after verification.

## What the local tests verify

The Node test suite runs the actual SQL migration inside PGlite with synthetic Supabase roles/auth claims. It verifies exposed projections, private-schema denial, ownership, direct-RPC launch/rate controls, role/MFA/session checks, price snapshots, idempotency, reservation/dispatch/cancellation arithmetic and rollback conditions. PGlite serializes its statements; a final-unit test is an invariant check, **not** a hosted multi-connection concurrency stress test.

Still required before real commerce: actual Supabase auth and MFA integration, real SMTP, browser cookie/CSRF behavior against that provider, storage permissions and approved media processing, separate-connection concurrent database tests, backups plus an isolated restoration, monitoring/alert routing, real business-number WhatsApp receipt on physical devices, and business/privacy/legal acceptance. Do not claim these gates passed from a local suite.
