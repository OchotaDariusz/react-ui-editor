import { elements, mapCssUrls } from './siteResources';
import { parse as moduleImports } from 'es-module-lexer/js';
import { parse, parseFragment, serialize, type DefaultTreeAdapterTypes as Html } from 'parse5';
import { parseSrcset, stringifySrcset } from 'srcset';
import { sitePreviewRuntime } from './sitePreviewRuntime';
import { fileUrl, mediaType, readSource, sitePath, type SiteArchive } from './siteArchive';

export interface SiteSelection {
  from: number;
  to: number;
  text?: string;
}

// Preview and single-page downloads embed local resources. ZIPs retain the source files.
function buildResources(site: SiteArchive, warnings: Set<string>) {
  const cached = new Map<string, string>();
  const pending = new Set<string>();
  const modules = new Map<string, string>();
  let remaining = 128 * 1024 * 1024;

  function resource(from: string, value: string): string {
    const ref = value.trim();
    if (!ref || /^(#|data:)/i.test(ref)) return value;
    const path = sitePath(site, from, ref);
    const file = path && site.files.get(path);
    if (!path || file === undefined) {
      warnings.add(ref);
      return value;
    }
    if (pending.has(path) || pending.size >= 24) {
      warnings.add(path);
      return 'data:,';
    }
    let url = cached.get(path);
    if (!url) {
      pending.add(path);
      const mime = mediaType(path);
      const content = mime === 'text/css' ? css(path, readSource(file))
        : mime === 'text/javascript' ? js(path, readSource(file)) : file;
      url = fileUrl(content, mime);
      cached.set(path, url);
      pending.delete(path);
    }
    // Repeated references and nested CSS imports can multiply a small archive.
    remaining -= url.length;
    if (remaining < 0) throw new Error('Zbyt wiele danych do wyświetlenia podglądu.');
    const hash = ref.indexOf('#');
    return url + (hash === -1 ? '' : ref.slice(hash));
  }

  function css(from: string, source: string) {
    return mapCssUrls(source, value => resource(from, value));
  }

  // Data URLs have no directory. Give module dependencies stable specifiers
  // and resolve them via an import map, including cycles between local modules.
  function js(from: string, code: string) {
    let imports;
    try {
      [imports] = moduleImports(code);
    } catch {
      warnings.add(from);
      return code;
    }
    let output = '';
    let offset = 0;
    for (const { n, s, e, d } of imports) {
      if (!n || !/^(?:\.{1,2}\/|\/)/.test(n)) continue;
      const path = sitePath(site, from, n);
      if (!path || !site.files.has(path)) {
        warnings.add(n);
        continue;
      }
      const key = 'zip:' + encodeURIComponent(path).replaceAll("'", '%27');
      modules.set(key, path);
      output += code.slice(offset, s) + (d === -1 ? key : JSON.stringify(key));
      offset = e;
    }
    return output + code.slice(offset);
  }

  function importMap() {
    const imports: Record<string, string> = {};
    // Resolving a module can discover more dependencies.
    for (const [key, path] of modules) {
      imports[key] = resource(path, './' + encodeURIComponent(path.split('/').pop()!));
    }
    return JSON.stringify({ imports }).replaceAll('<', '\\u003c');
  }

  return { resource, css, js, importMap, hasModules: () => modules.size > 0 };
}

function embedResources(element: Html.Element, base: string, urls: ReturnType<typeof buildResources>, run: boolean) {
  const { tagName: tag, childNodes } = element;
  const style = element.attrs.find(item => item.name === 'style');
  if (style) style.value = urls.css(base, 'a{' + style.value + '}').slice(2, -1);
  for (const child of childNodes) {
    if (!('value' in child)) continue;
    if (tag === 'style') child.value = urls.css(base, child.value);
    if (run && tag === 'script' && element.attrs.some(item => item.name === 'type' && item.value === 'module')) child.value = urls.js(base, child.value);
  }
  for (const item of element.attrs) {
    if (item.name === 'srcset' || item.name === 'imagesrcset') {
      item.value = stringifySrcset(parseSrcset(item.value).map(entry => ({
        ...entry, url: urls.resource(base, entry.url),
      })));
    } else if ((item.name === 'src' && (tag !== 'script' || run)) || item.name === 'poster' ||
      (item.name === 'href' && ['link', 'image', 'use'].includes(tag))) {
      item.value = urls.resource(base, item.value);
    }
  }
}

// Reuse the preview resolver without adding its sandbox, editor markers or runtime.
export function embedWorkspacePage(site: SiteArchive, page: string) {
  const source = readSource(site.files.get(page)!);
  if (site.files.size === 1) return source;
  const doc = parse(source);
  const urls = buildResources(site, new Set());
  let head: Html.Element | undefined;
  let base: string | undefined;
  elements(doc, element => {
    if (element.tagName === 'head') head = element;
    if (element.tagName === 'base' && base === undefined) {
      const href = element.attrs.find(item => item.name === 'href');
      if (href) base = sitePath(site, page, href.value) ?? '';
    }
    if (base !== '') embedResources(element, base ?? page, urls, true);
  });
  if (head && urls.hasModules()) {
    const map = urls.importMap();
    head.childNodes.unshift(...parseFragment('<script type="importmap">' + map + '</script>').childNodes);
  }
  return serialize(doc);
}

export function sitePreview(site: SiteArchive, page: string, mode: 'edit' | 'run' | 'canvas') {
  const run = mode === 'run';
  const canvas = mode === 'canvas';
  const doc = parse(readSource(site.files.get(page)!), { sourceCodeLocationInfo: mode === 'edit' });
  const warnings = new Set<string>();
  const urls = buildResources(site, warnings);
  const nonce = crypto.randomUUID();
  const selections: SiteSelection[] = [];
  let head: Html.Element | undefined;
  let base = page;
  let hasBase = false;
  elements(doc, element => {
    const { tagName: tag, childNodes, sourceCodeLocation: loc } = element;
    const attr = (name: string) => element.attrs.find(item => item.name === name);
    if (tag === 'head') head = element;
    if (tag === 'base' && !hasBase && attr('href')) {
      const href = attr('href')!.value;
      const path = sitePath(site, page, href);
      if (path) base = path;
      else if (href) warnings.add(href);
      hasBase = true;
    }
    if (tag === 'meta' || tag === 'base') {
      element.attrs = element.attrs.filter(item => !['http-equiv', 'href', 'target'].includes(item.name));
      return;
    }
    element.attrs = element.attrs.filter(item => item.name !== 'integrity' && item.name !== 'data-zip-layer');
    if (canvas) {
      // Canvas handlers live in the parent. Imported scripts and handlers are inert.
      const id = tag === 'body' ? 'root' : attr('data-zip-canvas')?.value;
      element.attrs = element.attrs.filter(item => item.name !== 'data-zip-canvas' &&
        item.name !== 'data-node-id' && !item.name.startsWith('on') && !(tag === 'script' && item.name === 'src'));
      if (id) element.attrs.push({ name: 'data-node-id', value: id });
    }
    if (loc?.startTag) {
      const selection: SiteSelection = { from: loc.startOffset, to: loc.startTag.endOffset };
      const child = childNodes[0];
      if (childNodes.length === 1 && 'value' in child && child.sourceCodeLocation && !['style', 'script'].includes(tag)) {
        selection.from = child.sourceCodeLocation.startOffset;
        selection.to = child.sourceCodeLocation.endOffset;
        selection.text = child.value;
      }
      element.attrs.push({ name: 'data-zip-layer', value: String(selections.push(selection) - 1) });
    }
    embedResources(element, base, urls, run);
  });
  if (!head) throw new Error('Nie można wyświetlić strony bez sekcji head.');

  // Canvas allows parent DOM access and forbids scripts. The two preview
  // modes use an opaque origin, with a nonce for the click-to-source bridge.
  const scripts = canvas ? "'none'" : run ? "'unsafe-inline' data:" : `'nonce-${nonce}'`;
  const policy = `default-src 'none'; script-src ${scripts}; style-src 'unsafe-inline' data:; img-src data:; font-src data:; media-src data:; connect-src data:; base-uri 'none'; form-action 'none'`;
  const helper = canvas ? `
    <style>
      [data-node-id] { cursor: grab !important; user-select: none !important; }
      [data-node-id]:hover:not([data-zip-selected],[data-zip-drop],:has([data-node-id]:hover)) { outline: 1px solid #6091ff !important; }
      [data-zip-selected] { outline: 2px solid #2563eb !important; outline-offset: -2px; }
      [data-zip-drop] { outline: 2px dashed #2563eb !important; background-color: #2563eb21 !important; }
      [data-zip-drop=top] { box-shadow:inset 0 4px #2563eb !important; }
      [data-zip-drop=bottom] { box-shadow:inset 0 -4px #2563eb !important; }
      [data-zip-drop=left] { box-shadow:inset 4px 0 #2563eb !important; }
      [data-zip-drop=right] { box-shadow:inset -4px 0 #2563eb !important; }
      [data-node-id]:is(div,section,main):empty { min-height: 48px; outline: 1px dashed #94a3b8; }
      iframe,object,embed { pointer-events:none; }
    </style>` : run ? `<script type="importmap">${urls.importMap()}</script>
    <script data-session="${nonce}">${sitePreviewRuntime}</script>` : `
    <style>[data-zip-layer]:hover:not(:has([data-zip-layer]:hover)){outline:2px solid #3862ed;cursor:pointer}</style>
    <script nonce="${nonce}">
      addEventListener('click', event => {
        event.preventDefault();
        const layer = event.target.closest('[data-zip-layer]');
        if (layer) parent.postMessage({ session: '${nonce}', index: Number(layer.dataset.zipLayer) }, '*');
      }, true);
    </script>`;
  const prefix = parseFragment(`<meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer">${helper}`);
  head.childNodes.unshift(...prefix.childNodes);
  return { html: serialize(doc), site, page, base, run, nonce, selections, warnings: [...warnings] };
}
