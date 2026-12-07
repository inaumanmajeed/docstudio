# Header and footer

The header repeats at the top of every page, the footer at the bottom. They are part of the page, not of the body.

## Add content

:::steps

1. In the **Layers** panel click the **Header** or **Footer** label. It is highlighted.
2. Click a tool in the toolbox, for example **Text**. The element is created in that region, and the region is created if it did not exist.
3. Edit the element as usual.
   :::

You can also drag a tool onto the **Header** or **Footer** label, or drag an existing layer onto it.

## Set the height

With nothing selected, open **Page regions** in the inspector and set **header height** or **footer height** in millimetres. The default is 20 mm. The body area shrinks by that height.

## Page numbers

Add a **Pg number** (page number) to the footer with a format such as `Page {n} of {total}`.

## How it appears

| View   | Header and footer                               |
| ------ | ----------------------------------------------- |
| Screen | Drawn inside the page, above and below the body |
| Print  | Repeated on every page, in the margins          |
| PDF    | Printed by Chromium in the page margins         |

In Print and PDF the canvas shows a notice instead of the content. The real output has them. See [Screen, Print and PDF views](article:guide-preview-modes).

## Limits

- Header and footer content is flow content. Fixed regions work, but keep the height in mind.
- The header starts exactly at the top margin and the footer ends exactly at the bottom margin, on every page size. If the content is taller than the height you set, the PDF service reports a `REGION_OVERFLOW` warning, because the content then overlaps the body. Raise the height or shorten the content.
- Only text-like and simple elements are practical here. Tables and repeaters do not paginate inside a header.
- Different header, subheader or footer content on the first page, the last page, or odd and even pages is supported by the template schema (`page.regions`) and by PDF, screen and print output, but is not yet available from the designer. It is a template JSON change today; see [Template schema](article:ref-template) and [Renderer](article:ref-render).
