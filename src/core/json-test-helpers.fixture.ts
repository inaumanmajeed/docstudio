import type { JsonObject, JsonValue } from './json.js';

export function isJsonValue(value: unknown): value is JsonValue {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJsonValue);
  if (typeof value === 'object') return Object.values(value).every(isJsonValue);
  return false;
}

export function asObject(value: JsonValue | undefined): JsonObject | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : undefined;
}

export function cloneJson(value: unknown): JsonValue {
  const parsed: unknown = JSON.parse(JSON.stringify(value));
  if (!isJsonValue(parsed)) throw new Error('value is not JSON');
  return parsed;
}

export function cloneJsonObject(value: unknown): JsonObject {
  const object = asObject(cloneJson(value));
  if (object === undefined) throw new Error('value is not a JSON object');
  return object;
}

export function corruptFirstChild(template: JsonObject): JsonObject {
  const copy = cloneJsonObject(template);
  const body = copy['body'];
  const root = Array.isArray(body) ? asObject(body[0]) : undefined;
  const children = root?.['children'];
  const first = Array.isArray(children) ? asObject(children[0]) : undefined;
  if (first === undefined) throw new Error('unexpected generated shape');
  first['type'] = 'bogus';
  return copy;
}
