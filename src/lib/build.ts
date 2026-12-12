import type { MedusaContainer } from "@medusajs/framework/types"
import { mapProducts } from "../core/map"
import type { FeedItem } from "../core/types"
import { getFormat } from "../formats/registry"
import type { FeedFormat } from "../formats/types"
import { listProducts } from "./catalog"
import { getOptions, type MarketOptions, type ResolvedOptions } from "./options"

/** "google-id.xml" → the format and market it names, or null */
export function parseFeedFile(file: string, options: ResolvedOptions): { format: FeedFormat; market: MarketOptions } | null {
  const m = /^([a-z][a-z0-9-]*)-([a-z0-9][a-z0-9_]*)\.([a-z0-9]+)$/.exec(file)
  if (!m) return null
  // the market code is everything after the LAST "-" (codes have none), so format names may contain dashes
  const format = options.formats.find((f) => f.name === m[1]) ?? getFormat(m[1])
  const market = options.markets.find((x) => x.code === m[2])
  if (!format || !market || format.extension !== m[3]) return null
  return { format, market }
}

/** The feed items of one market: every published, priced variant of the market's sales channel */
export async function feedItems(container: MedusaContainer, market: MarketOptions, options = getOptions(container)): Promise<FeedItem[]> {
  const products = await listProducts(container, market)
  return mapProducts(products, { market, brand: options.brand, shipsFrom: options.ships_from, hooks: options.hooks })
}

const cache = new Map<string, { at: number; body: string }>()

/** One feed file as text; kept in memory for `cache_seconds` */
export async function renderFeed(container: MedusaContainer, format: FeedFormat, market: MarketOptions, options = getOptions(container)): Promise<string> {
  const key = `${format.name}:${market.code}`
  const hit = cache.get(key)
  if (hit && options.cache_seconds > 0 && Date.now() - hit.at < options.cache_seconds * 1000) return hit.body
  const items = await feedItems(container, market, options)
  const country = market.country
  const body = format.render(items, {
    market,
    channel: {
      title: market.channel?.title ?? [options.brand, `${country} (${market.currency})`].filter(Boolean).join(" — "),
      link: market.channel?.link ?? market.baseUrl,
      description: market.channel?.description ?? [options.brand, country].filter(Boolean).join(" — "),
    },
    weightUnit: options.units.weight,
    dimensionUnit: options.units.dimension,
    meta: options.meta,
  })
  cache.set(key, { at: Date.now(), body })
  return body
}

/** Forget the generated feeds (after a product change, in tests) */
export const clearFeedCache = () => cache.clear()
