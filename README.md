# nool.

**Different hands. One thread.**

A mobile-first fashion marketplace prototype connecting independent Kerala artists with customers in the UAE.

Live prototype: https://nool-flax.vercel.app/

## This version

- A compact, persistent NOOL header with a gently animated thread knot.
- Five tabs with independent browsing positions: Home, Explore, Artists, Saved and Bag.
- Search, filters, sorting, artist stories, product galleries and size selection.
- Saved pieces, followed artists, bag variants and preferred size remembered on this browser.
- Shareable views and browser Back/Forward navigation.
- Immediate bag feedback, quantity controls and an Undo action after removal.
- Keyboard-friendly sheets, visible focus, inactive-screen isolation and reduced-motion support.
- A clearly labelled local checkout demo with sample details. Completing it does not place an order, process payment, contact an artist or empty the bag.

Artists, collections, prices, delivery estimates and availability are sample content. WhatsApp actions open a share composer; they do not contact a specific studio or send messages automatically.

## Run and deploy

The app is a static website. Serve this directory with a static web server, or deploy the repository root to Vercel with no framework, install command or build command. Keep the source files and `img/` directory together.

There are no environment variables, backend services, payment credentials or database dependencies.

## Source map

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

## Data and motion

Only non-sensitive shopping choices are stored locally. Checkout names, phone numbers and addresses are kept in memory for the demo. Browsing data belongs to this browser, not a signed-in account; cross-device synchronisation is not implemented.

The knot animates without React state updates on each frame. Reduced motion presents a still thread; background tabs pause the animation. Haptic feedback is used only where the browser supports vibration and must be assessed on a real supported device.
