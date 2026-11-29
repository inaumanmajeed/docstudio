export function createStyleSheet(prefix = 'ds-c') {
    const classes = new Map();
    return {
        className(declarations) {
            const existing = classes.get(declarations);
            if (existing !== undefined)
                return existing;
            const name = `${prefix}${classes.size.toString(36)}`;
            classes.set(declarations, name);
            return name;
        },
        css() {
            let text = '';
            for (const [declarations, name] of classes)
                text += `.${name}{${declarations}}`;
            return text;
        },
    };
}
