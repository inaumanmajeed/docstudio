import type { JSX } from 'react';

const LENS = 'M7 12.5a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11zM11 11l3.5 3.5M5 7h4';
const EYE =
  'M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8zM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z';

const PATHS = {
  undo: 'M3 7h7a3.5 3.5 0 0 1 0 7H7M6 4 3 7l3 3',
  redo: 'M13 7H6a3.5 3.5 0 0 0 0 7h3M10 4l3 3-3 3',
  zoomIn: `${LENS}M7 5v4`,
  zoomOut: LENS,
  text: 'M3 4V3h10v1M8 3v10M6 13h4',
  image: 'M2.5 3h11v10h-11zM2.5 11l4-4 3 3 2-2 2 3',
  divider: 'M2 8h12',
  shape: 'M3 3h6v6H3zM8 8h5v5H8z',
  stack: 'M3 3h10v4H3zM3 9h10v4H3z',
  row: 'M3 3h4v10H3zM9 3h4v10H9z',
  grid: 'M3 3h4v4H3zM9 3h4v4H9zM3 9h4v4H3zM9 9h4v4H9z',
  fixed: 'M2 5V2h3M11 2h3v3M14 11v3h-3M5 14H2v-3M5.5 5.5h5v5h-5z',
  section: 'M2.5 3h11M2.5 6.5h11v6.5h-11z',
  table: 'M2.5 3h11v10h-11zM2.5 6.5h11M2.5 9.8h11M6.2 3v10',
  repeater: 'M3 6V4h8M11 2l2 2-2 2M13 10v2H5M5 14l-2-2 2-2',
  pageNumber: 'M6 2 5 14M11 2l-1 12M3 6h11M2 10h11',
  qr: 'M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h2v2H9zM12 12h2v2h-2z',
  barcode: 'M3 3v10M5.5 3v10M8 3v10M10 3v10M13 3v10',
  component: 'M8 2l5 3v6l-5 3-5-3V5zM8 8l5-3M8 8v6M8 8 3 5',
  slot: 'M3 3h2M7 3h2M11 3h2M3 13h2M7 13h2M11 13h2',
  chevronRight: 'M6 3.5 10.5 8 6 12.5',
  chevronDown: 'M3.5 6 8 10.5 12.5 6',
  search: 'M7 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10zM11 11l3 3',
  eye: EYE,
  eyeOff: `${EYE}M2.5 2.5l11 11`,
  grip: 'M6 3.5h.01M10 3.5h.01M6 8h.01M10 8h.01M6 12.5h.01M10 12.5h.01',
  x: 'M4 4l8 8M12 4 4 12',
  check: 'M3 8.5 6.5 12 13 4.5',
  layers: 'M8 2l6 3.5L8 9 2 5.5zM2 8.5 8 12l6-3.5',
  inspector: 'M3 4.5h10M3 8h10M3 11.5h10M10 3v3M5.5 6.5v3M9 10v3',
  data: 'M3 4c0-1 2.2-2 5-2s5 1 5 2-2.2 2-5 2-5-1-5-2zM3 4v8c0 1 2.2 2 5 2s5-1 5-2V4M3 8c0 1 2.2 2 5 2s5-1 5-2',
  json: 'M6 2.5C4.5 2.5 4.5 4 4.5 5.5S4 8 2.5 8c1.5 0 2 .5 2 2s0 3 1.5 3M10 2.5c1.5 0 1.5 1.5 1.5 3S12 8 13.5 8c-1.5 0-2 .5-2 2s0 3-1.5 3',
  alert: 'M8 2.5 14 13H2zM8 6.5v3M8 11.2v.01',
  panelLeft: 'M2.5 3h11v10h-11zM6 3v10',
  panelRight: 'M2.5 3h11v10h-11zM10 3v10',
  header: 'M2.5 2.5h11v3h-11zM2.5 8h11M2.5 11h8',
  footer: 'M2.5 13.5h11v-3h-11zM2.5 8h11M2.5 5h8',
  body: 'M2.5 2.5h11v11h-11zM5 6h6M5 8.5h6M5 11h4',
  monitor: 'M2.5 3h11v8h-11zM6 14h4M8 11v3',
  print: 'M4 6V2h8v4M3 6h10v5H3zM5 9h6v4H5z',
  fitWidth: 'M2 3v10M14 3v10M5 8h6M5 8l2-2M5 8l2 2M11 8 9 6M11 8l-2 2',
  fitPage: 'M4.5 2.5h7v11h-7zM2 5V2.5h2.5M14 5V2.5h-2.5',
  pdf: 'M4 2h6l3 3v9H4zM6 9h4M6 11h4',
  alignStart: 'M2.5 3.5h11M2.5 6.5h7M2.5 9.5h11M2.5 12.5h7',
  alignCenter: 'M2.5 3.5h11M4.5 6.5h7M2.5 9.5h11M4.5 12.5h7',
  alignEnd: 'M2.5 3.5h11M6.5 6.5h7M2.5 9.5h11M6.5 12.5h7',
  alignJustify: 'M2.5 3.5h11M2.5 6.5h11M2.5 9.5h11M2.5 12.5h11',
  arrowUp: 'M8 13V3M4 7l4-4 4 4',
  arrowDown: 'M8 3v10M4 9l4 4 4-4',
  plus: 'M8 3v10M3 8h10',
  objLeft: 'M2.5 2v12M5 4h8v3H5zM5 9h5v3H5z',
  objCenter: 'M8 2v12M3.5 4h9v3h-9zM5 9h6v3H5z',
  objRight: 'M13.5 2v12M3 4h8v3H3zM6 9h5v3H6z',
  objTop: 'M2 2.5h12M4 5v8h3V5zM9 5v5h3V5z',
  objMiddle: 'M2 8h12M4 3.5v9h3v-9zM9 5v6h3V5z',
  objBottom: 'M2 13.5h12M4 3v8h3V3zM9 6v5h3V6z',
  copy: 'M6 6h7v7H6zM10 6V3H3v7h3',
  trash: 'M3 4.5h10M6.5 4.5v-2h3v2M4.5 4.5l.5 9h6l.5-9M7 7v4M9 7v4',
  wrap: 'M2.5 2.5h11v11h-11zM5.5 5.5h5v5h-5z',
  unwrap:
    'M2.5 2.5h3M10.5 2.5h3M2.5 13.5h3M10.5 13.5h3M2.5 2.5v3M13.5 2.5v3M2.5 13.5v-3M13.5 13.5v-3',
  sides: 'M3 3h10v10H3zM3 6.5h10M6.5 3v10',
  link: 'M6.5 9.5l3-3M5 8 3.5 9.5a2.1 2.1 0 0 0 3 3L8 11M11 8l1.5-1.5a2.1 2.1 0 0 0-3-3L8 5',
} as const;

export type IconName = keyof typeof PATHS;

function isIcon(name: string): name is IconName {
  return Object.hasOwn(PATHS, name);
}

export function typeIcon(type: string): IconName {
  return isIcon(type) ? type : 'component';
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
