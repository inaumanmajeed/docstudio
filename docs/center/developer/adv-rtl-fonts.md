# RTL and fonts

## Direction

Set `config.page.direction` to `rtl` for right-to-left pages. Alignment, rows, tables and logical spacing mirror. A section can change direction for its content. Fixed-region frames use physical left and top (ADR 0004), so coordinates mean the same in both directions.

Bound values are wrapped in an isolating element so a Latin name inside Arabic text keeps its order.

## Launch languages

English, Arabic and Urdu. Exact digit shapes and separators come from the runtime's `Intl` data and can differ between versions, so tests assert stable fragments for these locales.

## Fonts

- Text uses the families named in styles. Without fonts from the host the renderer falls back to the browser default.
- Provide fonts through a `FontRegistry` (`createFontRegistry`). Faces are embedded in documents as data URIs, with a size limit per font.
- Header and footer families are preloaded in the main document so Chromium can use them when it prints the margin templates. Every registered face of those families is requested, with a visible character taken from the face's own `unicodeRange`, so faces split by range (a Latin face and an Arabic face of one family, for example) are all loaded before the header and footer print.
- The PDF service waits for the fonts to load before it prints.
- Arabic and Urdu need a font that covers the script. The repository uses Noto Naskh Arabic, Noto Sans Arabic and Noto Nastaliq Urdu in its own tests.
- The font also decides whether the text in the PDF can be copied and searched. Measured on Arabic and Urdu samples (word recall after extraction, higher is better): Amiri 0.94 to 0.97, Cairo 0.88 to 0.96, Scheherazade New and Lateef 0.84 to 0.97, Noto Naskh Arabic 0.24 to 0.90 depending on the reader, with up to 36 percent of its glyphs unmapped. Noto Naskh builds dotted letters from a dotless shape plus separate dots, which a PDF cannot map back to one letter. Choose Amiri (Arabic and Urdu Naskh) when copy, search and accessibility matter. Nastaliq fonts are chosen for appearance and keep a poor text layer.

## Designer interface

The designer supports right-to-left chrome. Pass `direction="rtl"` and translated `messages`.

See [Right-to-left documents](article:guide-rtl) and [Font problems](article:ts-fonts).
