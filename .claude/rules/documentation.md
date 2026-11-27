# Documentation rules

- The code base contains no comments. This applies to source, scripts, workflows, configuration and Markdown HTML comments. Rationale lives in documents and ADRs.
- Documentation describes what exists. No aspirational claims presented as fact. Mark planned work as planned.
- No em dash characters anywhere. Use a colon, comma, semicolon, parentheses or a hyphen.
- No references to authorship tooling, assistants or generated content in any repository text, commit message, pull request or issue. Write as standard engineering documentation.
- Material architecture decisions are recorded as ADRs in `docs/decisions/` named `NNNN-short-title.md` with Context, Decision, Consequences, and Status. Do not write ADRs for routine choices.
- Public API behaviour, errors and limits are documented in `docs/`, never as code comments. The code base contains no comments.
- Keep documents short and specific. Link to evidence (reports, artifacts) instead of pasting it.
- When behaviour changes, update the affected documents in the same change.
- Use sentence case headings and fenced code blocks with a language tag.
