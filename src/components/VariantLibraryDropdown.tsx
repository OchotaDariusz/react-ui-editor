import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  Layers,
  Palette,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { NodesMap, NodeType } from '../types/editor';
import { isNodeLockedInTree } from '../utils/alignAndLock';
import {
  addCustomVariantToMap,
  applyVariantLibraryPresetInTree,
  createCustomVariantPreset,
  deleteCustomVariantFromMap,
  detectActiveVariantPresetId,
  getVariantLibraryForType,
  loadCustomVariantsFromStorage,
  saveCustomVariantsToStorage,
  type CustomVariantsMap,
  type VariantLibraryPreset,
} from '../utils/variantLibrary';

interface VariantLibraryDropdownProps {
  nodes: NodesMap;
  selectedIds: string[];
  onReplaceNodes: (nextNodes: NodesMap) => void;
}

export function VariantLibraryDropdown({
  nodes,
  selectedIds,
  onReplaceNodes,
}: VariantLibraryDropdownProps) {
  const [open, setOpen] = useState(false);
  const [customVariants, setCustomVariants] = useState<CustomVariantsMap>(
    loadCustomVariantsFromStorage
  );
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [newVariantName, setNewVariantName] = useState('');
  const [newVariantDesc, setNewVariantDesc] = useState('');
  const [saveError, setSaveError] = useState('');
  const [savedBanner, setSavedBanner] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const validNodes = useMemo(
    () => selectedIds.map((id) => nodes[id]).filter(Boolean),
    [nodes, selectedIds]
  );

  // Determine shared node type (single selection or homogeneous multi-selection)
  const sharedType: NodeType | null = useMemo(() => {
    if (validNodes.length === 0) return null;
    const firstType = validNodes[0].type;
    return validNodes.every((n) => n.type === firstType) ? firstType : null;
  }, [validNodes]);

  const singleUnlockedNode = useMemo(() => {
    if (validNodes.length !== 1) return null;
    const candidate = validNodes[0];
    if (isNodeLockedInTree(nodes, candidate.id)) return null;
    return candidate;
  }, [nodes, validNodes]);

  const presets = useMemo(
    () =>
      sharedType ? getVariantLibraryForType(sharedType, customVariants) : [],
    [sharedType, customVariants]
  );

  const savedPresets = useMemo(
    () => presets.filter((p) => Boolean(p.isCustom)),
    [presets]
  );
  const stylePresets = useMemo(
    () => presets.filter((p) => !p.isCustom && p.kind === 'style'),
    [presets]
  );
  const structurePresets = useMemo(
    () => presets.filter((p) => !p.isCustom && p.kind === 'structure'),
    [presets]
  );

  const activePresetId = useMemo(() => {
    if (!sharedType || validNodes.length === 0) return '';
    const detected = validNodes.map((n) =>
      detectActiveVariantPresetId(
        sharedType,
        n.variant,
        n.props.className || '',
        customVariants
      )
    );
    const first = detected[0];
    return detected.every((id) => id === first) ? first : '';
  }, [sharedType, validNodes, customVariants]);

  const activePreset: VariantLibraryPreset | undefined = useMemo(
    () => presets.find((p) => p.id === activePresetId),
    [presets, activePresetId]
  );

  useEffect(() => {
    saveCustomVariantsToStorage(customVariants);
  }, [customVariants]);

  useEffect(() => {
    setOpen(false);
    setShowSaveForm(false);
    setSaveError('');
    setSavedBanner('');
  }, [selectedIds.join(',')]);

  useEffect(() => {
    if (showSaveForm) {
      window.setTimeout(() => nameInputRef.current?.focus(), 0);
    }
  }, [showSaveForm]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  if (!sharedType || presets.length === 0) return null;

  const handleSelectPreset = (presetId: string) => {
    const nextNodes = applyVariantLibraryPresetInTree(
      nodes,
      selectedIds,
      presetId,
      customVariants
    );
    if (nextNodes !== nodes) {
      onReplaceNodes(nextNodes);
    }
    setOpen(false);
  };

  const handleOpenSaveForm = () => {
    setOpen(false);
    setSaveError('');
    setNewVariantName('');
    setNewVariantDesc('');
    setShowSaveForm(true);
  };

  const handleSaveNewVariant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleUnlockedNode) return;
    const trimmedName = newVariantName.trim();
    if (!trimmedName) {
      setSaveError('Podaj nazwę nowego wariantu.');
      return;
    }

    const created = createCustomVariantPreset(
      singleUnlockedNode,
      trimmedName,
      newVariantDesc
    );
    if (!created) {
      setSaveError('Nie udało się utworzyć wariantu.');
      return;
    }

    const nextMap = addCustomVariantToMap(
      customVariants,
      singleUnlockedNode.type,
      created
    );
    setCustomVariants(nextMap);

    // Tag the source node with its newly saved variant id
    onReplaceNodes({
      ...nodes,
      [singleUnlockedNode.id]: {
        ...singleUnlockedNode,
        variant: created.id,
      },
    });

    setShowSaveForm(false);
    setNewVariantName('');
    setNewVariantDesc('');
    setSaveError('');
    setSavedBanner(`Zapisano "${created.label}"`);
    window.setTimeout(() => setSavedBanner(''), 2400);
  };

  const handleDeleteCustomVariant = (
    e: React.MouseEvent,
    preset: VariantLibraryPreset
  ) => {
    e.stopPropagation();
    if (!sharedType) return;
    setCustomVariants((prev) =>
      deleteCustomVariantFromMap(prev, sharedType, preset.id)
    );
    // If any selected node referenced this deleted preset, clear its variant id
    let modified = false;
    const nextNodes: NodesMap = { ...nodes };
    for (const id of selectedIds) {
      const node = nodes[id];
      if (node && node.variant === preset.id) {
        modified = true;
        nextNodes[id] = { ...node, variant: undefined };
      }
    }
    if (modified) {
      onReplaceNodes(nextNodes);
    }
  };

  const capturedClassCount = singleUnlockedNode
    ? (singleUnlockedNode.props.className || '')
        .split(/\s+/)
        .filter(Boolean).length
    : 0;

  const renderPresetOption = (preset: VariantLibraryPreset) => {
    const isSelected = preset.id === activePresetId;
    return (
      <div
        key={preset.id}
        className="flex items-stretch gap-1 group/variant-row"
      >
        <button
          type="button"
          role="option"
          aria-selected={isSelected}
          data-testid={`variant-option-${preset.id}`}
          onClick={() => handleSelectPreset(preset.id)}
          className={`flex-1 min-w-0 flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            isSelected
              ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-100'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200'
          }`}
        >
          <span
            aria-hidden="true"
            className={`mt-0.5 w-4 h-4 rounded border shrink-0 ${preset.swatchClass}`}
          />
          <span className="flex-1 min-w-0">
            <span className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold truncate">
                {preset.label}
              </span>
              {isSelected && (
                <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              )}
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5 truncate">
              {preset.description}
            </span>
          </span>
        </button>

        {preset.isCustom && (
          <button
            type="button"
            data-testid={`variant-delete-${preset.id}`}
            aria-label={`Usuń wariant ${preset.label}`}
            title={`Usuń zapisany wariant ${preset.label}`}
            onClick={(e) => handleDeleteCustomVariant(e, preset)}
            className="px-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  };

  return (
    <section
      ref={containerRef}
      aria-label="Variant Library"
      data-testid="variant-library-section"
      className="space-y-1.5 relative"
    >
      <div className="flex items-center justify-between gap-2">
        <label
          id="variant-library-label"
          className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tracking-wide"
        >
          Variant Library
        </label>
        <div className="flex items-center gap-2">
          <span className="text-[10.5px] text-slate-400 dark:text-slate-500 tabular-nums">
            {sharedType} · {presets.length}
          </span>
          {singleUnlockedNode && (
            <button
              type="button"
              data-testid="variant-save-quick-btn"
              title="Zapisz bieżące style jako nowy wariant"
              onClick={handleOpenSaveForm}
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1"
            >
              <BookmarkPlus className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Zapisz</span>
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        id="inspector-node-variant"
        data-testid="variant-library-trigger"
        aria-labelledby="variant-library-label"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setShowSaveForm(false);
          setOpen((prev) => !prev);
        }}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-900 hover:bg-white dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <span className="flex items-center gap-2 min-w-0">
          {activePreset ? (
            <span
              aria-hidden="true"
              className={`w-3.5 h-3.5 rounded border shrink-0 ${activePreset.swatchClass}`}
            />
          ) : (
            <Palette
              className="w-3.5 h-3.5 text-slate-400 shrink-0"
              aria-hidden="true"
            />
          )}
          <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
            {activePreset ? activePreset.label : 'Własny / wybierz wariant'}
          </span>
          {activePreset && (
            <span className="text-[10px] text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
              ·{' '}
              {activePreset.isCustom
                ? 'Zapisany'
                : activePreset.kind === 'structure'
                  ? 'Struktura'
                  : 'Styl'}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {savedBanner && (
        <p
          role="status"
          data-testid="variant-save-status"
          className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1"
        >
          <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{savedBanner}</span>
        </p>
      )}

      {showSaveForm && singleUnlockedNode && (
        <form
          data-testid="variant-save-form"
          onSubmit={handleSaveNewVariant}
          className="p-3 bg-slate-50 dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded-xl space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
              Save as New Variant
            </span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
              {capturedClassCount} klas
            </span>
          </div>

          <div className="space-y-1.5">
            <input
              ref={nameInputRef}
              type="text"
              data-testid="variant-save-name-input"
              aria-label="Nazwa nowego wariantu"
              placeholder="np. Emerald Hero CTA"
              value={newVariantName}
              onChange={(e) => {
                setNewVariantName(e.target.value);
                if (saveError) setSaveError('');
              }}
              className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              data-testid="variant-save-desc-input"
              aria-label="Opis wariantu (opcjonalny)"
              placeholder="Krótki opis (opcjonalnie)"
              value={newVariantDesc}
              onChange={(e) => setNewVariantDesc(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {saveError && (
            <p
              role="alert"
              data-testid="variant-save-error"
              className="text-[11px] font-medium text-red-600 dark:text-red-400"
            >
              {saveError}
            </p>
          )}

          <div className="flex items-center gap-1.5 pt-0.5">
            <button
              type="submit"
              data-testid="variant-save-confirm-btn"
              className="flex-1 py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Zapisz wariant
            </button>
            <button
              type="button"
              data-testid="variant-save-cancel-btn"
              onClick={() => {
                setShowSaveForm(false);
                setSaveError('');
              }}
              className="py-1.5 px-2.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Anuluj
            </button>
          </div>
        </form>
      )}

      {open && (
        <div
          role="listbox"
          aria-label={`Warianty dla ${sharedType}`}
          data-testid="variant-library-menu"
          className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-1.5 max-h-80 overflow-y-auto space-y-2"
        >
          {savedPresets.length > 0 && (
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 px-2 py-1 text-[10.5px] font-semibold text-blue-600 dark:text-blue-400">
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Saved Variants ({savedPresets.length})</span>
              </div>
              {savedPresets.map(renderPresetOption)}
            </div>
          )}

          {stylePresets.length > 0 && (
            <div
              className={`space-y-0.5 ${
                savedPresets.length > 0
                  ? 'pt-1.5 border-t border-slate-100 dark:border-slate-800'
                  : ''
              }`}
            >
              <div className="flex items-center gap-1.5 px-2 py-1 text-[10.5px] font-semibold text-slate-400 dark:text-slate-500">
                <Palette className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Style Presets</span>
              </div>
              {stylePresets.map(renderPresetOption)}
            </div>
          )}

          {structurePresets.length > 0 && (
            <div
              className={`space-y-0.5 ${
                stylePresets.length > 0 || savedPresets.length > 0
                  ? 'pt-1.5 border-t border-slate-100 dark:border-slate-800'
                  : ''
              }`}
            >
              <div className="flex items-center gap-1.5 px-2 py-1 text-[10.5px] font-semibold text-slate-400 dark:text-slate-500">
                <Layers className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Structure Presets</span>
              </div>
              {structurePresets.map(renderPresetOption)}
            </div>
          )}

          <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-1">
            {singleUnlockedNode && (
              <button
                type="button"
                data-testid="variant-save-new-trigger"
                onClick={handleOpenSaveForm}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/50 hover:bg-blue-100/80 dark:hover:bg-blue-900/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <BookmarkPlus
                  className="w-3.5 h-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>Save as New Variant</span>
              </button>
            )}

            {activePresetId && (
              <button
                type="button"
                role="option"
                aria-selected={false}
                data-testid="variant-option-clear"
                onClick={() => handleSelectPreset('')}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <RotateCcw
                  className="w-3.5 h-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>Oznacz jako własny (bez wariantu)</span>
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
