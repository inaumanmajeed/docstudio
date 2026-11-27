# G8: designer build versus adopt

Time-boxed review (well under the three day limit). Evidence comes from repository metadata, registry data, and the projects' own source and documentation, all read on 2026-11-27. No code was run from either project; the conclusion rests on their documented data models and dependencies, not on hands-on prototypes.

## Options reviewed

|                  | pdfme                                                                                                                        | Puck                                                                                               |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| What it is       | PDF generation library with a template designer, viewer and generator                                                        | Visual editor for React: drag and drop with your own components                                    |
| License          | MIT                                                                                                                          | MIT                                                                                                |
| Maintenance      | Active: last push 2026-11-20, release 6.2.8 (2026-10-21), 5.1k stars                                                         | Active: last push 2026-11-25, release 0.24.2 (2026-11-23), 13.8k stars                             |
| Version maturity | 6.x                                                                                                                          | 0.x, pre-1.0 (package now `@puckeditor/core`; the earlier `@measured/puck` name stopped at 0.20.2) |
| Data model       | Template: `schemas` per page plus `basePdf`. Each schema has `type`, `position {x, y}`, `width`, `height`, optional `rotate` | Component tree: components with props, edited and rendered as React                                |
| Output path      | Generates PDF directly through its own PDF library (`@pdfme/pdf-lib`), not HTML                                              | Renders React components to the page                                                               |
| UI dependencies  | antd 6, react-moveable, react-selecto, @scena/react-guides, `@dnd-kit/core`, React as direct dependencies                    | React                                                                                              |

## Requirement matrix

| Requirement                                                    | pdfme                                                | Puck                                                                                             |
| -------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Generic document schema we control                             | No: its own field schema                             | No: React component tree                                                                         |
| Fixed-position canvas at paper size                            | Yes (core model)                                     | No                                                                                               |
| Flow layout with automatic pagination                          | Not part of the schema model                         | No paper or pagination concept                                                                   |
| Page regions (header, footer, background) as designed elements | Not observed in the template types reviewed          | No                                                                                               |
| Component registry and extensibility                           | Plugin-style schema types                            | Component config                                                                                 |
| Our template JSON and expression AST                           | Would need translation layers both ways              | Would need translation layers both ways                                                          |
| Framework-independent core, optional React                     | Designer pulls React and antd as direct dependencies | React-bound by design                                                                            |
| Canonical HTML renderer shared by preview and PDF              | Conflicts: PDF comes from a second renderer          | Compatible only through React rendering, which conflicts with the framework-independent pipeline |
| Version-pinned reusable composites                             | No                                                   | No (hosted versioning is a separate cloud product)                                               |
| Lightweight published package                                  | No (antd and others)                                 | No: React runtime coupling                                                                       |

## Supporting libraries

| Library                                            | License | Last published                        | Decision                                                                                                                          |
| -------------------------------------------------- | ------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `@dnd-kit/core` 6.3.1                              | MIT     | 2024-12-05                            | Adopt for insert and reorder drags. Used by pdfme's own UI. The repository is active (push 2026-10-31).                           |
| `@dnd-kit/react` 0.5.3                             | MIT     | active, 0.x                           | Reassess at the start of Phase 3; stay on the stable core until it reaches a stable release.                                      |
| react-moveable, react-selecto, @scena/react-guides | MIT     | 2023 (repository last pushed 2024-06) | Do not adopt. Unmaintained for over two years. Fixed-region move, resize, snap and guides are built with custom pointer handling. |

## Decision

Build the designer. Adopting either project would force architectural forks: a second PDF renderer (pdfme), or React-bound document semantics (Puck), plus heavy UI dependencies that contradict the lightweight, optional-React package. Neither provides pagination-aware flow layout, page regions, our schema or version-pinned composites.

Reuse ideas, not code: pdfme's absolute-position field model informs the fixed-region child frame (`x, y, w, h, rotate, z`), and Puck's component configuration informs the registry metadata. Record: ADR 0005.

## Residual risk

The review did not include right-to-left behaviour of either project or hands-on prototypes. If Phase 3 estimates for the fixed-region editor prove too high, a small spike with a maintained manipulation library can be reconsidered at that time, subject to the maintenance bar above.
