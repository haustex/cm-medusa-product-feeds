<p align="center">
  <a href="https://hauskayu.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
      <img src="docs/logo.svg" alt="Haus Kayu" width="260">
    </picture>
  </a>
</p>

# medusa-product-feeds

**Product feeds for Medusa v2, made by the backend.** One mapper turns your products into uniform feed items (one per
variant: SKU, title and description per language, price per market, stock, photos, weight, categories, brand), and
formats write them out: Google Merchant Center XML is built in, other channels (Meta, TikTok, Pinterest) plug in as
one more format. One feed file per market, at an address you can give to the channel.
<br>Feed produk untuk Medusa v2: satu mapper dari produk ke item feed seragam (SKU, judul dan deskripsi per bahasa,
harga per market, stok, foto, berat, kategori), lalu ditulis sebagai XML Google Merchant Center. Channel lain tinggal
menambah satu format.

[![npm](https://img.shields.io/npm/v/medusa-product-feeds)](https://www.npmjs.com/package/medusa-product-feeds)
[![CI](https://github.com/haustex/cm-medusa-product-feeds/actions/workflows/ci.yml/badge.svg)](https://github.com/haustex/cm-medusa-product-feeds/actions/workflows/ci.yml)
[![Medusa](https://img.shields.io/badge/Medusa-2.19%20%E2%80%93%202.22-7c3aed)](https://medusajs.com)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

### Why

A feed written in the storefront has to rebuild what the backend already knows: which products are published, the
price of each region, the stock of a sales channel, the translated texts. Every channel then gets its own copy of
those rules, and they drift apart. Here the rules live once, in the mapper; a channel is only a way of writing the
same items down.

### Compatibility

| Plugin | Medusa | Node | Tested |
| --- | --- | --- | --- |
| 0.1.x | 2.19.0 or newer 2.x (`^2.19.0`) | 20.19+ or 22.12+ | CI (lint, types, unit tests, build) on Medusa 2.19.0 and 2.22.2; against a real catalog on 2.22.2 |

No database tables, no other service. Translated titles and descriptions need Medusa's Translation Module
(2.22+); without it a feed carries the product's own texts.

## Quick start

```bash
npm install medusa-product-feeds
```

```ts
// medusa-config.ts
plugins: [
  {
    resolve: "medusa-product-feeds",
    options: {
      brand: "Example Shop",
      ships_from: "ID",
      markets: [
        { code: "id", country: "ID", currency: "IDR", language: "id-ID", baseUrl: "https://example.com" },
        { code: "us", country: "US", currency: "USD", language: "en-US", baseUrl: "https://example.com/us" },
      ],
    },
  },
]
```

Restart Medusa. The feeds are at

```
https://<your backend>/feeds/google-id.xml
https://<your backend>/feeds/google-us.xml
```

`/feeds/{format}-{market}.{ext}`: the format's name, a market's `code`, the format's extension. Anything else
answers 404. No migration to run.

## What is in a feed

One item per variant that can be sold in the market:

| Field | From |
| --- | --- |
| id | The variant's SKU; the variant id when it has none |
| title | Product title; `{product} - {variant}` when the product has several items |
| description | Product description (the title when it is empty) |
| link | `{baseUrl}/products/{handle}`, plus `?v_id={variant id}` for products with several items |
| price, sale price | The variant's calculated price in the market's region: the original amount, and the calculated one when it is lower |
| availability | In stock when stock is not managed, backorders are allowed, or the market's sales channel has at least one unit |
| image, additional images | The variant's first own photo, else the product's first; the rest in rank order |
| weight, dimensions | The variant's, each one falling back to the product's |
| brand, material, categories, GTIN, MPN, option values | `brand` option; product material; category names; `ean`, `upc` or `barcode`; SKU; the variant's options |

Rules that do not depend on the channel:

- **Drafts** (any status but published) and products outside the market's sales channel are left out.
- **Variants without a price** in the market's currency are left out; the product's other variants stay.
- **Sold-out variants stay in**, as `out_of_stock`. A channel that stops seeing an item treats it as deleted and
  forgets its history.
- Two variants sharing a SKU give one item (the first).
- Products are listed by id, variants by their rank: the same catalog gives the same file, byte for byte.

## Options

| Option | Default | |
| --- | --- | --- |
| `markets` | `[]` | The feeds to make, see below |
| `brand` | none | Written on every item |
| `ships_from` | none | ISO country the goods are sent from (`ships_from_country`) |
| `units` | `{ weight: "g", dimension: "cm" }` | Units of the numbers stored on your products |
| `hooks` | `{}` | Your shop's own rules, see [Hooks](#hooks) |
| `formats` | `[]` | Feed formats of your own, see [Another channel](#another-channel) |
| `cache_seconds` | `900` | How long a generated feed is kept in memory and announced to caches (`s-maxage`); `0` = build on every request |

A market:

| Key | |
| --- | --- |
| `code` | Your key for the market, part of the file name (`a-z`, `0-9`, `_`) |
| `country`, `currency` | ISO 3166-1 alpha-2 and ISO 4217 |
| `language` | Locale of titles and descriptions, as your Translation Module names it (`en-US`) |
| `baseUrl` | Storefront address of this market, without a trailing slash |
| `channel` | `{ title, link, description }` of the feed itself. Default: brand and country |
| `region_id` | Region the prices come from. Default: the region that contains `country` |
| `sales_channel_id` | Sales channel whose products and stock are used. Default: the store's default sales channel |

A typo in the options makes the feed request fail with a message that names the option, instead of serving an
empty feed.

## Hooks

Everything that is specific to one shop is a hook. All are optional and synchronous.

```ts
hooks: {
  // false leaves the product out (sold by quote, internal, …)
  includeProduct: (product, market) => product.metadata?.hidden !== true,
  // false leaves one variant out
  includeVariant: (product, variant, market) => true,
  // the address a photo is published at (a resized JPEG of your storefront, …)
  imageUrl: (product, url, market) => url,
  // alt text of a photo, for formats that carry one
  imageAlt: (product, url, market) => null,
  // the product page of a variant
  link: (product, variant, { multi, market }) => `${market.baseUrl}/p/${product.handle}`,
  // texts from somewhere else than the product and its translations
  localize: (product, market) => ({ title: product.title, description: product.description }),
  // days between order and dispatch
  handling: (product, market) => ({ min: 1, max: 3 }),
  // shipping prices of one item
  shipping: (product, variant, dimensions, market) => [
    { country: market.country, region: "CA", service: "Standard", price: { amount: 12, currency: market.currency }, transit: { min: 3, max: 7 } },
  ],
}
```

`product` and `variant` are Medusa's own objects with these fields loaded: id, handle, title, description, material,
thumbnail, status, metadata, weight and dimensions, images, categories (id, name, handle), and per variant sku,
title, ean, upc, barcode, metadata, options, images and `calculated_price`.

## Google Merchant Center

`google` writes RSS 2.0 with the `g:` namespace: `id`, `title`, `description`, `link`, `image_link`, up to 10
`additional_image_link`, `availability`, `price`, `sale_price`, `brand`, `condition` (new), `gtin` or
`identifier_exists: no`, `mpn`, `item_group_id` and `size` for products with several items, `material`,
`product_type` (the first category), `shipping_weight`, `min_handling_time` / `max_handling_time`,
`ships_from_country`, and one `g:shipping` per row of the `shipping` hook.

In Merchant Center, add one feed per market as a scheduled fetch of its address.

### Serving a feed from your storefront's domain

Merchant Center wants the feed on a domain you have claimed, which is usually the storefront. Pass the file on, for
example in Next.js:

```ts
// app/feeds/google-us.xml/route.ts
export async function GET() {
  const res = await fetch(`${process.env.MEDUSA_BACKEND_URL}/feeds/google-us.xml`, { cache: "no-store" })
  if (!res.ok) return new Response("Feed unavailable", { status: 502 })
  return new Response(await res.text(), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=3600" },
  })
}
```

Answer an error when the backend does not: a channel keeps its last copy after a failed fetch, but takes an empty
feed as "everything was removed".

## Another channel

A format is a name, a content type, an extension and a function from items to text:

```ts
import type { FeedFormat } from "medusa-product-feeds/formats"

const pinterest: FeedFormat = {
  name: "pinterest",
  contentType: "text/tab-separated-values; charset=utf-8",
  extension: "tsv",
  render: (items, { market }) =>
    ["id\ttitle\tlink\tprice\tavailability", ...items.map((i) => [i.id, i.title, i.link, `${i.price.amount} ${i.price.currency}`, i.availability].join("\t"))].join("\n"),
}

// medusa-config.ts → options: { formats: [pinterest], … }   →   /feeds/pinterest-us.tsv
```

The item a format receives is `FeedItem` (`medusa-product-feeds/core`): everything in the table above, already
filtered, priced and localized for the market.

## Using the items elsewhere

```ts
import { mapProducts } from "medusa-product-feeds/core" // the mapper alone, no Medusa: products in, items out
import { feedItems, getOptions } from "medusa-product-feeds/feeds" // inside a Medusa application

const options = getOptions(container)
const items = await feedItems(container, options.markets[0])
```

`medusa-product-feeds/feeds` is what another plugin, a scheduled job or a `medusa exec` script should import; the
files behind it may move between releases.

## Freshness

A generated feed is kept in memory for `cache_seconds` in each Medusa server process, so a product change shows up
after at most that long (plus whatever your CDN or storefront adds). Channels fetch a feed a few times a day at
most; for stock and prices that must reach a channel within minutes, use that channel's API next to the feed.

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Sponsors

This plugin is free and MIT licensed, maintained by a small furniture workshop in Jepara, Indonesia. If it saves you
time, [sponsor Haus Kayu on GitHub](https://github.com/sponsors/haustex).
<br>Plugin ini gratis (MIT) dan dirawat oleh workshop furnitur kecil di Jepara. Kalau plugin ini menghemat waktumu,
[dukung Haus Kayu lewat GitHub Sponsors](https://github.com/sponsors/haustex).

## License

MIT © Haus Kayu
