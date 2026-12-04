# NOOL deployment and test report

Date: 4 December 2026, Dubai time.

## Release result

**Closed preview delivered; commercial order acceptance remains blocked.** The application has a successful production build, 24 passing local automated tests, and hosted visual/interaction checks. It deliberately uses a labelled sample catalogue and disables real sign-in, staff mutations and order submission while provider configuration is absent.

Final narrow-screen retests and deployment verification are complete for the exercised preview scenarios. This report distinguishes implemented source, local database tests, hosted browser behavior, and real-provider acceptance.

## Application identity

| Item | Value |
| --- | --- |
| Repository | [srj555/nool](https://github.com/srj555/nool) |
| Draft pull request | [PR #1](https://github.com/srj555/nool/pull/1) |
| Branch | `production/architecture-plan-2026-12-04` |
| Application | `apps/web` |
| Application revision for final retest | `73dc720378b0663cce08b2f423a2c22b4c80be06` |
| Preview deployment | `dpl_8uZYc6gdfXWpP5ruZuosU5xdSZyJ` |
| Preview URL | https://nool-eh1uccqc7-tara-1d42.vercel.app/ |
| Deployment state | **READY**, observed through Vercel deployment API |
| Runtime selection | Next.js 16.5.0, React 19.3.1, Node 24.x; Vercel function region `bom1` |
| Existing public prototype | https://nool-flax.vercel.app/ — no production promotion performed |

The final application revision adds two focused visual-QA corrections after `cd48cde`: contained filter scrolling and documented Next.js sticky-header/smooth-scroll compatibility. Documentation evidence may be committed after this application revision without changing the deployed application.

## Automated verification

| Check | Result | Evidence and limits |
| --- | --- | --- |
| Strict TypeScript | PASS | `npm run typecheck` on the reviewed integration |
| Domain/API/cryptography suite | PASS | 7 tests in `apps/web/tests/backend-domain.test.ts` |
| Database migration and commerce invariants | PASS | 17 tests in `apps/web/tests/database.test.ts` |
| Total automated tests | **24 PASS, 0 FAIL, 0 SKIPPED** | Root reran `npm test`; approximately 4.4 seconds on the local test host |
| Optimised production build | PASS | `npm run build`; all application routes compiled |
| Production dependency audit | PASS | `npm audit --omit=dev --audit-level=high --json`: zero known vulnerabilities reported at audit time |
| GitHub Actions | PASS on reviewed integration | [NOOL quality run 47354779359](https://github.com/srj555/nool/actions/runs/47354779359) passed on final application revision `73dc720` |
| Whitespace / patch check | PASS | `git diff --check` |
| Independent architecture review | CLOSED-PREVIEW ACCEPTED | AR01–AR20 resolved in source; real-provider gates remain open |

The SQL suite executes the actual migration in PGlite with synthetic Supabase identities/claims. It tests price tampering, immutable snapshots, ownership, guest recovery, global idempotency, restricted RPCs, launch/rate gates, staff role/MFA/session limits, physical/reserved stock, cancellation, dispatch, stale versions, expiry, catalogue-role PII isolation, publication guards and multi-line transaction rollback. The API regression also blocks request creation and suppresses old-receipt WhatsApp links when database and environment merchant numbers disagree.

**Concurrency limit:** PGlite serializes statements. The final-unit test verifies the invariant under competing sequential attempts; it does not prove behavior under simultaneous independent connections to hosted PostgreSQL. Actual auth tokens, email, MFA provider behavior, recovery and device handoff are not validated by these local tests.

## Hosted visual and interaction QA

Initial desktop checks ran on application revision `9dd952d`; integrated regressions ran on `cd48cde`, `54b5d21` and the final delivered revision `73dc720`. Layout-only follow-ups did not change the verified API/domain implementation. Responsive checks use the actual application in a controlled-width frame. A 320px frame has a 303px content area in this browser because of its scrollbar. These are browser-layout tests, not physical iPhone/Android tests.

| ID | Scenario | Observed result | Status |
| --- | --- | --- | --- |
| V01 | Desktop home and shop | Images, editorial layout, navigation and sample disclosure render | PASS |
| V02 | Search with no match, then clear | Empty result guidance appears; clearing restores products | PASS |
| V03 | Price sorting | Ascending prices 119, 129, 149, 159, 189, 219 AED; descending dresses 219 then 189 | PASS |
| V04 | Save a piece, then Saved filter | Saved selection shows the expected product | PASS including reload on `54b5d21` |
| V05 | Add without a size | Helpful size error appears and focus moves to size group | PASS |
| V06 | Fit guide keyboard behavior | Escape closes the dialog and returns focus to its trigger | PASS |
| V07 | Same variant twice and another size | Identical variant merges; different size remains a separate line | PASS |
| V08 | Bag totals and quantity change | 2 × 119 plus 1 × 119 = 357 AED; reducing quantity gives 238 AED | PASS |
| V09 | Reload bag | Both selected variants and quantities persist | PASS |
| V10 | Remove all pieces | Empty bag and collection link render correctly | PASS |
| V11 | Preview checkout | Ordering is disabled; no fabricated request/reference or sent-message claim | PASS |
| V12 | Customer account while unconfigured | Clear unavailable notice and disabled email form; no invented identity | PASS |
| V13 | Staff sign-in while unconfigured | Separate invitation-only entry, disabled form, no staff data | PASS |
| V14 | 390px home/product/bag | Navigation and actions usable; observed content width equals scroll width | PASS |
| V15 | Mobile navigation and dress filter | Bottom navigation works; dress filter shows two products | PASS |
| V16 | Product/back with filter and sort | Dresses plus descending sort survive product navigation and browser Back | PASS on integrated revision |
| V17 | Mobile sort layout | Sort control occupies its own row, no longer overlaps images | PASS on integrated 320px revision |
| V18 | 320px filter-row overflow | 4px overflow corrected; final content width and scroll width both 303px | PASS |
| V19 | Variant-specific accessible controls | Hosted labels distinguish Sunday in Linen size S from M, with colour | PASS |
| V20 | 320px/390px/tablet final layout | 320/390px bag, 768px product and 1280px home render without horizontal overflow | PASS |
| V21 | Unknown page and unavailable request | Branded not-found page and safe unavailable/private-request screen; no record disclosure | PASS |
| V22 | App runtime errors | No application-origin console error observed in the final mobile/tablet/desktop navigation flow; unrelated extension errors excluded | PASS within observed flow |
| V23 | Boutique profile to filtered shop | Maya Studio opens its two example pieces and clear-filter control | PASS |
| V24 | Sticky-header title and Back | Final bag title top 125px / header bottom 93px at 320; title 117px / header 85px at 390; browser Back still reaches product | PASS |

Final measured content/scroll widths were 303/303px at the 320px frame, 373/373px at 390, 751/751px at 768, and 1263/1263px at 1280. The gaps reflect this browser's scrollbar. Images were visibly loaded on the product/bag; the final home hero reported complete with nonzero natural width. No physical-device or load-performance claim follows from these observations.

## Hosted API observations

API observations were captured on the initial and integrated previews; the later layout-only revisions preserve that API code. The protected preview was accessed through an authorised temporary Vercel share mechanism. No authentication secrets or share tokens are recorded here.

| Endpoint / behavior | Observed result |
| --- | --- |
| `GET /api/config` | 200; `mode: preview`, `catalogueSource: sample`, ordering/auth/staff-auth all false |
| `GET /api/auth/session` | 200; unauthenticated, user null, staff null |
| `GET /api/admin/dashboard` | 503 with safe setup message; no dashboard/customer payload |
| `GET /api/requests/<synthetic UUID>` | 503 with safe setup message; no request/customer payload |
| Private response headers | `private, no-store`, nosniff, no-referrer and noindex present |
| Content security policy | Per-response nonce, self-origin connections, object-src none and framing restrictions observed |

These responses demonstrate fail-closed behavior without configuration. They do not replace authenticated cross-account access tests against a real provider.

## Defects found and corrected

| ID | Finding | Correction / validation |
| --- | --- | --- |
| D01 | Array sorting method was incompatible with configured TypeScript library | Use a copied array with `sort`; typecheck and build pass |
| D02 | Shop filters/sort did not survive back/reload | Mirror state in URL; hosted browser Back regression passes |
| D03 | Mobile sort floated over the first product row | Place it in the mobile tools layout; hosted 320px regression passes |
| D04 | Multiple sizes shared identical screen-reader bag-control names | Include product, size and colour; final hosted retest passes |
| D05 | Narrow filter margin exceeded the page by 4px | Contain horizontal scrolling within the row; final hosted retest passes |
| D06 | Quantity label read “1 pieces” | Singular/plural expression corrected |
| D07 | First-response loss and reload could undermine request recovery | Establish guest identity before creation, retain an opaque retry key, enforce global idempotency and allow proof-bound recovery |
| D08 | API-only checks could be bypassed through direct provider RPC | Add independent database launch/rate/role/MFA/8h-session gates; SQL negative tests pass |
| D09 | Stock accounting blurred physical and allocated units | Separate physical/reserved counts, with atomic reserve/release/dispatch and rollback; SQL tests pass |
| D10 | Existing UI data could outlive a principal change | Key account/admin data to user and role; discard stale results |
| D11 | A changed merchant number could produce the wrong WhatsApp handoff | Match the verified database/environment destination before writes or handoffs; targeted regression passes |
| D12 | Mobile navigation could place the new page title behind the sticky header | Add the documented `data-scroll-behavior` marker and scroll padding; 320/390px regression and Back pass |

Full source-review observations are recorded in [integration-review.md](integration-review.md). Code-level fixes to provider-dependent flows remain subject to real integration testing.

## Explicitly blocked / not run

- Live Supabase project provisioning, migration and chosen key mode.
- Real customer OTP delivery, provider token refresh/revocation and recovery.
- Live staff enrolment/TOTP, membership removal and browser session expiry.
- Real guest/account order persistence and interrupted-response recovery over the network.
- Concurrent confirmations from separate hosted database connections.
- Approved storage permissions, derivative-image processing, private originals and media restoration.
- Physical WhatsApp Send and receipt on the real merchant number; no outbound messages sent.
- Physical Android/iPhone keyboard, safe areas, scrolling and app handoff.
- Production load/latency targets, penetration testing, backup restoration and incident/rollback drills.
- Real boutique agreements, photography approvals, verified physical inventory, and business/policy acceptance.

## Testing and activation

Use [user-testing.md](user-testing.md) for a short walkthrough and [supabase/README.md](../../supabase/README.md) for provider activation. No shared demo admin password exists. Customer email OTP and invited staff email OTP plus authenticator verification are enabled only after real setup.

**Release disposition:** keep this as a protected review preview. The public production alias was not switched, and real commerce is not enabled.
