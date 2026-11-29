import type { NodesMap } from '../types/editor';
import { BORDER_RADIUS_CLASSES, BOX_SHADOW_CLASSES } from './editorLogic';

export const ENTRANCE_ANIMATION_CLASSES = [
  'animate-fade-in',
  'animate-slide-up',
  'animate-scale-in',
] as const;

export type EntranceAnimationClass = (typeof ENTRANCE_ANIMATION_CLASSES)[number];

export const GLOBAL_ANIMATIONS_STORAGE_KEY =
  'react-ui-studio-global-animations';

export const parseStoredGlobalAnimationsFlag = (
  raw: string | null | undefined
): boolean => {
  if (raw === 'false' || raw === '0' || raw === 'disabled') return false;
  return true;
};

export interface CanvasEntranceAnimationsSummary {
  totalCount: number;
  nodeIds: string[];
  countsByClass: Record<EntranceAnimationClass, number>;
}

/**
 * Counts all canvas nodes that currently use entrance animations
 * (fade-in, slide-up, scale-in) so the Global Animations toggle can report live impact.
 */
export const summarizeCanvasEntranceAnimations = (
  nodes: NodesMap
): CanvasEntranceAnimationsSummary => {
  const countsByClass: Record<EntranceAnimationClass, number> = {
    'animate-fade-in': 0,
    'animate-slide-up': 0,
    'animate-scale-in': 0,
  };
  const nodeIds: string[] = [];

  for (const node of Object.values(nodes)) {
    const tokens = new Set((node.props?.className || '').split(/\s+/).filter(Boolean));
    let matched = false;
    for (const cls of ENTRANCE_ANIMATION_CLASSES) {
      if (tokens.has(cls)) {
        countsByClass[cls] += 1;
        matched = true;
      }
    }
    if (matched) {
      nodeIds.push(node.id);
    }
  }

  return {
    totalCount: nodeIds.length,
    nodeIds,
    countsByClass,
  };
};

export type SurfaceEffectPresetId =
  | 'flat-sharp'
  | 'subtle-card'
  | 'elevated-card'
  | 'floating-modal'
  | 'soft-pill'
  | 'recessed-inset';

export interface SurfaceEffectPreset {
  id: SurfaceEffectPresetId;
  name: string;
  description: string;
  radiusClass: (typeof BORDER_RADIUS_CLASSES)[number];
  shadowClass: (typeof BOX_SHADOW_CLASSES)[number];
}

export const SURFACE_EFFECT_PRESETS: readonly SurfaceEffectPreset[] = [
  {
    id: 'flat-sharp',
    name: 'Sharp Flat',
    description: 'Ostre krawędzie, bez cienia',
    radiusClass: 'rounded-none',
    shadowClass: 'shadow-none',
  },
  {
    id: 'subtle-card',
    name: 'Subtle Card',
    description: 'Delikatna karta interfejsu',
    radiusClass: 'rounded-lg',
    shadowClass: 'shadow-sm',
  },
  {
    id: 'elevated-card',
    name: 'Elevated Card',
    description: 'Wyraźna głębia dla kart i sekcji',
    radiusClass: 'rounded-xl',
    shadowClass: 'shadow-md',
  },
  {
    id: 'floating-modal',
    name: 'Floating Surface',
    description: 'Głęboki cień dla hero i okien',
    radiusClass: 'rounded-2xl',
    shadowClass: 'shadow-xl',
  },
  {
    id: 'soft-pill',
    name: 'Soft Pill',
    description: 'Pełne zaokrąglenie i miękki cień',
    radiusClass: 'rounded-full',
    shadowClass: 'shadow-lg',
  },
  {
    id: 'recessed-inset',
    name: 'Inset Field',
    description: 'Wklęsły cień wewnętrzny',
    radiusClass: 'rounded-md',
    shadowClass: 'shadow-inner',
  },
] as const;

const RADIUS_TOKEN_SET = new Set<string>(BORDER_RADIUS_CLASSES);
const SHADOW_TOKEN_SET = new Set<string>(BOX_SHADOW_CLASSES);

const isBaseRadiusToken = (token: string): boolean =>
  RADIUS_TOKEN_SET.has(token) || /^rounded-\[.+\]$/.test(token);

const isBaseShadowToken = (token: string): boolean =>
  SHADOW_TOKEN_SET.has(token) || /^shadow-\[.+\]$/.test(token);

/**
 * Replaces base border-radius and box-shadow utility tokens with the chosen preset
 * while preserving all other classes (including hover:/focus:/dark: variants).
 */
export const applySurfaceEffectPreset = (
  existingClassName: string,
  preset: SurfaceEffectPreset
): string => {
  const preserved = existingClassName
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => !isBaseRadiusToken(token) && !isBaseShadowToken(token));

  return [...preserved, preset.radiusClass, preset.shadowClass].join(' ');
};

/**
 * Clears base border-radius and box-shadow utility tokens cleanly.
 */
export const clearSurfaceEffectPreset = (existingClassName: string): string =>
  existingClassName
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => !isBaseRadiusToken(token) && !isBaseShadowToken(token))
    .join(' ');

/**
 * Detects whether a className matches one of the predefined surface effect presets.
 */
export const detectActiveSurfaceEffectPresetId = (
  className: string
): SurfaceEffectPresetId | '' => {
  const tokens = className.split(/\s+/).filter(Boolean);
  let activeRadius = '';
  let activeShadow = '';

  for (const token of tokens) {
    if (isBaseRadiusToken(token)) activeRadius = token;
    if (isBaseShadowToken(token)) activeShadow = token;
  }

  if (!activeRadius || !activeShadow) return '';
  const match = SURFACE_EFFECT_PRESETS.find(
    (preset) =>
      preset.radiusClass === activeRadius && preset.shadowClass === activeShadow
  );
  return match ? match.id : '';
};

/**
 * Returns the shared active preset ID across one or more selected nodes, or '' if mixed/none.
 */
export const detectSharedSurfaceEffectPresetId = (
  classNames: string[]
): SurfaceEffectPresetId | '' => {
  if (classNames.length === 0) return '';
  const first = detectActiveSurfaceEffectPresetId(classNames[0] || '');
  if (!first) return '';
  for (let i = 1; i < classNames.length; i++) {
    if (detectActiveSurfaceEffectPresetId(classNames[i] || '') !== first) {
      return '';
    }
  }
  return first;
};
