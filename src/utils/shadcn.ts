import type { EditorNode, NodeBlueprint, NodesMap, NodeType, SeoMetadata, ThemeVariable } from '../types/editor';
import type { UiLibraryComponent } from './uiLibrary';
import { generateNodeJSXSnippet, generateReactJSX } from './editorLogic';
import { buildElementCustomStyleCssRules } from './cssEditor';
import { buildScopedThemeOverrideCssRules } from './themeUsage';
import { containerTag, headingTag, textTag } from './pageRendering';

const tokens = [
  ['primary', 'Primary', '#18181b'],
  ['secondary', 'Secondary', '#f4f4f5'],
  ['surface', 'Background', '#ffffff'],
  ['text', 'Foreground', '#09090b'],
  ['primary-foreground', 'Primary foreground', '#fafafa'],
  ['muted-foreground', 'Muted foreground', '#71717a'],
  ['border', 'Border', '#e4e4e7'],
  ['destructive', 'Destructive', '#dc2626'],
];

export const SHADCN_THEME_VARS: ThemeVariable[] = tokens.map(([name, label, value]) => ({
  id: 'tv-' + name, name: '--color-' + name, category: 'color', label, value,
}));

/** Slot and variant rules stay on the authored page, including in exported documents. */
export function buildShadcnCss(themeVars: ThemeVariable[]) {
  const values = new Map(themeVars.map(item => [item.name, item.value]));
  const palette = SHADCN_THEME_VARS.map(({ name, value }) => {
    const color = values.get(name)?.replace(/[;{}<>]/g, '').trim() || value;
    return '  ' + name + ': ' + color + ';';
  }).join('\n');
  return `[data-node-id="root"] {
${palette}
  --background: var(--color-surface);
  --foreground: var(--color-text);
  --card: var(--background);
  --card-foreground: var(--foreground);
  --primary: var(--color-primary);
  --primary-foreground: var(--color-primary-foreground);
  --secondary: var(--color-secondary);
  --secondary-foreground: var(--foreground);
  --muted-foreground: var(--color-muted-foreground);
  --destructive: var(--color-destructive);
  --border: var(--color-border);
  --input: var(--border);
  --ring: var(--primary);
  --radius: 0.625rem;
}
[data-node-id="root"] :is([data-slot="button"], [data-slot="badge"]) {
  --control-bg: var(--primary);
  --control-fg: var(--primary-foreground);
  --control-border: transparent;
}
[data-node-id="root"] :is([data-slot="button"], [data-slot="badge"])[data-variant="secondary"] {
  --control-bg: var(--secondary);
  --control-fg: var(--secondary-foreground);
}
[data-node-id="root"] :is([data-slot="button"], [data-slot="badge"])[data-variant="outline"] {
  --control-bg: var(--background);
  --control-fg: var(--foreground);
  --control-border: var(--border);
}
[data-node-id="root"] :is([data-slot="button"], [data-slot="badge"])[data-variant="ghost"] {
  --control-bg: transparent;
  --control-fg: var(--foreground);
}
[data-node-id="root"] :is([data-slot="button"], [data-slot="badge"])[data-variant="destructive"] {
  --control-bg: var(--destructive);
  --control-fg: #ffffff;
}
[data-node-id="root"] [data-slot="button"]:is([data-variant="ghost"], [data-variant="outline"]):hover {
  --control-bg: var(--secondary);
}`;
}

const control = 'inline-flex items-center justify-center gap-2 w-fit max-w-full border border-[var(--control-border)] bg-[var(--control-bg)] text-[color:var(--control-fg)] font-medium transition-colors';
const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50';

// The editor, library and downloadable local React components share these Tailwind recipes.
const slots = {
  button: ['Button', 'Button', 'button', control + ' rounded-md px-4 py-2 text-sm min-h-11 md:min-h-9 hover:opacity-90 ' + focus],
  badge: ['Badge', 'Badge', 'span', control + ' rounded-full px-2.5 py-0.5 text-xs'],
  input: ['Input', 'Input', 'input', 'flex w-full min-w-0 min-h-11 md:min-h-9 rounded-md border border-[var(--input)] bg-transparent px-3 py-2 text-base md:text-sm shadow-sm placeholder:text-[color:var(--muted-foreground)] ' + focus],
  label: ['Label', 'Text', 'label', 'text-sm font-medium leading-none'],
  card: ['Card', 'Container', 'div', 'flex min-w-0 flex-col gap-5 rounded-xl border border-[var(--border)] bg-[var(--card)] text-[color:var(--card-foreground)] p-4 md:p-6 shadow-sm'],
  'card-header': ['CardHeader', 'Container', 'div', 'flex flex-col gap-1.5'],
  'card-title': ['CardTitle', 'Heading', 'h2', 'text-xl font-semibold tracking-tight'],
  'card-description': ['CardDescription', 'Text', 'p', 'text-sm text-[color:var(--muted-foreground)] leading-relaxed'],
  'card-content': ['CardContent', 'Container', 'div', 'flex min-w-0 flex-col gap-3'],
  'card-footer': ['CardFooter', 'Container', 'div', 'flex flex-col gap-2 md:flex-row md:items-center md:justify-end'],
  alert: ['Alert', 'Container', 'div', 'flex flex-col gap-1 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--card)] px-4 py-3 text-sm'],
  'alert-title': ['AlertTitle', 'Heading', 'h2', 'font-medium'],
  'alert-description': ['AlertDescription', 'Text', 'p', 'text-[color:var(--muted-foreground)] leading-relaxed'],
} as const;

type Slot = keyof typeof slots;

function isControl(slot: Slot) {
  return slot === 'button' || slot === 'badge';
}

function slotFor(node: EditorNode): Slot | undefined {
  const name = node.htmlAttrs?.['data-slot'];
  if (!name || !Object.hasOwn(slots, name)) return;
  const slot = name as Slot;
  if (slots[slot][1] === node.type) return slot;
}

function controlVariant(node: EditorNode) {
  if (['secondary', 'outline', 'ghost', 'destructive'].includes(node.variant || '')) return node.variant!;
  const cls = node.props.className || '';
  if (/\bbtn-outline-/.test(cls) || node.materialMeta?.muiProps?.variant === 'outlined') return 'outline';
  if (/\bbtn-danger\b/.test(cls)) return 'destructive';
  if (/\bbtn-secondary\b/.test(cls) || node.materialMeta?.muiProps?.color === 'secondary') return 'secondary';
  return 'default';
}

const fallbackClasses: Partial<Record<NodeType, string>> = {
  Grid: 'grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2',
  Container: 'flex min-w-0 flex-wrap items-center gap-3',
  Icon: 'h-5 w-5 shrink-0',
  Image: 'h-auto w-full max-w-full rounded-lg object-cover',
};

export function toShadcnNode(node: EditorNode): EditorNode {
  if (node.type === 'CodeBlock' || node.sourceLibrary === 'shadcn') return node;
  const isRoot = node.id === 'root';
  const defaults: Partial<Record<NodeType, Slot>> = {
    Button: 'button', Input: 'input', Badge: 'badge', Heading: 'card-title',
    Text: node.props.htmlTag === 'label' ? 'label' : 'card-description',
    Container: /\b(flex-row|card-footer)\b/.test(node.props.className || '') ? undefined : 'card',
  };
  const slot = isRoot ? undefined : slotFor(node) ?? defaults[node.type];
  const className = isRoot
    ? 'min-h-full w-full flex flex-col gap-5 p-4 md:p-8 bg-[var(--background)] text-[color:var(--foreground)] font-sans'
    : slot ? slots[slot][3] : fallbackClasses[node.type];
  const next: EditorNode = {
    ...node, sourceLibrary: 'shadcn', props: { ...node.props, className },
  };
  delete next.materialMeta;
  if (slot) {
    next.htmlAttrs = { ...node.htmlAttrs, 'data-slot': slot };
    if (isControl(slot)) next.htmlAttrs['data-variant'] = node.htmlAttrs?.['data-variant'] || controlVariant(node);
  }
  return next;
}

function primitive(slot: Slot, content?: string, children?: NodeBlueprint[], attrs?: Record<string, string>): NodeBlueprint {
  const [name, type, tag, className] = slots[slot];
  const htmlAttrs: Record<string, string> = { 'data-slot': slot, ...attrs };
  if (isControl(slot)) htmlAttrs['data-variant'] ??= 'default';
  return {
    name, type, sourceLibrary: 'shadcn', htmlAttrs,
    props: { className, ...(tag === 'label' ? { htmlTag: tag } : {}) },
    ...(content !== undefined ? { content } : {}),
    ...(children ? { children } : {}),
  };
}

function group(slot: Slot, ...children: NodeBlueprint[]) {
  return primitive(slot, undefined, children);
}

function button(label: string, variant = 'default') {
  return primitive('button', label, undefined, { 'data-variant': variant });
}

const emailField = primitive('input', undefined, undefined, {
  type: 'email', name: 'email', autocomplete: 'email', 'aria-label': 'Work email', required: '',
});
emailField.props.placeholder = 'you@example.com';

export const SHADCN_LIBRARY_COMPONENTS: UiLibraryComponent[] = [
  {
    id: 'shadcn-card', name: 'Project card', category: 'cards', categoryLabel: 'Karty',
    description: 'Card, status badge and two actions', keywords: 'shadcn project card header badge footer', previewKind: 'feature-card',
    blueprint: group('card',
      group('card-header', primitive('badge', 'In progress', undefined, { 'data-variant': 'secondary' }),
        primitive('card-title', 'Design system'), primitive('card-description', 'Review the latest changes to your components.')),
      group('card-footer', button('View details', 'outline'), button('Open project'))),
  },
  {
    id: 'shadcn-form', name: 'Invite a teammate', category: 'forms', categoryLabel: 'Formularze',
    description: 'Email form with mobile-friendly controls', keywords: 'shadcn form invite email input', previewKind: 'newsletter',
    blueprint: {
      ...group('card', group('card-header', primitive('card-title', 'Invite a teammate'),
        primitive('card-description', 'Send an invitation to join this workspace.')),
      group('card-content', emailField),
      group('card-footer', button('Cancel', 'ghost'), primitive('button', 'Send invitation', undefined, { type: 'submit' }))),
      props: { className: slots.card[3] + ' w-full max-w-md', htmlTag: 'form' },
    },
  },
  {
    id: 'shadcn-alert', name: 'Alert', category: 'feedback', categoryLabel: 'Alerty',
    description: 'Announcement with title and description', keywords: 'shadcn alert notice info', previewKind: 'info-alert',
    blueprint: {
      ...group('alert', primitive('alert-title', 'Changes saved'), primitive('alert-description', 'Your changes are ready to publish.')),
      htmlAttrs: { 'data-slot': 'alert', role: 'status' },
    },
  },
  {
    id: 'shadcn-actions', name: 'Button variants', category: 'sections', categoryLabel: 'Sekcje',
    description: 'Default, secondary, outline, ghost and destructive buttons', keywords: 'shadcn button group actions', previewKind: 'cta-strip',
    blueprint: {
      type: 'Container', name: 'Actions', sourceLibrary: 'shadcn', props: { className: 'flex flex-wrap items-center gap-2' },
      children: [button('Save'), button('Duplicate', 'secondary'), button('Cancel', 'outline'), button('More', 'ghost'), button('Delete', 'destructive')],
    },
  },
];

function localComponent(slot: Slot, pretty: boolean) {
  const [name, , tag, className] = slots[slot];
  const variant = isControl(slot) ? 'variant = "default", ' : '';
  const attr = isControl(slot) ? ' data-variant={variant}' : '';
  const nl = pretty ? '\n' : '';
  return `function ${name}({ as: Element = "${tag}", ${variant}className = "${className}", ...props }) {${nl}  return <Element data-slot="${slot}"${attr} className={className} {...props} />;${nl}}${nl}${nl}`;
}

/** Keep the local primitives in the downloaded file so it needs no @/components path alias. */
export function generateShadcnReactJsxExport(
  nodes: NodesMap,
  themeVars: ThemeVariable[],
  pretty = true,
  seo?: SeoMetadata,
  sharedCss = '',
  snippetId?: string,
) {
  const names = new Map<string, string>();
  const used = new Set<Slot>();
  const prepared = { ...nodes };
  for (const node of Object.values(nodes)) {
    const slot = slotFor(node);
    if (!slot || node.hidden || node.id === 'root' || !node.props.className) continue;
    const [name, , tag, className] = slots[slot];
    const htmlAttrs = { ...node.htmlAttrs };
    if ('as' in htmlAttrs || 'variant' in htmlAttrs) continue;
    delete htmlAttrs['data-slot'];
    if (isControl(slot)) {
      if (htmlAttrs['data-variant'] && htmlAttrs['data-variant'] !== 'default') htmlAttrs.variant = htmlAttrs['data-variant'];
      delete htmlAttrs['data-variant'];
    }
    const actualTag = node.type === 'Container' ? containerTag(node)
      : node.type === 'Heading' ? headingTag(node)
        : node.type === 'Text' ? textTag(node) : tag;
    if (actualTag !== tag) htmlAttrs.as = actualTag;
    const props = { ...node.props };
    if (props.className === className) delete props.className;
    prepared[node.id] = { ...node, props, htmlAttrs };
    names.set(node.id, name);
    used.add(slot);
  }
  if (snippetId) return generateNodeJSXSnippet(prepared, snippetId, { names, source: '' }, pretty);
  const css = [buildShadcnCss(themeVars), buildScopedThemeOverrideCssRules(nodes), sharedCss, buildElementCustomStyleCssRules(nodes)]
    .filter(Boolean).join('\n');
  const source = Array.from(used, slot => localComponent(slot, pretty)).join('');
  return generateReactJSX(prepared, seo, pretty ? 'pretty' : 'minified', { css, components: { names, source } });
}
