import { useEffect, useMemo, useState } from 'react';
import {
  AlignHorizontalSpaceBetween,
  Check,
  Columns2,
  Rows2,
  Wand2,
} from 'lucide-react';
import type { EditorNode, NodesMap } from '../types/editor';
import {
  analyzeContainerAutoLayout,
  applyAutoLayoutToContainerInTree,
  type AutoLayoutPresetId,
  type ChildDimensionInput,
} from '../utils/autoLayout';

interface AutoLayoutSectionProps {
  nodes: NodesMap;
  selectedNode: EditorNode;
  onReplaceNodes: (nextNodes: NodesMap) => void;
}

const measureChildrenFromCanvasDom = (
  childIds: string[]
): Record<string, ChildDimensionInput> => {
  if (typeof document === 'undefined' || childIds.length === 0) return {};
  const artboard = document.querySelector('[data-canvas-artboard]');
  if (!artboard) return {};

  const measurements: Record<string, ChildDimensionInput> = {};
  for (const childId of childIds) {
    const escapedId = childId.replace(/["\\]/g, '\\$&');
    const el = artboard.querySelector(`[data-node-id="${escapedId}"]`);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      measurements[childId] = {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    }
  }
  return measurements;
};

const QUICK_FLEX_PRESETS: Array<{
  id: Exclude<AutoLayoutPresetId, 'auto'>;
  testId: string;
  label: string;
  ariaLabel: string;
  icon: typeof Rows2;
}> = [
  {
    id: 'center-stack',
    testId: 'auto-layout-preset-center-stack',
    label: 'Kolumna',
    ariaLabel: 'Zastosuj wyśrodkowaną kolumnę Flexbox (flex-col justify-center items-center)',
    icon: Rows2,
  },
  {
    id: 'center-row',
    testId: 'auto-layout-preset-center-row',
    label: 'Wiersz',
    ariaLabel: 'Zastosuj wyśrodkowany wiersz Flexbox (flex-row justify-center items-center)',
    icon: Columns2,
  },
  {
    id: 'space-between-row',
    testId: 'auto-layout-preset-space-between',
    label: 'Rozłóż',
    ariaLabel: 'Zastosuj rozłożony wiersz Flexbox (flex-row justify-between items-center)',
    icon: AlignHorizontalSpaceBetween,
  },
];

export function AutoLayoutSection({
  nodes,
  selectedNode,
  onReplaceNodes,
}: AutoLayoutSectionProps) {
  const [domMeasurements, setDomMeasurements] = useState<
    Record<string, ChildDimensionInput>
  >({});
  const [justApplied, setJustApplied] = useState(false);

  const childSignature = selectedNode.children.join(',');

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      setDomMeasurements(measureChildrenFromCanvasDom(selectedNode.children));
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [selectedNode.id, childSignature, nodes]);

  useEffect(() => {
    if (!justApplied) return;
    const timer = window.setTimeout(() => setJustApplied(false), 1400);
    return () => window.clearTimeout(timer);
  }, [justApplied]);

  const analysis = useMemo(
    () =>
      analyzeContainerAutoLayout(nodes, selectedNode.id, domMeasurements),
    [nodes, selectedNode.id, domMeasurements]
  );

  const handleApply = (preset: AutoLayoutPresetId) => {
    const freshMeasurements = measureChildrenFromCanvasDom(
      selectedNode.children
    );
    setDomMeasurements(freshMeasurements);
    const next = applyAutoLayoutToContainerInTree(nodes, selectedNode.id, {
      domMeasurements: freshMeasurements,
      preset,
    });
    if (next !== nodes) {
      onReplaceNodes(next);
      setJustApplied(true);
    }
  };

  return (
    <section
      aria-label="Auto-Layout"
      data-testid="inspector-auto-layout-section"
      className="space-y-2.5 p-3 bg-slate-50 dark:bg-slate-900/70 rounded-xl border border-slate-200/80 dark:border-slate-800"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Wand2
            className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0"
            aria-hidden="true"
          />
          <h3 className="text-[11px] font-bold text-slate-700 dark:text-slate-200 tracking-wide">
            Auto-Layout
          </h3>
        </div>
        <span
          data-testid="auto-layout-metrics"
          className="text-[10px] font-medium text-slate-500 dark:text-slate-400 tabular-nums truncate"
        >
          {analysis.visibleChildCount === 0
            ? '0 elem.'
            : `${analysis.visibleChildCount} elem. · śr. ${analysis.avgWidth}×${analysis.avgHeight}px`}
        </span>
      </div>

      <p
        data-testid="auto-layout-reason"
        className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug"
      >
        {analysis.isLocked
          ? 'Kontener jest zablokowany — odblokuj warstwę, aby zastosować Auto-Layout.'
          : analysis.reason}
      </p>

      <div
        data-testid="auto-layout-recommended-classes"
        className="px-2 py-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg font-mono text-[10.5px] text-slate-700 dark:text-slate-300 leading-relaxed break-words"
      >
        {analysis.classSummary}
      </div>

      <button
        type="button"
        data-testid="auto-layout-apply-btn"
        disabled={!analysis.canApply}
        onClick={() => handleApply('auto')}
        className={`w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
          justApplied
            ? 'bg-emerald-600 text-white'
            : analysis.isAlreadyApplied
              ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-700 hover:bg-blue-100 dark:hover:bg-blue-900/60'
              : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
        }`}
      >
        {justApplied ? (
          <>
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Zastosowano Auto-Layout
          </>
        ) : analysis.isAlreadyApplied ? (
          <>
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Auto-Layout dopasowany
          </>
        ) : (
          <>
            <Wand2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Zastosuj Auto-Layout
          </>
        )}
      </button>

      <div
        role="group"
        aria-label="Szybkie układy Flexbox Auto-Layout"
        className="grid grid-cols-3 gap-1"
      >
        {QUICK_FLEX_PRESETS.map(({ id, testId, label, ariaLabel, icon: Icon }) => (
          <button
            key={id}
            type="button"
            data-testid={testId}
            disabled={!analysis.canApply}
            title={ariaLabel}
            aria-label={ariaLabel}
            onClick={() => handleApply(id)}
            className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[10.5px] font-semibold border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
