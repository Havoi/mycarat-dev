# My Carat Bloom

Mobile-first Shopify theme for the **frontend preview**. Use the theme library preview and keep the customer-facing theme unchanged. Prices, inventory, GoldBack, time slots, payment options and tracking are sample values. The preview never places a Shopify order or charges a payment method.

## Open the preview

In Shopify, open the theme connected to **Havoi/mycarat-dev → main** and select **Preview**. The home section, gift finder, jewellery collections and service links work without creating any pages.

| Try this | Route after the storefront URL |
| --- | --- |
| Open GoldBack balance, history and redemption | `#/wallet` |
| Try a budget, grade or gold purity | `#/customise-price` |
| Try a finish or engraving | `#/customise-design` |
| Explore a ring | `#/piece/baguette-brilliance-half-eternity-ring` |
| Compare two saved estimates | `#/quotes` |
| Start a bespoke brief or consultation | `#/custom` or `#/consult` |
| Estimate an exchange or choose an appointment | `#/services/exchange` or `#/services/appointment` |
| Request a repair, resizing or return | `#/services/returns` |
| Review requests | `#/requests` |
| Revisit a sample order | `#/orders` |

Start with **Shop rings**, add a piece to the bag, apply some GoldBack and continue. Select **Fill example** at delivery, add a gift note, choose a payment schedule and confirm the preview order. Open Wallet to inspect the activity. To try aftercare, go to Orders and use **Preview next stage** through delivery. Choose **Repairs, returns and resizing** to start with that piece.

## Shopify setup

The home and `page.bloom` templates use `sections/mycarat-bloom.liquid`. Edit the portrait, heading, accent and destination links in the theme editor. The header keeps Wallet, Saved and Bag separate. The phone tabs are Home, Shop, Design, Consult and Account.

Standalone page templates such as `page.wallet`, `page.exchange`, `page.aftercare`, `page.customise-price` and `page.customise-design` are optional. Use the editor to preview a template with a page. Adding a template to a theme does not create a page record in Shopify.

The Shopify product, collection, cart and search templates include store data when present. A matching catalogue product opens the interactive preview. Preview purchases use a local bag. The existing Shopify cart is never modified.

See [GitHub integration](https://shopify.dev/docs/storefronts/themes/tools/github) and [Shopify templates](https://help.shopify.com/en/manual/online-store/themes/theme-structure/templates).

## Development

Install Node.js and run `npm ci`. Use `npm run build` after changes in `src/` and include the rebuilt `assets/bloom.js` and `assets/bloom.css` in commits. Shopify reads the compiled theme directly.

- `npm run preview` runs the local LiquidJS fixture on http://127.0.0.1:4391/. Shopify provides its own Liquid runtime and pagination.
- `npx playwright install chromium webkit` installs the test browsers. Run `npm test` with `ENGINE` set to `chromium`, `chrome` or `webkit`. The tests check catalogue estimates and request-only items, mobile discovery, customisation, checkout, aftercare, appointments, exchange and native Shopify routes.
- Use Shopify CLI for `shopify theme check` and `shopify theme package`.

## Integration boundaries

The 417-piece preview uses local catalogue photos and a dated snapshot of INR prices. The selected grade, metal, inscription and size travel together through saved quotes and bag edits. Non-standard gold purities use a sample adjustment. Some items require an individual quote. Connect the quote provider in `src/pricing.js` before accepting orders.

Wallet is for GoldBack only. Exchange estimates require an appraisal. The preview stores the bag, sample orders, rewards activity, shortlist and saved quotes in this browser. Checkout details and service drafts stay in the tab. File previews are local. The optional email and WhatsApp links open a draft for the shopper to review.

Before a public launch, connect authenticated accounts, catalogue and availability, pricing and eligibility, GoldBack, exchange, visits, design approvals, fulfilment and payment services. Confirm all customer-facing policy and reward terms with the merchant.
