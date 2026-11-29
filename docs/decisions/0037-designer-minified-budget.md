# 0037 Designer minified budget

## Status

Accepted by the owner in the working session of 2026-11-29.

## Context

After ADR 0036 the designer entry had a few bytes of minified headroom left. The owner asked for header and footer authoring, clearer view modes and further editor fixes, which need new behavior in the designer entry.

## Decision

Raise only the minified budget of the designer entry from 307,200 to 311,296 bytes (+4,096). The gzip budget stays at 99,840 bytes.

## Consequences

The package check enforces the new value. Further growth needs a new decision.
