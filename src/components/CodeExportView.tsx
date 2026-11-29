import { Check, Code, Copy, Download, FileDown, Sparkles } from 'lucide-react';
import type { ExportFormat, TargetFramework } from '../types/editor';
import type { CodePreviewFormat } from '../utils/exportFormats';

interface CodeExportViewProps {
  reactCode: string;
  htmlCode: string;
  svgCode: string;
  activeFormat: CodePreviewFormat;
  onChangeFormat: (format: CodePreviewFormat) => void;
  targetFramework: TargetFramework;
  isPrettier: boolean;
  onTogglePrettier: () => void;
  copied: boolean;
  onCopy: (content: string) => void;
  onDownloadFormat: (format: ExportFormat) => void;
  isExportingPdf: boolean;
}

export function CodeExportView({
  reactCode,
  htmlCode,
  svgCode,
  activeFormat,
  onChangeFormat,
  targetFramework,
  isPrettier,
  onTogglePrettier,
  copied,
  onCopy,
  onDownloadFormat,
  isExportingPdf,
}: CodeExportViewProps) {
  const formatTabs: Array<{
    id: CodePreviewFormat;
    label: string;
    fileName: string;
  }> = [
    { id: 'react', label: 'React (JSX)', fileName: 'GeneratedUI.jsx' },
    {
      id: 'html',
      label: targetFramework === 'html5' ? 'HTML5' : 'HTML',
      fileName: 'index.html',
    },
    { id: 'svg', label: 'SVG', fileName: 'design.svg' },
  ];

  const activeTab =
    formatTabs.find((t) => t.id === activeFormat) || formatTabs[0];

  const displayedCode =
    activeFormat === 'html'
      ? htmlCode
      : activeFormat === 'svg'
        ? svgCode
        : reactCode;

  const isJsxTab = activeFormat === 'react';

  return (
    <div
      className="max-w-4xl mx-auto bg-slate-950 rounded-2xl p-6 shadow-xl border border-slate-800 flex flex-col h-full"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4 pb-3 border-b border-slate-800">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-slate-100 text-sm font-semibold">
            <Code className="w-4 h-4 text-blue-400" />
            <span>{activeTab.fileName}</span>
            <span
              data-testid="code-export-framework-badge"
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                targetFramework === 'html5'
                  ? 'bg-orange-500/15 border-orange-400/40 text-orange-300'
                  : 'bg-blue-500/15 border-blue-400/40 text-blue-300'
              }`}
            >
              {targetFramework === 'html5' ? 'HTML5 Semantyczny' : 'React JSX'}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Format kodu eksportu"
            className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-800"
          >
            {formatTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeFormat === tab.id}
                onClick={() => onChangeFormat(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                  activeFormat === tab.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="prettier-toggle-btn"
            aria-pressed={isPrettier}
            disabled={!isJsxTab}
            onClick={onTogglePrettier}
            title={
              !isJsxTab
                ? 'Formatowanie Prettier dotyczy kodu React (JSX)'
                : isPrettier
                  ? 'Prettier włączony (sformatowany JSX) — kliknij, aby zminimalizować'
                  : 'Format zminimalizowany — kliknij, aby sformatować (Prettier)'
            }
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
              isPrettier && isJsxTab
                ? 'bg-indigo-600/25 border-indigo-400/60 text-indigo-200 hover:bg-indigo-600/35'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Prettier</span>
          </button>

          <button
            type="button"
            onClick={() => onCopy(displayedCode)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copied ? 'Skopiowano!' : 'Kopiuj kod'}
          </button>

          <button
            type="button"
            onClick={() => onDownloadFormat(activeFormat)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <Download className="w-3.5 h-3.5" />
            Pobierz .{activeFormat === 'react' ? 'jsx' : activeFormat}
          </button>

          <button
            type="button"
            disabled={isExportingPdf}
            onClick={() => onDownloadFormat('pdf')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg transition-colors whitespace-nowrap disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <FileDown className="w-3.5 h-3.5 text-rose-400" />
            PDF
          </button>
        </div>
      </div>

      <pre
        data-testid="code-export-pre"
        data-jsx-format={isJsxTab ? (isPrettier ? 'pretty' : 'minified') : activeFormat}
        className={`text-slate-300 font-mono text-xs leading-relaxed overflow-auto flex-1 pb-2 pr-2 ${
          isJsxTab && !isPrettier ? 'whitespace-pre-wrap break-all' : ''
        }`}
      >
        <code>{displayedCode}</code>
      </pre>
    </div>
  );
}
