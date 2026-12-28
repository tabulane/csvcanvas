# CsvCanvas — CSV to Markdown Table Converter for Obsidian

Turn CSV files in your vault into Markdown tables (or JSON), right inside Obsidian.

## Features

- **Convert CSV file to Markdown table** — pick a CSV file, insert a formatted
  Markdown table at your cursor (or create a `.md` note when no editor is active)
- Handles quoted fields, embedded commas/newlines, TSV input, and escapes pipes
- **Export CSV file as JSON (Pro)** — writes a `.json` file next to the source
- Free previews cover the first 200 rows; Pro removes the limit

## Free vs Pro

| Feature | Free | Pro |
|---|:---:|:---:|
| Convert CSV to a Markdown table (first 200 rows) | ✓ | ✓ unlimited |
| Export CSV as JSON | — | ✓ |

Pro is a one-time purchase licence sold through Gumroad:
<https://tabulane.gumroad.com/l/csvcanvas-pro>. Buy the licence there,
then open **Settings → CsvCanvas**, paste your license key, and activate.
The plugin listing never asks for your legal name or address.

## Install

Manual install (community-store submission pending):

1. Download `csvcanvas-1.0.0.zip` from the GitHub Release and unzip it, or
   build from source (`npm install && npm run build`).
2. Copy the folder to `<vault>/.obsidian/plugins/csvcanvas/`
   (it must contain `manifest.json` and `main.js`).
3. In Obsidian: Settings → Community plugins → enable **CsvCanvas**.

## Privacy

- Conversion happens entirely inside Obsidian on your devices.
- License verification is the only network request, and only when you activate.
- Gumroad is the merchant of record; buyers see only the store/profile name
  and a support email.

## License & Terms

The source code in this repository is MIT licensed (see `LICENSE`).

Pro features are commercial software licensed to the purchaser through Gumroad:
one license key per purchaser (or per seat, where seat purchase is enabled),
for use on your own machines. Redistributing the packaged plugin, sharing
or reselling license keys, and removing copyright notices are not permitted.
Gumroad can revoke keys for purchases that are refunded or charged back.
