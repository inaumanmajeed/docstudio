import type { NextConfig } from 'next';

const analyticsScripts: string[] = [];
if ((process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? '') !== '')
  analyticsScripts.push('https://plausible.io');
if ((process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '') !== '') {
  analyticsScripts.push('https://www.googletagmanager.com');
}
const analyticsConnect = [
  ...analyticsScripts,
  ...((process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '') === ''
    ? []
    : ['https://www.google-analytics.com', 'https://region1.google-analytics.com']),
];

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'production' ? '' : " 'unsafe-eval'"} ${analyticsScripts.join(' ')}`.trim(),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${analyticsConnect.join(' ')}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  trailingSlash: false,
  images: { formats: ['image/avif', 'image/webp'] },
  headers() {
    return Promise.resolve([
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        ],
      },
    ]);
  },
};

export default config;
