import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  Check,
  CheckCircle2,
  Copy,
  FileCode2,
  Info,
  Layers,
  Palette,
  Plus,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  BootstrapVersion,
  EditorNode,
  MaterialNodeMeta,
  NodesMap,
  TailwindVersion,
  ThemeVariable,
  UiGraphicFramework,
} from '../types/editor';
import {
  UI_FRAMEWORK_PROFILES,
} from '../utils/uiFrameworkEngine';
import {
  copyTextToClipboard,
  formatNodeCssForClipboard,
} from '../utils/copyNodeCss';
import {
  buildClassExplorerCatalog,
  discoverPageStylesheets,
  filterClassExplorerItems,
  getClassAutocompleteSuggestions,
  getDeclarationAutocompleteSuggestions,
  tokenizeCssForHighlight,
  validateRawCssAgainstTailwind,
  type CssTokenSpan,
} from '../utils/cssEditor';
import {
  getBootstrapClassesForVersion,
  type BootstrapClassCategory,
} from '../utils/bootstrapSupport';
import {
  filterMaterialStyleEntries,
  type MaterialStyleEntry,
} from '../utils/materialSupport';

interface CustomStylesPanelProps {
  selectedId: string;
  selectedNode: EditorNode | undefined;
  isMultiSelect: boolean;
  nodes: NodesMap;
  themeVars: ThemeVariable[];
  tailwindVersion: TailwindVersion;
  onChangeTailwindVersion: (version: TailwindVersion) => void;
  bootstrapVersion: BootstrapVersion;
  onChangeBootstrapVersion: (version: BootstrapVersion) => void;
  sharedThemeCss: string;
  onChangeSharedThemeCss: (nextCss: string) => void;
  onUpdateNodeClass: (nextClassName: string) => void;
  onUpdateNodeCustomCss: (nodeId: string, nextCss: string) => void;
  onUpdateNodeMaterialMeta: (
    nodeId: string,
    updater: (curr: MaterialNodeMeta) => MaterialNodeMeta
  ) => void;
  onUpdateThemeVar: (id: string, value: string) => void;
  uiFramework?: UiGraphicFramework;
}

type CustomStylesSubTab = 'editor' | 'explorer';

function getTokenSpanClass(kind: CssTokenSpan['kind']): string {
  switch (kind) {
    case 'comment':
      return 'text-slate-500 italic';
    case 'property':
      return 'text-sky-300';
    case 'var':
      return 'text-amber-300';
    case 'color':
      return 'text-pink-300';
    case 'number':
      return 'text-emerald-300';
    case 'selector':
      return 'text-violet-300';
    case 'punctuation':
      return 'text-slate-400';
    default:
      return 'text-slate-100';
  }
}

export function CustomStylesPanel({
  selectedId,
  selectedNode,
  isMultiSelect,
  nodes,
  themeVars,
  tailwindVersion,
  onChangeTailwindVersion,
  bootstrapVersion,
  onChangeBootstrapVersion,
  sharedThemeCss,
  onChangeSharedThemeCss,
  onUpdateNodeClass,
  onUpdateNodeCustomCss,
  onUpdateNodeMaterialMeta,
  onUpdateThemeVar,
  uiFramework = 'tailwind',
}: CustomStylesPanelProps) {
  const [subTab, setSubTab] = useState<CustomStylesSubTab>('editor');
  const [classDraft, setClassDraft] = useState(
    selectedNode?.props.className || ''
  );
  const [classInputFocused, setClassInputFocused] = useState(false);
  const [cssInputFocused, setCssInputFocused] = useState(false);

  // Unified Style Explorer filters
  const [explorerQuery, setExplorerQuery] = useState('');
  const [explorerFilter, setExplorerFilter] = useState<
    'all' | 'tailwind' | 'ui' | 'bootstrap' | 'material'
  >('all');
  const [bsClassCategory, setBsClassCategory] = useState<
    BootstrapClassCategory | 'All'
  >('All');

  // Bootstrap component picker state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const highlightPreRef = useRef<HTMLPreElement | null>(null);
  const themePreRef = useRef<HTMLPreElement | null>(null);

  useEffect(() => {
    setClassDraft(selectedNode?.props.className || '');
  }, [selectedId, selectedNode?.props.className]);

  const discovered = useMemo(
    () =>
      discoverPageStylesheets(
        null,
        sharedThemeCss,
        themeVars
      ),
    [sharedThemeCss, themeVars]
  );

  const elementClassName = selectedNode?.props.className || '';
  const elementClassTokens = useMemo(
    () => elementClassName.split(/\s+/).filter(Boolean),
    [elementClassName]
  );
  const rawCssValue = selectedNode?.customStyleCss ?? selectedNode?.htmlAttrs?.style ?? '';

  const cssTokens = useMemo(
    () => tokenizeCssForHighlight(rawCssValue),
    [rawCssValue]
  );
  const sharedCssTokens = useMemo(
    () => tokenizeCssForHighlight(sharedThemeCss),
    [sharedThemeCss]
  );

  const utilityVersion = uiFramework === 'shadcn' ? 'v4' : uiFramework === 'tailwind' ? tailwindVersion : null;
  const validation = useMemo(
    () =>
      validateRawCssAgainstTailwind(
        rawCssValue,
        elementClassName,
        utilityVersion
      ),
    [rawCssValue, elementClassName, utilityVersion]
  );

  const classSuggestions = useMemo(() => getClassAutocompleteSuggestions(
    classDraft, utilityVersion, discovered, 10, uiFramework === 'bootstrap' ? bootstrapVersion : undefined
  ), [classDraft, utilityVersion, discovered, uiFramework, bootstrapVersion]);

  const declarationSuggestions = useMemo(() =>
    getDeclarationAutocompleteSuggestions(rawCssValue, utilityVersion, discovered.cssVariables, 8),
    [rawCssValue, utilityVersion, discovered]);

  const explorerCatalog = useMemo(
    () => buildClassExplorerCatalog(utilityVersion, discovered),
    [utilityVersion, discovered]
  );

  const filteredTailwindAndUiItems = useMemo(() => {
    if (explorerFilter === 'bootstrap' || explorerFilter === 'material') {
      return [];
    }
    const mode = explorerFilter === 'all' ? 'all' : explorerFilter;
    return filterClassExplorerItems(explorerCatalog, explorerQuery, mode);
  }, [explorerCatalog, explorerQuery, explorerFilter]);

  const bootstrapExplorerClasses = useMemo(() => {
    if (uiFramework !== 'bootstrap' || (explorerFilter !== 'all' && explorerFilter !== 'bootstrap')) {
      return [];
    }
    return getBootstrapClassesForVersion(
      bootstrapVersion,
      explorerQuery,
      bsClassCategory
    );
  }, [uiFramework, explorerFilter, bootstrapVersion, explorerQuery, bsClassCategory]);

  const materialExplorerEntries = useMemo(() => {
    if (uiFramework !== 'material' || explorerFilter === 'ui') return [];
    return filterMaterialStyleEntries({
      enableMd2: false, enableMd3: false, sourceFilter: 'mui-v9', searchQuery: explorerQuery,
    });
  }, [uiFramework, explorerFilter, explorerQuery]);

  const handleCopyText = async (value: string, key = value) => {
    await copyTextToClipboard(value);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1500);
  };

  const applyClassSuggestion = (classNameToInsert: string) => {
    const trimmed = classDraft.trimEnd();
    const parts = trimmed.length > 0 ? trimmed.split(/\s+/) : [];
    const lastToken = parts[parts.length - 1] || '';

    let nextClasses: string[];
    if (
      lastToken &&
      classNameToInsert.toLowerCase().includes(lastToken.toLowerCase()) &&
      classNameToInsert !== lastToken
    ) {
      nextClasses = [...parts.slice(0, -1), classNameToInsert];
    } else if (!parts.includes(classNameToInsert)) {
      nextClasses = [...parts, classNameToInsert];
    } else {
      nextClasses = parts;
    }

    const joined = Array.from(new Set(nextClasses)).join(' ');
    setClassDraft(joined);
    onUpdateNodeClass(joined);
  };

  const applyDeclarationSuggestion = (insertText: string) => {
    if (!selectedNode) return;
    const lines = rawCssValue.split('\n');
    const lastIdx = lines.length - 1;
    const activeLine = lines[lastIdx] || '';
    const colonIdx = activeLine.indexOf(':');

    let nextCss = '';
    if (colonIdx === -1) {
      lines[lastIdx] = insertText;
      nextCss = lines.join('\n');
    } else {
      const propPrefix = activeLine.slice(0, colonIdx + 1);
      lines[lastIdx] = `${propPrefix} ${insertText}`;
      nextCss = `${lines.join('\n')}\n`;
    }
    onUpdateNodeCustomCss(selectedNode.id, nextCss);
  };

  const handleToggleExplorerClass = (cls: string) => {
    if (!selectedNode || isMultiSelect) return;
    const clsTokens = cls.split(/\s+/).filter(Boolean);
    const exists = clsTokens.every((t) => elementClassTokens.includes(t));
    const nextTokens = exists
      ? elementClassTokens.filter((t) => !clsTokens.includes(t))
      : Array.from(new Set([...elementClassTokens, ...clsTokens]));
    const nextClassStr = nextTokens.join(' ');
    setClassDraft(nextClassStr);
    onUpdateNodeClass(nextClassStr);
  };

  const handleApplyMaterialStyleEntry = (entry: MaterialStyleEntry) => {
    if (!selectedNode || isMultiSelect) return;

    if (entry.kind === 'mui-selector' || entry.kind === 'mui-slot') {
      const key =
        entry.kind === 'mui-slot'
          ? `[data-slot="${entry.insertText}"]`
          : entry.insertText;
      onUpdateNodeMaterialMeta(selectedNode.id, (curr) => ({
        ...curr,
        slotOverrides: {
          ...(curr.slotOverrides || {}),
          [key]: 'fontWeight: 600;',
        },
      }));
      return;
    }

    if (entry.kind === 'mui-prop-value') {
      const [propKey, propVal] = entry.insertText.split('=');
      if (propKey && propVal) {
        onUpdateNodeMaterialMeta(selectedNode.id, (curr) => ({
          ...curr,
          muiProps: { ...(curr.muiProps || {}), [propKey]: propVal },
        }));
      }
      return;
    }

  };

  return (
    <div
      data-testid="custom-styles-panel"
      className="flex-1 flex flex-col min-h-0 overflow-hidden"
    >
      {/* Internal Sub-tabs for clean organization */}
      <div
        role="tablist"
        aria-label="Sekcje Custom Styles"
        className="grid grid-cols-2 gap-0.5 p-1.5 border-b border-slate-200 bg-slate-50/90 shrink-0"
      >
        {(
          [
            { id: 'editor', label: 'CSS Editor' },
            { id: 'explorer', label: 'Explorer' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            data-testid={`custom-styles-subtab-${tab.id}`}
            aria-selected={subTab === tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`py-1.5 px-1 rounded-md text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-white text-blue-600 shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="p-3.5 flex-1 overflow-y-auto flex flex-col gap-4">
        {/* Global Graphic UI Framework & Reference Versions Card */}
        <section
          aria-label="Reference Versions"
          data-testid="styles-framework-architecture-card"
          className="p-2.5 bg-slate-50 rounded-xl border border-slate-200/90 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold text-slate-800">
              Aktywny Framework Graficzny
            </span>
            <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[10px] font-bold text-blue-700">
              {UI_FRAMEWORK_PROFILES[uiFramework].label}
            </span>
          </div>

          {uiFramework === 'tailwind' && (
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-slate-700">
              Tailwind CSS
            </span>
            <div
              role="group"
              aria-label="Wybierz wersję Tailwind CSS"
              data-testid="tailwind-version-selector"
              className="flex items-center bg-white p-0.5 rounded-lg border border-slate-200"
            >
              {(['v3', 'v4'] as const).map((ver) => (
                <button
                  key={ver}
                  type="button"
                  data-testid={`tailwind-version-${ver}`}
                  aria-pressed={tailwindVersion === ver}
                  onClick={() => onChangeTailwindVersion(ver)}
                  className={`px-2 py-0.5 rounded text-[10.5px] font-semibold transition-colors ${
                    tailwindVersion === ver
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ver}
                </button>
              ))}
            </div>
          </div>

          )}
          {uiFramework === 'bootstrap' && (
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-slate-700">
              <Boxes className="w-3.5 h-3.5 text-violet-600 shrink-0" />
              Bootstrap
            </span>
            <div
              role="group"
              aria-label="Wybierz wersję Bootstrap"
              data-testid="bootstrap-version-selector"
              className="flex items-center bg-white p-0.5 rounded-lg border border-slate-200"
            >
              {(['4.6.2', '5.2.3'] as const).map((ver) => (
                <button
                  key={ver}
                  type="button"
                  data-testid={`bootstrap-version-${ver}`}
                  aria-pressed={bootstrapVersion === ver}
                  onClick={() => onChangeBootstrapVersion(ver)}
                  className={`px-2 py-0.5 rounded text-[10.5px] font-semibold transition-colors ${
                    bootstrapVersion === ver
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ver === '4.6.2' ? 'v4 (4.6.2)' : 'v5 (5.2.3)'}
                </button>
              ))}
            </div>
          </div>

          )}
        </section>

        {/* SUB-TAB 1: ELEMENT & THEME CSS EDITOR */}
        {subTab === 'editor' && (
          <>
            <section
              aria-label="Element CSS Editor"
              data-testid="element-css-editor"
              className="space-y-3 p-3 bg-white rounded-xl border border-slate-200"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <h3 className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                    Element: {selectedNode?.name || 'Brak wyboru'}
                  </h3>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedNode?.sourceLibrary && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[9.5px] font-mono text-slate-600 dark:text-slate-300">
                      {selectedNode.sourceLibrary}
                    </span>
                  )}
                  {selectedNode && !isMultiSelect && (
                    <button
                      type="button"
                      data-testid="styles-copy-css-btn"
                      aria-label={`Kopiuj CSS i klasy dla ${selectedNode.name}`}
                      onClick={() => {
                        const formatted = formatNodeCssForClipboard(selectedNode);
                        void handleCopyText(formatted.text, 'element-copy-css');
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10.5px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        copiedKey === 'element-copy-css'
                          ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:border-blue-300 dark:hover:border-blue-700 hover:text-blue-700 dark:hover:text-blue-300'
                      }`}
                    >
                      {copiedKey === 'element-copy-css' ? (
                        <>
                          <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                          Skopiowano
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 shrink-0" aria-hidden="true" />
                          Copy CSS
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {!selectedNode || isMultiSelect ? (
                <p className="text-[11px] text-slate-500">
                  Wybierz pojedynczy element na płótnie, aby edytować jego klasy, reguły CSS oraz warianty biblioteki.
                </p>
              ) : (
                <>
                  {/* MUI v9 Props quick editor if MUI node */}
                  {selectedNode.id !== 'root' &&
                    selectedNode.sourceLibrary === 'mui-v9' &&
                    Boolean(selectedNode.materialMeta?.componentTag) && (
                    <div
                      data-testid="mui-props-quick-editor"
                      className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-lg space-y-2"
                    >
                      <div className="text-[10.5px] font-bold text-blue-900">
                        MUI v9 Props &amp; Slots ({selectedNode.materialMeta?.componentTag})
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="text-[10px] text-slate-600 space-y-0.5">
                          <span>variant</span>
                          <select
                            value={String(selectedNode.materialMeta?.muiProps?.variant || 'contained')}
                            onChange={(e) =>
                              onUpdateNodeMaterialMeta(selectedNode.id, (curr) => ({
                                ...curr,
                                muiProps: {
                                  ...(curr.muiProps || {}),
                                  variant: e.target.value,
                                },
                              }))
                            }
                            className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded text-[11px]"
                          >
                            <option value="contained">contained</option>
                            <option value="outlined">outlined</option>
                            <option value="text">text</option>
                            <option value="filled">filled</option>
                            <option value="standard">standard</option>
                            <option value="elevation">elevation</option>
                          </select>
                        </label>
                        <label className="text-[10px] text-slate-600 space-y-0.5">
                          <span>color / severity</span>
                          <select
                            value={String(
                              selectedNode.materialMeta?.muiProps?.severity ||
                                selectedNode.materialMeta?.muiProps?.color ||
                                'primary'
                            )}
                            onChange={(e) =>
                              onUpdateNodeMaterialMeta(selectedNode.id, (curr) => ({
                                ...curr,
                                muiProps: {
                                  ...(curr.muiProps || {}),
                                  color: e.target.value,
                                  ...(curr.componentTag === 'Alert'
                                    ? { severity: e.target.value }
                                    : {}),
                                },
                              }))
                            }
                            className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded text-[11px]"
                          >
                            <option value="primary">primary</option>
                            <option value="secondary">secondary</option>
                            <option value="success">success</option>
                            <option value="warning">warning</option>
                            <option value="error">error</option>
                            <option value="info">info</option>
                          </select>
                        </label>
                      </div>
                      {selectedNode.materialMeta?.slotOverrides &&
                        Object.keys(selectedNode.materialMeta.slotOverrides).length > 0 && (
                          <div className="text-[10px] font-mono text-blue-800 bg-white/80 rounded p-1.5 border border-blue-200">
                            sx overrides:{' '}
                            {Object.keys(selectedNode.materialMeta.slotOverrides).join(', ')}
                          </div>
                        )}
                    </div>
                  )}

                  {/* Element CSS Classes Input + Multi-library Autocomplete */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="custom-styles-class-input"
                      className="block text-[10px] font-semibold text-slate-600"
                    >
                      Klasy CSS · {UI_FRAMEWORK_PROFILES[uiFramework].label}
                    </label>
                    <input
                      id="custom-styles-class-input"
                      type="text"
                      data-testid="custom-styles-class-input"
                      value={classDraft}
                      onFocus={() => setClassInputFocused(true)}
                      onBlur={() => {
                        window.setTimeout(() => setClassInputFocused(false), 160);
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setClassDraft(val);
                        onUpdateNodeClass(val);
                      }}
                      placeholder={uiFramework === 'bootstrap' ? 'btn btn-primary' : utilityVersion ? 'flex items-center' : 'custom-header'}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />

                    {classInputFocused && classSuggestions.length > 0 && (
                      <div
                        data-testid="class-autocomplete-list"
                        className="bg-white border border-slate-200 rounded-lg shadow-md divide-y divide-slate-100 max-h-44 overflow-y-auto"
                      >
                        {classSuggestions.map((sug, idx) => (
                          <button
                            key={`${sug.badge}-${sug.label}-${idx}`}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              applyClassSuggestion(sug.insertText);
                            }}
                            className="w-full px-2.5 py-1.5 text-left hover:bg-blue-50 flex items-center justify-between gap-2 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-[11px] font-mono font-semibold text-slate-800 truncate">
                                {sug.label}
                              </div>
                              <div className="text-[9.5px] text-slate-500 truncate">
                                {sug.detail}
                              </div>
                            </div>
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                              {sug.badge}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Raw CSS Rules / Declarations with Dark Syntax Highlighting */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="custom-styles-css-textarea"
                        className="block text-[10px] font-semibold text-slate-600"
                      >
                        Raw CSS Rules / Declarations
                      </label>
                      {rawCssValue.trim() && (
                        <button
                          type="button"
                          onClick={() => onUpdateNodeCustomCss(selectedNode.id, '')}
                          className="text-[10px] font-medium text-slate-500 hover:text-red-600"
                        >
                          Wyczyść
                        </button>
                      )}
                    </div>

                    <div className="relative h-28 rounded-lg bg-slate-950 border border-slate-800 overflow-hidden focus-within:ring-2 focus-within:ring-blue-500">
                      <pre
                        ref={highlightPreRef}
                        aria-hidden="true"
                        data-testid="css-syntax-highlight-layer"
                        className="absolute inset-0 m-0 p-2.5 font-mono text-[11px] leading-5 whitespace-pre-wrap break-words overflow-auto pointer-events-none select-none"
                      >
                        {rawCssValue ? (
                          cssTokens.map((tok, i) => (
                            <span key={i} className={getTokenSpanClass(tok.kind)}>
                              {tok.text}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-600">
                            {'/* np. background-color: var(--color-surface);\n   border-radius: 12px; */'}
                          </span>
                        )}
                      </pre>
                      <textarea
                        id="custom-styles-css-textarea"
                        data-testid="custom-styles-css-textarea"
                        spellCheck={false}
                        value={rawCssValue}
                        onFocus={() => setCssInputFocused(true)}
                        onBlur={() => {
                          window.setTimeout(() => setCssInputFocused(false), 160);
                        }}
                        onScroll={(e) => {
                          if (highlightPreRef.current) {
                            highlightPreRef.current.scrollTop =
                              e.currentTarget.scrollTop;
                            highlightPreRef.current.scrollLeft =
                              e.currentTarget.scrollLeft;
                          }
                        }}
                        onChange={(e) =>
                          onUpdateNodeCustomCss(selectedNode.id, e.target.value)
                        }
                        className="relative z-10 w-full h-full p-2.5 bg-transparent text-transparent caret-white font-mono text-[11px] leading-5 resize-none focus:outline-none overflow-auto"
                      />
                    </div>

                    {(cssInputFocused || declarationSuggestions.length > 0) && (
                      <div
                        data-testid="css-declaration-autocomplete"
                        className="flex flex-wrap gap-1 max-h-16 overflow-y-auto"
                      >
                        {declarationSuggestions.map((sug) => (
                          <button
                            key={`${sug.kind}-${sug.label}`}
                            type="button"
                            title={sug.detail}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              applyDeclarationSuggestion(sug.insertText);
                            }}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-indigo-50 border border-slate-200 text-[10px] font-mono text-slate-700"
                          >
                            <Plus className="w-2.5 h-2.5 text-slate-400" />
                            <span>{sug.label}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Validation against syntax & Tailwind classes */}
                    <div
                      data-testid="custom-styles-validation"
                      className="space-y-1 pt-0.5"
                    >
                      {validation.issues.length === 0 ? (
                        <div className="flex items-center gap-1.5 text-[10.5px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {rawCssValue.trim()
                              ? 'Poprawny CSS'
                              : 'Walidator CSS aktywny'}
                          </span>
                        </div>
                      ) : (
                        validation.issues.map((issue) => (
                          <div
                            key={issue.id}
                            className={`p-2 rounded-lg border text-[10px] space-y-1 ${
                              issue.severity === 'error'
                                ? 'bg-red-50 border-red-200 text-red-800'
                                : issue.severity === 'warning'
                                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                                  : 'bg-blue-50 border-blue-200 text-blue-800'
                            }`}
                          >
                            <div className="flex items-start gap-1.5">
                              {issue.severity === 'info' ? (
                                <Info className="w-3 h-3 shrink-0 mt-0.5" />
                              ) : (
                                <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                              )}
                              <span>{issue.message}</span>
                            </div>
                            {issue.tailwindEquivalent && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextClassStr = Array.from(
                                    new Set([
                                      ...elementClassTokens,
                                      issue.tailwindEquivalent!,
                                    ])
                                  ).join(' ');
                                  setClassDraft(nextClassStr);
                                  onUpdateNodeClass(nextClassStr);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-blue-200 text-[10px] font-semibold text-blue-700 hover:bg-blue-100"
                              >
                                <Wand2 className="w-3 h-3" />
                                Zastosuj `{issue.tailwindEquivalent}`
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* Shared Theme CSS Editor + Variable Color Pickers */}
            <section
              aria-label="Theme Shared CSS Editor"
              data-testid="theme-shared-css-section"
              className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <h3 className="text-[11px] font-bold text-slate-800">
                    Theme Shared CSS Rules
                  </h3>
                </div>
                <span className="text-[9.5px] font-mono text-slate-500">
                  {discovered.themeClasses.length} klas
                </span>
              </div>

              <div className="relative h-24 rounded-lg bg-slate-950 border border-slate-800 overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500">
                <pre
                  ref={themePreRef}
                  aria-hidden="true"
                  className="absolute inset-0 m-0 p-2 font-mono text-[10.5px] leading-4 whitespace-pre-wrap break-words overflow-auto pointer-events-none select-none"
                >
                  {sharedCssTokens.map((tok, i) => (
                    <span key={i} className={getTokenSpanClass(tok.kind)}>
                      {tok.text}
                    </span>
                  ))}
                </pre>
                <textarea
                  aria-label="Wspólne reguły CSS motywu"
                  data-testid="theme-shared-css-textarea"
                  spellCheck={false}
                  value={sharedThemeCss}
                  onScroll={(e) => {
                    if (themePreRef.current) {
                      themePreRef.current.scrollTop = e.currentTarget.scrollTop;
                      themePreRef.current.scrollLeft = e.currentTarget.scrollLeft;
                    }
                  }}
                  onChange={(e) => onChangeSharedThemeCss(e.target.value)}
                  className="relative z-10 w-full h-full p-2 bg-transparent text-transparent caret-white font-mono text-[10.5px] leading-4 resize-none focus:outline-none overflow-auto"
                />
              </div>

              <div className="space-y-1 max-h-28 overflow-y-auto">
                {themeVars.map((tv) => (
                  <div
                    key={tv.id}
                    className="flex items-center justify-between gap-2 px-2 py-1 bg-white border border-slate-200 rounded-md"
                  >
                    <span className="text-[10px] font-mono text-slate-700 truncate">
                      {tv.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="color"
                        aria-label={`Szybki kolor ${tv.name}`}
                        value={
                          /^#[0-9a-fA-F]{6}$/.test(tv.value) ? tv.value : '#2563eb'
                        }
                        onChange={(e) => onUpdateThemeVar(tv.id, e.target.value)}
                        className="w-5 h-5 p-0 border border-slate-200 rounded cursor-pointer bg-white"
                      />
                      <span className="text-[9.5px] font-mono text-slate-500 w-14 text-right truncate">
                        {tv.value}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {/* SUB-TAB 2: UNIFIED STYLE EXPLORER (Tailwind / UI / Bootstrap / Material) */}
        {subTab === 'explorer' && (
          <section
            aria-label="Style Explorer"
            data-testid="class-explorer-section"
            className="space-y-2.5 p-3 bg-white rounded-xl border border-slate-200"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <h3 className="text-[11px] font-bold text-slate-800">
                  Style Explorer
                </h3>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                {filteredTailwindAndUiItems.length +
                  bootstrapExplorerClasses.length +
                  materialExplorerEntries.length}
              </span>
            </div>

            <input
              type="text"
              data-testid="class-explorer-search"
              aria-label="Szukaj w Style Explorer"
              placeholder="Szukaj stylów…"
              value={explorerQuery}
              onChange={(e) => setExplorerQuery(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
            />

            <div
              role="group"
              aria-label="Źródło stylów"
              className="flex flex-wrap gap-1"
            >
              {(
                [
                  { id: 'all', label: 'Wszystkie' },
                  { id: 'tailwind', label: UI_FRAMEWORK_PROFILES[uiFramework].shortLabel },
                  { id: 'bootstrap', label: `BS ${bootstrapVersion}` },
                  { id: 'material', label: 'Material' },
                  { id: 'ui', label: 'Theme' },
                ] as const
              ).filter(tab => tab.id === 'all' || tab.id === 'ui' || (tab.id === 'tailwind' ? !!utilityVersion : uiFramework === tab.id)).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`explorer-filter-${tab.id}`}
                  aria-pressed={explorerFilter === tab.id}
                  onClick={() => setExplorerFilter(tab.id)}
                  className={`py-1 px-2 rounded text-[10px] font-semibold border transition-colors ${
                    explorerFilter === tab.id
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {uiFramework === 'bootstrap' && (explorerFilter === 'all' || explorerFilter === 'bootstrap') && (
              <div className="flex flex-wrap gap-1 pt-1">
                {(
                  ['All', 'Components', 'Layout', 'Forms', 'Utilities', 'Helpers'] as const
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`bs-class-cat-${cat}`}
                    aria-pressed={bsClassCategory === cat}
                    onClick={() => setBsClassCategory(cat)}
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-medium border ${
                      bsClassCategory === cat
                        ? 'bg-violet-50 border-violet-300 text-violet-700'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    BS: {cat}
                  </button>
                ))}
              </div>
            )}

            <div
              data-testid="class-explorer-list"
              className="space-y-1.5 max-h-[420px] overflow-y-auto pr-0.5"
            >
              {/* Material Style Entries */}
              {materialExplorerEntries.map((entry) => (
                <div
                  key={entry.id}
                  data-testid={`material-style-item-${entry.id}`}
                  className="p-2 rounded-lg border border-blue-100 bg-blue-50/30 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <code className="text-[11px] font-mono font-semibold text-slate-800 truncate">
                          {entry.name}
                        </code>
                        <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-blue-100 text-blue-800 shrink-0">
                          {entry.sourceLabel}
                        </span>
                      </div>
                      <p className="text-[9.5px] text-slate-600 leading-snug">
                        {entry.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Kopiuj ${entry.name}`}
                        onClick={() => void handleCopyText(entry.example, entry.id)}
                        className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-600"
                      >
                        {copiedKey === entry.id ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={!selectedNode || isMultiSelect}
                        data-testid={`material-style-apply-${entry.id}`}
                        onClick={() => handleApplyMaterialStyleEntry(entry)}
                        className="px-2 py-1 rounded text-[10px] font-semibold bg-white border border-slate-200 text-blue-700 hover:bg-blue-50 disabled:opacity-40"
                      >
                        Zastosuj
                      </button>
                    </div>
                  </div>
                  <pre className="text-[9.5px] font-mono text-slate-600 bg-white border border-slate-200/80 rounded p-1.5 overflow-x-auto">
                    {entry.example}
                  </pre>
                </div>
              ))}

              {/* Bootstrap Class Entries */}
              {bootstrapExplorerClasses.map((item) => {
                const isApplied =
                  !isMultiSelect &&
                  Boolean(selectedNode) &&
                  item.className
                    .split(/\s+/)
                    .every((t) => elementClassTokens.includes(t));
                const copyId = `bs-${item.version}-${item.className}`;

                return (
                  <div
                    key={copyId}
                    data-testid={`class-explorer-item-${item.className}`}
                    className="p-2 rounded-lg border border-violet-200/80 bg-violet-50/30 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <code className="text-[11px] font-mono font-semibold text-slate-800 truncate">
                            {item.className}
                          </code>
                          <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-violet-100 text-violet-800 shrink-0">
                            BS {item.version} · {item.category}
                          </span>
                        </div>
                        <p className="text-[9.5px] text-slate-600 leading-snug">
                          {item.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          data-testid={`class-explorer-copy-${item.className}`}
                          aria-label={`Kopiuj klasę ${item.className}`}
                          onClick={() =>
                            void handleCopyText(item.className, copyId)
                          }
                          className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-600"
                        >
                          {copiedKey === copyId ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={!selectedNode || isMultiSelect}
                          data-testid={`class-explorer-apply-${item.className}`}
                          aria-pressed={isApplied}
                          onClick={() => handleToggleExplorerClass(item.className)}
                          className={`px-2 py-1 rounded text-[10px] font-semibold border disabled:opacity-40 ${
                            isApplied
                              ? 'bg-violet-600 border-violet-600 text-white'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-violet-50'
                          }`}
                        >
                          {isApplied ? 'Dodano' : 'Zastosuj'}
                        </button>
                      </div>
                    </div>
                    <pre className="text-[9.5px] font-mono text-slate-600 bg-white border border-slate-200/80 rounded p-1.5 overflow-x-auto">
                      {item.exampleHtml}
                    </pre>
                  </div>
                );
              })}

              {/* Tailwind & Theme CSS Entries */}
              {filteredTailwindAndUiItems.map((item) => {
                const isApplied =
                  !isMultiSelect &&
                  Boolean(selectedNode) &&
                  elementClassTokens.includes(item.className);
                const copyId = `${item.source}-${item.className}`;

                return (
                  <div
                    key={copyId}
                    data-testid={`class-explorer-item-${item.className}`}
                    className="p-2 rounded-lg border border-slate-200/80 bg-slate-50/70 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <code className="text-[11px] font-mono font-semibold text-slate-800 truncate">
                          {item.className}
                        </code>
                        <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-white border border-slate-200 text-slate-500 shrink-0">
                          {item.source === 'tailwind'
                            ? tailwindVersion
                            : item.source === 'theme'
                              ? 'Theme'
                              : 'CSS'}
                        </span>
                      </div>
                      <p className="text-[9.5px] text-slate-500 truncate">
                        {item.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        data-testid={`class-explorer-copy-${item.className}`}
                        aria-label={`Kopiuj klasę ${item.className}`}
                        onClick={() => void handleCopyText(item.className, copyId)}
                        className="p-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-slate-600"
                      >
                        {copiedKey === copyId ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={!selectedNode || isMultiSelect}
                        data-testid={`class-explorer-apply-${item.className}`}
                        aria-pressed={isApplied}
                        onClick={() => handleToggleExplorerClass(item.className)}
                        className={`px-2 py-1 rounded text-[10px] font-semibold border disabled:opacity-40 ${
                          isApplied
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-blue-50'
                        }`}
                      >
                        {isApplied ? 'Dodano' : 'Zastosuj'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
