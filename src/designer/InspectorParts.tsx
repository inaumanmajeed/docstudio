import { useState } from 'react';
import type { JsonValue } from '../core/index.js';
import { isJsonObject } from './model.js';
import { Group } from './ui/primitives.js';

export function valueAt(
  root: JsonValue | undefined,
  path: readonly string[],
): JsonValue | undefined {
  let current: JsonValue | undefined = root;
  for (const key of path) {
    if (!isJsonObject(current) || !Object.hasOwn(current, key)) return undefined;
    current = current[key];
  }
  return current;
}

export interface PanelProps {
  readonly open: (key: string) => boolean;
  readonly toggle: (key: string) => void;
}

export function Section(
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

export function useSections(): PanelProps {
  const [intent, setIntent] = useState<ReadonlyMap<string, boolean>>(new Map());
  const rendered: string[] = [];
  const isOpen = (key: string): boolean => intent.get(key) ?? rendered[0] === key;
  return {
    open: (key) => {
      if (!rendered.includes(key)) rendered.push(key);
      return isOpen(key);
    },
    toggle: (key) => {
      const next = !isOpen(key);
      setIntent((previous) => new Map(previous).set(key, next));
    },
  };
}

export function Header(props: {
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
