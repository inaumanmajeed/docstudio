# Registry, reusable components, formatters and migrations

## Component registry

A registry holds the component definitions the validator and compiler know. Register a custom type with a category and its child slots.

```ts file=registry

```

## Reusable components

A component store gives the compiler a pinned template for `name@version`. Props are read with `$props` and slots are filled by the instance.

```ts file=reusable

```

## Formatters

Add a custom formatter next to the built-in ones.

```ts file=formatters

```

## Migrations

Register a migration between two schema versions. `migrate` applies the chain and reports what it applied.

```ts file=migrations

```
