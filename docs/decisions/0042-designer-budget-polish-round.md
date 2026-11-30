# 0042 Designer budget for the UI polish round and the built-in actions

## Status

Approved by the owner on 2026-11-30 at 384,000 bytes minified and 120,000 bytes gzip, including the amendment of the earlier local value of 393,216 and 122,880.

## Context

After ADR 0041 the designer entry budgets were 368,640 bytes minified and 116,736 bytes gzip. The accordion panels, the themed tooltip layer, the bind popover on the canvas label, the theme drop-down, the range slider and the library panel redesign brought the entry to 371,775 bytes minified and 116,769 bytes gzip, which failed the package check. The owner chose to raise the budget rather than cut the features. The built-in View, Print and Submit actions then brought the entry to 378,131 bytes minified and 118,594 bytes gzip.

## Decision

Raise the designer entry budgets from 368,640 to 384,000 bytes minified (+15,360) and from 116,736 to 120,000 bytes gzip (+3,264). The other entry budgets are unchanged. The pdf entry (6,829 bytes minified, budget 8,192) and the root entry (142,918, budget 163,840) stay inside their recorded budgets.

## Consequences

The package check enforces the new values with about 1.5 percent of headroom on minified size. Further growth needs a new decision. The local commit `ab2e00a` still records 393,216 and 122,880 in its message and file; the working tree lowers them to the approved figures.
