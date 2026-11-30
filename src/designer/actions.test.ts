import { describe, expect, it } from 'vitest';
import { resolveActions } from './actions.js';

const noop = (): void => undefined;

describe('resolveActions', () => {
  it('shows no action bar when nothing is configured', () => {
    expect(resolveActions({}, false)).toEqual([]);
  });

  it('shows View and Print by default once the bar is requested', () => {
    expect(resolveActions({ actions: {} }, false).map((a) => a.name)).toEqual(['view', 'print']);
  });

  it('adds Submit only when a submit callback exists', () => {
    expect(resolveActions({ actions: { submit: true } }, false).map((a) => a.name)).toEqual([
      'view',
      'print',
    ]);
    expect(resolveActions({ onSubmit: noop }, false).map((a) => a.name)).toEqual([
      'view',
      'print',
      'submit',
    ]);
  });

  it('requests the bar from any callback', () => {
    expect(resolveActions({ onView: noop }, false).map((a) => a.name)).toEqual(['view', 'print']);
    expect(resolveActions({ onPrint: noop }, false).map((a) => a.name)).toEqual(['view', 'print']);
  });

  it('lets each action be disabled', () => {
    expect(
      resolveActions({ onSubmit: noop, actions: { view: false, print: false } }, false).map(
        (a) => a.name,
      ),
    ).toEqual(['submit']);
    expect(
      resolveActions({ onSubmit: noop, actions: { submit: false } }, false).map((a) => a.name),
    ).toEqual(['view', 'print']);
  });

  it('carries custom labels', () => {
    expect(
      resolveActions({ onSubmit: noop, actions: { view: { label: 'Preview' } } }, false)[0],
    ).toEqual({ name: 'view', label: 'Preview' });
  });

  it('offers only Submit while authoring a component', () => {
    expect(resolveActions({ onSubmit: noop, actions: {} }, true).map((a) => a.name)).toEqual([
      'submit',
    ]);
  });
});
