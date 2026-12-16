import DOMPurify from 'dompurify';
import { parser as cssParser } from '@lezer/css';
import type { NodesMap } from '../types/editor';
import { reconcilePage } from './pageSource';
import { validatePageCss } from './pageSyntax';

// Page CSS runs in an @scope rooted at the canvas layer. Only change selectors,
// leaving class names, URLs, comments and quoted declaration values intact.
export function pageStyles(css: string) {
  let result = '';
  let offset = 0;
  cssParser.parse(css).iterate({
    enter({ name, from, to }) {
      if (name === 'ImportStatement') {
        result += css.slice(offset, from);
      } else {
        const documentRoot = (name === 'TagSelector' || name === 'PseudoClassSelector')
          && /^(body|html|:root)$/i.test(css.slice(from, to));
        const bodyPath = (name === 'DescendantSelector' || name === 'ChildSelector')
          && /^html\s*(?:>|\s)\s*body$/i.test(css.slice(from, to));
        if (!documentRoot && !bodyPath) return;
        result += css.slice(offset, from) + ':scope';
      }
      offset = to;
      return false;
    },
  });
  result += css.slice(offset);
  validatePageCss(result);
  return result;
}

export async function readHtmlFile(file: File): Promise<NodesMap> {
  if (!/\.html?$/i.test(file.name)) throw new Error('Wybierz plik .html lub .htm.');
  if (file.size > 5 * 1024 * 1024) throw new Error('Maksymalny rozmiar pliku HTML to 5 MB.');
  const html = await file.text();
  if (!html.trim()) throw new Error('Plik HTML jest pusty.');

  // Sanitize before converting to layers, including markup inside custom code blocks.
  const doc = DOMPurify.sanitize(html, {
    WHOLE_DOCUMENT: true, RETURN_DOM: true,
    FORBID_TAGS: ['template', 'link', 'base', 'meta'],
    FORBID_ATTR: ['data-node-id', 'data-code-block', 'data-studio-escaped', 'data-studio-hidden', 'data-studio-grid'],
  });
  const body = doc?.querySelector('body');
  if (!doc || !body) throw new Error('Nie znaleziono treści strony.');
  const css = Array.from(doc.querySelectorAll('style'), style => {
    const rules = style.textContent ?? '';
    style.remove();
    return style.media ? `@media ${style.media} { ${rules} }` : rules;
  }).join('\n');
  if (!body.children.length && !body.textContent?.trim()) throw new Error('Brak treści do zaimportowania.');

  const root = body.ownerDocument.createElement('div');
  for (const attr of Array.from(body.attributes)) root.setAttribute(attr.name, attr.value);
  root.setAttribute('data-node-id', 'root');
  while (body.firstChild) root.appendChild(body.firstChild);
  // Start with a clean root so the previous page's scripts and styles cannot carry over.
  const empty: NodesMap = {
    root: { id: 'root', name: file.name, type: 'Container', parentId: null, children: [], props: {} },
  };
  const { nodes } = reconcilePage(empty, root.outerHTML);
  if (css.trim()) nodes.root.props.pageCss = pageStyles(css);
  return nodes;
}
