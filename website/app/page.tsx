import Image from 'next/image';
import Link from 'next/link';
import { Code } from '@/components/Code';
import { JsonLd } from '@/components/JsonLd';
import { EXAMPLES } from '@/lib/examples';
import { organizationLd, pageMetadata, softwareLd, websiteLd } from '@/lib/seo';
import { SITE } from '@/lib/site';
import { HOME_RENDER, HOME_TEMPLATE } from '@/lib/snippets';

export const metadata = pageMetadata({
  title: `${SITE.name}: dynamic document generation for TypeScript`,
  absoluteTitle: true,
  description:
    'Design document templates visually, bind JSON data and render consistent HTML, print output or PDF from your TypeScript application. Open source, MIT licensed.',
  path: '/',
});

const CAPABILITIES = [
  {
    title: 'Visual designer',
    text: 'A React editor with a paper-sized canvas, a toolbox of 14 components, an inspector, layers and undo.',
    href: '/features/visual-designer',
  },
  {
    title: 'Data binding',
    text: 'Bind any JSON to text, tables and repeaters. Expressions are a declarative AST with 35 built-in functions. Nothing is evaluated as JavaScript.',
    href: '/features/dynamic-data-binding',
  },
  {
    title: 'Print and PDF',
    text: 'Print in the browser with printHtml, or render PDF on a server with Chromium through Playwright.',
    href: '/features/pdf-generation',
  },
  {
    title: 'Tables',
    text: 'Data tables with repeating headers, zebra rows, footers with totals and fixed rows, split across pages.',
    href: '/features/tables',
  },
  {
    title: 'Right to left',
    text: 'English, Arabic and Urdu, with direction, alignment and table order mirrored.',
    href: '/features/rtl',
  },
  {
    title: 'Reusable components',
    text: 'Publish a component once and pin it by version in the templates that use it.',
    href: '/docs/guides/template-reuse',
  },
];

const ENTRY_POINTS = [
  ['docstudio', 'Core, render and renderDocument in one lightweight entry'],
  ['docstudio/core', 'Template schema, validation, migration, binding, expressions, compilation'],
  ['docstudio/render', 'Resolved document tree to HTML and CSS'],
  ['docstudio/designer', 'The React visual editor'],
  ['docstudio/pdf', 'Browser-safe PDF client and printHtml'],
  ['docstudio/server', 'Node PDF service on Playwright and Chromium'],
];

export default function HomePage(): React.JSX.Element {
  return (
    <>
      <JsonLd data={websiteLd()} />
      <JsonLd data={organizationLd()} />
      <JsonLd data={softwareLd()} />
      <div className="wrap">
        <section className="hero" aria-labelledby="hero-title">
          <p className="eyebrow">
            v{SITE.version} / {SITE.license} / TypeScript
          </p>
          <h1 id="hero-title">{SITE.headline}</h1>
          <p className="lead">{SITE.lead}</p>
          <div className="hero-actions">
            <Code lang="bash" code={SITE.installCommand} />
            <Link className="button button-primary" href="/docs/getting-started/quick-start">
              Quick start
            </Link>
            <Link className="button" href="/examples">
              See examples
            </Link>
          </div>
          <figure className="shot">
            <Image
              src="/screenshots/designer-laboratory-report.webp"
              width={2880}
              height={1800}
              preload
              sizes="(min-width: 1200px) 1100px, 100vw"
              alt="The DocStudio visual designer with a laboratory report open: toolbox on the left, the paper canvas in the middle, and the inspector for the selected table on the right"
            />
            <figcaption>
              The DocStudio {SITE.version} designer with a laboratory report and its sample JSON
              loaded.
            </figcaption>
          </figure>
        </section>

        <section className="section" aria-labelledby="problem-title">
          <div className="split">
            <div className="section-head">
              <h2 id="problem-title">Documents are usually code</h2>
              <p>
                Invoices, reports and certificates tend to start as layout code: coordinates, string
                templates and one-off styling. Every change needs a developer, and the preview
                rarely matches the output.
              </p>
            </div>
            <div className="section-head">
              <h2>DocStudio keeps them data</h2>
              <p>
                A template is JSON. A designer edits it visually, your data is merged into it, and
                one renderer produces the preview and the output. Designers change the layout,
                developers supply the data, and nobody edits the other&apos;s code.
              </p>
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="how-title">
          <div className="section-head">
            <h2 id="how-title">How it works</h2>
            <p>Three steps, each usable on its own.</p>
          </div>
          <ol className="steps">
            <li>
              <span className="n">01</span>
              <h3>Design</h3>
              <p>
                Build the template in the visual designer, or write the JSON by hand. Templates are
                versioned data you can store anywhere.
              </p>
            </li>
            <li>
              <span className="n">02</span>
              <h3>Bind</h3>
              <p>
                Point text, tables and repeaters at paths in your JSON. Add expressions for totals,
                flags and formats.
              </p>
            </li>
            <li>
              <span className="n">03</span>
              <h3>Render</h3>
              <p>
                Compile to a resolved tree and render HTML. Print from the browser, or produce a PDF
                on a server.
              </p>
            </li>
          </ol>
        </section>

        <section className="section" aria-labelledby="cap-title">
          <div className="section-head">
            <h2 id="cap-title">What you get</h2>
            <p>
              Every item here exists in version {SITE.version}. Limits are listed in the
              documentation.
            </p>
          </div>
          <div className="cap-grid">
            {CAPABILITIES.map((item) => (
              <div className="cap" key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
                <Link href={item.href}>Learn more about {item.title.toLowerCase()}</Link>
              </div>
            ))}
          </div>
        </section>

        <section className="section" aria-labelledby="code-title">
          <div className="section-head">
            <h2 id="code-title">A template and one call</h2>
            <p>
              The template is plain JSON. <code>renderDocument</code> compiles it with your data and
              returns HTML, or diagnostics when something is wrong. It never throws for template or
              data problems.
            </p>
          </div>
          <div className="split">
            <Code lang="json" title="template.json" code={HOME_TEMPLATE} />
            <Code lang="ts" title="render.ts" code={HOME_RENDER} />
          </div>
        </section>

        <section className="section" aria-labelledby="examples-title">
          <div className="section-head">
            <h2 id="examples-title">Real output from real templates</h2>
            <p>
              These images are rendered by the published package from the templates and data on each
              example page.
            </p>
          </div>
          <div className="example-grid">
            {EXAMPLES.slice(0, 3).map((example) => (
              <Link className="card" href={`/examples/${example.slug}`} key={example.slug}>
                <div className="card-media">
                  <Image
                    src={`/examples/${example.slug}.webp`}
                    width={1588}
                    height={2246}
                    sizes="(min-width: 1000px) 340px, 90vw"
                    alt={example.alt}
                    loading="lazy"
                  />
                </div>
                <div className="card-body">
                  <h3>{example.title}</h3>
                  <p>{example.summary}</p>
                </div>
              </Link>
            ))}
          </div>
          <p>
            <Link href="/examples">All six examples with source</Link>
          </p>
        </section>

        <section className="section" aria-labelledby="arch-title">
          <div className="section-head">
            <h2 id="arch-title">Architecture</h2>
            <p>
              Templates are migrated, validated, bound and compiled into a resolved document tree.
              The renderer turns that tree into HTML and CSS, and an output adapter prints it or
              produces a PDF. The designer preview and the output share the renderer.
            </p>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Import</th>
                  <th scope="col">Responsibility</th>
                </tr>
              </thead>
              <tbody>
                {ENTRY_POINTS.map(([name, text]) => (
                  <tr key={name}>
                    <td>
                      <code>{name}</code>
                    </td>
                    <td>{text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            One npm package with one runtime dependency. See{' '}
            <Link href="/docs/getting-started/requirements">requirements</Link>.
          </p>
        </section>

        <section className="section cta" aria-labelledby="cta-title">
          <div className="section-head">
            <h2 id="cta-title">Start in a few minutes</h2>
            <p>
              Install the package, render your first template, then add the designer when you need
              it.
            </p>
          </div>
          <Code lang="bash" code={SITE.installCommand} />
          <div className="hero-actions">
            <Link className="button button-primary" href="/docs/getting-started/introduction">
              Read the documentation
            </Link>
            <a className="button" href={SITE.repoUrl} rel="noopener noreferrer">
              GitHub repository
            </a>
            <a className="button" href={SITE.npmUrl} rel="noopener noreferrer">
              npm package
            </a>
          </div>
        </section>
      </div>
    </>
  );
}
