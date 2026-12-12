/**
 * The uniform feed item every format is rendered from, and the product shape the mapper reads.
 * Nothing in src/core or src/formats imports Medusa: plain data in, plain data out.
 */

/** One market a feed is made for: its country, currency, language and the storefront address of that market */
export type FeedMarket = {
  /** Your own key for the market, used in feed file names ("id", "us") */
  code: string
  /** ISO 3166-1 alpha-2, upper case ("ID", "US") */
  country: string
  /** ISO 4217, upper case ("IDR", "USD") */
  currency: string
  /** BCP 47 language of titles and descriptions ("id-ID", "en-US") */
  language: string
  /** Storefront address of this market without a trailing slash ("https://example.com", "https://example.com/us") */
  baseUrl: string
  /** Meta's code for `language` in a language feed ("en_XX", "id_ID"). Default: the language with "_XX". */
  meta_language?: string
}

export type Money = { amount: number; currency: string }
export type Dimensions = { weight: number | null; length: number | null; width: number | null; height: number | null }
export type DayRange = { min: number; max: number }

/** One shipping price of an item: a country, optionally one region of it */
export type FeedShipping = {
  country: string
  /** Region code as the channel expects it (Google: ISO 3166-2 without the country prefix) */
  region?: string | null
  service: string
  price: Money
  /** Transit time in days */
  transit?: DayRange | null
}

export type FeedImage = { url: string; alt?: string | null }

/** One sellable variant, ready for any feed format */
export type FeedItem = {
  /** The variant's SKU; the variant id when it has none */
  id: string
  sku: string | null
  variantId: string
  productId: string
  /** Set when the product has more than one item in the feed: the same value for all of them */
  groupId: string | null
  title: string
  description: string
  link: string
  image: FeedImage | null
  additionalImages: FeedImage[]
  availability: "in_stock" | "out_of_stock"
  /** Units in stock; null when the variant's stock is not managed */
  quantity: number | null
  /** The regular price */
  price: Money
  /** Set when the current price is lower than the regular one */
  salePrice: Money | null
  brand: string | null
  condition: "new" | "refurbished" | "used"
  gtin: string | null
  mpn: string | null
  material: string | null
  /** Category names, the first one being the main category */
  categories: string[]
  /** The variant's option values in option order ("Size": "30 x 20 cm") */
  options: { name: string | null; value: string }[]
  dimensions: Dimensions
  /** Days between order and dispatch */
  handling: DayRange | null
  shipsFrom: string | null
  shipping: FeedShipping[]
}

/* ------------------------------------------------------------------ source (Medusa's product shape, loosely) */

export type SourceImage = { id?: string | null; url?: string | null; rank?: number | null }
export type SourceVariant = Partial<Dimensions> & {
  id: string
  sku?: string | null
  title?: string | null
  ean?: string | null
  upc?: string | null
  barcode?: string | null
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
  inventory_quantity?: number | null
  options?: { value?: string | null; option?: { title?: string | null } | null }[] | null
  images?: SourceImage[] | null
  calculated_price?: { calculated_amount?: number | null; original_amount?: number | null; currency_code?: string | null } | null
  metadata?: Record<string, unknown> | null
}
export type SourceProduct = Partial<Dimensions> & {
  id: string
  handle?: string | null
  title?: string | null
  description?: string | null
  material?: string | null
  thumbnail?: string | null
  /** Medusa's product status; only "published" (or no status at all, as in Store API answers) reaches a feed */
  status?: string | null
  images?: SourceImage[] | null
  categories?: { id?: string | null; name?: string | null; handle?: string | null }[] | null
  variants?: SourceVariant[] | null
  metadata?: Record<string, unknown> | null
}

/** Everything shop-specific. Every hook is optional; the defaults are listed with each one. */
export type MapHooks = {
  /** false leaves the whole product out (products sold by quote, a hidden category, …). Default: every product. */
  includeProduct?: (product: SourceProduct, market: FeedMarket) => boolean
  /** false leaves one variant out. Default: every variant with a price in the market's currency. */
  includeVariant?: (product: SourceProduct, variant: SourceVariant, market: FeedMarket) => boolean
  /** The address a photo is published at. Default: the stored URL. */
  imageUrl?: (product: SourceProduct, url: string, market: FeedMarket) => string
  /** Alt text of a photo in the market's language (medusa-image-alt, …). Default: none. */
  imageAlt?: (product: SourceProduct, url: string, market: FeedMarket) => string | null | undefined
  /** The product page of one variant. Default: {baseUrl}/products/{handle}, plus ?v_id={variant id} when the product has several items. */
  link?: (product: SourceProduct, variant: SourceVariant, ctx: { multi: boolean; market: FeedMarket }) => string
  /** Title and description in the market's language. Default: the product's own. */
  localize?: (product: SourceProduct, market: FeedMarket) => { title?: string | null; description?: string | null } | null | undefined
  /** Days between order and dispatch. Default: none. */
  handling?: (product: SourceProduct, market: FeedMarket) => DayRange | null | undefined
  /** Shipping prices of one item. Default: none (the channel's own shipping settings apply). */
  shipping?: (product: SourceProduct, variant: SourceVariant, dimensions: Dimensions, market: FeedMarket) => FeedShipping[]
}

export type MapOptions = {
  market: FeedMarket
  brand?: string | null
  /** ISO country the goods are sent from */
  shipsFrom?: string | null
  hooks?: MapHooks
}
