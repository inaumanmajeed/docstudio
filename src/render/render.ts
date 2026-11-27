import { createCollector, createDiagnostic, DEFAULT_LIMITS } from '../core/index.js';
import { DEFAULT_MAX_IMAGE_BYTES } from './assets.js';
import { BASE_CSS } from './base-css.js';
import { type Env, listOf } from './common.js';
import { renderNode } from './nodes.js';
import { escapeHtml } from './escape.js';
import { isRdt } from './rdt-guard.js';
import { createStyleSheet } from './stylesheet.js';
import type { RenderOptions, RenderResult } from './types.js';

const LANG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$/;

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
    };
  }
  const sheet = createStyleSheet();
  const env: Env = {
    sheet,
    collector,
    target: options.target,
    assets: options.assets,
    maxImageBytes: options.maxImageBytes ?? DEFAULT_MAX_IMAGE_BYTES,
    maxNodes: DEFAULT_LIMITS.maxJsonNodes,
    nodes: 0,
    exhausted: false,
  };
  let body = '';
  listOf(rdt.body).forEach((node, index) => {
    body += renderNode(env, node, `/body/${String(index)}`, 'body', 0);
  });
  const direction = rdt.page.direction === 'rtl' ? 'rtl' : 'ltr';
  const wanted = options.lang ?? rdt.page.locale;
  const lang = LANG.test(wanted) ? wanted : 'en';
  return {
    html: documentOf(lang, direction, options.title ?? '', BASE_CSS + sheet.css(), body),
    diagnostics: collector.list(),
  };
}
