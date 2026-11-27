# 0010: Configuration cascade and lock semantics

Status: accepted

## Context

Hosts need standardization (branding, page setup, typography) without forbidding legitimate template customization. Templates are untrusted, and tokens are free-form strings that end up in style values, so the cascade is also a security boundary.

## Decision

- Precedence: engine defaults, application, theme, template, section, named style, node style, conditional styles in order.
- Only the application can set locks. A lock freezes the value at the end of the application tier; overrides at any lower layer are ignored with a `LOCKED_PROPERTY` warning at the overriding value's JSON Pointer, rather than failing the document.
- A lock pattern locks every path it is a prefix of, with `*` matching exactly one segment. Prefix semantics were chosen so that `page` or `tokens` locks a whole group with one entry, while exact patterns stay precise.
- Application-supplied named styles, themes and tokens are exempt from locks because they define the locked values. The theme a template selects is the application's token set, so it applies in the application tier; a template cannot define its own themes.
- Token values must pass the same patterns as literals before they reach a style. Literal values are re-validated at resolution time as well.
- Token, style and theme maps are null-prototype objects and lookups use own-property checks.
- Resolved styles are plain frozen data. Spacing is normalized to four values. Text inheritance is left to CSS and the section scope.
- The style resolver caches per node object and per named style, and reports a shared named style's diagnostics once.
- The effective configuration is hashed with the canonical JSON hash so compiled documents are reproducible.

## Consequences

- Warnings instead of errors let a template with a locked override still render with the host's values. Hosts that want to reject such templates can treat `LOCKED_PROPERTY` as fatal at publish time (M7 and Phase 5).
- Locks cannot protect values a template never sets through the cascade, such as node content; that is outside configuration.
- Because only the application sets locks, a template cannot weaken them, and a section cannot escape them.
- Lock path names are part of the public contract and are listed in `docs/reference/configuration.md`.
