import type { NodesMap, NodeType } from '../types/editor';
import {
  generateNodeJSXMinifiedSnippet,
  generateNodeJSXSnippet,
} from './editorLogic';
import { generateNodeHtmlSnippet } from './exportFormats';
import { generateShadcnReactJsxExport } from './shadcn';
import { generateMuiReactJsxExport } from './materialSupport';

export function selectedJsx(nodes: NodesMap, id: string, pretty = true) {
  const style = nodes.root.projectStyle;
  if (style?.uiFramework === 'shadcn') return generateShadcnReactJsxExport(nodes, style.themeVars, pretty, undefined, '', id);
  if (style?.uiFramework === 'material') return generateMuiReactJsxExport(nodes, style.themeVars, pretty, '', id);
  return pretty ? generateNodeJSXSnippet(nodes, id) : generateNodeJSXMinifiedSnippet(nodes, id);
}

export type NodeExportPreviewFormat = 'jsx' | 'html';

export interface NodeExportPreviewOptions {
  format: NodeExportPreviewFormat;
  minified?: boolean;
  semanticHtml5?: boolean;
}

export interface NodeExportPreviewResult {
  code: string;
  format: NodeExportPreviewFormat;
  nodeName: string;
  nodeType: NodeType | 'Selection';
  selectedCount: number;
  descendantCount: number;
  lineCount: number;
  charCount: number;
  usedIcons: string[];
}

export type MarkupTokenKind = 'plain' | 'tag' | 'attr' | 'string' | 'punct';

export interface MarkupToken {
  kind: MarkupTokenKind;
  text: string;
}

const collectSubtreeMeta = (
  nodes: NodesMap,
  rootId: string
): { descendantCount: number; icons: Set<string> } => {
  const icons = new Set<string>();
  const visited = new Set<string>();
  let descendantCount = 0;

  const walk = (id: string, isRoot: boolean) => {
    if (visited.has(id)) return;
    visited.add(id);
    const node = nodes[id];
    if (!node) return;
    if (!isRoot) descendantCount += 1;
    if (node.type === 'Icon') {
      const clean = (node.props?.iconName || 'Star').replace(
        /[^A-Za-z0-9_]/g,
        ''
      );
      if (clean) icons.add(clean);
    }
    for (const childId of node.children) {
      walk(childId, false);
    }
  };

  walk(rootId, true);
  return { descendantCount, icons };
};

const minifyHtmlSnippet = (html: string): string =>
  html
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('')
    .replace(/>\s+</g, '><');

export const generateSelectedNodeExportPreview = (
  nodes: NodesMap,
  selectedIds: string[],
  options: NodeExportPreviewOptions
): NodeExportPreviewResult => {
  const validIds = selectedIds.filter((id) => Boolean(nodes[id]));
  if (validIds.length === 0) {
    return {
      code: '',
      format: options.format,
      nodeName: '',
      nodeType: 'Container',
      selectedCount: 0,
      descendantCount: 0,
      lineCount: 0,
      charCount: 0,
      usedIcons: [],
    };
  }

  const allIcons = new Set<string>();
  let totalDescendants = 0;

  for (const id of validIds) {
    const meta = collectSubtreeMeta(nodes, id);
    totalDescendants += meta.descendantCount;
    for (const icon of meta.icons) {
      allIcons.add(icon);
    }
  }

  const snippets = validIds.map((id) => {
    if (options.format === 'jsx') {
      return selectedJsx(nodes, id, !options.minified);
    }
    const prettyHtml = generateNodeHtmlSnippet(nodes, id, {
      semanticHtml5: options.semanticHtml5,
    });
    return options.minified ? minifyHtmlSnippet(prettyHtml) : prettyHtml;
  });

  let code: string;
  if (snippets.length === 1) {
    code = snippets[0];
  } else if (options.format === 'jsx') {
    if (options.minified) {
      code = `<>${snippets.join('')}</>`;
    } else {
      const indented = snippets
        .map((snippet) =>
          snippet
            .split('\n')
            .map((line) => `  ${line}`)
            .join('\n')
        )
        .join('\n');
      code = `<>\n${indented}\n</>`;
    }
  } else {
    code = options.minified ? snippets.join('') : snippets.join('\n');
  }

  const firstNode = nodes[validIds[0]];
  const lineCount = code ? code.split('\n').length : 0;

  return {
    code,
    format: options.format,
    nodeName:
      validIds.length > 1
        ? `${validIds.length} zaznaczone elementy`
        : firstNode.name || firstNode.type,
    nodeType: validIds.length > 1 ? 'Selection' : firstNode.type,
    selectedCount: validIds.length,
    descendantCount: totalDescendants,
    lineCount,
    charCount: code.length,
    usedIcons: Array.from(allIcons).sort(),
  };
};

/**
 * Lightweight, React-safe markup tokenizer for rendering syntax-colored HTML/JSX
 * without dangerouslySetInnerHTML.
 */
export const tokenizeMarkupLine = (line: string): MarkupToken[] => {
  const tokens: MarkupToken[] = [];
  let i = 0;

  while (i < line.length) {
    if (line[i] === '<') {
      // Opening or closing tag header
      const closeBracket = line.indexOf('>', i);
      if (closeBracket === -1) {
        tokens.push({ kind: 'plain', text: line.slice(i) });
        break;
      }
      const tagContent = line.slice(i, closeBracket + 1);
      // Tokenize inside <...>
      const innerRe =
        /(<\/?|\/?>)|(\s+)|([a-zA-Z][a-zA-Z0-9_:-]*)(?=\s*=\s*")|("(?:[^"\\]|\\.)*")|((?<=<\/?)[A-Za-z][A-Za-z0-9_:-]*)|(=|[^<>"=\s]+)/g;
      let match: RegExpExecArray | null;
      let cursor = 0;
      while ((match = innerRe.exec(tagContent)) !== null) {
        if (match.index > cursor) {
          tokens.push({
            kind: 'plain',
            text: tagContent.slice(cursor, match.index),
          });
        }
        const [full, punct, ws, attrName, strVal, tagName] = match;
        if (punct) {
          tokens.push({ kind: 'punct', text: punct });
        } else if (ws) {
          tokens.push({ kind: 'plain', text: ws });
        } else if (attrName) {
          tokens.push({ kind: 'attr', text: attrName });
        } else if (strVal) {
          tokens.push({ kind: 'string', text: strVal });
        } else if (tagName) {
          tokens.push({ kind: 'tag', text: tagName });
        } else {
          tokens.push({
            kind: full === '=' ? 'punct' : 'plain',
            text: full,
          });
        }
        cursor = match.index + full.length;
      }
      if (cursor < tagContent.length) {
        tokens.push({ kind: 'plain', text: tagContent.slice(cursor) });
      }
      i = closeBracket + 1;
    } else {
      const nextTag = line.indexOf('<', i);
      if (nextTag === -1) {
        tokens.push({ kind: 'plain', text: line.slice(i) });
        break;
      }
      tokens.push({ kind: 'plain', text: line.slice(i, nextTag) });
      i = nextTag;
    }
  }

  return tokens;
};
