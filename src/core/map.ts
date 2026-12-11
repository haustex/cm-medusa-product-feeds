import type { Dimensions, FeedImage, FeedItem, MapOptions, SourceProduct, SourceVariant } from "./types"

/** In stock like Medusa's storefronts read it: unmanaged stock, backorders allowed, or at least one unit */
export const isInStock = (v: SourceVariant) => !v.manage_inventory || !!v.allow_backorder || (v.inventory_quantity ?? 0) > 0

/** A variant's own weight and dimensions, each falling back to the product's */
export function dimensionsOf(product: SourceProduct, variant?: SourceVariant | null): Dimensions {
  const v = variant ?? ({} as SourceVariant)
  return {
    weight: v.weight ?? product.weight ?? null,
    length: v.length ?? product.length ?? null,
    width: v.width ?? product.width ?? null,
    height: v.height ?? product.height ?? null,
  }
}

const hasPrice = (v: SourceVariant) => v.calculated_price?.calculated_amount != null

/**
 * One product → one feed item per variant that can be sold in the market.
 *
 * Left out: products that are not published, products the `includeProduct` hook refuses, and variants without a
 * price in the market (or refused by `includeVariant`). Variants that are out of stock stay in, as "out_of_stock":
 * a channel that no longer sees an item treats it as deleted and forgets its history.
 */
export function mapProduct(product: SourceProduct, options: MapOptions): FeedItem[] {
  const { market, hooks = {} } = options
  if (product.status != null && product.status !== "published") return []
  if (hooks.includeProduct && !hooks.includeProduct(product, market)) return []

  const variants = (product.variants ?? []).filter((v) => hasPrice(v) && (!hooks.includeVariant || hooks.includeVariant(product, v, market)))
  if (!variants.length) return []
  const multi = variants.length > 1

  const image = (url: string): FeedImage => ({
    url: hooks.imageUrl ? hooks.imageUrl(product, url, market) : url,
    alt: hooks.imageAlt?.(product, url, market) ?? null,
  })
  const gallery = [...(product.images ?? [])]
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
    .map((i) => i.url)
    .filter((u): u is string => !!u)
    .map(image)
  const text = hooks.localize?.(product, market)
  const productTitle = text?.title || product.title || ""
  const description = text?.description || product.description || productTitle
  const handling = hooks.handling?.(product, market) ?? null
  const categories = (product.categories ?? []).map((c) => c.name).filter((n): n is string => !!n)
  const base = market.baseUrl.replace(/\/+$/, "")

  return variants.map((v) => {
    const current = v.calculated_price!.calculated_amount!
    const regular = v.calculated_price?.original_amount ?? current
    const currency = (v.calculated_price?.currency_code || market.currency).toUpperCase()
    const own = v.images?.[0]?.url
    const main = (own ? image(own) : null) || gallery[0] || (product.thumbnail ? image(product.thumbnail) : null)
    const dimensions = dimensionsOf(product, v)
    return {
      id: v.sku || v.id,
      sku: v.sku || null,
      variantId: v.id,
      productId: product.id,
      groupId: multi ? product.id : null,
      title: multi ? `${productTitle} - ${v.title ?? ""}` : productTitle,
      description,
      link: hooks.link ? hooks.link(product, v, { multi, market }) : `${base}/products/${product.handle}${multi ? `?v_id=${v.id}` : ""}`,
      image: main,
      additionalImages: gallery.filter((g) => g.url !== main?.url),
      availability: isInStock(v) ? "in_stock" : "out_of_stock",
      quantity: v.manage_inventory ? Math.max(0, v.inventory_quantity ?? 0) : null,
      price: { amount: regular, currency },
      salePrice: regular > current ? { amount: current, currency } : null,
      brand: options.brand || null,
      condition: "new",
      gtin: v.ean || v.upc || v.barcode || null,
      mpn: v.sku || null,
      material: product.material || null,
      categories,
      options: (v.options ?? []).filter((o) => o.value != null && o.value !== "").map((o) => ({ name: o.option?.title ?? null, value: String(o.value) })),
      dimensions,
      handling,
      shipsFrom: options.shipsFrom || null,
      shipping: hooks.shipping ? hooks.shipping(product, v, dimensions, market) : [],
    }
  })
}

/** Every product of a catalog, in order. Ids that occur twice (two variants sharing a SKU) keep the first item only. */
export function mapProducts(products: SourceProduct[], options: MapOptions): FeedItem[] {
  const seen = new Set<string>()
  return products.flatMap((p) => mapProduct(p, options)).filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)))
}
