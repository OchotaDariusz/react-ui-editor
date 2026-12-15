import type { NodesMap } from '../types/editor';
import { canPlaceLayer } from './canvasDrop';
import type { DropPosition } from './editorLogic';

export type MoveLayer = (id: string, targetId: string, position: DropPosition) => void;

export function siblingMove(nodes: NodesMap, id: string, direction: -1 | 1) {
  const parentId = nodes[id]?.parentId;
  if (!parentId) return;
  const siblings = nodes[parentId]?.children;
  if (!siblings) return;
  const index = siblings.indexOf(id);
  if (index < 0) return;
  const targetId = siblings[index + direction];
  const position: DropPosition = direction === -1 ? 'before' : 'after';
  if (targetId && canPlaceLayer(nodes, id, targetId, position)) return { targetId, position };
}

export function layerDestinations(nodes: NodesMap, id: string) {
  const targets: { id: string; label: string; positions: DropPosition[] }[] = [];
  const visit = (targetId: string, depth: number) => {
    const node = nodes[targetId];
    if (!node || id === targetId || node.hidden || node.locked) return;
    const positions = (['inside', 'before', 'after'] as const).filter(
      (position) => canPlaceLayer(nodes, id, targetId, position)
    );
    if (positions.length) {
      const prefix = depth ? '  '.repeat(depth - 1) + '↳ ' : '';
      targets.push({ id: targetId, label: prefix + (node.name || node.type), positions });
    }
    node.children.forEach((child) => visit(child, depth + 1));
  };
  visit('root', 0);
  return targets;
}
