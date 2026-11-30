import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard } from 'lucide-react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { CanvasBreadcrumb } from './components/CanvasBreadcrumb';
import { CanvasNode } from './components/CanvasNode';
import { CanvasRulers } from './components/CanvasRulers';
import { CodeExportView } from './components/CodeExportView';
import { EditorToolbar } from './components/EditorToolbar';
import { InspectorPanel } from './components/InspectorPanel';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { LeftSidebar } from './components/LeftSidebar';
import { MuiReactPagePreview } from './components/MaterialNodeRenderer';
import { ProjectLibraryModal } from './components/ProjectLibraryModal';
import { ResponsivePreview } from './components/ResponsivePreview';
import { SmartGuidesOverlay } from './components/SmartGuidesOverlay';
import { WebpageImportModal } from './components/WebpageImportModal';
import {
  ASSETS_STORAGE_KEY,
  COMPONENT_HISTORY_STORAGE_KEY,
  DEFAULT_SEO_METADATA,
  DEFAULT_THEME_VARS,
  INITIAL_NODES,
  LEFT_SIDEBAR_COLLAPSED_STORAGE_KEY,
  RECENT_SEARCHES_STORAGE_KEY,
  RIGHT_SIDEBAR_COLLAPSED_STORAGE_KEY,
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
  ViewportMode,
} from './types/editor';
import {
  DEFAULT_ZOOM,
  addCardPresetToTree,
  addIconNodeToTree,
  addNodeToTree,
  appendBulkCustomClassesToNodes,
  applyBulkClassUpdaterToNodes,
  applyNodeVariantInTree,
  buildThemeCssRules,
  createComponentHistoryEntry,
  createSavedComponentEntry,
  deleteNodeFromTree,
  deleteNodesFromTree,
  duplicateNodeInTree,
  generateId,
  generateReactJSX,
  getParentNodeId,
  getZoomScaleClass,
  groupNodesIntoContainer,
  insertAssetAtTarget,
  insertAssetIntoTree,
  insertBlueprintAtTarget,
  insertCardPresetAtTarget,
  insertIconNodeAtTarget,
  insertNewNodeAtTarget,
  insertPageTemplateIntoTree,
  insertSavedComponentIntoTree,
  moveNodeRelativeToTarget,
  normalizeRecentSearchesStorage,
  prependComponentHistory,
  recordRecentComponentSearch,
  refreshAddedComponentHistoryEntry,
  reinsertComponentFromHistory,
  removeRecentComponentSearch,
  serializeNodesToJson,
  stepZoom,
  toggleMultiSelection,
  toggleNodeVisibilityInTree,
  updateNodeInTree,
  type DropPosition,
} from './utils/editorLogic';
import {
  AUTO_SAVE_INTERVAL_MS,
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
  generateHtmlExport,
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
  MATERIAL_ENABLE_MD2_STORAGE_KEY,
  MATERIAL_ENABLE_MD3_STORAGE_KEY,
  buildConditionalPlainHtmlDocument,
  updateNodeMaterialMetaInTree,
} from './utils/materialSupport';
import type { WebpageImportResult } from './utils/webpageImporter';
import {
  buildProjectFileName,
  deleteSavedProject,
  loadActiveProjectId,
  loadSavedProjectsFromStorage,
  loadSavedTargetFramework,
  loadSavedThemeMode,
  parseImportedProjectJson,
  persistActiveProjectId,
  persistSavedProjectsToStorage,
  persistTargetFramework,
  persistThemeMode,
  renameSavedProject,
  serializeProjectToFileContent,
  upsertSavedProject,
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

function loadInitialHistory(): HistoryState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as NodesMap;
      if (parsed && parsed.root) {
        return { past: [], present: parsed, future: [] };
      }
    }
  } catch {
    // Ignore localStorage parse/access errors
  }
  return { past: [], present: INITIAL_NODES, future: [] };
}

function loadInitialThemeVars(): ThemeVariable[] {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as ThemeVariable[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore localStorage parse/access errors
  }
  return DEFAULT_THEME_VARS;
}

function loadInitialSeoMetadata(): SeoMetadata {
  try {
    const saved = localStorage.getItem(SEO_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<SeoMetadata>;
      if (parsed && typeof parsed === 'object') {
        return {
          title: typeof parsed.title === 'string' ? parsed.title : '',
          description:
            typeof parsed.description === 'string' ? parsed.description : '',
          canonicalUrl:
            typeof parsed.canonicalUrl === 'string' ? parsed.canonicalUrl : '',
        };
      }
    }
  } catch {
    // Ignore localStorage parse/access errors
  }
  return DEFAULT_SEO_METADATA;
}

function loadInitialComponentHistory(): ComponentHistoryEntry[] {
  try {
    const saved = localStorage.getItem(COMPONENT_HISTORY_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as ComponentHistoryEntry[];
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item) =>
            item &&
            typeof item.historyId === 'string' &&
            item.snapshot &&
            typeof item.snapshot === 'object'
        );
      }
    }
  } catch {
    // Ignore localStorage parse/access errors
  }
  return [];
}

function loadInitialRecentSearches(): RecentComponentSearch[] {
  try {
    const saved = localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
    if (saved) {
      return normalizeRecentSearchesStorage(JSON.parse(saved), 5);
    }
  } catch {
    // Ignore localStorage parse/access errors
  }
  return [];
}

function loadInitialBooleanFlag(key: string, fallback = false): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // Ignore localStorage access errors
  }
  return fallback;
}

function loadInitialSavedComponents(): SavedComponentEntry[] {
  try {
    const saved = localStorage.getItem(SAVED_COMPONENTS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as SavedComponentEntry[];
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item) =>
            item &&
            typeof item.id === 'string' &&
            typeof item.name === 'string' &&
            item.snapshot &&
            typeof item.snapshot === 'object'
        );
      }
    }
  } catch {
    // Ignore localStorage parse/access errors
  }
  return [];
}

function loadInitialAssets(): ImportedAsset[] {
  try {
    const saved = localStorage.getItem(ASSETS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as ImportedAsset[];
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item) =>
            item &&
            typeof item.id === 'string' &&
            typeof item.name === 'string' &&
            typeof item.dataUrl === 'string'
        );
      }
    }
  } catch {
    // Ignore localStorage parse/access errors
  }
  return [];
}

function loadInitialShortcutsModal(): boolean {
  try {
    return localStorage.getItem(SHORTCUTS_MODAL_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function App() {
  const [history, setHistory] = useState<HistoryState>(loadInitialHistory);
  const nodes = history.present;
  const [themeVars, setThemeVars] = useState<ThemeVariable[]>(loadInitialThemeVars);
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
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [zoom, setZoom] = useState<number>(DEFAULT_ZOOM);
  const [showGuides, setShowGuides] = useState<boolean>(false);
  const [showRulers, setShowRulers] = useState<boolean>(() =>
    loadInitialBooleanFlag(RULERS_VISIBLE_STORAGE_KEY, false)
  );
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useState<boolean>(() =>
    loadInitialBooleanFlag(LEFT_SIDEBAR_COLLAPSED_STORAGE_KEY, false)
  );
  const [rightSidebarCollapsed, setRightSidebarCollapsed] = useState<boolean>(() =>
    loadInitialBooleanFlag(RIGHT_SIDEBAR_COLLAPSED_STORAGE_KEY, false)
  );
  const [previewMode, setPreviewMode] = useState<boolean>(false);
  const [previewRuntimeMode, setPreviewRuntimeMode] = useState<
    'canvas' | 'html-preview' | 'mui-react-preview'
  >('canvas');
  const [responsivePreview, setResponsivePreview] = useState<boolean>(false);
  const [showCode, setShowCode] = useState<boolean>(false);
  const [targetFramework, setTargetFramework] = useState<TargetFramework>(
    loadSavedTargetFramework
  );
  const [codeExportFormat, setCodeExportFormat] = useState<CodePreviewFormat>(
    () => (loadSavedTargetFramework() === 'html5' ? 'html' : 'react')
  );
  const [activeSmartGuides, setActiveSmartGuides] =
    useState<ActiveSmartGuidesState | null>(null);
  const [isJsxPrettier, setIsJsxPrettier] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [layerSearchQuery, setLayerSearchQuery] = useState<string>('');
  const [highlightedNodeId, setHighlightedNodeId] = useState<string | null>(
    null
  );
  const [webpageImportOpen, setWebpageImportOpen] = useState<boolean>(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>(loadSavedThemeMode);
  const [globalAnimationsEnabled, setGlobalAnimationsEnabled] = useState<boolean>(
    () => {
      try {
        return parseStoredGlobalAnimationsFlag(
          localStorage.getItem(GLOBAL_ANIMATIONS_STORAGE_KEY)
        );
      } catch {
        return true;
      }
    }
  );
  const [savedProjects, setSavedProjects] = useState<SavedProjectRecord[]>(
    loadSavedProjectsFromStorage
  );
  const [activeProjectId, setActiveProjectId] = useState<string | null>(
    loadActiveProjectId
  );
  const [projectsModalOpen, setProjectsModalOpen] = useState<boolean>(false);
  const [projectSavedFlash, setProjectSavedFlash] = useState<boolean>(false);
  const [tailwindVersion, setTailwindVersion] = useState<TailwindVersion>(() => {
    try {
      const saved = localStorage.getItem(TAILWIND_VERSION_STORAGE_KEY);
      if (saved === 'v3' || saved === 'v4') return saved;
    } catch {
      // Ignore
    }
    return 'v4';
  });
  const [bootstrapVersion, setBootstrapVersion] = useState<BootstrapVersion>(() => {
    try {
      const saved = localStorage.getItem(BOOTSTRAP_VERSION_STORAGE_KEY);
      if (saved === '4.6.2' || saved === '5.2.3') return saved;
    } catch {
      // Ignore
    }
    return '5.2.3';
  });
  const [enableMd2, setEnableMd2] = useState<boolean>(() =>
    loadInitialBooleanFlag(MATERIAL_ENABLE_MD2_STORAGE_KEY, false)
  );
  const [enableMd3, setEnableMd3] = useState<boolean>(() =>
    loadInitialBooleanFlag(MATERIAL_ENABLE_MD3_STORAGE_KEY, false)
  );
  const [sharedThemeCss, setSharedThemeCss] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(THEME_SHARED_CSS_STORAGE_KEY);
      if (saved !== null) return saved;
    } catch {
      // Ignore
    }
    return DEFAULT_SHARED_THEME_CSS;
  });
  const highlightTimerRef = useRef<number | null>(null);
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(
    loadInitialShortcutsModal
  );
  const canvasScrollRef = useRef<HTMLDivElement | null>(null);
  const canvasViewportRef = useRef<HTMLDivElement | null>(null);
  const nodesRef = useRef<NodesMap>(nodes);
  nodesRef.current = nodes;

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const controller = createAutoSaveController({
      getNodes: () => nodesRef.current,
      storage: typeof window !== 'undefined' ? window.localStorage : null,
      storageKey: STORAGE_KEY,
      intervalMs: AUTO_SAVE_INTERVAL_MS,
    });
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
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(themeVars));
    } catch {
      // Ignore storage quota errors
    }
  }, [themeVars]);

  useEffect(() => {
    try {
      localStorage.setItem(SEO_STORAGE_KEY, JSON.stringify(seoMetadata));
    } catch {
      // Ignore storage quota errors
    }
  }, [seoMetadata]);

  useEffect(() => {
    try {
      localStorage.setItem(
        COMPONENT_HISTORY_STORAGE_KEY,
        JSON.stringify(componentHistory)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [componentHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(
        RECENT_SEARCHES_STORAGE_KEY,
        JSON.stringify(recentSearches)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [recentSearches]);

  useEffect(() => {
    try {
      localStorage.setItem(
        SAVED_COMPONENTS_STORAGE_KEY,
        JSON.stringify(savedComponents)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [savedComponents]);

  useEffect(() => {
    try {
      localStorage.setItem(ASSETS_STORAGE_KEY, JSON.stringify(assets));
    } catch {
      setAssetStorageError(
        'Przekroczono limit pamięci localStorage. Usuń starsze zasoby przed dodaniem kolejnych.'
      );
    }
  }, [assets]);

  useEffect(() => {
    try {
      localStorage.setItem(
        SHORTCUTS_MODAL_STORAGE_KEY,
        String(showShortcutsModal)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [showShortcutsModal]);

  useEffect(() => {
    try {
      localStorage.setItem(
        LEFT_SIDEBAR_COLLAPSED_STORAGE_KEY,
        String(leftSidebarCollapsed)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [leftSidebarCollapsed]);

  useEffect(() => {
    try {
      localStorage.setItem(
        RIGHT_SIDEBAR_COLLAPSED_STORAGE_KEY,
        String(rightSidebarCollapsed)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [rightSidebarCollapsed]);

  useEffect(() => {
    try {
      localStorage.setItem(RULERS_VISIBLE_STORAGE_KEY, String(showRulers));
    } catch {
      // Ignore storage quota errors
    }
  }, [showRulers]);

  useEffect(() => {
    try {
      localStorage.setItem(TAILWIND_VERSION_STORAGE_KEY, tailwindVersion);
    } catch {
      // Ignore
    }
  }, [tailwindVersion]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOTSTRAP_VERSION_STORAGE_KEY, bootstrapVersion);
    } catch {
      // Ignore
    }
  }, [bootstrapVersion]);

  useEffect(() => {
    try {
      localStorage.setItem(MATERIAL_ENABLE_MD2_STORAGE_KEY, String(enableMd2));
    } catch {
      // Ignore
    }
  }, [enableMd2]);

  useEffect(() => {
    try {
      localStorage.setItem(MATERIAL_ENABLE_MD3_STORAGE_KEY, String(enableMd3));
    } catch {
      // Ignore
    }
  }, [enableMd3]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_SHARED_CSS_STORAGE_KEY, sharedThemeCss);
    } catch {
      // Ignore
    }
  }, [sharedThemeCss]);

  useEffect(() => {
    persistThemeMode(themeMode);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', themeMode === 'dark');
    }
  }, [themeMode]);

  useEffect(() => {
    persistSavedProjectsToStorage(savedProjects);
  }, [savedProjects]);

  useEffect(() => {
    persistActiveProjectId(activeProjectId);
  }, [activeProjectId]);

  useEffect(() => {
    persistTargetFramework(targetFramework);
  }, [targetFramework]);

  const commitNodes = useCallback(
    (updater: NodesMap | ((curr: NodesMap) => NodesMap)) => {
      setHistory((curr) => {
        const nextPresent =
          typeof updater === 'function' ? updater(curr.present) : updater;
        if (nextPresent === curr.present) return curr;
        const nextPast = [...curr.past, curr.present].slice(-40);
        return {
          past: nextPast,
          present: nextPresent,
          future: [],
        };
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((curr) => {
      if (curr.past.length === 0) return curr;
      const previous = curr.past[curr.past.length - 1];
      return {
        past: curr.past.slice(0, -1),
        present: previous,
        future: [curr.present, ...curr.future],
      };
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((curr) => {
      if (curr.future.length === 0) return curr;
      const next = curr.future[0];
      return {
        past: [...curr.past, curr.present],
        present: next,
        future: curr.future.slice(1),
      };
    });
  }, []);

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

  const handleInsertExternalBlueprint = useCallback(
    (blueprint: NodeBlueprint, _label: string) => {
      const result = insertPageTemplateIntoTree(nodes, selectedId, blueprint);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, selectedId, commitNodes, recordComponentHistory]
  );

  const handleApplyImportedWebpage = useCallback(
    (result: WebpageImportResult, mode: 'append' | 'replace') => {
      const baseNodes =
        mode === 'replace'
          ? {
              root: {
                ...nodes.root,
                children: [],
              },
            }
          : nodes;
      const inserted = insertPageTemplateIntoTree(
        baseNodes,
        mode === 'replace' ? 'root' : selectedId,
        result.blueprint
      );
      if (!inserted.createdId) return;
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
      setRecentSearches((prev) => {
        const next = recordRecentComponentSearch(prev, entry);
        try {
          localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    []
  );

  const handleRemoveRecentSearch = useCallback(
    (type: RecentComponentSearch['type'], query: string) => {
      setRecentSearches((prev) => {
        const next = removeRecentComponentSearch(prev, type, query);
        try {
          localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    []
  );

  const handleClearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, '[]');
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const handleAddNode = useCallback(
    (type: NodeType) => {
      const result = addNodeToTree(nodes, selectedId, type);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, selectedId, commitNodes, recordComponentHistory]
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
  }, [nodes, selectedId, commitNodes, recordComponentHistory]);

  const handleInsertPageTemplate = useCallback(
    (blueprint: TemplateBlueprintNode) => {
      const result = insertPageTemplateIntoTree(nodes, selectedId, blueprint);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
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

  const handleChangeSelectedVariant = useCallback(
    (variantId: string) => {
      const nextNodes = applyNodeVariantInTree(nodes, selectedId, variantId);
      commitNodes(nextNodes);
      setComponentHistory((curr) =>
        refreshAddedComponentHistoryEntry(curr, nextNodes, selectedId)
      );
    },
    [nodes, selectedId, commitNodes]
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
      if (
        isNodeLockedInTree(nodes, dragId) ||
        isNodeLockedInTree(nodes, targetId)
      ) {
        return;
      }
      commitNodes((prev) =>
        moveNodeRelativeToTarget(prev, dragId, targetId, position)
      );
      setSelectedIds([dragId]);
    },
    [nodes, commitNodes]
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
    [nodes, commitNodes, recordComponentHistory]
  );

  const handleDropCardPreset = useCallback(
    (targetId: string, position: DropPosition) => {
      const result = insertCardPresetAtTarget(nodes, targetId, position);
      if (!result.createdId) return;
      commitNodes(result.nodes);
      setSelectedIds([result.createdId]);
      recordComponentHistory(result.nodes, result.createdId, 'added');
    },
    [nodes, commitNodes, recordComponentHistory]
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
      if (isNodeLockedInTree(nodes, nodeId)) return;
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
          return {
            past: [...curr.past, baseBeforeResize].slice(-40),
            present: nextPresent,
            future: [],
          };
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isEditableInput =
        (tag === 'INPUT' && !(target as HTMLInputElement).readOnly) ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT';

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
    handleDuplicateSelectedNode,
    handleDeleteSelectedNode,
    handleBulkDeleteNodes,
    handleClearMultiSelect,
    nodes,
    selectedId,
    selectedIds,
    previewMode,
    showCode,
    showShortcutsModal,
  ]);

  const handleResetCanvas = useCallback(() => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 3000);
      return;
    }
    commitNodes(INITIAL_NODES);
    setSelectedIds(['root']);
    setMultiSelectMode(false);
    setConfirmReset(false);
  }, [confirmReset, commitNodes]);

  const generatedCode = useMemo(
    () =>
      generateReactJSX(
        nodes,
        seoMetadata,
        isJsxPrettier ? 'pretty' : 'minified'
      ),
    [nodes, seoMetadata, isJsxPrettier]
  );
  const generatedHtml = useMemo(
    () =>
      generateHtmlExport(nodes, themeVars, seoMetadata, {
        sharedThemeCss,
        bootstrapVersion,
        semanticHtml5: targetFramework === 'html5',
      }),
    [nodes, themeVars, seoMetadata, sharedThemeCss, bootstrapVersion, targetFramework]
  );
  const generatedSvg = useMemo(
    () => generateStaticSvgExport(nodes, themeVars, seoMetadata),
    [nodes, themeVars, seoMetadata]
  );
  const themeCssRules = useMemo(
    () => buildThemeCssRules(themeVars, nodes),
    [themeVars, nodes]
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
    () =>
      buildConditionalPlainHtmlDocument({
        nodes,
        themeVars,
        sharedThemeCss,
        seo: seoMetadata,
        bootstrapVersion,
      }),
    [nodes, themeVars, sharedThemeCss, seoMetadata, bootstrapVersion]
  );

  const handleCopyCode = useCallback(
    (content?: string) => {
      const payload = typeof content === 'string' ? content : generatedCode;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(payload).catch(() => {});
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    },
    [generatedCode]
  );

  const handleCopyTreeJson = useCallback(() => {
    const jsonPayload = serializeNodesToJson(nodes);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(jsonPayload).catch(() => {});
    }
    setCopiedJson(true);
    window.setTimeout(() => setCopiedJson(false), 2000);
  }, [nodes]);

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
        downloadTextFile(
          generatedHtml,
          buildExportFileName(seoMetadata.title, 'html'),
          'text/html;charset=utf-8'
        );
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
      }
    },
    [generatedHtml, generatedCode, seoMetadata, nodes, themeVars, handleExportPdf]
  );

  const activeProject = useMemo(
    () => savedProjects.find((p) => p.id === activeProjectId) ?? null,
    [savedProjects, activeProjectId]
  );

  const handleToggleThemeMode = useCallback(() => {
    setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const flashProjectSaved = useCallback(() => {
    setProjectSavedFlash(true);
    window.setTimeout(() => setProjectSavedFlash(false), 1800);
  }, []);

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
      setSavedProjects((prev) => {
        const { projects, saved } = upsertSavedProject(prev, {
          id: asNew ? null : activeProjectId,
          name,
          description,
          nodes,
          themeVars,
          seoMeta: seoMetadata,
          sharedThemeCss,
          tailwindVersion,
          bootstrapVersion,
          enableMd2,
          enableMd3,
          targetFramework,
        });
        setActiveProjectId(saved.id);
        return projects;
      });
      flashProjectSaved();
    },
    [
      activeProjectId,
      nodes,
      themeVars,
      seoMetadata,
      sharedThemeCss,
      tailwindVersion,
      bootstrapVersion,
      enableMd2,
      enableMd3,
      targetFramework,
      flashProjectSaved,
    ]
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
    const clonedNodes = JSON.parse(JSON.stringify(project.nodes)) as NodesMap;
    setHistory({ past: [], present: clonedNodes, future: [] });
    setThemeVars(JSON.parse(JSON.stringify(project.themeVars)));
    setSeoMetadata(JSON.parse(JSON.stringify(project.seoMeta)));
    setSharedThemeCss(project.sharedThemeCss);
    setTailwindVersion(project.tailwindVersion);
    setBootstrapVersion(project.bootstrapVersion);
    setEnableMd2(project.enableMd2);
    setEnableMd3(project.enableMd3);
    const nextFw: TargetFramework =
      project.targetFramework === 'html5' ? 'html5' : 'react';
    setTargetFramework(nextFw);
    setCodeExportFormat(nextFw === 'html5' ? 'html' : 'react');
    setActiveProjectId(project.id);
    setSelectedIds(['root']);
    setMultiSelectMode(false);
    setShowCode(false);
    setResponsivePreview(false);
  }, []);

  const handleRenameProject = useCallback((projectId: string, nextName: string) => {
    setSavedProjects((prev) => renameSavedProject(prev, projectId, nextName));
  }, []);

  const handleDeleteProject = useCallback(
    (projectId: string) => {
      setSavedProjects((prev) => deleteSavedProject(prev, projectId));
      if (activeProjectId === projectId) {
        setActiveProjectId(null);
      }
    },
    [activeProjectId]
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
      if (!parsed) return false;
      setSavedProjects((prev) => {
        const withoutSame = prev.filter((item) => item.id !== parsed.id);
        return [parsed, ...withoutSame];
      });
      handleOpenProject(parsed);
      flashProjectSaved();
      return true;
    },
    [handleOpenProject, flashProjectSaved]
  );

  useEffect(() => {
    const onGlobalSaveKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        handleQuickSaveProject();
      }
    };
    window.addEventListener('keydown', onGlobalSaveKey);
    return () => window.removeEventListener('keydown', onGlobalSaveKey);
  }, [handleQuickSaveProject]);

  useEffect(() => {
    return subscribeToElectronMenuActions((action) => {
      switch (action) {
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
          setShowCode((prev) => !prev);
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
    handleQuickSaveProject,
    handleImportProjectFile,
    handleExportFormat,
    handleUndo,
    handleRedo,
    handleToggleThemeMode,
  ]);

  const selectedNode = nodes[selectedId];

  const viewportWidthClass =
    viewport === 'mobile'
      ? 'max-w-[375px]'
      : viewport === 'tablet'
        ? 'max-w-[768px]'
        : 'max-w-5xl';

  return (
    <DndProvider backend={HTML5Backend}>
      {themeCssRules && <style id="editor-theme-vars">{themeCssRules}</style>}
      {sharedThemeCss.trim() && (
        <style id="editor-shared-theme-css">{sharedThemeCss}</style>
      )}
      {elementCustomStyleCss && (
        <style id="editor-element-custom-css">{elementCustomStyleCss}</style>
      )}
      {arbitraryGridCssRules && (
        <style id="editor-arbitrary-grid-vars">{arbitraryGridCssRules}</style>
      )}
      {arbitrarySizeCssRules && (
        <style id="editor-arbitrary-size-vars">{arbitrarySizeCssRules}</style>
      )}
      <div className="flex h-screen w-full bg-slate-100 font-sans text-slate-900 overflow-hidden">
        {!leftSidebarCollapsed && (
          <LeftSidebar
            leftTab={leftTab}
            onChangeTab={setLeftTab}
            onAddNode={handleAddNode}
            onAddIconNode={handleAddIconNode}
            onAddCardPreset={handleAddCardPreset}
            onInsertPageTemplate={handleInsertPageTemplate}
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
            onSelectNode={handleSelectNode}
            onToggleNodeVisibility={handleToggleNodeVisibility}
            onToggleNodeLock={handleToggleNodeLock}
            onGroupNodesIntoContainer={handleGroupNodesIntoContainer}
            onDuplicateNodeById={handleDuplicateNodeById}
            onDeleteNodeById={handleDeleteNodeById}
          />
        )}

        <main className="relative flex-1 flex flex-col min-w-0 overflow-hidden">
          <EditorToolbar
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            confirmReset={confirmReset}
            onReset={handleResetCanvas}
            viewport={viewport}
            onChangeViewport={(mode) => {
              setViewport(mode);
              setResponsivePreview(false);
              setShowCode(false);
            }}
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
            onExportPdf={handleExportPdf}
            onExportFormat={handleExportFormat}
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
            nodes={nodes}
            layerSearchQuery={layerSearchQuery}
            onChangeLayerSearchQuery={setLayerSearchQuery}
            onSelectLayerSearchResult={handleSelectLayerSearchResult}
            onOpenWebpageImport={() => setWebpageImportOpen(true)}
            themeMode={themeMode}
            onToggleThemeMode={handleToggleThemeMode}
            activeProjectName={activeProject?.name ?? null}
            projectSavedFlash={projectSavedFlash}
            onOpenProjectsModal={() => setProjectsModalOpen(true)}
            onQuickSaveProject={handleQuickSaveProject}
            targetFramework={targetFramework}
            onChangeTargetFramework={handleChangeTargetFramework}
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
                  Plain HTML + BS {bootstrapVersion}
                </button>
                <button
                  type="button"
                  data-testid="preview-runtime-mui"
                  aria-pressed={previewRuntimeMode === 'mui-react-preview'}
                  onClick={() => setPreviewRuntimeMode('mui-react-preview')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                    previewRuntimeMode === 'mui-react-preview'
                      ? 'bg-white text-sky-700 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  MUI v9 React
                </button>
              </div>
            </div>
          )}

          {!previewMode && !showCode && !responsivePreview && (
            <CanvasBreadcrumb
              nodes={nodes}
              selectedId={selectedId}
              onSelectNode={(id) => handleSelectNode(id, false)}
            />
          )}

          <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden">
            {showRulers && !showCode && !responsivePreview && (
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
                showRulers && !showCode && !responsivePreview
                  ? 'pt-10 pl-10 pr-6 pb-6'
                  : 'p-6'
              }`}
              onClick={() => {
                if (!previewMode && !showCode && !responsivePreview) {
                  setSelectedIds(['root']);
                }
              }}
            >
              {showCode ? (
                <CodeExportView
                  reactCode={generatedCode}
                  htmlCode={generatedHtml}
                  svgCode={generatedSvg}
                  activeFormat={codeExportFormat}
                  onChangeFormat={setCodeExportFormat}
                  targetFramework={targetFramework}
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
                    setViewport(nextViewport);
                    setResponsivePreview(false);
                    setPreviewMode(false);
                  }}
                  onExitResponsivePreview={() => setResponsivePreview(false)}
                  onSelectNode={handleSelectNode}
                  onMoveNode={handleMoveNode}
                  onDropNewComponent={handleDropNewComponent}
                  onDropCardPreset={handleDropCardPreset}
                  onDropNewIcon={handleDropNewIcon}
                  onDropSavedComponent={handleDropSavedComponent}
                  onDropAsset={handleDropAsset}
                />
              ) : previewMode && previewRuntimeMode === 'html-preview' ? (
                <div
                  data-canvas-artboard="true"
                  className={`${viewportWidthClass} mx-auto h-full bg-white shadow-lg rounded-2xl border border-slate-200 overflow-hidden`}
                >
                  <iframe
                    title={`Plain HTML Preview (Bootstrap ${bootstrapVersion})`}
                    data-testid="bootstrap-page-preview-iframe"
                    srcDoc={plainHtmlPreviewDoc}
                    className="w-full h-full min-h-[540px] border-0 bg-white"
                    sandbox="allow-scripts"
                  />
                </div>
              ) : previewMode && previewRuntimeMode === 'mui-react-preview' ? (
                <div
                  data-canvas-artboard="true"
                  className={`${viewportWidthClass} mx-auto`}
                >
                  <MuiReactPagePreview nodes={nodes} themeVars={themeVars} />
                </div>
              ) : (
                <div
                  ref={canvasViewportRef}
                  data-testid="canvas-viewport"
                  data-canvas-artboard="true"
                  data-viewport={viewport}
                  data-zoom={Math.round(zoom * 100)}
                  className={`relative ${viewportWidthClass} ${getZoomScaleClass(
                    zoom
                  )} ${
                    zoom > 1 ? 'origin-top-left' : 'origin-top'
                  } mx-auto min-h-full flex flex-col bg-white shadow-lg rounded-2xl border border-slate-200 overflow-hidden transition-all duration-200`}
                >
                  <CanvasNode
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
                    onDropAsset={handleDropAsset}
                    canvasViewportRef={canvasViewportRef}
                    zoom={zoom}
                    onSmartGuidesChange={setActiveSmartGuides}
                    onResizeNode={handleResizeNode}
                  />
                  {!previewMode && (
                    <SmartGuidesOverlay state={activeSmartGuides} />
                  )}
                </div>
              )}
            </div>
          </div>

          {!showShortcutsModal && (
            <button
              type="button"
              aria-label="Keyboard Shortcuts"
              title="Keyboard Shortcuts (?)"
              onClick={(e) => {
                e.stopPropagation();
                setShowShortcutsModal(true);
              }}
              className="absolute bottom-3 right-4 z-20 inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white/95 hover:bg-white border border-slate-200 hover:border-blue-300 rounded-xl shadow-md text-xs font-semibold text-slate-700 hover:text-blue-700 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Keyboard className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="font-mono">?</span>
            </button>
          )}

          <KeyboardShortcutsModal
            open={showShortcutsModal}
            onClose={() => setShowShortcutsModal(false)}
          />
          <WebpageImportModal
            open={webpageImportOpen}
            onClose={() => setWebpageImportOpen(false)}
            onApplyImportedBlueprint={handleApplyImportedWebpage}
          />
          <ProjectLibraryModal
            isOpen={projectsModalOpen}
            onClose={() => setProjectsModalOpen(false)}
            projects={savedProjects}
            activeProjectId={activeProjectId}
            defaultProjectName={seoMetadata.title || 'Nowy projekt'}
            onSaveProject={handleSaveProject}
            onOpenProject={handleOpenProject}
            onRenameProject={handleRenameProject}
            onDeleteProject={handleDeleteProject}
            onDownloadProjectFile={handleDownloadProjectFile}
            onImportProjectFile={handleImportProjectFile}
          />
        </main>

        {!rightSidebarCollapsed && (
          <InspectorPanel
            selectedId={selectedId}
            selectedIds={selectedIds}
            selectedNode={selectedNode}
            nodes={nodes}
            onUpdateNode={handleUpdateSelectedNode}
            onBulkUpdateClassName={handleBulkUpdateClassName}
            onAppendBulkClasses={handleAppendBulkClasses}
            onClearMultiSelect={handleClearMultiSelect}
            onBulkDeleteNodes={handleBulkDeleteNodes}
            onChangeVariant={handleChangeSelectedVariant}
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
            enableMd2={enableMd2}
            onToggleEnableMd2={setEnableMd2}
            enableMd3={enableMd3}
            onToggleEnableMd3={setEnableMd3}
            sharedThemeCss={sharedThemeCss}
            onChangeSharedThemeCss={setSharedThemeCss}
            onUpdateNodeCustomCss={handleUpdateNodeCustomCss}
            onUpdateNodeMaterialMeta={handleUpdateNodeMaterialMeta}
            onSetNodeHtmlAttr={handleSetNodeHtmlAttr}
            onRemoveNodeHtmlAttr={handleRemoveNodeHtmlAttr}
            onInsertBlueprint={handleInsertExternalBlueprint}
            targetFramework={targetFramework}
            globalAnimationsEnabled={globalAnimationsEnabled}
            onToggleGlobalAnimations={() =>
              setGlobalAnimationsEnabled((prev) => {
                const next = !prev;
                try {
                  localStorage.setItem(
                    GLOBAL_ANIMATIONS_STORAGE_KEY,
                    String(next)
                  );
                } catch {
                  // Ignore storage errors
                }
                return next;
              })
            }
          />
        )}
      </div>
    </DndProvider>
  );
}
