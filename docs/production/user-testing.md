# NOOL preview: how to test

Updated: 4 December 2026, Dubai time.

This preview is a production-build foundation, with an explicitly labelled sample catalogue. It is not open for real orders. See the deployment and test report for the exact tested revision and live preview link.

## Access

**Latest tested preview:** [Open NOOL](https://nool-eh1uccqc7-tara-1d42.vercel.app/). Application revision `73dc720`.

Use the protected preview URL recorded in the latest test report. If Vercel asks you to sign in, use the account that owns the NOOL project. The existing `https://nool-flax.vercel.app/` address is the earlier static prototype until a verified production promotion is recorded.

| Area | Path on the preview | What to check |
| --- | --- | --- |
| Home | `/` | Navigation, images, collection links, mobile bottom navigation |
| Collection | `/shop` | Search, category filters, sorting, favourites |
| Boutiques | `/boutiques` | Sample profiles and links to filtered collections |
| Shopping bag | `/bag` | Variant selection, quantities, removal, reload persistence |
| Customer sign-in | `/login` | Clear setup status; no misleading successful sign-in |
| Customer account | `/account` | Signed-out state; no private data exposed |
| Staff sign-in | `/admin/login` | Separate staff entry and setup status |
| Staff workspace | `/admin` | Authentication gate; no unauthorised data |
| Shopping guidance | `/help` | Clear explanation of saving a request then sending WhatsApp |
| Narrow-width preview | `/qa?width=390&path=/` | Actual app in a 390 px test frame; also choose 320, 768 or 1280 px |

## Test on your phone

1. Open the preview in Chrome or Safari. Read the sample-collection notice.
2. Use the mobile bottom navigation: Home, Explore, Boutiques, You and Bag. Confirm the page remains easy to scroll and no content goes sideways.
3. Search for a piece, select a category, change the price sort, and open a product. Use Back and check whether your collection state is preserved.
4. Tap the heart on a product. Open Saved from the collection and confirm that the same product appears. Refresh and check that the saved selection remains.
5. Open a product and tap Add before choosing a size. Expect a helpful size prompt. Choose a size, add it, and open Bag.
6. Increase and decrease its quantity. Add the same variant again; it should become one line with the combined quantity. Add another size; it should be a separate line.
7. Refresh Bag. Your selected pieces should remain. Remove every line and check the empty-bag message and collection link.
8. In the sample preview, expect **Ordering opens soon**. No order should be submitted and WhatsApp must not show a fabricated order reference.
9. Open customer and staff sign-in. With providers unconfigured, expect a clear unavailable/setup message. There is no shared demo admin password.
10. Open `/admin` in an incognito/private window. Expect the sign-in or setup gate, with no order or customer information.
11. Open an unknown path. Expect a useful not-found page with a way back to shopping.

## Test on a computer

Repeat the shopping flow at desktop width. Use Tab, Shift+Tab, Enter and Escape through navigation, search, filters, size selection and the size guide. Confirm visible keyboard focus and that the dialog closes and returns focus correctly. Use the `/qa` page to inspect 320, 390, 768 and 1280 px layouts. Browser framing is not a substitute for checking real iPhone/Android devices.

## Provider-dependent acceptance tests

These require an actual configured backend, merchant number and invited staff account; they are not passed by the sample preview.

1. Sign in as a customer using an emailed code, then sign out and verify that private account access ends.
2. Sign in as invited staff, enrol/verify an authenticator, and confirm that an ordinary customer cannot enter the staff workspace.
3. Publish a real approved catalogue item with a verified SKU, size, price and Dubai stock count.
4. Submit one guest request. Confirm it is saved exactly once before the merchant-specific WhatsApp link is offered. Tap Send in WhatsApp and verify receipt on the merchant phone.
5. Retry after an interrupted response and refresh. Check that the same request can be recovered without duplicate creation.
6. Quote delivery and the final total as staff, obtain customer acceptance, and confirm. Competing confirmation for the final stock item must fail without overselling.
7. Try changing submitted price, viewing another customer's request and calling staff actions as a customer. Each attempt must be rejected.
8. Exercise cancellation, fulfilment, inventory reconciliation, session expiry, staff revocation and provider outages.

## Report an issue

Record the preview URL, device/browser, page, steps, expected result, actual result and a screenshot. Use sample data while testing. Do not put customer contact details, authentication codes or credentials in a public GitHub issue.
