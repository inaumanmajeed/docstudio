# 0036 Designer gzip budget

## Status

Accepted by the owner in the working session of 2026-11-28.

## Context

The designer entry had a recorded budget of 307,200 bytes minified and 98,304 bytes gzip. The interface redesign (tokens, icons, rulers, guides, accordions), drag feedback and the responsive layout work added real behavior and styling. The minified size was brought back under budget by shortening the stylesheet and removing unused code. The gzip size could not be reduced further without removing responsive behavior.

## Decision

Raise only the gzip budget of the designer entry from 98,304 to 99,840 bytes (+1,536). The minified budget stays at 307,200 bytes. No other budget changes.

## Consequences

The package check enforces the new value. Further growth of the designer entry needs a new decision. The additions are limited to layout, drawers, panel sizing and the fit model.
