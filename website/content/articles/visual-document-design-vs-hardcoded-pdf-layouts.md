---
title: Visual document design vs hardcoded PDF layouts
description: Compare designing document templates visually with hardcoding layouts in code: who changes what, how previews stay accurate, testing, and when each approach fits.
updated: 2026-12-03
category: Comparison
feature: /features/visual-designer
---

There are two common ways to build a document generator. One describes the page in code: coordinates, widths and drawing calls. The other describes it as data and edits it visually. Neither is always better. This article compares them on the questions that matter in practice.

## What changes, and who changes it

In a code layout, a wider column, a new logo position or a reworded heading is a code change, reviewed and deployed by a developer. In a template approach the layout is data that a person can edit in a designer, and developers own only the data going in. The more often layouts change, and the less technical the people who want the change, the more the template approach pays off.

If a layout is written once and never touched, the code approach has less machinery.

## Preview accuracy

A code layout is previewed by running it. DocStudio's designer renders its canvas with the same renderer that produces the output, so the preview and the print share code. That removes one class of "it looked different" bugs. Differences that remain come from the output engine: the canvas shows one continuous page, and fonts come from the viewer's machine, so check page breaks in the Print view or a PDF.

## Testing

Code layouts are tested like code, often by comparing generated files. Templates are tested like data: validate them, render them with fixed data and compare the HTML. A template is JSON, so a diff in review shows exactly what moved. With DocStudio you can validate in CI with `validateTemplateStructure`, and a render never throws for template problems, it returns diagnostics.

## Flexibility

Code is unlimited. A template is limited to what the schema and the renderer support: stacks, rows, grids, fixed regions, tables, repeaters, images, shapes, QR codes and barcodes. If you need a drawing the node set cannot express, a template is the wrong tool for that part. In exchange you get a closed, validated format with resource limits, which matters when templates are untrusted input.

## Safety

A layout in code is trusted code. A template that non-developers edit is input. DocStudio treats templates and data as untrusted: no code evaluation, escaped text, whitelisted styles and bounded size, so the person editing a template cannot run code in your system.

## A decision table

| Situation                                         | Leaning                  |
| ------------------------------------------------- | ------------------------ |
| One fixed document that rarely changes            | Code                     |
| Many document types or many variants per customer | Template                 |
| Non-developers adjust layout                      | Template with a designer |
| You need a pixel-exact bespoke drawing            | Code for that part       |
| Layout changes must be reviewable as data         | Template                 |
| You must store and version layouts                | Template                 |

## Mixing them

They are not exclusive. Generate the template with code when it depends on configuration, edit it visually when people need to, and keep the data pipeline the same. In DocStudio a template is a plain object, so building one in TypeScript and opening it in the designer are the same thing.

## Where to go next

- [Visual designer](/features/visual-designer)
- [Building reusable templates in TypeScript](/articles/building-reusable-document-templates-in-typescript)
- [Examples](/examples)
