import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useDrag, useDrop } from 'react-dnd';
import { ArrowLeft, GripVertical, Image as ImageIcon, Layers } from 'lucide-react';
import {
  DND_ASSET_TYPE,
  DND_ITEM_TYPE,
  DND_NEW_CARD_PRESET_TYPE,
  DND_NEW_COMPONENT_TYPE,
  DND_NEW_ICON_TYPE,
  DND_SAVED_COMPONENT_TYPE,
  type EditorNode,
  type ImportedAsset,
  type NodeBlueprint,
  type NodesMap,
  type NodeType,
  type ThemeVariable,
} from '../types/editor';
import { getLucideIcon } from '../constants/lucideIcons';
import { MaterialMuiNodeView } from './MaterialNodeRenderer';
import {
  isContainerNodeType,
  isDescendantOrSelf,
  isNodeHiddenInTree,
  splitIconClasses,
  splitOuterLayoutClasses,
  type DropPosition,
} from '../utils/editorLogic';
import {
  applySizeClassesToClassName,
  computeDragSmartGuides,
  computeResizeSmartGuides,
  type ActiveSmartGuidesState,
  type RectBox,
  type ResizeHandleDirection,
} from '../utils/smartGuides';
import { getSafeDomMetadataAttrs } from '../utils/elementMetadata';
import { isNodeLockedInTree } from '../utils/alignAndLock';

interface DragItem {
  id?: string;
  parentId?: string | null;
  type?: NodeType;
  newComponentType?: NodeType;
  isCardPreset?: boolean;
  iconName?: string;
  savedBlueprint?: NodeBlueprint;
  asset?: ImportedAsset;
}

interface CanvasNodeProps {
  id: string;
  nodes: NodesMap;
  selectedId: string;
  selectedIds: string[];
  previewMode: boolean;
  showGuides: boolean;
  highlightedNodeId?: string | null;
  matchingSearchIds?: ReadonlySet<string>;
  themeVars?: ThemeVariable[];
  onSelect: (id: string, additive?: boolean) => void;
  onMoveNode: (dragId: string, targetId: string, position: DropPosition) => void;
  onDropNewComponent?: (
    nodeType: NodeType,
    targetId: string,
    position: DropPosition
  ) => void;
  onDropCardPreset?: (targetId: string, position: DropPosition) => void;
  onDropNewIcon: (iconName: string, targetId: string, position: DropPosition) => void;
  onDropSavedComponent: (
    blueprint: NodeBlueprint,
    targetId: string,
    position: DropPosition
  ) => void;
  onDropAsset: (
    asset: ImportedAsset,
    targetId: string,
    position: DropPosition
  ) => void;
  canvasViewportRef?: React.RefObject<HTMLDivElement | null>;
  zoom?: number;
  onSmartGuidesChange?: (state: ActiveSmartGuidesState | null) => void;
  onResizeNode?: (
    nodeId: string,
    nextClassName: string,
    commit: boolean
  ) => void;
}

function toViewportRelativeBox(
  rect: DOMRect,
  viewportRect: DOMRect,
  zoom: number,
  id?: string
): RectBox {
  const safeZoom = zoom > 0 ? zoom : 1;
  return {
    id,
    left: (rect.left - viewportRect.left) / safeZoom,
    top: (rect.top - viewportRect.top) / safeZoom,
    width: rect.width / safeZoom,
    height: rect.height / safeZoom,
  };
}

function collectContainerAndSiblingBoxes(
  containerId: string,
  excludeNodeId: string | undefined,
  nodes: NodesMap,
  viewportEl: HTMLDivElement | null,
  zoom: number
): { parentBox: RectBox; siblingBoxes: RectBox[] } | null {
  if (!viewportEl) return null;
  const viewportRect = viewportEl.getBoundingClientRect();
  const containerEl = viewportEl.querySelector<HTMLElement>(
    `[data-node-id="${containerId}"]`
  );
  if (!containerEl) return null;

  const parentBox = toViewportRelativeBox(
    containerEl.getBoundingClientRect(),
    viewportRect,
    zoom,
    containerId
  );

  const containerNode = nodes[containerId];
  const siblingBoxes: RectBox[] = [];
  if (containerNode) {
    for (const childId of containerNode.children) {
      if (childId === excludeNodeId) continue;
      const childEl = viewportEl.querySelector<HTMLElement>(
        `[data-node-id="${childId}"]`
      );
      if (!childEl) continue;
      siblingBoxes.push(
        toViewportRelativeBox(
          childEl.getBoundingClientRect(),
          viewportRect,
          zoom,
          childId
        )
      );
    }
  }

  return { parentBox, siblingBoxes };
}

function isHorizontalLayout(parentNode: EditorNode | undefined): boolean {
  const cls = parentNode?.props?.className || '';
  const tokens = cls.split(/\s+/);
  return tokens.some(
    (t) => t === 'flex-row' || t.startsWith('grid-cols-')
  );
}

function computeDropPosition(
  clientOffset: { x: number; y: number } | null,
  rect: DOMRect,
  node: EditorNode,
  parentNode: EditorNode | undefined
): DropPosition {
  if (node.id === 'root') return 'inside';
  if (!clientOffset) {
    return isContainerNodeType(node.type) ? 'inside' : 'after';
  }

  const horizontal = isHorizontalLayout(parentNode);

  if (isContainerNodeType(node.type)) {
    const ratio = horizontal
      ? (clientOffset.x - rect.left) / Math.max(rect.width, 1)
      : (clientOffset.y - rect.top) / Math.max(rect.height, 1);

    if (ratio < 0.22) return 'before';
    if (ratio > 0.78) return 'after';
    return 'inside';
  }

  if (horizontal) {
    const middleX = rect.left + rect.width / 2;
    return clientOffset.x < middleX ? 'before' : 'after';
  }

  const middleY = rect.top + rect.height / 2;
  return clientOffset.y < middleY ? 'before' : 'after';
}

export const CanvasNode = memo(function CanvasNode({
  id,
  nodes,
  selectedId,
  selectedIds,
  previewMode,
  showGuides,
  highlightedNodeId,
  matchingSearchIds,
  themeVars,
  onSelect,
  onMoveNode,
  onDropNewComponent,
  onDropCardPreset,
  onDropNewIcon,
  onDropSavedComponent,
  onDropAsset,
  canvasViewportRef,
  zoom = 1,
  onSmartGuidesChange,
  onResizeNode,
}: CanvasNodeProps) {
  const node = nodes[id];
  const parentNode = node?.parentId ? nodes[node.parentId] : undefined;
  const isLocked = id !== 'root' && isNodeLockedInTree(nodes, id);
  const elementRef = useRef<HTMLElement | null>(null);
  const [imgError, setImgError] = useState(false);
  const [dropPosition, setDropPosition] = useState<DropPosition | null>(null);
  const [isResizing, setIsResizing] = useState(false);

  const src = node?.props?.src;
  useEffect(() => {
    setImgError(false);
  }, [src]);

  useEffect(() => {
    if (!previewMode && highlightedNodeId === id && elementRef.current) {
      elementRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }
  }, [highlightedNodeId, id, previewMode]);

  const [{ isDragging }, drag] = useDrag<
    DragItem,
    void,
    { isDragging: boolean }
  >(
    () => ({
      type: DND_ITEM_TYPE,
      item: () => ({
        id,
        parentId: node?.parentId ?? null,
        type: node?.type ?? 'Container',
      }),
      canDrag: () => !previewMode && id !== 'root' && !isResizing && !isLocked,
      end: () => {
        onSmartGuidesChange?.(null);
      },
      collect: (monitor) => ({
        isDragging: monitor.isDragging(),
      }),
    }),
    [
      id,
      node?.parentId,
      node?.type,
      previewMode,
      isResizing,
      isLocked,
      onSmartGuidesChange,
    ]
  );

  const [{ isOverShallow }, drop] = useDrop<
    DragItem,
    void,
    { isOverShallow: boolean }
  >(
    () => ({
      accept: [
        DND_ITEM_TYPE,
        DND_NEW_COMPONENT_TYPE,
        DND_NEW_CARD_PRESET_TYPE,
        DND_NEW_ICON_TYPE,
        DND_SAVED_COMPONENT_TYPE,
        DND_ASSET_TYPE,
      ],
      canDrop: (item, monitor) => {
        if (previewMode || !node || isLocked) return false;
        const itemType = monitor.getItemType();
        if (itemType === DND_NEW_COMPONENT_TYPE) {
          return Boolean(item.newComponentType);
        }
        if (itemType === DND_NEW_CARD_PRESET_TYPE) {
          return Boolean(item.isCardPreset);
        }
        if (itemType === DND_NEW_ICON_TYPE) {
          return Boolean(item.iconName);
        }
        if (itemType === DND_SAVED_COMPONENT_TYPE) {
          return Boolean(item.savedBlueprint);
        }
        if (itemType === DND_ASSET_TYPE) {
          return Boolean(item.asset);
        }
        if (!item.id || item.id === id) return false;
        if (isDescendantOrSelf(nodes, id, item.id)) return false;
        return true;
      },
      hover: (item, monitor) => {
        if (!monitor.isOver({ shallow: true }) || !node || isLocked) {
          setDropPosition(null);
          return;
        }
        const itemType = monitor.getItemType();
        const isPaletteItem =
          itemType === DND_NEW_COMPONENT_TYPE ||
          itemType === DND_NEW_CARD_PRESET_TYPE ||
          itemType === DND_NEW_ICON_TYPE ||
          itemType === DND_SAVED_COMPONENT_TYPE ||
          itemType === DND_ASSET_TYPE;
        if (
          !isPaletteItem &&
          (!item.id || item.id === id || isDescendantOrSelf(nodes, id, item.id))
        ) {
          setDropPosition(null);
          return;
        }
        const el = elementRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const clientOffset = monitor.getClientOffset();
        const pos = computeDropPosition(clientOffset, rect, node, parentNode);
        setDropPosition((curr) => (curr === pos ? curr : pos));

        // Emit smart snapping alignment guides relative to parent container & sibling nodes
        if (onSmartGuidesChange && canvasViewportRef?.current && clientOffset) {
          const viewportEl = canvasViewportRef.current;
          const viewportRect = viewportEl.getBoundingClientRect();
          const safeZoom = zoom > 0 ? zoom : 1;
          const alignmentContainerId =
            pos === 'inside' && isContainerNodeType(node.type)
              ? id
              : node.parentId || 'root';
          const boxes = collectContainerAndSiblingBoxes(
            alignmentContainerId,
            item.id,
            nodes,
            viewportEl,
            safeZoom
          );
          if (boxes) {
            const draggedEl = item.id
              ? viewportEl.querySelector<HTMLElement>(`[data-node-id="${item.id}"]`)
              : null;
            const dragW = draggedEl
              ? draggedEl.getBoundingClientRect().width / safeZoom
              : Math.min(rect.width / safeZoom, 180);
            const dragH = draggedEl
              ? draggedEl.getBoundingClientRect().height / safeZoom
              : Math.min(rect.height / safeZoom, 48);
            const pointerX = (clientOffset.x - viewportRect.left) / safeZoom;
            const pointerY = (clientOffset.y - viewportRect.top) / safeZoom;
            const targetBox = toViewportRelativeBox(rect, viewportRect, safeZoom, id);

            // Virtual dragged box aligned to pointer, plus fallback to target slot alignment
            const virtualDragBox: RectBox = {
              left: pointerX - dragW / 2,
              top: pointerY - dragH / 2,
              width: dragW,
              height: dragH,
            };
            const snapResult = computeDragSmartGuides(
              virtualDragBox,
              boxes.parentBox,
              boxes.siblingBoxes,
              12
            );

            if (snapResult.guides.length > 0) {
              onSmartGuidesChange({
                guides: snapResult.guides,
                activeBox: snapResult.snappedRect,
                mode: 'drag',
              });
            } else {
              // Show alignment guides for hovered target relative to its parent & siblings
              const targetGuides = computeDragSmartGuides(
                targetBox,
                boxes.parentBox,
                boxes.siblingBoxes.filter((s) => s.id !== id),
                8
              );
              onSmartGuidesChange({
                guides: targetGuides.guides,
                activeBox: targetBox,
                mode: 'drag',
              });
            }
          }
        }
      },
      drop: (item, monitor) => {
        if (monitor.didDrop() || !node || isLocked) return;
        const itemType = monitor.getItemType();
        const isNewComponent = itemType === DND_NEW_COMPONENT_TYPE;
        const isCardPreset = itemType === DND_NEW_CARD_PRESET_TYPE;
        const isNewIcon = itemType === DND_NEW_ICON_TYPE;
        const isSavedComponent = itemType === DND_SAVED_COMPONENT_TYPE;
        const isAsset = itemType === DND_ASSET_TYPE;
        if (
          !isNewComponent &&
          !isCardPreset &&
          !isNewIcon &&
          !isSavedComponent &&
          !isAsset &&
          (!item.id || item.id === id || isDescendantOrSelf(nodes, id, item.id))
        ) {
          return;
        }

        const el = elementRef.current;
        const pos = el
          ? computeDropPosition(
              monitor.getClientOffset(),
              el.getBoundingClientRect(),
              node,
              parentNode
            )
          : dropPosition || (isContainerNodeType(node.type) ? 'inside' : 'after');

        setDropPosition(null);
        onSmartGuidesChange?.(null);
        if (isNewComponent && item.newComponentType) {
          onDropNewComponent?.(item.newComponentType, id, pos);
        } else if (isCardPreset && item.isCardPreset) {
          onDropCardPreset?.(id, pos);
        } else if (isNewIcon && item.iconName) {
          onDropNewIcon(item.iconName, id, pos);
        } else if (isSavedComponent && item.savedBlueprint) {
          onDropSavedComponent(item.savedBlueprint, id, pos);
        } else if (isAsset && item.asset) {
          onDropAsset(item.asset, id, pos);
        } else if (item.id) {
          onMoveNode(item.id, id, pos);
        }
      },
      collect: (monitor) => ({
        isOverShallow: monitor.isOver({ shallow: true }),
      }),
    }),
    [
      id,
      node,
      parentNode,
      nodes,
      previewMode,
      isLocked,
      dropPosition,
      zoom,
      canvasViewportRef,
      onSmartGuidesChange,
      onMoveNode,
      onDropNewComponent,
      onDropCardPreset,
      onDropNewIcon,
      onDropSavedComponent,
      onDropAsset,
    ]
  );

  useEffect(() => {
    if (!isOverShallow && dropPosition !== null) {
      setDropPosition(null);
      onSmartGuidesChange?.(null);
    }
  }, [isOverShallow, dropPosition, onSmartGuidesChange]);

  const attachRef = useCallback(
    (el: HTMLElement | null) => {
      elementRef.current = el;
      if (previewMode || isLocked) {
        drag(null);
        drop(null);
        return;
      }
      if (id !== 'root') {
        drag(el);
      } else {
        drag(null);
      }
      drop(el);
    },
    [drag, drop, id, previewMode, isLocked]
  );

  if (!node) return null;
  if (id !== 'root' && isNodeHiddenInTree(nodes, id)) return null;

  const isSelected =
    !previewMode && !isLocked && (selectedId === id || selectedIds.includes(id));
  const isMultiSelected =
    !previewMode && !isLocked && selectedIds.length > 1 && selectedIds.includes(id);
  const isSearchHighlighted = !previewMode && highlightedNodeId === id;
  const isSearchMatch = !previewMode && Boolean(matchingSearchIds?.has(id));
  const isRoot = id === 'root';
  const horizontal = isHorizontalLayout(parentNode);

  const handleClick = (e: React.MouseEvent) => {
    if (previewMode) return;
    e.stopPropagation();
    if (isLocked) return;
    onSelect(id, e.shiftKey || e.ctrlKey || e.metaKey);
  };

  const canShowDragHandle = !previewMode && !isRoot && !isLocked;

  const editorOutlineClass = previewMode
    ? ''
    : isLocked
      ? 'relative cursor-default select-none'
      : isSearchHighlighted
        ? 'ring-2 ring-amber-400 ring-offset-2 shadow-[0_0_0_4px_rgba(251,191,36,0.28)] relative z-20 cursor-grab active:cursor-grabbing'
        : isMultiSelected
          ? 'ring-2 ring-violet-500 ring-offset-1 relative z-10 cursor-grab active:cursor-grabbing'
          : isSelected
            ? isRoot
              ? 'ring-2 ring-inset ring-blue-500 rounded-2xl relative z-10'
              : 'ring-2 ring-blue-500 ring-offset-1 relative z-10 cursor-grab active:cursor-grabbing'
            : isSearchMatch
              ? 'ring-1 ring-amber-300 relative z-10 transition-shadow duration-150 cursor-grab active:cursor-grabbing'
              : isRoot
                ? 'relative transition-shadow duration-150 cursor-pointer'
                : 'hover:ring-1 hover:ring-blue-300 relative transition-shadow duration-150 cursor-grab active:cursor-grabbing';

  const hoverDragHandleClass =
    canShowDragHandle && !isDragging
      ? '[&:hover:not(:has([data-node-id]:hover))>[data-drag-handle]]:opacity-100 [&:hover:not(:has([data-node-id]:hover))>[data-drag-handle]]:pointer-events-auto'
      : '';

  const dragStateClass = !previewMode && isDragging ? 'opacity-40' : '';

  const dropIndicatorClass =
    !previewMode && !isLocked && isOverShallow && dropPosition
      ? dropPosition === 'inside'
        ? isRoot
          ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/30 rounded-2xl'
          : 'ring-2 ring-blue-500 bg-blue-50/40'
        : dropPosition === 'before'
          ? horizontal
            ? 'shadow-[-3px_0_0_0_#2563eb]'
            : 'shadow-[0_-3px_0_0_#2563eb]'
          : horizontal
            ? 'shadow-[3px_0_0_0_#2563eb]'
            : 'shadow-[0_3px_0_0_#2563eb]'
      : '';

  const rootFillClass = isRoot ? 'flex-1' : '';
  const guideOutlineClass =
    !previewMode && showGuides
      ? isRoot
        ? 'outline-1 outline-dashed outline-indigo-400/75 -outline-offset-2'
        : 'outline-1 outline-dashed outline-indigo-400/75 -outline-offset-1'
      : '';
  const baseClassName =
    `${node.props.className || ''} ${rootFillClass} ${editorOutlineClass} ${guideOutlineClass} ${hoverDragHandleClass} ${dragStateClass} ${dropIndicatorClass}`.trim();

  const dndDataProps = {
    ...getSafeDomMetadataAttrs(node.htmlAttrs),
    'data-node-id': id,
    'data-node-type': node.type,
    'data-selected': isSelected ? 'true' : undefined,
    'data-locked': isLocked ? 'true' : undefined,
    'data-search-highlighted': isSearchHighlighted ? 'true' : undefined,
    'data-search-match': isSearchMatch ? 'true' : undefined,
    'data-guides': !previewMode && showGuides ? 'on' : undefined,
    'data-drop-position':
      !previewMode && !isLocked && isOverShallow && dropPosition
        ? dropPosition
        : undefined,
    draggable: isLocked ? false : undefined,
  };

  const canShowResizeHandles =
    !previewMode &&
    !isRoot &&
    !isLocked &&
    isSelected &&
    !isMultiSelected &&
    Boolean(onResizeNode);

  const startResize = useCallback(
    (direction: ResizeHandleDirection, e: React.PointerEvent<HTMLSpanElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const el = elementRef.current;
      const viewportEl = canvasViewportRef?.current || null;
      if (!el || !node || !onResizeNode) return;

      const safeZoom = zoom > 0 ? zoom : 1;
      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const initialDomRect = el.getBoundingClientRect();
      const viewportRect = viewportEl?.getBoundingClientRect();
      const initialBox: RectBox = viewportRect
        ? toViewportRelativeBox(initialDomRect, viewportRect, safeZoom, id)
        : {
            id,
            left: 0,
            top: 0,
            width: initialDomRect.width / safeZoom,
            height: initialDomRect.height / safeZoom,
          };

      const containerId = node.parentId || 'root';
      const boxes = collectContainerAndSiblingBoxes(
        containerId,
        id,
        nodes,
        viewportEl,
        safeZoom
      );
      const fallbackParentBox: RectBox = boxes?.parentBox || {
        left: 0,
        top: 0,
        width: initialBox.width + 200,
        height: initialBox.height + 200,
      };
      const siblingBoxes = boxes?.siblingBoxes || [];
      const baseClassName = node.props.className || '';
      let latestClassName = baseClassName;

      setIsResizing(true);
      onSmartGuidesChange?.({
        guides: [],
        activeBox: initialBox,
        badgeText: `${Math.round(initialBox.width)} × ${Math.round(initialBox.height)} px`,
        mode: 'resize',
      });

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const dx = (moveEvent.clientX - startClientX) / safeZoom;
        const dy = (moveEvent.clientY - startClientY) / safeZoom;
        const proposed: RectBox = {
          ...initialBox,
          width:
            direction === 'e' || direction === 'se'
              ? initialBox.width + dx
              : initialBox.width,
          height:
            direction === 's' || direction === 'se'
              ? initialBox.height + dy
              : initialBox.height,
        };

        const snap = computeResizeSmartGuides(
          proposed,
          direction,
          fallbackParentBox,
          siblingBoxes,
          8
        );

        const nextWidth =
          direction === 'e' || direction === 'se' ? snap.snappedRect.width : null;
        const nextHeight =
          direction === 's' || direction === 'se' ? snap.snappedRect.height : null;

        latestClassName = applySizeClassesToClassName(
          baseClassName,
          nextWidth,
          nextHeight
        );

        onResizeNode(id, latestClassName, false);
        onSmartGuidesChange?.({
          guides: snap.guides,
          activeBox: snap.snappedRect,
          badgeText: `${Math.round(snap.snappedRect.width)} × ${Math.round(snap.snappedRect.height)} px`,
          mode: 'resize',
        });
      };

      const handlePointerUp = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerUp);
        setIsResizing(false);
        onSmartGuidesChange?.(null);
        if (latestClassName !== baseClassName) {
          onResizeNode(id, latestClassName, true);
        }
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerUp);
    },
    [id, node, nodes, zoom, canvasViewportRef, onResizeNode, onSmartGuidesChange]
  );

  const resizeHandles = canShowResizeHandles ? (
    <>
      <span
        data-testid="resize-handle-e"
        data-resize-handle="e"
        role="separator"
        aria-orientation="vertical"
        aria-label="Zmień szerokość elementu"
        title="Przeciągnij, aby zmienić szerokość (z przyciąganiem)"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => startResize('e', e)}
        className="absolute top-1/2 -right-1.5 -translate-y-1/2 z-30 w-2.5 h-6 rounded-full bg-white border-2 border-blue-600 shadow-sm hover:bg-blue-50 cursor-ew-resize select-none"
      />
      <span
        data-testid="resize-handle-s"
        data-resize-handle="s"
        role="separator"
        aria-orientation="horizontal"
        aria-label="Zmień wysokość elementu"
        title="Przeciągnij, aby zmienić wysokość (z przyciąganiem)"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => startResize('s', e)}
        className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 z-30 w-6 h-2.5 rounded-full bg-white border-2 border-blue-600 shadow-sm hover:bg-blue-50 cursor-ns-resize select-none"
      />
      <span
        data-testid="resize-handle-se"
        data-resize-handle="se"
        role="presentation"
        aria-label="Zmień szerokość i wysokość elementu"
        title="Przeciągnij, aby zmienić rozmiar (z przyciąganiem)"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => startResize('se', e)}
        className="absolute -right-1.5 -bottom-1.5 z-30 w-3 h-3 rounded-sm bg-blue-600 border-2 border-white shadow-sm hover:scale-110 transition-transform cursor-nwse-resize select-none"
      />
    </>
  ) : null;

  const dragHandle = canShowDragHandle ? (
    <span
      data-drag-handle="true"
      aria-hidden="true"
      title="Przeciągnij, aby zmienić kolejność"
      className="absolute -top-2.5 right-2 z-30 inline-flex items-center justify-center w-5 h-5 rounded-md bg-white border border-slate-200 text-slate-500 shadow-sm hover:text-blue-600 hover:border-blue-300 hover:bg-blue-50 cursor-grab active:cursor-grabbing opacity-0 pointer-events-none transition-opacity duration-150 select-none"
    >
      <GripVertical className="w-3.5 h-3.5 pointer-events-none" />
    </span>
  ) : null;

  const renderedChildNodes = node.children.map((childId) => (
    <CanvasNode
      key={childId}
      id={childId}
      nodes={nodes}
      selectedId={selectedId}
      selectedIds={selectedIds}
      previewMode={previewMode}
      showGuides={showGuides}
      highlightedNodeId={highlightedNodeId}
      matchingSearchIds={matchingSearchIds}
      themeVars={themeVars}
      onSelect={onSelect}
      onMoveNode={onMoveNode}
      onDropNewComponent={onDropNewComponent}
      onDropCardPreset={onDropCardPreset}
      onDropNewIcon={onDropNewIcon}
      onDropSavedComponent={onDropSavedComponent}
      onDropAsset={onDropAsset}
      canvasViewportRef={canvasViewportRef}
      zoom={zoom}
      onSmartGuidesChange={onSmartGuidesChange}
      onResizeNode={onResizeNode}
    />
  ));

  if (
    !isRoot &&
    node.sourceLibrary === 'mui-v9' &&
    node.materialMeta?.componentTag
  ) {
    return (
      <div
        ref={attachRef}
        {...dndDataProps}
        data-source-library="mui-v9"
        onClick={handleClick}
        className={`${editorOutlineClass} ${guideOutlineClass} ${hoverDragHandleClass} ${dragStateClass} ${dropIndicatorClass} relative`.trim()}
      >
        {dragHandle}
        {resizeHandles}
        <MaterialMuiNodeView node={node} themeVars={themeVars}>
          {renderedChildNodes}
        </MaterialMuiNodeView>
      </div>
    );
  }

  switch (node.type) {
    case 'Container':
    case 'Grid':
      return (
        <div
          ref={attachRef}
          {...dndDataProps}
          className={baseClassName}
          onClick={handleClick}
        >
          {dragHandle}
          {resizeHandles}
          {node.children.length === 0 && !previewMode && isRoot && (
            <div
              data-testid="empty-canvas-cue"
              className={`flex-1 flex flex-col items-center justify-center min-h-[420px] px-6 py-12 text-center border-2 border-dashed rounded-xl transition-colors pointer-events-none select-none col-span-full ${
                isOverShallow
                  ? 'border-blue-400 bg-blue-50/60'
                  : 'border-slate-300/90 bg-slate-50/50'
              }`}
            >
              <div
                className={`w-12 h-12 rounded-xl border flex items-center justify-center mb-4 transition-colors ${
                  isOverShallow
                    ? 'bg-blue-100 border-blue-300 text-blue-700'
                    : 'bg-white border-slate-200 text-slate-600 shadow-xs'
                }`}
              >
                <Layers className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-semibold text-slate-800 mb-1.5">
                {isOverShallow
                  ? 'Upuść element na płótno'
                  : 'Płótno jest jeszcze puste'}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm leading-relaxed mb-3">
                Przeciągnij elementy z lewego panelu na obszar roboczy, aby rozpocząć budowanie interfejsu.
              </p>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-600">
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Wybierz lub przeciągnij komponent z panelu po lewej</span>
              </div>
            </div>
          )}
          {node.children.length === 0 && !previewMode && !isRoot && (
            <span className="text-xs text-slate-400 pointer-events-none select-none italic col-span-full">
              {node.type === 'Grid' ? 'Pusty grid' : 'Pusty kontener'} (
              {node.name || node.id})
            </span>
          )}
          {renderedChildNodes}
        </div>
      );
    case 'Heading':
      return (
        <h2
          ref={attachRef}
          {...dndDataProps}
          className={baseClassName}
          onClick={handleClick}
        >
          {dragHandle}
          {resizeHandles}
          {node.content}
        </h2>
      );
    case 'Text':
      return (
        <p
          ref={attachRef}
          {...dndDataProps}
          className={baseClassName}
          onClick={handleClick}
        >
          {dragHandle}
          {resizeHandles}
          {node.content}
        </p>
      );
    case 'Badge':
      return (
        <span
          ref={attachRef}
          {...dndDataProps}
          className={baseClassName}
          onClick={handleClick}
        >
          {dragHandle}
          {resizeHandles}
          {node.content}
        </span>
      );
    case 'Button':
      return (
        <button
          ref={attachRef}
          type="button"
          {...dndDataProps}
          className={baseClassName}
          onClick={handleClick}
        >
          {dragHandle}
          {resizeHandles}
          {node.content}
        </button>
      );
    case 'Input': {
      if (previewMode) {
        return (
          <input
            ref={attachRef}
            {...dndDataProps}
            className={baseClassName}
            placeholder={node.props.placeholder}
            readOnly={false}
          />
        );
      }
      const { outerClassName, innerClassName } = splitOuterLayoutClasses(
        node.props.className
      );
      return (
        <div
          ref={attachRef}
          {...dndDataProps}
          onClick={handleClick}
          className={`${outerClassName} relative ${hoverDragHandleClass} ${dragStateClass}`.trim()}
        >
          {dragHandle}
          {resizeHandles}
          <input
            className={`${innerClassName} ${editorOutlineClass} ${guideOutlineClass} ${dropIndicatorClass}`.trim()}
            placeholder={node.props.placeholder}
            readOnly
          />
        </div>
      );
    }
    case 'Image': {
      if (imgError || !node.props.src) {
        return (
          <div
            ref={attachRef}
            {...dndDataProps}
            onClick={handleClick}
            className={`${baseClassName} bg-slate-100 border border-slate-200 flex flex-col items-center justify-center gap-1.5 text-slate-400 min-h-[120px]`.trim()}
          >
            {dragHandle}
            {resizeHandles}
            <ImageIcon className="w-6 h-6" />
            <span className="text-xs font-medium text-slate-500">
              {node.name || 'Obraz niedostępny'}
            </span>
          </div>
        );
      }
      if (previewMode) {
        return (
          <img
            ref={attachRef}
            {...dndDataProps}
            className={baseClassName}
            src={node.props.src}
            alt={node.name || 'Element graficzny'}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
          />
        );
      }
      const { outerClassName, innerClassName } = splitOuterLayoutClasses(
        node.props.className
      );
      return (
        <div
          ref={attachRef}
          {...dndDataProps}
          onClick={handleClick}
          className={`${outerClassName} relative ${hoverDragHandleClass} ${dragStateClass}`.trim()}
        >
          {dragHandle}
          {resizeHandles}
          <img
            className={`${innerClassName} ${editorOutlineClass} ${guideOutlineClass} ${dropIndicatorClass}`.trim()}
            src={node.props.src}
            alt={node.name || 'Element graficzny'}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
          />
        </div>
      );
    }
    case 'Icon': {
      const IconComponent = getLucideIcon(node.props.iconName);
      const { wrapperClassName, iconClassName } = splitIconClasses(
        node.props.className
      );
      return (
        <span
          ref={attachRef}
          {...dndDataProps}
          data-icon-name={node.props.iconName || 'Star'}
          onClick={handleClick}
          className={`${wrapperClassName} ${editorOutlineClass} ${guideOutlineClass} ${hoverDragHandleClass} ${dragStateClass} ${dropIndicatorClass}`.trim()}
        >
          {dragHandle}
          {resizeHandles}
          <IconComponent className={iconClassName} aria-hidden="true" />
        </span>
      );
    }
    default:
      return null;
  }
});
