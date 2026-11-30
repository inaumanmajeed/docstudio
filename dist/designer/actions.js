function optionOf(actions, name) {
    const option = actions?.[name];
    if (option === false)
        return { visible: false, label: undefined };
    if (typeof option === 'object')
        return { visible: true, label: option.label };
    return { visible: true, label: undefined };
}
export function resolveActions(handlers, componentMode) {
    const requested = handlers.actions !== undefined ||
        handlers.onView !== undefined ||
        handlers.onPrint !== undefined ||
        handlers.onSubmit !== undefined;
    if (!requested)
        return [];
    const result = [];
    const view = optionOf(handlers.actions, 'view');
    const print = optionOf(handlers.actions, 'print');
    const submit = optionOf(handlers.actions, 'submit');
    if (!componentMode && view.visible)
        result.push({ name: 'view', label: view.label });
    if (!componentMode && print.visible)
        result.push({ name: 'print', label: print.label });
    if (handlers.onSubmit !== undefined && submit.visible) {
        result.push({ name: 'submit', label: submit.label });
    }
    return result;
}
