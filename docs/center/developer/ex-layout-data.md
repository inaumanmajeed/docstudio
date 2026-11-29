# Layout, binding and validation

## Layout components

A stack that contains a row, a grid, a fixed region and a right-to-left section.

```ts file=layout

```

## Arbitrary JSON and binding

Data is any JSON. A binder turns an expression into text under a missing-data policy. A path can have a fallback that is used only when the value is missing.

```ts file=binding

```

## Optional schema validation

Validate the template, infer a schema from sample data and check the bindings against it. The check is advisory and returns warnings.

```ts file=schema-validation

```

## Custom configuration

Pass application configuration with the `config` option and resource limits with `normalizeLimits`.

```ts file=configuration

```
