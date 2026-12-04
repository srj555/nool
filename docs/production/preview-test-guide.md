# How to review the NOOL deployment

Updated: 4 December 2026

Use the deployment URL supplied in the release message. This guide separates what can be reviewed immediately from the tests that require the dedicated database/auth service, staff membership, and merchant WhatsApp number.

## Access points

| Area | Route on the supplied deployment |
| --- | --- |
| Customer home | `/` |
| Explore products | `/shop` |
| Boutiques | `/boutiques` |
| Bag | `/bag` |
| Customer sign-in | `/login` |
| Customer account | `/account` |
| Staff sign-in | `/admin/login` |
| Staff workspace | `/admin` |
| Saved request | `/request/<the returned request ID>` |

These route files are present in the integrated application. The deployment/readiness report records which routes were exercised on the exact delivered build.

### Login expectations

There is no shared administrator username or password. Customer sign-in uses an email code. Staff access uses the invited staff email, the emailed code, and an authenticator code. The business owner must provision staff membership through the controlled setup process; registering as a customer never grants admin access.

When the identity provider has not been configured, sign-in controls should remain unavailable and explain that accounts are being prepared. That is the expected secure preview behavior. Do not enter real customer data into sample flows or interpret an unconfigured screen as a completed login test.

## Ten-minute preview walkthrough

| Step | What to do | Expected result |
| --- | --- | --- |
| 1 | Open Home on desktop, then narrow the browser to a phone width | Header, text, photos, navigation and buttons fit without horizontal page overflow |
| 2 | Open Explore, search a product term, change available filters | Results and empty-result states are understandable; clearing filters restores the catalogue |
| 3 | Open a product and inspect its images, boutique, material, sizes and fulfilment label | Product details remain readable; sample status is visible wherever applicable |
| 4 | Choose a size/variant and add it to the bag | Correct variant appears, bag count updates, and no real order is created |
| 5 | Add another size of the same product | Sizes remain separate bag lines |
| 6 | Change quantity, then remove a line | Quantity limits hold and subtotal updates; unavailable variants have a recovery path |
| 7 | Refresh the page and return to Bag | Non-sensitive shopping choices remain on this browser where browser storage is available |
| 8 | Save a piece with the heart control, then open saved pieces | Saved state is consistent and clearly belongs to the current device |
| 9 | Open customer sign-in and staff sign-in | Missing-provider mode explains that sign-in is not open; staff data is never exposed |
| 10 | Try to proceed with the sample bag | Ordering remains closed; no fake order reference, payment, reservation, or sent WhatsApp message appears |

Also use the keyboard: Tab through controls, activate buttons, check visible focus, and close any dialog with Escape. Turn on the operating system's reduced-motion preference and verify the knot/animations respect it.

The `/qa` helper, when deliberately enabled for review, displays actual application routes inside fixed-width iframes. It is a layout aid. It does not prove touchscreen behavior, mobile browser quirks, physical safe-area handling, or the WhatsApp application handoff.

## Provider-dependent acceptance tests

These tests are **blocked until the dedicated nonproduction service and test identities are configured**. Use synthetic customers/inventory and an authorized test merchant destination. Do not label them passed based on fixture data or source review.

| Test | Procedure | Expected result |
| --- | --- | --- |
| Customer identity | Request an email code, test wrong/expired code, then sign in correctly | Errors are safe; correct identity appears; logout clears local session |
| Staff identity | Sign in as invited staff; attempt workspace before MFA; complete MFA | Staff API and UI deny access until required verification completes |
| Staff session expiry | Expire the registered 8h session and retry the workspace/direct RPC | A new email sign-in is required; an old MFA claim does not extend the staff session |
| Uninvited account | Sign in with a normal customer and open staff URL/direct API | No staff data or mutation capability |
| Customer isolation | Create requests using two test customers; attempt the other's ID | Each account sees only its own permitted request data |
| Guest privacy | Create as guest and open the returned request on same browser, then another browser | Same-browser capability works; unrelated browser/reference alone fails |
| Durable request | Submit a valid bag | A committed reference appears and remains available after refresh |
| Ambiguous network failure | Interrupt the response after submission, retry and refresh as directed | No duplicate request; ownership/recovery remains available |
| Guest-to-account retry | Lose a guest response, sign in in the same browser, then retry the same pending request | The saved guest request can be recovered with the existing guest capability; no second order is created |
| Price change | Change a variant's server price after it was added to the bag | Customer sees a conflict/review step; old client total is not silently accepted |
| Stock race | Confirm two requests competing for the last physical unit | Only one can reserve that unit; other request receives a clear conflict |
| WhatsApp | Continue from a saved request | Correct business chat opens with reference; user still taps Send |
| Destination mismatch | Configure different test WhatsApp numbers in the DB and application environment, then try a direct request POST | New request acceptance stays closed until the verified destination matches |
| WhatsApp unavailable | Block the handoff or return without sending | Saved request remains; copy/retry works; no false sent/accepted state |
| Quote and confirmation | Operator records delivery quote and verified customer acceptance | State transition and final quote are recorded; stock changes atomically |
| Role removal | Remove staff membership while session remains open | Next protected operation is denied |
| Provider outage | Disable service access in the test environment | Clear error; no fake success, stock change or personal-data leakage |
| Recovery | Restore test database and catalogue media; rehearse rollback | Measured evidence shows recoverability and compatible application rollback |

## Real-phone acceptance

Test the supplied deployment on an actual iPhone with Safari and an Android phone with Chrome. Check browser chrome/safe areas, touch targets, image loading, keyboard opening, form scrolling, back navigation, clipboard behavior, and WhatsApp opening/returning. Record device model, OS/browser version, date, and result. Desktop resizing is recorded separately.

## Report an issue

Record: route, device/browser, action, expected behavior, observed behavior, screenshot if useful, and whether you were in sample preview or configured test mode. Avoid including full customer addresses, authentication codes, session tokens, or private supplier records in screenshots or GitHub issues.

The release report should state exactly which matrix rows passed, failed, remained blocked, or were not run. It should not claim every possible scenario was tested.
