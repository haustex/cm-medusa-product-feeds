# Changelog

All notable changes to medusa-product-feeds. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org).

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

[0.1.0]: https://github.com/haustex/cm-medusa-product-feeds/releases/tag/v0.1.0
