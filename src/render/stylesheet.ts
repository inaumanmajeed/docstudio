export interface StyleSheet {
  className(declarations: string): string;
  css(): string;
}

export function createStyleSheet(prefix = 'ds-c'): StyleSheet {
  const classes = new Map<string, string>();
  return {
    className(declarations): string {
      const existing = classes.get(declarations);
      if (existing !== undefined) return existing;
      const name = `${prefix}${classes.size.toString(36)}`;
      classes.set(declarations, name);
      return name;
    },
    css(): string {
      let text = '';
      for (const [declarations, name] of classes) text += `.${name}{${declarations}}`;
      return text;
    },
  };
}
