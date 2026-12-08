# Text

## What it is

A text element shows text made of segments. A segment is fixed text or a binding or calculation, so one element can read "Invoice " followed by the invoice number.

## When to use it

Titles, labels, values, paragraphs and notes. For a list of items use a [repeater](article:guide-repeater) or a [table](article:guide-table-create).

## Insert

Click **Text** in the toolbox, or drag it onto the page.

## Configure

Select the text. In the **Content** group of the inspector:

- **Add text** adds a fixed text segment. Type the words.
- **Add binding** adds a data segment. Choose a path, add a fallback or wrap it in a function such as `upper` or `format`.
- Use **Move up**, **Move down** and **Remove** to arrange the segments.

Segments are joined without spaces, so include spaces in the fixed text: `Hello ` and then the name.

## Data binding

A bound segment reads a value from the data. If the value is missing the page policy applies (a dash by default). Numbers and booleans are converted to text. A list or object cannot be shown as text and reports a wrong-type problem. Format dates, numbers and money with [formatting](article:guide-formatting).

## Styling

Open the **Style** group: font size, weight (normal or bold), style, family, color, background, text align (start, end, center, justify), line height, letter spacing, padding, margin, border, opacity, direction, white space, overflow wrap and text decoration.

The border controls set all four sides. A border on chosen sides (schema 1.1.0, for example a rule under a heading) is written in the **JSON** tab. The inspector keeps those sides when you change the other border settings and rejects a side value the schema does not allow.

## Styled segments

A single segment can carry its own style, so one word in a sentence can be bold while the rest is not ("Result: **Positive**"). This is authored in the JSON tab for now; the inspector's **Add text** and **Add binding** controls do not offer a per-segment style yet. A segment becomes `{ "text": <the usual fixed text or binding>, "style": { ... } }` with any of the same style properties the element itself accepts:

```json
{
  "id": "result",
  "type": "text",
  "content": ["Result: ", { "text": { "path": "lab.value" }, "style": { "fontWeight": "bold" } }]
}
```

## Positioning

In a flow container the text takes the width of its container. Give it a **width** in **Layout** to narrow it. In a fixed region drag it and set **w** and **h** in the frame.

## Limits

- There is no on-canvas typing. Edit text in the inspector.
- A per-segment style (see Styled segments above) is JSON-only for now: no inspector control for it, and no per-segment style override for fields in a field list's label (those use the field list's own `labelStyle` for every field).
- Long text wraps. In a fixed region it can overflow the frame height, and the frame does not grow.

## Example workflow

Add a text, **Add text** "Dear ", **Add binding** `customer.name`, **Add text** ",". With the data `{ "customer": { "name": "Ada" } }` it reads "Dear Ada,".
