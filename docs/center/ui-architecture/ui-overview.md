# Designer architecture overview

The DocStudio designer is a single screen with a fixed set of regions. This page maps every region. Click a number in the picture, or a name in the list under it, to open the article for that region.

::ui-map

## The regions at a glance

| Region                        | What it is for                                                                                               | Article                                                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Application header            | Host actions: Save to server, Download PDF, Documentation and the host status text                           | [Header and toolbar](article:ui-header-toolbar)                                                                                          |
| Editor toolbar                | Panel toggles, undo and redo, zoom, Fit width, Fit page, the Screen, Print and PDF views and the saved state | [Header and toolbar](article:ui-header-toolbar)                                                                                          |
| Toolbox                       | The list of components you can insert, grouped as Content, Layout and Data                                   | [Toolbox](article:ui-toolbox)                                                                                                            |
| Layers                        | The document tree with the Header, Body and Footer regions                                                   | [Layers](article:ui-layers)                                                                                                              |
| Rulers                        | Millimetre rulers along the top and left of the canvas                                                       | [Rulers](article:ui-rulers)                                                                                                              |
| Canvas                        | The workspace that shows the document page and the selection overlay                                         | [Canvas](article:ui-canvas)                                                                                                              |
| Inspector                     | Page settings or the settings of the selected element                                                        | [Inspector](article:ui-inspector)                                                                                                        |
| Data, Library, JSON, Problems | The other tabs of the right panel                                                                            | [Data](article:ui-data-panel), [Library](article:ui-library-panel), [JSON](article:ui-json-panel), [Problems](article:ui-problems-panel) |

## How the regions work together

Everything in the designer edits one document, the template. The regions are different views of it.

- **Layers and canvas show the same elements.** Selecting a layer selects the element on the canvas and selecting on the canvas highlights the layer. The inspector always shows the current selection.
- **The inspector, the JSON tab and the canvas all edit the same template.** An edit in one is visible in the others at once, and every edit is one undoable step.
- **The Data tab does not edit the template.** It edits the sample data that the canvas uses to show a realistic preview.
- **The Problems tab and the badges in Layers show the same diagnostics.** They come from validation of the template and from comparing bindings with the sample data.
- **The toolbar controls how you look at the document.** Zoom, fit and the Screen, Print and PDF views change the preview and never change the template.

## What is stored, and what is not

| Stored in the template                         | Not stored in the template                   |
| ---------------------------------------------- | -------------------------------------------- |
| Elements, their settings, styles and positions | Zoom, fit mode and the selected view         |
| Page settings and header and footer content    | Panel sizes and which panels are open        |
| Imports of reusable components                 | Sample data (it is held by the host)         |
|                                                | Layer visibility toggled with the eye button |

:::note
The designer does not save anything by itself. The host application decides where templates are stored. In the example host, the **Save to server** button writes the template. See [Save, preview and export](article:guide-save-export).
:::
