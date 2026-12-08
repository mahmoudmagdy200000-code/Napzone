# Product color galleries

The public storefront domain is https://zokikids.vercel.app.

The reserved model ZK006 is one Papillon Bow Set with two colorways: Cream / Pink and Black / Pink. The twelve owner-uploaded photos under public/images/ZK006/ are original WebP bytes with no crop, retouch, or recompression.

src/data/productPresentation.ts maps each color to six views: front, three-quarter, side, flat lay, hoodie detail, pants detail. This presentation mapping applies to the preview catalog and to an already-returned ZK006 record in a valid catalog response. It does not activate a product or change prices or stock.

Color selection works during Coming Soon. The preview does not assert a price, sizes, or available inventory for this model. Before opening orders, populate verified commercial data and actual size/SKU rows using the exact color values Cream / Pink and Black / Pink. Changing color retains a previously selected size only if the new color has that size in stock.

The existing Coming Soon state and disabled checkout remain in place.

## Current launch collection

Only ZK006 Papillon Bow Set and ZK007 Catwork Lilac Set are displayed. Both the API catalog and the frontend apply the same explicit assortment filter, so legacy rows do not reappear when the catalog connection is enabled. Historical product data is left intact. During Coming Soon, a missing live row uses the curated preview with no sizes or stock; normal checkout mode does not synthesize products.

ZK007 has one Black / Lilac colorway and six original owner-uploaded WebP photos under public/images/ZK007/black-lilac/: front, three-quarter, side, flat-lay, sweatshirt-detail and pants-detail. All six files are byte-identical to the uploads; no crop, retouch or recompression was applied. The preview does not assert a price, sizes or inventory. Use the exact color value Black / Lilac when verified SKUs are configured.

The existing gray Urban campaign image remains at the top of the homepage, using the independent heroImage constant. ZK001 is not part of the displayed product collection; its image is retained for the banner only.
