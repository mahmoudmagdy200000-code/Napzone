# Product color galleries

The public storefront domain is https://zokikids.vercel.app.

ZK006 is one Papillon Bow Set with two photographed colorways: Cream / Pink and Black / Pink. The twelve owner-uploaded photos under public/images/ZK006/ are original WebP bytes with no crop, retouch, or recompression.

src/data/productPresentation.ts maps each color to six views: front, three-quarter, side, flat lay, hoodie detail, pants detail. This presentation mapping applies to the launch catalog and to an already-returned ZK006 record in a valid catalog response. The presentation mapping itself does not activate a product or change prices or stock.

Cream / Pink and Black / Pink are both enabled for order requests at EGP 1,300 under the same Papillon Bow Set. Each colorway has its own SKU and six original photos. Both offer the approved size choices 6, 8, 10, 12, 14 and 16. The selected color and size are preserved in the cart and saved order. Availability is confirmed before dispatch; no stock count is invented. Shipping is calculated once per order from the selected governorate and included in the displayed and saved total. See docs/order-operations.md for storage and launch behavior.

## Current launch collection

Only ZK006 Papillon Bow Set and ZK007 Catwork Lilac Set are displayed. Both the API catalog and the frontend apply the same explicit assortment filter, so legacy rows do not reappear when the catalog connection is enabled. Historical product data is left intact. A missing live row may use the curated display card without variants; it cannot be ordered. Failed catalog loads always disable checkout.

ZK007 has one Black / Lilac colorway and six original owner-uploaded WebP photos under public/images/ZK007/black-lilac/: front, three-quarter, side, flat-lay, sweatshirt-detail and pants-detail. All six files are byte-identical to the uploads; no crop, retouch or recompression was applied. Fashion Mood is approved for order requests at EGP 1,100, with the requested size confirmed before dispatch.

The existing gray Urban campaign image remains at the top of the homepage, using the independent heroImage constant. ZK001 is not part of the displayed product collection; its image is retained for the banner only.
