import { spawn, type ChildProcess } from 'node:child_process';

const PORT = process.env.CHECK_PORT ?? '3100';
const ORIGIN = `http://localhost:${PORT}`;

const problems: string[] = [];
const notes: string[] = [];

function fail(url: string, message: string): void {
  problems.push(`${url}: ${message}`);
}

async function waitForServer(): Promise<void> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${ORIGIN}/robots.txt`);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('the server did not start');
}

function attribute(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}=("([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return match?.[2] ?? match?.[3];
}

function decode(value: string): string {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');
}

function metaContent(html: string, key: string, value: string): string | undefined {
  for (const tag of html.match(/<meta\s[^>]*>/gi) ?? []) {
    if (attribute(tag, key) === value) {
      const content = attribute(tag, 'content');
      return content === undefined ? undefined : decode(content);
    }
  }
  return undefined;
}

interface Page {
  readonly url: string;
  readonly html: string;
}

const titles = new Map<string, string>();
const descriptions = new Map<string, string>();
const internalLinks = new Map<string, string>();
const imageSources = new Set<string>();

function checkPage(page: Page): void {
  const { url, html } = page;
  const path = new URL(url).pathname;
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1];
  if (title === undefined || title.trim() === '') fail(path, 'missing title');
  else {
    const decoded = decode(title);
    const previous = titles.get(decoded);
    if (previous !== undefined) fail(path, `duplicate title with ${previous}`);
    titles.set(decoded, path);
    if (decoded.length > 75) notes.push(`${path}: title is ${String(decoded.length)} characters`);
  }
  const description = metaContent(html, 'name', 'description');
  if (description === undefined || description === '') fail(path, 'missing description');
  else {
    const previous = descriptions.get(description);
    if (previous !== undefined) fail(path, `duplicate description with ${previous}`);
    descriptions.set(description, path);
    if (description.length > 175)
      notes.push(`${path}: description is ${String(description.length)} characters`);
    if (description.length < 60) fail(path, 'description is too short');
  }
  const canonicalTag = (html.match(/<link\s[^>]*>/gi) ?? []).find(
    (tag) => attribute(tag, 'rel') === 'canonical',
  );
  const canonical = canonicalTag === undefined ? undefined : attribute(canonicalTag, 'href');
  const expected = path === '/' ? ORIGIN : `${ORIGIN}${path}`;
  if (canonical !== expected) fail(path, `canonical is ${String(canonical)}, expected ${expected}`);
  const robots = metaContent(html, 'name', 'robots') ?? '';
  if (/noindex/i.test(robots)) fail(path, 'page is noindex');
  for (const key of ['og:title', 'og:description', 'og:url', 'og:image', 'og:type']) {
    if (metaContent(html, 'property', key) === undefined) fail(path, `missing ${key}`);
  }
  for (const key of ['twitter:card', 'twitter:title', 'twitter:image']) {
    if (metaContent(html, 'name', key) === undefined) fail(path, `missing ${key}`);
  }
  if (metaContent(html, 'property', 'og:url') !== expected)
    fail(path, 'og:url does not match the canonical');

  const h1 = html.match(/<h1[\s>]/g) ?? [];
  if (h1.length !== 1) fail(path, `expected one h1, found ${String(h1.length)}`);
  const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((match) => Number(match[1]));
  let previousLevel = 0;
  for (const level of levels) {
    if (previousLevel !== 0 && level > previousLevel + 1) {
      fail(path, `heading level jumps from h${String(previousLevel)} to h${String(level)}`);
      break;
    }
    previousLevel = level;
  }
  if (!/<html[^>]*\slang="en"/.test(html)) fail(path, 'missing html lang');
  if (!/<main[\s>]/.test(html)) fail(path, 'missing main landmark');

  for (const block of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const parsed: unknown = JSON.parse(block[1] ?? '');
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        typeof Reflect.get(parsed, '@type') !== 'string'
      ) {
        fail(path, 'JSON-LD without @type');
      }
    } catch {
      fail(path, 'JSON-LD is not valid JSON');
    }
  }
  if (path !== '/' && path !== '/privacy' && !html.includes('"BreadcrumbList"'))
    fail(path, 'missing BreadcrumbList');

  for (const tag of html.match(/<img\s[^>]*>/gi) ?? []) {
    const alt = attribute(tag, 'alt');
    if (alt === undefined) fail(path, 'image without alt');
    const src = attribute(tag, 'src');
    if (src !== undefined) imageSources.add(decode(src));
  }
  for (const tag of html.match(/<a\s[^>]*>/gi) ?? []) {
    const href = attribute(tag, 'href');
    if (href === undefined) continue;
    const decoded = decode(href);
    if (decoded.startsWith('/') && !decoded.startsWith('//'))
      internalLinks.set(decoded.split('#')[0] ?? decoded, path);
    if (decoded.startsWith('#')) {
      const id = decoded.slice(1);
      if (id !== '' && !html.includes(`id="${id}"`)) fail(path, `anchor ${decoded} has no target`);
    }
    if (/^https?:/.test(decoded) && !decoded.startsWith(ORIGIN)) {
      const rel = attribute(tag, 'rel') ?? '';
      if (!rel.includes('noopener')) fail(path, `external link without noopener: ${decoded}`);
    }
  }
}

async function main(): Promise<void> {
  let server: ChildProcess | undefined;
  if (process.env.CHECK_EXTERNAL_SERVER !== 'true') {
    server = spawn('npx', ['next', 'start', '--port', PORT], {
      stdio: 'ignore',
      env: { ...process.env, NEXT_PUBLIC_SITE_URL: ORIGIN },
    });
  }
  try {
    await waitForServer();

    const robots = await (await fetch(`${ORIGIN}/robots.txt`)).text();
    if (!/^User-Agent: \*/im.test(robots)) fail('/robots.txt', 'missing user agent');
    if (!/^Allow: \//im.test(robots)) fail('/robots.txt', 'does not allow crawling');
    if (!robots.includes(`Sitemap: ${ORIGIN}/sitemap.xml`))
      fail('/robots.txt', 'missing sitemap line');
    if (/Disallow:\s*\/\s*$/im.test(robots)) fail('/robots.txt', 'blocks the whole site');
    if (/Disallow:.*(_next|\.css\b|\.js\b)/i.test(robots))
      fail('/robots.txt', 'blocks rendering resources');

    const sitemapResponse = await fetch(`${ORIGIN}/sitemap.xml`);
    if (sitemapResponse.status !== 200)
      fail('/sitemap.xml', `status ${String(sitemapResponse.status)}`);
    const sitemap = await sitemapResponse.text();
    const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) =>
      decode(match[1] ?? ''),
    );
    if (locations.length === 0) fail('/sitemap.xml', 'no URLs');
    if (new Set(locations).size !== locations.length) fail('/sitemap.xml', 'duplicate URLs');
    for (const location of locations) {
      if (!location.startsWith(ORIGIN)) fail('/sitemap.xml', `foreign URL ${location}`);
      if (location.includes('?') || location.includes('#'))
        fail('/sitemap.xml', `query or fragment in ${location}`);
      if (location.length > `${ORIGIN}/`.length && location.endsWith('/'))
        fail('/sitemap.xml', `trailing slash ${location}`);
    }

    let checked = 0;
    for (const location of locations) {
      const response = await fetch(location, { redirect: 'manual' });
      if (response.status !== 200) {
        fail(location, `status ${String(response.status)}`);
        continue;
      }
      if (!(response.headers.get('content-type') ?? '').includes('text/html'))
        fail(location, 'not html');
      const headers = response.headers;
      for (const name of [
        'content-security-policy',
        'x-content-type-options',
        'referrer-policy',
        'x-frame-options',
        'strict-transport-security',
      ]) {
        if (headers.get(name) === null) fail(location, `missing header ${name}`);
      }
      if (headers.get('x-powered-by') !== null) fail(location, 'x-powered-by is exposed');
      checkPage({ url: location, html: await response.text() });
      checked += 1;
    }

    const missing = await fetch(`${ORIGIN}/this-page-does-not-exist`);
    if (missing.status !== 404)
      fail('/this-page-does-not-exist', `status ${String(missing.status)}, expected 404`);
    if (!/noindex/i.test(await missing.text()))
      fail('/this-page-does-not-exist', '404 page is not noindex');

    const slash = await fetch(`${ORIGIN}/docs/`, { redirect: 'manual' });
    if (![301, 307, 308].includes(slash.status))
      fail('/docs/', `trailing slash status ${String(slash.status)}`);
    else if (new URL(slash.headers.get('location') ?? '', ORIGIN).pathname !== '/docs')
      fail('/docs/', 'does not redirect to /docs');

    const queue = [...internalLinks.entries()].filter(([href]) => href !== '');
    const verified = new Set<string>(locations.map((location) => new URL(location).pathname));
    for (const [href, from] of queue) {
      if (verified.has(href)) continue;
      const response = await fetch(`${ORIGIN}${href}`, { redirect: 'manual' });
      verified.add(href);
      if (response.status !== 200)
        fail(from, `broken internal link ${href} (${String(response.status)})`);
    }

    for (const source of imageSources) {
      const url = source.startsWith('http') ? source : `${ORIGIN}${source}`;
      const response = await fetch(url);
      if (response.status !== 200) fail(source, `broken image (${String(response.status)})`);
    }

    console.log(`pages checked: ${String(checked)}`);
    console.log(`internal links verified: ${String(verified.size)}`);
    console.log(`images verified: ${String(imageSources.size)}`);
    console.log(`sitemap urls: ${String(locations.length)}`);
    for (const note of notes) console.log(`note: ${note}`);
  } finally {
    server?.kill();
  }
  if (problems.length > 0) {
    for (const problem of problems) console.error(`FAIL ${problem}`);
    console.error(`${String(problems.length)} problems`);
    process.exit(1);
  }
  console.log('site check passed');
}

await main();
