# Standalone exports

Choose **Eksportuj projekt → HTML5** for one HTML file. The editor embeds the framework runtime, styles, fonts and built-in sample images. For an imported workspace, downloading a page also embeds referenced local stylesheets, scripts, module dependencies and media.

Use **Pobierz ZIP** to keep a multi-page workspace and its original files. Extract the whole archive before opening a page. Generated framework assets are shared under `studio-assets/` or a numbered directory if that name is taken. Material font files are embedded in the stylesheets. Edited HTML and user scripts are retained, so only open exports from trusted projects.

The exporter recognizes the editor's Bootstrap 4 and 5, Tailwind 3 and 4, shadcn and Material references. It does not crawl external URLs. Custom remote assets, API calls and server routes still need their original services. Imported sites using ES modules or root-relative paths may need a local HTTP server when opened from a ZIP.

## Verification

Run `npm ci`, `npm run lint`, `npm test` and `npm run build`. With Chromium installed, run `npm run test:standalone` for offline HTML and extracted ZIP checks. Set `CHROMIUM_PATH` to select a browser executable.

The Tailwind 3 browser runtime in `vendor/` comes from https://cdn.tailwindcss.com/3.4.17 (MIT, see `vendor/tailwind-LICENSE`). Its SHA-256 is `176e894661aa9cdc9a5cba6c720044cbbf7b8bd80d1c9a142a7c24b1b6c50d15`. Review it separately from npm dependencies when upgrading Tailwind.
