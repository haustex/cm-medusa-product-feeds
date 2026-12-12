import type { FeedItem, FeedMarket } from "../core/types"

/** The head of a feed: what the channel shows as the feed's own title and description */
export type FeedChannel = { title: string; link: string; description: string }

export type RenderContext = {
  market: FeedMarket
  channel: FeedChannel
  /** Unit of the weights in the items ("g" in a default Medusa store) */
  weightUnit: string
  /** Unit of the dimensions in the items */
  dimensionUnit: string
  /** Plugin option `meta`: what the Meta formats write beyond their fixed columns */
  meta?: { shipping?: boolean }
}

/** One feed format: a name for the URL, the response type, and the function that writes the file */
export type FeedFormat = {
  name: string
  contentType: string
  /** File extension without the dot */
  extension: string
  render: (items: FeedItem[], ctx: RenderContext) => string
}
