import {
  createCollector,
  createDiagnostic,
  DEFAULT_LIMITS,
  isRdt,
  resolveRegionsForPage,
  tooTallKinds,
  type Diagnostic,
  type KindMargins,
} from '../core/index.js';
import { DEFAULT_MAX_IMAGE_BYTES } from './assets.js';
import { BASE_CSS } from './base-css.js';
import {
  classAttr,
  listOf,
  isRecord,
  renderRuns,
  styleDeclarations,
  type Env,
  type PageNumberEntry,
} from './common.js';
import { finiteWithin, formatNumber, length } from './css-values.js';
import { escapeHtml, escapeText } from './escape.js';
import { fontFaceCss, preloadFaces } from './fonts.js';
import { renderNode } from './nodes.js';
import {
  FRAME_CSS,
  TEMPLATE_BASE_CSS,
  TEMPLATE_INSET_MM,
  marginBoxes,
  pageBoxOf,
  pageRule,
  pageRulesByKind,
  printColorCss,
  screenCss,
  type PageBox,
} from './page.js';
import {
  allShowWinners,
  fallbackMargins,
  furnitureSources,
  needsRegionOverlay,
  oddEvenSelectors,
} from './regions.js';
import { createStyleSheet, type StyleSheet } from './stylesheet.js';
import type { PdfFurnitureRegion, PdfLayout, RenderOptions, RenderResult } from './types.js';

const LANG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,8}$/;

function watermarkHtml(env: Env, watermark: unknown): string {
  if (!isRecord(watermark)) return '';
  const text = renderRuns(env, listOf(watermark['runs']), '/page/watermark/runs');
  if (text === '') return '';
  const opacity = finiteWithin(watermark['opacity'], 0, 1) ?? 0.12;
  const rotate = finiteWithin(watermark['rotate'], -360, 360) ?? 0;
  const ownStyle = styleDeclarations(env, watermark['style'], '/page/watermark');
  const css = [
    'position:fixed',
    'inset:0',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'pointer-events:none',
    'white-space:nowrap',
    `opacity:${formatNumber(opacity)}`,
    ...(rotate === 0 ? [] : [`transform:rotate(${formatNumber(rotate)}deg)`]),
    ...(ownStyle === '' ? [] : [ownStyle]),
  ];
  return `<div ${classAttr(env, 'ds-watermark', css)}>${text}</div>`;
}

function documentOf(
  lang: string,
  direction: 'ltr' | 'rtl',
  title: string,
  css: string,
  body: string,
): string {
  return `<!doctype html><html lang="${escapeHtml(lang)}" dir="${direction}"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${css}</style></head><body>${body}</body></html>`;
}

export function render(rdt: unknown, options: RenderOptions): RenderResult {
  const collector = createCollector(DEFAULT_LIMITS.maxDiagnostics);
  if (!isRdt(rdt)) {
    collector.add(
      createDiagnostic(
        'INVALID_RDT',
        'error',
        'the input is not a version 1 resolved document tree',
        '',
      ),
    );
    return {
      html: documentOf('en', 'ltr', options.title ?? '', '', ''),
      diagnostics: collector.list(),
      pdf: undefined,
    };
  }
  const target = options.target;
  const page = isRecord(rdt.page) ? rdt.page : {};
  const box = pageBoxOf(page);
  const makeEnv = (
    region: 'header' | 'subheader' | 'footer' | undefined,
    pageNumbers: PageNumberEntry[],
    sheet: StyleSheet = createStyleSheet(),
    overlay = false,
  ): Env => ({
    sheet,
    collector,
    target,
    assets: options.assets,
    maxImageBytes: options.maxImageBytes ?? DEFAULT_MAX_IMAGE_BYTES,
    icons: options.icons,
    maxNodes: DEFAULT_LIMITS.maxJsonNodes,
    region,
    overlay,
    families: new Set<string>(),
    pageNumbers,
    nodes: 0,
    exhausted: false,
  });
  const renderChildren = (env: Env, nodes: readonly unknown[], base: string): string => {
    let html = '';
    nodes.forEach((node, index) => {
      html += renderNode(env, node, `${base}/${String(index)}`, 'body', 0);
    });
    return html;
  };

  const bodyEnv = makeEnv(undefined, []);
  const content =
    watermarkHtml(bodyEnv, rdt.watermark) + renderChildren(bodyEnv, listOf(rdt.body), '/body');
  const direction = rdt.page.direction === 'rtl' ? 'rtl' : 'ltr';
  const wanted = options.lang ?? rdt.page.locale;
  const lang = LANG.test(wanted) ? wanted : 'en';
  const title = options.title ?? '';

  if (target === 'screen') {
    const preview = options.previewPage ?? { number: 1, total: 1 };
    const resolved = resolveRegionsForPage(rdt, preview.number, preview.total);
    const headerEnv = makeEnv('header', [], bodyEnv.sheet);
    const subheaderEnv = makeEnv('subheader', [], bodyEnv.sheet);
    const footerEnv = makeEnv('footer', [], bodyEnv.sheet);
    const gapCss = (gap: number): string =>
      gap > 0
        ? ` ${bodyEnv.sheet.className(`margin-top:${length(gap, 'mm', 0, 1000) ?? '0mm'}`)}`
        : '';
    const headerHtml =
      resolved.header === undefined
        ? ''
        : `<header class="ds-header">${renderChildren(headerEnv, resolved.header.children, '/page/header/children')}</header>`;
    const subheaderHtml =
      resolved.subheader === undefined
        ? ''
        : `<div class="ds-subheader${gapCss(resolved.subheader.gap)}">${renderChildren(subheaderEnv, resolved.subheader.children, '/page/regions')}</div>`;
    const footerHtml =
      resolved.footer === undefined
        ? ''
        : `<footer class="ds-footer-region">${renderChildren(footerEnv, resolved.footer.children, '/page/footer/children')}</footer>`;
    const css = renderCss(
      [bodyEnv, headerEnv, subheaderEnv, footerEnv],
      options,
      BASE_CSS + screenCss(box),
    );
    return {
      html: documentOf(
        lang,
        direction,
        title,
        css,
        `<div class="ds-sheet">${headerHtml}${subheaderHtml}<main class="ds-content">${content}</main>${footerHtml}</div>`,
      ),
      diagnostics: collector.list(),
      pdf: undefined,
    };
  }

  if (target === 'print') {
    const winners = allShowWinners(rdt);
    const headerEnv = makeEnv('header', [], bodyEnv.sheet);
    const subheaderEnv = makeEnv('subheader', [], bodyEnv.sheet);
    const footerEnv = makeEnv('footer', [], bodyEnv.sheet);
    const headerHtml =
      winners.header === undefined
        ? undefined
        : renderChildren(headerEnv, winners.header.children, '/page/header/children');
    const subheaderHtml =
      winners.subheader === undefined
        ? undefined
        : renderChildren(subheaderEnv, winners.subheader.children, '/page/regions');
    const footerHtml =
      winners.footer === undefined
        ? undefined
        : renderChildren(footerEnv, winners.footer.children, '/page/footer/children');
    const topHtml =
      headerHtml === undefined && subheaderHtml === undefined
        ? undefined
        : (headerHtml ?? '') + (subheaderHtml ?? '');
    let inFlowHtml = '';
    (rdt.regions ?? []).forEach((entry, index) => {
      if (entry.show === 'all') return;
      const pointer = `/page/regions/${String(index)}/show`;
      if (entry.show !== 'first') {
        collector.add(
          createDiagnostic(
            'PAGE_RULE_UNSUPPORTED',
            'warning',
            `the "${entry.show}" page rule has no equivalent in browser print output and was not rendered`,
            pointer,
          ),
        );
        return;
      }
      const regionEnv = makeEnv(entry.slot, [], bodyEnv.sheet);
      inFlowHtml += renderChildren(
        regionEnv,
        entry.children,
        `/page/regions/${String(index)}/children`,
      );
    });
    const boxes = marginBoxes(headerEnv.pageNumbers[0], footerEnv.pageNumbers[0]);
    const css = renderCss(
      [bodyEnv, headerEnv, subheaderEnv, footerEnv],
      options,
      BASE_CSS +
        pageRule(box, 0, 0, boxes) +
        printColorCss(box) +
        (topHtml !== undefined || footerHtml !== undefined ? FRAME_CSS : ''),
    );
    const bodyWithRegions = inFlowHtml + content;
    const framed =
      topHtml === undefined && footerHtml === undefined
        ? bodyWithRegions
        : `<table class="ds-frame">${topHtml === undefined ? '' : `<thead><tr><td>${topHtml}</td></tr></thead>`}<tbody><tr><td>${bodyWithRegions}</td></tr></tbody>${footerHtml === undefined ? '' : `<tfoot><tr><td>${footerHtml}</td></tr></tfoot>`}</table>`;
    return {
      html: documentOf(lang, direction, title, css, framed),
      diagnostics: collector.list(),
      pdf: undefined,
    };
  }

  if (needsRegionOverlay(rdt)) {
    const sources = furnitureSources(rdt);
    const measured = options.measuredRegionHeights ?? new Map<string, number>();
    const fallback = fallbackMargins(allShowWinners(rdt, measured));
    const margins: Readonly<Record<'first' | 'odd' | 'even', KindMargins>> =
      options.regionMargins ?? { first: fallback, odd: fallback, even: fallback };
    for (const kind of tooTallKinds(box, margins)) {
      collector.add(
        createDiagnostic(
          'REGION_TOO_TALL',
          'error',
          `the header, subheader and footer regions reserved for the ${kind} page leave less than 20mm of page body`,
          '/page/regions',
        ),
      );
    }
    const selectors = oddEvenSelectors(direction);
    const regionFamilies = new Set<string>();
    const furnitureRegions: PdfFurnitureRegion[] = sources.map((source, index) => {
      const regionEnv = makeEnv(source.slot, [], createStyleSheet(`ds-r${String(index)}`), true);
      const pointer =
        source.id === undefined
          ? `/page/${source.slot}/children`
          : `/page/regions/${String(index)}/children`;
      const html = renderChildren(regionEnv, source.children, pointer);
      for (const family of regionEnv.families) regionFamilies.add(family);
      const fonts = fontFaceCss(options.fonts, regionEnv.families);
      const style = `<style>${TEMPLATE_BASE_CSS}${regionEnv.sheet.css()}${fonts}</style>`;
      const wrapped = `<div class="ds-tpl" dir="${direction}">${html}</div>`;
      return {
        id: source.id,
        slot: source.slot,
        show: source.show,
        height: source.height,
        gap: source.gap,
        style,
        html: wrapped,
      };
    });
    const autoRegionIds = sources.flatMap((source) =>
      source.height === 'auto' && source.id !== undefined ? [source.id] : [],
    );
    const css = renderCss(
      [bodyEnv],
      options,
      BASE_CSS +
        pageRulesByKind(box, margins.even, margins.first, margins.odd, selectors.odd) +
        printColorCss(box),
      regionFamilies,
    );
    const layout: PdfLayout = {
      width: box.width,
      height: box.height,
      margins: {
        top: box.margins[0] + margins.even.top,
        right: box.margins[1],
        bottom: box.margins[2] + margins.even.bottom,
        left: box.margins[3],
      },
      headerTemplate: undefined,
      footerTemplate: undefined,
      headerHeight: undefined,
      footerHeight: undefined,
      fonts: [...new Set<string>([...bodyEnv.families, ...regionFamilies])].sort(),
      furniture: { regions: furnitureRegions, autoRegionIds },
    };
    return {
      html: documentOf(lang, direction, title, css, content),
      diagnostics: collector.list(),
      pdf: layout,
    };
  }

  const winners = allShowWinners(rdt, options.measuredRegionHeights);
  const kindMargins = fallbackMargins(winners);
  const headerEnv = makeEnv('header', [], createStyleSheet('ds-h'));
  const subheaderEnv = makeEnv('subheader', [], headerEnv.sheet);
  const footerEnv = makeEnv('footer', [], createStyleSheet('ds-f'));
  const headerHtml =
    winners.header === undefined
      ? undefined
      : renderChildren(headerEnv, winners.header.children, '/page/header/children');
  const subheaderHtml =
    winners.subheader === undefined
      ? undefined
      : renderChildren(subheaderEnv, winners.subheader.children, '/page/regions');
  const footerHtml =
    winners.footer === undefined
      ? undefined
      : renderChildren(footerEnv, winners.footer.children, '/page/footer/children');
  const headerToSubheaderGap =
    headerHtml !== undefined && subheaderHtml !== undefined ? (winners.header?.gap ?? 0) : 0;
  const topHtml =
    headerHtml === undefined && subheaderHtml === undefined
      ? undefined
      : (headerHtml ?? '') +
        (subheaderHtml === undefined
          ? ''
          : `<div class="${bodyEnv.sheet.className(`margin-top:${length(headerToSubheaderGap, 'mm', 0, 1000) ?? '0mm'}`)}">${subheaderHtml}</div>`);
  const reservedTop =
    topHtml === undefined ? 0 : kindMargins.top + Math.max(0, TEMPLATE_INSET_MM - box.margins[0]);
  const reservedBottom =
    footerHtml === undefined
      ? 0
      : kindMargins.bottom + Math.max(0, TEMPLATE_INSET_MM - box.margins[2]);
  const templateFamilies = new Set<string>([
    ...headerEnv.families,
    ...subheaderEnv.families,
    ...footerEnv.families,
  ]);
  const preloadSpans = preloadFaces(options.fonts, templateFamilies).map(
    (face) =>
      `<span class="${bodyEnv.sheet.className(`font-family:"${face.family}";font-weight:${String(face.weight)};font-style:${face.style}`)}">${escapeText(face.sample)}</span>`,
  );
  const preload =
    preloadSpans.length === 0
      ? ''
      : `<div class="ds-preload" aria-hidden="true">${preloadSpans.join('')}</div>`;
  const css = renderCss(
    [bodyEnv],
    options,
    BASE_CSS +
      pageRule(box, reservedTop, reservedBottom, '') +
      printColorCss(box) +
      '.ds-preload{position:absolute;height:0;overflow:hidden;opacity:0}',
    templateFamilies,
  );
  const template = (
    env: Env,
    html: string | undefined,
    side: 'top' | 'bottom',
  ): string | undefined => {
    if (html === undefined) return undefined;
    const pad =
      side === 'top'
        ? `padding-top:${length(Math.max(0, box.margins[0] - TEMPLATE_INSET_MM), 'mm', 0, 1000) ?? '0mm'}`
        : `padding-bottom:${length(Math.max(0, box.margins[2] - TEMPLATE_INSET_MM), 'mm', 0, 1000) ?? '0mm'}`;
    const inline = `padding-left:${length(box.margins[3], 'mm', 0, 1000) ?? '0mm'};padding-right:${length(box.margins[1], 'mm', 0, 1000) ?? '0mm'}`;
    const fonts = fontFaceCss(options.fonts, env.families);
    return `<style>${TEMPLATE_BASE_CSS}.ds-tpl{${pad};${inline};direction:${direction}}${env.sheet.css()}${fonts}</style><div class="ds-tpl" dir="${direction}">${html}</div>`;
  };
  const layout: PdfLayout = {
    width: box.width,
    height: box.height,
    margins: {
      top: box.margins[0] + reservedTop,
      right: box.margins[1],
      bottom: box.margins[2] + reservedBottom,
      left: box.margins[3],
    },
    headerTemplate: template(headerEnv, topHtml, 'top'),
    footerTemplate: template(footerEnv, footerHtml, 'bottom'),
    headerHeight: topHtml === undefined ? undefined : kindMargins.top,
    footerHeight: footerHtml === undefined ? undefined : kindMargins.bottom,
    fonts: [...new Set<string>([...bodyEnv.families, ...templateFamilies])].sort(),
    furniture: undefined,
  };
  const result: RenderResult = {
    html: documentOf(lang, direction, title, css, `${preload}${content}`),
    diagnostics: collector.list(),
    pdf: layout,
  };
  return result;
}

function renderCss(
  envs: readonly Env[],
  options: RenderOptions,
  base: string,
  extraFamilies: ReadonlySet<string> = new Set<string>(),
): string {
  const sheets = [...new Set(envs.map((env) => env.sheet))].map((sheet) => sheet.css()).join('');
  const families = new Set<string>(extraFamilies);
  for (const env of envs) for (const family of env.families) families.add(family);
  return base + sheets + fontFaceCss(options.fonts, families);
}

export type { Diagnostic, PageBox };
