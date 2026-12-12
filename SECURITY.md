# Security policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.2.x | yes |
| 0.1.x | no |

## Reporting a vulnerability

Please **do not open a public issue** for a security problem. Report it privately:

- through GitHub: **Security → Report a vulnerability** on
  [haustex/cm-medusa-product-feeds](https://github.com/haustex/cm-medusa-product-feeds/security), or
- by e-mail to [dev@hauskayu.com](mailto:dev@hauskayu.com), subject "Security: medusa-product-feeds".

Include the plugin and Medusa versions, what an attacker can do, and steps to reproduce. We will confirm that we
received the report, keep you updated while we fix it, and credit you in the release notes if you wish.

## Scope

Of particular interest:

- a feed showing a product that is not published, a product outside the market's sales channel, or a price of
  another region;
- text from the catalog ending up unescaped in a feed file;
- making the feed route consume unbounded memory or CPU.

## Operating the plugin safely

- `GET /feeds/…` is public by design and needs no key: a feed holds what the storefront already shows (titles,
  prices, stock as in stock / out of stock, photos). Do not put anything else into an item through a hook.
- The plugin has no secrets and stores nothing. Hooks and formats are your own code and run inside the Medusa
  server: keep them free of network calls that could hang a request.
- A feed is rebuilt at most once per `cache_seconds` per format and market; put a CDN or your storefront in front
  of the route if you publish its address widely.
