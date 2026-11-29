import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useMemo, useState } from 'react';
import { filterChoices, pathChoices } from './data-context.js';
export function PathPicker(props) {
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
    const commit = (path) => {
        setOpen(false);
        if (path !== value && path.trim() !== '')
            props.onCommit(path.trim());
    };
    const onKeyDown = (event) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
            setActive((current) => Math.min(current + 1, Math.max(shown.length - 1, 0)));
        }
        else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((current) => Math.max(current - 1, 0));
        }
        else if (event.key === 'Enter') {
            event.preventDefault();
            const chosen = open ? shown[active] : undefined;
            commit(chosen === undefined ? query : chosen.path);
        }
        else if (event.key === 'Escape') {
            setOpen(false);
            setQuery(value);
        }
    };
    return (_jsxs("div", { className: "dsd-path", children: [_jsx("input", { type: "text", role: "combobox", "aria-label": props.label, "aria-expanded": open && shown.length > 0, "aria-controls": listId, "aria-autocomplete": "list", "aria-activedescendant": open && shown[active] !== undefined ? `${listId}-${String(active)}` : undefined, value: query, disabled: props.disabled, spellCheck: false, dir: "ltr", onChange: (event) => {
                    setQuery(event.target.value);
                    setOpen(true);
                    setActive(0);
                }, onFocus: () => {
                    setOpen(true);
                }, onBlur: () => {
                    commit(query);
                }, onKeyDown: onKeyDown }), _jsx("ul", { id: listId, role: "listbox", "aria-label": props.label, className: "dsd-options", hidden: !open || shown.length === 0, children: shown.map((choice, position) => (_jsxs("li", { id: `${listId}-${String(position)}`, role: "option", "aria-selected": position === active, "data-group": choice.group, onMouseDown: (event) => {
                        event.preventDefault();
                        commit(choice.path);
                    }, children: [_jsx("code", { children: choice.path }), " ", _jsx("span", { children: choice.type })] }, choice.path))) })] }));
}
