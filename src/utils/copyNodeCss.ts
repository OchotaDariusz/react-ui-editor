import type { EditorNode } from '../types/editor';

export interface FormattedNodeCssResult {
  selector: string;
  classes: string[];
  classCount: number;
  hasCustomCss: boolean;
  hasThemeOverrides: boolean;
  text: string;
}

/**
 * Generates a clean, valid CSS class selector from a node's display name or ID.
 */
export const buildNodeCssSelector = (node: Pick<EditorNode, 'id' | 'name'>): string => {
  const raw = (node.name || node.id || 'element')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const safeSlug = raw ? (/^[0-9]/.test(raw) ? `el-${raw}` : raw) : 'element';
  return `.${safeSlug}`;
};

const normalizeCustomCssDeclarations = (rawCss: string): {
  declarations: string[];
  extraBlocks: string[];
} => {
  const trimmed = rawCss.trim();
  if (!trimmed) {
    return { declarations: [], extraBlocks: [] };
  }

  // If the user wrote full CSS selector blocks (containing { ... }), separate top-level rules
  if (trimmed.includes('{') && trimmed.includes('}')) {
    const declarations: string[] = [];
    const extraBlocks: string[] = [];
    let depth = 0;
    let buffer = '';

    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch === '{' && depth === 0) {
        const beforeLines = buffer.split(/\r?\n/);
        if (beforeLines.length > 1) {
          const selectorLine = beforeLines.pop() || '';
          for (const rawLine of beforeLines) {
            const line = rawLine.trim();
            if (!line) continue;
            if (line.startsWith('/*') || line.startsWith('*') || line.endsWith('*/')) {
              declarations.push(line);
            } else {
              declarations.push(line.endsWith(';') ? line : `${line};`);
            }
          }
          buffer = `${selectorLine}{`;
        } else {
          buffer += ch;
        }
        depth += 1;
      } else if (ch === '{') {
        buffer += ch;
        depth += 1;
      } else if (ch === '}') {
        buffer += ch;
        depth = Math.max(0, depth - 1);
        if (depth === 0) {
          const block = buffer.trim();
          if (block) extraBlocks.push(block);
          buffer = '';
        }
      } else if (ch === ';' && depth === 0) {
        buffer += ch;
        const decl = buffer.trim();
        if (decl && decl !== ';') declarations.push(decl);
        buffer = '';
      } else {
        buffer += ch;
      }
    }

    const trailing = buffer.trim();
    if (trailing) {
      if (trailing.includes(':')) {
        declarations.push(trailing.endsWith(';') ? trailing : `${trailing};`);
      } else {
        extraBlocks.push(trailing);
      }
    }

    return { declarations, extraBlocks };
  }

  // Bare declarations (one per line or semicolon-separated)
  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const declarations: string[] = [];
  for (const line of lines) {
    if (line.startsWith('/*') || line.startsWith('*') || line.endsWith('*/')) {
      declarations.push(line);
      continue;
    }
    const parts = line
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean);
    for (const part of parts) {
      declarations.push(`${part};`);
    }
  }

  return { declarations, extraBlocks: [] };
};

/**
 * Formats all applied classes, theme CSS variable overrides, Material tokens/slots,
 * and custom CSS declarations/rules of the selected node into a clean, copy-ready CSS snippet.
 */
export const formatNodeCssForClipboard = (
  node: EditorNode
): FormattedNodeCssResult => {
  const selector = buildNodeCssSelector(node);
  const classes = (node.props.className || '')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);

  const themeVarLines = Object.entries(node.themeOverrides || {})
    .filter(([key, val]) => key.trim() && String(val ?? '').trim())
    .map(([key, val]) => `${key.trim()}: ${String(val).trim()};`);

  const mdTokenLines = Object.entries(node.materialMeta?.mdTokens || {})
    .filter(([key, val]) => key.trim() && String(val ?? '').trim())
    .map(([key, val]) => `${key.trim()}: ${String(val).trim()};`);

  const { declarations: customDecls, extraBlocks } =
    normalizeCustomCssDeclarations(node.customStyleCss || '');

  const slotOverrideBlocks = Object.entries(
    node.materialMeta?.slotOverrides || {}
  )
    .filter(([slotKey, rules]) => slotKey.trim() && String(rules ?? '').trim())
    .map(([slotKey, rules]) => {
      const normalized = String(rules)
        .split(';')
        .map((r) => r.trim())
        .filter(Boolean)
        .map((r) => `  ${r};`)
        .join('\n');
      return `${selector} ${slotKey.trim()} {\n${normalized}\n}`;
    });

  const bodyLines: string[] = [];

  if (classes.length > 0) {
    bodyLines.push(`  @apply ${classes.join(' ')};`);
  }

  for (const line of themeVarLines) {
    bodyLines.push(`  ${line}`);
  }

  for (const line of mdTokenLines) {
    if (!themeVarLines.includes(line) && !customDecls.includes(line)) {
      bodyLines.push(`  ${line}`);
    }
  }

  for (const line of customDecls) {
    bodyLines.push(`  ${line}`);
  }

  if (bodyLines.length === 0) {
    bodyLines.push('  /* No classes or custom CSS applied */');
  }

  const outputSections: string[] = [];
  outputSections.push(`/* ${node.name} (${node.type}) */`);
  if (classes.length > 0) {
    outputSections.push(`/* Classes: ${classes.join(' ')} */`);
  }
  outputSections.push(`${selector} {\n${bodyLines.join('\n')}\n}`);

  for (const block of extraBlocks) {
    outputSections.push(block);
  }
  for (const block of slotOverrideBlocks) {
    outputSections.push(block);
  }

  const hasCustomCss =
    customDecls.length > 0 ||
    extraBlocks.length > 0 ||
    mdTokenLines.length > 0 ||
    slotOverrideBlocks.length > 0;

  return {
    selector,
    classes,
    classCount: classes.length,
    hasCustomCss,
    hasThemeOverrides: themeVarLines.length > 0,
    text: outputSections.join('\n'),
  };
};

/**
 * Copies text to the clipboard using the async Clipboard API with a safe DOM fallback.
 */
export const copyTextToClipboard = async (text: string): Promise<boolean> => {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.className = 'fixed -top-96 left-0 opacity-0 pointer-events-none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};
