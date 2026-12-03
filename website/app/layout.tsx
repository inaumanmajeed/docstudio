import type { Metadata, Viewport } from 'next';
import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import { Analytics } from '@/components/Analytics';
import { CopyEnhancer } from '@/components/CopyEnhancer';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import {
  BING_SITE_VERIFICATION,
  GA_MEASUREMENT_ID,
  GOOGLE_SITE_VERIFICATION,
  IS_DOMAIN_CONFIGURED,
  PLAUSIBLE_DOMAIN,
  SITE,
  SITE_ORIGIN,
} from '@/lib/site';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: { default: `${SITE.name}: ${SITE.headline}`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  robots: IS_DOMAIN_CONFIGURED ? { index: true, follow: true } : { index: false, follow: false },
  icons: { icon: '/icon.svg' },
  verification: {
    ...(GOOGLE_SITE_VERIFICATION === '' ? {} : { google: GOOGLE_SITE_VERIFICATION }),
    ...(BING_SITE_VERIFICATION === ''
      ? {}
      : { other: { 'msvalidate.01': BING_SITE_VERIFICATION } }),
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfbfa' },
    { media: '(prefers-color-scheme: dark)', color: '#0d0f12' },
  ],
};

const THEME_SCRIPT =
  "try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}";

export default function RootLayout({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <a className="skip" href="#content">
          Skip to content
        </a>
        <SiteHeader />
        <main id="content">{children}</main>
        <SiteFooter />
        <CopyEnhancer />
        <Analytics plausibleDomain={PLAUSIBLE_DOMAIN} gaId={GA_MEASUREMENT_ID} />
      </body>
    </html>
  );
}
