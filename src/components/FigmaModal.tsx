import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Figma,
  FileJson,
  FileUp,
  Layers,
  Plus,
  Replace,
  Sparkles,
  X,
} from 'lucide-react';
import type { NodesMap, SeoMetadata, ThemeVariable } from '../types/editor';
import {
  buildExportFileName,
  downloadTextFile,
} from '../utils/exportFormats';
import {
  exportCanvasToFigmaDocument,
  parseFigmaInputToBlueprint,
  SAMPLE_FIGMA_JSON,
  type FigmaImportResult,
} from '../utils/figmaBridge';

export type FigmaModalTab = 'export' | 'import';

interface FigmaModalProps {
  open: boolean;
  initialTab?: FigmaModalTab;
  nodes: NodesMap;
  themeVars: ThemeVariable[];
  seoMeta: SeoMetadata;
  svgCode: string;
  onClose: () => void;
  onApplyFigmaImport: (
    result: FigmaImportResult,
    mode: 'replace' | 'append'
  ) => void;
}

export function FigmaModal({
  open,
  initialTab = 'export',
  nodes,
  themeVars,
  seoMeta,
  svgCode,
  onClose,
  onApplyFigmaImport,
}: FigmaModalProps) {
  const [activeTab, setActiveTab] = useState<FigmaModalTab>(initialTab);
  const [copiedKey, setCopiedKey] = useState<'json' | 'svg' | null>(null);
  const [rawInput, setRawInput] = useState('');
  const [importError, setImportError] = useState('');
  const [parsedPreview, setParsedPreview] = useState<FigmaImportResult | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setCopiedKey(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const figmaDocument = useMemo(
    () => exportCanvasToFigmaDocument(nodes, themeVars, seoMeta),
    [nodes, themeVars, seoMeta]
  );

  const figmaJsonString = useMemo(
    () => JSON.stringify(figmaDocument, null, 2),
    [figmaDocument]
  );

  const totalCanvasNodes = Math.max(0, Object.keys(nodes).length - 1);

  if (!open) return null;

  const handleCopyText = async (text: string, kind: 'json' | 'svg') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback ignored cleanly in restricted iframes
    }
    setCopiedKey(kind);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = null;
      setCopiedKey((curr) => (curr === kind ? null : curr));
    }, 1800);
  };

  const handleParseInput = (value: string) => {
    setRawInput(value);
    if (!value.trim()) {
      setParsedPreview(null);
      setImportError('');
      return;
    }
    try {
      const result = parseFigmaInputToBlueprint(value);
      setParsedPreview(result);
      setImportError('');
    } catch (err) {
      setParsedPreview(null);
      setImportError(
        err instanceof Error
          ? err.message
          : 'Nie udało się rozpoznać struktury Figma.'
      );
    }
  };

  const handleFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      handleParseInput(text);
    } catch {
      setParsedPreview(null);
      setImportError('Nie udało się odczytać wybranego pliku Figma.');
    } finally {
      inputEl.value = '';
    }
  };

  return (
    <div
      data-testid="figma-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="figma-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Figma className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="figma-modal-title"
                className="text-sm font-bold text-slate-900"
              >
                Import / Eksport Figma
              </h2>
              <p className="text-[11px] text-slate-500">
                Przenoś makiety Auto Layout, tokeny motywu oraz wektory SVG w dwie strony
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Zamknij okno Figma"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 border-b border-slate-200 flex items-center gap-2 bg-white">
          <button
            type="button"
            data-testid="figma-tab-export"
            aria-selected={activeTab === 'export'}
            onClick={() => setActiveTab('export')}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'export'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Eksport do Figmy
          </button>
          <button
            type="button"
            data-testid="figma-tab-import"
            aria-selected={activeTab === 'import'}
            onClick={() => setActiveTab('import')}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'import'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Import z Figmy
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {activeTab === 'export' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/60 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Szybkie wklejenie (SVG)
                    </span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                      Ctrl+V w Figmie
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Skopiuj wektorową reprezentację układu i wklej bezpośrednio na płótno Figmy jako edytowalne warstwy.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="figma-copy-svg-btn"
                      onClick={() => void handleCopyText(svgCode, 'svg')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors"
                    >
                      {copiedKey === 'svg' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <ClipboardCopy className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'svg' ? 'Skopiowano SVG!' : 'Kopiuj SVG dla Figmy'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          svgCode,
                          buildExportFileName(seoMeta.title, 'svg'),
                          'image/svg+xml;charset=utf-8'
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      .svg
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Dokument Figma JSON
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {totalCanvasNodes} elem. · {themeVars.length} tokenów
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Pełna struktura DOCUMENT / CANVAS / FRAME z właściwościami Auto Layout i tokenami kolorów.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="figma-copy-json-btn"
                      onClick={() => void handleCopyText(figmaJsonString, 'json')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors"
                    >
                      {copiedKey === 'json' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <FileJson className="w-3.5 h-3.5" />
                      )}
                      {copiedKey === 'json' ? 'Skopiowano JSON!' : 'Kopiuj JSON'}
                    </button>
                    <button
                      type="button"
                      data-testid="figma-download-json-btn"
                      onClick={() =>
                        downloadTextFile(
                          figmaJsonString,
                          buildExportFileName(seoMeta.title, 'figma.json'),
                          'application/json;charset=utf-8'
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      .figma.json
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>Podgląd eksportu Figma Document JSON</span>
                  <span className="font-mono text-slate-400">
                    {buildExportFileName(seoMeta.title, 'figma.json')}
                  </span>
                </div>
                <pre
                  data-testid="figma-export-preview"
                  className="max-h-60 overflow-auto rounded-xl bg-slate-950 text-slate-200 p-3.5 text-[11px] font-mono leading-relaxed border border-slate-800"
                >
                  <code>{figmaJsonString}</code>
                </pre>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,.figma.json,.svg"
                    onChange={(e) => void handleFileSelected(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    data-testid="figma-upload-file-btn"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
                  >
                    <FileUp className="w-3.5 h-3.5 text-blue-600" />
                    Wczytaj plik (.json / .svg)
                  </button>

                  <button
                    type="button"
                    data-testid="figma-load-sample-btn"
                    onClick={() => handleParseInput(SAMPLE_FIGMA_JSON)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Wczytaj przykład Figma
                  </button>
                </div>

                {rawInput && (
                  <button
                    type="button"
                    onClick={() => handleParseInput('')}
                    className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                  >
                    Wyczyść
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="figma-import-textarea"
                  className="block text-[11px] font-semibold text-slate-600"
                >
                  Wklej JSON z Figmy (REST API / .figma.json) lub kod SVG (Copy as SVG w Figmie)
                </label>
                <textarea
                  id="figma-import-textarea"
                  data-testid="figma-import-textarea"
                  value={rawInput}
                  onChange={(e) => handleParseInput(e.target.value)}
                  rows={8}
                  placeholder='{"document": {"type": "DOCUMENT", ...}} lub <svg xmlns="http://www.w3.org/2000/svg">...</svg>'
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white p-3 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {importError && (
                <div
                  role="alert"
                  data-testid="figma-import-error"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{importError}</span>
                </div>
              )}

              {parsedPreview && (
                <div
                  data-testid="figma-import-preview"
                  className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Rozpoznano makietę: {parsedPreview.pageTitle}</span>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-700">
                      {parsedPreview.sourceKind === 'figma-svg'
                        ? 'Figma SVG'
                        : 'Figma JSON'}{' '}
                      · {parsedPreview.nodeCount} elem.
                    </span>
                  </div>

                  {parsedPreview.warnings.length > 0 && (
                    <ul className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 space-y-0.5">
                      {parsedPreview.warnings.map((w, idx) => (
                        <li key={idx}>• {w}</li>
                      ))}
                    </ul>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="figma-apply-append-btn"
                      onClick={() => {
                        onApplyFigmaImport(parsedPreview, 'append');
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-blue-600" />
                      Dodaj jako sekcję
                    </button>
                    <button
                      type="button"
                      data-testid="figma-apply-replace-btn"
                      onClick={() => {
                        onApplyFigmaImport(parsedPreview, 'replace');
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors shadow-xs"
                    >
                      <Replace className="w-3.5 h-3.5" />
                      Zastąp stronę
                    </button>
                  </div>
                </div>
              )}

              {!parsedPreview && !importError && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>
                    Wskazówka: w Figmie zaznacz ramkę → prawy przycisk → <strong>Copy/Paste as → Copy as SVG</strong>, albo użyj pliku <strong>.figma.json</strong>.
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
