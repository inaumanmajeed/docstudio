'use client';

import Script from 'next/script';
import { useEffect, useState } from 'react';

interface Props {
  readonly plausibleDomain: string;
  readonly gaId: string;
}

type Consent = 'granted' | 'denied' | 'unset';

const KEY = 'docstudio-analytics-consent';

function readConsent(): Consent {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === 'granted' || value === 'denied' ? value : 'unset';
  } catch {
    return 'unset';
  }
}

export function Analytics({ plausibleDomain, gaId }: Props): React.JSX.Element | null {
  const [consent, setConsent] = useState<Consent>('denied');
  useEffect(() => {
    setConsent(readConsent());
  }, []);
  const decide = (value: 'granted' | 'denied'): void => {
    try {
      window.localStorage.setItem(KEY, value);
    } catch {
      setConsent(value);
    }
    setConsent(value);
  };
  return (
    <>
      {plausibleDomain === '' ? null : (
        <Script
          defer
          data-domain={plausibleDomain}
          src="https://plausible.io/js/script.js"
          strategy="afterInteractive"
        />
      )}
      {gaId !== '' && consent === 'granted' ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
            strategy="afterInteractive"
          />
          <Script id="ga-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config',${JSON.stringify(gaId)},{anonymize_ip:true});`}
          </Script>
        </>
      ) : null}
      {gaId !== '' && consent === 'unset' ? (
        <div className="consent" role="dialog" aria-label="Analytics consent">
          <p>
            We would like to measure page views with Google Analytics. It sets cookies. Nothing is
            loaded unless you accept.
          </p>
          <div>
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                decide('granted');
              }}
            >
              Accept
            </button>
            <button
              type="button"
              className="button"
              onClick={() => {
                decide('denied');
              }}
            >
              Decline
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
