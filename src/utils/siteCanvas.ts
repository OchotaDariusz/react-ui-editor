import { parse, type DefaultTreeAdapterTypes as Html } from 'parse5';
import type { EditorNode, NodesMap, NodeType } from '../types/editor';
import { escapeHtmlAttr, escapeHtmlText } from './escaping';
import { mediaType, readSource, relativePath, sitePath, type SiteArchive } from './siteArchive';
import { sitePreview } from './sitePreview';

const skip = new Set(['script', 'style', 'link', 'meta', 'base', 'template', 'noscript', 'title']);
const atomic = new Set(['svg', 'math', 'iframe', 'object', 'video', 'audio', 'canvas']);
const containers = new Set(['body', 'main', 'section', 'div', 'article', 'aside', 'header', 'footer',
  'nav', 'form', 'ul', 'ol', 'li', 'figure', 'details', 'fieldset', 'dialog']);
const newTags: Partial<Record<NodeType, string>> = {
  Container: 'div', Text: 'p', Heading: 'h2', Button: 'button', Image: 'img', Input: 'input',
};

function nodeType(tag: string, hasChildren: boolean): NodeType {
  if (containers.has(tag) || hasChildren) return 'Container';
  if (/^h[1-6]$/.test(tag)) return 'Heading';
  if (tag === 'button') return 'Button';
  if (tag === 'img') return 'Image';
  if (tag === 'input') return 'Input';
  return 'Text';
}

type Location = NonNullable<Html.Element['sourceCodeLocation']>;
interface Original {
  start: number;
  inner: number;
  endInner: number;
  end: number;
  attributes?: Location['attrs'];
  texts: { startOffset: number; endOffset: number }[];
}

function editableChildren(element: Html.Element): Html.Element[] {
  if (atomic.has(element.tagName)) return [];
  return element.childNodes.flatMap(child => {
    if (!('tagName' in child) || skip.has(child.tagName)) return [];
    // The parser can insert elements such as tbody with no corresponding source.
    return child.sourceCodeLocation?.startTag ? [child] : editableChildren(child);
  });
}

function attributes(node: EditorNode): Record<string, string | undefined> {
  return { ...node.htmlAttrs, class: node.props.className, src: node.props.src,
    placeholder: node.props.placeholder, hidden: node.hidden ? '' : undefined };
}

// Insert after the existing head styles, preserving the original markup,
// even when a document omits its head or body tags.
export function appendPageStyles(source: string, css: string) {
  const doc = parse(source, { sourceCodeLocationInfo: true });
  const html = doc.childNodes.find((n): n is Html.Element => n.nodeName === 'html');
  const head = html?.childNodes.find((n): n is Html.Element => n.nodeName === 'head');
  const offset = head?.sourceCodeLocation?.endTag?.startOffset
    ?? head?.childNodes.at(-1)?.sourceCodeLocation?.endOffset
    ?? head?.sourceCodeLocation?.startTag?.endOffset
    ?? html?.sourceCodeLocation?.startTag?.endOffset
    ?? doc.childNodes.find(n => n.nodeName === '#documentType')?.sourceCodeLocation?.endOffset ?? 0;
  const block = `<style>\n${css.trim()}\n</style>`;
  if (source.includes(block)) return source;
  return source.slice(0, offset) + block + '\n' + source.slice(offset);
}

/** Keep original source spans, including the gaps between editable elements.
 * Scripts, comments, whitespace and unsupported markup never pass through a
 * framework renderer. Temporary layer IDs exist only in the sandbox document. */
export function createSitePage(site: SiteArchive, page: string) {
  const source = readSource(site.files.get(page)!);
  const doc = parse(source, { sourceCodeLocationInfo: true });
  const html = doc.childNodes.find((n): n is Html.Element => n.nodeName === 'html');
  const body = html?.childNodes.find((n): n is Html.Element => n.nodeName === 'body');
  if (!body) throw new Error('Nie znaleziono treści strony.');
  // A fragment can have a head and a doctype without an explicit body tag.
  // Leave them outside the editable region, including when styling the root.
  const htmlEnd = html?.sourceCodeLocation?.endTag?.startOffset ?? source.length;
  const bodyEnd = body.sourceCodeLocation ? htmlEnd : body.childNodes.at(-1)?.sourceCodeLocation?.endOffset ?? htmlEnd;
  const bodyStart = body.childNodes.find(node => node.sourceCodeLocation)?.sourceCodeLocation?.startOffset ?? bodyEnd;
  const initial: NodesMap = {};
  const spans = new Map<string, Original>();
  let next = 0;

  function visit(element: Html.Element, parentId: string | null, limit: number): string {
    const { tagName: tag, sourceCodeLocation: loc } = element;
    const id = parentId ? 'zip-' + (++next) : 'root';
    const children = editableChildren(element);
    const texts = atomic.has(tag) ? [] : element.childNodes.filter((n): n is Html.TextNode =>
      'value' in n && Boolean(n.value.trim()) && Boolean(n.sourceCodeLocation));
    const [text] = texts;
    const attrs: Record<string, string> = Object.fromEntries(element.attrs.map(a => [a.name, a.value]));
    const { class: className, src, placeholder, hidden, ...htmlAttrs } = attrs;
    const node: EditorNode = {
      id, parentId, type: nodeType(tag, children.length > 0),
      name: attrs.id ? tag + '#' + attrs.id : (text && text.value.trim().slice(0, 60)) || tag,
      props: { htmlTag: tag, className, src, placeholder, zipOrigin: id }, htmlAttrs,
      hidden: hidden !== undefined, children: [],
    };
    if (text) {
      node.content = text.value;
      // Preserve separately editable runs on either side of inline markup.
      texts.slice(1).forEach((part, index) => { node.props['zipText' + (index + 1)] = part.value; });
    } else if (!children.length && /^(h[1-6]|p|span|button|a|label|strong|em|textarea)$/.test(tag)) {
      node.content = '';
    }
    initial[id] = node;
    const span: Original = {
      start: loc?.startTag?.startOffset ?? bodyStart,
      inner: loc?.startTag?.endOffset ?? bodyStart,
      endInner: Math.min(loc?.endTag?.startOffset ?? loc?.endOffset ?? limit, limit),
      end: Math.min(loc?.endOffset ?? limit, limit),
      attributes: loc?.attrs, texts: texts.map(part => part.sourceCodeLocation!),
    };
    spans.set(id, span);
    let cursor = span.inner;
    for (const child of children) {
      const location = child.sourceCodeLocation!;
      if (location.startOffset < cursor || location.startTag!.endOffset > span.endInner) continue;
      node.children.push(visit(child, id, span.endInner));
      cursor = Math.min(location.endOffset, span.endInner);
    }
    return id;
  }
  visit(body, null, bodyEnd);

  function render(nodes: NodesMap, mark = false) {
    function write(id: string): string {
      const node = nodes[id];
      const origin = node.props.zipOrigin;
      const original = origin ? initial[origin] : undefined;
      const span = origin ? spans.get(origin) : undefined;
      const tag = original?.props.htmlTag ?? newTags[node.type];
      if (!tag) throw new Error('Nieobsługiwany typ warstwy.');
      const marker = mark && id !== 'root' ? ` data-zip-canvas="${id}"` : '';
      const before = original ? attributes(original) : {};
      const after = attributes(node);
      const changes = Object.keys({ ...before, ...after }).filter(key => before[key] !== after[key]);
      let start = span ? source.slice(span.start, span.inner) : `<${tag}>`;
      const implicit = !start;
      if (implicit && changes.length) start = '<body>';
      let additions = marker;
      const patches: { from: number; to: number; value: string }[] = [];
      for (const key of changes) {
        const value = after[key] === undefined ? '' : `${key}="${escapeHtmlAttr(after[key])}"`;
        const range = span?.attributes?.[key];
        if (range && span) patches.push({ from: range.startOffset - span.start, to: range.endOffset - span.start, value });
        else if (value) additions += ' ' + value;
      }
      for (const patch of patches.sort((a, b) => b.from - a.from)) {
        start = start.slice(0, patch.from) + patch.value + start.slice(patch.to);
      }
      if (additions) start = start.replace(/^<[^\s/>]+/, match => match + additions);
      if (!span || !original) {
        if (tag === 'img' || tag === 'input') return start;
        return start + escapeHtmlText(node.content ?? '') + node.children.map(write).join('') + `</${tag}>`;
      }

      let part = 0;
      const gap = (from: number, to: number) => {
        let result = '';
        while (part < span.texts.length && span.texts[part].endOffset <= to) {
          const text = span.texts[part];
          const value = part ? node.props['zipText' + part] : node.content;
          const previous = part ? original.props['zipText' + part] : original.content;
          if (text.startOffset >= from && value !== previous) {
            result += source.slice(from, text.startOffset) + escapeHtmlText(value ?? '');
            from = text.endOffset;
          }
          part++;
        }
        return result + source.slice(from, to);
      };
      let inner = !span.texts.length && node.content ? escapeHtmlText(node.content) : '';
      // Only surviving children take up old slots. Inserting a new sibling
      // must not push the next element past intervening scripts or text.
      const slots = new Map<string, string>();
      for (const child of node.children) {
        const key = nodes[child].props.zipOrigin;
        if (key && initial[key].parentId === original.id && (child === key || !slots.has(key))) {
          slots.set(key, child);
        }
      }
      const retained = new Set(slots.values());
      let cursor = span.inner;
      let index = 0;
      for (const child of original.children) {
        const slot = spans.get(child)!;
        inner += gap(cursor, slot.start);
        cursor = slot.end;
        if (!slots.has(child)) continue;
        while (index < node.children.length) {
          const next = node.children[index++];
          inner += write(next);
          if (retained.has(next)) break;
        }
      }
      const lastText = span.texts.at(-1)?.endOffset;
      if (lastText && lastText > cursor && lastText <= span.endInner) {
        inner += gap(cursor, lastText);
        cursor = lastText;
      }
      for (; index < node.children.length; index++) inner += write(node.children[index]);
      inner += gap(cursor, span.endInner);
      return start + inner + (implicit && start ? '</body>' : source.slice(span.endInner, span.end));
    }
    const root = spans.get('root')!;
    const result = source.slice(0, root.start) + write('root') + source.slice(root.end);
    const css = nodes.root.props.pageCss;
    return css ? appendPageStyles(result, css) : result;
  }

  function renderArchive(nodes: NodesMap, mark: boolean) {
    const result = render(nodes, mark);
    if (result === source) return site;
    return { ...site, files: new Map(site.files).set(page, result) };
  }

  const baseTag = html?.childNodes.find((n): n is Html.Element => n.nodeName === 'head')
    ?.childNodes.find((n): n is Html.Element => n.nodeName === 'base');
  const href = baseTag?.attrs.find(attr => attr.name === 'href')?.value;
  const base = href && sitePath(site, page, href) || page;
  const images = Array.from(site.files.keys()).filter(path => mediaType(path).startsWith('image/'))
    .map(path => ({ path, src: relativePath(base, path) }));
  return {
    page, initial, images, zip: /\.zip$/i.test(site.name),
    imageSource(src: string) {
      const file = sitePath(site, base, src);
      return images.find(image => image.path === file)?.src ?? '';
    },
    archive: (nodes: NodesMap) => renderArchive(nodes, false),
    preview: (nodes: NodesMap) => sitePreview(renderArchive(nodes, true), page, 'canvas').html,
  };
}

export type SitePage = ReturnType<typeof createSitePage>;
