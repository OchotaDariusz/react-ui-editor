import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignHorizontalSpaceBetween,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceBetween,
  Crosshair,
  RotateCcw,
} from 'lucide-react';
import type { NodesMap } from '../types/editor';
import type { HorizontalAlign, VerticalAlign } from '../utils/editorLogic';
import {
  alignSelectedNodesInTree,
  centerSelectedNodesInTree,
  clearSelectedNodesAlignmentInTree,
  distributeSpaceInTree,
  getMultiAlignmentSummary,
  resolveDistributeTarget,
  type DistributeSpaceMode,
} from '../utils/alignAndLock';

interface AlignSectionProps {
  nodes: NodesMap;
  selectedIds: string[];
  onReplaceNodes: (nextNodes: NodesMap) => void;
}

const HORIZONTAL_ALIGN_BUTTONS: Array<{
  align: HorizontalAlign;
  testId: string;
  label: string;
  icon: typeof AlignStartVertical;
}> = [
  {
    align: 'left',
    testId: 'align-h-left',
    label: 'Wyrównaj do lewej (Align Left)',
    icon: AlignStartVertical,
  },
  {
    align: 'center',
    testId: 'align-h-center',
    label: 'Wyśrodkuj poziomo (Align Center)',
    icon: AlignCenterVertical,
  },
  {
    align: 'right',
    testId: 'align-h-right',
    label: 'Wyrównaj do prawej (Align Right)',
    icon: AlignEndVertical,
  },
];

const VERTICAL_ALIGN_BUTTONS: Array<{
  align: VerticalAlign;
  testId: string;
  label: string;
  icon: typeof AlignStartHorizontal;
}> = [
  {
    align: 'top',
    testId: 'align-v-top',
    label: 'Wyrównaj do góry (Align Top)',
    icon: AlignStartHorizontal,
  },
  {
    align: 'middle',
    testId: 'align-v-middle',
    label: 'Wyśrodkuj pionowo (Align Middle)',
    icon: AlignCenterHorizontal,
  },
  {
    align: 'bottom',
    testId: 'align-v-bottom',
    label: 'Wyrównaj do dołu (Align Bottom)',
    icon: AlignEndHorizontal,
  },
];

const DISTRIBUTE_BUTTONS: Array<{
  mode: DistributeSpaceMode;
  testId: string;
  shortLabel: string;
  ariaLabel: string;
  icon: typeof AlignHorizontalSpaceBetween;
}> = [
  {
    mode: 'horizontal',
    testId: 'distribute-horizontal',
    shortLabel: 'Poziomo',
    ariaLabel: 'Rozmieść przestrzeń poziomo (Distribute Horizontal Space)',
    icon: AlignHorizontalSpaceBetween,
  },
  {
    mode: 'vertical',
    testId: 'distribute-vertical',
    shortLabel: 'Pionowo',
    ariaLabel: 'Rozmieść przestrzeń pionowo (Distribute Vertical Space)',
    icon: AlignVerticalSpaceBetween,
  },
  {
    mode: 'evenly',
    testId: 'distribute-evenly',
    shortLabel: 'Równo',
    ariaLabel: 'Rozmieść równo z odstępami (Distribute Space Evenly)',
    icon: AlignHorizontalSpaceAround,
  },
];

export function AlignSection({
  nodes,
  selectedIds,
  onReplaceNodes,
}: AlignSectionProps) {
  const summary = getMultiAlignmentSummary(nodes, selectedIds);
  const distributeTarget = resolveDistributeTarget(nodes, selectedIds);
  const isBothCentered =
    summary.canAlign &&
    summary.horizontal === 'center' &&
    summary.vertical === 'middle';
  const hasAnyResettableState = Boolean(
    summary.hasAnyAlignment || distributeTarget?.activeMode
  );

  const handleResetAll = () => {
    let next = nodes;
    if (summary.hasAnyAlignment) {
      next = clearSelectedNodesAlignmentInTree(next, selectedIds);
    }
    if (distributeTarget?.activeMode) {
      next = distributeSpaceInTree(next, selectedIds, 'clear');
    }
    if (next !== nodes) {
      onReplaceNodes(next);
    }
  };

  return (
    <section
      aria-label="Align"
      data-testid="inspector-align-section"
      className="space-y-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200/80"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <h3 className="text-[11px] font-bold text-slate-600 tracking-wide">
            Align
          </h3>
          {summary.layoutLabel && (
            <span className="text-[10px] font-mono text-slate-400 truncate">
              {summary.layoutLabel}
            </span>
          )}
        </div>
        {hasAnyResettableState && (
          <button
            type="button"
            data-testid="align-reset-btn"
            aria-label="Resetuj wyrównanie i rozmieszczenie"
            onClick={handleResetAll}
            className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1"
          >
            <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
            Reset
          </button>
        )}
      </div>

      <div
        role="toolbar"
        aria-label="Wyrównanie poziome i pionowe"
        className="flex items-center justify-between gap-0.5 p-1 bg-white border border-slate-200 rounded-lg"
      >
        {HORIZONTAL_ALIGN_BUTTONS.map(({ align, testId, label, icon: Icon }) => {
          const isActive = summary.canAlign && summary.horizontal === align;
          return (
            <button
              key={align}
              type="button"
              data-testid={testId}
              disabled={!summary.canAlign}
              title={label}
              aria-label={label}
              aria-pressed={isActive}
              onClick={() => {
                const next = alignSelectedNodesInTree(
                  nodes,
                  selectedIds,
                  'horizontal',
                  isActive ? '' : align
                );
                if (next !== nodes) onReplaceNodes(next);
              }}
              className={`flex-1 flex items-center justify-center py-1.5 rounded-md transition-colors disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isActive
                  ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          );
        })}

        <div
          className="w-px h-4 bg-slate-200 mx-0.5 shrink-0"
          aria-hidden="true"
        />

        {VERTICAL_ALIGN_BUTTONS.map(({ align, testId, label, icon: Icon }) => {
          const isActive = summary.canAlign && summary.vertical === align;
          return (
            <button
              key={align}
              type="button"
              data-testid={testId}
              disabled={!summary.canAlign}
              title={label}
              aria-label={label}
              aria-pressed={isActive}
              onClick={() => {
                const next = alignSelectedNodesInTree(
                  nodes,
                  selectedIds,
                  'vertical',
                  isActive ? '' : align
                );
                if (next !== nodes) onReplaceNodes(next);
              }}
              className={`flex-1 flex items-center justify-center py-1.5 rounded-md transition-colors disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isActive
                  ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          );
        })}

        <div
          className="w-px h-4 bg-slate-200 mx-0.5 shrink-0"
          aria-hidden="true"
        />

        <button
          type="button"
          data-testid="align-center-both"
          disabled={!summary.canAlign}
          title="Wyśrodkuj w rodzicu (poziomo i pionowo)"
          aria-label="Wyśrodkuj w rodzicu"
          aria-pressed={isBothCentered}
          onClick={() => {
            const next = isBothCentered
              ? clearSelectedNodesAlignmentInTree(nodes, selectedIds)
              : centerSelectedNodesInTree(nodes, selectedIds);
            if (next !== nodes) onReplaceNodes(next);
          }}
          className={`flex-1 flex items-center justify-center py-1.5 rounded-md transition-colors disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            isBothCentered
              ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-300'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div
        data-testid="align-distribute-section"
        className="space-y-1.5 pt-1 border-t border-slate-200/70"
      >
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span className="font-semibold text-slate-500">Distribute Space</span>
          {distributeTarget ? (
            <span className="text-slate-400 truncate tabular-nums">
              {distributeTarget.containerName} · {distributeTarget.childCount} elem.
            </span>
          ) : (
            <span className="text-slate-400">min. 2 elementy</span>
          )}
        </div>
        <div
          role="group"
          aria-label="Rozmieszczenie przestrzeni"
          className="grid grid-cols-3 gap-1"
        >
          {DISTRIBUTE_BUTTONS.map(
            ({ mode, testId, shortLabel, ariaLabel, icon: Icon }) => {
              const isActive = distributeTarget?.activeMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  data-testid={testId}
                  disabled={!distributeTarget}
                  title={ariaLabel}
                  aria-label={ariaLabel}
                  aria-pressed={isActive}
                  onClick={() => {
                    const next = distributeSpaceInTree(
                      nodes,
                      selectedIds,
                      isActive ? 'clear' : mode
                    );
                    if (next !== nodes) onReplaceNodes(next);
                  }}
                  className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[10.5px] font-semibold border transition-colors whitespace-nowrap disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    isActive
                      ? 'bg-blue-50 text-blue-700 border-blue-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{shortLabel}</span>
                </button>
              );
            }
          )}
        </div>
      </div>

      {!summary.canAlign && !distributeTarget && (
        <p className="text-[10px] text-slate-400">
          Zaznacz element potomny lub kontener z min. 2 elementami, aby wyrównać lub rozmieścić przestrzeń.
        </p>
      )}
    </section>
  );
}
