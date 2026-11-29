import { useMemo } from 'react';
import type { JsonObject, JsonValue } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { Field } from './Field.js';
import { BorderControl, SpacingControl, TextAlignControl } from './InspectorControls.js';
import { Header, Section, valueAt, type PanelProps } from './InspectorParts.js';
import { UNIT_FOR_KEY, labelFor, styleGroupsFor, type StyleGroup } from './inspector-model.js';
import { isJsonObject, type NodeEntry } from './model.js';
import { frameFields, sizeFields, styleFields, type FieldSpec } from './schema-fields.js';
import { Icon, type IconName } from './ui/icons.js';
import { IconButton } from './ui/primitives.js';
import { typeLabel } from './messages.js';

const GROUP_ORDER: readonly StyleGroup[] = ['typography', 'fill', 'border', 'spacing', 'effects'];
const TYPE_KEYS = [
  'fontSize',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'fontStyle',
  'textDecoration',
  'direction',
] as const;

interface Shared {
  readonly value: JsonValue | undefined;
  readonly mixed: boolean;
}

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

function boxOf(entry: NodeEntry): Box | undefined {
  const frame = entry.node['frame'];
  if (!isJsonObject(frame)) return undefined;
  const { x, y, w, h } = frame;
  return typeof x === 'number' &&
    typeof y === 'number' &&
    typeof w === 'number' &&
    typeof h === 'number'
    ? { x, y, w, h }
    : undefined;
}

function sameParent(entries: readonly NodeEntry[]): boolean {
  const first = entries[0]?.container;
  return (
    first !== undefined &&
    first.kind === 'node' &&
    entries.every(
      (entry) =>
        entry.container.kind === 'node' &&
        entry.container.id === first.id &&
        entry.container.list === first.list,
    )
  );
}

type Edge = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

function alignedValue(edge: Edge, box: Box, bounds: Box): { key: 'x' | 'y'; value: number } {
  const round = (value: number): number => Math.round(value * 10) / 10;
  switch (edge) {
    case 'left':
      return { key: 'x', value: round(bounds.x) };
    case 'center':
      return { key: 'x', value: round(bounds.x + (bounds.w - box.w) / 2) };
    case 'right':
      return { key: 'x', value: round(bounds.x + bounds.w - box.w) };
    case 'top':
      return { key: 'y', value: round(bounds.y) };
    case 'middle':
      return { key: 'y', value: round(bounds.y + (bounds.h - box.h) / 2) };
    case 'bottom':
      return { key: 'y', value: round(bounds.y + bounds.h - box.h) };
  }
}

const ALIGN_BUTTONS: readonly { edge: Edge; icon: IconName; key: string }[] = [
  { edge: 'left', icon: 'objLeft', key: 'alignLeftEdges' },
  { edge: 'center', icon: 'objCenter', key: 'alignHCenter' },
  { edge: 'right', icon: 'objRight', key: 'alignRightEdges' },
  { edge: 'top', icon: 'objTop', key: 'alignTopEdges' },
  { edge: 'middle', icon: 'objMiddle', key: 'alignVCenter' },
  { edge: 'bottom', icon: 'objBottom', key: 'alignBottomEdges' },
];

export function MultiInspector(props: PanelProps): React.JSX.Element {
  const ctx = useDesigner();
  const { editor, messages } = ctx;
  const m = messages.insp;
  const state = useEditorState(editor);
  const entries = state.selection.flatMap((id) => {
    const entry = state.index.entries.get(id);
    return entry === undefined ? [] : [entry];
  });
  const styleSpecs = useMemo(() => new Map(styleFields().map((spec) => [spec.key, spec])), []);
  const frameSpecs = useMemo(() => new Map(frameFields().map((spec) => [spec.key, spec])), []);
  const sizeSpecs = useMemo(() => new Map(sizeFields().map((spec) => [spec.key, spec])), []);
  const ids = entries.map((entry) => entry.id);
  const run = (command: Parameters<typeof editor.execute>[0], key?: string): void => {
    const result = editor.execute(command, key === undefined ? {} : { coalesceKey: key });
    if (!result.ok) ctx.announce(`${messages.refused}: ${result.reason}`);
  };
  const shared = (path: readonly string[]): Shared => {
    const values = entries.map((entry) => valueAt(entry.node, path));
    const first = JSON.stringify(values[0]);
    const same = values.every((value) => JSON.stringify(value) === first);
    return { value: same ? values[0] : undefined, mixed: !same };
  };
  const commitAll = (path: readonly string[], value: JsonValue | undefined): void => {
    run(
      {
        kind: 'batch',
        label: 'edit',
        commands: ids.map((id) => ({ kind: 'set', target: { kind: 'node', id }, path, value })),
      },
      `multi:${ids.join(',')}:${path.join('.')}`,
    );
  };
  const field = (
    path: readonly string[],
    spec: FieldSpec | undefined,
    extra: { label?: string; prefix?: string } = {},
  ): React.JSX.Element | null => {
    if (spec === undefined) return null;
    const read = shared(path);
    const unit = UNIT_FOR_KEY[spec.key];
    return (
      <Field
        key={path.join('.')}
        spec={spec}
        label={extra.label ?? labelFor(messages, spec.key)}
        value={read.value}
        mixed={read.mixed}
        disabled={ctx.readOnly}
        {...(extra.prefix === undefined ? {} : { prefix: extra.prefix })}
        {...(unit === undefined ? {} : { unit })}
        onCommit={(value) => {
          commitAll(path, value);
        }}
      />
    );
  };
  const style = (key: string): React.JSX.Element | null =>
    field(['style', key], styleSpecs.get(key));

  const frameOwners = entries.every((entry) => {
    const parent = entry.container;
    return (
      parent.kind === 'node' &&
      parent.list === 'children' &&
      state.index.entries.get(parent.id)?.type === 'fixed'
    );
  });
  const boxes = entries.map(boxOf);
  const parentId = entries[0]?.container.kind === 'node' ? entries[0].container.id : undefined;
  const alignable =
    frameOwners &&
    sameParent(entries) &&
    parentId !== undefined &&
    boxes.every((box): box is Box => box !== undefined);
  const align = (edge: Edge): void => {
    const known = boxes.flatMap((box) => (box === undefined ? [] : [box]));
    if (known.length !== entries.length) return;
    const left = Math.min(...known.map((box) => box.x));
    const top = Math.min(...known.map((box) => box.y));
    const right = Math.max(...known.map((box) => box.x + box.w));
    const bottom = Math.max(...known.map((box) => box.y + box.h));
    const bounds: Box = { x: left, y: top, w: right - left, h: bottom - top };
    run({
      kind: 'batch',
      label: 'align',
      commands: entries.flatMap((entry, index) => {
        const box = known[index];
        if (box === undefined) return [];
        const target = alignedValue(edge, box, bounds);
        return [
          {
            kind: 'set' as const,
            target: { kind: 'node' as const, id: entry.id },
            path: ['frame', target.key],
            value: target.value,
          },
        ];
      }),
    });
  };

  const groups = GROUP_ORDER.filter((group) =>
    entries.every((entry) => styleGroupsFor(entry.type).includes(group)),
  );
  const styleOf = (key: string): Shared => shared(['style', key]);
  const border = styleOf('border');
  const summary = [...new Set(entries.map((entry) => typeLabel(messages, entry.type)))].join(', ');
  const noFrames = entries.every(
    (entry) =>
      !(
        entry.container.kind === 'node' &&
        entry.container.list === 'children' &&
        state.index.entries.get(entry.container.id)?.type === 'fixed'
      ),
  );
  return (
    <section className="dsd-panel dsd-insp" aria-label={messages.inspector} data-multi="true">
      <Header
        icon={<Icon name="layers" size={18} />}
        title={`${String(entries.length)} ${m['multiTitle'] ?? 'elements selected'}`}
        subtitle={summary}
      >
        <IconButton
          icon="copy"
          label={messages.duplicate}
          disabled={ctx.readOnly}
          onClick={() => {
            run({
              kind: 'batch',
              label: 'duplicate',
              commands: ids.map((id) => ({ kind: 'duplicate', id })),
            });
          }}
        />
        <IconButton
          icon="wrap"
          label={messages.wrap}
          disabled={ctx.readOnly || frameOwners}
          onClick={() => {
            run({ kind: 'wrap', ids, type: 'stack' });
          }}
        />
        <IconButton
          icon="trash"
          label={messages.delete}
          tone="danger"
          disabled={ctx.readOnly}
          onClick={() => {
            run({ kind: 'delete', ids });
          }}
        />
      </Header>
      {frameOwners ? (
        <Section {...props} id="align" title={m['secAlign'] ?? 'Align'}>
          <div className="dsd-align" role="group" aria-label={m['alignGroup'] ?? 'Align'}>
            {ALIGN_BUTTONS.map((button) => (
              <IconButton
                key={button.edge}
                icon={button.icon}
                label={m[button.key] ?? button.edge}
                disabled={ctx.readOnly || !alignable}
                {...(alignable ? {} : { tip: m['alignNeedsSize'] ?? '' })}
                onClick={() => {
                  align(button.edge);
                }}
              />
            ))}
          </div>
        </Section>
      ) : null}
      <Section {...props} id="position" title={m['secPosition'] ?? 'Position and size'}>
        {frameOwners ? (
          <div className="dsd-grid" data-cols="2">
            {field(['frame', 'x'], frameSpecs.get('x'), { prefix: m['x'] ?? 'X', label: 'X' })}
            {field(['frame', 'y'], frameSpecs.get('y'), { prefix: m['y'] ?? 'Y', label: 'Y' })}
            {field(['frame', 'w'], frameSpecs.get('w'), {
              prefix: m['w'] ?? 'W',
              label: m['width'] ?? 'Width',
            })}
            {field(['frame', 'h'], frameSpecs.get('h'), {
              prefix: m['h'] ?? 'H',
              label: m['height'] ?? 'Height',
            })}
          </div>
        ) : noFrames ? (
          <div className="dsd-grid" data-cols="2">
            {field(['width'], sizeSpecs.get('width'), {
              prefix: m['w'] ?? 'W',
              label: m['width'] ?? 'Width',
            })}
            {field(['height'], sizeSpecs.get('height'), {
              prefix: m['h'] ?? 'H',
              label: m['height'] ?? 'Height',
            })}
          </div>
        ) : (
          <p className="dsd-hint-text">{m['mixedPositions'] ?? ''}</p>
        )}
      </Section>
      {groups.includes('typography') ? (
        <Section {...props} id="typography" title={m['secTypography'] ?? 'Typography'}>
          {style('fontFamily')}
          <div className="dsd-grid" data-cols="2">
            {TYPE_KEYS.map((key) => style(key))}
          </div>
          <TextAlignControl
            value={styleOf('textAlign').value}
            disabled={ctx.readOnly}
            onCommit={(value) => {
              commitAll(['style', 'textAlign'], value);
            }}
          />
          {style('color')}
        </Section>
      ) : null}
      {groups.includes('fill') || groups.includes('effects') ? (
        <Section {...props} id="appearance" title={m['secAppearance'] ?? 'Appearance'}>
          {groups.includes('fill') ? style('background') : null}
          {groups.includes('effects') ? style('opacity') : null}
        </Section>
      ) : null}
      {groups.includes('border') ? (
        <Section {...props} id="border" title={m['secBorder'] ?? 'Border'}>
          <BorderControl
            value={border.value}
            mixed={border.mixed}
            disabled={ctx.readOnly}
            onCommit={(value) => {
              commitAll(['style', 'border'], value);
            }}
            onPatch={(key, value) => {
              run(
                {
                  kind: 'batch',
                  label: 'border',
                  commands: entries.map((entry) => {
                    const own = valueAt(entry.node, ['style', 'border']);
                    const next: JsonObject = {};
                    if (isJsonObject(own)) {
                      for (const [name, existing] of Object.entries(own)) {
                        if (name !== key) next[name] = existing;
                      }
                    }
                    if (value !== undefined) next[key] = value;
                    return {
                      kind: 'set' as const,
                      target: { kind: 'node' as const, id: entry.id },
                      path: ['style', 'border'],
                      value: Object.keys(next).length === 0 ? undefined : next,
                    };
                  }),
                },
                `multi:${ids.join(',')}:border.${key}`,
              );
            }}
          />
        </Section>
      ) : null}
      {groups.includes('spacing') ? (
        <Section {...props} id="spacing" title={m['secSpacing'] ?? 'Spacing'}>
          {(['padding', 'margin'] as const).map((key) => {
            const read = styleOf(key);
            return (
              <SpacingControl
                key={key}
                label={labelFor(messages, key)}
                unit="mm"
                value={read.value}
                mixed={read.mixed}
                disabled={ctx.readOnly}
                onCommit={(value) => {
                  commitAll(['style', key], value);
                }}
              />
            );
          })}
        </Section>
      ) : null}
    </section>
  );
}
