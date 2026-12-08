# Rendering, RTL, PDF and printing

## HTML for each target

```ts file=render-html

```

## Right-to-left

```ts file=rtl

```

## Browser printing

Render the `print` target, load it into a sandboxed frame and call `print`.

```ts file=browser-print

```

## Icons

Register an icon by name, then use it from a template with an `icon` node. The package ships no icons; this example registers two small ones and uses each in an unrelated document (an invoice's paid mark, a lab report's abnormal flag).

```ts file=icon-registry

```

## Page regions

Different header or footer content on the first page, the last page, or odd and even pages. The renderer resolves every matching region for the `pdf` target into a separate furniture layout.

```ts file=page-regions

```

## PDF service

Needs Playwright and Chromium on the machine that runs it. Keep one service per process and close it on shutdown.

```ts file=pdf-service

```

## PDF client

Request a PDF from a browser or any environment with a `fetch` function. The client validates the request, applies a timeout and reads the page count from the response header.

```ts file=pdf-client

```
