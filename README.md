# Web Tools & Calculators

Source for [tools.netcn.org](https://tools.netcn.org/), 140 bilingual browser
tools: units, sizes, currency, date/time, text, image, PDF and everyday
calculators. All calculations run locally in the browser; files are never
uploaded.

## Structure

- `data/` — tool registry and content (source of truth).
- `build/` — page generator, validators and checks.
- `assets/` — runtime CSS/JS and vendored libraries.
- `shell/` — shared navigation, theme and language assets.
- Generated HTML pages are committed so the site can be served statically.

## Build

```bash
node build/build.mjs
node build/validate.mjs
node build/check.mjs
```

Then serve the directory with any static server. Currency requests use public
live data sources and fail visibly when unavailable.

## License

- Content (tool descriptions, data, text) and code (HTML/CSS/JS, build scripts): CC BY 4.0.
- `pdf-lib` remains MIT, Copyright (c) 2019 Andrew Dillon; see `THIRD_PARTY.md`.

Commercial use, modification and redistribution are allowed with credit to
**netcn.org**, a link to <https://netcn.org/> and the CC BY 4.0 license. See
`LICENSING.md`.
