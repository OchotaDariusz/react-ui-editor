import type { EditorNode } from '../types/editor';
import { codeMarkup } from '../utils/codeWorkspace';
import { escapeHtmlAttr } from '../utils/escaping';

export function CodeBlockPreview({ node }: { node: EditorNode }) {
  const documentHtml = `<!doctype html><meta charset="utf-8"><style>body{margin:0}</style>
    <div data-node-id="${escapeHtmlAttr(node.id)}">${codeMarkup(node.id, node.props)}</div>`;
  return (
    <iframe
      title={`${node.name} static preview`}
      sandbox=""
      tabIndex={-1}
      srcDoc={documentHtml}
      className="absolute inset-0 w-full h-full border-0 pointer-events-none"
    />
  );
}
