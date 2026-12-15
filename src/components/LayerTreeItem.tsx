import { memo, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Unlock,
} from 'lucide-react';
import { useDrag, useDrop } from 'react-dnd';
import { DND_ITEM_TYPE, type NodesMap } from '../types/editor';
import { canPlaceLayer, dropPositionAt, type Point } from '../utils/canvasDrop';
import type { MoveLayer } from '../utils/layerMoves';
import { isContainerNodeType, isNodeHiddenInTree } from '../utils/editorLogic';
import { isNodeLockedInTree } from '../utils/alignAndLock';
import { getNodeComments } from '../utils/nodeComments';

interface LayerTreeItemProps {
  id: string;
  nodes: NodesMap;
  selectedId: string;
  selectedIds: string[];
  depth?: number;
  highlightedNodeId?: string | null;
  matchingSearchIds?: ReadonlySet<string>;
  onMove: MoveLayer;
  onSelect: (id: string, additive?: boolean) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onOpenContextMenu?: (
    nodeId: string,
    coords: { x: number; y: number }
  ) => void;
}

const DEPTH_PADDING_CLASSES = [
  'pl-1.5',
  'pl-5',
  'pl-8',
  'pl-12',
  'pl-16',
  'pl-20',
  'pl-24',
] as const;

export const LayerTreeItem = memo(function LayerTreeItem({
  id,
  nodes,
  selectedId,
  selectedIds,
  depth = 0,
  highlightedNodeId,
  matchingSearchIds,
  onSelect,
  onMove,
  onToggleVisibility,
  onToggleLock,
  onOpenContextMenu,
}: LayerTreeItemProps) {
  const [expanded, setExpanded] = useState(true);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const node = nodes[id];
  const draggable = Boolean(node?.parentId) && !isNodeLockedInTree(nodes, id) && !isNodeHiddenInTree(nodes, id);
  const [{ dragging }, drag] = useDrag(() => ({
    type: DND_ITEM_TYPE,
    item: { id, parentId: node?.parentId, type: node?.type },
    canDrag: draggable,
    collect: (monitor) => ({ dragging: monitor.isDragging() }),
  }), [draggable, id, node?.parentId, node?.type]);

  const [{ position }, drop] = useDrop(() => {
    const placement = (sourceId: string, point: Point | null) => {
      if (!node || !point || !rowRef.current) return;
      const slot = id === 'root' ? 'inside' : dropPositionAt(point,
        rowRef.current.getBoundingClientRect(), { horizontal: false, reverse: false }, isContainerNodeType(node.type));
      return canPlaceLayer(nodes, sourceId, id, slot) ? slot : undefined;
    };
    return {
      accept: DND_ITEM_TYPE,
      canDrop: (item: { id: string }, monitor) => Boolean(placement(item.id, monitor.getClientOffset())),
      drop: (item: { id: string }, monitor) => {
        const slot = placement(item.id, monitor.getClientOffset());
        if (!slot) return;
        if (slot === 'inside') setExpanded(true);
        onMove(item.id, id, slot);
      },
      collect: (monitor) => ({
        position: monitor.isOver() ? placement(monitor.getItem<{ id: string }>().id, monitor.getClientOffset()) : undefined,
      }),
    };
  }, [node, nodes, id, onMove]);
  drop(rowRef);

  const isHighlighted = Boolean(node && highlightedNodeId === id);

  useEffect(() => {
    if (isHighlighted && rowRef.current) {
      rowRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [isHighlighted]);

  if (!node) return null;

  const hasChildren = Boolean(node.children && node.children.length > 0);
  const isSelected = selectedId === id || selectedIds.includes(id);
  const isSearchMatch = Boolean(matchingSearchIds && matchingSearchIds.has(id));
  const isRoot = id === 'root';
  const isSelfHidden = Boolean(node.hidden);
  const isEffectivelyHidden = !isRoot && isNodeHiddenInTree(nodes, id);
  const isInheritedHidden = isEffectivelyHidden && !isSelfHidden;
  const isSelfLocked = Boolean(node.locked);
  const isEffectivelyLocked = !isRoot && isNodeLockedInTree(nodes, id);
  const isInheritedLocked = isEffectivelyLocked && !isSelfLocked;
  const comments = getNodeComments(node);
  const latestComment = comments[comments.length - 1];
  const label = node.name.trim() || node.type;
  const metaParts: string[] = [node.type];
  if (node.variant) {
    metaParts.push(node.variant);
  }
  if (hasChildren) {
    metaParts.push(String(node.children.length));
  }
  const metadata = metaParts.join(' · ');
  const depthPaddingClass =
    DEPTH_PADDING_CLASSES[Math.min(Math.max(depth, 0), DEPTH_PADDING_CLASSES.length - 1)];

  const handleRowContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isRoot || !onOpenContextMenu) return;
    e.preventDefault();
    e.stopPropagation();
    onOpenContextMenu(id, { x: e.clientX, y: e.clientY });
  };

  return (
    <div>
      <div
        ref={rowRef}
        data-testid={`layer-item-${id}`}
        data-layer-drop={position}
        style={{
          opacity: dragging ? 0.4 : 1,
          boxShadow: position === 'inside' ? 'inset 0 0 0 2px #2563eb'
            : position ? `inset 0 ${position === 'before' ? 2 : -2}px #2563eb` : undefined,
        }}
        data-layer-hidden={isEffectivelyHidden ? 'true' : undefined}
        data-layer-locked={isEffectivelyLocked ? 'true' : undefined}
        data-layer-highlighted={isHighlighted ? 'true' : undefined}
        data-layer-search-match={isSearchMatch ? 'true' : undefined}
        onContextMenu={handleRowContextMenu}
        className={`group/layer flex items-center gap-1 py-1 pr-1.5 ${depthPaddingClass} rounded-md text-xs transition-colors ${
          isHighlighted
            ? 'bg-amber-50 text-amber-900 font-semibold ring-1 ring-amber-400'
            : isSelected
              ? 'bg-blue-50 text-blue-700 font-semibold'
              : isSearchMatch
                ? 'bg-amber-50/60 text-slate-800'
                : 'text-slate-700 hover:bg-slate-100'
        }`}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={expanded ? `Zwiń ${label}` : `Rozwiń ${label}`}
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="p-0.5 hover:bg-slate-200 rounded shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {expanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            )}
          </button>
        ) : (
          <span className="w-4 shrink-0 inline-block" aria-hidden="true" />
        )}

        <button
          type="button"
          ref={(el) => { if (draggable) drag(el); }}
          aria-keyshortcuts={draggable ? 'Alt+ArrowUp Alt+ArrowDown' : undefined}
          title={
            isEffectivelyLocked
              ? 'Element zablokowany — kliknij kłódkę, aby odblokować'
              : draggable ? 'Drag to move · Alt + ↑ / ↓ to reorder' : label
          }
          onClick={(e) => {
            if (isEffectivelyLocked) return;
            onSelect(id, e.shiftKey || e.ctrlKey || e.metaKey);
          }}
          className={`flex-1 min-w-0 flex items-center justify-between gap-1.5 py-0.5 [@media(pointer:coarse)]:min-h-9 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded ${
            isEffectivelyHidden
              ? 'opacity-50'
              : isEffectivelyLocked
                ? 'opacity-65 cursor-not-allowed'
                : draggable ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          <span className={`truncate ${isEffectivelyHidden ? 'line-through' : ''}`}>
            {label}
          </span>
          <span className="flex items-center gap-1 shrink-0">
            {comments.length > 0 && (
              <span
                data-testid={`layer-comment-badge-${id}`}
                data-comment-count={comments.length}
                title={`Notatki (${comments.length}): ${latestComment?.text || ''}`}
                className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[9px] font-semibold tabular-nums"
              >
                <MessageSquare className="w-2.5 h-2.5" aria-hidden="true" />
                <span>{comments.length}</span>
              </span>
            )}
            <span className="hidden min-[1101px]:inline text-[10px] text-slate-400 font-mono tabular-nums">
              {metadata}
            </span>
          </span>
        </button>

        {!isRoot && (
          <div className="flex items-center gap-0.5 shrink-0">
            {onOpenContextMenu && (
              <button
                type="button"
                data-testid={`layer-menu-trigger-${id}`}
                aria-label={`Menu akcji dla ${label}`}
                title="Menu kontekstowe warstwy (PPM)"
                onClick={(e) => {
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  onOpenContextMenu(id, {
                    x: rect.right,
                    y: rect.bottom + 4,
                  });
                }}
                className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200 opacity-70 group-hover/layer:opacity-100 focus:opacity-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <MoreHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              data-testid={`layer-lock-toggle-${id}`}
              aria-label={
                isSelfLocked ? `Odblokuj ${label}` : `Zablokuj ${label}`
              }
              aria-pressed={isSelfLocked}
              title={
                isSelfLocked
                  ? 'Odblokuj element na płótnie'
                  : isInheritedLocked
                    ? 'Zablokowano przez element nadrzędny'
                    : 'Zablokuj element przed edycją i przeciąganiem'
              }
              onClick={(e) => {
                e.stopPropagation();
                onToggleLock(id);
              }}
              className={`p-1 rounded shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isSelfLocked
                  ? 'text-amber-600 bg-amber-50 hover:bg-amber-100'
                  : isInheritedLocked
                    ? 'text-amber-500/70 opacity-75 hover:opacity-100 hover:bg-slate-200'
                    : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200'
              }`}
            >
              {isEffectivelyLocked ? (
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              data-testid={`layer-visibility-toggle-${id}`}
              aria-label={isSelfHidden ? `Pokaż ${label}` : `Ukryj ${label}`}
              aria-pressed={isSelfHidden}
              title={
                isSelfHidden
                  ? 'Pokaż element na płótnie'
                  : isInheritedHidden
                    ? 'Ukryto przez element nadrzędny'
                    : 'Ukryj element na płótnie'
              }
              onClick={(e) => {
                e.stopPropagation();
                onToggleVisibility(id);
              }}
              className={`p-1 rounded shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isSelfHidden
                  ? 'text-amber-600 bg-amber-50 hover:bg-amber-100'
                  : isInheritedHidden
                    ? 'text-slate-400 opacity-60 hover:opacity-100 hover:bg-slate-200'
                    : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200'
              }`}
            >
              {isEffectivelyHidden ? (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </div>

      {hasChildren && expanded && (
        <div>
          {node.children.map((childId) => (
            <LayerTreeItem
              key={childId}
              id={childId}
              nodes={nodes}
              selectedId={selectedId}
              selectedIds={selectedIds}
              depth={depth + 1}
              highlightedNodeId={highlightedNodeId}
              matchingSearchIds={matchingSearchIds}
              onSelect={onSelect}
              onMove={onMove}
              onToggleVisibility={onToggleVisibility}
              onToggleLock={onToggleLock}
              onOpenContextMenu={onOpenContextMenu}
            />
          ))}
        </div>
      )}
    </div>
  );
});
