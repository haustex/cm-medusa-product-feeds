import type { FeedItem, FeedMarket } from "../core/types"
import { csv } from "./csv"
import type { FeedFormat } from "./types"
import { money } from "./xml"

/**
 * Meta (Facebook, Instagram) catalog feeds, as CSV:
 *
 *   meta            the main feed of a catalog: every field, in one market's language and currency
 *   meta-country    country feed: what differs in another country (price, sale price, availability, link)
 *   meta-language   language feed: what differs in another language (title, description)
 *
 * The two override feeds carry `id` and `override` and are matched to the main feed by `id`, so they are made
 * from another market of the same catalog: /feeds/meta-id.csv, /feeds/meta-country-us.csv, /feeds/meta-language-us.csv.
 *
 * https://developers.facebook.com/documentation/ads-commerce/catalog/reference
 * https://developers.facebook.com/documentation/ads-commerce/catalog/localized-catalog/localized-catalog-setup
 */
export const META_LIMITS = { id: 100, title: 200, description: 9999, brand: 100, attribute: 200, productType: 1000, additionalImages: 20 }

const WEIGHT_UNITS = ["lb", "oz", "g", "kg"]
const AVAILABILITY = { in_stock: "in stock", out_of_stock: "out of stock" } as const

/** At most `max` characters, never half a surrogate pair */
const cut = (value: string | null | undefined, max: number) => {
  const chars = Array.from(value ?? "")
  return chars.length > max ? chars.slice(0, max).join("").trimEnd() : (value ?? "")
}

/** A title or description: line ends as "\n" (stored texts often carry "\r\n"), no space around it, cut at `max` */
const text = (value: string | null | undefined, max: number) => cut((value ?? "").replace(/\r\n?/g, "\n").trim(), max)

/** Meta writes a shipping entry as Country:Region:Service:Price, so none of those characters may be in a name */
const shippingPart = (value: string | null | undefined) => (value ?? "").replace(/[:,]/g, " ").replace(/\s+/g, " ").trim()

/**
 * The `override` value of a language feed: Meta's code for the market's language. `meta_language` of the market
 * when set, else the language with `_XX` ("en-US" → "en_XX": that language in every country).
 */
export const metaLanguage = (market: FeedMarket) => market.meta_language || `${market.language.split(/[-_]/)[0].toLowerCase()}_XX`

const MAIN_COLUMNS = [
  "id", "title", "description", "availability", "condition", "price", "link", "image_link", "brand", "additional_image_link",
  "sale_price", "item_group_id", "gtin", "mpn", "size", "material", "product_type", "quantity_to_sell_on_facebook", "shipping_weight",
]

const prices = (i: FeedItem) => ({
  availability: AVAILABILITY[i.availability],
  price: money(i.price),
  sale_price: i.salePrice ? money(i.salePrice) : "",
})

/** Items whose id fits Meta's limit; a longer id cannot be matched to anything and is left out */
const valid = (items: FeedItem[]) => items.filter((i) => Array.from(i.id).length <= META_LIMITS.id)

export const meta: FeedFormat = {
  name: "meta",
  contentType: "text/csv; charset=utf-8",
  extension: "csv",
  render: (items, ctx) =>
    csv(
      // `shipping` only on request (option meta.shipping): a shop whose checkout is on its own website shows
      // shipping prices there, and Meta reads the column for its own checkout
      ctx.meta?.shipping ? [...MAIN_COLUMNS, "shipping"] : MAIN_COLUMNS,
      valid(items).map((i) => ({
        id: i.id,
        title: text(i.title, META_LIMITS.title),
        description: text(i.description, META_LIMITS.description),
        condition: i.condition,
        ...prices(i),
        link: i.link,
        image_link: i.image?.url,
        brand: cut(i.brand, META_LIMITS.brand),
        additional_image_link: i.additionalImages.slice(0, META_LIMITS.additionalImages).map((a) => a.url).join(","),
        item_group_id: i.groupId,
        gtin: i.gtin && /^\d+$/.test(i.gtin) ? i.gtin : "",
        mpn: cut(i.mpn, META_LIMITS.id),
        size: i.groupId ? cut(i.options.map((o) => o.value).join(" / "), META_LIMITS.attribute) : "",
        material: cut(i.material, META_LIMITS.attribute),
        product_type: cut(i.categories[0], META_LIMITS.productType),
        quantity_to_sell_on_facebook: i.quantity,
        shipping: i.shipping.map((s) => `${s.country}:${shippingPart(s.region)}:${shippingPart(s.service)}:${money(s.price)}`).join(","),
        shipping_weight: i.dimensions.weight && i.dimensions.weight > 0 && WEIGHT_UNITS.includes(ctx.weightUnit) ? `${i.dimensions.weight} ${ctx.weightUnit}` : "",
      }))
    ),
}

export const metaCountry: FeedFormat = {
  name: "meta-country",
  contentType: "text/csv; charset=utf-8",
  extension: "csv",
  render: (items, ctx) =>
    csv(
      ["id", "override", "price", "sale_price", "availability", "link"],
      valid(items).map((i) => ({ id: i.id, override: ctx.market.country, ...prices(i), link: i.link }))
    ),
}

export const metaLanguageFeed: FeedFormat = {
  name: "meta-language",
  contentType: "text/csv; charset=utf-8",
  extension: "csv",
  render: (items, ctx) =>
    csv(
      ["id", "override", "title", "description"],
      valid(items).map((i) => ({ id: i.id, override: metaLanguage(ctx.market), title: text(i.title, META_LIMITS.title), description: text(i.description, META_LIMITS.description) }))
    ),
}
