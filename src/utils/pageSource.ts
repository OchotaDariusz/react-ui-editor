import type { EditorNode, NodesMap, NodeType } from '../types/editor';
import { escapeHtmlAttr, escapeHtmlText } from './escaping';
import { generateId, isContainerNodeType } from './editorLogic';
import { isNodeLockedInTree } from './alignAndLock';
import {
  containerTag, headingTag, textTag, CONTAINER_TAGS, HEADING_TAGS, TEXT_TAGS,
} from './pageRendering';
import { parseMarkup, SourceError, type MarkupElement, type MarkupPart } from './pageSyntax';

export interface SourceRange {
  id: string;
  from: number;
  to: number;
  openEnd: number;
}

export interface PageSource {
  html: string;
  ranges: SourceRange[];
}

const defaults: Record<NodeType, string> = {
  Container: 'div', Grid: 'div', Heading: 'h2', Text: 'p', Badge: 'span',
  Input: 'input', Image: 'img', Button: 'button', Icon: 'i', CodeBlock: 'div',
};

function tagOf(node: EditorNode) {
  if (isContainerNodeType(node.type)) return containerTag(node);
  if (node.type === 'Heading') return headingTag(node);
  if (node.type === 'Text') return textTag(node);
  return defaults[node.type];
}

function sourceAttributes(node: EditorNode) {
  const attrs: Record<string, string> = { 'data-node-id': node.id };
  if (node.type === 'Grid') attrs['data-studio-grid'] = '';
  if (node.type === 'CodeBlock') attrs['data-code-block'] = '';
  if (node.type === 'Icon') attrs['data-icon'] = node.props.iconName || 'Star';
  if (node.hidden) attrs['data-studio-hidden'] = '';
  if (node.props.className) attrs.class = node.props.className;
  if (node.customStyleCss && node.htmlAttrs?.style === undefined) attrs.style = node.customStyleCss;
  if (node.type === 'Image' && node.props.src) attrs.src = node.props.src;
  if (node.type === 'Input' && node.props.placeholder) attrs.placeholder = node.props.placeholder;
  for (const [key, value] of Object.entries(node.htmlAttrs ?? {})) {
    if (!(key in attrs) && typeof value === 'string') attrs[key] = value;
  }
  return Object.entries(attrs).map(([name, value]) => ` ${name}="${escapeHtmlAttr(value)}"`).join('');
}

export function serializePage(nodes: NodesMap): PageSource {
  const ranges: SourceRange[] = [];
  let html = '';
  function write(id: string, indent: string) {
    const node = nodes[id];
    const tag = tagOf(node);
    const from = html.length + indent.length;
    let block = node.type === 'CodeBlock' ? node.props.codeHtml || '' : '';
    let encoding = '';
    // A block edited independently can contain an unfinished fragment. Keep the rest of the page editable.
    if (block) {
      try { parseMarkup(block); }
      catch {
        encoding = ' data-studio-escaped=""';
        block = escapeHtmlText(block);
      }
    }
    html += `${indent}<${tag}${sourceAttributes(node)}${encoding}>`;
    const openEnd = html.length;
    if (node.type !== 'Image' && node.type !== 'Input') {
      if (isContainerNodeType(node.type)) {
        for (const child of node.children) {
          html += '\n';
          write(child, indent + '  ');
        }
        if (node.children.length) html += '\n' + indent;
      } else if (node.type === 'CodeBlock') {
        html += block;
      } else if (node.type !== 'Icon') {
        html += escapeHtmlText(node.content || '');
      }
      html += `</${tag}>`;
    }
    ranges.push({ id, from, to: html.length, openEnd });
  }
  write('root', '');
  return { html, ranges };
}

export function sourceNodeAt(ranges: SourceRange[], offset: number) {
  return ranges.find(range => range.from <= offset && offset < range.to)?.id;
}

const tagTypes = new Map<string, NodeType>([
  ...CONTAINER_TAGS.map(tag => [tag, 'Container'] as const),
  ...TEXT_TAGS.map(tag => [tag, 'Text'] as const),
  ...HEADING_TAGS.map(tag => [tag, 'Heading'] as const),
  ['button', 'Button'], ['span', 'Badge'], ['input', 'Input'], ['img', 'Image'],
]);

function elementType(element: MarkupElement, existing?: EditorNode): NodeType {
  const { tag, attrs, children } = element;
  if ('data-code-block' in attrs) return 'CodeBlock';
  if (tag === 'i' && 'data-icon' in attrs) return 'Icon';
  const type = tagTypes.get(tag);
  if (type === 'Container') {
    return 'data-studio-grid' in attrs || (!existing && attrs.class?.split(/\s+/).includes('grid'))
      ? 'Grid' : 'Container';
  }
  if (!type || children.some(child => child.kind !== 'text')) return 'CodeBlock';
  return type;
}

const internal = new Set([
  'class', 'data-node-id', 'data-studio-hidden', 'data-studio-grid', 'data-code-block', 'data-studio-escaped',
]);

function applyAttributes(node: EditorNode, element: MarkupElement) {
  const { attrs } = element;
  const htmlAttrs: Record<string, string> = {};
  if (attrs.class || node.props.className !== undefined) node.props.className = attrs.class || '';
  if ('data-studio-hidden' in attrs) node.hidden = true;
  else if (node.hidden) delete node.hidden;
  for (const [key, value] of Object.entries(attrs)) {
    if (/^(href|src|action|formaction|xlink:href)$/i.test(key) && /^(javascript|vbscript):/i.test(value.replace(/[\s\x00-\x1f]/g, ''))) {
      throw new SourceError('Use a regular URL and put JavaScript in the JS tab.', element.from);
    }
    if (internal.has(key) || (node.type === 'Icon' && key === 'data-icon') ||
        (node.type === 'Image' && key === 'src') || (node.type === 'Input' && key === 'placeholder')) continue;
    if (!/^[a-zA-Z_:][a-zA-Z0-9_.:-]*$/.test(key) ||
        /^(on.*|ref|key|dangerouslysetinnerhtml|srcdoc|classname|children|__proto__|constructor|prototype)$/i.test(key)) {
      throw new SourceError(`Unsupported attribute “${key}”. Use the JS tab for event handlers.`, element.from);
    }
    htmlAttrs[key] = value;
  }
  // Keep inspector declarations in their original field, without doubling CSS on export.
  if (node.customStyleCss && node.htmlAttrs?.style === undefined) {
    if (htmlAttrs.style) node.customStyleCss = htmlAttrs.style;
    else delete node.customStyleCss;
    delete htmlAttrs.style;
  }
  if (Object.keys(htmlAttrs).length) node.htmlAttrs = htmlAttrs;
  else if (node.htmlAttrs && Object.keys(node.htmlAttrs).length) delete node.htmlAttrs;
  if (node.type === 'Image' && (attrs.src !== undefined || node.props.src !== undefined)) {
    node.props.src = attrs.src ?? '';
  }
  if (node.type === 'Input' && (attrs.placeholder !== undefined || node.props.placeholder !== undefined)) {
    node.props.placeholder = attrs.placeholder ?? '';
  }
  if (node.type === 'Icon') node.props.iconName = attrs['data-icon'] || 'Star';
}

function nativeNode(element: MarkupElement, id: string, parentId: string | null, old: EditorNode | undefined, html: string): EditorNode {
  const type = elementType(element, old);
  const same = old && (old.type === type || (isContainerNodeType(type) && isContainerNodeType(old.type)));
  const node: EditorNode = same
    ? { ...old, type, props: { ...old.props }, parentId, children: [] }
    : { id, parentId, type, name: old?.name ?? (element.attrs.id || type), props: {}, children: [] };
  if (old && !same) {
    if (old.comments) node.comments = old.comments;
    if (old.themeOverrides) node.themeOverrides = old.themeOverrides;
    if (old.customStyleCss) node.customStyleCss = old.customStyleCss;
    if (old.hidden) node.hidden = true;
  }
  if (type === 'CodeBlock' && !('data-code-block' in element.attrs)) {
    if (old?.children.length) throw new SourceError('Keep visual children inside a layout element.', element.from);
    node.props.className = 'w-full min-h-[100px]';
    node.props.codeHtml = html.slice(element.from, element.to);
    return node;
  }
  applyAttributes(node, element);
  if (type === 'CodeBlock') {
    const [content] = element.children;
    node.props.codeHtml = 'data-studio-escaped' in element.attrs && element.children.length === 1 && content.kind === 'text'
      ? content.value
      : html.slice(element.innerFrom, element.innerTo);
  } else if (type === 'Icon') {
    if (element.children.length) throw new SourceError('An icon cannot contain child elements.', element.innerFrom);
  } else {
    if (element.tag !== defaults[type]) node.props.htmlTag = element.tag;
    else if (node.props.htmlTag && node.props.htmlTag !== element.tag) delete node.props.htmlTag;
    if (['Heading', 'Text', 'Badge', 'Button'].includes(type)) {
      const content = element.children.map(child => child.kind === 'text' ? child.value : '').join('');
      if (content || node.content !== undefined) node.content = content;
    }
  }
  return node;
}

function visibleParts(parts: MarkupPart[]) {
  return parts.filter(part => part.kind !== 'text' || part.value.trim());
}

function pageParts(parts: MarkupPart[]) {
  const top = visibleParts(parts);
  const first = top[0];
  if (first?.kind !== 'element' || top.length !== 1) return top;
  if (first.tag === 'body') return visibleParts(first.children);
  if (first.tag !== 'html') return top;
  const body = first.children.find(part => part.kind === 'element' && part.tag === 'body');
  if (body?.kind !== 'element') throw new SourceError('Add a <body> or paste the page content directly.', first.from);
  for (const part of visibleParts(first.children)) {
    if (part === body) continue;
    if (part.kind !== 'element' || part.tag !== 'head' || visibleParts(part.children).length) {
      throw new SourceError('Paste the body only. Edit styles in CSS and behavior in JS.', part.from);
    }
  }
  return visibleParts(body.children);
}

export function reconcilePage(previous: NodesMap, html: string, makeId = generateId) {
  const parts = pageParts(parseMarkup(html));
  const next: NodesMap = {};
  const ranges: SourceRange[] = [];
  const first = parts[0];
  const explicitRoot = first?.kind === 'element' && first.attrs['data-node-id'] === 'root';
  if (explicitRoot && parts.length > 1) throw new SourceError('Move this element inside the page root.', parts[1].from);
  const reserved = new Set<string>();
  function collectIds(items: MarkupPart[]) {
    for (const item of items) {
      if (item.kind !== 'element') continue;
      const id = item.attrs['data-node-id'];
      if (id !== undefined) {
        if (!id || id in Object.prototype || /["'\\\s<>]/.test(id) || reserved.has(id)) {
          throw new SourceError(`Invalid or duplicate data-node-id “${id}”. Remove the ID on a copy.`, item.from);
        }
        reserved.add(id);
      }
      if (!('data-code-block' in item.attrs)) collectIds(item.children);
    }
  }
  collectIds(parts);
  const freshId = () => {
    let id = makeId();
    while (id in previous || id in next || reserved.has(id)) id = makeId();
    return id;
  };

  function read(part: MarkupPart, parent: EditorNode | null, index: number) {
    const element = part.kind === 'element' ? part : undefined;
    const explicit = element?.attrs['data-node-id'];
    if (explicit === 'root' && parent) throw new SourceError('The page root cannot be nested.', part.from);
    const sibling = parent && previous[parent.id]?.children[index];
    const candidate = sibling && !reserved.has(sibling) && !(sibling in next) ? previous[sibling] : undefined;
    const reuse = candidate && element && tagOf(candidate) === element.tag && candidate.type === elementType(element, candidate);
    const id = explicit ?? (reuse ? candidate.id : freshId());
    const old = previous[id];
    let node: EditorNode;
    if (element) {
      if (['script', 'style', 'head', 'body', 'html', 'base', 'link', 'meta'].includes(element.tag)) {
        throw new SourceError('Edit page content here. Use the CSS and JS tabs for styles and scripts.', part.from);
      }
      node = nativeNode(element, id, parent?.id ?? null, old, html);
    } else {
      node = part.kind === 'text'
        ? { id, name: 'Text', type: 'Badge', content: part.value, parentId: parent!.id, props: {}, children: [] }
        : { id, name: 'Comment', type: 'CodeBlock', parentId: parent!.id, props: { className: 'hidden', codeHtml: html.slice(part.from, part.to) }, children: [] };
    }
    if (!parent && !isContainerNodeType(node.type)) throw new SourceError('The page root must be a layout element.', part.from);
    next[id] = node;
    if (element && isContainerNodeType(node.type)) {
      node.children = visibleParts(element.children).map((child, position) => read(child, node, position));
    }
    ranges.push({ id, from: part.from, to: part.to, openEnd: element?.innerFrom ?? part.to });
    return id;
  }

  if (explicitRoot) read(first, null, 0);
  else {
    const root = { ...previous.root, children: [] as string[] };
    next.root = root;
    root.children = parts.map((part, index) => read(part, root, index));
  }

  let changed = Object.keys(previous).length !== Object.keys(next).length;
  for (const old of Object.values(previous)) {
    const node = next[old.id];
    const same = node && JSON.stringify(old) === JSON.stringify(node);
    const locked = isNodeLockedInTree(previous, old.id);
    const moved = locked && old.parentId && previous[old.parentId].children.indexOf(old.id) !== next[old.parentId]?.children.indexOf(old.id);
    if (locked && (!same || moved)) {
      throw new SourceError(`Unlock “${old.name}” on the canvas before changing it.`, ranges.find(range => range.id === old.id)?.from ?? 0);
    }
    if (same) next[old.id] = old;
    else changed = true;
  }
  return { nodes: changed ? next : previous, ranges };
}
