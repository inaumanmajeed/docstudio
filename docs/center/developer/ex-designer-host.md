# Designer, library and host

## Embed the designer

```tsx file=designer-embed

```

## Headless editor

The editor works without React. Every change is a command that is validated before it is applied, and undo restores the previous state exactly.

```ts file=headless-editor

```

## Component library

Plan a publish, then execute it. Versions are immutable and the first publish with a minor bump is 1.0.0.

```ts file=library

```

## Host with storage and an authorizer

The handler checks your `authorize` function before every `/api` route. `createMemoryStorage` keeps data in the process. Use `createFileStorage` for files on disk or implement the three storage ports for a database.

```ts file=host-storage

```
