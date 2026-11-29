import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  Minimize2,
  WrapText,
} from 'lucide-react';
import type { NodesMap, TargetFramework } from '../types/editor';
import {
  generateSelectedNodeExportPreview,
  tokenizeMarkupLine,
  type MarkupTokenKind,
  type NodeExportPreviewFormat,
} from '../utils/nodeExportPreview';
import { buildExportFileName, downloadTextFile } from '../utils/exportFormats';

interface ExportPreviewPanelProps {
  nodes: NodesMap;
  selectedIds: string[];
  targetFramework: TargetFramework;
}

const TOKEN_CLASSES: Record<MarkupTokenKind, string> = {
  plain: 'text-slate-200',
  tag: 'text-sky-400',
  attr: 'text-amber-300',
  string: 'text-emerald-300',
  punct: 'text-slate-500',
};

export function ExportPreviewPanel({
  nodes,
  selectedIds,
  targetFramework,
}: ExportPreviewPanelProps) {
  const [format, setFormat] = useState<NodeExportPreviewFormat>(
    targetFramework === 'html5' ? 'html' : 'jsx'
  );
  const [minified, setMinified] = useState(false);
  const [semanticHtml5, setSemanticHtml5] = useState(
    targetFramework === 'html5'
  );
  const [wrapLines, setWrapLines] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setFormat(targetFramework === 'html5' ? 'html' : 'jsx');
    setSemanticHtml5(targetFramework === 'html5');
  }, [targetFramework]);

  const preview = useMemo(
    () =>
      generateSelectedNodeExportPreview(nodes, selectedIds, {
        format,
        minified,
        semanticHtml5,
      }),
    [nodes, selectedIds, format, minified, semanticHtml5]
  );

  const lines = useMemo(
    () => (preview.code ? preview.code.split('\n') : []),
    [preview.code]
  );

  const handleCopyCode = async () => {
    if (!preview.code) return;
    try {
      await navigator.clipboard.writeText(preview.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for restricted iframe clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = preview.code;
      textarea.className = 'fixed opacity-0 pointer-events-none';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const handleDownloadSnippet = () => {
    if (!preview.code) return;
    const ext = format === 'jsx' ? 'jsx' : 'html';
    const fileName = buildExportFileName(preview.nodeName || 'component', ext);
    const mime =
      format === 'jsx'
        ? 'text/javascript;charset=utf-8'
        : 'text/html;charset=utf-8';
    downloadTextFile(preview.code, fileName, mime);
  };

  if (preview.selectedCount === 0) {
    return (
      <div
        data-testid="export-preview-panel"
        className="p-6 flex-1 flex flex-col items-center justify-center text-center gap-2 text-slate-500 dark:text-slate-400"
      >
        <FileCode2 className="w-7 h-7 text-slate-300 dark:text-slate-600" />
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Brak zaznaczonego elementu
        </p>
        <p className="text-[11px] leading-relaxed max-w-[220px]">
          Kliknij dowolny element na płótnie, aby podejrzeć jego czysty kod HTML lub JSX.
        </p>
      </div>
    );
  }

  return (
    <div
      data-testid="export-preview-panel"
      className="p-4 flex-1 overflow-y-auto flex flex-col gap-3.5"
    >
      {/* Selected node header & quiet unboxed metadata */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
            {preview.nodeName}
          </h3>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
            {preview.nodeType}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          <span>
            {preview.descendantCount > 0
              ? `${preview.descendantCount + preview.selectedCount} elem.`
              : '1 elem.'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {preview.lineCount}{' '}
            {preview.lineCount === 1 ? 'linia' : 'linii'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{preview.charCount} zn.</span>
        </div>
      </div>

      {/* Format segmented switch: JSX | HTML */}
      <div
        role="group"
        aria-label="Format podglądu kodu"
        className="grid grid-cols-2 p-1 gap-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200/80 dark:border-slate-800"
      >
        <button
          type="button"
          data-testid="export-preview-format-jsx"
          aria-pressed={format === 'jsx'}
          onClick={() => setFormat('jsx')}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            format === 'jsx'
              ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <Code2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          React JSX
        </button>
        <button
          type="button"
          data-testid="export-preview-format-html"
          aria-pressed={format === 'html'}
          onClick={() => setFormat('html')}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            format === 'html'
              ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <FileCode2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Raw HTML
        </button>
      </div>

      {/* Compact formatting options bar */}
      <div className="flex items-center flex-wrap gap-1.5">
        <button
          type="button"
          data-testid="export-preview-minify-toggle"
          aria-pressed={minified}
          onClick={() => setMinified((prev) => !prev)}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            minified
              ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
              : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <Minimize2 className="w-3 h-3 shrink-0" aria-hidden="true" />
          Minified
        </button>

        {format === 'html' && (
          <button
            type="button"
            data-testid="export-preview-semantic-toggle"
            aria-pressed={semanticHtml5}
            onClick={() => setSemanticHtml5((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              semanticHtml5
                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Semantic HTML5
          </button>
        )}

        <button
          type="button"
          aria-pressed={wrapLines}
          onClick={() => setWrapLines((prev) => !prev)}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            wrapLines
              ? 'bg-slate-200/70 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100'
              : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <WrapText className="w-3 h-3 shrink-0" aria-hidden="true" />
          Zawijaj
        </button>
      </div>

      {/* Code preview block */}
      <div className="rounded-xl bg-slate-950 border border-slate-800 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-3 py-2 bg-slate-900/90 border-b border-slate-800">
          <span className="text-[11px] font-mono text-slate-400">
            {format === 'jsx' ? 'selected-node.jsx' : 'selected-node.html'}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="export-preview-copy-btn"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              {copied ? (
                <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              {copied ? 'Skopiowano' : 'Kopiuj'}
            </button>
            <button
              type="button"
              data-testid="export-preview-download-btn"
              aria-label={`Pobierz kod ${format.toUpperCase()} zaznaczonego elementu`}
              title="Pobierz wycinek kodu"
              onClick={handleDownloadSnippet}
              className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <pre
          data-testid="export-preview-code"
          data-format={format}
          className={`p-3 m-0 font-mono text-[11.5px] leading-relaxed overflow-x-auto max-h-[420px] overflow-y-auto ${
            wrapLines ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
          }`}
        >
          <code>
            {lines.map((line, lineIdx) => {
              const tokens = tokenizeMarkupLine(line);
              return (
                <span key={lineIdx} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="select-none text-slate-600 text-[10px] tabular-nums w-5 text-right shrink-0 pt-[1px]"
                  >
                    {lineIdx + 1}
                  </span>
                  <span className="flex-1 min-w-0">
                    {tokens.length === 0
                      ? '\u00A0'
                      : tokens.map((tok, tokIdx) => (
                          <span key={tokIdx} className={TOKEN_CLASSES[tok.kind]}>
                            {tok.text}
                          </span>
                        ))}
                  </span>
                </span>
              );
            })}
          </code>
        </pre>
      </div>

      {format === 'jsx' && preview.usedIcons.length > 0 && (
        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <span className="block text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
            Wymagany import ikon
          </span>
          <code className="block font-mono text-[11px] text-slate-800 dark:text-slate-200 break-all">
            {`import { ${preview.usedIcons.join(', ')} } from 'lucide-react';`}
          </code>
        </div>
      )}

      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
        Wyświetlany jest wyłącznie kod aktualnie zaznaczonego węzła
        {preview.descendantCount > 0 ? ' wraz z jego elementami potomnymi' : ''}{' '}
        — bez pełnego szablonu strony.
      </p>
    </div>
  );
}
