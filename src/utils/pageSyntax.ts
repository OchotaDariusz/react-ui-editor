import type { SyntaxNode } from '@lezer/common';
import { parser as cssParser } from '@lezer/css';
import { parser as htmlParser } from '@lezer/html';
import { HTML_ENTITIES } from '@xmldom/xmldom/lib/entities.js';

export class SourceError extends Error {
  readonly offset: number;

  constructor(message: string, offset: number) {
    super(message);
    this.name = 'SourceError';
    this.offset = offset;
  }
}

interface SourceRange {
  from: number;
  to: number;
}

export interface MarkupElement extends SourceRange {
  kind: 'element';
  tag: string;
  attrs: Record<string, string>;
  children: MarkupPart[];
  innerFrom: number;
  innerTo: number;
}

export type MarkupPart =
  | MarkupElement
  | (SourceRange & { kind: 'text' | 'comment'; value: string });

function decodeReferences(value: string) {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z][\da-z]+);/gi, (whole, name: string) => {
    if (!name.startsWith('#')) {
      return Object.hasOwn(HTML_ENTITIES, name) ? HTML_ENTITIES[name] : whole;
    }
    const code = name[1].toLowerCase() === 'x'
      ? parseInt(name.slice(2), 16)
      : Number(name.slice(1));
    if (code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return '\ufffd';
    return String.fromCodePoint(code);
  });
}

function readAttributes(source: string, opener: SyntaxNode) {
  const entries = new Map<string, string>();
  for (const attr of opener.getChildren('Attribute')) {
    const key = attr.getChild('AttributeName');
    if (!key) throw new SourceError('Expected an attribute name.', attr.from);
    const name = source.slice(key.from, key.to).toLowerCase();
    if (entries.has(name)) throw new SourceError('Duplicate attribute "' + name + '".', key.from);
    const quoted = attr.getChild('AttributeValue');
    const bare = attr.getChild('UnquotedAttributeValue');
    const raw = quoted ? source.slice(quoted.from + 1, quoted.to - 1)
      : bare ? source.slice(bare.from, bare.to) : '';
    entries.set(name, decodeReferences(raw));
  }
  return Object.fromEntries(entries);
}

function readElement(source: string, element: SyntaxNode, depth: number): MarkupElement {
  const opener = element.firstChild;
  const name = opener?.getChild('TagName');
  if (!opener || !name) throw new SourceError('Expected a complete start tag.', element.from);
  const tag = source.slice(name.from, name.to).toLowerCase();
  const closer = element.getChild('CloseTag');
  if (opener.name !== 'SelfClosingTag' && !closer) {
    throw new SourceError('Add the missing </' + tag + '> end tag.', element.from);
  }
  return {
    kind: 'element', tag, attrs: readAttributes(source, opener),
    from: element.from, to: element.to, innerFrom: opener.to, innerTo: closer?.from ?? opener.to,
    children: readParts(source, element, depth + 1),
  };
}

function readParts(source: string, parent: SyntaxNode, depth: number): MarkupPart[] {
  if (depth > 256) throw new SourceError('Reduce nesting to 256 elements or fewer.', parent.from);
  const parts: MarkupPart[] = [];
  for (let child = parent.firstChild; child; child = child.nextSibling) {
    const { from, to, name } = child;
    if (name === 'OpenTag' || name === 'SelfClosingTag' || name === 'CloseTag' || name === 'DoctypeDecl') continue;
    if (name === 'Element') {
      parts.push(readElement(source, child, depth));
    } else if (name === 'Comment') {
      parts.push({ kind: 'comment', value: source.slice(from + 4, to - 3), from, to });
    } else {
      const raw = source.slice(from, to);
      const value = name === 'ScriptText' || name === 'StyleText' ? raw : decodeReferences(raw);
      const last = parts.at(-1);
      if (last?.kind === 'text' && last.to === from) {
        last.value += value;
        last.to = to;
      } else {
        parts.push({ kind: 'text', value, from, to });
      }
    }
  }
  return parts;
}

export function parseMarkup(source: string): MarkupPart[] {
  const tree = htmlParser.parse(source);
  tree.iterate({
    enter(node) {
      if (node.type.isError || node.name === 'IncompleteTag' || node.name === 'IncompleteCloseTag') {
        throw new SourceError('Check for an unfinished tag, attribute or comment.', node.from);
      }
      if (node.name === 'MismatchedCloseTag') {
        throw new SourceError('Unexpected ' + source.slice(node.from, node.to) + ' end tag.', node.from);
      }
    },
  });
  return readParts(source, tree.topNode, 0);
}

export function validatePageCss(source: string): void {
  const closingStyle = source.search(/<\/style\b/i);
  if (closingStyle !== -1) throw new SourceError('Enter CSS without <style> tags.', closingStyle);
  cssParser.parse(source).iterate({
    enter(node) {
      if (node.type.isError) {
        throw new SourceError('Check the CSS selector, declaration or matching braces.', node.from);
      }
      if (node.name === 'Comment' && source.slice(node.to - 2, node.to) !== '*/') {
        throw new SourceError('Close the CSS comment with */.', node.from);
      }
      if (node.name === 'Declaration' && node.node.lastChild?.name === ':') {
        throw new SourceError('Enter a value for this CSS property.', node.to);
      }
      if (node.name === 'ImportStatement') {
        throw new SourceError('Page styles cannot import external stylesheets.', node.from);
      }
    },
  });
}
