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

## PDF service

Needs Playwright and Chromium on the machine that runs it. Keep one service per process and close it on shutdown.

```ts file=pdf-service

```

## PDF client

Request a PDF from a browser or any environment with a `fetch` function. The client validates the request, applies a timeout and reads the page count from the response header.

```ts file=pdf-client

```
