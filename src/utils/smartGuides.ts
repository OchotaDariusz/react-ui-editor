export interface RectBox {
  id?: string;
  label?: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export type ResizeHandleDirection = 'e' | 's' | 'se';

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
const MIN_RESIZE_WIDTH_PX = 24;
const MIN_RESIZE_HEIGHT_PX = 20;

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
      // Merge span and prefer parent/center labels when overlapping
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

/**
 * Computes magnetic snapping and alignment guides when resizing an element
 * from its right ('e'), bottom ('s'), or bottom-right ('se') handle.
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

  let snappedWidth = safeRect.width;
  let snappedHeight = safeRect.height;
  let snappedX = false;
  let snappedY = false;

  const vTargets = getVerticalTargets(parentRect, siblingRects);
  const hTargets = getHorizontalTargets(parentRect, siblingRects);

  if (handle === 'e' || handle === 'se') {
    const proposedRight = safeRect.left + safeRect.width;
    const proposedCenterX = safeRect.left + safeRect.width / 2;

    let bestDelta: number | null = null;
    let bestAbs = threshold + 1;

    for (const target of vTargets) {
      // Check right edge alignment
      const rightDelta = target.value - proposedRight;
      if (
        Math.abs(rightDelta) <= threshold &&
        Math.abs(rightDelta) < bestAbs &&
        safeRect.width + rightDelta >= MIN_RESIZE_WIDTH_PX
      ) {
        bestAbs = Math.abs(rightDelta);
        bestDelta = rightDelta;
      }
      // Check center X alignment (delta on width is 2x center delta)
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
  }

  if (handle === 's' || handle === 'se') {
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
  }

  const snappedRect: RectBox = {
    ...safeRect,
    width: Math.round(snappedWidth),
    height: Math.round(snappedHeight),
  };

  const guides: SnapGuideLine[] = [];

  if (handle === 'e' || handle === 'se') {
    const rightVal = snappedRect.left + snappedRect.width;
    const centerVal = snappedRect.left + snappedRect.width / 2;
    for (let i = 0; i < vTargets.length; i++) {
      const target = vTargets[i];
      if (
        Math.abs(rightVal - target.value) <= 1 ||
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

  if (handle === 's' || handle === 'se') {
    const bottomVal = snappedRect.top + snappedRect.height;
    const centerVal = snappedRect.top + snappedRect.height / 2;
    for (let i = 0; i < hTargets.length; i++) {
      const target = hTargets[i];
      if (
        Math.abs(bottomVal - target.value) <= 1 ||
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

const WIDTH_UTILITY_RE = /^w-(?:\[[^\]]+\]|auto|full|screen|svw|lvw|dvw|min|max|fit|px|\d+(?:\.\d+)?|\d+\/\d+)$/;
const HEIGHT_UTILITY_RE = /^h-(?:\[[^\]]+\]|auto|full|screen|svh|lvh|dvh|min|max|fit|px|\d+(?:\.\d+)?|\d+\/\d+)$/;

/**
 * Replaces conflicting Tailwind width/height tokens with exact arbitrary pixel
 * classes (`w-[NNNpx]`, `h-[NNNpx]`) while preserving all other classes.
 */
export function applySizeClassesToClassName(
  className = '',
  widthPx?: number | null,
  heightPx?: number | null
): string {
  const tokens = className.split(/\s+/).filter(Boolean);
  const filtered = tokens.filter((token) => {
    if (widthPx !== undefined && widthPx !== null && WIDTH_UTILITY_RE.test(token)) {
      return false;
    }
    if (heightPx !== undefined && heightPx !== null && HEIGHT_UTILITY_RE.test(token)) {
      return false;
    }
    return true;
  });

  if (widthPx !== undefined && widthPx !== null) {
    const clampedW = Math.max(MIN_RESIZE_WIDTH_PX, Math.round(widthPx));
    filtered.push(`w-[${clampedW}px]`);
  }
  if (heightPx !== undefined && heightPx !== null) {
    const clampedH = Math.max(MIN_RESIZE_HEIGHT_PX, Math.round(heightPx));
    filtered.push(`h-[${clampedH}px]`);
  }

  return filtered.join(' ');
}

const ARBITRARY_WIDTH_PX_RE = /^w-\[(\d+)px\]$/;
const ARBITRARY_HEIGHT_PX_RE = /^h-\[(\d+)px\]$/;

/**
 * Generates deduplicated CSS rules for runtime arbitrary pixel size classes
 * (`w-[NNNpx]`, `h-[NNNpx]`) present in the canvas node tree so resized
 * components visually reflect their exact dimensions immediately without
 * needing a Tailwind rebuild or inline styles.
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
      }
    }
  }

  return [...widthRules.values(), ...heightRules.values()].join('\n');
}
