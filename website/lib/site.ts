const PLACEHOLDER_ORIGIN = 'https://docstudio.example';

function configuredOrigin(): string | undefined {
  const raw = process.env.NEXT_PUBLIC_SITE_URL;
  if (raw === undefined || raw.trim() === '') return undefined;
  const url = new URL(raw.trim());
  return url.origin;
}

export const SITE = {
  name: 'DocStudio',
  tagline: 'Design. Compose. Render.',
  headline: 'Professional documents. Built dynamically.',
  lead: 'Design document templates visually, bind JSON data, and generate consistent documents from your application.',
  description:
    'DocStudio is a TypeScript toolkit for dynamic document generation: design templates visually, bind JSON data, and render HTML, print output or PDF.',
  packageName: 'docstudio',
  version: '0.2.0',
  license: 'MIT',
  npmUrl: 'https://www.npmjs.com/package/docstudio',
  repoUrl: 'https://github.com/inaumanmajeed/docstudio',
  issuesUrl: 'https://github.com/inaumanmajeed/docstudio/issues',
  installCommand: 'npm install docstudio',
  locale: 'en_US',
} as const;

export const SITE_ORIGIN = configuredOrigin() ?? PLACEHOLDER_ORIGIN;
export const IS_DOMAIN_CONFIGURED = configuredOrigin() !== undefined;
export const IS_PLACEHOLDER_DOMAIN = !IS_DOMAIN_CONFIGURED;
export const GOOGLE_SITE_VERIFICATION = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ?? '';
export const BING_SITE_VERIFICATION = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ?? '';
export const PLAUSIBLE_DOMAIN = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? '';
export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '';

export function absoluteUrl(path: string): string {
  const clean = path === '/' ? '' : path.replace(/\/+$/, '');
  return `${SITE_ORIGIN}${clean}`;
}
