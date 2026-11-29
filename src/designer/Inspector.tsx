import { useMemo, useState } from 'react';
import { ENGINE_DEFAULTS, type JsonObject, type JsonValue } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import {
  ConditionEditor,
  RepeaterTools,
  SegmentsEditor,
  StyleWhenEditor,
} from './ContentEditors.js';
import { scopeFor, type NodeScope } from './data-context.js';
import { Field } from './Field.js';
import { InstanceTools } from './InstanceTools.js';
import { BorderControl, SpacingControl, TextAlignControl } from './InspectorControls.js';
import {
  UNIT_FOR_KEY,
  labelFor,
  shownStyleKeys,
  splitTypeFields,
  styleGroupsFor,
} from './inspector-model.js';
import { TableDesigner } from './TableDesigner.js';
import { StyleProps } from './StyleProps.js';
import { isJsonObject, type NodeEntry } from './model.js';
import { Icon, typeIcon } from './ui/icons.js';
import { Group, IconButton } from './ui/primitives.js';
import { typeLabel } from './messages.js';
import {
  frameFields,
  nodeFields,
  sizeFields,
  styleFields,
  templateFields,
  type FieldSpec,
} from './schema-fields.js';

export { Field, formatValue } from './Field.js';

function valueAt(root: JsonValue | undefined, path: readonly string[]): JsonValue | undefined {
  let current: JsonValue | undefined = root;
  for (const key of path) {
    if (!isJsonObject(current) || !Object.hasOwn(current, key)) return undefined;
    current = current[key];
  }
  return current;
}

const TABLE_OWN_KEYS: ReadonlySet<string> = new Set([
  'columns',
  'rows',
  'headerStyle',
  'footer',
  'repeatHeader',
  'zebra',
  'rowBreak',
  'emptyState',
  'source',
]);
const NO_KEYS: ReadonlySet<string> = new Set();
const REPEATER_ITEM_KEY: ReadonlySet<string> = new Set(['as']);
const REGIONS = ['header', 'footer'] as const;
const REGION_HEIGHT: FieldSpec = { key: 'height', kind: 'number', required: true, min: 0 };
const SLOT_SPEC: FieldSpec = { key: 'slot', kind: 'text', required: true };
const NAME_SPEC: FieldSpec = { key: 'name', kind: 'text', required: false };
const DIRECTION_SPEC: FieldSpec = {
  key: 'direction',
  kind: 'select',
  options: ['ltr', 'rtl'],
  required: false,
};
const SIZE_NUMBER: FieldSpec = { key: 'size', kind: 'number', min: 0, max: 10000, required: false };
const TYPE_KEYS = [
  'fontSize',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'fontStyle',
  'textDecoration',
  'direction',
] as const;
const CLOSED_BY_DEFAULT = ['border', 'spacing', 'advanced'];

const PAGE_DEFAULTS: Readonly<Record<string, string>> = {
  size: typeof ENGINE_DEFAULTS.page.size === 'string' ? ENGINE_DEFAULTS.page.size : 'A4',
  orientation: ENGINE_DEFAULTS.page.orientation,
  margins: String(ENGINE_DEFAULTS.page.margins),
  direction: ENGINE_DEFAULTS.page.direction,
  mode: ENGINE_DEFAULTS.page.mode,
  locale: ENGINE_DEFAULTS.locale,
  missingData: ENGINE_DEFAULTS.missingData,
};

function styleDefault(key: string): string | undefined {
  const value: unknown = Reflect.get(ENGINE_DEFAULTS.style, key);
  return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
}

function specMap(specs: readonly FieldSpec[]): ReadonlyMap<string, FieldSpec> {
  return new Map(specs.map((spec) => [spec.key, spec]));
}

interface PanelProps {
  readonly open: (key: string) => boolean;
  readonly toggle: (key: string) => void;
}

function Section(
  props: PanelProps & {
    readonly id: string;
    readonly title: string;
    readonly children: React.ReactNode;
  },
): React.JSX.Element {
  return (
    <Group
      title={props.title}
      open={props.open(props.id)}
      onToggle={() => {
        props.toggle(props.id);
      }}
    >
      {props.children}
    </Group>
  );
}

function useSections(): PanelProps {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set(CLOSED_BY_DEFAULT));
  return {
    open: (key) => !closed.has(key),
    toggle: (key) => {
      setClosed((previous) => {
        const next = new Set(previous);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });
    },
  };
}

function Header(props: {
  readonly icon: React.JSX.Element;
  readonly title: string;
  readonly subtitle: string | undefined;
  readonly chip?: { readonly text: string; readonly position: string };
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <header className="dsd-insp-head">
      <span className="dsd-insp-icon">{props.icon}</span>
      <div className="dsd-insp-title">
        <h2>{props.title}</h2>
        <div className="dsd-insp-sub">
          {props.subtitle === undefined ? null : (
            <code title={props.subtitle}>{props.subtitle}</code>
          )}
          {props.chip === undefined ? null : (
            <span className="dsd-chip-tag" data-position={props.chip.position}>
              {props.chip.text}
            </span>
          )}
        </div>
      </div>
      {props.children === undefined ? null : (
        <div className="dsd-insp-actions">{props.children}</div>
      )}
    </header>
  );
}

function PageInspector(props: PanelProps): React.JSX.Element {
  const ctx = useDesigner();
  const { editor, messages } = ctx;
  const m = messages.insp;
  const state = useEditorState(editor);
  const commit = (path: readonly string[], value: JsonValue | undefined): void => {
    const result = editor.execute(
      { kind: 'set', target: { kind: 'template' }, path, value },
      { coalesceKey: `template:${path.join('.')}` },
    );
    if (!result.ok) ctx.announce(`${messages.refused}: ${result.reason}`);
  };
  const fields = useMemo(() => templateFields(), []);
  const lockOf = (path: readonly string[]): boolean =>
    ctx.locks.isLocked(path.slice(path[0] === 'config' ? 1 : 0));
  const render = (path: readonly string[], spec: FieldSpec, label?: string): React.JSX.Element => {
    const locked = lockOf(path);
    return (
      <Field
        key={path.join('.')}
        spec={spec}
        label={label ?? labelFor(messages, spec.key)}
        value={valueAt(state.document, path)}
        disabled={ctx.readOnly || locked}
        {...(locked ? { title: messages.locked } : {})}
        {...(UNIT_FOR_KEY[spec.key] === undefined ? {} : { unit: UNIT_FOR_KEY[spec.key] })}
        {...(PAGE_DEFAULTS[spec.key] === undefined ? {} : { placeholder: PAGE_DEFAULTS[spec.key] })}
        onCommit={(value) => {
          commit(path, value);
        }}
      />
    );
  };
  const pick = (...keys: readonly string[]): React.JSX.Element[] =>
    keys.flatMap((key) => {
      const found = fields.find((field) => field.path[field.path.length - 1] === key);
      if (found === undefined) return [];
      const label =
        key === 'size'
          ? m['pageSize']
          : key === 'orientation'
            ? m['orientation']
            : key === 'background'
              ? m['pageBackground']
              : undefined;
      return [render(found.path, found.spec, label)];
    });
  const marginsPath = ['config', 'page', 'margins'] as const;
  const marginsLocked = lockOf(marginsPath);
  const regions = REGIONS.filter((region) =>
    isJsonObject(valueAt(state.document, ['page', region])),
  );
  const name = valueAt(state.document, ['name']);
  return (
    <section className="dsd-panel dsd-insp" aria-label={messages.inspector}>
      <Header
        icon={<Icon name="body" size={18} />}
        title={messages.page}
        subtitle={typeof name === 'string' && name !== '' ? name : (m['documentUntitled'] ?? '')}
      />
      <p className="dsd-insp-hint">{messages.noSelection}</p>
      <Section {...props} id="page" title={m['secPage'] ?? 'Page'}>
        <div className="dsd-grid" data-cols="2">
          {pick('size', 'orientation')}
        </div>
        <SpacingControl
          label={m['margins'] ?? 'Margins'}
          unit="mm"
          placeholder={PAGE_DEFAULTS['margins'] ?? ''}
          value={valueAt(state.document, marginsPath)}
          disabled={ctx.readOnly || marginsLocked}
          {...(marginsLocked ? { title: messages.locked } : {})}
          onCommit={(value) => {
            commit(marginsPath, value);
          }}
        />
        <div className="dsd-grid" data-cols="2">
          {pick('direction', 'mode')}
        </div>
        {pick('background')}
      </Section>
      <Section {...props} id="language" title={m['secLanguage'] ?? 'Language and data'}>
        <div className="dsd-grid" data-cols="2">
          {pick('locale', 'theme')}
        </div>
        {pick('missingData')}
      </Section>
      <Section {...props} id="document" title={m['secDocument'] ?? 'Document'}>
        {pick('name', 'description')}
      </Section>
      {regions.length === 0 ? null : (
        <Section {...props} id="regions" title={m['secRegions'] ?? 'Header and footer'}>
          <div className="dsd-grid" data-cols="2">
            {regions.map((region) => {
              const path = ['page', region, 'height'];
              return (
                <Field
                  key={path.join('.')}
                  spec={REGION_HEIGHT}
                  label={m[`${region}Height`] ?? `${region} height`}
                  unit="mm"
                  value={valueAt(state.document, path)}
                  disabled={ctx.readOnly}
                  onCommit={(value) => {
                    commit(path, value);
                  }}
                />
              );
            })}
          </div>
        </Section>
      )}
    </section>
  );
}

function ElementInspector(props: PanelProps & { readonly entry: NodeEntry }): React.JSX.Element {
  const { entry } = props;
  const ctx = useDesigner();
  const { editor, messages } = ctx;
  const m = messages.insp;
  const state = useEditorState(editor);
  const target = { kind: 'node', id: entry.id } as const;
  const frameOwner =
    entry.container.kind === 'node' &&
    entry.container.list === 'children' &&
    state.index.entries.get(entry.container.id)?.type === 'fixed';
  const scope: NodeScope = scopeFor(ctx.data, state.index, entry.id);
  const type = entry.type;
  const nodeSpecs = useMemo(() => nodeFields(type), [type]);
  const styleSpecs = useMemo(() => specMap(styleFields()), []);
  const frameSpecs = useMemo(() => specMap(frameFields()), []);
  const sizeSpecs = useMemo(() => specMap(sizeFields()), []);
  const groups = styleGroupsFor(type);
  const split = splitTypeFields(
    nodeSpecs,
    type === 'table' ? TABLE_OWN_KEYS : type === 'repeater' ? REPEATER_ITEM_KEY : NO_KEYS,
  );
  const run = (command: Parameters<typeof editor.execute>[0]): void => {
    const result = editor.execute(command);
    if (!result.ok) ctx.announce(`${messages.refused}: ${result.reason}`);
  };
  const commit = (path: readonly string[], value: JsonValue | undefined): void => {
    const result = editor.execute(
      { kind: 'set', target, path, value },
      { coalesceKey: `${entry.id}:${path.join('.')}` },
    );
    if (!result.ok) ctx.announce(`${messages.refused}: ${result.reason}`);
  };
  const field = (
    path: readonly string[],
    spec: FieldSpec | undefined,
    extra: {
      label?: string;
      prefix?: string;
      unit?: string | null;
      hint?: string;
      placeholder?: string;
    } = {},
  ): React.JSX.Element | null => {
    if (spec === undefined) return null;
    const key = spec.key;
    const unit = extra.unit === undefined ? UNIT_FOR_KEY[key] : (extra.unit ?? undefined);
    const placeholder =
      extra.placeholder ??
      (path[0] === 'style'
        ? styleDefault(key)
        : key === 'width' || key === 'height'
          ? 'auto'
          : undefined);
    return (
      <Field
        key={path.join('.')}
        spec={spec}
        label={extra.label ?? labelFor(messages, key)}
        value={valueAt(entry.node, path)}
        disabled={ctx.readOnly}
        scope={scope}
        {...(extra.prefix === undefined ? {} : { prefix: extra.prefix })}
        {...(unit === undefined ? {} : { unit })}
        {...(extra.hint === undefined ? {} : { hint: extra.hint })}
        {...(placeholder === undefined ? {} : { placeholder })}
        onCommit={(value) => {
          commit(path, value);
        }}
      />
    );
  };
  const style = (key: string, extra: Parameters<typeof field>[2] = {}): React.JSX.Element | null =>
    field(['style', key], styleSpecs.get(key), extra);
  const styleObject: JsonObject = isJsonObject(entry.node['style']) ? entry.node['style'] : {};
  const hasContent = ['text', 'component', 'table', 'repeater'].includes(type);
  const hasPosition = frameOwner || sizeSpecs.size > 0;
  const hasLayout = split.layout.length > 0 || type === 'fixed' || type === 'section';
  const typeTitle = typeLabel(messages, type);
  const buttons = (
    <>
      <IconButton
        icon="copy"
        label={messages.duplicate}
        disabled={ctx.readOnly}
        onClick={() => {
          run({ kind: 'duplicate', id: entry.id });
        }}
      />
      <IconButton
        icon="wrap"
        label={messages.wrap}
        disabled={ctx.readOnly || frameOwner}
        onClick={() => {
          run({ kind: 'wrap', ids: [entry.id], type: 'stack' });
        }}
      />
      <IconButton
        icon="unwrap"
        label={messages.unwrap}
        disabled={ctx.readOnly || frameOwner || !Array.isArray(entry.node['children'])}
        onClick={() => {
          run({ kind: 'unwrap', id: entry.id });
        }}
      />
      <IconButton
        icon="trash"
        label={messages.delete}
        tone="danger"
        disabled={ctx.readOnly}
        onClick={() => {
          run({ kind: 'delete', ids: [entry.id] });
        }}
      />
    </>
  );
  const nameValue = entry.node['name'];
  const shown = shownStyleKeys(type);
  const restStyle: JsonObject = {};
  const pickStyle: JsonObject = {};
  for (const [key, value] of Object.entries(styleObject)) {
    if (shown.has(key)) pickStyle[key] = value;
    else restStyle[key] = value;
  }
  const typographyOf = (key: string): React.JSX.Element | null => {
    if (key === 'textAlign') {
      return (
        <TextAlignControl
          key="textAlign"
          value={styleObject['textAlign']}
          disabled={ctx.readOnly}
          onCommit={(value) => {
            commit(['style', 'textAlign'], value);
          }}
        />
      );
    }
    return style(key);
  };
  return (
    <section className="dsd-panel dsd-insp" aria-label={messages.inspector} data-type={type}>
      <Header
        icon={<Icon name={typeIcon(type)} size={18} />}
        title={typeTitle}
        subtitle={typeof nameValue === 'string' && nameValue !== '' ? nameValue : entry.id}
        chip={{
          text: frameOwner ? messages.ui.fixedPosition : messages.ui.flowPosition,
          position: frameOwner ? 'fixed' : 'flow',
        }}
      >
        {buttons}
      </Header>

      {type === 'slot' ? (
        <Section {...props} id="slot" title={typeTitle}>
          {field(['slot'], SLOT_SPEC)}
        </Section>
      ) : null}

      {split.data.length > 0 || type === 'table' ? (
        <Section {...props} id="data" title={m['secData'] ?? 'Data'}>
          {split.data.map((spec) => field([spec.key], spec))}
          {type === 'table'
            ? field(
                ['source'],
                nodeSpecs.find((spec) => spec.key === 'source'),
              )
            : null}
          {type === 'repeater'
            ? field(
                ['as'],
                nodeSpecs.find((spec) => spec.key === 'as'),
              )
            : null}
        </Section>
      ) : null}

      {hasContent ? (
        <Section {...props} id="content" title={messages.ui.groupContent}>
          {type === 'text' ? <SegmentsEditor entry={entry} scope={scope} /> : null}
          {type === 'component' ? <InstanceTools entry={entry} scope={scope} /> : null}
          {type === 'table' ? <TableDesigner entry={entry} /> : null}
          {type === 'repeater' ? <RepeaterTools entry={entry} scope={scope} /> : null}
        </Section>
      ) : null}

      {hasPosition ? (
        <Section {...props} id="position" title={m['secPosition'] ?? 'Position and size'}>
          {frameOwner ? (
            <>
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
              <div className="dsd-grid" data-cols="2">
                {field(['frame', 'rotate'], frameSpecs.get('rotate'))}
                {field(['frame', 'z'], frameSpecs.get('z'))}
              </div>
            </>
          ) : (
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
          )}
        </Section>
      ) : null}

      {hasLayout ? (
        <Section {...props} id="layout" title={m['secLayout'] ?? 'Layout'}>
          {type === 'fixed' ? (
            <div className="dsd-grid" data-cols="2">
              {field(['size', 'w'], SIZE_NUMBER, { label: m['regionWidth'] ?? 'Region width' })}
              {field(['size', 'h'], SIZE_NUMBER, { label: m['regionHeight'] ?? 'Region height' })}
            </div>
          ) : null}
          {type === 'section'
            ? field(['config', 'direction'], DIRECTION_SPEC, {
                label: m['direction'] ?? 'Direction',
              })
            : null}
          <div className="dsd-grid" data-cols="2">
            {split.layout.map((spec) => (spec.key === 'columns' ? null : field([spec.key], spec)))}
          </div>
          {split.layout.map((spec) =>
            spec.key === 'columns'
              ? field([spec.key], spec, { hint: m['columnsHint'] ?? '' })
              : null,
          )}
        </Section>
      ) : null}

      {split.own.length > 0 ? (
        <Section {...props} id="type" title={typeTitle}>
          <div className="dsd-grid" data-cols="2">
            {split.own.map((spec) => field([spec.key], spec))}
          </div>
        </Section>
      ) : null}

      {groups.includes('typography') ? (
        <Section {...props} id="typography" title={m['secTypography'] ?? 'Typography'}>
          {style('fontFamily')}
          <div className="dsd-grid" data-cols="2">
            {TYPE_KEYS.map((key) => style(key))}
          </div>
          {typographyOf('textAlign')}
          {style('color')}
        </Section>
      ) : null}

      {groups.includes('fill') || groups.includes('effects') ? (
        <Section {...props} id="appearance" title={m['secAppearance'] ?? 'Appearance'}>
          {groups.includes('fill') ? style('background') : null}
          {groups.includes('effects') ? style('opacity', { hint: '0 to 1' }) : null}
        </Section>
      ) : null}

      {groups.includes('border') ? (
        <Section {...props} id="border" title={m['secBorder'] ?? 'Border'}>
          <BorderControl
            value={styleObject['border']}
            disabled={ctx.readOnly}
            onCommit={(value) => {
              commit(['style', 'border'], value);
            }}
          />
        </Section>
      ) : null}

      {groups.includes('spacing') ? (
        <Section {...props} id="spacing" title={m['secSpacing'] ?? 'Spacing'}>
          {(['padding', 'margin'] as const).map((key) => (
            <SpacingControl
              key={key}
              label={labelFor(messages, key)}
              unit="mm"
              value={styleObject[key]}
              disabled={ctx.readOnly}
              onCommit={(value) => {
                commit(['style', key], value);
              }}
            />
          ))}
        </Section>
      ) : null}

      <Section {...props} id="conditions" title={m['secConditions'] ?? 'Conditions'}>
        <ConditionEditor entry={entry} scope={scope} />
        <StyleWhenEditor entry={entry} scope={scope} />
      </Section>

      <Section {...props} id="advanced" title={m['secAdvanced'] ?? 'Advanced'}>
        {field(['name'], NAME_SPEC)}
        {type === 'section'
          ? field(
              ['config'],
              nodeFields('section').find((spec) => spec.key === 'config'),
              { label: m['config'] ?? 'Section settings' },
            )
          : null}
        <StyleProps
          style={restStyle}
          label={messages.style}
          ordinal="element"
          coalescePrefix={`${entry.id}:style`}
          hide={shown}
          onChange={(next) => {
            const merged: JsonObject = { ...pickStyle, ...next };
            commit(['style'], Object.keys(merged).length === 0 ? undefined : merged);
          }}
        />
      </Section>
    </section>
  );
}

export function Inspector(): React.JSX.Element {
  const ctx = useDesigner();
  const state = useEditorState(ctx.editor);
  const sections = useSections();
  const id = state.selection.length === 1 ? state.selection[0] : undefined;
  const entry = id === undefined ? undefined : state.index.entries.get(id);
  if (entry === undefined) return <PageInspector {...sections} />;
  return <ElementInspector {...sections} entry={entry} />;
}
