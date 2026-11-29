import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignHorizontalSpaceBetween,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  AlignVerticalSpaceBetween,
  Crosshair,
  RotateCcw,
} from 'lucide-react';
import type { NodesMap } from '../types/editor';
import type { HorizontalAlign, VerticalAlign } from '../utils/editorLogic';
import {
  BULK_DISTRIBUTE_GAP_OPTIONS,
  alignSelectedNodesInTree,
  bulkDistributeSelectedNodesInTree,
  centerSelectedNodesInTree,
  clearSelectedNodesAlignmentInTree,
  distributeSpaceInTree,
  getMultiAlignmentSummary,
  resolveBulkDistributeInfo,
  resolveDistributeTarget,
  type BulkDistributeAxis,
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

const BULK_DISTRIBUTE_BUTTONS: Array<{
  axis: BulkDistributeAxis;
  testId: string;
  shortLabel: string;
  ariaLabel: string;
  icon: typeof AlignHorizontalSpaceAround;
}> = [
  {
    axis: 'horizontal',
    testId: 'bulk-distribute-horizontal',
    shortLabel: 'Równo poziomo',
    ariaLabel:
      'Rozmieść równomiernie poziomo zaznaczone elementy (Bulk Distribute Horizontal)',
    icon: AlignHorizontalSpaceAround,
  },
  {
    axis: 'vertical',
    testId: 'bulk-distribute-vertical',
    shortLabel: 'Równo pionowo',
    ariaLabel:
      'Rozmieść równomiernie pionowo zaznaczone elementy (Bulk Distribute Vertical)',
    icon: AlignVerticalSpaceAround,
  },
];

export function AlignSection({
  nodes,
  selectedIds,
  onReplaceNodes,
}: AlignSectionProps) {
  const summary = getMultiAlignmentSummary(nodes, selectedIds);
  const distributeTarget = resolveDistributeTarget(nodes, selectedIds);
  const bulkDistribute = resolveBulkDistributeInfo(nodes, selectedIds);
  const isBothCentered =
    summary.canAlign &&
    summary.horizontal === 'center' &&
    summary.vertical === 'middle';
  const hasAnyResettableState = Boolean(
    summary.hasAnyAlignment ||
      distributeTarget?.activeMode ||
      bulkDistribute.activeAxis
  );

  const handleResetAll = () => {
    let next = nodes;
    if (summary.hasAnyAlignment) {
      next = clearSelectedNodesAlignmentInTree(next, selectedIds);
    }
    if (distributeTarget?.activeMode) {
      next = distributeSpaceInTree(next, selectedIds, 'clear');
    }
    if (bulkDistribute.activeAxis) {
      next = bulkDistributeSelectedNodesInTree(next, selectedIds, 'clear');
    }
    if (next !== nodes) {
      onReplaceNodes(next);
    }
  };

  return (
    <section
      aria-label="Align"
      data-testid="inspector-align-section"
      className="space-y-2.5 p-3 bg-slate-50 dark:bg-slate-900/70 rounded-xl border border-slate-200/80 dark:border-slate-800"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <h3 className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tracking-wide">
            Align
          </h3>
          {summary.layoutLabel && (
            <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 truncate">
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
            className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1"
          >
            <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
            Reset
          </button>
        )}
      </div>

      <div
        role="toolbar"
        aria-label="Wyrównanie poziome i pionowe"
        className="flex items-center justify-between gap-0.5 p-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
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
                  ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 ring-1 ring-blue-300 dark:ring-blue-700'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          );
        })}

        <div
          className="w-px h-4 bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0"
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
                  ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 ring-1 ring-blue-300 dark:ring-blue-700'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          );
        })}

        <div
          className="w-px h-4 bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0"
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
              ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 ring-1 ring-blue-300 dark:ring-blue-700'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Bulk Even Distribution for Multi-Selected Nodes */}
      <div
        data-testid="align-bulk-distribute-section"
        className="space-y-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-800"
      >
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span className="font-semibold text-slate-600 dark:text-slate-300">
            Bulk Distribute
          </span>
          {bulkDistribute.canBulkDistribute ? (
            <span className="text-blue-600 dark:text-blue-400 font-medium truncate tabular-nums">
              {bulkDistribute.selectedCount} zaznaczone ·{' '}
              {bulkDistribute.sharedParentName}
            </span>
          ) : (
            <span className="text-slate-400 dark:text-slate-500 truncate">
              {bulkDistribute.reason}
            </span>
          )}
        </div>

        <div
          role="group"
          aria-label="Równomierne rozmieszczenie wielu zaznaczonych elementów"
          className="grid grid-cols-2 gap-1.5"
        >
          {BULK_DISTRIBUTE_BUTTONS.map(
            ({ axis, testId, shortLabel, ariaLabel, icon: Icon }) => {
              const isActive =
                bulkDistribute.canBulkDistribute &&
                bulkDistribute.activeAxis === axis;
              return (
                <button
                  key={axis}
                  type="button"
                  data-testid={testId}
                  disabled={!bulkDistribute.canBulkDistribute}
                  title={ariaLabel}
                  aria-label={ariaLabel}
                  aria-pressed={isActive}
                  onClick={() => {
                    const next = bulkDistributeSelectedNodesInTree(
                      nodes,
                      selectedIds,
                      isActive ? 'clear' : axis
                    );
                    if (next !== nodes) onReplaceNodes(next);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[10.5px] font-semibold border transition-colors whitespace-nowrap disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    isActive
                      ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700'
                      : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{shortLabel}</span>
                </button>
              );
            }
          )}
        </div>

        {bulkDistribute.canBulkDistribute && (
          <div className="flex items-center justify-between gap-1.5 pt-0.5">
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
              Odstęp
            </span>
            <div
              role="group"
              aria-label="Równy odstęp między zaznaczonymi elementami"
              className="flex items-center gap-1 flex-1 justify-end"
            >
              {BULK_DISTRIBUTE_GAP_OPTIONS.map(({ token, label }) => {
                const isGapActive = bulkDistribute.currentGapToken === token;
                const activeAxis: BulkDistributeAxis =
                  bulkDistribute.activeAxis || 'horizontal';
                return (
                  <button
                    key={token || 'auto'}
                    type="button"
                    data-testid={`bulk-distribute-gap-${token || 'auto'}`}
                    aria-pressed={isGapActive}
                    onClick={() => {
                      const next = bulkDistributeSelectedNodesInTree(
                        nodes,
                        selectedIds,
                        activeAxis,
                        { gapClass: token }
                      );
                      if (next !== nodes) onReplaceNodes(next);
                    }}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium border tabular-nums transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      isGapActive
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Container Space Distribution */}
      <div
        data-testid="align-distribute-section"
        className="space-y-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-800"
      >
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span className="font-semibold text-slate-500 dark:text-slate-400">
            Distribute Space
          </span>
          {distributeTarget ? (
            <span className="text-slate-400 dark:text-slate-500 truncate tabular-nums">
              {distributeTarget.containerName} · {distributeTarget.childCount}{' '}
              elem.
            </span>
          ) : (
            <span className="text-slate-400 dark:text-slate-500">
              min. 2 elementy
            </span>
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
                      ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700'
                      : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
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
        <p className="text-[10px] text-slate-400 dark:text-slate-500">
          Zaznacz element potomny lub kontener z min. 2 elementami, aby wyrównać lub rozmieścić przestrzeń.
        </p>
      )}
    </section>
  );
}
