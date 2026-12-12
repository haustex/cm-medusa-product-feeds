# Changelog

All notable changes to medusa-product-feeds. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

### Documentation
- README: the Meta feeds of 0.2.0 were tested in Meta Commerce Manager (main, country and language feed accepted
  without errors; `148000.00 IDR` and `en_XX` confirmed).

## [0.2.0] — 2026-12-12

### Added
- Meta (Facebook, Instagram) catalog feeds as CSV, three built-in formats: `meta` (the main feed of a catalog),
  `meta-country` (country feed: price, sale price, availability and link of another country) and `meta-language`
  (language feed: title and description in another language). Addresses: `/feeds/meta-{market}.csv`,
  `/feeds/meta-country-{market}.csv`, `/feeds/meta-language-{market}.csv`.
- Option `meta.shipping` (default off): adds the `shipping` column to the Meta main feed, from the rows of the
  `shipping` hook. Off, because a shop whose checkout is on its own website shows shipping prices there.
- Market option `meta_language`: Meta's code for the market's language in a language feed, when it is not the
  language with `_XX`.
- `csv` and `csvField` in `medusa-product-feeds/formats`, for CSV formats of your own.

Nothing changes for the Google feeds.

## [0.1.0] — 2026-12-11

First release.

### Added
- Mapper from Medusa products to uniform feed items, one per sellable variant: the SKU as id (the variant id without
  one), title and description in the market's language (Translation Module), the price of the market's region with
  the sale price when it is lower, stock of the market's sales channel, photos in rank order, weight and dimensions
  with the product's as fallback, categories, brand, GTIN (`ean`, `upc` or `barcode`), option values.
- What stays out and what stays in: products that are not published and variants without a price in the market are
  left out; variants that are sold out stay in as `out_of_stock`; two variants sharing a SKU give one item.
- Markets (`markets`): country, currency, language and storefront address each, with an optional region and sales
  channel; one feed file per format and market at `GET /feeds/{format}-{market}.{ext}`.
- Google Merchant Center format (`google`, RSS 2.0 with the `g:` namespace), including `g:shipping` rows, handling
  time, `shipping_weight`, `item_group_id` and `size` for products with several variants.
- Hooks for everything shop-specific: `includeProduct`, `includeVariant`, `imageUrl`, `imageAlt`, `link`, `localize`,
  `handling`, `shipping`.
- Formats of your own (`formats` option, or `registerFormat` from `medusa-product-feeds/formats`) for channels that
  are not built in.
- Entry points: `medusa-product-feeds/core` (mapper and types, no Medusa needed), `medusa-product-feeds/formats`,
  `medusa-product-feeds/feeds` (`feedItems`, `renderFeed`, `getOptions` inside a Medusa application).
- Feeds are kept in memory for `cache_seconds` (default 900) and announced to caches with `s-maxage`.

[0.2.0]: https://github.com/haustex/cm-medusa-product-feeds/releases/tag/v0.2.0
[0.1.0]: https://github.com/haustex/cm-medusa-product-feeds/releases/tag/v0.1.0
