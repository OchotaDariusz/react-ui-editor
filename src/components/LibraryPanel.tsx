import { useEffect, useMemo, useState } from 'react';
import { useDrag } from 'react-dnd';
import {
  Check,
  CornerDownRight,
  GripVertical,
  LayoutGrid,
  List,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  DND_LIBRARY_COMPONENT_TYPE,
  type NodesMap,
} from '../types/editor';
import {
  UI_LIBRARY_CATEGORIES,
  countBlueprintNodes,
  describeLibraryInsertTarget,
  filterLibraryComponents,
  type UiLibraryCategoryId,
  type UiLibraryComponent,
} from '../utils/uiLibrary';
import { BlueprintThumbnailPreview } from './BlueprintThumbnailPreview';

import type { BootstrapVersion, UiGraphicFramework } from '../types/editor';
import { frameworkLibrary } from '../utils/frameworkLibrary';
import { UI_FRAMEWORK_PROFILES } from '../utils/uiFrameworkEngine';

interface LibraryPanelProps {
  uiFramework: UiGraphicFramework;
  bootstrapVersion: BootstrapVersion;
  nodes: NodesMap;
  selectedId: string;
  onInsertLibraryComponent: (item: UiLibraryComponent) => void;
}

function DraggableLibraryCard({
  item,
  compactGrid,
  justInserted,
  onInsert,
}: {
  item: UiLibraryComponent;
  compactGrid: boolean;
  justInserted: boolean;
  onInsert: (item: UiLibraryComponent) => void;
}) {
  const nodeCount = countBlueprintNodes(item.blueprint);

  const [{ isDragging }, drag] = useDrag(
    () => ({
      type: DND_LIBRARY_COMPONENT_TYPE,
      item: () => ({
        libraryBlueprint: item.blueprint,
        libraryItemId: item.id,
        libraryItemName: item.name,
      }),
      collect: (monitor) => ({
        isDragging: monitor.isDragging(),
      }),
    }),
    [item]
  );

  return (
    <div
      ref={(el) => {
        drag(el);
      }}
      data-testid={`library-item-${item.id}`}
      data-library-component={item.id}
      title={`${item.name} — przeciągnij na płótno lub kliknij „Wstaw”`}
      className={`${compactGrid ? 'p-2' : 'p-2.5'} bg-white dark:bg-slate-900/80 border rounded-xl text-left transition-all group space-y-2 shadow-2xs cursor-grab active:cursor-grabbing ${
        isDragging ? 'opacity-45 scale-98 ring-2 ring-blue-400' : ''
      } ${
        justInserted
          ? 'border-emerald-400 dark:border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/40'
          : 'border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-blue-50/35 dark:hover:bg-slate-800/80'
      }`}
    >
      <div className="flex items-center justify-between gap-1.5 text-[10px] text-slate-400 dark:text-slate-500">
        <span className="inline-flex items-center gap-1 min-w-0">
          <GripVertical
            className="w-3 h-3 text-slate-400 group-hover:text-blue-500 shrink-0"
            aria-hidden="true"
          />
          <span className="truncate">
            {compactGrid ? item.categoryLabel : 'Przeciągnij na płótno'}
          </span>
        </span>
        <span className="tabular-nums shrink-0">
          {compactGrid ? `${nodeCount} el.` : `${item.categoryLabel} · ${nodeCount} elem.`}
        </span>
      </div>

      <BlueprintThumbnailPreview
        itemId={item.id}
        blueprint={item.blueprint}
        previewKind={item.previewKind}
        compactGrid={compactGrid}
      />

      <div className="space-y-1">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 truncate">
            {item.name}
          </span>
          <button
            type="button"
            data-testid={`library-insert-${item.id}`}
            aria-label={`Wstaw ${item.name} — ${item.description}`}
            onClick={() => onInsert(item)}
            className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10.5px] font-semibold shrink-0 whitespace-nowrap border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              justInserted
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/70 dark:border-emerald-700 dark:text-emerald-300'
                : 'bg-slate-50 hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-blue-600 dark:bg-slate-800 dark:border-slate-700 dark:text-blue-400'
            }`}
          >
            {justInserted ? (
              <>
                <Check className="w-3 h-3" aria-hidden="true" />
                {!compactGrid && 'Wstawiono'}
              </>
            ) : (
              <>
                <Plus className="w-3 h-3" aria-hidden="true" />
                {!compactGrid && 'Wstaw'}
              </>
            )}
          </button>
        </div>
        {!compactGrid && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
            {item.description}
          </p>
        )}
      </div>
    </div>
  );
}

export function LibraryPanel({
  nodes,
  selectedId,
  onInsertLibraryComponent,
  uiFramework,
  bootstrapVersion,
}: LibraryPanelProps) {
  const library = useMemo(() => frameworkLibrary(uiFramework, bootstrapVersion), [uiFramework, bootstrapVersion]);
  const label = UI_FRAMEWORK_PROFILES[uiFramework].label;
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] =
    useState<UiLibraryCategoryId>('all');
  const [galleryLayout, setGalleryLayout] = useState<'list' | 'grid'>('list');
  const [recentlyInsertedId, setRecentlyInsertedId] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (!recentlyInsertedId) return;
    const timer = window.setTimeout(() => {
      setRecentlyInsertedId(null);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [recentlyInsertedId]);

  const targetInfo = useMemo(
    () => describeLibraryInsertTarget(nodes, selectedId),
    [nodes, selectedId]
  );

  const filteredComponents = useMemo(
    () =>
      filterLibraryComponents(
        library,
        activeCategory,
        searchQuery
      ),
    [activeCategory, searchQuery, library]
  );

  const hasActiveFilters =
    activeCategory !== 'all' || searchQuery.trim().length > 0;

  return (
    <div
      data-testid="library-panel"
      aria-label={label + " · Component Library"}
      className="p-3.5 flex-1 overflow-y-auto space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[11px] font-bold text-slate-700 dark:text-slate-200 tracking-wide truncate">
            {label}
          </h2>
          <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
            Przeciągnij lub wstaw
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            data-testid="library-result-count"
            className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap"
          >
            {filteredComponents.length} / {library.length}
          </span>
          <div
            role="group"
            aria-label="Układ galerii Component Library"
            className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md"
          >
            <button
              type="button"
              data-testid="library-layout-list-btn"
              aria-label="Widok listy"
              aria-pressed={galleryLayout === 'list'}
              onClick={() => setGalleryLayout('list')}
              className={`p-1 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                galleryLayout === 'list'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List className="w-3 h-3" />
            </button>
            <button
              type="button"
              data-testid="library-layout-grid-btn"
              aria-label="Widok siatki 2-kolumnowej"
              aria-pressed={galleryLayout === 'grid'}
              onClick={() => setGalleryLayout('grid')}
              className={`p-1 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                galleryLayout === 'grid'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      <div
        data-testid="library-insert-target"
        className="flex items-center gap-2 px-2.5 py-2 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg text-[11px] text-slate-600 dark:text-slate-300"
      >
        <CornerDownRight
          className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 truncate">
          <span className="text-slate-500 dark:text-slate-400">
            {targetInfo.mode === 'inside' ? 'Wstawi wewnątrz: ' : 'Wstawi po: '}
          </span>
          <strong className="font-semibold text-slate-800 dark:text-slate-100">
            {targetInfo.anchorName}
          </strong>
        </div>
      </div>

      <div className="relative">
        <Search
          className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          data-testid="library-search-input"
          aria-label="Szukaj w Component Library"
          placeholder="Szukaj (np. hero, pricing, navbar, KPI)..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && searchQuery) {
              setSearchQuery('');
            }
          }}
          className="w-full pl-8 pr-8 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-950 transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            data-testid="library-search-clear"
            aria-label="Wyczyść wyszukiwanie w Component Library"
            onClick={() => setSearchQuery('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label="Kategorie Component Library"
        className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
      >
        {UI_LIBRARY_CATEGORIES.filter(category => category.id === 'all' || library.some(item => item.category === category.id)).map((category) => {
          const isActive = activeCategory === category.id;
          return (
            <button
              key={category.id}
              type="button"
              data-testid={`library-cat-${category.id}`}
              aria-pressed={isActive}
              onClick={() => setActiveCategory(category.id)}
              className={`py-1 px-2 rounded-md text-[10.5px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isActive
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {category.label}
            </button>
          );
        })}
      </div>

      {filteredComponents.length === 0 ? (
        <div
          data-testid="library-empty-state"
          className="py-8 px-3 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50/50 dark:bg-slate-900/40 space-y-2.5"
        >
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Brak pasujących bloków w bibliotece
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              data-testid="library-reset-filters-btn"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              className="px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Wyczyść filtry
            </button>
          )}
        </div>
      ) : (
        <div
          data-testid="library-items-list"
          className={
            galleryLayout === 'grid'
              ? 'grid grid-cols-2 gap-2'
              : 'space-y-2.5'
          }
        >
          {filteredComponents.map((item) => (
            <DraggableLibraryCard
              key={item.id}
              item={item}
              compactGrid={galleryLayout === 'grid'}
              justInserted={recentlyInsertedId === item.id}
              onInsert={(clickedItem) => {
                onInsertLibraryComponent(clickedItem);
                setRecentlyInsertedId(clickedItem.id);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
