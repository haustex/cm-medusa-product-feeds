import fs from "node:fs"
import path from "node:path"
import type { ConfigModule, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { FeedMarket, MapHooks } from "../core/types"
import type { FeedChannel, FeedFormat } from "../formats/types"

export const PACKAGE_NAME = "medusa-product-feeds"

/** One market in the plugin options: the FeedMarket plus where its products and prices come from */
export type MarketOptions = FeedMarket & {
  /** The feed's own title and description. Default: the brand and the country. */
  channel?: Partial<FeedChannel>
  /** Medusa region the prices come from. Default: the region that contains `country`. */
  region_id?: string
  /** Sales channel whose products and stock are used. Default: the store's default sales channel. */
  sales_channel_id?: string
}

export type ProductFeedsOptions = {
  /** Brand written on every item */
  brand?: string
  /** ISO country the goods are sent from ("ID") */
  ships_from?: string
  /** Units of the weights and dimensions stored on products. Default g and cm (Medusa's own convention). */
  units?: { weight?: string; dimension?: string }
  markets?: MarketOptions[]
  /** Shop-specific rules (see MapHooks): which products, photo addresses, shipping prices, … */
  hooks?: MapHooks
  /** Meta formats: `shipping: true` adds the `shipping` column (rows of the `shipping` hook) to the main feed. Default false. */
  meta?: { shipping?: boolean }
  /** Feed formats of your own (TikTok, Pinterest, …) next to the built-in ones; one with a built-in name replaces it */
  formats?: FeedFormat[]
  /** Seconds a generated feed is kept in memory and announced to caches (s-maxage). Default 900; 0 = always fresh. */
  cache_seconds?: number
}

export type ResolvedOptions = Required<Pick<ProductFeedsOptions, "markets" | "hooks" | "formats" | "cache_seconds">> & {
  brand: string | null
  ships_from: string | null
  units: { weight: string; dimension: string }
  meta: { shipping: boolean }
}

export class ProductFeedsConfigError extends Error {
  constructor(message: string) {
    super(`[product-feeds] invalid options: ${message}`)
    this.name = "ProductFeedsConfigError"
  }
}

const MARKET_CODE = /^[a-z0-9][a-z0-9_]{0,15}$/
const FORMAT_NAME = /^[a-z][a-z0-9-]{0,31}$/

/** Checks the options once, so a typo fails with a clear message instead of an empty feed */
export function resolveOptions(options: ProductFeedsOptions | null | undefined): ResolvedOptions {
  const o = options ?? {}
  const fail = (m: string): never => {
    throw new ProductFeedsConfigError(m)
  }
  const markets = o.markets ?? []
  if (!Array.isArray(markets)) fail("`markets` must be a list")
  const seen = new Set<string>()
  for (const m of markets) {
    if (!m || typeof m !== "object") fail("every market must be an object")
    if (!MARKET_CODE.test(m.code ?? "")) fail(`market code "${m.code}" must be lower-case letters, digits or _ (it is part of the feed's file name)`)
    if (seen.has(m.code)) fail(`market code "${m.code}" is used twice`)
    seen.add(m.code)
    if (!/^[A-Za-z]{2}$/.test(m.country ?? "")) fail(`market "${m.code}": country must be an ISO 3166-1 alpha-2 code`)
    if (!/^[A-Za-z]{3}$/.test(m.currency ?? "")) fail(`market "${m.code}": currency must be an ISO 4217 code`)
    if (!m.language) fail(`market "${m.code}": language is missing ("en-US")`)
    if (m.meta_language != null && !/^[a-z]{2,3}_[A-Z]{2}$/.test(m.meta_language)) fail(`market "${m.code}": meta_language must be one of Meta's language codes ("en_XX", "id_ID")`)
    if (!/^https?:\/\//.test(m.baseUrl ?? "")) fail(`market "${m.code}": baseUrl must be the storefront address of the market ("https://example.com/us")`)
  }
  const formats = o.formats ?? []
  if (!Array.isArray(formats)) fail("`formats` must be a list")
  for (const f of formats) {
    if (!f || !FORMAT_NAME.test(f.name ?? "")) fail(`format name "${f?.name}" must be lower-case letters, digits or "-"`)
    if (!/^[a-z0-9]+$/.test(f.extension ?? "")) fail(`format "${f.name}": extension must be letters and digits ("xml", "tsv")`)
    if (typeof f.render !== "function" || !f.contentType) fail(`format "${f.name}": render and contentType are required`)
  }
  if (o.meta != null && (typeof o.meta !== "object" || (o.meta.shipping != null && typeof o.meta.shipping !== "boolean"))) fail("`meta.shipping` must be true or false")
  const cache = o.cache_seconds ?? 900
  if (!(Number.isFinite(cache) && cache >= 0)) fail("cache_seconds must be 0 or more")
  return {
    brand: o.brand?.trim() || null,
    ships_from: o.ships_from?.trim().toUpperCase() || null,
    units: { weight: o.units?.weight ?? "g", dimension: o.units?.dimension ?? "cm" },
    markets: markets.map((m) => ({ ...m, country: m.country.toUpperCase(), currency: m.currency.toUpperCase(), baseUrl: m.baseUrl.replace(/\/+$/, "") })),
    meta: { shipping: o.meta?.shipping === true },
    hooks: o.hooks ?? {},
    formats,
    cache_seconds: cache,
  }
}

type Entry = string | { resolve?: unknown; options?: unknown }

function packageNameAt(dir: string): string | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).name ?? null
  } catch {
    return null
  }
}

/** A resolve string that points at this package: its name, or a local path to a checkout of it */
export function isThisPackage(resolve: string): boolean {
  const r = resolve.replace(/\/+$/, "")
  if (r === PACKAGE_NAME || r.startsWith(`${PACKAGE_NAME}/`) || r.includes(`/${PACKAGE_NAME}`)) return true
  if (r.startsWith(".") || path.isAbsolute(r)) {
    for (let dir = path.resolve(r), i = 0; i < 6; i++, dir = path.dirname(dir)) {
      if (packageNameAt(dir) === PACKAGE_NAME) return true
    }
  }
  return false
}

/** The options given to this plugin in medusa-config, checked */
export function getOptions(container: MedusaContainer): ResolvedOptions {
  const config = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE) as ConfigModule
  for (const p of (config.plugins ?? []) as Entry[]) {
    const resolve = typeof p === "string" ? p : p.resolve
    if (typeof resolve === "string" && isThisPackage(resolve)) {
      return resolveOptions(typeof p === "string" ? {} : (p.options as ProductFeedsOptions))
    }
  }
  return resolveOptions({})
}
