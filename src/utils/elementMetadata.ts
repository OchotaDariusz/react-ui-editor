import type { EditorNode, NodesMap } from '../types/editor';
import { escapeHtmlAttr } from './escaping';
import { parseCssDeclarations } from './cssEditor';
import { scriptJson } from './codeWorkspace';

export type MetadataAttrKind = 'data' | 'aria';

export interface NodeMetadataEntry {
  name: string;
  value: string;
  kind: 'data' | 'aria' | 'other';
}

export interface AnimationPreset {
  id: string;
  name: string;
  description: string;
  category: 'hover' | 'entrance' | 'loop';
  classes: readonly string[];
}

const RESERVED_DATA_ATTRS = new Set([
  'data-node-id',
  'data-node-type',
  'data-selected',
  'data-search-highlighted',
  'data-search-match',
  'data-guides',
  'data-drop-position',
  'data-theme-scope',
]);

const VALID_GENERIC_ATTR_RE = /^[a-zA-Z_:][a-zA-Z0-9_.:-]*$/;
const VALID_DATA_ATTR_RE = /^data-[a-z0-9][a-z0-9_-]*$/;
const VALID_ARIA_ATTR_RE = /^(?:role|aria-[a-z][a-z0-9-]*)$/;

export const COMMON_ARIA_ROLES = [
  'button',
  'link',
  'navigation',
  'banner',
  'main',
  'region',
  'complementary',
  'contentinfo',
  'dialog',
  'alert',
  'status',
  'tab',
  'tabpanel',
  'list',
  'listitem',
] as const;

/**
 * Normalizes and validates a user-entered `data-*` or `aria-*`/`role` attribute name.
 */
export function normalizeMetadataAttrName(
  rawInput: string,
  kind: MetadataAttrKind
): { name: string; error?: string } {
  const trimmed = rawInput.trim().toLowerCase().replace(/\s+/g, '-');
  if (!trimmed) {
    return {
      name: '',
      error: 'Podaj nazwę atrybutu.',
    };
  }

  if (kind === 'data') {
    const withoutPrefix = trimmed.replace(/^data-+/, '');
    const cleanedSuffix = withoutPrefix.replace(/[^a-z0-9_-]/g, '');
    const fullName = cleanedSuffix ? `data-${cleanedSuffix}` : '';
    if (!fullName || !VALID_DATA_ATTR_RE.test(fullName)) {
      return {
        name: '',
        error: 'Nazwa atrybutu data-* musi zawierać litery lub cyfry (np. data-track-id).',
      };
    }
    if (RESERVED_DATA_ATTRS.has(fullName)) {
      return {
        name: '',
        error: `Atrybut "${fullName}" jest zarezerwowany przez edytor.`,
      };
    }
    return { name: fullName };
  }

  // kind === 'aria'
  if (trimmed === 'role') {
    return { name: 'role' };
  }
  const withoutPrefix = trimmed.replace(/^aria-+/, '');
  const cleanedSuffix = withoutPrefix.replace(/[^a-z0-9-]/g, '');
  const fullName = cleanedSuffix ? `aria-${cleanedSuffix}` : '';
  if (!fullName || !VALID_ARIA_ATTR_RE.test(fullName)) {
    return {
      name: '',
      error: 'Nazwa atrybutu ARIA musi mieć format aria-* lub role (np. aria-describedby).',
    };
  }
  return { name: fullName };
}

export function classifyHtmlAttrKind(
  attrName: string
): 'data' | 'aria' | 'other' {
  const lower = attrName.toLowerCase();
  if (lower.startsWith('data-')) return 'data';
  if (lower.startsWith('aria-') || lower === 'role') return 'aria';
  return 'other';
}

export function getNodeMetadataAttrs(
  node: EditorNode | undefined
): NodeMetadataEntry[] {
  if (!node?.htmlAttrs) return [];
  return Object.entries(node.htmlAttrs)
    .filter(([k, v]) => VALID_GENERIC_ATTR_RE.test(k) && typeof v === 'string')
    .map(([name, value]) => ({
      name,
      value,
      kind: classifyHtmlAttrKind(name),
    }))
    .sort((a, b) => {
      const rank = { aria: 0, data: 1, other: 2 } as const;
      if (rank[a.kind] !== rank[b.kind]) return rank[a.kind] - rank[b.kind];
      return a.name.localeCompare(b.name);
    });
}

export function setNodeHtmlAttrInTree(
  prev: NodesMap,
  nodeId: string,
  attrName: string,
  attrValue: string
): NodesMap {
  const target = prev[nodeId];
  if (!target) return prev;
  const cleanKey = attrName.trim();
  if (!cleanKey || !VALID_GENERIC_ATTR_RE.test(cleanKey)) return prev;
  if (RESERVED_DATA_ATTRS.has(cleanKey.toLowerCase())) return prev;

  const existingAttrs = target.htmlAttrs || {};
  if (existingAttrs[cleanKey] === attrValue) return prev;

  return {
    ...prev,
    [nodeId]: {
      ...target,
      htmlAttrs: {
        ...existingAttrs,
        [cleanKey]: attrValue,
      },
    },
  };
}

export function removeNodeHtmlAttrInTree(
  prev: NodesMap,
  nodeId: string,
  attrName: string
): NodesMap {
  const target = prev[nodeId];
  if (!target?.htmlAttrs || !(attrName in target.htmlAttrs)) return prev;

  const nextAttrs = { ...target.htmlAttrs };
  delete nextAttrs[attrName];

  const nextNode: EditorNode = { ...target };
  if (Object.keys(nextAttrs).length > 0) {
    nextNode.htmlAttrs = nextAttrs;
  } else {
    delete nextNode.htmlAttrs;
  }

  return {
    ...prev,
    [nodeId]: nextNode,
  };
}

const SKIPPED_JSX_HTML_ATTRS = new Set(['class', 'classname', 'style', 'data-node-id', 'ref']);

export function inlineReactStyle(style?: string) {
  if (!style || typeof style !== 'string') return undefined;
  const declarations = parseCssDeclarations(style);
  const output: Record<string, string> = {};
  for (const [property, value] of Object.entries(declarations)) {
    const key = property.startsWith('--') ? property : property.toLowerCase()
      .replace(/^-ms-/, 'ms-')
      .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
    output[key] = value.replace(/\s*!important\s*$/i, '');
  }
  return output;
}

const JSX_NAMES: Record<string, string> = {
  for: 'htmlFor', tabindex: 'tabIndex', readonly: 'readOnly', maxlength: 'maxLength',
  minlength: 'minLength', autocomplete: 'autoComplete', autofocus: 'autoFocus',
  srcset: 'srcSet', crossorigin: 'crossOrigin', spellcheck: 'spellCheck',
};
const BOOLEAN_ATTRS = new Set([
  'required', 'disabled', 'readonly', 'checked', 'multiple', 'autofocus', 'open', 'hidden',
]);

/**
 * Serializes custom `data-*`, `aria-*`, `role`, and other valid `htmlAttrs`
 * into safe JSX prop strings (e.g. ` data-track="cta" aria-label="Start"`).
 */
export function formatHtmlAttrsForJsx(
  htmlAttrs?: Record<string, string>
): string {
  if (!htmlAttrs) return '';
  const style = inlineReactStyle(htmlAttrs.style);
  let out = style ? ` style={${scriptJson(style)}}` : '';
  for (const [k, v] of Object.entries(htmlAttrs)) {
    if (
      !VALID_GENERIC_ATTR_RE.test(k) ||
      /^on/i.test(k) ||
      typeof v !== 'string' ||
      SKIPPED_JSX_HTML_ATTRS.has(k.toLowerCase())
    ) {
      continue;
    }
    const name = Object.hasOwn(JSX_NAMES, k) ? JSX_NAMES[k] : k;
    out += BOOLEAN_ATTRS.has(k) ? ` ${name}` : ` ${name}="${escapeHtmlAttr(v)}"`;
  }
  return out;
}

/**
 * Extracts safe `data-*`, `aria-*`, and `role` attributes for live DOM rendering
 * on canvas nodes without overwriting internal editor attributes.
 */
export function getSafeDomMetadataAttrs(
  htmlAttrs?: Record<string, string>
): Record<string, string> {
  if (!htmlAttrs) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(htmlAttrs)) {
    const lower = k.toLowerCase();
    if (
      typeof v === 'string' &&
      !RESERVED_DATA_ATTRS.has(lower) &&
      (lower === 'id' || lower === 'title' || VALID_DATA_ATTR_RE.test(lower) || VALID_ARIA_ATTR_RE.test(lower))
    ) {
      result[lower] = v;
    }
  }
  return result;
}

export const ANIMATION_PRESETS: readonly AnimationPreset[] = [
  {
    id: 'scale-on-hover',
    name: 'Scale on Hover',
    description: 'Płynne powiększenie po najechaniu kursorem',
    category: 'hover',
    classes: ['transition-transform', 'duration-200', 'ease-out', 'hover:scale-105'],
  },
  {
    id: 'lift-on-hover',
    name: 'Lift on Hover',
    description: 'Uniesienie elementu z cieniem przy hoverze',
    category: 'hover',
    classes: [
      'transition-all',
      'duration-200',
      'ease-out',
      'hover:-translate-y-1',
      'hover:shadow-lg',
    ],
  },
  {
    id: 'tactile-press',
    name: 'Tactile Press',
    description: 'Delikatne powiększenie i efekt wciśnięcia',
    category: 'hover',
    classes: [
      'transition-transform',
      'duration-150',
      'ease-out',
      'hover:scale-105',
      'active:scale-95',
    ],
  },
  {
    id: 'fade-in',
    name: 'Fade In',
    description: 'Płynne pojawienie się (opacity 0 → 1)',
    category: 'entrance',
    classes: ['animate-fade-in'],
  },
  {
    id: 'slide-up',
    name: 'Slide Up',
    description: 'Wejście od dołu z płynnym wyłonieniem',
    category: 'entrance',
    classes: ['animate-slide-up'],
  },
  {
    id: 'scale-in',
    name: 'Scale In',
    description: 'Płynne wyskalowanie przy pojawieniu się',
    category: 'entrance',
    classes: ['animate-scale-in'],
  },
  {
    id: 'pulse-soft',
    name: 'Pulse',
    description: 'Ciągłe pulsowanie zwracające uwagę',
    category: 'loop',
    classes: ['animate-pulse'],
  },
  {
    id: 'bounce-subtle',
    name: 'Bounce',
    description: 'Rytmiczne podskakiwanie elementu',
    category: 'loop',
    classes: ['animate-bounce'],
  },
] as const;

const PRESET_MANAGED_TOKENS = new Set<string>([
  'transition',
  'transition-none',
  'transition-all',
  'transition-colors',
  'transition-opacity',
  'transition-shadow',
  'transition-transform',
  'duration-75',
  'duration-100',
  'duration-150',
  'duration-200',
  'duration-300',
  'duration-500',
  'duration-700',
  'duration-1000',
  'ease-linear',
  'ease-in',
  'ease-out',
  'ease-in-out',
  'hover:scale-95',
  'hover:scale-105',
  'hover:scale-110',
  'hover:-translate-y-0.5',
  'hover:-translate-y-1',
  'hover:shadow-md',
  'hover:shadow-lg',
  'hover:shadow-xl',
  'active:scale-95',
  'animate-none',
  'animate-spin',
  'animate-ping',
  'animate-pulse',
  'animate-bounce',
  'animate-fade-in',
  'animate-slide-up',
  'animate-scale-in',
]);

/**
 * Applies a predefined CSS transition/animation preset to a Tailwind class string,
 * replacing any prior conflicting animation/transition classes while keeping all
 * layout, spacing, color, and typography classes intact.
 */
export function applyAnimationPresetToClassName(
  className = '',
  presetId: string | null
): string {
  const baseTokens = className
    .split(/\s+/)
    .filter((token) => token && !PRESET_MANAGED_TOKENS.has(token));

  if (!presetId) {
    return baseTokens.join(' ');
  }

  const preset = ANIMATION_PRESETS.find((p) => p.id === presetId);
  if (!preset) {
    return className;
  }

  return [...baseTokens, ...preset.classes].join(' ');
}

/**
 * Detects which animation preset is currently active on a Tailwind class string.
 * Checks more specific presets (more classes) first to avoid subset ambiguity.
 */
export function detectActiveAnimationPresetId(className = ''): string | null {
  const tokenSet = new Set(className.split(/\s+/).filter(Boolean));
  if (tokenSet.size === 0) return null;

  const sortedPresets = [...ANIMATION_PRESETS].sort(
    (a, b) => b.classes.length - a.classes.length
  );

  for (const preset of sortedPresets) {
    if (preset.classes.every((cls) => tokenSet.has(cls))) {
      return preset.id;
    }
  }
  return null;
}

const CUSTOM_KEYFRAME_DEFINITIONS: Record<string, string> = {
  'animate-fade-in':
    '@keyframes studioFadeIn { from { opacity: 0; } to { opacity: 1; } }\n.animate-fade-in { animation: studioFadeIn 0.5s ease-out both; }',
  'animate-slide-up':
    '@keyframes studioSlideUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }\n.animate-slide-up { animation: studioSlideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) both; }',
  'animate-scale-in':
    '@keyframes studioScaleIn { from { opacity: 0; transform: scale(0.92); } to { opacity: 1; transform: scale(1); } }\n.animate-scale-in { animation: studioScaleIn 0.35s ease-out both; }',
};

/**
 * Emits CSS `@keyframes` blocks only for custom entrance animation utility classes
 * actually used in the canvas node tree (for standalone HTML exports).
 */
export function buildUsedAnimationKeyframesCss(nodes: NodesMap): string {
  const used = new Set<string>();
  for (const node of Object.values(nodes)) {
    const className = node.props?.className;
    if (!className) continue;
    for (const token of className.split(/\s+/)) {
      if (token in CUSTOM_KEYFRAME_DEFINITIONS) {
        used.add(token);
      }
    }
  }
  return Array.from(used)
    .map((key) => CUSTOM_KEYFRAME_DEFINITIONS[key])
    .join('\n');
}
