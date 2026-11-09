# ISB Nails — storefront design system

The storefront uses an editorial identity: warm ivory, plum, powder rose and champagne. The composition gives priority to typography, official product photographs and generous whitespace. Authored abstract nail shapes support education; they do not claim to be student results or product photography.

## Tokens and typography

`src/styles/store.css` scopes colors and styles under `.storefront`, independently of administration. Primary tokens: ivory `#faf8f4`, paper `#fffdf9`, plum `#3e253b`, rose `#ebd9d6`, powder `#f2e8e4`, champagne `#dbbea1`. Root-provided self-hosted `--font-sans` and `--font-serif` drive typography. Georgia and system sans are fallbacks. Serif headings and italic accents contrast with restrained sans navigation, forms and prices.

Desktop content width 1440px, 64px inner spacing; tablet 30–40px; mobile 22–27px. A four-column collection becomes two columns on mobile. Course lists use three, two, then one column. Inputs have visible labels. Keyboard focus, skip navigation, reduced motion, form error announcements, status toasts, print styling and accessible button names are included.

## Component boundaries

- `store-context.tsx`: session, cart count, favorites, market context, JSON requests and abortable resource loading. No mock product fallback.
- `store-shell.tsx`: regional header, market selector, navigation, newsletter and footer.
- `ui.tsx`: cards, loading, error, empty states, fields, prices and status badges.
- Page components: home, catalog, product, cart, checkout, account, academy, learn, distributors and information pages.
- `metadata.ts`: per-route canonical/alternate links, localized metadata and safely escaped JSON-LD.
- `src/app/[market]/**`: thin route entries with server metadata and shared regional shell.

Commerce data comes from `/api` and PostgreSQL. Search/filter/sort operates on the API-delivered market catalog, allowing immediate combined filtering without fabricated products. All price formatting uses integer minor units and the product currency. Anonymous cart/favorite persistence is server cookie backed. B2B catalog and pricing are authorized by the server. Minimum order helper is based on the returned commercial policy. Checkout is explicitly test only and uses a stable idempotency key for retries.

## Imagery and claims

See `public/images/PROVENANCE.md` for individual official source URLs. Downloads were read-only. The hero uses the verified transparent Acrygel Solution image. Product images are bound to DB records by the backend seed. `product-placeholder.svg` is explicitly labeled image pending in both languages; it is never presented as a real product picture. No invented testimonials, certifications, sales numbers, awards, ratings or guarantees. Every market includes a visible demonstration banner. Product JSON-LD deliberately omits offers for demonstration prices.

## Validation and limits

Build, automated API/browser tests and visual review run on the coordinator's A5F6RU app machine. This implementation does not provide payment processing, live shipment fulfillment, academic accreditation or external email delivery; preview messages state what is actually recorded. Production claims, imagery rights and country-specific business policies need the business owner's review before commercial release.

The final product image component uses Next Image with responsive sizes. Typography uses a single variable WOFF2 file per family. The main area reserves viewport height to avoid footer layout shifts while data is pending. Speculative public link prefetch is disabled; navigation still uses Next Link.
