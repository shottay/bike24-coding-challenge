# Bike Bundle Configurator

Small Next.js app for the BIKE24 coding challenge: search for a bike, add compatible accessories, review the cart, and place an order. The original task is in `CHALLENGE.md`.

## Run

- `npm install`
- `npm run dev` opens http://localhost:3000
- `npm test`
- `npm run lint`
- `npm run typecheck`
- `npm run build`, then `npm start`

Requires **Node.js 22+** (Next.js 16 and `Object.groupBy`).

## Decisions

- **Server vs. Client Components:** Server Components load the catalog (`/`, `/bikes/[id]`, `/cart`) from `data/bikes.json` and `data/accessories.json` via `src/lib/catalog.ts`, which validates the JSON at runtime. Client Components handle interaction only: search/frame filters, quantity sliders, cart state, and the header badge. With 10 bikes in the catalog, loading on the server and filtering in the browser keeps things simple.
- **Incompatible accessories:** Shown on the configurator page as disabled with a reason naming the bike frame and the frames that fit. I kept them visible instead of hiding them for transparency, so customers see why an accessory cannot be added rather than assuming it is missing from the shop.
- **Cart persistence:** Stored in `localStorage` under `bike24_cart_v1` with IDs and quantities only — no prices. The UI and `POST /api/orders` recalculate gross prices from the current catalog. `localStorage` fits because there is no user account and the cart only needs to survive navigation in this browser.
- **Order validation & errors:** The server is the source of truth. `POST /api/orders` parses the payload, reloads the catalog, and runs `validateOrder` in `src/domain/orderValidation.ts`. Client-supplied prices are ignored. `400` means invalid payload, `422` means a catalog/domain rule failed, and `500` means the catalog could not be read. The submit button shows a loading state, and failed requests leave the cart intact.
- **Libraries:** Intentionally zero extra runtime dependencies beyond Next.js and React. Styling uses plain CSS Modules with design tokens, validation uses small hand-written runtime guards instead of Zod (to keep the footprint minimal for this scope), cart state uses `useSyncExternalStore`, and tests use Vitest + React Testing Library.

## Bonuses

The brief says to pick at most two. I implemented these two:

- **Accessibility:** The quantity control is a native range input usable via keyboard, and the cart total uses an `aria-live` region.
- **Order logic outside the Next.js route:** Pricing, compatibility, `maxAmount`, and order validation live as plain TypeScript in `src/domain/`. The route handler only loads the catalog and maps the result to HTTP responses.

## Left out, and what is still rough

- **Search state:** Query and frame filter live in component state, so a reload or shared link drops them. Next I would sync them with `?q=` and `?frame=`.
- **Duplicate adds:** Clicking "Add bundle to cart" always appends a new bundle. Next I would reset the sliders after adding or make adding another identical bundle explicit.
- **Non-persistent orders:** `POST /api/orders` validates and returns an order ID without saving it, and the confirmation lives in client state (a reload clears it). Next I would persist orders before treating this as a real checkout.
- **Cart gaps:** Quantities cannot be edited in the cart (only removed). The cart also skips compatibility and `maxAmount` checks and leaves "Place order" enabled even if a bundle references a missing bike — `POST /api/orders` still catches this with `422`, but the UI should run `validateOrder` up front and disable checkout until valid. In addition, failed `localStorage` writes fall back silently to in-memory state without warning the user.
- **Accessibility polish:** Clearing the cart or removing the last bundle drops keyboard focus back to `body`; the disabled slider on incompatible accessories is not linked to its reason text via `aria-describedby`; and `aria-live="polite" aria-atomic="true"` on the summary box re-announces the whole breakdown on every slider tick.
- **Mixed VAT rates:** All provided items have 19% VAT, so the bundle label (`incl. 19% VAT` taken from `bike.taxRate`) matches today, but would be inaccurate if an accessory had a different tax rate (even though the calculated total would remain correct).
- **Tests and tooling:** Unit, API, and component tests cover each layer (71 tests), but there is no cross-route E2E test (e.g. Playwright), no tests for the Server Component error states, and no CI workflow yet.

I also left out the remaining optional bonuses: simulated stock service, German/English switch, optimistic UI rollback on add-to-cart, catalog `revalidate`, and a 10-product-type cart limit.

## AI usage

I used Google Antigravity with the Neon model and Google's modern web guidance skill pack.

I used them to write the plan and specifications, outline test cases, and generate the implementation from that spec.

Where they helped:

- Building the CSS Modules token setup and reusable UI boilerplate quickly.
- Generating thorough edge-case tests (integer-cent rounding, prototype-key safety, HTTP error paths).
- Adding baseline accessibility attributes (skip link, live regions, `forced-colors` support).

Where they were wrong:

- The UI copy was generated and left mostly as-is, so some wording still has an AI flavor.
- Where I did not write a tight spec, the model filled in the gaps itself (for example keeping search filters out of the URL and appending duplicate bundles on repeat clicks).
- A few engineering details were oversized or missed: `CartViewClient.tsx` grew to ~730 lines instead of being split into smaller modules, and the catalog loader does not deduplicate per-request reads with `react.cache`.

## Deployment

I have not worked with Vercel before and have not deployed this repo, so the notes below are my educated guess based on how Next.js deployments work.

Keeping it simple (KISS): I would start with Vercel because it fits the Next.js ecosystem without extra infrastructure overhead for an app of this size.

This version has no secrets. Any future stock or payment API keys would be configured as environment variables in the Vercel project.

For caching: because the catalog lives in local JSON files, Next.js prerenders `/` and `/cart` at build time and a new deployment updates the data. For `/bikes/[id]` (currently dynamic), I would look into `generateStaticParams` or Next.js `revalidate` once the catalog comes from a real API.

For rolling back a bad release, my understanding is that Vercel keeps previous deployments around, so you can re-promote the last working deployment back to production while fixing or reverting the commit in Git.
