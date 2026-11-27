import { createDiagnostic, isRdt, type Diagnostic } from '../core/index.js';
import type { PdfJobOptions, PdfRequest, RequestValidation } from './types.js';

const LANG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$/;
export const MIN_TIMEOUT_MS = 1000;
export const MAX_TIMEOUT_MS = 300_000;
const MAX_TITLE = 256;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalid(message: string, path: string): Diagnostic {
  return createDiagnostic('INVALID_PDF_REQUEST', 'error', message, path);
}

function validateOptions(input: unknown, diagnostics: Diagnostic[]): PdfJobOptions | undefined {
  if (input === undefined) return undefined;
  if (!isRecord(input)) {
    diagnostics.push(invalid('options must be an object', '/options'));
    return undefined;
  }
  let title: string | undefined;
  let lang: string | undefined;
  let timeoutMs: number | undefined;
  for (const key of Object.keys(input)) {
    if (key !== 'title' && key !== 'lang' && key !== 'timeoutMs') {
      diagnostics.push(invalid(`unknown option "${key.slice(0, 40)}"`, `/options/${key}`));
    }
  }
  const rawTitle = input['title'];
  if (rawTitle !== undefined) {
    if (typeof rawTitle === 'string' && rawTitle.length <= MAX_TITLE) title = rawTitle;
    else
      diagnostics.push(
        invalid(
          `title must be a string of at most ${String(MAX_TITLE)} characters`,
          '/options/title',
        ),
      );
  }
  const rawLang = input['lang'];
  if (rawLang !== undefined) {
    if (typeof rawLang === 'string' && LANG.test(rawLang)) lang = rawLang;
    else
      diagnostics.push(
        invalid('lang must be a language tag such as "en" or "ar-SA"', '/options/lang'),
      );
  }
  const rawTimeout = input['timeoutMs'];
  if (rawTimeout !== undefined) {
    if (
      typeof rawTimeout === 'number' &&
      Number.isInteger(rawTimeout) &&
      rawTimeout >= MIN_TIMEOUT_MS &&
      rawTimeout <= MAX_TIMEOUT_MS
    ) {
      timeoutMs = rawTimeout;
    } else {
      diagnostics.push(
        invalid(
          `timeoutMs must be an integer from ${String(MIN_TIMEOUT_MS)} to ${String(MAX_TIMEOUT_MS)}`,
          '/options/timeoutMs',
        ),
      );
    }
  }
  return {
    ...(title === undefined ? {} : { title }),
    ...(lang === undefined ? {} : { lang }),
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
  };
}

export function validatePdfRequest(input: unknown): RequestValidation {
  const diagnostics: Diagnostic[] = [];
  if (!isRecord(input)) {
    return { request: undefined, diagnostics: [invalid('the request must be an object', '')] };
  }
  for (const key of Object.keys(input)) {
    if (key !== 'rdt' && key !== 'options')
      diagnostics.push(invalid(`unknown field "${key.slice(0, 40)}"`, `/${key}`));
  }
  if (!isRdt(input['rdt']))
    diagnostics.push(invalid('rdt must be a version 1 resolved document tree', '/rdt'));
  const options = validateOptions(input['options'], diagnostics);
  if (diagnostics.length > 0) return { request: undefined, diagnostics };
  const request: PdfRequest =
    options === undefined ? { rdt: input['rdt'] } : { rdt: input['rdt'], options };
  return { request, diagnostics: [] };
}
