import { parseFeedFile } from "../build"
import { isThisPackage, ProductFeedsConfigError, resolveOptions } from "../options"

const market = { code: "us", country: "us", currency: "usd", language: "en-US", baseUrl: "https://shop.test/us/" }

describe("resolveOptions", () => {
  it("fills the defaults and normalizes the markets", () => {
    const o = resolveOptions({ brand: " Shop ", ships_from: "id", markets: [market] })
    expect(o).toMatchObject({ brand: "Shop", ships_from: "ID", units: { weight: "g", dimension: "cm" }, cache_seconds: 900, hooks: {}, meta: { shipping: false } })
    expect(resolveOptions({ meta: { shipping: true } }).meta.shipping).toBe(true)
    expect(o.markets[0]).toMatchObject({ country: "US", currency: "USD", baseUrl: "https://shop.test/us" })
    expect(resolveOptions(undefined).markets).toEqual([])
  })

  it.each([
    [{ markets: [{ ...market, code: "US" }] }, /market code/],
    [{ markets: [market, market] }, /used twice/],
    [{ markets: [{ ...market, country: "usa" }] }, /country/],
    [{ markets: [{ ...market, currency: "$" }] }, /currency/],
    [{ markets: [{ ...market, language: "" }] }, /language/],
    [{ markets: [{ ...market, baseUrl: "shop.test" }] }, /baseUrl/],
    [{ markets: [{ ...market, meta_language: "en-US" }] }, /meta_language/],
    [{ cache_seconds: -1 }, /cache_seconds/],
    [{ meta: { shipping: "yes" } }, /meta\.shipping/],
    [{ formats: [{ name: "Bad Name", extension: "tsv", contentType: "text/plain", render: () => "" }] }, /format name/],
    [{ formats: [{ name: "pins", extension: "tsv", contentType: "text/plain" }] }, /render/],
  ])("refuses %j", (options, message) => {
    expect(() => resolveOptions(options as never)).toThrow(ProductFeedsConfigError)
    expect(() => resolveOptions(options as never)).toThrow(message)
  })
})

describe("parseFeedFile", () => {
  const options = resolveOptions({ markets: [market, { ...market, code: "id", country: "id", currency: "idr" }] })
  it("reads format and market from the file name", () => {
    expect(parseFeedFile("google-us.xml", options)).toMatchObject({ format: { name: "google" }, market: { code: "us" } })
    expect(parseFeedFile("google-id.xml", options)?.market.code).toBe("id")
    expect(parseFeedFile("meta-id.csv", options)).toMatchObject({ format: { name: "meta" }, market: { code: "id" } })
    expect(parseFeedFile("meta-country-us.csv", options)).toMatchObject({ format: { name: "meta-country" }, market: { code: "us" } })
    expect(parseFeedFile("meta-language-us.csv", options)).toMatchObject({ format: { name: "meta-language" }, market: { code: "us" } })
  })
  it("refuses unknown formats, markets, extensions and odd names", () => {
    for (const f of ["google-de.xml", "bing-us.xml", "google-us.csv", "google.xml", "../google-us.xml", "google-us.xml/x", "GOOGLE-us.xml", ""]) expect(parseFeedFile(f, options)).toBeNull()
  })
})

describe("isThisPackage", () => {
  it("recognizes the package name and paths to it", () => {
    expect(isThisPackage("medusa-product-feeds")).toBe(true)
    expect(isThisPackage("/srv/app/node_modules/medusa-product-feeds")).toBe(true)
    expect(isThisPackage("medusa-payment-doit")).toBe(false)
  })
})

describe("formats of your own", () => {
  it("are served next to the built-in ones", () => {
    const pins = { name: "pins", extension: "tsv", contentType: "text/tab-separated-values; charset=utf-8", render: () => "id\n" }
    const options = resolveOptions({ markets: [market], formats: [pins] })
    expect(parseFeedFile("pins-us.tsv", options)?.format).toBe(pins)
    expect(parseFeedFile("pins-us.xml", options)).toBeNull()
    expect(parseFeedFile("google-us.xml", options)?.format.name).toBe("google")
  })
})
