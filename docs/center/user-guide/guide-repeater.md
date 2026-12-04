# Repeater

## What it is

A repeater repeats its children for every item of a list.

## When to use it

Lists that are not tabular: a card per product, a paragraph per allergy, a block per visit. For rows and columns use a [table](article:guide-table-create).

## Build one

:::steps

1. Provide sample data with a list, for example `{ "allergies": [ { "name": "Pollen" }, { "name": "Latex" } ] }`.
2. Click **Repeater** in the toolbox.
3. In the **Data** section set **Source** to the data path `allergies`. A line shows how many rows the sample has.
4. Select the repeater and click **Text**. The text is inserted inside the repeater.
5. Bind the text to the path `name`. Inside a repeater paths start at the current item.
   :::

## The empty state

In Layers a repeater has an **Empty state** region. Elements there are shown when the list is empty. Drop a text on it, for example "No allergies recorded".

## Useful names inside

`$index` is the item position (from 0), `$count` is the number of items and `$parent` reaches the data outside the repeater. `$item` is the item itself: use it when the list holds plain values such as text or numbers, for example a list of tags. Set **Item name** on the repeater (for example `line`) to read the item from anywhere inside as `$as.line`, even from a nested repeater.

## Nest repeaters

A repeater inside a repeater reads a list of the outer item. `$parent` then climbs one level. Giving each repeater an **Item name** is clearer: with `order` on the outer one and `line` on the inner one, `$as.order.id` and `$as.line.sku` work at any depth and keep working if you add another repeater in between.

## Limits

- The preview shows the first 50 rows. The output includes every row.
- The number of rows is limited by the engine (see [Limits](article:ref-foundations)).
- A source that is not a list is a wrong-type problem and nothing is repeated.

To number items from 1, use a function call: `add` with `$index` and the fixed value 1.
