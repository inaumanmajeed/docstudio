# QR code

## What it is

A QR code element encodes a value as a square QR symbol.

## When to use it

Links to a verification page, payment references, identifiers.

## Insert

Click **QR code** in the toolbox.

## Configure

In the **Data** section (the value) and the **QR code** section (the size):

| Setting | Meaning                                                                                |
| ------- | -------------------------------------------------------------------------------------- |
| value   | A fixed text or an expression, for example `concat` of a fixed address and a data path |
| size    | Side length in millimetres. The default is 25                                          |

In a fixed region the frame sets the size: resizing the frame resizes the symbol.

## Data binding

Combine fixed and bound text with the `concat` function: `https://example.com/verify/` followed by the path `id` gives a different code for each document.

## Limits

- A symbol holds up to 2,331 bytes of text (UTF-8, so one Arabic letter takes two bytes). Longer values draw nothing and report a warning. Short values give small symbols that scan easily; long values give dense ones, so print them large enough for the scanner.
- The symbol is drawn with the four module quiet border the QR standard asks for.
- An empty value draws nothing.
- Scanning depends on size and contrast: keep at least 20 mm and a light background.

See [QR code or barcode does not display](article:ts-qr-barcode).
