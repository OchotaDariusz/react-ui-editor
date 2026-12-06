import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useDrag } from 'react-dnd';
import { ArrowDownRight, GripVertical, LayoutTemplate, Lock, Plus, Search, X } from 'lucide-react';
import { DND_LIBRARY_COMPONENT_TYPE, type NodesMap } from '../types/editor';
import { isNodeLockedInTree } from '../utils/alignAndLock';
import { countBlueprintNodes, describeLibraryInsertTarget, insertLibraryComponentAtSelection, type UiLibraryComponent } from '../utils/uiLibrary';
import { SECTION_CATEGORIES, SECTION_PRESETS, filterSectionPresets, type SectionCategory, type SectionPreset } from '../utils/sectionPresets';
import { useResponsiveCanvas } from '../hooks/useResponsiveCanvas';
import { CANVAS_CONTAINER_NAME, canvasClassName } from '../utils/responsiveCanvas';
import { BlueprintPreviewNode } from './BlueprintThumbnailPreview';

const SECTION_PREVIEW_NODES: NodesMap = (() => {
  let index = 0;
  let nodes: NodesMap = {
    root: { id: 'root', name: 'Section previews', type: 'Container', parentId: null, props: {}, children: [] },
  };
  for (const item of SECTION_PRESETS) {
    nodes = insertLibraryComponentAtSelection(nodes, 'root', item.blueprint, () => `section-preview-${++index}`).nodes;
  }
  return nodes;
})();

interface SectionLibraryPanelProps {
  nodes: NodesMap;
  selectedId: string;
  onInsert: (item: UiLibraryComponent) => void;
}

function SectionPreview({ item }: { item: SectionPreset }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(260);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const scale = width / 1120;
  return (
    <div
      ref={frameRef}
      aria-hidden="true"
      data-canvas-artboard
      className="relative w-full overflow-hidden rounded-lg border border-slate-200 bg-white pointer-events-none select-none"
      style={{ height: Math.max(50, item.previewHeight * scale) }}
    >
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: 1120, transform: `scale(${scale})`, containerType: 'inline-size', containerName: CANVAS_CONTAINER_NAME }}>
        <BlueprintPreviewNode node={item.blueprint} nodeKey={item.id} transformClassName={(className) => canvasClassName(className, 'studio-section')} />
      </div>
    </div>
  );
}

function SectionCard({ item, locked, onInsert }: { item: SectionPreset; locked: boolean; onInsert: SectionLibraryPanelProps['onInsert'] }) {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: DND_LIBRARY_COMPONENT_TYPE,
    item: () => ({ libraryBlueprint: item.blueprint, libraryItemId: item.id, libraryItemName: item.name }),
    collect: (monitor) => ({ isDragging: monitor.isDragging() }),
  }), [item]);

  return (
    <article
      ref={(element) => { drag(element); }}
      data-testid={`section-card-${item.id}`}
      className={`group rounded-xl border border-slate-200 bg-white p-2.5 transition-colors hover:border-indigo-300 ${isDragging ? 'opacity-40' : ''}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1"><GripVertical className="h-3 w-3" />{item.categoryLabel}</span>
        <span>{countBlueprintNodes(item.blueprint)} elementów · RWD</span>
      </div>
      <SectionPreview item={item} />
      <div className="mt-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold text-slate-900">{item.name}</h3>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{item.description}</p>
        </div>
        <button
          type="button"
          disabled={locked}
          aria-label={`Wstaw sekcję ${item.name}`}
          title={locked ? 'Odblokuj cel wstawiania lub wybierz inny element' : `Wstaw ${item.name}`}
          data-testid={`insert-${item.id}`}
          onClick={() => onInsert(item)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Plus className="h-3 w-3" />Wstaw
        </button>
      </div>
    </article>
  );
}

export function SectionLibraryPanel({ nodes, selectedId, onInsert }: SectionLibraryPanelProps) {
  const responsiveCss = useResponsiveCanvas(SECTION_PREVIEW_NODES, 'studio-section');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SectionCategory>('all');
  const filtered = useMemo(() => filterSectionPresets(category, query), [category, query]);
  const target = describeLibraryInsertTarget(nodes, selectedId);
  const locked = isNodeLockedInTree(nodes, target.parentId);

  return (
    <div data-testid="section-library-panel" className="flex-1 space-y-3 overflow-y-auto p-3.5" aria-label="Biblioteka sekcji">
      <style id="section-responsive-preview" data-responsive-canvas>{responsiveCss}</style>
      <div className="flex items-start gap-2.5">
        <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600"><LayoutTemplate className="h-4 w-4" /></div>
        <div>
          <h2 className="text-xs font-bold text-slate-900">Buduj całymi sekcjami</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">Responsywne sekcje Tailwind CSS. Wstaw lub przeciągnij na płótno; zachowują własne style w każdym projekcie.</p>
        </div>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Escape') setQuery(''); }}
          aria-label="Szukaj sekcji"
          placeholder="Szukaj: hero, cennik, kontakt..."
          className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-8 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
        />
        {query && <button type="button" aria-label="Wyczyść wyszukiwanie sekcji" onClick={() => setQuery('')} className="absolute right-2 top-2 rounded text-slate-500 focus-visible:ring-2 focus-visible:ring-indigo-500"><X className="h-4 w-4" /></button>}
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kategorie sekcji">
        {SECTION_CATEGORIES.map((item) => (
          <button key={item.id} type="button" aria-pressed={category === item.id} onClick={() => setCategory(item.id)} className={`rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${category === item.id ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
            {item.label}
          </button>
        ))}
      </div>
      <div className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-2 text-[10px] ${locked ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
        {locked ? <Lock className="mt-0.5 h-3 w-3 shrink-0" /> : <ArrowDownRight className="mt-0.5 h-3 w-3 shrink-0" />}
        <p className="min-w-0 break-words">{locked ? 'Cel jest zablokowany: ' : target.mode === 'inside' ? 'Wstaw do: ' : 'Wstaw za: '}<strong className="font-semibold">{target.mode === 'inside' ? target.parentName : target.anchorName}</strong></p>
      </div>
      <p className="text-[10px] text-slate-400" role="status">{filtered.length} z {SECTION_PRESETS.length} sekcji</p>
      <div className="space-y-3">
        {filtered.map((item) => <SectionCard key={item.id} item={item} locked={locked} onInsert={onInsert} />)}
      </div>
      {filtered.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
          <Search className="mx-auto mb-2 h-6 w-6 text-slate-300" />
          <p className="text-xs font-medium text-slate-700">Brak pasujących sekcji</p>
          <p className="mt-1 text-[11px] text-slate-500">Zmień zapytanie lub wybierz inną kategorię.</p>
          <button type="button" onClick={() => { setQuery(''); setCategory('all'); }} className="mt-3 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">Pokaż wszystkie sekcje</button>
        </div>
      )}
      <p className="text-[10px] leading-relaxed text-slate-400">Treści są przykładowe. Dopasuj je do swojej marki i skonfiguruj akcje przycisków przed publikacją.</p>
    </div>
  );
}
