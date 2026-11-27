import { isJsonValue, type JsonObject, type JsonValue } from './json.js';

export { isJsonValue } from './json.js';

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
