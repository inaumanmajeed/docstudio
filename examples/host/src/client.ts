import { isJsonValue, type JsonValue } from '../../../src/core/index.js';
import type { PublishedComponent } from '../../../src/designer/index.js';

export interface LoadedTemplate {
  readonly revision: number;
  readonly template: JsonValue;
}

export type SaveOutcome =
  | { readonly ok: true; readonly revision: number }
  | { readonly ok: false; readonly status: number; readonly code: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readValue(response: Response): Promise<unknown> {
  try {
    const parsed: unknown = await response.json();
    return isRecord(parsed) ? parsed['value'] : undefined;
  } catch {
    return undefined;
  }
}

async function errorCode(response: Response): Promise<string> {
  try {
    const parsed: unknown = await response.json();
    if (
      isRecord(parsed) &&
      isRecord(parsed['error']) &&
      typeof parsed['error']['code'] === 'string'
    )
      return parsed['error']['code'];
  } catch {
    return 'UNKNOWN';
  }
  return 'UNKNOWN';
}

function authHeaders(token: string | undefined): Record<string, string> {
  return token === undefined ? {} : { authorization: `Bearer ${token}` };
}

export interface HostClient {
  loadTemplate(id: string): Promise<LoadedTemplate | undefined>;
  saveTemplate(id: string, template: JsonValue, revision: number): Promise<SaveOutcome>;
  loadLibrary(): Promise<readonly PublishedComponent[]>;
  publishComponent(component: PublishedComponent): Promise<SaveOutcome>;
  renderPdf(templateId: string, data: unknown): Promise<Blob | undefined>;
}

export function createHostClient(base: string, token?: string): HostClient {
  const json = (revision?: number): Record<string, string> => ({
    'content-type': 'application/json',
    ...(revision === undefined ? {} : { 'if-match': String(revision) }),
    ...authHeaders(token),
  });
  return {
    async loadTemplate(id) {
      const response = await fetch(`${base}/api/templates/${encodeURIComponent(id)}`, {
        headers: authHeaders(token),
      });
      if (!response.ok) return undefined;
      const value = await readValue(response);
      if (!isRecord(value) || typeof value['revision'] !== 'number') return undefined;
      const template = value['template'];
      return isJsonValue(template) ? { revision: value['revision'], template } : undefined;
    },
    async saveTemplate(id, template, revision) {
      const response = await fetch(`${base}/api/templates/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: json(revision),
        body: JSON.stringify(template),
      });
      if (!response.ok) {
        return { ok: false, status: response.status, code: await errorCode(response) };
      }
      const value = await readValue(response);
      const next = isRecord(value) ? value['revision'] : undefined;
      return typeof next === 'number'
        ? { ok: true, revision: next }
        : { ok: false, status: 500, code: 'UNKNOWN' };
    },
    async loadLibrary() {
      const response = await fetch(`${base}/api/components`, { headers: authHeaders(token) });
      if (!response.ok) return [];
      const listed = await readValue(response);
      if (!Array.isArray(listed)) return [];
      const loaded: PublishedComponent[] = [];
      for (const entry of listed) {
        if (!isRecord(entry) || typeof entry['name'] !== 'string') continue;
        const versions: unknown = entry['versions'];
        if (!Array.isArray(versions)) continue;
        for (const info of versions) {
          if (!isRecord(info) || typeof info['version'] !== 'string') continue;
          const detail = await fetch(
            `${base}/api/components/${encodeURIComponent(entry['name'])}/${encodeURIComponent(info['version'])}`,
            { headers: authHeaders(token) },
          );
          const value = await readValue(detail);
          if (
            isRecord(value) &&
            isJsonValue(value['template']) &&
            typeof value['hash'] === 'string' &&
            typeof value['notes'] === 'string' &&
            typeof value['publishedAt'] === 'string'
          ) {
            loaded.push({
              name: entry['name'],
              version: info['version'],
              template: value['template'],
              hash: value['hash'],
              notes: value['notes'],
              publishedAt: value['publishedAt'],
            });
          }
        }
      }
      return loaded;
    },
    async publishComponent(component) {
      const response = await fetch(`${base}/api/components`, {
        method: 'POST',
        headers: json(),
        body: JSON.stringify({
          name: component.name,
          version: component.version,
          notes: component.notes,
          template: component.template,
        }),
      });
      return response.ok
        ? { ok: true, revision: 0 }
        : { ok: false, status: response.status, code: await errorCode(response) };
    },
    async renderPdf(templateId, data) {
      const response = await fetch(`${base}/api/pdf`, {
        method: 'POST',
        headers: json(),
        body: JSON.stringify({ templateId, data }),
      });
      return response.ok ? response.blob() : undefined;
    },
  };
}
