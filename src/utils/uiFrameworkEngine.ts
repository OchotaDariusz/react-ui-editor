import type {
  BootstrapVersion,
  EditorNode,
  LibrarySourceId,
  NodesMap,
  TailwindVersion,
  ThemeVariable,
  UiGraphicFramework,
} from '../types/editor';

import { SHADCN_THEME_VARS, toShadcnNode } from './shadcn';
import { readStoredString, writeStoredString } from './storage';

export const UI_GRAPHIC_FRAMEWORK_STORAGE_KEY =
  'react_ui_editor_graphic_framework_v1';

export interface UiFrameworkProfile {
  id: UiGraphicFramework;
  label: string;
  shortLabel: string;
  badge: string;
  tagline: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  surfaceColor: string;
  textColor: string;
  defaultThemeVars: ThemeVariable[];
}

export const UI_FRAMEWORK_PROFILES: Record<
  UiGraphicFramework,
  UiFrameworkProfile
> = {
  shadcn: {
    id: 'shadcn', label: 'shadcn/ui', shortLabel: 'shadcn/ui', badge: 'SC',
    tagline: 'Editable React components',
    description: 'Komponenty React z własnym kodem, tokenami kolorów i stylami Tailwind.',
    primaryColor: '#18181b', secondaryColor: '#f4f4f5', surfaceColor: '#ffffff',
    textColor: '#09090b', defaultThemeVars: SHADCN_THEME_VARS,
  },
  tailwind: {
    id: 'tailwind',
    label: 'Tailwind CSS',
    shortLabel: 'Tailwind',
    badge: 'TW',
    tagline: 'Utility-First CSS Framework',
    description:
      'Atomowe klasy narzędziowe (np. bg-blue-600, rounded-xl, shadow-sm, flex, gap-4) z bezpośrednim mapowaniem tokenów CSS.',
    primaryColor: '#2563eb',
    secondaryColor: '#475569',
    surfaceColor: '#ffffff',
    textColor: '#0f172a',
    defaultThemeVars: [
      {
        id: 'tv-primary',
        name: '--color-primary',
        label: 'Primary (Tailwind Blue)',
        value: '#2563eb',
        category: 'color',
      },
      {
        id: 'tv-secondary',
        name: '--color-secondary',
        label: 'Secondary (Slate)',
        value: '#475569',
        category: 'color',
      },
      {
        id: 'tv-surface',
        name: '--color-surface',
        label: 'Surface Background',
        value: '#ffffff',
        category: 'color',
      },
      {
        id: 'tv-text',
        name: '--color-text',
        label: 'Body Text',
        value: '#0f172a',
        category: 'color',
      },
      {
        id: 'tv-heading-size',
        name: '--font-size-heading',
        label: 'Heading Size',
        value: '30px',
        category: 'fontSize',
      },
      {
        id: 'tv-body-size',
        name: '--font-size-body',
        label: 'Body Font Size',
        value: '16px',
        category: 'fontSize',
      },
    ],
  },
  bootstrap: {
    id: 'bootstrap',
    label: 'Bootstrap',
    shortLabel: 'Bootstrap',
    badge: 'BS',
    tagline: 'Semantic Component CSS (.btn, .card, .alert)',
    description:
      'Semantyczne komponenty Bootstrap (.btn .btn-primary, .card, .badge, .form-control, .alert, siatka .row / .col-*) renderowane na żywo na płótnie.',
    primaryColor: '#0d6efd',
    secondaryColor: '#6c757d',
    surfaceColor: '#ffffff',
    textColor: '#212529',
    defaultThemeVars: [
      {
        id: 'tv-primary',
        name: '--color-primary',
        label: 'Bootstrap Primary (--bs-primary)',
        value: '#0d6efd',
        category: 'color',
      },
      {
        id: 'tv-secondary',
        name: '--color-secondary',
        label: 'Bootstrap Secondary (--bs-secondary)',
        value: '#6c757d',
        category: 'color',
      },
      {
        id: 'tv-surface',
        name: '--color-surface',
        label: 'Card / Surface (--bs-body-bg)',
        value: '#ffffff',
        category: 'color',
      },
      {
        id: 'tv-text',
        name: '--color-text',
        label: 'Body Text (--bs-body-color)',
        value: '#212529',
        category: 'color',
      },
      {
        id: 'tv-heading-size',
        name: '--font-size-heading',
        label: 'Heading Size (h2)',
        value: '32px',
        category: 'fontSize',
      },
      {
        id: 'tv-body-size',
        name: '--font-size-body',
        label: 'Body Font Size (1rem)',
        value: '16px',
        category: 'fontSize',
      },
    ],
  },
  material: {
    id: 'material',
    label: 'Material UI',
    shortLabel: 'Material UI',
    badge: 'MUI',
    tagline: 'Material UI v9',
    description:
      'Komponenty @mui/material (Button, Card, Chip, TextField, Alert, Switch) oraz tokeny Material Design 3 z żywym ThemeProviderem na płótnie.',
    primaryColor: '#1976d2',
    secondaryColor: '#9c27b0',
    surfaceColor: '#fef7ff',
    textColor: '#1d1b20',
    defaultThemeVars: [
      {
        id: 'tv-primary',
        name: '--color-primary',
        label: 'MUI Primary (palette.primary.main)',
        value: '#1976d2',
        category: 'color',
      },
      {
        id: 'tv-secondary',
        name: '--color-secondary',
        label: 'MUI Secondary (palette.secondary.main)',
        value: '#9c27b0',
        category: 'color',
      },
      {
        id: 'tv-surface',
        name: '--color-surface',
        label: 'Material Surface (background.paper)',
        value: '#ffffff',
        category: 'color',
      },
      {
        id: 'tv-text',
        name: '--color-text',
        label: 'Material On-Surface (text.primary)',
        value: '#1d1b20',
        category: 'color',
      },
      {
        id: 'tv-heading-size',
        name: '--font-size-heading',
        label: 'Typography h4/h5 Size',
        value: '32px',
        category: 'fontSize',
      },
      {
        id: 'tv-body-size',
        name: '--font-size-body',
        label: 'Typography body1 Size',
        value: '16px',
        category: 'fontSize',
      },
    ],
  },
};

export function isUiGraphicFramework(value: unknown): value is UiGraphicFramework {
  return typeof value === 'string' && Object.hasOwn(UI_FRAMEWORK_PROFILES, value);
}

export function loadSavedUiGraphicFramework(): UiGraphicFramework {
  const raw = readStoredString<string>(UI_GRAPHIC_FRAMEWORK_STORAGE_KEY, 'tailwind');
  return isUiGraphicFramework(raw) ? raw : 'tailwind';
}

export function persistUiGraphicFramework(
  framework: UiGraphicFramework
): void {
  writeStoredString(UI_GRAPHIC_FRAMEWORK_STORAGE_KEY, framework);
}

export function formatActiveFrameworkBadge(
  uiFramework: UiGraphicFramework,
  options: {
    tailwindVersion: TailwindVersion;
    bootstrapVersion: BootstrapVersion;
    enableMd3?: boolean;
  }
): string {
  if (uiFramework === 'shadcn') return 'shadcn/ui';
  if (uiFramework === 'bootstrap') {
    return `Bootstrap ${options.bootstrapVersion === '4.6.2' ? '4.6' : '5.2'}`;
  }
  if (uiFramework === 'material') {
    return options.enableMd3 ? 'MUI v9 + MD3' : 'Material UI v9';
  }
  return `Tailwind ${options.tailwindVersion}`;
}

const BOOTSTRAP_CLASS_REGEX =
  /\b(btn|btn-primary|btn-secondary|btn-success|btn-danger|btn-warning|btn-info|btn-outline-primary|btn-outline-secondary|card-body|card-title|card-text|form-control|form-select|form-group|alert-warning|alert-info|alert-success|alert-danger|badge-pill|badge-primary|jumbotron|list-group-item|col-md-\d+|d-flex|fw-bold|font-weight-bold)\b/;

const MATERIAL_CLASS_REGEX =
  /\b(mdc-button|mdc-button--raised|mdc-card|mdc-text-field|mdc-chip|MuiButton-root|MuiCard-root)\b/;

export function detectNodeGraphicFramework(
  node: EditorNode
): UiGraphicFramework {
  if (node.sourceLibrary === 'shadcn') return 'shadcn';
  if (
    node.sourceLibrary === 'mui-v9' ||
    node.sourceLibrary === 'md2' ||
    node.sourceLibrary === 'md3' ||
    Boolean(node.materialMeta?.componentTag) ||
    Boolean(node.materialMeta?.mdCustomTag)
  ) {
    return 'material';
  }
  if (
    node.sourceLibrary === 'bootstrap-4.6.2' ||
    node.sourceLibrary === 'bootstrap-5.2.3'
  ) {
    return 'bootstrap';
  }
  if (node.sourceLibrary === 'tailwind') {
    return 'tailwind';
  }

  const cls = node.props?.className || '';
  if (MATERIAL_CLASS_REGEX.test(cls)) {
    return 'material';
  }
  if (BOOTSTRAP_CLASS_REGEX.test(cls)) {
    return 'bootstrap';
  }
  return 'tailwind';
}

export interface CanvasFrameworkSummary {
  totalNodes: number;
  counts: Record<UiGraphicFramework, number>;
  dominantFramework: UiGraphicFramework;
  isMixed: boolean;
  isAlignedWithActive: boolean;
  statusLabel: string;
}

export function summarizeCanvasFrameworks(
  nodes: NodesMap,
  activeFramework: UiGraphicFramework
): CanvasFrameworkSummary {
  const counts: Record<UiGraphicFramework, number> = {
    shadcn: 0,
    tailwind: 0,
    bootstrap: 0,
    material: 0,
  };

  let totalNodes = 0;
  for (const [id, node] of Object.entries(nodes)) {
    if (id === 'root' || !node || node.type === 'CodeBlock') continue;
    totalNodes += 1;
    const detected = detectNodeGraphicFramework(node);
    counts[detected] += 1;
  }

  const nonZeroFrameworks = (
    Object.keys(counts) as UiGraphicFramework[]
  ).filter((k) => counts[k] > 0);

  let dominantFramework: UiGraphicFramework = activeFramework;
  let maxCount = -1;
  for (const fw of ['tailwind', 'bootstrap', 'material', 'shadcn'] as const) {
    if (counts[fw] > maxCount) {
      maxCount = counts[fw];
      dominantFramework = fw;
    }
  }

  const isMixed = nonZeroFrameworks.length > 1;
  const isAlignedWithActive =
    totalNodes === 0 ||
    (nonZeroFrameworks.length === 1 &&
      nonZeroFrameworks[0] === activeFramework);

  let statusLabel = '';
  if (totalNodes === 0) {
    statusLabel = `Puste płótno (${UI_FRAMEWORK_PROFILES[activeFramework].label})`;
  } else if (isAlignedWithActive) {
    statusLabel = `Spójny: 100% ${UI_FRAMEWORK_PROFILES[activeFramework].label} (${totalNodes}/${totalNodes} warstw)`;
  } else if (isMixed) {
    const parts: string[] = [];
    if (counts.shadcn) parts.push(`${counts.shadcn} shadcn/ui`);
    if (counts.tailwind > 0) parts.push(`${counts.tailwind} Tailwind`);
    if (counts.bootstrap > 0) parts.push(`${counts.bootstrap} Bootstrap`);
    if (counts.material > 0) parts.push(`${counts.material} Material UI`);
    statusLabel = `Mieszane warstwy na płótnie: ${parts.join(' · ')}`;
  } else {
    statusLabel = `Warstwy w ${UI_FRAMEWORK_PROFILES[dominantFramework].label} (${totalNodes}) — kliknij „Przekształć płótno”, aby przejść na ${UI_FRAMEWORK_PROFILES[activeFramework].label}`;
  }

  return {
    totalNodes,
    counts,
    dominantFramework,
    isMixed,
    isAlignedWithActive,
    statusLabel,
  };
}

export interface FrameworkConversionOptions {
  bootstrapVersion: BootstrapVersion;
  tailwindVersion?: TailwindVersion;
  preserveCustomColors?: boolean;
}

function isHorizontalContainer(node: EditorNode): boolean {
  const cls = node.props?.className || '';
  return (
    /(?:^|\s)(?:flex-row|studio-row)(?:\s|$)/.test(cls) ||
    /\bd-flex\b/.test(cls) && !/\bflex-col\b/.test(cls) && !/\bflex-column\b/.test(cls)
  );
}

function isSecondaryOrOutlineButton(node: EditorNode): {
  isSecondary: boolean;
  isOutline: boolean;
} {
  const cls = node.props?.className || '';
  const variant = node.htmlAttrs?.['data-variant'] || node.variant || '';
  const muiVariant = String(node.materialMeta?.muiProps?.variant || '');
  const muiColor = String(node.materialMeta?.muiProps?.color || '');

  const isOutline =
    variant === 'outline' ||
    muiVariant === 'outlined' ||
    /\bbtn-outline-/.test(cls) ||
    (/\bborder\b/.test(cls) && /\bbg-white\b|\bbg-transparent\b/.test(cls));

  const isSecondary =
    variant === 'secondary' ||
    muiColor === 'secondary' ||
    /\bbtn-secondary\b|\bbtn-outline-secondary\b/.test(cls) ||
    isOutline;

  return { isSecondary, isOutline };
}

function convertPresentation(
  node: EditorNode,
  targetFramework: UiGraphicFramework,
  options: FrameworkConversionOptions,
  allNodes?: NodesMap
): EditorNode {
  if (node.type === 'CodeBlock') return node;
  if (targetFramework === 'shadcn') return toShadcnNode(node);

  const isRoot = node.id === 'root';
  const bsSource: LibrarySourceId =
    options.bootstrapVersion === '4.6.2'
      ? 'bootstrap-4.6.2'
      : 'bootstrap-5.2.3';

  if (targetFramework === 'tailwind') {
    if (isRoot) {
      return {
        ...node,
        sourceLibrary: 'tailwind',
        materialMeta: undefined,
        props: {
          ...node.props,
          className:
            'p-4 md:p-8 bg-slate-50 min-h-full flex flex-col gap-6 font-sans text-slate-900',
        },
      };
    }

    const horizontal = isHorizontalContainer(node);
    let nextClassName = node.props?.className || '';

    switch (node.type) {
      case 'Container':
        nextClassName = horizontal
          ? 'flex flex-row flex-wrap items-center gap-3 pt-2'
          : 'p-6 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col gap-4';
        break;
      case 'Grid':
        nextClassName =
          'grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-white rounded-xl border border-slate-200';
        break;
      case 'Heading':
        nextClassName = 'text-2xl font-bold text-slate-900 tracking-tight';
        break;
      case 'Text':
        nextClassName = 'text-base text-slate-600 leading-relaxed';
        break;
      case 'Button': {
        const { isSecondary, isOutline } = isSecondaryOrOutlineButton(node);
        nextClassName =
          isOutline || isSecondary
            ? 'px-4 py-2 bg-white text-slate-700 font-medium rounded-lg border border-slate-300 hover:bg-slate-50 transition-colors w-fit'
            : 'px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors shadow-sm w-fit';
        break;
      }
      case 'Badge':
        nextClassName =
          'px-2.5 py-0.5 bg-blue-100 text-blue-800 text-xs font-semibold rounded-full w-fit';
        break;
      case 'Input':
        nextClassName =
          'px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 w-full max-w-xs';
        break;
      case 'Image':
        nextClassName =
          'w-full max-w-md h-48 object-cover rounded-xl shadow-sm border border-slate-200';
        break;
      default:
        break;
    }

    return {
      ...node,
      sourceLibrary: 'tailwind',
      materialMeta: undefined,
      props: {
        ...node.props,
        className: nextClassName,
      },
    };
  }

  if (targetFramework === 'bootstrap') {
    const isBs4 = options.bootstrapVersion === '4.6.2';
    if (isRoot) {
      return {
        ...node,
        sourceLibrary: bsSource,
        materialMeta: undefined,
        props: {
          ...node.props,
          className:
            'container-fluid p-3 p-md-4 bg-light d-flex flex-column studio-page',
        },
      };
    }

    const horizontal = isHorizontalContainer(node);
    let nextClassName = node.props?.className || '';

    switch (node.type) {
      case 'Container':
        nextClassName = horizontal
          ? 'd-flex flex-row flex-wrap align-items-center studio-row pt-2'
          : 'card shadow-sm p-3 p-md-4 bg-white d-flex flex-column studio-stack';
        break;
      case 'Grid':
        nextClassName = 'studio-grid p-3 bg-white border rounded shadow-sm';
        break;
      case 'Heading':
        nextClassName = isBs4
          ? 'h2 font-weight-bold text-dark mb-1'
          : 'h2 fw-bold text-dark mb-1';
        break;
      case 'Text':
        nextClassName = 'card-text text-muted mb-2';
        break;
      case 'Button': {
        const { isSecondary, isOutline } = isSecondaryOrOutlineButton(node);
        nextClassName = isOutline
          ? 'btn btn-outline-secondary'
          : isSecondary
            ? 'btn btn-secondary'
            : 'btn btn-primary';
        break;
      }
      case 'Badge':
        nextClassName = isBs4
          ? 'badge badge-pill badge-primary align-self-start'
          : 'badge rounded-pill bg-primary align-self-start';
        break;
      case 'Input':
        nextClassName = 'form-control';
        break;
      case 'Image':
        nextClassName = 'img-fluid rounded shadow-sm border';
        break;
      default:
        break;
    }

    return {
      ...node,
      sourceLibrary: bsSource,
      materialMeta: undefined,
      props: {
        ...node.props,
        className: nextClassName,
      },
    };
  }

  // targetFramework === 'material'
  if (isRoot) {
    return {
      ...node,
      sourceLibrary: 'mui-v9',
      materialMeta: undefined,
      props: {
        ...node.props,
        className:
          'studio-page',
      },
    };
  }

  const horizontal = isHorizontalContainer(node);
  const allChildButtons =
    allNodes &&
    node.children.length > 0 &&
    node.children.every((cid) => allNodes[cid]?.type === 'Button');

  switch (node.type) {
    case 'Container': {
      if (horizontal || allChildButtons) {
        return {
          ...node,
          sourceLibrary: 'mui-v9',
          materialMeta: undefined,
          props: {
            ...node.props,
            className: 'studio-row',
          },
        };
      }
      return {
        ...node,
        sourceLibrary: 'mui-v9',
        materialMeta: {
          componentTag: 'Card',
          muiProps: {
            variant: 'elevation',
            elevation: 2,
          },
        },
        props: {
          ...node.props,
          className: 'studio-card',
        },
      };
    }
    case 'Grid':
      return {
        ...node,
        sourceLibrary: 'mui-v9',
        materialMeta: undefined,
        props: {
          ...node.props,
          className:
            'studio-grid',
        },
      };
    case 'Heading':
      return {
        ...node,
        sourceLibrary: 'mui-v9',
        materialMeta: undefined,
        props: {
          ...node.props,
          className: 'studio-heading',
        },
      };
    case 'Text':
      return {
        ...node,
        sourceLibrary: 'mui-v9',
        materialMeta: undefined,
        props: {
          ...node.props,
          className: 'studio-body',
        },
      };
    case 'Button': {
      const { isSecondary, isOutline } = isSecondaryOrOutlineButton(node);
      return {
        ...node,
        sourceLibrary: 'mui-v9',
        materialMeta: {
          componentTag: 'Button',
          muiProps: {
            variant: isOutline ? 'outlined' : 'contained',
            color: isSecondary ? 'secondary' : 'primary',
            size: 'medium',
          },
        },
        props: {
          ...node.props,
          className: 'studio-inline',
        },
      };
    }
    case 'Badge':
      return {
        ...node,
        sourceLibrary: 'mui-v9',
        materialMeta: {
          componentTag: 'Chip',
          muiProps: {
            variant: 'filled',
            color: 'primary',
            size: 'small',
          },
        },
        props: {
          ...node.props,
          className: 'studio-inline',
        },
      };
    case 'Input':
      return {
        ...node,
        sourceLibrary: 'mui-v9',
        materialMeta: {
          componentTag: 'TextField',
          muiProps: {
            label: node.name || 'Pole tekstowe',
            variant: 'outlined',
            size: 'small',
            fullWidth: true,
          },
        },
        props: {
          ...node.props,
          className: 'studio-field',
        },
      };
    case 'Image':
      return {
        ...node,
        sourceLibrary: 'mui-v9',
        materialMeta: undefined,
        props: {
          ...node.props,
          className:
            'studio-media',
        },
      };
    default:
      return {
        ...node,
        sourceLibrary: 'mui-v9',
        materialMeta: undefined,
        props: { ...node.props, className: '' },
      };
  }
}

export function frameworkSource(framework: UiGraphicFramework, version: BootstrapVersion): LibrarySourceId {
  if (framework === 'bootstrap') return version === '4.6.2' ? 'bootstrap-4.6.2' : 'bootstrap-5.2.3';
  return framework === 'material' ? 'mui-v9' : framework;
}

export function convertSingleNodeToFramework(
  node: EditorNode,
  target: UiGraphicFramework,
  options: FrameworkConversionOptions,
  nodes?: NodesMap
): EditorNode {
  if (node.type === 'CodeBlock') return node;
  const source = frameworkSource(target, options.bootstrapVersion);
  if (node.sourceLibrary === source && (target === 'material' || !node.materialMeta)) return node;
  let input = node;
  if (node.sourceLibrary === 'shadcn' && target !== 'shadcn') {
    const attrs = { ...node.htmlAttrs };
    delete attrs['data-slot'];
    delete attrs['data-variant'];
    input = { ...node, htmlAttrs: Object.keys(attrs).length ? attrs : undefined };
    if (node.htmlAttrs?.['data-variant']) input.variant = node.htmlAttrs['data-variant'];
  }
  const output = convertPresentation(input, target, options, nodes);
  const responsive = node.props.className?.split(/\s+/).filter(token =>
    /^studio-(phone|base|md|lg|size)-/.test(token)
  ) ?? [];
  if (responsive.length || node.type === 'Icon') {
    const classes = node.type === 'Icon' && target !== 'tailwind' && target !== 'shadcn'
      ? '' : output.props.className;
    return { ...output, props: { ...output.props, className: [classes, ...responsive].filter(Boolean).join(' ') } };
  }
  return output;
}

export function convertCanvasTreeToFramework(
  nodes: NodesMap,
  targetFramework: UiGraphicFramework,
  options: FrameworkConversionOptions
): {
  nodes: NodesMap;
  themeVars: ThemeVariable[];
  convertedCount: number;
} {
  const nextNodes: NodesMap = {};
  let convertedCount = 0;

  for (const [id, node] of Object.entries(nodes)) {
    if (!node) continue;
    const converted = convertSingleNodeToFramework(
      node,
      targetFramework,
      options,
      nodes
    );
    nextNodes[id] = converted;
    if (id !== 'root' && converted !== node) {
      convertedCount += 1;
    }
  }

  const profile = UI_FRAMEWORK_PROFILES[targetFramework];
  const themeVars = profile.defaultThemeVars.map((v) => ({ ...v }));

  return {
    nodes: nextNodes,
    themeVars,
    convertedCount,
  };
}

export function adaptNewlyCreatedNodesToFramework(
  prevNodes: NodesMap,
  nextNodes: NodesMap,
  activeFramework: UiGraphicFramework,
  options: FrameworkConversionOptions
): NodesMap {
  let result = nextNodes;
  const library = frameworkSource(activeFramework, options.bootstrapVersion);
  for (const [id, node] of Object.entries(nextNodes)) {
    if (!node || node === prevNodes[id] || node.type === 'CodeBlock') continue;
    if (node.sourceLibrary === library && (activeFramework === 'material' || !node.materialMeta)) continue;
    const native = (!node.sourceLibrary || node.sourceLibrary === 'imported-web') && !node.materialMeta && activeFramework === 'tailwind';
    const adapted = native ? { ...node, sourceLibrary: library }
      : convertSingleNodeToFramework(node, activeFramework, options, nextNodes);
    if (result === nextNodes) result = { ...nextNodes };
    result[id] = adapted;
  }
  return result;
}

/** Bootstrap styles are mounted only for the active Bootstrap project. */
export function buildCanvasFrameworkScopedCss(
  bootstrapVersion: BootstrapVersion,
  themeVars: ThemeVariable[] = []
): string {
  const primary =
    themeVars.find((v) => v.name === '--color-primary')?.value ||
    (bootstrapVersion === '4.6.2' ? '#007bff' : '#0d6efd');
  const secondary =
    themeVars.find((v) => v.name === '--color-secondary')?.value || '#6c757d';
  const surface =
    themeVars.find((v) => v.name === '--color-surface')?.value || '#ffffff';
  const text =
    themeVars.find((v) => v.name === '--color-text')?.value || '#212529';
  const btnRadius = bootstrapVersion === '4.6.2' ? '0.25rem' : '0.375rem';
  const cardRadius = bootstrapVersion === '4.6.2' ? '0.25rem' : '0.5rem';

  return `
[data-canvas-artboard="true"] {
  --bs-primary: ${primary};
  --bs-secondary: ${secondary};
  --bs-success: #198754;
  --bs-danger: #dc3545;
  --bs-warning: #ffc107;
  --bs-info: #0dcaf0;
  --bs-body-bg: ${surface};
  --bs-body-color: ${text};
}

/* Scoped Bootstrap Buttons on Live Canvas */
[data-canvas-artboard="true"] .btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 500;
  line-height: 1.5;
  color: #212529;
  text-align: center;
  text-decoration: none;
  vertical-align: middle;
  cursor: pointer;
  user-select: none;
  background-color: transparent;
  border: 1px solid transparent;
  padding: 0.45rem 0.95rem;
  font-size: 0.925rem;
  border-radius: ${btnRadius};
  transition: color 0.15s ease-in-out, background-color 0.15s ease-in-out, border-color 0.15s ease-in-out, box-shadow 0.15s ease-in-out;
  width: fit-content;
}
[data-canvas-artboard="true"] .btn-lg {
  padding: 0.6rem 1.2rem;
  font-size: 1.1rem;
  border-radius: 0.5rem;
}
[data-canvas-artboard="true"] .btn-sm {
  padding: 0.25rem 0.55rem;
  font-size: 0.8rem;
  border-radius: 0.25rem;
}
[data-canvas-artboard="true"] .btn-primary {
  color: #ffffff;
  background-color: var(--bs-primary, #0d6efd);
  border-color: var(--bs-primary, #0d6efd);
  box-shadow: 0 1px 2px rgba(13, 110, 253, 0.18);
}
[data-canvas-artboard="true"] .btn-secondary {
  color: #ffffff;
  background-color: var(--bs-secondary, #6c757d);
  border-color: var(--bs-secondary, #6c757d);
}
[data-canvas-artboard="true"] .btn-success {
  color: #ffffff;
  background-color: #198754;
  border-color: #198754;
}
[data-canvas-artboard="true"] .btn-danger {
  color: #ffffff;
  background-color: #dc3545;
  border-color: #dc3545;
}
[data-canvas-artboard="true"] .btn-warning {
  color: #000000;
  background-color: #ffc107;
  border-color: #ffc107;
}
[data-canvas-artboard="true"] .btn-info {
  color: #000000;
  background-color: #0dcaf0;
  border-color: #0dcaf0;
}
[data-canvas-artboard="true"] .btn-outline-primary {
  color: var(--bs-primary, #0d6efd);
  border-color: var(--bs-primary, #0d6efd);
  background-color: transparent;
}
[data-canvas-artboard="true"] .btn-outline-secondary {
  color: var(--bs-secondary, #6c757d);
  border-color: var(--bs-secondary, #6c757d);
  background-color: #ffffff;
}

/* Scoped Bootstrap Cards & Containers */
[data-canvas-artboard="true"] .card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  word-wrap: break-word;
  background-color: var(--bs-body-bg, #ffffff);
  background-clip: border-box;
  border: 1px solid rgba(0, 0, 0, 0.125);
  border-radius: ${cardRadius};
}
[data-canvas-artboard="true"] .card-body {
  flex: 1 1 auto;
  padding: 1.25rem;
}
[data-canvas-artboard="true"] .card-title {
  margin-bottom: 0.5rem;
  font-weight: 600;
}
[data-canvas-artboard="true"] .card-text {
  color: #495057;
  line-height: 1.6;
}
[data-canvas-artboard="true"] .jumbotron {
  padding: 2rem 1.5rem;
  margin-bottom: 1.5rem;
  background-color: #e9ecef;
  border-radius: 0.5rem;
}

/* Scoped Bootstrap Badges & Alerts */
[data-canvas-artboard="true"] .badge {
  display: inline-block;
  padding: 0.35em 0.65em;
  font-size: 0.75em;
  font-weight: 700;
  line-height: 1;
  color: #ffffff;
  text-align: center;
  white-space: nowrap;
  vertical-align: baseline;
  border-radius: 0.375rem;
  width: fit-content;
}
[data-canvas-artboard="true"] .rounded-pill,
[data-canvas-artboard="true"] .badge-pill {
  border-radius: 50rem;
}
[data-canvas-artboard="true"] .bg-primary,
[data-canvas-artboard="true"] .badge-primary {
  background-color: var(--bs-primary, #0d6efd) !important;
  color: #ffffff;
}
[data-canvas-artboard="true"] .bg-secondary,
[data-canvas-artboard="true"] .badge-secondary {
  background-color: var(--bs-secondary, #6c757d) !important;
  color: #ffffff;
}
[data-canvas-artboard="true"] .bg-success,
[data-canvas-artboard="true"] .badge-success {
  background-color: #198754 !important;
  color: #ffffff;
}
[data-canvas-artboard="true"] .alert {
  position: relative;
  padding: 0.9rem 1.1rem;
  margin-bottom: 1rem;
  border: 1px solid transparent;
  border-radius: ${btnRadius};
}
[data-canvas-artboard="true"] .alert-warning {
  color: #664d03;
  background-color: #fff3cd;
  border-color: #ffecb5;
}
[data-canvas-artboard="true"] .alert-info {
  color: #055160;
  background-color: #cff4fc;
  border-color: #b6effb;
}
[data-canvas-artboard="true"] .alert-success {
  color: #0f5132;
  background-color: #d1e7dd;
  border-color: #badbcc;
}
[data-canvas-artboard="true"] .alert-danger {
  color: #842029;
  background-color: #f8d7da;
  border-color: #f5c2c7;
}

/* Scoped Bootstrap Forms, Typography & Utilities */
[data-canvas-artboard="true"] .form-control {
  display: block;
  width: 100%;
  padding: 0.45rem 0.75rem;
  font-size: 0.925rem;
  font-weight: 400;
  line-height: 1.5;
  color: #212529;
  background-color: #ffffff;
  background-clip: padding-box;
  border: 1px solid #ced4da;
  border-radius: ${btnRadius};
}
[data-canvas-artboard="true"] .d-flex {
  display: flex;
}
[data-canvas-artboard="true"] .align-items-center {
  align-items: center;
}
[data-canvas-artboard="true"] .justify-content-between {
  justify-content: space-between;
}
[data-canvas-artboard="true"] .fw-bold,
[data-canvas-artboard="true"] .font-weight-bold {
  font-weight: 700;
}
[data-canvas-artboard="true"] .text-muted {
  color: #6c757d;
}
[data-canvas-artboard="true"] .text-dark {
  color: var(--bs-body-color, #212529);
}
[data-canvas-artboard="true"] .bg-light {
  background-color: #f8f9fa;
}
[data-canvas-artboard="true"] .h2 {
  font-size: var(--font-size-heading, 1.875rem);
  line-height: 1.25;
}
[data-canvas-artboard="true"] .display-4 {
  font-size: 2.25rem;
  font-weight: 300;
  line-height: 1.2;
}
[data-canvas-artboard="true"] .lead {
  font-size: 1.15rem;
  font-weight: 400;
}
[data-canvas-artboard="true"] .row {
  display: flex;
  flex-wrap: wrap;
  row-gap: 1rem;
}
[data-canvas-artboard="true"] .row > [data-node-id] {
  width: 100%;
  min-width: 0;
  padding-inline: .5rem;
}
[data-canvas-artboard="true"] .flex-column { flex-direction: column; }
[data-canvas-artboard="true"] .align-self-start { align-self: flex-start; }
[data-canvas-artboard="true"] .img-fluid { max-width: 100%; height: auto; }
[data-canvas-artboard="true"] .container-fluid { width: 100%; }
[data-canvas-artboard="true"] .vstack { display: flex; flex-direction: column; }
[data-canvas-artboard="true"] .hstack, [data-canvas-artboard="true"] .input-group { display: flex; align-items: center; }
[data-canvas-artboard="true"] .text-bg-primary { background: var(--bs-primary); color: white; }
[data-canvas-artboard="true"] .alert-primary { background: #cfe2ff; border-color: #b6d4fe; color: #084298; }
[data-canvas-artboard="true"] .collapse.show { visibility: visible; }
[data-canvas-artboard="true"] .accordion-button { display: block; width: 100%; text-align: left; background: #e7f1ff; color: var(--bs-primary); }
[data-canvas-artboard="true"] :is(.accordion-button,.accordion-body) { padding: 1rem; border: 1px solid #dee2e6; }
[data-canvas-artboard="true"] .container {
  width: 100%; max-width: none; margin-inline: auto;
  padding-inline: ${bootstrapVersion === '4.6.2' ? '15px' : '12px'};
}
${[[576, 540], [768, 720], [992, 960], [1200, 1140], ...(bootstrapVersion === '5.2.3' ? [[1400, 1320]] : [])]
  .map(([min, width]) => `@container studio-canvas (min-width: ${min}px) {
  [data-canvas-artboard="true"] .container { max-width: ${width}px; }
}`).join('\n')}
[data-canvas-artboard="true"] .py-3 { padding-block: 1rem; }
[data-canvas-artboard="true"] .mb-3 { margin-bottom: 1rem; }
[data-canvas-artboard="true"] :is(.pe-4, .pr-4) { padding-right: 1.5rem; }
[data-canvas-artboard="true"] .p-3 { padding: 1rem; }
[data-canvas-artboard="true"] .p-4 { padding: 1.5rem; }
[data-canvas-artboard="true"] .gap-3 { gap: 1rem; }
@container studio-canvas (min-width: 768px) {
  [data-canvas-artboard="true"] .row > .col-md-6 { width: 50%; }
  [data-canvas-artboard="true"] .row > .col-md-4 { width: 33.333333%; }
  [data-canvas-artboard="true"] .p-md-4 { padding: 1.5rem; }
}

`.trim();
}
