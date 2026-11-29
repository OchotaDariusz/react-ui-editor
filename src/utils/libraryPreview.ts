import type { UiLibraryPreviewKind } from './uiLibrary';

export interface LibraryThumbnailProfile {
  stageHeightClass: string;
  canvasWidthClass: string;
  scaleClass: string;
  surfaceClass: string;
  zoomPercent: number;
}

/**
 * Deterministic Tailwind-only framing and scaling presets for rendering real
 * NodeBlueprint previews inside the Library sidebar without inline styles.
 * Every scale is calibrated so the entire rendered blueprint fits centered inside
 * its preview stage without clipping.
 */
export const LIBRARY_THUMBNAIL_PROFILES: Record<
  UiLibraryPreviewKind,
  LibraryThumbnailProfile
> = {
  navbar: {
    stageHeightClass: 'h-20',
    canvasWidthClass: 'w-[540px]',
    scaleClass: '[transform:scale(0.46)]',
    surfaceClass: 'bg-slate-100/90 dark:bg-slate-900',
    zoomPercent: 46,
  },
  breadcrumbs: {
    stageHeightClass: 'h-16',
    canvasWidthClass: 'w-[420px]',
    scaleClass: '[transform:scale(0.58)]',
    surfaceClass: 'bg-slate-100/90 dark:bg-slate-900',
    zoomPercent: 58,
  },
  'metric-card': {
    stageHeightClass: 'h-28',
    canvasWidthClass: 'w-[310px]',
    scaleClass: '[transform:scale(0.68)]',
    surfaceClass: 'bg-slate-100/90 dark:bg-slate-900',
    zoomPercent: 68,
  },
  'kpi-strip': {
    stageHeightClass: 'h-24',
    canvasWidthClass: 'w-[540px]',
    scaleClass: '[transform:scale(0.46)]',
    surfaceClass: 'bg-slate-100/90 dark:bg-slate-900',
    zoomPercent: 46,
  },
  'login-card': {
    stageHeightClass: 'h-36',
    canvasWidthClass: 'w-[360px]',
    scaleClass: '[transform:scale(0.46)]',
    surfaceClass: 'bg-slate-100/90 dark:bg-slate-900',
    zoomPercent: 46,
  },
  newsletter: {
    stageHeightClass: 'h-28',
    canvasWidthClass: 'w-[460px]',
    scaleClass: '[transform:scale(0.52)]',
    surfaceClass: 'bg-slate-100/90 dark:bg-slate-900',
    zoomPercent: 52,
  },
  'info-alert': {
    stageHeightClass: 'h-24',
    canvasWidthClass: 'w-[520px]',
    scaleClass: '[transform:scale(0.48)]',
    surfaceClass: 'bg-slate-100/90 dark:bg-slate-900',
    zoomPercent: 48,
  },
  'success-banner': {
    stageHeightClass: 'h-24',
    canvasWidthClass: 'w-[520px]',
    scaleClass: '[transform:scale(0.48)]',
    surfaceClass: 'bg-slate-100/90 dark:bg-slate-900',
    zoomPercent: 48,
  },
  testimonial: {
    stageHeightClass: 'h-32',
    canvasWidthClass: 'w-[380px]',
    scaleClass: '[transform:scale(0.58)]',
    surfaceClass: 'bg-slate-100/90 dark:bg-slate-900',
    zoomPercent: 58,
  },
  'feature-card': {
    stageHeightClass: 'h-32',
    canvasWidthClass: 'w-[350px]',
    scaleClass: '[transform:scale(0.56)]',
    surfaceClass: 'bg-slate-100/90 dark:bg-slate-900',
    zoomPercent: 56,
  },
};

export const getLibraryThumbnailProfile = (
  kind: UiLibraryPreviewKind
): LibraryThumbnailProfile => LIBRARY_THUMBNAIL_PROFILES[kind];
