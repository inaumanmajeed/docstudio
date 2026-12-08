# Expressions, conditions, repeaters and tables

## Expressions

Parse once, evaluate many times. Aggregates take a per item expression in `of`.

```ts file=expressions

```

## Conditional rendering

`when` removes a node when its expression is false and `styleWhen` applies a style when a rule is true.

```ts file=conditional

```

## Repeating groups

```ts file=repeater

```

## Tables

Columns, calculated cells, a footer total and an empty state message.

```ts file=table

```

## Field lists

A fixed set of label and value pairs laid out as a grid, with one field spanning two columns and a formatted value.

```ts file=field-list

```

## Images bound to data

An image's `src` can be a fixed asset reference or, as here, an expression that resolves to a different one per document, such as a per-tenant logo.

```ts file=image-binding

```
