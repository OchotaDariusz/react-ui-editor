import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Command,
  CornerDownLeft,
  Eye,
  FileCode2,
  FolderOpen,
  Layers,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { NodesMap } from '../types/editor';
import {
  buildCommandPaletteItems,
  type CommandActionCategory,
  type CommandPaletteItem,
  type StyleClipboardPayload,
} from '../utils/studioEnhancements';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  nodes: NodesMap;
  styleClipboard: StyleClipboardPayload | null;
  onExecuteCommand: (item: CommandPaletteItem) => void;
}

const CATEGORY_LABELS: Record<CommandActionCategory, string> = {
  insert: 'Wstaw komponent',
  canvas: 'Edycja i styl',
  view: 'Widok i podgląd',
  export: 'Eksport kodu',
  project: 'Projekt',
  layer: 'Warstwa na płótnie',
};

function CategoryIcon({ category }: { category: CommandActionCategory }) {
  switch (category) {
    case 'insert':
      return <Plus className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
    case 'canvas':
      return <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
    case 'view':
      return <Eye className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    case 'export':
      return <FileCode2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
    case 'project':
      return <FolderOpen className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
    case 'layer':
      return <Layers className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
  }
}

export function CommandPaletteModal({
  open,
  onClose,
  nodes,
  styleClipboard,
  onExecuteCommand,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const items = useMemo(
    () => buildCommandPaletteItems(nodes, query),
    [nodes, query]
  );

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Paleta poleceń i szybkich akcji"
      data-testid="command-palette-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-start justify-center pt-20 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[75vh]"
      >
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
          <Command className="w-4 h-4 text-blue-600 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            data-testid="command-palette-input"
            aria-label="Wyszukaj polecenie lub warstwę"
            placeholder="Wpisz polecenie, akcję lub nazwę warstwy (np. Dodaj przycisk, Eksport, Hero)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((idx) =>
                  items.length === 0 ? 0 : (idx + 1) % items.length
                );
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((idx) =>
                  items.length === 0
                    ? 0
                    : (idx - 1 + items.length) % items.length
                );
              } else if (e.key === 'Enter') {
                const picked = items[activeIndex];
                if (picked) {
                  e.preventDefault();
                  onExecuteCommand(picked);
                  onClose();
                }
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
            className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              aria-label="Wyczyść zapytanie"
              onClick={() => setQuery('')}
              className="p-1 text-slate-400 hover:text-slate-600 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            aria-label="Zamknij paletę poleceń"
            onClick={onClose}
            className="px-2 py-1 text-[11px] font-mono text-slate-500 bg-slate-100 dark:bg-slate-800 rounded-md hover:text-slate-800"
          >
            Esc
          </button>
        </div>

        {styleClipboard && (
          <div className="px-4 py-1.5 bg-indigo-50/70 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900 flex items-center justify-between gap-2 text-[11px] text-indigo-800 dark:text-indigo-300">
            <span className="truncate">
              Schowek stylów: <strong>{styleClipboard.sourceNodeName}</strong> ({styleClipboard.sourceNodeType})
            </span>
            <span className="font-mono text-[10px] shrink-0">Ctrl+Alt+V aby wkleić</span>
          </div>
        )}

        <div
          role="listbox"
          aria-label="Lista dostępnych poleceń"
          data-testid="command-palette-list"
          className="flex-1 overflow-y-auto p-2 divide-y divide-slate-100 dark:divide-slate-800/60"
        >
          {items.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-1">
              <Search className="w-6 h-6 text-slate-300 mx-auto mb-1" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Brak pasujących poleceń ani warstw
              </p>
              <p className="text-[11px] text-slate-400">
                Spróbuj wpisać np. „Grid”, „Auto-Layout”, „Dark Mode” lub „Export”.
              </p>
            </div>
          ) : (
            items.map((item, idx) => {
              const isActive = idx === activeIndex;
              const isPasteDisabled =
                item.id === 'cmd:paste-style' && !styleClipboard;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  disabled={isPasteDisabled}
                  data-testid={`command-item-${item.id}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onExecuteCommand(item);
                    onClose();
                  }}
                  className={`w-full px-3 py-2.5 text-left rounded-xl flex items-center justify-between gap-3 transition-colors disabled:opacity-40 ${
                    isActive
                      ? 'bg-blue-50/90 dark:bg-blue-950/50 text-blue-950 dark:text-blue-100'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="mt-0.5 p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0">
                      <CategoryIcon category={item.category} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold truncate">
                          {item.title}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          · {CATEGORY_LABELS[item.category]}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.shortcut && (
                      <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded border border-slate-200 dark:border-slate-700">
                        {item.shortcut}
                      </kbd>
                    )}
                    <CornerDownLeft className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>Nawigacja: ↑↓ · Zatwierdź: Enter · Zamknij: Esc</span>
          <span className="font-mono tabular-nums">{items.length} akcji</span>
        </div>
      </div>
    </div>
  );
}
