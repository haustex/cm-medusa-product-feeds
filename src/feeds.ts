/**
 * Official entry point for code that builds on this plugin inside a Medusa application (another plugin, a job, a
 * script run with `medusa exec`):
 *
 *   import { feedItems, getOptions } from "medusa-product-feeds/feeds"
 *   const options = getOptions(container)
 *   const items = await feedItems(container, options.markets[0])
 *
 * `feedItems` gives the same uniform items the feed files are written from. The mapper and the formats on their
 * own, without Medusa, are "medusa-product-feeds/core" and "medusa-product-feeds/formats".
 */
export { feedItems, renderFeed, parseFeedFile, clearFeedCache } from "./lib/build"
export { listProducts, ProductFeedsSetupError } from "./lib/catalog"
export { getOptions, resolveOptions, ProductFeedsConfigError } from "./lib/options"
export type { ProductFeedsOptions, MarketOptions, ResolvedOptions } from "./lib/options"
export type * from "./core/types"
export type { FeedFormat, FeedChannel, RenderContext } from "./formats/types"
