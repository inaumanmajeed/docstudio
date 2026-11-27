---
description: Execute or continue Phase 0 validation
argument-hint: '[gate id such as G1, or empty for all remaining gates]'
---

Use the phase-0-validation skill. Gates requested: $ARGUMENTS (empty means every gate without a recorded result in `docs/validation/phase-0-report.md`). Run the spikes, store artifacts, update the report and ADRs, and stop for acceptance after the final report. Nothing is merged into `main`.
