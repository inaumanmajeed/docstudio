'use client';

export function ThemeToggle(): React.JSX.Element {
  const toggle = (): void => {
    const root = document.documentElement;
    const explicit = root.dataset.theme;
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = explicit === 'dark' || (explicit !== 'light' && systemDark);
    const next = isDark ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      window.localStorage.setItem('theme', next);
    } catch {
      root.dataset.theme = next;
    }
  };
  return (
    <button type="button" className="icon-button" onClick={toggle} aria-label="Toggle color theme">
      <svg
        className="theme-icon-light"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      <svg
        className="theme-icon-dark"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
