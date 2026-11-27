import { describe, expect, it } from 'vitest';
import { cloneJsonObject } from '../json-test-helpers.fixture.js';
import { normalizeLimits } from '../limits.js';
import { generateTemplate } from '../template-generator.fixture.js';
import { createCfworkerValidator } from './cfworker.js';
import type { SchemaValidator } from './port.js';
import { validateTemplateStructure } from './structure.js';

const minimal = { schemaVersion: '1.0.0', body: [] };

describe('validateTemplateStructure', () => {
  it('accepts a minimal template and a full generated template', () => {
    expect(validateTemplateStructure(minimal)).toEqual({ valid: true, diagnostics: [] });
    expect(validateTemplateStructure(generateTemplate(3).template).valid).toBe(true);
  });
  it('rejects non-object roots', () => {
    for (const input of [null, 1, 'x', [], true]) {
      const result = validateTemplateStructure(input);
      expect(result.valid).toBe(false);
      expect(result.diagnostics[0]?.code).toBe('SCHEMA_VIOLATION');
    }
  });
  it('reports missing required properties at the object that lacks them', () => {
    const result = validateTemplateStructure({ schemaVersion: '1.0.0' });
    expect(result.valid).toBe(false);
    expect(result.diagnostics.map((d) => d.path)).toContain('');
    expect(result.diagnostics[0]?.message).toContain('body');
  });
  it('reports exact JSON Pointers for nested problems', () => {
    const template = cloneJsonObject(generateTemplate(2).template);
    const body = template['body'];
    if (!Array.isArray(body)) throw new Error('no body');
    const root = body[0];
    if (typeof root !== 'object' || root === null || Array.isArray(root))
      throw new Error('no root node');
    const children = root['children'];
    if (!Array.isArray(children)) throw new Error('no children');
    const second = children[1];
    if (typeof second !== 'object' || second === null || Array.isArray(second))
      throw new Error('no child');
    second['unexpected'] = 1;
    const result = validateTemplateStructure(template);
    expect(result.valid).toBe(false);
    expect(
      result.diagnostics.some(
        (d) => d.path === '/body/0/children/1' && d.message.includes('unexpected'),
      ),
    ).toBe(true);
  });
  it('rejects unknown node types', () => {
    const result = validateTemplateStructure({ ...minimal, body: [{ id: 'a', type: 'bogus' }] });
    expect(result.valid).toBe(false);
    expect(result.diagnostics.some((d) => d.path === '/body/0/type')).toBe(true);
  });
  it('rejects hostile style values', () => {
    const style = (value: unknown) =>
      validateTemplateStructure({ ...minimal, body: [{ id: 'a', type: 'divider', style: value }] });
    for (const bad of [
      { color: 'url(javascript:alert(1))' },
      { color: 'red; background: url(x)' },
      { color: 'expression(alert(1))' },
      { fontFamily: 'Arial; } body { display:none' },
      { fontFamily: 'a"b' },
      { background: '#12' },
      { padding: [1, 2, 3, 4, 5] },
      { fontSize: 'big' },
      { unknownProperty: 1 },
      { opacity: 2 },
    ]) {
      expect(style(bad).valid, JSON.stringify(bad)).toBe(false);
    }
    expect(style({ color: '#a1b2c3', fontFamily: 'Noto Sans Arabic', padding: [1, 2] }).valid).toBe(
      true,
    );
  });
  it('does not mutate its input', () => {
    const template = Object.freeze(cloneJsonObject(generateTemplate(2).template));
    expect(() => validateTemplateStructure(template)).not.toThrow();
    expect(JSON.stringify(template)).toBe(JSON.stringify(generateTemplate(2).template));
  });
  it('caps the number of diagnostics', () => {
    const body = Array.from({ length: 50 }, (_, i) => ({ id: `n${String(i)}`, type: 'bogus' }));
    const { limits } = normalizeLimits({ maxDiagnostics: 5 });
    const result = validateTemplateStructure({ ...minimal, body }, { limits });
    expect(result.valid).toBe(false);
    expect(result.diagnostics.length).toBeLessThanOrEqual(6);
  });
  it('enforces JSON limits before validation', () => {
    const { limits } = normalizeLimits({ maxJsonDepth: 4 });
    const result = validateTemplateStructure(generateTemplate(3).template, { limits });
    expect(result.valid).toBe(false);
    expect(result.diagnostics[0]?.code).toBe('LIMIT_EXCEEDED');
  });
  it('reports non-JSON input as an invalid value', () => {
    const result = validateTemplateStructure({ schemaVersion: '1.0.0', body: [], extra: () => 1 });
    expect(result.diagnostics[0]?.code).toBe('INVALID_JSON_VALUE');
    expect(result.diagnostics[0]?.path).toBe('/extra');
  });
});

describe('validator port', () => {
  it('uses an injected validator', () => {
    const calls: unknown[] = [];
    const fake: SchemaValidator = {
      check(instance, maxIssues) {
        calls.push([instance, maxIssues]);
        return {
          valid: false,
          issues: [{ pointer: '/x', keyword: 'custom', message: 'custom failure' }],
        };
      },
    };
    const result = validateTemplateStructure(minimal, { validator: fake });
    expect(calls).toHaveLength(1);
    expect(result.diagnostics).toEqual([
      { code: 'SCHEMA_VIOLATION', severity: 'error', message: 'custom failure', path: '/x' },
    ]);
  });
  it('turns a throwing validator into a diagnostic', () => {
    const broken: SchemaValidator = {
      check() {
        throw new Error('boom');
      },
    };
    const result = validateTemplateStructure(minimal, { validator: broken });
    expect(result.valid).toBe(false);
    expect(result.diagnostics[0]?.code).toBe('VALIDATOR_FAILURE');
  });
  it('the default adapter does a fast accept and detailed errors only on failure', () => {
    const validator = createCfworkerValidator({
      type: 'object',
      required: ['a'],
      properties: { a: { type: 'number' } },
      additionalProperties: false,
    });
    expect(validator.check({ a: 1 }, 10)).toEqual({ valid: true, issues: [] });
    const failure = validator.check({ a: 'x', b: 2 }, 10);
    expect(failure.valid).toBe(false);
    expect(failure.issues.map((i) => i.pointer).sort()).toEqual(['', '/a']);
    expect(validator.check({ a: 'x', b: 2 }, 1).issues).toHaveLength(1);
  });
  it('drops per-branch detail for anyOf failures', () => {
    const validator = createCfworkerValidator({
      type: 'object',
      properties: {
        size: {
          anyOf: [
            { type: 'number', minimum: 0 },
            { type: 'string', pattern: '^auto$' },
          ],
        },
      },
    });
    const failure = validator.check({ size: true }, 10);
    expect(failure.valid).toBe(false);
    expect(failure.issues.filter((i) => i.pointer === '/size')).toHaveLength(1);
    expect(failure.issues[0]?.keyword).toBe('anyOf');
  });
});
