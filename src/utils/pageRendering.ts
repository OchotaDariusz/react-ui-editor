import type { EditorNode, NodesMap } from '../types/editor';
import { codeStyles, scriptJson } from './codeWorkspace';
import { escapeHtmlAttr } from './escaping';
import { validatePageCss } from './pageSyntax';

export const CONTAINER_TAGS = [
  'div', 'section', 'article', 'main', 'header', 'footer', 'aside', 'nav',
  'form', 'ul', 'ol', 'li', 'figure', 'fieldset', 'details', 'dialog',
] as const;
export const TEXT_TAGS = [
  'p', 'a', 'label', 'strong', 'em', 'small', 'blockquote', 'pre', 'code', 'summary', 'figcaption',
] as const;
export const HEADING_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;

export const containerTag = (node: EditorNode) =>
  CONTAINER_TAGS.find(tag => tag === node.props.htmlTag) ?? 'div';

export const textTag = (node: EditorNode) =>
  TEXT_TAGS.find(tag => tag === node.props.htmlTag) ?? 'p';

export const headingTag = (node: EditorNode) =>
  HEADING_TAGS.find(tag => tag === node.props.htmlTag) ?? 'h2';

export function pageCssRules(nodes: NodesMap): string {
  const css = nodes.root?.props.pageCss;
  if (typeof css !== 'string' || !css.trim()) return '';
  try {
    validatePageCss(css);
  } catch {
    return '';
  }
  return codeStyles('root', css).replace(/<\/style/gi, '<\\/style');
}

export function pageStyleJsx(nodes: NodesMap, styles = ''): string {
  // An implicit scope uses the style element's parent, even for repeated page IDs.
  const rules = [styles, pageCssRules(nodes)].filter(Boolean).join('\n');
  const css = rules ? `@scope {\n${rules}\n}` : '';
  return css ? `<style>{${scriptJson(css)}}</style>` : '';
}

export function nodeHtmlAttributes(node: EditorNode) {
  const attrs = { ...node.htmlAttrs };
  if (node.type === 'Input' && node.props.placeholder) attrs.placeholder = node.props.placeholder;
  if (node.type === 'Image') {
    if (node.props.src) attrs.src = node.props.src;
    attrs.alt ??= node.name || 'image';
  }
  return attrs;
}

export function formatNodeHtmlAttrs(node: EditorNode) {
  let output = '';
  for (const [name, value] of Object.entries(nodeHtmlAttributes(node))) {
    if (!/^[a-zA-Z_:][a-zA-Z0-9_.:-]*$/.test(name) || typeof value !== 'string') continue;
    if (/^(?:data-node-id|class|classname|ref|on.*)$/i.test(name)) continue;
    output += ` ${name}="${escapeHtmlAttr(value)}"`;
  }
  return output;
}

export function defaultTypeAttr(node: EditorNode) {
  if (node.htmlAttrs?.type !== undefined) return '';
  return node.type === 'Button' ? ' type="button"' : ' type="text"';
}
