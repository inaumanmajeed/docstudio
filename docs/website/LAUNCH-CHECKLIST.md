# Launch checklist

Items marked code are done in the repository. Items marked owner need an account, a purchase or a decision that only the owner can make. Nothing has been deployed, published or verified in a third party service.

## Code (done in the repository)

- [x] Static site with 172 pages, builds with no backend
- [x] Unique titles and descriptions, canonical URLs, Open Graph and Twitter metadata
- [x] Structured data without invented ratings, prices or addresses
- [x] `sitemap.xml` and `robots.txt` generated from the page list
- [x] Placeholder domain is `noindex` with an empty sitemap, so a staging deploy cannot be indexed by mistake
- [x] Security headers and content security policy
- [x] Consent-gated analytics, off unless configured
- [x] Privacy page
- [x] Automated tests, site crawler and Lighthouse runner

## Owner tasks, in order

1. [x] Domain decided by the owner: `docstudio.nauman.live` (a subdomain of a domain the owner already controls). Whether the DNS record exists yet has not been checked
2. [ ] Choose a host for a static or Node deployment (any host that runs `next start` or serves a Next.js build)
3. [ ] Set `NEXT_PUBLIC_SITE_URL` to `https://docstudio.nauman.live` in the host's environment and build. A local build with this value was checked: every canonical, the sitemap and robots use it
4. [ ] Add the `docstudio` record in the DNS zone of `nauman.live`, pointing at the value the host shows (usually a CNAME for a subdomain), and enable HTTPS
5. [ ] Not needed for a single subdomain; skip unless another hostname also serves the site
6. [ ] Open the live `/robots.txt`, `/sitemap.xml` and a few pages and confirm they use the final domain
7. [ ] Add the site as a property in Google Search Console
8. [ ] Verify ownership: either set `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` to the token Search Console gives you and redeploy, or use DNS verification
9. [ ] Submit `https://<domain>/sitemap.xml` in Search Console
10. [ ] Use URL inspection on the home page and request indexing
11. [ ] Optional: do the same in Bing Webmaster Tools with `NEXT_PUBLIC_BING_SITE_VERIFICATION`
12. [ ] Optional: create a Google Analytics 4 property and set `NEXT_PUBLIC_GA_MEASUREMENT_ID`, or set `NEXT_PUBLIC_PLAUSIBLE_DOMAIN`. Review the privacy page for your jurisdiction first
13. [ ] Update the privacy page with a real contact method
14. [ ] Run `pnpm run lighthouse` against the deployed build settings and compare
15. [ ] Add the site URL to the npm package `homepage` and the GitHub repository in a future release, which is a package change and needs its own approval

## Before each release

1. Run `pnpm run verify` in `website/`
2. Confirm `SITE.version` matches the published package version
3. Regenerate content with `pnpm run content` if `docs/center` changed
4. Regenerate screenshots if the designer UI changed
5. Review `git diff` for em dashes, comments and invented claims

## Status that must not be claimed until verified

Indexing, ranking, ownership of a Search Console property, deployment and traffic are all unverified at the time of writing.
