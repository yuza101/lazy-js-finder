# lazy-js-finder

Find lazy-loaded JavaScript chunk URLs from webpack and rspack runtime files.

Modern web apps often do not load every JavaScript file up front. Instead, webpack/rspack runtimes contain small chunk maps that build filenames for JavaScript files loaded later, such as admin panels, checkout flows, account pages, feature modules, or route-specific bundles. Those files may contain useful routes, API calls, feature flags, source references, or client-side validation logic that will not appear in the initial page source.

`lazy-js-finder` extracts those lazy chunk URLs without executing the target JavaScript.

## Who This Is For

- Bug bounty hunters and security researchers mapping a web application's JavaScript attack surface.
- AppSec and recon teams collecting frontend assets for review.
- Frontend engineers debugging webpack/rspack chunk loading.
- Anyone who has a runtime JavaScript file and wants the chunk URLs it can load later.

This is not a vulnerability scanner. It only discovers JavaScript chunk URLs from supported runtime patterns.

## Prerequisites

- Node.js 18 or newer.
- A webpack/rspack runtime JavaScript file, either as a local file or a URL.
- For directory mode, a text file containing the original source URLs for the downloaded JavaScript files.

No npm dependencies are required.

## Install

Run directly from this project:

```bash
node bin/lazy-js-finder.js --help
```

Or link it locally while developing:

```bash
npm link
lazy-js-finder --help
```

After publishing to npm, it can also be run with:

```bash
npx lazy-js-finder --help
```

## Usage

### Scan a runtime URL

```bash
lazy-js-finder --url https://example.com/assets/runtime.a1b2c3.js
```

Expected output on stdout:

```txt
https://example.com/assets/account-settings.2031d5b7ae94.js
https://example.com/assets/checkout.69d0a8a11192.js
```

Review output is printed to stderr:

```txt
https://example.com/assets/runtime.a1b2c3.js: found 1 webpack/rspack chunk manifest(s), added 2 URL(s)
```

### Scan one local runtime file

```bash
lazy-js-finder \
  --file ./runtime.a1b2c3.js \
  --base-url https://example.com/assets/
```

Expected output:

```txt
https://example.com/assets/account-settings.2031d5b7ae94.js
https://example.com/assets/checkout.69d0a8a11192.js
```

### Scan downloaded JavaScript files

Use this mode when you already downloaded several JavaScript files and have a URL list from your crawler, proxy, browser devtools, or recon tooling.

```bash
lazy-js-finder \
  --js-dir ./recon/js-files \
  --urls ./recon/js-urls.txt \
  --out ./recon/js-files/lazy-loaded.txt
```

The URL file should contain one JavaScript URL per line:

```txt
https://cdn.example.com/assets/runtime.a1b2c3.js
https://cdn.example.com/assets/main.d4e5f6.js
```

The tool matches each local file to its source URL by filename. For example, `./recon/js-files/runtime.a1b2c3.js` matches `https://cdn.example.com/assets/runtime.a1b2c3.js`.

Expected stderr output:

```txt
main.d4e5f6.js: no webpack/rspack chunk manifest found
runtime.a1b2c3.js: found 1 webpack/rspack chunk manifest(s), added 2 URL(s)
Wrote 2 URL(s) to ./recon/js-files/lazy-loaded.txt
```

Expected `lazy-loaded.txt` output:

```txt
https://cdn.example.com/assets/account-settings.2031d5b7ae94.js
https://cdn.example.com/assets/checkout.69d0a8a11192.js
```

### JSON output

```bash
lazy-js-finder --file ./runtime.js --base-url https://example.com/assets/ --json
```

Expected output:

```json
{
  "urls": [
    "https://example.com/assets/account-settings.2031d5b7ae94.js",
    "https://example.com/assets/checkout.69d0a8a11192.js"
  ],
  "review": [
    "./runtime.js: found 1 webpack/rspack chunk manifest(s), added 2 URL(s)"
  ],
  "files": [
    {
      "label": "./runtime.js",
      "baseUrl": "https://example.com/assets/",
      "manifestsFound": 1,
      "chunksFound": 2
    }
  ]
}
```

## Supported Runtime Patterns

The parser is intentionally conservative and does not execute target JavaScript.

Currently supported cases:

### `name.hash.js`

```js
runtime.u = id => "" + ({
  17: "account-settings",
  42: "checkout"
})[id] + "." + ({
  17: "2031d5b7ae94",
  42: "69d0a8a11192"
})[id] + ".js";
```

Expected discovered filenames:

```txt
account-settings.2031d5b7ae94.js
checkout.69d0a8a11192.js
```

### `prefix.hash.js`

```js
u = id => "globo.formbuilder.bundle." + {
  3: "96a1dd120b54",
  17: "2031d5b7ae94"
}[id] + ".js";
```

Expected discovered filenames:

```txt
globo.formbuilder.bundle.96a1dd120b54.js
globo.formbuilder.bundle.2031d5b7ae94.js
```

## Output Behavior

- Discovered chunk URLs are written to stdout unless `--out` is used.
- Review/status messages are written to stderr.
- Output URLs are sorted and deduplicated.
- Chunk URLs are resolved relative to the runtime JavaScript URL or the `--base-url` value.
- If the runtime sets a static webpack public path such as `runtime.p = "/assets/"`, that public path is used for chunk URL resolution.

## Limitations

- Unsupported runtime shapes are reported as `no webpack/rspack chunk manifest found`.
- This tool does not crawl pages, execute JavaScript, or confirm whether discovered chunk URLs are accessible.
- If a real target uses a different manifest shape, add a fixture in `test/fixtures` and extend `src/parse-webpack.js`.

## Test

```bash
npm test
```
