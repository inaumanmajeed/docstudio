import type { JSX } from 'react';

const PATHS = {
  undo: 'M3 7h7a3.5 3.5 0 0 1 0 7H7M6 4 3 7l3 3',
  redo: 'M13 7H6a3.5 3.5 0 0 0 0 7h3M10 4l3 3-3 3',
  zoomIn: 'M7 12.5a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11zM11 11l3.5 3.5M7 5v4M5 7h4',
  zoomOut: 'M7 12.5a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11zM11 11l3.5 3.5M5 7h4',
  text: 'M3 4V3h10v1M8 3v10M6 13h4',
  image: 'M2.5 3h11v10h-11zM2.5 11l3.5-3.5 3 3 2-2 2.5 2.5M10.5 6h.01',
  divider: 'M2 8h12',
  shape: 'M3 3h6v6H3zM8 8h5v5H8z',
  stack: 'M3 3h10v4H3zM3 9h10v4H3z',
  row: 'M3 3h4v10H3zM9 3h4v10H9z',
  grid: 'M3 3h4v4H3zM9 3h4v4H9zM3 9h4v4H3zM9 9h4v4H9z',
  fixed: 'M2 5V2h3M11 2h3v3M14 11v3h-3M5 14H2v-3M5.5 5.5h5v5h-5z',
  section: 'M2.5 3h11M2.5 6.5h11v6.5h-11z',
  table: 'M2.5 3h11v10h-11zM2.5 6.5h11M2.5 9.8h11M6.2 3v10',
  repeater: 'M3 5a4 4 0 0 1 7-1.5L11 5M11 2v3H8M13 11a4 4 0 0 1-7 1.5L5 11M5 14v-3h3',
  pageNumber: 'M6 2 5 14M11 2l-1 12M3 6h11M2 10h11',
  qr: 'M2.5 2.5h4v4h-4zM9.5 2.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h1.5v1.5H9.5zM12 12h1.5v1.5H12z',
  barcode: 'M3 3v10M5.5 3v10M8 3v10M10 3v10M13 3v10',
  component: 'M8 2l5 3v6l-5 3-5-3V5zM8 8l5-3M8 8v6M8 8 3 5',
  slot: 'M3 3h2M7 3h2M11 3h2M13 5v2M13 9v2M13 13h-2M9 13H7M5 13H3M3 11V9M3 7V5',
  chevronRight: 'M6 3.5 10.5 8 6 12.5',
  chevronDown: 'M3.5 6 8 10.5 12.5 6',
  search: 'M7 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10zM11 11l3 3',
  eye: 'M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8zM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  eyeOff: 'M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8zM2.5 2.5l11 11',
  grip: 'M6 3.5h.01M10 3.5h.01M6 8h.01M10 8h.01M6 12.5h.01M10 12.5h.01',
  plus: 'M8 3v10M3 8h10',
  trash: 'M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.7 8.5h5.6l.7-8.5M7 7v4M9 7v4',
  copy: 'M5.5 5.5h7v8h-7zM3.5 10.5v-8h7',
  x: 'M4 4l8 8M12 4 4 12',
  check: 'M3 8.5 6.5 12 13 4.5',
  layers: 'M8 2l6 3.5L8 9 2 5.5zM2 8.5 8 12l6-3.5',
  inspector: 'M3 4.5h10M3 8h10M3 11.5h10M10 3v3M5.5 6.5v3M9 10v3',
  data: 'M3 4c0-1 2.2-2 5-2s5 1 5 2-2.2 2-5 2-5-1-5-2zM3 4v8c0 1 2.2 2 5 2s5-1 5-2V4M3 8c0 1 2.2 2 5 2s5-1 5-2',
  library: 'M2.5 3.5h4v9h-4zM7.5 3.5h3v9h-3zM11.5 4 14 3.5l1 9-2.5.8z',
  json: 'M6 2.5C4.5 2.5 4.5 4 4.5 5.5S4 8 2.5 8c1.5 0 2 .5 2 2s0 3 1.5 3M10 2.5c1.5 0 1.5 1.5 1.5 3S12 8 13.5 8c-1.5 0-2 .5-2 2s0 3-1.5 3',
  alert: 'M8 2.5 14 13H2zM8 6.5v3M8 11.2v.01',
  panelLeft: 'M2.5 3h11v10h-11zM6 3v10',
  panelRight: 'M2.5 3h11v10h-11zM10 3v10',
  save: 'M3 3h8l2 2v8H3zM5.5 3v3.5h4V3M5.5 13V9h5v4',
  download: 'M8 2.5v8M4.5 7.5 8 11l3.5-3.5M3 13.5h10',
  header: 'M2.5 2.5h11v3h-11zM2.5 8h11M2.5 11h8',
  footer: 'M2.5 13.5h11v-3h-11zM2.5 8h11M2.5 5h8',
  body: 'M2.5 2.5h11v11h-11zM5 6h6M5 8.5h6M5 11h4',
  lock: 'M4.5 7.5h7v6h-7zM6 7.5V5.5a2 2 0 0 1 4 0v2',
  monitor: 'M2.5 3h11v8h-11zM6 14h4M8 11v3',
  print: 'M4.5 6V2.5h7V6M4.5 11.5h-2v-5h11v5h-2M4.5 9.5h7v4h-7z',
  fitWidth: 'M2 3v10M14 3v10M5 8h6M5 8l2-2M5 8l2 2M11 8 9 6M11 8l-2 2',
  fitPage: 'M4.5 2.5h7v11h-7zM2 5V2.5h2.5M14 5V2.5h-2.5M2 11v2.5h2.5M14 11v2.5h-2.5',
  pdf: 'M4 2.5h5.5L12.5 5.5v8h-8.5zM9.5 2.5v3h3M6 9h4M6 11h4',
} as const;

export type IconName = keyof typeof PATHS;

const TYPE_ICONS: Readonly<Record<string, IconName>> = {
  text: 'text',
  image: 'image',
  divider: 'divider',
  shape: 'shape',
  stack: 'stack',
  row: 'row',
  grid: 'grid',
  fixed: 'fixed',
  section: 'section',
  table: 'table',
  repeater: 'repeater',
  pageNumber: 'pageNumber',
  qr: 'qr',
  barcode: 'barcode',
  slot: 'slot',
  component: 'component',
};

export function typeIcon(type: string): IconName {
  return Object.hasOwn(TYPE_ICONS, type) ? (TYPE_ICONS[type] ?? 'component') : 'component';
}

export function Icon(props: { readonly name: IconName; readonly size?: number }): JSX.Element {
  const size = props.size ?? 16;
  return (
    <svg
      className="dsd-icon"
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[props.name]} />
    </svg>
  );
}
