import type { EditorNode, NodesMap } from '../types/editor';
import {
  JUSTIFY_CONTENT_CLASSES,
  centerNodeInParent,
  clearNodeAlignment,
  getNodeAlignmentState,
  isContainerNodeType,
  setNodeHorizontalAlignment,
  setNodeVerticalAlignment,
  type HorizontalAlign,
  type VerticalAlign,
} from './editorLogic';

export type DistributeSpaceMode = 'horizontal' | 'vertical' | 'evenly';

export interface DistributeTargetInfo {
  containerId: string;
  containerName: string;
  childCount: number;
  activeMode: DistributeSpaceMode | '';
  isMultiSelectScope: boolean;
}

export interface MultiAlignmentSummary {
  canAlign: boolean;
  alignableIds: string[];
  layoutLabel: string;
  horizontal: HorizontalAlign | '';
  vertical: VerticalAlign | '';
  hasAnyAlignment: boolean;
}

/**
 * Returns true if the node itself or any of its ancestors is locked.
 * Root canvas is never locked so the user always has a safe fallback.
 */
export const isNodeLockedInTree = (
  nodes: NodesMap,
  nodeId: string
): boolean => {
  if (!nodeId || nodeId === 'root') return false;
  let curr: string | null | undefined = nodeId;
  const visited = new Set<string>();
  while (curr && curr !== 'root') {
    if (visited.has(curr)) break;
    visited.add(curr);
    const node: EditorNode | undefined = nodes[curr];
    if (!node) break;
    if (node.locked) return true;
    curr = node.parentId;
  }
  return false;
};

/**
 * Immutably toggles the locked state on a non-root node.
 */
export const toggleNodeLockInTree = (
  prev: NodesMap,
  nodeId: string
): NodesMap => {
  if (nodeId === 'root') return prev;
  const target = prev[nodeId];
  if (!target) return prev;

  const nextLocked = !Boolean(target.locked);
  const nextNode: EditorNode = { ...target };
  if (nextLocked) {
    nextNode.locked = true;
  } else {
    delete nextNode.locked;
  }

  return {
    ...prev,
    [nodeId]: nextNode,
  };
};

/**
 * Strips any locked nodes (and descendants of locked containers) from a selection list,
 * falling back to ['root'] if nothing remains selected.
 */
export const filterUnlockedSelectionIds = (
  nodes: NodesMap,
  selectedIds: string[]
): string[] => {
  const remaining = selectedIds.filter(
    (id) => Boolean(nodes[id]) && (id === 'root' || !isNodeLockedInTree(nodes, id))
  );
  return remaining.length > 0 ? remaining : ['root'];
};

export const getAlignableNodeIds = (
  nodes: NodesMap,
  selectedIds: string[]
): string[] =>
  selectedIds.filter((id) => {
    if (id === 'root') return false;
    const node = nodes[id];
    if (!node || !node.parentId || !nodes[node.parentId]) return false;
    return !isNodeLockedInTree(nodes, id);
  });

export const getMultiAlignmentSummary = (
  nodes: NodesMap,
  selectedIds: string[]
): MultiAlignmentSummary => {
  const alignableIds = getAlignableNodeIds(nodes, selectedIds);
  if (alignableIds.length === 0) {
    return {
      canAlign: false,
      alignableIds: [],
      layoutLabel: '',
      horizontal: '',
      vertical: '',
      hasAnyAlignment: false,
    };
  }

  const states = alignableIds.map((id) => {
    const node = nodes[id];
    const parent = node.parentId ? nodes[node.parentId] : undefined;
    return getNodeAlignmentState(
      node.props.className || '',
      parent?.props.className || ''
    );
  });

  const first = states[0];
  const sharedHoriz = states.every((s) => s.horizontal === first.horizontal)
    ? first.horizontal
    : '';
  const sharedVert = states.every((s) => s.vertical === first.vertical)
    ? first.vertical
    : '';
  const sharedLayout = states.every((s) => s.layoutKind === first.layoutKind)
    ? first.layoutKind
    : 'mixed';
  const hasAnyAlignment = states.some((s) => Boolean(s.horizontal || s.vertical));

  return {
    canAlign: true,
    alignableIds,
    layoutLabel:
      alignableIds.length > 1
        ? `${alignableIds.length} elem. · ${sharedLayout}`
        : sharedLayout,
    horizontal: sharedHoriz,
    vertical: sharedVert,
    hasAnyAlignment,
  };
};

export const alignSelectedNodesInTree = (
  prev: NodesMap,
  selectedIds: string[],
  axis: 'horizontal' | 'vertical',
  align: HorizontalAlign | VerticalAlign | ''
): NodesMap => {
  const alignableIds = getAlignableNodeIds(prev, selectedIds);
  if (alignableIds.length === 0) return prev;

  let changed = false;
  const next: NodesMap = { ...prev };

  for (const id of alignableIds) {
    const node = prev[id];
    const parent = node.parentId ? prev[node.parentId] : undefined;
    const currClass = node.props.className || '';
    const parentClass = parent?.props.className || '';
    const nextClass =
      axis === 'horizontal'
        ? setNodeHorizontalAlignment(
            currClass,
            parentClass,
            align as HorizontalAlign | ''
          )
        : setNodeVerticalAlignment(
            currClass,
            parentClass,
            align as VerticalAlign | ''
          );
    if (nextClass !== currClass) {
      changed = true;
      next[id] = {
        ...node,
        props: {
          ...node.props,
          className: nextClass,
        },
      };
    }
  }

  return changed ? next : prev;
};

export const centerSelectedNodesInTree = (
  prev: NodesMap,
  selectedIds: string[]
): NodesMap => {
  const alignableIds = getAlignableNodeIds(prev, selectedIds);
  if (alignableIds.length === 0) return prev;

  let changed = false;
  const next: NodesMap = { ...prev };

  for (const id of alignableIds) {
    const node = prev[id];
    const parent = node.parentId ? prev[node.parentId] : undefined;
    const currClass = node.props.className || '';
    const nextClass = centerNodeInParent(
      currClass,
      parent?.props.className || ''
    );
    if (nextClass !== currClass) {
      changed = true;
      next[id] = {
        ...node,
        props: {
          ...node.props,
          className: nextClass,
        },
      };
    }
  }

  return changed ? next : prev;
};

export const clearSelectedNodesAlignmentInTree = (
  prev: NodesMap,
  selectedIds: string[]
): NodesMap => {
  const alignableIds = getAlignableNodeIds(prev, selectedIds);
  if (alignableIds.length === 0) return prev;

  let changed = false;
  const next: NodesMap = { ...prev };

  for (const id of alignableIds) {
    const node = prev[id];
    const currClass = node.props.className || '';
    const nextClass = clearNodeAlignment(currClass);
    if (nextClass !== currClass) {
      changed = true;
      next[id] = {
        ...node,
        props: {
          ...node.props,
          className: nextClass,
        },
      };
    }
  }

  return changed ? next : prev;
};

export const detectActiveDistributeMode = (
  containerClassName = ''
): DistributeSpaceMode | '' => {
  const tokens = containerClassName.split(/\s+/).filter(Boolean);
  if (tokens.includes('justify-evenly')) return 'evenly';
  if (tokens.includes('justify-between')) {
    if (tokens.includes('flex-col') || tokens.includes('flex-col-reverse')) {
      return 'vertical';
    }
    if (tokens.includes('flex') || tokens.includes('flex-row')) {
      return 'horizontal';
    }
  }
  return '';
};

export const resolveDistributeTarget = (
  nodes: NodesMap,
  selectedIds: string[]
): DistributeTargetInfo | null => {
  const validIds = selectedIds.filter((id) => Boolean(nodes[id]));
  if (validIds.length === 0) return null;

  const buildInfo = (
    containerId: string,
    isMultiSelectScope: boolean
  ): DistributeTargetInfo | null => {
    const container = nodes[containerId];
    if (!container || !isContainerNodeType(container.type)) return null;
    if (containerId !== 'root' && isNodeLockedInTree(nodes, containerId)) {
      return null;
    }
    const visibleChildren = container.children.filter(
      (cid) => Boolean(nodes[cid]) && !nodes[cid].hidden
    );
    if (visibleChildren.length < 2) return null;
    return {
      containerId,
      containerName: container.name || container.type,
      childCount: visibleChildren.length,
      activeMode: detectActiveDistributeMode(container.props.className || ''),
      isMultiSelectScope,
    };
  };

  if (validIds.length > 1) {
    const nonRoot = validIds.filter((id) => id !== 'root');
    const parentIds = new Set(
      nonRoot
        .map((id) => nodes[id]?.parentId)
        .filter((pid): pid is string => Boolean(pid && nodes[pid]))
    );
    if (parentIds.size === 1) {
      const [sharedParentId] = Array.from(parentIds);
      return buildInfo(sharedParentId, true);
    }
    return null;
  }

  const single = nodes[validIds[0]];
  if (!single) return null;

  // Prefer distributing children if a container with >= 2 children is selected
  if (isContainerNodeType(single.type)) {
    const selfInfo = buildInfo(single.id, false);
    if (selfInfo) return selfInfo;
  }

  // Otherwise distribute siblings inside the selected node's parent container
  if (single.parentId) {
    return buildInfo(single.parentId, false);
  }

  return null;
};

const HORIZ_AUTO_MARGINS = new Set(['mr-auto', 'ml-auto', 'mx-auto']);
const VERT_AUTO_MARGINS = new Set(['mt-auto', 'mb-auto', 'my-auto']);
const JUSTIFY_SET = new Set<string>(JUSTIFY_CONTENT_CLASSES);
const FLEX_DIR_CONFLICT_SET = new Set([
  'flex-row',
  'flex-col',
  'flex-row-reverse',
  'flex-col-reverse',
  'grid',
  'block',
]);

export const distributeSpaceInTree = (
  prev: NodesMap,
  selectedIds: string[],
  mode: DistributeSpaceMode | 'clear'
): NodesMap => {
  const target = resolveDistributeTarget(prev, selectedIds);
  if (!target) return prev;

  const container = prev[target.containerId];
  if (!container) return prev;

  const currentTokens = (container.props.className || '')
    .split(/\s+/)
    .filter(Boolean);

  let nextTokens: string[];
  let clearChildMarginSet: Set<string> | null = null;

  if (mode === 'clear') {
    nextTokens = currentTokens.filter(
      (t) =>
        t !== 'justify-between' &&
        t !== 'justify-evenly' &&
        t !== 'justify-around'
    );
  } else if (mode === 'horizontal') {
    nextTokens = currentTokens.filter(
      (t) =>
        !JUSTIFY_SET.has(t) &&
        !FLEX_DIR_CONFLICT_SET.has(t) &&
        !t.startsWith('grid-cols-')
    );
    if (!nextTokens.includes('flex')) nextTokens.push('flex');
    nextTokens.push('flex-row', 'justify-between');
    clearChildMarginSet = HORIZ_AUTO_MARGINS;
  } else if (mode === 'vertical') {
    nextTokens = currentTokens.filter(
      (t) =>
        !JUSTIFY_SET.has(t) &&
        !FLEX_DIR_CONFLICT_SET.has(t) &&
        !t.startsWith('grid-cols-')
    );
    if (!nextTokens.includes('flex')) nextTokens.push('flex');
    nextTokens.push('flex-col', 'justify-between');
    const hasHeight = nextTokens.some(
      (t) => t.startsWith('h-') || t.startsWith('min-h-')
    );
    if (!hasHeight) {
      nextTokens.push('min-h-[280px]');
    }
    clearChildMarginSet = VERT_AUTO_MARGINS;
  } else {
    // 'evenly': preserve flex-col / flex-row axis if present, else default to flex-row
    nextTokens = currentTokens.filter(
      (t) =>
        !JUSTIFY_SET.has(t) &&
        t !== 'grid' &&
        t !== 'block' &&
        !t.startsWith('grid-cols-')
    );
    const hasDir = nextTokens.some(
      (t) =>
        t === 'flex-row' ||
        t === 'flex-col' ||
        t === 'flex-row-reverse' ||
        t === 'flex-col-reverse'
    );
    if (!nextTokens.includes('flex')) nextTokens.push('flex');
    if (!hasDir) nextTokens.push('flex-row');
    nextTokens.push('justify-evenly');
    clearChildMarginSet = nextTokens.includes('flex-col')
      ? VERT_AUTO_MARGINS
      : HORIZ_AUTO_MARGINS;
  }

  const nextContainerClass = nextTokens.join(' ');
  const next: NodesMap = {
    ...prev,
    [container.id]: {
      ...container,
      props: {
        ...container.props,
        className: nextContainerClass,
      },
    },
  };

  let changed = nextContainerClass !== (container.props.className || '');

  if (clearChildMarginSet) {
    for (const childId of container.children) {
      const child = prev[childId];
      if (!child || isNodeLockedInTree(prev, childId)) continue;
      const childClass = child.props.className || '';
      const filteredChildClass = childClass
        .split(/\s+/)
        .filter((t) => t && !clearChildMarginSet!.has(t))
        .join(' ');
      if (filteredChildClass !== childClass) {
        changed = true;
        next[childId] = {
          ...child,
          props: {
            ...child.props,
            className: filteredChildClass,
          },
        };
      }
    }
  }

  return changed ? next : prev;
};

export type BulkDistributeAxis = 'horizontal' | 'vertical';

export const BULK_DISTRIBUTE_GAP_OPTIONS = [
  { token: '', label: 'Auto' },
  { token: 'gap-2', label: '8px' },
  { token: 'gap-4', label: '16px' },
  { token: 'gap-6', label: '24px' },
  { token: 'gap-8', label: '32px' },
] as const;

export interface BulkDistributeInfo {
  canBulkDistribute: boolean;
  selectedCount: number;
  sharedParentId: string | null;
  sharedParentName: string;
  activeAxis: BulkDistributeAxis | '';
  currentGapToken: string;
  reason?: string;
}

const GAP_TOKEN_RE = /^gap-(?:\d+(?:\.\d+)?|\[[^\]]+\])$/;

export const detectActiveBulkDistributeAxis = (
  containerClassName = ''
): BulkDistributeAxis | '' => {
  const tokens = containerClassName.split(/\s+/).filter(Boolean);
  if (!tokens.includes('justify-evenly')) return '';
  if (tokens.includes('flex-col') || tokens.includes('flex-col-reverse')) {
    return 'vertical';
  }
  if (tokens.includes('flex') || tokens.includes('flex-row')) {
    return 'horizontal';
  }
  return '';
};

export const resolveBulkDistributeInfo = (
  nodes: NodesMap,
  selectedIds: string[]
): BulkDistributeInfo => {
  const unlockedNonRoot = selectedIds.filter(
    (id) => id !== 'root' && Boolean(nodes[id]) && !isNodeLockedInTree(nodes, id)
  );

  if (unlockedNonRoot.length < 2) {
    return {
      canBulkDistribute: false,
      selectedCount: unlockedNonRoot.length,
      sharedParentId: null,
      sharedParentName: '',
      activeAxis: '',
      currentGapToken: '',
      reason: 'Shift+Klik min. 2 elem.',
    };
  }

  const parentIds = new Set(
    unlockedNonRoot
      .map((id) => nodes[id]?.parentId)
      .filter((pid): pid is string => Boolean(pid && nodes[pid]))
  );

  if (parentIds.size !== 1) {
    return {
      canBulkDistribute: false,
      selectedCount: unlockedNonRoot.length,
      sharedParentId: null,
      sharedParentName: '',
      activeAxis: '',
      currentGapToken: '',
      reason: 'Wymagany wspólny kontener',
    };
  }

  const [sharedParentId] = Array.from(parentIds);
  const parent = nodes[sharedParentId];
  if (
    !parent ||
    !isContainerNodeType(parent.type) ||
    (sharedParentId !== 'root' && isNodeLockedInTree(nodes, sharedParentId))
  ) {
    return {
      canBulkDistribute: false,
      selectedCount: unlockedNonRoot.length,
      sharedParentId: null,
      sharedParentName: '',
      activeAxis: '',
      currentGapToken: '',
      reason: 'Kontener jest zablokowany',
    };
  }

  const parentClass = parent.props.className || '';
  const tokens = parentClass.split(/\s+/).filter(Boolean);
  const currentGapToken = tokens.find((t) => GAP_TOKEN_RE.test(t)) || '';

  return {
    canBulkDistribute: true,
    selectedCount: unlockedNonRoot.length,
    sharedParentId,
    sharedParentName: parent.name || parent.type,
    activeAxis: detectActiveBulkDistributeAxis(parentClass),
    currentGapToken,
  };
};

export const bulkDistributeSelectedNodesInTree = (
  prev: NodesMap,
  selectedIds: string[],
  axis: BulkDistributeAxis | 'clear',
  options?: { gapClass?: string }
): NodesMap => {
  const info = resolveBulkDistributeInfo(prev, selectedIds);
  if (!info.canBulkDistribute || !info.sharedParentId) return prev;

  const container = prev[info.sharedParentId];
  if (!container) return prev;

  const currentTokens = (container.props.className || '')
    .split(/\s+/)
    .filter(Boolean);

  let nextTokens: string[];
  let clearMarginSet: Set<string> | null = null;

  if (axis === 'clear') {
    nextTokens = currentTokens.filter(
      (t) =>
        t !== 'justify-evenly' &&
        t !== 'justify-between' &&
        t !== 'justify-around'
    );
  } else {
    nextTokens = currentTokens.filter(
      (t) =>
        !JUSTIFY_SET.has(t) &&
        !FLEX_DIR_CONFLICT_SET.has(t) &&
        !t.startsWith('grid-cols-')
    );
    if (!nextTokens.includes('flex')) nextTokens.push('flex');

    if (axis === 'horizontal') {
      nextTokens.push('flex-row', 'justify-evenly');
      clearMarginSet = HORIZ_AUTO_MARGINS;
    } else {
      nextTokens.push('flex-col', 'justify-evenly');
      const hasHeight = nextTokens.some(
        (t) => t.startsWith('h-') || t.startsWith('min-h-')
      );
      if (!hasHeight) {
        nextTokens.push('min-h-[320px]');
      }
      clearMarginSet = VERT_AUTO_MARGINS;
    }
  }

  if (options && typeof options.gapClass === 'string') {
    nextTokens = nextTokens.filter((t) => !GAP_TOKEN_RE.test(t));
    if (options.gapClass.trim()) {
      nextTokens.push(options.gapClass.trim());
    }
  }

  const nextContainerClass = nextTokens.join(' ');
  const next: NodesMap = {
    ...prev,
    [container.id]: {
      ...container,
      props: {
        ...container.props,
        className: nextContainerClass,
      },
    },
  };

  let changed = nextContainerClass !== (container.props.className || '');

  if (clearMarginSet) {
    for (const nodeId of selectedIds) {
      const child = prev[nodeId];
      if (!child || isNodeLockedInTree(prev, nodeId)) continue;
      const childClass = child.props.className || '';
      const filteredChildClass = childClass
        .split(/\s+/)
        .filter((t) => t && !clearMarginSet!.has(t))
        .join(' ');
      if (filteredChildClass !== childClass) {
        changed = true;
        next[nodeId] = {
          ...child,
          props: {
            ...child.props,
            className: filteredChildClass,
          },
        };
      }
    }
  }

  return changed ? next : prev;
};

