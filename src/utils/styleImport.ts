import { parse as parseYaml } from 'yaml';
import { pageStyles } from './htmlFileImport';
import { validatePageCss } from './pageSyntax';
import { fileUrl, mediaType, relativePath, sitePath, type SiteArchive } from './siteArchive';
import { mapCssUrls } from './siteResources';

const slug = (key: string) => key.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const groups: Record<string, string> = {
  color: 'color', colors: 'color', palette: 'color', spacing: 'spacing', space: 'spacing',
  rounded: 'radius', radius: 'radius', radii: 'radius', shadows: 'shadow', fonts: 'font',
  typography: 'typography', tokens: '', variables: '',
};

function tokenName(parts: string[]) {
  const [group, ...keys] = parts.map(slug);
  return [Object.hasOwn(groups, group) ? groups[group] : group, ...keys].filter(Boolean).join('-');
}

function designCss(markdown: string) {
  const tokens = new Map<string, string>();
  const styles: string[] = [];
  function add(name: string, value: string) {
    if (!name || !value || /[;<>{}\n]/.test(value)) return;
    tokens.set(name, value);
  }
  function visit(value: unknown, parts: string[]) {
    if (parts.length > 10 || tokens.size > 2000) throw new Error('Zbyt wiele poziomów lub zmiennych w DESIGN.md.');
    if (typeof value === 'string' || typeof value === 'number') {
      const raw = String(value).trim();
      const alias = raw.match(/^\{([\w.-]+)\}$/);
      add(tokenName(parts), alias ? 'var(--' + tokenName(alias[1].split('.')) + ')' : raw);
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [key, child] of Object.entries(value)) {
        if (!parts.length && !Object.hasOwn(groups, slug(key))) continue;
        visit(child, key === '$value' || key === 'value' ? parts : [...parts, key]);
      }
    }
  }

  const prose = markdown.replace(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/, (_, yaml) => {
    visit(parseYaml(yaml, { maxAliasCount: 0 }), []);
    return '';
  }).replace(/^[ \t]*(```|~~~)([^\n]*)\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm, (_, _fence, language, code) => {
    if (/^css\b/i.test(language.trim())) styles.push(code.trim());
    return '';
  }).replace(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style\s*>/gi, (_, css) => {
    styles.push(css.trim());
    return '';
  });

  // Only infer literal values with explicit labels. Descriptive paragraphs
  // are not executable style instructions.
  for (const line of prose.split('\n')) {
    const row = line.replace(/[*`]/g, '').replace(/^\s*(?:[-+]\s+|\|)/, '').trim();
    const variable = row.match(/^(--[\w-]+)\s*[:|]\s*([^;|]+)[;|]?/);
    if (variable) { add(variable[1].slice(2), variable[2].trim()); continue; }
    const swatch = row.match(/^([\w -]{1,48}?)\s*(?:[:|(\-–—]\s*)+\(?(#[0-9a-f]{3,8})\b/i);
    if (swatch) {
      const name = slug(swatch[1]).replace(/^(?:color|colors)-/, '').replace(/-color$/, '');
      add('color-' + name, swatch[2]);
    }
    const font = row.match(/^(?:body )?font(?: family)?\s*[:|]\s*([^|;]+)$/i);
    if (font) add('font-body', font[1].trim());
  }

  if (tokens.size) {
    const rules = [':root {\n' + Array.from(tokens, ([name, value]) => `  --${name}: ${value};`).join('\n') + '\n}'];
    const body: string[] = [];
    function bind(property: string, ...names: string[]) {
      const name = names.find(key => tokens.has(key));
      if (name) body.push(`  ${property}: var(--${name});`);
    }
    bind('background-color', 'color-background', 'color-surface');
    bind('color', 'color-text', 'color-on-background', 'color-on-surface');
    bind('font-family', 'typography-body-font-family', 'typography-body-md-font-family', 'typography-body-medium-font-family', 'font-body', 'font-sans');
    for (const key of ['font-size', 'font-weight', 'line-height', 'letter-spacing']) {
      bind(key, 'typography-body-' + key, 'typography-body-md-' + key, 'typography-body-medium-' + key);
    }
    if (body.length) rules.push('body {\n' + body.join('\n') + '\n}');
    styles.unshift(rules.join('\n'));
  }
  const css = styles.filter(Boolean).join('\n\n');
  if (!css) throw new Error('Brak stylów w DESIGN.md. Dodaj blok ```css, zmienne YAML lub tabelę kolorów HEX.');
  return css;
}

export function readStyleSource(name: string, source: string) {
  if (source.length > 2 * 1024 * 1024) throw new Error('Maksymalny rozmiar stylów to 2 MB.');
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!text) throw new Error('Plik jest pusty.');
  if (/\.css$/i.test(name)) return text.replace(/^@charset\s+["'][^"']+["'];\s*/i, '');
  if (/\.md$/i.test(name)) return designCss(text);
  throw new Error('Wybierz plik CSS lub DESIGN.md.');
}

export function prepareStyles(css: string, site: SiteArchive, from: string, page?: string) {
  if (!css.trim()) throw new Error('Wpisz reguły CSS.');
  validatePageCss(css);
  let embedded = 0;
  // A workspace sheet may be in a different directory than its destination.
  const resolved = !from ? css : mapCssUrls(css, ref => {
    const path = sitePath(site, from, ref);
    const file = path && site.files.get(path);
    if (!path || file === undefined) return ref;
    if (page) return relativePath(page, path) + (ref.match(/[?#].*$/)?.[0] ?? '');
    embedded += typeof file === 'string' ? new TextEncoder().encode(file).length : file.length;
    if (embedded > 2 * 1024 * 1024) throw new Error('Zasoby CSS przekraczają 2 MB. Zastosuj style do strony HTML w obszarze roboczym.');
    return fileUrl(file, mediaType(path)) + (ref.match(/#.*$/)?.[0] ?? '');
  });
  return page ? resolved : pageStyles(resolved);
}
