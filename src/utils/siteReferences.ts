import { parse } from 'parse5';
import { parse as moduleImports } from 'es-module-lexer/js';
import { parseSrcset, stringifySrcset } from 'srcset';
import { escapeHtmlAttr } from './escaping';
import { readSource, relativePath, sitePath, sourceLanguage, type SiteArchive } from './siteArchive';
import { elements, mapCssUrls } from './siteResources';

type Resolve = (value: string) => string;
type Patch = { from: number; to: number; value: string };

function patch(source: string, patches: Patch[]) {
  let result = '';
  let offset = 0;
  for (const { from, to, value } of patches.sort((a, b) => a.from - b.from)) {
    result += source.slice(offset, from) + value;
    offset = to;
  }
  return result + source.slice(offset);
}

function modules(source: string, resolve: Resolve) {
  const patches: Patch[] = [];
  try {
    for (const { n, s, e, d } of moduleImports(source)[0]) {
      if (!n || !/^(?:\.{1,2}\/|\/)/.test(n)) continue;
      const url = resolve(n);
      if (url !== n) patches.push({ from: s, to: e, value: d === -1 ? url : JSON.stringify(url) });
    }
  } catch {
    // A work in progress may not be valid JavaScript.
    return source;
  }
  return patch(source, patches);
}

function markup(source: string, resolve: Resolve, setBase: (href: string) => Resolve) {
  const doc = parse(source, { sourceCodeLocationInfo: true });
  const patches: Patch[] = [];
  let base: Resolve | undefined;
  elements(doc, element => {
    const { attrs, tagName, sourceCodeLocation: loc } = element;
    const url = base ?? resolve;
    for (const { name, value } of attrs) {
      const range = loc?.attrs?.[name];
      if (!range) continue;
      let next = value;
      if (tagName === 'base' && name === 'href') {
        if (!base) base = setBase(value);
      } else if (['src', 'href', 'poster', 'action', 'formaction', 'data'].includes(name)) {
        next = url(value);
      } else if (name === 'style') {
        const css = 'a{' + value + '}';
        next = mapCssUrls(css, url).slice(2, -1);
      } else if (name === 'srcset' || name === 'imagesrcset') {
        const entries = parseSrcset(value);
        const updated = entries.map(entry => ({ ...entry, url: url(entry.url) }));
        if (updated.some((entry, i) => entry.url !== entries[i].url)) next = stringifySrcset(updated);
      }
      if (next !== value) {
        const raw = source.slice(range.startOffset, range.endOffset);
        patches.push({ from: range.startOffset, to: range.endOffset,
          value: raw.split('=')[0] + '="' + escapeHtmlAttr(next) + '"' });
      }
    }
    const module = tagName === 'script' && attrs.some(a => a.name === 'type' && a.value === 'module');
    if ((tagName === 'style' || module) && loc?.startTag && loc.endTag) {
      const from = loc.startTag.endOffset;
      const to = loc.endTag.startOffset;
      const text = source.slice(from, to);
      const value = module ? modules(text, url) : mapCssUrls(text, url);
      if (value !== text) patches.push({ from, to, value });
    }
  });
  return patch(source, patches);
}

// Resolve against the old location, then change only local URLs that no
// longer reach their target. Leave text, arbitrary JS strings and blobs alone.
export function updateSiteReferences(old: SiteArchive, next: SiteArchive, relocate: (path: string) => string) {
  for (const [path, content] of old.files) {
    const dest = relocate(path);
    if (!next.files.has(dest)) continue;
    const language = sourceLanguage(path);
    if (language !== 'html' && language !== 'css' && !/\.[cm]?js$/i.test(path)) continue;

    function resolver(from: string, to: string): Resolve {
      return raw => {
        const ref = raw.trim();
        const target = sitePath(old, from, ref);
        if (!target || !old.files.has(target)) return raw;
        const moved = relocate(target);
        if (!next.files.has(moved)) return raw;
        if (sitePath(next, to, ref) === moved &&
            (ref.startsWith('/') || relativePath(from, target) === relativePath(to, moved))) return raw;
        const suffix = ref.match(/[?#].*$/)?.[0] ?? '';
        if (ref.startsWith('/')) return '/' + relativePath('index.html', moved.slice(next.root.length)) + suffix;
        const relative = relativePath(to, moved);
        return (ref.startsWith('.') && !relative.startsWith('../') ? './' : '') + relative + suffix;
      };
    }
    const resolve = resolver(path, dest);
    const source = readSource(content);
    const result = language === 'html' ? markup(source, resolve, href => {
      const before = sitePath(old, path, href);
      const after = sitePath(next, dest, href);
      return before && after ? resolver(before, after) : value => value;
    }) : language === 'css' ? mapCssUrls(source, resolve) : modules(source, resolve);
    if (result !== source) next.files.set(dest, result);
  }
}
