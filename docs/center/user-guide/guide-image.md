# Image

## What it is

An image element shows a picture from an asset that the host provides, or from an https address.

## When to use it

Logos, signatures, photos and stamps.

## Insert

Click **Image** in the toolbox.

## Configure

In the **Image** section:

| Setting | Meaning                                                                                          |
| ------- | ------------------------------------------------------------------------------------------------ |
| src     | `asset:logo` for the asset named `logo`, or an `https://` address                                |
| alt     | Alternative text for accessibility                                                               |
| fit     | `contain` (whole image visible), `cover` (fills the box and crops), `fill` (stretches) or `none` |

Set the size in **Position and size**: width and height in millimetres, `auto` or a percentage.

## Where images come from

- **Assets**: the host stores uploaded images (PNG, JPEG, GIF or WebP) and refers to them as `asset:<id>`. In the example host, upload through the assets API (see [Host integration](article:dev-host-overview)).
- **https**: the PDF service fetches remote images only from public addresses and refuses private ones.

Other schemes such as `data:` or `http:` are rejected by validation.

## Data binding

The `src` is a fixed text. To show different images per document, give the assets different ids and choose the id in the template, or build the document for each case.

## Limits

- An image that cannot be found or is too large is left out and reported in Problems.
- The preview shows an image only when the host can resolve it. A host that provides no asset resolver shows no images.
- SVG images are not accepted as assets.
