# 0041 Designer budget for the inspector redesign

## Status

Accepted by the owner in the working session of 2026-11-29.

## Context

After ADR 0040 the designer entry budgets were 335,872 bytes minified and 106,496 bytes gzip. The inspector redesign (context aware sections, compact controls, spacing, border and alignment controls), the themed drop-down list that replaces every native select, switches and toggle buttons, the multi-selection inspector with alignment and the shared panel styling brought the entry to 363,025 bytes minified and 114,298 bytes gzip. The owner asked for the budget to be raised rather than for features to be cut.

## Decision

Raise the designer entry budgets from 335,872 to 368,640 bytes minified (+32,768) and from 106,496 to 116,736 bytes gzip (+10,240). The other entry budgets are unchanged.

## Consequences

The package check enforces the new values with about 1.5 percent of headroom. Further growth needs a new decision.
