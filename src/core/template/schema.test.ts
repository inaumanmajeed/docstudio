import { describe, expect, it } from 'vitest';
import type { JsonObject, JsonValue } from '../json.js';
import { APPLICATION_CONFIG_SCHEMA } from '../config/application.js';
import { NODE_TYPES, TEMPLATE_SCHEMA, TEMPLATE_SCHEMA_VERSION } from './schema.js';
import type { NodeType } from './types.js';

const APPROVED_KEYWORDS: ReadonlySet<string> = new Set([
  'type',
  'properties',
  'required',
  'additionalProperties',
  'items',
  'prefixItems',
  'enum',
  'const',
  'pattern',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'minLength',
  'maxLength',
  'minItems',
  'maxItems',
  'allOf',
  'anyOf',
  'if',
  'then',
  'else',
  'not',
  '$ref',
  '$defs',
  '$schema',
  'title',
]);

const FORBIDDEN_KEYWORDS = [
  'oneOf',
  '$dynamicRef',
  '$dynamicAnchor',
  '$anchor',
  '$id',
  'unevaluatedProperties',
  'unevaluatedItems',
  'patternProperties',
  'dependentSchemas',
  'contentSchema',
  '$recursiveRef',
];

function isObject(value: JsonValue | undefined): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function collectKeywords(schema: JsonValue, found: Set<string>): void {
  if (!isObject(schema)) return;
  for (const [keyword, value] of Object.entries(schema)) {
    found.add(keyword);
    if (keyword === 'properties' || keyword === '$defs') {
      if (isObject(value))
        for (const member of Object.values(value)) collectKeywords(member, found);
      continue;
    }
    if (
      keyword === 'items' ||
      keyword === 'additionalProperties' ||
      keyword === 'if' ||
      keyword === 'then' ||
      keyword === 'else' ||
      keyword === 'not'
    ) {
      collectKeywords(value, found);
      continue;
    }
    if (
      (keyword === 'allOf' || keyword === 'anyOf' || keyword === 'prefixItems') &&
      Array.isArray(value)
    ) {
      for (const member of value) collectKeywords(member, found);
    }
  }
}

function localReferences(schema: JsonValue, found: Set<string>): void {
  if (Array.isArray(schema)) {
    for (const member of schema) localReferences(member, found);
    return;
  }
  if (!isObject(schema)) return;
  for (const [key, value] of Object.entries(schema)) {
    if (key === '$ref' && typeof value === 'string') found.add(value);
    else localReferences(value, found);
  }
}

describe('template schema rules (ADR 0008)', () => {
  it('uses only approved keywords', () => {
    const found = new Set<string>();
    collectKeywords(TEMPLATE_SCHEMA, found);
    expect([...found].filter((k) => !APPROVED_KEYWORDS.has(k))).toEqual([]);
  });
  it('keeps the application configuration schema inside the approved keywords', () => {
    const found = new Set<string>();
    collectKeywords(APPLICATION_CONFIG_SCHEMA, found);
    expect([...found].filter((k) => !APPROVED_KEYWORDS.has(k))).toEqual([]);
  });
  it('avoids every forbidden keyword', () => {
    const found = new Set<string>();
    collectKeywords(TEMPLATE_SCHEMA, found);
    for (const keyword of FORBIDDEN_KEYWORDS) expect(found.has(keyword)).toBe(false);
    expect(JSON.stringify(TEMPLATE_SCHEMA)).not.toMatch(
      /"(oneOf|\$dynamicRef|\$anchor|unevaluated\w+)"/,
    );
  });
  it('declares the 2020-12 dialect', () => {
    expect(TEMPLATE_SCHEMA['$schema']).toBe('https://json-schema.org/draft/2020-12/schema');
  });
  it('resolves every reference to a local definition', () => {
    const refs = new Set<string>();
    localReferences(TEMPLATE_SCHEMA, refs);
    const definitions = TEMPLATE_SCHEMA['$defs'];
    expect(isObject(definitions)).toBe(true);
    for (const reference of refs) {
      expect(reference.startsWith('#/$defs/')).toBe(true);
      expect(isObject(definitions) && reference.slice('#/$defs/'.length) in definitions).toBe(true);
    }
  });
  it('defines every node type and discriminates with an if/then/else chain', () => {
    const definitions = TEMPLATE_SCHEMA['$defs'];
    if (!isObject(definitions)) throw new Error('missing definitions');
    for (const type of NODE_TYPES) expect(isObject(definitions[`node_${type}`])).toBe(true);
    const node = definitions['node'];
    if (!isObject(node)) throw new Error('missing node definition');
    const properties = node['properties'];
    expect(
      isObject(properties) && isObject(properties['type']) && properties['type']['enum'],
    ).toEqual([...NODE_TYPES]);
    const discriminated: string[] = [];
    let link: JsonValue | undefined = node;
    while (isObject(link) && isObject(link['if'])) {
      const condition = link['if']['properties'];
      const typeRule = isObject(condition) ? condition['type'] : undefined;
      const constant = isObject(typeRule) ? typeRule['const'] : undefined;
      if (typeof constant === 'string') discriminated.push(constant);
      expect(isObject(link['then']) && typeof link['then']['$ref']).toBe('string');
      link = link['else'];
    }
    expect([...discriminated].sort()).toEqual([...NODE_TYPES].sort());
    expect(new Set(discriminated).size).toBe(NODE_TYPES.length);
  });
  it('closes every node definition', () => {
    const definitions = TEMPLATE_SCHEMA['$defs'];
    if (!isObject(definitions)) throw new Error('missing definitions');
    for (const type of NODE_TYPES) {
      const definition = definitions[`node_${type}`];
      expect(isObject(definition) && definition['additionalProperties']).toBe(false);
    }
    expect(TEMPLATE_SCHEMA['additionalProperties']).toBe(false);
  });
  it('keeps the node type list in step with the TypeScript union', () => {
    const covered: Record<NodeType, true> = {
      text: true,
      image: true,
      divider: true,
      shape: true,
      stack: true,
      row: true,
      grid: true,
      fixed: true,
      section: true,
      table: true,
      repeater: true,
      pageNumber: true,
      qr: true,
      barcode: true,
      fieldList: true,
      checkbox: true,
      icon: true,
      component: true,
      slot: true,
    };
    expect([...NODE_TYPES].sort()).toEqual(Object.keys(covered).sort());
  });
  it('exposes the schema version', () => {
    expect(TEMPLATE_SCHEMA_VERSION).toBe('1.1.0');
  });
});
