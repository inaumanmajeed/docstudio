# Build your first document

In this tutorial you build a certificate with a title, a recipient name from data, a QR code and a barcode.

:::steps

1. **Open the designer.** In the example host, open the home page. You see an empty page with the message "Start designing".
2. **Choose the page.** With nothing selected, open the **Page** section in the inspector. Set **Paper size** to A4 and **Orientation** to landscape.
3. **Add a fixed region.** In the toolbox, under Layout, click **Fixed region**. A fixed region is a box in which you can place elements at exact positions. Select it and, in **Layout**, set **Region width** to 297 and **Region height** to 210. The values are millimetres.
4. **Add a title.** With the fixed region selected, click **Text** in the toolbox. The text is inserted inside the region. In the **Content** group, click **Add text** and type `Certificate of Completion`.
5. **Add the recipient.** Insert another **Text**. In **Content**, click **Add binding** and choose the path `recipient.name`.
6. **Provide sample data.** Open the **Data** tab and enter `{ "recipient": { "name": "Ada Lovelace" }, "id": "A-1042" }`, then press **Apply**. The text now shows Ada Lovelace.
7. **Add a QR code.** Insert **QR code**. In **Data**, change the **Value** to a **Function**, choose `concat` and give it two arguments: the fixed text `https://example.com/verify/` and the data path `id`.
8. **Add a barcode.** Insert **Barcode**, set its **Format** to `code128` and set its **Value** to the data path `id`.
9. **Position the elements.** Drag each element to where you want it. Red guides help you align them. Fine tune with the X and Y fields in **Position and size**.
10. **Save.** Press **Save to server**. The indicator changes to **Saved**.
    :::

## What you learned

You used a fixed region, text with a fixed value and with a binding, sample data, a QR code and a barcode, and saved. Read on for the details of each step:

- [Navigate the workspace](article:guide-navigate)
- [Select, move and resize](article:guide-move-resize)
- [Sample data and binding](article:guide-sample-data)
- [Save, preview and export](article:guide-save-export)

:::tip
If a value shows a dash, the binding found no data. Check the path against the **Binding paths** list in the Data tab.
:::
