import type { SiteCanvas } from '../hooks/useSiteCanvas';
import { useEffect, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bookmark,
  Check,
  ClipboardCheck,
  ClipboardCopy,
  ClipboardPaste,
  Code2,
  FileCode2,
  Files,
  Keyboard,
  LayoutGrid,
  ListChecks,
  Palette,
  PanelRightClose,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type {
  BootstrapVersion,
  EditorNode,
  InspectorTab,
  MaterialNodeMeta,
  NodesMap,
  SeoMetadata,
  TailwindVersion,
  TargetFramework,
  ThemeVarCategory,
  ThemeVariable,
  UiGraphicFramework,
  ViewportMode,
} from '../types/editor';
import { INSPECTOR_TAB_STORAGE_KEY } from '../constants/editorDefaults';
import { ICON_LIBRARY } from '../constants/lucideIcons';
import { AccessibilityAuditPanel } from './AccessibilityAuditPanel';
import { AlignSection } from './AlignSection';
import { AutoLayoutSection } from './AutoLayoutSection';
import { CustomStylesPanel } from './CustomStylesPanel';
import { DesignLintPanel } from './DesignLintPanel';
import { DevToolsPanel } from './DevToolsPanel';
import { EffectPresetsSection } from './EffectPresetsSection';
import { ElementMetadataSection } from './ElementMetadataSection';
import { ExportPreviewPanel } from './ExportPreviewPanel';
import { GridLayoutPanel } from './GridLayoutPanel';
import { KeyboardShortcutsPanel } from './KeyboardShortcutsPanel';
import { NodeCommentsSection } from './NodeCommentsSection';
import { ResponsiveStyleSection } from './ResponsiveStyleSection';
import { SeoPreview } from './SeoPreview';
import { SitemapGenerator } from './SitemapGenerator';
import { SmartLayoutSection } from './SmartLayoutSection';
import { ThemeSystemSection } from './ThemeSystemSection';
import { ThemeUsageDashboard } from './ThemeUsageDashboard';
import { VariantLibraryDropdown } from './VariantLibraryDropdown';
import { useTemporaryFlag } from '../hooks/useTemporaryFlag';
import type { DesignLintIssue } from '../utils/designLint';
import { readStoredString, writeStoredString } from '../utils/storage';
import type { StyleClipboardPayload } from '../utils/studioEnhancements';
import { isNodeLockedInTree } from '../utils/alignAndLock';
import { UI_FRAMEWORK_PROFILES } from '../utils/uiFrameworkEngine';
import {
  ALIGN_ITEMS_CLASSES,
  BORDER_RADIUS_CLASSES,
  BOX_SHADOW_CLASSES,
  FLEX_DIRECTION_CLASSES,
  FONT_WEIGHT_CLASSES,
  HOVER_TRANSFORM_CLASSES,
  JUSTIFY_CONTENT_CLASSES,
  KEYFRAME_ANIMATION_CLASSES,
  TEXT_ALIGN_CLASSES,
  TRANSITION_DURATION_CLASSES,
  TRANSITION_EASING_CLASSES,
  TRANSITION_PROPERTY_CLASSES,
  getSharedGroupTokenAcrossNodes,
  getSharedSpacingValueAcrossNodes,
  getSharedTextColorAcrossNodes,
  getTailwindGroupToken,
  getTailwindSpacingValue,
  getTailwindTextColor,
  setTailwindBgColor,
  setTailwindFlexDirection,
  setTailwindFontSize,
  setTailwindSpacingValue,
  setTailwindTextColor,
  toggleTailwindGroup,
  type SpacingPrefix,
} from '../utils/editorLogic';
import {
  TAILWIND_HEIGHT_PRESET_OPTIONS,
  TAILWIND_WIDTH_PRESET_OPTIONS,
  applyNamedTailwindSizeToken,
  extractTailwindSizeTokens,
} from '../utils/smartGuides';
import {
  ANIMATION_PRESETS,
  applyAnimationPresetToClassName,
  detectActiveAnimationPresetId,
} from '../utils/elementMetadata';

interface InspectorPanelProps {
  site?: SiteCanvas;
  selectedId: string;
  selectedIds: string[];
  selectedNode: EditorNode | undefined;
  nodes: NodesMap;
  onUpdateNode: (key: string, value: string, isProp?: boolean) => void;
  onBulkUpdateClassName: (
    updater: (currClass: string, node: EditorNode) => string
  ) => void;
  onAppendBulkClasses: (extraClasses: string) => void;
  onClearMultiSelect: () => void;
  onBulkDeleteNodes: () => void;
  onReplaceNodes: (nextNodes: NodesMap) => void;
  onUpdateNodeClassById: (nodeId: string, nextClassName: string) => void;
  onSelectNode: (nodeId: string) => void;
  onAddGridNode: () => void;
  onDuplicateNode: () => void;
  onDeleteNode: () => void;
  onSaveAsComponent: () => void;
  showShortcutsModal: boolean;
  onToggleShortcutsModal: () => void;
  themeVars: ThemeVariable[];
  onAddThemeVar: (name: string, value: string, category: ThemeVarCategory) => void;
  onUpdateThemeVar: (id: string, value: string) => void;
  onDeleteThemeVar: (id: string) => void;
  onReplaceThemeVars: (nextVars: ThemeVariable[]) => void;
  onSetNodeThemeOverride: (varName: string, overrideValue: string | null) => void;
  onClearNodeThemeOverrides: () => void;
  onFixDesignLintIssue: (issue: DesignLintIssue) => void;
  onFixAllDesignLint: () => number;
  onCollapse?: () => void;
  seoMetadata: SeoMetadata;
  onChangeSeo: (field: keyof SeoMetadata, value: string) => void;
  onAddNodeComment: (nodeId: string, text: string) => void;
  onDeleteNodeComment: (nodeId: string, commentId: string) => void;
  tailwindVersion: TailwindVersion;
  onChangeTailwindVersion: (version: TailwindVersion) => void;
  bootstrapVersion: BootstrapVersion;
  onChangeBootstrapVersion: (version: BootstrapVersion) => void;
  sharedThemeCss: string;
  onChangeSharedThemeCss: (nextCss: string) => void;
  onUpdateNodeCustomCss: (nodeId: string, nextCss: string) => void;
  onUpdateNodeMaterialMeta: (
    nodeId: string,
    updater: (curr: MaterialNodeMeta) => MaterialNodeMeta
  ) => void;
  onSetNodeHtmlAttr: (nodeId: string, attrName: string, attrValue: string) => void;
  onRemoveNodeHtmlAttr: (nodeId: string, attrName: string) => void;
  targetFramework: TargetFramework;
  globalAnimationsEnabled: boolean;
  onToggleGlobalAnimations: () => void;
  styleClipboard: StyleClipboardPayload | null;
  onCopyStyle: () => void;
  onPasteStyle: () => void;
  uiFramework: UiGraphicFramework;
  responsiveViewport?: ViewportMode;
  onChangeResponsiveViewport?: (viewport: ViewportMode) => void;
}

const INSPECTOR_TABS = [
  { id: 'properties', label: 'Właściwości', icon: SlidersHorizontal },
  { id: 'grid-layout', label: 'Grid Layout', icon: LayoutGrid },
  {
    id: 'custom-styles',
    label: 'Styles',
    icon: Palette,
    testId: 'tab-custom-styles',
    ariaLabel: 'Custom Styles',
  },
  {
    id: 'export-preview',
    label: 'Export Preview',
    icon: FileCode2,
    testId: 'tab-export-preview',
    ariaLabel: 'Export Preview',
    title: 'Export Preview — surowy kod HTML/JSX zaznaczonego elementu',
  },
  { id: 'devtools', label: 'DevTools', icon: Code2 },
  {
    id: 'shortcuts',
    label: 'Shortcuts',
    icon: Keyboard,
    title: 'Keyboard Shortcuts',
  },
] as const;

const ALLOWED_INSPECTOR_TABS: readonly InspectorTab[] = INSPECTOR_TABS.map(
  (t) => t.id
);

const LAYOUT_OPTIONS = [
  { label: 'Kolumna', cls: 'flex-col' },
  { label: 'Wiersz', cls: 'flex-row' },
  { label: 'Grid 2x', cls: 'grid-cols-2' },
] as const;

const GRID_COLUMN_OPTIONS = [
  { label: '1 kol.', cls: 'grid-cols-1' },
  { label: '2 kol.', cls: 'grid-cols-2' },
  { label: '3 kol.', cls: 'grid-cols-3' },
  { label: '4 kol.', cls: 'grid-cols-4' },
] as const;

const GRID_GAP_OPTIONS = [
  { label: 'gap-2', cls: 'gap-2' },
  { label: 'gap-4', cls: 'gap-4' },
  { label: 'gap-6', cls: 'gap-6' },
  { label: 'gap-8', cls: 'gap-8' },
] as const;

const PADDING_VALUES = ['0', '1', '2', '2.5', '3', '4', '5', '6', '8', '10', '12', '16'];
const MARGIN_VALUES = ['0', '1', '2', '3', '4', '5', '6', '8', '10', '12', '16', 'auto'];

const TEXT_ALIGN_OPTIONS = [
  { cls: 'text-left', label: 'Wyrównaj do lewej', icon: AlignLeft },
  { cls: 'text-center', label: 'Wyśrodkuj tekst', icon: AlignCenter },
  { cls: 'text-right', label: 'Wyrównaj do prawej', icon: AlignRight },
  { cls: 'text-justify', label: 'Wyjustuj tekst', icon: AlignJustify },
] as const;

const FONT_WEIGHT_OPTIONS = [
  { cls: 'font-light', label: 'Lekki (font-light)' },
  { cls: 'font-normal', label: 'Normalny (font-normal)' },
  { cls: 'font-medium', label: 'Średni (font-medium)' },
  { cls: 'font-semibold', label: 'Półgruby (font-semibold)' },
  { cls: 'font-bold', label: 'Pogrubiony (font-bold)' },
  { cls: 'font-extrabold', label: 'Bardzo gruby (font-extrabold)' },
] as const;

const TEXT_COLOR_SWATCHES = [
  { cls: 'text-slate-900', label: 'Ciemny łupkowy', swatchClass: 'bg-slate-900 border-slate-900' },
  { cls: 'text-slate-600', label: 'Szary średni', swatchClass: 'bg-slate-600 border-slate-600' },
  { cls: 'text-slate-400', label: 'Szary jasny', swatchClass: 'bg-slate-400 border-slate-400' },
  { cls: 'text-white', label: 'Biały', swatchClass: 'bg-white border-slate-300' },
  { cls: 'text-blue-600', label: 'Niebieski', swatchClass: 'bg-blue-600 border-blue-600' },
  { cls: 'text-emerald-600', label: 'Szmaragdowy', swatchClass: 'bg-emerald-600 border-emerald-600' },
  { cls: 'text-amber-600', label: 'Bursztynowy', swatchClass: 'bg-amber-600 border-amber-600' },
  { cls: 'text-red-600', label: 'Czerwony', swatchClass: 'bg-red-600 border-red-600' },
] as const;

const SHADOW_PRESETS = [
  { cls: 'shadow-sm', label: 'shadow-sm' },
  { cls: 'shadow', label: 'shadow' },
  { cls: 'shadow-md', label: 'shadow-md' },
  { cls: 'shadow-lg', label: 'shadow-lg' },
  { cls: 'shadow-xl', label: 'shadow-xl' },
  { cls: 'shadow-2xl', label: 'shadow-2xl' },
] as const;

const RADIUS_PRESETS = [
  { cls: 'rounded-sm', label: 'rounded-sm' },
  { cls: 'rounded-md', label: 'rounded-md' },
  { cls: 'rounded-lg', label: 'rounded-lg' },
  { cls: 'rounded-xl', label: 'rounded-xl' },
  { cls: 'rounded-2xl', label: 'rounded-2xl' },
  { cls: 'rounded-full', label: 'rounded-full' },
] as const;

const FLEX_DIRECTION_OPTIONS = [
  { cls: 'flex-row', label: 'row', title: 'Poziomo (flex-row)' },
  { cls: 'flex-col', label: 'col', title: 'Pionowo (flex-col)' },
  { cls: 'flex-row-reverse', label: 'row-rev', title: 'Poziomo odwrócone (flex-row-reverse)' },
  { cls: 'flex-col-reverse', label: 'col-rev', title: 'Pionowo odwrócone (flex-col-reverse)' },
] as const;

const JUSTIFY_CONTENT_OPTIONS = [
  { cls: 'justify-start', label: 'Start (justify-start)' },
  { cls: 'justify-center', label: 'Center (justify-center)' },
  { cls: 'justify-end', label: 'End (justify-end)' },
  { cls: 'justify-between', label: 'Between (justify-between)' },
  { cls: 'justify-around', label: 'Around (justify-around)' },
  { cls: 'justify-evenly', label: 'Evenly (justify-evenly)' },
] as const;

const ALIGN_ITEMS_OPTIONS = [
  { cls: 'items-start', label: 'Start (items-start)' },
  { cls: 'items-center', label: 'Center (items-center)' },
  { cls: 'items-end', label: 'End (items-end)' },
  { cls: 'items-stretch', label: 'Stretch (items-stretch)' },
  { cls: 'items-baseline', label: 'Baseline (items-baseline)' },
] as const;

const TRANSITION_PROPERTY_OPTIONS = [
  { cls: 'transition', label: 'Standardowa (transition)' },
  { cls: 'transition-all', label: 'Wszystkie (transition-all)' },
  { cls: 'transition-colors', label: 'Kolory (transition-colors)' },
  { cls: 'transition-transform', label: 'Transformacje (transition-transform)' },
  { cls: 'transition-opacity', label: 'Krycie (transition-opacity)' },
  { cls: 'transition-shadow', label: 'Cień (transition-shadow)' },
  { cls: 'transition-none', label: 'Wyłączona (transition-none)' },
] as const;

const TRANSITION_DURATION_OPTIONS = [
  { cls: 'duration-75', label: 'duration-75' },
  { cls: 'duration-100', label: 'duration-100' },
  { cls: 'duration-150', label: 'duration-150' },
  { cls: 'duration-200', label: 'duration-200' },
  { cls: 'duration-300', label: 'duration-300' },
  { cls: 'duration-500', label: 'duration-500' },
  { cls: 'duration-700', label: 'duration-700' },
  { cls: 'duration-1000', label: 'duration-1000' },
] as const;

const TRANSITION_EASING_OPTIONS = [
  { cls: 'ease-linear', label: 'ease-linear' },
  { cls: 'ease-in', label: 'ease-in' },
  { cls: 'ease-out', label: 'ease-out' },
  { cls: 'ease-in-out', label: 'ease-in-out' },
] as const;

const HOVER_TRANSFORM_OPTIONS = [
  { cls: 'hover:scale-105', label: 'Powiększ 105% (hover:scale-105)' },
  { cls: 'hover:scale-110', label: 'Powiększ 110% (hover:scale-110)' },
  { cls: 'hover:scale-95', label: 'Zmniejsz 95% (hover:scale-95)' },
  { cls: 'hover:-translate-y-0.5', label: 'Unieś lekko (hover:-translate-y-0.5)' },
  { cls: 'hover:-translate-y-1', label: 'Unieś wyżej (hover:-translate-y-1)' },
  { cls: 'active:scale-95', label: 'Wciśnięcie (active:scale-95)' },
] as const;

const KEYFRAME_ANIMATION_OPTIONS = [
  { cls: 'animate-none', label: 'Brak animacji (animate-none)' },
  { cls: 'animate-fade-in', label: 'Fade In (animate-fade-in)' },
  { cls: 'animate-slide-up', label: 'Slide Up (animate-slide-up)' },
  { cls: 'animate-scale-in', label: 'Scale In (animate-scale-in)' },
  { cls: 'animate-pulse', label: 'Pulsowanie (animate-pulse)' },
  { cls: 'animate-bounce', label: 'Odbijanie (animate-bounce)' },
  { cls: 'animate-ping', label: 'Impuls (animate-ping)' },
  { cls: 'animate-spin', label: 'Obrót (animate-spin)' },
] as const;

export function InspectorPanel({
  site,
  selectedId,
  selectedIds,
  selectedNode,
  nodes,
  onUpdateNode,
  onBulkUpdateClassName,
  onAppendBulkClasses,
  onClearMultiSelect,
  onBulkDeleteNodes,
  onReplaceNodes,
  onUpdateNodeClassById,
  onSelectNode,
  onAddGridNode,
  onDuplicateNode,
  onDeleteNode,
  onSaveAsComponent,
  showShortcutsModal,
  onToggleShortcutsModal,
  themeVars,
  onAddThemeVar,
  onUpdateThemeVar,
  onDeleteThemeVar,
  onReplaceThemeVars,
  onSetNodeThemeOverride,
  onClearNodeThemeOverrides,
  onFixDesignLintIssue,
  onFixAllDesignLint,
  onCollapse,
  seoMetadata,
  onChangeSeo,
  onAddNodeComment,
  onDeleteNodeComment,
  tailwindVersion,
  onChangeTailwindVersion,
  bootstrapVersion,
  onChangeBootstrapVersion,
  sharedThemeCss,
  onChangeSharedThemeCss,
  onUpdateNodeCustomCss,
  onUpdateNodeMaterialMeta,
  onSetNodeHtmlAttr,
  onRemoveNodeHtmlAttr,
  targetFramework,
  globalAnimationsEnabled,
  onToggleGlobalAnimations,
  styleClipboard,
  onCopyStyle,
  onPasteStyle,
  uiFramework,
  responsiveViewport,
  onChangeResponsiveViewport,
}: InspectorPanelProps) {
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>(() =>
    readStoredString<InspectorTab>(
      INSPECTOR_TAB_STORAGE_KEY,
      'properties',
      ALLOWED_INSPECTOR_TABS
    )
  );
  const [showIndividualSides, setShowIndividualSides] = useState(false);
  const [savedNotice, triggerSavedNotice, clearSavedNotice] =
    useTemporaryFlag(1800);
  const [copiedStyleNotice, triggerCopiedStyleNotice] = useTemporaryFlag(1600);
  const [pastedStyleNotice, triggerPastedStyleNotice] = useTemporaryFlag(1600);
  const usesUtilities = uiFramework === 'tailwind' || uiFramework === 'shadcn';
  const activeTab = !usesUtilities && inspectorTab === 'grid-layout' ? 'properties' : inspectorTab;
  const [bulkCustomClasses, setBulkCustomClasses] = useState('');

  useEffect(() => {
    writeStoredString(INSPECTOR_TAB_STORAGE_KEY, inspectorTab);
  }, [inspectorTab]);

  useEffect(() => {
    clearSavedNotice();
  }, [selectedId, clearSavedNotice]);

  const activeIds =
    selectedIds.length > 1
      ? selectedIds.filter((id) => Boolean(nodes[id]))
      : selectedNode
        ? [selectedId]
        : [];
  const isMultiSelect = activeIds.length > 1;

  const classNameValue = selectedNode?.props.className || '';
  const classTokens = classNameValue.split(/\s+/).filter(Boolean);

  const applyClassUpdate = (
    updater: (currClass: string, node: EditorNode) => string
  ) => {
    if (isMultiSelect) {
      onBulkUpdateClassName(updater);
    } else if (selectedNode) {
      onUpdateNode('className', updater(classNameValue, selectedNode), true);
    }
  };

  const readSpacing = (prefix: SpacingPrefix): string =>
    isMultiSelect
      ? getSharedSpacingValueAcrossNodes(nodes, activeIds, prefix)
      : getTailwindSpacingValue(classNameValue, prefix);

  const readGroupToken = (groupClasses: readonly string[]): string =>
    isMultiSelect
      ? getSharedGroupTokenAcrossNodes(nodes, activeIds, groupClasses)
      : getTailwindGroupToken(classNameValue, groupClasses);

  const hasSideTokens = (
    ['pt', 'pr', 'pb', 'pl', 'mt', 'mr', 'mb', 'ml'] as SpacingPrefix[]
  ).some((prefix) => Boolean(readSpacing(prefix)));

  const sidesVisible = showIndividualSides || hasSideTokens;

  const handleSpacingChange = (prefix: SpacingPrefix, value: string) => {
    applyClassUpdate((curr) => setTailwindSpacingValue(curr, prefix, value));
  };

  const activeTextAlign = readGroupToken(TEXT_ALIGN_CLASSES);
  const activeFontWeight = readGroupToken(FONT_WEIGHT_CLASSES);
  const activeTextColor = isMultiSelect
    ? getSharedTextColorAcrossNodes(nodes, activeIds)
    : getTailwindTextColor(classNameValue);

  const activeShadow = readGroupToken(BOX_SHADOW_CLASSES);
  const hasShadow = Boolean(activeShadow && activeShadow !== 'shadow-none');

  const activeRadius = readGroupToken(BORDER_RADIUS_CLASSES);
  const hasRadius = Boolean(activeRadius && activeRadius !== 'rounded-none');

  const activeFlexDirection = getTailwindGroupToken(
    classNameValue,
    FLEX_DIRECTION_CLASSES
  );
  const activeJustifyContent = getTailwindGroupToken(
    classNameValue,
    JUSTIFY_CONTENT_CLASSES
  );
  const activeAlignItems = getTailwindGroupToken(
    classNameValue,
    ALIGN_ITEMS_CLASSES
  );

  const activeTransitionProp = readGroupToken(TRANSITION_PROPERTY_CLASSES);
  const activeTransitionDuration = readGroupToken(TRANSITION_DURATION_CLASSES);
  const activeTransitionEasing = readGroupToken(TRANSITION_EASING_CLASSES);
  const activeHoverTransform = readGroupToken(HOVER_TRANSFORM_CLASSES);
  const activeKeyframeAnimation = readGroupToken(KEYFRAME_ANIMATION_CLASSES);
  const activeAnimationPresetId = !isMultiSelect
    ? detectActiveAnimationPresetId(classNameValue)
    : (() => {
        const ids = activeIds.map((nodeId) =>
          detectActiveAnimationPresetId(nodes[nodeId]?.props.className || '')
        );
        return ids.length > 0 && ids[0] && ids.every((presetId) => presetId === ids[0])
          ? ids[0]
          : null;
      })();
  const hasAnyAnimation = Boolean(
    activeAnimationPresetId ||
      activeTransitionProp ||
      activeTransitionDuration ||
      activeTransitionEasing ||
      activeHoverTransform ||
      activeKeyframeAnimation
  );

  return (
    <aside
      data-testid="inspector-sidebar"
      className="w-[356px] max-w-full min-w-0 bg-white border-l border-slate-200 flex flex-col shrink-0 z-20"
    >
      <div className="h-14 px-3.5 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-bold text-sm text-slate-900">Inspektor</h2>
          {isMultiSelect ? (
            <span className="text-xs font-semibold text-violet-700">
              {activeIds.length} zazn.
            </span>
          ) : (
            selectedNode && (
              <span className="text-xs text-slate-500 font-mono truncate">
                {site && selectedNode.props.htmlTag ? `<${selectedNode.props.htmlTag}>` : selectedNode.type}
              </span>
            )
          )}
        </div>
        {onCollapse && (
          <button
            type="button"
            data-testid="collapse-right-sidebar-btn"
            onClick={onCollapse}
            title="Ukryj panel Inspektora"
            aria-label="Ukryj Inspektor"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <PanelRightClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {site ? <SiteProperties site={site} /> : <>
      <div
        role="tablist"
        aria-label="Tryb inspektora"
        className="grid grid-cols-3 p-1.5 gap-1 border-b border-slate-100 bg-slate-50/70 shrink-0"
      >
        {INSPECTOR_TABS.filter(tab => tab.id !== 'grid-layout' || usesUtilities).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-testid={'testId' in tab ? tab.testId : undefined}
              title={'title' in tab ? tab.title : undefined}
              aria-label={'ariaLabel' in tab ? tab.ariaLabel : undefined}
              aria-selected={isActive}
              onClick={() => setInspectorTab(tab.id)}
              className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-md text-[10.5px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isActive
                  ? 'bg-white text-blue-600 shadow-sm border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent'
              }`}
            >
              <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>
      {inspectorTab === 'shortcuts' ? (
        <KeyboardShortcutsPanel
          isFloatingModalOpen={showShortcutsModal}
          onOpenFloatingModal={onToggleShortcutsModal}
        />
      ) : activeTab === 'export-preview' ? (
        <ExportPreviewPanel
          nodes={nodes}
          selectedIds={activeIds}
          targetFramework={targetFramework}
        />
      ) : activeTab === 'grid-layout' ? (
        <GridLayoutPanel
          selectedId={selectedId}
          selectedNode={selectedNode}
          isMultiSelect={isMultiSelect}
          nodes={nodes}
          onUpdateNodeClass={(nextClassName) =>
            onUpdateNode('className', nextClassName, true)
          }
          onUpdateNodeClassById={onUpdateNodeClassById}
          onSelectNode={onSelectNode}
          onAddGridNode={onAddGridNode}
        />
      ) : inspectorTab === 'custom-styles' ? (
        <CustomStylesPanel
          selectedId={selectedId}
          key={uiFramework}
          selectedNode={selectedNode}
          isMultiSelect={isMultiSelect}
          themeVars={themeVars}
          tailwindVersion={tailwindVersion}
          onChangeTailwindVersion={onChangeTailwindVersion}
          bootstrapVersion={bootstrapVersion}
          onChangeBootstrapVersion={onChangeBootstrapVersion}
          sharedThemeCss={sharedThemeCss}
          onChangeSharedThemeCss={onChangeSharedThemeCss}
          onUpdateNodeClass={(nextClassName) =>
            onUpdateNode('className', nextClassName, true)
          }
          onUpdateNodeCustomCss={onUpdateNodeCustomCss}
          onUpdateNodeMaterialMeta={onUpdateNodeMaterialMeta}
          onUpdateThemeVar={onUpdateThemeVar}
          uiFramework={uiFramework}
        />
      ) : inspectorTab === 'devtools' ? (
        <DevToolsPanel
          selectedId={selectedId}
          selectedNode={selectedNode}
          nodes={nodes}
          themeVars={themeVars}
          onUpdateNode={onUpdateNode}
          onReplaceNodes={onReplaceNodes}
        />
      ) : selectedNode || isMultiSelect ? (
        <div className="p-4 flex-1 overflow-y-auto flex flex-col gap-5">
          {isMultiSelect && (
            <section
              aria-label="Multi-Selection"
              className="p-3 bg-violet-50/90 border border-violet-200 rounded-xl space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-violet-900">
                  <ListChecks className="w-3.5 h-3.5 text-violet-600" />
                  Multi-Selection ({activeIds.length})
                </div>
                <button
                  type="button"
                  aria-label="Wyczyść wielokrotne zaznaczenie"
                  onClick={onClearMultiSelect}
                  className="text-[11px] font-medium text-violet-700 hover:text-violet-900 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded px-1"
                >
                  Wyczyść
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {activeIds.map((nodeId) => (
                  <span
                    key={nodeId}
                    className="px-1.5 py-0.5 rounded bg-white border border-violet-200 text-[10px] font-medium text-violet-800 truncate max-w-[120px]"
                  >
                    {nodes[nodeId]?.name || nodes[nodeId]?.type}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-violet-700/90 leading-snug">
                Zmiany w sekcjach Align, Layout, Typography, Effects, Animations i Theme aktualizują wszystkie zaznaczone elementy.
              </p>
            </section>
          )}

          {!isMultiSelect && selectedNode && (
            <div className="space-y-1.5">
              <label
                htmlFor="inspector-layer-name"
                className="block text-[11px] font-bold text-slate-500 tracking-wide"
              >
                Nazwa warstwy
              </label>
              <input
                id="inspector-layer-name"
                type="text"
                placeholder="np. Submit Button"
                value={selectedNode.name || ''}
                onChange={(e) => onUpdateNode('name', e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
              />
            </div>
          )}

          {!isMultiSelect && selectedNode && (
            <ContentFields selectedNode={selectedNode} onUpdateNode={onUpdateNode} />
          )}

          {!isMultiSelect && selectedNode && (
            <ResponsiveStyleSection
              uiFramework={uiFramework}
              className={classNameValue}
              disabled={isNodeLockedInTree(nodes, selectedId)}
              viewport={responsiveViewport}
              onChangeViewport={onChangeResponsiveViewport}
              onChange={(nextClassName) => onUpdateNode('className', nextClassName, true)}
            />
          )}

          {uiFramework === 'shadcn' && !isMultiSelect && selectedNode &&
            (selectedNode.type === 'Button' || selectedNode.type === 'Badge') && (
              <label className="flex items-center justify-between gap-2 text-xs font-medium">
                shadcn/ui · Variant
                <select className="rounded border border-slate-200 bg-white px-2 py-1.5"
                  value={selectedNode.htmlAttrs?.['data-variant'] || 'default'}
                  disabled={isNodeLockedInTree(nodes, selectedId)}
                  onChange={event => onSetNodeHtmlAttr(selectedId, 'data-variant', event.target.value)}>
                  {['default', 'secondary', 'outline', 'ghost', 'destructive'].map(variant =>
                    <option key={variant} value={variant}>{variant}</option>
                  )}
                </select>
              </label>
            )}

          {uiFramework === 'tailwind' && (
            <VariantLibraryDropdown
              nodes={nodes}
              selectedIds={activeIds}
              onReplaceNodes={onReplaceNodes}
            />
          )}

          {!isMultiSelect && selectedId !== 'root' && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                title="Duplikuj (Ctrl+Alt+D)"
                onClick={onDuplicateNode}
                className="flex items-center justify-center gap-1.5 py-1.5 px-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-lg text-xs font-medium text-slate-700 hover:text-blue-700 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <Files className="w-3.5 h-3.5" /> Kopiuj
              </button>
              <button
                type="button"
                title="Zapisz jako komponent w Saved Components"
                aria-label="Zapisz jako komponent"
                onClick={() => {
                  onSaveAsComponent();
                  triggerSavedNotice();
                }}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 border rounded-lg text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  savedNotice
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                    : 'bg-slate-50 hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-700 hover:text-blue-700'
                }`}
              >
                {savedNotice ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Bookmark className="w-3.5 h-3.5" />
                )}
                {savedNotice ? 'Zapisano' : 'Zapisz'}
              </button>
            </div>
          )}

          <div
            data-testid="style-clipboard-controls"
            className="grid grid-cols-2 gap-2"
          >
            <button
              type="button"
              data-testid="copy-node-style-btn"
              disabled={isMultiSelect || !selectedNode}
              title="Kopiuj styl warstwy: klasy CSS, własny CSS i zmienne motywu (Ctrl+Alt+C)"
              onClick={() => {
                onCopyStyle();
                triggerCopiedStyleNotice();
              }}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 border rounded-lg text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                copiedStyleNotice
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-slate-50 hover:bg-indigo-50 border-slate-200 hover:border-indigo-300 text-slate-700 hover:text-indigo-700'
              }`}
            >
              {copiedStyleNotice ? (
                <ClipboardCheck className="w-3.5 h-3.5" />
              ) : (
                <ClipboardCopy className="w-3.5 h-3.5" />
              )}
              {copiedStyleNotice ? 'Skopiowano styl' : 'Kopiuj styl'}
            </button>
            <button
              type="button"
              data-testid="paste-node-style-btn"
              disabled={!styleClipboard}
              title={
                styleClipboard
                  ? `Wklej styl z „${styleClipboard.sourceNodeName}” (Ctrl+Alt+V)`
                  : 'Najpierw skopiuj styl dowolnej warstwy (Ctrl+Alt+C)'
              }
              onClick={() => {
                onPasteStyle();
                triggerPastedStyleNotice();
              }}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 border rounded-lg text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                pastedStyleNotice
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : styleClipboard
                    ? 'bg-indigo-50/70 hover:bg-indigo-100 border-indigo-200 text-indigo-800'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
              }`}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              {pastedStyleNotice ? 'Wklejono styl' : 'Wklej styl'}
            </button>
          </div>

          {!isMultiSelect && selectedNode && (
            <ElementMetadataSection
              selectedNode={selectedNode}
              onSetHtmlAttr={onSetNodeHtmlAttr}
              onRemoveHtmlAttr={onRemoveNodeHtmlAttr}
            />
          )}

          {!isMultiSelect && selectedNode?.type === 'Icon' && (
            <section
              aria-label="Wybór ikony"
              className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200/80"
            >
              <span className="block text-[11px] font-bold text-slate-500 tracking-wide">
                Ikona Lucide ({selectedNode.props.iconName || 'Star'})
              </span>
              <div className="grid grid-cols-6 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
                {ICON_LIBRARY.map(({ name, component: IconComp }) => {
                  const isActive = (selectedNode.props.iconName || 'Star') === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      title={name}
                      aria-label={`Zmień ikonę na ${name}`}
                      aria-pressed={isActive}
                      onClick={() => onUpdateNode('iconName', name, true)}
                      className={`p-1.5 rounded-md border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isActive
                          ? 'bg-blue-50 border-blue-300 text-blue-700'
                          : 'bg-white hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-600'
                      }`}
                    >
                      <IconComp className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {usesUtilities && <>
          <AlignSection
            nodes={nodes}
            selectedIds={activeIds}
            onReplaceNodes={onReplaceNodes}
          />

          {!isMultiSelect &&
            selectedNode &&
            (selectedNode.type === 'Container' ||
              selectedNode.type === 'Grid') && (
              <AutoLayoutSection
                nodes={nodes}
                selectedNode={selectedNode}
                onReplaceNodes={onReplaceNodes}
              />
            )}

          {!isMultiSelect &&
            selectedNode &&
            (selectedNode.type === 'Container' ||
              selectedNode.type === 'Grid') && (
              <SmartLayoutSection
                selectedNode={selectedNode}
                nodes={nodes}
                onApplyClassName={(updated) =>
                  onUpdateNode('className', updated, true)
                }
              />
            )}

          {!isMultiSelect && selectedNode?.type === 'Container' && (
            <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200/80">
              <span className="block text-[11px] font-bold text-slate-500 tracking-wide">
                Układ (Flex / Grid)
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {LAYOUT_OPTIONS.map((opt) => {
                  const isGrid = opt.cls.startsWith('grid');
                  const isActive = classTokens.includes(opt.cls);
                  return (
                    <button
                      key={opt.cls}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        const updated = toggleTailwindGroup(
                          selectedNode.props.className,
                          [
                            'flex',
                            'grid',
                            'flex-col',
                            'flex-row',
                            'grid-cols-2',
                          ],
                          isGrid ? `grid ${opt.cls}` : `flex ${opt.cls}`
                        );
                        onUpdateNode('className', updated, true);
                      }}
                      className={`py-1.5 px-2 border rounded-md text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isActive
                          ? 'bg-blue-50 border-blue-300 text-blue-700 font-semibold'
                          : 'bg-white hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!isMultiSelect && selectedNode?.type === 'Container' && (
            <section
              aria-label="Flexbox"
              className="space-y-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80"
            >
              <h3 className="text-[11px] font-bold text-slate-500 tracking-wide">
                Flexbox
              </h3>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-slate-600">
                  Flex Direction
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {FLEX_DIRECTION_OPTIONS.map((opt) => {
                    const isActive = activeFlexDirection === opt.cls;
                    return (
                      <button
                        key={opt.cls}
                        type="button"
                        title={opt.title}
                        aria-label={`Flex direction ${opt.cls}`}
                        aria-pressed={isActive}
                        onClick={() => {
                          const updated = setTailwindFlexDirection(
                            classNameValue,
                            opt.cls
                          );
                          onUpdateNode('className', updated, true);
                        }}
                        className={`py-1.5 px-1 border rounded-md text-[10px] font-mono transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                          isActive
                            ? 'bg-blue-50 border-blue-300 text-blue-700 font-semibold'
                            : 'bg-white hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <label className="block space-y-1">
                  <span className="block text-[10px] font-semibold text-slate-600">
                    Justify Content
                  </span>
                  <select
                    aria-label="Justify content"
                    value={activeJustifyContent}
                    onChange={(e) => {
                      const updated = toggleTailwindGroup(
                        classNameValue,
                        [...JUSTIFY_CONTENT_CLASSES],
                        e.target.value
                      );
                      onUpdateNode('className', updated, true);
                    }}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Domyślne</option>
                    {JUSTIFY_CONTENT_OPTIONS.map((opt) => (
                      <option key={opt.cls} value={opt.cls}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="block text-[10px] font-semibold text-slate-600">
                    Align Items
                  </span>
                  <select
                    aria-label="Align items"
                    value={activeAlignItems}
                    onChange={(e) => {
                      const updated = toggleTailwindGroup(
                        classNameValue,
                        [...ALIGN_ITEMS_CLASSES],
                        e.target.value
                      );
                      onUpdateNode('className', updated, true);
                    }}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Domyślne</option>
                    {ALIGN_ITEMS_OPTIONS.map((opt) => (
                      <option key={opt.cls} value={opt.cls}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>
          )}

          {!isMultiSelect && selectedNode?.type === 'Grid' && (
            <div className="space-y-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200/80">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-[11px] font-bold text-slate-500 tracking-wide">
                  Kolumny Grid
                </span>
                <button
                  type="button"
                  onClick={() => setInspectorTab('grid-layout')}
                  className="text-[11px] font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1"
                >
                  Pełny Grid Layout
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {GRID_COLUMN_OPTIONS.map((opt) => {
                  const isActive = classTokens.includes(opt.cls);
                  return (
                    <button
                      key={opt.cls}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        const updated = toggleTailwindGroup(
                          selectedNode.props.className,
                          [
                            'flex',
                            'grid',
                            'grid-cols-1',
                            'grid-cols-2',
                            'grid-cols-3',
                            'grid-cols-4',
                          ],
                          `grid ${opt.cls}`
                        );
                        onUpdateNode('className', updated, true);
                      }}
                      className={`py-1.5 px-1.5 border rounded-md text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isActive
                          ? 'bg-blue-50 border-blue-300 text-blue-700 font-semibold'
                          : 'bg-white hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {GRID_GAP_OPTIONS.map((opt) => {
                  const isActive = classTokens.includes(opt.cls);
                  return (
                    <button
                      key={opt.cls}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        const updated = toggleTailwindGroup(
                          selectedNode.props.className,
                          ['gap-1', 'gap-2', 'gap-3', 'gap-4', 'gap-6', 'gap-8'],
                          opt.cls
                        );
                        onUpdateNode('className', updated, true);
                      }}
                      className={`py-1 px-1.5 border rounded-md text-[10px] font-mono transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isActive
                          ? 'bg-blue-50 border-blue-300 text-blue-700 font-semibold'
                          : 'bg-white hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <section
            aria-label="Layout"
            className="space-y-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-bold text-slate-500 tracking-wide">
                Layout
              </h3>
              <button
                type="button"
                aria-expanded={sidesVisible}
                onClick={() => setShowIndividualSides((prev) => !prev)}
                className="text-[11px] font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1"
              >
                {sidesVisible ? 'Ukryj strony' : 'Strony (T/R/B/L)'}
              </button>
            </div>

            {!isMultiSelect && (() => {
              const { widthToken, heightToken } =
                extractTailwindSizeTokens(classNameValue);
              const hasCustomWidth =
                Boolean(widthToken) &&
                !TAILWIND_WIDTH_PRESET_OPTIONS.some((o) => o.value === widthToken);
              const hasCustomHeight =
                Boolean(heightToken) &&
                !TAILWIND_HEIGHT_PRESET_OPTIONS.some((o) => o.value === heightToken);

              return (
                <div
                  data-testid="inspector-size-section"
                  className="space-y-1.5 pb-2 border-b border-slate-200/70"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="block text-[11px] font-semibold text-slate-600">
                      Rozmiar (Tailwind w-/h-)
                    </span>
                    {(widthToken || heightToken) && (
                      <button
                        type="button"
                        data-testid="inspector-size-reset-btn"
                        onClick={() => {
                          const clearedW = applyNamedTailwindSizeToken(
                            classNameValue,
                            'w',
                            ''
                          );
                          const clearedBoth = applyNamedTailwindSizeToken(
                            clearedW,
                            'h',
                            ''
                          );
                          onUpdateNode('className', clearedBoth, true);
                        }}
                        className="text-[10px] font-semibold text-slate-500 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1"
                      >
                        Resetuj
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="block space-y-1">
                      <span className="block text-[10px] text-slate-500 font-mono">
                        Width (w-)
                      </span>
                      <select
                        data-testid="inspector-width-select"
                        aria-label="Szerokość Tailwind (w-)"
                        value={widthToken}
                        onChange={(e) =>
                          onUpdateNode(
                            'className',
                            applyNamedTailwindSizeToken(
                              classNameValue,
                              'w',
                              e.target.value
                            ),
                            true
                          )
                        }
                        className="w-full px-2 py-1 bg-white border border-slate-200 rounded-md text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        {hasCustomWidth && (
                          <option value={widthToken}>{widthToken}</option>
                        )}
                        {TAILWIND_WIDTH_PRESET_OPTIONS.map((opt) => (
                          <option key={opt.label} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="block text-[10px] text-slate-500 font-mono">
                        Height (h-)
                      </span>
                      <select
                        data-testid="inspector-height-select"
                        aria-label="Wysokość Tailwind (h-)"
                        value={heightToken}
                        onChange={(e) =>
                          onUpdateNode(
                            'className',
                            applyNamedTailwindSizeToken(
                              classNameValue,
                              'h',
                              e.target.value
                            ),
                            true
                          )
                        }
                        className="w-full px-2 py-1 bg-white border border-slate-200 rounded-md text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        {hasCustomHeight && (
                          <option value={heightToken}>{heightToken}</option>
                        )}
                        {TAILWIND_HEIGHT_PRESET_OPTIONS.map((opt) => (
                          <option key={opt.label} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              );
            })()}

            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-slate-600">
                Padding
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { prefix: 'p', label: 'All (p-)' },
                    { prefix: 'px', label: 'X (px-)' },
                    { prefix: 'py', label: 'Y (py-)' },
                  ] as const
                ).map(({ prefix, label }) => (
                  <label key={prefix} className="block space-y-1">
                    <span className="block text-[10px] text-slate-500 font-mono">
                      {label}
                    </span>
                    <select
                      aria-label={`Padding ${label}`}
                      value={readSpacing(prefix)}
                      onChange={(e) =>
                        handleSpacingChange(prefix, e.target.value)
                      }
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded-md text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">—</option>
                      {PADDING_VALUES.map((val) => (
                        <option key={val} value={val}>
                          {prefix}-{val}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>

              {sidesVisible && (
                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {(
                    [
                      { prefix: 'pt', label: 'pt-' },
                      { prefix: 'pr', label: 'pr-' },
                      { prefix: 'pb', label: 'pb-' },
                      { prefix: 'pl', label: 'pl-' },
                    ] as const
                  ).map(({ prefix, label }) => (
                    <label key={prefix} className="block space-y-1">
                      <span className="block text-[10px] text-slate-500 font-mono">
                        {label}
                      </span>
                      <select
                        aria-label={`Padding ${label}`}
                        value={readSpacing(prefix)}
                        onChange={(e) =>
                          handleSpacingChange(prefix, e.target.value)
                        }
                        className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded-md text-[11px] font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">—</option>
                        {PADDING_VALUES.map((val) => (
                          <option key={val} value={val}>
                            {val}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-slate-200/70">
              <span className="block text-[11px] font-semibold text-slate-600">
                Margin
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { prefix: 'm', label: 'All (m-)' },
                    { prefix: 'mx', label: 'X (mx-)' },
                    { prefix: 'my', label: 'Y (my-)' },
                  ] as const
                ).map(({ prefix, label }) => (
                  <label key={prefix} className="block space-y-1">
                    <span className="block text-[10px] text-slate-500 font-mono">
                      {label}
                    </span>
                    <select
                      aria-label={`Margin ${label}`}
                      value={readSpacing(prefix)}
                      onChange={(e) =>
                        handleSpacingChange(prefix, e.target.value)
                      }
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded-md text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">—</option>
                      {MARGIN_VALUES.map((val) => (
                        <option key={val} value={val}>
                          {prefix}-{val}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>

              {sidesVisible && (
                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {(
                    [
                      { prefix: 'mt', label: 'mt-' },
                      { prefix: 'mr', label: 'mr-' },
                      { prefix: 'mb', label: 'mb-' },
                      { prefix: 'ml', label: 'ml-' },
                    ] as const
                  ).map(({ prefix, label }) => (
                    <label key={prefix} className="block space-y-1">
                      <span className="block text-[10px] text-slate-500 font-mono">
                        {label}
                      </span>
                      <select
                        aria-label={`Margin ${label}`}
                        value={readSpacing(prefix)}
                        onChange={(e) =>
                          handleSpacingChange(prefix, e.target.value)
                        }
                        className="w-full px-1.5 py-1 bg-white border border-slate-200 rounded-md text-[11px] font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">—</option>
                        {MARGIN_VALUES.map((val) => (
                          <option key={val} value={val}>
                            {val}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </section>
          </>}

          {isMultiSelect ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!bulkCustomClasses.trim()) return;
                  onAppendBulkClasses(bulkCustomClasses);
                  setBulkCustomClasses('');
                }}
                className="space-y-1.5 pt-2 border-t border-slate-200/70"
              >
                <label
                  htmlFor="inspector-layout-bulk-classes"
                  className="block text-[11px] font-semibold text-slate-600"
                >
                  Custom Classes (Bulk)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="inspector-layout-bulk-classes"
                    type="text"
                    value={bulkCustomClasses}
                    onChange={(e) => setBulkCustomClasses(e.target.value)}
                    placeholder="np. section-title"
                    className="flex-1 min-w-0 px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs font-mono text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={!bulkCustomClasses.trim()}
                    className="px-2.5 py-1.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                  >
                    Zastosuj
                  </button>
                </div>
              </form>
            ) : (
            <ClassField selectedNode={selectedNode} onUpdateNode={onUpdateNode}
              label={UI_FRAMEWORK_PROFILES[uiFramework].shortLabel} />
          )}

          {usesUtilities && <>

          {(isMultiSelect || selectedNode?.type !== 'Image') && (
            <section
              aria-label="Typography"
              className="space-y-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80"
            >
              <h3 className="text-[11px] font-bold text-slate-500 tracking-wide">
                Typography
              </h3>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-slate-600">
                  Wyrównanie tekstu
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {TEXT_ALIGN_OPTIONS.map(({ cls, label, icon: Icon }) => {
                    const isActive = activeTextAlign === cls;
                    return (
                      <button
                        key={cls}
                        type="button"
                        title={label}
                        aria-label={label}
                        aria-pressed={isActive}
                        onClick={() => {
                          applyClassUpdate((curr) =>
                            toggleTailwindGroup(
                              curr,
                              [...TEXT_ALIGN_CLASSES],
                              isActive ? '' : cls
                            )
                          );
                        }}
                        className={`flex items-center justify-center py-1.5 border rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                          isActive
                            ? 'bg-blue-50 border-blue-300 text-blue-700'
                            : 'bg-white hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-600'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="block text-[11px] font-semibold text-slate-600">
                  Grubość fontu
                </span>
                <select
                  aria-label="Font weight"
                  value={activeFontWeight}
                  onChange={(e) => {
                    const nextWeight = e.target.value;
                    applyClassUpdate((curr) =>
                      toggleTailwindGroup(
                        curr,
                        [...FONT_WEIGHT_CLASSES],
                        nextWeight
                      )
                    );
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Domyślna</option>
                  {FONT_WEIGHT_OPTIONS.map((opt) => (
                    <option key={opt.cls} value={opt.cls}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Kolor tekstu
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono text-slate-500">
                      {activeTextColor || 'domyślny'}
                    </span>
                    {activeTextColor && (
                      <button
                        type="button"
                        onClick={() =>
                          applyClassUpdate((curr) => setTailwindTextColor(curr, ''))
                        }
                        className="text-[10px] font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-0.5"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-8 gap-1.5">
                  {TEXT_COLOR_SWATCHES.map(({ cls, label, swatchClass }) => {
                    const isActive = activeTextColor === cls;
                    return (
                      <button
                        key={cls}
                        type="button"
                        data-preserve-swatch="true"
                        title={`${label} (${cls})`}
                        aria-label={`Kolor tekstu ${label}`}
                        aria-pressed={isActive}
                        onClick={() => {
                          applyClassUpdate((curr) =>
                            setTailwindTextColor(curr, isActive ? '' : cls)
                          );
                        }}
                        className={`w-6 h-6 rounded-md border transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${swatchClass} ${
                          isActive
                            ? 'ring-2 ring-blue-500 ring-offset-1 scale-105'
                            : 'hover:scale-105'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          <EffectPresetsSection
            nodes={nodes}
            selectedClassNames={activeIds
              .filter((id) => Boolean(nodes[id]))
              .map((id) => nodes[id]?.props.className || '')}
            hasActiveShadowOrRadius={hasShadow || hasRadius}
            onTransformClassName={applyClassUpdate}
            globalAnimationsEnabled={globalAnimationsEnabled}
            onToggleGlobalAnimations={onToggleGlobalAnimations}
          />

          <section
            aria-label="Effects"
            className="space-y-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80"
          >
            <h3 className="text-[11px] font-bold text-slate-500 tracking-wide">
              Effects
            </h3>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-600">
                  Cień (box-shadow)
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hasShadow}
                  aria-label="Przełącz cień"
                  onClick={() => {
                    applyClassUpdate((curr) =>
                      toggleTailwindGroup(
                        curr,
                        [...BOX_SHADOW_CLASSES],
                        hasShadow ? '' : 'shadow-md'
                      )
                    );
                  }}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    hasShadow
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full ${
                      hasShadow ? 'bg-blue-600' : 'bg-slate-300'
                    }`}
                  />
                  {hasShadow ? 'Wł.' : 'Wył.'}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SHADOW_PRESETS.map((opt) => {
                  const isActive = activeShadow === opt.cls;
                  return (
                    <button
                      key={opt.cls}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        applyClassUpdate((curr) =>
                          toggleTailwindGroup(
                            curr,
                            [...BOX_SHADOW_CLASSES],
                            isActive ? '' : opt.cls
                          )
                        );
                      }}
                      className={`py-1 px-1.5 border rounded-md text-[10px] font-mono transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isActive
                          ? 'bg-blue-50 border-blue-300 text-blue-700 font-semibold'
                          : 'bg-white hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-slate-200/70">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-600">
                  Zaokrąglenie (border-radius)
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hasRadius}
                  aria-label="Przełącz zaokrąglenie"
                  onClick={() => {
                    applyClassUpdate((curr) =>
                      toggleTailwindGroup(
                        curr,
                        [...BORDER_RADIUS_CLASSES],
                        hasRadius ? '' : 'rounded-lg'
                      )
                    );
                  }}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    hasRadius
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full ${
                      hasRadius ? 'bg-blue-600' : 'bg-slate-300'
                    }`}
                  />
                  {hasRadius ? 'Wł.' : 'Wył.'}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {RADIUS_PRESETS.map((opt) => {
                  const isActive = activeRadius === opt.cls;
                  return (
                    <button
                      key={opt.cls}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        applyClassUpdate((curr) =>
                          toggleTailwindGroup(
                            curr,
                            [...BORDER_RADIUS_CLASSES],
                            isActive ? '' : opt.cls
                          )
                        );
                      }}
                      className={`py-1 px-1.5 border rounded-md text-[10px] font-mono transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isActive
                          ? 'bg-blue-50 border-blue-300 text-blue-700 font-semibold'
                          : 'bg-white hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section
            aria-label="Animations"
            data-testid="inspector-animations-section"
            className="space-y-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200/80"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-bold text-slate-500 tracking-wide">
                Animations
              </h3>
              {hasAnyAnimation && (
                <button
                  type="button"
                  data-testid="inspector-anim-reset-btn"
                  aria-label="Resetuj animacje"
                  onClick={() => {
                    applyClassUpdate((curr) =>
                      applyAnimationPresetToClassName(curr, null)
                    );
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  Reset
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-slate-600">
                  Gotowe presety (Tailwind CSS)
                </span>
                {activeAnimationPresetId && (
                  <span
                    data-testid="active-animation-preset-badge"
                    className="text-[9.5px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded"
                  >
                    {ANIMATION_PRESETS.find((p) => p.id === activeAnimationPresetId)?.name}
                  </span>
                )}
              </div>
              <div
                role="group"
                aria-label="Presety przejść i animacji CSS"
                data-testid="animation-presets-grid"
                className="grid grid-cols-2 gap-1.5"
              >
                {ANIMATION_PRESETS.map((preset) => {
                  const isActive = activeAnimationPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`anim-preset-${preset.id}`}
                      aria-pressed={isActive}
                      title={`${preset.description} (${preset.classes.join(' ')})`}
                      onClick={() => {
                        applyClassUpdate((curr) =>
                          applyAnimationPresetToClassName(
                            curr,
                            isActive ? null : preset.id
                          )
                        );
                      }}
                      className={`px-2 py-1.5 rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isActive
                          ? 'bg-blue-50 border-blue-300 text-blue-800 shadow-2xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-blue-50/50 hover:border-blue-200'
                      }`}
                    >
                      <span className="block text-[11px] font-semibold leading-tight truncate">
                        {preset.name}
                      </span>
                      <span className="block text-[9px] font-mono text-slate-400 truncate mt-0.5">
                        {preset.classes[preset.classes.length - 1]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="block text-[10px] font-semibold text-slate-600">
                Transition
              </span>
              <select
                id="inspector-anim-transition"
                aria-label="Typ przejścia"
                value={activeTransitionProp}
                onChange={(e) => {
                  const val = e.target.value;
                  applyClassUpdate((curr) =>
                    toggleTailwindGroup(
                      curr,
                      [...TRANSITION_PROPERTY_CLASSES],
                      val
                    )
                  );
                }}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Domyślne (brak)</option>
                {TRANSITION_PROPERTY_OPTIONS.map((opt) => (
                  <option key={opt.cls} value={opt.cls}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-1.5">
              <label className="block space-y-1">
                <span className="block text-[10px] font-semibold text-slate-600">
                  Duration
                </span>
                <select
                  id="inspector-anim-duration"
                  aria-label="Czas trwania animacji"
                  value={activeTransitionDuration}
                  onChange={(e) => {
                    const val = e.target.value;
                    applyClassUpdate((curr) =>
                      toggleTailwindGroup(
                        curr,
                        [...TRANSITION_DURATION_CLASSES],
                        val
                      )
                    );
                  }}
                  className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Domyślny</option>
                  {TRANSITION_DURATION_OPTIONS.map((opt) => (
                    <option key={opt.cls} value={opt.cls}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="block text-[10px] font-semibold text-slate-600">
                  Easing
                </span>
                <select
                  id="inspector-anim-easing"
                  aria-label="Krzywa przejścia"
                  value={activeTransitionEasing}
                  onChange={(e) => {
                    const val = e.target.value;
                    applyClassUpdate((curr) =>
                      toggleTailwindGroup(
                        curr,
                        [...TRANSITION_EASING_CLASSES],
                        val
                      )
                    );
                  }}
                  className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Domyślna</option>
                  {TRANSITION_EASING_OPTIONS.map((opt) => (
                    <option key={opt.cls} value={opt.cls}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="block text-[10px] font-semibold text-slate-600">
                Hover / Active Transform
              </span>
              <select
                id="inspector-anim-hover"
                aria-label="Transformacja przy najechaniu"
                value={activeHoverTransform}
                onChange={(e) => {
                  const val = e.target.value;
                  applyClassUpdate((curr) =>
                    toggleTailwindGroup(
                      curr,
                      [...HOVER_TRANSFORM_CLASSES],
                      val
                    )
                  );
                }}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Brak</option>
                {HOVER_TRANSFORM_OPTIONS.map((opt) => (
                  <option key={opt.cls} value={opt.cls}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="block text-[10px] font-semibold text-slate-600">
                Animation
              </span>
              <select
                id="inspector-anim-keyframe"
                aria-label="Animacja kluczowa"
                value={activeKeyframeAnimation}
                onChange={(e) => {
                  const val = e.target.value;
                  applyClassUpdate((curr) =>
                    toggleTailwindGroup(
                      curr,
                      [...KEYFRAME_ANIMATION_CLASSES],
                      val
                    )
                  );
                }}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Brak</option>
                {KEYFRAME_ANIMATION_OPTIONS.map((opt) => (
                  <option key={opt.cls} value={opt.cls}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <ThemeUsageDashboard
            selectedNode={selectedNode}
            isMultiSelect={isMultiSelect}
            nodes={nodes}
            themeVars={themeVars}
            onSetLocalOverride={onSetNodeThemeOverride}
            onClearAllLocalOverrides={onClearNodeThemeOverrides}
            onAttachThemeVarClass={(varItem, mode) => {
              if (mode === 'bg') {
                applyClassUpdate((curr) =>
                  setTailwindBgColor(curr, `bg-[var(${varItem.name})]`)
                );
              } else if (mode === 'size') {
                applyClassUpdate((curr) =>
                  setTailwindFontSize(
                    curr,
                    `text-[length:var(${varItem.name})]`
                  )
                );
              } else {
                applyClassUpdate((curr) =>
                  setTailwindTextColor(curr, `text-[var(${varItem.name})]`)
                );
              }
            }}
          />
          </>}

          <ThemeSystemSection
            nodes={nodes}
            activeIds={activeIds}
            isMultiSelect={isMultiSelect}
            classTokens={classTokens}
            themeVars={themeVars}
            uiFramework={uiFramework}
            onAddThemeVar={onAddThemeVar}
            onUpdateThemeVar={onUpdateThemeVar}
            onDeleteThemeVar={onDeleteThemeVar}
            onReplaceThemeVars={onReplaceThemeVars}
            onApplyClassUpdate={applyClassUpdate}
          />

          {usesUtilities && <DesignLintPanel
            selectedId={selectedId}
            nodes={nodes}
            themeVars={themeVars}
            onSelectNode={onSelectNode}
            onFixIssue={onFixDesignLintIssue}
            onFixAll={onFixAllDesignLint}
          />}

          <AccessibilityAuditPanel
            allowUtilityFixes={usesUtilities}
            nodes={nodes}
            themeVars={themeVars}
            selectedId={selectedId}
            onSelectNode={onSelectNode}
            onReplaceNodes={onReplaceNodes}
          />

          <section
            aria-label="SEO"
            className="space-y-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200/80"
          >
            <h3 className="text-[11px] font-bold text-slate-500 tracking-wide">
              SEO
            </h3>

            <div className="space-y-1">
              <label
                htmlFor="inspector-seo-title"
                className="block text-[11px] font-semibold text-slate-600"
              >
                Document Title
              </label>
              <input
                id="inspector-seo-title"
                type="text"
                value={seoMetadata.title}
                onChange={(e) => onChangeSeo('title', e.target.value)}
                placeholder="np. Moja Strona | React UI Studio"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="inspector-seo-description"
                className="block text-[11px] font-semibold text-slate-600"
              >
                Meta Description
              </label>
              <textarea
                id="inspector-seo-description"
                rows={2}
                value={seoMetadata.description}
                onChange={(e) => onChangeSeo('description', e.target.value)}
                placeholder="Krótki opis strony dla wyszukiwarek..."
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="inspector-seo-canonical"
                className="block text-[11px] font-semibold text-slate-600"
              >
                Canonical URL
              </label>
              <input
                id="inspector-seo-canonical"
                type="url"
                value={seoMetadata.canonicalUrl}
                onChange={(e) => onChangeSeo('canonicalUrl', e.target.value)}
                placeholder="https://example.com/strona"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <SeoPreview seoMetadata={seoMetadata} nodes={nodes} />

            <SitemapGenerator
              seoMetadata={seoMetadata}
              nodes={nodes}
                  onSelectNode={onSelectNode}
            />
          </section>

          {!isMultiSelect && selectedNode && (
            <NodeCommentsSection
              selectedNode={selectedNode}
              onAddNodeComment={onAddNodeComment}
              onDeleteNodeComment={onDeleteNodeComment}
            />
          )}

          {isMultiSelect
            ? activeIds.some((id) => id !== 'root') && (
                <div className="pt-4 border-t border-slate-100 mt-auto">
                  <button
                    type="button"
                    title="Usuń zaznaczone elementy (Delete)"
                    onClick={onBulkDeleteNodes}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Usuń zaznaczone (
                    {activeIds.filter((id) => id !== 'root').length})
                  </button>
                </div>
              )
            : selectedId !== 'root' && (
                <div className="pt-4 border-t border-slate-100 mt-auto">
                  <button
                    type="button"
                    title="Usuń element (Delete)"
                    onClick={onDeleteNode}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Usuń element
                  </button>
                </div>
              )}
        </div>
      ) : (
        <div className="p-6 text-center text-slate-500 text-xs mt-10">
          Zaznacz element na płótnie lub w drzewie warstw.
        </div>
      )}
      </>}
    </aside>
  );
}

type FieldProps = Pick<InspectorPanelProps, 'selectedNode' | 'onUpdateNode'>;

function ContentFields({ selectedNode, onUpdateNode, site = false }: FieldProps & { site?: boolean }) {
  if (!selectedNode) return null;
  const hasText = site ? selectedNode.content !== undefined
    : ['Heading', 'Text', 'Button', 'Badge'].includes(selectedNode.type);
  return (
    <>
      {hasText && (
        <div className="space-y-1.5">
          <label
            htmlFor="inspector-node-content"
            className="block text-[11px] font-bold text-slate-500 tracking-wide"
          >
            Treść
          </label>
          <textarea
            id="inspector-node-content"
            rows={2}
            value={selectedNode.content || ''}
            onChange={(e) => onUpdateNode('content', e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white resize-none"
          />
        </div>
      )}

      {selectedNode.type === 'Input' && (
        <div className="space-y-1.5">
          <label
            htmlFor="inspector-node-placeholder"
            className="block text-[11px] font-bold text-slate-500 tracking-wide"
          >
            Placeholder
          </label>
          <input
            id="inspector-node-placeholder"
            type="text"
            value={selectedNode.props.placeholder || ''}
            onChange={(e) =>
              onUpdateNode('placeholder', e.target.value, true)
            }
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
          />
        </div>
      )}

      {selectedNode.type === 'Image' && (
        <div className="space-y-1.5">
          <label
            htmlFor="inspector-node-src"
            className="block text-[11px] font-bold text-slate-500 tracking-wide"
          >
            Adres URL obrazu
          </label>
          <input
            id="inspector-node-src"
            type="text"
            value={selectedNode.props.src || ''}
            onChange={(e) => onUpdateNode('src', e.target.value, true)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
          />
        </div>
      )}
    </>
  );
}

function ClassField({ selectedNode, onUpdateNode, label }: FieldProps & { label: string }) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor="inspector-node-classname"
        className="block text-[11px] font-bold text-slate-500 tracking-wide"
      >
        Klasy CSS · {label}
      </label>
      <textarea
        id="inspector-node-classname"
        value={selectedNode?.props.className || ''}
        onChange={(e) => onUpdateNode('className', e.target.value, true)}
        className="w-full h-28 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white resize-none"
        placeholder="np. section-title"
      />
    </div>
  );
}

function SiteProperties({ site }: { site: SiteCanvas }) {
  const { selected, update, attribute, locked } = site;
  const fields = ['id', 'title', 'aria-label'];
  if (selected.type === 'Image') fields.push('alt', 'srcset', 'sizes');
  if (selected.type === 'Input') fields.push('name', 'value');
  if (selected.props.htmlTag === 'a') fields.push('href', 'target');
  return (
    <div className="p-4 overflow-auto">
      <fieldset disabled={locked} className="flex flex-col gap-4 min-w-0">
        <p className="text-xs text-slate-600">
          {locked ? 'Odblokuj warstwę, aby ją edytować.' : 'Przeciągnij elementy na płótnie lub w warstwach. Skrypty są wyłączone podczas edycji.'}
        </p>
        <ContentFields site selectedNode={selected} onUpdateNode={update} />
        {Object.keys(selected.props).filter(key => key.startsWith('zipText')).map((key, index) => (
          <label key={key} className="text-xs font-semibold text-slate-700">Treść · {index + 2}
            <textarea rows={2} className="mt-1 p-2 w-full text-xs font-normal rounded border border-slate-200"
              value={selected.props[key]} onChange={event => update(key, event.target.value, true)} />
          </label>
        ))}
        {selected.type === 'Image' && site.document.images.length > 0 && (
          <label className="text-xs font-semibold text-slate-700">{site.document.zip ? 'Obraz z ZIP' : 'Obraz z plików'}
            <select className="w-full mt-1 p-2 rounded border border-slate-200" value={site.document.imageSource(selected.props.src ?? '')}
              onChange={event => update('src', event.target.value, true)}>
              <option value="" disabled>Wybierz plik</option>
              {site.document.images.map(({ path, src }) => <option key={path} value={src}>{path}</option>)}
            </select>
          </label>
        )}
        <ClassField selectedNode={selected} onUpdateNode={update} label={site.document.zip ? 'ZIP' : 'HTML'} />
        <label className="text-xs font-semibold text-slate-700">Styl CSS elementu
          <textarea data-testid="zip-inspector-style" className="mt-1 p-2 w-full font-mono font-normal text-xs rounded border border-slate-200"
            rows={4} placeholder="color: #164673; padding: 12px;" value={selected.htmlAttrs?.style ?? ''}
            onChange={event => attribute('style', event.target.value)} />
        </label>
        {fields.map(name => <label key={name} className="text-xs font-semibold text-slate-700">{name}
          <input className="w-full mt-1 p-2 text-xs font-mono font-normal rounded border border-slate-200"
            value={selected.htmlAttrs?.[name] ?? ''} onChange={event => attribute(name, event.target.value)} />
        </label>)}
        {site.id !== 'root' && <div className="flex gap-2 text-xs">
          <button type="button" className="rounded bg-blue-50 text-blue-700 p-2" onClick={site.duplicate}>Duplikuj</button>
          <button type="button" className="rounded bg-red-50 text-red-700 p-2" onClick={site.remove}>Usuń element</button>
        </div>}
      </fieldset>
    </div>
  );
}
