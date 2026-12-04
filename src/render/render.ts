import {
  createCollector,
  createDiagnostic,
  DEFAULT_LIMITS,
  isRdt,
  type Diagnostic,
} from '../core/index.js';
import { DEFAULT_MAX_IMAGE_BYTES } from './assets.js';
import { BASE_CSS } from './base-css.js';
import { listOf, isRecord, type Env } from './common.js';
import { length } from './css-values.js';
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
  printColorCss,
  screenCss,
  type PageBox,
} from './page.js';
import { createStyleSheet, type StyleSheet } from './stylesheet.js';
import type { PdfLayout, RenderOptions, RenderResult } from './types.js';

const LANG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,8}$/;

function documentOf(
  lang: string,
  direction: 'ltr' | 'rtl',
  title: string,
  css: string,
  body: string,
): string {
  return `<!doctype html><html lang="${escapeHtml(lang)}" dir="${direction}"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${css}</style></head><body>${body}</body></html>`;
}

interface Region {
  readonly height: number;
  readonly children: readonly unknown[];
}

function regionOf(value: unknown): Region | undefined {
  if (!isRecord(value)) return undefined;
  const height =
    typeof value['height'] === 'number' && Number.isFinite(value['height'])
      ? Math.min(Math.max(value['height'], 0), 500)
      : 0;
  return { height, children: listOf(value['children']) };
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
    region: 'header' | 'footer' | undefined,
    pageNumbers: string[],
    sheet: StyleSheet = createStyleSheet(),
  ): Env => ({
    sheet,
    collector,
    target,
    assets: options.assets,
    maxImageBytes: options.maxImageBytes ?? DEFAULT_MAX_IMAGE_BYTES,
    maxNodes: DEFAULT_LIMITS.maxJsonNodes,
    region,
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
  const content = renderChildren(bodyEnv, listOf(rdt.body), '/body');
  const header = regionOf(rdt.header);
  const footer = regionOf(rdt.footer);
  const direction = rdt.page.direction === 'rtl' ? 'rtl' : 'ltr';
  const wanted = options.lang ?? rdt.page.locale;
  const lang = LANG.test(wanted) ? wanted : 'en';
  const title = options.title ?? '';

  if (target === 'screen') {
    const headerEnv = makeEnv('header', [], bodyEnv.sheet);
    const footerEnv = makeEnv('footer', [], bodyEnv.sheet);
    const headerHtml =
      header === undefined
        ? ''
        : `<header class="ds-header">${renderChildren(headerEnv, header.children, '/header/children')}</header>`;
    const footerHtml =
      footer === undefined
        ? ''
        : `<footer class="ds-footer-region">${renderChildren(footerEnv, footer.children, '/footer/children')}</footer>`;
    const css = renderCss([bodyEnv, headerEnv, footerEnv], options, BASE_CSS + screenCss(box));
    return {
      html: documentOf(
        lang,
        direction,
        title,
        css,
        `<div class="ds-sheet">${headerHtml}<main class="ds-content">${content}</main>${footerHtml}</div>`,
      ),
      diagnostics: collector.list(),
      pdf: undefined,
    };
  }

  if (target === 'print') {
    const headerEnv = makeEnv('header', [], bodyEnv.sheet);
    const footerEnv = makeEnv('footer', [], bodyEnv.sheet);
    const headerHtml =
      header === undefined
        ? undefined
        : renderChildren(headerEnv, header.children, '/header/children');
    const footerHtml =
      footer === undefined
        ? undefined
        : renderChildren(footerEnv, footer.children, '/footer/children');
    const boxes = marginBoxes(headerEnv.pageNumbers[0], footerEnv.pageNumbers[0]);
    const css = renderCss(
      [bodyEnv, headerEnv, footerEnv],
      options,
      BASE_CSS +
        pageRule(box, 0, 0, boxes) +
        printColorCss(box) +
        (headerHtml !== undefined || footerHtml !== undefined ? FRAME_CSS : ''),
    );
    const framed =
      headerHtml === undefined && footerHtml === undefined
        ? content
        : `<table class="ds-frame">${headerHtml === undefined ? '' : `<thead><tr><td>${headerHtml}</td></tr></thead>`}<tbody><tr><td>${content}</td></tr></tbody>${footerHtml === undefined ? '' : `<tfoot><tr><td>${footerHtml}</td></tr></tfoot>`}</table>`;
    return {
      html: documentOf(lang, direction, title, css, framed),
      diagnostics: collector.list(),
      pdf: undefined,
    };
  }

  const headerEnv = makeEnv('header', [], createStyleSheet('ds-h'));
  const footerEnv = makeEnv('footer', [], createStyleSheet('ds-f'));
  const headerHtml =
    header === undefined
      ? undefined
      : renderChildren(headerEnv, header.children, '/header/children');
  const footerHtml =
    footer === undefined
      ? undefined
      : renderChildren(footerEnv, footer.children, '/footer/children');
  const reservedTop =
    header === undefined ? 0 : header.height + Math.max(0, TEMPLATE_INSET_MM - box.margins[0]);
  const reservedBottom =
    footer === undefined ? 0 : footer.height + Math.max(0, TEMPLATE_INSET_MM - box.margins[2]);
  const templateFamilies = new Set<string>([...headerEnv.families, ...footerEnv.families]);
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
    headerTemplate: template(headerEnv, headerHtml, 'top'),
    footerTemplate: template(footerEnv, footerHtml, 'bottom'),
    headerHeight: header?.height,
    footerHeight: footer?.height,
    fonts: [...new Set<string>([...bodyEnv.families, ...templateFamilies])].sort(),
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
