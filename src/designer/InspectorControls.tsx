import { useState } from 'react';
import type { JsonObject, JsonValue } from '../core/index.js';
import { useDesigner } from './context.js';
import { Field } from './Field.js';
import type { FieldSpec } from './schema-fields.js';
import { IconButton, Segmented } from './ui/primitives.js';

const SPACING_SPEC: FieldSpec = {
  key: 'spacing',
  kind: 'number',
  min: 0,
  max: 1000,
  required: false,
};
const SIDES = ['top', 'right', 'bottom', 'left'] as const;
const SIDE_PREFIX: Readonly<Record<(typeof SIDES)[number], string>> = {
  top: 'T',
  right: 'R',
  bottom: 'B',
  left: 'L',
};

function numbers(value: JsonValue | undefined): number[] | undefined {
  if (typeof value === 'number') return [value];
  if (!Array.isArray(value)) return undefined;
  const list = value.filter((entry): entry is number => typeof entry === 'number');
  return list.length === value.length && list.length > 0 ? list : undefined;
}

function expand(list: readonly number[]): [number, number, number, number] {
  const [a = 0, b = a, c = a, d = b] = list;
  if (list.length === 1) return [a, a, a, a];
  if (list.length === 2) return [a, b, a, b];
  if (list.length === 3) return [a, b, c, b];
  return [a, b, c, d];
}

export function SpacingControl(props: {
  readonly label: string;
  readonly value: JsonValue | undefined;
  readonly disabled: boolean;
  readonly unit: string;
  readonly placeholder?: string;
  readonly mixed?: boolean;
  readonly onCommit: (value: JsonValue | undefined) => void;
  readonly title?: string;
}): React.JSX.Element {
  const ctx = useDesigner();
  const m = ctx.messages.insp;
  const list = numbers(props.value);
  const quad = list === undefined ? undefined : expand(list);
  const uneven = quad !== undefined && new Set(quad).size > 1;
  const [forced, setForced] = useState(false);
  const sides = forced || uneven;
  return (
    <div className="dsd-spacing" role="group" aria-label={props.label}>
      <div className="dsd-spacing-head">
        <span className="dsd-field-label">{props.label}</span>
        <IconButton
          icon="sides"
          label={`${props.label}: ${sides ? (m['allSides'] ?? '') : (m['sides'] ?? '')}`}
          pressed={sides}
          disabled={props.disabled || uneven}
          onClick={() => {
            setForced(!forced);
          }}
        />
      </div>
      {sides ? (
        <div className="dsd-grid" data-cols="2">
          {SIDES.map((side, index) => (
            <Field
              key={side}
              spec={SPACING_SPEC}
              label={`${props.label} ${m[side] ?? side}`}
              prefix={SIDE_PREFIX[side]}
              unit={props.unit}
              mixed={props.mixed === true}
              {...(props.placeholder === undefined ? {} : { placeholder: props.placeholder })}
              value={quad?.[index]}
              disabled={props.disabled}
              {...(props.title === undefined ? {} : { title: props.title })}
              onCommit={(value) => {
                const next = [...(quad ?? [0, 0, 0, 0])];
                next[index] = typeof value === 'number' ? value : 0;
                props.onCommit(next);
              }}
            />
          ))}
        </div>
      ) : (
        <Field
          spec={SPACING_SPEC}
          label={`${props.label} ${m['all'] ?? ''}`}
          prefix={m['all'] ?? 'All'}
          unit={props.unit}
          mixed={props.mixed === true}
          {...(props.placeholder === undefined ? {} : { placeholder: props.placeholder })}
          value={quad?.[0]}
          disabled={props.disabled}
          {...(props.title === undefined ? {} : { title: props.title })}
          onCommit={(value) => {
            props.onCommit(typeof value === 'number' ? value : undefined);
          }}
        />
      )}
    </div>
  );
}

const WIDTH_SPEC: FieldSpec = { key: 'width', kind: 'number', min: 0, max: 100, required: false };
const RADIUS_SPEC: FieldSpec = {
  key: 'radius',
  kind: 'number',
  min: 0,
  max: 1000,
  required: false,
};
const STYLE_SPEC: FieldSpec = {
  key: 'style',
  kind: 'select',
  options: ['solid', 'dashed', 'dotted', 'none'],
  required: false,
};
const COLOR_SPEC: FieldSpec = { key: 'color', kind: 'color', required: false };

export function BorderControl(props: {
  readonly value: JsonValue | undefined;
  readonly disabled: boolean;
  readonly onCommit: (value: JsonValue | undefined) => void;
  readonly onPatch?: (key: string, value: JsonValue | undefined) => void;
  readonly mixed?: boolean;
}): React.JSX.Element {
  const ctx = useDesigner();
  const m = ctx.messages.insp;
  const current: JsonObject =
    typeof props.value === 'object' && props.value !== null && !Array.isArray(props.value)
      ? props.value
      : {};
  const patch = (key: string, value: JsonValue | undefined): void => {
    if (props.onPatch !== undefined) {
      props.onPatch(key, value);
      return;
    }
    const next: JsonObject = {};
    for (const [name, existing] of Object.entries(current)) if (name !== key) next[name] = existing;
    if (value !== undefined) next[key] = value;
    props.onCommit(Object.keys(next).length === 0 ? undefined : next);
  };
  return (
    <div className="dsd-border">
      <div className="dsd-grid" data-cols="2">
        <Field
          spec={WIDTH_SPEC}
          label={m['borderWidth'] ?? 'Width'}
          unit="mm"
          value={current['width']}
          mixed={props.mixed === true}
          disabled={props.disabled}
          onCommit={(value) => {
            patch('width', value);
          }}
        />
        <Field
          spec={STYLE_SPEC}
          label={m['borderStyle'] ?? 'Style'}
          value={current['style']}
          mixed={props.mixed === true}
          disabled={props.disabled}
          onCommit={(value) => {
            patch('style', value);
          }}
        />
        <Field
          spec={COLOR_SPEC}
          label={m['borderColor'] ?? 'Color'}
          value={current['color']}
          mixed={props.mixed === true}
          disabled={props.disabled}
          onCommit={(value) => {
            patch('color', value);
          }}
        />
        <Field
          spec={RADIUS_SPEC}
          label={m['borderRadius'] ?? 'Radius'}
          unit="mm"
          value={current['radius']}
          mixed={props.mixed === true}
          disabled={props.disabled}
          onCommit={(value) => {
            patch('radius', value);
          }}
        />
      </div>
    </div>
  );
}

type TextAlign = 'start' | 'center' | 'end' | 'justify';

function isAlign(value: string): value is TextAlign {
  return value === 'start' || value === 'center' || value === 'end' || value === 'justify';
}

export function TextAlignControl(props: {
  readonly value: JsonValue | undefined;
  readonly disabled: boolean;
  readonly onCommit: (value: JsonValue | undefined) => void;
}): React.JSX.Element {
  const ctx = useDesigner();
  const m = ctx.messages.insp;
  const current = typeof props.value === 'string' ? props.value : '';
  return (
    <div className="dsd-field" data-kind="align">
      <span className="dsd-field-label">{m['textAlign']}</span>
      <Segmented<TextAlign>
        label={m['textAlign'] ?? 'Text alignment'}
        value={isAlign(current) ? current : 'start'}
        none={!isAlign(current)}
        iconOnly
        disabled={props.disabled}
        options={[
          { value: 'start', label: m['alignStart'] ?? 'Start', icon: 'alignStart' },
          { value: 'center', label: m['alignCenter'] ?? 'Center', icon: 'alignCenter' },
          { value: 'end', label: m['alignEnd'] ?? 'End', icon: 'alignEnd' },
          { value: 'justify', label: m['alignJustify'] ?? 'Justify', icon: 'alignJustify' },
        ]}
        onChange={(next) => {
          props.onCommit(next === current ? undefined : next);
        }}
      />
    </div>
  );
}
