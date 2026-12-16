import { useEffect, useRef, useState, type ButtonHTMLAttributes } from 'react';
import {
  BoxSelect, Check, ChevronDown, Code, Columns3, Command, Copy, Edit3, Eye,
  EyeOff, Figma, FileCode2, FileDown, FileImage, FilePlus2, FileText, FolderOpen, Globe,
  ListChecks, Monitor, Moon, MoreHorizontal, PanelLeftClose, PanelLeftOpen,
  PanelRightClose, PanelRightOpen, Redo2, RotateCcw, Ruler, Save, Search,
  Settings2, Smartphone, Sun, Tablet, Undo2, X, ZoomIn, ZoomOut,
  type LucideIcon,
} from 'lucide-react';
import type {
  BootstrapVersion, ExportFormat, NodesMap, TailwindVersion, TargetFramework,
  ThemeMode, UiGraphicFramework, ViewportMode,
} from '../types/editor';
import { UI_FRAMEWORK_PROFILES } from '../utils/uiFrameworkEngine';
import { ZOOM_LEVELS } from '../utils/editorLogic';
import { searchNodesByName } from '../utils/layerSearch';

interface EditorToolbarProps {
  site?: { page: string; zip: boolean; finish: (mode: 'apply' | 'download' | 'cancel') => void };
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  confirmReset: boolean;
  onReset: () => void;
  viewport: ViewportMode;
  onChangeViewport: (mode: ViewportMode) => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  showGuides: boolean;
  onToggleGuides: () => void;
  showRulers: boolean;
  onToggleRulers: () => void;
  leftSidebarCollapsed: boolean;
  onToggleLeftSidebar: () => void;
  rightSidebarCollapsed: boolean;
  onToggleRightSidebar: () => void;
  multiSelectMode: boolean;
  multiSelectCount: number;
  onToggleMultiSelect: () => void;
  copiedJson: boolean;
  onCopyTreeJson: () => void;
  isExportingPdf: boolean;
  onExportFormat: (format: ExportFormat) => void;
  onOpenFigmaModal: (tab?: 'export' | 'import') => void;
  previewMode: boolean;
  onTogglePreview: () => void;
  responsivePreview: boolean;
  onToggleResponsivePreview: () => void;
  showCode: boolean;
  onToggleShowCode: () => void;
  sourceVisible: boolean;
  onToggleSource: () => void;
  onOpenCodeWorkspace?: () => void;
  nodes: NodesMap;
  layerSearchQuery: string;
  onChangeLayerSearchQuery: (query: string) => void;
  onSelectLayerSearchResult: (nodeId: string) => void;
  onOpenWebpageImport: () => void;
  themeMode: ThemeMode;
  onToggleThemeMode: () => void;
  activeProjectName: string | null;
  projectSavedFlash: boolean;
  onNewProject: () => void;
  onOpenProjectsModal: () => void;
  onQuickSaveProject: () => void;
  targetFramework: TargetFramework;
  onChangeTargetFramework: (framework: TargetFramework) => void;
  uiFramework: UiGraphicFramework;
  tailwindVersion: TailwindVersion;
  bootstrapVersion: BootstrapVersion;
  onChangeUiFramework: (framework: UiGraphicFramework) => void;
  onOpenCommandPalette: () => void;
}

interface ToolButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  'data-testid'?: string;
}

function ToolButton({ icon: Icon, label, active, className = '', children, ...props }: ToolButtonProps) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active}
      className={`studio-tool ${active ? 'is-active' : ''} ${className}`} {...props}>
      <Icon size={15} aria-hidden="true" />
      {children}
    </button>
  );
}

const VIEWPORTS: { id: ViewportMode; icon: LucideIcon; label: string }[] = [
  { id: 'desktop', icon: Monitor, label: 'Desktop' },
  { id: 'tablet', icon: Tablet, label: 'Tablet (768px)' },
  { id: 'mobile', icon: Smartphone, label: 'Mobile (375px)' },
];

const EXPORTS: { id: ExportFormat; label: string; extension: string; icon: LucideIcon }[] = [
  { id: 'react', label: 'React', extension: '.jsx', icon: FileCode2 },
  { id: 'html', label: 'HTML5', extension: '.html', icon: FileText },
  { id: 'svg', label: 'SVG', extension: '.svg', icon: FileImage },
  { id: 'pdf', label: 'PDF', extension: '.pdf', icon: FileDown },
  { id: 'figma', label: 'Figma', extension: '.figma.json', icon: Figma },
];

type Popover = 'search' | 'export' | 'settings' | 'file' | null;

export function EditorToolbar(props: EditorToolbarProps) {
  const {
    canUndo, canRedo, onUndo, onRedo, confirmReset, onReset, viewport, onChangeViewport,
    zoom, onZoomIn, onZoomOut, onResetZoom, showGuides, onToggleGuides, showRulers,
    onToggleRulers, leftSidebarCollapsed, onToggleLeftSidebar, rightSidebarCollapsed,
    onToggleRightSidebar, multiSelectMode, multiSelectCount, onToggleMultiSelect,
    copiedJson, onCopyTreeJson, isExportingPdf, onExportFormat, onOpenFigmaModal,
    previewMode, onTogglePreview, responsivePreview, onToggleResponsivePreview,
    showCode, onToggleShowCode, onOpenCodeWorkspace, nodes, layerSearchQuery, onChangeLayerSearchQuery,
    onSelectLayerSearchResult, onOpenWebpageImport, themeMode, onToggleThemeMode,
    activeProjectName, projectSavedFlash, onOpenProjectsModal, onQuickSaveProject,
    targetFramework, onChangeTargetFramework, uiFramework, tailwindVersion,
    bootstrapVersion, onChangeUiFramework, onOpenCommandPalette,
  } = props;
  const [popover, setPopover] = useState<Popover>(null);
  const [activeResultIdx, setActiveResultIdx] = useState(0);
  const toolbarRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const searchMatches = searchNodesByName(nodes, layerSearchQuery);
  const editing = !previewMode && !showCode && !responsivePreview;

  const togglePopover = (next: Exclude<Popover, null>) => {
    triggerRef.current = document.activeElement as HTMLElement | null;
    setPopover((current) => current === next ? null : next);
  };

  useEffect(() => { setActiveResultIdx(0); }, [layerSearchQuery, popover]);

  useEffect(() => {
    if (!popover) return;
    if (popover === 'search') searchInputRef.current?.focus();
    else toolbarRef.current?.querySelector<HTMLElement>('[data-studio-popover] button, [data-studio-popover] select')?.focus();
  }, [popover]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (props.site) return;
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        triggerRef.current = document.activeElement as HTMLElement | null;
        setPopover((current) => current === 'search' ? null : 'search');
      } else if (event.key === 'Escape' && popover) {
        event.preventDefault();
        setPopover(null);
        triggerRef.current?.focus();
      }
    };
    const handlePointer = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('[data-studio-popover], [data-studio-trigger]')) setPopover(null);
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('pointerdown', handlePointer);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('pointerdown', handlePointer);
    };
  }, [popover, props.site]);

  const runAction = (action: () => void) => { setPopover(null); action(); };
  const enterEdit = () => {
    if (props.sourceVisible) props.onToggleSource();
    if (previewMode) onTogglePreview();
    else {
      if (showCode) onToggleShowCode();
      if (responsivePreview) onToggleResponsivePreview();
    }
  };
  const enterPreview = () => {
    if (!previewMode) onTogglePreview();
    else {
      if (showCode) onToggleShowCode();
      if (responsivePreview) onToggleResponsivePreview();
    }
  };

  return (
    <header ref={toolbarRef} className="studio-toolbar" aria-label="Narzędzia edytora">
      {props.site ? (
        <div className="studio-toolbar-primary flex-wrap">
          <div className="studio-project-copy"><span className="studio-eyebrow">{props.site.zip ? 'ZIP' : 'Pliki'} · Płótno</span>
            <strong title={props.site.page}>{props.site.page}</strong>
          </div>
          <div className="studio-primary-actions">
            <button type="button" className="studio-tool" onClick={() => props.site?.finish('cancel')}>Anuluj</button>
            <button type="button" data-testid="zip-canvas-apply" className="studio-tool is-active"
              onClick={() => props.site?.finish('apply')}>{props.site.zip ? 'Zastosuj w ZIP' : 'Zastosuj w pliku'}</button>
            <button type="button" className="studio-export-button" data-testid="zip-canvas-download"
              onClick={() => props.site?.finish('download')}><FileDown size={15} />Pobierz ZIP</button>
          </div>
        </div>
      ) : <div className="studio-toolbar-primary">
        <div className="studio-project-group">
          <button type="button" data-testid="projects-library-btn" className="studio-project-button"
            onClick={onOpenProjectsModal} title="Projekty — Zapisz lub otwórz" aria-label="Projekty (Zapisz lub otwórz)">
            <span className="studio-project-icon"><FolderOpen size={17} aria-hidden="true" /></span>
            <span className="studio-project-copy">
              <span className="studio-eyebrow">React UI Studio</span>
              <strong>{activeProjectName || 'Projekt bez nazwy'}</strong>
            </span>
          </button>
          <ToolButton icon={MoreHorizontal} label="Operacje projektu" data-studio-trigger
            aria-expanded={popover === 'file'} aria-controls="studio-file-menu" onClick={() => togglePopover('file')} />
          <ToolButton icon={projectSavedFlash ? Check : Save} label="Zapisz projekt (Ctrl+S)"
            data-testid="quick-save-project-btn" onClick={onQuickSaveProject}
            className={projectSavedFlash ? 'studio-saved' : ''}>
            <span className="studio-optional-label" aria-live="polite">{projectSavedFlash ? 'Zapisano' : 'Zapisz'}</span>
          </ToolButton>
        </div>

        <div className="studio-mode-switch" role="group" aria-label="Tryb pracy">
          <ToolButton icon={Edit3} label="Edycja" active={editing && !props.sourceVisible} onClick={enterEdit}><span>Edycja</span></ToolButton>
          <ToolButton icon={Eye} label="Podgląd" active={previewMode && !showCode && !responsivePreview} onClick={enterPreview}><span>Podgląd</span></ToolButton>
          <ToolButton icon={Code} label="Page source" data-testid="page-source-toggle" active={props.sourceVisible || showCode} onClick={props.onToggleSource}><span>Kod</span></ToolButton>
          <ToolButton icon={FileCode2} label="Code & scripts" onClick={onOpenCodeWorkspace}><span>Scripts</span></ToolButton>
        </div>

        <div className="studio-primary-actions">
          <ToolButton icon={Command} label="Paleta poleceń i szybkich akcji (Ctrl+Shift+P)"
            data-testid="open-command-palette-btn" onClick={onOpenCommandPalette}>
            <span className="studio-wide-label">Akcje</span>
          </ToolButton>
          <ToolButton icon={themeMode === 'dark' ? Sun : Moon} label={themeMode === 'dark' ? 'Przełącz na jasny motyw aplikacji' : 'Przełącz na ciemny motyw aplikacji'}
            data-testid="dark-mode-toggle-btn" onClick={onToggleThemeMode} active={themeMode === 'dark'} />
          <button type="button" className="studio-export-button" data-studio-trigger
            aria-expanded={popover === 'export'} aria-controls="studio-export-menu" aria-label="Eksportuj projekt"
            onClick={() => togglePopover('export')}>
            <FileDown size={15} aria-hidden="true" /><span>Eksport</span><ChevronDown size={13} aria-hidden="true" />
          </button>
        </div>
      </div>}

      <div className="studio-toolbar-secondary">
        <div className="studio-tool-group" role="group" aria-label="Edycja i historia">
          <ToolButton icon={leftSidebarCollapsed ? PanelLeftOpen : PanelLeftClose} label={leftSidebarCollapsed ? 'Pokaż panel lewy' : 'Ukryj panel lewy'}
            data-testid="toggle-left-sidebar-btn" aria-expanded={!leftSidebarCollapsed} onClick={onToggleLeftSidebar} />
          <span className="studio-toolbar-divider" />
          <ToolButton icon={Undo2} label="Cofnij (Ctrl+Z)" disabled={!canUndo} onClick={onUndo} />
          <ToolButton icon={Redo2} label="Ponów (Ctrl+Y)" disabled={!canRedo} onClick={onRedo} />
          <span className="studio-toolbar-divider" />
          {!props.site && <>
          <ToolButton icon={Search} label="Szukaj komponentu w warstwach (Ctrl+K)" data-testid="global-search-btn"
            data-studio-trigger aria-expanded={popover === 'search'} aria-controls="studio-layer-search"
            active={popover === 'search' || !!layerSearchQuery.trim()} onClick={() => togglePopover('search')} />
          <ToolButton icon={ListChecks} label="Tryb wielokrotnego zaznaczania" active={multiSelectMode}
            disabled={!editing} onClick={onToggleMultiSelect}>
            {multiSelectCount > 1 && <span className="studio-selection-count">{multiSelectCount}</span>}
          </ToolButton>
          </>}
        </div>

        <div className="studio-tool-group studio-canvas-tools">
          <div className="studio-segmented" role="group" aria-label="Rozmiar podglądu">
            {VIEWPORTS.map(({ id, icon, label }) => (
              <ToolButton key={id} icon={icon} label={label} active={!responsivePreview && !showCode && viewport === id}
                onClick={() => onChangeViewport(id)} />
            ))}
            {!props.site && <ToolButton icon={Columns3} label="Podgląd responsywny" data-testid="responsive-preview-btn"
              active={responsivePreview && !showCode} onClick={onToggleResponsivePreview} />}
          </div>
          <span className="studio-toolbar-divider" />
          <div className="studio-tool-group studio-zoom-tools" role="group" aria-label="Powiększenie płótna">
            <ToolButton icon={ZoomOut} label="Oddal płótno" disabled={showCode || responsivePreview || zoom <= ZOOM_LEVELS[0]} onClick={onZoomOut} />
            <button type="button" className="studio-tool studio-zoom" title="Resetuj powiększenie do 100%"
              aria-label="Resetuj powiększenie do 100%" disabled={showCode || responsivePreview} onClick={onResetZoom}>
              {Math.round(zoom * 100)}%
            </button>
            <ToolButton icon={ZoomIn} label="Powiększ płótno" disabled={showCode || responsivePreview || zoom >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1]} onClick={onZoomIn} />
          </div>
        </div>

        <div className="studio-tool-group">
          {!props.site && <ToolButton icon={Settings2} label="Ustawienia płótna i frameworka" data-studio-trigger data-testid="framework-settings"
            aria-expanded={popover === 'settings'} aria-controls="studio-settings" active={popover === 'settings'}
            onClick={() => togglePopover('settings')}><span className="studio-framework-name">{UI_FRAMEWORK_PROFILES[uiFramework].shortLabel}</span>
              <span className="studio-framework-initials">{UI_FRAMEWORK_PROFILES[uiFramework].badge}</span>
              <ChevronDown size={12} /></ToolButton>}
          <ToolButton icon={rightSidebarCollapsed ? PanelRightOpen : PanelRightClose}
            label={rightSidebarCollapsed ? 'Pokaż Inspektor' : 'Ukryj Inspektor'} data-testid="toggle-right-sidebar-btn"
            aria-expanded={!rightSidebarCollapsed} onClick={onToggleRightSidebar} />
        </div>
      </div>

      {popover === 'file' && (
        <div id="studio-file-menu" data-studio-popover className="studio-popover studio-file-popover" role="dialog" aria-label="Operacje projektu">
          <p className="studio-popover-heading">Projekt</p>
          <button type="button" className="studio-menu-item" data-testid="new-project-btn" onClick={() => runAction(props.onNewProject)}><FilePlus2 size={16} />Nowy projekt</button>
          <button type="button" className="studio-menu-item" onClick={() => runAction(onOpenProjectsModal)}><FolderOpen size={16} />Biblioteka projektów</button>
          <button type="button" className="studio-menu-item" data-testid="open-webpage-import-btn" onClick={() => runAction(onOpenWebpageImport)}><Globe size={16} />Importuj HTML, ZIP lub URL</button>
          <button type="button" className="studio-menu-item" data-testid="open-figma-modal-btn" onClick={() => runAction(() => onOpenFigmaModal('import'))}><Figma size={16} />Import / Eksport Figma</button>
          <button type="button" className="studio-menu-item" onClick={onCopyTreeJson}>{copiedJson ? <Check size={16} /> : <Copy size={16} />}{copiedJson ? 'Skopiowano JSON' : 'Kopiuj JSON drzewa'}</button>
          <div className="studio-menu-divider" />
          <button type="button" className={`studio-menu-item studio-danger ${confirmReset ? 'is-confirming' : ''}`} onClick={onReset}>
            <RotateCcw size={16} />{confirmReset ? 'Potwierdź reset płótna' : 'Resetuj płótno'}
          </button>
        </div>
      )}

      {popover === 'settings' && (
        <div id="studio-settings" data-studio-popover className="studio-popover studio-settings-popover" role="dialog" aria-label="Ustawienia płótna i frameworka">
          <p className="studio-popover-heading">Widok płótna</p>
          <button type="button" className="studio-menu-item" aria-pressed={showGuides} disabled={!editing} onClick={onToggleGuides}>
            <BoxSelect size={16} />Prowadnice komponentów<span className="studio-menu-trailing">{showGuides ? <Check size={15} /> : '—'}</span>
          </button>
          <button type="button" className="studio-menu-item" data-testid="toggle-rulers-btn" aria-pressed={showRulers} disabled={showCode || responsivePreview} onClick={onToggleRulers}>
            <Ruler size={16} />Linijki pikselowe<span className="studio-menu-trailing">{showRulers ? <Check size={15} /> : '—'}</span>
          </button>
          <div className="studio-compact-tools">
            <button type="button" className="studio-menu-item" onClick={() => setPopover('search')}><Search size={16}/>Szukaj warstw</button>
            <button type="button" className="studio-menu-item" aria-pressed={multiSelectMode} disabled={!editing} onClick={onToggleMultiSelect}><ListChecks size={16}/>Wybierz wiele {multiSelectMode && <Check size={14}/>}</button>
            <div className="studio-setting-options">
              <button type="button" className="studio-tool" onClick={onZoomOut}>−</button>
              <button type="button" className="studio-tool" onClick={onResetZoom}>{Math.round(zoom * 100)}%</button>
              <button type="button" className="studio-tool" onClick={onZoomIn}>+</button>
            </div>
          </div>
          <div className="studio-menu-divider" />
          <p className="studio-popover-heading">Framework projektu</p>
          <div role="group" className="studio-setting-options" data-testid="ui-graphic-framework-selector" aria-label="System graficzny UI">
            {([
              ['tailwind', `Tailwind ${tailwindVersion}`],
              ['bootstrap', `Bootstrap ${bootstrapVersion === '4.6.2' ? '4' : '5'}`],
              ['material', 'Material UI'],
              ['shadcn', 'shadcn/ui'],
            ] as const).map(([id, label]) => (
              <button type="button" key={id} className="studio-tool" aria-pressed={uiFramework === id}
                data-testid={`ui-framework-option-${id}`} onClick={() => runAction(() => onChangeUiFramework(id))}>
                <span className="studio-system-mark" data-framework={id} aria-hidden="true">{UI_FRAMEWORK_PROFILES[id].badge}</span>
                {label}
                {uiFramework === id && <Check size={13} className="ml-auto" />}
              </button>
            ))}
          </div>
          <p className="studio-settings-hint">Wybór zmieni komponenty i domyślne style całej strony. Cofnij zmianę przez Ctrl+Z.</p>
          <p className="studio-popover-heading">Format kodu</p>
          <div role="group" className="studio-setting-options" data-testid="framework-selector" aria-label="Docelowy framework UI">
            {(['react', 'html5'] as const).map((id) => (
              <button type="button" key={id} className="studio-tool" data-testid={`framework-option-${id}`} aria-pressed={targetFramework === id}
                onClick={() => onChangeTargetFramework(id)}>{id === 'react' ? 'React JSX' : 'HTML5'}</button>
            ))}
          </div>
        </div>
      )}

      {popover === 'export' && (
        <div id="studio-export-menu" data-studio-popover className="studio-popover studio-export-popover" role="dialog" aria-label="Format eksportu">
          <p className="studio-popover-heading">Pobierz projekt</p>
          {EXPORTS.map(({ id, label, extension, icon: Icon }) => (
            <button type="button" key={id} className="studio-menu-item" disabled={id === 'pdf' && isExportingPdf}
              onClick={() => runAction(() => onExportFormat(id))}>
              <Icon size={16} />{id === 'pdf' && isExportingPdf ? 'Generowanie PDF…' : label}
              {(id === targetFramework || (id === 'html' && targetFramework === 'html5')) && <span className="studio-format-badge">wybrany</span>}
              <span className="studio-menu-trailing studio-file-extension">{extension}</span>
            </button>
          ))}
        </div>
      )}

      {popover === 'search' && (
        <div id="studio-layer-search" data-studio-popover data-testid="global-search-popover" className="studio-popover studio-search-popover" role="dialog" aria-label="Wyszukaj warstwy">
          <div className="studio-search-field">
            <Search size={16} aria-hidden="true" />
            <input ref={searchInputRef} data-testid="global-search-input" placeholder="Szukaj warstwy po nazwie…"
              aria-label="Szukaj komponentu po nazwie w LayerTree" role="combobox" aria-expanded="true"
              aria-controls="studio-search-results" aria-activedescendant={searchMatches[activeResultIdx] ? `studio-search-${activeResultIdx}` : undefined}
              value={layerSearchQuery} onChange={(event) => onChangeLayerSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  event.preventDefault();
                  const direction = event.key === 'ArrowDown' ? 1 : -1;
                  setActiveResultIdx((index) => searchMatches.length ? (index + direction + searchMatches.length) % searchMatches.length : 0);
                } else if (event.key === 'Enter' && searchMatches[activeResultIdx]) {
                  event.preventDefault();
                  runAction(() => onSelectLayerSearchResult(searchMatches[activeResultIdx].id));
                }
              }} />
            {layerSearchQuery && <ToolButton icon={X} label="Wyczyść wyszukiwanie warstw" onClick={() => { onChangeLayerSearchQuery(''); searchInputRef.current?.focus(); }} />}
          </div>
          <div id="studio-search-results" className="studio-search-results" role="listbox" aria-label="Wyniki wyszukiwania komponentów" data-testid="global-search-results">
            {searchMatches.length ? searchMatches.map((item, index) => (
              <button key={item.id} id={`studio-search-${index}`} type="button" role="option" aria-selected={index === activeResultIdx}
                data-testid={`global-search-result-${item.id}`} className="studio-search-result" onMouseEnter={() => setActiveResultIdx(index)}
                onClick={() => runAction(() => onSelectLayerSearchResult(item.id))}>
                <span><strong>{item.name}{item.hidden && <EyeOff size={12} aria-label="Ukryty" />}</strong><small>{item.pathLabel}</small></span>
                <span className="studio-file-extension">{item.type}</span>
              </button>
            )) : <p className="studio-search-empty">Brak pasujących komponentów.</p>}
          </div>
          <div className="studio-search-footer"><span>↑ ↓ nawigacja · Enter wybierz</span><span>Esc zamknij</span></div>
        </div>
      )}
    </header>
  );
}
