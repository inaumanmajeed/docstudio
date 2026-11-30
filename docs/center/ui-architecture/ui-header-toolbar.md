# Application header and editor toolbar

Two bars sit above the editor. The dark bar belongs to the host application and the light bar belongs to the designer.

## Application header (host bar)

The example host shows these controls. Another host can show different ones, because the header is not part of the designer package.

| Control                      | What it does                                                                                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Save to server**           | Saves the template to the host with the revision it loaded. If someone else saved in between, the host refuses the save and the status text says so               |
| **Download PDF**             | Asks the host to render the stored template with the current sample data and downloads the file. Save first, because the PDF is produced from the stored template |
| **Component authoring mode** | Reloads the host with `?mode=component` so the Library can publish a component. In that mode the link reads **Template mode**                                     |
| **Documentation**            | Opens this documentation center                                                                                                                                   |
| Status text                  | The last host message, such as `ready`, `saved revision 3` or `pdf ready, 22802 bytes`                                                                            |

## Editor toolbar

From left to right:

| Control                      | What it does                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------ |
| Tools panel toggle           | Shows or hides the left panel (Toolbox and Layers)                                               |
| Undo, Redo                   | Step back and forward through the edit history. Disabled when there is nothing to undo or redo   |
| Zoom out, zoom list, Zoom in | Change the zoom from 25% to 400%. The list also shows an exact value after Fit or wheel zoom     |
| Fit width                    | Sets the zoom so the page width fills the workspace                                              |
| Fit page                     | Sets the zoom so the whole page is visible                                                       |
| Screen, Print, PDF           | Choose how the page is previewed. See [Screen, Print and PDF views](article:guide-preview-modes) |
| Actions (optional)           | **View**, **Print** and **Submit**, only when the host asks for them. See below                  |
| Saved indicator              | **Saved** when the template matches the last save, **Unsaved** after an edit                     |
| Properties panel toggle      | Shows or hides the right panel                                                                   |

## Actions (optional)

The designer can show an action group before the Saved indicator. It is off unless the host passes `actions`, `onSubmit`, `onView` or `onPrint`.

| Action | What it does                                                                                                           |
| ------ | ---------------------------------------------------------------------------------------------------------------------- |
| View   | Opens a modal with the rendered document only (latest template and data). Render errors are listed. Esc or Close exits |
| Print  | Opens the browser print dialog for the document only. Nothing is sent to a server                                      |
| Submit | Calls the host's `onSubmit` with the template and the data. On success the indicator shows **Saved**                   |

While authoring a component only Submit is shown. See [Built-in actions](article:ex-actions).

Each button has a tooltip. The view buttons explain the view in the tooltip.

## Behavior on small screens

Below 900 pixels the panel toggles open drawers over the canvas, and the toolbar scrolls sideways if it does not fit. See [Responsive layout and panels](article:ui-responsive).

## Keyboard

All toolbar controls are reachable with Tab. Undo and redo also work with Ctrl or Cmd with Z, Shift Z or Y when the focus is not inside a text field.
