# Zoki Kids

Premium editorial kidswear storefront built from Napzone (React, Vite, TypeScript, Tailwind).

## Current mode
The site **intentionally starts in PREVIEW MODE**. The demo catalog contains fictitious product names, prices, sizes and stock counts. Checkout remains disabled whenever the private Google Sheets server configuration is unavailable. Do not advertise products until genuine product photos, prices, stock and shipping prices have been entered.

## Google Sheets
Two separate Google Sheets have already been created:

- Catalog: https://docs.google.com/spreadsheets/d/1j6OQNl7C8prteXQ6vxjM7VZO4qWXvKc8Z_YwALhheSc/edit
  - Products columns: ProductID, Name, Subtitle, Description, Category, PriceEGP, CompareAtEGP, Featured, Material, Images, Active, SortOrder
  - Variants columns: SKU, ProductID, Color, Size, Stock, Active
  - Shipping columns: Governorate, FeeEGP, Active
- Orders (PRIVATE): https://docs.google.com/spreadsheets/d/1Ze4Sez7v6CHrb04GxrqLYuyOnLvPdgJfqw-NlE9OWuE/edit
  - Orders includes name, phone, address and order contents. Do not share publicly.

### Activating the Sheets API
1. Create a Google Cloud project with the Google Sheets API enabled and create a restricted service account key.
2. Share **both** spreadsheets directly with the service account email as Editor. Never publish the Orders spreadsheet.
3. Configure the Vercel project server-side environment variables for production, preview and development as appropriate:
   - `ZOKI_CATALOG_SHEET_ID=1j6OQNl7C8prteXQ6vxjM7VZO4qWXvKc8Z_YwALhheSc`
   - `ZOKI_ORDERS_SHEET_ID=1Ze4Sez7v6CHrb04GxrqLYuyOnLvPdgJfqw-NlE9OWuE`
   - `GOOGLE_SERVICE_ACCOUNT_JSON` as **encrypted/sensitive server environment variable**, never in source or client-side Vite variables.
   - `ZOKI_CHECKOUT_ENABLED=true` **only after** confirming the private Orders sheet receives orders correctly, product details are verified, legal policies are published, and basic rate limiting is configured. Default is OFF.
4. Redeploy and test `/api/catalog` and `/api/order`. Only set `Active=TRUE` for verified products/variants with accurate price, stock and shipment fees. Add production anti-bot/rate limiting and privacy/return policy before accepting customer orders.

The API validates SKU, quantity, price and available stock on the server and stores orders in private Google Sheets. **This is not an atomic stock-reservation or order-payment system.** Each order is PENDING_CONFIRMATION until someone checks stock and phones the customer. Concurrent requests may exceed stock unless staff reserve quantities or proper transactional inventory is added.

## Images
Set product image paths in `Products.Images` as comma- or newline-delimited URLs, e.g. `/images/ZK001/front.webp,/images/ZK001/back.webp`. Images may also be HTTPS-hosted. For local photos, commit compressed images under `public/images/ZK001/` and update the sheet. Use your own licensed product photos only.

The brand logo was supplied by the store owner and is installed as `public/zoki-logo.svg`.

## Development
```bash
npm ci
npm run build
npm run dev
```

## Release readiness
- [ ] Real photos, prices, sizes, measured stock and shipping fees
- [ ] Server-only Sheets authentication configured, with both sheets shared to service account
- [ ] API smoke tests passed; one real sandbox order saved exactly once
- [ ] Customer policy, privacy/contact information and lawful store details published
- [ ] Rate limiting/CAPTCHA; inventory reservation / manual stock reconciliation
- [ ] Test checkout and mobile breakpoints before running ads

**Never declare an order successful purely from the browser.**
