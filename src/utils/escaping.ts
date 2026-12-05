/**
 * Shared escaping utilities for HTML, XML, SVG, and JSX code generation.
 */

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeXml(value: string): string {
  return escapeHtmlAttr(value).replace(/'/g, '&apos;');
}

export function escapeJsxText(value: string): string {
  return escapeHtmlText(value)
    .replace(/\{/g, '&#123;')
    .replace(/\}/g, '&#125;');
}
