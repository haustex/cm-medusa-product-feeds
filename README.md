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
formats write them out: Google Merchant Center XML and Meta (Facebook, Instagram) catalog CSV are built in, other
channels (TikTok, Pinterest) plug in as one more format. One feed file per market, at an address you can give to the channel.
<br>Feed produk untuk Medusa v2: satu mapper dari produk ke item feed seragam (SKU, judul dan deskripsi per bahasa,
harga per market, stok, foto, berat, kategori), lalu ditulis sebagai XML Google Merchant Center dan CSV katalog Meta
(feed utama, country feed, language feed). Channel lain tinggal menambah satu format.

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
| 0.1.x, 0.2.x | 2.19.0 or newer 2.x (`^2.19.0`) | 20.19+ or 22.12+ | CI (lint, types, unit tests, build) on Medusa 2.19.0 and 2.22.2; against a real catalog on 2.22.2; the Meta feeds in Meta Commerce Manager (0.2.0) |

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
https://<your backend>/feeds/meta-id.csv            (and meta-country-us.csv, meta-language-us.csv: see Meta)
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
| `meta` | `{ shipping: false }` | Meta formats: `shipping: true` adds the `shipping` column to the main feed, see [Meta](#meta-facebook-instagram) |
| `formats` | `[]` | Feed formats of your own, see [Another channel](#another-channel) |
| `cache_seconds` | `900` | How long a generated feed is kept in memory and announced to caches (`s-maxage`); `0` = build on every request |

A market:

| Key | |
| --- | --- |
| `code` | Your key for the market, part of the file name (`a-z`, `0-9`, `_`) |
| `country`, `currency` | ISO 3166-1 alpha-2 and ISO 4217 |
| `language` | Locale of titles and descriptions, as your Translation Module names it (`en-US`) |
| `meta_language` | Meta's code for that language in a language feed. Default: the language with `_XX` (`en_XX`) |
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

## Meta (Facebook, Instagram)

A Meta catalog has one main feed in one language and currency. Other countries and languages are added as
override feeds that carry only what differs, matched to the main feed by `id`. Three formats, all CSV (UTF-8):

| Feed | Address | Columns |
| --- | --- | --- |
| Main feed | `/feeds/meta-{market}.csv` | `id`, `title`, `description`, `availability`, `condition`, `price`, `link`, `image_link`, `brand`, `additional_image_link`, `sale_price`, `item_group_id`, `gtin`, `mpn`, `size`, `material`, `product_type`, `quantity_to_sell_on_facebook`, `shipping_weight`; `shipping` with `meta.shipping` |
| Country feed | `/feeds/meta-country-{market}.csv` | `id`, `override` (the market's country, `US`), `price`, `sale_price`, `availability`, `link` |
| Language feed | `/feeds/meta-language-{market}.csv` | `id`, `override` (Meta's language code, `en_XX`), `title`, `description` |

For a shop whose home market is `id` and whose second market is `us` (English, USD):

1. Main feed: `/feeds/meta-id.csv`. Indonesian texts, prices in IDR, links to the Indonesian store.
2. Country feed for the United States: `/feeds/meta-country-us.csv`. People in the US see the USD price and the
   link to the US store.
3. Language feed for English: `/feeds/meta-language-us.csv`. People who use Facebook or Instagram in English see
   the English title and description.

In Commerce Manager, add the first as the catalog's data feed and the other two as country and language
information (Meta calls them country feed and language feed), each as a scheduled fetch of its address.

**Tested in Meta** (0.2.0, December 2026): the three feeds of a real catalog, `meta-id.csv`, `meta-country-us.csv`
and `meta-language-us.csv`, were accepted by Commerce Manager with every item processed and no errors or warnings.
That confirms prices written with decimals in a currency without cents (`148000.00 IDR`) and the language
override `en_XX`. Not tested there: the `shipping` column (`meta.shipping`) and language codes other than `en_XX`.

What the formats do:

- `availability` is `in stock` or `out of stock`; prices are written as `150000.00 IDR`, `35.00 USD`.
- Texts are cut at Meta's limits (title 200 characters, description 9,999, brand 100); up to 20 additional photos.
- `size` (the variant's option values) and `item_group_id` are written for products with several items; `gtin`
  only when it is digits; `shipping_weight` only in `g`, `kg`, `lb` or `oz` (option `units.weight`).
- `quantity_to_sell_on_facebook` is the stock of variants whose inventory Medusa manages, empty for the others.
- `shipping` is off by default: when people check out on your own website, they see the shipping price there.
  With `meta: { shipping: true }` the main feed gets the column, holding the rows of the `shipping` hook as
  `Country:Region:Service:Price`.
- A country feed never carries texts and a language feed never carries prices or links: Meta takes prices and
  availability from country feeds only, and asks not to put one field in both.
- An item whose id is longer than 100 characters is left out (Meta cannot store it).

The override feeds list every item of *their* market. Rows whose `id` is not in the main feed have nothing to
attach to, so a product must be sold in the main feed's market to be in the catalog at all.

The language code: Meta names languages its own way, most of them with `_XX` (`en_XX`, `fr_XX`, `es_XX`: that
language in every country), some with a country. Without `meta_language` the market's language is written with
`_XX`; set `meta_language` when Meta's list of supported languages names yours differently. Meta has no field for a photo's alt text, so the
`imageAlt` hook is not used by these formats.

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
