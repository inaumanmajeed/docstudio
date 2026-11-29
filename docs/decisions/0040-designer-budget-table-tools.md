# 0040 Designer budget for table tools

## Status

Accepted by the owner in the working session of 2026-11-29, together with ADR 0041.

## Context

The table tools (templates, quick size, fixed rows, cell, row and header formatting) added about 17,000 bytes minified and 4,400 bytes gzip to the designer entry, above the budgets of ADR 0036 and 0037.

## Decision

Raise the designer entry budgets from 311,296 to 335,872 bytes minified (+24,576) and from 99,840 to 106,496 bytes gzip (+6,656). The change is a separate commit so it can be dropped.

## Consequences

The package check enforces the new values. Further growth needs a new decision.
