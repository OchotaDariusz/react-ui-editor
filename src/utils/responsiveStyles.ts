export type StyleBreakpoint = 'base' | 'md' | 'lg';
export type ResponsiveStyleProperty =
  | 'display' | 'direction' | 'columns' | 'gap' | 'padding'
  | 'align' | 'justify' | 'width' | 'fontSize' | 'textAlign';

const BREAKPOINT_ORDER: Record<string, number> = { base: 0, sm: 1, md: 2, lg: 3, xl: 4, '2xl': 5 };

interface ParsedUtility {
  scope: string;
  utility: string;
  important: boolean;
}

// Colons inside arbitrary values (for example text-[length:var(--size)])
// belong to the value; hover, dark and other compound variants are separate scopes.
function parseUtility(token: string): ParsedUtility {
  let depth = 0;
  let separator = -1;
  for (let index = 0; index < token.length; index += 1) {
    const char = token[index];
    if (char === '\\') { index += 1; continue; }
    if (char === '[' || char === '(') depth += 1;
    if (char === ']' || char === ')') depth -= 1;
    if (char === ':' && depth === 0) separator = index;
  }
  const rawUtility = token.slice(separator + 1);
  return {
    scope: separator === -1 ? 'base' : token.slice(0, separator),
    utility: rawUtility.replace(/^!|!$/g, ''),
    important: rawUtility.startsWith('!') || rawUtility.endsWith('!'),
  };
}

const matchesProperty = (utility: string, property: ResponsiveStyleProperty): boolean => {
  switch (property) {
    case 'display': return /^(block|inline-block|inline|flex|inline-flex|grid|inline-grid|hidden|contents|flow-root|table(?:-.+)?)$/.test(utility);
    case 'direction': return /^flex-(row|col)(-reverse)?$/.test(utility);
    case 'columns': return /^grid-cols-.+$/.test(utility);
    case 'gap': return /^gap-(?![xy]-).+$/.test(utility);
    case 'padding': return /^p-.+$/.test(utility);
    case 'align': return /^items-(start|end|center|baseline|stretch|.+-safe|baseline-last)$/.test(utility);
    case 'justify': return /^justify-(start|end|center|between|around|evenly|normal|stretch|.+-safe)$/.test(utility);
    case 'width': return /^w-.+$/.test(utility);
    case 'fontSize': return /^text-(xs|sm|base|lg|xl|[2-9]xl)(\/.+)?$/.test(utility)
      || /^text-\[(?:length:|(?:-?\d*\.?\d+)(?:px|rem|em|vw|vh|%))/.test(utility)
      || /^text-\(length:/.test(utility);
    case 'textAlign': return /^text-(left|center|right|justify|start|end)$/.test(utility);
  }
};

function conflictsWithProperty(utility: string, property: ResponsiveStyleProperty): boolean {
  if (property === 'padding') return /^p[xytrblse]?-.+$/.test(utility);
  if (property === 'gap') return /^gap-(?:[xy]-)?.+$/.test(utility);
  return matchesProperty(utility, property);
}

export interface ResponsiveStyleValue {
  explicit: string;
  effective: string;
  source: string | null;
  important: boolean;
}

/** Read the mobile-first cascade at a breakpoint, including an existing sm override. */
export function readResponsiveStyle(
  className: string,
  breakpoint: StyleBreakpoint,
  property: ResponsiveStyleProperty,
): ResponsiveStyleValue {
  let explicit = '';
  let effective = '';
  let source: string | null = null;
  let important = false;
  let rank = -1;
  let explicitImportant = false;
  for (const token of className.split(/\s+/).filter(Boolean)) {
    const parsed = parseUtility(token);
    const currentRank = BREAKPOINT_ORDER[parsed.scope];
    if (currentRank === undefined || currentRank > BREAKPOINT_ORDER[breakpoint]
      || !matchesProperty(parsed.utility, property)) continue;
    if (parsed.scope === breakpoint && (!explicitImportant || parsed.important)) {
      explicit = parsed.utility;
      explicitImportant = parsed.important;
    }
    if ((parsed.important && !important)
      || (parsed.important === important && currentRank >= rank)) {
      effective = parsed.utility;
      source = parsed.scope;
      important = parsed.important;
      rank = currentRank;
    }
  }
  return { explicit, effective, source, important };
}

/** Replace one property in exactly one breakpoint without touching state variants. */
export function setResponsiveStyle(
  className: string,
  breakpoint: StyleBreakpoint,
  property: ResponsiveStyleProperty,
  utility: string,
): string {
  if (utility && (/\s/.test(utility) || parseUtility(utility).scope !== 'base'
    || !matchesProperty(utility, property))) return className;
  const current = readResponsiveStyle(className, breakpoint, property);
  const tokens = className.split(/\s+/).filter(Boolean).filter((token) => {
    const parsed = parseUtility(token);
    return parsed.scope !== breakpoint || !conflictsWithProperty(parsed.utility, property);
  });
  if (utility) {
    const prefix = breakpoint === 'base' ? '' : `${breakpoint}:`;
    tokens.push(`${prefix}${current.important ? '!' : ''}${utility}`);
  }
  const next = tokens.join(' ');
  return next === className.trim() ? className : next;
}

const MANAGED_PROPERTIES: ResponsiveStyleProperty[] = [
  'display', 'direction', 'columns', 'gap', 'padding', 'align', 'justify', 'width', 'fontSize', 'textAlign',
];

export function getResponsiveOverrideCount(className: string, breakpoint: StyleBreakpoint): number {
  return className.split(/\s+/).filter(Boolean).filter((token) => {
    const parsed = parseUtility(token);
    return parsed.scope === breakpoint && MANAGED_PROPERTIES.some((property) => conflictsWithProperty(parsed.utility, property));
  }).length;
}

export function clearResponsiveStyles(className: string, breakpoint: StyleBreakpoint): string {
  return className.split(/\s+/).filter(Boolean).filter((token) => {
    const parsed = parseUtility(token);
    return parsed.scope !== breakpoint || !MANAGED_PROPERTIES.some((property) => conflictsWithProperty(parsed.utility, property));
  }).join(' ');
}

export interface ResponsiveStyleControl {
  property: ResponsiveStyleProperty;
  label: string;
  options: ReadonlyArray<readonly [string, string]>;
}

export const RESPONSIVE_STYLE_CONTROLS: readonly ResponsiveStyleControl[] = [
  { property: 'display', label: 'Display', options: [['block', 'Block'], ['flex', 'Flex'], ['grid', 'Grid'], ['inline-flex', 'Inline flex'], ['hidden', 'Hidden']] },
  { property: 'direction', label: 'Direction', options: [['flex-col', 'Vertical'], ['flex-row', 'Horizontal'], ['flex-col-reverse', 'Reverse vertical'], ['flex-row-reverse', 'Reverse horizontal']] },
  { property: 'columns', label: 'Columns', options: [['grid-cols-1', '1 column'], ['grid-cols-2', '2 columns'], ['grid-cols-3', '3 columns'], ['grid-cols-4', '4 columns'], ['grid-cols-6', '6 columns'], ['grid-cols-12', '12 columns']] },
  { property: 'gap', label: 'Gap', options: [['gap-0', '0 px'], ['gap-1', '4 px'], ['gap-2', '8 px'], ['gap-3', '12 px'], ['gap-4', '16 px'], ['gap-6', '24 px'], ['gap-8', '32 px'], ['gap-12', '48 px'], ['gap-16', '64 px']] },
  { property: 'padding', label: 'Padding · all sides', options: [['p-0', '0 px'], ['p-1', '4 px'], ['p-2', '8 px'], ['p-3', '12 px'], ['p-4', '16 px'], ['p-6', '24 px'], ['p-8', '32 px'], ['p-12', '48 px'], ['p-16', '64 px']] },
  { property: 'width', label: 'Width', options: [['w-auto', 'Auto'], ['w-full', 'Fill parent'], ['w-fit', 'Fit content'], ['w-1/2', '50%'], ['w-1/3', '33%'], ['w-2/3', '67%']] },
  { property: 'align', label: 'Align items', options: [['items-start', 'Start'], ['items-center', 'Center'], ['items-end', 'End'], ['items-stretch', 'Stretch'], ['items-baseline', 'Baseline']] },
  { property: 'justify', label: 'Distribute', options: [['justify-start', 'Start'], ['justify-center', 'Center'], ['justify-end', 'End'], ['justify-between', 'Space between'], ['justify-around', 'Space around'], ['justify-evenly', 'Evenly']] },
  { property: 'fontSize', label: 'Font size', options: [['text-xs', '12 px'], ['text-sm', '14 px'], ['text-base', '16 px'], ['text-lg', '18 px'], ['text-xl', '20 px'], ['text-2xl', '24 px'], ['text-3xl', '30 px'], ['text-4xl', '36 px'], ['text-5xl', '48 px'], ['text-6xl', '60 px']] },
  { property: 'textAlign', label: 'Text alignment', options: [['text-left', 'Left'], ['text-center', 'Center'], ['text-right', 'Right'], ['text-justify', 'Justify']] },
];
