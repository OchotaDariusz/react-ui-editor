import type {
  EditorNode,
  KeyboardShortcutItem,
  NodeBlueprint,
  NodesMap,
  NodeType,
  SeoMetadata,
  ThemePreset,
  ThemeVariable,
} from '../types/editor';

export const STORAGE_KEY = 'react_ui_editor_state_v2';
export const THEME_STORAGE_KEY = 'react_ui_editor_theme_v1';
export const SEO_STORAGE_KEY = 'react_ui_editor_seo_v1';
export const COMPONENT_HISTORY_STORAGE_KEY = 'react_ui_editor_comp_history_v1';
export const RECENT_SEARCHES_STORAGE_KEY = 'react_ui_editor_recent_searches_v1';
export const INSPECTOR_TAB_STORAGE_KEY = 'react_ui_editor_inspector_tab_v1';
export const SHORTCUTS_MODAL_STORAGE_KEY = 'react_ui_editor_shortcuts_modal_v1';
export const SAVED_COMPONENTS_STORAGE_KEY = 'react_ui_editor_saved_components_v1';
export const ASSETS_STORAGE_KEY = 'react_ui_editor_assets_v1';
export const LEFT_SIDEBAR_COLLAPSED_STORAGE_KEY = 'react_ui_editor_left_collapsed_v1';
export const RIGHT_SIDEBAR_COLLAPSED_STORAGE_KEY = 'react_ui_editor_right_collapsed_v1';
export const RULERS_VISIBLE_STORAGE_KEY = 'react_ui_editor_rulers_v1';
export const MAX_ASSET_FILE_BYTES = 2 * 1024 * 1024;

export const KEYBOARD_SHORTCUTS: KeyboardShortcutItem[] = [
  {
    id: 'delete-node',
    action: 'Delete',
    description: 'Usuwa zaznaczony komponent lub wszystkie zaznaczone elementy.',
    keys: ['Delete'],
    category: 'editing',
  },
  {
    id: 'duplicate-node',
    action: 'Duplicate',
    description: 'Duplikuje zaznaczony komponent wraz z jego poddrzewem.',
    keys: ['Ctrl / Cmd', 'Alt', 'D'],
    category: 'editing',
  },
  {
    id: 'move-layer',
    action: 'Move layer up or down',
    description: 'Przesuwa warstwę w górę lub w dół w obrębie kontenera.',
    keys: ['Alt', '↑ / ↓'],
    category: 'editing',
  },
  {
    id: 'parent-selection',
    action: 'Parent selection',
    description: 'Przechodzi poziom wyżej do elementu nadrzędnego (lub czyści multi-selekcję).',
    keys: ['Escape'],
    category: 'selection',
  },
  {
    id: 'multi-select',
    action: 'Multi-select',
    description: 'Dodaje lub odejmuje komponent z zaznaczenia grupowego.',
    keys: ['Shift / Ctrl / Cmd', 'Klik'],
    category: 'selection',
  },
  {
    id: 'undo',
    action: 'Undo',
    description: 'Cofa ostatnią zmianę wykonaną na płótnie.',
    keys: ['Ctrl / Cmd', 'Z'],
    category: 'history',
  },
  {
    id: 'redo',
    action: 'Redo',
    description: 'Ponawia cofniętą wcześniej operację.',
    keys: ['Ctrl / Cmd', 'Y'],
    category: 'history',
  },
  {
    id: 'redo-alt',
    action: 'Redo (alternatywny)',
    description: 'Alternatywny skrót do ponowienia cofniętej operacji.',
    keys: ['Ctrl / Cmd', 'Shift', 'Z'],
    category: 'history',
  },
  {
    id: 'search-submit',
    action: 'Zapisz wyszukiwanie',
    description: 'Zapisuje aktualne wyszukiwanie komponentu na liście Recent Searches.',
    keys: ['Enter'],
    category: 'view',
  },
  {
    id: 'toggle-shortcuts',
    action: 'Keyboard Shortcuts',
    description: 'Otwiera lub zamyka pływające okno skrótów klawiszowych.',
    keys: ['?'],
    category: 'view',
  },
];

export const DEFAULT_SEO_METADATA: SeoMetadata = {
  title: '',
  description: '',
  canonicalUrl: '',
};

export const DEFAULT_THEME_VARS: ThemeVariable[] = [
  {
    id: 'theme-primary',
    name: '--color-primary',
    label: 'Primary',
    value: '#2563eb',
    category: 'color',
  },
  {
    id: 'theme-secondary',
    name: '--color-secondary',
    label: 'Secondary',
    value: '#0f172a',
    category: 'color',
  },
  {
    id: 'theme-surface',
    name: '--color-surface',
    label: 'Surface',
    value: '#f8fafc',
    category: 'color',
  },
  {
    id: 'theme-font-title',
    name: '--font-size-title',
    label: 'Title Size',
    value: '2.25rem',
    category: 'fontSize',
  },
  {
    id: 'theme-font-body',
    name: '--font-size-body',
    label: 'Body Size',
    value: '1rem',
    category: 'fontSize',
  },
];

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'studio-default',
    name: 'Studio Default',
    description: 'Klasyczny błękit i neutralna biel',
    variables: DEFAULT_THEME_VARS,
  },
  {
    id: 'material-design-3',
    name: 'Material Design 3',
    description: 'Baseline M3 Tonal Violet & Surface',
    variables: [
      {
        id: 'm3-primary',
        name: '--color-primary',
        label: 'M3 Primary',
        value: '#6750A4',
        category: 'color',
      },
      {
        id: 'm3-on-primary',
        name: '--color-on-primary',
        label: 'M3 On Primary',
        value: '#FFFFFF',
        category: 'color',
      },
      {
        id: 'm3-primary-container',
        name: '--color-primary-container',
        label: 'M3 Container',
        value: '#EADDFF',
        category: 'color',
      },
      {
        id: 'm3-secondary',
        name: '--color-secondary',
        label: 'M3 Secondary',
        value: '#625B71',
        category: 'color',
      },
      {
        id: 'm3-surface',
        name: '--color-surface',
        label: 'M3 Surface',
        value: '#FEF7FF',
        category: 'color',
      },
      {
        id: 'm3-on-surface',
        name: '--color-on-surface',
        label: 'M3 On Surface',
        value: '#1D1B20',
        category: 'color',
      },
      {
        id: 'm3-outline',
        name: '--color-outline',
        label: 'M3 Outline',
        value: '#79747E',
        category: 'color',
      },
      {
        id: 'm3-font-title',
        name: '--font-size-title',
        label: 'Headline Large',
        value: '2rem',
        category: 'fontSize',
      },
      {
        id: 'm3-font-body',
        name: '--font-size-body',
        label: 'Body Large',
        value: '1rem',
        category: 'fontSize',
      },
    ],
  },
  {
    id: 'modern-minimal',
    name: 'Modern Minimal',
    description: 'Czysta typografia i monochromatyczny minimalizm',
    variables: [
      {
        id: 'mm-primary',
        name: '--color-primary',
        label: 'Primary',
        value: '#18181b',
        category: 'color',
      },
      {
        id: 'mm-secondary',
        name: '--color-secondary',
        label: 'Secondary',
        value: '#52525b',
        category: 'color',
      },
      {
        id: 'mm-surface',
        name: '--color-surface',
        label: 'Surface',
        value: '#ffffff',
        category: 'color',
      },
      {
        id: 'mm-accent',
        name: '--color-accent',
        label: 'Muted Accent',
        value: '#f4f4f5',
        category: 'color',
      },
      {
        id: 'mm-font-title',
        name: '--font-size-title',
        label: 'Title Size',
        value: '2.25rem',
        category: 'fontSize',
      },
      {
        id: 'mm-font-body',
        name: '--font-size-body',
        label: 'Body Size',
        value: '0.95rem',
        category: 'fontSize',
      },
    ],
  },
  {
    id: 'playful-vibrant',
    name: 'Playful Vibrant',
    description: 'Żywy fiolet, koralowy róż i energetyczny cyjan',
    variables: [
      {
        id: 'pv-primary',
        name: '--color-primary',
        label: 'Primary',
        value: '#8b5cf6',
        category: 'color',
      },
      {
        id: 'pv-secondary',
        name: '--color-secondary',
        label: 'Secondary',
        value: '#ec4899',
        category: 'color',
      },
      {
        id: 'pv-surface',
        name: '--color-surface',
        label: 'Surface',
        value: '#fdf4ff',
        category: 'color',
      },
      {
        id: 'pv-accent',
        name: '--color-accent',
        label: 'Accent',
        value: '#06b6d4',
        category: 'color',
      },
      {
        id: 'pv-font-title',
        name: '--font-size-title',
        label: 'Title Size',
        value: '2.5rem',
        category: 'fontSize',
      },
      {
        id: 'pv-font-body',
        name: '--font-size-body',
        label: 'Body Size',
        value: '1.05rem',
        category: 'fontSize',
      },
    ],
  },
  {
    id: 'dark-high-contrast',
    name: 'Dark High-Contrast',
    description: 'Ciemne tło o maksymalnym kontraście i jasnym akcencie',
    variables: [
      {
        id: 'dhc-primary',
        name: '--color-primary',
        label: 'Primary',
        value: '#38bdf8',
        category: 'color',
      },
      {
        id: 'dhc-secondary',
        name: '--color-secondary',
        label: 'Secondary',
        value: '#facc15',
        category: 'color',
      },
      {
        id: 'dhc-surface',
        name: '--color-surface',
        label: 'Surface',
        value: '#09090b',
        category: 'color',
      },
      {
        id: 'dhc-on-surface',
        name: '--color-on-surface',
        label: 'On Surface',
        value: '#fafafa',
        category: 'color',
      },
      {
        id: 'dhc-font-title',
        name: '--font-size-title',
        label: 'Title Size',
        value: '2.5rem',
        category: 'fontSize',
      },
      {
        id: 'dhc-font-body',
        name: '--font-size-body',
        label: 'Body Size',
        value: '1rem',
        category: 'fontSize',
      },
    ],
  },
  {
    id: 'emerald-botanical',
    name: 'Emerald SaaS',
    description: 'Świeża zieleń i głębia lasu',
    variables: [
      {
        id: 'em-primary',
        name: '--color-primary',
        label: 'Primary',
        value: '#059669',
        category: 'color',
      },
      {
        id: 'em-secondary',
        name: '--color-secondary',
        label: 'Secondary',
        value: '#064e3b',
        category: 'color',
      },
      {
        id: 'em-surface',
        name: '--color-surface',
        label: 'Surface',
        value: '#ecfdf5',
        category: 'color',
      },
      {
        id: 'em-accent',
        name: '--color-accent',
        label: 'Accent',
        value: '#10b981',
        category: 'color',
      },
      {
        id: 'em-font-title',
        name: '--font-size-title',
        label: 'Title Size',
        value: '2.5rem',
        category: 'fontSize',
      },
      {
        id: 'em-font-body',
        name: '--font-size-body',
        label: 'Body Size',
        value: '1rem',
        category: 'fontSize',
      },
    ],
  },
  {
    id: 'warm-sunset',
    name: 'Warm Sunset',
    description: 'Energetyczny koral i ciepły bursztyn',
    variables: [
      {
        id: 'ws-primary',
        name: '--color-primary',
        label: 'Primary',
        value: '#e11d48',
        category: 'color',
      },
      {
        id: 'ws-secondary',
        name: '--color-secondary',
        label: 'Secondary',
        value: '#881337',
        category: 'color',
      },
      {
        id: 'ws-surface',
        name: '--color-surface',
        label: 'Surface',
        value: '#fff1f2',
        category: 'color',
      },
      {
        id: 'ws-accent',
        name: '--color-accent',
        label: 'Accent',
        value: '#f97316',
        category: 'color',
      },
      {
        id: 'ws-font-title',
        name: '--font-size-title',
        label: 'Title Size',
        value: '2.25rem',
        category: 'fontSize',
      },
      {
        id: 'ws-font-body',
        name: '--font-size-body',
        label: 'Body Size',
        value: '1rem',
        category: 'fontSize',
      },
    ],
  },
];

export interface ComponentVariantOption {
  id: string;
  label: string;
  classes: string;
}

export const COMPONENT_VARIANTS: Partial<Record<NodeType, ComponentVariantOption[]>> = {
  Button: [
    {
      id: 'primary',
      label: 'Primary',
      classes: 'bg-blue-600 text-white hover:bg-blue-700 border border-transparent shadow-sm',
    },
    {
      id: 'secondary',
      label: 'Secondary',
      classes: 'bg-slate-100 text-slate-900 hover:bg-slate-200 border border-slate-200',
    },
    {
      id: 'outline',
      label: 'Outline',
      classes: 'bg-white text-slate-800 hover:bg-slate-50 border border-slate-300',
    },
    {
      id: 'ghost',
      label: 'Ghost',
      classes: 'bg-transparent text-slate-700 hover:bg-slate-100 border border-transparent',
    },
    {
      id: 'destructive',
      label: 'Destructive',
      classes: 'bg-red-600 text-white hover:bg-red-700 border border-transparent shadow-sm',
    },
  ],
  Badge: [
    {
      id: 'info',
      label: 'Info',
      classes: 'bg-blue-100 text-blue-700',
    },
    {
      id: 'success',
      label: 'Success',
      classes: 'bg-emerald-100 text-emerald-700',
    },
    {
      id: 'warning',
      label: 'Warning',
      classes: 'bg-amber-100 text-amber-800',
    },
    {
      id: 'neutral',
      label: 'Neutral',
      classes: 'bg-slate-100 text-slate-700',
    },
    {
      id: 'danger',
      label: 'Danger',
      classes: 'bg-red-100 text-red-700',
    },
  ],
  Container: [
    {
      id: 'default',
      label: 'Default',
      classes: 'bg-white border border-slate-200',
    },
    {
      id: 'subtle',
      label: 'Subtle',
      classes: 'bg-slate-50 border border-slate-200',
    },
    {
      id: 'card',
      label: 'Card',
      classes: 'bg-white border border-slate-200 shadow-md',
    },
    {
      id: 'dark',
      label: 'Dark',
      classes: 'bg-slate-900 text-white border border-slate-800',
    },
  ],
  Input: [
    {
      id: 'default',
      label: 'Default',
      classes: 'bg-white border border-slate-300 focus:ring-blue-500',
    },
    {
      id: 'filled',
      label: 'Filled',
      classes: 'bg-slate-100 border border-transparent focus:bg-white focus:ring-blue-500',
    },
    {
      id: 'error',
      label: 'Error',
      classes: 'bg-red-50 border border-red-400 focus:ring-red-500',
    },
  ],
};

export const INITIAL_NODES: NodesMap = {
  root: {
    id: 'root',
    type: 'Container',
    name: 'Root Canvas',
    parentId: null,
    props: {
      className: 'p-4 md:p-8 bg-white min-h-full w-full flex flex-col gap-6',
    },
    children: ['hero-1'],
  },
  'hero-1': {
    id: 'hero-1',
    type: 'Container',
    name: 'Hero Section',
    variant: 'subtle',
    parentId: 'root',
    props: {
      className:
        'p-8 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col items-start gap-4 max-md:p-4',
    },
    children: ['badge-1', 'heading-1', 'text-1', 'btn-1'],
  },
  'badge-1': {
    id: 'badge-1',
    type: 'Badge',
    name: 'Badge',
    variant: 'info',
    content: 'Nowa Wersja 2.0',
    parentId: 'hero-1',
    props: {
      className:
        'px-3 py-1 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full',
    },
    children: [],
  },
  'heading-1': {
    id: 'heading-1',
    type: 'Heading',
    name: 'Nagłówek główny',
    content: 'Zbuduj interfejs React wizualnie',
    parentId: 'hero-1',
    props: {
      className: 'text-3xl font-bold text-slate-900 tracking-tight',
    },
    children: [],
  },
  'text-1': {
    id: 'text-1',
    type: 'Text',
    name: 'Opis',
    content:
      'Kliknij dowolny element, aby zmienić jego wygląd, powielić go lub przenieść w drzewie warstw.',
    parentId: 'hero-1',
    props: {
      className: 'text-base text-slate-600 max-w-xl leading-relaxed',
    },
    children: [],
  },
  'btn-1': {
    id: 'btn-1',
    type: 'Button',
    name: 'Przycisk CTA',
    variant: 'primary',
    content: 'Rozpocznij projekt',
    parentId: 'hero-1',
    props: {
      className:
        'px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium text-sm shadow-sm',
    },
    children: [],
  },
};

export const ELEMENT_TEMPLATES: Record<
  NodeType,
  Omit<EditorNode, 'id' | 'parentId'>
> = {
  CodeBlock: {
    type: 'CodeBlock', name: 'Code block',
    props: { className: 'w-full min-h-[180px]', codeHtml: '<section><h2>Your custom component</h2><button>Click me</button></section>', codeCss: 'section { padding: 24px; font-family: system-ui; }', codeSnippets: '[]' },
    children: [],
  },
  Container: {
    type: 'Container',
    name: 'Kontener',
    variant: 'default',
    props: {
      className:
        'p-4 bg-white border border-dashed border-slate-300 min-h-[80px] flex flex-col gap-3 rounded-lg',
    },
    children: [],
  },
  Grid: {
    type: 'Grid',
    name: 'Grid',
    props: {
      className:
        'grid grid-cols-2 gap-4 items-start p-4 bg-white border border-dashed border-slate-300 min-h-[80px] rounded-lg',
    },
    children: [],
  },
  Heading: {
    type: 'Heading',
    name: 'Nagłówek',
    content: 'Nowy nagłówek',
    props: { className: 'text-2xl font-bold text-slate-900' },
    children: [],
  },
  Text: {
    type: 'Text',
    name: 'Tekst',
    content: 'Edytuj treść tego akapitu w panelu właściwości.',
    props: { className: 'text-sm text-slate-600 leading-relaxed' },
    children: [],
  },
  Button: {
    type: 'Button',
    name: 'Przycisk',
    variant: 'primary',
    content: 'Kliknij mnie',
    props: {
      className:
        'px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors w-fit font-medium text-sm',
    },
    children: [],
  },
  Badge: {
    type: 'Badge',
    name: 'Odznaka',
    variant: 'success',
    content: 'Status',
    props: {
      className:
        'px-2.5 py-0.5 bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-full w-fit',
    },
    children: [],
  },
  Input: {
    type: 'Input',
    name: 'Pole tekstowe',
    variant: 'default',
    props: {
      className:
        'border border-slate-300 px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-full text-sm',
      placeholder: 'Wpisz wartość...',
    },
    children: [],
  },
  Image: {
    type: 'Image',
    name: 'Obraz',
    props: {
      className: 'w-full max-w-md h-48 rounded-xl object-cover',
      src: '/assets/preview-abstract.svg',
    },
    children: [],
  },
  Icon: {
    type: 'Icon',
    name: 'Ikona',
    props: {
      className: 'w-6 h-6 text-slate-700',
      iconName: 'Star',
    },
    children: [],
  },
};

export type TemplateBlueprintNode = NodeBlueprint;

export type PageTemplateKind = 'page' | 'section';

export interface PageTemplateDefinition {
  id: string;
  name: string;
  description: string;
  category: string;
  kind: PageTemplateKind;
  root: TemplateBlueprintNode;
}

export const PAGE_TEMPLATES: PageTemplateDefinition[] = [
  {
    id: 'saas-landing-page',
    name: 'SaaS Landing Page',
    description: 'Pełna strona: Nawigacja + Hero + Funkcje + Cennik + Stopka',
    category: 'Pełna strona',
    kind: 'page',
    root: {
      type: 'Container',
      name: 'SaaS Landing Page',
      props: {
        className: 'w-full flex flex-col gap-8 bg-white',
      },
      children: [
        {
          type: 'Container',
          name: 'Top Navbar',
          props: {
            className:
              'px-8 py-4 bg-white border border-slate-200 rounded-2xl flex flex-row items-center justify-between gap-4',
          },
          children: [
            {
              type: 'Heading',
              name: 'Brand Logo',
              content: 'NovaCloud',
              props: { className: 'text-lg font-bold text-slate-900 tracking-tight' },
            },
            {
              type: 'Container',
              name: 'Nav Links',
              props: { className: 'flex flex-row items-center gap-5' },
              children: [
                {
                  type: 'Text',
                  name: 'Nav Produkt',
                  content: 'Produkt',
                  props: { className: 'text-sm font-medium text-slate-600' },
                },
                {
                  type: 'Text',
                  name: 'Nav Cennik',
                  content: 'Cennik',
                  props: { className: 'text-sm font-medium text-slate-600' },
                },
                {
                  type: 'Button',
                  name: 'Nav CTA',
                  content: 'Wypróbuj za darmo',
                  props: {
                    className:
                      'px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 transition-colors',
                  },
                },
              ],
            },
          ],
        },
        {
          type: 'Container',
          name: 'Hero Section',
          props: {
            className:
              'p-10 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col items-center text-center gap-4',
          },
          children: [
            {
              type: 'Badge',
              name: 'Hero Badge',
              content: 'Nowa generacja workflow · v3.0',
              props: {
                className:
                  'px-3 py-1 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full',
              },
            },
            {
              type: 'Heading',
              name: 'Hero Heading',
              content: 'Projektuj i wdrażaj strony 5× szybciej',
              props: {
                className: 'text-4xl font-bold text-slate-900 tracking-tight max-w-2xl',
              },
            },
            {
              type: 'Text',
              name: 'Hero Subtitle',
              content:
                'Kompletny szablon strony produktowej gotowy do personalizacji, podglądu responsywnego i eksportu do React lub Figmy.',
              props: {
                className: 'text-base text-slate-600 max-w-xl leading-relaxed',
              },
            },
            {
              type: 'Container',
              name: 'Hero CTA Row',
              props: { className: 'flex flex-row items-center justify-center gap-3 pt-2' },
              children: [
                {
                  type: 'Button',
                  name: 'Hero Primary CTA',
                  content: 'Rozpocznij projekt',
                  props: {
                    className:
                      'px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold text-sm shadow-sm',
                  },
                },
                {
                  type: 'Button',
                  name: 'Hero Secondary CTA',
                  content: 'Zobacz prezentację',
                  props: {
                    className:
                      'px-6 py-3 bg-white text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors font-semibold text-sm',
                  },
                },
              ],
            },
          ],
        },
        {
          type: 'Grid',
          name: 'Core Benefits Grid',
          props: { className: 'grid grid-cols-3 gap-4 items-stretch' },
          children: [
            {
              type: 'Container',
              name: 'Benefit 1',
              props: {
                className:
                  'p-5 bg-white border border-slate-200 rounded-xl flex flex-col gap-2',
              },
              children: [
                {
                  type: 'Badge',
                  name: 'Benefit 1 Tag',
                  content: '01 · Szybkość',
                  props: {
                    className:
                      'px-2.5 py-0.5 bg-indigo-50 text-indigo-700 text-[11px] font-semibold rounded-full w-fit',
                  },
                },
                {
                  type: 'Heading',
                  name: 'Benefit 1 Title',
                  content: 'Gotowe sekcje',
                  props: { className: 'text-base font-bold text-slate-900' },
                },
                {
                  type: 'Text',
                  name: 'Benefit 1 Text',
                  content: 'Łącz hero, cennik i siatki funkcji bez pisania CSS od zera.',
                  props: { className: 'text-xs text-slate-600 leading-relaxed' },
                },
              ],
            },
            {
              type: 'Container',
              name: 'Benefit 2',
              props: {
                className:
                  'p-5 bg-white border border-slate-200 rounded-xl flex flex-col gap-2',
              },
              children: [
                {
                  type: 'Badge',
                  name: 'Benefit 2 Tag',
                  content: '02 · Design System',
                  props: {
                    className:
                      'px-2.5 py-0.5 bg-emerald-50 text-emerald-700 text-[11px] font-semibold rounded-full w-fit',
                  },
                },
                {
                  type: 'Heading',
                  name: 'Benefit 2 Title',
                  content: 'Tokeny i Figma',
                  props: { className: 'text-base font-bold text-slate-900' },
                },
                {
                  type: 'Text',
                  name: 'Benefit 2 Text',
                  content: 'Importuj makiety z Figmy i eksportuj gotowe zmienne motywu.',
                  props: { className: 'text-xs text-slate-600 leading-relaxed' },
                },
              ],
            },
            {
              type: 'Container',
              name: 'Benefit 3',
              props: {
                className:
                  'p-5 bg-white border border-slate-200 rounded-xl flex flex-col gap-2',
              },
              children: [
                {
                  type: 'Badge',
                  name: 'Benefit 3 Tag',
                  content: '03 · Produkcja',
                  props: {
                    className:
                      'px-2.5 py-0.5 bg-blue-50 text-blue-700 text-[11px] font-semibold rounded-full w-fit',
                  },
                },
                {
                  type: 'Heading',
                  name: 'Benefit 3 Title',
                  content: 'Czysty kod',
                  props: { className: 'text-base font-bold text-slate-900' },
                },
                {
                  type: 'Text',
                  name: 'Benefit 3 Text',
                  content: 'Generuj semantyczny HTML5, React JSX lub plik SVG jednym kliknięciem.',
                  props: { className: 'text-xs text-slate-600 leading-relaxed' },
                },
              ],
            },
          ],
        },
        {
          type: 'Container',
          name: 'Page Footer',
          props: {
            className:
              'px-8 py-6 bg-slate-900 rounded-2xl flex flex-row items-center justify-between gap-4',
          },
          children: [
            {
              type: 'Text',
              name: 'Footer Copy',
              content: '© 2026 NovaCloud · Wszelkie prawa zastrzeżone',
              props: { className: 'text-xs text-slate-400' },
            },
            {
              type: 'Button',
              name: 'Footer CTA',
              content: 'Kontakt z zespołem',
              props: {
                className:
                  'px-4 py-2 bg-white text-slate-900 rounded-lg text-xs font-semibold hover:bg-slate-100 transition-colors',
              },
            },
          ],
        },
      ],
    },
  },
  {
    id: 'portfolio-agency-page',
    name: 'Portfolio & Studio',
    description: 'Strona kreatywna: Header + Showcase projektów + Kontakt',
    category: 'Pełna strona',
    kind: 'page',
    root: {
      type: 'Container',
      name: 'Portfolio Page',
      props: { className: 'w-full flex flex-col gap-8 bg-white' },
      children: [
        {
          type: 'Container',
          name: 'Studio Header',
          props: {
            className:
              'p-8 bg-slate-900 rounded-2xl flex flex-col items-start gap-4',
          },
          children: [
            {
              type: 'Badge',
              name: 'Studio Availability',
              content: 'Otwarci na nowe projekty Q2',
              props: {
                className:
                  'px-3 py-1 bg-emerald-500/20 text-emerald-300 text-xs font-semibold rounded-full',
              },
            },
            {
              type: 'Heading',
              name: 'Studio Title',
              content: 'Projektujemy cyfrowe produkty, które zapadają w pamięć',
              props: { className: 'text-3xl font-bold text-white max-w-xl' },
            },
            {
              type: 'Text',
              name: 'Studio Bio',
              content:
                'Niezależne studio designu i frontendu specjalizujące się w stronach produktowych i systemach UI.',
              props: { className: 'text-sm text-slate-300 max-w-lg leading-relaxed' },
            },
          ],
        },
        {
          type: 'Grid',
          name: 'Case Studies Grid',
          props: { className: 'grid grid-cols-2 gap-5' },
          children: [
            {
              type: 'Container',
              name: 'Case Study 1',
              props: {
                className:
                  'p-5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col gap-3',
              },
              children: [
                {
                  type: 'Image',
                  name: 'Case 1 Cover',
                  props: {
                    src: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80',
                    className: 'w-full h-44 object-cover rounded-xl',
                  },
                },
                {
                  type: 'Heading',
                  name: 'Case 1 Title',
                  content: 'FinFlow Analytics',
                  props: { className: 'text-lg font-bold text-slate-900' },
                },
                {
                  type: 'Text',
                  name: 'Case 1 Desc',
                  content: 'Rebranding i panel analityczny dla platformy fintech.',
                  props: { className: 'text-xs text-slate-600' },
                },
              ],
            },
            {
              type: 'Container',
              name: 'Case Study 2',
              props: {
                className:
                  'p-5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col gap-3',
              },
              children: [
                {
                  type: 'Image',
                  name: 'Case 2 Cover',
                  props: {
                    src: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80',
                    className: 'w-full h-44 object-cover rounded-xl',
                  },
                },
                {
                  type: 'Heading',
                  name: 'Case 2 Title',
                  content: 'Forma Design System',
                  props: { className: 'text-lg font-bold text-slate-900' },
                },
                {
                  type: 'Text',
                  name: 'Case 2 Desc',
                  content: 'Biblioteka 120 komponentów zsynchronizowana między Figmą i Reactem.',
                  props: { className: 'text-xs text-slate-600' },
                },
              ],
            },
          ],
        },
        {
          type: 'Container',
          name: 'Contact Bar',
          props: {
            className:
              'p-6 bg-blue-50 border border-blue-200 rounded-2xl flex flex-row items-center justify-between gap-4',
          },
          children: [
            {
              type: 'Text',
              name: 'Contact Prompt',
              content: 'Masz pomysł na nową stronę lub aplikację? Porozmawiajmy.',
              props: { className: 'text-sm font-semibold text-slate-800' },
            },
            {
              type: 'Button',
              name: 'Contact Button',
              content: 'Napisz do nas',
              props: {
                className:
                  'px-5 py-2.5 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 shrink-0',
              },
            },
          ],
        },
      ],
    },
  },
  {
    id: 'auth-login-page',
    name: 'Strona logowania',
    description: 'Centered card z formularzem logowania i CTA',
    category: 'Pełna strona',
    kind: 'page',
    root: {
      type: 'Container',
      name: 'Auth Page Wrapper',
      props: {
        className:
          'p-12 bg-slate-100 rounded-2xl flex flex-col items-center justify-center min-h-[480px]',
      },
      children: [
        {
          type: 'Container',
          name: 'Auth Card',
          props: {
            className:
              'w-full max-w-md p-8 bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col gap-4',
          },
          children: [
            {
              type: 'Badge',
              name: 'Auth Brand Tag',
              content: 'Panel klienta',
              props: {
                className:
                  'px-2.5 py-0.5 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full w-fit',
              },
            },
            {
              type: 'Heading',
              name: 'Auth Title',
              content: 'Zaloguj się do konta',
              props: { className: 'text-2xl font-bold text-slate-900' },
            },
            {
              type: 'Text',
              name: 'Auth Subtitle',
              content: 'Wpisz swoje dane dostępowe, aby przejść do projektów.',
              props: { className: 'text-sm text-slate-500' },
            },
            {
              type: 'Input',
              name: 'Email Field',
              props: {
                placeholder: 'twoj@email.pl',
                className:
                  'w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800',
              },
            },
            {
              type: 'Input',
              name: 'Password Field',
              props: {
                placeholder: 'Hasło (min. 8 znaków)',
                className:
                  'w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800',
              },
            },
            {
              type: 'Button',
              name: 'Submit Login',
              content: 'Zaloguj się',
              props: {
                className:
                  'w-full px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold text-sm text-center',
              },
            },
          ],
        },
      ],
    },
  },
  {
    id: 'dashboard-overview-page',
    name: 'Panel Dashboard',
    description: 'Nagłówek KPI + 3 metryki + sekcja aktywności',
    category: 'Pełna strona',
    kind: 'page',
    root: {
      type: 'Container',
      name: 'Dashboard Shell',
      props: {
        className: 'p-6 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col gap-6',
      },
      children: [
        {
          type: 'Container',
          name: 'Dashboard Topbar',
          props: {
            className: 'flex flex-row items-center justify-between gap-4',
          },
          children: [
            {
              type: 'Heading',
              name: 'Dashboard Title',
              content: 'Przegląd sprzedaży',
              props: { className: 'text-2xl font-bold text-slate-900' },
            },
            {
              type: 'Button',
              name: 'Dashboard Export',
              content: 'Pobierz raport',
              props: {
                className:
                  'px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800',
              },
            },
          ],
        },
        {
          type: 'Grid',
          name: 'KPI Metrics Grid',
          props: { className: 'grid grid-cols-3 gap-4' },
          children: [
            {
              type: 'Container',
              name: 'KPI 1',
              props: {
                className: 'p-4 bg-white border border-slate-200 rounded-xl flex flex-col gap-1',
              },
              children: [
                {
                  type: 'Text',
                  name: 'KPI 1 Label',
                  content: 'Przychód (MRR)',
                  props: { className: 'text-xs font-medium text-slate-500' },
                },
                {
                  type: 'Heading',
                  name: 'KPI 1 Value',
                  content: '48 250 zł',
                  props: { className: 'text-2xl font-bold text-slate-900' },
                },
              ],
            },
            {
              type: 'Container',
              name: 'KPI 2',
              props: {
                className: 'p-4 bg-white border border-slate-200 rounded-xl flex flex-col gap-1',
              },
              children: [
                {
                  type: 'Text',
                  name: 'KPI 2 Label',
                  content: 'Aktywni klienci',
                  props: { className: 'text-xs font-medium text-slate-500' },
                },
                {
                  type: 'Heading',
                  name: 'KPI 2 Value',
                  content: '1 284',
                  props: { className: 'text-2xl font-bold text-slate-900' },
                },
              ],
            },
            {
              type: 'Container',
              name: 'KPI 3',
              props: {
                className: 'p-4 bg-white border border-slate-200 rounded-xl flex flex-col gap-1',
              },
              children: [
                {
                  type: 'Text',
                  name: 'KPI 3 Label',
                  content: 'Konwersja',
                  props: { className: 'text-xs font-medium text-slate-500' },
                },
                {
                  type: 'Heading',
                  name: 'KPI 3 Value',
                  content: '4.8%',
                  props: { className: 'text-2xl font-bold text-emerald-600' },
                },
              ],
            },
          ],
        },
        {
          type: 'Container',
          name: 'Activity Card',
          props: {
            className: 'p-5 bg-white border border-slate-200 rounded-xl flex flex-col gap-2',
          },
          children: [
            {
              type: 'Heading',
              name: 'Activity Title',
              content: 'Ostatnie zamówienia',
              props: { className: 'text-base font-bold text-slate-900' },
            },
            {
              type: 'Text',
              name: 'Activity Summary',
              content: 'Wszystkie płatności za ostatnie 24 godziny zostały rozliczone poprawnie.',
              props: { className: 'text-xs text-slate-600' },
            },
          ],
        },
      ],
    },
  },
  {
    id: 'hero-section',
    name: 'Hero Section',
    description: 'Nagłówek + opis + podwójne CTA',
    category: 'Marketing',
    kind: 'section',
    root: {
      type: 'Container',
      name: 'Hero Section',
      props: {
        className:
          'p-10 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col items-start gap-4',
      },
      children: [
        {
          type: 'Badge',
          name: 'Hero Badge',
          content: 'Nowość · Wersja 2.0',
          props: {
            className:
              'px-3 py-1 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full',
          },
        },
        {
          type: 'Heading',
          name: 'Hero Title',
          content: 'Twórz nowoczesne interfejsy szybciej',
          props: {
            className: 'text-3xl font-bold text-slate-900 tracking-tight max-w-xl',
          },
        },
        {
          type: 'Text',
          name: 'Hero Subtitle',
          content:
            'Gotowa sekcja startowa z elastycznym układem Flexbox i klasami Tailwind CSS gotowymi do eksportu.',
          props: {
            className: 'text-base text-slate-600 max-w-xl leading-relaxed',
          },
        },
        {
          type: 'Container',
          name: 'Hero Actions',
          props: {
            className: 'flex flex-row items-center gap-3 pt-2',
          },
          children: [
            {
              type: 'Button',
              name: 'Primary CTA',
              content: 'Rozpocznij za darmo',
              props: {
                className:
                  'px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium text-sm shadow-sm',
              },
            },
            {
              type: 'Button',
              name: 'Secondary CTA',
              content: 'Zobacz demo',
              props: {
                className:
                  'px-5 py-2.5 bg-white text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors font-medium text-sm',
              },
            },
          ],
        },
      ],
    },
  },
  {
    id: 'pricing-table',
    name: 'Pricing Table',
    description: '3-kolumnowe karty planów cenowych',
    category: 'Konwersja',
    kind: 'section',
    root: {
      type: 'Container',
      name: 'Pricing Section',
      props: {
        className:
          'p-8 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col gap-6',
      },
      children: [
        {
          type: 'Container',
          name: 'Pricing Header',
          props: {
            className: 'flex flex-col items-center text-center gap-2',
          },
          children: [
            {
              type: 'Badge',
              name: 'Pricing Badge',
              content: 'Cennik',
              props: {
                className:
                  'px-2.5 py-0.5 bg-blue-100 text-blue-700 text-xs font-semibold rounded-full',
              },
            },
            {
              type: 'Heading',
              name: 'Pricing Title',
              content: 'Proste i przejrzyste plany',
              props: {
                className: 'text-2xl font-bold text-slate-900',
              },
            },
            {
              type: 'Text',
              name: 'Pricing Subtitle',
              content: 'Wybierz pakiet dopasowany do skali Twojego projektu.',
              props: {
                className: 'text-sm text-slate-600',
              },
            },
          ],
        },
        {
          type: 'Grid',
          name: 'Pricing Grid',
          props: {
            className: 'grid grid-cols-3 gap-4 items-stretch',
          },
          children: [
            {
              type: 'Container',
              name: 'Plan Starter',
              props: {
                className:
                  'p-5 bg-white border border-slate-200 rounded-xl flex flex-col gap-3',
              },
              children: [
                {
                  type: 'Text',
                  name: 'Plan Name',
                  content: 'Starter',
                  props: { className: 'text-sm font-semibold text-slate-600' },
                },
                {
                  type: 'Heading',
                  name: 'Plan Price',
                  content: '0 zł / mies.',
                  props: { className: 'text-2xl font-bold text-slate-900' },
                },
                {
                  type: 'Text',
                  name: 'Plan Desc',
                  content: 'Podstawowe komponenty i eksport JSX do małych projektów.',
                  props: { className: 'text-xs text-slate-500 leading-relaxed' },
                },
                {
                  type: 'Button',
                  name: 'Starter CTA',
                  content: 'Wybierz Starter',
                  props: {
                    className:
                      'mt-auto px-4 py-2 bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 transition-colors font-medium text-xs text-center',
                  },
                },
              ],
            },
            {
              type: 'Container',
              name: 'Plan Pro',
              props: {
                className:
                  'p-5 bg-white border-2 border-blue-500 rounded-xl shadow-md flex flex-col gap-3',
              },
              children: [
                {
                  type: 'Badge',
                  name: 'Popular Badge',
                  content: 'Najpopularniejszy',
                  props: {
                    className:
                      'px-2.5 py-0.5 bg-blue-100 text-blue-700 text-[11px] font-semibold rounded-full w-fit',
                  },
                },
                {
                  type: 'Heading',
                  name: 'Plan Price',
                  content: '99 zł / mies.',
                  props: { className: 'text-2xl font-bold text-slate-900' },
                },
                {
                  type: 'Text',
                  name: 'Plan Desc',
                  content: 'Pełna biblioteka szablonów, siatki Grid i zmienne motywu.',
                  props: { className: 'text-xs text-slate-600 leading-relaxed' },
                },
                {
                  type: 'Button',
                  name: 'Pro CTA',
                  content: 'Wybierz Pro',
                  props: {
                    className:
                      'mt-auto px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium text-xs text-center',
                  },
                },
              ],
            },
            {
              type: 'Container',
              name: 'Plan Team',
              props: {
                className:
                  'p-5 bg-white border border-slate-200 rounded-xl flex flex-col gap-3',
              },
              children: [
                {
                  type: 'Text',
                  name: 'Plan Name',
                  content: 'Enterprise',
                  props: { className: 'text-sm font-semibold text-slate-600' },
                },
                {
                  type: 'Heading',
                  name: 'Plan Price',
                  content: '249 zł / mies.',
                  props: { className: 'text-2xl font-bold text-slate-900' },
                },
                {
                  type: 'Text',
                  name: 'Plan Desc',
                  content: 'Wsparcie zespołowe i dedykowany design system dla firm.',
                  props: { className: 'text-xs text-slate-500 leading-relaxed' },
                },
                {
                  type: 'Button',
                  name: 'Team CTA',
                  content: 'Skontaktuj się',
                  props: {
                    className:
                      'mt-auto px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors font-medium text-xs text-center',
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'features-grid',
    name: 'Features Grid',
    description: 'Siatka 3 funkcji z opisami',
    category: 'Produkt',
    kind: 'section',
    root: {
      type: 'Container',
      name: 'Features Section',
      props: {
        className:
          'p-8 bg-white border border-slate-200 rounded-2xl flex flex-col gap-6',
      },
      children: [
        {
          type: 'Container',
          name: 'Features Header',
          props: {
            className: 'flex flex-col items-start gap-2',
          },
          children: [
            {
              type: 'Badge',
              name: 'Features Badge',
              content: 'Możliwości',
              props: {
                className:
                  'px-2.5 py-0.5 bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-full',
              },
            },
            {
              type: 'Heading',
              name: 'Features Title',
              content: 'Wszystko, czego potrzebujesz do startu',
              props: {
                className: 'text-2xl font-bold text-slate-900',
              },
            },
          ],
        },
        {
          type: 'Grid',
          name: 'Features Grid',
          props: {
            className: 'grid grid-cols-3 gap-4 items-start',
          },
          children: [
            {
              type: 'Container',
              name: 'Feature 1',
              props: {
                className:
                  'p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-2',
              },
              children: [
                {
                  type: 'Heading',
                  name: 'Feature 1 Title',
                  content: 'Wizualna edycja',
                  props: { className: 'text-base font-bold text-slate-900' },
                },
                {
                  type: 'Text',
                  name: 'Feature 1 Text',
                  content: 'Zmieniaj układ, odstępy i typografię w czasie rzeczywistym.',
                  props: { className: 'text-xs text-slate-600 leading-relaxed' },
                },
              ],
            },
            {
              type: 'Container',
              name: 'Feature 2',
              props: {
                className:
                  'p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-2',
              },
              children: [
                {
                  type: 'Heading',
                  name: 'Feature 2 Title',
                  content: 'Klasy Tailwind',
                  props: { className: 'text-base font-bold text-slate-900' },
                },
                {
                  type: 'Text',
                  name: 'Feature 2 Text',
                  content: 'Pełna kontrola nad klasami utility i własnymi zmiennymi CSS.',
                  props: { className: 'text-xs text-slate-600 leading-relaxed' },
                },
              ],
            },
            {
              type: 'Container',
              name: 'Feature 3',
              props: {
                className:
                  'p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-2',
              },
              children: [
                {
                  type: 'Heading',
                  name: 'Feature 3 Title',
                  content: 'Czysty kod JSX',
                  props: { className: 'text-base font-bold text-slate-900' },
                },
                {
                  type: 'Text',
                  name: 'Feature 3 Text',
                  content: 'Eksportuj gotową hierarchię komponentów jednym kliknięciem.',
                  props: { className: 'text-xs text-slate-600 leading-relaxed' },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cta-banner',
    name: 'CTA Banner',
    description: 'Ciemny baner wezwania do działania',
    category: 'Konwersja',
    kind: 'section',
    root: {
      type: 'Container',
      name: 'CTA Banner',
      props: {
        className:
          'p-8 bg-slate-900 rounded-2xl flex flex-row items-center justify-between gap-6',
      },
      children: [
        {
          type: 'Container',
          name: 'CTA Text Group',
          props: {
            className: 'flex flex-col gap-1.5',
          },
          children: [
            {
              type: 'Heading',
              name: 'CTA Title',
              content: 'Gotowy na zbudowanie kolejnego projektu?',
              props: { className: 'text-xl font-bold text-white' },
            },
            {
              type: 'Text',
              name: 'CTA Description',
              content: 'Zacznij od gotowego układu i wyeksportuj czysty kod React.',
              props: { className: 'text-sm text-slate-300' },
            },
          ],
        },
        {
          type: 'Button',
          name: 'CTA Action',
          content: 'Uruchom teraz',
          props: {
            className:
              'px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold text-sm shrink-0',
          },
        },
      ],
    },
  },
];

