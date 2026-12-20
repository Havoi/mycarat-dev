# My Carat · Golden Hour Glow

[Open the storefront](https://mycarat-garnet.evolving-sys-7901.chatgpt.site/golden-hour/) · [Try phone sizes](https://mycarat-garnet.evolving-sys-7901.chatgpt.site/gallery/?preview=golden-hour) · [Watch the walkthrough](https://mycarat-garnet.evolving-sys-7901.chatgpt.site/updates/#tour)

Mobile-first Shopify theme for the **frontend preview**. Use the theme library preview and keep the customer-facing theme unchanged. Prices, inventory, GoldBack, time slots, payment options and tracking are sample values. The preview never places a Shopify order or charges a payment method.

## Open the preview

In Shopify, open the theme connected to **Havoi/mycarat-dev → main** and select **Preview**. The home section, gift finder, jewellery collections and service links work without creating any pages.

| Try this | Route after the storefront URL |
| --- | --- |
| Open GoldBack balance, history and redemption | `#/wallet` |
| Understand membership and estimate rewards | `#/services/goldback` |
| Browse by material | `#/shop?by=material` |
| Try a budget, grade or gold purity | `#/customise-price` |
| Try a finish or engraving | `#/customise-design` |
| Explore a ring | `#/piece/baguette-brilliance-half-eternity-ring` |
| Try a ₹32,000 budget on that ring | `#/piece/baguette-brilliance-half-eternity-ring?panel=price` |
| Preview lettering on the same ring | `#/piece/baguette-brilliance-half-eternity-ring?panel=design` |
| Compare stone shapes and colours | `#/piece/bloom-halo-solitaire-pendant?panel=design` |
| Compare two saved estimates | `#/quotes` |
| Start a bespoke brief or consultation | `#/custom` or `#/consult` |
| Estimate an exchange or choose an appointment | `#/services/exchange` or `#/services/appointment` |
| Request a repair, resizing or return | `#/services/returns` |
| Review requests | `#/requests` |
| Revisit a sample order | `#/orders` |

The featured edit opens from **Shop the collection**. Select the Baguette Brilliance Half Eternity Ring. Open **Customise price**, enter ₹32,000 and use the suggested 14 KT option. In **Customise design**, choose rose gold, select size 13 and try an inscription. Tap **Done**, add the ring to the bag and open Wallet from the header. In a fresh preview, applying the full ₹1,240 balance brings the ₹31,947 estimate down to ₹30,707.

Return to your bag and continue. Select **Fill example** at delivery, add a gift note, choose a payment schedule and confirm the preview order. Open Wallet to inspect the activity. To try aftercare, go to Orders and use **Preview next stage** through delivery. Choose **Repairs, returns and resizing** to start with that piece.

## Golden Hour Glow 1.0.0

The new theme carries the Golden Hour portrait, low sun and jewellery photography from the design study across discovery, customisation, gifting and service pages. Cormorant Garamond is used for the campaigns, Gilda Display for headings and product names, DM Sans for controls and Allura for script samples. The font licences are in `assets/`.

A first visit opens three campaign stories, the six main shopping categories and a curated edit. The design desk accepts a sketch, an heirloom or an occasion as a starting point. The phone navigation keeps Home, Shop, Design, Consult and Account. Wallet remains a separate GoldBack destination in the header, menu and Account.

- Choose a category or use the search, style quiz or gift finder. Try the **On model** switch, compare finishes and open a piece from the grid. The gallery starts with the selected photo. It respects reduced-motion settings.
- Shortlist two pieces, compare them and use **Ask about both**. A gift limit follows choices into consultation, product suggestions and bag edits.
- Review a custom brief, save it to Account and continue it later. References selected from the device stay local. Reattach files after a reload.
- The quote flow separates the jewellery subtotal, possible rewards and an exchange estimate. GoldBack becomes a transaction only for a confirmed preview order. A trade-in estimate requires a separate appraisal.
- A ring without a size needs a size confirmation before it moves into the workshop. Aftercare keeps the item number and asks before including an inscription in a message.

### Product controls

Open a product to see **View quote**. Cards and quick views show the price only. On phones **Consult** and **Add to bag** stay visible above the bottom safe area from the first screen. They move out of the way of an on-screen keyboard. To compare with buttons that appear below the price first, open **Theme settings → Product pages → Mobile purchase buttons**. In the local preview, use `/?purchase=inline#/piece/baguette-brilliance-half-eternity-ring`.

The two controls below the quote open directly on the product. Switch between them to keep working on the same selection. **Undo** restores the choices from when you opened the tools. **Done** closes them and keeps your choices. Adding or updating a bag line is a separate action.

- **Customise price** compares complete estimates for the same piece at four gold purities. Choose a diamond origin or grade, or enter a budget and select **Find a match**. A match shows every change and only applies when you select **Use this price**. If the catalogue lacks enough information to estimate a purity, the piece needs an individual quote.
- **Customise design** shows catalogue photos in each available finish. Tap the small photo to enlarge it. For rings and bracelets you can choose a size or open the fit guide. Try an inscription on a sample band. Stone swatches illustrate requests, and the jeweller confirms the final details and cost.
- The full studios are available from each tool, Home and the existing navigation. The product link keeps private preferences in a session-specific reference. Direct links to the panels start a fresh editing session.

The sample member starts with ₹87,000 of annual eligible spend. The preview uses the [GoldBack membership levels](https://mycarat.in/pages/goldback) and credits whole rupees at the current rate after redemption. Confirmed preview orders increase eligible spend for subsequent purchases. The backend will supply the loyalty period, eligible total, rounding and rate.

## Shopify setup

The theme root is this repository. Connect the `main` branch under **Online Store → Themes** or add the Shopify CLI theme zip to the theme library. Open **Preview**. Keep it unpublished while the services use sample data.

The homepage and `page.golden-hour` use `sections/mycarat-bloom.liquid`. The previous `page.bloom` template and section filename remain compatible with existing page assignments. The Golden Hour section has separate phone and landscape image pickers, campaign text, category links and service headings. Existing Bloom artwork is archived under `src/previous-bloom/` and is excluded from theme packages.

There are 23 optional alternate page templates. For an existing Shopify page, choose the theme template for that destination and preview it with the connected theme. The same sections work directly from the storefront links.

Examples include `page.wallet`, `page.exchange`, `page.aftercare`, `page.requests`, `page.customise-price` and `page.customise-design`. Adding a template to a theme does not create a page record in Shopify.

The Shopify product, collection, cart and search templates include store data when present. A matching catalogue product opens the interactive preview. Preview purchases use a local bag. The existing Shopify cart is never modified.

See [GitHub integration](https://shopify.dev/docs/storefronts/themes/tools/github) and [Shopify templates](https://help.shopify.com/en/manual/online-store/themes/theme-structure/templates).

## Development

Install Node.js and run `npm ci`. Use `npm run build` after changes in `src/` and include the rebuilt `assets/bloom.js` and `assets/bloom.css` in commits. Shopify reads the compiled theme directly.

- `npm run preview` runs the local LiquidJS fixture on http://127.0.0.1:4391/. Shopify provides its own Liquid runtime and pagination.
- `npx playwright install chromium webkit` installs the test browsers. Run `npm test` with `ENGINE` set to `chromium`, `chrome` or `webkit`. The tests check catalogue estimates and request-only items, finish photos, gift and Wallet navigation, mobile discovery, product cards and actions, membership changes, customisation, checkout, aftercare, appointments, exchange, native Shopify routes and theme-editor reloads. The browser tests can use `BLOOM_SHOTS` for screenshots.
- Use Shopify CLI for `shopify theme check` and `shopify theme package`.
- Run `node scripts/portable.cjs <output.html>` after building for an offline, single-file browser preview with the jewellery catalogue and embedded fonts. Choose a path outside the theme. Outgoing links still need an internet connection.

## Photography

The product records keep the original Shopify variant IDs. Some source filenames and variant thumbnails disagree with the photographed metal. `src/finish-photos.js` records the reviewed views by handle and finish. `src/finish-sources.json` records the original product images for the added views. A shared photo for yellow and rose gold is identified as a fit reference on the Cushion Halo Solitaire Ring (ref. 8490236149943) and the on-model view of the Bloom Halo Solitaire Pendant. Verify actual products with the merchant before launch. The jewellery collection uses My Carat catalogue photos. The illustrated lifestyle and service artwork is for this preview.

## Integration boundaries

The 417-piece preview uses local catalogue photos and a dated snapshot of INR prices. The selected grade, metal, inscription and size travel together through saved quotes and bag edits. Non-standard gold purities use a sample adjustment. Some items require an individual quote. Connect the quote provider in `src/pricing.js` before accepting orders.

Wallet is for GoldBack only. Exchange estimates require an appraisal. The preview stores the bag, sample orders, rewards activity, shortlist and saved quotes in this browser. Checkout details and service drafts stay in the tab. File previews are local. The optional email and WhatsApp links open a draft for the shopper to review.

Before a public launch, connect authenticated accounts, catalogue and availability, pricing and eligibility, GoldBack, exchange, visits, design approvals, fulfilment and payment services. Confirm all customer-facing policy and reward terms with the merchant.
