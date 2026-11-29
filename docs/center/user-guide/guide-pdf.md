# Download a PDF

## In the example host

:::steps

1. Press **Save to server** so the stored template is current.
2. Press **Download PDF**.
3. The status text reads `pdf ready, <n> bytes` and the browser downloads `main.pdf`.
   :::

The server renders the stored template with the current sample data in Chromium and returns the PDF. The page size, margins, header and footer, page numbers and fonts all come from the template.

## If it fails

| Status text       | Likely cause                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| `pdf failed`      | The server could not render. Check that Chromium is installed on the server and the template is valid |
| Nothing downloads | The browser blocked the download. Allow downloads for the page                                        |

## What affects the output

- **Sample data**: the PDF uses the same data as the preview.
- **Fonts**: the server embeds the fonts it has. A font that is not available falls back to a default.
- **Images**: the server resolves `asset:` references from its asset store and fetches https images only from public addresses.
- **Time**: a job has a time limit of 60 seconds by default and the server queues jobs.

## Your own application

Use the PDF client and the PDF service, see [PDF client](article:ref-pdf) and [PDF service](article:ref-server).
