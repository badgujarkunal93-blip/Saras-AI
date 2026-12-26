# Search audit

P1 — All routes inherited one hand-written title and description in app/layout.tsx. Private screens lacked an explicit crawl policy. Server metadata now defaults to noindex and nofollow. Only the homepage and ten static information pages opt in. The sitemap contains no user data. No notebook qualifies as a public publication.

P2 — /landing duplicated /. A permanent redirect consolidates both. Check redirects, canonical URLs, titles and sitemap membership with tests/public.spec.ts. Search engine coverage and historical indexed URLs remain unknown. Check Search Console after release.

Local development verification passed all three public.spec.ts tests, including the 11 canonical URLs, titles, descriptions, sitemap, social PNG, redirect and login header. The initial root slash comparison was corrected.
