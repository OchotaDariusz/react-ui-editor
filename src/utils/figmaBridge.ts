import type {
  EditorNode,
  NodeBlueprint,
  NodesMap,
  NodeType,
  SeoMetadata,
  ThemeVariable,
} from '../types/editor';
import { isContainerNodeType } from './editorLogic';

export interface FigmaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface FigmaPaint {
  type: 'SOLID' | 'IMAGE';
  visible?: boolean;
  opacity?: number;
  color?: FigmaColor;
  imageRef?: string;
}

export interface FigmaTypeStyle {
  fontFamily: string;
  fontWeight: number;
  fontSize: number;
  lineHeightPx?: number;
  textAlignHorizontal?: 'LEFT' | 'CENTER' | 'RIGHT';
}

export interface FigmaEffect {
  type: 'DROP_SHADOW';
  visible: boolean;
  color: FigmaColor;
  offset: { x: number; y: number };
  radius: number;
}

export interface FigmaNode {
  id: string;
  name: string;
  type:
    | 'DOCUMENT'
    | 'CANVAS'
    | 'FRAME'
    | 'GROUP'
    | 'COMPONENT'
    | 'INSTANCE'
    | 'RECTANGLE'
    | 'ELLIPSE'
    | 'VECTOR'
    | 'BOOLEAN_OPERATION'
    | 'TEXT';
  visible?: boolean;
  layoutMode?: 'NONE' | 'HORIZONTAL' | 'VERTICAL';
  layoutWrap?: 'NO_WRAP' | 'WRAP';
  primaryAxisAlignItems?: 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN';
  counterAxisAlignItems?: 'MIN' | 'CENTER' | 'MAX';
  itemSpacing?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  fills?: FigmaPaint[];
  strokes?: FigmaPaint[];
  strokeWeight?: number;
  cornerRadius?: number;
  effects?: FigmaEffect[];
  absoluteBoundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  characters?: string;
  style?: FigmaTypeStyle;
  children?: FigmaNode[];
  pluginData?: Record<string, string>;
}

export interface FigmaDesignTokenExport {
  name: string;
  category: 'color' | 'fontSize';
  value: string;
}

export interface FigmaDocumentExport {
  schemaVersion: string;
  generator: string;
  exportedAt: string;
  name: string;
  document: FigmaNode;
  designTokens: FigmaDesignTokenExport[];
}

export interface FigmaImportResult {
  sourceKind: 'figma-json' | 'figma-svg';
  pageTitle: string;
  blueprint: NodeBlueprint;
  nodeCount: number;
  extractedTokens: ThemeVariable[];
  warnings: string[];
}

const TAILWIND_HEX_PALETTE: Record<string, string> = {
  'slate-50': '#f8fafc',
  'slate-100': '#f1f5f9',
  'slate-200': '#e2e8f0',
  'slate-300': '#cbd5e1',
  'slate-400': '#94a3b8',
  'slate-500': '#64748b',
  'slate-600': '#475569',
  'slate-700': '#334155',
  'slate-800': '#1e293b',
  'slate-900': '#0f172a',
  'slate-950': '#020617',
  'gray-50': '#f9fafb',
  'gray-100': '#f3f4f6',
  'gray-200': '#e5e7eb',
  'gray-500': '#6b7280',
  'gray-700': '#374151',
  'gray-900': '#111827',
  'blue-50': '#eff6ff',
  'blue-100': '#dbeafe',
  'blue-200': '#bfdbfe',
  'blue-500': '#3b82f6',
  'blue-600': '#2563eb',
  'blue-700': '#1d4ed8',
  'indigo-50': '#eef2ff',
  'indigo-100': '#e0e7ff',
  'indigo-600': '#4f46e5',
  'violet-50': '#f5f3ff',
  'violet-600': '#7c3aed',
  'emerald-50': '#ecfdf5',
  'emerald-100': '#d1fae5',
  'emerald-600': '#059669',
  'amber-50': '#fffbeb',
  'amber-100': '#fef3c7',
  'amber-500': '#f59e0b',
  'rose-50': '#fff1f2',
  'rose-600': '#e11d48',
  white: '#ffffff',
  black: '#000000',
};

const HEX_TO_TAILWIND_BG: Record<string, string> = {
  '#ffffff': 'bg-white',
  '#000000': 'bg-black',
  '#f8fafc': 'bg-slate-50',
  '#f1f5f9': 'bg-slate-100',
  '#e2e8f0': 'bg-slate-200',
  '#0f172a': 'bg-slate-900',
  '#1e293b': 'bg-slate-800',
  '#eff6ff': 'bg-blue-50',
  '#dbeafe': 'bg-blue-100',
  '#2563eb': 'bg-blue-600',
  '#1d4ed8': 'bg-blue-700',
  '#4f46e5': 'bg-indigo-600',
  '#059669': 'bg-emerald-600',
};

const HEX_TO_TAILWIND_TEXT: Record<string, string> = {
  '#ffffff': 'text-white',
  '#0f172a': 'text-slate-900',
  '#1e293b': 'text-slate-800',
  '#334155': 'text-slate-700',
  '#475569': 'text-slate-600',
  '#64748b': 'text-slate-500',
  '#94a3b8': 'text-slate-400',
  '#2563eb': 'text-blue-600',
  '#1d4ed8': 'text-blue-700',
  '#4f46e5': 'text-indigo-600',
};

const SPACING_SCALE: Record<string, number> = {
  '0': 0,
  '0.5': 2,
  '1': 4,
  '1.5': 6,
  '2': 8,
  '2.5': 10,
  '3': 12,
  '3.5': 14,
  '4': 16,
  '5': 20,
  '6': 24,
  '7': 28,
  '8': 32,
  '10': 40,
  '12': 48,
  '16': 64,
  '20': 80,
};

const PX_TO_SPACING_TOKEN: Array<[number, string]> = [
  [0, '0'],
  [4, '1'],
  [8, '2'],
  [12, '3'],
  [16, '4'],
  [20, '5'],
  [24, '6'],
  [32, '8'],
  [40, '10'],
  [48, '12'],
  [64, '16'],
];

const pxToTailwindSpacing = (prefix: string, px: number | undefined): string | null => {
  if (px === undefined || !Number.isFinite(px) || px <= 0) return null;
  let closest: [number, string] | null = null;
  let minDiff = Infinity;
  for (const entry of PX_TO_SPACING_TOKEN) {
    const diff = Math.abs(entry[0] - px);
    if (diff < minDiff) {
      minDiff = diff;
      closest = entry;
    }
  }
  if (closest && minDiff <= 3) {
    return `${prefix}-${closest[1]}`;
  }
  return `${prefix}-[${Math.round(px)}px]`;
};

const hexToFigmaColor = (hex: string, alpha = 1): FigmaColor => {
  const clean = hex.replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const intVal = parseInt(normalized, 16);
  if (Number.isNaN(intVal)) {
    return { r: 0.06, g: 0.09, b: 0.16, a: alpha };
  }
  return {
    r: Number((((intVal >> 16) & 255) / 255).toFixed(4)),
    g: Number((((intVal >> 8) & 255) / 255).toFixed(4)),
    b: Number(((intVal & 255) / 255).toFixed(4)),
    a: alpha,
  };
};

const figmaColorToHex = (color?: FigmaColor): string => {
  if (!color) return '#0f172a';
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`.toLowerCase();
};

const resolveTailwindColorFromTokens = (
  tokens: string[],
  prefix: 'bg-' | 'text-' | 'border-',
  themeVars: ThemeVariable[]
): string | null => {
  for (const token of tokens) {
    if (!token.startsWith(prefix)) continue;
    const raw = token.slice(prefix.length);
    if (raw.startsWith('[#') && raw.endsWith(']')) {
      return raw.slice(1, -1).toLowerCase();
    }
    if (raw.startsWith('[var(--') && raw.endsWith(')]')) {
      const varName = raw.slice(5, -1);
      const found = themeVars.find((v) => v.name === varName);
      if (found && /^#[0-9a-fA-F]{3,8}$/.test(found.value)) {
        return found.value.toLowerCase();
      }
    }
    if (TAILWIND_HEX_PALETTE[raw]) {
      return TAILWIND_HEX_PALETTE[raw];
    }
  }
  return null;
};

const parseSpacingToken = (token: string, prefixRe: RegExp): number | null => {
  const match = token.match(prefixRe);
  if (!match) return null;
  const val = match[1];
  if (val.startsWith('[') && val.endsWith('px]')) {
    const num = parseFloat(val.slice(1, -3));
    return Number.isFinite(num) ? num : null;
  }
  if (SPACING_SCALE[val] !== undefined) {
    return SPACING_SCALE[val];
  }
  const parsed = parseFloat(val);
  return Number.isFinite(parsed) ? parsed * 4 : null;
};

const extractLayoutMetrics = (className: string, node: EditorNode) => {
  const tokens = className.split(/\s+/).filter(Boolean);
  let paddingTop = 0;
  let paddingRight = 0;
  let paddingBottom = 0;
  let paddingLeft = 0;
  let itemSpacing = 12;
  let cornerRadius = 0;
  let strokeWeight = 0;
  let fontSize = node.type === 'Heading' ? 28 : node.type === 'Badge' ? 12 : 15;
  let fontWeight = node.type === 'Heading' ? 700 : node.type === 'Button' || node.type === 'Badge' ? 600 : 400;
  let textAlignHorizontal: 'LEFT' | 'CENTER' | 'RIGHT' = 'LEFT';
  let layoutMode: 'NONE' | 'HORIZONTAL' | 'VERTICAL' = 'VERTICAL';
  let layoutWrap: 'NO_WRAP' | 'WRAP' = 'NO_WRAP';
  let primaryAxisAlignItems: 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN' = 'MIN';
  let counterAxisAlignItems: 'MIN' | 'CENTER' | 'MAX' = 'MIN';
  let hasShadow = false;
  let explicitWidth: number | undefined;
  let explicitHeight: number | undefined;

  for (const t of tokens) {
    const pAll = parseSpacingToken(t, /^p-(.+)$/);
    if (pAll !== null) {
      paddingTop = pAll;
      paddingRight = pAll;
      paddingBottom = pAll;
      paddingLeft = pAll;
    }
    const px = parseSpacingToken(t, /^px-(.+)$/);
    if (px !== null) {
      paddingLeft = px;
      paddingRight = px;
    }
    const py = parseSpacingToken(t, /^py-(.+)$/);
    if (py !== null) {
      paddingTop = py;
      paddingBottom = py;
    }
    const gap = parseSpacingToken(t, /^gap-(.+)$/);
    if (gap !== null) itemSpacing = gap;

    if (t === 'flex-row') layoutMode = 'HORIZONTAL';
    if (t === 'flex-col') layoutMode = 'VERTICAL';
    if (t === 'flex-wrap') layoutWrap = 'WRAP';
    if (t === 'grid' || t.startsWith('grid-cols-')) {
      layoutMode = 'HORIZONTAL';
      layoutWrap = 'WRAP';
    }
    if (t === 'justify-center') primaryAxisAlignItems = 'CENTER';
    if (t === 'justify-between') primaryAxisAlignItems = 'SPACE_BETWEEN';
    if (t === 'justify-end') primaryAxisAlignItems = 'MAX';
    if (t === 'items-center') counterAxisAlignItems = 'CENTER';
    if (t === 'items-end') counterAxisAlignItems = 'MAX';
    if (t === 'text-center') textAlignHorizontal = 'CENTER';
    if (t === 'text-right') textAlignHorizontal = 'RIGHT';

    if (t === 'rounded-none') cornerRadius = 0;
    else if (t === 'rounded' || t === 'rounded-md') cornerRadius = 6;
    else if (t === 'rounded-lg') cornerRadius = 8;
    else if (t === 'rounded-xl') cornerRadius = 12;
    else if (t === 'rounded-2xl') cornerRadius = 16;
    else if (t === 'rounded-3xl') cornerRadius = 24;
    else if (t === 'rounded-full') cornerRadius = 999;

    if (t === 'border' || t.startsWith('border-')) strokeWeight = Math.max(strokeWeight, 1);
    if (t === 'border-2') strokeWeight = 2;
    if (t.startsWith('shadow')) hasShadow = true;

    if (t === 'text-xs') fontSize = 12;
    else if (t === 'text-sm') fontSize = 14;
    else if (t === 'text-base') fontSize = 16;
    else if (t === 'text-lg') fontSize = 18;
    else if (t === 'text-xl') fontSize = 20;
    else if (t === 'text-2xl') fontSize = 24;
    else if (t === 'text-3xl') fontSize = 30;
    else if (t === 'text-4xl') fontSize = 36;
    else if (t === 'text-5xl') fontSize = 48;
    else {
      const arbText = t.match(/^text-\[(\d+(?:\.\d+)?)px\]$/);
      if (arbText) fontSize = parseFloat(arbText[1]);
    }

    if (t === 'font-medium') fontWeight = 500;
    else if (t === 'font-semibold') fontWeight = 600;
    else if (t === 'font-bold') fontWeight = 700;
    else if (t === 'font-extrabold') fontWeight = 800;

    const arbW = t.match(/^w-\[(\d+(?:\.\d+)?)px\]$/);
    if (arbW) explicitWidth = parseFloat(arbW[1]);
    const arbH = t.match(/^h-\[(\d+(?:\.\d+)?)px\]$/);
    if (arbH) explicitHeight = parseFloat(arbH[1]);
  }

  return {
    paddingTop,
    paddingRight,
    paddingBottom,
    paddingLeft,
    itemSpacing,
    cornerRadius,
    strokeWeight,
    fontSize,
    fontWeight,
    textAlignHorizontal,
    layoutMode,
    layoutWrap,
    primaryAxisAlignItems,
    counterAxisAlignItems,
    hasShadow,
    explicitWidth,
    explicitHeight,
  };
};

export const exportCanvasToFigmaDocument = (
  nodes: NodesMap,
  themeVars: ThemeVariable[] = [],
  seo?: SeoMetadata,
  canvasWidth = 1024
): FigmaDocumentExport => {
  let idCounter = 1;
  const nextFigmaId = (prefix: string) => `${prefix}:${idCounter++}`;

  const buildNode = (
    nodeId: string,
    x: number,
    y: number,
    availableWidth: number
  ): { figmaNode: FigmaNode; height: number } => {
    const node = nodes[nodeId];
    if (!node) {
      return {
        figmaNode: {
          id: nextFigmaId('frame'),
          name: 'Empty',
          type: 'FRAME',
          children: [],
        },
        height: 0,
      };
    }

    const cls = node.props?.className || '';
    const tokens = cls.split(/\s+/).filter(Boolean);
    const metrics = extractLayoutMetrics(cls, node);
    const nodeWidth = Math.max(
      120,
      Math.min(availableWidth, metrics.explicitWidth || availableWidth)
    );

    const bgHex =
      resolveTailwindColorFromTokens(tokens, 'bg-', themeVars) ||
      (nodeId === 'root'
        ? '#ffffff'
        : node.type === 'Button'
          ? '#2563eb'
          : node.type === 'Badge'
            ? '#dbeafe'
            : node.type === 'Input'
              ? '#ffffff'
              : null);

    const borderHex =
      resolveTailwindColorFromTokens(tokens, 'border-', themeVars) ||
      (metrics.strokeWeight > 0 ? '#cbd5e1' : null);

    const textHex =
      resolveTailwindColorFromTokens(tokens, 'text-', themeVars) ||
      (node.type === 'Button'
        ? '#ffffff'
        : node.type === 'Badge'
          ? '#1d4ed8'
          : node.type === 'Text'
            ? '#475569'
            : '#0f172a');

    const fills: FigmaPaint[] = bgHex
      ? [{ type: 'SOLID', visible: true, color: hexToFigmaColor(bgHex) }]
      : [];
    const strokes: FigmaPaint[] =
      borderHex && metrics.strokeWeight > 0
        ? [{ type: 'SOLID', visible: true, color: hexToFigmaColor(borderHex) }]
        : [];
    const effects: FigmaEffect[] = metrics.hasShadow
      ? [
          {
            type: 'DROP_SHADOW',
            visible: true,
            color: { r: 0.06, g: 0.09, b: 0.16, a: 0.08 },
            offset: { x: 0, y: 4 },
            radius: 12,
          },
        ]
      : [];

    if (isContainerNodeType(node.type)) {
      const innerX = x + metrics.paddingLeft;
      let innerY = y + metrics.paddingTop;
      const innerWidth = Math.max(
        nodeWidth - metrics.paddingLeft - metrics.paddingRight,
        100
      );
      const childFigmaNodes: FigmaNode[] = [];
      const isHorizontal = metrics.layoutMode === 'HORIZONTAL';

      if (isHorizontal && node.children.length > 0) {
        const cols = Math.min(node.children.length, 3);
        const colW = Math.max(
          (innerWidth - metrics.itemSpacing * (cols - 1)) / cols,
          120
        );
        let rowMaxH = 0;
        let colIdx = 0;
        for (const childId of node.children) {
          const childX = innerX + colIdx * (colW + metrics.itemSpacing);
          const built = buildNode(childId, childX, innerY, colW);
          childFigmaNodes.push(built.figmaNode);
          rowMaxH = Math.max(rowMaxH, built.height);
          colIdx += 1;
          if (colIdx >= cols) {
            colIdx = 0;
            innerY += rowMaxH + metrics.itemSpacing;
            rowMaxH = 0;
          }
        }
        if (colIdx > 0) {
          innerY += rowMaxH + metrics.itemSpacing;
        }
      } else {
        for (const childId of node.children) {
          const built = buildNode(childId, innerX, innerY, innerWidth);
          childFigmaNodes.push(built.figmaNode);
          innerY += built.height + metrics.itemSpacing;
        }
      }

      const contentHeight =
        node.children.length > 0
          ? innerY - (y + metrics.paddingTop) - metrics.itemSpacing
          : 48;
      const totalHeight = Math.max(
        metrics.explicitHeight || 0,
        contentHeight + metrics.paddingTop + metrics.paddingBottom,
        72
      );

      return {
        figmaNode: {
          id: nextFigmaId('frame'),
          name: node.name || (nodeId === 'root' ? 'Page Root' : 'Container'),
          type: 'FRAME',
          visible: !node.hidden,
          layoutMode: metrics.layoutMode,
          layoutWrap: metrics.layoutWrap,
          primaryAxisAlignItems: metrics.primaryAxisAlignItems,
          counterAxisAlignItems: metrics.counterAxisAlignItems,
          itemSpacing: metrics.itemSpacing,
          paddingTop: metrics.paddingTop,
          paddingRight: metrics.paddingRight,
          paddingBottom: metrics.paddingBottom,
          paddingLeft: metrics.paddingLeft,
          fills,
          strokes,
          strokeWeight: metrics.strokeWeight,
          cornerRadius: metrics.cornerRadius,
          effects,
          absoluteBoundingBox: {
            x: Math.round(x),
            y: Math.round(y),
            width: Math.round(nodeWidth),
            height: Math.round(totalHeight),
          },
          children: childFigmaNodes,
          pluginData: {
            studioNodeType: node.type,
            ...(cls ? { tailwindClasses: cls } : {}),
          },
        },
        height: totalHeight,
      };
    }

    if (node.type === 'Heading' || node.type === 'Text') {
      const characters = node.content || node.name || '';
      const lineCount = Math.max(1, Math.ceil(characters.length / Math.max(24, Math.floor(nodeWidth / (metrics.fontSize * 0.55)))));
      const totalHeight = Math.max(
        metrics.explicitHeight || 0,
        Math.round(lineCount * metrics.fontSize * 1.4)
      );
      return {
        figmaNode: {
          id: nextFigmaId('text'),
          name: node.name || node.type,
          type: 'TEXT',
          visible: !node.hidden,
          characters,
          fills: [{ type: 'SOLID', visible: true, color: hexToFigmaColor(textHex) }],
          style: {
            fontFamily: 'Inter',
            fontWeight: metrics.fontWeight,
            fontSize: metrics.fontSize,
            lineHeightPx: Math.round(metrics.fontSize * 1.4),
            textAlignHorizontal: metrics.textAlignHorizontal,
          },
          absoluteBoundingBox: {
            x: Math.round(x),
            y: Math.round(y),
            width: Math.round(nodeWidth),
            height: Math.round(totalHeight),
          },
          pluginData: {
            studioNodeType: node.type,
            ...(cls ? { tailwindClasses: cls } : {}),
          },
        },
        height: totalHeight,
      };
    }

    if (node.type === 'Button' || node.type === 'Badge' || node.type === 'Input') {
      const label =
        node.type === 'Input'
          ? node.props?.placeholder || 'Wpisz tekst...'
          : node.content || node.name;
      const estimatedW =
        metrics.explicitWidth ||
        (node.type === 'Input'
          ? Math.min(nodeWidth, 340)
          : Math.min(nodeWidth, Math.max(label.length * 8.5 + 36, node.type === 'Badge' ? 92 : 136)));
      const h = metrics.explicitHeight || (node.type === 'Badge' ? 28 : 42);
      const padX = node.type === 'Badge' ? 12 : 20;
      const padY = node.type === 'Badge' ? 4 : 10;

      return {
        figmaNode: {
          id: nextFigmaId('frame'),
          name: node.name || node.type,
          type: 'FRAME',
          visible: !node.hidden,
          layoutMode: 'HORIZONTAL',
          primaryAxisAlignItems: node.type === 'Input' ? 'MIN' : 'CENTER',
          counterAxisAlignItems: 'CENTER',
          itemSpacing: 8,
          paddingTop: padY,
          paddingRight: padX,
          paddingBottom: padY,
          paddingLeft: padX,
          fills,
          strokes:
            strokes.length > 0
              ? strokes
              : node.type === 'Input'
                ? [{ type: 'SOLID', visible: true, color: hexToFigmaColor('#cbd5e1') }]
                : [],
          strokeWeight: node.type === 'Input' ? Math.max(1, metrics.strokeWeight) : metrics.strokeWeight,
          cornerRadius:
            metrics.cornerRadius || (node.type === 'Badge' ? 999 : 8),
          effects,
          absoluteBoundingBox: {
            x: Math.round(x),
            y: Math.round(y),
            width: Math.round(estimatedW),
            height: Math.round(h),
          },
          children: [
            {
              id: nextFigmaId('text'),
              name: `${node.name || node.type} Label`,
              type: 'TEXT',
              characters: label,
              fills: [
                {
                  type: 'SOLID',
                  visible: true,
                  color: hexToFigmaColor(node.type === 'Input' ? '#94a3b8' : textHex),
                },
              ],
              style: {
                fontFamily: 'Inter',
                fontWeight: metrics.fontWeight,
                fontSize: metrics.fontSize,
                lineHeightPx: Math.round(metrics.fontSize * 1.3),
                textAlignHorizontal: node.type === 'Input' ? 'LEFT' : 'CENTER',
              },
              absoluteBoundingBox: {
                x: Math.round(x + padX),
                y: Math.round(y + padY),
                width: Math.max(40, Math.round(estimatedW - padX * 2)),
                height: Math.max(18, Math.round(h - padY * 2)),
              },
            },
          ],
          pluginData: {
            studioNodeType: node.type,
            ...(cls ? { tailwindClasses: cls } : {}),
          },
        },
        height: h,
      };
    }

    if (node.type === 'Image') {
      const w = Math.min(nodeWidth, metrics.explicitWidth || 440);
      const h = metrics.explicitHeight || 220;
      return {
        figmaNode: {
          id: nextFigmaId('rect'),
          name: node.name || 'Image',
          type: 'RECTANGLE',
          visible: !node.hidden,
          fills: [
            {
              type: 'IMAGE',
              visible: true,
              imageRef: node.props?.src || '',
            },
          ],
          strokes,
          strokeWeight: metrics.strokeWeight,
          cornerRadius: metrics.cornerRadius || 12,
          absoluteBoundingBox: {
            x: Math.round(x),
            y: Math.round(y),
            width: Math.round(w),
            height: Math.round(h),
          },
          pluginData: {
            studioNodeType: 'Image',
            ...(node.props?.src ? { imageSrc: node.props.src } : {}),
            ...(cls ? { tailwindClasses: cls } : {}),
          },
        },
        height: h,
      };
    }

    // Icon
    const iconSize = metrics.explicitWidth || 24;
    return {
      figmaNode: {
        id: nextFigmaId('vector'),
        name: node.props?.iconName || node.name || 'Icon',
        type: 'VECTOR',
        visible: !node.hidden,
        fills: [{ type: 'SOLID', visible: true, color: hexToFigmaColor(textHex) }],
        absoluteBoundingBox: {
          x: Math.round(x),
          y: Math.round(y),
          width: Math.round(iconSize),
          height: Math.round(iconSize),
        },
        pluginData: {
          studioNodeType: 'Icon',
          iconName: node.props?.iconName || 'Sparkles',
          ...(cls ? { tailwindClasses: cls } : {}),
        },
      },
      height: iconSize,
    };
  };

  const rootBuilt = buildNode('root', 0, 0, canvasWidth);
  const pageTitle = seo?.title?.trim() || 'React UI Studio Page';

  return {
    schemaVersion: '1.0',
    generator: 'React UI Studio Figma Bridge',
    exportedAt: new Date().toISOString(),
    name: pageTitle,
    document: {
      id: '0:0',
      name: 'Document',
      type: 'DOCUMENT',
      children: [
        {
          id: '0:1',
          name: pageTitle,
          type: 'CANVAS',
          children: [rootBuilt.figmaNode],
        },
      ],
    },
    designTokens: themeVars.map((v) => ({
      name: v.name,
      category: v.category,
      value: v.value,
    })),
  };
};

const figmaClassesForFrame = (node: FigmaNode): string => {
  const classes: string[] = [];

  if (node.layoutMode === 'HORIZONTAL') {
    classes.push(node.layoutWrap === 'WRAP' ? 'grid grid-cols-1 md:grid-cols-3' : 'flex flex-row flex-wrap');
  } else {
    classes.push('flex flex-col');
  }

  if (node.primaryAxisAlignItems === 'CENTER') classes.push('justify-center');
  else if (node.primaryAxisAlignItems === 'SPACE_BETWEEN') classes.push('justify-between');
  else if (node.primaryAxisAlignItems === 'MAX') classes.push('justify-end');

  if (node.counterAxisAlignItems === 'CENTER') classes.push('items-center');
  else if (node.counterAxisAlignItems === 'MAX') classes.push('items-end');
  else if (node.counterAxisAlignItems === 'MIN' || node.layoutMode !== 'HORIZONTAL') {
    classes.push('items-start');
  }

  const gapTok = pxToTailwindSpacing('gap', node.itemSpacing);
  if (gapTok) classes.push(gapTok);

  const pt = node.paddingTop ?? 0;
  const pr = node.paddingRight ?? 0;
  const pb = node.paddingBottom ?? 0;
  const pl = node.paddingLeft ?? 0;
  if (pt > 0 || pr > 0 || pb > 0 || pl > 0) {
    if (pt === pr && pr === pb && pb === pl) {
      const tok = pxToTailwindSpacing('p', pt);
      if (tok) classes.push(tok);
    } else {
      if (pl === pr && pl > 0) {
        const tok = pxToTailwindSpacing('px', pl);
        if (tok) classes.push(tok);
      } else {
        const lt = pxToTailwindSpacing('pl', pl);
        const rt = pxToTailwindSpacing('pr', pr);
        if (lt) classes.push(lt);
        if (rt) classes.push(rt);
      }
      if (pt === pb && pt > 0) {
        const tok = pxToTailwindSpacing('py', pt);
        if (tok) classes.push(tok);
      } else {
        const tt = pxToTailwindSpacing('pt', pt);
        const bt = pxToTailwindSpacing('pb', pb);
        if (tt) classes.push(tt);
        if (bt) classes.push(bt);
      }
    }
  }

  const solidFill = node.fills?.find((f) => f.visible !== false && f.type === 'SOLID' && f.color);
  if (solidFill?.color) {
    const hex = figmaColorToHex(solidFill.color);
    classes.push(HEX_TO_TAILWIND_BG[hex] || `bg-[${hex}]`);
  }

  const solidStroke = node.strokes?.find((s) => s.visible !== false && s.type === 'SOLID' && s.color);
  if (solidStroke?.color && (node.strokeWeight ?? 1) > 0) {
    const hex = figmaColorToHex(solidStroke.color);
    classes.push('border', hex === '#e2e8f0' ? 'border-slate-200' : hex === '#cbd5e1' ? 'border-slate-300' : `border-[${hex}]`);
  }

  if (node.cornerRadius && node.cornerRadius > 0) {
    if (node.cornerRadius >= 999) classes.push('rounded-full');
    else if (node.cornerRadius >= 24) classes.push('rounded-3xl');
    else if (node.cornerRadius >= 16) classes.push('rounded-2xl');
    else if (node.cornerRadius >= 12) classes.push('rounded-xl');
    else if (node.cornerRadius >= 8) classes.push('rounded-lg');
    else classes.push('rounded-md');
  }

  if (node.effects?.some((e) => e.visible !== false)) {
    classes.push('shadow-sm');
  }

  return Array.from(new Set(classes)).join(' ');
};

const figmaClassesForText = (node: FigmaNode): { classes: string; isHeading: boolean } => {
  const fontSize = node.style?.fontSize ?? 15;
  const fontWeight = node.style?.fontWeight ?? 400;
  const isHeading =
    fontSize >= 20 ||
    (fontWeight >= 600 && /head|title|hero|nagł|tytuł|h1|h2|h3/i.test(node.name || ''));

  const classes: string[] = [];
  if (fontSize >= 44) classes.push('text-5xl');
  else if (fontSize >= 34) classes.push('text-4xl');
  else if (fontSize >= 28) classes.push('text-3xl');
  else if (fontSize >= 22) classes.push('text-2xl');
  else if (fontSize >= 19) classes.push('text-xl');
  else if (fontSize >= 17) classes.push('text-lg');
  else if (fontSize >= 15) classes.push('text-base');
  else if (fontSize >= 13) classes.push('text-sm');
  else classes.push('text-xs');

  if (fontWeight >= 700) classes.push('font-bold');
  else if (fontWeight >= 600) classes.push('font-semibold');
  else if (fontWeight >= 500) classes.push('font-medium');

  if (node.style?.textAlignHorizontal === 'CENTER') classes.push('text-center');
  else if (node.style?.textAlignHorizontal === 'RIGHT') classes.push('text-right');

  const fill = node.fills?.find((f) => f.visible !== false && f.type === 'SOLID' && f.color);
  if (fill?.color) {
    const hex = figmaColorToHex(fill.color);
    classes.push(HEX_TO_TAILWIND_TEXT[hex] || `text-[${hex}]`);
  } else {
    classes.push(isHeading ? 'text-slate-900' : 'text-slate-600');
  }

  return { classes: classes.join(' '), isHeading };
};

const findTextChildContent = (node: FigmaNode): string | null => {
  if (!node.children || node.children.length === 0) return null;
  for (const child of node.children) {
    if (child.type === 'TEXT' && child.characters?.trim()) {
      return child.characters.trim();
    }
    const nested = findTextChildContent(child);
    if (nested) return nested;
  }
  return null;
};

const convertFigmaNodeToBlueprint = (
  node: FigmaNode,
  warnings: string[]
): NodeBlueprint | null => {
  if (node.visible === false) return null;

  // Direct round-trip hint if available
  const savedTw = node.pluginData?.tailwindClasses;
  const hintedType = node.pluginData?.studioNodeType as NodeType | undefined;

  if (node.type === 'TEXT') {
    const { classes, isHeading } = figmaClassesForText(node);
    const type: NodeType =
      hintedType === 'Heading' || hintedType === 'Text'
        ? hintedType
        : isHeading
          ? 'Heading'
          : 'Text';
    return {
      type,
      name: node.name || type,
      content: node.characters || node.name || 'Tekst z Figmy',
      props: {
        className: savedTw || classes,
      },
    };
  }

  if (node.type === 'VECTOR' || node.type === 'BOOLEAN_OPERATION') {
    return {
      type: 'Icon',
      name: node.name || 'Figma Icon',
      props: {
        iconName: node.pluginData?.iconName || 'Sparkles',
        className: savedTw || 'w-6 h-6 text-blue-600',
      },
    };
  }

  if (node.type === 'RECTANGLE' || node.type === 'ELLIPSE') {
    const hasImageFill =
      hintedType === 'Image' ||
      node.fills?.some((f) => f.type === 'IMAGE') ||
      /image|img|photo|banner|hero|avatar|zdj/i.test(node.name || '');

    if (hasImageFill) {
      const w = node.absoluteBoundingBox?.width;
      const h = node.absoluteBoundingBox?.height;
      return {
        type: 'Image',
        name: node.name || 'Figma Image',
        props: {
          src:
            node.pluginData?.imageSrc ||
            'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=900&q=80',
          className:
            savedTw ||
            `w-full ${h ? `h-[${Math.round(h)}px]` : 'h-48'} ${
              w ? `max-w-[${Math.round(w)}px]` : ''
            } object-cover rounded-xl`,
        },
      };
    }

    const solidFill = node.fills?.find((f) => f.visible !== false && f.type === 'SOLID' && f.color);
    const hex = solidFill?.color ? figmaColorToHex(solidFill.color) : '#f1f5f9';
    const bgClass = HEX_TO_TAILWIND_BG[hex] || `bg-[${hex}]`;
    const w = node.absoluteBoundingBox?.width;
    const h = node.absoluteBoundingBox?.height;
    return {
      type: 'Container',
      name: node.name || 'Rectangle',
      props: {
        className:
          savedTw ||
          `${bgClass} ${w ? `w-[${Math.round(w)}px]` : 'w-full'} ${
            h ? `h-[${Math.round(h)}px]` : 'h-24'
          } ${node.type === 'ELLIPSE' ? 'rounded-full' : 'rounded-xl'}`,
      },
      children: [],
    };
  }

  // FRAME / GROUP / COMPONENT / INSTANCE / CANVAS
  const childrenList = node.children || [];
  const lowerName = (node.name || '').toLowerCase();
  const textContent = findTextChildContent(node);
  const onlySimpleTextChild =
    childrenList.length === 1 && childrenList[0].type === 'TEXT';

  if (
    hintedType === 'Button' ||
    (/button|btn|cta|przycisk/.test(lowerName) && textContent) ||
    (onlySimpleTextChild &&
      (node.absoluteBoundingBox?.height ?? 999) <= 60 &&
      (node.fills?.length ?? 0) > 0 &&
      node.cornerRadius !== undefined &&
      node.cornerRadius < 100)
  ) {
    const textFill = childrenList[0]?.fills?.find((f) => f.color)?.color;
    const textHex = textFill ? figmaColorToHex(textFill) : '#ffffff';
    const frameBg = node.fills?.find((f) => f.color)?.color;
    const bgHex = frameBg ? figmaColorToHex(frameBg) : '#2563eb';
    return {
      type: 'Button',
      name: node.name || 'Button',
      content: textContent || 'Akcja',
      props: {
        className:
          savedTw ||
          `px-5 py-2.5 ${HEX_TO_TAILWIND_BG[bgHex] || `bg-[${bgHex}]`} ${
            HEX_TO_TAILWIND_TEXT[textHex] || `text-[${textHex}]`
          } rounded-lg font-semibold text-sm shadow-sm`,
      },
    };
  }

  if (
    hintedType === 'Badge' ||
    (/badge|tag|pill|chip|etykiet/.test(lowerName) && textContent)
  ) {
    return {
      type: 'Badge',
      name: node.name || 'Badge',
      content: textContent || 'Badge',
      props: {
        className:
          savedTw ||
          'px-3 py-1 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full',
      },
    };
  }

  if (
    hintedType === 'Input' ||
    /input|field|search|email|pole tekst/.test(lowerName)
  ) {
    return {
      type: 'Input',
      name: node.name || 'Input',
      props: {
        placeholder: textContent || 'Wpisz wartość...',
        className:
          savedTw ||
          'w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800',
      },
    };
  }

  const convertedChildren = childrenList
    .map((child) => convertFigmaNodeToBlueprint(child, warnings))
    .filter((item): item is NodeBlueprint => item !== null);

  const isGrid =
    hintedType === 'Grid' ||
    (node.layoutMode === 'HORIZONTAL' && node.layoutWrap === 'WRAP') ||
    (node.layoutMode !== 'VERTICAL' && /grid|siatk|cards|features/.test(lowerName)) ||
    /grid|siatk/.test(lowerName);

  const frameClass = savedTw || figmaClassesForFrame(node);

  return {
    type: isGrid ? 'Grid' : 'Container',
    name: node.name || (isGrid ? 'Grid' : 'Container'),
    props: {
      className: frameClass || 'p-6 bg-white flex flex-col gap-4',
    },
    children: convertedChildren,
  };
};

const parseXmlAttributes = (attrText: string): Record<string, string> => {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(attrText)) !== null) {
    attrs[match[1]] = match[2] ?? match[3] ?? '';
  }
  return attrs;
};

const decodeXmlEntities = (value: string): string =>
  value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

const parseFigmaSvgToBlueprint = (svgText: string): FigmaImportResult => {
  const warnings: string[] = [];
  const titleMatch = svgText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? decodeXmlEntities(titleMatch[1].trim()) : 'Figma SVG Import';

  const children: NodeBlueprint[] = [];

  const rectRe = /<rect\b([^>]*?)\/?>/gi;
  const rects: Array<{
    x: number;
    y: number;
    width: number;
    height: number;
    fill: string;
    stroke: string;
    rx: number;
  }> = [];

  let m: RegExpExecArray | null;
  while ((m = rectRe.exec(svgText)) !== null) {
    const attrs = parseXmlAttributes(m[1]);
    const w = parseFloat(attrs.width || '0');
    const h = parseFloat(attrs.height || '0');
    if (w <= 0 || h <= 0) continue;
    // Skip full-canvas white backdrop
    if ((attrs.x === '0' || !attrs.x) && (attrs.y === '0' || !attrs.y) && w >= 600 && (attrs.fill === '#ffffff' || attrs.fill === 'white')) {
      continue;
    }
    rects.push({
      x: parseFloat(attrs.x || '0') || 0,
      y: parseFloat(attrs.y || '0') || 0,
      width: w,
      height: h,
      fill: (attrs.fill || 'transparent').toLowerCase(),
      stroke: (attrs.stroke || 'transparent').toLowerCase(),
      rx: parseFloat(attrs.rx || '0') || 0,
    });
  }

  const textRe = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
  const texts: Array<{
    x: number;
    y: number;
    content: string;
    fontSize: number;
    fontWeight: number;
    fill: string;
    anchor: string;
  }> = [];

  while ((m = textRe.exec(svgText)) !== null) {
    const attrs = parseXmlAttributes(m[1]);
    const rawContent = m[2].replace(/<[^>]+>/g, '').trim();
    const content = decodeXmlEntities(rawContent);
    if (!content) continue;
    const fontSize = parseFloat(attrs['font-size'] || '16') || 16;
    const rawWeight = attrs['font-weight'] || '400';
    const fontWeight =
      rawWeight === 'bold' ? 700 : parseInt(rawWeight, 10) || 400;
    texts.push({
      x: parseFloat(attrs.x || '0') || 0,
      y: parseFloat(attrs.y || '0') || 0,
      content,
      fontSize,
      fontWeight,
      fill: (attrs.fill || '#0f172a').toLowerCase(),
      anchor: attrs['text-anchor'] || 'start',
    });
  }

  const usedTextIndexes = new Set<number>();

  // Pair button/badge rects with enclosed text
  for (const r of rects) {
    const insideTextIdx = texts.findIndex(
      (t, idx) =>
        !usedTextIndexes.has(idx) &&
        t.x >= r.x - 12 &&
        t.x <= r.x + r.width + 12 &&
        t.y >= r.y &&
        t.y <= r.y + r.height + 8
    );

    if (insideTextIdx !== -1 && r.height <= 64) {
      usedTextIndexes.add(insideTextIdx);
      const t = texts[insideTextIdx];
      const bgCls =
        r.fill && r.fill !== 'none' && r.fill !== 'transparent'
          ? HEX_TO_TAILWIND_BG[r.fill] || `bg-[${r.fill}]`
          : 'bg-white';
      const textCls = HEX_TO_TAILWIND_TEXT[t.fill] || `text-[${t.fill}]`;
      const isBadge = r.rx >= 20 || r.height <= 32;

      if (isBadge) {
        children.push({
          type: 'Badge',
          name: t.content.slice(0, 24),
          content: t.content,
          props: {
            className: `px-3 py-1 ${bgCls} ${textCls} text-xs font-semibold rounded-full`,
          },
        });
      } else {
        children.push({
          type: 'Button',
          name: t.content.slice(0, 24),
          content: t.content,
          props: {
            className: `px-5 py-2.5 ${bgCls} ${textCls} text-sm font-semibold rounded-lg shadow-sm`,
          },
        });
      }
    }
  }

  // Remaining standalone text nodes
  texts.forEach((t, idx) => {
    if (usedTextIndexes.has(idx)) return;
    const isHeading = t.fontSize >= 20 || t.fontWeight >= 600;
    const textCls = HEX_TO_TAILWIND_TEXT[t.fill] || `text-[${t.fill}]`;
    const sizeCls =
      t.fontSize >= 28
        ? 'text-3xl'
        : t.fontSize >= 22
          ? 'text-2xl'
          : t.fontSize >= 18
            ? 'text-lg'
            : 'text-base';
    children.push({
      type: isHeading ? 'Heading' : 'Text',
      name: isHeading ? 'Nagłówek z Figmy' : 'Tekst z Figmy',
      content: t.content,
      props: {
        className: `${sizeCls} ${
          t.fontWeight >= 700
            ? 'font-bold'
            : t.fontWeight >= 600
              ? 'font-semibold'
              : 'font-normal'
        } ${textCls}${t.anchor === 'middle' ? ' text-center' : ''}`,
      },
    });
  });

  if (children.length === 0) {
    warnings.push(
      'Wklejone SVG nie zawierało warstw tekstowych ani przycisków — utworzono pusty kontener startowy.'
    );
  }

  const rootBlueprint: NodeBlueprint = {
    type: 'Container',
    name: pageTitle,
    props: {
      className:
        'p-8 bg-white border border-slate-200 rounded-2xl flex flex-col items-start gap-4',
    },
    children,
  };

  return {
    sourceKind: 'figma-svg',
    pageTitle,
    blueprint: rootBlueprint,
    nodeCount: 1 + children.length,
    extractedTokens: [],
    warnings,
  };
};

const countBlueprintNodes = (bp: NodeBlueprint): number =>
  1 + (bp.children || []).reduce((acc, child) => acc + countBlueprintNodes(child), 0);

const findFigmaRootFrame = (
  payload: unknown
): {
  rootFrame: FigmaNode | null;
  pageTitle: string;
  extractedTokens: ThemeVariable[];
} => {
  if (!payload || typeof payload !== 'object') {
    return { rootFrame: null, pageTitle: '', extractedTokens: [] };
  }

  const record = payload as Record<string, unknown>;
  const extractedTokens: ThemeVariable[] = [];

  if (Array.isArray(record.designTokens)) {
    record.designTokens.forEach((tok, idx) => {
      if (tok && typeof tok === 'object') {
        const t = tok as Record<string, unknown>;
        if (typeof t.name === 'string' && typeof t.value === 'string') {
          extractedTokens.push({
            id: `figma-tok-${idx + 1}`,
            name: t.name,
            label: t.name,
            value: t.value,
            category: t.category === 'fontSize' ? 'fontSize' : 'color',
          });
        }
      }
    });
  }

  // Case 1: Figma REST API /v1/files/:key or our .figma.json export -> { document: { type: 'DOCUMENT', children: [CANVAS] } }
  if (record.document && typeof record.document === 'object') {
    const doc = record.document as FigmaNode;
    const canvas =
      doc.type === 'CANVAS'
        ? doc
        : doc.children?.find((c) => c.type === 'CANVAS') || doc.children?.[0];
    const mainFrame =
      canvas?.type === 'FRAME'
        ? canvas
        : canvas?.children?.find(
            (c) =>
              c.type === 'FRAME' ||
              c.type === 'COMPONENT' ||
              c.type === 'GROUP'
          ) || canvas;

    if (mainFrame) {
      return {
        rootFrame: mainFrame,
        pageTitle:
          (typeof record.name === 'string' && record.name.trim()) ||
          mainFrame.name ||
          'Figma Design',
        extractedTokens,
      };
    }
  }

  // Case 2: Figma REST API /v1/files/:key/nodes -> { nodes: { "1:2": { document: FigmaNode } } }
  if (record.nodes && typeof record.nodes === 'object' && !Array.isArray(record.nodes)) {
    const entries = Object.values(record.nodes as Record<string, unknown>);
    for (const entry of entries) {
      if (entry && typeof entry === 'object' && 'document' in entry) {
        const docNode = (entry as { document?: FigmaNode }).document;
        if (docNode) {
          return {
            rootFrame: docNode,
            pageTitle: docNode.name || 'Figma Node Import',
            extractedTokens,
          };
        }
      }
    }
  }

  // Case 3: Direct Figma node (FRAME / GROUP / COMPONENT / INSTANCE)
  if (typeof record.type === 'string') {
    const figNode = record as unknown as FigmaNode;
    return {
      rootFrame: figNode,
      pageTitle: figNode.name || 'Figma Frame',
      extractedTokens,
    };
  }

  return { rootFrame: null, pageTitle: '', extractedTokens };
};

export const parseFigmaInputToBlueprint = (rawInput: string): FigmaImportResult => {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Wklej kod Figma JSON lub SVG skopiowane z Figmy.');
  }

  if (trimmed.startsWith('<svg') || trimmed.startsWith('<?xml')) {
    return parseFigmaSvgToBlueprint(trimmed);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error(
      'Nieprawidłowy format danych. Wklej poprawny JSON z Figmy (.figma.json / Figma API) lub kod <svg>.'
    );
  }

  const warnings: string[] = [];
  const { rootFrame, pageTitle, extractedTokens } = findFigmaRootFrame(parsed);
  if (!rootFrame) {
    throw new Error(
      'Nie znaleziono struktury Figma (brak węzła document / nodes / FRAME).'
    );
  }

  const blueprint = convertFigmaNodeToBlueprint(rootFrame, warnings);
  if (!blueprint) {
    throw new Error('Wybrany węzeł Figma jest ukryty lub pusty.');
  }

  return {
    sourceKind: 'figma-json',
    pageTitle: pageTitle || blueprint.name,
    blueprint,
    nodeCount: countBlueprintNodes(blueprint),
    extractedTokens,
    warnings,
  };
};

export const SAMPLE_FIGMA_JSON = JSON.stringify(
  {
    schemaVersion: '1.0',
    name: 'Figma SaaS Hero Frame',
    document: {
      id: '0:0',
      name: 'Document',
      type: 'DOCUMENT',
      children: [
        {
          id: '0:1',
          name: 'Landing Page',
          type: 'CANVAS',
          children: [
            {
              id: '1:10',
              name: 'SaaS Hero Section',
              type: 'FRAME',
              layoutMode: 'VERTICAL',
              itemSpacing: 20,
              paddingTop: 48,
              paddingRight: 40,
              paddingBottom: 48,
              paddingLeft: 40,
              cornerRadius: 16,
              fills: [
                {
                  type: 'SOLID',
                  visible: true,
                  color: { r: 0.9725, g: 0.9804, b: 0.9882, a: 1 },
                },
              ],
              strokes: [
                {
                  type: 'SOLID',
                  visible: true,
                  color: { r: 0.8863, g: 0.9098, b: 0.9412, a: 1 },
                },
              ],
              strokeWeight: 1,
              children: [
                {
                  id: '1:11',
                  name: 'Badge · Figma Sync',
                  type: 'FRAME',
                  layoutMode: 'HORIZONTAL',
                  cornerRadius: 999,
                  fills: [
                    {
                      type: 'SOLID',
                      visible: true,
                      color: { r: 0.8588, g: 0.9176, b: 0.9961, a: 1 },
                    },
                  ],
                  children: [
                    {
                      id: '1:12',
                      name: 'Badge Text',
                      type: 'TEXT',
                      characters: 'Import z Figmy',
                      style: {
                        fontFamily: 'Inter',
                        fontWeight: 600,
                        fontSize: 12,
                        textAlignHorizontal: 'CENTER',
                      },
                    },
                  ],
                },
                {
                  id: '1:13',
                  name: 'Hero Heading',
                  type: 'TEXT',
                  characters: 'Projektuj w Figmie, publikuj w kodzie',
                  style: {
                    fontFamily: 'Inter',
                    fontWeight: 700,
                    fontSize: 32,
                    textAlignHorizontal: 'LEFT',
                  },
                  fills: [
                    {
                      type: 'SOLID',
                      visible: true,
                      color: { r: 0.0588, g: 0.0902, b: 0.1647, a: 1 },
                    },
                  ],
                },
                {
                  id: '1:14',
                  name: 'Hero Subtitle',
                  type: 'TEXT',
                  characters:
                    'Zaimportowana makieta Auto Layout została automatycznie zamieniona na edytowalne komponenty Tailwind CSS.',
                  style: {
                    fontFamily: 'Inter',
                    fontWeight: 400,
                    fontSize: 16,
                    textAlignHorizontal: 'LEFT',
                  },
                  fills: [
                    {
                      type: 'SOLID',
                      visible: true,
                      color: { r: 0.2784, g: 0.3333, b: 0.4118, a: 1 },
                    },
                  ],
                },
                {
                  id: '1:15',
                  name: 'Primary CTA Button',
                  type: 'FRAME',
                  layoutMode: 'HORIZONTAL',
                  cornerRadius: 8,
                  fills: [
                    {
                      type: 'SOLID',
                      visible: true,
                      color: { r: 0.1451, g: 0.3882, b: 0.9216, a: 1 },
                    },
                  ],
                  children: [
                    {
                      id: '1:16',
                      name: 'CTA Label',
                      type: 'TEXT',
                      characters: 'Rozpocznij edycję',
                      style: {
                        fontFamily: 'Inter',
                        fontWeight: 600,
                        fontSize: 14,
                        textAlignHorizontal: 'CENTER',
                      },
                      fills: [
                        {
                          type: 'SOLID',
                          visible: true,
                          color: { r: 1, g: 1, b: 1, a: 1 },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  },
  null,
  2
);
