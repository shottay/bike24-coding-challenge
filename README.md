# BIKE24 Coding Challenge (Junior Fullstack, Frontend Focus) — Bike Bundle Configurator

Hi, and welcome to the BIKE24 coding challenge! 🚲

You'll build a small **bike configurator**: customers search for a bike, add compatible accessories, see prices, and place an order.

The challenge mirrors the everyday work of our **Acquire & Inspire** team: customer-facing features in Next.js, reusable UI components in the spirit of a design system, search, and a bit of backend.

> ⏱ **Time budget:** plan for **no more than 5 days alongside your regular commitments**. Realistically, that means about 8–12 hours of total effort spread across the week. We do **not** expect everything to be finished. When your time is up, stop, and write in the README what you would do next. We'd rather see 70 % done well than 100 % rushed. Prioritizing is part of the challenge.

> 💬 **Questions are welcome.** If something is unclear, email us at `martin.jakob.dev@bike24.net`. If you can't reach us, make a reasonable assumption and note it in the README.

---

## What We Provide

- `data/bikes.json`: bikes (`id`, `name`, `frameType`, `price`, `taxRate`)
- `data/accessories.json`: accessories (`id`, `name`, `price`, `taxRate`, `compatibleFrameTypes[]`, `maxAmount`)

---

## Ground Rules

- **Next.js (App Router) and TypeScript** (strict mode) are required.
- Use **Server Components** for loading data, **Client Components** only where you need interactivity, and at least one **Route Handler** as your "backend".
- Put your code in a **GitHub repository**. Commit in small steps with meaningful messages. We read your history the way we'd read a pull request, so please avoid a single commit at the end.
- You may use any library. Be ready to tell us why you picked it.
- **AI tools are welcome.** We use them every day. Add a short "AI usage" section to your README: what you used them for, where they helped, and where they were wrong. You should be able to explain every line of your code.
- **No design skills expected.** Plain CSS, CSS Modules, or Tailwind are all fine. Clean and usable beats pretty.

---

## Must-haves

1. **Search for bikes.** The bike list is loaded server-side. Customers can filter it by text (name) and by frame type.
2. **See compatible accessories.** After selecting a bike, show its accessories. Incompatible ones (wrong frame type) must not be selectable. Show them disabled with a short reason, or hide them, and explain your choice.
3. **Choose quantities.** Set the quantity of an accessory with a slider, limited by its `maxAmount`.
4. **See prices.** Show gross prices (calculated from `price` and `taxRate`) for items and for the bundle total. Keep price and compatibility logic in plain TypeScript functions **outside your components** (e.g. in `src/domain/`), so you can test it without React.
5. **Use a cart.** Add a bike plus accessories as a bundle. View the cart on its own page, and remove single items or clear it. The cart survives navigation between configurator and cart page. Choose how to persist it and explain why in the README.
6. **Place an order.** "Place order" sends the cart to your Route Handler `POST /api/orders`. The handler validates the order on the server (e.g. compatibility, `maxAmount`, recalculated totals) and responds with success or an error. The UI shows a loading state and a clear success or error message.
7. **Build reusable components.** Build the UI from a few small, typed, reusable components (for example `Button`, `PriceTag`, `ProductCard`, `QuantitySlider`), as if they belonged to our company-wide design system. Storybook is not required.

---

## Tests

- **Unit tests** for your domain logic: price calculation, compatibility, and `maxAmount` limits.
- *Optional:* a test from the user's point of view, either a component test (e.g. Testing Library) or an E2E test (e.g. Playwright). A good candidate: "a customer selects a bike, adds an accessory, and sees the correct gross total in the cart."
- Curious about **Test-Driven Development**? Try writing a test before the code for one piece of domain logic. It's not required, but if you do it, it will be visible in your commit history.

Any test framework is fine.

---

## Bonus (optional, pick at most 2, only if you have time left)

Two bonuses done cleanly are better than four done halfway. Skipping all of them is perfectly fine.

- **Improved UX:** keep the search state in the URL (e.g. `?q=gravel&frame=diamond`) so the result survives a reload and can be shared.
- **Unreliable stock service:** during ordering, check availability against a simulated stock service with artificial latency and about 10 % failures. Show understandable messages for "out of stock" vs. "service unavailable", and let the user retry without losing the cart.
- **i18n:** switch between German and English (UI texts, product names, price formatting).
- **Accessibility:** slider fully usable by keyboard; cart total announced via `aria-live`.
- **Optimistic UI:** "Add to cart" responds immediately and rolls back with feedback if something fails.
- **Caching:** deliberate use of `revalidate` or tag-based revalidation for the catalog, justified in the README.
- **Backend curiosity:** separate the order logic clearly from the Next.js layer (e.g. an application/domain layer, or a small NestJS service).
- **Cart limit:** max. 10 different product types in the cart, with a visual progress indicator.

---

## README (in English)

Short and honest. Bullet points are fine.

- How to install, run, and test the app
- Your key decisions: Server vs. Client Components, cart persistence, error handling
- What you left out or simplified, and why; what you'd do next
- AI usage (see above)
- **Deployment, a few sentences:** how you imagine running this on a cloud provider (environment variables, caching, rolling back a bad release). Guesses and open questions are totally fine.

---

## What We Look At

- The must-haves work, and your prioritization makes sense
- The split between Server and Client Components feels deliberate, not random
- Errors are handled, not just the happy path
- Readable TypeScript, reusable components, business logic separated from UI
- Tests that describe behavior
- A commit history that tells a story
- A clear README that is honest about gaps

**What we don't look at:** pixel-perfect design, 100 % test coverage, or complex architecture. Keep it simple.

---

### Good luck, and have fun! 🚲
