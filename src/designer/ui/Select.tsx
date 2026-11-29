import { useEffect, useId, useLayoutEffect, useRef, useState, type JSX } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './icons.js';

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly group?: string;
}

export interface SelectProps {
  readonly label: string;
  readonly value: string;
  readonly options: readonly SelectOption[];
  readonly onChange: (value: string) => void;
  readonly disabled?: boolean;
  readonly placeholder?: string;
  readonly emptyLabel?: string;
  readonly allowEmpty?: boolean;
  readonly invalid?: boolean;
  readonly id?: string;
  readonly className?: string;
  readonly title?: string;
}

interface Placement {
  readonly left: number;
  readonly width: number;
  readonly top?: number;
  readonly bottom?: number;
  readonly maxHeight: number;
}

const GAP = 4;
const MAX_LIST = 280;

function place(rect: DOMRect, root: DOMRect): Placement {
  const below = window.innerHeight - rect.bottom - 8;
  const above = rect.top - 8;
  const up = below < 160 && above > below;
  const maxHeight = Math.max(96, Math.min(MAX_LIST, up ? above : below));
  const base = { left: rect.left - root.left, width: rect.width };
  return up
    ? { ...base, bottom: root.bottom - rect.top + GAP, maxHeight }
    : { ...base, top: rect.bottom - root.top + GAP, maxHeight };
}

export function Select(props: SelectProps): JSX.Element {
  const generated = useId();
  const listId = `${generated}-list`;
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [placement, setPlacement] = useState<Placement | undefined>(undefined);
  const typed = useRef({ text: '', at: 0 });
  const rows: readonly SelectOption[] =
    props.allowEmpty === true
      ? [
          {
            value: '',
            label:
              props.emptyLabel ??
              (props.placeholder === undefined || props.placeholder === ''
                ? 'Default'
                : `Default (${props.placeholder})`),
          },
          ...props.options,
        ]
      : props.options;
  const selected = rows.find((row) => row.value === props.value);
  const shown =
    selected !== undefined && !(props.value === '' && props.allowEmpty === true)
      ? selected.label
      : undefined;
  const root = (): HTMLElement =>
    trigger.current?.closest<HTMLElement>('.dsd-root') ?? document.body;

  const show = (): void => {
    if (props.disabled === true) return;
    const index = rows.findIndex((row) => row.value === props.value);
    setActive(index < 0 ? 0 : index);
    setOpen(true);
  };
  const choose = (index: number): void => {
    const row = rows[index];
    setOpen(false);
    trigger.current?.focus();
    if (row !== undefined && row.value !== props.value) props.onChange(row.value);
  };

  useLayoutEffect(() => {
    if (!open || trigger.current === null) return;
    setPlacement(place(trigger.current.getBoundingClientRect(), root().getBoundingClientRect()));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const reposition = (event: Event): void => {
      if (event.target instanceof Node && list.current?.contains(event.target) === true) return;
      const element = trigger.current;
      if (element === null) return;
      const rect = element.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setOpen(false);
        return;
      }
      setPlacement(place(rect, root().getBoundingClientRect()));
    };
    const away = (event: PointerEvent): void => {
      if (event.target instanceof Node) {
        if (list.current?.contains(event.target) === true) return;
        if (trigger.current?.contains(event.target) === true) return;
      }
      setOpen(false);
    };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('resize', reposition);
    document.addEventListener('scroll', reposition, true);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('resize', reposition);
      document.removeEventListener('scroll', reposition, true);
    };
  }, [open]);

  useEffect(() => {
    const container = list.current;
    const option = container?.querySelector<HTMLElement>(`[data-index="${String(active)}"]`);
    if (!open || container === null) return;
    if (option === null || option === undefined) return;
    if (option.offsetTop < container.scrollTop) container.scrollTop = option.offsetTop - 4;
    else if (
      option.offsetTop + option.offsetHeight >
      container.scrollTop + container.clientHeight
    ) {
      container.scrollTop = option.offsetTop + option.offsetHeight - container.clientHeight + 4;
    }
  }, [open, active, placement]);

  const move = (delta: number): void => {
    setActive((current) => Math.min(rows.length - 1, Math.max(0, current + delta)));
  };

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (props.disabled === true) return;
    const { key } = event;
    if (key === 'Tab') {
      setOpen(false);
      return;
    }
    if (key === 'Escape') {
      if (open) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }
      return;
    }
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      if (!open) show();
      else move(key === 'ArrowDown' ? 1 : -1);
      return;
    }
    if (key === 'Home' || key === 'End') {
      if (!open) return;
      event.preventDefault();
      setActive(key === 'Home' ? 0 : rows.length - 1);
      return;
    }
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      event.stopPropagation();
      if (open) choose(active);
      else show();
      return;
    }
    if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      const memory = typed.current;
      memory.text = now - memory.at > 700 ? key.toLowerCase() : memory.text + key.toLowerCase();
      memory.at = now;
      const from = open ? active : rows.findIndex((row) => row.value === props.value);
      const ordered = [...rows.slice(from + 1), ...rows.slice(0, from + 1)];
      const found = ordered.find((row) => row.label.toLowerCase().startsWith(memory.text));
      if (found !== undefined) {
        const index = rows.indexOf(found);
        if (open) setActive(index);
        else if (found.value !== props.value) props.onChange(found.value);
      }
    }
  };

  let lastGroup: string | undefined;
  return (
    <>
      <button
        ref={trigger}
        type="button"
        id={props.id}
        role="combobox"
        className={`dsd-select${props.className === undefined ? '' : ` ${props.className}`}`}
        aria-label={props.label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${String(active)}` : undefined}
        aria-invalid={props.invalid === true ? true : undefined}
        data-placeholder={shown === undefined ? 'true' : undefined}
        data-value={props.value}
        disabled={props.disabled}
        title={props.title}
        onClick={() => {
          if (open) setOpen(false);
          else show();
        }}
        onKeyDown={onKeyDown}
      >
        <span className="dsd-select-value">{shown ?? props.placeholder ?? ''}</span>
        <Icon name="chevronDown" size={14} />
      </button>
      {open && placement !== undefined
        ? createPortal(
            <div
              ref={list}
              id={listId}
              role="listbox"
              aria-label={props.label}
              className="dsd-select-list"
              style={{
                left: placement.left,
                minWidth: placement.width,
                maxHeight: placement.maxHeight,
                ...(placement.top === undefined ? {} : { top: placement.top }),
                ...(placement.bottom === undefined ? {} : { bottom: placement.bottom }),
              }}
            >
              {rows.map((row, index) => {
                const header = row.group !== undefined && row.group !== lastGroup;
                lastGroup = row.group;
                return (
                  <div key={`${row.group ?? ''}:${row.value}:${String(index)}`} role="presentation">
                    {header ? <div className="dsd-select-group">{row.group}</div> : null}
                    <div
                      id={`${listId}-${String(index)}`}
                      role="option"
                      aria-selected={row.value === props.value}
                      data-index={index}
                      data-value={row.value}
                      data-active={index === active ? 'true' : undefined}
                      className="dsd-select-option"
                      onPointerDown={(event) => {
                        event.preventDefault();
                      }}
                      onPointerEnter={() => {
                        setActive(index);
                      }}
                      onClick={() => {
                        choose(index);
                      }}
                    >
                      <span>{row.label}</span>
                      {row.value === props.value ? <Icon name="check" size={14} /> : null}
                    </div>
                  </div>
                );
              })}
            </div>,
            root(),
          )
        : null}
    </>
  );
}
