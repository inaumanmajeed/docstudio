import { useEffect, useId, useMemo, useState, type KeyboardEvent } from 'react';
import { filterChoices, pathChoices, type NodeScope } from './data-context.js';

export interface PathPickerProps {
  readonly label: string;
  readonly value: string;
  readonly scope: NodeScope;
  readonly disabled: boolean;
  readonly onCommit: (path: string) => void;
}

export function PathPicker(props: PathPickerProps): React.JSX.Element {
  const { value, scope } = props;
  const listId = useId();
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  useEffect(() => {
    setQuery(value);
  }, [value]);
  const all = useMemo(() => pathChoices(scope), [scope]);
  const shown = useMemo(() => filterChoices(all, query, 20), [all, query]);

  const commit = (path: string): void => {
    setOpen(false);
    if (path !== value && path.trim() !== '') props.onCommit(path.trim());
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActive((current) => Math.min(current + 1, Math.max(shown.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => Math.max(current - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const chosen = open ? shown[active] : undefined;
      commit(chosen === undefined ? query : chosen.path);
    } else if (event.key === 'Escape') {
      setOpen(false);
      setQuery(value);
    }
  };

  return (
    <div className="dsd-path">
      <input
        type="text"
        role="combobox"
        aria-label={props.label}
        aria-expanded={open && shown.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          open && shown[active] !== undefined ? `${listId}-${String(active)}` : undefined
        }
        value={query}
        disabled={props.disabled}
        spellCheck={false}
        dir="ltr"
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => {
          setOpen(true);
        }}
        onBlur={() => {
          commit(query);
        }}
        onKeyDown={onKeyDown}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={props.label}
        className="dsd-options"
        hidden={!open || shown.length === 0}
      >
        {shown.map((choice, position) => (
          <li
            key={choice.path}
            id={`${listId}-${String(position)}`}
            role="option"
            aria-selected={position === active}
            data-group={choice.group}
            onMouseDown={(event) => {
              event.preventDefault();
              commit(choice.path);
            }}
          >
            <code>{choice.path}</code> <span>{choice.type}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
