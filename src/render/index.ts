import { CORE_MODULE_ID } from '../core/index.js';

export const RENDER_MODULE_ID = 'ds:render' as const;
export const RENDER_DEPENDS_ON = CORE_MODULE_ID;
export { escapeHtml, escapeText } from './escape.js';
export { styleCss } from './style-css.js';
export type { StyleCss } from './style-css.js';
export { createStyleSheet } from './stylesheet.js';
export type { StyleSheet } from './stylesheet.js';
export { render } from './render.js';
export type { RenderOptions, RenderResult, RenderTarget } from './types.js';
export { isRdt } from './rdt-guard.js';
