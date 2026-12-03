# SEO strategy

## Principles

- Rank for what the product really does. Every claim on the site is backed by the 0.2.0 package, its tests or a rendered example.
- One primary topic per page. Documentation answers task queries, features answer capability queries, articles answer comparison and how-to queries.
- Technical quality first: static HTML, fast pages, one canonical URL per page, a clean sitemap.
- No ratings, reviews, customer logos or statistics are used anywhere, because none exist.

## Keyword map

Search volumes and difficulty are not measured here. No keyword tool was used, so no numbers are claimed. Validate the list in Search Console after launch.

| Page | Primary keyword | Secondary keywords | Intent |
| --- | --- | --- | --- |
| `/` | document template engine | JSON to PDF, document generation library, TypeScript | Navigational and commercial |
| `/features` | document generation features | template designer, data binding, PDF | Informational |
| `/features/visual-designer` | visual document designer | drag and drop document template editor, React document designer | Informational |
| `/features/dynamic-data-binding` | JSON data binding for documents | merge JSON into template, template expressions | Informational |
| `/features/pdf-generation` | generate PDF from HTML template | Playwright PDF, browser print to PDF | Informational and transactional |
| `/features/tables` | dynamic tables in PDF documents | repeating table header, table footer totals | Informational |
| `/features/rtl` | Arabic PDF generation | Urdu PDF, right to left documents | Informational |
| `/examples` | document template examples | invoice template, report template | Commercial |
| `/examples/invoice` | invoice template JSON | generate invoice from JSON | Transactional |
| `/examples/laboratory-report` | laboratory report template | clinical report template | Transactional |
| `/examples/business-report` | business report template | KPI report template | Transactional |
| `/examples/financial-statement` | financial statement template | income statement template | Transactional |
| `/examples/certificate` | certificate template | certificate generator from data | Transactional |
| `/examples/inventory-report` | inventory report template | stock report template | Transactional |
| `/docs/getting-started/quick-start` | docstudio quick start | renderDocument example | Navigational |
| `/docs/api/root` | docstudio API reference | renderDocument API | Navigational |
| `/docs/migration/upgrading-0-1-to-0-2` | docstudio 0.2.0 migration | upgrade docstudio | Navigational |
| `/articles/how-to-generate-dynamic-pdfs-in-react` | generate PDF in React | React PDF from template | Informational |
| `/articles/how-to-generate-documents-from-json-data` | generate document from JSON | JSON to document | Informational |
| `/articles/building-reusable-document-templates-in-typescript` | reusable document templates | template components TypeScript | Informational |
| `/articles/visual-document-design-vs-hardcoded-pdf-layouts` | visual document design vs code | template vs hardcoded PDF | Informational |
| `/articles/browser-printing-vs-server-side-pdf-generation` | browser print vs server PDF | headless Chromium PDF | Informational |
| `/articles/building-dynamic-reports-with-docstudio` | dynamic reports | data report from JSON | Informational |
| `/articles/handling-arabic-and-urdu-in-pdf-documents` | Arabic PDF generation | Urdu PDF, RTL PDF | Informational |

Each page's title and description are set in its frontmatter or in the route that renders it, and the test suite checks that they are unique and of a sensible length.

## Titles and descriptions

Titles carry the primary keyword first and the brand last. Descriptions are one or two plain sentences that state what the reader gets. They are not stuffed with keywords.

## Internal linking

- Every feature page links to related documentation and to a relevant example.
- Every article links to a feature page and to documentation.
- Documentation pages link to neighbours with previous and next links and breadcrumbs.
- The footer links to the main sections on every page.

## Content gaps

Candidates for later, written only when the product supports them:

- A comparison page for specific alternative libraries, which needs careful fact checking before publishing.
- Industry templates with real, reviewed sample data.
- A guide for Next.js integration and one for Express integration.
- Translated documentation for Arabic and Urdu readers.

## Measurement

After launch, use Search Console to see which queries and pages earn impressions, then refine titles and content from that data. No ranking or traffic expectation is stated here.

## Domain options

None has been bought and availability has not been checked. Check each with a registrar before deciding.

| Candidate | Notes | Availability |
| --- | --- | --- |
| `docstudio.dev` | Developer audience, short | Not checked |
| `docstudio.io` | Common for developer tools, usually higher cost | Not checked |
| `docstudio.app` | Fits a product with a designer | Not checked |
| `docstudio.tools` | Descriptive, less common | Not checked |

The name `docstudio` may also be used by other products. Search for conflicts before committing to a brand and domain.
