import type { EditorNode, NodeProps, NodesMap, NodeType } from '../types/editor';
import { isNodeLockedInTree } from './alignAndLock';

export const CUSTOM_VARIANTS_STORAGE_KEY = 'react_ui_editor_custom_variants_v1';

export type VariantPresetKind = 'style' | 'structure';

export type VariantTokenGroup =
  | 'bg'
  | 'text'
  | 'border'
  | 'radius'
  | 'shadow'
  | 'padding'
  | 'width'
  | 'height'
  | 'layout'
  | 'typography'
  | 'focus'
  | 'hover';

export interface VariantLibraryPreset {
  id: string;
  label: string;
  description: string;
  kind: VariantPresetKind;
  /** Tailwind classes applied when swapping to this preset */
  classes: string;
  /** Visual swatch Tailwind classes used in the Variant Library dropdown */
  swatchClass: string;
  /** Conflicting Tailwind token categories to replace cleanly */
  replaceGroups: VariantTokenGroup[];
  /** Optional non-className prop updates (e.g. placeholder for Search Pill input) */
  extraProps?: Partial<NodeProps>;
  /** Marks user-saved reusable variants */
  isCustom?: boolean;
  createdAt?: number;
}

export type CustomVariantsMap = Partial<Record<NodeType, VariantLibraryPreset[]>>;

const STYLE_GROUPS: VariantTokenGroup[] = [
  'bg',
  'text',
  'border',
  'shadow',
  'hover',
  'focus',
];

export const VARIANT_LIBRARY: Record<NodeType, VariantLibraryPreset[]> = {
  CodeBlock: [],
  Button: [
    {
      id: 'primary',
      label: 'Primary',
      description: 'Wypełniony niebieski przycisk CTA',
      kind: 'style',
      classes:
        'bg-blue-600 text-white hover:bg-blue-700 border border-transparent shadow-sm',
      swatchClass: 'bg-blue-600 border-blue-600',
      replaceGroups: STYLE_GROUPS,
    },
    {
      id: 'secondary',
      label: 'Secondary',
      description: 'Neutralne szare wypełnienie do akcji pomocniczych',
      kind: 'style',
      classes:
        'bg-slate-100 text-slate-900 hover:bg-slate-200 border border-slate-200 shadow-none',
      swatchClass: 'bg-slate-200 border-slate-300',
      replaceGroups: STYLE_GROUPS,
    },
    {
      id: 'outline',
      label: 'Outline',
      description: 'Czyste obramowanie z przezroczystym/jasnym tłem',
      kind: 'style',
      classes:
        'bg-white text-slate-800 hover:bg-slate-50 border border-slate-300 shadow-none',
      swatchClass: 'bg-white border-slate-400',
      replaceGroups: STYLE_GROUPS,
    },
    {
      id: 'ghost',
      label: 'Ghost',
      description: 'Minimalistyczny przycisk bez obramowania',
      kind: 'style',
      classes:
        'bg-transparent text-slate-700 hover:bg-slate-100 border border-transparent shadow-none',
      swatchClass: 'bg-transparent border-dashed border-slate-400',
      replaceGroups: STYLE_GROUPS,
    },
    {
      id: 'destructive',
      label: 'Destructive',
      description: 'Czerwony przycisk do akcji nieodwracalnych',
      kind: 'style',
      classes:
        'bg-red-600 text-white hover:bg-red-700 border border-transparent shadow-sm',
      swatchClass: 'bg-red-600 border-red-600',
      replaceGroups: STYLE_GROUPS,
    },
    {
      id: 'pill-cta',
      label: 'Pill CTA',
      description: 'Zaokrąglony wyróżniony przycisk hero',
      kind: 'structure',
      classes:
        'px-6 py-2.5 rounded-full bg-slate-900 text-white hover:bg-slate-800 border border-transparent shadow-md font-semibold text-sm',
      swatchClass: 'bg-slate-900 border-slate-900 rounded-full',
      replaceGroups: [...STYLE_GROUPS, 'radius', 'padding', 'typography'],
    },
    {
      id: 'full-width',
      label: 'Full-Width Block',
      description: 'Przycisk rozciągnięty na całą szerokość formularza',
      kind: 'structure',
      classes:
        'w-full text-center justify-center px-5 py-3 rounded-lg bg-blue-600 text-white hover:bg-blue-700 border border-transparent shadow-sm font-semibold text-sm',
      swatchClass: 'bg-blue-500 border-blue-700',
      replaceGroups: [
        ...STYLE_GROUPS,
        'width',
        'radius',
        'padding',
        'typography',
      ],
    },
  ],
  Badge: [
    {
      id: 'info',
      label: 'Info',
      description: 'Chłodny błękit informacyjny',
      kind: 'style',
      classes: 'bg-blue-100 text-blue-700 border border-transparent',
      swatchClass: 'bg-blue-200 border-blue-400',
      replaceGroups: STYLE_GROUPS,
    },
    {
      id: 'success',
      label: 'Success',
      description: 'Szmaragdowy status pozytywny',
      kind: 'style',
      classes: 'bg-emerald-100 text-emerald-700 border border-transparent',
      swatchClass: 'bg-emerald-200 border-emerald-400',
      replaceGroups: STYLE_GROUPS,
    },
    {
      id: 'warning',
      label: 'Warning',
      description: 'Bursztynowe ostrzeżenie',
      kind: 'style',
      classes: 'bg-amber-100 text-amber-800 border border-transparent',
      swatchClass: 'bg-amber-200 border-amber-400',
      replaceGroups: STYLE_GROUPS,
    },
    {
      id: 'neutral',
      label: 'Neutral',
      description: 'Subtelny łupkowy znacznik',
      kind: 'style',
      classes: 'bg-slate-100 text-slate-700 border border-transparent',
      swatchClass: 'bg-slate-200 border-slate-300',
      replaceGroups: STYLE_GROUPS,
    },
    {
      id: 'danger',
      label: 'Danger',
      description: 'Czerwony status błędu lub alertu',
      kind: 'style',
      classes: 'bg-red-100 text-red-700 border border-transparent',
      swatchClass: 'bg-red-200 border-red-400',
      replaceGroups: STYLE_GROUPS,
    },
    {
      id: 'outline-tag',
      label: 'Outline Tag',
      description: 'Kompaktowa etykieta obrysowana',
      kind: 'structure',
      classes:
        'bg-white text-slate-700 border border-slate-300 rounded-md px-2.5 py-0.5 text-xs font-medium',
      swatchClass: 'bg-white border-slate-400',
      replaceGroups: [...STYLE_GROUPS, 'radius', 'padding', 'typography'],
    },
  ],
  Container: [
    {
      id: 'default',
      label: 'Default Surface',
      description: 'Czyste białe tło z cienkim obramowaniem',
      kind: 'style',
      classes: 'bg-white border border-slate-200 shadow-none',
      swatchClass: 'bg-white border-slate-300',
      replaceGroups: ['bg', 'border', 'shadow'],
    },
    {
      id: 'subtle',
      label: 'Subtle Panel',
      description: 'Delikatne jasnoszare tło sekcji',
      kind: 'style',
      classes: 'bg-slate-50 border border-slate-200 shadow-none',
      swatchClass: 'bg-slate-100 border-slate-300',
      replaceGroups: ['bg', 'border', 'shadow'],
    },
    {
      id: 'card',
      label: 'Elevated Card',
      description: 'Biała karta z miękkim cieniem i zaokrągleniem',
      kind: 'style',
      classes: 'bg-white border border-slate-200 shadow-md rounded-2xl',
      swatchClass: 'bg-white border-slate-300 shadow-sm',
      replaceGroups: ['bg', 'border', 'shadow', 'radius'],
    },
    {
      id: 'dark',
      label: 'Dark Surface',
      description: 'Ciemna kontrastowa powierzchnia z jasnym tekstem',
      kind: 'style',
      classes: 'bg-slate-900 text-white border border-slate-800 shadow-lg',
      swatchClass: 'bg-slate-900 border-slate-700',
      replaceGroups: ['bg', 'text', 'border', 'shadow'],
    },
    {
      id: 'row-between',
      label: 'Horizontal Row',
      description: 'Układ poziomy z równym rozłożeniem elementów',
      kind: 'structure',
      classes:
        'flex flex-row flex-wrap items-center justify-between gap-4 p-6 bg-white border border-slate-200 rounded-xl',
      swatchClass: 'bg-blue-50 border-blue-400',
      replaceGroups: ['layout', 'padding', 'bg', 'border', 'radius', 'shadow'],
    },
    {
      id: 'centered-hero',
      label: 'Centered Stack',
      description: 'Wyśrodkowana kolumna sekcji hero lub powitalnej',
      kind: 'structure',
      classes:
        'flex flex-col items-center text-center gap-4 p-10 bg-slate-50 border border-slate-200 rounded-2xl',
      swatchClass: 'bg-indigo-50 border-indigo-400',
      replaceGroups: ['layout', 'padding', 'bg', 'border', 'radius', 'shadow'],
    },
    {
      id: 'split-two-col',
      label: '2-Column Grid',
      description: 'Dwukolumnowa siatka responsywna na karty lub sekcje',
      kind: 'structure',
      classes:
        'grid grid-cols-2 gap-6 items-start p-6 bg-white border border-slate-200 rounded-2xl',
      swatchClass: 'bg-violet-50 border-violet-400',
      replaceGroups: ['layout', 'padding', 'bg', 'border', 'radius', 'shadow'],
    },
    {
      id: 'callout-banner',
      label: 'Dark CTA Banner',
      description: 'Ciemny baner poziomy wyróżniający akcję główną',
      kind: 'structure',
      classes:
        'flex flex-row items-center justify-between gap-6 p-8 bg-slate-900 text-white border border-slate-800 rounded-2xl shadow-lg',
      swatchClass: 'bg-slate-800 border-slate-600',
      replaceGroups: [
        'layout',
        'padding',
        'bg',
        'text',
        'border',
        'radius',
        'shadow',
      ],
    },
  ],
  Grid: [
    {
      id: 'grid-2-balanced',
      label: '2 Columns Balanced',
      description: 'Klasyczna siatka 2-kolumnowa o równej wysokości',
      kind: 'structure',
      classes:
        'grid grid-cols-2 gap-4 items-stretch p-4 bg-white border border-slate-200 rounded-xl',
      swatchClass: 'bg-blue-50 border-blue-400',
      replaceGroups: ['layout', 'padding', 'bg', 'border', 'radius'],
    },
    {
      id: 'grid-3-cards',
      label: '3 Columns Cards',
      description: 'Siatka 3 kolumn pod cennik lub funkcje',
      kind: 'structure',
      classes:
        'grid grid-cols-3 gap-5 items-stretch p-6 bg-slate-50 border border-slate-200 rounded-2xl',
      swatchClass: 'bg-indigo-50 border-indigo-400',
      replaceGroups: ['layout', 'padding', 'bg', 'border', 'radius'],
    },
    {
      id: 'grid-4-compact',
      label: '4 Columns Compact',
      description: 'Gęsta siatka 4-kolumnowa na metryki lub kafelki',
      kind: 'structure',
      classes:
        'grid grid-cols-4 gap-3 items-start p-4 bg-white border border-slate-200 rounded-xl',
      swatchClass: 'bg-emerald-50 border-emerald-400',
      replaceGroups: ['layout', 'padding', 'bg', 'border', 'radius'],
    },
    {
      id: 'grid-dark-bento',
      label: 'Dark Bento Grid',
      description: 'Ciemna siatka 3-kolumnowa w stylu Bento',
      kind: 'style',
      classes:
        'grid grid-cols-3 gap-4 items-stretch p-6 bg-slate-900 text-white border border-slate-800 rounded-2xl shadow-lg',
      swatchClass: 'bg-slate-900 border-slate-700',
      replaceGroups: ['layout', 'padding', 'bg', 'text', 'border', 'radius', 'shadow'],
    },
  ],
  Heading: [
    {
      id: 'hero-display',
      label: 'Hero Display',
      description: 'Duży wyrazisty nagłówek główny sekcji',
      kind: 'style',
      classes: 'text-4xl font-extrabold text-slate-900 tracking-tight leading-tight',
      swatchClass: 'bg-slate-900 border-slate-900',
      replaceGroups: ['typography', 'text'],
    },
    {
      id: 'section-title',
      label: 'Section Title',
      description: 'Standardowy nagłówek sekcji (H2)',
      kind: 'style',
      classes: 'text-2xl font-bold text-slate-900 tracking-tight',
      swatchClass: 'bg-slate-700 border-slate-700',
      replaceGroups: ['typography', 'text'],
    },
    {
      id: 'card-heading',
      label: 'Card Heading',
      description: 'Kompaktowy tytuł karty lub kolumny',
      kind: 'style',
      classes: 'text-lg font-semibold text-slate-900',
      swatchClass: 'bg-slate-500 border-slate-500',
      replaceGroups: ['typography', 'text'],
    },
    {
      id: 'eyebrow',
      label: 'Accent Kicker',
      description: 'Krótki nagłówek wprowadzający w kolorze akcentu',
      kind: 'structure',
      classes: 'text-sm font-bold text-blue-600 tracking-wide',
      swatchClass: 'bg-blue-600 border-blue-600',
      replaceGroups: ['typography', 'text'],
    },
  ],
  Text: [
    {
      id: 'body-lead',
      label: 'Body Lead',
      description: 'Wyróżniony akapit wprowadzający pod nagłówkiem',
      kind: 'style',
      classes: 'text-lg text-slate-600 leading-relaxed max-w-2xl',
      swatchClass: 'bg-slate-600 border-slate-600',
      replaceGroups: ['typography', 'text', 'width'],
    },
    {
      id: 'body-regular',
      label: 'Body Regular',
      description: 'Standardowy tekst opisu i treści',
      kind: 'style',
      classes: 'text-sm text-slate-600 leading-relaxed',
      swatchClass: 'bg-slate-500 border-slate-500',
      replaceGroups: ['typography', 'text'],
    },
    {
      id: 'muted-caption',
      label: 'Muted Caption',
      description: 'Drobny podpis lub tekst pomocniczy',
      kind: 'style',
      classes: 'text-xs text-slate-500 leading-normal',
      swatchClass: 'bg-slate-300 border-slate-400',
      replaceGroups: ['typography', 'text'],
    },
    {
      id: 'callout-note',
      label: 'Callout Surface',
      description: 'Wyróżniona notatka z tłem i obramowaniem',
      kind: 'structure',
      classes:
        'text-sm text-slate-700 leading-relaxed p-3.5 bg-slate-50 border border-slate-200 rounded-xl',
      swatchClass: 'bg-slate-100 border-slate-300',
      replaceGroups: ['typography', 'text', 'padding', 'bg', 'border', 'radius'],
    },
  ],
  Input: [
    {
      id: 'default',
      label: 'Default',
      description: 'Klasyczne pole z obramowaniem i niebieskim focusem',
      kind: 'style',
      classes:
        'bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500',
      swatchClass: 'bg-white border-slate-400',
      replaceGroups: [...STYLE_GROUPS, 'radius', 'padding'],
    },
    {
      id: 'filled',
      label: 'Filled',
      description: 'Wypełnione tło bez wyraźnej ramki',
      kind: 'style',
      classes:
        'bg-slate-100 border border-transparent rounded-lg px-3 py-2 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500',
      swatchClass: 'bg-slate-200 border-slate-300',
      replaceGroups: [...STYLE_GROUPS, 'radius', 'padding'],
    },
    {
      id: 'error',
      label: 'Error State',
      description: 'Pole z sygnalizacją błędu walidacji',
      kind: 'style',
      classes:
        'bg-red-50 border border-red-400 rounded-lg px-3 py-2 text-sm text-red-900 focus:outline-none focus:ring-2 focus:ring-red-500',
      swatchClass: 'bg-red-100 border-red-500',
      replaceGroups: [...STYLE_GROUPS, 'radius', 'padding'],
    },
    {
      id: 'search-pill',
      label: 'Search Pill',
      description: 'Zaokrąglone pole wyszukiwania z większym paddingiem',
      kind: 'structure',
      classes:
        'w-full bg-slate-50 border border-slate-300 rounded-full px-4 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500',
      swatchClass: 'bg-slate-100 border-blue-400 rounded-full',
      replaceGroups: [...STYLE_GROUPS, 'radius', 'padding', 'width'],
      extraProps: { placeholder: 'Szukaj...' },
    },
  ],
  Image: [
    {
      id: 'card-landscape',
      label: 'Landscape Card',
      description: 'Prostokątny obraz karty z miękkim zaokrągleniem',
      kind: 'structure',
      classes: 'w-full max-w-md h-48 rounded-xl object-cover shadow-sm',
      swatchClass: 'bg-sky-100 border-sky-400',
      replaceGroups: ['width', 'height', 'radius', 'shadow', 'border'],
    },
    {
      id: 'wide-banner',
      label: 'Wide Banner',
      description: 'Szeroki baner 100% szerokości z obramowaniem',
      kind: 'structure',
      classes:
        'w-full h-64 rounded-2xl object-cover border border-slate-200 shadow-md',
      swatchClass: 'bg-indigo-100 border-indigo-400',
      replaceGroups: ['width', 'height', 'radius', 'shadow', 'border'],
    },
    {
      id: 'square-avatar',
      label: 'Square Thumbnail',
      description: 'Kwadratowa miniatura 96×96 px',
      kind: 'structure',
      classes: 'w-24 h-24 rounded-xl object-cover border border-slate-200',
      swatchClass: 'bg-slate-200 border-slate-400',
      replaceGroups: ['width', 'height', 'radius', 'shadow', 'border'],
    },
    {
      id: 'circle-avatar',
      label: 'Circle Avatar',
      description: 'Okrągły awatar profilowy 64×64 px',
      kind: 'structure',
      classes:
        'w-16 h-16 rounded-full object-cover border-2 border-white shadow-sm',
      swatchClass: 'bg-emerald-100 border-emerald-400 rounded-full',
      replaceGroups: ['width', 'height', 'radius', 'shadow', 'border'],
    },
  ],
  Icon: [
    {
      id: 'plain',
      label: 'Minimal Icon',
      description: 'Czysta ikona bez tła',
      kind: 'style',
      classes: 'w-6 h-6 text-slate-700',
      swatchClass: 'bg-slate-100 border-slate-400',
      replaceGroups: ['width', 'height', 'text', 'bg', 'padding', 'radius', 'border'],
    },
    {
      id: 'soft-box',
      label: 'Soft Accent Box',
      description: 'Ikona w delikatnym niebieskim kafelku',
      kind: 'structure',
      classes:
        'w-10 h-10 p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100',
      swatchClass: 'bg-blue-100 border-blue-400',
      replaceGroups: ['width', 'height', 'text', 'bg', 'padding', 'radius', 'border'],
    },
    {
      id: 'solid-circle',
      label: 'Solid Circle',
      description: 'Biała ikona na okrągłym ciemnym tle',
      kind: 'structure',
      classes: 'w-10 h-10 p-2.5 rounded-full bg-slate-900 text-white shadow-sm',
      swatchClass: 'bg-slate-900 border-slate-900 rounded-full',
      replaceGroups: [
        'width',
        'height',
        'text',
        'bg',
        'padding',
        'radius',
        'border',
        'shadow',
      ],
    },
  ],
};

export const getVariantLibraryForType = (
  type: NodeType,
  customVariants?: CustomVariantsMap
): VariantLibraryPreset[] => [
  ...(VARIANT_LIBRARY[type] || []),
  ...(customVariants?.[type] || []),
];

const TEXT_SIZE_RE =
  /^text-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|\[[^\]]+\])$/;
const TEXT_ALIGN_RE = /^text-(?:left|center|right|justify|start|end)$/;
const BG_COLOR_RE = /^bg-(?:transparent|white|black|current|\[[^\]]+\]|[a-z]+-\d{2,3}(?:\/\d+)?)$/;
const BORDER_TOKEN_RE =
  /^(?:border|border-[0248]|border-(?:solid|dashed|dotted|none|transparent|white|black|slate-|gray-|zinc-|neutral-|stone-|red-|orange-|amber-|yellow-|lime-|green-|emerald-|teal-|cyan-|sky-|blue-|indigo-|violet-|purple-|fuchsia-|pink-|rose-))/;
const RADIUS_RE = /^rounded(?:-(?:none|sm|md|lg|xl|2xl|3xl|full))?$/;
const SHADOW_RE = /^shadow(?:-(?:none|sm|md|lg|xl|2xl|inner))?$/;
const PADDING_RE = /^p[xytrbl]?-(\d+(?:\.\d+)?|\[[^\]]+\])$/;
const WIDTH_RE = /^(?:w-|max-w-|min-w-)/;
const HEIGHT_RE = /^(?:h-|max-h-|min-h-)/;
const LAYOUT_RE =
  /^(?:flex|inline-flex|grid|block|inline-block|flex-row|flex-col|flex-row-reverse|flex-col-reverse|flex-wrap|flex-nowrap|grid-cols-\d+|items-|justify-|gap-\d+|text-center|text-left|text-right)$/;
const TYPOGRAPHY_RE =
  /^(?:font-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black)|tracking-|leading-)/;

const isTextColorToken = (token: string): boolean => {
  if (!token.startsWith('text-')) return false;
  if (TEXT_SIZE_RE.test(token) || TEXT_ALIGN_RE.test(token)) return false;
  return true;
};

const tokenMatchesGroup = (
  token: string,
  group: VariantTokenGroup
): boolean => {
  switch (group) {
    case 'bg':
      return BG_COLOR_RE.test(token);
    case 'text':
      return isTextColorToken(token);
    case 'border':
      return BORDER_TOKEN_RE.test(token);
    case 'radius':
      return RADIUS_RE.test(token);
    case 'shadow':
      return SHADOW_RE.test(token);
    case 'padding':
      return PADDING_RE.test(token);
    case 'width':
      return WIDTH_RE.test(token);
    case 'height':
      return HEIGHT_RE.test(token);
    case 'layout':
      return LAYOUT_RE.test(token);
    case 'typography':
      return TYPOGRAPHY_RE.test(token) || TEXT_SIZE_RE.test(token);
    case 'focus':
      return token.startsWith('focus:');
    case 'hover':
      return token.startsWith('hover:bg-') || token.startsWith('hover:text-');
    default:
      return false;
  }
};

export const detectActiveVariantPresetId = (
  nodeType: NodeType,
  currentVariant?: string,
  className = '',
  customVariants?: CustomVariantsMap
): string => {
  const presets = getVariantLibraryForType(nodeType, customVariants);
  if (currentVariant && presets.some((p) => p.id === currentVariant)) {
    return currentVariant;
  }
  const tokens = new Set(className.split(/\s+/).filter(Boolean));
  for (const preset of presets) {
    const presetTokens = preset.classes.split(/\s+/).filter(Boolean);
    if (
      presetTokens.length > 0 &&
      presetTokens.every((t) => tokens.has(t))
    ) {
      return preset.id;
    }
  }
  return '';
};

export const applyVariantLibraryPresetInTree = (
  prev: NodesMap,
  nodeIds: string[],
  presetId: string,
  customVariants?: CustomVariantsMap
): NodesMap => {
  const targetIds = nodeIds.filter(
    (id) => Boolean(prev[id]) && !isNodeLockedInTree(prev, id)
  );
  if (targetIds.length === 0) return prev;

  let changed = false;
  const next: NodesMap = { ...prev };

  for (const id of targetIds) {
    const existing = prev[id];
    if (!existing) continue;

    if (!presetId) {
      if (existing.variant) {
        changed = true;
        next[id] = { ...existing, variant: undefined };
      }
      continue;
    }

    const presets = getVariantLibraryForType(existing.type, customVariants);
    const preset = presets.find((p) => p.id === presetId);
    if (!preset) continue;

    const nextTokens = preset.classes.split(/\s+/).filter(Boolean);
    const currentTokens = (existing.props.className || '')
      .split(/\s+/)
      .filter(Boolean);

    const filteredTokens = currentTokens.filter((token) => {
      for (const group of preset.replaceGroups) {
        if (tokenMatchesGroup(token, group)) return false;
      }
      return true;
    });

    const dedupedMerged: string[] = [];
    const seen = new Set<string>();
    for (const token of [...filteredTokens, ...nextTokens]) {
      if (!seen.has(token)) {
        seen.add(token);
        dedupedMerged.push(token);
      }
    }

    const mergedClassName = dedupedMerged.join(' ');
    const nextProps: NodeProps = {
      ...existing.props,
      ...(preset.extraProps || {}),
      className: mergedClassName,
    };

    const propsChanged =
      mergedClassName !== (existing.props.className || '') ||
      Boolean(
        preset.extraProps &&
          Object.entries(preset.extraProps).some(
            ([k, v]) => existing.props[k] !== v
          )
      );

    if (propsChanged || existing.variant !== presetId) {
      changed = true;
      next[id] = {
        ...existing,
        variant: presetId,
        props: nextProps,
      };
    }
  }

  return changed ? next : prev;
};

const ALL_TOKEN_GROUPS: VariantTokenGroup[] = [
  'bg',
  'text',
  'border',
  'radius',
  'shadow',
  'padding',
  'width',
  'height',
  'layout',
  'typography',
  'focus',
  'hover',
];

const VALID_NODE_TYPES = new Set<NodeType>([
  'Container',
  'Grid',
  'Heading',
  'Text',
  'Button',
  'Badge',
  'Input',
  'Image',
  'Icon',
]);

const deriveSwatchClassFromClasses = (className: string): string => {
  const tokens = className.split(/\s+/).filter(Boolean);
  const bg = tokens.find((t) => BG_COLOR_RE.test(t) && t !== 'bg-transparent');
  const border = tokens.find(
    (t) =>
      BORDER_TOKEN_RE.test(t) &&
      t !== 'border' &&
      t !== 'border-transparent' &&
      t !== 'border-none'
  );
  const isPill = tokens.includes('rounded-full');
  const parts = [
    bg || 'bg-slate-200',
    border || 'border-slate-400',
    ...(isPill ? ['rounded-full'] : []),
  ];
  return parts.join(' ');
};

const inferReplaceGroupsFromClasses = (
  className: string
): VariantTokenGroup[] => {
  const tokens = className.split(/\s+/).filter(Boolean);
  const matched = new Set<VariantTokenGroup>();
  for (const token of tokens) {
    for (const group of ALL_TOKEN_GROUPS) {
      if (tokenMatchesGroup(token, group)) {
        matched.add(group);
      }
    }
  }
  return matched.size > 0 ? Array.from(matched) : [...STYLE_GROUPS];
};

const slugifyVariantName = (name: string): string => {
  const cleaned = name
    .trim()
    .replace(/[łŁ]/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'custom';
};

export const createCustomVariantPreset = (
  node: EditorNode,
  rawName: string,
  rawDescription?: string,
  idFactory?: () => string
): VariantLibraryPreset | null => {
  const label = rawName.trim();
  if (!label) return null;

  const normalizedClasses = (node.props.className || '')
    .replace(/\s+/g, ' ')
    .trim();
  const tokenCount = normalizedClasses
    ? normalizedClasses.split(' ').length
    : 0;
  const description =
    rawDescription?.trim() ||
    `Własny preset (${tokenCount} ${tokenCount === 1 ? 'klasa' : 'klas'})`;

  const id = idFactory
    ? idFactory()
    : `custom-${slugifyVariantName(label)}-${Date.now().toString(36)}`;

  const extraProps: Partial<NodeProps> = {};
  if (node.type === 'Input' && node.props.placeholder) {
    extraProps.placeholder = node.props.placeholder;
  }

  return {
    id,
    label,
    description,
    kind: 'style',
    classes: normalizedClasses,
    swatchClass: deriveSwatchClassFromClasses(normalizedClasses),
    replaceGroups: inferReplaceGroupsFromClasses(normalizedClasses),
    ...(Object.keys(extraProps).length > 0 ? { extraProps } : {}),
    isCustom: true,
    createdAt: Date.now(),
  };
};

export const addCustomVariantToMap = (
  prev: CustomVariantsMap,
  nodeType: NodeType,
  preset: VariantLibraryPreset
): CustomVariantsMap => {
  const existing = prev[nodeType] || [];
  const filtered = existing.filter((item) => item.id !== preset.id);
  return {
    ...prev,
    [nodeType]: [preset, ...filtered],
  };
};

export const deleteCustomVariantFromMap = (
  prev: CustomVariantsMap,
  nodeType: NodeType,
  presetId: string
): CustomVariantsMap => {
  const existing = prev[nodeType];
  if (!existing || existing.length === 0) return prev;
  const filtered = existing.filter((item) => item.id !== presetId);
  if (filtered.length === existing.length) return prev;
  return {
    ...prev,
    [nodeType]: filtered,
  };
};

export const normalizeCustomVariantsMap = (
  raw: unknown
): CustomVariantsMap => {
  if (!raw || typeof raw !== 'object') return {};
  const result: CustomVariantsMap = {};
  for (const [key, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_NODE_TYPES.has(key as NodeType) || !Array.isArray(list)) {
      continue;
    }
    const sanitized: VariantLibraryPreset[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      if (typeof rec.id !== 'string' || typeof rec.label !== 'string') continue;
      if (!rec.id.trim() || !rec.label.trim()) continue;
      const classes = typeof rec.classes === 'string' ? rec.classes.trim() : '';
      const replaceGroups = Array.isArray(rec.replaceGroups)
        ? rec.replaceGroups.filter((g): g is VariantTokenGroup =>
            ALL_TOKEN_GROUPS.includes(g as VariantTokenGroup)
          )
        : inferReplaceGroupsFromClasses(classes);
      sanitized.push({
        id: rec.id.trim(),
        label: rec.label.trim(),
        description:
          typeof rec.description === 'string' && rec.description.trim()
            ? rec.description.trim()
            : 'Własny preset',
        kind: rec.kind === 'structure' ? 'structure' : 'style',
        classes,
        swatchClass:
          typeof rec.swatchClass === 'string' && rec.swatchClass.trim()
            ? rec.swatchClass.trim()
            : deriveSwatchClassFromClasses(classes),
        replaceGroups:
          replaceGroups.length > 0 ? replaceGroups : [...STYLE_GROUPS],
        ...(rec.extraProps && typeof rec.extraProps === 'object'
          ? { extraProps: rec.extraProps as Partial<NodeProps> }
          : {}),
        isCustom: true,
        createdAt: typeof rec.createdAt === 'number' ? rec.createdAt : undefined,
      });
    }
    if (sanitized.length > 0) {
      result[key as NodeType] = sanitized;
    }
  }
  return result;
};

export const loadCustomVariantsFromStorage = (): CustomVariantsMap => {
  try {
    const raw = localStorage.getItem(CUSTOM_VARIANTS_STORAGE_KEY);
    if (!raw) return {};
    return normalizeCustomVariantsMap(JSON.parse(raw));
  } catch {
    return {};
  }
};

export const saveCustomVariantsToStorage = (map: CustomVariantsMap): void => {
  try {
    localStorage.setItem(CUSTOM_VARIANTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
};

