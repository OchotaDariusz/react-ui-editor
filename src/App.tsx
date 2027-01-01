import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { standaloneHtml } from './utils/standalone';
import { applyCode, hasCode } from './utils/codeWorkspace';
import { usePageSource } from './hooks/usePageSource';
import { pageCssRules } from './utils/pageRendering';
import { PageSourcePanel } from './components/PageSourcePanel';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { AutoSaveToast } from './components/AutoSaveToast';
import { CanvasBreadcrumb } from './components/CanvasBreadcrumb';
import { SiteCanvasFrame } from './components/SiteCanvasFrame';
import { useSiteWorkspace } from './hooks/useSiteWorkspace';
import { useSiteCanvas } from './hooks/useSiteCanvas';
import { CanvasNode } from './components/CanvasNode';
import { CanvasRulers } from './components/CanvasRulers';
import { CompactCanvasTools } from './components/CompactCanvasTools';
import { siblingMove } from './utils/layerMoves';
import { canPlaceLayer } from './utils/canvasDrop';
import { CanvasStatusBar } from './components/CanvasStatusBar';
import { CodeExportView } from './components/CodeExportView';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { EditorToolbar } from './components/EditorToolbar';
import { FigmaModal, type FigmaModalTab } from './components/FigmaModal';
import { InspectorPanel } from './components/InspectorPanel';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { LeftSidebar } from './components/LeftSidebar';
import { bindSourceNodes, changePageFramework, openStyledPage, updateStyledPage } from './utils/projectStyle';
import { generateFrameworkHtml, generateFrameworkJsx, frameworkCanvasCss, scopeCanvasCss } from './utils/frameworkDocument';
import { canvasPageCss } from './utils/responsiveCanvas';
import type { NodesUpdater } from './utils/editorHistory';
import { NewProjectDialog } from './components/NewProjectDialog';
import { ProjectLibraryModal } from './components/ProjectLibraryModal';
import { ResponsivePreview } from './components/ResponsivePreview';
import { SmartGuidesOverlay } from './components/SmartGuidesOverlay';
import { WebpageImportModal } from './components/WebpageImportModal';
import {
  exportCanvasToFigmaDocument,
  type FigmaImportResult,
} from './utils/figmaBridge';
import {
  applyPageTemplateToTree,
  createCustomPageTemplateFromCanvas,
  loadCustomPageTemplates,
  saveCustomPageTemplates,
  type CustomPageTemplateRecord,
  type TemplateInsertMode,
} from './utils/pageTemplates';
import { applyAutoLayoutToContainerInTree } from './utils/autoLayout';
import {
  applyAccessibilityIssueFix,
  applyStyleClipboardToNodes,
  commitInlineNodeContent,
  extractStyleClipboardPayload,
  runAccessibilityAudit,
  type CommandPaletteItem,
  type StyleClipboardPayload,
} from './utils/studioEnhancements';
import {
  ASSETS_STORAGE_KEY,
  COMPONENT_HISTORY_STORAGE_KEY,
  DEFAULT_SEO_METADATA,
  DEFAULT_THEME_VARS,
  INITIAL_NODES,
  RECENT_SEARCHES_STORAGE_KEY,
  RULERS_VISIBLE_STORAGE_KEY,
  SAVED_COMPONENTS_STORAGE_KEY,
  SEO_STORAGE_KEY,
  SHORTCUTS_MODAL_STORAGE_KEY,
  STORAGE_KEY,
  THEME_STORAGE_KEY,
  type TemplateBlueprintNode,
} from './constants/editorDefaults';
import type {
  BootstrapVersion,
  ComponentHistoryEntry,
  ComponentHistoryEventType,
  EditorNode,
  ExportFormat,
  HistoryState,
  ImportedAsset,
  LeftTab,
  MaterialNodeMeta,
  NodeBlueprint,
  NodesMap,
  NodeType,
  RecentComponentSearch,
  SavedComponentEntry,
  SavedProjectRecord,
  SeoMetadata,
  TailwindVersion,
  TargetFramework,
  ThemeMode,
  ThemeVarCategory,
  ThemeVariable,
  UiGraphicFramework,
  ViewportMode,
} from './types/editor';
import {
  isUiGraphicFramework,
  loadSavedUiGraphicFramework,
  persistUiGraphicFramework,
} from './utils/uiFrameworkEngine';
import {
  DEFAULT_ZOOM,
  addCardPresetToTree,
  addIconNodeToTree,
  addNodeToTree,
  appendBulkCustomClassesToNodes,
  applyBulkClassUpdaterToNodes,
  buildThemeCssRules,
  createComponentHistoryEntry,
  createSavedComponentEntry,
  deleteNodeFromTree,
  deleteNodesFromTree,
  duplicateNodeInTree,
  generateId,
  getParentNodeId,
  groupNodesIntoContainer,
  insertAssetAtTarget,
  insertAssetIntoTree,
  insertBlueprintAtTarget,
  insertCardPresetAtTarget,
  insertIconNodeAtTarget,
  insertNewNodeAtTarget,
  insertSavedComponentIntoTree,
  moveNodeRelativeToTarget,
  normalizeRecentSearchesStorage,
  prependComponentHistory,
  reconcileSelectionWithTree,
  recordRecentComponentSearch,
  refreshAddedComponentHistoryEntry,
  reinsertComponentFromHistory,
  removeRecentComponentSearch,
  serializeNodesToJson,
  stepZoom,
  toggleMultiSelection,
  toggleNodeVisibilityInTree,
  updateNodeInTree,
  validateNodesMap,
  type DropPosition,
} from './utils/editorLogic';
import { useTemporaryFlag } from './hooks/useTemporaryFlag';
import { useEditorHistory } from './hooks/useEditorHistory';
import { useResponsiveCanvas } from './hooks/useResponsiveCanvas';
import { useWorkspacePanels } from './hooks/useWorkspacePanels';
import { commitHistory } from './utils/editorHistory';
import {
  getLocalStorage,
  readStoredBoolean,
  readStoredJson,
  readStoredString,
  writeStoredJson,
  writeStoredString,
} from './utils/storage';
import {
  AUTO_SAVE_INTERVAL_MS,
  AUTO_SAVE_TOAST_DURATION_MS,
  createAutoSaveController,
} from './utils/autoSave';
import {
  applyDesignLintFix,
  fixAllDesignLintIssues,
  type DesignLintIssue,
} from './utils/designLint';
import {
  GLOBAL_ANIMATIONS_STORAGE_KEY,
  parseStoredGlobalAnimationsFlag,
} from './utils/effectPresets';
import {
  buildExportFileName,
  downloadTextFile,
  exportCanvasElementAsSvg,
  generateStaticSvgExport,
  type CodePreviewFormat,
} from './utils/exportFormats';
import {
  openProjectFileNative,
  subscribeToElectronMenuActions,
} from './utils/electronBridge';
import { buildArbitraryGridCssRules } from './utils/gridLayout';
import { exportCanvasElementAsPdf } from './utils/pdfExport';
import {
  clearAllNodeThemeOverridesInTree,
  setNodeThemeOverrideInTree,
} from './utils/themeUsage';
import { searchNodesByName } from './utils/layerSearch';
import {
  addNodeCommentInTree,
  deleteNodeCommentInTree,
} from './utils/nodeComments';
import {
  BOOTSTRAP_VERSION_STORAGE_KEY,
} from './utils/bootstrapSupport';
import {
  DEFAULT_SHARED_THEME_CSS,
  TAILWIND_VERSION_STORAGE_KEY,
  THEME_SHARED_CSS_STORAGE_KEY,
  buildElementCustomStyleCssRules,
  setNodeCustomStyleCssInTree,
} from './utils/cssEditor';
import {
  updateNodeMaterialMetaInTree,
} from './utils/materialSupport';
import type { WebpageImportResult } from './utils/webpageImporter';
import {
  buildProjectFileName,
  createBlankProject,
  createSavedProjectRecord,
  deleteSavedProject,
  hasProjectChanges,
  isThemeVariableList,
  loadActiveProjectId,
  loadSavedProjectsFromStorage,
  loadSavedTargetFramework,
  loadSavedThemeMode,
  mergeSavedProject,
  parseImportedProjectJson,
  persistActiveProjectId,
  persistTargetFramework,
  persistThemeMode,
  projectFramework,
  renameSavedProject,
  serializeProjectToFileContent,
  updateStoredProjects,
  type NewProjectOptions,
} from './utils/projectStorage';
import {
  buildArbitrarySizeCssRules,
  type ActiveSmartGuidesState,
} from './utils/smartGuides';
import {
  removeNodeHtmlAttrInTree,
  setNodeHtmlAttrInTree,
} from './utils/elementMetadata';
import {
  insertLibraryComponentAtSelection,
  type UiLibraryComponent,
} from './utils/uiLibrary';
import {
  filterUnlockedSelectionIds,
  isNodeLockedInTree,
  toggleNodeLockInTree,
} from './utils/alignAndLock';

const SiteWorkspace = lazy(() => import('./components/SiteWorkspace'));
const CodeWorkspace = lazy(() => import('./components/CodeWorkspace'));

function loadInitialHistory(): HistoryState {
  const saved = readStoredJson(STORAGE_KEY, INITIAL_NODES, (parsed) => {
    const tree = validateNodesMap(parsed);
    return tree.ok ? tree.nodes : null;
  });
  const style = saved.root.projectStyle;
  const present = openStyledPage(saved, {
    uiFramework: isUiGraphicFramework(style?.uiFramework)
      ? style.uiFramework
      : loadSavedUiGraphicFramework(),
    bootstrapVersion: style?.bootstrapVersion === '4.6.2' || style?.bootstrapVersion === '5.2.3'
      ? style.bootstrapVersion
      : readStoredString<BootstrapVersion>(BOOTSTRAP_VERSION_STORAGE_KEY, '5.2.3', ['4.6.2', '5.2.3']),
    themeVars: isThemeVariableList(style?.themeVars) ? style.themeVars : loadInitialThemeVars(),
  });
  return { past: [], present, future: [] };
}

function loadInitialThemeVars(): ThemeVariable[] {
  return readStoredJson<ThemeVariable[]>(
    THEME_STORAGE_KEY,
    DEFAULT_THEME_VARS,
    (parsed) => isThemeVariableList(parsed) ? parsed : null
  );
}

function loadInitialSeoMetadata(): SeoMetadata {
  return readStoredJson<SeoMetadata>(
    SEO_STORAGE_KEY,
    DEFAULT_SEO_METADATA,
    (parsed) => {
      if (!parsed || typeof parsed !== 'object') return null;
      const obj = parsed as Partial<SeoMetadata>;
      return {
        title: typeof obj.title === 'string' ? obj.title : '',
        description:
          typeof obj.description === 'string' ? obj.description : '',
        canonicalUrl:
          typeof obj.canonicalUrl === 'string' ? obj.canonicalUrl : '',
      };
    }
  );
}

function loadInitialComponentHistory(): ComponentHistoryEntry[] {
  return readStoredJson<ComponentHistoryEntry[]>(
    COMPONENT_HISTORY_STORAGE_KEY,
    [],
    (parsed) =>
      Array.isArray(parsed)
        ? parsed.filter(
            (item): item is ComponentHistoryEntry =>
              Boolean(item) &&
              typeof item.historyId === 'string' &&
              Boolean(item.snapshot) &&
              typeof item.snapshot === 'object'
          )
        : null
  );
}

function loadInitialRecentSearches(): RecentComponentSearch[] {
  return readStoredJson<RecentComponentSearch[]>(
    RECENT_SEARCHES_STORAGE_KEY,
    [],
    (parsed) => normalizeRecentSearchesStorage(parsed, 5)
  );
}

function loadInitialSavedComponents(): SavedComponentEntry[] {
  return readStoredJson<SavedComponentEntry[]>(
    SAVED_COMPONENTS_STORAGE_KEY,
    [],
    (parsed) =>
      Array.isArray(parsed)
        ? parsed.filter(
            (item): item is SavedComponentEntry =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              typeof item.name === 'string' &&
              Boolean(item.snapshot) &&
              typeof item.snapshot === 'object'
          )
        : null
  );
}

function loadInitialAssets(): ImportedAsset[] {
  return readStoredJson<ImportedAsset[]>(ASSETS_STORAGE_KEY, [], (parsed) =>
    Array.isArray(parsed)
      ? parsed.filter(
          (item): item is ImportedAsset =>
            Boolean(item) &&
            typeof item.id === 'string' &&
            typeof item.name === 'string' &&
            typeof item.dataUrl === 'string'
        )
      : null
  );
}

export default function App() {
  const { history, setHistory, commitNodes: commit, undo: handleUndo, redo: handleRedo } = useEditorHistory(loadInitialHistory);
  const canvas = useSiteCanvas();
  const site = canvas.active;
  const nodes = history.present;
  const { uiFramework, themeVars, bootstrapVersion } = nodes.root.projectStyle!;
  const commitNodes = useCallback((update: NodesUpdater) => {
    commit(current => updateStyledPage(current, update));
  }, [commit]);
  const setThemeVars = useCallback((update: ThemeVariable[] | ((prev: ThemeVariable[]) => ThemeVariable[])) => {
    commit(tree => {
      const current = tree.root.projectStyle!;
      const themeVars = typeof update === 'function' ? update(current.themeVars) : update;
      return { ...tree, root: { ...tree.root, projectStyle: { ...current, themeVars } } };
    });
  }, [commit]);
  const setBootstrapVersion = useCallback((version: BootstrapVersion) => {
    commit(tree => {
      const style = tree.root.projectStyle!;
      if (version === style.bootstrapVersion) return tree;
      return openStyledPage(tree, { ...style, bootstrapVersion: version });
    });
  }, [commit]);
  const responsiveCanvasCss = useResponsiveCanvas(nodes);
  const [seoMetadata, setSeoMetadata] = useState<SeoMetadata>(
    loadInitialSeoMetadata
  );
  const [savedComponents, setSavedComponents] = useState<SavedComponentEntry[]>(
    loadInitialSavedComponents
  );
  const [assets, setAssets] = useState<ImportedAsset[]>(loadInitialAssets);
  const [assetStorageError, setAssetStorageError] = useState<string>('');
  const [componentHistory, setComponentHistory] = useState<
    ComponentHistoryEntry[]
  >(loadInitialComponentHistory);
  const [recentSearches, setRecentSearches] = useState<RecentComponentSearch[]>(
    loadInitialRecentSearches
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(['root']);
  const [multiSelectMode, setMultiSelectMode] = useState<boolean>(false);
  const selectedId = selectedIds[selectedIds.length - 1] || 'root';

  const [leftTab, setLeftTab] = useState<LeftTab>('components');
  const [viewport, setViewport] = useState<ViewportMode>(() =>
    window.matchMedia('(max-width: 540px)').matches ? 'mobile' : 'desktop'
  );
  const [customCanvasWidth, setCustomCanvasWidth] = useState<number | null>(null);
  const canvasWidth = customCanvasWidth ?? (viewport === 'mobile' ? 375 : viewport === 'tablet' ? 768 : 1024);
  const [zoom, setZoom] = useState<number>(DEFAULT_ZOOM);
  const [showGuides, setShowGuides] = useState<boolean>(false);
  const [showRulers, setShowRulers] = useState<boolean>(() =>
    readStoredBoolean(RULERS_VISIBLE_STORAGE_KEY, false)
  );
  const { compact: compactWorkspace, leftSidebarCollapsed, rightSidebarCollapsed, setLeftSidebarCollapsed, setRightSidebarCollapsed, dismissDrawer } = useWorkspacePanels();
  const [previewMode, setPreviewMode] = useState<boolean>(false);
  const [previewRuntimeMode, setPreviewRuntimeMode] = useState<
    'canvas' | 'html-preview'
  >('canvas');
  const [responsivePreview, setResponsivePreview] = useState<boolean>(false);
  const [showCode, setShowCode] = useState<boolean>(false);
  const source = usePageSource(nodes, commitNodes, selectedId, setSelectedIds);
  const sourceVisible = !site && source.open && !previewMode && !showCode && !responsivePreview;
  const openSource = () => {
    setShowCode(false);
    setPreviewMode(false);
    setResponsivePreview(false);
    setCodeWorkspaceOpen(false);
    source.setOpen(true);
  };
  const pageCss = useMemo(() => canvasPageCss(pageCssRules(nodes)), [nodes.root.props.pageCss]);
  const [codeWorkspaceOpen, setCodeWorkspaceOpen] = useState(false);
  const [hasScriptDraft, setHasScriptDraft] = useState(false);
  const [codeWorkspaceLoaded, setCodeWorkspaceLoaded] = useState(false);
  const [pageScriptsOnly, setPageScriptsOnly] = useState(false);
  const resetSource = useCallback(() => {
    setCodeWorkspaceLoaded(false);
    setHasScriptDraft(false);
    source.resetPage();
  }, [source.resetPage]);
  const openCodeWorkspace = useCallback((blockId?: string) => {
    setPageScriptsOnly(false);
    if (blockId) setSelectedIds([blockId]);
    setCodeWorkspaceLoaded(true);
    setCodeWorkspaceOpen(true);
  }, []);
  const [targetFramework, setTargetFramework] = useState<TargetFramework>(
    loadSavedTargetFramework
  );
  const [codeExportFormat, setCodeExportFormat] = useState<CodePreviewFormat>(
    () => (targetFramework === 'html5' ? 'html' : 'react')
  );
  const [activeSmartGuides, setActiveSmartGuides] =
    useState<ActiveSmartGuidesState | null>(null);
  const [isJsxPrettier, setIsJsxPrettier] = useState<boolean>(true);
  const [copied, triggerCopied] = useTemporaryFlag(2000);
  const [copiedJson, triggerCopiedJson] = useTemporaryFlag(2000);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [confirmReset, triggerConfirmReset, clearConfirmReset] =
    useTemporaryFlag(3000);
  const [layerSearchQuery, setLayerSearchQuery] = useState<string>('');
  const [highlightedNodeId, setHighlightedNodeId] = useState<string | null>(
    null
  );
  const [webpageImportOpen, setWebpageImportOpen] = useState<boolean>(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>(loadSavedThemeMode);
  const [globalAnimationsEnabled, setGlobalAnimationsEnabled] = useState<boolean>(
    () =>
      parseStoredGlobalAnimationsFlag(
        readStoredString(GLOBAL_ANIMATIONS_STORAGE_KEY, '')
      )
  );
  const [savedProjects, setSavedProjects] = useState<SavedProjectRecord[]>(
    loadSavedProjectsFromStorage
  );
  const [activeProjectId, setActiveProjectId] = useState<string | null>(
    loadActiveProjectId
  );
  const [projectsModalOpen, setProjectsModalOpen] = useState<boolean>(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [projectError, setProjectError] = useState<string | null>(null);
  const [projectSavedFlash, flashProjectSaved, clearProjectSaved] = useTemporaryFlag(1800);
  const [tailwindVersion, setTailwindVersion] = useState<TailwindVersion>(() =>
    readStoredString<TailwindVersion>(TAILWIND_VERSION_STORAGE_KEY, 'v4', [
      'v3',
      'v4',
    ])
  );
  const [sharedThemeCss, setSharedThemeCss] = useState<string>(() =>
    readStoredString(THEME_SHARED_CSS_STORAGE_KEY, DEFAULT_SHARED_THEME_CSS)
  );
  const highlightTimerRef = useRef<number | null>(null);
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(() =>
    readStoredBoolean(SHORTCUTS_MODAL_STORAGE_KEY, false)
  );
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [figmaModalOpen, setFigmaModalOpen] = useState<boolean>(false);
  const [figmaModalTab, setFigmaModalTab] = useState<FigmaModalTab>('export');
  const [customPageTemplates, setCustomPageTemplates] = useState<
    CustomPageTemplateRecord[]
  >(() => loadCustomPageTemplates());
  const [styleClipboard, setStyleClipboard] =
    useState<StyleClipboardPayload | null>(null);
  const canvasScrollRef = useRef<HTMLDivElement | null>(null);
  const canvasViewportRef = useRef<HTMLDivElement | null>(null);
  const revealLayer = useCallback((id: string) => {
    requestAnimationFrame(() => {
      const element = canvasViewportRef.current?.querySelector(`[data-node-id="${CSS.escape(id)}"]`);
      element?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }, []);
  const previousTree = useRef(nodes);
  useEffect(() => {
    const inserted = !previousTree.current[selectedId] && nodes[selectedId];
    previousTree.current = nodes;
    if (inserted && compactWorkspace && !leftSidebarCollapsed) {
      dismissDrawer();
      revealLayer(selectedId);
    }
  }, [nodes, selectedId, compactWorkspace, leftSidebarCollapsed, dismissDrawer, revealLayer]);

  const changeViewport = useCallback((mode: ViewportMode) => {
    setViewport(mode);
    setCustomCanvasWidth(null);
    setResponsivePreview(false);
    setShowCode(false);
  }, []);
  const fitCanvas = useCallback(() => {
    const available = (canvasScrollRef.current?.clientWidth ?? canvasWidth) - (showRulers ? 64 : 48);
    setZoom(Math.max(0.25, Math.min(1, Math.floor(available / canvasWidth * 100) / 100)));
  }, [canvasWidth, showRulers]);
  useEffect(() => {
    fitCanvas();
    const viewport = canvasScrollRef.current;
    if (!viewport || !window.ResizeObserver) return;
    let width = viewport.clientWidth;
    const observer = new ResizeObserver(() => {
      if (viewport.clientWidth === width) return;
      width = viewport.clientWidth;
      fitCanvas();
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [fitCanvas, leftSidebarCollapsed, rightSidebarCollapsed, showCode, responsivePreview]);
  const nodesRef = useRef<NodesMap>(nodes);
  nodesRef.current = nodes;

  const [autoSaveToast, setAutoSaveToast] = useState<{
    visible: boolean;
    savedAt: number | null;
  }>({ visible: false, savedAt: null });
  const autoSaveController = useRef<ReturnType<typeof createAutoSaveController> | null>(null);
  const autoSaveToastTimerRef = useRef<number | null>(null);

  const dismissAutoSaveToast = useCallback(() => {
    if (autoSaveToastTimerRef.current !== null) {
      window.clearTimeout(autoSaveToastTimerRef.current);
      autoSaveToastTimerRef.current = null;
    }
    setAutoSaveToast((prev) => ({ ...prev, visible: false }));
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let initialSnapshot: string | null = null;
    try {
      initialSnapshot = JSON.stringify(nodesRef.current);
    } catch {
      initialSnapshot = null;
    }

    const controller = createAutoSaveController({
      getNodes: () => nodesRef.current,
      storage: getLocalStorage(),
      storageKey: STORAGE_KEY,
      intervalMs: AUTO_SAVE_INTERVAL_MS,
      initialSerialized: initialSnapshot,
      onSaved: (_serialized, meta) => {
        if (!meta.changed) return;
        setAutoSaveToast({ visible: true, savedAt: meta.savedAt });
        if (autoSaveToastTimerRef.current !== null) {
          window.clearTimeout(autoSaveToastTimerRef.current);
        }
        autoSaveToastTimerRef.current = window.setTimeout(() => {
          setAutoSaveToast((prev) => ({ ...prev, visible: false }));
          autoSaveToastTimerRef.current = null;
        }, AUTO_SAVE_TOAST_DURATION_MS);
      },
    });
    autoSaveController.current = controller;
    controller.start();

    const handleBeforeUnload = () => {
      controller.flush();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        controller.flush();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      controller.flush();
      controller.stop();
      autoSaveController.current = null;
      if (autoSaveToastTimerRef.current !== null) {
        window.clearTimeout(autoSaveToastTimerRef.current);
        autoSaveToastTimerRef.current = null;
      }
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    writeStoredJson(THEME_STORAGE_KEY, themeVars);
  }, [themeVars]);

  useEffect(() => {
    writeStoredJson(SEO_STORAGE_KEY, seoMetadata);
  }, [seoMetadata]);

  useEffect(() => {
    writeStoredJson(COMPONENT_HISTORY_STORAGE_KEY, componentHistory);
  }, [componentHistory]);

  useEffect(() => {
    writeStoredJson(RECENT_SEARCHES_STORAGE_KEY, recentSearches);
  }, [recentSearches]);

  useEffect(() => {
    writeStoredJson(SAVED_COMPONENTS_STORAGE_KEY, savedComponents);
  }, [savedComponents]);

  useEffect(() => {
    if (!writeStoredJson(ASSETS_STORAGE_KEY, assets)) {
      setAssetStorageError(
        'Przekroczono limit pamięci localStorage. Usuń starsze zasoby przed dodaniem kolejnych.'
      );
    }
  }, [assets]);

  useEffect(() => {
    writeStoredString(SHORTCUTS_MODAL_STORAGE_KEY, String(showShortcutsModal));
  }, [showShortcutsModal]);

  useEffect(() => {
    writeStoredString(RULERS_VISIBLE_STORAGE_KEY, String(showRulers));
  }, [showRulers]);

  useEffect(() => {
    writeStoredString(TAILWIND_VERSION_STORAGE_KEY, tailwindVersion);
  }, [tailwindVersion]);

  useEffect(() => {
    writeStoredString(BOOTSTRAP_VERSION_STORAGE_KEY, bootstrapVersion);
  }, [bootstrapVersion]);


  useEffect(() => {
    writeStoredString(THEME_SHARED_CSS_STORAGE_KEY, sharedThemeCss);
  }, [sharedThemeCss]);

  useEffect(() => {
    writeStoredString(
      GLOBAL_ANIMATIONS_STORAGE_KEY,
      String(globalAnimationsEnabled)
    );
  }, [globalAnimationsEnabled]);

  useEffect(() => {
    persistThemeMode(themeMode);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', themeMode === 'dark');
    }
  }, [themeMode]);

  useEffect(() => {
    persistActiveProjectId(activeProjectId);
  }, [activeProjectId]);

  useEffect(() => {
    persistTargetFramework(targetFramework);
  }, [targetFramework]);

  useEffect(() => {
    persistUiGraphicFramework(uiFramework);
  }, [uiFramework]);

  useEffect(() => {
    if (selectedIds.some((id) => !nodes[id])) {
      const next = reconcileSelectionWithTree(nodes, selectedIds);
      setSelectedIds(next);
      if (next.length <= 1 && next[0] === 'root') {
        setMultiSelectMode(false);
      }
    }
  }, [nodes, selectedIds]);

  const recordComponentHistory = useCallback(
    (
      sourceNodes: NodesMap,
      nodeId: string,
      eventType: ComponentHistoryEventType
    ) => {
      const entry = createComponentHistoryEntry(sourceNodes, nodeId, eventType);
      if (entry) {
        setComponentHistory((curr) => prependComponentHistory(curr, entry));
      }
    },
    []
  );

  const handleSelectNode = useCallback(
    (id: string, additive = false) => {
      if (id !== 'root' && isNodeLockedInTree(nodes, id)) return;
      setSelectedIds((prev) =>
        toggleMultiSelection(prev, id, additive || multiSelectMode, nodes)
      );
    },
    [multiSelectMode, nodes]
  );

  const handleToggleNodeVisibility = useCallback(
    (id: string) => {
      commitNodes((prev) => toggleNodeVisibilityInTree(prev, id));
    },
    [commitNodes]
  );

  const handleToggleNodeLock = useCallback(
    (id: string) => {
      if (id === 'root' || !nodes[id]) return;
      const nextNodes = toggleNodeLockInTree(nodes, id);
      if (nextNodes === nodes) return;
      commitNodes(nextNodes);
      setSelectedIds((prev) => filterUnlockedSelectionIds(nextNodes, prev));
    },
    [nodes, commitNodes]
  );

  const matchingSearchIds = useMemo(() => {
    if (!layerSearchQuery.trim()) return undefined;
    return new Set(searchNodesByName(nodes, layerSearchQuery).map((m) => m.id));
  }, [nodes, layerSearchQuery]);

  const handleSelectLayerSearchResult = useCallback(
    (nodeId: string) => {
      if (!nodes[nodeId]) return;
      setSelectedIds([nodeId]);
      setLeftSidebarCollapsed(false);
      setLeftTab('layers');
      setShowCode(false);
      setResponsivePreview(false);
      setHighlightedNodeId(nodeId);
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedNodeId((curr) => (curr === nodeId ? null : curr));
        highlightTimerRef.current = null;
      }, 3500);
    },
    [nodes]
  );

  const handleAddNodeComment = useCallback(
    (nodeId: string, text: string) => {
      commitNodes((prev) => addNodeCommentInTree(prev, nodeId, text));
    },
    [commitNodes]
  );

  const handleDeleteNodeComment = useCallback(
    (nodeId: string, commentId: string) => {
      commitNodes((prev) => deleteNodeCommentInTree(prev, nodeId, commentId));
    },
    [commitNodes]
  );

  const handleUpdateNodeCustomCss = useCallback(
    (nodeId: string, nextCss: string) => {
      commitNodes((prev) => setNodeCustomStyleCssInTree(prev, nodeId, nextCss));
    },
    [commitNodes]
  );

  const handleUpdateNodeMaterialMeta = useCallback(
    (nodeId: string, updater: (curr: MaterialNodeMeta) => MaterialNodeMeta) => {
      commitNodes((prev) => updateNodeMaterialMetaInTree(prev, nodeId, updater));
    },
    [commitNodes]
  );


  const handleApplyImportedWebpage = useCallback(
    (result: WebpageImportResult, mode: 'append' | 'replace') => {
      const inserted = applyPageTemplateToTree(nodes, selectedId, result.blueprint, mode);
      if (!inserted.createdId) return;
      if (mode === 'replace') resetSource();
      commitNodes(inserted.nodes);
      setSelectedIds([inserted.createdId]);
      recordComponentHistory(inserted.nodes, inserted.createdId, 'added');
      if (result.title) {
        setSeoMetadata((prev) => ({
          ...prev,
          title: result.title,
          ...(result.description ? { description: result.description } : {}),
        }));
      }
    },
    [nodes, selectedId, commitNodes, recordComponentHistory]
  );

  const handleToggleMultiSelect = useCallback(() => {
    setMultiSelectMode((prev) => {
      const next = !prev;
      if (!next) {
        setSelectedIds((curr) =>
          curr.length > 1 ? [curr[curr.length - 1] || 'root'] : curr
        );
      }
      return next;
    });
  }, []);

  const handleClearMultiSelect = useCallback(() => {
    setMultiSelectMode(false);
    setSelectedIds((curr) =>
      curr.length > 0 ? [curr[curr.length - 1] || 'root'] : ['root']
    );
  }, []);

  const handleRecordRecentSearch = useCallback(
    (entry: Omit<RecentComponentSearch, 'timestamp'>) => {
      setRecentSearches((prev) => recordRecentComponentSearch(prev, entry));
    },
    []
  );

  const handleRemoveRecentSearch = useCallback(
    (type: RecentComponentSearch['type'], query: string) => {
      setRecentSearches((prev) => removeRecentComponentSearch(prev, type, query));
    },
    []
  );

  const handleClearRecentSearches = useCallback(() => {
    setRecentSearches([]);
  }, []);

  const handleAddNode = useCallback(
    (type: NodeType) => {
      const result = addNodeToTree(nodes, selectedId, type);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [
      nodes,
      selectedId,
      uiFramework,
      bootstrapVersion,
      tailwindVersion,
      commitNodes,
      recordComponentHistory,
    ]
  );

  const handleAddIconNode = useCallback(
    (iconName: string) => {
      const result = addIconNodeToTree(nodes, selectedId, iconName);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, selectedId, commitNodes, recordComponentHistory]
  );

  const handleAddCardPreset = useCallback(() => {
    const result = addCardPresetToTree(nodes, selectedId);
    if (!result.createdId) return;
    commitNodes(result.nodes);
    setSelectedIds([result.createdId]);
    recordComponentHistory(result.nodes, result.createdId, 'added');
  }, [
    nodes,
    selectedId,
    uiFramework,
    bootstrapVersion,
    tailwindVersion,
    commitNodes,
    recordComponentHistory,
  ]);

  useEffect(() => {
    saveCustomPageTemplates(customPageTemplates);
  }, [customPageTemplates]);

  const handleInsertPageTemplate = useCallback(
    (
      blueprint: TemplateBlueprintNode,
      mode: TemplateInsertMode = 'replace',
      options?: { flattenChildrenOnReplace?: boolean }
    ) => {
      const result = applyPageTemplateToTree(
        nodes,
        selectedId,
        blueprint,
        mode,
        options
      );
      if (!result.createdId) return;
      if (mode === 'replace') resetSource();
      commitNodes(result.nodes);
      if (mode === 'replace' && options?.flattenChildrenOnReplace && result.nodes.root.children.length > 1) {
        // The next insertion should be a sibling of the page sections.
        setSelectedIds(['root']);
        setMultiSelectMode(false);
        if (compactWorkspace) dismissDrawer();
        canvasScrollRef.current?.scrollTo(0, 0);
      } else {
        setSelectedIds([result.createdId]);
      }
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, selectedId, commitNodes, recordComponentHistory, resetSource, compactWorkspace, dismissDrawer]
  );

  const handleSaveCurrentPageTemplate = useCallback(
    (name: string, description: string) => {
      const record = createCustomPageTemplateFromCanvas(nodes, name, description);
      if (!record) return;
      setCustomPageTemplates((prev) => [record, ...prev].slice(0, 30));
    },
    [nodes]
  );

  const handleDeleteCustomPageTemplate = useCallback((id: string) => {
    setCustomPageTemplates((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleApplyFigmaImport = useCallback(
    (result: FigmaImportResult, mode: 'replace' | 'append') => {
      const inserted = applyPageTemplateToTree(
        nodes,
        selectedId,
        result.blueprint,
        mode,
        { flattenChildrenOnReplace: false }
      );
      if (!inserted.createdId) return;
      if (mode === 'replace') resetSource();
      commitNodes(inserted.nodes);
      setSelectedIds([inserted.createdId]);
      recordComponentHistory(inserted.nodes, inserted.createdId, 'added');
      if (result.pageTitle) {
        setSeoMetadata((prev) => ({ ...prev, title: result.pageTitle }));
      }
    },
    [nodes, selectedId, commitNodes, recordComponentHistory]
  );

  const handleInsertLibraryComponent = useCallback(
    (item: UiLibraryComponent) => {
      const result = insertLibraryComponentAtSelection(
        nodes,
        selectedId,
        item.blueprint
      );
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, selectedId, commitNodes, recordComponentHistory]
  );

  const handleReinsertFromHistory = useCallback(
    (entry: ComponentHistoryEntry) => {
      const result = reinsertComponentFromHistory(nodes, selectedId, entry);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, selectedId, commitNodes, recordComponentHistory]
  );

  const handleRemoveHistoryEntry = useCallback((historyId: string) => {
    setComponentHistory((curr) =>
      curr.filter((item) => item.historyId !== historyId)
    );
  }, []);

  const handleClearComponentHistory = useCallback(() => {
    setComponentHistory([]);
  }, []);

  const handleSaveSelectedComponent = useCallback(
    (customName?: string) => {
      const entry = createSavedComponentEntry(nodes, selectedId, customName);
      if (!entry) return;
      setSavedComponents((prev) => [entry, ...prev].slice(0, 40));
    },
    [nodes, selectedId]
  );

  const handleInsertSavedComponent = useCallback(
    (entry: SavedComponentEntry) => {
      const result = insertSavedComponentIntoTree(nodes, selectedId, entry);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, selectedId, commitNodes, recordComponentHistory]
  );

  const handleDropSavedComponent = useCallback(
    (blueprint: NodeBlueprint, targetId: string, position: DropPosition) => {
      const result = insertBlueprintAtTarget(
        nodes,
        blueprint,
        targetId,
        position
      );
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, commitNodes, recordComponentHistory]
  );

  const handleRemoveSavedComponent = useCallback((id: string) => {
    setSavedComponents((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearSavedComponents = useCallback(() => {
    setSavedComponents([]);
  }, []);

  const handleAddAssets = useCallback((newAssets: ImportedAsset[]) => {
    if (newAssets.length === 0) return;
    setAssets((prev) => [...newAssets, ...prev]);
  }, []);

  const handleInsertAsset = useCallback(
    (asset: ImportedAsset) => {
      const result = insertAssetIntoTree(nodes, selectedId, asset);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, selectedId, commitNodes, recordComponentHistory]
  );

  const handleDropAsset = useCallback(
    (asset: ImportedAsset, targetId: string, position: DropPosition) => {
      const result = insertAssetAtTarget(nodes, asset, targetId, position);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, commitNodes, recordComponentHistory]
  );

  const handleApplyAssetToSelectedImage = useCallback(
    (asset: ImportedAsset) => {
      const target = nodes[selectedId];
      if (!target || target.type !== 'Image') return;
      const nextNodes = updateNodeInTree(
        nodes,
        selectedId,
        'src',
        asset.dataUrl,
        true
      );
      commitNodes(nextNodes);
      setComponentHistory((curr) =>
        refreshAddedComponentHistoryEntry(curr, nextNodes, selectedId)
      );
    },
    [nodes, selectedId, commitNodes]
  );

  const handleRemoveAsset = useCallback((id: string) => {
    setAssets((prev) => prev.filter((item) => item.id !== id));
    setAssetStorageError('');
  }, []);

  const handleClearAssets = useCallback(() => {
    setAssets([]);
    setAssetStorageError('');
  }, []);

  const handleAddThemeVar = useCallback(
    (name: string, value: string, category: ThemeVarCategory) => {
      setThemeVars((prev) => {
        const existingIndex = prev.findIndex((item) => item.name === name);
        if (existingIndex !== -1) {
          return prev.map((item, idx) =>
            idx === existingIndex ? { ...item, value, category } : item
          );
        }
        return [
          ...prev,
          {
            id: generateId(),
            name,
            label: name.replace(/^--/, ''),
            value,
            category,
          },
        ];
      });
    },
    []
  );

  const handleUpdateThemeVar = useCallback((id: string, value: string) => {
    setThemeVars((prev) =>
      prev.map((item) => (item.id === id ? { ...item, value } : item))
    );
  }, []);

  const handleDeleteThemeVar = useCallback((id: string) => {
    setThemeVars((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleReplaceThemeVars = useCallback((nextVars: ThemeVariable[]) => {
    setThemeVars(nextVars);
  }, []);

  const handleChangeSeo = useCallback(
    (field: keyof SeoMetadata, value: string) => {
      setSeoMetadata((prev) => ({ ...prev, [field]: value }));
    },
    []
  );

  const handleUpdateSelectedNode = useCallback(
    (key: string, value: string, isProp = false) => {
      const nextNodes = updateNodeInTree(nodes, selectedId, key, value, isProp);
      commitNodes(nextNodes);
      setComponentHistory((curr) =>
        refreshAddedComponentHistoryEntry(curr, nextNodes, selectedId)
      );
    },
    [nodes, selectedId, commitNodes]
  );

  const handleUpdateNodeClassById = useCallback(
    (nodeId: string, nextClassName: string) => {
      const nextNodes = updateNodeInTree(
        nodes,
        nodeId,
        'className',
        nextClassName,
        true
      );
      commitNodes(nextNodes);
      setComponentHistory((curr) =>
        refreshAddedComponentHistoryEntry(curr, nextNodes, nodeId)
      );
    },
    [nodes, commitNodes]
  );

  const handleSetNodeHtmlAttr = useCallback(
    (nodeId: string, attrName: string, attrValue: string) => {
      const nextNodes = setNodeHtmlAttrInTree(nodes, nodeId, attrName, attrValue);
      if (nextNodes === nodes) return;
      commitNodes(nextNodes);
      setComponentHistory((curr) =>
        refreshAddedComponentHistoryEntry(curr, nextNodes, nodeId)
      );
    },
    [nodes, commitNodes]
  );

  const handleRemoveNodeHtmlAttr = useCallback(
    (nodeId: string, attrName: string) => {
      const nextNodes = removeNodeHtmlAttrInTree(nodes, nodeId, attrName);
      if (nextNodes === nodes) return;
      commitNodes(nextNodes);
      setComponentHistory((curr) =>
        refreshAddedComponentHistoryEntry(curr, nextNodes, nodeId)
      );
    },
    [nodes, commitNodes]
  );

  const handleSetNodeThemeOverride = useCallback(
    (varName: string, overrideValue: string | null) => {
      const nextNodes = setNodeThemeOverrideInTree(
        nodes,
        selectedId,
        varName,
        overrideValue
      );
      if (nextNodes === nodes) return;
      commitNodes(nextNodes);
      setComponentHistory((curr) =>
        refreshAddedComponentHistoryEntry(curr, nextNodes, selectedId)
      );
    },
    [nodes, selectedId, commitNodes]
  );

  const handleClearNodeThemeOverrides = useCallback(() => {
    const nextNodes = clearAllNodeThemeOverridesInTree(nodes, selectedId);
    if (nextNodes === nodes) return;
    commitNodes(nextNodes);
    setComponentHistory((curr) =>
      refreshAddedComponentHistoryEntry(curr, nextNodes, selectedId)
    );
  }, [nodes, selectedId, commitNodes]);

  const handleFixDesignLintIssue = useCallback(
    (issue: DesignLintIssue) => {
      const nextNodes = applyDesignLintFix(nodes, issue);
      if (nextNodes === nodes) return;
      commitNodes(nextNodes);
      setComponentHistory((curr) =>
        refreshAddedComponentHistoryEntry(curr, nextNodes, issue.nodeId)
      );
    },
    [nodes, commitNodes]
  );

  const handleFixAllDesignLint = useCallback(() => {
    const { nodes: nextNodes, fixedCount } = fixAllDesignLintIssues(
      nodes,
      selectedId,
      themeVars
    );
    if (fixedCount === 0 || nextNodes === nodes) return 0;
    commitNodes(nextNodes);
    setComponentHistory((curr) => {
      let updatedHistory = curr;
      for (const nodeId of Object.keys(nextNodes)) {
        if (nextNodes[nodeId] !== nodes[nodeId]) {
          updatedHistory = refreshAddedComponentHistoryEntry(
            updatedHistory,
            nextNodes,
            nodeId
          );
        }
      }
      return updatedHistory;
    });
    return fixedCount;
  }, [nodes, selectedId, themeVars, commitNodes]);

  const handleBulkUpdateClassName = useCallback(
    (updater: (currClass: string, node: EditorNode) => string) => {
      const nextNodes = applyBulkClassUpdaterToNodes(nodes, selectedIds, updater);
      if (nextNodes === nodes) return;
      commitNodes(nextNodes);
      setComponentHistory((curr) => {
        let updatedHistory = curr;
        for (const id of selectedIds) {
          updatedHistory = refreshAddedComponentHistoryEntry(
            updatedHistory,
            nextNodes,
            id
          );
        }
        return updatedHistory;
      });
    },
    [nodes, selectedIds, commitNodes]
  );

  const handleAppendBulkClasses = useCallback(
    (extraClasses: string) => {
      const nextNodes = appendBulkCustomClassesToNodes(
        nodes,
        selectedIds,
        extraClasses
      );
      if (nextNodes === nodes) return;
      commitNodes(nextNodes);
      setComponentHistory((curr) => {
        let updatedHistory = curr;
        for (const id of selectedIds) {
          updatedHistory = refreshAddedComponentHistoryEntry(
            updatedHistory,
            nextNodes,
            id
          );
        }
        return updatedHistory;
      });
    },
    [nodes, selectedIds, commitNodes]
  );

  const handleDuplicateSelectedNode = useCallback(() => {
    const result = duplicateNodeInTree(nodes, selectedId);
    if (!result.createdId) return;
    commitNodes(result.nodes);
    setSelectedIds([result.createdId]);
    recordComponentHistory(result.nodes, result.createdId, 'added');
  }, [nodes, selectedId, commitNodes, recordComponentHistory]);

  const handleMoveNode = useCallback(
    (dragId: string, targetId: string, position: DropPosition) => {
      if (!canPlaceLayer(nodes, dragId, targetId, position)) return;
      commitNodes((prev) =>
        moveNodeRelativeToTarget(prev, dragId, targetId, position)
      );
      setSelectedIds([dragId]);
      revealLayer(dragId);
    },
    [nodes, commitNodes, revealLayer]
  );

  const handleDropNewIcon = useCallback(
    (iconName: string, targetId: string, position: DropPosition) => {
      const result = insertIconNodeAtTarget(nodes, iconName, targetId, position);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, commitNodes, recordComponentHistory]
  );

  const handleDropNewComponent = useCallback(
    (nodeType: NodeType, targetId: string, position: DropPosition) => {
      const result = insertNewNodeAtTarget(nodes, nodeType, targetId, position);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [
      nodes,
      uiFramework,
      bootstrapVersion,
      tailwindVersion,
      commitNodes,
      recordComponentHistory,
    ]
  );

  const handleDropCardPreset = useCallback(
    (targetId: string, position: DropPosition) => {
      const result = insertCardPresetAtTarget(nodes, targetId, position);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [
      nodes,
      uiFramework,
      bootstrapVersion,
      tailwindVersion,
      commitNodes,
      recordComponentHistory,
    ]
  );

  const handleDeleteSelectedNode = useCallback(() => {
    if (selectedId !== 'root' && isNodeLockedInTree(nodes, selectedId)) return;
    if (selectedId !== 'root' && nodes[selectedId]) {
      recordComponentHistory(nodes, selectedId, 'deleted');
    }
    const result = deleteNodeFromTree(nodes, selectedId);
    commitNodes(result.nodes);
    setSelectedIds([result.nextSelectedId]);
  }, [nodes, selectedId, commitNodes, recordComponentHistory]);

  const handleBulkDeleteNodes = useCallback(() => {
    const deletableIds = selectedIds.filter(
      (id) =>
        id !== 'root' &&
        Boolean(nodes[id]) &&
        !isNodeLockedInTree(nodes, id)
    );
    if (deletableIds.length === 0) return;

    const deletedEntries = deletableIds
      .map((id) => createComponentHistoryEntry(nodes, id, 'deleted'))
      .filter((entry): entry is ComponentHistoryEntry => Boolean(entry));

    if (deletedEntries.length > 0) {
      setComponentHistory((curr) => {
        let next = curr;
        for (const entry of deletedEntries) {
          next = prependComponentHistory(next, entry);
        }
        return next;
      });
    }

    const result = deleteNodesFromTree(nodes, deletableIds);
    commitNodes(result.nodes);
    setSelectedIds([result.nextSelectedId]);
    setMultiSelectMode(false);
  }, [nodes, selectedIds, commitNodes]);

  const handleReplaceNodes = useCallback(
    (nextNodes: NodesMap) => {
      commitNodes(nextNodes);
      setSelectedIds((prev) => {
        const remaining = prev.filter((id) => Boolean(nextNodes[id]));
        return remaining.length > 0 ? remaining : ['root'];
      });
    },
    [commitNodes]
  );

  const handleGroupNodesIntoContainer = useCallback(
    (targetIds: string[]) => {
      const result = groupNodesIntoContainer(nodes, targetIds);
      if (!result.containerId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.containerId]);
      setMultiSelectMode(false);
    },
    [nodes, commitNodes]
  );

  const handleDuplicateNodeById = useCallback(
    (nodeId: string) => {
      const result = duplicateNodeInTree(nodes, nodeId);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, commitNodes, recordComponentHistory]
  );

  const handleDeleteNodeById = useCallback(
    (nodeId: string) => {
      if (
        nodeId === 'root' ||
        !nodes[nodeId] ||
        isNodeLockedInTree(nodes, nodeId)
      ) {
        return;
      }
      if (selectedIds.length > 1 && selectedIds.includes(nodeId)) {
        handleBulkDeleteNodes();
        return;
      }
      recordComponentHistory(nodes, nodeId, 'deleted');
      const result = deleteNodeFromTree(nodes, nodeId);
      commitNodes(result.nodes);
      setSelectedIds([result.nextSelectedId]);
    },
    [nodes, selectedIds, handleBulkDeleteNodes, recordComponentHistory, commitNodes]
  );

  const preResizeNodesRef = useRef<NodesMap | null>(null);

  const handleResizeNode = useCallback(
    (nodeId: string, nextClassName: string, commit: boolean) => {
      if (isNodeLockedInTree(nodesRef.current, nodeId)) return;
      if (commit) {
        setHistory((curr) => {
          const baseBeforeResize = preResizeNodesRef.current ?? curr.present;
          preResizeNodesRef.current = null;
          const nextPresent = updateNodeInTree(
            curr.present,
            nodeId,
            'className',
            nextClassName,
            true
          );
          if (
            baseBeforeResize[nodeId]?.props?.className ===
            nextPresent[nodeId]?.props?.className
          ) {
            return curr;
          }
          setComponentHistory((hist) =>
            refreshAddedComponentHistoryEntry(hist, nextPresent, nodeId)
          );
          return commitHistory(curr, nextPresent, baseBeforeResize);
        });
      } else {
        setHistory((curr) => {
          if (!preResizeNodesRef.current) {
            preResizeNodesRef.current = curr.present;
          }
          return {
            ...curr,
            present: updateNodeInTree(
              curr.present,
              nodeId,
              'className',
              nextClassName,
              true
            ),
          };
        });
      }
    },
    []
  );

  const handleChangeTargetFramework = useCallback(
    (nextFramework: TargetFramework) => {
      setTargetFramework(nextFramework);
      setCodeExportFormat(nextFramework === 'html5' ? 'html' : 'react');
    },
    []
  );

  const handleChangeUiFramework = useCallback((next: UiGraphicFramework) => {
    commit(current => changePageFramework(current, next));
    setStyleClipboard(null);
  }, [commit]);

  const handleCommitInlineEdit = useCallback(
    (nodeId: string, nextContent: string) => {
      const result = commitInlineNodeContent(nodes, nodeId, nextContent);
      if (result.changed) {
        commitNodes(result.nodes);
      }
    },
    [nodes, commitNodes]
  );

  const handleCopySelectedStyle = useCallback(() => {
    const node = nodes[selectedId];
    const payload = extractStyleClipboardPayload(node);
    if (payload) {
      setStyleClipboard(payload);
    }
  }, [nodes, selectedId]);

  const handlePasteStyleToSelected = useCallback(() => {
    if (!styleClipboard) return;
    const result = applyStyleClipboardToNodes(nodes, selectedIds, styleClipboard);
    if (result.appliedCount > 0) {
      commitNodes(result.nodes);
    }
  }, [nodes, selectedIds, styleClipboard, commitNodes]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || codeWorkspaceOpen) return;
      if (site) return site.keydown(e);
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === 'p'
      ) {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isEditableInput =
        (tag === 'INPUT' && !(target as HTMLInputElement).readOnly) ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' || target?.isContentEditable || Boolean(target?.closest('[role="dialog"]'));

      if (isEditableInput) return;

      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === '?') {
        e.preventDefault();
        setShowShortcutsModal((prev) => !prev);
        return;
      }

      if (e.key === 'Escape' && showShortcutsModal) {
        e.preventDefault();
        setShowShortcutsModal(false);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (previewMode || showCode) return;

      if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey &&
          (e.key === 'ArrowUp' || e.key === 'ArrowDown') && selectedIds.length === 1 && selectedId !== 'root') {
        e.preventDefault();
        const move = siblingMove(nodes, selectedId, e.key === 'ArrowUp' ? -1 : 1);
        if (move) handleMoveNode(selectedId, move.targetId, move.position);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCopySelectedStyle();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handlePasteStyleToSelected();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelectedNode();
        return;
      }

      if (e.key === 'Delete') {
        if (selectedIds.length > 1) {
          e.preventDefault();
          handleBulkDeleteNodes();
          return;
        }
        if (selectedId !== 'root') {
          e.preventDefault();
          handleDeleteSelectedNode();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (selectedIds.length > 1) {
          e.preventDefault();
          handleClearMultiSelect();
          return;
        }
        const parentId = getParentNodeId(nodes, selectedId);
        if (parentId) {
          e.preventDefault();
          setSelectedIds([parentId]);
          if (
            document.activeElement instanceof HTMLElement &&
            document.activeElement.dataset.nodeId
          ) {
            document.activeElement.blur();
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    handleCopySelectedStyle,
    handlePasteStyleToSelected,
    handleDuplicateSelectedNode,
    handleMoveNode,
    handleDeleteSelectedNode,
    handleBulkDeleteNodes,
    handleClearMultiSelect,
    nodes,
    selectedId,
    selectedIds,
    previewMode,
    showCode,
    codeWorkspaceOpen,
    site,
    showShortcutsModal,
  ]);

  const handleResetCanvas = useCallback(() => {
    if (!confirmReset) {
      triggerConfirmReset();
      return;
    }
    resetSource();
    commitNodes(INITIAL_NODES);
    setSelectedIds(['root']);
    setMultiSelectMode(false);
    clearConfirmReset();
  }, [confirmReset, triggerConfirmReset, clearConfirmReset, commitNodes]);

  const documentOptions = useMemo(() => ({
    uiFramework, themeVars, bootstrapVersion, tailwindVersion, sharedThemeCss, seo: seoMetadata,
    semanticHtml5: targetFramework === 'html5', pretty: isJsxPrettier,
  }), [uiFramework, themeVars, bootstrapVersion, tailwindVersion, sharedThemeCss, seoMetadata, targetFramework, isJsxPrettier]);
  const generatedCode = useMemo(() => generateFrameworkJsx(nodes, documentOptions), [nodes, documentOptions]);
  const renderDocument = useCallback((tree: NodesMap, includeScripts = false) =>
    generateFrameworkHtml(tree, { ...documentOptions, includeScripts }), [documentOptions]);
  const generatedHtml = useMemo(() => renderDocument(nodes, true), [nodes, renderDocument]);
  const workspace = useSiteWorkspace(generatedHtml, canvas, css => {
    commitNodes(current => {
      const props = current.root.props;
      const pageCss = [props.pageCss, css].filter(Boolean).join('\n\n');
      return { ...current, root: { ...current.root, props: { ...props, pageCss } } };
    });
    if (compactWorkspace) dismissDrawer();
  });
  const generatedSvg = useMemo(
    () => generateStaticSvgExport(nodes, themeVars, seoMetadata),
    [nodes, themeVars, seoMetadata]
  );
  const generatedFigmaJson = useMemo(
    () =>
      JSON.stringify(
        exportCanvasToFigmaDocument(nodes, themeVars, seoMetadata),
        null,
        2
      ),
    [nodes, themeVars, seoMetadata]
  );
  const themeCssRules = useMemo(
    () => buildThemeCssRules(themeVars, nodes, ':scope'),
    [themeVars, nodes]
  );
  const canvasFrameworkScopedCss = useMemo(
    () => frameworkCanvasCss(nodes, documentOptions),
    [nodes, documentOptions]
  );
  const arbitraryGridCssRules = useMemo(
    () => buildArbitraryGridCssRules(nodes),
    [nodes]
  );
  const arbitrarySizeCssRules = useMemo(
    () => buildArbitrarySizeCssRules(nodes),
    [nodes]
  );
  const elementCustomStyleCss = useMemo(
    () => buildElementCustomStyleCssRules(nodes),
    [nodes]
  );
  const plainHtmlPreviewDoc = useMemo(
    () => hasCode(nodes) ? renderDocument(nodes) : generatedHtml,
    [nodes, renderDocument, generatedHtml]
  );

  const handleCopyCode = useCallback(
    (content?: string) => {
      const payload = typeof content === 'string' ? content : generatedCode;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(payload).catch(() => {});
      }
      triggerCopied();
    },
    [generatedCode, triggerCopied]
  );

  const handleCopyTreeJson = useCallback(() => {
    const jsonPayload = serializeNodesToJson(nodes);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(jsonPayload).catch(() => {});
    }
    triggerCopiedJson();
  }, [nodes, triggerCopiedJson]);

  const handleExportPdf = useCallback(async () => {
    const element = canvasViewportRef.current;
    if (!element || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await exportCanvasElementAsPdf(element, seoMetadata.title);
    } finally {
      setIsExportingPdf(false);
    }
  }, [isExportingPdf, seoMetadata.title]);

  const handleExportFormat = useCallback(
    (format: ExportFormat) => {
      if (format === 'html') {
        void standaloneHtml(generatedHtml).then(html => downloadTextFile(
          html,
          buildExportFileName(seoMetadata.title, 'html'),
          'text/html;charset=utf-8'
        )).catch(() => window.alert('Nie udało się dołączyć zasobów strony.'));
        return;
      }
      if (format === 'react') {
        downloadTextFile(
          generatedCode,
          buildExportFileName(seoMetadata.title, 'jsx'),
          'text/javascript;charset=utf-8'
        );
        return;
      }
      if (format === 'svg') {
        exportCanvasElementAsSvg(
          canvasViewportRef.current,
          nodes,
          themeVars,
          seoMetadata
        );
        return;
      }
      if (format === 'pdf') {
        void handleExportPdf();
        return;
      }
      if (format === 'figma') {
        downloadTextFile(
          generatedFigmaJson,
          buildExportFileName(seoMetadata.title, 'figma.json'),
          'application/json;charset=utf-8'
        );
      }
    },
    [
      generatedHtml,
      generatedCode,
      generatedFigmaJson,
      seoMetadata,
      nodes,
      themeVars,
      handleExportPdf,
    ]
  );

  const activeProject = useMemo(
    () => savedProjects.find((p) => p.id === activeProjectId) ?? null,
    [savedProjects, activeProjectId]
  );

  const handleToggleThemeMode = useCallback(() => {
    setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const currentProject = useMemo(() => ({
    nodes, themeVars, seoMeta: seoMetadata, sharedThemeCss, tailwindVersion, bootstrapVersion,
    targetFramework, uiFramework, enableMd2: false, enableMd3: false,
  }), [nodes, themeVars, seoMetadata, sharedThemeCss, tailwindVersion, bootstrapVersion, targetFramework, uiFramework]);

  const openNewProject = useCallback(() => {
    setProjectError(null);
    setNewProjectOpen(true);
  }, []);

  const draftName = newProjectOpen && hasProjectChanges(currentProject, activeProject)
    ? `Szkic — ${activeProject?.name || seoMetadata.title || 'Projekt bez nazwy'}`.slice(0, 80)
    : null;

  const commitProjects = useCallback((update: (projects: SavedProjectRecord[]) => SavedProjectRecord[]) => {
    const projects = updateStoredProjects(update);
    if (!projects) {
      clearProjectSaved();
      setProjectError('Nie udało się zapisać zmian. Sprawdź dostęp do pamięci przeglądarki i ilość wolnego miejsca.');
      if (!newProjectOpen) setProjectsModalOpen(true);
      return false;
    }
    setProjectError(null);
    setSavedProjects(projects);
    return true;
  }, [clearProjectSaved, newProjectOpen]);

  const handleSaveProject = useCallback(
    ({
      name,
      description,
      asNew,
    }: {
      name: string;
      description: string;
      asNew: boolean;
    }) => {
      const saved = createSavedProjectRecord({
        ...currentProject, name, description,
      }, asNew ? undefined : activeProject ?? undefined);
      if (!commitProjects(projects => mergeSavedProject(projects, saved))) return null;
      setActiveProjectId(saved.id);
      flashProjectSaved();
      return saved;
    },
    [activeProject, commitProjects, currentProject, flashProjectSaved]
  );

  const handleQuickSaveProject = useCallback(() => {
    if (activeProject) {
      handleSaveProject({
        name: activeProject.name,
        description: activeProject.description || '',
        asNew: false,
      });
    } else {
      setProjectsModalOpen(true);
    }
  }, [activeProject, handleSaveProject]);

  const handleOpenProject = useCallback((project: SavedProjectRecord) => {
    setCodeWorkspaceOpen(false);
    resetSource();
    setSeoMetadata({ ...DEFAULT_SEO_METADATA, ...project.seoMeta });
    setSharedThemeCss(project.sharedThemeCss ?? '');
    setTailwindVersion(project.tailwindVersion === 'v3' ? 'v3' : 'v4');
    handleChangeTargetFramework(project.targetFramework === 'html5' ? 'html5' : 'react');
    const present = openStyledPage(structuredClone(project.nodes), {
      uiFramework: projectFramework(project),
      bootstrapVersion: project.bootstrapVersion === '4.6.2' ? '4.6.2' : '5.2.3',
      themeVars: project.themeVars,
    });
    autoSaveController.current?.flush(present);
    setHistory({ past: [], present, future: [] });
    setStyleClipboard(null);
    setActiveProjectId(project.id);
    setSelectedIds(['root']);
    setMultiSelectMode(false);
    setShowCode(false);
    setResponsivePreview(false);
    setPreviewMode(false);
  }, [handleChangeTargetFramework, resetSource, setHistory]);

  const handleCreateProject = (options: NewProjectOptions, saveDraft: boolean) => {
    const draft = saveDraft && draftName
      ? createSavedProjectRecord({ ...currentProject, name: draftName })
      : null;
    const project = createBlankProject(options);
    // Write both records together before changing the canvas or its history.
    if (!commitProjects(projects => mergeSavedProject(
      draft ? mergeSavedProject(projects, draft) : projects, project
    ))) return;

    handleOpenProject(project);
    source.setOpen(false);
    workspace.close();
    setLayerSearchQuery('');
    setHighlightedNodeId(null);
    clearConfirmReset();
    setLeftTab('components');
    setNewProjectOpen(false);
    setProjectsModalOpen(false);
    flashProjectSaved();
  };

  const handleRenameProject = useCallback((projectId: string, nextName: string) => {
    return commitProjects(projects => renameSavedProject(projects, projectId, nextName));
  }, [commitProjects]);

  const handleDeleteProject = useCallback(
    (projectId: string) => {
      if (!commitProjects(projects => deleteSavedProject(projects, projectId))) return;
      if (activeProjectId === projectId) {
        setActiveProjectId(null);
      }
    },
    [activeProjectId, commitProjects]
  );

  const handleDownloadProjectFile = useCallback((project: SavedProjectRecord) => {
    downloadTextFile(
      serializeProjectToFileContent(project),
      buildProjectFileName(project.name),
      'application/json;charset=utf-8'
    );
  }, []);

  const handleImportProjectFile = useCallback(
    (rawJson: string) => {
      const parsed = parseImportedProjectJson(rawJson);
      if (!parsed) {
        setProjectError('Wybrany plik nie jest prawidłowym projektem React UI Studio.');
        setProjectsModalOpen(true);
        return null;
      }
      if (!commitProjects(projects => mergeSavedProject(projects, parsed))) return null;
      handleOpenProject(parsed);
      flashProjectSaved();
      return parsed;
    },
    [commitProjects, handleOpenProject, flashProjectSaved]
  );

  useEffect(() => {
    if (webpageImportOpen || workspace.visible || site) return;
    const onGlobalSaveKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        handleQuickSaveProject();
      }
    };
    window.addEventListener('keydown', onGlobalSaveKey);
    return () => window.removeEventListener('keydown', onGlobalSaveKey);
  }, [handleQuickSaveProject, webpageImportOpen, workspace.visible, site]);

  useEffect(() => {
    return subscribeToElectronMenuActions((action) => {
      if (newProjectOpen) return;
      if (site) {
        if (action === 'undo') site.undo();
        if (action === 'redo') site.redo();
        if (action === 'save-project') site.finish('download');
        return;
      }
      switch (action) {
        case 'new-project':
          openNewProject();
          break;
        case 'open-projects':
          setProjectsModalOpen(true);
          break;
        case 'open-project-file':
          void openProjectFileNative().then((result) => {
            if (result.opened && typeof result.content === 'string') {
              handleImportProjectFile(result.content);
            }
          });
          break;
        case 'save-project':
          handleQuickSaveProject();
          break;
        case 'export-react':
          handleExportFormat('react');
          break;
        case 'export-html':
          handleExportFormat('html');
          break;
        case 'export-svg':
          handleExportFormat('svg');
          break;
        case 'undo':
          handleUndo();
          break;
        case 'redo':
          handleRedo();
          break;
        case 'toggle-code':
          if (sourceVisible) source.panel.onClose();
          else openSource();
          break;
        case 'toggle-theme':
          handleToggleThemeMode();
          break;
        case 'zoom-in':
          setZoom((z) => stepZoom(z, 'in'));
          break;
        case 'zoom-out':
          setZoom((z) => stepZoom(z, 'out'));
          break;
        case 'zoom-reset':
          setZoom(DEFAULT_ZOOM);
          break;
      }
    });
  }, [
    site,
    newProjectOpen,
    openNewProject,
    handleQuickSaveProject,
    handleImportProjectFile,
    handleExportFormat,
    handleUndo,
    handleRedo,
    handleToggleThemeMode,
    sourceVisible,
    source.panel.onClose,
  ]);

  const handleExecuteCommand = useCallback(
    (item: CommandPaletteItem) => {
      if (item.targetNodeId) {
        handleSelectLayerSearchResult(item.targetNodeId);
        return;
      }
      switch (item.id) {
        case 'cmd:add-container':
          handleAddNode('Container');
          break;
        case 'cmd:add-grid':
          handleAddNode('Grid');
          break;
        case 'cmd:add-heading':
          handleAddNode('Heading');
          break;
        case 'cmd:add-button':
          handleAddNode('Button');
          break;
        case 'cmd:add-card-preset':
          handleAddCardPreset();
          break;
        case 'cmd:copy-style':
          handleCopySelectedStyle();
          break;
        case 'cmd:paste-style':
          handlePasteStyleToSelected();
          break;
        case 'cmd:duplicate-node':
          handleDuplicateSelectedNode();
          break;
        case 'cmd:auto-layout': {
          if (uiFramework === 'bootstrap' || uiFramework === 'material') break;
          const next = applyAutoLayoutToContainerInTree(nodes, selectedId);
          if (next !== nodes) {
            commitNodes(next);
          }
          break;
        }
        case 'cmd:fix-all-lint': {
          if (uiFramework === 'tailwind' || uiFramework === 'shadcn') handleFixAllDesignLint();
          const a11yReport = runAccessibilityAudit(nodes, themeVars);
          if (a11yReport.issues.length > 0) {
            let next = nodes;
            for (const issue of a11yReport.issues) {
              next = applyAccessibilityIssueFix(next, issue);
            }
            commitNodes(next);
          }
          break;
        }
        case 'cmd:toggle-preview':
          setPreviewMode((p) => !p);
          setResponsivePreview(false);
          setShowCode(false);
          break;
        case 'cmd:toggle-responsive':
          setResponsivePreview((r) => !r);
          setShowCode(false);
          break;
        case 'cmd:toggle-rulers':
          setShowRulers((r) => !r);
          break;
        case 'cmd:toggle-dark-mode':
          handleToggleThemeMode();
          break;
        case 'cmd:toggle-animations':
          setGlobalAnimationsEnabled((prev) => !prev);
          break;
        case 'cmd:export-react':
          handleExportFormat('react');
          break;
        case 'cmd:export-html':
          handleExportFormat('html');
          break;
        case 'cmd:export-svg':
          handleExportFormat('svg');
          break;
        case 'cmd:new-project':
          openNewProject();
          break;
        case 'cmd:open-projects':
          setProjectsModalOpen(true);
          break;
        case 'cmd:open-webpage-import':
          setWebpageImportOpen(true);
          break;
      }
    },
    [
      handleSelectLayerSearchResult,
      openNewProject,
      handleAddNode,
      handleAddCardPreset,
      handleCopySelectedStyle,
      handlePasteStyleToSelected,
      handleDuplicateSelectedNode,
      nodes,
      selectedId,
      commitNodes,
      handleFixAllDesignLint,
      uiFramework,
      themeVars,
      handleToggleThemeMode,
      handleExportFormat,
    ]
  );

  const selectedNode = nodes[selectedId];

  return (
    <DndProvider backend={HTML5Backend}>
      {codeWorkspaceLoaded && (
        <Suspense fallback={<div role="status" className="fixed inset-0 z-[100] grid place-items-center bg-white/90">Loading editor…</div>}>
          <CodeWorkspace
            nodes={nodes}
            selectedId={selectedId}
            open={codeWorkspaceOpen}
            onDraftChange={setHasScriptDraft}
            pageScriptsOnly={pageScriptsOnly}
            onOpenPageSource={openSource}
            onClose={() => setCodeWorkspaceOpen(false)}
            onApply={(id, draft) => commitNodes(current =>
              isNodeLockedInTree(current, id) ? current : applyCode(current, id, draft)
            )}
            onAddBlock={() => { setPageScriptsOnly(false); handleAddNode('CodeBlock'); }}
            renderPreview={renderDocument}
          />
        </Suspense>
      )}
      {themeCssRules && <style id="editor-theme-vars">{scopeCanvasCss(themeCssRules)}</style>}
      {canvasFrameworkScopedCss && (
        <style id="editor-canvas-framework-css">
          {canvasFrameworkScopedCss}
        </style>
      )}
      {sharedThemeCss.trim() && (
        <style id="editor-shared-theme-css">{scopeCanvasCss(sharedThemeCss)}</style>
      )}
      {elementCustomStyleCss && (
        <style id="editor-element-custom-css">{scopeCanvasCss(elementCustomStyleCss)}</style>
      )}
      {pageCss && <style id="editor-page-css">{scopeCanvasCss(pageCss)}</style>}
      {arbitraryGridCssRules && (
        <style id="editor-arbitrary-grid-vars">{scopeCanvasCss(arbitraryGridCssRules)}</style>
      )}
      {arbitrarySizeCssRules && (
        <style id="editor-arbitrary-size-vars">{scopeCanvasCss(arbitrarySizeCssRules)}</style>
      )}
      <style id="editor-responsive-canvas" data-responsive-canvas>{responsiveCanvasCss}</style>
      <div className="flex h-dvh w-full bg-slate-100 font-sans text-slate-900 overflow-hidden">
        {compactWorkspace && (!leftSidebarCollapsed || !rightSidebarCollapsed) && (
          <button type="button" aria-label="Close workspace panel" className="fixed inset-0 z-30 bg-slate-950/40" onClick={dismissDrawer} />
        )}
        {!leftSidebarCollapsed && (
          <div className={compactWorkspace ? 'fixed inset-y-0 left-0 z-40 flex w-80 max-w-[calc(100vw-48px)] shadow-2xl [&>aside]:w-full' : 'contents'}>
          <LeftSidebar
            site={site}
            workspace={workspace}
            uiFramework={uiFramework}
            bootstrapVersion={bootstrapVersion}
            leftTab={leftTab}
            onChangeTab={setLeftTab}
            onAddNode={handleAddNode}
            onAddIconNode={handleAddIconNode}
            onAddCardPreset={handleAddCardPreset}
            onInsertPageTemplate={handleInsertPageTemplate}
            customPageTemplates={customPageTemplates}
            onSaveCurrentPageTemplate={handleSaveCurrentPageTemplate}
            onDeleteCustomPageTemplate={handleDeleteCustomPageTemplate}
            onOpenFigmaImport={() => {
              setFigmaModalTab('import');
              setFigmaModalOpen(true);
            }}
            onInsertLibraryComponent={handleInsertLibraryComponent}
            savedComponents={savedComponents}
            onSaveSelectedComponent={handleSaveSelectedComponent}
            onInsertSavedComponent={handleInsertSavedComponent}
            onRemoveSavedComponent={handleRemoveSavedComponent}
            onClearSavedComponents={handleClearSavedComponents}
            assets={assets}
            assetStorageError={assetStorageError}
            onAddAssets={handleAddAssets}
            onInsertAsset={handleInsertAsset}
            onApplyAssetToSelectedImage={handleApplyAssetToSelectedImage}
            onRemoveAsset={handleRemoveAsset}
            onClearAssets={handleClearAssets}
            onDismissAssetStorageError={() => setAssetStorageError('')}
            componentHistory={componentHistory}
            onReinsertFromHistory={handleReinsertFromHistory}
            onRemoveHistoryEntry={handleRemoveHistoryEntry}
            onClearComponentHistory={handleClearComponentHistory}
            recentSearches={recentSearches}
            onRecordRecentSearch={handleRecordRecentSearch}
            onRemoveRecentSearch={handleRemoveRecentSearch}
            onClearRecentSearches={handleClearRecentSearches}
            onCollapse={() => setLeftSidebarCollapsed(true)}
            nodes={nodes}
            selectedId={selectedId}
            selectedIds={selectedIds}
            highlightedNodeId={highlightedNodeId}
            matchingSearchIds={matchingSearchIds}
            onMoveNode={handleMoveNode}
            onSelectNode={handleSelectNode}
            onChooseLayer={(id, additive) => {
              handleSelectNode(id, additive);
              if (!additive && !multiSelectMode) {
                if (compactWorkspace) dismissDrawer();
                revealLayer(id);
              }
            }}
            onToggleNodeVisibility={handleToggleNodeVisibility}
            onToggleNodeLock={handleToggleNodeLock}
            onGroupNodesIntoContainer={handleGroupNodesIntoContainer}
            onDuplicateNodeById={handleDuplicateNodeById}
            onDeleteNodeById={handleDeleteNodeById}
          />
          </div>
        )}

        <main className="relative flex-1 flex flex-col min-w-0 overflow-hidden">
          <EditorToolbar
            site={site && { page: site.document.page, zip: site.document.zip, finish: site.finish }}
            canUndo={(site?.history ?? history).past.length > 0}
            canRedo={(site?.history ?? history).future.length > 0}
            onUndo={site?.undo ?? handleUndo}
            onRedo={site?.redo ?? handleRedo}
            confirmReset={confirmReset}
            onReset={handleResetCanvas}
            viewport={viewport}
            onChangeViewport={changeViewport}
            zoom={zoom}
            onZoomIn={() => setZoom((z) => stepZoom(z, 'in'))}
            onZoomOut={() => setZoom((z) => stepZoom(z, 'out'))}
            onResetZoom={() => setZoom(DEFAULT_ZOOM)}
            showGuides={showGuides}
            onToggleGuides={() => setShowGuides((g) => !g)}
            showRulers={showRulers}
            onToggleRulers={() => setShowRulers((r) => !r)}
            leftSidebarCollapsed={leftSidebarCollapsed}
            onToggleLeftSidebar={() => setLeftSidebarCollapsed((c) => !c)}
            rightSidebarCollapsed={rightSidebarCollapsed}
            onToggleRightSidebar={() => setRightSidebarCollapsed((c) => !c)}
            multiSelectMode={multiSelectMode}
            multiSelectCount={selectedIds.length}
            onToggleMultiSelect={handleToggleMultiSelect}
            copiedJson={copiedJson}
            onCopyTreeJson={handleCopyTreeJson}
            isExportingPdf={isExportingPdf}
            onExportFormat={handleExportFormat}
            onOpenFigmaModal={(tab = 'export') => {
              setFigmaModalTab(tab);
              setFigmaModalOpen(true);
            }}
            previewMode={previewMode}
            onTogglePreview={() => {
              setPreviewMode((p) => !p);
              setResponsivePreview(false);
              setShowCode(false);
            }}
            responsivePreview={responsivePreview}
            onToggleResponsivePreview={() => {
              setResponsivePreview((r) => !r);
              setShowCode(false);
            }}
            showCode={showCode}
            onToggleShowCode={() => setShowCode((s) => !s)}
            sourceVisible={sourceVisible}
            onToggleSource={sourceVisible ? source.panel.onClose : openSource}
            onOpenCodeWorkspace={() => { source.flush(); openCodeWorkspace(); }}
            nodes={nodes}
            layerSearchQuery={layerSearchQuery}
            onChangeLayerSearchQuery={setLayerSearchQuery}
            onSelectLayerSearchResult={handleSelectLayerSearchResult}
            onOpenWebpageImport={() => setWebpageImportOpen(true)}
            themeMode={themeMode}
            onToggleThemeMode={handleToggleThemeMode}
            activeProjectName={activeProject?.name ?? null}
            projectSavedFlash={projectSavedFlash}
            onNewProject={openNewProject}
            onOpenProjectsModal={() => setProjectsModalOpen(true)}
            onQuickSaveProject={handleQuickSaveProject}
            targetFramework={targetFramework}
            onChangeTargetFramework={handleChangeTargetFramework}
            uiFramework={uiFramework}
            tailwindVersion={tailwindVersion}
            bootstrapVersion={bootstrapVersion}
            onChangeUiFramework={handleChangeUiFramework}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          />

          {previewMode && !showCode && !responsivePreview && (
            <div
              data-testid="preview-runtime-bar"
              className="h-10 px-4 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0"
            >
              <span className="text-[11px] font-semibold text-slate-600">
                Tryb podglądu strony:
              </span>
              <div
                role="group"
                aria-label="Środowisko podglądu"
                className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200"
              >
                <button
                  type="button"
                  data-testid="preview-runtime-canvas"
                  aria-pressed={previewRuntimeMode === 'canvas'}
                  onClick={() => setPreviewRuntimeMode('canvas')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                    previewRuntimeMode === 'canvas'
                      ? 'bg-white text-blue-600 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Canvas
                </button>
                <button
                  type="button"
                  data-testid="preview-runtime-html"
                  aria-pressed={previewRuntimeMode === 'html-preview'}
                  onClick={() => setPreviewRuntimeMode('html-preview')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                    previewRuntimeMode === 'html-preview'
                      ? 'bg-white text-violet-700 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  HTML
                </button>
              </div>
            </div>
          )}

          {!previewMode && !showCode && !responsivePreview && (
            <CanvasBreadcrumb
              nodes={site?.nodes ?? nodes}
              selectedId={site?.id ?? selectedId}
              onSelectNode={site?.select ?? ((id) => handleSelectNode(id, false))}
            />
          )}

          <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
          <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden">
            {!site && showRulers && !showCode && !responsivePreview && (
              <CanvasRulers
                scrollContainerRef={canvasScrollRef}
                canvasViewportRef={canvasViewportRef}
                selectedId={selectedId}
                nodes={nodes}
                viewport={viewport}
                zoom={zoom}
              />
            )}

            <div
              ref={canvasScrollRef}
              data-global-animations={
                globalAnimationsEnabled ? 'enabled' : 'disabled'
              }
              className={`flex-1 overflow-auto bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] dark:bg-slate-950 [background-size:18px_18px] ${
                !site && showRulers && !showCode && !responsivePreview
                  ? 'pt-10 pl-10 pr-6 pb-6'
                  : 'p-6'
              }`}
              onClick={() => {
                if (site) site.select('root');
                else if (!previewMode && !showCode && !responsivePreview) {
                  setSelectedIds(['root']);
                }
              }}
            >
              {showCode ? (
                <CodeExportView
                  onEditPage={openSource}
                  reactCode={generatedCode}
                  htmlCode={generatedHtml}
                  svgCode={generatedSvg}
                  figmaCode={generatedFigmaJson}
                  activeFormat={codeExportFormat}
                  onChangeFormat={setCodeExportFormat}
                  targetFramework={targetFramework}
                  uiFramework={uiFramework}
                  tailwindVersion={tailwindVersion}
                  bootstrapVersion={bootstrapVersion}
                  isPrettier={isJsxPrettier}
                  onTogglePrettier={() => setIsJsxPrettier((p) => !p)}
                  copied={copied}
                  onCopy={handleCopyCode}
                  onDownloadFormat={handleExportFormat}
                  isExportingPdf={isExportingPdf}
                />
              ) : responsivePreview ? (
                <ResponsivePreview
                  nodes={nodes}
                  selectedId={selectedId}
                  selectedIds={selectedIds}
                  onSelectViewportForEditing={(nextViewport) => {
                    changeViewport(nextViewport);
                    setPreviewMode(false);
                  }}
                  onExitResponsivePreview={() => setResponsivePreview(false)}
                  onSelectNode={handleSelectNode}
                  onMoveNode={handleMoveNode}
                  onDropNewComponent={handleDropNewComponent}
                  onDropCardPreset={handleDropCardPreset}
                  onDropNewIcon={handleDropNewIcon}
                  onDropSavedComponent={handleDropSavedComponent}
                  onDropLibraryComponent={handleDropSavedComponent}
                  onDropAsset={handleDropAsset}
                />
              ) : previewMode && previewRuntimeMode === 'html-preview' ? (
                <div
                  data-canvas-artboard="true"
                  style={{ width: canvasWidth, minWidth: canvasWidth, zoom }}
                  className="mx-auto h-full bg-white shadow-lg rounded-2xl ring-1 ring-slate-200 overflow-hidden"
                >
                  <iframe
                    title={`HTML preview · ${uiFramework}`}
                    data-testid="page-preview-iframe"
                    srcDoc={plainHtmlPreviewDoc}
                    className="w-full h-full min-h-[540px] border-0 bg-white"
                    sandbox={hasCode(nodes) ? '' : 'allow-scripts'}
                  />
                </div>
              ) : (
                <div
                  ref={canvasViewportRef}
                  data-testid="canvas-viewport"
                  data-canvas-artboard="true"
                  style={{ width: canvasWidth, minWidth: canvasWidth, zoom, containerType: 'inline-size', containerName: 'studio-canvas' }}
                  data-framework={site ? 'zip' : uiFramework}
                  data-viewport={viewport}
                  data-zoom={Math.round(zoom * 100)}
                  className="relative mx-auto min-h-full flex flex-col bg-white shadow-lg rounded-xl ring-1 ring-slate-200 overflow-hidden"
                >
                  {site ? <SiteCanvasFrame canvas={site} /> : <CanvasNode
                    id="root"
                    nodes={nodes}
                    selectedId={selectedId}
                    selectedIds={selectedIds}
                    previewMode={previewMode}
                    showGuides={showGuides}
                    highlightedNodeId={highlightedNodeId}
                    matchingSearchIds={matchingSearchIds}
                    themeVars={themeVars}
                    onSelect={handleSelectNode}
                    onMoveNode={handleMoveNode}
                    onDropNewComponent={handleDropNewComponent}
                    onDropCardPreset={handleDropCardPreset}
                    onDropNewIcon={handleDropNewIcon}
                    onDropSavedComponent={handleDropSavedComponent}
                    onDropLibraryComponent={handleDropSavedComponent}
                    onDropAsset={handleDropAsset}
                    canvasViewportRef={canvasViewportRef}
                    zoom={zoom}
                    onSmartGuidesChange={setActiveSmartGuides}
                    onResizeNode={handleResizeNode}
                    onCommitInlineEdit={handleCommitInlineEdit}
                    onEditCode={openCodeWorkspace}
                  />}
                  {!site && !previewMode && (
                    <SmartGuidesOverlay state={activeSmartGuides} />
                  )}
                </div>
              )}
            </div>
          </div>

          {sourceVisible && (
            <PageSourcePanel
              {...source.panel}
              onScripts={() => {
                source.flush();
                openCodeWorkspace();
                setPageScriptsOnly(true);
              }}
              onExport={() => {
                source.flush();
                setShowCode(true);
              }}
            />
          )}
          </div>
          {!showCode && !responsivePreview && !previewMode && (
            <CanvasStatusBar
              canvasRef={canvasViewportRef}
              onSelectOverflow={handleSelectLayerSearchResult}
              onActualSize={() => setZoom(1)}
              width={canvasWidth}
              onChangeWidth={(width) => {
                setCustomCanvasWidth(width);
                setViewport(width >= 1024 ? 'desktop' : width >= 768 ? 'tablet' : 'mobile');
              }}
              onFit={fitCanvas}
              nodeCount={Math.max(0, Object.keys(site?.nodes ?? nodes).length - 1)}
              selectionName={site?.selected.name || selectedNode?.name || 'Page'}
              selectionCount={site ? 1 : selectedIds.length}
              canEdit={site ? site.id !== 'root' && !site.locked : selectedId !== 'root' && !isNodeLockedInTree(nodes, selectedId)}
              onDuplicate={site?.duplicate ?? handleDuplicateSelectedNode}
              onDelete={site?.remove ?? (selectedIds.length > 1 ? handleBulkDeleteNodes : handleDeleteSelectedNode)}
              onGroup={() => handleGroupNodesIntoContainer(selectedIds)}
            />
          )}

          {compactWorkspace && !showCode && !responsivePreview && !previewMode && !codeWorkspaceOpen && (
            <CompactCanvasTools
              showTemplates={!site}
              nodes={site?.nodes ?? nodes}
              selectedId={site?.id ?? (selectedIds.length === 1 && !isNodeLockedInTree(nodes, selectedId) ? selectedId : 'root')}
              onMove={site?.move ?? handleMoveNode}
              onBrowse={(tab) => { if (!site) setLeftTab(tab); setLeftSidebarCollapsed(false); }}
              onInspect={() => setRightSidebarCollapsed(false)}
            />
          )}

          <KeyboardShortcutsModal
            open={showShortcutsModal}
            onClose={() => setShowShortcutsModal(false)}
          />
          <FigmaModal
            open={figmaModalOpen}
            initialTab={figmaModalTab}
            nodes={nodes}
            themeVars={themeVars}
            seoMeta={seoMetadata}
            svgCode={generatedSvg}
            onClose={() => setFigmaModalOpen(false)}
            onApplyFigmaImport={handleApplyFigmaImport}
          />
          {workspace.visible && (
            <Suspense fallback={<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-white">Otwieranie plików…</div>}>
              <SiteWorkspace workspace={workspace} onOpenCanvas={() => {
                setPreviewMode(false);
                setShowCode(false);
                setResponsivePreview(false);
                setCommandPaletteOpen(false);
                if (compactWorkspace) dismissDrawer();
                else { setLeftSidebarCollapsed(false); setRightSidebarCollapsed(false); }
              }} />
            </Suspense>
          )}
          {webpageImportOpen && (
            <WebpageImportModal
              onImportSite={archive => {
                if (workspace.replace(archive, true)) setWebpageImportOpen(false);
              }}
              onClose={() => setWebpageImportOpen(false)}
              onApplyImportedBlueprint={handleApplyImportedWebpage}
              onImportFile={page => {
                resetSource();
                commitNodes(bindSourceNodes(nodes, page));
                setSelectedIds(['root']);
                openSource();
              }}
            />
          )}
          {newProjectOpen && (
            <NewProjectDialog
              defaults={{ uiFramework, targetFramework, tailwindVersion, bootstrapVersion }}
              error={projectError}
              draftName={draftName}
              hasCodeDraft={source.hasDraft || hasScriptDraft}
              onCreate={handleCreateProject}
              onClose={() => {
                setNewProjectOpen(false);
                setProjectError(null);
              }}
            />
          )}
          {projectsModalOpen && (
            <ProjectLibraryModal
              onNewProject={openNewProject}
              onClose={() => {
                setProjectsModalOpen(false);
                setProjectError(null);
              }}
              projects={savedProjects}
              activeProject={activeProject}
              errorMessage={projectError}
              onError={setProjectError}
              defaultProjectName={seoMetadata.title || 'Nowy projekt'}
              onSaveProject={handleSaveProject}
              onOpenProject={handleOpenProject}
              onRenameProject={handleRenameProject}
              onDeleteProject={handleDeleteProject}
              onDownloadProjectFile={handleDownloadProjectFile}
              onImportProjectFile={handleImportProjectFile}
            />
          )}
          <CommandPaletteModal
            open={commandPaletteOpen}
            onClose={() => setCommandPaletteOpen(false)}
            nodes={nodes}
            styleClipboard={styleClipboard}
            onExecuteCommand={handleExecuteCommand}
          />
        </main>

        {!rightSidebarCollapsed && (
          <div className={compactWorkspace ? 'fixed inset-y-0 right-0 z-40 flex w-[360px] max-w-[calc(100vw-48px)] shadow-2xl [&>aside]:w-full' : 'contents'}>
          <InspectorPanel
            site={site}
            responsiveViewport={viewport}
            onChangeResponsiveViewport={changeViewport}
            selectedId={site?.id ?? selectedId}
            selectedIds={site ? [site.id] : selectedIds}
            selectedNode={site?.selected ?? selectedNode}
            nodes={site?.nodes ?? nodes}
            onUpdateNode={site?.update ?? handleUpdateSelectedNode}
            onBulkUpdateClassName={handleBulkUpdateClassName}
            onAppendBulkClasses={handleAppendBulkClasses}
            onClearMultiSelect={handleClearMultiSelect}
            onBulkDeleteNodes={handleBulkDeleteNodes}
            onReplaceNodes={handleReplaceNodes}
            onUpdateNodeClassById={handleUpdateNodeClassById}
            onSelectNode={(id) => handleSelectNode(id, false)}
            onAddGridNode={() => handleAddNode('Grid')}
            onDuplicateNode={handleDuplicateSelectedNode}
            onDeleteNode={handleDeleteSelectedNode}
            onSaveAsComponent={() => handleSaveSelectedComponent()}
            showShortcutsModal={showShortcutsModal}
            onToggleShortcutsModal={() =>
              setShowShortcutsModal((prev) => !prev)
            }
            themeVars={themeVars}
            onAddThemeVar={handleAddThemeVar}
            onUpdateThemeVar={handleUpdateThemeVar}
            onDeleteThemeVar={handleDeleteThemeVar}
            onReplaceThemeVars={handleReplaceThemeVars}
            onSetNodeThemeOverride={handleSetNodeThemeOverride}
            onClearNodeThemeOverrides={handleClearNodeThemeOverrides}
            onFixDesignLintIssue={handleFixDesignLintIssue}
            onFixAllDesignLint={handleFixAllDesignLint}
            onCollapse={() => setRightSidebarCollapsed(true)}
            seoMetadata={seoMetadata}
            onChangeSeo={handleChangeSeo}
            onAddNodeComment={handleAddNodeComment}
            onDeleteNodeComment={handleDeleteNodeComment}
            tailwindVersion={tailwindVersion}
            onChangeTailwindVersion={setTailwindVersion}
            bootstrapVersion={bootstrapVersion}
            onChangeBootstrapVersion={setBootstrapVersion}
            sharedThemeCss={sharedThemeCss}
            onChangeSharedThemeCss={setSharedThemeCss}
            onUpdateNodeCustomCss={handleUpdateNodeCustomCss}
            onUpdateNodeMaterialMeta={handleUpdateNodeMaterialMeta}
            onSetNodeHtmlAttr={handleSetNodeHtmlAttr}
            onRemoveNodeHtmlAttr={handleRemoveNodeHtmlAttr}
            targetFramework={targetFramework}
            globalAnimationsEnabled={globalAnimationsEnabled}
            onToggleGlobalAnimations={() =>
              setGlobalAnimationsEnabled((prev) => !prev)
            }
            styleClipboard={styleClipboard}
            onCopyStyle={handleCopySelectedStyle}
            onPasteStyle={handlePasteStyleToSelected}
            uiFramework={uiFramework}
          />
          </div>
        )}
      </div>
      <AutoSaveToast
        visible={autoSaveToast.visible}
        savedAt={autoSaveToast.savedAt}
        onDismiss={dismissAutoSaveToast}
      />
    </DndProvider>
  );
}
