# Release checks

- [ ] P1 Confirm shared summary visibility and review all interim policies before publishing. Test separate guest, student, mentor and admin sessions.
- [ ] Run npm run typecheck, npm run lint, npm test, npm run build and TEST_PRODUCTION=1 npm test with isolated test data.
- [ ] Confirm deployment origin and VERCEL_ENV. Check preview protection, private response headers, redirects, missing pages and auth callbacks.
- [ ] Supply GOOGLE_SITE_VERIFICATION and BING_SITE_VERIFICATION if using HTML verification. Submit /sitemap.xml after checking live canonical tags and robots.
- [ ] Validate JSON-LD with Schema.org and Rich Results Test. Crawl internal links and inspect social cards. Measure PageSpeed and run keyboard and screen reader checks.
- [ ] Verify consent before enabling analytics. Exclude account identifiers, dynamic URLs, prompts, source text and uploaded files. No tracking IDs configured by this change.
