import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Layers, Palette, RotateCcw } from 'lucide-react';
import type { NodesMap, NodeType } from '../types/editor';
import {
  applyVariantLibraryPresetInTree,
  detectActiveVariantPresetId,
  getVariantLibraryForType,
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
  const containerRef = useRef<HTMLDivElement | null>(null);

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

  const presets = useMemo(
    () => (sharedType ? getVariantLibraryForType(sharedType) : []),
    [sharedType]
  );

  const stylePresets = useMemo(
    () => presets.filter((p) => p.kind === 'style'),
    [presets]
  );
  const structurePresets = useMemo(
    () => presets.filter((p) => p.kind === 'structure'),
    [presets]
  );

  const activePresetId = useMemo(() => {
    if (!sharedType || validNodes.length === 0) return '';
    const detected = validNodes.map((n) =>
      detectActiveVariantPresetId(sharedType, n.variant, n.props.className || '')
    );
    const first = detected[0];
    return detected.every((id) => id === first) ? first : '';
  }, [sharedType, validNodes]);

  const activePreset: VariantLibraryPreset | undefined = useMemo(
    () => presets.find((p) => p.id === activePresetId),
    [presets, activePresetId]
  );

  useEffect(() => {
    setOpen(false);
  }, [selectedIds.join(',')]);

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
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!sharedType || presets.length === 0) return null;

  const handleSelectPreset = (presetId: string) => {
    const nextNodes = applyVariantLibraryPresetInTree(
      nodes,
      selectedIds,
      presetId
    );
    if (nextNodes !== nodes) {
      onReplaceNodes(nextNodes);
    }
    setOpen(false);
  };

  const renderPresetOption = (preset: VariantLibraryPreset) => {
    const isSelected = preset.id === activePresetId;
    return (
      <button
        key={preset.id}
        type="button"
        role="option"
        aria-selected={isSelected}
        data-testid={`variant-option-${preset.id}`}
        onClick={() => handleSelectPreset(preset.id)}
        className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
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
            <span className="text-xs font-semibold truncate">{preset.label}</span>
            {isSelected && (
              <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            )}
          </span>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
            {preset.description}
          </span>
        </span>
      </button>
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
        <span className="text-[10.5px] text-slate-400 dark:text-slate-500 tabular-nums">
          {sharedType} · {presets.length}
        </span>
      </div>

      <button
        type="button"
        id="inspector-node-variant"
        data-testid="variant-library-trigger"
        aria-labelledby="variant-library-label"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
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
              · {activePreset.kind === 'structure' ? 'Struktura' : 'Styl'}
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

      {open && (
        <div
          role="listbox"
          aria-label={`Warianty dla ${sharedType}`}
          data-testid="variant-library-menu"
          className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-1.5 max-h-72 overflow-y-auto space-y-2"
        >
          {stylePresets.length > 0 && (
            <div className="space-y-0.5">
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
                stylePresets.length > 0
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

          {activePresetId && (
            <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                role="option"
                aria-selected={false}
                data-testid="variant-option-clear"
                onClick={() => handleSelectPreset('')}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Oznacz jako własny (bez wariantu)</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
