import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Loader2,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { THEME_PRESETS } from '../constants/editorDefaults';
import type {
  BootstrapVersion,
  EditorNode,
  NodesMap,
  TailwindVersion,
  ThemeVarCategory,
  ThemeVariable,
  UiGraphicFramework,
} from '../types/editor';
import {
  detectMatchingThemePresetId,
  normalizeCssVarName,
  parseImportedTheme,
  serializeThemeVariablesToJson,
  setTailwindBgColor,
  setTailwindFontSize,
  setTailwindTextColor,
} from '../utils/editorLogic';
import { downloadTextFile } from '../utils/exportFormats';
import {
  mergeGeneratedPaletteIntoThemeVars,
  type GeneratedThemePalette,
} from '../utils/themePalette';
import {
  UI_FRAMEWORK_PROFILES,
  detectNodeGraphicFramework,
  formatActiveFrameworkBadge,
  summarizeCanvasFrameworks,
} from '../utils/uiFrameworkEngine';

interface ThemeSystemSectionProps {
  nodes: NodesMap;
  selectedNode: EditorNode | undefined;
  activeIds: string[];
  isMultiSelect: boolean;
  classTokens: string[];
  themeVars: ThemeVariable[];
  uiFramework: UiGraphicFramework;
  tailwindVersion: TailwindVersion;
  bootstrapVersion: BootstrapVersion;
  enableMd2: boolean;
  enableMd3: boolean;
  onChangeTailwindVersion: (version: TailwindVersion) => void;
  onChangeBootstrapVersion: (version: BootstrapVersion) => void;
  onToggleEnableMd2: (enabled: boolean) => void;
  onToggleEnableMd3: (enabled: boolean) => void;
  onChangeUiFramework?: (framework: UiGraphicFramework) => void;
  onConvertCanvasToFramework?: (framework: UiGraphicFramework) => void;
  onConvertSelectedNodeToFramework?: (framework: UiGraphicFramework) => void;
  onAddThemeVar: (name: string, value: string, category: ThemeVarCategory) => void;
  onUpdateThemeVar: (id: string, value: string) => void;
  onDeleteThemeVar: (id: string) => void;
  onReplaceThemeVars: (nextVars: ThemeVariable[]) => void;
  onApplyClassUpdate: (
    updater: (currClass: string, node: EditorNode) => string
  ) => void;
}

const AI_PALETTE_PRESET_PROMPTS = [
  'warm autumn',
  'cyberpunk neon',
  'nordic sage',
] as const;

export function ThemeSystemSection({
  nodes,
  selectedNode,
  activeIds,
  isMultiSelect,
  classTokens,
  themeVars,
  uiFramework,
  tailwindVersion,
  bootstrapVersion,
  enableMd2,
  enableMd3,
  onChangeTailwindVersion,
  onChangeBootstrapVersion,
  onToggleEnableMd2,
  onToggleEnableMd3,
  onChangeUiFramework,
  onConvertCanvasToFramework,
  onConvertSelectedNodeToFramework,
  onAddThemeVar,
  onUpdateThemeVar,
  onDeleteThemeVar,
  onReplaceThemeVars,
  onApplyClassUpdate,
}: ThemeSystemSectionProps) {
  const [showAddVar, setShowAddVar] = useState(false);
  const [showImportTheme, setShowImportTheme] = useState(false);
  const [importThemeDraft, setImportThemeDraft] = useState('');
  const [importThemeError, setImportThemeError] = useState('');
  const [themeStatusMessage, setThemeStatusMessage] = useState('');
  const [newVarName, setNewVarName] = useState('');
  const [newVarCategory, setNewVarCategory] =
    useState<ThemeVarCategory>('color');
  const [newVarValue, setNewVarValue] = useState('#7c3aed');

  const [aiThemePrompt, setAiThemePrompt] = useState('');
  const [aiBaseColor, setAiBaseColor] = useState('#d97706');
  const [useAiBaseColor, setUseAiBaseColor] = useState(false);
  const [isGeneratingThemePalette, setIsGeneratingThemePalette] =
    useState(false);
  const [aiThemePalette, setAiThemePalette] =
    useState<GeneratedThemePalette | null>(null);
  const [aiThemeError, setAiThemeError] = useState('');

  const themeFileInputRef = useRef<HTMLInputElement | null>(null);
  const statusTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
        statusTimerRef.current = null;
      }
    };
  }, []);

  const showTemporaryThemeStatus = useCallback((msg: string) => {
    setThemeStatusMessage(msg);
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      statusTimerRef.current = null;
      setThemeStatusMessage((curr) => (curr === msg ? '' : curr));
    }, 2400);
  }, []);

  const handleGenerateThemePalette = async (promptOverride?: string) => {
    const activePrompt = (promptOverride ?? aiThemePrompt).trim();
    if (promptOverride !== undefined) {
      setAiThemePrompt(promptOverride);
    }

    if (!activePrompt && !useAiBaseColor) {
      setAiThemeError(
        'Podaj opis stylu (np. "warm autumn") lub włącz kolor bazowy.'
      );
      return;
    }

    setIsGeneratingThemePalette(true);
    setAiThemeError('');

    try {
      const response = await fetch('/api/ai/theme-palette', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: activePrompt,
          baseColor: useAiBaseColor ? aiBaseColor : '',
          currentVariables: themeVars,
        }),
      });

      const payload = (await response.json()) as {
        palette?: GeneratedThemePalette;
        error?: string;
      };

      if (!mountedRef.current) return;

      if (!response.ok || !payload.palette) {
        setAiThemePalette(null);
        setAiThemeError(
          payload.error || 'Nie udało się wygenerować palety kolorów AI.'
        );
        return;
      }

      setAiThemePalette(payload.palette);
    } catch {
      if (!mountedRef.current) return;
      setAiThemePalette(null);
      setAiThemeError(
        'Błąd połączenia z serwerem podczas generowania palety AI.'
      );
    } finally {
      if (mountedRef.current) {
        setIsGeneratingThemePalette(false);
      }
    }
  };

  const applyImportedThemeText = (rawText: string) => {
    const parsed = parseImportedTheme(rawText);
    if (!parsed.ok) {
      setImportThemeError(parsed.error);
      return;
    }
    setImportThemeError('');
    onReplaceThemeVars(parsed.variables);
    setImportThemeDraft('');
    setShowImportTheme(false);
    showTemporaryThemeStatus(
      `Zaimportowano ${parsed.variables.length} zmiennych motywu`
    );
  };

  const activeThemePresetId = detectMatchingThemePresetId(
    themeVars,
    THEME_PRESETS
  );
  const canvasSummary = summarizeCanvasFrameworks(nodes, uiFramework);
  const activeBadge = formatActiveFrameworkBadge(uiFramework, {
    tailwindVersion,
    bootstrapVersion,
    enableMd3,
  });
  const selectedNodeFramework =
    selectedNode && selectedNode.id !== 'root'
      ? detectNodeGraphicFramework(selectedNode)
      : null;

  const frameworkButtons = [
    {
      id: 'tailwind' as const,
      title: 'Tailwind CSS',
      sub: `Utility (${tailwindVersion})`,
      activeCls:
        'bg-blue-50/90 border-blue-500 text-blue-950 ring-1 ring-blue-500/30',
      badgeCls: 'bg-blue-600 text-white',
    },
    {
      id: 'bootstrap' as const,
      title: 'Bootstrap',
      sub: `Komponenty (${bootstrapVersion})`,
      activeCls:
        'bg-violet-50/90 border-violet-500 text-violet-950 ring-1 ring-violet-500/30',
      badgeCls: 'bg-violet-600 text-white',
    },
    {
      id: 'material' as const,
      title: 'Material UI',
      sub: 'MUI v9 & MD3',
      activeCls:
        'bg-sky-50/90 border-sky-500 text-sky-950 ring-1 ring-sky-500/30',
      badgeCls: 'bg-sky-600 text-white',
    },
  ];

  const isTokenAppliedAcrossSelection = (token: string) =>
    isMultiSelect
      ? activeIds.every((id) =>
          (nodes[id]?.props.className || '').split(/\s+/).includes(token)
        )
      : classTokens.includes(token);

  return (
    <section
      aria-label="Theme"
      className="space-y-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80"
    >
      <div className="flex items-center justify-between gap-1.5">
        <h3 className="text-[11px] font-bold text-slate-500 tracking-wide">
          Theme
        </h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-expanded={showImportTheme}
            onClick={() => {
              setShowImportTheme((prev) => !prev);
              setShowAddVar(false);
              setImportThemeError('');
            }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1.5 py-0.5 bg-white border border-slate-200"
          >
            <Upload className="w-3 h-3" />
            {showImportTheme ? 'Zamknij' : 'Importuj'}
          </button>
          <button
            type="button"
            title="Eksportuj zmienne motywu do JSON"
            aria-label="Eksportuj motyw JSON"
            onClick={() => {
              downloadTextFile(
                serializeThemeVariablesToJson(themeVars),
                'theme-tokens.json',
                'application/json;charset=utf-8'
              );
              showTemporaryThemeStatus('Wyeksportowano theme-tokens.json');
            }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1.5 py-0.5 bg-white border border-slate-200"
          >
            <Download className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAddVar((prev) => !prev);
              setShowImportTheme(false);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1"
          >
            <Plus className="w-3 h-3" />
            {showAddVar ? 'Anuluj' : 'Dodaj'}
          </button>
        </div>
      </div>

      {themeStatusMessage && (
        <div
          role="status"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-medium"
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>{themeStatusMessage}</span>
        </div>
      )}

      <div
        data-testid="inspector-ui-framework-card"
        className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-900">
              System Graficzny UI
            </div>
            <div className="text-[10px] text-slate-500 truncate">
              Tailwind CSS · Bootstrap · Material UI
            </div>
          </div>
          <span
            data-testid="inspector-active-ui-framework-badge"
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 border ${
              uiFramework === 'bootstrap'
                ? 'bg-violet-50 border-violet-200 text-violet-700'
                : uiFramework === 'material'
                  ? 'bg-sky-50 border-sky-200 text-sky-700'
                  : 'bg-blue-50 border-blue-200 text-blue-700'
            }`}
          >
            {activeBadge}
          </span>
        </div>

        <div
          role="group"
          aria-label="Wybór głównego frameworka graficznego"
          className="grid grid-cols-3 gap-1.5"
        >
          {frameworkButtons.map((fw) => {
            const active = uiFramework === fw.id;
            const profile = UI_FRAMEWORK_PROFILES[fw.id];
            return (
              <button
                key={fw.id}
                type="button"
                data-testid={`inspector-ui-framework-${fw.id}`}
                aria-pressed={active}
                onClick={() => {
                  onChangeUiFramework?.(fw.id);
                  showTemporaryThemeStatus(
                    `Aktywowano system graficzny: ${profile.label}`
                  );
                }}
                className={`p-2 rounded-lg border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  active
                    ? fw.activeCls
                    : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      active ? fw.badgeCls : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {profile.badge}
                  </span>
                  <span className="text-[9.5px] font-mono font-semibold text-slate-500">
                    {canvasSummary.counts[fw.id]}w
                  </span>
                </div>
                <div className="text-[11px] font-bold leading-tight truncate">
                  {fw.title}
                </div>
                <div className="text-[9.5px] text-slate-500 truncate mt-0.5">
                  {fw.sub}
                </div>
              </button>
            );
          })}
        </div>

        <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1.5">
          {uiFramework === 'tailwind' && (
            <div className="flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-semibold text-slate-700">
                Silnik Tailwind CSS:
              </span>
              <div className="flex items-center gap-1">
                {(['v3', 'v4'] as const).map((ver) => (
                  <button
                    key={ver}
                    type="button"
                    data-testid={`inspector-tw-version-${ver}`}
                    aria-pressed={tailwindVersion === ver}
                    onClick={() => onChangeTailwindVersion(ver)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                      tailwindVersion === ver
                        ? 'bg-blue-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tailwind {ver}
                  </button>
                ))}
              </div>
            </div>
          )}

          {uiFramework === 'bootstrap' && (
            <div className="flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-semibold text-slate-700">
                Wersja Bootstrap:
              </span>
              <div className="flex items-center gap-1">
                {(['5.2.3', '4.6.2'] as const).map((ver) => (
                  <button
                    key={ver}
                    type="button"
                    data-testid={`inspector-bs-version-${ver}`}
                    aria-pressed={bootstrapVersion === ver}
                    onClick={() => onChangeBootstrapVersion(ver)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                      bootstrapVersion === ver
                        ? 'bg-violet-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {ver === '5.2.3' ? 'v5 (5.2.3)' : 'v4 (4.6.2)'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {uiFramework === 'material' && (
            <div className="flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-semibold text-slate-700">
                Biblioteki Material:
              </span>
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded bg-sky-600 text-white text-[9.5px] font-bold">
                  MUI v9
                </span>
                <label className="inline-flex items-center gap-1 cursor-pointer text-slate-700 text-[10px] font-medium">
                  <input
                    type="checkbox"
                    checked={enableMd3}
                    onChange={(e) => onToggleEnableMd3(e.target.checked)}
                    className="rounded border-slate-300 text-sky-600"
                  />
                  <span>MD3</span>
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer text-slate-700 text-[10px] font-medium">
                  <input
                    type="checkbox"
                    checked={enableMd2}
                    onChange={(e) => onToggleEnableMd2(e.target.checked)}
                    className="rounded border-slate-300 text-sky-600"
                  />
                  <span>MD2</span>
                </label>
              </div>
            </div>
          )}

          <p className="text-[10px] text-slate-500 leading-snug">
            {UI_FRAMEWORK_PROFILES[uiFramework].description}
          </p>
        </div>

        <div className="space-y-1.5 pt-0.5">
          <div
            data-testid="canvas-framework-audit-status"
            className={`px-2 py-1.5 rounded-lg border text-[10.5px] font-semibold flex items-center justify-between gap-2 ${
              canvasSummary.isAlignedWithActive
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800'
                : 'bg-amber-50/90 border-amber-200 text-amber-900'
            }`}
          >
            <span className="truncate">{canvasSummary.statusLabel}</span>
          </div>

          <div className="flex flex-col gap-1">
            <button
              type="button"
              data-testid="convert-canvas-framework-btn"
              onClick={() => {
                onConvertCanvasToFramework?.(uiFramework);
                showTemporaryThemeStatus(
                  `Przekształcono płótno i tokeny na ${UI_FRAMEWORK_PROFILES[uiFramework].label}`
                );
              }}
              className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-2xs ${
                uiFramework === 'bootstrap'
                  ? 'bg-violet-600 hover:bg-violet-700 text-white'
                  : uiFramework === 'material'
                    ? 'bg-sky-600 hover:bg-sky-700 text-white'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span>
                Przekształć całe płótno na{' '}
                {UI_FRAMEWORK_PROFILES[uiFramework].label}
              </span>
            </button>

            {!isMultiSelect &&
              selectedNode &&
              selectedNode.id !== 'root' &&
              selectedNodeFramework !== uiFramework && (
                <button
                  type="button"
                  data-testid="convert-selected-node-framework-btn"
                  onClick={() => {
                    onConvertSelectedNodeToFramework?.(uiFramework);
                    showTemporaryThemeStatus(
                      `Przekształcono „${selectedNode.name}” na ${UI_FRAMEWORK_PROFILES[uiFramework].label}`
                    );
                  }}
                  className="w-full py-1 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 text-[10.5px] font-semibold transition-colors"
                >
                  Przekształć tylko zaznaczony ({selectedNode.name}) na{' '}
                  {UI_FRAMEWORK_PROFILES[uiFramework].shortLabel}
                </button>
              )}
          </div>
        </div>
      </div>

      <div
        data-testid="ai-theme-palette-card"
        className="p-2.5 rounded-lg bg-indigo-50/50 border border-indigo-200/80 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="text-[11px] font-bold text-indigo-950">
              Generator palety AI
            </span>
          </div>
          <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-[10px] font-semibold text-indigo-700">
            AI
          </span>
        </div>

        <div className="flex flex-wrap gap-1">
          {AI_PALETTE_PRESET_PROMPTS.map((presetPrompt) => (
            <button
              key={presetPrompt}
              type="button"
              disabled={isGeneratingThemePalette}
              onClick={() => void handleGenerateThemePalette(presetPrompt)}
              className="px-2 py-0.5 bg-white hover:bg-indigo-100/70 border border-indigo-200 rounded text-[10px] font-medium text-indigo-800 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              {presetPrompt}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5">
          <input
            type="text"
            data-testid="ai-theme-prompt-input"
            aria-label="Opis palety kolorów AI"
            placeholder="np. warm autumn, cyberpunk neon..."
            value={aiThemePrompt}
            onChange={(e) => setAiThemePrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleGenerateThemePalette();
              }
            }}
            className="flex-1 min-w-0 px-2 py-1.5 bg-white border border-indigo-200 rounded-md text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="button"
            data-testid="ai-theme-generate-btn"
            aria-label="Generuj paletę kolorów AI"
            disabled={isGeneratingThemePalette}
            onClick={() => void handleGenerateThemePalette()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 shrink-0"
          >
            {isGeneratingThemePalette ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {isGeneratingThemePalette ? 'Tworzę...' : 'Generuj'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <label className="inline-flex items-center gap-1.5 text-[10px] font-medium text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              data-testid="ai-theme-base-color-toggle"
              checked={useAiBaseColor}
              onChange={(e) => setUseAiBaseColor(e.target.checked)}
              className="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Kolor bazowy</span>
          </label>

          {useAiBaseColor && (
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                data-testid="ai-theme-base-color-input"
                aria-label="Wybierz kolor bazowy palety AI"
                value={aiBaseColor}
                onChange={(e) => setAiBaseColor(e.target.value)}
                className="w-6 h-5 rounded border border-indigo-200 cursor-pointer bg-white p-0.5"
              />
              <span className="text-[10px] font-mono text-slate-600">
                {aiBaseColor}
              </span>
            </div>
          )}
        </div>

        {aiThemeError && (
          <p
            role="alert"
            data-testid="ai-theme-error"
            className="p-2 rounded-md bg-red-50 border border-red-200 text-[11px] text-red-700 leading-snug"
          >
            {aiThemeError}
          </p>
        )}

        {aiThemePalette && (
          <div
            data-testid="ai-theme-preview"
            className="p-2 bg-white border border-indigo-200/80 rounded-lg space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-800 truncate">
                  {aiThemePalette.paletteName}
                </div>
                {aiThemePalette.rationale && (
                  <p className="text-[10px] text-slate-500 leading-snug">
                    {aiThemePalette.rationale}
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-1">
              {aiThemePalette.colors.map((c) => (
                <div
                  key={c.name}
                  className="flex items-center justify-between gap-2 text-[10px] py-0.5"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <svg
                      viewBox="0 0 12 12"
                      className="w-3.5 h-3.5 rounded-xs border border-slate-300 shrink-0"
                      aria-hidden="true"
                    >
                      <rect width="12" height="12" fill={c.value} />
                    </svg>
                    <span className="font-mono text-slate-700 truncate">
                      {c.name}
                    </span>
                  </div>
                  <span className="font-mono text-slate-500 shrink-0">
                    {c.value}
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              data-testid="ai-theme-apply-btn"
              onClick={() => {
                const nextVars = mergeGeneratedPaletteIntoThemeVars(
                  themeVars,
                  aiThemePalette.colors
                );
                onReplaceThemeVars(nextVars);
                showTemporaryThemeStatus(
                  `Zastosowano paletę AI: ${aiThemePalette.paletteName}`
                );
              }}
              className="w-full py-1 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded text-[11px] font-semibold text-indigo-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Zastosuj paletę
            </button>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="inspector-theme-presets"
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600"
            >
              <Palette className="w-3 h-3 text-slate-400" />
              Presets
            </label>
            {activeThemePresetId && (
              <span className="text-[10px] font-medium text-blue-600">
                Aktywny preset
              </span>
            )}
          </div>
          <select
            id="inspector-theme-presets"
            aria-label="Presets"
            value={activeThemePresetId || ''}
            onChange={(e) => {
              const preset = THEME_PRESETS.find((p) => p.id === e.target.value);
              if (!preset) return;
              onReplaceThemeVars(preset.variables.map((v) => ({ ...v })));
              showTemporaryThemeStatus(`Zastosowano: ${preset.name}`);
            }}
            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {!activeThemePresetId && (
              <option value="">Własny motyw (Custom)</option>
            )}
            {THEME_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </div>
        <div
          role="group"
          aria-label="Presety motywu"
          className="grid grid-cols-2 gap-1.5"
        >
          {THEME_PRESETS.map((preset) => {
            const isActive = activeThemePresetId === preset.id;
            const swatches = preset.variables
              .filter((v) => v.category === 'color')
              .slice(0, 3);
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isActive}
                title={preset.description}
                onClick={() => {
                  onReplaceThemeVars(preset.variables.map((v) => ({ ...v })));
                  showTemporaryThemeStatus(`Zastosowano: ${preset.name}`);
                }}
                className={`p-2 rounded-lg border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  isActive
                    ? 'bg-blue-50/80 border-blue-400 text-blue-900 shadow-xs'
                    : 'bg-white border-slate-200 hover:border-blue-300 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <div className="flex items-center gap-1">
                    {swatches.map((sw) => (
                      <svg
                        key={sw.id}
                        viewBox="0 0 12 12"
                        className="w-3 h-3 rounded-xs border border-slate-300/80 shrink-0"
                        aria-hidden="true"
                      >
                        <rect width="12" height="12" fill={sw.value} />
                      </svg>
                    ))}
                  </div>
                  {isActive && <Check className="w-3 h-3 text-blue-600 shrink-0" />}
                </div>
                <span className="block text-[11px] font-semibold leading-tight truncate">
                  {preset.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {showImportTheme && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyImportedThemeText(importThemeDraft);
          }}
          className="p-2.5 bg-white border border-slate-200 rounded-lg space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-700">
              Importuj motyw (JSON / CSS)
            </span>
            <input
              ref={themeFileInputRef}
              type="file"
              accept=".json,.css,application/json,text/css"
              aria-label="Wczytaj plik motywu (.json lub .css)"
              onChange={async (e) => {
                const inputEl = e.currentTarget;
                const file = inputEl.files?.[0];
                if (!file) return;
                try {
                  const text = await file.text();
                  if (!mountedRef.current) return;
                  setImportThemeDraft(text);
                  applyImportedThemeText(text);
                } catch {
                  if (mountedRef.current) {
                    setImportThemeError('Nie udało się odczytać pliku motywu.');
                  }
                } finally {
                  inputEl.value = '';
                }
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => themeFileInputRef.current?.click()}
              className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-semibold rounded border border-slate-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Wybierz plik
            </button>
          </div>

          <textarea
            aria-label="Wklej JSON lub CSS motywu"
            rows={4}
            value={importThemeDraft}
            onChange={(e) => {
              setImportThemeDraft(e.target.value);
              if (importThemeError) setImportThemeError('');
            }}
            placeholder={`:root { --color-primary: #6750A4; }\nlub JSON: { "--color-primary": "#6750A4" }`}
            className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
          />

          {importThemeError && (
            <p role="alert" className="text-[11px] font-medium text-red-600">
              {importThemeError}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            Zastosuj importowany motyw
          </button>
        </form>
      )}

      {showAddVar && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const normalized = normalizeCssVarName(newVarName);
            if (!normalized || !newVarValue.trim()) return;
            onAddThemeVar(normalized, newVarValue.trim(), newVarCategory);
            setNewVarName('');
            setNewVarValue(newVarCategory === 'color' ? '#7c3aed' : '1.25rem');
            setShowAddVar(false);
          }}
          className="p-2.5 bg-white border border-slate-200 rounded-lg space-y-2"
        >
          <input
            type="text"
            aria-label="Nazwa zmiennej CSS"
            placeholder="np. --color-accent"
            value={newVarName}
            onChange={(e) => setNewVarName(e.target.value)}
            className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <select
              aria-label="Kategoria zmiennej"
              value={newVarCategory}
              onChange={(e) => {
                const nextCat = e.target.value as ThemeVarCategory;
                setNewVarCategory(nextCat);
                setNewVarValue(nextCat === 'color' ? '#7c3aed' : '1.25rem');
              }}
              className="px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="color">Kolor</option>
              <option value="fontSize">Rozmiar fontu</option>
            </select>
            <input
              type="text"
              aria-label="Wartość zmiennej CSS"
              placeholder={newVarCategory === 'color' ? '#7c3aed' : '1.25rem'}
              value={newVarValue}
              onChange={(e) => setNewVarValue(e.target.value)}
              className="px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            className="w-full py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            Zapisz zmienną
          </button>
        </form>
      )}

      <div className="space-y-2">
        {themeVars.map((item) => {
          const isColor = item.category === 'color';
          const textVarClass = `text-[var(${item.name})]`;
          const bgVarClass = `bg-[var(${item.name})]`;
          const sizeVarClass = `text-[length:var(${item.name})]`;

          const isTextApplied = isTokenAppliedAcrossSelection(textVarClass);
          const isBgApplied = isTokenAppliedAcrossSelection(bgVarClass);
          const isSizeApplied = isTokenAppliedAcrossSelection(sizeVarClass);

          return (
            <div
              key={item.id}
              className="p-2 bg-white border border-slate-200/90 rounded-lg space-y-1.5"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className="text-[10px] font-mono font-semibold text-slate-700 truncate"
                  title={item.name}
                >
                  {item.name}
                </span>
                <button
                  type="button"
                  aria-label={`Usuń ${item.name}`}
                  onClick={() => onDeleteThemeVar(item.id)}
                  className="p-0.5 text-slate-400 hover:text-red-600 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  data-testid={`theme-var-color-${item.id}`}
                  aria-label={`Wybierz kolor ${item.name}`}
                  value={
                    /^#[0-9a-fA-F]{6}$/.test(item.value)
                      ? item.value
                      : '#2563eb'
                  }
                  onChange={(e) => onUpdateThemeVar(item.id, e.target.value)}
                  className="w-6 h-6 p-0.5 bg-white border border-slate-200 rounded cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  aria-label={`Wartość ${item.name}`}
                  value={item.value}
                  onChange={(e) => onUpdateThemeVar(item.id, e.target.value)}
                  className="flex-1 min-w-0 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {isColor ? (
                  <>
                    <button
                      type="button"
                      title={`Zastosuj ${textVarClass}`}
                      aria-label={`Zastosuj kolor tekstu ${item.name}`}
                      aria-pressed={isTextApplied}
                      onClick={() =>
                        onApplyClassUpdate((curr) =>
                          setTailwindTextColor(
                            curr,
                            isTextApplied ? '' : textVarClass
                          )
                        )
                      }
                      className={`px-1.5 py-1 border rounded text-[10px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isTextApplied
                          ? 'bg-blue-50 border-blue-300 text-blue-700 font-semibold'
                          : 'bg-slate-50 hover:bg-blue-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      Text
                    </button>
                    <button
                      type="button"
                      title={`Zastosuj ${bgVarClass}`}
                      aria-label={`Zastosuj tło ${item.name}`}
                      aria-pressed={isBgApplied}
                      onClick={() =>
                        onApplyClassUpdate((curr) =>
                          setTailwindBgColor(
                            curr,
                            isBgApplied ? '' : bgVarClass
                          )
                        )
                      }
                      className={`px-1.5 py-1 border rounded text-[10px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isBgApplied
                          ? 'bg-blue-50 border-blue-300 text-blue-700 font-semibold'
                          : 'bg-slate-50 hover:bg-blue-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      Bg
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    title={`Zastosuj ${sizeVarClass}`}
                    aria-label={`Zastosuj rozmiar ${item.name}`}
                    aria-pressed={isSizeApplied}
                    onClick={() =>
                      onApplyClassUpdate((curr) =>
                        setTailwindFontSize(
                          curr,
                          isSizeApplied ? '' : sizeVarClass
                        )
                      )
                    }
                    className={`px-2 py-1 border rounded text-[10px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      isSizeApplied
                        ? 'bg-blue-50 border-blue-300 text-blue-700 font-semibold'
                        : 'bg-slate-50 hover:bg-blue-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Size
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
