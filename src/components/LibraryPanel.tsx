import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CornerDownRight,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { NodesMap } from '../types/editor';
import {
  UI_LIBRARY_CATEGORIES,
  UI_LIBRARY_COMPONENTS,
  countBlueprintNodes,
  describeLibraryInsertTarget,
  filterLibraryComponents,
  type UiLibraryCategoryId,
  type UiLibraryComponent,
  type UiLibraryPreviewKind,
} from '../utils/uiLibrary';

interface LibraryPanelProps {
  nodes: NodesMap;
  selectedId: string;
  onInsertLibraryComponent: (item: UiLibraryComponent) => void;
}

function LibraryComponentThumbnail({ kind }: { kind: UiLibraryPreviewKind }) {
  switch (kind) {
    case 'navbar':
      return (
        <div
          aria-hidden="true"
          className="w-full h-11 px-2.5 bg-white border border-slate-200 rounded-lg flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded bg-blue-600 shrink-0" />
            <div className="w-10 h-2 rounded-sm bg-slate-700" />
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-6 h-1.5 rounded-sm bg-slate-300" />
            <div className="w-6 h-1.5 rounded-sm bg-slate-300" />
            <div className="w-6 h-1.5 rounded-sm bg-slate-300" />
          </div>
          <div className="w-9 h-4 rounded bg-slate-800 shrink-0" />
        </div>
      );
    case 'breadcrumbs':
      return (
        <div
          aria-hidden="true"
          className="w-full h-11 px-2.5 bg-white border border-slate-200 rounded-lg flex items-center gap-1.5"
        >
          <div className="w-3 h-3 rounded-sm bg-slate-300" />
          <div className="w-8 h-1.5 rounded-sm bg-slate-300" />
          <span className="text-[9px] text-slate-400">/</span>
          <div className="w-10 h-1.5 rounded-sm bg-slate-300" />
          <span className="text-[9px] text-slate-400">/</span>
          <div className="w-12 h-2 rounded-sm bg-blue-600" />
        </div>
      );
    case 'metric-card':
      return (
        <div
          aria-hidden="true"
          className="w-full h-11 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="w-16 h-1.5 rounded-sm bg-slate-300" />
            <div className="w-2.5 h-2.5 rounded-sm bg-blue-500" />
          </div>
          <div className="flex items-baseline justify-between">
            <div className="w-14 h-3 rounded-sm bg-slate-800" />
            <div className="w-10 h-1.5 rounded-sm bg-emerald-500" />
          </div>
        </div>
      );
    case 'kpi-strip':
      return (
        <div
          aria-hidden="true"
          className="w-full h-11 grid grid-cols-3 gap-1.5"
        >
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="px-2 py-1.5 bg-white border border-slate-200 rounded-md flex flex-col justify-between"
            >
              <div className="w-8 h-1.5 rounded-sm bg-slate-300" />
              <div className="w-10 h-2.5 rounded-sm bg-slate-800" />
            </div>
          ))}
        </div>
      );
    case 'login-card':
      return (
        <div
          aria-hidden="true"
          className="w-full h-11 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg flex items-center gap-2"
        >
          <div className="flex-1 flex flex-col gap-1">
            <div className="w-full h-2.5 rounded border border-slate-300 bg-slate-50" />
            <div className="w-full h-2.5 rounded border border-slate-300 bg-slate-50" />
          </div>
          <div className="w-12 h-6 rounded bg-blue-600 shrink-0" />
        </div>
      );
    case 'newsletter':
      return (
        <div
          aria-hidden="true"
          className="w-full h-11 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg flex flex-col justify-between"
        >
          <div className="w-24 h-1.5 rounded-sm bg-slate-700" />
          <div className="flex items-center gap-1.5">
            <div className="flex-1 h-4 rounded border border-slate-300 bg-slate-50" />
            <div className="w-11 h-4 rounded bg-slate-800 shrink-0" />
          </div>
        </div>
      );
    case 'info-alert':
      return (
        <div
          aria-hidden="true"
          className="w-full h-11 px-2.5 py-1.5 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-3.5 h-3.5 rounded-full bg-blue-600 shrink-0" />
            <div className="flex flex-col gap-1 flex-1">
              <div className="w-20 h-1.5 rounded-sm bg-slate-800" />
              <div className="w-28 h-1.5 rounded-sm bg-slate-400" />
            </div>
          </div>
          <div className="w-9 h-4 rounded bg-white border border-blue-200 shrink-0" />
        </div>
      );
    case 'success-banner':
      return (
        <div
          aria-hidden="true"
          className="w-full h-11 px-2.5 py-1.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-3.5 h-3.5 rounded-full bg-emerald-600 shrink-0" />
            <div className="flex flex-col gap-1 flex-1">
              <div className="w-24 h-1.5 rounded-sm bg-emerald-800" />
              <div className="w-20 h-1.5 rounded-sm bg-emerald-500/70" />
            </div>
          </div>
          <div className="w-10 h-4 rounded bg-emerald-600 shrink-0" />
        </div>
      );
    case 'testimonial':
      return (
        <div
          aria-hidden="true"
          className="w-full h-11 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg flex flex-col justify-between"
        >
          <div className="flex items-center gap-0.5">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="w-2 h-2 rounded-xs bg-amber-400"
              />
            ))}
          </div>
          <div className="w-full h-1.5 rounded-sm bg-slate-400" />
          <div className="flex items-center gap-1.5">
            <div className="w-12 h-1.5 rounded-sm bg-slate-700" />
            <div className="w-14 h-1.5 rounded-sm bg-slate-300" />
          </div>
        </div>
      );
    case 'feature-card':
      return (
        <div
          aria-hidden="true"
          className="w-full h-11 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg flex items-center gap-2.5"
        >
          <div className="w-7 h-7 rounded-md bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
            <div className="w-3 h-3 rounded-sm bg-blue-600" />
          </div>
          <div className="flex-1 flex flex-col gap-1">
            <div className="w-20 h-2 rounded-sm bg-slate-800" />
            <div className="w-28 h-1.5 rounded-sm bg-slate-300" />
          </div>
        </div>
      );
  }
}

export function LibraryPanel({
  nodes,
  selectedId,
  onInsertLibraryComponent,
}: LibraryPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] =
    useState<UiLibraryCategoryId>('all');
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
        UI_LIBRARY_COMPONENTS,
        activeCategory,
        searchQuery
      ),
    [activeCategory, searchQuery]
  );

  const hasActiveFilters =
    activeCategory !== 'all' || searchQuery.trim().length > 0;

  return (
    <div
      data-testid="library-panel"
      aria-label="Biblioteka gotowych komponentów UI"
      className="p-3.5 flex-1 overflow-y-auto space-y-3"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[11px] font-bold text-slate-600 tracking-wide">
          Biblioteka UI
        </h2>
        <span
          data-testid="library-result-count"
          className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap"
        >
          {filteredComponents.length} / {UI_LIBRARY_COMPONENTS.length}
        </span>
      </div>

      <div
        data-testid="library-insert-target"
        className="flex items-center gap-2 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600"
      >
        <CornerDownRight
          className="w-3.5 h-3.5 text-blue-600 shrink-0"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 truncate">
          <span className="text-slate-500">
            {targetInfo.mode === 'inside' ? 'Wstawi wewnątrz: ' : 'Wstawi po: '}
          </span>
          <strong className="font-semibold text-slate-800">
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
          aria-label="Szukaj w bibliotece UI"
          placeholder="Szukaj (np. navbar, KPI, login, alert)..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && searchQuery) {
              setSearchQuery('');
            }
          }}
          className="w-full pl-8 pr-8 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            data-testid="library-search-clear"
            aria-label="Wyczyść wyszukiwanie w bibliotece"
            onClick={() => setSearchQuery('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label="Kategorie biblioteki UI"
        className="grid grid-cols-3 gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
      >
        {UI_LIBRARY_CATEGORIES.map((category) => {
          const isActive = activeCategory === category.id;
          return (
            <button
              key={category.id}
              type="button"
              data-testid={`library-cat-${category.id}`}
              aria-pressed={isActive}
              onClick={() => setActiveCategory(category.id)}
              className={`py-1 px-1.5 rounded-md text-[10.5px] font-semibold transition-colors whitespace-nowrap truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isActive
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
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
          className="py-8 px-3 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50 space-y-2.5"
        >
          <p className="text-xs font-medium text-slate-600">
            Brak pasujących komponentów w bibliotece
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              data-testid="library-reset-filters-btn"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Wyczyść filtry
            </button>
          )}
        </div>
      ) : (
        <div data-testid="library-items-list" className="space-y-2.5">
          {filteredComponents.map((item) => {
            const nodeCount = countBlueprintNodes(item.blueprint);
            const justInserted = recentlyInsertedId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`library-item-${item.id}`}
                aria-label={`Wstaw ${item.name} — ${item.description}`}
                onClick={() => {
                  onInsertLibraryComponent(item);
                  setRecentlyInsertedId(item.id);
                }}
                className={`w-full p-2.5 bg-slate-50 hover:bg-blue-50/70 border rounded-xl text-left transition-all group space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  justInserted
                    ? 'border-emerald-400 bg-emerald-50/60'
                    : 'border-slate-200 hover:border-blue-300'
                }`}
              >
                <LibraryComponentThumbnail kind={item.previewKind} />
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800 group-hover:text-blue-700 truncate">
                      {item.name}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 text-[10.5px] font-semibold shrink-0 whitespace-nowrap transition-colors ${
                        justInserted
                          ? 'text-emerald-700'
                          : 'text-blue-600 opacity-85 group-hover:opacity-100'
                      }`}
                    >
                      {justInserted ? (
                        <>
                          <Check className="w-3 h-3" aria-hidden="true" />
                          Wstawiono
                        </>
                      ) : (
                        <>
                          <Plus className="w-3 h-3" aria-hidden="true" />
                          Wstaw
                        </>
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    {item.description}
                  </p>
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400 tabular-nums pt-0.5">
                    <span>{item.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{nodeCount} elem.</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
