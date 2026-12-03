export const HOME_TEMPLATE = `{
  "schemaVersion": "1.0.0",
  "body": [
    { "id": "title", "type": "text", "content": ["Invoice ", { "path": "number" }] },
    {
      "id": "lines",
      "type": "table",
      "source": { "path": "items" },
      "columns": [
        { "id": "name", "header": "Item", "cell": { "path": "name" } },
        {
          "id": "total",
          "header": "Total",
          "align": "end",
          "cell": { "fn": "mul", "args": [{ "path": "qty" }, { "path": "price" }] }
        }
      ]
    }
  ]
}`;

export const HOME_RENDER = `import { renderDocument } from 'docstudio';

const data = {
  number: 'INV-1042',
  items: [
    { name: 'Design review', qty: 2, price: 120 },
    { name: 'Template setup', qty: 1, price: 480 },
  ],
};

const result = renderDocument(template, data, { target: 'print' });
if (!result.ok) {
  throw new Error(result.diagnostics.map((item) => item.message).join('; '));
}
const html = result.html;`;
