import type { EditorNode, NodesMap } from '../types/editor';
import { isNodeLockedInTree } from './alignAndLock';
import { isContainerNodeType } from './editorLogic';

export type AutoLayoutPresetId =
  | 'auto'
  | 'center-stack'
  | 'center-row'
  | 'space-between-row';

export interface ChildDimensionInput {
  width: number;
  height: number;
}

export interface AutoLayoutRecommendation {
  canApply: boolean;
  isLocked: boolean;
  containerId: string;
  containerName: string;
  childCount: number;
  visibleChildCount: number;
  avgWidth: number;
  avgHeight: number;
  measurementSource: 'dom' | 'inferred' | 'empty';
  direction: 'flex-row' | 'flex-col';
  justify: 'justify-center' | 'justify-between' | 'justify-start';
  align: 'items-center' | 'items-start' | 'items-stretch';
  gap: 'gap-2' | 'gap-3' | 'gap-4' | 'gap-6';
  wrap: boolean;
  classes: string[];
  classSummary: string;
  reason: string;
  isAlreadyApplied: boolean;
}

const COMPACT_NODE_TYPES = new Set<EditorNode['type']>([
  'Button',
  'Badge',
  'Icon',
]);

const TEXT_BLOCK_NODE_TYPES = new Set<EditorNode['type']>([
  'Heading',
  'Text',
]);

const TAILWIND_SCALE_PX = (token: string): number | null => {
  const num = Number(token);
  if (Number.isFinite(num) && num >= 0) return num * 4;
  return null;
};

/**
 * Estimates a node's rendered width and height (px) purely from its type,
 * content length, and Tailwind sizing utilities. Used as a deterministic fallback
 * when live DOM measurements are unavailable (e.g., unit tests or hidden nodes).
 */
export const inferNodeDimensions = (
  node: EditorNode
): { width: number; height: number } => {
  const cls = node.props.className || '';
  const tokens = cls.split(/\s+/).filter(Boolean);
  const contentLen = (node.content || node.props.content || '').trim().length;

  let width = 220;
  let height = 44;

  switch (node.type) {
    case 'Button':
      width = Math.min(260, Math.max(96, contentLen * 8 + 44));
      height = 40;
      break;
    case 'Badge':
      width = Math.min(200, Math.max(72, contentLen * 7 + 28));
      height = 26;
      break;
    case 'Icon':
      width = 24;
      height = 24;
      break;
    case 'Input':
      width = 280;
      height = 40;
      break;
    case 'Heading':
      width = Math.min(540, Math.max(180, contentLen * 11));
      height = cls.includes('text-4xl') || cls.includes('text-3xl') ? 48 : 34;
      break;
    case 'Text':
      width = Math.min(520, Math.max(160, contentLen * 7.5));
      height = contentLen > 75 ? 52 : 26;
      break;
    case 'Image':
      width = 320;
      height = 180;
      break;
    case 'Container':
    case 'Grid':
      width = 340;
      height = Math.max(96, node.children.length * 44 + 40);
      break;
  }

  for (const token of tokens) {
    if (token === 'w-full') {
      width = Math.max(width, 420);
    } else if (token.startsWith('w-[') && token.endsWith('px]')) {
      const parsed = Number(token.slice(3, -3));
      if (Number.isFinite(parsed) && parsed > 0) width = parsed;
    } else if (/^w-\d+(\.\d+)?$/.test(token)) {
      const px = TAILWIND_SCALE_PX(token.slice(2));
      if (px !== null && px > 0) width = px;
    }

    if (token.startsWith('h-[') && token.endsWith('px]')) {
      const parsed = Number(token.slice(3, -3));
      if (Number.isFinite(parsed) && parsed > 0) height = parsed;
    } else if (/^h-\d+(\.\d+)?$/.test(token)) {
      const px = TAILWIND_SCALE_PX(token.slice(2));
      if (px !== null && px > 0) height = px;
    }

    if (token === 'max-w-xs') width = Math.min(width, 320);
    if (token === 'max-w-sm') width = Math.min(width, 384);
    if (token === 'max-w-md') width = Math.min(width, 448);
  }

  return {
    width: Math.round(width),
    height: Math.round(height),
  };
};

const isConflictingAutoLayoutToken = (token: string): boolean => {
  if (
    token === 'flex' ||
    token === 'inline-flex' ||
    token === 'grid' ||
    token === 'inline-grid' ||
    token === 'block' ||
    token === 'inline-block' ||
    token === 'flex-row' ||
    token === 'flex-col' ||
    token === 'flex-row-reverse' ||
    token === 'flex-col-reverse' ||
    token === 'flex-wrap' ||
    token === 'flex-nowrap' ||
    token === 'flex-wrap-reverse'
  ) {
    return true;
  }

  if (
    /^(justify|items|content|place-items|place-content)-/.test(token) ||
    /^gap(-x|-y)?-/.test(token) ||
    /^space-(x|y)-/.test(token) ||
    /^(?:(?:sm|md|lg|xl|2xl):)?grid-cols-/.test(token) ||
    /^(?:(?:sm|md|lg|xl|2xl):)?grid-rows-/.test(token) ||
    /^(?:(?:sm|md|lg|xl|2xl):)?auto-rows-/.test(token)
  ) {
    return true;
  }

  return false;
};

/**
 * Replaces conflicting base layout / Flexbox / Grid tokens while preserving
 * visual styling (padding, margins, colors, borders, radii, shadows, sizing, animations).
 */
export const applyAutoLayoutClasses = (
  existingClassName: string,
  targetClasses: string[]
): string => {
  const preserved = existingClassName
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => !isConflictingAutoLayoutToken(token));

  const seen = new Set<string>(preserved);
  const next = [...preserved];
  for (const cls of targetClasses) {
    if (cls && !seen.has(cls)) {
      seen.add(cls);
      next.push(cls);
    }
  }
  return next.join(' ');
};

export const buildAutoLayoutPresetClasses = (
  preset: Exclude<AutoLayoutPresetId, 'auto'>,
  childCount: number
): string[] => {
  const gapToken = childCount >= 5 ? 'gap-3' : 'gap-4';
  switch (preset) {
    case 'center-stack':
      return ['flex', 'flex-col', 'justify-center', 'items-center', gapToken];
    case 'center-row':
      return [
        'flex',
        'flex-row',
        'flex-wrap',
        'justify-center',
        'items-center',
        gapToken,
      ];
    case 'space-between-row':
      return [
        'flex',
        'flex-row',
        'flex-wrap',
        'justify-between',
        'items-center',
        'gap-4',
      ];
  }
};

const hasAllClasses = (className: string, expected: string[]): boolean => {
  const tokens = new Set(className.split(/\s+/).filter(Boolean));
  return expected.every((cls) => tokens.has(cls));
};

/**
 * Inspects a container's children count, types, and actual (or inferred) dimensions
 * to determine optimal Flexbox layout properties (direction, justify, align, gap, wrap).
 */
export const analyzeContainerAutoLayout = (
  nodes: NodesMap,
  containerId: string,
  domMeasurements?: Record<string, ChildDimensionInput>
): AutoLayoutRecommendation => {
  const container = nodes[containerId];
  const fallbackName = container?.name || 'Kontener';

  if (!container || !isContainerNodeType(container.type)) {
    return {
      canApply: false,
      isLocked: false,
      containerId,
      containerName: fallbackName,
      childCount: 0,
      visibleChildCount: 0,
      avgWidth: 0,
      avgHeight: 0,
      measurementSource: 'empty',
      direction: 'flex-col',
      justify: 'justify-center',
      align: 'items-center',
      gap: 'gap-4',
      wrap: false,
      classes: ['flex', 'flex-col', 'justify-center', 'items-center', 'gap-4'],
      classSummary: 'flex flex-col justify-center items-center gap-4',
      reason: 'Zaznacz kontener lub siatkę, aby użyć Auto-Layout.',
      isAlreadyApplied: false,
    };
  }

  const isLocked = isNodeLockedInTree(nodes, containerId);
  const allChildren = container.children
    .map((id) => nodes[id])
    .filter((child): child is EditorNode => Boolean(child));
  const visibleChildren = allChildren.filter((child) => !child.hidden);
  const visibleCount = visibleChildren.length;

  if (visibleCount === 0) {
    const classes = [
      'flex',
      'flex-col',
      'justify-center',
      'items-center',
      'gap-4',
    ];
    return {
      canApply: !isLocked,
      isLocked,
      containerId,
      containerName: container.name,
      childCount: allChildren.length,
      visibleChildCount: 0,
      avgWidth: 0,
      avgHeight: 0,
      measurementSource: 'empty',
      direction: 'flex-col',
      justify: 'justify-center',
      align: 'items-center',
      gap: 'gap-4',
      wrap: false,
      classes,
      classSummary: classes.join(' '),
      reason: 'Pusty kontener — wyśrodkowany układ gotowy na komponenty.',
      isAlreadyApplied: hasAllClasses(container.props.className || '', classes),
    };
  }

  let usedDomCount = 0;
  const dims = visibleChildren.map((child) => {
    const measured = domMeasurements?.[child.id];
    if (
      measured &&
      Number.isFinite(measured.width) &&
      Number.isFinite(measured.height) &&
      measured.width > 0 &&
      measured.height > 0
    ) {
      usedDomCount += 1;
      return {
        node: child,
        width: Math.round(measured.width),
        height: Math.round(measured.height),
      };
    }
    const inferred = inferNodeDimensions(child);
    return {
      node: child,
      width: inferred.width,
      height: inferred.height,
    };
  });

  const avgWidth = Math.round(
    dims.reduce((sum, item) => sum + item.width, 0) / dims.length
  );
  const avgHeight = Math.round(
    dims.reduce((sum, item) => sum + item.height, 0) / dims.length
  );
  const maxWidth = Math.max(...dims.map((item) => item.width));
  const minHeight = Math.min(...dims.map((item) => item.height));
  const allCompactTypes = visibleChildren.every((child) =>
    COMPACT_NODE_TYPES.has(child.type)
  );
  const hasWideTextBlock = visibleChildren.some(
    (child, idx) =>
      TEXT_BLOCK_NODE_TYPES.has(child.type) && dims[idx].width >= 220
  );
  const hasEditorialStack =
    visibleChildren.some((child) => child.type === 'Heading') &&
    visibleChildren.some((child) => child.type === 'Text');
  const allContainers = visibleChildren.every((child) =>
    isContainerNodeType(child.type)
  );
  const hasActionButton = visibleChildren.some(
    (child) => child.type === 'Button'
  );
  const hasBrandOrLabel = visibleChildren.some(
    (child) =>
      child.type === 'Heading' ||
      child.type === 'Text' ||
      child.type === 'Container'
  );

  let direction: AutoLayoutRecommendation['direction'] = 'flex-col';
  let justify: AutoLayoutRecommendation['justify'] = 'justify-center';
  let align: AutoLayoutRecommendation['align'] = 'items-center';
  let gap: AutoLayoutRecommendation['gap'] = 'gap-4';
  let wrap = false;
  let reason = 'Wyśrodkowany układ Flexbox dopasowany do elementów.';

  if (visibleCount === 1) {
    direction = 'flex-col';
    justify = 'justify-center';
    align = 'items-center';
    gap = 'gap-4';
    wrap = false;
    reason = '1 element — wyśrodkowany w osi pionowej i poziomej.';
  } else if (visibleCount === 2) {
    if (
      !hasEditorialStack &&
      ((allCompactTypes && avgWidth <= 240 && avgHeight <= 88) ||
        (maxWidth <= 240 && avgHeight <= 72))
    ) {
      direction = 'flex-row';
      justify = 'justify-center';
      align = 'items-center';
      gap = 'gap-4';
      wrap = true;
      reason = '2 kompaktowe elementy — wyśrodkowany wiersz Flex.';
    } else if (
      hasActionButton &&
      hasBrandOrLabel &&
      avgHeight <= 80 &&
      !hasWideTextBlock &&
      !hasEditorialStack
    ) {
      direction = 'flex-row';
      justify = 'justify-between';
      align = 'items-center';
      gap = 'gap-4';
      wrap = true;
      reason = '2 elementy nagłówka/akcji — rozłożony pasek poziomy.';
    } else if (allContainers && minHeight >= 110 && avgWidth <= 360) {
      direction = 'flex-row';
      justify = 'justify-center';
      align = 'items-stretch';
      gap = 'gap-6';
      wrap = true;
      reason = '2 karty o zbliżonej wysokości — symetryczny wiersz.';
    } else {
      direction = 'flex-col';
      justify = 'justify-center';
      align = 'items-center';
      gap = 'gap-4';
      wrap = false;
      reason = '2 szerokie bloki — wyśrodkowana kolumna Flex.';
    }
  } else if (visibleCount <= 4) {
    if (
      !hasEditorialStack &&
      !hasWideTextBlock &&
      ((allCompactTypes && avgWidth <= 240 && avgHeight <= 88) ||
        (avgWidth <= 210 && avgHeight <= 84))
    ) {
      direction = 'flex-row';
      justify = 'justify-center';
      align = 'items-center';
      gap = avgWidth <= 64 ? 'gap-3' : 'gap-4';
      wrap = true;
      reason = `${visibleCount} kompaktowe elementy (śr. ${avgWidth}px) — wyśrodkowany wiersz.`;
    } else if (allContainers && minHeight >= 110 && avgWidth <= 340) {
      direction = 'flex-row';
      justify = 'justify-center';
      align = 'items-stretch';
      gap = 'gap-6';
      wrap = true;
      reason = `${visibleCount} sekcje/karty — responsywny wiersz z odstępem gap-6.`;
    } else {
      direction = 'flex-col';
      justify = 'justify-center';
      align = 'items-center';
      gap = 'gap-4';
      wrap = false;
      reason = `${visibleCount} elementy treściowe (śr. ${avgWidth}px) — wyśrodkowana kolumna.`;
    }
  } else {
    if (
      !hasEditorialStack &&
      !hasWideTextBlock &&
      ((allCompactTypes && avgWidth <= 200 && avgHeight <= 76) ||
        (avgWidth <= 180 && avgHeight <= 72))
    ) {
      direction = 'flex-row';
      justify = 'justify-center';
      align = 'items-center';
      gap = 'gap-3';
      wrap = true;
      reason = `${visibleCount} drobnych elementów — zawijany wiersz Flex (gap-3).`;
    } else {
      direction = 'flex-col';
      justify = 'justify-center';
      align = 'items-center';
      gap = 'gap-3';
      wrap = false;
      reason = `${visibleCount} elementów — zwarta wyśrodkowana kolumna (gap-3).`;
    }
  }

  const classes = ['flex', direction];
  if (wrap) classes.push('flex-wrap');
  classes.push(justify, align, gap);

  return {
    canApply: !isLocked,
    isLocked,
    containerId,
    containerName: container.name,
    childCount: allChildren.length,
    visibleChildCount: visibleCount,
    avgWidth,
    avgHeight,
    measurementSource: usedDomCount > 0 ? 'dom' : 'inferred',
    direction,
    justify,
    align,
    gap,
    wrap,
    classes,
    classSummary: classes.join(' '),
    reason,
    isAlreadyApplied: hasAllClasses(container.props.className || '', classes),
  };
};

/**
 * Immutably applies Auto-Layout (or a specific quick Flexbox preset) to a container node.
 */
export const applyAutoLayoutToContainerInTree = (
  prev: NodesMap,
  containerId: string,
  options?: {
    domMeasurements?: Record<string, ChildDimensionInput>;
    preset?: AutoLayoutPresetId;
  }
): NodesMap => {
  const container = prev[containerId];
  if (!container || !isContainerNodeType(container.type)) return prev;
  if (isNodeLockedInTree(prev, containerId)) return prev;

  const preset = options?.preset ?? 'auto';
  const analysis = analyzeContainerAutoLayout(
    prev,
    containerId,
    options?.domMeasurements
  );

  const targetClasses =
    preset === 'auto'
      ? analysis.classes
      : buildAutoLayoutPresetClasses(preset, analysis.visibleChildCount);

  const nextClassName = applyAutoLayoutClasses(
    container.props.className || '',
    targetClasses
  );

  if (nextClassName === (container.props.className || '')) {
    return prev;
  }

  return {
    ...prev,
    [containerId]: {
      ...container,
      props: {
        ...container.props,
        className: nextClassName,
      },
    },
  };
};
