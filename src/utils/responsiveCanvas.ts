import { parser as cssParser } from '@lezer/css';
import type { SyntaxNode } from '@lezer/common';

/** Canvas-only aliases keep browser media queries off artboard elements.
 * Original class names remain in the document model and every code export. */
const VIEWPORT_VARIANT = /^(?:(?:max-)?(?:sm|md|lg|xl|2xl)|(?:min|max)-\[[^\]]+\])$/;
export const CANVAS_CONTAINER_NAME = 'studio-canvas';

export function isResponsiveClass(token: string): boolean {
  let depth = 0;
  let start = 0;
  for (let index = 0; index < token.length; index++) {
    if (token[index] === '\\') { index++; continue; }
    if (token[index] === '[' || token[index] === '(') depth++;
    if (token[index] === ']' || token[index] === ')') depth--;
    if (token[index] === ':' && depth === 0) {
      if (VIEWPORT_VARIANT.test(token.slice(start, index))) return true;
      start = index + 1;
    }
  }
  return false;
}

export function canvasClassName(className = '', namespace = 'studio'): string {
  return className.split(/\s+/).filter(Boolean).map((token) => isResponsiveClass(token) ? `${namespace}-${token}` : token).join(' ');
}

/** Only width queries can be evaluated against an artboard. Preserve hover,
 * reduced-motion, print and other device queries as media queries. */
export function containerCondition(condition: string): string | null {
  const widthCondition = condition.trim().replace(/^(?:only\s+)?(?:screen|all)\s+and\s+/i, '');
  const length = '[\\d.]+(?:px|rem|em)';
  const widthFeature = `\\(\\s*(?:(?:min-|max-)?width\\s*[:<>=]+\\s*${length}|${length}\\s*[<>=]+\\s*width(?:\\s*[<>=]+\\s*${length})?)\\s*\\)`;
  return new RegExp(`^${widthFeature}(?:\\s+and\\s+${widthFeature})*$`, 'i').test(widthCondition) ? widthCondition : null;
}

/** Split only outside selectors' arguments, arbitrary values and quoted strings. */
function splitTopLevel(value: string, separator: ',' | ' and '): string[] {
  const parts: string[] = [];
  let start = 0;
  let depth = 0;
  let quote = '';
  for (let index = 0; index < value.length; index++) {
    const character = value[index];
    if (character === '\\') { index++; continue; }
    if (quote) {
      if (character === quote) quote = '';
      continue;
    }
    if (character === '"' || character === "'") { quote = character; continue; }
    if (character === '(' || character === '[') depth++;
    if (character === ')' || character === ']') depth--;
    if (depth === 0 && value.slice(index, index + separator.length).toLowerCase() === separator) {
      parts.push(value.slice(start, index).trim());
      start = index + separator.length;
      index = start - 1;
    }
  }
  parts.push(value.slice(start).trim());
  return parts;
}

function wrapMediaCondition(condition: string, children: string): string {
  // Conjunctions allow width and device constraints to be evaluated independently.
  // Preserve disjunctions verbatim rather than changing their boolean meaning.
  const terms = splitTopLevel(condition, ' and ');
  const widthTerms = terms.filter((term) => containerCondition(term));
  if (!widthTerms.length || /\bnot\b/i.test(condition) || splitTopLevel(condition, ',').length > 1) {
    return `@media ${condition} {\n${children}\n}`;
  }
  const mediaTerms = terms.filter((term) => !containerCondition(term));
  if (mediaTerms.some((term) => /\bwidth\b|\bor\b/i.test(term))) {
    return `@media ${condition} {\n${children}\n}`;
  }
  let result = `@container ${CANVAS_CONTAINER_NAME} ${widthTerms.join(' and ')} {\n${children}\n}`;
  const deviceCondition = mediaTerms.filter((term) => term.toLowerCase() !== 'all').join(' and ');
  if (deviceCondition) result = `@media ${deviceCondition} {\n${result}\n}`;
  return result;
}

/** The page CSS editor stores real media rules. Only the canvas uses named
 * container queries so the preview tracks its width on any monitor. */
export function canvasPageCss(css: string): string {
  if (!/@media\b/i.test(css)) return css;
  const rewrite = (parent: SyntaxNode): string => {
    let output = '';
    let position = parent.from;
    for (let child = parent.firstChild; child; child = child.nextSibling) {
      if (!child.firstChild) continue;
      output += css.slice(position, child.from);
      const block = child.name === 'MediaStatement' ? child.getChild('Block') : null;
      if (block) {
        const condition = css.slice(child.firstChild.to, block.from).trim();
        const body = rewrite(block).slice(1, -1);
        output += wrapMediaCondition(condition, body);
      } else {
        output += rewrite(child);
      }
      position = child.to;
    }
    return output + css.slice(position, parent.to);
  };
  return rewrite(cssParser.parse(css).topNode);
}

export interface CanvasCssRule {
  cssText: string;
  selectorText?: string;
  conditionText?: string;
  type?: number;
  style?: { cssText: string };
  cssRules?: ArrayLike<CanvasCssRule>;
}

export function buildResponsiveCanvasCss(rules: ArrayLike<CanvasCssRule>, aliases: ReadonlyMap<string, string>): string {
  if (!aliases.size) return '';
  const escapedKeys = [...aliases.keys()].sort((a, b) => b.length - a.length).map((key) => key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const matcher = new RegExp(`(${escapedKeys.join('|')})(?![\\w\\-\\\\])`, 'g');
  const visit = (rule: CanvasCssRule, include = false): string => {
    if (rule.selectorText !== undefined) {
      let matched = false;
      const rewrittenSelectors = splitTopLevel(rule.selectorText, ',').map((part) => {
        let partMatched = false;
        const selector = part.replace(matcher, (key) => {
          matched = partMatched = true;
          return aliases.get(key)!;
        });
        return { selector, matched: partMatched };
      });
      const selector = rewrittenSelectors.filter((part) => include || !matched || part.matched).map((part) => part.selector).join(', ');
      const children = Array.from(rule.cssRules ?? []).map((child) => visit(child, include || matched)).filter(Boolean).join('\n');
      if (!include && !matched && !children) return '';
      return `${selector} { ${include || matched ? rule.style?.cssText ?? '' : ''}\n${children}\n}`;
    }
    if (rule.cssRules) {
      const children = Array.from(rule.cssRules).map((child) => visit(child, include)).filter(Boolean).join('\n');
      if (!children) return '';
      if (rule.type === 4 && rule.conditionText) return wrapMediaCondition(rule.conditionText, children);
      const header = rule.cssText.slice(0, rule.cssText.indexOf('{')).trim();
      return `${header} {\n${children}\n}`;
    }
    return include ? rule.cssText : '';
  };
  return Array.from(rules).map((rule) => visit(rule)).filter(Boolean).join('\n');
}
