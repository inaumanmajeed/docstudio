# Installation and requirements

:::warning
DocStudio is not published to npm yet. The commands below describe the package as it is built from this repository. The install command applies after a release is authorized.
:::

## Install

```bash
npm install docstudio
```

DocStudio is one package. The designer, the PDF service and the other modules are subpath exports of it, so you install once and import what you need:

```ts
import { compile } from 'docstudio/core';
import { render } from 'docstudio/render';
import { Designer } from 'docstudio/designer';
import { createPdfClient } from 'docstudio/pdf';
import { createPdfService } from 'docstudio/server';
```

## Requirements

| Requirement         | Version                       | Needed for                                                                                               |
| ------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| Node.js             | 20.19.0 or later              | Everything that runs in Node (core, render, server) and tooling                                          |
| Module system       | ESM only                      | All imports. There is no CommonJS build                                                                  |
| React and React DOM | 18 or later                   | Only `docstudio/designer`. Optional peer dependency                                                      |
| `@dnd-kit/core`     | 6.3.1 or later, below 7       | Only `docstudio/designer`. Optional peer dependency                                                      |
| Playwright          | 1.50 or later                 | Only `docstudio/server` PDF output. Optional peer dependency                                             |
| Chromium            | A version Playwright supports | Only the PDF service. Installed separately by Playwright, never bundled                                  |
| `@cantoo/pdf-lib`   | 2.11.1                        | Only `docstudio/server` PDF output for documents with page conditional regions. Optional peer dependency |

The package has **one runtime dependency**, `@cfworker/json-schema` (pinned, with no transitive dependencies), which npm installs for you. It validates templates without generating code. Core, render and the PDF client need nothing else.

## What is not installed for you

React, React DOM, dnd-kit, Playwright and `@cantoo/pdf-lib` are optional peers. A project that only uses core installs none of them. The package has no install scripts.

## Browsers

The designer needs a modern browser. It is developed and tested in Chromium. It uses features such as `ResizeObserver`, `iframe srcdoc`, CSS container queries and pointer events, which current evergreen browsers support.

## Build from this repository

```bash
pnpm install --frozen-lockfile
pnpm run build
pnpm run host
```

`pnpm run host` starts the example host (see [Host integration overview](article:dev-host-overview)) which serves the designer and this documentation.
