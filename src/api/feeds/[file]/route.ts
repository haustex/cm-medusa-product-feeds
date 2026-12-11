import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parseFeedFile, renderFeed } from "../../../lib/build"
import { getOptions } from "../../../lib/options"

/**
 * GET /feeds/{format}-{market}.{ext}, e.g. /feeds/google-us.xml: one product feed of one market (plugin options
 * `markets`). Public like the storefront's product pages: it holds nothing the Store API does not show.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const options = getOptions(req.scope)
  const target = parseFeedFile(String(req.params.file ?? ""), options)
  if (!target) {
    res.status(404).json({ type: "not_found", message: "No such feed" })
    return
  }
  const body = await renderFeed(req.scope, target.format, target.market, options)
  res.setHeader("Content-Type", target.format.contentType)
  res.setHeader("Cache-Control", `public, max-age=0, s-maxage=${options.cache_seconds}`)
  res.setHeader("X-Robots-Tag", "noindex")
  res.send(body)
}
