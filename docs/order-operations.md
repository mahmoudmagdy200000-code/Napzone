# Zoki live order intake

The public storefront is https://zokikids.vercel.app. The owner authorized accepting orders on 8 December 2026.

## Approved launch offer

| Model | Orderable color | Product price |
| --- | --- | --- |
| Papillon Bow Set / ZK006 | Cream / Pink | EGP 1,300 |
| Catwork Lilac Set / ZK007 / Fashion Mood | Black / Lilac | EGP 1,100 |

The Black / Pink Bow photographs remain available to view, but that color has no order SKU until its price and availability are confirmed. The original gray hero image remains a campaign image only.

## Confirmation before dispatch

Orders are requests pending a phone confirmation, paid by cash on delivery. On 9 December 2026 the owner approved sizes 6, 8, 10, 12, 14 and 16 for both launch outfits. The customer selects one of these six values; there is no free-text size entry. The API validates the selected size against the catalog before saving a new request. Existing saved requests keep their original receipt on retry. No stock count or guaranteed size availability is invented. Unknown shipping remains `null`, and the checkout explicitly says that the delivery charge and final total will be confirmed before dispatch. It must never be represented as free shipping.

The operator reviews each saved order, contacts the customer, agrees the size, availability and delivery charge, and only then arranges shipment. A website receipt is not a stock reservation, payment receipt or dispatch confirmation.

## Private persistence

Order records are immutable JSON in the private Vercel Blob store named `zoki-orders-private`, connected to the existing `napzone` project. Only the server uses its storage credential. In the owner's Vercel dashboard, open the project storage connection and browse the `production/orders/` prefix to review the saved order files. Each record includes contact details, requested sizes, exact colors, quantities, product-price snapshots and confirmation status.

Preview tests use `preview/orders/`; production uses `production/orders/`. Test order notes explicitly say not to fulfill or contact. Do not share storage credentials or order files publicly.

An order UUID maps to one create-only blob pathname. Repeated requests with the same normalized payload return the original receipt. Reusing that UUID for different details is rejected. A storage failure never produces a success message. Public responses omit phone, address, customer names and storage URLs.

## Configuration

- `ZOKI_CHECKOUT_ENABLED=true` enables order intake only when private storage is configured.
- The approved launch catalog is `src/data/launchCatalog.ts` and is shared with the server.
- Google Sheets product records have been updated with the two approved prices. The website does not claim a live Sheets connection: the service-account credential is not configured. A future connection requires an explicit `ZOKI_CATALOG_SOURCE=sheets` switch and verified variant and shipping rows.
- The project WAF limits `POST /api/order` to 10 requests per 60 seconds per IP and responds with 429 when exceeded.

## Release checks

Run `npm run build`, `npm run check:api`, `npm run test:api-runtime`, and `npm run test:orders`. The runtime smoke test emits and imports native Node ESM modules without bundling, so deployment imports are checked as well as types. Verify a real preview request is saved privately and a retry returns the same order, then verify the public domain after deployment. Keep unknown shipping, unavailable colors and error/retry states covered.
