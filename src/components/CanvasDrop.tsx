import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDragLayer } from 'react-dnd';
import { DND_ITEM_TYPE, type NodesMap } from '../types/editor';
import { canPlaceLayer, dropAxis, dropPositionAt, edgeScroll, gapDistance, type Point } from '../utils/canvasDrop';
import { isContainerNodeType, type DropPosition } from '../utils/editorLogic';
import { computeDragSmartGuides, type ActiveSmartGuidesState, type RectBox } from '../utils/smartGuides';

export function toViewportRelativeBox(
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

export function collectContainerAndSiblingBoxes(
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

interface DropTarget {
  element: HTMLElement;
  id: string;
  rect: DOMRect;
  position: DropPosition;
  axis: ReturnType<typeof dropAxis>;
  valid: boolean;
}

// Resolve a gap to its nearest sibling edge instead of appending to the parent.
function findGapTarget(container: HTMLElement, point: Point) {
  const axis = dropAxis(getComputedStyle(container));
  let nearest: HTMLElement | null = null;
  let distance = 24;
  for (const child of container.children) {
    if (!(child instanceof container.ownerDocument.defaultView!.HTMLElement) || !child.dataset.nodeId) continue;
    const gap = gapDistance(point, child.getBoundingClientRect(), axis.horizontal);
    if (gap < distance) {
      nearest = child;
      distance = gap;
    }
  }
  return nearest;
}

/** One hit test for the full tree. An invalid child never falls through to its parent. */
export function resolveCanvasDrop(
  viewport: HTMLElement | null | undefined,
  nodes: NodesMap,
  point: Point | null,
  dragId?: string
): DropTarget | null {
  if (!viewport || !point) return null;
  const doc = viewport.ownerDocument;
  const element = doc.elementFromPoint(point.x, point.y);
  // A page's own body can be shorter than the iframe, or have a margin.
  const hit = element === doc.documentElement && viewport === doc.body
    ? viewport : element?.closest<HTMLElement>('[data-node-id]');
  if (!hit || !viewport.contains(hit)) return null;

  const targetFor = (element: HTMLElement): DropTarget | null => {
    const id = element.dataset.nodeId;
    if (!id || !nodes[id] || !element.parentElement) return null;
    const rect = element.getBoundingClientRect();
    const axis = dropAxis(getComputedStyle(element.parentElement));
    const position = id === 'root' ? 'inside' :
      dropPositionAt(point, rect, axis, isContainerNodeType(nodes[id].type));
    return { element, id, rect, axis, position, valid: canPlaceLayer(nodes, dragId, id, position) };
  };

  const target = targetFor(hit);
  if (target?.position === 'inside' && nodes[target.id].children.length) {
    const child = findGapTarget(hit, point);
    if (child) return targetFor(child);
  }
  return target;
}

interface DragPoint extends Point {
  dragId?: string;
}

interface CanvasDragProps {
  nodes: NodesMap;
  canvasViewportRef?: React.RefObject<HTMLDivElement | null>;
  zoom?: number;
  onSmartGuidesChange?: (state: ActiveSmartGuidesState | null) => void;
  onMoveNode: (dragId: string, targetId: string, position: DropPosition) => void;
}

export function usePointerDrag({ nodes, canvasViewportRef, onMoveNode }: CanvasDragProps) {
  const [pointer, setPointer] = useState<DragPoint | null>(null);
  const cleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanup.current?.(), [nodes]);

  const start = React.useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse' || !event.isPrimary || !(event.target instanceof Element)) return;
    const handle = event.target.closest<HTMLElement>('[data-drag-handle]');
    const dragId = handle?.parentElement?.dataset.nodeId;
    if (!handle || !dragId) return;
    event.preventDefault();
    event.stopPropagation();
    cleanup.current?.();
    const { pointerId, clientX, clientY } = event;
    try {
      handle.setPointerCapture(pointerId);
    } catch {
      // Some stylus drivers release implicit capture before pointerdown returns.
    }
    let moved = false;

    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      if (!moved && Math.hypot(e.clientX - clientX, e.clientY - clientY) < 5) return;
      moved = true;
      setPointer({ dragId, x: e.clientX, y: e.clientY });
    };
    const finish = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      cancel();
      if (!moved || e.type !== 'pointerup') return;
      const point = { x: e.clientX, y: e.clientY };
      const target = resolveCanvasDrop(canvasViewportRef?.current, nodes, point, dragId);
      if (target?.valid) onMoveNode(dragId, target.id, target.position);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel();
    };
    const cancel = () => {
      cleanup.current = null;
      setPointer(null);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('keydown', escape);
      handle.removeEventListener('lostpointercapture', finish);
      if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    window.addEventListener('blur', cancel);
    window.addEventListener('keydown', escape);
    handle.addEventListener('lostpointercapture', finish);
    cleanup.current = cancel;
  }, [nodes, canvasViewportRef, onMoveNode]);

  return { start, pointer };
}

function getDragGuides(
  viewport: HTMLDivElement,
  target: DropTarget,
  point: DragPoint,
  nodes: NodesMap,
  zoom: number
): ActiveSmartGuidesState | null {
  const { id, position, rect } = target;
  const parentId = position === 'inside' ? id : nodes[id].parentId || 'root';
  const boxes = collectContainerAndSiblingBoxes(parentId, point.dragId, nodes, viewport, zoom);
  if (!boxes) return null;
  const viewportRect = viewport.getBoundingClientRect();
  const dragged = point.dragId
    ? viewport.querySelector<HTMLElement>(`[data-node-id="${point.dragId}"]`)?.getBoundingClientRect()
    : null;
  const width = dragged ? dragged.width / zoom : Math.min(rect.width / zoom, 180);
  const height = dragged ? dragged.height / zoom : Math.min(rect.height / zoom, 48);
  const virtualDragBox = {
    left: (point.x - viewportRect.left) / zoom - width / 2,
    top: (point.y - viewportRect.top) / zoom - height / 2,
    width,
    height,
  };
  const snap = computeDragSmartGuides(virtualDragBox, boxes.parentBox, boxes.siblingBoxes, 12);
  if (snap.guides.length) return { guides: snap.guides, activeBox: snap.snappedRect, mode: 'drag' };
  const targetBox = toViewportRelativeBox(rect, viewportRect, zoom, id);
  const siblings = boxes.siblingBoxes.filter(s => s.id !== id);
  const { guides } = computeDragSmartGuides(targetBox, boxes.parentBox, siblings, 8);
  return { guides, activeBox: targetBox, mode: 'drag' };
}

export function CanvasDropPreview({
  nodes, canvasViewportRef, zoom = 1, onSmartGuidesChange, pointer,
}: CanvasDragProps & { pointer: DragPoint | null }) {
  const desktop = useDragLayer<DragPoint | null, { id?: string }>(monitor => {
    const point = monitor.getClientOffset();
    if (!point) return null;
    return { ...point, dragId: monitor.getItemType() === DND_ITEM_TYPE ? monitor.getItem()?.id : undefined };
  });
  const point = pointer ?? desktop;
  const [target, setTarget] = useState<DropTarget | null>(null);
  const viewport = canvasViewportRef?.current;
  const pane = viewport?.parentElement;

  useLayoutEffect(() => {
    if (!viewport || !pane || !point) {
      setTarget(null);
      return;
    }
    let frame = 0;
    const update = () => {
      const next = resolveCanvasDrop(viewport, nodes, point, point.dragId);
      setTarget(next);
      onSmartGuidesChange?.(!pointer && next?.valid
        ? getDragGuides(viewport, next, point, nodes, zoom > 0 ? zoom : 1)
        : null);
      const bounds = pane.getBoundingClientRect();
      if (point.x < bounds.left || point.x > bounds.right || point.y < bounds.top || point.y > bounds.bottom) return;
      const dx = edgeScroll(point.x, bounds.left, bounds.width);
      const dy = edgeScroll(point.y, bounds.top, bounds.height);
      if (!dx && !dy) return;
      frame = requestAnimationFrame(() => {
        const { scrollLeft, scrollTop } = pane;
        pane.scrollBy({ left: dx, top: dy, behavior: 'instant' });
        if (pane.scrollLeft !== scrollLeft || pane.scrollTop !== scrollTop) update();
      });
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, [viewport, pane, point, pointer, nodes, zoom, onSmartGuidesChange]);

  useLayoutEffect(() => () => onSmartGuidesChange?.(null), [onSmartGuidesChange]);
  useLayoutEffect(() => {
    if (!target?.valid) return;
    target.element.dataset.dropPosition = target.position;
    return () => { delete target.element.dataset.dropPosition; };
  }, [target]);

  if (!target || !point || !pane) return null;
  const { position, rect, axis, id, valid } = target;
  const bounds = pane.getBoundingClientRect();
  const end = (position === 'after') !== axis.reverse;
  const inside = position === 'inside' || !valid;
  const labels = { before: 'Before', after: 'After', inside: 'Inside' };
  const label = valid ? labels[position] : target.element.dataset.locked ? 'Locked' : 'Cannot place here';
  const color = valid ? '#2563eb' : '#b45309';

  // Portal coordinates stay in physical pixels at every canvas zoom.
  return createPortal(
    <div
      data-testid="canvas-drop-indicator"
      data-drop-position={valid ? position : 'invalid'}
      data-target-id={id}
      className="fixed pointer-events-none overflow-hidden z-50"
      style={{ top: bounds.top, left: bounds.left, width: bounds.width, height: bounds.height }}
    >
      <div
        className="absolute rounded-sm"
        style={{
          left: rect.left - bounds.left + (!inside && axis.horizontal ? (end ? rect.width : 0) - 1.5 : 0),
          top: rect.top - bounds.top + (!inside && !axis.horizontal ? (end ? rect.height : 0) - 1.5 : 0),
          width: inside || !axis.horizontal ? rect.width : 3,
          height: inside || axis.horizontal ? rect.height : 3,
          background: inside ? color + '12' : color,
          border: inside ? `2px dashed ${color}` : undefined,
        }}
      />
      <div
        role="status"
        className="absolute truncate rounded-md px-2 py-1 text-[11px] font-semibold text-white shadow-md"
        style={{
          background: color,
          maxWidth: 'min(200px, 94%)',
          left: Math.max(4, Math.min(point.x - bounds.left + 12, bounds.width - 206)),
          top: Math.max(4, point.y - bounds.top - (pointer ? 68 : 40)),
        }}
      >
        {label} · {nodes[id]?.name || nodes[id]?.type}
      </div>
    </div>,
    document.body
  );
}
