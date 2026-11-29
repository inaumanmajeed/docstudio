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
      title={props.tip ?? props.label}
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
  readonly tip?: string;
}

export function Segmented<T extends string>(props: {
  readonly label: string;
  readonly value: T;
  readonly options: readonly SegmentOption<T>[];
  readonly onChange: (value: T) => void;
  readonly iconOnly?: boolean;
  readonly none?: boolean;
  readonly disabled?: boolean;
}): JSX.Element {
  return (
    <div
      className="dsd-seg"
      role="radiogroup"
      aria-label={props.label}
      data-icons={props.iconOnly === true ? 'true' : undefined}
    >
      {props.options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={props.none !== true && props.value === option.value}
          className="dsd-seg-item"
          disabled={props.disabled}
          title={option.tip ?? option.label}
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
  readonly open?: boolean;
  readonly onToggle?: () => void;
}): JSX.Element {
  const [inner, setInner] = useState(props.defaultOpen ?? true);
  const open = props.open ?? inner;
  const id = useId();
  return (
    <div className="dsd-group" data-open={open} role="group" aria-label={props.title}>
      <button
        type="button"
        className="dsd-group-head"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          if (props.onToggle === undefined) setInner((value) => !value);
          else props.onToggle();
        }}
      >
        <Icon name={open ? 'chevronDown' : 'chevronRight'} size={14} />
        <span>{props.title}</span>
      </button>
      <div id={id} className="dsd-group-body" hidden={!open}>
        {props.children}
      </div>
    </div>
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

export function SwitchRow(props: {
  readonly label: string;
  readonly ariaLabel?: string;
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly onChange: (value: boolean) => void;
}): JSX.Element {
  const id = useId();
  return (
    <div className="dsd-field" data-inline="true">
      <label htmlFor={id}>{props.label}</label>
      <input
        id={id}
        className="dsd-switch"
        type="checkbox"
        role="switch"
        aria-label={props.ariaLabel ?? props.label}
        checked={props.checked}
        disabled={props.disabled}
        onChange={(event) => {
          props.onChange(event.target.checked);
        }}
      />
    </div>
  );
}

export function ToggleButton(props: {
  readonly label: string;
  readonly pressed: boolean;
  readonly disabled?: boolean;
  readonly style?: 'bold' | 'italic';
  readonly onClick: () => void;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <button
      type="button"
      className="dsd-btn dsd-toggle"
      aria-label={props.label}
      title={props.label}
      aria-pressed={props.pressed}
      data-style={props.style}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}
