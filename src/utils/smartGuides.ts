export interface RectBox {
  id?: string;
  label?: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export type ResizeHandleDirection =
  | 'n'
  | 'e'
  | 's'
  | 'w'
  | 'ne'
  | 'nw'
  | 'se'
  | 'sw';

export interface SnapGuideLine {
  id: string;
  orientation: 'vertical' | 'horizontal';
  /** Coordinate along perpendicular axis (x for vertical line, y for horizontal line) */
  position: number;
  /** Start coordinate along line axis (y1 for vertical, x1 for horizontal) */
  start: number;
  /** End coordinate along line axis (y2 for vertical, x2 for horizontal) */
  end: number;
  source: 'parent' | 'sibling';
  kind: 'edge' | 'center';
  label: string;
}

export interface SmartSnapResult {
  snappedRect: RectBox;
  guides: SnapGuideLine[];
  snappedX: boolean;
  snappedY: boolean;
}

export interface ActiveSmartGuidesState {
  guides: SnapGuideLine[];
  activeBox?: RectBox;
  badgeText?: string;
  mode: 'drag' | 'resize';
}

export const DEFAULT_SNAP_THRESHOLD_PX = 6;
export const MIN_RESIZE_WIDTH_PX = 24;
export const MIN_RESIZE_HEIGHT_PX = 20;

interface AnchorTarget {
  value: number;
  source: 'parent' | 'sibling';
  kind: 'edge' | 'center';
  label: string;
  spanStart: number;
  spanEnd: number;
}

function getVerticalTargets(
  parentRect: RectBox,
  siblingRects: RectBox[]
): AnchorTarget[] {
  const targets: AnchorTarget[] = [
    {
      value: parentRect.left,
      source: 'parent',
      kind: 'edge',
      label: 'Rodzic L',
      spanStart: parentRect.top,
      spanEnd: parentRect.top + parentRect.height,
    },
    {
      value: parentRect.left + parentRect.width / 2,
      source: 'parent',
      kind: 'center',
      label: 'Środek X',
      spanStart: parentRect.top,
      spanEnd: parentRect.top + parentRect.height,
    },
    {
      value: parentRect.left + parentRect.width,
      source: 'parent',
      kind: 'edge',
      label: 'Rodzic P',
      spanStart: parentRect.top,
      spanEnd: parentRect.top + parentRect.height,
    },
  ];

  for (const sib of siblingRects) {
    const spanStart = sib.top;
    const spanEnd = sib.top + sib.height;
    targets.push(
      {
        value: sib.left,
        source: 'sibling',
        kind: 'edge',
        label: 'Sąsiad L',
        spanStart,
        spanEnd,
      },
      {
        value: sib.left + sib.width / 2,
        source: 'sibling',
        kind: 'center',
        label: 'Sąsiad X',
        spanStart,
        spanEnd,
      },
      {
        value: sib.left + sib.width,
        source: 'sibling',
        kind: 'edge',
        label: 'Sąsiad P',
        spanStart,
        spanEnd,
      }
    );
  }

  return targets;
}

function getHorizontalTargets(
  parentRect: RectBox,
  siblingRects: RectBox[]
): AnchorTarget[] {
  const targets: AnchorTarget[] = [
    {
      value: parentRect.top,
      source: 'parent',
      kind: 'edge',
      label: 'Rodzic G',
      spanStart: parentRect.left,
      spanEnd: parentRect.left + parentRect.width,
    },
    {
      value: parentRect.top + parentRect.height / 2,
      source: 'parent',
      kind: 'center',
      label: 'Środek Y',
      spanStart: parentRect.left,
      spanEnd: parentRect.left + parentRect.width,
    },
    {
      value: parentRect.top + parentRect.height,
      source: 'parent',
      kind: 'edge',
      label: 'Rodzic D',
      spanStart: parentRect.left,
      spanEnd: parentRect.left + parentRect.width,
    },
  ];

  for (const sib of siblingRects) {
    const spanStart = sib.left;
    const spanEnd = sib.left + sib.width;
    targets.push(
      {
        value: sib.top,
        source: 'sibling',
        kind: 'edge',
        label: 'Sąsiad G',
        spanStart,
        spanEnd,
      },
      {
        value: sib.top + sib.height / 2,
        source: 'sibling',
        kind: 'center',
        label: 'Sąsiad Y',
        spanStart,
        spanEnd,
      },
      {
        value: sib.top + sib.height,
        source: 'sibling',
        kind: 'edge',
        label: 'Sąsiad D',
        spanStart,
        spanEnd,
      }
    );
  }

  return targets;
}

function dedupeGuides(guides: SnapGuideLine[]): SnapGuideLine[] {
  const map = new Map<string, SnapGuideLine>();
  for (const guide of guides) {
    const key = `${guide.orientation}-${Math.round(guide.position)}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, guide);
    } else {
      map.set(key, {
        ...existing,
        start: Math.min(existing.start, guide.start),
        end: Math.max(existing.end, guide.end),
        source:
          existing.source === 'parent' || guide.source === 'parent'
            ? 'parent'
            : 'sibling',
      });
    }
  }
  return Array.from(map.values());
}

/**
 * Computes magnetic snapping and alignment guides when dragging an element
 * relative to its parent container and sibling elements.
 */
export function computeDragSmartGuides(
  activeRect: RectBox,
  parentRect: RectBox,
  siblingRects: RectBox[],
  threshold = DEFAULT_SNAP_THRESHOLD_PX
): SmartSnapResult {
  const vTargets = getVerticalTargets(parentRect, siblingRects);
  const hTargets = getHorizontalTargets(parentRect, siblingRects);

  const activeXAnchors = [
    activeRect.left,
    activeRect.left + activeRect.width / 2,
    activeRect.left + activeRect.width,
  ];
  const activeYAnchors = [
    activeRect.top,
    activeRect.top + activeRect.height / 2,
    activeRect.top + activeRect.height,
  ];

  let bestDx: number | null = null;
  let bestAbsDx = threshold + 1;

  for (const anchor of activeXAnchors) {
    for (const target of vTargets) {
      const delta = target.value - anchor;
      const absDelta = Math.abs(delta);
      if (absDelta <= threshold && absDelta < bestAbsDx) {
        bestAbsDx = absDelta;
        bestDx = delta;
      }
    }
  }

  let bestDy: number | null = null;
  let bestAbsDy = threshold + 1;

  for (const anchor of activeYAnchors) {
    for (const target of hTargets) {
      const delta = target.value - anchor;
      const absDelta = Math.abs(delta);
      if (absDelta <= threshold && absDelta < bestAbsDy) {
        bestAbsDy = absDelta;
        bestDy = delta;
      }
    }
  }

  const snappedRect: RectBox = {
    ...activeRect,
    left: bestDx !== null ? activeRect.left + bestDx : activeRect.left,
    top: bestDy !== null ? activeRect.top + bestDy : activeRect.top,
  };

  const guides: SnapGuideLine[] = [];

  const snappedXAnchors = [
    snappedRect.left,
    snappedRect.left + snappedRect.width / 2,
    snappedRect.left + snappedRect.width,
  ];
  for (let i = 0; i < vTargets.length; i++) {
    const target = vTargets[i];
    if (snappedXAnchors.some((val) => Math.abs(val - target.value) <= 0.75)) {
      guides.push({
        id: `v-${target.source}-${target.kind}-${i}`,
        orientation: 'vertical',
        position: Math.round(target.value * 10) / 10,
        start: Math.min(snappedRect.top, target.spanStart),
        end: Math.max(snappedRect.top + snappedRect.height, target.spanEnd),
        source: target.source,
        kind: target.kind,
        label: target.label,
      });
    }
  }

  const snappedYAnchors = [
    snappedRect.top,
    snappedRect.top + snappedRect.height / 2,
    snappedRect.top + snappedRect.height,
  ];
  for (let i = 0; i < hTargets.length; i++) {
    const target = hTargets[i];
    if (snappedYAnchors.some((val) => Math.abs(val - target.value) <= 0.75)) {
      guides.push({
        id: `h-${target.source}-${target.kind}-${i}`,
        orientation: 'horizontal',
        position: Math.round(target.value * 10) / 10,
        start: Math.min(snappedRect.left, target.spanStart),
        end: Math.max(snappedRect.left + snappedRect.width, target.spanEnd),
        source: target.source,
        kind: target.kind,
        label: target.label,
      });
    }
  }

  return {
    snappedRect,
    guides: dedupeGuides(guides),
    snappedX: bestDx !== null,
    snappedY: bestDy !== null,
  };
}

export function isHorizontalHandle(handle: ResizeHandleDirection): boolean {
  return (
    handle === 'e' ||
    handle === 'w' ||
    handle === 'ne' ||
    handle === 'nw' ||
    handle === 'se' ||
    handle === 'sw'
  );
}

export function isVerticalHandle(handle: ResizeHandleDirection): boolean {
  return (
    handle === 'n' ||
    handle === 's' ||
    handle === 'ne' ||
    handle === 'nw' ||
    handle === 'se' ||
    handle === 'sw'
  );
}

/**
 * Computes the proposed resize bounding box from pointer delta `(dx, dy)`
 * for any edge ('n', 'e', 's', 'w') or corner ('nw', 'ne', 'sw', 'se') handle.
 */
export function computeProposedResizeRect(
  initialBox: RectBox,
  handle: ResizeHandleDirection,
  dx: number,
  dy: number
): RectBox {
  let left = initialBox.left;
  let top = initialBox.top;
  let width = initialBox.width;
  let height = initialBox.height;

  if (handle === 'e' || handle === 'ne' || handle === 'se') {
    width = Math.max(MIN_RESIZE_WIDTH_PX, initialBox.width + dx);
  } else if (handle === 'w' || handle === 'nw' || handle === 'sw') {
    const nextWidth = Math.max(MIN_RESIZE_WIDTH_PX, initialBox.width - dx);
    left = initialBox.left + (initialBox.width - nextWidth);
    width = nextWidth;
  }

  if (handle === 's' || handle === 'se' || handle === 'sw') {
    height = Math.max(MIN_RESIZE_HEIGHT_PX, initialBox.height + dy);
  } else if (handle === 'n' || handle === 'ne' || handle === 'nw') {
    const nextHeight = Math.max(MIN_RESIZE_HEIGHT_PX, initialBox.height - dy);
    top = initialBox.top + (initialBox.height - nextHeight);
    height = nextHeight;
  }

  return {
    ...initialBox,
    left,
    top,
    width,
    height,
  };
}

/**
 * Computes magnetic snapping and alignment guides when resizing an element
 * from any edge ('n', 'e', 's', 'w') or corner ('ne', 'nw', 'se', 'sw') handle.
 */
export function computeResizeSmartGuides(
  proposedRect: RectBox,
  handle: ResizeHandleDirection,
  parentRect: RectBox,
  siblingRects: RectBox[],
  threshold = DEFAULT_SNAP_THRESHOLD_PX
): SmartSnapResult {
  const safeRect: RectBox = {
    ...proposedRect,
    width: Math.max(MIN_RESIZE_WIDTH_PX, proposedRect.width),
    height: Math.max(MIN_RESIZE_HEIGHT_PX, proposedRect.height),
  };

  let snappedLeft = safeRect.left;
  let snappedTop = safeRect.top;
  let snappedWidth = safeRect.width;
  let snappedHeight = safeRect.height;
  let snappedX = false;
  let snappedY = false;

  const vTargets = getVerticalTargets(parentRect, siblingRects);
  const hTargets = getHorizontalTargets(parentRect, siblingRects);

  const isEast = handle === 'e' || handle === 'ne' || handle === 'se';
  const isWest = handle === 'w' || handle === 'nw' || handle === 'sw';
  const isSouth = handle === 's' || handle === 'se' || handle === 'sw';
  const isNorth = handle === 'n' || handle === 'ne' || handle === 'nw';

  if (isEast) {
    const proposedRight = safeRect.left + safeRect.width;
    const proposedCenterX = safeRect.left + safeRect.width / 2;

    let bestDelta: number | null = null;
    let bestAbs = threshold + 1;

    for (const target of vTargets) {
      const rightDelta = target.value - proposedRight;
      if (
        Math.abs(rightDelta) <= threshold &&
        Math.abs(rightDelta) < bestAbs &&
        safeRect.width + rightDelta >= MIN_RESIZE_WIDTH_PX
      ) {
        bestAbs = Math.abs(rightDelta);
        bestDelta = rightDelta;
      }
      const centerDelta = (target.value - proposedCenterX) * 2;
      if (
        Math.abs(target.value - proposedCenterX) <= threshold &&
        Math.abs(target.value - proposedCenterX) < bestAbs &&
        safeRect.width + centerDelta >= MIN_RESIZE_WIDTH_PX
      ) {
        bestAbs = Math.abs(target.value - proposedCenterX);
        bestDelta = centerDelta;
      }
    }

    if (bestDelta !== null) {
      snappedWidth = Math.max(MIN_RESIZE_WIDTH_PX, safeRect.width + bestDelta);
      snappedX = true;
    }
  } else if (isWest) {
    const fixedRight = safeRect.left + safeRect.width;
    const proposedLeft = safeRect.left;
    const proposedCenterX = safeRect.left + safeRect.width / 2;

    let bestLeftDelta: number | null = null;
    let bestAbs = threshold + 1;

    for (const target of vTargets) {
      const leftDelta = target.value - proposedLeft;
      const candidateW = fixedRight - (proposedLeft + leftDelta);
      if (
        Math.abs(leftDelta) <= threshold &&
        Math.abs(leftDelta) < bestAbs &&
        candidateW >= MIN_RESIZE_WIDTH_PX
      ) {
        bestAbs = Math.abs(leftDelta);
        bestLeftDelta = leftDelta;
      }

      const centerDiff = target.value - proposedCenterX;
      const centerWidthDelta = -centerDiff * 2;
      if (
        Math.abs(centerDiff) <= threshold &&
        Math.abs(centerDiff) < bestAbs &&
        safeRect.width + centerWidthDelta >= MIN_RESIZE_WIDTH_PX
      ) {
        bestAbs = Math.abs(centerDiff);
        bestLeftDelta = -centerWidthDelta;
      }
    }

    if (bestLeftDelta !== null) {
      snappedLeft = proposedLeft + bestLeftDelta;
      snappedWidth = Math.max(MIN_RESIZE_WIDTH_PX, fixedRight - snappedLeft);
      snappedX = true;
    }
  }

  if (isSouth) {
    const proposedBottom = safeRect.top + safeRect.height;
    const proposedCenterY = safeRect.top + safeRect.height / 2;

    let bestDelta: number | null = null;
    let bestAbs = threshold + 1;

    for (const target of hTargets) {
      const bottomDelta = target.value - proposedBottom;
      if (
        Math.abs(bottomDelta) <= threshold &&
        Math.abs(bottomDelta) < bestAbs &&
        safeRect.height + bottomDelta >= MIN_RESIZE_HEIGHT_PX
      ) {
        bestAbs = Math.abs(bottomDelta);
        bestDelta = bottomDelta;
      }
      const centerDelta = (target.value - proposedCenterY) * 2;
      if (
        Math.abs(target.value - proposedCenterY) <= threshold &&
        Math.abs(target.value - proposedCenterY) < bestAbs &&
        safeRect.height + centerDelta >= MIN_RESIZE_HEIGHT_PX
      ) {
        bestAbs = Math.abs(target.value - proposedCenterY);
        bestDelta = centerDelta;
      }
    }

    if (bestDelta !== null) {
      snappedHeight = Math.max(
        MIN_RESIZE_HEIGHT_PX,
        safeRect.height + bestDelta
      );
      snappedY = true;
    }
  } else if (isNorth) {
    const fixedBottom = safeRect.top + safeRect.height;
    const proposedTop = safeRect.top;
    const proposedCenterY = safeRect.top + safeRect.height / 2;

    let bestTopDelta: number | null = null;
    let bestAbs = threshold + 1;

    for (const target of hTargets) {
      const topDelta = target.value - proposedTop;
      const candidateH = fixedBottom - (proposedTop + topDelta);
      if (
        Math.abs(topDelta) <= threshold &&
        Math.abs(topDelta) < bestAbs &&
        candidateH >= MIN_RESIZE_HEIGHT_PX
      ) {
        bestAbs = Math.abs(topDelta);
        bestTopDelta = topDelta;
      }

      const centerDiff = target.value - proposedCenterY;
      const centerHeightDelta = -centerDiff * 2;
      if (
        Math.abs(centerDiff) <= threshold &&
        Math.abs(centerDiff) < bestAbs &&
        safeRect.height + centerHeightDelta >= MIN_RESIZE_HEIGHT_PX
      ) {
        bestAbs = Math.abs(centerDiff);
        bestTopDelta = -centerHeightDelta;
      }
    }

    if (bestTopDelta !== null) {
      snappedTop = proposedTop + bestTopDelta;
      snappedHeight = Math.max(MIN_RESIZE_HEIGHT_PX, fixedBottom - snappedTop);
      snappedY = true;
    }
  }

  const snappedRect: RectBox = {
    ...safeRect,
    left: Math.round(snappedLeft),
    top: Math.round(snappedTop),
    width: Math.round(snappedWidth),
    height: Math.round(snappedHeight),
  };

  const guides: SnapGuideLine[] = [];

  if (isEast || isWest) {
    const activeEdgeVal = isWest
      ? snappedRect.left
      : snappedRect.left + snappedRect.width;
    const centerVal = snappedRect.left + snappedRect.width / 2;
    for (let i = 0; i < vTargets.length; i++) {
      const target = vTargets[i];
      if (
        Math.abs(activeEdgeVal - target.value) <= 1 ||
        Math.abs(centerVal - target.value) <= 1
      ) {
        guides.push({
          id: `rv-${target.source}-${target.kind}-${i}`,
          orientation: 'vertical',
          position: Math.round(target.value * 10) / 10,
          start: Math.min(snappedRect.top, target.spanStart),
          end: Math.max(snappedRect.top + snappedRect.height, target.spanEnd),
          source: target.source,
          kind: target.kind,
          label: target.label,
        });
      }
    }
  }

  if (isSouth || isNorth) {
    const activeEdgeVal = isNorth
      ? snappedRect.top
      : snappedRect.top + snappedRect.height;
    const centerVal = snappedRect.top + snappedRect.height / 2;
    for (let i = 0; i < hTargets.length; i++) {
      const target = hTargets[i];
      if (
        Math.abs(activeEdgeVal - target.value) <= 1 ||
        Math.abs(centerVal - target.value) <= 1
      ) {
        guides.push({
          id: `rh-${target.source}-${target.kind}-${i}`,
          orientation: 'horizontal',
          position: Math.round(target.value * 10) / 10,
          start: Math.min(snappedRect.left, target.spanStart),
          end: Math.max(snappedRect.left + snappedRect.width, target.spanEnd),
          source: target.source,
          kind: target.kind,
          label: target.label,
        });
      }
    }
  }

  return {
    snappedRect,
    guides: dedupeGuides(guides),
    snappedX,
    snappedY,
  };
}

const WIDTH_UTILITY_RE =
  /^(?:w|max-w|min-w)-(?:\[[^\]]+\]|auto|full|screen|svw|lvw|dvw|min|max|fit|px|none|xs|sm|md|lg|xl|\dxl|\d+(?:\.\d+)?|\d+\/\d+)$/;
const HEIGHT_UTILITY_RE =
  /^(?:h|max-h|min-h)-(?:\[[^\]]+\]|auto|full|screen|svh|lvh|dvh|min|max|fit|px|none|\d+(?:\.\d+)?|\d+\/\d+)$/;
const PURE_WIDTH_TOKEN_RE =
  /^w-(?:\[[^\]]+\]|auto|full|screen|svw|lvw|dvw|min|max|fit|px|\d+(?:\.\d+)?|\d+\/\d+)$/;
const PURE_HEIGHT_TOKEN_RE =
  /^h-(?:\[[^\]]+\]|auto|full|screen|svh|lvh|dvh|min|max|fit|px|\d+(?:\.\d+)?|\d+\/\d+)$/;

export const TAILWIND_SPACING_STEPS = [
  6, 7, 8, 9, 10, 11, 12, 14, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60,
  64, 72, 80, 96,
] as const;

export const TAILWIND_WIDTH_PRESET_OPTIONS = [
  { value: '', label: 'Domyślna (brak)' },
  { value: 'w-auto', label: 'w-auto' },
  { value: 'w-full', label: 'w-full (100%)' },
  { value: 'w-fit', label: 'w-fit' },
  { value: 'w-1/2', label: 'w-1/2 (50%)' },
  { value: 'w-32', label: 'w-32 (128px)' },
  { value: 'w-48', label: 'w-48 (192px)' },
  { value: 'w-64', label: 'w-64 (256px)' },
  { value: 'w-80', label: 'w-80 (320px)' },
  { value: 'w-96', label: 'w-96 (384px)' },
] as const;

export const TAILWIND_HEIGHT_PRESET_OPTIONS = [
  { value: '', label: 'Domyślna (brak)' },
  { value: 'h-auto', label: 'h-auto' },
  { value: 'h-full', label: 'h-full (100%)' },
  { value: 'h-fit', label: 'h-fit' },
  { value: 'h-10', label: 'h-10 (40px)' },
  { value: 'h-12', label: 'h-12 (48px)' },
  { value: 'h-24', label: 'h-24 (96px)' },
  { value: 'h-32', label: 'h-32 (128px)' },
  { value: 'h-48', label: 'h-48 (192px)' },
  { value: 'h-64', label: 'h-64 (256px)' },
] as const;

export function findNearestTailwindScaleToken(
  axis: 'w' | 'h',
  px: number
): { token: string; px: number } | null {
  if (px > 396) return null;
  let bestStep: number = TAILWIND_SPACING_STEPS[0];
  let bestDiff = Infinity;
  for (const step of TAILWIND_SPACING_STEPS) {
    const stepPx = step * 4;
    const diff = Math.abs(stepPx - px);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestStep = step;
    }
  }
  return {
    token: `${axis}-${bestStep}`,
    px: bestStep * 4,
  };
}

export function extractTailwindSizeTokens(className = ''): {
  widthToken: string;
  heightToken: string;
} {
  let widthToken = '';
  let heightToken = '';
  for (const token of className.split(/\s+/)) {
    if (!token) continue;
    if (PURE_WIDTH_TOKEN_RE.test(token)) {
      widthToken = token;
    } else if (PURE_HEIGHT_TOKEN_RE.test(token)) {
      heightToken = token;
    }
  }
  return { widthToken, heightToken };
}

export function applyNamedTailwindSizeToken(
  className = '',
  axis: 'w' | 'h',
  token: string
): string {
  const re = axis === 'w' ? WIDTH_UTILITY_RE : HEIGHT_UTILITY_RE;
  const filtered = className
    .split(/\s+/)
    .filter((t) => Boolean(t) && !re.test(t));
  const cleanToken = token.trim();
  if (cleanToken) {
    filtered.push(cleanToken);
  }
  return filtered.join(' ');
}

export interface ApplySizeClassesOptions {
  useTailwindScale?: boolean;
  useStudioSize?: boolean;
}

/**
 * Replaces conflicting Tailwind width/height (and min/max constraint) tokens
 * with arbitrary pixel classes (`w-[NNNpx]`, `h-[NNNpx]`) or standard Tailwind
 * scale classes (`w-64`, `h-32` when `useTailwindScale` is enabled) while
 * preserving all other utility classes.
 */
export function applySizeClassesToClassName(
  className = '',
  widthPx?: number | null,
  heightPx?: number | null,
  options?: ApplySizeClassesOptions
): string {
  const tokens = className.split(/\s+/).filter(Boolean);
  const filtered = tokens.filter((token) => {
    if (
      widthPx !== undefined &&
      widthPx !== null &&
      (WIDTH_UTILITY_RE.test(token) || /^studio-size-w-\d+$/.test(token))
    ) {
      return false;
    }
    if (
      heightPx !== undefined &&
      heightPx !== null &&
      (HEIGHT_UTILITY_RE.test(token) || /^studio-size-h-\d+$/.test(token))
    ) {
      return false;
    }
    return true;
  });

  if (widthPx !== undefined && widthPx !== null) {
    const clampedW = Math.max(MIN_RESIZE_WIDTH_PX, Math.round(widthPx));
    const scaleMatch = options?.useTailwindScale
      ? findNearestTailwindScaleToken('w', clampedW)
      : null;
    filtered.push(options?.useStudioSize ? `studio-size-w-${clampedW}` : scaleMatch?.token ?? `w-[${clampedW}px]`);
  }
  if (heightPx !== undefined && heightPx !== null) {
    const clampedH = Math.max(MIN_RESIZE_HEIGHT_PX, Math.round(heightPx));
    const scaleMatch = options?.useTailwindScale
      ? findNearestTailwindScaleToken('h', clampedH)
      : null;
    filtered.push(options?.useStudioSize ? `studio-size-h-${clampedH}` : scaleMatch?.token ?? `h-[${clampedH}px]`);
  }

  return filtered.join(' ');
}

export function formatResizeBadgeText(
  widthPx: number,
  heightPx: number,
  className = ''
): string {
  const { widthToken, heightToken } = extractTailwindSizeTokens(className);
  const dims = `${Math.round(widthPx)} × ${Math.round(heightPx)}`;
  const tokens = [widthToken, heightToken].filter(Boolean).join(' ');
  return tokens ? `${dims} · ${tokens}` : `${dims} px`;
}

const ARBITRARY_WIDTH_PX_RE = /^w-\[(\d+)px\]$/;
const ARBITRARY_HEIGHT_PX_RE = /^h-\[(\d+)px\]$/;
const SCALE_WIDTH_RE = /^w-(\d+)$/;
const SCALE_HEIGHT_RE = /^h-(\d+)$/;
const SPACING_STEP_SET = new Set<number>(TAILWIND_SPACING_STEPS);

/**
 * Generates deduplicated CSS rules for runtime arbitrary pixel size classes
 * (`w-[NNNpx]`, `h-[NNNpx]`) and standard Tailwind spacing scale classes
 * (`w-64`, `h-32`, etc.) present in the canvas node tree so resized components
 * visually reflect their exact dimensions immediately without needing a
 * Tailwind rebuild or inline styles.
 */
export function buildArbitrarySizeCssRules(
  nodes: Record<string, { props?: { className?: string } }>
): string {
  const widthRules = new Map<string, string>();
  const heightRules = new Map<string, string>();

  for (const node of Object.values(nodes)) {
    const className = node?.props?.className;
    if (!className) continue;
    for (const token of className.split(/\s+/)) {
      if (!token) continue;
      const wMatch = ARBITRARY_WIDTH_PX_RE.exec(token);
      if (wMatch) {
        const px = wMatch[1];
        widthRules.set(px, `.w-\\[${px}px\\] { width: ${px}px !important; }`);
        continue;
      }
      const hMatch = ARBITRARY_HEIGHT_PX_RE.exec(token);
      if (hMatch) {
        const px = hMatch[1];
        heightRules.set(px, `.h-\\[${px}px\\] { height: ${px}px !important; }`);
        continue;
      }
      const swMatch = SCALE_WIDTH_RE.exec(token);
      if (swMatch) {
        const step = Number(swMatch[1]);
        if (SPACING_STEP_SET.has(step)) {
          widthRules.set(
            `scale-${step}`,
            `.w-${step} { width: ${step * 4}px !important; }`
          );
          continue;
        }
      }
      const shMatch = SCALE_HEIGHT_RE.exec(token);
      if (shMatch) {
        const step = Number(shMatch[1]);
        if (SPACING_STEP_SET.has(step)) {
          heightRules.set(
            `scale-${step}`,
            `.h-${step} { height: ${step * 4}px !important; }`
          );
        }
      }
    }
  }

  return [...widthRules.values(), ...heightRules.values()].join('\n');
}
