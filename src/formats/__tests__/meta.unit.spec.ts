import { mapProduct } from "../../core/map"
import type { FeedMarket } from "../../core/types"
import { csv, csvField } from "../csv"
import { meta, metaCountry, metaLanguage, metaLanguageFeed } from "../meta"
import { getFormat } from "../registry"

const ID: FeedMarket = { code: "id", country: "ID", currency: "IDR", language: "id-ID", baseUrl: "https://shop.test" }
const US: FeedMarket = { code: "us", country: "US", currency: "USD", language: "en-US", baseUrl: "https://shop.test/us" }
const ctx = (market: FeedMarket, weightUnit = "g") => ({ market, channel: { title: "", link: "", description: "" }, weightUnit, dimensionUnit: "cm" })

const product = (currency: string, small: number, large: number, title = 'Board "A", teak', description = "Line one\r\nLine two\r\n") => ({
  id: "prod_1",
  handle: "board",
  title,
  description,
  material: "Teak",
  weight: 900,
  images: [{ url: "https://m.test/a.jpg", rank: 0 }, { url: "https://m.test/b.jpg", rank: 1 }, { url: "https://m.test/c.jpg", rank: 2 }],
  categories: [{ name: "Boards" }],
  variants: [
    { id: "variant_1", sku: "SKU1", title: "Small", ean: "8991234567890", calculated_price: { calculated_amount: small, original_amount: small + 5, currency_code: currency }, options: [{ value: "30 x 20 cm" }] },
    { id: "variant_2", sku: "SKU2", title: "Large", calculated_price: { calculated_amount: large, currency_code: currency }, manage_inventory: true, inventory_quantity: 0 },
  ],
})

const idItems = mapProduct(product("idr", 150000, 250000), {
  market: ID,
  brand: "Shop",
  hooks: { shipping: () => [{ country: "ID", region: "JT", service: "Reguler: darat", price: { amount: 12000, currency: "IDR" } }, { country: "ID", service: "Kargo", price: { amount: 50000, currency: "IDR" } }] },
})
const usItems = mapProduct(product("usd", 20, 30, "Teak board", "An English text"), { market: US, brand: "Shop" })

/** A small RFC 4180 reader, to check the files the way a channel reads them */
function parse(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = [], field = "", quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ",") row.push(field), (field = "")
    else if (c === "\n") row.push(field), rows.push(row), (row = []), (field = "")
    else field += c
  }
  const [head, ...body] = rows
  return body.map((r) => Object.fromEntries(head.map((h, n) => [h, r[n]])))
}

describe("csv", () => {
  it("quotes what needs it and doubles inner quotes", () => {
    expect(csvField("SKU-1")).toBe("SKU-1")
    expect(csvField("in stock")).toBe('"in stock"')
    expect(csvField('6" bowl, teak')).toBe('"6"" bowl, teak"')
    expect(csvField(null)).toBe("")
    expect(csv(["a", "b"], [{ a: 1, b: "x y" }])).toBe('a,b\n1,"x y"\n')
  })
})

describe("meta main feed", () => {
  const text = meta.render(idItems, ctx(ID))
  const rows = parse(text)

  it("has Meta's column names in the header and one row per variant", () => {
    expect(text.split("\n")[0]).toBe(
      "id,title,description,availability,condition,price,link,image_link,brand,additional_image_link,sale_price,item_group_id,gtin,mpn,size,material,product_type,quantity_to_sell_on_facebook,shipping_weight"
    )
    expect(rows).toHaveLength(2)
  })

  it("writes the fields in Meta's formats", () => {
    expect(rows[0]).toEqual({
      id: "SKU1",
      title: 'Board "A", teak - Small',
      description: "Line one\nLine two",
      availability: "in stock",
      condition: "new",
      price: "150005.00 IDR",
      link: "https://shop.test/products/board?v_id=variant_1",
      image_link: "https://m.test/a.jpg",
      brand: "Shop",
      additional_image_link: "https://m.test/b.jpg,https://m.test/c.jpg",
      sale_price: "150000.00 IDR",
      item_group_id: "prod_1",
      gtin: "8991234567890",
      mpn: "SKU1",
      size: "30 x 20 cm",
      material: "Teak",
      product_type: "Boards",
      quantity_to_sell_on_facebook: "",
      shipping_weight: "900 g",
    })
  })

  it("adds the shipping column only when the option asks for it", () => {
    expect(text).not.toContain("Kargo")
    const withShipping = meta.render(idItems, { ...ctx(ID), meta: { shipping: true } })
    expect(withShipping.split("\n")[0].endsWith(",shipping_weight,shipping")).toBe(true)
    expect(parse(withShipping)[0].shipping).toBe("ID:JT:Reguler darat:12000.00 IDR,ID::Kargo:50000.00 IDR")
  })

  it("keeps a sold-out variant as out of stock, with its quantity", () => {
    expect(rows[1]).toMatchObject({ id: "SKU2", availability: "out of stock", sale_price: "", quantity_to_sell_on_facebook: "0", gtin: "" })
  })

  it("cuts texts at Meta's limits and leaves out what Meta cannot read", () => {
    const long = mapProduct(product("idr", 1, 2, "T".repeat(300), "D".repeat(12000)), { market: ID })
    const [row] = parse(meta.render(long, ctx(ID, "gram")))
    expect(row.title).toHaveLength(200)
    expect(row.description).toHaveLength(9999)
    expect(row.shipping_weight).toBe("")
    const longId = mapProduct({ ...product("idr", 1, 2), variants: [{ id: "v", sku: "S".repeat(101), calculated_price: { calculated_amount: 1, currency_code: "idr" } }] }, { market: ID })
    expect(parse(meta.render(longId, ctx(ID)))).toHaveLength(0)
  })
})

describe("meta country feed", () => {
  it("overrides price, sale price, availability and link for the market's country", () => {
    const text = metaCountry.render(usItems, ctx(US))
    expect(text.split("\n")[0]).toBe("id,override,price,sale_price,availability,link")
    expect(parse(text)).toEqual([
      { id: "SKU1", override: "US", price: "25.00 USD", sale_price: "20.00 USD", availability: "in stock", link: "https://shop.test/us/products/board?v_id=variant_1" },
      { id: "SKU2", override: "US", price: "30.00 USD", sale_price: "", availability: "out of stock", link: "https://shop.test/us/products/board?v_id=variant_2" },
    ])
  })
})

describe("meta language feed", () => {
  it("overrides title and description in the market's language", () => {
    const text = metaLanguageFeed.render(usItems, ctx(US))
    expect(text.split("\n")[0]).toBe("id,override,title,description")
    expect(parse(text)[0]).toEqual({ id: "SKU1", override: "en_XX", title: "Teak board - Small", description: "An English text" })
  })

  it("takes Meta's language code from the market, or the language with _XX", () => {
    expect(metaLanguage(US)).toBe("en_XX")
    expect(metaLanguage({ ...ID, language: "id" })).toBe("id_XX")
    expect(metaLanguage({ ...ID, meta_language: "id_ID" })).toBe("id_ID")
  })
})

describe("registry", () => {
  it("has the three Meta formats built in", () => {
    for (const name of ["meta", "meta-country", "meta-language"]) expect(getFormat(name)?.extension).toBe("csv")
  })
})
