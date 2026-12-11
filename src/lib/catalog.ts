import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, getVariantAvailability, QueryContext } from "@medusajs/framework/utils"
import type { SourceProduct, SourceVariant } from "../core/types"
import type { MarketOptions } from "./options"

/**
 * The published products of one market, as the mapper reads them: prices of the market's region, stock of the
 * market's sales channel (the same availability the Store API reports), texts in the market's language when the
 * Translation Module has them.
 */
const FIELDS = [
  "id", "title", "handle", "description", "material", "thumbnail", "status", "metadata", "weight", "length", "width", "height",
  "images.id", "images.url", "images.rank",
  "categories.id", "categories.name", "categories.handle",
  "variants.id", "variants.sku", "variants.title", "variants.ean", "variants.upc", "variants.barcode", "variants.metadata", "variants.variant_rank",
  "variants.manage_inventory", "variants.allow_backorder", "variants.weight", "variants.length", "variants.width", "variants.height",
  "variants.options.value", "variants.options.option.title",
  "variants.images.id", "variants.images.url", "variants.images.rank",
  "variants.calculated_price.*",
]
const PAGE = 100

type Query = { graph: (config: Record<string, unknown>, options?: Record<string, unknown>) => Promise<{ data: any[] }> }

export class ProductFeedsSetupError extends Error {
  constructor(message: string) {
    super(`[product-feeds] ${message}`)
    this.name = "ProductFeedsSetupError"
  }
}

async function regionOf(query: Query, market: MarketOptions): Promise<{ id: string; currency_code: string }> {
  const { data } = await query.graph({ entity: "region", fields: ["id", "currency_code", "countries.iso_2"], ...(market.region_id ? { filters: { id: market.region_id } } : {}) })
  const region = market.region_id ? data[0] : data.find((r) => (r.countries ?? []).some((c: { iso_2?: string }) => c.iso_2?.toLowerCase() === market.country.toLowerCase()))
  if (!region) throw new ProductFeedsSetupError(`market "${market.code}": no region ${market.region_id ? `with id ${market.region_id}` : `contains the country ${market.country}`}`)
  return region
}

async function salesChannelOf(query: Query, market: MarketOptions): Promise<string> {
  if (market.sales_channel_id) return market.sales_channel_id
  const { data } = await query.graph({ entity: "store", fields: ["default_sales_channel_id"] })
  const id = data[0]?.default_sales_channel_id
  if (!id) throw new ProductFeedsSetupError(`market "${market.code}": the store has no default sales channel; set sales_channel_id for the market`)
  return id
}

export async function listProducts(container: MedusaContainer, market: MarketOptions): Promise<SourceProduct[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as unknown as Query
  const [region, salesChannelId] = await Promise.all([regionOf(query, market), salesChannelOf(query, market)])

  // products of the sales channel (the link table is the one place that knows), then only the published ones
  const { data: links } = await query.graph({ entity: "product_sales_channel", fields: ["product_id"], filters: { sales_channel_id: salesChannelId } })
  const ids = [...new Set(links.map((l) => l.product_id as string))]
  const products: SourceProduct[] = []
  for (let i = 0; i < ids.length; i += PAGE) {
    const { data } = await query.graph(
      {
        entity: "product",
        fields: FIELDS,
        filters: { id: ids.slice(i, i + PAGE), status: "published" },
        context: { variants: { calculated_price: QueryContext({ region_id: region.id, currency_code: region.currency_code }) } },
      },
      // Medusa 2.22+: texts from the Translation Module in this locale; older versions ignore the option
      { locale: market.language }
    )
    products.push(...(data as SourceProduct[]))
  }
  // newest first, like the Store API's default listing: a stable order keeps feed diffs readable
  const byId = new Map(products.map((p) => [p.id, p]))
  const ordered = ids.map((id) => byId.get(id)).filter((p): p is SourceProduct => !!p)

  const managed = ordered.flatMap((p) => p.variants ?? []).filter((v) => v.manage_inventory)
  if (managed.length) {
    const availability = await getVariantAvailability(query as never, { variant_ids: managed.map((v) => v.id), sales_channel_id: salesChannelId })
    for (const v of managed) v.inventory_quantity = availability[v.id]?.availability ?? 0
  }
  for (const p of ordered) {
    p.variants = [...(p.variants ?? [])].sort((a, b) => rank(a) - rank(b))
  }
  return ordered
}

const rank = (v: SourceVariant) => ((v as { variant_rank?: number | null }).variant_rank ?? 0)
