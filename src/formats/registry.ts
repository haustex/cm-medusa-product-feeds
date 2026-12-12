import { google } from "./google"
import { meta, metaCountry, metaLanguageFeed } from "./meta"
import type { FeedFormat } from "./types"

/**
 * The feed formats by name. `google`, `meta`, `meta-country` and `meta-language` are built in; another channel (TikTok, Pinterest, …) is one more FeedFormat:
 *
 *   import { registerFormat } from "medusa-product-feeds/formats"
 *   registerFormat({ name: "pinterest", contentType: "text/tab-separated-values; charset=utf-8", extension: "tsv", render })
 */
const formats = new Map<string, FeedFormat>([google, meta, metaCountry, metaLanguageFeed].map((f) => [f.name, f]))

const NAME = /^[a-z][a-z0-9-]{0,31}$/

export function registerFormat(format: FeedFormat) {
  // plain Error on purpose: src/core and src/formats import nothing from Medusa (usable in any script)
  // eslint-disable-next-line @medusajs/use-medusa-error-not-generic-error
  if (!NAME.test(format.name)) throw new Error(`medusa-product-feeds: invalid format name "${format.name}" (lower-case letters, digits and "-", at most 32)`)
  formats.set(format.name, format)
}
export const getFormat = (name: string): FeedFormat | undefined => formats.get(name)
export const formatNames = () => [...formats.keys()]
