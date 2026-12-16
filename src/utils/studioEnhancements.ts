import type { EditorNode, NodesMap, ThemeVariable } from '../types/editor';
import { isNodeLockedInTree } from './alignAndLock';

/**
 * Pure utilities for:
 * 1. Inline Canvas Editing (double-click to edit node text/content on the artboard)
 * 2. Style Clipboard (Copy & Paste Style across single or multiple nodes)
 * 3. Command Palette (Quick Actions & Layer Search with fuzzy scoring)
 * 4. Accessibility & Contrast Audit (WCAG AA contrast ratio, missing aria-label, heading order, empty links/buttons)
 */

export const INLINE_EDITABLE_NODE_TYPES = [
  'Heading',
  'Text',
  'Button',
  'Badge',
] as const;

export const canInlineEditNode = (
  nodes: NodesMap,
  nodeId: string,
  previewMode: boolean
): boolean => {
  if (previewMode || nodeId === 'root') return false;
  const node = nodes[nodeId];
  if (!node) return false;
  if (isNodeLockedInTree(nodes, nodeId)) return false;
  return (INLINE_EDITABLE_NODE_TYPES as readonly string[]).includes(node.type);
};

export const commitInlineNodeContent = (
  nodes: NodesMap,
  nodeId: string,
  nextContent: string
): { nodes: NodesMap; changed: boolean } => {
  const node = nodes[nodeId];
  if (!node || isNodeLockedInTree(nodes, nodeId)) {
    return { nodes, changed: false };
  }
  const normalized = nextContent.replace(/\r\n/g, '\n');
  if ((node.content || '') === normalized) {
    return { nodes, changed: false };
  }
  return {
    changed: true,
    nodes: {
      ...nodes,
      [nodeId]: {
        ...node,
        content: normalized,
      },
    },
  };
};

export interface StyleClipboardPayload {
  sourceNodeId: string;
  sourceNodeName: string;
  sourceNodeType: EditorNode['type'];
  className: string;
  customStyleCss?: string;
  themeOverrides?: Record<string, string>;
  copiedAt: number;
}

export const extractStyleClipboardPayload = (
  node: EditorNode | undefined,
  now = Date.now()
): StyleClipboardPayload | null => {
  if (!node) return null;
  return {
    sourceNodeId: node.id,
    sourceNodeName: node.name || node.type,
    sourceNodeType: node.type,
    className: (node.props.className || '').replace(/\s+/g, ' ').trim(),
    customStyleCss: node.customStyleCss?.trim() || undefined,
    themeOverrides:
      node.themeOverrides && Object.keys(node.themeOverrides).length > 0
        ? { ...node.themeOverrides }
        : undefined,
    copiedAt: now,
  };
};

export const applyStyleClipboardToNodes = (
  nodes: NodesMap,
  targetIds: readonly string[],
  payload: StyleClipboardPayload | null
): { nodes: NodesMap; appliedCount: number } => {
  if (!payload || targetIds.length === 0) {
    return { nodes, appliedCount: 0 };
  }

  let nextNodes = { ...nodes };
  let appliedCount = 0;

  for (const id of targetIds) {
    const target = nextNodes[id];
    if (!target) continue;
    if (id !== 'root' && isNodeLockedInTree(nextNodes, id)) continue;

    nextNodes[id] = {
      ...target,
      props: {
        ...target.props,
        className: payload.className,
      },
      customStyleCss: payload.customStyleCss,
      themeOverrides: payload.themeOverrides
        ? { ...payload.themeOverrides }
        : undefined,
    };
    appliedCount += 1;
  }

  return {
    nodes: appliedCount > 0 ? nextNodes : nodes,
    appliedCount,
  };
};

export type CommandActionCategory =
  | 'canvas'
  | 'insert'
  | 'view'
  | 'export'
  | 'project'
  | 'layer';

export interface CommandPaletteItem {
  id: string;
  title: string;
  subtitle: string;
  category: CommandActionCategory;
  shortcut?: string;
  keywords: string[];
  targetNodeId?: string;
}

export const STATIC_COMMAND_ITEMS: readonly CommandPaletteItem[] = [
  {
    id: 'cmd:add-container',
    title: 'Dodaj Kontener (Container)',
    subtitle: 'Wstaw nową sekcję Flexbox lub kontener układu',
    category: 'insert',
    keywords: ['add', 'container', 'sekcja', 'div', 'box', 'flex'],
  },
  {
    id: 'cmd:add-grid',
    title: 'Dodaj Siatkę (CSS Grid)',
    subtitle: 'Wstaw responsywny układ wielokolumnowy Grid',
    category: 'insert',
    keywords: ['add', 'grid', 'siatka', 'columns', 'kolumny'],
  },
  {
    id: 'cmd:add-heading',
    title: 'Dodaj Nagłówek (Heading)',
    subtitle: 'Wstaw element typograficzny nagłówka',
    category: 'insert',
    keywords: ['add', 'heading', 'naglowek', 'tytul', 'h1', 'h2'],
  },
  {
    id: 'cmd:add-button',
    title: 'Dodaj Przycisk (Button)',
    subtitle: 'Wstaw interaktywny przycisk akcji CTA',
    category: 'insert',
    keywords: ['add', 'button', 'przycisk', 'cta'],
  },
  {
    id: 'cmd:add-card-preset',
    title: 'Wstaw Kartę Produktową (Card Preset)',
    subtitle: 'Gotowy komponent karty z nagłówkiem, opisem i przyciskiem',
    category: 'insert',
    keywords: ['card', 'karta', 'preset', 'szablon'],
  },
  {
    id: 'cmd:copy-style',
    title: 'Kopiuj styl zaznaczonej warstwy',
    subtitle: 'Zapisz klasy Tailwind, własny CSS oraz zmienne motywu do schowka stylów',
    category: 'canvas',
    shortcut: 'Ctrl+Alt+C',
    keywords: ['copy', 'style', 'kopiuj', 'styl', 'klasy'],
  },
  {
    id: 'cmd:paste-style',
    title: 'Wklej styl do zaznaczonych warstw',
    subtitle: 'Zastosuj skopiowany styl do jednego lub wielu elementów',
    category: 'canvas',
    shortcut: 'Ctrl+Alt+V',
    keywords: ['paste', 'style', 'wklej', 'styl', 'zastosuj'],
  },
  {
    id: 'cmd:duplicate-node',
    title: 'Duplikuj zaznaczony element',
    subtitle: 'Utwórz kopię wybranego węzła wraz z dziećmi',
    category: 'canvas',
    shortcut: 'Ctrl+Alt+D',
    keywords: ['duplicate', 'duplikuj', 'klonuj', 'copy'],
  },
  {
    id: 'cmd:auto-layout',
    title: 'Zastosuj Auto-Layout (Flexbox)',
    subtitle: 'Automatycznie dobierz kierunek, wyrównanie i odstępy dla kontenera',
    category: 'canvas',
    keywords: ['auto', 'layout', 'flexbox', 'align', 'gap'],
  },
  {
    id: 'cmd:fix-all-lint',
    title: 'Napraw wszystkie błędy Design Lint i kontrastu',
    subtitle: 'Automatycznie popraw wykryte problemy typografii, odstępów i dostępności',
    category: 'canvas',
    keywords: ['lint', 'fix', 'napraw', 'wcag', 'a11y', 'accessibility', 'kontrast'],
  },
  {
    id: 'cmd:toggle-preview',
    title: 'Przełącz tryb Podglądu / Edycji',
    subtitle: 'Sprawdź interakcje komponentu bez obramowań edytora',
    category: 'view',
    keywords: ['preview', 'podglad', 'edycja', 'live'],
  },
  {
    id: 'cmd:toggle-responsive',
    title: 'Podgląd Responsywny (Mobile / Tablet / Desktop)',
    subtitle: 'Porównaj widok projektu na 3 ekranach jednocześnie',
    category: 'view',
    keywords: ['responsive', 'mobile', 'tablet', 'desktop', 'ekrany'],
  },
  {
    id: 'cmd:toggle-rulers',
    title: 'Pokaż / Ukryj linijki pikselowe (Rulers)',
    subtitle: 'Przełącz miarki wymiarów i współrzędnych płótna',
    category: 'view',
    keywords: ['rulers', 'linijki', 'miarka', 'piksele'],
  },
  {
    id: 'cmd:toggle-dark-mode',
    title: 'Przełącz motyw Ciemny / Jasny (Dark Mode)',
    subtitle: 'Zmień kolorystykę interfejsu studia projektowego',
    category: 'view',
    keywords: ['dark', 'light', 'theme', 'motyw', 'ciemny', 'jasny'],
  },
  {
    id: 'cmd:toggle-animations',
    title: 'Włącz / Wyłącz globalne animacje wejścia',
    subtitle: 'Wstrzymaj lub przywróć animacje fade-in, slide-up i scale-in na płótnie',
    category: 'view',
    keywords: ['animations', 'animacje', 'motion', 'fade', 'slide'],
  },
  {
    id: 'cmd:export-react',
    title: 'Eksportuj kod React (JSX)',
    subtitle: 'Pobierz gotowy komponent React z klasami Tailwind CSS',
    category: 'export',
    keywords: ['export', 'react', 'jsx', 'kod', 'pobierz'],
  },
  {
    id: 'cmd:export-html',
    title: 'Eksportuj dokument HTML5',
    subtitle: 'Pobierz kompletny plik HTML z arkuszem stylów',
    category: 'export',
    keywords: ['export', 'html', 'html5', 'strona'],
  },
  {
    id: 'cmd:export-svg',
    title: 'Eksportuj wektorowy plik SVG',
    subtitle: 'Zapisz strukturę płótna jako grafikę wektorową SVG',
    category: 'export',
    keywords: ['export', 'svg', 'vector', 'wektor'],
  },
  {
    id: 'cmd:new-project',
    title: 'Nowy projekt',
    subtitle: 'Wybierz framework UI i zacznij od pustego płótna',
    category: 'project',
    keywords: ['new', 'create', 'project', 'projekt', 'utwórz', 'framework'],
  },
  {
    id: 'cmd:open-projects',
    title: 'Otwórz Bibliotekę Projektów',
    subtitle: 'Zarządzaj zapisanymi wersjami projektów lub wczytaj plik JSON',
    category: 'project',
    keywords: ['projects', 'projekty', 'biblioteka', 'zapisz', 'otworz'],
  },
  {
    id: 'cmd:open-webpage-import',
    title: 'Importuj HTML, ZIP lub stronę z URL',
    subtitle: 'Przekształć istniejącą stronę internetową w edytowalne drzewo warstw',
    category: 'project',
    keywords: ['import', 'url', 'html', 'zip', 'plik', 'file', 'strona', 'skanuj'],
  },
] as const;

export const buildCommandPaletteItems = (
  nodes: NodesMap,
  query: string
): CommandPaletteItem[] => {
  const normalizedQuery = query.trim().toLowerCase();

  const layerItems: CommandPaletteItem[] = Object.values(nodes).map((node) => ({
    id: `layer:${node.id}`,
    title: `Zaznacz warstwę: ${node.name || node.type}`,
    subtitle: `Typ: ${node.type} · ID: ${node.id}${node.locked ? ' · Zablokowana' : ''}`,
    category: 'layer',
    keywords: [
      node.name.toLowerCase(),
      node.type.toLowerCase(),
      node.id.toLowerCase(),
      'warstwa',
      'layer',
    ],
    targetNodeId: node.id,
  }));

  const allItems: CommandPaletteItem[] = [
    ...STATIC_COMMAND_ITEMS.filter(item => {
      const framework = nodes.root.projectStyle?.uiFramework;
      if (framework !== 'material' && framework !== 'bootstrap') return true;
      return item.id !== 'cmd:auto-layout' && item.id !== 'cmd:fix-all-lint';
    }),
    ...layerItems,
  ];

  if (!normalizedQuery) {
    return [
      ...STATIC_COMMAND_ITEMS,
      ...layerItems.slice(0, 6),
    ];
  }

  const terms = normalizedQuery.split(/\s+/).filter(Boolean);

  const scored: Array<{ item: CommandPaletteItem; score: number }> = [];
  for (const item of allItems) {
    const titleLower = item.title.toLowerCase();
    const subLower = item.subtitle.toLowerCase();
    const keywordBlob = item.keywords.join(' ').toLowerCase();

    const matchesAllTerms = terms.every(
      (term) =>
        titleLower.includes(term) ||
        subLower.includes(term) ||
        keywordBlob.includes(term)
    );

    if (!matchesAllTerms) continue;

    let score = 10;
    if (titleLower.startsWith(normalizedQuery)) score += 40;
    else if (titleLower.includes(normalizedQuery)) score += 25;
    if (item.category !== 'layer') score += 5;

    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.item);
};

// --- Accessibility & WCAG Contrast Audit ---

export type A11ySeverity = 'error' | 'warning';

export interface AccessibilityAuditIssue {
  id: string;
  nodeId: string;
  nodeName: string;
  nodeType: EditorNode['type'];
  severity: A11ySeverity;
  rule: 'color-contrast' | 'interactive-label' | 'image-alt' | 'input-label';
  title: string;
  description: string;
  contrastRatio?: number;
  suggestedClassFix?: {
    removeClasses: string[];
    addClasses: string[];
    fixLabel: string;
  };
  suggestedAttrFix?: {
    attrName: string;
    attrValue: string;
    fixLabel: string;
  };
}

const TAILWIND_COLOR_HEX_MAP: Record<string, string> = {
  white: '#ffffff',
  black: '#000000',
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
  'gray-100': '#f3f4f6',
  'gray-200': '#e5e7eb',
  'gray-300': '#d1d5db',
  'gray-400': '#9ca3af',
  'gray-500': '#6b7280',
  'gray-700': '#374151',
  'gray-900': '#111827',
  'blue-50': '#eff6ff',
  'blue-100': '#dbeafe',
  'blue-200': '#bfdbfe',
  'blue-300': '#93c5fd',
  'blue-400': '#60a5fa',
  'blue-500': '#3b82f6',
  'blue-600': '#2563eb',
  'blue-700': '#1d4ed8',
  'blue-800': '#1e40af',
  'blue-900': '#1e3a8a',
  'indigo-50': '#eef2ff',
  'indigo-100': '#e0e7ff',
  'indigo-500': '#6366f1',
  'indigo-600': '#4f46e5',
  'indigo-700': '#4338ca',
  'indigo-900': '#312e81',
  'emerald-50': '#ecfdf5',
  'emerald-100': '#d1fae5',
  'emerald-500': '#10b981',
  'emerald-600': '#059669',
  'emerald-700': '#047857',
  'amber-50': '#fffbeb',
  'amber-100': '#fef3c7',
  'amber-400': '#fbbf24',
  'amber-500': '#f59e0b',
  'amber-600': '#d97706',
  'amber-700': '#b45309',
  'red-50': '#fef2f2',
  'red-100': '#fee2e2',
  'red-500': '#ef4444',
  'red-600': '#dc2626',
  'red-700': '#b91c1c',
};

export const parseHexToRgb = (
  hex: string
): { r: number; g: number; b: number } | null => {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return {
      r: parseInt(cleaned[0] + cleaned[0], 16),
      g: parseInt(cleaned[1] + cleaned[1], 16),
      b: parseInt(cleaned[2] + cleaned[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return {
      r: parseInt(cleaned.slice(0, 2), 16),
      g: parseInt(cleaned.slice(2, 4), 16),
      b: parseInt(cleaned.slice(4, 6), 16),
    };
  }
  return null;
};

export const computeRelativeLuminance = (hex: string): number | null => {
  const rgb = parseHexToRgb(hex);
  if (!rgb) return null;
  const toLinear = (channel: number): number => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const R = toLinear(rgb.r);
  const G = toLinear(rgb.g);
  const B = toLinear(rgb.b);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
};

export const computeWcagContrastRatio = (
  fgHex: string,
  bgHex: string
): number | null => {
  const lum1 = computeRelativeLuminance(fgHex);
  const lum2 = computeRelativeLuminance(bgHex);
  if (lum1 === null || lum2 === null) return null;
  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);
  return Number(((brightest + 0.05) / (darkest + 0.05)).toFixed(2));
};

const resolveTailwindTokenHex = (
  token: string,
  prefix: 'text-' | 'bg-',
  themeVars: readonly ThemeVariable[]
): string | null => {
  if (!token.startsWith(prefix)) return null;
  const raw = token.slice(prefix.length).split('/')[0];
  if (TAILWIND_COLOR_HEX_MAP[raw]) {
    return TAILWIND_COLOR_HEX_MAP[raw];
  }
  const varMatch = raw.match(/^\[var\((--[a-zA-Z0-9-_]+)\)\]$/);
  if (varMatch) {
    const found = themeVars.find((v) => v.name === varMatch[1]);
    if (found && parseHexToRgb(found.value)) {
      return found.value;
    }
  }
  const hexMatch = raw.match(/^\[(#[0-9a-fA-F]{3,6})\]$/);
  if (hexMatch) {
    return hexMatch[1];
  }
  return null;
};

const resolveEffectiveBackgroundHex = (
  nodes: NodesMap,
  nodeId: string,
  themeVars: readonly ThemeVariable[]
): { bgHex: string; bgToken: string | null } => {
  let currId: string | null = nodeId;
  while (currId) {
    const currNode: EditorNode | undefined = nodes[currId];
    if (!currNode) break;
    const tokens = (currNode.props.className || '').split(/\s+/).filter(Boolean);
    for (let i = tokens.length - 1; i >= 0; i--) {
      const hex = resolveTailwindTokenHex(tokens[i], 'bg-', themeVars);
      if (hex) {
        return { bgHex: hex, bgToken: tokens[i] };
      }
    }
    currId = currNode.parentId;
  }
  return { bgHex: '#ffffff', bgToken: null };
};

export const runAccessibilityAudit = (
  nodes: NodesMap,
  themeVars: readonly ThemeVariable[] = []
): {
  score: number;
  passedChecks: number;
  issues: AccessibilityAuditIssue[];
} => {
  const issues: AccessibilityAuditIssue[] = [];
  let totalChecks = 0;

  for (const node of Object.values(nodes)) {
    if (node.hidden) continue;
    const tokens = (node.props.className || '').split(/\s+/).filter(Boolean);

    // 1. Check text contrast on text-bearing elements
    if (['Heading', 'Text', 'Button', 'Badge'].includes(node.type)) {
      totalChecks += 1;
      let textHex = '#0f172a';
      let textToken: string | null = null;
      for (let i = tokens.length - 1; i >= 0; i--) {
        const resolved = resolveTailwindTokenHex(tokens[i], 'text-', themeVars);
        if (resolved) {
          textHex = resolved;
          textToken = tokens[i];
          break;
        }
      }

      const { bgHex } = resolveEffectiveBackgroundHex(nodes, node.id, themeVars);
      const ratio = computeWcagContrastRatio(textHex, bgHex);
      const minRequired = node.type === 'Heading' ? 3.0 : 4.5;

      if (ratio !== null && ratio < minRequired) {
        const bgLum = computeRelativeLuminance(bgHex) ?? 1;
        const replacementTextClass =
          bgLum > 0.45 ? 'text-slate-900' : 'text-white';

        issues.push({
          id: `a11y-contrast-${node.id}`,
          nodeId: node.id,
          nodeName: node.name || node.type,
          nodeType: node.type,
          severity: ratio < 3.0 ? 'error' : 'warning',
          rule: 'color-contrast',
          title: `Niski kontrast tekstu (${ratio}:1 < ${minRequired}:1 WCAG AA)`,
          description: `Kolor tekstu (${textToken || 'domyślny'}) ma niewystarczający kontrast względem tła (${bgHex}).`,
          contrastRatio: ratio,
          suggestedClassFix: {
            removeClasses: textToken ? [textToken] : [],
            addClasses: [replacementTextClass],
            fixLabel: `Ustaw czytelny kolor (${replacementTextClass})`,
          },
        });
      }
    }

    // 2. Check Button accessible label
    if (node.type === 'Button') {
      totalChecks += 1;
      const hasContent = Boolean((node.content || '').trim());
      const hasAriaLabel = Boolean(node.htmlAttrs?.['aria-label']?.trim());
      if (!hasContent && !hasAriaLabel) {
        issues.push({
          id: `a11y-btn-label-${node.id}`,
          nodeId: node.id,
          nodeName: node.name || 'Button',
          nodeType: node.type,
          severity: 'error',
          rule: 'interactive-label',
          title: 'Przycisk bez etykiety tekstowej i aria-label',
          description:
            'Czytniki ekranu nie potrafią określić przeznaczenia pustego przycisku.',
          suggestedAttrFix: {
            attrName: 'aria-label',
            attrValue: node.name || 'Akcja przycisku',
            fixLabel: `Dodaj aria-label="${node.name || 'Akcja przycisku'}"`,
          },
        });
      }
    }

    // 3. Check Input accessible label / placeholder
    if (node.type === 'Input') {
      totalChecks += 1;
      const hasAriaLabel = Boolean(node.htmlAttrs?.['aria-label']?.trim());
      if (!hasAriaLabel) {
        const fallbackLabel =
          node.props.placeholder?.trim() || node.name || 'Pole tekstowe';
        issues.push({
          id: `a11y-input-label-${node.id}`,
          nodeId: node.id,
          nodeName: node.name || 'Input',
          nodeType: node.type,
          severity: 'warning',
          rule: 'input-label',
          title: 'Pole formularza bez atrybutu aria-label',
          description:
            'Sam placeholder nie zastępuje dostępnej etykiety ARIA dla technologii asystujących.',
          suggestedAttrFix: {
            attrName: 'aria-label',
            attrValue: fallbackLabel,
            fixLabel: `Dodaj aria-label="${fallbackLabel}"`,
          },
        });
      }
    }
  }

  const penalty = issues.reduce(
    (acc, issue) => acc + (issue.severity === 'error' ? 18 : 8),
    0
  );
  const score = Math.max(0, Math.min(100, 100 - penalty));
  const passedChecks = Math.max(0, totalChecks - issues.length);

  return {
    score,
    passedChecks,
    issues,
  };
};

export const applyAccessibilityIssueFix = (
  nodes: NodesMap,
  issue: AccessibilityAuditIssue
): NodesMap => {
  const target = nodes[issue.nodeId];
  if (!target) return nodes;
  if (issue.nodeId !== 'root' && isNodeLockedInTree(nodes, issue.nodeId)) {
    return nodes;
  }

  let nextNode: EditorNode = { ...target };

  const framework = nodes.root.projectStyle?.uiFramework;
  if (issue.suggestedClassFix && framework !== 'bootstrap' && framework !== 'material') {
    const removeSet = new Set(issue.suggestedClassFix.removeClasses);
    const existing = (nextNode.props.className || '')
      .split(/\s+/)
      .filter((token) => token && !removeSet.has(token));
    for (const addCls of issue.suggestedClassFix.addClasses) {
      if (!existing.includes(addCls)) {
        existing.push(addCls);
      }
    }
    nextNode = {
      ...nextNode,
      props: {
        ...nextNode.props,
        className: existing.join(' '),
      },
    };
  }

  if (issue.suggestedAttrFix) {
    nextNode = {
      ...nextNode,
      htmlAttrs: {
        ...(nextNode.htmlAttrs || {}),
        [issue.suggestedAttrFix.attrName]: issue.suggestedAttrFix.attrValue,
      },
    };
  }

  return {
    ...nodes,
    [issue.nodeId]: nextNode,
  };
};
