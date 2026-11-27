import type { JsonValue } from './json.js';

type Container = JsonValue[] | { [key: string]: JsonValue };

interface Job {
  readonly source: Container;
  readonly target: Container;
}

function isContainer(value: JsonValue): value is Container {
  return typeof value === 'object' && value !== null;
}

function emptyLike(source: Container): Container {
  return Array.isArray(source) ? [] : {};
}

export function cloneJson(value: JsonValue): JsonValue {
  if (!isContainer(value)) return value;
  const root = emptyLike(value);
  const jobs: Job[] = [{ source: value, target: root }];
  for (let job = jobs.pop(); job !== undefined; job = jobs.pop()) {
    const { source, target } = job;
    if (Array.isArray(source) && Array.isArray(target)) {
      for (const item of source) {
        if (isContainer(item)) {
          const copy = emptyLike(item);
          jobs.push({ source: item, target: copy });
          target.push(copy);
        } else {
          target.push(item);
        }
      }
    } else if (!Array.isArray(source) && !Array.isArray(target)) {
      for (const key of Object.keys(source)) {
        const item = source[key];
        if (item === undefined) continue;
        let stored: JsonValue = item;
        if (isContainer(item)) {
          stored = emptyLike(item);
          jobs.push({ source: item, target: stored });
        }
        Object.defineProperty(target, key, {
          value: stored,
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
    }
  }
  return root;
}
