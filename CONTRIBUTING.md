# Contributing

Bug reports and pull requests are welcome. For a security problem, see [SECURITY.md](SECURITY.md) instead of
opening an issue.

## Setup

```bash
npm ci
npm run lint && npm run typecheck && npm test
npm run build && npm run check-pack
```

Node 20.19+ or 22.12+. The lockfile pins Medusa 2.19.0, the lowest supported release;
`node scripts/use-medusa.mjs 2.22.2` installs another one over it without saving (`npm ci` goes back).

## Layout

| Folder | What |
| --- | --- |
| `src/core` | The uniform feed item and the mapper. Imports nothing from Medusa. |
| `src/formats` | One file per feed format, and the registry. Imports nothing from Medusa. |
| `src/lib` | Plugin options, the catalog query (prices, stock, translations), the feed builder and its cache. |
| `src/api/feeds/[file]` | The public route. |
| `src/feeds.ts` | The official entry point for other plugins. |

Rules that keep feeds trustworthy:

- A change in `src/formats/google.ts` must not change the output for existing shops unless the changelog says so:
  the unit test compares a whole file.
- A new channel is a new file in `src/formats` plus a test with a complete expected file. Anything a channel needs
  that the uniform item does not have yet goes into `FeedItem` (and the mapper), not into the format.
- No shop-specific rule in the plugin: that is what hooks are for.

## Releasing

Bump `version` in package.json, add the CHANGELOG entry, tag `vX.Y.Z` and push the tag: `release.yml` runs the
full CI suite and publishes to npm through trusted publishing (OIDC, provenance attached).
