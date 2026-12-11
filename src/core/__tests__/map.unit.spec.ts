import { mapProduct, mapProducts } from "../map"
import type { FeedMarket, SourceProduct } from "../types"

const ID: FeedMarket = { code: "id", country: "ID", currency: "IDR", language: "id-ID", baseUrl: "https://shop.test" }
const price = (amount: number, original = amount) => ({ calculated_amount: amount, original_amount: original, currency_code: "idr" })
const board = (over: Partial<SourceProduct> = {}): SourceProduct => ({
  id: "prod_1",
  handle: "board",
  title: "Board",
  description: "A teak board",
  status: "published",
  weight: 900,
  images: [{ url: "https://m.test/b.jpg", rank: 1 }, { url: "https://m.test/a.jpg", rank: 0 }],
  categories: [{ name: "Boards" }, { name: "Kitchen" }],
  variants: [
    { id: "variant_1", sku: "SKU1", title: "Small", calculated_price: price(100), manage_inventory: true, inventory_quantity: 3, options: [{ value: "Small", option: { title: "Size" } }] },
    { id: "variant_2", sku: "SKU2", title: "Large", calculated_price: price(150, 200), manage_inventory: true, inventory_quantity: 0, weight: 1200, length: 30, width: 20, height: 2 },
  ],
  ...over,
})

describe("mapProduct", () => {
  it("makes one item per priced variant, the SKU as id, grouped by product", () => {
    const [a, b] = mapProduct(board(), { market: ID, brand: "Shop", shipsFrom: "ID" })
    expect(a).toMatchObject({ id: "SKU1", mpn: "SKU1", groupId: "prod_1", title: "Board - Small", link: "https://shop.test/products/board?v_id=variant_1", brand: "Shop", shipsFrom: "ID" })
    expect(a.price).toEqual({ amount: 100, currency: "IDR" })
    expect(a.salePrice).toBeNull()
    expect(b.price).toEqual({ amount: 200, currency: "IDR" })
    expect(b.salePrice).toEqual({ amount: 150, currency: "IDR" })
    expect(a.categories).toEqual(["Boards", "Kitchen"])
    expect(a.options).toEqual([{ name: "Size", value: "Small" }])
  })

  it("orders photos by rank and keeps the main one out of the additional ones", () => {
    const [a] = mapProduct(board(), { market: ID })
    expect(a.image?.url).toBe("https://m.test/a.jpg")
    expect(a.additionalImages.map((i) => i.url)).toEqual(["https://m.test/b.jpg"])
  })

  it("prefers the variant's own photo, then the gallery, then the thumbnail", () => {
    const p = board()
    p.variants![0].images = [{ url: "https://m.test/v.jpg" }]
    expect(mapProduct(p, { market: ID })[0].image?.url).toBe("https://m.test/v.jpg")
    expect(mapProduct(board({ images: [], thumbnail: "https://m.test/t.jpg" }), { market: ID })[0].image?.url).toBe("https://m.test/t.jpg")
    expect(mapProduct(board({ images: [], thumbnail: null }), { market: ID })[0].image).toBeNull()
  })

  it("falls back to the product's weight and dimensions per field", () => {
    const [a, b] = mapProduct(board({ length: 10 }), { market: ID })
    expect(a.dimensions).toEqual({ weight: 900, length: 10, width: null, height: null })
    expect(b.dimensions).toEqual({ weight: 1200, length: 30, width: 20, height: 2 })
  })

  it("keeps sold-out variants as out_of_stock and reads unmanaged or backorder stock as in stock", () => {
    const p = board()
    p.variants!.push({ id: "variant_3", sku: "SKU3", calculated_price: price(1), manage_inventory: false }, { id: "variant_4", sku: "SKU4", calculated_price: price(1), manage_inventory: true, allow_backorder: true, inventory_quantity: 0 })
    const items = mapProduct(p, { market: ID })
    expect(items.map((i) => [i.availability, i.quantity])).toEqual([["in_stock", 3], ["out_of_stock", 0], ["in_stock", null], ["in_stock", 0]])
  })

  it("leaves out variants without a price, and a product with none left", () => {
    const p = board()
    p.variants![1].calculated_price = null
    const items = mapProduct(p, { market: ID })
    expect(items).toHaveLength(1)
    // a single item is not a group and links to the plain product page
    expect(items[0]).toMatchObject({ groupId: null, title: "Board", link: "https://shop.test/products/board" })
    p.variants![0].calculated_price = { calculated_amount: null }
    expect(mapProduct(p, { market: ID })).toEqual([])
  })

  it("leaves out drafts and products the hook refuses; a product without a status (Store API) is published", () => {
    expect(mapProduct(board({ status: "draft" }), { market: ID })).toEqual([])
    expect(mapProduct(board({ status: "proposed" }), { market: ID })).toEqual([])
    expect(mapProduct(board({ status: undefined }), { market: ID })).toHaveLength(2)
    expect(mapProduct(board(), { market: ID, hooks: { includeProduct: () => false } })).toEqual([])
    expect(mapProduct(board(), { market: ID, hooks: { includeVariant: (_p, v) => v.sku !== "SKU1" } }).map((i) => i.id)).toEqual(["SKU2"])
  })

  it("uses the variant id when there is no SKU, and the title as description when there is none", () => {
    const p = board({ description: null })
    p.variants![0].sku = null
    const [a] = mapProduct(p, { market: ID })
    expect(a).toMatchObject({ id: "variant_1", sku: null, mpn: null, description: "Board" })
  })

  it("applies the hooks: photo address and alt, language, link, handling, shipping", () => {
    const [a] = mapProduct(board(), {
      market: ID,
      hooks: {
        imageUrl: (_p, url) => url.replace("m.test", "cdn.test"),
        imageAlt: (_p, url) => `alt of ${url}`,
        localize: () => ({ title: "Talenan", description: "Talenan jati" }),
        link: (p, v) => `https://x.test/${p.handle}/${v.sku}`,
        handling: () => ({ min: 3, max: 14 }),
        shipping: (_p, _v, d) => [{ country: "ID", region: "JK", service: "Courier", price: { amount: (d.weight ?? 0) * 10, currency: "IDR" }, transit: { min: 2, max: 7 } }],
      },
    })
    expect(a.image).toEqual({ url: "https://cdn.test/a.jpg", alt: "alt of https://m.test/a.jpg" })
    expect(a).toMatchObject({ title: "Talenan - Small", description: "Talenan jati", link: "https://x.test/board/SKU1", handling: { min: 3, max: 14 } })
    expect(a.shipping[0].price.amount).toBe(9000)
  })
})

describe("mapProducts", () => {
  it("keeps the first item when two variants share an id", () => {
    const second = board({ id: "prod_2", handle: "other" })
    expect(mapProducts([board(), second], { market: ID }).map((i) => `${i.productId}:${i.id}`)).toEqual(["prod_1:SKU1", "prod_1:SKU2"])
  })
})
