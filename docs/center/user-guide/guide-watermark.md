# Watermark

## What it is

A watermark is text repeated on every page, behind the body content, such as DRAFT, SAMPLE or CONFIDENTIAL. It is part of the page, not of the body, and does not depend on page count or a condition: the same text shows on every page.

## Author it

A watermark is authored in the JSON tab for now; it does not appear in Layers, the same as page size or margins. Set `page.watermark` in the template:

```json
{
  "page": {
    "watermark": {
      "text": ["DRAFT"],
      "opacity": 0.12,
      "rotate": -30,
      "style": { "fontSize": 72, "fontWeight": "bold" }
    }
  }
}
```

## Configure

| Setting   | Meaning                                                                                                     |
| --------- | ----------------------------------------------------------------------------------------------------------- |
| `text`    | Fixed text, or an array mixing fixed text, data paths and styled runs, the same as a text element's content |
| `opacity` | 0 to 1. Default 0.12                                                                                        |
| `rotate`  | Degrees. Default -30                                                                                        |
| `style`   | Formatting applied to the whole watermark (`fontSize`, `fontWeight`, `color`, and so on)                    |

## Data binding

Bind part of `text` to a path, for example a status field, so the watermark reads differently per document (`"DRAFT "` followed by a path to `status`). A missing value follows the page's missing data policy, the same as text.

## How it appears

The watermark is drawn once, centred on the page, rotated and faded by `opacity`. It repeats on every page of the output in Screen, Print and PDF; it is not part of the flowing body and does not affect pagination or page count.

## Limits

- No per-page condition: a watermark that must change or disappear on specific pages is not supported; use `page.regions` for content that depends on the page number.
- No toolbox tool, inspector panel or Layers entry yet: author and edit a watermark in the JSON tab.

## Example workflow

Set `page.watermark.text` to `["DRAFT"]` in the JSON tab, open the preview, and check the word appears faded and rotated, in the same place, on every page.
