# shopify-ats-endpoint-web

Free, 100% client-side public JSON feed builder & CSV exporter:

- **Shopify & WooCommerce Product Feed Inspector** (`/products.json`, `/collections.json`, `/wp-json/wc/store/v1/products`)
- **ATS Job Board Endpoint Builder** (Greenhouse, Lever & Ashby public JSON APIs)
- Instant schema normalization & RFC-4180 CSV export directly in the browser

Live tool: https://giangj.github.io/shopify-ats-endpoint-web/

## Bulk Extraction via Apify MCP

Need automated scheduled scraping across hundreds of stores or job boards? Use our companion HTTP + MCP Actors:

- [Shopify & WooCommerce Product Scraper](https://apify.com/maroon_jumpstart/apify-shopify-woo-scraper?fpr=x69q1l) — from `$1 / 1,000 products`
- [ATS Jobs Scraper (Greenhouse/Lever/Ashby)](https://apify.com/maroon_jumpstart/apify-ats-jobs-scraper?fpr=x69q1l) — from `$2 / 1,000 jobs`

## Development

```bash
npm install
npm test
npm run build
```

MIT License.
