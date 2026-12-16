import { parser as cssParser } from '@lezer/css';
import type { DefaultTreeAdapterTypes as Html } from 'parse5';

export function mapCssUrls(source: string, resolve: (value: string) => string) {
  let output = '';
  let offset = 0;
  cssParser.parse(source).iterate({
    enter({ name, node, from: start, to: end }) {
      const imported = name === 'StringLiteral' && node.parent?.name === 'ImportStatement';
      if (!imported && name !== 'CallLiteral') return;
      const raw = source.slice(start, end);
      if (!imported && !/^url\(/i.test(raw)) return;
      const value = (imported ? raw : raw.slice(4, -1)).trim().replace(/^(['"])(.*)\1$/, '$2');
      const url = resolve(value);
      if (url !== value) {
        output += source.slice(offset, start) + 'url("' + url.replaceAll('"', '%22') + '")';
        offset = end;
      }
      return false;
    },
  });
  return output + source.slice(offset);
}

export function elements(parent: Html.ParentNode, visit: (element: Html.Element) => void) {
  for (const node of parent.childNodes) {
    if (!('tagName' in node)) continue;
    visit(node);
    elements('content' in node ? node.content : node, visit);
  }
}
