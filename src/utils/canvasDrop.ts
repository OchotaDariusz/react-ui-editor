import type { NodesMap } from '../types/editor';
import { isNodeLockedInTree } from './alignAndLock';
import {
  isContainerNodeType,
  isDescendantOrSelf,
  isNodeHiddenInTree,
  type DropPosition,
} from './editorLogic';

/** A missing drag id denotes a new palette item. A move must actually change the order. */
export function canPlaceLayer(
  nodes: NodesMap,
  dragId: string | undefined,
  targetId: string,
  position: DropPosition
): boolean {
  const target = nodes[targetId];
  if (!target || isNodeLockedInTree(nodes, targetId) || isNodeHiddenInTree(nodes, targetId)) {
    return false;
  }
  const parent = position === 'inside' ? target : target.parentId && nodes[target.parentId];
  if (!parent || !isContainerNodeType(parent.type)) return false;
  const index = position === 'inside' ? parent.children.length : parent.children.indexOf(targetId);
  if (index < 0) return false;
  if (dragId === undefined) return true;

  const source = nodes[dragId];
  if (!source?.parentId || dragId === 'root' || isDescendantOrSelf(nodes, targetId, dragId)) {
    return false;
  }
  if (isNodeLockedInTree(nodes, dragId) || isNodeHiddenInTree(nodes, dragId)) return false;
  const from = nodes[source.parentId]?.children.indexOf(dragId) ?? -1;
  if (from < 0) return false;
  const to = index + (position === 'after' ? 1 : 0);
  return source.parentId !== parent.id || (to !== from && to !== from + 1);
}

export type Point = { x: number; y: number };
type Bounds = Pick<DOMRect, 'top' | 'left' | 'width' | 'height'>;
type Layout = Pick<CSSStyleDeclaration, 'display' | 'flexDirection' | 'direction' | 'gridTemplateColumns'>;

// Read the resolved layout after breakpoint and framework styles have been applied.
export function dropAxis(layout: Layout) {
  const flex = layout.display.endsWith('flex');
  const grid = layout.display.endsWith('grid');
  const horizontal = (flex && layout.flexDirection.startsWith('row')) ||
    (grid && layout.gridTemplateColumns.trim().split(/\s+/).length > 1);
  const reverse = (horizontal && layout.direction === 'rtl') !==
    (flex && layout.flexDirection.endsWith('-reverse'));
  return { horizontal, reverse };
}

export function dropPositionAt(
  point: Point,
  rect: Bounds,
  axis: ReturnType<typeof dropAxis>,
  container: boolean
): DropPosition {
  const distance = axis.horizontal ? point.x - rect.left : point.y - rect.top;
  const size = axis.horizontal ? rect.width : rect.height;
  // Cap the edge zones so large sections retain a usable center for nesting.
  const edge = Math.min(28, size * 0.25);
  if (container && distance >= edge && distance <= size - edge) return 'inside';
  return (distance < size / 2) !== axis.reverse ? 'before' : 'after';
}

/** Only edges in line with the pointer should attract a drop in a gap. */
export function gapDistance(point: Point, rect: Bounds, horizontal: boolean) {
  if (!rect.width || !rect.height) return Infinity;
  const x = point.x - rect.left;
  const y = point.y - rect.top;
  if (horizontal && y >= 0 && y <= rect.height) return Math.min(Math.abs(x), Math.abs(x - rect.width));
  if (!horizontal && x >= 0 && x <= rect.width) return Math.min(Math.abs(y), Math.abs(y - rect.height));
  return Infinity;
}

/** Signed per-frame delta, increasing toward the nearest edge of the scroll pane. */
export function edgeScroll(point: number, start: number, size: number) {
  const offset = point - start;
  if (offset < 0 || offset > size || size <= 0) return 0;
  const zone = Math.min(48, size / 4);
  const proximity = Math.max(0, 1 - Math.min(offset, size - offset) / zone);
  const delta = Math.round(14 * proximity ** 2);
  return delta && offset < size / 2 ? -delta : delta;
}
