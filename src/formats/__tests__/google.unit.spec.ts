import { mapProduct } from "../../core/map"
import type { FeedMarket } from "../../core/types"
import { google } from "../google"
import { getFormat, registerFormat, formatNames } from "../registry"

const US: FeedMarket = { code: "us", country: "US", currency: "USD", language: "en-US", baseUrl: "https://shop.test/us" }
const ctx = { market: US, channel: { title: "Shop & Co — US", link: "https://shop.test/us", description: "Boards" }, weightUnit: "g", dimensionUnit: "cm" }

const items = mapProduct(
  {
    id: "prod_1",
    handle: "board",
    title: 'Board "A" & <B>',
    description: "It's teak",
    material: "Teak",
    weight: 900,
    images: [{ url: "https://m.test/a.jpg", rank: 0 }, { url: "https://m.test/b.jpg", rank: 1 }],
    categories: [{ name: "Boards" }],
    variants: [
      { id: "variant_1", sku: "SKU1", title: "Small", calculated_price: { calculated_amount: 20, original_amount: 25, currency_code: "usd" }, options: [{ value: "30 x 20 cm" }] },
      { id: "variant_2", sku: "SKU2", title: "Large", calculated_price: { calculated_amount: 30, currency_code: "usd" }, manage_inventory: true, inventory_quantity: 0, weight: null },
    ],
  },
  {
    market: US,
    brand: "Shop",
    shipsFrom: "ID",
    hooks: {
      handling: () => ({ min: 3, max: 14 }),
      shipping: () => [{ country: "US", service: "Air Freight", price: { amount: 72, currency: "USD" }, transit: { min: 7, max: 14 } }],
    },
  }
)

describe("google format", () => {
  const xml = google.render(items, ctx)

  it("writes one escaped, complete item per variant", () => {
    expect(xml).toContain(`<item>
<g:id>SKU1</g:id>
<title>Board &quot;A&quot; &amp; &lt;B&gt; - Small</title>
<description>It&apos;s teak</description>
<link>https://shop.test/us/products/board?v_id=variant_1</link>
<g:image_link>https://m.test/a.jpg</g:image_link>
<g:additional_image_link>https://m.test/b.jpg</g:additional_image_link>
<g:availability>in_stock</g:availability>
<g:price>25.00 USD</g:price>
<g:sale_price>20.00 USD</g:sale_price>
<g:brand>Shop</g:brand>
<g:condition>new</g:condition>
<g:identifier_exists>no</g:identifier_exists>
<g:mpn>SKU1</g:mpn>
<g:item_group_id>prod_1</g:item_group_id>
<g:size>30 x 20 cm</g:size>
<g:material>Teak</g:material>
<g:product_type>Boards</g:product_type>
<g:shipping_weight>900 g</g:shipping_weight>
<g:min_handling_time>3</g:min_handling_time>
<g:max_handling_time>14</g:max_handling_time>
<g:ships_from_country>ID</g:ships_from_country>
<g:shipping><g:country>US</g:country><g:service>Air Freight</g:service><g:price>72.00 USD</g:price><g:min_transit_time>7</g:min_transit_time><g:max_transit_time>14</g:max_transit_time></g:shipping>
</item>`)
  })

  it("marks a sold-out variant and leaves empty tags out", () => {
    const second = xml.slice(xml.indexOf("<g:id>SKU2</g:id>"))
    expect(second).toContain("<g:availability>out_of_stock</g:availability>")
    expect(second).toContain("<g:price>30.00 USD</g:price>")
    expect(second).not.toContain("sale_price")
    expect(second).not.toContain("<g:size>")
    expect(xml).not.toMatch(/\n\n/)
  })

  it("has the channel head and is well-formed at the edges", () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n<channel>\n<title>Shop &amp; Co — US</title>')).toBe(true)
    expect(xml.endsWith("</item>\n</channel>\n</rss>\n")).toBe(true)
  })

  it("writes a GTIN instead of identifier_exists when the variant has one", () => {
    const withGtin = google.render([{ ...items[0], gtin: "0123456789012" }], ctx)
    expect(withGtin).toContain("<g:gtin>0123456789012</g:gtin>")
    expect(withGtin).not.toContain("identifier_exists")
  })
})

describe("format registry", () => {
  it("knows google and takes more formats", () => {
    expect(getFormat("google")).toBe(google)
    registerFormat({ name: "plain", contentType: "text/plain", extension: "txt", render: (list) => list.map((i) => i.id).join("\n") })
    expect(formatNames()).toEqual(expect.arrayContaining(["google", "plain"]))
    expect(getFormat("plain")!.render(items, ctx)).toBe("SKU1\nSKU2")
    expect(() => registerFormat({ name: "Bad Name", contentType: "", extension: "", render: () => "" })).toThrow(/invalid format name/)
  })
})
