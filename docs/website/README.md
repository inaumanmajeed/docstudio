# DocStudio website

The official website for DocStudio: marketing pages, feature pages, rendered examples, the documentation, technical articles and search. It lives in `website/` as a standalone Next.js app with its own `package.json`, lockfile and pnpm workspace. It is private and is never published to npm. The root package, its exports and its release history are not affected by it.

## Stack

- Next.js App Router, TypeScript, React, static generation. 172 pages are prerendered; there is no backend, database, CMS or account system.
- Plain CSS with custom properties. Light and dark themes follow the system setting and can be toggled.
- Markdown content with build-time syntax highlighting (Shiki). The only client JavaScript is the theme toggle, the search dialog, the mobile menu, one delegated copy-button handler and optional analytics.
- Search is a static index served at `/search-index.json` and queried in the browser. No paid service.

## Commands

Run from `website/`:

```bash
pnpm install
pnpm run dev
pnpm run build
pnpm run start
pnpm run test
pnpm run lint
pnpm run typecheck
pnpm run format:check
pnpm run check:site
pnpm run lighthouse
pnpm run verify
```

`build` first runs `content`, then `next build`. `check:site` starts the production server and crawls every sitemap URL. `lighthouse` builds with a localhost origin, runs Lighthouse for mobile and desktop on seven representative pages and fails below 90 in any category.

`check:site` and `lighthouse` need `NEXT_PUBLIC_SITE_URL` set to a localhost origin; both scripts set it themselves.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | The canonical origin, for example `https://docstudio.dev`. Without it every page is `noindex`, robots disallows everything and the sitemap is empty. |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | The Search Console verification token, rendered as a meta tag only when set. |
| `NEXT_PUBLIC_BING_SITE_VERIFICATION` | The Bing Webmaster verification token, rendered only when set. |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Enables Google Analytics 4, loaded only after the visitor accepts. |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | Enables Plausible, which sets no cookies. |

`.env.example` lists them with empty values.

## Content

| Folder | Content |
| --- | --- |
| `content/docs` | Hand-written getting started, concepts, guides, API reference, migration and resources |
| `content/features` | The five feature pages |
| `content/articles` | The seven technical articles |
| `content/examples` | Template and data JSON for the six examples |
| `content/generated` | Imported documentation center and API data, committed so the site builds standalone |

Every Markdown file has frontmatter: `title`, `description` (at most 160 characters, unique) and `updated`. Features also have `summary`, `image`, `imageAlt` and `related`. Articles also have `category` and `feature`.

The documentation center in `docs/center` is imported by `scripts/build-content.ts`. Pages that still describe the repository workflow, such as the example host, are filtered out by a stale phrase check. Run `pnpm run content` after changing `docs/center`.

## Examples and screenshots

Examples are rendered from the real published `docstudio` 0.2.0 package, not mocked. `pnpm run examples:render` regenerates the example images and `pnpm run screenshots` regenerates the designer screenshots. Both use Playwright and Chromium. `scripts/make-feature-images.ts` renders the table and right-to-left images used on the feature cards from the same package. The test suite renders every example and fails on any diagnostic.

## SEO behavior

- One canonical origin in `lib/site.ts`. Nothing is hard coded elsewhere.
- Every page has a unique title and description, a canonical URL, Open Graph and Twitter metadata and a robots directive.
- Structured data: `SoftwareApplication`, `Organization` and `WebSite` on the home page, `BreadcrumbList` on inner pages and `TechArticle` on documentation and articles. No ratings, prices, addresses or reviews are generated.
- `sitemap.xml` and `robots.txt` are generated from the same list of pages.
- Security headers, including a content security policy, are set in `next.config.ts`.

## Tests

`pnpm run test` covers the SEO infrastructure (origin handling, metadata, structured data, sitemap and robots with and without a domain), content integrity (unique titles and descriptions, valid internal links, navigation completeness, version match with the installed package), Markdown safety and that every example renders with no diagnostics. `pnpm run check:site` verifies the built output.

## Not done here

Deployment, DNS, domain purchase, Search Console and analytics accounts are owner tasks. See `LAUNCH-CHECKLIST.md`.
