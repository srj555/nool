# nool.

**Different hands. One thread.**

## Production foundation — December 2026

The production-oriented application is in [apps/web](apps/web). It uses Next.js and TypeScript, with consumer and staff routes, a server-only commerce layer and versioned PostgreSQL migrations. The repository root retains the original static prototype as a design reference.

- [Engineering plan and reviewed decisions](docs/production/README.md)
- [Master end-to-end plan](docs/production/plan.md)
- [Latest deployment and test report](docs/production/test-report-2026-12-04.md)
- [10-minute testing guide](docs/production/user-testing.md)
- [Deployment and readiness evidence](docs/production/deployment-readiness.md)
- [Implementation backlog](docs/production/backlog.md)
- [PostgreSQL migrations](supabase/migrations)

Run the application from apps/web with `npm ci`, then `npm run dev`. Run `npm run typecheck`, `npm test` and `npm run build` before release. Configure the environment from the documented example in the application folder; never commit credentials.

**Release boundary:** without a configured backend, approved inventory and verified NOOL WhatsApp destination, the application is a labelled preview. Authentication and order submission fail closed. Sample catalogue records are not actual inventory. A successful UI build is not a production security or business-readiness signoff.

## Original prototype

A mobile-first fashion marketplace prototype connecting independent Kerala artists with customers in the UAE.

Live prototype: https://nool-flax.vercel.app/

### Prototype features

- A compact, persistent NOOL header with a gently animated thread knot.
- Five tabs with independent browsing positions: Home, Explore, Artists, Saved and Bag.
- Search, filters, sorting, artist stories, product galleries and size selection.
- Saved pieces, followed artists, bag variants and preferred size remembered on this browser.
- Shareable views and browser Back/Forward navigation.
- Immediate bag feedback, quantity controls and an Undo action after removal.
- Keyboard-friendly sheets, visible focus, inactive-screen isolation and reduced-motion support.
- A clearly labelled local checkout demo with sample details. Completing it does not place an order, process payment, contact an artist or empty the bag.

Artists, collections, prices, delivery estimates and availability are sample content. WhatsApp actions open a share composer; they do not contact a specific studio or send messages automatically.

### Run and deploy the prototype

The app is a static website. Serve this directory with a static web server, or deploy the repository root to Vercel with no framework, install command or build command. Keep the source files and `img/` directory together.

There are no environment variables, backend services, payment credentials or database dependencies.

### Prototype source map

| File | Responsibility |
| --- | --- |
| `index.html` | Document metadata and declarative screen templates |
| `styles.css` | Base layout, typography and app chrome |
| `app.js` | Catalogue, shopping state, routing and template rendering |
| `experience.js` | Thread motion, focus management and keyboard interaction |
| `experience.css` | Motion, focus and accessibility styles |
| `vendor/` | The original embedded React 18.3.1 runtime, extracted with its licence notices |
| `img/`, `icon.png` | Existing local artwork and application icon |
| `vercel.json` | Static hosting configuration |

### Prototype data and motion

Only non-sensitive shopping choices are stored locally. Checkout names, phone numbers and addresses are kept in memory for the demo. Browsing data belongs to this browser, not a signed-in account; cross-device synchronisation is not implemented.

The knot animates without React state updates on each frame. Reduced motion presents a still thread; background tabs pause the animation. Haptic feedback is used only where the browser supports vibration and must be assessed on a real supported device.
