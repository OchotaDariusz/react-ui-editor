import React, { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useDrag, useDrop } from 'react-dnd';
import { ArrowLeft, GripVertical, Image as ImageIcon, Layers } from 'lucide-react';
import {
  DND_ASSET_TYPE,
  DND_ITEM_TYPE,
  DND_LIBRARY_COMPONENT_TYPE,
  DND_NEW_CARD_PRESET_TYPE,
  DND_NEW_COMPONENT_TYPE,
  DND_NEW_ICON_TYPE,
  DND_SAVED_COMPONENT_TYPE,
  type ImportedAsset,
  type NodeBlueprint,
  type NodesMap,
  type NodeType,
  type ThemeVariable,
} from '../types/editor';
import { getLucideIcon } from '../constants/lucideIcons';
import { CodeBlockPreview } from './CodeBlockPreview';
import {
  CanvasDropPreview,
  collectContainerAndSiblingBoxes,
  resolveCanvasDrop,
  toViewportRelativeBox,
  usePointerDrag,
} from './CanvasDrop';
import {
  isNodeHiddenInTree,
  splitIconClasses,
  splitOuterLayoutClasses,
  type DropPosition,
} from '../utils/editorLogic';
import {
  applySizeClassesToClassName,
  computeProposedResizeRect,
  computeResizeSmartGuides,
  extractTailwindSizeTokens,
  formatResizeBadgeText,
  isHorizontalHandle,
  isVerticalHandle,
  type ActiveSmartGuidesState,
  type RectBox,
  type ResizeHandleDirection,
} from '../utils/smartGuides';
import { getSafeDomMetadataAttrs, inlineReactStyle } from '../utils/elementMetadata';
import { containerTag, headingTag, textTag } from '../utils/pageRendering';
import { isNodeLockedInTree } from '../utils/alignAndLock';
import { canInlineEditNode } from '../utils/studioEnhancements';
import { canvasClassName } from '../utils/responsiveCanvas';

const MaterialMuiNodeView = React.lazy(() =>
  import('./MaterialNodeRenderer').then(module => ({ default: module.MaterialMuiNodeView }))
);

interface DragItem {
  id?: string;
  parentId?: string | null;
  type?: NodeType;
  newComponentType?: NodeType;
  isCardPreset?: boolean;
  iconName?: string;
  savedBlueprint?: NodeBlueprint;
  libraryBlueprint?: NodeBlueprint;
  asset?: ImportedAsset;
}

interface LayerProps {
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
  canvasViewportRef?: React.RefObject<HTMLDivElement | null>;
  zoom?: number;
  onSmartGuidesChange?: (state: ActiveSmartGuidesState | null) => void;
  onResizeNode?: (
    nodeId: string,
    nextClassName: string,
    commit: boolean
  ) => void;
  onCommitInlineEdit?: (nodeId: string, nextContent: string) => void;
  onEditCode?: (nodeId: string) => void;
}

interface CanvasNodeProps extends LayerProps {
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
  onDropLibraryComponent?: (
    blueprint: NodeBlueprint,
    targetId: string,
    position: DropPosition
  ) => void;
  onDropAsset: (
    asset: ImportedAsset,
    targetId: string,
    position: DropPosition
  ) => void;
}

// Register only the canvas root. Child drop targets would let React DnD fall
// through from an invalid nested layer to an unrelated ancestor.
export const CanvasNode = memo(function CanvasNode(props: CanvasNodeProps) {
  const { nodes, previewMode, canvasViewportRef } = props;
  const { start, pointer } = usePointerDrag(props);
  // HTML5Backend batches hover updates until the next frame, but decides the
  // native cursor immediately. Use the actual event during that gap.
  const dragPoint = useRef<{ x: number; y: number } | null>(null);
  const trackPoint = useCallback((event: React.DragEvent<HTMLElement>) => {
    dragPoint.current = { x: event.clientX, y: event.clientY };
  }, []);
  const [{ isOver }, drop] = useDrop<DragItem, void, { isOver: boolean }>({
    accept: [
      DND_ITEM_TYPE,
      DND_NEW_COMPONENT_TYPE,
      DND_NEW_CARD_PRESET_TYPE,
      DND_NEW_ICON_TYPE,
      DND_SAVED_COMPONENT_TYPE,
      DND_LIBRARY_COMPONENT_TYPE,
      DND_ASSET_TYPE,
    ],
    canDrop: (item, monitor) => {
      if (previewMode) return false;
      const dragId = monitor.getItemType() === DND_ITEM_TYPE ? item.id : undefined;
      const point = dragPoint.current ?? monitor.getClientOffset();
      return Boolean(resolveCanvasDrop(canvasViewportRef?.current, nodes, point, dragId)?.valid);
    },
    drop: (item, monitor) => {
      if (previewMode || monitor.didDrop()) return;
      const type = monitor.getItemType();
      const dragId = type === DND_ITEM_TYPE ? item.id : undefined;
      const target = resolveCanvasDrop(canvasViewportRef?.current, nodes, dragPoint.current ?? monitor.getClientOffset(), dragId);
      if (!target?.valid) return;
      const { id, position } = target;
      if (type === DND_NEW_COMPONENT_TYPE && item.newComponentType) {
        props.onDropNewComponent?.(item.newComponentType, id, position);
      } else if (type === DND_NEW_CARD_PRESET_TYPE && item.isCardPreset) {
        props.onDropCardPreset?.(id, position);
      } else if (type === DND_NEW_ICON_TYPE && item.iconName) {
        props.onDropNewIcon(item.iconName, id, position);
      } else if (type === DND_SAVED_COMPONENT_TYPE && item.savedBlueprint) {
        props.onDropSavedComponent(item.savedBlueprint, id, position);
      } else if (type === DND_LIBRARY_COMPONENT_TYPE && item.libraryBlueprint) {
        (props.onDropLibraryComponent ?? props.onDropSavedComponent)(item.libraryBlueprint, id, position);
      } else if (type === DND_ASSET_TYPE && item.asset) {
        props.onDropAsset(item.asset, id, position);
      } else if (dragId) {
        props.onMoveNode(dragId, id, position);
      }
    },
    collect: monitor => ({ isOver: monitor.isOver() }),
  });

  return (
    <>
      <CanvasLayer
        {...props}
        rootDrop={previewMode ? undefined : drop}
        onGripDown={previewMode ? undefined : start}
        trackPoint={previewMode ? undefined : trackPoint}
        isOver={isOver}
      />
      {!previewMode && (pointer || isOver) && <CanvasDropPreview {...props} pointer={pointer} />}
    </>
  );
});

interface CanvasLayerProps extends LayerProps {
  rootDrop?: (element: HTMLElement | null) => void;
  onGripDown?: React.PointerEventHandler<HTMLElement>;
  trackPoint?: React.DragEventHandler<HTMLElement>;
  isOver?: boolean;
}

const CanvasLayer = memo(function CanvasLayer({
  rootDrop,
  onGripDown,
  trackPoint,
  isOver,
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
  canvasViewportRef,
  zoom = 1,
  onSmartGuidesChange,
  onResizeNode,
  onCommitInlineEdit,
  onEditCode,
}: CanvasLayerProps) {
  const node = nodes[id];
  const isLocked = id !== 'root' && isNodeLockedInTree(nodes, id);
  const elementRef = useRef<HTMLElement | null>(null);
  // A fixed-size touch target belongs above the selection, within the artboard.
  useLayoutEffect(() => {
    const element = elementRef.current;
    const viewport = canvasViewportRef?.current;
    if (previewMode || selectedId !== id || !element || !viewport) return;
    const handle = element.querySelector<HTMLElement>(':scope > [data-drag-handle]');
    if (!handle || !window.matchMedia('(pointer: coarse)').matches) return;
    const room = element.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
    handle.style.setProperty('--grip-offset', `${Math.min(32, Math.max(0, room - 1))}px`);
  }, [canvasViewportRef, previewMode, id, selectedId, zoom, nodes]);

  const inlineInputRef = useRef<HTMLInputElement | null>(null);
  const isResizingRef = useRef(false);
  const activeResizeCleanupRef = useRef<(() => void) | null>(null);
  const [imgError, setImgError] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [isInlineEditing, setIsInlineEditing] = useState(false);
  const [inlineDraft, setInlineDraft] = useState('');

  useEffect(() => {
    if (!isInlineEditing) return;
    const timer = window.setTimeout(() => {
      inlineInputRef.current?.focus();
      inlineInputRef.current?.select();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [isInlineEditing]);

  useEffect(() => {
    return () => {
      activeResizeCleanupRef.current?.();
      activeResizeCleanupRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (previewMode && isInlineEditing) {
      setIsInlineEditing(false);
    }
  }, [previewMode, isInlineEditing]);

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
      canDrag: () =>
        !previewMode &&
        id !== 'root' &&
        !isResizing &&
        !isResizingRef.current &&
        !isLocked &&
        !isInlineEditing,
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
      isInlineEditing,
      onSmartGuidesChange,
    ]
  );

  const attachRef = useCallback(
    (el: HTMLElement | null) => {
      elementRef.current = el;
      drag(!previewMode && !isLocked && id !== 'root' ? el : null);
      rootDrop?.(el);
    },
    [drag, rootDrop, id, previewMode, isLocked]
  );

  const startResize = useCallback(
    (direction: ResizeHandleDirection, e: React.PointerEvent<HTMLSpanElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const handleEl = e.currentTarget;
      const pointerId = e.pointerId;
      try {
        handleEl.setPointerCapture?.(pointerId);
      } catch {
        // Synthetic pointer events may not carry active pointer ids
      }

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

      isResizingRef.current = true;
      setIsResizing(true);
      onSmartGuidesChange?.({
        guides: [],
        activeBox: initialBox,
        badgeText: formatResizeBadgeText(
          initialBox.width,
          initialBox.height,
          baseClassName
        ),
        mode: 'resize',
      });

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const dx = (moveEvent.clientX - startClientX) / safeZoom;
        const dy = (moveEvent.clientY - startClientY) / safeZoom;
        const proposed = computeProposedResizeRect(initialBox, direction, dx, dy);

        const snap = computeResizeSmartGuides(
          proposed,
          direction,
          fallbackParentBox,
          siblingBoxes,
          8
        );

        const nextWidth = isHorizontalHandle(direction)
          ? snap.snappedRect.width
          : null;
        const nextHeight = isVerticalHandle(direction)
          ? snap.snappedRect.height
          : null;

        latestClassName = applySizeClassesToClassName(
          baseClassName,
          nextWidth,
          nextHeight,
          {
            useTailwindScale: moveEvent.shiftKey,
            useStudioSize: nodes.root.projectStyle?.uiFramework === 'bootstrap' || nodes.root.projectStyle?.uiFramework === 'material',
          }
        );

        onResizeNode(id, latestClassName, false);
        const liveDomRect = el.getBoundingClientRect();
        const overlayBox: RectBox = {
          ...snap.snappedRect,
          width: isHorizontalHandle(direction)
            ? snap.snappedRect.width
            : Math.round(Math.max(snap.snappedRect.width, liveDomRect.width / safeZoom)),
          height: isVerticalHandle(direction)
            ? snap.snappedRect.height
            : Math.round(Math.max(snap.snappedRect.height, liveDomRect.height / safeZoom)),
        };
        onSmartGuidesChange?.({
          guides: snap.guides,
          activeBox: overlayBox,
          badgeText: formatResizeBadgeText(
            overlayBox.width,
            overlayBox.height,
            latestClassName
          ),
          mode: 'resize',
        });
      };

      const detachListeners = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerUp);
        try {
          if (handleEl.hasPointerCapture?.(pointerId)) {
            handleEl.releasePointerCapture(pointerId);
          }
        } catch {
          // Ignore release errors on synthetic events
        }
        activeResizeCleanupRef.current = null;
      };

      const handlePointerUp = () => {
        detachListeners();
        isResizingRef.current = false;
        setIsResizing(false);
        onSmartGuidesChange?.(null);
        if (latestClassName !== baseClassName) {
          onResizeNode(id, latestClassName, true);
        }
      };

      activeResizeCleanupRef.current?.();
      activeResizeCleanupRef.current = detachListeners;
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerUp);
    },
    [id, node, nodes, zoom, canvasViewportRef, onResizeNode, onSmartGuidesChange]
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
      ? '[@media(hover:hover)]:[&:hover:not(:has([data-node-id]:hover))>[data-drag-handle]]:opacity-100 [@media(hover:hover)]:[&:hover:not(:has([data-node-id]:hover))>[data-drag-handle]]:pointer-events-auto'
      : '';

  const dragStateClass = !previewMode && isDragging ? 'opacity-40' : '';

  const rootFillClass = isRoot ? 'flex-1' : '';
  const guideOutlineClass =
    !previewMode && showGuides
      ? isRoot
        ? 'outline-1 outline-dashed outline-indigo-400/75 -outline-offset-2'
        : 'outline-1 outline-dashed outline-indigo-400/75 -outline-offset-1'
      : '';
  const baseClassName =
    `${canvasClassName(node.props.className)} ${rootFillClass} ${editorOutlineClass} ${guideOutlineClass} ${hoverDragHandleClass} ${dragStateClass}`.trim();

  const dndDataProps = {
    ...getSafeDomMetadataAttrs(node.htmlAttrs),
    style: inlineReactStyle(node.htmlAttrs?.style),
    'data-node-id': id,
    'data-node-type': node.type,
    'data-selected': isSelected ? 'true' : undefined,
    'data-locked': isLocked ? 'true' : undefined,
    'data-search-highlighted': isSearchHighlighted ? 'true' : undefined,
    'data-search-match': isSearchMatch ? 'true' : undefined,
    'data-guides': !previewMode && showGuides ? 'on' : undefined,
    onPointerDownCapture: onGripDown,
    onDragEnterCapture: trackPoint,
    onDragOverCapture: trackPoint,
    onDropCapture: trackPoint,
    draggable: isLocked ? false : undefined,
  };

  const canShowResizeHandles =
    !previewMode &&
    !isRoot &&
    !isLocked &&
    isSelected &&
    !isMultiSelected &&
    Boolean(onResizeNode);

  const stopResizeDragCollision = (e: React.DragEvent<HTMLSpanElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const resizeHandleSpecs: Array<{
    direction: ResizeHandleDirection;
    role: 'separator' | 'presentation';
    orientation?: 'horizontal' | 'vertical';
    ariaLabel: string;
    title: string;
    className: string;
  }> = [
    {
      direction: 'n',
      role: 'separator',
      orientation: 'horizontal',
      ariaLabel: 'Zmień wysokość elementu od góry',
      title: 'Przeciągnij górną krawędź, aby zmienić wysokość (Shift = skala Tailwind)',
      className:
        'left-1/2 -top-1.5 -translate-x-1/2 w-6 max-w-[45%] h-2.5 rounded-full bg-white border-2 border-blue-600 hover:bg-blue-50 hover:scale-105 cursor-ns-resize',
    },
    {
      direction: 'e',
      role: 'separator',
      orientation: 'vertical',
      ariaLabel: 'Zmień szerokość elementu od prawej',
      title: 'Przeciągnij prawą krawędź, aby zmienić szerokość (Shift = skala Tailwind)',
      className:
        'top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-6 max-h-[45%] rounded-full bg-white border-2 border-blue-600 hover:bg-blue-50 hover:scale-105 cursor-ew-resize',
    },
    {
      direction: 's',
      role: 'separator',
      orientation: 'horizontal',
      ariaLabel: 'Zmień wysokość elementu od dołu',
      title: 'Przeciągnij dolną krawędź, aby zmienić wysokość (Shift = skala Tailwind)',
      className:
        'left-1/2 -bottom-1.5 -translate-x-1/2 w-6 max-w-[45%] h-2.5 rounded-full bg-white border-2 border-blue-600 hover:bg-blue-50 hover:scale-105 cursor-ns-resize',
    },
    {
      direction: 'w',
      role: 'separator',
      orientation: 'vertical',
      ariaLabel: 'Zmień szerokość elementu od lewej',
      title: 'Przeciągnij lewą krawędź, aby zmienić szerokość (Shift = skala Tailwind)',
      className:
        'top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-6 max-h-[45%] rounded-full bg-white border-2 border-blue-600 hover:bg-blue-50 hover:scale-105 cursor-ew-resize',
    },
    {
      direction: 'nw',
      role: 'presentation',
      ariaLabel: 'Zmień szerokość i wysokość od lewego górnego rogu',
      title: 'Przeciągnij róg, aby zmienić szerokość i wysokość',
      className:
        '-left-1.5 -top-1.5 w-3 h-3 rounded-sm bg-blue-600 border-2 border-white hover:scale-110 cursor-nwse-resize',
    },
    {
      direction: 'ne',
      role: 'presentation',
      ariaLabel: 'Zmień szerokość i wysokość od prawego górnego rogu',
      title: 'Przeciągnij róg, aby zmienić szerokość i wysokość',
      className:
        '-right-1.5 -top-1.5 w-3 h-3 rounded-sm bg-blue-600 border-2 border-white hover:scale-110 cursor-nesw-resize',
    },
    {
      direction: 'sw',
      role: 'presentation',
      ariaLabel: 'Zmień szerokość i wysokość od lewego dolnego rogu',
      title: 'Przeciągnij róg, aby zmienić szerokość i wysokość',
      className:
        '-left-1.5 -bottom-1.5 w-3 h-3 rounded-sm bg-blue-600 border-2 border-white hover:scale-110 cursor-nesw-resize',
    },
    {
      direction: 'se',
      role: 'presentation',
      ariaLabel: 'Zmień szerokość i wysokość elementu',
      title: 'Przeciągnij róg, aby zmienić szerokość i wysokość (Shift = skala Tailwind)',
      className:
        '-right-1.5 -bottom-1.5 w-3 h-3 rounded-sm bg-blue-600 border-2 border-white hover:scale-110 cursor-nwse-resize',
    },
  ];

  const resizeHandles = canShowResizeHandles ? (
    <>
      {resizeHandleSpecs.map((spec) => (
        <span
          key={spec.direction}
          data-testid={`resize-handle-${spec.direction}`}
          data-resize-handle={spec.direction}
          draggable={false}
          onDragStart={stopResizeDragCollision}
          role={spec.role}
          aria-orientation={spec.orientation}
          aria-label={spec.ariaLabel}
          title={spec.title}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => startResize(spec.direction, e)}
          className={`absolute z-30 shadow-sm transition-transform select-none touch-none ${spec.className}`}
        />
      ))}
    </>
  ) : null;

  const dragHandle = canShowDragHandle ? (
    <span
      data-drag-handle="true"
      aria-hidden="true"
      title="Drag to move layer"
      style={{ zoom: zoom > 0 ? 1 / zoom : 1 }}
      className={`absolute -top-2.5 ${canShowResizeHandles ? 'right-4' : 'right-2'} z-30 inline-flex items-center justify-center w-5 h-5 rounded-md bg-white border border-slate-200 text-slate-500 shadow-sm hover:text-blue-600 hover:border-blue-300 hover:bg-blue-50 cursor-grab active:cursor-grabbing touch-none transition-opacity duration-150 select-none pointer-coarse:size-9 pointer-coarse:-top-[var(--grip-offset,8px)] pointer-coarse:right-[min(1rem,15%)] pointer-coarse:[&>svg]:size-5 ${isSelected && !isDragging ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
    >
      <GripVertical className="w-3.5 h-3.5 pointer-events-none" />
    </span>
  ) : null;

  const renderedChildNodes = node.children.map((childId) => (
    <CanvasLayer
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
      canvasViewportRef={canvasViewportRef}
      zoom={zoom}
      onSmartGuidesChange={onSmartGuidesChange}
      onResizeNode={onResizeNode}
      onCommitInlineEdit={onCommitInlineEdit}
      onEditCode={onEditCode}
    />
  ));

  const handleDoubleClickInline = (e: React.MouseEvent) => {
    if (!canInlineEditNode(nodes, id, previewMode) || !onCommitInlineEdit) {
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    onSelect(id, false);
    setInlineDraft(node.content || '');
    setIsInlineEditing(true);
  };

  const commitInlineDraft = () => {
    setIsInlineEditing(false);
    if (onCommitInlineEdit) {
      onCommitInlineEdit(id, inlineDraft);
    }
  };

  const inlineEditOverlay = isInlineEditing ? (
    <input
      ref={inlineInputRef}
      type="text"
      data-testid={`inline-edit-input-${id}`}
      aria-label={`Edytuj tekst warstwy ${node.name || node.type}`}
      value={inlineDraft}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onChange={(e) => setInlineDraft(e.target.value)}
      onBlur={commitInlineDraft}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          commitInlineDraft();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setIsInlineEditing(false);
          setInlineDraft(node.content || '');
        }
      }}
      className="w-full min-w-[90px] bg-white/95 text-slate-900 px-1.5 py-0.5 rounded border-2 border-blue-600 shadow-sm focus:outline-none font-inherit text-inherit"
    />
  ) : null;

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
        onDoubleClick={handleDoubleClickInline}
        className={`${baseClassName} relative`.trim()}
      >
        {dragHandle}
        {resizeHandles}
        {isInlineEditing ? (
          inlineEditOverlay
        ) : (
          <React.Suspense fallback={<span aria-busy>{node.content || node.name}</span>}>
            <MaterialMuiNodeView node={node} themeVars={themeVars}>
              {renderedChildNodes}
            </MaterialMuiNodeView>
          </React.Suspense>
        )}
      </div>
    );
  }

  switch (node.type) {
    case 'CodeBlock':
      return (
        <div
          ref={attachRef}
          {...dndDataProps}
          className={`${baseClassName} relative`}
          onClick={handleClick}
          onDoubleClick={() => {
            if (!previewMode && !isLocked) onEditCode?.(id);
          }}
        >
          <CodeBlockPreview node={node} />
          {dragHandle}
          {resizeHandles}
          {isSelected && onEditCode && (
            <button
              type="button"
              className="absolute right-2 top-2 rounded bg-slate-900 px-2 py-1 text-xs text-white shadow hover:bg-blue-600"
              onClick={event => { event.stopPropagation(); onEditCode(id); }}
            >
              Edit code
            </button>
          )}
        </div>
      );
    case 'Container':
    case 'Grid': {
      const Container = containerTag(node);
      const expandable = Container === 'details' || Container === 'dialog';
      return (
        <Container
          ref={attachRef}
          open={expandable ? (!previewMode || node.htmlAttrs?.open !== undefined) : undefined}
          onSubmit={event => event.preventDefault()}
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
                isOver
                  ? 'border-blue-400 bg-blue-50/60'
                  : 'border-slate-300/90 bg-slate-50/50'
              }`}
            >
              <div
                className={`w-12 h-12 rounded-xl border flex items-center justify-center mb-4 transition-colors ${
                  isOver
                    ? 'bg-blue-100 border-blue-300 text-blue-700'
                    : 'bg-white border-slate-200 text-slate-600 shadow-xs'
                }`}
              >
                <Layers className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-semibold text-slate-800 mb-1.5">
                {isOver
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
        </Container>
      );
    }
    case 'Heading':
    case 'Text': {
      const Tag = node.type === 'Heading' ? headingTag(node) : textTag(node);
      return (
        <Tag
          ref={attachRef}
          {...dndDataProps}
          data-inline-editing={isInlineEditing ? 'true' : undefined}
          title={node.htmlAttrs?.title ?? (!previewMode && !isLocked
            ? 'Kliknij dwukrotnie, aby edytować tekst na płótnie'
            : undefined)}
          className={baseClassName}
          onClick={event => {
            if (Tag === 'a' || Tag === 'label' || (!previewMode && Tag === 'summary')) event.preventDefault();
            handleClick(event);
          }}
          onDoubleClick={handleDoubleClickInline}
        >
          {dragHandle}
          {resizeHandles}
          {isInlineEditing ? inlineEditOverlay : node.content}
        </Tag>
      );
    }
    case 'Badge': {
      const { widthToken, heightToken } = extractTailwindSizeTokens(
        node.props.className
      );
      const needsBlockDisplay =
        (widthToken || heightToken) &&
        !/(?:^|\s)(?:block|inline-block|flex|inline-flex|grid|inline-grid)(?:\s|$)/.test(
          node.props.className || ''
        );
      return (
        <span
          ref={attachRef}
          {...dndDataProps}
          data-inline-editing={isInlineEditing ? 'true' : undefined}
          title={node.htmlAttrs?.title ?? (
            !previewMode && !isLocked
              ? 'Kliknij dwukrotnie, aby edytować tekst na płótnie'
              : undefined
          )}
          className={`${needsBlockDisplay ? 'inline-block ' : ''}${baseClassName}`.trim()}
          onClick={handleClick}
          onDoubleClick={handleDoubleClickInline}
        >
          {dragHandle}
          {resizeHandles}
          {isInlineEditing ? inlineEditOverlay : node.content}
        </span>
      );
    }
    case 'Button':
      return (
        <button
          ref={attachRef}
          type="button"
          {...dndDataProps}
          data-inline-editing={isInlineEditing ? 'true' : undefined}
          title={node.htmlAttrs?.title ?? (
            !previewMode && !isLocked
              ? 'Kliknij dwukrotnie, aby edytować tekst na płótnie'
              : undefined
          )}
          className={baseClassName}
          onClick={handleClick}
          onDoubleClick={handleDoubleClickInline}
        >
          {dragHandle}
          {resizeHandles}
          {isInlineEditing ? inlineEditOverlay : node.content}
        </button>
      );
    case 'Input': {
      if (previewMode) {
        return (
          <input
            type={node.htmlAttrs?.type}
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
          className={`${canvasClassName(outerClassName)} relative ${hoverDragHandleClass} ${dragStateClass}`.trim()}
        >
          {dragHandle}
          {resizeHandles}
          <input
            type={node.htmlAttrs?.type}
            className={`${canvasClassName(innerClassName)} ${editorOutlineClass} ${guideOutlineClass}`.trim()}
            placeholder={node.props.placeholder}
            readOnly
          />
        </div>
      );
    }
    case 'Image': {
      const hasExplicitHeight = Boolean(
        extractTailwindSizeTokens(node.props.className).heightToken ||
          /(?:^|\s)min-h-/.test(node.props.className || '')
      );
      if (imgError || !node.props.src) {
        return (
          <div
            ref={attachRef}
            {...dndDataProps}
            onClick={handleClick}
            className={`${baseClassName} bg-slate-100 border border-slate-200 flex flex-col items-center justify-center gap-1.5 text-slate-400 ${hasExplicitHeight ? '' : 'min-h-[120px]'}`.trim()}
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
            alt={node.htmlAttrs?.alt ?? (node.name || 'Element graficzny')}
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
          className={`${canvasClassName(outerClassName)} relative ${hoverDragHandleClass} ${dragStateClass}`.trim()}
        >
          {dragHandle}
          {resizeHandles}
          <img
            className={`${canvasClassName(innerClassName)} ${editorOutlineClass} ${guideOutlineClass}`.trim()}
            src={node.props.src}
            alt={node.htmlAttrs?.alt ?? (node.name || 'Element graficzny')}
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
          className={`${canvasClassName(wrapperClassName)} ${editorOutlineClass} ${guideOutlineClass} ${hoverDragHandleClass} ${dragStateClass}`.trim()}
        >
          {dragHandle}
          {resizeHandles}
          <IconComponent className={canvasClassName(iconClassName)} aria-hidden="true" />
        </span>
      );
    }
    default:
      return null;
  }
});
