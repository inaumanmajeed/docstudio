import { useId, useState, type JSX, type ReactNode } from 'react';
import { Icon, type IconName } from './icons.js';

export function IconButton(props: {
  readonly icon: IconName;
  readonly label: string;
  readonly onClick?: () => void;
  readonly disabled?: boolean;
  readonly pressed?: boolean;
  readonly tone?: 'default' | 'danger';
  readonly tip?: string;
}): JSX.Element {
  return (
    <button
      type="button"
      className="dsd-ibtn"
      aria-label={props.label}
      data-tip={props.tip ?? props.label}
      data-tone={props.tone}
      aria-pressed={props.pressed}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      <Icon name={props.icon} />
    </button>
  );
}

export interface SegmentOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly icon?: IconName;
}

export function Segmented<T extends string>(props: {
  readonly label: string;
  readonly value: T;
  readonly options: readonly SegmentOption<T>[];
  readonly onChange: (value: T) => void;
}): JSX.Element {
  return (
    <div className="dsd-seg" role="radiogroup" aria-label={props.label}>
      {props.options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={props.value === option.value}
          className="dsd-seg-item"
          data-tip={option.label}
          onClick={() => {
            props.onChange(option.value);
          }}
        >
          {option.icon === undefined ? null : <Icon name={option.icon} size={14} />}
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Group(props: {
  readonly title: string;
  readonly children: ReactNode;
  readonly defaultOpen?: boolean;
  readonly count?: number;
}): JSX.Element {
  const [open, setOpen] = useState(props.defaultOpen ?? true);
  const id = useId();
  return (
    <section className="dsd-group" data-open={open}>
      <button
        type="button"
        className="dsd-group-head"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen((value) => !value);
        }}
      >
        <Icon name={open ? 'chevronDown' : 'chevronRight'} size={14} />
        <span>{props.title}</span>
        {props.count === undefined || props.count === 0 ? null : (
          <span className="dsd-count">{props.count}</span>
        )}
      </button>
      {open ? (
        <div id={id} className="dsd-group-body">
          {props.children}
        </div>
      ) : null}
    </section>
  );
}

export function EmptyState(props: {
  readonly icon: IconName;
  readonly title: string;
  readonly hint?: string;
}): JSX.Element {
  return (
    <div className="dsd-empty">
      <Icon name={props.icon} size={22} />
      <strong>{props.title}</strong>
      {props.hint === undefined ? null : <span>{props.hint}</span>}
    </div>
  );
}
