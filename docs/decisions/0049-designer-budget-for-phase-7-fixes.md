# 0049 Designer budget for the phase 7 correctness fixes

## Status

Proposed and applied during phase 7 on delegated authority. It needs the owner's confirmation, like ADRs 0036 to 0042 before it. If the owner declines, revert this decision together with the QR capacity commit that needs it.

## Context

The designer entry bundles `core` and `render` through the shared renderer, so correctness work in those modules grows it. After ADR 0042 the budgets were 384,000 bytes minified and 120,000 bytes gzip. Phase 7 flaw fixes (text style inheritance, the current item and alias paths, locale checks, PDF furniture geometry) brought the entry to 119,980 bytes gzip, leaving 20 bytes of headroom. Extending the QR encoder from versions 1 to 10 at one error correction level to versions 1 to 40 at four levels needs the standard block tables (two 4 by 40 tables) and costs 473 bytes gzip (887 minified), which fails the package check at 120,453 gzip.

The extension is needed for correctness: a value over 213 bytes drew no code at all, and the standard capacity is 2,331 bytes at level M. It is verified against an independent scanner and an independent encoder for all 160 version and level combinations.

## Decision

Raise the designer entry budgets from 384,000 to 385,000 bytes minified (+1,000) and from 120,000 to 121,000 bytes gzip (+1,000). The other entry budgets are unchanged. The result leaves about 550 bytes of gzip headroom.

## Consequences

- Further designer growth, including any icon set, needs its own decision. The next planned feature that touches the designer bundle (icons) must state its measured size before it merges.
- The tables are the smallest the standard allows without a runtime dependency. A third party encoder would also add its tables and a new runtime dependency, which ADR 0008 allows only after review.
