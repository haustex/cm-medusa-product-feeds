import type { FeedItem } from "../core/types"
import type { FeedFormat, RenderContext } from "./types"
import { escapeXml as x, g, money } from "./xml"

/**
 * Google Merchant Center product feed: RSS 2.0 with the g: namespace, one <item> per variant.
 * https://support.google.com/merchants/answer/7052112
 */
const MAX_ADDITIONAL_IMAGES = 10

function item(i: FeedItem, ctx: RenderContext) {
  const size = i.options.map((o) => o.value).join(" / ")
  const shipping = i.shipping.map(
    (s) =>
      `<g:shipping>${g("country", s.country)}${s.region ? g("region", s.region) : ""}${g("service", s.service)}${g("price", money(s.price))}${g("min_transit_time", s.transit?.min)}${g("max_transit_time", s.transit?.max)}</g:shipping>`
  )
  return `<item>
${g("id", i.id)}
<title>${x(i.title)}</title>
<description>${x(i.description)}</description>
<link>${x(i.link)}</link>
${g("image_link", i.image?.url)}
${i.additionalImages.slice(0, MAX_ADDITIONAL_IMAGES).map((a) => g("additional_image_link", a.url)).join("")}
${g("availability", i.availability)}
${g("price", money(i.price))}
${i.salePrice ? g("sale_price", money(i.salePrice)) : ""}
${g("brand", i.brand)}
${g("condition", i.condition)}
${i.gtin ? g("gtin", i.gtin) : g("identifier_exists", "no")}
${g("mpn", i.mpn)}
${g("item_group_id", i.groupId)}
${i.groupId && size ? g("size", size) : ""}
${g("material", i.material)}
${g("product_type", i.categories[0])}
${i.dimensions.weight && i.dimensions.weight > 0 ? g("shipping_weight", `${i.dimensions.weight} ${ctx.weightUnit}`) : ""}
${g("min_handling_time", i.handling?.min)}
${g("max_handling_time", i.handling?.max)}
${g("ships_from_country", i.shipsFrom)}
${shipping.join("\n")}
</item>`.replace(/\n{2,}/g, "\n")
}

export const google: FeedFormat = {
  name: "google",
  contentType: "application/xml; charset=utf-8",
  extension: "xml",
  render: (items, ctx) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>${x(ctx.channel.title)}</title>
<link>${x(ctx.channel.link)}</link>
<description>${x(ctx.channel.description)}</description>
${items.map((i) => item(i, ctx)).join("\n")}
</channel>
</rss>
`,
}
