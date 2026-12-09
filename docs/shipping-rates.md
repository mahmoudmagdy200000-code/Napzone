# Current Zoki shipping charges

Effective 9 December 2026. These are temporary **Zoki customer charges**, chosen at the owner's request until a shipping company is contracted. They are not a negotiated courier quotation or a guarantee of courier coverage.

| Governorates | EGP per order |
| --- | ---: |
| القاهرة، الجيزة، القليوبية، الشرقية | 120 |
| الإسكندرية، الدقهلية، الغربية، المنوفية، البحيرة، كفر الشيخ، دمياط، بورسعيد، الإسماعيلية، السويس | 130 |
| الفيوم، بني سويف، المنيا، أسيوط | 150 |
| سوهاج، قنا، الأقصر، أسوان، البحر الأحمر، مطروح | 170 |
| الوادي الجديد، شمال سيناء، جنوب سيناء | 190 |

All 27 governorates have an explicit fee in `src/data/launchCatalog.ts`. The charge applies once to the entire order, not once per item or color. Customer-facing totals already include this shipping charge. Carrier taxes, cash-collection charges, pickup charges or extra parcels are operating costs for the merchant to review; they are not silently added to an accepted customer order.

## Public benchmarks reviewed

The rates above are an operating estimate with a buffer, informed by these public pages reviewed on 9 December 2026. They are not exact reproductions of any carrier's rate card.

- [AnQA rates](https://anqashippingco.com/rates/), updated 8 November 2026: published regional prices of EGP 80–120 for packages up to 2 kg and 30 × 30 cm; packaging excluded, and pickup charges depend on location.
- [iDeliver pricing](https://ideliveregypt.com/ar/pricing), effective April 2026: published regional prices around EGP 75–150; pickup is separate and exact remote-address coverage requires checking.
- [ShipBlu pricing](https://shipblu.com/en/pricing): prices vary with monthly volume, package size/count and destination. The displayed calculator price includes a volume discount, excludes applicable taxes and adds a 0.5% cash-collection fee (minimum EGP 1). Do not use its displayed discounted base as a universal new-merchant tariff.
- [Bosta pricing](https://bosta.co/ar-eg/pricing): fees depend on order type, location, package size and volume, before VAT. No numeric Bosta quote was used because its public numerical table was unavailable during review.

Published benchmark fees do not establish pickup availability or a final contract from the workshop in 10th of Ramadan. Delivery coverage is confirmed before dispatch, especially for remote addresses.

## Updating rates

Update the shared catalog after agreeing actual carrier charges. The API computes shipping and totals from that catalog rather than trusting browser-supplied prices. Each saved order preserves its fee and total. An idempotent retry returns the original saved receipt even if the catalog later changes or the old order has unknown shipping. Any exceptional change to an already accepted customer charge must be agreed before dispatch; do not overwrite historical order records.
