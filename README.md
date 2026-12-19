# My Carat Bloom

An initial Shopify Online Store 2.0 theme for a **single-page preview**. The home template opens Bloom immediately. An alternate `page.bloom` template is included for a dedicated Shopify page.

## Connect in Shopify

1. In **Online Store → Themes**, choose **Add theme** or **Import theme**, then **Connect from GitHub**.
2. Select **Havoi/mycarat-dev** and branch **main**. Add the theme to your library and leave it unpublished.
3. Open **Preview** for the homepage, or open the theme editor and choose **Pages → bloom** to preview the alternate template with a page.

In the editor, open **My Carat Bloom** to change the portrait, heading, accent, button and category links. The button scrolls to the edit by default. Categories open photo previews until you set their destinations. The wallet contains illustrative balances only.

## Using the section in an existing theme

To test just this page in another theme, copy `sections/mycarat-bloom.liquid`, the `assets/bloom-*` files, `assets/bloom.css`, `assets/bloom.js` and `templates/page.bloom.json` into a copy of that theme. Merge the `bloom` translation group from `locales/en.default.json` into its default locale. Enable **Hide brand header** when that theme already has a header. Keep its existing layout, settings and homepage.

Shopify lists page template assignments from the published theme. Use the theme editor to preview an unpublished template. When the complete store theme contains `page.bloom.json`, the **Theme template** field on the page can be set to **bloom**.

This starter is for visual testing. It contains no product, cart, checkout, customer or live wallet implementation. Keep the existing shop live.

[Shopify GitHub integration](https://shopify.dev/docs/storefronts/themes/tools/github) · [Shopify templates](https://help.shopify.com/en/manual/online-store/themes/theme-structure/templates)
