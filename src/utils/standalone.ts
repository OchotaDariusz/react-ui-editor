import { parse } from 'parse5';
import { getBootstrapAssets } from './bootstrapSupport';
import { MATERIAL_LIBRARY_ASSETS } from './materialSupport';
import { elements } from './siteResources';
import { fileUrl, mediaType, readSource, relativePath, type SiteArchive } from './siteArchive';

type Asset = [name: string, load: () => Promise<{ default: string }>];
const bs4 = getBootstrapAssets('4.6.2');
const bs5 = getBootstrapAssets('5.2.3');
const { md2, md3 } = MATERIAL_LIBRARY_ASSETS;

// Only load build-time dependencies. Never fetch URLs supplied by an imported site.
const assets = new Map<string, Asset>([
  [bs4.cssUrl, ['bootstrap4.css', () => import('bootstrap4/dist/css/bootstrap.min.css?raw')]],
  [bs4.scriptUrls[0], ['jquery.slim.js', () => import('jquery/dist/jquery.slim.min.js?raw')]],
  [bs4.scriptUrls[1], ['bootstrap4.bundle.js', () => import('bootstrap4/dist/js/bootstrap.bundle.min.js?raw')]],
  [bs5.cssUrl, ['bootstrap5.css', () => import('bootstrap/dist/css/bootstrap.min.css?raw')]],
  [bs5.scriptUrls[0], ['bootstrap5.bundle.js', () => import('bootstrap/dist/js/bootstrap.bundle.min.js?raw')]],
  ['https://cdn.tailwindcss.com', ['tailwind3.js', () => import('../../vendor/tailwind-3.4.17.js?raw')]],
  ['https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4', ['tailwind4.js', () => import('@tailwindcss/browser?raw')]],
  [md2.cssUrl, ['material.css', () => import('material-components-web/dist/material-components-web.min.css?raw')]],
  [md2.jsUrl, ['material.js', () => import('material-components-web/dist/material-components-web.min.js?raw')]],
  [md2.iconsUrl, ['icons.css', () => import('virtual:export/icons-css')]],
  [md3.robotoUrl, ['roboto.css', () => import('virtual:export/roboto-css')]],
  [md3.symbolsUrl, ['symbols.css', () => import('virtual:export/symbols-css')]],
  ['/assets/preview-card.svg', ['preview-card.svg', () => import('../../public/assets/preview-card.svg?raw')]],
  ['/assets/preview-abstract.svg', ['preview-abstract.svg', () => import('../../public/assets/preview-abstract.svg?raw')]],
]);
const materialWeb: Asset = ['material-web.js', () => import('virtual:export/material.js')];

type Resolve = (asset: Asset) => Promise<string>;

async function localize(html: string, resolve: Resolve) {
  const changes: { start: number; end: number; text: Promise<string> }[] = [];
  elements(parse(html, { sourceCodeLocationInfo: true }), element => {
    const { attrs, tagName, sourceCodeLocation: loc } = element;
    if (!loc) return;
    const attr = (name: string) => attrs.find(a => a.name === name)?.value;
    if (tagName === 'script' && attr('data-material-library') === 'md3' && loc.endTag) {
      // The generated import map and ESM imports require a server. Replace both
      // with one deferred bundle, keeping component registration after parsing.
      const type = attr('type');
      if (type === 'importmap' || type === 'module') {
        changes.push({ start: loc.startOffset, end: loc.endOffset, text: type === 'importmap'
          ? Promise.resolve('') : resolve(materialWeb).then(url => '<script defer src="' + url + '"></script>') });
        return;
      }
    }
    const key = tagName === 'link' && attr('rel') === 'stylesheet' ? 'href' : 'src';
    const range = loc.attrs?.[key];
    const asset = assets.get(attr(key) ?? '');
    if (!range || !asset || !['script', 'link', 'img'].includes(tagName)) return;
    changes.push({ start: range.startOffset, end: range.endOffset,
      text: resolve(asset).then(url => key + '="' + url + '"') });
  });
  // Patch only matched source ranges, preserving authored markup and scripts.
  const replacements = await Promise.all(changes.sort((a, b) => a.start - b.start)
    .map(async change => ({ ...change, text: await change.text })));
  let result = '';
  let offset = 0;
  for (const change of replacements) {
    result += html.slice(offset, change.start) + change.text;
    offset = change.end;
  }
  return result + html.slice(offset);
}

export function standaloneHtml(html: string) {
  return localize(html, async ([name, load]) => fileUrl((await load()).default, mediaType(name)));
}

export async function standaloneFiles(site: SiteArchive) {
  const files = new Map(site.files);
  let directory = site.root + 'studio-assets';
  for (let i = 1; [...files.keys()].some(path => path === directory || path.startsWith(directory + '/')); i++) {
    directory = site.root + 'studio-assets-' + i;
  }
  for (const page of site.pages) {
    const source = readSource(files.get(page)!);
    const html = await localize(source, async ([name, load]) => {
      const path = directory + '/' + name;
      if (!files.has(path)) files.set(path, (await load()).default);
      return relativePath(page, path);
    });
    if (source !== html) files.set(page, html);
  }
  return files;
}
