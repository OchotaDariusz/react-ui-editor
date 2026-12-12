import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_NODES } from '../constants/editorDefaults';
import {
  addCardPresetToTree,
  addNodeToTree,
  deleteNodeFromTree,
  duplicateNodeInTree,
  filterComponentsByQuery,
  generateReactJSX,
  getParentNodeId,
  getTailwindSpacingValue,
  moveNodeInTree,
  moveNodeRelativeToTarget,
  setTailwindSpacingValue,
  toggleTailwindGroup,
  updateNodeInTree,
} from './editorLogic';
import {
  alignSelectedNodesInTree,
  bulkDistributeSelectedNodesInTree,
  centerSelectedNodesInTree,
  clearSelectedNodesAlignmentInTree,
  detectActiveBulkDistributeAxis,
  detectActiveDistributeMode,
  distributeSpaceInTree,
  filterUnlockedSelectionIds,
  getMultiAlignmentSummary,
  isNodeLockedInTree,
  resolveBulkDistributeInfo,
  resolveDistributeTarget,
  toggleNodeLockInTree,
} from './alignAndLock';
import {
  addCustomVariantToMap,
  applyVariantLibraryPresetInTree,
  createCustomVariantPreset,
  deleteCustomVariantFromMap,
  detectActiveVariantPresetId,
  getVariantLibraryForType,
  normalizeCustomVariantsMap,
} from './variantLibrary';
import {
  generateSelectedNodeExportPreview,
  tokenizeMarkupLine,
} from './nodeExportPreview';
import {
  adaptNewlyCreatedNodesToFramework,
  buildCanvasFrameworkScopedCss,
  convertCanvasTreeToFramework,
  detectNodeGraphicFramework,
  formatActiveFrameworkBadge,
  summarizeCanvasFrameworks,
} from './uiFrameworkEngine';

const makeIdFactory = () => {
  let counter = 0;
  return () => `test_${++counter}`;
};

test('toggleTailwindGroup replaces conflicting layout classes cleanly', () => {
  const result = toggleTailwindGroup(
    'p-4 flex flex-col gap-3 rounded-lg',
    ['flex', 'grid', 'flex-col', 'flex-row', 'grid-cols-2'],
    'grid grid-cols-2'
  );
  assert.equal(result, 'p-4 gap-3 rounded-lg grid grid-cols-2');
});

test('addNodeToTree appends to selected Container or parent Container when leaf is selected', () => {
  const nextId = makeIdFactory();
  const res1 = addNodeToTree(INITIAL_NODES, 'hero-1', 'Heading', nextId);
  assert.equal(res1.createdId, 'test_1');
  assert.equal(res1.nodes['test_1']?.parentId, 'hero-1');
  assert.ok(res1.nodes['hero-1']?.children.includes('test_1'));

  // Selecting a leaf node (btn-1) should add sibling inside its parent (hero-1)
  const res2 = addNodeToTree(INITIAL_NODES, 'btn-1', 'Button', nextId);
  assert.equal(res2.createdId, 'test_2');
  assert.equal(res2.nodes['test_2']?.parentId, 'hero-1');
  assert.ok(res2.nodes['hero-1']?.children.includes('test_2'));
});

test('addCardPresetToTree creates card container with 4 children', () => {
  const nextId = makeIdFactory();
  const res = addCardPresetToTree(INITIAL_NODES, 'root', nextId);
  assert.equal(res.createdId, 'test_1');
  const card = res.nodes['test_1'];
  assert.ok(card);
  assert.equal(card.type, 'Container');
  assert.equal(card.name, 'Karta Produktu');
  assert.equal(card.children.length, 4);
  assert.equal(res.nodes['test_2']?.type, 'Image');
  assert.equal(res.nodes['test_3']?.type, 'Heading');
  assert.equal(res.nodes['test_4']?.type, 'Text');
  assert.equal(res.nodes['test_5']?.type, 'Button');
});

test('updateNodeInTree updates direct property and nested props immutably', () => {
  const updatedContent = updateNodeInTree(
    INITIAL_NODES,
    'heading-1',
    'content',
    'Nowy tytuł'
  );
  assert.equal(updatedContent['heading-1']?.content, 'Nowy tytuł');
  assert.equal(
    INITIAL_NODES['heading-1']?.content,
    'Zbuduj interfejs React wizualnie'
  );

  const updatedClass = updateNodeInTree(
    updatedContent,
    'heading-1',
    'className',
    'text-4xl font-bold',
    true
  );
  assert.equal(updatedClass['heading-1']?.props.className, 'text-4xl font-bold');
});

test('duplicateNodeInTree deep-clones containers, inserts right after original, and appends Copy N suffix', () => {
  const nextId = makeIdFactory();
  const res = duplicateNodeInTree(INITIAL_NODES, 'hero-1', nextId);
  assert.equal(res.createdId, 'test_1');
  const clonedHero = res.nodes['test_1'];
  assert.ok(clonedHero);
  assert.equal(clonedHero.name, 'Hero Section Copy 1');
  assert.equal(clonedHero.children.length, 4);
  assert.deepEqual(res.nodes['root']?.children, ['hero-1', 'test_1']);
  // Children should also have distinct IDs and point to cloned parent
  for (const childId of clonedHero.children) {
    assert.equal(res.nodes[childId]?.parentId, 'test_1');
  }
});

test('moveNodeInTree reorders sibling within parent bounds', () => {
  const movedUp = moveNodeInTree(INITIAL_NODES, 'heading-1', -1);
  assert.deepEqual(movedUp['hero-1']?.children, [
    'heading-1',
    'badge-1',
    'text-1',
    'btn-1',
  ]);

  // Boundary no-op when already first
  const boundary = moveNodeInTree(movedUp, 'heading-1', -1);
  assert.equal(boundary, movedUp);
});

test('deleteNodeFromTree removes container and all descendants recursively', () => {
  const res = deleteNodeFromTree(INITIAL_NODES, 'hero-1');
  assert.equal(res.nextSelectedId, 'root');
  assert.deepEqual(res.nodes['root']?.children, []);
  assert.equal(res.nodes['hero-1'], undefined);
  assert.equal(res.nodes['badge-1'], undefined);
  assert.equal(res.nodes['heading-1'], undefined);
  assert.equal(res.nodes['text-1'], undefined);
  assert.equal(res.nodes['btn-1'], undefined);

  // Root cannot be deleted
  const rootAttempt = deleteNodeFromTree(INITIAL_NODES, 'root');
  assert.equal(rootAttempt.nodes, INITIAL_NODES);
});

test('generateReactJSX outputs valid React component markup for tree', () => {
  const jsx = generateReactJSX(INITIAL_NODES);
  assert.ok(jsx.includes('export default function GeneratedUI()'));
  assert.ok(jsx.includes('<h2 className="text-3xl font-bold text-slate-900 tracking-tight">Zbuduj interfejs React wizualnie</h2>'));
  assert.ok(jsx.includes('<button type="button" className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium text-sm shadow-sm">Rozpocznij projekt</button>'));
});

test('moveNodeRelativeToTarget reorders siblings before and after targets cleanly', () => {
  // Move btn-1 (index 3) before heading-1 (index 1)
  const movedBefore = moveNodeRelativeToTarget(
    INITIAL_NODES,
    'btn-1',
    'heading-1',
    'before'
  );
  assert.deepEqual(movedBefore['hero-1']?.children, [
    'badge-1',
    'btn-1',
    'heading-1',
    'text-1',
  ]);

  // Move badge-1 (index 0) after text-1 (index 2)
  const movedAfter = moveNodeRelativeToTarget(
    INITIAL_NODES,
    'badge-1',
    'text-1',
    'after'
  );
  assert.deepEqual(movedAfter['hero-1']?.children, [
    'heading-1',
    'text-1',
    'badge-1',
    'btn-1',
  ]);

  // No-op when dropping right before the next sibling
  const noOp = moveNodeRelativeToTarget(
    INITIAL_NODES,
    'badge-1',
    'heading-1',
    'before'
  );
  assert.equal(noOp, INITIAL_NODES);
});

test('moveNodeRelativeToTarget reparents nodes across containers and prevents cycles', () => {
  // Move btn-1 from hero-1 inside root
  const movedToRoot = moveNodeRelativeToTarget(
    INITIAL_NODES,
    'btn-1',
    'root',
    'inside'
  );
  assert.equal(movedToRoot['btn-1']?.parentId, 'root');
  assert.deepEqual(movedToRoot['hero-1']?.children, [
    'badge-1',
    'heading-1',
    'text-1',
  ]);
  assert.deepEqual(movedToRoot['root']?.children, ['hero-1', 'btn-1']);

  // Cycle prevention: hero-1 cannot be dropped into its own descendant or itself
  const selfDrop = moveNodeRelativeToTarget(
    INITIAL_NODES,
    'hero-1',
    'hero-1',
    'inside'
  );
  assert.equal(selfDrop, INITIAL_NODES);

  const nestedState = addNodeToTree(INITIAL_NODES, 'hero-1', 'Container', () => 'sub-box').nodes;
  const cycleDrop = moveNodeRelativeToTarget(
    nestedState,
    'hero-1',
    'sub-box',
    'inside'
  );
  assert.equal(cycleDrop, nestedState);

  // Root cannot be moved
  const rootMove = moveNodeRelativeToTarget(
    INITIAL_NODES,
    'root',
    'hero-1',
    'before'
  );
  assert.equal(rootMove, INITIAL_NODES);
});

test('filterComponentsByQuery matches Polish labels, diacritic-folded text, and React component types', () => {
  const sample = [
    { type: 'Container', label: 'Kontener' },
    { type: 'Heading', label: 'Nagłówek' },
    { type: 'Button', label: 'Przycisk' },
    { type: 'Badge', label: 'Odznaka' },
  ];

  assert.equal(filterComponentsByQuery(sample, '').length, 4);
  assert.equal(filterComponentsByQuery(sample, '   ').length, 4);

  // Polish label with diacritics
  assert.deepEqual(
    filterComponentsByQuery(sample, 'Nagłówek').map((x) => x.type),
    ['Heading']
  );

  // Diacritic-folded Polish query (including ł -> l)
  assert.deepEqual(
    filterComponentsByQuery(sample, 'naglowek').map((x) => x.type),
    ['Heading']
  );

  // React component type query
  assert.deepEqual(
    filterComponentsByQuery(sample, 'button').map((x) => x.type),
    ['Button']
  );

  // Non-matching query
  assert.deepEqual(filterComponentsByQuery(sample, 'xyz123'), []);
});

test('getTailwindSpacingValue and setTailwindSpacingValue manage margin and padding classes cleanly', () => {
  assert.equal(getTailwindSpacingValue('px-5 py-2.5 bg-blue-600', 'px'), '5');
  assert.equal(getTailwindSpacingValue('px-5 py-2.5 bg-blue-600', 'py'), '2.5');
  assert.equal(getTailwindSpacingValue('mx-auto mt-1', 'mx'), 'auto');
  assert.equal(getTailwindSpacingValue('p-8 bg-white', 'm'), '');

  // Setting px replaces existing px without clobbering py or bg
  assert.equal(
    setTailwindSpacingValue('px-5 py-2.5 bg-blue-600', 'px', '8'),
    'py-2.5 bg-blue-600 px-8'
  );

  // Setting all-sides p clears conflicting px/py/pt/etc.
  assert.equal(
    setTailwindSpacingValue('px-5 py-2.5 bg-blue-600', 'p', '4'),
    'bg-blue-600 p-4'
  );

  // Clearing a value removes only that prefix
  assert.equal(
    setTailwindSpacingValue('mx-auto mt-2 bg-white', 'mx', ''),
    'mt-2 bg-white'
  );
});

test('getParentNodeId resolves parent for child nodes and returns null for root', () => {
  assert.equal(getParentNodeId(INITIAL_NODES, 'btn-1'), 'hero-1');
  assert.equal(getParentNodeId(INITIAL_NODES, 'hero-1'), 'root');
  assert.equal(getParentNodeId(INITIAL_NODES, 'root'), null);
});

test('addNodeToTree supports Grid component and allows adding/reparenting children inside Grid', () => {
  const withGrid = addNodeToTree(INITIAL_NODES, 'root', 'Grid', () => 'grid-1');
  assert.equal(withGrid.createdId, 'grid-1');
  assert.equal(withGrid.nodes['grid-1']?.type, 'Grid');
  assert.ok(withGrid.nodes['grid-1']?.props.className?.includes('grid-cols-2'));

  // Adding a Button while Grid is selected inserts it inside Grid
  const withChild = addNodeToTree(withGrid.nodes, 'grid-1', 'Button', () => 'grid-btn');
  assert.equal(withChild.createdId, 'grid-btn');
  assert.equal(withChild.nodes['grid-btn']?.parentId, 'grid-1');
  assert.deepEqual(withChild.nodes['grid-1']?.children, ['grid-btn']);

  // Dropping an existing node inside Grid reparents it cleanly
  const movedIntoGrid = moveNodeRelativeToTarget(
    withChild.nodes,
    'badge-1',
    'grid-1',
    'inside'
  );
  assert.equal(movedIntoGrid['badge-1']?.parentId, 'grid-1');
  assert.deepEqual(movedIntoGrid['grid-1']?.children, ['grid-btn', 'badge-1']);

  // JSX export renders Grid as a <div> with its grid Tailwind classes and children
  const jsx = generateReactJSX(movedIntoGrid);
  assert.ok(jsx.includes('grid grid-cols-2 gap-4'));
  assert.ok(jsx.includes('>Kliknij mnie</button>'));
});

test('splitOuterLayoutClasses separates wrapper sizing and margin tokens cleanly', async () => {
  const { splitOuterLayoutClasses } = await import('./editorLogic.ts');

  const fullImg = splitOuterLayoutClasses(
    'w-full max-w-md mt-4 h-48 rounded-xl object-cover'
  );
  assert.equal(fullImg.outerClassName, 'w-full max-w-md mt-4');
  assert.equal(fullImg.innerClassName, 'h-48 rounded-xl object-cover w-full');

  const naturalImg = splitOuterLayoutClasses('h-40 rounded-xl border');
  assert.equal(naturalImg.outerClassName, 'w-fit max-w-full');
  assert.equal(naturalImg.innerClassName, 'h-40 rounded-xl border');
});

test('Typography and Effects Tailwind helpers read and update classes without clobbering unrelated tokens', async () => {
  const {
    BOX_SHADOW_CLASSES,
    BORDER_RADIUS_CLASSES,
    FONT_WEIGHT_CLASSES,
    TEXT_ALIGN_CLASSES,
    getTailwindGroupToken,
    getTailwindTextColor,
    setTailwindTextColor,
    toggleTailwindGroup,
  } = await import('./editorLogic.ts');

  const base = 'text-3xl font-bold text-slate-900 tracking-tight rounded-2xl shadow-sm';

  // Reading tokens
  assert.equal(getTailwindTextColor(base), 'text-slate-900');
  assert.equal(getTailwindGroupToken(base, FONT_WEIGHT_CLASSES), 'font-bold');
  assert.equal(getTailwindGroupToken(base, TEXT_ALIGN_CLASSES), '');
  assert.equal(getTailwindGroupToken(base, BORDER_RADIUS_CLASSES), 'rounded-2xl');
  assert.equal(getTailwindGroupToken(base, BOX_SHADOW_CLASSES), 'shadow-sm');

  // Updating text color preserves text-3xl and text-center
  const withCenter = toggleTailwindGroup(base, [...TEXT_ALIGN_CLASSES], 'text-center');
  assert.ok(withCenter.includes('text-center'));
  assert.ok(withCenter.includes('text-3xl'));

  const withBlueText = setTailwindTextColor(withCenter, 'text-blue-600');
  assert.ok(withBlueText.includes('text-blue-600'));
  assert.ok(!withBlueText.includes('text-slate-900'));
  assert.ok(withBlueText.includes('text-3xl'));
  assert.ok(withBlueText.includes('text-center'));

  // Toggling font weight, box-shadow, and border-radius
  const updatedWeight = toggleTailwindGroup(
    withBlueText,
    [...FONT_WEIGHT_CLASSES],
    'font-medium'
  );
  assert.ok(updatedWeight.includes('font-medium'));
  assert.ok(!updatedWeight.includes('font-bold'));

  const noShadow = toggleTailwindGroup(updatedWeight, [...BOX_SHADOW_CLASSES], '');
  assert.ok(!noShadow.includes('shadow-sm'));
  assert.ok(noShadow.includes('rounded-2xl'));

  const withXlRadius = toggleTailwindGroup(
    noShadow,
    [...BORDER_RADIUS_CLASSES],
    'rounded-xl'
  );
  assert.ok(withXlRadius.includes('rounded-xl'));
  assert.ok(!withXlRadius.includes('rounded-2xl'));
});

test('Flexbox Tailwind helpers manage flex-direction, justify-content, and align-items cleanly', async () => {
  const {
    ALIGN_ITEMS_CLASSES,
    FLEX_DIRECTION_CLASSES,
    JUSTIFY_CONTENT_CLASSES,
    getTailwindGroupToken,
    setTailwindFlexDirection,
    toggleTailwindGroup,
  } = await import('./editorLogic.ts');

  const gridContainer = 'p-8 bg-slate-50 grid grid-cols-2 gap-4';
  const asRow = setTailwindFlexDirection(gridContainer, 'flex-row');
  assert.ok(asRow.includes('flex'));
  assert.ok(asRow.includes('flex-row'));
  assert.ok(!asRow.includes('grid'));
  assert.ok(!asRow.includes('grid-cols-2'));
  assert.equal(getTailwindGroupToken(asRow, FLEX_DIRECTION_CLASSES), 'flex-row');

  const asColRev = setTailwindFlexDirection(asRow, 'flex-col-reverse');
  assert.ok(asColRev.includes('flex-col-reverse'));
  assert.ok(!asColRev.includes('flex-row'));

  const withJustify = toggleTailwindGroup(
    asColRev,
    [...JUSTIFY_CONTENT_CLASSES],
    'justify-between'
  );
  assert.equal(
    getTailwindGroupToken(withJustify, JUSTIFY_CONTENT_CLASSES),
    'justify-between'
  );

  const withAlign = toggleTailwindGroup(
    withJustify,
    [...ALIGN_ITEMS_CLASSES],
    'items-center'
  );
  assert.equal(
    getTailwindGroupToken(withAlign, ALIGN_ITEMS_CLASSES),
    'items-center'
  );
});

test('Theme CSS variable helpers normalize names and apply color/fontSize Tailwind utilities cleanly', async () => {
  const {
    normalizeCssVarName,
    setTailwindBgColor,
    setTailwindFontSize,
    setTailwindTextColor,
  } = await import('./editorLogic.ts');

  assert.equal(normalizeCssVarName('Accent Color'), '--accent-color');
  assert.equal(normalizeCssVarName('--color-primary'), '--color-primary');

  const base = 'text-3xl font-bold text-slate-900 bg-blue-600 px-5';

  // Applying CSS var text color replaces text-slate-900 without touching text-3xl
  const withVarText = setTailwindTextColor(base, 'text-[var(--color-primary)]');
  assert.ok(withVarText.includes('text-[var(--color-primary)]'));
  assert.ok(!withVarText.includes('text-slate-900'));
  assert.ok(withVarText.includes('text-3xl'));

  // Applying CSS var background replaces bg-blue-600
  const withVarBg = setTailwindBgColor(withVarText, 'bg-[var(--color-primary)]');
  assert.ok(withVarBg.includes('bg-[var(--color-primary)]'));
  assert.ok(!withVarBg.includes('bg-blue-600'));

  // Applying CSS var font size replaces text-3xl without touching text-[var(--color-primary)]
  const withVarSize = setTailwindFontSize(
    withVarBg,
    'text-[length:var(--font-size-title)]'
  );
  assert.ok(withVarSize.includes('text-[length:var(--font-size-title)]'));
  assert.ok(!withVarSize.includes('text-3xl'));
  assert.ok(withVarSize.includes('text-[var(--color-primary)]'));
});

test('insertPageTemplateIntoTree instantiates multi-level page templates into canvas tree', async () => {
  const { PAGE_TEMPLATES } = await import('../constants/editorDefaults.ts');
  const { insertPageTemplateIntoTree } = await import('./editorLogic.ts');

  const pricing = PAGE_TEMPLATES.find((t) => t.id === 'pricing-table');
  assert.ok(pricing);

  let counter = 1;
  const result = insertPageTemplateIntoTree(
    INITIAL_NODES,
    'root',
    pricing.root,
    () => `tpl_${counter++}`
  );

  assert.ok(result.createdId);
  const section = result.nodes[result.createdId];
  assert.equal(section?.type, 'Container');
  assert.equal(section?.parentId, 'root');
  assert.ok(result.nodes.root.children.includes(result.createdId));
  assert.equal(section.children.length, 2);
  const pricingGridId = section.children[1];
  assert.equal(result.nodes[pricingGridId]?.type, 'Grid');
  assert.equal(result.nodes[pricingGridId]?.children.length, 3);
});

test('buildThemeCssRules emits :root CSS variables and escaped Tailwind arbitrary utility rules', async () => {
  const { buildThemeCssRules } = await import('./editorLogic.ts');
  const css = buildThemeCssRules([
    {
      id: '1',
      name: '--color-primary',
      label: 'Primary',
      value: '#2563eb',
      category: 'color',
    },
    {
      id: '2',
      name: '--font-size-title',
      label: 'Title',
      value: '2.5rem',
      category: 'fontSize',
    },
  ]);

  assert.ok(css.includes('--color-primary: #2563eb;'));
  assert.ok(css.includes('.bg-\\[var\\(--color-primary\\)\\] { background-color: var(--color-primary); }'));
  assert.ok(css.includes('.text-\\[var\\(--color-primary\\)\\] { color: var(--color-primary); }'));
  assert.ok(css.includes('--font-size-title: 2.5rem;'));
  assert.ok(css.includes('.text-\\[length\\:var\\(--font-size-title\\)\\] { font-size: var(--font-size-title); }'));
});

test('getNodeBreadcrumbPath returns ordered hierarchy from root to selected node', async () => {
  const { getNodeBreadcrumbPath } = await import('./editorLogic.ts');

  const btnPath = getNodeBreadcrumbPath(INITIAL_NODES, 'btn-1');
  assert.deepEqual(
    btnPath.map((n) => n.id),
    ['root', 'hero-1', 'btn-1']
  );

  const rootPath = getNodeBreadcrumbPath(INITIAL_NODES, 'root');
  assert.deepEqual(
    rootPath.map((n) => n.id),
    ['root']
  );

  // Unknown id safely falls back to root
  const fallbackPath = getNodeBreadcrumbPath(INITIAL_NODES, 'missing-id');
  assert.deepEqual(
    fallbackPath.map((n) => n.id),
    ['root']
  );
});

test('generateNodeJSXSnippet renders scoped JSX for selected subtree', async () => {
  const { generateNodeJSXSnippet } = await import('./editorLogic.ts');

  const btnSnippet = generateNodeJSXSnippet(INITIAL_NODES, 'btn-1');
  assert.equal(
    btnSnippet,
    '<button type="button" className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium text-sm shadow-sm">Rozpocznij projekt</button>'
  );

  const heroSnippet = generateNodeJSXSnippet(INITIAL_NODES, 'hero-1');
  assert.ok(heroSnippet.startsWith('<div className="p-8 bg-slate-50'));
  assert.ok(heroSnippet.includes('  <span '));
  assert.ok(heroSnippet.endsWith('</div>'));
  assert.equal(generateNodeJSXSnippet(INITIAL_NODES, 'non-existent'), '');
});

test('removeTailwindTokenAt strips only the targeted token index', async () => {
  const { removeTailwindTokenAt } = await import('./editorLogic.ts');
  assert.equal(
    removeTailwindTokenAt('p-8 bg-slate-50 rounded-2xl', 1),
    'p-8 rounded-2xl'
  );
  assert.equal(removeTailwindTokenAt('p-8', 5), 'p-8');
});

test('parseNodesJson validates structure and catches malformed or dangling trees', async () => {
  const { parseNodesJson } = await import('./editorLogic.ts');

  const validRes = parseNodesJson(JSON.stringify(INITIAL_NODES));
  assert.equal(validRes.ok, true);
  if (validRes.ok) {
    assert.equal(validRes.nodes.root.id, 'root');
  }

  const invalidSyntax = parseNodesJson('{bad json');
  assert.equal(invalidSyntax.ok, false);

  const missingRoot = parseNodesJson(JSON.stringify({ other: INITIAL_NODES['btn-1'] }));
  assert.equal(missingRoot.ok, false);

  const danglingChild = parseNodesJson(
    JSON.stringify({
      root: { ...INITIAL_NODES.root, children: ['does-not-exist'] },
    })
  );
  assert.equal(danglingChild.ok, false);
});

test('insertIconNodeAtTarget and addIconNodeToTree insert Icon nodes and export Lucide JSX', async () => {
  const {
    addIconNodeToTree,
    generateNodeJSXSnippet,
    insertIconNodeAtTarget,
    parseNodesJson,
    splitIconClasses,
  } = await import('./editorLogic.ts');

  // Drop before btn-1 inside hero-1
  const dropped = insertIconNodeAtTarget(
    INITIAL_NODES,
    'Rocket',
    'btn-1',
    'before',
    () => 'icon-1'
  );
  assert.equal(dropped.createdId, 'icon-1');
  assert.equal(dropped.nodes['icon-1']?.type, 'Icon');
  assert.equal(dropped.nodes['icon-1']?.props.iconName, 'Rocket');
  assert.equal(dropped.nodes['icon-1']?.parentId, 'hero-1');
  assert.deepEqual(dropped.nodes['hero-1']?.children, [
    'badge-1',
    'heading-1',
    'text-1',
    'icon-1',
    'btn-1',
  ]);

  // Click-to-add adds into selected parent container
  const clicked = addIconNodeToTree(
    dropped.nodes,
    'hero-1',
    'Sparkles',
    () => 'icon-2'
  );
  assert.equal(clicked.createdId, 'icon-2');
  assert.equal(clicked.nodes['icon-2']?.props.iconName, 'Sparkles');

  // JSX export includes lucide-react import and <Rocket ... />
  const fullJsx = generateReactJSX(clicked.nodes);
  assert.ok(fullJsx.includes("import { Rocket, Sparkles } from 'lucide-react';"));
  assert.ok(fullJsx.includes('<Rocket className="w-6 h-6 text-slate-700" />'));
  assert.equal(
    generateNodeJSXSnippet(clicked.nodes, 'icon-1'),
    '<Rocket className="w-6 h-6 text-slate-700" />'
  );

  // parseNodesJson accepts Icon nodes
  const parsed = parseNodesJson(JSON.stringify(clicked.nodes));
  assert.equal(parsed.ok, true);

  // splitIconClasses separates svg dimensions from wrapper styles
  const split = splitIconClasses('w-8 h-8 p-2 bg-blue-50 text-blue-600 rounded-xl');
  assert.equal(split.iconClassName, 'w-8 h-8');
  assert.equal(
    split.wrapperClassName,
    'inline-flex items-center justify-center w-fit p-2 bg-blue-50 text-blue-600 rounded-xl'
  );
});

test('stepZoom and getZoomScaleClass step within bounds and map to Tailwind transform scale classes', async () => {
  const { DEFAULT_ZOOM, getZoomScaleClass, stepZoom } = await import(
    './editorLogic.ts'
  );

  assert.equal(DEFAULT_ZOOM, 1);
  assert.equal(stepZoom(1, 'in'), 1.1);
  assert.equal(stepZoom(1, 'out'), 0.9);
  assert.equal(stepZoom(1.5, 'in'), 1.5);
  assert.equal(stepZoom(0.5, 'out'), 0.4);
  assert.equal(stepZoom(0.25, 'out'), 0.25);
  assert.equal(stepZoom(0.57, 'in'), 0.6);
  assert.equal(stepZoom(0.57, 'out'), 0.5);

  assert.equal(getZoomScaleClass(1), '[transform:scale(1)]');
  assert.equal(getZoomScaleClass(1.2), '[transform:scale(1.2)]');
  assert.equal(getZoomScaleClass(0.7), '[transform:scale(0.7)]');
});

test('applyNodeVariantInTree switches component variants while preserving unrelated layout tokens', async () => {
  const { applyNodeVariantInTree, getComponentVariants } = await import(
    './editorLogic.ts'
  );

  assert.ok(getComponentVariants('Button').length >= 4);
  assert.deepEqual(getComponentVariants('Heading'), []);

  // Switch btn-1 from primary to secondary
  const secondaryNodes = applyNodeVariantInTree(
    INITIAL_NODES,
    'btn-1',
    'secondary'
  );
  const secBtn = secondaryNodes['btn-1'];
  assert.equal(secBtn?.variant, 'secondary');
  assert.ok(secBtn?.props.className?.includes('bg-slate-100'));
  assert.ok(secBtn?.props.className?.includes('text-slate-900'));
  assert.ok(!secBtn?.props.className?.includes('bg-blue-600'));
  assert.ok(!secBtn?.props.className?.includes('text-white'));
  // Preserves padding, radius, and font size
  assert.ok(secBtn?.props.className?.includes('px-5'));
  assert.ok(secBtn?.props.className?.includes('py-2.5'));
  assert.ok(secBtn?.props.className?.includes('rounded-lg'));
  assert.ok(secBtn?.props.className?.includes('text-sm'));

  // Switch badge-1 from info to warning
  const warningNodes = applyNodeVariantInTree(
    secondaryNodes,
    'badge-1',
    'warning'
  );
  assert.equal(warningNodes['badge-1']?.variant, 'warning');
  assert.ok(warningNodes['badge-1']?.props.className?.includes('bg-amber-100'));
  assert.ok(!warningNodes['badge-1']?.props.className?.includes('bg-blue-100'));
});

test('generateReactJSX includes SEO title, meta description, and canonical URL when configured', async () => {
  const { generateReactJSX, parseNodesJson, serializeNodesToJson } = await import(
    './editorLogic.ts'
  );

  const jsxWithSeo = generateReactJSX(INITIAL_NODES, {
    title: 'Landing Page',
    description: 'Nowoczesny interfejs w React',
    canonicalUrl: 'https://example.com/landing',
  });

  assert.ok(jsxWithSeo.includes('<>'));
  assert.ok(jsxWithSeo.includes('<title>Landing Page</title>'));
  assert.ok(
    jsxWithSeo.includes(
      '<meta name="description" content="Nowoczesny interfejs w React" />'
    )
  );
  assert.ok(
    jsxWithSeo.includes(
      '<link rel="canonical" href="https://example.com/landing" />'
    )
  );
  assert.ok(jsxWithSeo.includes('</>'));

  const json = serializeNodesToJson(INITIAL_NODES);
  const roundTrip = parseNodesJson(json);
  assert.equal(roundTrip.ok, true);
  if (roundTrip.ok) {
    assert.equal(roundTrip.nodes['btn-1']?.content, 'Rozpocznij projekt');
  }
});

test('Alignment quick-action helpers pin and center elements accurately across flex-col, flex-row, and grid parents', async () => {
  const {
    centerNodeInParent,
    clearNodeAlignment,
    detectParentLayoutKind,
    getNodeAlignmentState,
    setNodeHorizontalAlignment,
    setNodeVerticalAlignment,
    splitOuterLayoutClasses,
  } = await import('./editorLogic.ts');

  const flexColParent = 'p-8 bg-slate-50 flex flex-col items-start gap-4';
  const flexRowParent = 'p-4 flex flex-row items-center gap-3';
  const gridParent = 'grid grid-cols-2 gap-4';

  assert.equal(detectParentLayoutKind(flexColParent), 'flex-col');
  assert.equal(detectParentLayoutKind(flexRowParent), 'flex-row');
  assert.equal(detectParentLayoutKind(gridParent), 'grid');

  // flex-col: horizontal uses self-*, vertical uses mt-auto/my-auto/mb-auto
  const pinnedRightCol = setNodeHorizontalAlignment('px-4 py-2', flexColParent, 'right');
  assert.ok(pinnedRightCol.includes('self-end'));
  const pinnedBottomCol = setNodeVerticalAlignment(pinnedRightCol, flexColParent, 'bottom');
  assert.ok(pinnedBottomCol.includes('self-end'));
  assert.ok(pinnedBottomCol.includes('mt-auto'));
  assert.deepEqual(getNodeAlignmentState(pinnedBottomCol, flexColParent), {
    layoutKind: 'flex-col',
    horizontal: 'right',
    vertical: 'bottom',
  });

  // flex-row: horizontal uses ml-auto/mx-auto/mr-auto without wiping vertical self-*
  const pinnedTopRow = setNodeVerticalAlignment('px-4 py-2', flexRowParent, 'top');
  assert.ok(pinnedTopRow.includes('self-start'));
  const pinnedRightTopRow = setNodeHorizontalAlignment(pinnedTopRow, flexRowParent, 'right');
  assert.ok(pinnedRightTopRow.includes('self-start'));
  assert.ok(pinnedRightTopRow.includes('ml-auto'));
  assert.deepEqual(getNodeAlignmentState(pinnedRightTopRow, flexRowParent), {
    layoutKind: 'flex-row',
    horizontal: 'right',
    vertical: 'top',
  });

  // grid: horizontal uses justify-self-*, vertical uses self-*
  const centeredGrid = centerNodeInParent('p-2 bg-white', gridParent);
  assert.ok(centeredGrid.includes('justify-self-center'));
  assert.ok(centeredGrid.includes('self-center'));
  assert.deepEqual(getNodeAlignmentState(centeredGrid, gridParent), {
    layoutKind: 'grid',
    horizontal: 'center',
    vertical: 'middle',
  });

  // Input/Image outer wrapper preserves alignment classes cleanly
  const split = splitOuterLayoutClasses(centeredGrid);
  assert.ok(split.outerClassName.includes('justify-self-center'));
  assert.ok(split.outerClassName.includes('self-center'));

  // clearNodeAlignment removes all alignment tokens cleanly
  assert.equal(clearNodeAlignment(centeredGrid), 'p-2 bg-white');
});

test('Animation class groups toggle and read transition, duration, easing, hover transform, and keyframe classes', async () => {
  const {
    HOVER_TRANSFORM_CLASSES,
    KEYFRAME_ANIMATION_CLASSES,
    TRANSITION_DURATION_CLASSES,
    TRANSITION_EASING_CLASSES,
    TRANSITION_PROPERTY_CLASSES,
    getTailwindGroupToken,
  } = await import('./editorLogic.ts');

  let cls = 'px-5 py-2.5 bg-blue-600 text-white rounded-lg transition-colors';
  assert.equal(
    getTailwindGroupToken(cls, TRANSITION_PROPERTY_CLASSES),
    'transition-colors'
  );

  cls = toggleTailwindGroup(cls, [...TRANSITION_PROPERTY_CLASSES], 'transition-all');
  cls = toggleTailwindGroup(cls, [...TRANSITION_DURATION_CLASSES], 'duration-300');
  cls = toggleTailwindGroup(cls, [...TRANSITION_EASING_CLASSES], 'ease-in-out');
  cls = toggleTailwindGroup(cls, [...HOVER_TRANSFORM_CLASSES], 'hover:scale-105');
  cls = toggleTailwindGroup(cls, [...KEYFRAME_ANIMATION_CLASSES], 'animate-pulse');

  assert.ok(cls.includes('transition-all'));
  assert.ok(!cls.includes('transition-colors'));
  assert.ok(cls.includes('duration-300'));
  assert.ok(cls.includes('ease-in-out'));
  assert.ok(cls.includes('hover:scale-105'));
  assert.ok(cls.includes('animate-pulse'));

  assert.equal(getTailwindGroupToken(cls, TRANSITION_DURATION_CLASSES), 'duration-300');
  assert.equal(getTailwindGroupToken(cls, TRANSITION_EASING_CLASSES), 'ease-in-out');
  assert.equal(getTailwindGroupToken(cls, HOVER_TRANSFORM_CLASSES), 'hover:scale-105');
  assert.equal(getTailwindGroupToken(cls, KEYFRAME_ANIMATION_CLASSES), 'animate-pulse');
});

test('Component History utilities capture added/deleted custom subtrees and reinsert them accurately', async () => {
  const {
    addCardPresetToTree,
    applyNodeVariantInTree,
    createComponentHistoryEntry,
    deleteNodeFromTree,
    filterComponentHistory,
    prependComponentHistory,
    refreshAddedComponentHistoryEntry,
    reinsertComponentFromHistory,
    updateNodeInTree,
  } = await import('./editorLogic.ts');

  // Add a custom card preset and customize its button
  let seq = 1;
  const added = addCardPresetToTree(INITIAL_NODES, 'root', () => `card_${seq++}`);
  assert.ok(added.createdId);
  const addedEntry = createComponentHistoryEntry(
    added.nodes,
    added.createdId,
    'added',
    () => 'hist_1',
    1000
  );
  assert.ok(addedEntry);
  assert.equal(addedEntry.eventType, 'added');
  assert.equal(addedEntry.nodeCount, 5); // Card + 4 children

  // Customize card name + variant and refresh its added history entry
  let modifiedNodes = updateNodeInTree(added.nodes, added.createdId, 'name', 'Custom Promo Card');
  modifiedNodes = applyNodeVariantInTree(modifiedNodes, added.createdId, 'dark');
  let historyList = prependComponentHistory([], addedEntry);
  historyList = refreshAddedComponentHistoryEntry(
    historyList,
    modifiedNodes,
    added.createdId,
    2000
  );
  assert.equal(historyList[0]?.label, 'Custom Promo Card');
  assert.equal(historyList[0]?.variant, 'dark');
  assert.ok(historyList[0]?.snapshot.props.className?.includes('bg-slate-900'));

  // Capture deleted custom subtree (e.g. btn-1 customized)
  const customBtnNodes = updateNodeInTree(modifiedNodes, 'btn-1', 'content', 'Start Free');
  const deletedEntry = createComponentHistoryEntry(
    customBtnNodes,
    'btn-1',
    'deleted',
    () => 'hist_2',
    3000
  );
  assert.ok(deletedEntry);
  historyList = prependComponentHistory(historyList, deletedEntry);
  const afterDelete = deleteNodeFromTree(customBtnNodes, 'btn-1');
  assert.equal(afterDelete.nodes['btn-1'], undefined);

  // Filter added vs deleted
  assert.equal(filterComponentHistory(historyList, 'all').length, 2);
  assert.equal(filterComponentHistory(historyList, 'added').length, 1);
  assert.equal(filterComponentHistory(historyList, 'deleted').length, 1);

  // Reinsert deleted custom button back into canvas
  const reinserted = reinsertComponentFromHistory(
    afterDelete.nodes,
    'hero-1',
    deletedEntry,
    () => `re_${seq++}`
  );
  assert.ok(reinserted.createdId);
  const restoredBtn = reinserted.nodes[reinserted.createdId];
  assert.equal(restoredBtn?.type, 'Button');
  assert.equal(restoredBtn?.content, 'Start Free');
  assert.equal(restoredBtn?.variant, 'primary');
  assert.equal(restoredBtn?.parentId, 'hero-1');
});

test('PDF export helpers sanitize filenames, compute A4 geometry, and produce valid PDF blob bytes', async () => {
  const {
    buildPdfFileName,
    computePdfPageGeometry,
    createPdfBlobFromImageDataUrl,
  } = await import('./pdfExport.ts');

  assert.equal(buildPdfFileName(''), 'react-ui-studio-canvas.pdf');
  assert.equal(
    buildPdfFileName('Ładna Strona | Landing Page 2026!'),
    'ladna-strona-landing-page-2026.pdf'
  );

  // Wide canvas -> landscape A4
  const wide = computePdfPageGeometry(1200, 600);
  assert.equal(wide.orientation, 'landscape');
  assert.equal(wide.pageWidthMm, 297);
  assert.equal(wide.pageHeightMm, 210);
  assert.ok(wide.drawWidthMm <= 277.01);
  assert.ok(Math.abs(wide.drawWidthMm / wide.drawHeightMm - 2) < 0.01);

  // Tall canvas -> portrait A4
  const tall = computePdfPageGeometry(500, 1000);
  assert.equal(tall.orientation, 'portrait');
  assert.equal(tall.pageWidthMm, 210);
  assert.equal(tall.pageHeightMm, 297);
  assert.ok(tall.drawHeightMm <= 277.01);
  assert.ok(Math.abs(tall.drawWidthMm / tall.drawHeightMm - 0.5) < 0.01);

  // 1x1 transparent PNG data URI -> valid %PDF- binary blob
  const tinyPngDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  const pdfBlob = createPdfBlobFromImageDataUrl(tinyPngDataUrl, 800, 600);
  assert.ok(pdfBlob.size > 100);
  const headerText = await pdfBlob.slice(0, 5).text();
  assert.equal(headerText, '%PDF-');
});

test('Multi-Selection and Bulk Styling helpers manage selection sets, bulk class updates, shared token reading, and bulk deletion', async () => {
  const {
    TEXT_ALIGN_CLASSES,
    appendBulkCustomClassesToNodes,
    applyBulkClassUpdaterToNodes,
    deleteNodesFromTree,
    getSharedGroupTokenAcrossNodes,
    getSharedSpacingValueAcrossNodes,
    getSharedTextColorAcrossNodes,
    setTailwindSpacingValue,
    setTailwindTextColor,
    toggleMultiSelection,
  } = await import('./editorLogic.ts');

  // Toggle selection behavior
  let selected = toggleMultiSelection(['root'], 'heading-1', false, INITIAL_NODES);
  assert.deepEqual(selected, ['heading-1']);
  selected = toggleMultiSelection(selected, 'text-1', true, INITIAL_NODES);
  assert.deepEqual(selected, ['heading-1', 'text-1']);
  // Deselecting one leaves the remaining node
  selected = toggleMultiSelection(selected, 'heading-1', true, INITIAL_NODES);
  assert.deepEqual(selected, ['text-1']);
  // Additive re-add back to two
  selected = toggleMultiSelection(selected, 'heading-1', true, INITIAL_NODES);
  assert.deepEqual(selected, ['text-1', 'heading-1']);
  // Selecting root resets back to ['root']
  assert.deepEqual(
    toggleMultiSelection(selected, 'root', true, INITIAL_NODES),
    ['root']
  );

  // Bulk text color + bulk spacing update across multiple nodes
  let bulkUpdated = applyBulkClassUpdaterToNodes(
    INITIAL_NODES,
    ['heading-1', 'text-1'],
    (cls) => setTailwindTextColor(cls, 'text-blue-600')
  );
  bulkUpdated = applyBulkClassUpdaterToNodes(
    bulkUpdated,
    ['heading-1', 'text-1'],
    (cls) => setTailwindSpacingValue(cls, 'p', '4')
  );

  assert.ok(bulkUpdated['heading-1']?.props.className?.includes('text-blue-600'));
  assert.ok(bulkUpdated['heading-1']?.props.className?.includes('p-4'));
  assert.ok(bulkUpdated['text-1']?.props.className?.includes('text-blue-600'));
  assert.ok(bulkUpdated['text-1']?.props.className?.includes('p-4'));
  // Original node sizes preserved cleanly
  assert.ok(bulkUpdated['heading-1']?.props.className?.includes('text-3xl'));
  assert.ok(bulkUpdated['text-1']?.props.className?.includes('text-base'));

  // Shared token readers report common values and '' when divergent
  assert.equal(
    getSharedTextColorAcrossNodes(bulkUpdated, ['heading-1', 'text-1']),
    'text-blue-600'
  );
  assert.equal(
    getSharedSpacingValueAcrossNodes(bulkUpdated, ['heading-1', 'text-1'], 'p'),
    '4'
  );
  assert.equal(
    getSharedGroupTokenAcrossNodes(bulkUpdated, ['heading-1', 'btn-1'], TEXT_ALIGN_CLASSES),
    ''
  );

  // Append arbitrary bulk classes without duplicating existing tokens
  const withBulkExtra = appendBulkCustomClassesToNodes(
    bulkUpdated,
    ['heading-1', 'text-1'],
    'tracking-wide p-4 shadow-sm'
  );
  assert.ok(withBulkExtra['heading-1']?.props.className?.includes('tracking-wide'));
  assert.ok(withBulkExtra['text-1']?.props.className?.includes('shadow-sm'));
  assert.equal(
    withBulkExtra['heading-1']?.props.className
      ?.split(/\s+/)
      .filter((t) => t === 'p-4').length,
    1
  );

  // Bulk delete removes selected non-root nodes cleanly
  const afterBulkDelete = deleteNodesFromTree(withBulkExtra, ['heading-1', 'text-1']);
  assert.equal(afterBulkDelete.nextSelectedId, 'root');
  assert.equal(afterBulkDelete.nodes['heading-1'], undefined);
  assert.equal(afterBulkDelete.nodes['text-1'], undefined);
  assert.ok(afterBulkDelete.nodes['badge-1']);
  assert.ok(afterBulkDelete.nodes['btn-1']);
});

test('recordRecentComponentSearch deduplicates by type, ignores blank queries, and caps at 5 newest items', async () => {
  const { recordRecentComponentSearch } = await import('./editorLogic.ts');

  let list = recordRecentComponentSearch([], {
    type: 'Grid',
    label: 'Grid',
    query: '   ',
  });
  assert.equal(list.length, 0);

  const items = [
    { type: 'Container' as const, label: 'Kontener', query: 'Kontener' },
    { type: 'Grid' as const, label: 'Grid', query: 'Grid' },
    { type: 'Heading' as const, label: 'Nagłówek', query: 'Nagłówek' },
    { type: 'Text' as const, label: 'Tekst', query: 'Tekst' },
    { type: 'Button' as const, label: 'Przycisk', query: 'Przycisk' },
    { type: 'Badge' as const, label: 'Odznaka', query: 'Odznaka' },
  ];

  items.forEach((item, idx) => {
    list = recordRecentComponentSearch(list, item, 5, 1000 + idx);
  });

  // Only last 5 remain, newest first
  assert.equal(list.length, 5);
  assert.deepEqual(
    list.map((i) => i.type),
    ['Badge', 'Button', 'Text', 'Heading', 'Grid']
  );

  // Searching an already-present type moves it to the top with updated query
  list = recordRecentComponentSearch(
    list,
    { type: 'Grid', label: 'Grid', query: 'siatka' },
    5,
    2000
  );
  assert.equal(list.length, 5);
  assert.equal(list[0]?.type, 'Grid');
  assert.equal(list[0]?.query, 'siatka');
});

test('generateHtmlExport, generateStaticSvgExport, and buildExportFileName emit valid HTML and SVG exports', async () => {
  const {
    buildExportFileName,
    generateHtmlExport,
    generateStaticSvgExport,
  } = await import('./exportFormats.ts');
  const { DEFAULT_THEME_VARS } = await import('../constants/editorDefaults.ts');

  assert.equal(
    buildExportFileName('Moja Aplikacja', 'html'),
    'moja-aplikacja.html'
  );
  assert.equal(buildExportFileName('', 'svg'), 'react-ui-studio-design.svg');

  const seo = {
    title: 'Landing M3',
    description: 'Nowoczesny szablon UI',
    canonicalUrl: 'https://example.com/landing',
  };

  const html = generateHtmlExport(INITIAL_NODES, DEFAULT_THEME_VARS, seo);
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('<title>Landing M3</title>'));
  assert.ok(html.includes('<meta name="description" content="Nowoczesny szablon UI" />'));
  assert.ok(html.includes('<link rel="canonical" href="https://example.com/landing" />'));
  assert.ok(html.includes('--color-primary: #2563eb;'));
  assert.ok(html.includes('Zbuduj interfejs React wizualnie'));

  const svg = generateStaticSvgExport(INITIAL_NODES, DEFAULT_THEME_VARS, seo);
  assert.ok(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(svg.includes('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.includes('<title>Landing M3</title>'));
  assert.ok(svg.includes('<rect '));
  assert.ok(svg.includes('<text '));
  assert.ok(svg.includes('Rozpocznij projekt'));
});

test('THEME_PRESETS includes Material Design 3 and matches presets deterministically', async () => {
  const { THEME_PRESETS } = await import('../constants/editorDefaults.ts');
  const { detectMatchingThemePresetId } = await import('./editorLogic.ts');

  const m3 = THEME_PRESETS.find((p) => p.id === 'material-design-3');
  assert.ok(m3, 'Expected material-design-3 preset');
  assert.equal(m3.name, 'Material Design 3');
  assert.equal(
    m3.variables.find((v) => v.name === '--color-primary')?.value,
    '#6750A4'
  );
  assert.equal(
    m3.variables.find((v) => v.name === '--color-surface')?.value,
    '#FEF7FF'
  );

  assert.equal(
    detectMatchingThemePresetId(m3.variables, THEME_PRESETS),
    'material-design-3'
  );
  const tweaked = m3.variables.map((v, i) =>
    i === 0 ? { ...v, value: '#000000' } : v
  );
  assert.equal(detectMatchingThemePresetId(tweaked, THEME_PRESETS), null);
});

test('parseImportedTheme parses CSS :root, flat JSON, ThemeVariable array, and Material Theme Builder schemes', async () => {
  const {
    parseImportedTheme,
    serializeThemeVariablesToJson,
  } = await import('./editorLogic.ts');

  // 1. CSS :root block
  const cssRes = parseImportedTheme(
    `:root { --color-primary: #6750A4; --color-surface: #FEF7FF; --font-size-title: 2rem; }`,
    () => 'var_id'
  );
  assert.equal(cssRes.ok, true);
  if (cssRes.ok) {
    assert.equal(cssRes.variables.length, 3);
    assert.equal(cssRes.variables[0]?.category, 'color');
    assert.equal(cssRes.variables[2]?.category, 'fontSize');
  }

  // 2. Round-trip ThemeVariable[] JSON
  if (cssRes.ok) {
    const serialized = serializeThemeVariablesToJson(cssRes.variables);
    const jsonArrRes = parseImportedTheme(serialized, () => 'arr_id');
    assert.equal(jsonArrRes.ok, true);
    if (jsonArrRes.ok) {
      assert.equal(jsonArrRes.variables.length, 3);
      assert.equal(jsonArrRes.variables[0]?.name, '--color-primary');
    }
  }

  // 3. Material Theme Builder JSON `{ schemes: { light: { primary, onPrimary, surface } } }`
  const m3Json = JSON.stringify({
    schemes: {
      light: {
        primary: '#6750A4',
        onPrimary: '#FFFFFF',
        surface: '#FEF7FF',
      },
    },
  });
  const m3Res = parseImportedTheme(m3Json, () => 'm3_id');
  assert.equal(m3Res.ok, true);
  if (m3Res.ok) {
    assert.ok(
      m3Res.variables.some(
        (v) => v.name === '--color-on-primary' && v.value === '#FFFFFF'
      )
    );
  }

  // 4. Invalid inputs return descriptive errors
  const badJson = parseImportedTheme('{ invalid json');
  assert.equal(badJson.ok, false);
  const empty = parseImportedTheme('   ');
  assert.equal(empty.ok, false);
});

test('KEYBOARD_SHORTCUTS and filterKeyboardShortcuts expose Delete, Duplicate, and Parent selection', async () => {
  const { KEYBOARD_SHORTCUTS } = await import('../constants/editorDefaults.ts');
  const { filterKeyboardShortcuts } = await import('./editorLogic.ts');

  const actions = KEYBOARD_SHORTCUTS.map((s) => s.action);
  assert.ok(actions.includes('Delete'));
  assert.ok(actions.includes('Duplicate'));
  assert.ok(actions.includes('Parent selection'));
  assert.ok(KEYBOARD_SHORTCUTS.every((s) => s.keys.length > 0));

  assert.equal(filterKeyboardShortcuts(KEYBOARD_SHORTCUTS, '').length, KEYBOARD_SHORTCUTS.length);
  assert.deepEqual(
    filterKeyboardShortcuts(KEYBOARD_SHORTCUTS, 'Duplicate').map((s) => s.id),
    ['duplicate-node']
  );
  assert.deepEqual(
    filterKeyboardShortcuts(KEYBOARD_SHORTCUTS, 'nadrzędnego').map((s) => s.id),
    ['parent-selection']
  );
  assert.deepEqual(
    filterKeyboardShortcuts(KEYBOARD_SHORTCUTS, 'Escape').map((s) => s.id),
    ['parent-selection']
  );
});

test('THEME_PRESETS includes Modern Minimal, Playful Vibrant, Dark High-Contrast, and Material Design 3', async () => {
  const { THEME_PRESETS } = await import('../constants/editorDefaults.ts');
  const { detectMatchingThemePresetId } = await import('./editorLogic.ts');

  const names = THEME_PRESETS.map((p) => p.name);
  assert.ok(names.includes('Material Design 3'));
  assert.ok(names.includes('Modern Minimal'));
  assert.ok(names.includes('Playful Vibrant'));
  assert.ok(names.includes('Dark High-Contrast'));

  for (const preset of THEME_PRESETS) {
    assert.equal(
      detectMatchingThemePresetId(preset.variables, THEME_PRESETS),
      preset.id
    );
  }
});

test('Saved Components helpers snapshot subtrees with styles/children and insert at any drop position', async () => {
  const {
    createSavedComponentEntry,
    insertBlueprintAtTarget,
    insertSavedComponentIntoTree,
  } = await import('./editorLogic.ts');

  const entry = createSavedComponentEntry(
    INITIAL_NODES,
    'hero-1',
    'Custom Hero Snippet',
    () => 'saved_1',
    5000
  );
  assert.ok(entry);
  assert.equal(entry.name, 'Custom Hero Snippet');
  assert.equal(entry.nodeCount, 5);
  assert.equal(entry.snapshot.children?.length, 4);

  let seq = 1;
  const droppedBefore = insertBlueprintAtTarget(
    INITIAL_NODES,
    entry.snapshot,
    'hero-1',
    'before',
    () => `snip_${seq++}`
  );
  assert.equal(droppedBefore.createdId, 'snip_1');
  assert.deepEqual(droppedBefore.nodes['root']?.children, ['snip_1', 'hero-1']);
  assert.equal(droppedBefore.nodes['snip_1']?.name, 'Custom Hero Snippet');
  assert.equal(droppedBefore.nodes['snip_1']?.children.length, 4);

  const clickedInsert = insertSavedComponentIntoTree(
    droppedBefore.nodes,
    'root',
    entry,
    () => `click_${seq++}`
  );
  assert.ok(clickedInsert.createdId);
  assert.equal(clickedInsert.nodes['root']?.children.length, 3);
});

test('Descriptive auto-naming derives Info Header for icon + text containers and Smart Layout replaces layout tokens', async () => {
  const {
    addIconNodeToTree,
    applySmartLayoutClasses,
    generateDescriptiveNodeName,
  } = await import('./editorLogic.ts');

  let seq = 1;
  const withBox = addNodeToTree(INITIAL_NODES, 'root', 'Container', () => `box_${seq++}`);
  assert.ok(withBox.createdId);
  const boxId = withBox.createdId;
  assert.equal(withBox.nodes[boxId]?.name, 'Kontener');

  const withIcon = addIconNodeToTree(withBox.nodes, boxId, 'Info', () => `ico_${seq++}`);
  assert.equal(withIcon.nodes[withIcon.createdId!]?.name, 'Info Icon');

  const withText = addNodeToTree(withIcon.nodes, boxId, 'Text', () => `txt_${seq++}`);
  assert.equal(withText.nodes[boxId]?.name, 'Info Header');
  assert.equal(generateDescriptiveNodeName(withText.nodes, boxId), 'Info Header');

  // Content update renames default-named Heading cleanly without touching manually named nodes
  const withHeading = addNodeToTree(withText.nodes, 'root', 'Heading', () => `hd_${seq++}`);
  const hId = withHeading.createdId!;
  const updatedHeading = updateNodeInTree(withHeading.nodes, hId, 'content', 'Pricing Plans for Teams');
  assert.equal(updatedHeading[hId]?.name, 'Pricing Plans for');

  const manuallyNamed = updateNodeInTree(updatedHeading, boxId, 'name', 'My Locked Box');
  const afterExtraBtn = addNodeToTree(manuallyNamed, boxId, 'Button', () => `extra_${seq++}`);
  assert.equal(afterExtraBtn.nodes[boxId]?.name, 'My Locked Box');

  // Smart layout replaces layout/gap/padding while keeping bg/border/rounded
  const merged = applySmartLayoutClasses(
    'p-4 bg-white border border-slate-200 rounded-2xl flex flex-col gap-3',
    'grid grid-cols-1 md:grid-cols-2 gap-6 items-center max-w-4xl mx-auto'
  );
  assert.ok(merged.includes('bg-white'));
  assert.ok(merged.includes('border-slate-200'));
  assert.ok(merged.includes('rounded-2xl'));
  assert.ok(merged.includes('grid-cols-1'));
  assert.ok(merged.includes('md:grid-cols-2'));
  assert.ok(merged.includes('gap-6'));
  assert.ok(!merged.includes('flex-col'));
  assert.ok(!merged.includes('gap-3'));
  assert.ok(!merged.includes('p-4'));
});

test('Assets helpers classify images vs SVG icons, filter assets, and insert Base64 nodes cleanly without garbling data URIs', async () => {
  const {
    createImportedAssetRecord,
    filterImportedAssets,
    formatAssetFileNameToLabel,
    formatBytes,
    generateDescriptiveNodeName,
    insertAssetAtTarget,
    insertAssetIntoTree,
    isSupportedAssetFile,
  } = await import('./editorLogic.ts');

  assert.equal(isSupportedAssetFile('image/png', 'photo.png'), true);
  assert.equal(isSupportedAssetFile('image/svg+xml', 'spark.svg'), true);
  assert.equal(isSupportedAssetFile('application/pdf', 'doc.pdf'), false);

  assert.equal(formatAssetFileNameToLabel('hero-banner_v2.png'), 'Hero banner v2');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');

  const pngAsset = createImportedAssetRecord(
    {
      fileName: 'team_photo.png',
      mimeType: 'image/png',
      dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      sizeBytes: 12800,
    },
    () => 'asset_png',
    1000
  );
  assert.equal(pngAsset.kind, 'image');
  assert.equal(pngAsset.name, 'Team photo');

  const svgAsset = createImportedAssetRecord(
    {
      fileName: 'brand-logo.svg',
      mimeType: 'image/svg+xml',
      dataUrl: 'data:image/svg+xml;base64,PHN2Zy8+',
      sizeBytes: 1450,
    },
    () => 'asset_svg',
    2000
  );
  assert.equal(svgAsset.kind, 'icon');
  assert.equal(svgAsset.name, 'Brand logo');

  const allAssets = [pngAsset, svgAsset];
  assert.equal(filterImportedAssets(allAssets, 'all', '').length, 2);
  assert.equal(filterImportedAssets(allAssets, 'icon', '').length, 1);
  assert.equal(filterImportedAssets(allAssets, 'image', 'team').length, 1);

  const inserted = insertAssetIntoTree(
    INITIAL_NODES,
    'hero-1',
    pngAsset,
    () => 'img_node_1'
  );
  assert.equal(inserted.createdId, 'img_node_1');
  const createdImg = inserted.nodes['img_node_1'];
  assert.equal(createdImg?.type, 'Image');
  assert.equal(createdImg?.name, 'Team photo');
  assert.equal(createdImg?.props.src, pngAsset.dataUrl);
  assert.equal(
    generateDescriptiveNodeName(inserted.nodes, 'img_node_1'),
    'Team photo'
  );

  // Changing another Image node src to a Base64 URI preserves its human label instead of turning base64 text into a name
  const swapped = updateNodeInTree(
    inserted.nodes,
    'img_node_1',
    'src',
    svgAsset.dataUrl,
    true
  );
  assert.equal(swapped['img_node_1']?.name, 'Team photo');

  const droppedBefore = insertAssetAtTarget(
    INITIAL_NODES,
    svgAsset,
    'hero-1',
    'before',
    () => 'icon_node_1'
  );
  assert.equal(droppedBefore.createdId, 'icon_node_1');
  assert.deepEqual(droppedBefore.nodes['root']?.children, ['icon_node_1', 'hero-1']);
  assert.ok(droppedBefore.nodes['icon_node_1']?.props.className?.includes('w-12 h-12'));
});

test('SEO Preview helpers format Google SERP breadcrumbs, extract canvas fallbacks, and enforce desktop/mobile character limits', async () => {
  const {
    SEO_DESCRIPTION_LIMIT_DESKTOP,
    SEO_DESCRIPTION_LIMIT_MOBILE,
    SEO_TITLE_LIMIT,
    buildSeoPreviewData,
    extractCanvasSeoFallbacks,
    formatGoogleSerpBreadcrumb,
  } = await import('./seoPreview.ts');

  const fallbacks = extractCanvasSeoFallbacks(INITIAL_NODES);
  assert.equal(fallbacks.heading, 'Zbuduj interfejs React wizualnie');
  assert.ok(fallbacks.description.includes('Kliknij dowolny element'));

  // Empty SEO metadata falls back cleanly to canvas heading/text + default host
  const emptyPreview = buildSeoPreviewData(
    { title: '', description: '', canonicalUrl: '' },
    INITIAL_NODES,
    'desktop'
  );
  assert.equal(emptyPreview.isUsingFallbackTitle, true);
  assert.equal(emptyPreview.isUsingFallbackDescription, true);
  assert.equal(emptyPreview.titleStatus, 'empty');
  assert.equal(emptyPreview.descriptionStatus, 'empty');
  assert.equal(emptyPreview.title, 'Zbuduj interfejs React wizualnie');
  assert.equal(emptyPreview.siteName, 'example.com');
  assert.equal(emptyPreview.displayUrl, 'https://example.com');

  // Valid canonical URL with nested path builds Google breadcrumb
  const breadcrumb = formatGoogleSerpBreadcrumb('https://www.acme.dev/docs/getting-started/');
  assert.equal(breadcrumb.siteName, 'acme.dev');
  assert.equal(
    breadcrumb.displayUrl,
    'https://www.acme.dev › docs › getting-started'
  );

  // Over-limit SEO metadata triggers truncation + 'too-long' status on Desktop & tighter truncation on Mobile
  const longTitle = 'Ultra Modern Visual React UI Studio & Tailwind Design Builder Platform';
  const longDesc =
    'Build responsive production React interfaces visually with Flexbox, CSS Grid, instant theme tokens, saved component snippets, and clean export workflows across devices.';
  assert.ok(longTitle.length > SEO_TITLE_LIMIT);
  assert.ok(longDesc.length > SEO_DESCRIPTION_LIMIT_DESKTOP);

  const desktopLong = buildSeoPreviewData(
    { title: longTitle, description: longDesc, canonicalUrl: 'acme.dev/studio' },
    INITIAL_NODES,
    'desktop'
  );
  assert.equal(desktopLong.titleStatus, 'too-long');
  assert.equal(desktopLong.descriptionStatus, 'too-long');
  assert.ok(desktopLong.title.endsWith('…'));
  assert.ok(desktopLong.title.length <= SEO_TITLE_LIMIT);
  assert.ok(desktopLong.description.endsWith('…'));
  assert.ok(desktopLong.description.length <= SEO_DESCRIPTION_LIMIT_DESKTOP);
  assert.equal(desktopLong.displayUrl, 'https://acme.dev › studio');

  const mobileMedium = buildSeoPreviewData(
    {
      title: 'React UI Studio',
      description:
        'Twórz interfejsy React wizualnie i eksportuj czysty kod Tailwind CSS bezpośrednio z przeglądarki w kilka chwil dla całego zespołu.',
      canonicalUrl: 'https://studio.example.com/editor',
    },
    INITIAL_NODES,
    'mobile'
  );
  assert.equal(mobileMedium.titleStatus, 'ok');
  assert.equal(mobileMedium.descriptionStatus, 'too-long');
  assert.equal(mobileMedium.descriptionMax, SEO_DESCRIPTION_LIMIT_MOBILE);
  assert.ok(mobileMedium.description.length <= SEO_DESCRIPTION_LIMIT_MOBILE);
});

test('Grid Layout helpers manage grid-template-columns, grid-gap, auto-placement, child spans, and arbitrary CSS rules', async () => {
  const {
    buildArbitraryGridCssRules,
    buildGridPreviewSummary,
    extractCustomGridTemplateText,
    formatCustomGapToToken,
    formatCustomGridTemplateToToken,
    getGridAutoCols,
    getGridAutoFlow,
    getGridAutoRows,
    getGridChildSpan,
    getGridColsToken,
    getGridDisplayMode,
    getGridGapState,
    getGridPlaceContent,
    getGridPlaceItems,
    resetGridLayoutClasses,
    setGridAutoCols,
    setGridAutoFlow,
    setGridAutoRows,
    setGridAxisGap,
    setGridChildSpan,
    setGridColsToken,
    setGridDisplayMode,
    setGridPlaceContent,
    setGridPlaceItems,
    setGridUniformGap,
  } = await import('./gridLayout.ts');

  const initialCls = 'grid grid-cols-2 gap-4 items-start p-4 bg-white rounded-lg';

  // Display mode + base & responsive grid-template-columns
  const inlineCls = setGridDisplayMode(initialCls, 'inline-grid');
  assert.equal(getGridDisplayMode(inlineCls), 'inline-grid');

  const threeCols = setGridColsToken(inlineCls, 'grid-cols-3', '');
  assert.equal(getGridColsToken(threeCols, ''), 'grid-cols-3');
  assert.ok(threeCols.includes('inline-grid'));
  assert.ok(threeCols.includes('p-4'));

  const responsiveCols = setGridColsToken(threeCols, 'lg:grid-cols-6', 'lg');
  assert.equal(getGridColsToken(responsiveCols, ''), 'grid-cols-3');
  assert.equal(getGridColsToken(responsiveCols, 'lg'), 'lg:grid-cols-6');

  // Custom arbitrary grid-template-columns formatting & extraction
  const customToken = formatCustomGridTemplateToToken('200px 1fr 2fr');
  assert.equal(customToken, 'grid-cols-[200px_1fr_2fr]');
  assert.equal(extractCustomGridTemplateText(customToken), '200px 1fr 2fr');

  const customColsCls = setGridColsToken(responsiveCols, customToken, '');
  assert.equal(getGridColsToken(customColsCls, ''), 'grid-cols-[200px_1fr_2fr]');
  assert.equal(getGridColsToken(customColsCls, 'lg'), 'lg:grid-cols-6');

  // Grid gap uniform -> split axis preservation -> uniform reset
  assert.deepEqual(getGridGapState(customColsCls), {
    mode: 'uniform',
    uniform: 'gap-4',
    x: '',
    y: '',
  });

  const splitGapX = setGridAxisGap(customColsCls, 'x', 'gap-x-8');
  assert.deepEqual(getGridGapState(splitGapX), {
    mode: 'split',
    uniform: '',
    x: 'gap-x-8',
    y: 'gap-y-4',
  });

  const splitGapBoth = setGridAxisGap(splitGapX, 'y', 'gap-y-2');
  assert.deepEqual(getGridGapState(splitGapBoth), {
    mode: 'split',
    uniform: '',
    x: 'gap-x-8',
    y: 'gap-y-2',
  });

  const customGapCls = setGridUniformGap(
    splitGapBoth,
    formatCustomGapToToken('18px')
  );
  assert.deepEqual(getGridGapState(customGapCls), {
    mode: 'uniform',
    uniform: 'gap-[18px]',
    x: '',
    y: '',
  });

  // Auto-placement controls (flow, auto-cols, auto-rows, place-items, place-content)
  let autoCls = setGridAutoFlow(customGapCls, 'grid-flow-row-dense');
  autoCls = setGridAutoCols(autoCls, 'auto-cols-fr');
  autoCls = setGridAutoRows(autoCls, 'auto-rows-min');
  autoCls = setGridPlaceItems(`${autoCls} items-start`, 'place-items-center');
  autoCls = setGridPlaceContent(autoCls, 'place-content-between');

  assert.equal(getGridAutoFlow(autoCls), 'grid-flow-row-dense');
  assert.equal(getGridAutoCols(autoCls), 'auto-cols-fr');
  assert.equal(getGridAutoRows(autoCls), 'auto-rows-min');
  assert.equal(getGridPlaceItems(autoCls), 'place-items-center');
  assert.ok(!autoCls.split(/\s+/).includes('items-start'));
  assert.equal(getGridPlaceContent(autoCls), 'place-content-between');

  const summary = buildGridPreviewSummary(autoCls);
  assert.equal(summary.colsLabel, 'grid-cols-[200px_1fr_2fr]');
  assert.equal(summary.gapLabel, 'gap-[18px]');
  assert.equal(summary.flowLabel, 'row-dense');

  // Arbitrary CSS rules generation for custom user templates & gaps
  const css = buildArbitraryGridCssRules({
    ...INITIAL_NODES,
    grid1: {
      id: 'grid1',
      type: 'Grid',
      name: 'Custom Grid',
      parentId: 'root',
      props: { className: autoCls },
      children: [],
    },
  });
  assert.ok(css.includes('@layer utilities'));
  assert.ok(css.includes(':where(.grid-cols-'));
  assert.ok(css.includes('grid-template-columns: 200px 1fr 2fr;'));
  assert.ok(css.includes('gap: 18px;'));

  // Child span management & grid reset preserving padding/surface classes
  const childSpanCls = setGridChildSpan(
    setGridChildSpan('p-4 bg-white', 'col', 'col-span-2'),
    'row',
    'row-span-full'
  );
  assert.equal(getGridChildSpan(childSpanCls, 'col'), 'col-span-2');
  assert.equal(getGridChildSpan(childSpanCls, 'row'), 'row-span-full');

  const resetCls = resetGridLayoutClasses(autoCls);
  assert.equal(getGridColsToken(resetCls, ''), 'grid-cols-2');
  assert.equal(getGridGapState(resetCls).uniform, 'gap-4');
  assert.equal(getGridAutoFlow(resetCls), '');
  assert.ok(resetCls.includes('p-4'));
  assert.ok(resetCls.includes('bg-white'));
});

test('Theme Usage helpers extract used CSS variables, resolve ancestor overrides, and scope local overrides', async () => {
  const { DEFAULT_THEME_VARS } = await import('../constants/editorDefaults.ts');
  const {
    analyzeNodeThemeUsage,
    buildScopedThemeOverrideCssRules,
    clearAllNodeThemeOverridesInTree,
    setNodeThemeOverrideInTree,
  } = await import('./themeUsage.ts');
  const { buildThemeCssRules } = await import('./editorLogic.ts');
  const { generateHtmlExport } = await import('./exportFormats.ts');

  let tree: typeof INITIAL_NODES = {
    ...INITIAL_NODES,
    card_1: {
      id: 'card_1',
      type: 'Container',
      name: 'Karta Promo',
      parentId: 'root',
      props: {
        className: 'p-6 bg-[var(--color-surface)] border border-[var(--color-primary)]',
      },
      children: ['btn_1'],
    },
    btn_1: {
      id: 'btn_1',
      type: 'Button',
      name: 'Przycisk CTA',
      content: 'Kup teraz',
      parentId: 'card_1',
      props: {
        className:
          'px-4 py-2 bg-[var(--color-primary)] text-[length:var(--font-size-body)] text-white',
      },
      children: [],
    },
    root: {
      ...INITIAL_NODES.root,
      children: [...INITIAL_NODES.root.children, 'card_1'],
    },
  };

  // Analyze direct variable usage on btn_1 before any overrides
  const initialReport = analyzeNodeThemeUsage(tree.btn_1, tree, DEFAULT_THEME_VARS);
  assert.ok(initialReport);
  assert.equal(initialReport.usedCount, 2);
  assert.equal(initialReport.overriddenCount, 0);
  assert.deepEqual(
    initialReport.items.map((i) => i.varName),
    ['--color-primary', '--font-size-body']
  );
  assert.deepEqual(initialReport.items[0]?.channels, ['Bg']);
  assert.equal(initialReport.items[0]?.effectiveValue, '#2563eb');

  // Override --color-primary on parent container card_1 -> btn_1 inherits it
  tree = setNodeThemeOverrideInTree(tree, 'card_1', '--color-primary', '#059669');
  const inheritedReport = analyzeNodeThemeUsage(tree.btn_1, tree, DEFAULT_THEME_VARS);
  assert.ok(inheritedReport);
  assert.equal(inheritedReport.items[0]?.inheritedValue, '#059669');
  assert.equal(inheritedReport.items[0]?.effectiveValue, '#059669');
  assert.equal(inheritedReport.items[0]?.isLocallyOverridden, false);

  // Locally override --color-primary directly on btn_1 -> local wins over ancestor
  tree = setNodeThemeOverrideInTree(tree, 'btn_1', '--color-primary', '#e11d48');
  const localReport = analyzeNodeThemeUsage(tree.btn_1, tree, DEFAULT_THEME_VARS);
  assert.ok(localReport);
  assert.equal(localReport.overriddenCount, 1);
  assert.equal(localReport.items[0]?.localOverride, '#e11d48');
  assert.equal(localReport.items[0]?.effectiveValue, '#e11d48');
  assert.equal(localReport.items[0]?.isLocallyOverridden, true);

  // Scoped CSS rules emitted cleanly
  const scopedCss = buildScopedThemeOverrideCssRules(tree);
  assert.ok(scopedCss.includes('[data-node-id="btn_1"]'));
  assert.ok(scopedCss.includes('--color-primary: #e11d48;'));

  const combinedThemeCss = buildThemeCssRules(DEFAULT_THEME_VARS, tree);
  assert.ok(combinedThemeCss.includes(':root {'));
  assert.ok(combinedThemeCss.includes('[data-node-id="btn_1"]'));

  // Exported HTML preserves local overrides via data-theme-scope
  const exportedHtml = generateHtmlExport(tree, DEFAULT_THEME_VARS);
  assert.ok(exportedHtml.includes('data-theme-scope="btn_1"'));
  assert.ok(exportedHtml.includes('[data-theme-scope="btn_1"]'));

  // Clear local overrides on btn_1 restores clean node without themeOverrides
  tree = clearAllNodeThemeOverridesInTree(tree, 'btn_1');
  assert.equal(tree.btn_1.themeOverrides, undefined);
});

test('Sitemap generator builds hierarchical XML sitemap from component tree and SEO canonical URL', async () => {
  const {
    buildSitemapEntries,
    extractSitemapBaseOrigin,
    generateXmlSitemap,
    slugifySitemapSegment,
  } = await import('./sitemap.ts');

  assert.equal(extractSitemapBaseOrigin(''), 'https://example.com');
  assert.equal(
    extractSitemapBaseOrigin('https://studio.example.pl/app/'),
    'https://studio.example.pl'
  );
  assert.equal(slugifySitemapSegment('Cześć Świat & Łódź!'), 'czesc-swiat-lodz');

  const tree: typeof INITIAL_NODES = {
    ...INITIAL_NODES,
    pricing_sec: {
      id: 'pricing_sec',
      type: 'Container',
      name: 'Cennik',
      parentId: 'root',
      props: { className: 'p-8' },
      children: ['pricing_heading'],
    },
    pricing_heading: {
      id: 'pricing_heading',
      type: 'Heading',
      name: 'Plany cenowe',
      content: 'Plany cenowe',
      parentId: 'pricing_sec',
      props: { className: 'text-2xl' },
      children: [],
    },
    root: {
      ...INITIAL_NODES.root,
      children: [...INITIAL_NODES.root.children, 'pricing_sec'],
    },
  };

  const seo = {
    title: 'React UI Studio',
    description: 'Opis SEO',
    canonicalUrl: 'https://acme-ui.dev/landing',
  };

  const entries = buildSitemapEntries(tree, seo, {
    scope: 'sections',
    changefreq: 'daily',
    includeLastmod: true,
    lastmodDate: '2026-11-19',
  });

  assert.equal(entries[0]?.loc, 'https://acme-ui.dev/landing');
  assert.equal(entries[0]?.priority, '1.0');
  assert.ok(
    entries.some((e) => e.loc === 'https://acme-ui.dev/landing/plany-cenowe' && e.priority === '0.8'),
    'Expected section URL derived from container heading'
  );

  const { xml } = generateXmlSitemap(tree, seo, {
    scope: 'sections',
    changefreq: 'daily',
    includeLastmod: true,
    lastmodDate: '2026-11-19',
  });

  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  assert.ok(xml.includes('<loc>https://acme-ui.dev/landing</loc>'));
  assert.ok(xml.includes('<lastmod>2026-11-19</lastmod>'));
  assert.ok(xml.includes('<changefreq>daily</changefreq>'));
  assert.ok(xml.includes('</urlset>'));
});

test('Design Lint scans subtree for hardcoded colors, spacing, and typography and Fix All normalizes tokens cleanly', async () => {
  const { DEFAULT_THEME_VARS } = await import('../constants/editorDefaults.ts');
  const {
    applyDesignLintFix,
    collectSubtreeNodeIds,
    fixAllDesignLintIssues,
    lintNodeTree,
  } = await import('./designLint.ts');

  const subtreeIds = collectSubtreeNodeIds(INITIAL_NODES, 'hero-1');
  assert.ok(subtreeIds.includes('hero-1'));
  assert.ok(subtreeIds.includes('btn-1'));
  assert.ok(!subtreeIds.includes('root'));

  // INITIAL_NODES has multiple hardcoded colors, spacing (py-2.5), and typography (text-3xl, text-base)
  const initialReport = lintNodeTree(INITIAL_NODES, 'root', DEFAULT_THEME_VARS);
  assert.ok(initialReport.issues.length >= 6);
  assert.ok(initialReport.countsByCategory.color > 0);
  assert.ok(initialReport.countsByCategory.spacing > 0);
  assert.ok(initialReport.countsByCategory.typography > 0);
  assert.ok(
    initialReport.issues.some((i) => i.nodeId === 'btn-1' && i.token === 'py-2.5' && i.replacement === 'py-2')
  );

  // Custom node with arbitrary hex color, arbitrary px spacing, arbitrary px font size, plus badge collision test
  const customTree: typeof INITIAL_NODES = {
    ...INITIAL_NODES,
    custom_box: {
      id: 'custom_box',
      type: 'Container',
      name: 'Karta Testowa',
      parentId: 'root',
      props: {
        className: 'p-[17px] bg-[#e11d48] text-slate-900 border-slate-200 text-[22px]',
      },
      children: ['custom_badge'],
    },
    custom_badge: {
      id: 'custom_badge',
      type: 'Badge',
      name: 'Plakietka',
      content: 'Nowość',
      parentId: 'custom_box',
      props: {
        className: 'bg-blue-100 text-blue-700 px-3 py-1',
      },
      children: [],
    },
    root: {
      ...INITIAL_NODES.root,
      children: [...INITIAL_NODES.root.children, 'custom_box'],
    },
  };

  const customReport = lintNodeTree(customTree, 'custom_box', DEFAULT_THEME_VARS);
  assert.equal(customReport.scannedNodeCount, 2);

  const spacingIssue = customReport.issues.find(
    (i) => i.nodeId === 'custom_box' && i.token === 'p-[17px]'
  );
  assert.equal(spacingIssue?.replacement, 'p-4');

  const sizeIssue = customReport.issues.find(
    (i) => i.nodeId === 'custom_box' && i.token === 'text-[22px]'
  );
  assert.equal(sizeIssue?.replacement, 'text-[length:var(--font-size-body)]');

  // Verify badge bg-blue-100 and text-blue-700 do not collide onto the exact same variable
  const badgeBg = customReport.issues.find(
    (i) => i.nodeId === 'custom_badge' && i.token === 'bg-blue-100'
  );
  const badgeText = customReport.issues.find(
    (i) => i.nodeId === 'custom_badge' && i.token === 'text-blue-700'
  );
  assert.ok(badgeBg?.replacement);
  assert.ok(badgeText?.replacement);
  assert.notEqual(
    badgeBg.replacement.replace('bg-', ''),
    badgeText.replacement.replace('text-', '')
  );

  // Single-issue fix updates only target token
  const afterSingle = applyDesignLintFix(customTree, spacingIssue!);
  assert.ok(afterSingle.custom_box.props.className?.includes('p-4'));
  assert.ok(!afterSingle.custom_box.props.className?.includes('p-[17px]'));
  assert.ok(afterSingle.custom_box.props.className?.includes('bg-[#e11d48]'));

  // Fix All resolves all fixable issues across subtree and leaves 0 fixable issues
  const { nodes: fixedTree, fixedCount } = fixAllDesignLintIssues(
    customTree,
    'custom_box',
    DEFAULT_THEME_VARS
  );
  assert.ok(fixedCount >= 6);
  assert.ok(fixedTree.custom_box.props.className?.includes('p-4'));
  assert.ok(fixedTree.custom_box.props.className?.includes('bg-[var('));
  assert.ok(fixedTree.custom_box.props.className?.includes('text-[var('));
  assert.ok(fixedTree.custom_box.props.className?.includes('border-[var('));
  assert.ok(fixedTree.custom_box.props.className?.includes('text-[length:var('));
  const boxBgVar = fixedTree.custom_box.props.className?.match(/bg-\[var\((--[^)]+)\)\]/)?.[1];
  const boxTextVar = fixedTree.custom_box.props.className?.match(/text-\[var\((--[^)]+)\)\]/)?.[1];
  assert.ok(boxBgVar && boxTextVar && boxBgVar !== boxTextVar);

  const postFixReport = lintNodeTree(fixedTree, 'custom_box', DEFAULT_THEME_VARS);
  assert.equal(postFixReport.fixableCount, 0);
  assert.equal(postFixReport.issues.length, 0);
});

test('Canvas ruler math generates zoomed ticks, computes selection bands, and converts client coords', async () => {
  const {
    clientCoordToCanvasPx,
    computeAxisSelectionBand,
    generateRulerTicks,
    getRulerIntervals,
  } = await import('./rulers.ts');

  assert.deepEqual(getRulerIntervals(1), { major: 100, medium: 50, minor: 10 });
  assert.deepEqual(getRulerIntervals(0.75), { major: 100, medium: 50, minor: 25 });
  assert.deepEqual(getRulerIntervals(1.5), { major: 100, medium: 50, minor: 10 });

  const ticksAt1x = generateRulerTicks(0, 120, 1);
  const tick0 = ticksAt1x.find((t) => t.canvasPx === 0);
  const tick50 = ticksAt1x.find((t) => t.canvasPx === 50);
  const tick10 = ticksAt1x.find((t) => t.canvasPx === 10);
  const tick100 = ticksAt1x.find((t) => t.canvasPx === 100);

  assert.equal(tick0?.kind, 'major');
  assert.equal(tick0?.label, '0');
  assert.equal(tick0?.screenOffsetPx, 0);
  assert.equal(tick50?.kind, 'medium');
  assert.equal(tick50?.label, undefined);
  assert.equal(tick10?.kind, 'minor');
  assert.equal(tick100?.kind, 'major');
  assert.equal(tick100?.label, '100');
  assert.equal(tick100?.screenOffsetPx, 100);

  const ticksAt150 = generateRulerTicks(0, 100, 1.5);
  assert.equal(ticksAt150.find((t) => t.canvasPx === 100)?.screenOffsetPx, 150);

  assert.equal(computeAxisSelectionBand(100, 0, 80, 1), null);
  const band = computeAxisSelectionBand(250, 300, 100, 1.5);
  assert.deepEqual(band, {
    canvasStartPx: 100,
    canvasSizePx: 200,
    screenStartPx: 150,
    screenSizePx: 300,
  });

  assert.equal(clientCoordToCanvasPx(250, 100, 1.5), 100);
  assert.equal(clientCoordToCanvasPx(80, 100, 1), -20);
});

test('removeRecentComponentSearch and normalizeRecentSearchesStorage manage persisted search history cleanly', async () => {
  const {
    normalizeRecentSearchesStorage,
    removeRecentComponentSearch,
  } = await import('./editorLogic.ts');

  const sample = [
    { type: 'Grid' as const, label: 'Grid', query: 'grid', timestamp: 100 },
    { type: 'Button' as const, label: 'Przycisk', query: 'przycisk', timestamp: 90 },
  ];

  const afterRemove = removeRecentComponentSearch(sample, 'Grid', '  GRID ');
  assert.equal(afterRemove.length, 1);
  assert.equal(afterRemove[0]?.type, 'Button');

  assert.deepEqual(normalizeRecentSearchesStorage('invalid-json-shape'), []);

  const normalized = normalizeRecentSearchesStorage(
    [
      null,
      { type: 'Grid', label: 'Grid', query: '   ', timestamp: 10 },
      { type: 'Grid', label: 'Grid', query: '  siatka ', timestamp: 200 },
      { type: 'Grid', label: 'Grid', query: 'duplicate-type', timestamp: 210 },
      { type: 'Button', label: 'Przycisk', query: 'cta' },
      { type: 'Text', label: 'Tekst', query: 'akapit', timestamp: 300 },
    ],
    2
  );

  assert.equal(normalized.length, 2);
  assert.equal(normalized[0]?.type, 'Grid');
  assert.equal(normalized[0]?.query, 'siatka');
  assert.equal(normalized[0]?.timestamp, 200);
  assert.equal(normalized[1]?.type, 'Button');
  assert.equal(normalized[1]?.query, 'cta');
  assert.equal(typeof normalized[1]?.timestamp, 'number');
});

test('duplicateNodeInTree appends incrementing Copy 1 / Copy 2 suffixes and avoids nested Copy chains', async () => {
  const {
    duplicateNodeInTree,
    getNextDuplicateNodeName,
    insertCardPresetAtTarget,
    insertNewNodeAtTarget,
  } = await import('./editorLogic.ts');

  let seq = 0;
  const idFactory = () => `dup_${++seq}`;

  // Start with a node explicitly named 'Button'
  let tree: typeof INITIAL_NODES = {
    ...INITIAL_NODES,
    btn_plain: {
      id: 'btn_plain',
      type: 'Button',
      name: 'Button',
      content: 'Click',
      parentId: 'hero-1',
      props: { className: 'px-4 py-2' },
      children: [],
    },
    'hero-1': {
      ...INITIAL_NODES['hero-1'],
      children: [...INITIAL_NODES['hero-1'].children, 'btn_plain'],
    },
  };

  // First duplicate of 'Button' -> 'Button Copy 1'
  const firstDup = duplicateNodeInTree(tree, 'btn_plain', idFactory);
  assert.ok(firstDup.createdId);
  assert.equal(firstDup.nodes[firstDup.createdId]?.name, 'Button Copy 1');
  tree = firstDup.nodes;

  // Second duplicate of 'Button' -> 'Button Copy 2'
  const secondDup = duplicateNodeInTree(tree, 'btn_plain', idFactory);
  assert.ok(secondDup.createdId);
  assert.equal(secondDup.nodes[secondDup.createdId]?.name, 'Button Copy 2');
  tree = secondDup.nodes;

  // Duplicating 'Button Copy 1' -> 'Button Copy 3' (strips Copy 1 base, picks next free index)
  const cloneOfCopy = duplicateNodeInTree(tree, firstDup.createdId, idFactory);
  assert.ok(cloneOfCopy.createdId);
  assert.equal(cloneOfCopy.nodes[cloneOfCopy.createdId]?.name, 'Button Copy 3');

  // Empty name helper fallback
  assert.equal(getNextDuplicateNodeName('', new Set()), 'Element Copy 1');

  // Empty root canvas drop helpers insert basic components & card preset cleanly
  const emptyTree: typeof INITIAL_NODES = {
    root: {
      ...INITIAL_NODES.root,
      children: [],
    },
  };
  const droppedBtn = insertNewNodeAtTarget(emptyTree, 'Button', 'root', 'inside', idFactory);
  assert.ok(droppedBtn.createdId);
  assert.deepEqual(droppedBtn.nodes.root.children, [droppedBtn.createdId]);

  const droppedCard = insertCardPresetAtTarget(droppedBtn.nodes, droppedBtn.createdId, 'before', idFactory);
  assert.ok(droppedCard.createdId);
  assert.deepEqual(droppedCard.nodes.root.children, [droppedCard.createdId, droppedBtn.createdId]);
});

test('generateReactJSX supports pretty and minified formats with SEO and icons', async () => {
  const { addIconNodeToTree, generateReactJSX } = await import('./editorLogic.ts');

  const withIcon = addIconNodeToTree(INITIAL_NODES, 'hero-1', 'Rocket', () => 'icon_1');
  const seo = {
    title: 'Landing Page',
    description: 'Fast builder',
    canonicalUrl: 'https://example.com',
  };

  const pretty = generateReactJSX(withIcon.nodes, seo, 'pretty');
  const minified = generateReactJSX(withIcon.nodes, seo, 'minified');

  assert.ok(pretty.includes('\n'));
  assert.ok(pretty.includes("import { Rocket } from 'lucide-react';"));
  assert.ok(pretty.includes('<title>Landing Page</title>'));

  assert.equal(minified.includes('\n'), false);
  assert.ok(minified.startsWith("import React from'react';import{Rocket}from'lucide-react';export default function GeneratedUI(){return(<>"));
  assert.ok(minified.includes('<title>Landing Page</title>'));
  assert.ok(minified.includes('<Rocket className='));
  assert.ok(minified.endsWith('</>);}'));

  const minifiedNoSeo = generateReactJSX(INITIAL_NODES, undefined, 'minified');
  assert.equal(minifiedNoSeo.includes('\n'), false);
  assert.ok(minifiedNoSeo.startsWith("import React from'react';export default function GeneratedUI(){return(<div"));
});

test('toggleNodeVisibilityInTree and isNodeHiddenInTree hide a node and all its descendants without deleting', async () => {
  const { isNodeHiddenInTree, toggleNodeVisibilityInTree } = await import('./editorLogic.ts');

  assert.equal(isNodeHiddenInTree(INITIAL_NODES, 'hero-1'), false);
  assert.equal(isNodeHiddenInTree(INITIAL_NODES, 'heading-1'), false);

  // Root cannot be hidden
  const rootAttempt = toggleNodeVisibilityInTree(INITIAL_NODES, 'root');
  assert.equal(rootAttempt, INITIAL_NODES);

  // Hide hero-1 -> hero-1 and all its descendants become effectively hidden, but remain in tree
  const hiddenHero = toggleNodeVisibilityInTree(INITIAL_NODES, 'hero-1');
  assert.equal(hiddenHero['hero-1'].hidden, true);
  assert.equal(isNodeHiddenInTree(hiddenHero, 'hero-1'), true);
  assert.equal(isNodeHiddenInTree(hiddenHero, 'badge-1'), true);
  assert.equal(isNodeHiddenInTree(hiddenHero, 'heading-1'), true);
  assert.equal(isNodeHiddenInTree(hiddenHero, 'btn-1'), true);
  assert.equal(isNodeHiddenInTree(hiddenHero, 'root'), false);
  assert.ok(hiddenHero['hero-1'].children.includes('heading-1'));

  // Unhide hero-1 -> node and descendants become visible again
  const restoredHero = toggleNodeVisibilityInTree(hiddenHero, 'hero-1');
  assert.equal(restoredHero['hero-1'].hidden, undefined);
  assert.equal(isNodeHiddenInTree(restoredHero, 'hero-1'), false);
  assert.equal(isNodeHiddenInTree(restoredHero, 'heading-1'), false);
});

test('autoSave controller persists tree state on 5000ms intervals and flush()', async () => {
  const {
    AUTO_SAVE_INTERVAL_MS,
    createAutoSaveController,
    persistTreeState,
  } = await import('./autoSave.ts');

  assert.equal(AUTO_SAVE_INTERVAL_MS, 5000);

  const memStore = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => memStore.get(key) ?? null,
    setItem: (key: string, val: string) => {
      memStore.set(key, val);
    },
  };

  let currentNodes = INITIAL_NODES;
  let scheduledCallback: (() => void) | null = null;
  let clearedId: number | null = null;

  const controller = createAutoSaveController({
    getNodes: () => currentNodes,
    storage: mockStorage,
    storageKey: 'test_tree_key',
    setIntervalFn: (fn, ms) => {
      assert.equal(ms, 5000);
      scheduledCallback = fn;
      return 42;
    },
    clearIntervalFn: (id) => {
      clearedId = id;
    },
  });

  controller.start();
  if (!scheduledCallback) {
    assert.fail('Expected interval callback to be registered');
  }
  assert.equal(memStore.get('test_tree_key'), undefined);

  // Trigger 5-second interval tick
  (scheduledCallback as () => void)();
  const saved1 = JSON.parse(memStore.get('test_tree_key') || '{}');
  assert.equal(saved1.root?.name, 'Root Canvas');

  // Modify state and flush immediately (simulating beforeunload / tab close)
  currentNodes = {
    ...INITIAL_NODES,
    root: { ...INITIAL_NODES.root, name: 'Updated Before Unload' },
  };
  assert.equal(controller.flush(), true);
  const saved2 = JSON.parse(memStore.get('test_tree_key') || '{}');
  assert.equal(saved2.root?.name, 'Updated Before Unload');

  controller.stop();
  assert.equal(clearedId, 42);

  // Error resilience if storage throws quota error
  const failingStorage = {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  assert.equal(persistTreeState(failingStorage, 'k', INITIAL_NODES), null);
});

test('responsivePreview calculates column counts, clamped scales, and valid CSS rules', async () => {
  const {
    RESPONSIVE_PREVIEW_VIEWPORTS,
    buildResponsivePreviewCss,
    computeViewportFrameScale,
    getResponsivePreviewColumns,
  } = await import('./responsivePreview.ts');

  assert.deepEqual(
    RESPONSIVE_PREVIEW_VIEWPORTS.map((v) => v.id),
    ['mobile', 'tablet', 'desktop']
  );

  assert.equal(getResponsivePreviewColumns(1200), 3);
  assert.equal(getResponsivePreviewColumns(710), 3);
  assert.equal(getResponsivePreviewColumns(540), 2);
  assert.equal(getResponsivePreviewColumns(380), 1);

  assert.equal(computeViewportFrameScale(500, 375), 1);
  assert.equal(computeViewportFrameScale(384, 768), 0.5);
  assert.equal(computeViewportFrameScale(50, 1024), 0.2);

  const css = buildResponsivePreviewCss([
    { id: 'mobile', widthPx: 375, scale: 1, contentHeightPx: 500 },
    { id: 'tablet', widthPx: 768, scale: 0.5, contentHeightPx: 600 },
  ]);
  assert.ok(css.includes('.rp-wrap-mobile { width: 375px; height: 500px; }'));
  assert.ok(css.includes('.rp-frame-tablet { width: 768px; transform: scale(0.5); transform-origin: top left; }'));
});

test('themePalette sanitizes hex/token names and merges generated colors while preserving fontSize variables', async () => {
  const { DEFAULT_THEME_VARS } = await import('../constants/editorDefaults.ts');
  const {
    mergeGeneratedPaletteIntoThemeVars,
    normalizeHexColor,
    normalizeThemeColorVarName,
    sanitizeGeneratedColors,
  } = await import('./themePalette.ts');

  assert.equal(normalizeHexColor('#Ab3'), '#aabb33');
  assert.equal(normalizeHexColor('#D97706'), '#d97706');
  assert.equal(normalizeHexColor('rgb(0,0,0)'), null);
  assert.equal(normalizeThemeColorVarName('var(color-primary)'), '--color-primary');
  assert.equal(normalizeThemeColorVarName(' Accent Glow! '), '--accent-glow');

  const sanitized = sanitizeGeneratedColors([
    { name: '--color-primary', label: 'Primary', value: '#D97706' },
    { name: 'var(--color-primary)', label: 'Dup', value: '#000000' },
    { name: '--color-surface', label: 'Surface', value: '#FFFBEB' },
    { name: '--bad-color', label: 'Bad', value: 'not-hex' },
    { name: 'color-accent', label: 'Accent', value: '#92400e' },
  ]);

  assert.equal(sanitized.length, 3);
  assert.deepEqual(
    sanitized.map((c) => [c.name, c.value]),
    [
      ['--color-primary', '#d97706'],
      ['--color-surface', '#fffbeb'],
      ['--color-accent', '#92400e'],
    ]
  );

  let seq = 0;
  const merged = mergeGeneratedPaletteIntoThemeVars(
    DEFAULT_THEME_VARS,
    sanitized,
    () => `gen_${++seq}`
  );

  const primary = merged.find((v) => v.name === '--color-primary');
  const secondary = merged.find((v) => v.name === '--color-secondary');
  const surface = merged.find((v) => v.name === '--color-surface');
  const fontSize = merged.find((v) => v.category === 'fontSize');
  const accent = merged.find((v) => v.name === '--color-accent');

  assert.equal(primary?.value, '#d97706');
  assert.equal(secondary?.value, DEFAULT_THEME_VARS.find((v) => v.name === '--color-secondary')?.value);
  assert.equal(surface?.value, '#fffbeb');
  assert.equal(fontSize?.value, DEFAULT_THEME_VARS.find((v) => v.category === 'fontSize')?.value);
  assert.equal(accent?.id, 'gen_1');
  assert.equal(accent?.category, 'color');
  assert.equal(accent?.value, '#92400e');
});

test('nodeComments and layerSearch manage persistent node notes and rank matching layers cleanly', async () => {
  const {
    addNodeCommentInTree,
    deleteNodeCommentInTree,
    getNodeComments,
  } = await import('./nodeComments.ts');
  const { searchNodesByName } = await import('./layerSearch.ts');

  // Empty comment ignored cleanly
  const unchanged = addNodeCommentInTree(INITIAL_NODES, 'btn-1', '   ');
  assert.equal(unchanged, INITIAL_NODES);

  // Add comment to btn-1
  const withComment1 = addNodeCommentInTree(
    INITIAL_NODES,
    'btn-1',
    '  Sprawdzić kontrast CTA  ',
    () => 'c_1',
    1000
  );
  const btnComments = getNodeComments(withComment1['btn-1']);
  assert.equal(btnComments.length, 1);
  assert.deepEqual(btnComments[0], {
    id: 'c_1',
    text: 'Sprawdzić kontrast CTA',
    createdAt: 1000,
  });

  // Add second comment, then delete first
  const withComment2 = addNodeCommentInTree(
    withComment1,
    'btn-1',
    'Dodać hover transition',
    () => 'c_2',
    2000
  );
  assert.equal(getNodeComments(withComment2['btn-1']).length, 2);

  const afterDelete = deleteNodeCommentInTree(withComment2, 'btn-1', 'c_1');
  assert.deepEqual(
    getNodeComments(afterDelete['btn-1']).map((c) => c.id),
    ['c_2']
  );

  // Deleting last comment clears node.comments cleanly
  const afterDeleteAll = deleteNodeCommentInTree(afterDelete, 'btn-1', 'c_2');
  assert.equal(afterDeleteAll['btn-1'].comments, undefined);

  // layerSearch finds components by name case-insensitively and preserves comment counts & ancestor paths
  const matchesAll = searchNodesByName(withComment2, '');
  assert.equal(matchesAll.length, 6);

  const ctaMatches = searchNodesByName(withComment2, 'cta');
  assert.equal(ctaMatches.length, 1);
  assert.equal(ctaMatches[0]?.id, 'btn-1');
  assert.equal(ctaMatches[0]?.commentCount, 2);
  assert.equal(ctaMatches[0]?.pathLabel, 'Root Canvas › Hero Section');

  const noMatches = searchNodesByName(withComment2, 'nieistniejący');
  assert.equal(noMatches.length, 0);
});

test('cssEditor supports Tailwind v3/v4 catalogs, syntax tokenization, validation, and autocomplete', async () => {
  const {
    buildElementCustomStyleCssRules,
    getClassAutocompleteSuggestions,
    getDeclarationAutocompleteSuggestions,
    getTailwindClassCatalog,
    setNodeCustomStyleCssInTree,
    tokenizeCssForHighlight,
    validateRawCssAgainstTailwind,
  } = await import('./cssEditor.ts');

  const v3Classes = getTailwindClassCatalog('v3').map((c) => c.className);
  const v4Classes = getTailwindClassCatalog('v4').map((c) => c.className);
  assert.ok(v3Classes.includes('shadow-sm'));
  assert.ok(!v3Classes.includes('shadow-xs'));
  assert.ok(v4Classes.includes('shadow-xs'));
  assert.ok(v4Classes.includes('ring-3'));

  const tokens = tokenizeCssForHighlight(
    'background-color: var(--color-primary); border-radius: 12px; /* note */'
  );
  assert.ok(tokens.some((t) => t.kind === 'property' && t.text === 'background-color'));
  assert.ok(tokens.some((t) => t.kind === 'var' && t.text === 'var(--color-primary)'));
  assert.ok(tokens.some((t) => t.kind === 'number' && t.text === '12px'));
  assert.ok(tokens.some((t) => t.kind === 'comment'));

  const report = validateRawCssAgainstTailwind(
    'padding: 16px;\nbadline',
    'p-6 text-slate-900',
    'v4'
  );
  assert.equal(report.syntaxErrorCount, 1);
  assert.equal(report.conflictCount, 1);
  assert.equal(report.equivalentCount, 1);
  assert.equal(report.issues.find((i) => i.tailwindEquivalent)?.tailwindEquivalent, 'p-4');

  const classSugs = getClassAutocompleteSuggestions(
    'btn',
    'v4',
    { themeClasses: ['btn-theme'], stylesheetClasses: [] },
    12,
    '5.2.3'
  );
  assert.ok(classSugs.some((s) => s.label === 'btn-theme'));
  assert.ok(classSugs.some((s) => s.badge === 'BS v5'));

  const declSugs = getDeclarationAutocompleteSuggestions(
    'color: var',
    'v4',
    [{ name: '--color-primary', value: '#2563eb', source: 'theme' }],
    8
  );
  assert.ok(declSugs.some((s) => s.label === 'var(--color-primary)'));

  const withCss = setNodeCustomStyleCssInTree(
    INITIAL_NODES,
    'btn-1',
    'border-radius: 14px;'
  );
  const rules = buildElementCustomStyleCssRules(withCss);
  assert.ok(rules.includes('[data-node-id="btn-1"]'));
  assert.ok(rules.includes('border-radius: 14px;'));
});

test('bootstrapSupport switches v4 (4.6.2) vs v5 (5.2.3) assets, components, classes, and plain HTML output cleanly', async () => {
  const {
    buildBootstrapPlainHtmlDocument,
    getBootstrapAssets,
    getBootstrapClassesForVersion,
    getBootstrapComponentsForVersion,
  } = await import('./bootstrapSupport.ts');
  const { DEFAULT_THEME_VARS } = await import('../constants/editorDefaults.ts');

  const assetsV4 = getBootstrapAssets('4.6.2');
  const assetsV5 = getBootstrapAssets('5.2.3');
  assert.ok(assetsV4.cssUrl.includes('bootstrap@4.6.2'));
  assert.equal(assetsV4.scriptUrls.length, 2);
  assert.ok(assetsV4.scriptUrls[0].includes('jquery'));
  assert.ok(assetsV5.cssUrl.includes('bootstrap@5.2.3'));
  assert.equal(assetsV5.scriptUrls.length, 1);

  const compsV4 = getBootstrapComponentsForVersion('4.6.2', 'Components');
  const compsV5 = getBootstrapComponentsForVersion('5.2.3', 'Forms');
  assert.ok(compsV4.some((c) => c.html.includes('data-dismiss="alert"')));
  assert.ok(compsV5.some((c) => c.html.includes('form-floating')));

  const helpersV5 = getBootstrapClassesForVersion('5.2.3', '', 'Helpers');
  assert.ok(helpersV5.some((c) => c.className === 'visually-hidden'));

  const htmlDoc = buildBootstrapPlainHtmlDocument({
    nodes: INITIAL_NODES,
    themeVars: DEFAULT_THEME_VARS,
    sharedThemeCss: '.demo { color: red; }',
    bootstrapVersion: '4.6.2',
  });
  assert.ok(htmlDoc.includes('bootstrap@4.6.2'));
  assert.ok(!htmlDoc.includes('bootstrap@5.2.3'));
});

test('materialSupport supports MUI v9 + optional MD2/MD3, excludes generated hashes, and conditionally loads plain HTML deps', async () => {
  const {
    buildConditionalPlainHtmlDocument,
    detectUsedLibrariesInTree,
    filterMaterialComponents,
    filterMaterialStyleEntries,
    generateMuiReactJsxExport,
  } = await import('./materialSupport.ts');
  const { DEFAULT_THEME_VARS } = await import('../constants/editorDefaults.ts');

  const onlyMui = filterMaterialComponents({
    sourceFilter: 'all',
    enableMd2: false,
    enableMd3: false,
  });
  assert.ok(onlyMui.every((c) => c.source === 'mui-v9'));
  assert.ok(onlyMui.some((c) => c.componentTag === 'NumberField'));
  assert.ok(onlyMui.some((c) => c.componentTag === 'Menubar'));

  const withMd2And3 = filterMaterialComponents({
    sourceFilter: 'all',
    enableMd2: true,
    enableMd3: true,
  });
  assert.ok(withMd2And3.some((c) => c.source === 'md2'));
  assert.ok(withMd2And3.some((c) => c.source === 'md3'));

  const styles = filterMaterialStyleEntries({
    enableMd2: true,
    enableMd3: true,
  });
  assert.ok(styles.every((s) => !/\.css-[a-z0-9]+/i.test(s.name)));
  assert.ok(styles.some((s) => s.name === '.MuiButton-root'));
  assert.ok(styles.some((s) => s.name === 'mdc-button'));
  assert.ok(styles.some((s) => s.name === '--md-filled-button-container-color'));

  const treeWithMd3: typeof INITIAL_NODES = {
    ...INITIAL_NODES,
    root: {
      ...INITIAL_NODES.root,
      children: ['md3-btn', 'mui-btn'],
    },
    'md3-btn': {
      id: 'md3-btn',
      type: 'Button',
      name: 'MD3',
      content: 'Click',
      parentId: 'root',
      props: { className: '' },
      sourceLibrary: 'md3',
      materialMeta: { mdCustomTag: 'md-filled-button' },
      children: [],
    },
    'mui-btn': {
      id: 'mui-btn',
      type: 'Button',
      name: 'MUI',
      content: 'Save',
      parentId: 'root',
      props: { className: '' },
      sourceLibrary: 'mui-v9',
      materialMeta: {
        componentTag: 'Button',
        muiProps: { variant: 'contained', color: 'primary' },
        slotOverrides: { '.MuiButton-startIcon': 'marginRight: 8px;' },
      },
      children: [],
    },
  };

  const detected = detectUsedLibrariesInTree(treeWithMd3);
  assert.equal(detected.usesMuiV9, true);
  assert.equal(detected.usesMd2, false);
  assert.equal(detected.usesMd3, true);
  assert.ok(detected.md3Modules.includes('@material/web/button/filled-button.js'));

  const html = buildConditionalPlainHtmlDocument({
    nodes: treeWithMd3,
    themeVars: DEFAULT_THEME_VARS,
    sharedThemeCss: '',
  });
  assert.ok(html.includes('data-material-library="md3"'));
  assert.ok(!html.includes('data-material-library="md2"'));
  assert.ok(html.includes('<md-filled-button'));

  const jsx = generateMuiReactJsxExport(treeWithMd3, DEFAULT_THEME_VARS, true);
  assert.ok(jsx.includes("from '@mui/material'"));
  assert.ok(jsx.includes('<Button variant="contained" color="primary"'));
  assert.ok(jsx.includes('.MuiButton-startIcon'));
});

test('webpageImporter reconstructs HTML structure and inserts informative placeholders for missing logos, images, and JS widgets', async () => {
  const { parseHtmlToWebpageBlueprint } = await import('./webpageImporter.ts');

  const sampleHtml = `<!DOCTYPE html>
  <html>
    <head>
      <title>Acme Studio</title>
      <meta name="description" content="Sample design page" />
      <style>.hero { color: #2563eb; background: #f8fafc; }</style>
    </head>
    <body>
      <header>
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>
        <a href="/pricing">Pricing</a>
      </header>
      <main>
        <h1>Build faster UI</h1>
        <p>Visual builder with automatic placeholders.</p>
        <img src="/hero.png" alt="Hero preview" />
        <img alt="Missing banner" />
        <video src="/demo.mp4"></video>
        <div id="chart-root" class="chart-widget"></div>
      </main>
    </body>
  </html>`;

  const result = parseHtmlToWebpageBlueprint(sampleHtml, 'https://acme.example.com');
  assert.equal(result.title, 'Acme Studio');
  assert.equal(result.description, 'Sample design page');
  assert.ok(result.detectedThemeColors.includes('#2563eb'));
  assert.ok(result.stats.headings >= 1);
  assert.ok(result.stats.images >= 1);
  assert.ok(result.placeholders.length >= 3);
  assert.ok(result.placeholders.some((p) => p.kind === 'logo'));
  assert.ok(result.placeholders.some((p) => p.kind === 'image'));
  assert.ok(
    result.placeholders.some((p) => p.kind === 'media' || p.kind === 'widget')
  );
  assert.ok((result.blueprint.children || []).length >= 2);
});

test('projectStorage saves, updates, renames, deletes, and serializes/parses project files cleanly', async () => {
  const {
    buildProjectFileName,
    deleteSavedProject,
    parseImportedProjectJson,
    renameSavedProject,
    serializeProjectToFileContent,
    upsertSavedProject,
  } = await import('./projectStorage.ts');

  const { DEFAULT_THEME_VARS } = await import('../constants/editorDefaults.ts');
  const baseInput = {
    name: 'Portfolio  Landing ',
    description: 'Clean studio hero',
    nodes: INITIAL_NODES,
    themeVars: DEFAULT_THEME_VARS,
    seoMeta: { title: 'Portfolio', description: 'Hero', canonicalUrl: '' },
    sharedThemeCss: '.demo { color: red; }',
    tailwindVersion: 'v4' as const,
    bootstrapVersion: '5.2.3' as const,
    enableMd2: true,
    enableMd3: false,
    now: 1700000000000,
  };

  const firstSave = upsertSavedProject([], baseInput);
  assert.equal(firstSave.projects.length, 1);
  assert.equal(firstSave.saved.name, 'Portfolio Landing');
  assert.equal(firstSave.saved.nodeCount, Object.keys(INITIAL_NODES).length);

  // Overwrite existing project keeps createdAt & id, updates updatedAt & content
  const updatedSave = upsertSavedProject(firstSave.projects, {
    ...baseInput,
    id: firstSave.saved.id,
    name: 'Portfolio v2',
    enableMd3: true,
    now: 1700000005000,
  });
  assert.equal(updatedSave.projects.length, 1);
  assert.equal(updatedSave.saved.id, firstSave.saved.id);
  assert.equal(updatedSave.saved.createdAt, 1700000000000);
  assert.equal(updatedSave.saved.updatedAt, 1700000005000);
  assert.equal(updatedSave.saved.enableMd3, true);

  // Save as new adds second record
  const secondSave = upsertSavedProject(updatedSave.projects, {
    ...baseInput,
    id: null,
    name: 'SaaS Pricing',
    now: 1700000010000,
  });
  assert.equal(secondSave.projects.length, 2);

  // Rename & delete
  const renamed = renameSavedProject(
    secondSave.projects,
    firstSave.saved.id,
    'Portfolio Final',
    1700000015000
  );
  assert.equal(
    renamed.find((p) => p.id === firstSave.saved.id)?.name,
    'Portfolio Final'
  );
  const afterDelete = deleteSavedProject(renamed, secondSave.saved.id);
  assert.equal(afterDelete.length, 1);

  // Serialize -> Parse round-trip
  const serialized = serializeProjectToFileContent(afterDelete[0]);
  const parsed = parseImportedProjectJson(serialized);
  assert.ok(parsed);
  assert.equal(parsed?.name, 'Portfolio Final');
  assert.equal(parsed?.sharedThemeCss, '.demo { color: red; }');
  assert.equal(parsed?.enableMd2, true);
  assert.equal(buildProjectFileName('Łódź Studio v2!'), 'lodz-studio-v2.ui-project.json');
  assert.equal(parseImportedProjectJson('{"bad": true}'), null);
});

test('groupNodesIntoContainer wraps single or multiple selected nodes preserving order and parent layout classes', async () => {
  const { groupNodesIntoContainer } = await import('./editorLogic.ts');

  // Cannot group root alone
  const rootAttempt = groupNodesIntoContainer(INITIAL_NODES, ['root'], () => 'grp_0');
  assert.equal(rootAttempt.containerId, null);
  assert.equal(rootAttempt.nodes, INITIAL_NODES);

  // Single non-root node wraps in place inside hero-1 and inherits hero-1 flex layout
  const singleRes = groupNodesIntoContainer(
    INITIAL_NODES,
    ['heading-1'],
    () => 'grp_single'
  );
  assert.equal(singleRes.containerId, 'grp_single');
  const grpSingle = singleRes.nodes['grp_single'];
  assert.equal(grpSingle?.type, 'Container');
  assert.equal(grpSingle?.parentId, 'hero-1');
  assert.deepEqual(grpSingle?.children, ['heading-1']);
  assert.equal(singleRes.nodes['heading-1']?.parentId, 'grp_single');
  assert.ok(grpSingle?.props.className?.includes('flex'));
  assert.ok(grpSingle?.props.className?.includes('flex-col'));
  assert.deepEqual(singleRes.nodes['hero-1']?.children, [
    'badge-1',
    'grp_single',
    'text-1',
    'btn-1',
  ]);

  // Multi-select passed out of order preserves original DOM order & places container at first selected index
  const multiRes = groupNodesIntoContainer(
    INITIAL_NODES,
    ['btn-1', 'heading-1'],
    () => 'grp_multi'
  );
  assert.equal(multiRes.containerId, 'grp_multi');
  assert.deepEqual(multiRes.nodes['grp_multi']?.children, ['heading-1', 'btn-1']);
  assert.deepEqual(multiRes.nodes['hero-1']?.children, [
    'badge-1',
    'grp_multi',
    'text-1',
  ]);
  assert.equal(multiRes.nodes['heading-1']?.parentId, 'grp_multi');
  assert.equal(multiRes.nodes['btn-1']?.parentId, 'grp_multi');

  // Selecting both ancestor (hero-1) and descendant (heading-1) only groups ancestor, leaving subtree intact
  const nestedRes = groupNodesIntoContainer(
    INITIAL_NODES,
    ['hero-1', 'heading-1'],
    () => 'grp_nested'
  );
  assert.equal(nestedRes.containerId, 'grp_nested');
  assert.deepEqual(nestedRes.nodes['grp_nested']?.children, ['hero-1']);
  assert.equal(nestedRes.nodes['heading-1']?.parentId, 'hero-1');
});

test('TargetFramework persists in project records and generateHtmlExport emits semantic HTML5 landmarks when enabled', async () => {
  const { generateHtmlExport } = await import('./exportFormats.ts');
  const {
    parseImportedProjectJson,
    serializeProjectToFileContent,
    upsertSavedProject,
  } = await import('./projectStorage.ts');
  const { DEFAULT_THEME_VARS } = await import('../constants/editorDefaults.ts');

  const semanticHtml = generateHtmlExport(INITIAL_NODES, DEFAULT_THEME_VARS, undefined, {
    semanticHtml5: true,
  });
  assert.ok(semanticHtml.includes('<main class='));
  assert.ok(semanticHtml.includes('</main>'));
  assert.ok(semanticHtml.includes('<header class='));
  assert.ok(semanticHtml.includes('<h1 class='));
  assert.ok(semanticHtml.includes('</h1>'));

  // Default export without semanticHtml5 stays backward-compatible with div/h2
  const classicHtml = generateHtmlExport(INITIAL_NODES, DEFAULT_THEME_VARS);
  assert.ok(!classicHtml.includes('<main class='));
  assert.ok(classicHtml.includes('<h2 class='));

  // TargetFramework round-trips through SavedProjectRecord serialization
  const { saved } = upsertSavedProject([], {
    name: 'HTML5 Site',
    nodes: INITIAL_NODES,
    themeVars: DEFAULT_THEME_VARS,
    seoMeta: { title: 'HTML5 Site', description: '', canonicalUrl: '' },
    sharedThemeCss: '',
    tailwindVersion: 'v4',
    bootstrapVersion: '5.2.3',
    enableMd2: false,
    enableMd3: false,
    targetFramework: 'html5',
    now: 1700000020000,
  });
  assert.equal(saved.targetFramework, 'html5');
  const reparsed = parseImportedProjectJson(serializeProjectToFileContent(saved));
  assert.equal(reparsed?.targetFramework, 'html5');
});

test('smartGuides computes parent and sibling alignment snapping for drag and resize and updates Tailwind size tokens', async () => {
  const {
    applySizeClassesToClassName,
    computeDragSmartGuides,
    computeResizeSmartGuides,
  } = await import('./smartGuides.ts');

  const parentRect = { left: 0, top: 0, width: 600, height: 400 };
  const siblingRects = [
    { id: 'sib-1', left: 100, top: 60, width: 200, height: 80 },
  ];

  // Drag near parent horizontal center (centerX = 300): box width 100 -> left 253 has centerX 303 (delta -3)
  const dragCenter = computeDragSmartGuides(
    { left: 253, top: 180, width: 100, height: 40 },
    parentRect,
    siblingRects,
    6
  );
  assert.equal(dragCenter.snappedX, true);
  assert.equal(dragCenter.snappedRect.left, 250);
  assert.ok(
    dragCenter.guides.some(
      (g) => g.orientation === 'vertical' && g.source === 'parent' && g.kind === 'center'
    )
  );

  // Drag near sibling left (100) and top (60)
  const dragSibling = computeDragSmartGuides(
    { left: 104, top: 57, width: 120, height: 50 },
    parentRect,
    siblingRects,
    6
  );
  assert.equal(dragSibling.snappedX, true);
  assert.equal(dragSibling.snappedY, true);
  assert.equal(dragSibling.snappedRect.left, 100);
  assert.equal(dragSibling.snappedRect.top, 60);
  assert.ok(dragSibling.guides.some((g) => g.source === 'sibling' && g.orientation === 'vertical'));
  assert.ok(dragSibling.guides.some((g) => g.source === 'sibling' && g.orientation === 'horizontal'));

  // Resize right edge ('e') near sibling right edge (100 + 200 = 300)
  const resizeE = computeResizeSmartGuides(
    { left: 100, top: 160, width: 196, height: 50 },
    'e',
    parentRect,
    siblingRects,
    6
  );
  assert.equal(resizeE.snappedX, true);
  assert.equal(resizeE.snappedRect.width, 200);
  assert.ok(resizeE.guides.some((g) => g.orientation === 'vertical' && g.position === 300));

  // Resize corner ('se') snapping to parent bottom (400) and sibling right (300)
  const resizeSE = computeResizeSmartGuides(
    { left: 100, top: 200, width: 203, height: 196 },
    'se',
    parentRect,
    siblingRects,
    6
  );
  assert.equal(resizeSE.snappedX, true);
  assert.equal(resizeSE.snappedY, true);
  assert.equal(resizeSE.snappedRect.width, 200);
  assert.equal(resizeSE.snappedRect.height, 200);

  // Tailwind size class updater replaces existing w-*/h-* cleanly while preserving other utilities
  const updatedCls = applySizeClassesToClassName(
    'p-4 bg-white w-full h-32 rounded-xl border',
    320,
    180
  );
  assert.equal(updatedCls, 'p-4 bg-white rounded-xl border w-[320px] h-[180px]');
  const widthOnlyCls = applySizeClassesToClassName(updatedCls, 240, null);
  assert.equal(widthOnlyCls, 'p-4 bg-white rounded-xl border h-[180px] w-[240px]');

  // Runtime arbitrary size CSS generator emits valid deduplicated rules for w-[Npx] / h-[Npx]
  const { buildArbitrarySizeCssRules } = await import('./smartGuides.ts');
  const sizeCss = buildArbitrarySizeCssRules({
    a: { props: { className: 'px-4 w-[216px] h-[44px]' } },
    b: { props: { className: 'w-[216px] bg-blue-600' } },
  });
  assert.ok(sizeCss.includes('.w-\\[216px\\] { width: 216px !important; }'));
  assert.ok(sizeCss.includes('.h-\\[44px\\] { height: 44px !important; }'));
  assert.equal(sizeCss.split('\n').length, 2);
});

test('Element Metadata normalizes data-*/ARIA attributes, updates tree immutably, and exports into JSX and HTML', async () => {
  const {
    normalizeMetadataAttrName,
    setNodeHtmlAttrInTree,
    removeNodeHtmlAttrInTree,
    getSafeDomMetadataAttrs,
  } = await import('./elementMetadata.ts');
  const { generateHtmlExport } = await import('./exportFormats.ts');

  // Name normalization & validation
  assert.equal(normalizeMetadataAttrName('track id', 'data').name, 'data-track-id');
  assert.equal(normalizeMetadataAttrName('data-testid', 'data').name, 'data-testid');
  assert.ok(normalizeMetadataAttrName('data-node-id', 'data').error);
  assert.ok(normalizeMetadataAttrName('   ', 'data').error);
  assert.equal(normalizeMetadataAttrName('describedby', 'aria').name, 'aria-describedby');
  assert.equal(normalizeMetadataAttrName('role', 'aria').name, 'role');
  assert.ok(normalizeMetadataAttrName('aria-!!!', 'aria').error);

  // Set attributes on btn-1
  let next = setNodeHtmlAttrInTree(INITIAL_NODES, 'btn-1', 'aria-label', 'Start "Free" Trial');
  next = setNodeHtmlAttrInTree(next, 'btn-1', 'data-track-id', 'hero-cta');
  next = setNodeHtmlAttrInTree(next, 'btn-1', 'role', 'button');

  assert.equal(next['btn-1'].htmlAttrs?.['aria-label'], 'Start "Free" Trial');
  assert.equal(next['btn-1'].htmlAttrs?.['data-track-id'], 'hero-cta');
  assert.equal(INITIAL_NODES['btn-1'].htmlAttrs, undefined);

  // Live DOM safe attrs helper excludes reserved keys
  const safeDom = getSafeDomMetadataAttrs({
    ...next['btn-1'].htmlAttrs,
    'data-node-id': 'hijack',
  });
  assert.equal(safeDom['data-track-id'], 'hero-cta');
  assert.equal(safeDom['aria-label'], 'Start "Free" Trial');
  assert.equal(safeDom['data-node-id'], undefined);

  // Exported React JSX (pretty + minified) includes data-* and ARIA attributes
  const prettyJsx = generateReactJSX(next, undefined, 'pretty');
  assert.ok(prettyJsx.includes('aria-label="Start &quot;Free&quot; Trial"'));
  assert.ok(prettyJsx.includes('data-track-id="hero-cta"'));
  assert.ok(prettyJsx.includes('role="button"'));

  const minJsx = generateReactJSX(next, undefined, 'minified');
  assert.ok(minJsx.includes('aria-label="Start &quot;Free&quot; Trial"'));
  assert.ok(minJsx.includes('data-track-id="hero-cta"'));

  // Exported HTML5 includes data-* and ARIA attributes
  const html = generateHtmlExport(next, [], undefined, { semanticHtml5: true });
  assert.ok(html.includes('aria-label="Start &quot;Free&quot; Trial"'));
  assert.ok(html.includes('data-track-id="hero-cta"'));
  assert.ok(html.includes('role="button"'));

  // Removing attributes cleans up htmlAttrs when empty
  let cleaned = removeNodeHtmlAttrInTree(next, 'btn-1', 'aria-label');
  cleaned = removeNodeHtmlAttrInTree(cleaned, 'btn-1', 'data-track-id');
  cleaned = removeNodeHtmlAttrInTree(cleaned, 'btn-1', 'role');
  assert.equal(cleaned['btn-1'].htmlAttrs, undefined);
});

test('Animation presets apply Tailwind transition/animation classes cleanly and emit used keyframes in HTML export', async () => {
  const {
    ANIMATION_PRESETS,
    applyAnimationPresetToClassName,
    detectActiveAnimationPresetId,
    buildUsedAnimationKeyframesCss,
  } = await import('./elementMetadata.ts');
  const { generateHtmlExport } = await import('./exportFormats.ts');

  assert.ok(ANIMATION_PRESETS.some((p) => p.id === 'scale-on-hover'));
  assert.ok(ANIMATION_PRESETS.some((p) => p.id === 'fade-in'));

  const base = 'px-5 py-2.5 bg-blue-600 text-white rounded-lg';
  const scaled = applyAnimationPresetToClassName(base, 'scale-on-hover');
  assert.equal(
    scaled,
    'px-5 py-2.5 bg-blue-600 text-white rounded-lg transition-transform duration-200 ease-out hover:scale-105'
  );
  assert.equal(detectActiveAnimationPresetId(scaled), 'scale-on-hover');

  // Switching to fade-in replaces prior transition/hover tokens without touching base styles
  const faded = applyAnimationPresetToClassName(scaled, 'fade-in');
  assert.equal(faded, 'px-5 py-2.5 bg-blue-600 text-white rounded-lg animate-fade-in');
  assert.equal(detectActiveAnimationPresetId(faded), 'fade-in');

  // Clearing preset removes all animation/transition tokens
  const cleared = applyAnimationPresetToClassName(faded, null);
  assert.equal(cleared, base);
  assert.equal(detectActiveAnimationPresetId(cleared), null);

  // Used keyframes CSS is injected into standalone HTML export only when used
  assert.equal(buildUsedAnimationKeyframesCss(INITIAL_NODES), '');
  const withFadeNode = {
    ...INITIAL_NODES,
    'btn-1': {
      ...INITIAL_NODES['btn-1'],
      props: {
        ...INITIAL_NODES['btn-1'].props,
        className: faded,
      },
    },
  };
  const keyframeCss = buildUsedAnimationKeyframesCss(withFadeNode);
  assert.ok(keyframeCss.includes('@keyframes studioFadeIn'));
  assert.ok(keyframeCss.includes('.animate-fade-in'));
  const exportedHtml = generateHtmlExport(withFadeNode);
  assert.ok(exportedHtml.includes('@keyframes studioFadeIn'));
});

test('UI Library filters components, describes target accurately, and inserts cleanly at selected container or leaf node', async () => {
  const {
    UI_LIBRARY_COMPONENTS,
    countBlueprintNodes,
    describeLibraryInsertTarget,
    filterLibraryComponents,
    insertLibraryComponentAtSelection,
  } = await import('./uiLibrary.ts');
  const { generateHtmlExport } = await import('./exportFormats.ts');

  assert.ok(UI_LIBRARY_COMPONENTS.length >= 8);

  // Category & query filtering
  const formItems = filterLibraryComponents(UI_LIBRARY_COMPONENTS, 'forms', '');
  assert.ok(formItems.length >= 2);
  assert.ok(formItems.every((item) => item.category === 'forms'));

  const kpiMatches = filterLibraryComponents(UI_LIBRARY_COMPONENTS, 'all', 'kpi');
  assert.ok(kpiMatches.some((item) => item.id === 'lib-metric-card'));
  assert.ok(kpiMatches.some((item) => item.id === 'lib-kpi-strip'));

  const diacriticMatch = filterLibraryComponents(
    UI_LIBRARY_COMPONENTS,
    'all',
    'sciezka'
  );
  assert.ok(diacriticMatch.some((item) => item.id === 'lib-breadcrumbs'));

  // Target description for container vs leaf node
  const heroTarget = describeLibraryInsertTarget(INITIAL_NODES, 'hero-1');
  assert.equal(heroTarget.mode, 'inside');
  assert.equal(heroTarget.parentId, 'hero-1');

  const titleTarget = describeLibraryInsertTarget(INITIAL_NODES, 'heading-1');
  assert.equal(titleTarget.mode, 'after');
  assert.equal(titleTarget.parentId, 'hero-1');
  assert.equal(titleTarget.anchorId, 'heading-1');

  // Insert inside a selected Container
  let seq = 1;
  const navbarItem = UI_LIBRARY_COMPONENTS.find((i) => i.id === 'lib-navbar')!;
  const beforeHeroLen = INITIAL_NODES['hero-1'].children.length;
  const insideRes = insertLibraryComponentAtSelection(
    INITIAL_NODES,
    'hero-1',
    navbarItem.blueprint,
    () => `lib_${seq++}`
  );
  assert.ok(insideRes.createdId);
  assert.equal(INITIAL_NODES['hero-1'].children.length, beforeHeroLen); // immutable
  assert.equal(
    insideRes.nodes['hero-1'].children[
      insideRes.nodes['hero-1'].children.length - 1
    ],
    insideRes.createdId
  );
  assert.equal(insideRes.nodes[insideRes.createdId!].parentId, 'hero-1');
  assert.equal(
    insideRes.nodes[insideRes.createdId!].htmlAttrs?.role,
    'navigation'
  );
  assert.equal(
    Object.keys(insideRes.nodes).length - Object.keys(INITIAL_NODES).length,
    countBlueprintNodes(navbarItem.blueprint)
  );

  // Insert immediately after a selected leaf node inside its parent
  const alertItem = UI_LIBRARY_COMPONENTS.find((i) => i.id === 'lib-info-alert')!;
  const afterLeafRes = insertLibraryComponentAtSelection(
    INITIAL_NODES,
    'heading-1',
    alertItem.blueprint,
    () => `leaf_${seq++}`
  );
  assert.ok(afterLeafRes.createdId);
  const heroChildren = afterLeafRes.nodes['hero-1'].children;
  const titleIdx = heroChildren.indexOf('heading-1');
  assert.equal(heroChildren[titleIdx + 1], afterLeafRes.createdId);
  assert.equal(afterLeafRes.nodes[afterLeafRes.createdId!].parentId, 'hero-1');

  // Inserted component exports cleanly to both React JSX and HTML5
  const jsx = generateReactJSX(afterLeafRes.nodes);
  assert.ok(jsx.includes('Dostępna nowa wersja systemu'));
  assert.ok(jsx.includes('role="status"'));
  const html = generateHtmlExport(afterLeafRes.nodes);
  assert.ok(html.includes('Dostępna nowa wersja systemu'));
  assert.ok(html.includes('role="status"'));
});

test('alignSelectedNodesInTree, centerSelectedNodesInTree, clearSelectedNodesAlignmentInTree, and distributeSpaceInTree handle single and multi-select alignment & distribution', () => {
  // Single node horizontal & vertical alignment inside flex-col hero-1
  const rightAligned = alignSelectedNodesInTree(
    INITIAL_NODES,
    ['btn-1'],
    'horizontal',
    'right'
  );
  assert.ok((rightAligned['btn-1'].props.className || '').includes('self-end'));
  assert.equal(
    (INITIAL_NODES['btn-1'].props.className || '').includes('self-end'),
    false
  );

  const midRightAligned = alignSelectedNodesInTree(
    rightAligned,
    ['btn-1'],
    'vertical',
    'middle'
  );
  assert.ok((midRightAligned['btn-1'].props.className || '').includes('my-auto'));

  const singleSummary = getMultiAlignmentSummary(midRightAligned, ['btn-1']);
  assert.equal(singleSummary.canAlign, true);
  assert.equal(singleSummary.horizontal, 'right');
  assert.equal(singleSummary.vertical, 'middle');
  assert.equal(singleSummary.hasAnyAlignment, true);

  // Multi-select alignment applies to all selected siblings
  const multiCentered = alignSelectedNodesInTree(
    INITIAL_NODES,
    ['heading-1', 'btn-1'],
    'horizontal',
    'center'
  );
  assert.ok(
    (multiCentered['heading-1'].props.className || '').includes('self-center')
  );
  assert.ok(
    (multiCentered['btn-1'].props.className || '').includes('self-center')
  );

  const multiSummary = getMultiAlignmentSummary(multiCentered, [
    'heading-1',
    'btn-1',
  ]);
  assert.equal(multiSummary.canAlign, true);
  assert.equal(multiSummary.horizontal, 'center');
  assert.equal(multiSummary.alignableIds.length, 2);

  // Center both axes & clear alignment
  const centeredBoth = centerSelectedNodesInTree(INITIAL_NODES, [
    'heading-1',
    'btn-1',
  ]);
  assert.ok((centeredBoth['btn-1'].props.className || '').includes('self-center'));
  assert.ok((centeredBoth['btn-1'].props.className || '').includes('my-auto'));

  const cleared = clearSelectedNodesAlignmentInTree(centeredBoth, [
    'heading-1',
    'btn-1',
  ]);
  assert.equal(
    getMultiAlignmentSummary(cleared, ['heading-1', 'btn-1']).hasAnyAlignment,
    false
  );

  // Distribute Space target resolution for single child, container, and multi-select siblings
  const distTarget = resolveDistributeTarget(INITIAL_NODES, ['btn-1']);
  assert.ok(distTarget);
  assert.equal(distTarget.containerId, 'hero-1');
  assert.equal(distTarget.childCount, 4);

  const distMultiTarget = resolveDistributeTarget(INITIAL_NODES, [
    'heading-1',
    'btn-1',
  ]);
  assert.ok(distMultiTarget);
  assert.equal(distMultiTarget.containerId, 'hero-1');
  assert.equal(distMultiTarget.isMultiSelectScope, true);

  // Distribute horizontal sets flex-row + justify-between
  const distH = distributeSpaceInTree(INITIAL_NODES, ['btn-1'], 'horizontal');
  const heroH = distH['hero-1'].props.className || '';
  assert.ok(heroH.includes('flex-row'));
  assert.ok(heroH.includes('justify-between'));
  assert.equal(detectActiveDistributeMode(heroH), 'horizontal');

  // Distribute vertical sets flex-col + justify-between + min-h fallback
  const distV = distributeSpaceInTree(distH, ['btn-1'], 'vertical');
  const heroV = distV['hero-1'].props.className || '';
  assert.ok(heroV.includes('flex-col'));
  assert.ok(heroV.includes('justify-between'));
  assert.equal(detectActiveDistributeMode(heroV), 'vertical');

  // Distribute evenly sets justify-evenly
  const distE = distributeSpaceInTree(distV, ['heading-1', 'btn-1'], 'evenly');
  const heroE = distE['hero-1'].props.className || '';
  assert.ok(heroE.includes('justify-evenly'));
  assert.equal(detectActiveDistributeMode(heroE), 'evenly');

  // Clear distribution removes justify-evenly
  const distCleared = distributeSpaceInTree(distE, ['btn-1'], 'clear');
  assert.equal(
    detectActiveDistributeMode(distCleared['hero-1'].props.className || ''),
    ''
  );
});

test('toggleNodeLockInTree, isNodeLockedInTree, and filterUnlockedSelectionIds enforce cascading lock protection', () => {
  // Root cannot be locked
  const afterRootAttempt = toggleNodeLockInTree(INITIAL_NODES, 'root');
  assert.equal(afterRootAttempt, INITIAL_NODES);
  assert.equal(isNodeLockedInTree(afterRootAttempt, 'root'), false);

  // Locking a leaf node marks only that node locked and excludes it from alignment & selection
  const lockedBtn = toggleNodeLockInTree(INITIAL_NODES, 'btn-1');
  assert.equal(lockedBtn['btn-1'].locked, true);
  assert.equal(isNodeLockedInTree(lockedBtn, 'btn-1'), true);
  assert.equal(isNodeLockedInTree(lockedBtn, 'heading-1'), false);
  assert.deepEqual(filterUnlockedSelectionIds(lockedBtn, ['btn-1']), ['root']);
  assert.deepEqual(
    filterUnlockedSelectionIds(lockedBtn, ['heading-1', 'btn-1']),
    ['heading-1']
  );

  // Alignment skips locked nodes
  const attemptAlignLocked = alignSelectedNodesInTree(
    lockedBtn,
    ['btn-1'],
    'horizontal',
    'right'
  );
  assert.equal(attemptAlignLocked, lockedBtn);

  // Locking a container cascades lock state to all descendants
  const lockedHero = toggleNodeLockInTree(INITIAL_NODES, 'hero-1');
  assert.equal(isNodeLockedInTree(lockedHero, 'hero-1'), true);
  assert.equal(isNodeLockedInTree(lockedHero, 'heading-1'), true);
  assert.equal(isNodeLockedInTree(lockedHero, 'btn-1'), true);
  assert.deepEqual(
    filterUnlockedSelectionIds(lockedHero, ['heading-1', 'btn-1']),
    ['root']
  );
  // Locked container cannot be distributed
  assert.equal(resolveDistributeTarget(lockedHero, ['hero-1']), null);

  // Toggling again unlocks the container and restores descendants
  const unlockedHero = toggleNodeLockInTree(lockedHero, 'hero-1');
  assert.equal(unlockedHero['hero-1'].locked, undefined);
  assert.equal(isNodeLockedInTree(unlockedHero, 'hero-1'), false);
  assert.equal(isNodeLockedInTree(unlockedHero, 'btn-1'), false);
});

test('Variant Library swaps style and structure presets cleanly across node types and respects locked nodes', () => {
  // Every node type has curated presets
  assert.ok(getVariantLibraryForType('Button').length >= 6);
  assert.ok(getVariantLibraryForType('Container').length >= 6);
  assert.ok(getVariantLibraryForType('Heading').length >= 3);
  assert.ok(getVariantLibraryForType('Text').length >= 3);
  assert.ok(getVariantLibraryForType('Grid').length >= 3);
  assert.ok(getVariantLibraryForType('Input').length >= 3);

  // Swap Button from primary -> outline -> secondary -> pill-cta
  const outlineTree = applyVariantLibraryPresetInTree(
    INITIAL_NODES,
    ['btn-1'],
    'outline'
  );
  assert.equal(outlineTree['btn-1'].variant, 'outline');
  const outlineCls = outlineTree['btn-1'].props.className || '';
  assert.ok(outlineCls.includes('bg-white'));
  assert.ok(outlineCls.includes('border-slate-300'));
  assert.ok(outlineCls.includes('px-5'));
  assert.ok(outlineCls.includes('py-2.5'));
  assert.ok(outlineCls.includes('rounded-lg'));
  assert.ok(outlineCls.includes('text-sm'));
  assert.equal(outlineCls.includes('bg-blue-600'), false);
  assert.equal(
    detectActiveVariantPresetId('Button', outlineTree['btn-1'].variant, outlineCls),
    'outline'
  );

  const secondaryTree = applyVariantLibraryPresetInTree(
    outlineTree,
    ['btn-1'],
    'secondary'
  );
  assert.equal(secondaryTree['btn-1'].variant, 'secondary');
  assert.ok((secondaryTree['btn-1'].props.className || '').includes('bg-slate-100'));

  const pillTree = applyVariantLibraryPresetInTree(
    secondaryTree,
    ['btn-1'],
    'pill-cta'
  );
  assert.equal(pillTree['btn-1'].variant, 'pill-cta');
  assert.ok((pillTree['btn-1'].props.className || '').includes('rounded-full'));
  assert.equal((pillTree['btn-1'].props.className || '').includes('rounded-lg'), false);

  // Swap Container structure preset: flex-col -> 2-column grid
  const gridHeroTree = applyVariantLibraryPresetInTree(
    INITIAL_NODES,
    ['hero-1'],
    'split-two-col'
  );
  const gridHeroCls = gridHeroTree['hero-1'].props.className || '';
  assert.equal(gridHeroTree['hero-1'].variant, 'split-two-col');
  assert.ok(gridHeroCls.includes('grid'));
  assert.ok(gridHeroCls.includes('grid-cols-2'));
  assert.equal(gridHeroCls.includes('flex-col'), false);

  // Locked node is skipped safely
  const lockedBtn = toggleNodeLockInTree(INITIAL_NODES, 'btn-1');
  const afterLockedSwap = applyVariantLibraryPresetInTree(
    lockedBtn,
    ['btn-1'],
    'destructive'
  );
  assert.equal(afterLockedSwap, lockedBtn);

  // Clear variant resets variant tag to undefined
  const clearedVariant = applyVariantLibraryPresetInTree(
    outlineTree,
    ['btn-1'],
    ''
  );
  assert.equal(clearedVariant['btn-1'].variant, undefined);
});

test('generateSelectedNodeExportPreview outputs isolated raw JSX and HTML strictly for selected nodes', () => {
  // Leaf node JSX preview: strictly button, no page wrapper, no sibling text
  const btnJsx = generateSelectedNodeExportPreview(INITIAL_NODES, ['btn-1'], {
    format: 'jsx',
    minified: false,
  });
  assert.equal(btnJsx.nodeName, 'Przycisk CTA');
  assert.equal(btnJsx.nodeType, 'Button');
  assert.equal(btnJsx.descendantCount, 0);
  assert.ok(btnJsx.code.startsWith('<button type="button" className="'));
  assert.ok(btnJsx.code.includes('Rozpocznij projekt</button>'));
  assert.equal(btnJsx.code.includes('export default function'), false);
  assert.equal(btnJsx.code.includes('Zbuduj interfejs React wizualnie'), false);

  // Leaf node HTML preview: uses class="..." and excludes <!DOCTYPE html>
  const btnHtml = generateSelectedNodeExportPreview(INITIAL_NODES, ['btn-1'], {
    format: 'html',
    minified: false,
  });
  assert.ok(btnHtml.code.startsWith('<button type="button" class="'));
  assert.equal(btnHtml.code.includes('className='), false);
  assert.equal(btnHtml.code.includes('<!DOCTYPE html>'), false);

  // Container node preview includes subtree and honors semanticHtml5
  const heroHtmlSemantic = generateSelectedNodeExportPreview(
    INITIAL_NODES,
    ['hero-1'],
    {
      format: 'html',
      minified: false,
      semanticHtml5: true,
    }
  );
  assert.equal(heroHtmlSemantic.descendantCount, 4);
  assert.ok(heroHtmlSemantic.code.startsWith('<header class="'));
  assert.ok(heroHtmlSemantic.code.includes('<h1 class="'));
  assert.ok(heroHtmlSemantic.code.includes('Rozpocznij projekt</button>'));
  assert.ok(heroHtmlSemantic.lineCount >= 6);

  // Minified HTML collapses to 1 line
  const heroHtmlMin = generateSelectedNodeExportPreview(
    INITIAL_NODES,
    ['hero-1'],
    {
      format: 'html',
      minified: true,
      semanticHtml5: false,
    }
  );
  assert.equal(heroHtmlMin.lineCount, 1);
  assert.ok(heroHtmlMin.code.startsWith('<div class="'));
  assert.ok(heroHtmlMin.code.endsWith('</div>'));

  // Multi-select JSX wraps selected nodes in React fragment
  const multiJsx = generateSelectedNodeExportPreview(
    INITIAL_NODES,
    ['heading-1', 'btn-1'],
    {
      format: 'jsx',
      minified: false,
    }
  );
  assert.equal(multiJsx.selectedCount, 2);
  assert.ok(multiJsx.code.startsWith('<>\n'));
  assert.ok(multiJsx.code.includes('Zbuduj interfejs React wizualnie'));
  assert.ok(multiJsx.code.includes('Rozpocznij projekt'));
  assert.ok(multiJsx.code.endsWith('\n</>'));

  // Markup tokenizer reconstructs line verbatim
  const sampleLine = '<button type="button" className="px-4">Click</button>';
  const tokens = tokenizeMarkupLine(sampleLine);
  assert.equal(tokens.map((t) => t.text).join(''), sampleLine);
  assert.ok(tokens.some((t) => t.kind === 'tag' && t.text === 'button'));
  assert.ok(tokens.some((t) => t.kind === 'attr' && t.text === 'className'));
  assert.ok(tokens.some((t) => t.kind === 'string' && t.text === '"px-4"'));
});

test('Variant Library Save as New Variant creates, persists/normalizes, applies, and deletes reusable custom presets', () => {
  // Rejects blank names
  assert.equal(createCustomVariantPreset(INITIAL_NODES['btn-1'], '   '), null);

  // Customize btn-1 styling and save as a new custom variant
  const styledTree = updateNodeInTree(
    INITIAL_NODES,
    'btn-1',
    'className',
    'px-6 py-3 rounded-full bg-emerald-600 text-white hover:bg-emerald-700 shadow-lg font-semibold text-sm',
    true
  );

  const customPreset = createCustomVariantPreset(
    styledTree['btn-1'],
    'Emerald Pill CTA',
    'Główny przycisk kampanii',
    () => 'custom-emerald-pill'
  );
  assert.ok(customPreset);
  assert.equal(customPreset.id, 'custom-emerald-pill');
  assert.equal(customPreset.isCustom, true);
  assert.ok(customPreset.swatchClass.includes('bg-emerald-600'));
  assert.ok(customPreset.swatchClass.includes('rounded-full'));

  const customMap = addCustomVariantToMap({}, 'Button', customPreset);
  assert.ok(
    getVariantLibraryForType('Button', customMap).some(
      (p) => p.id === 'custom-emerald-pill'
    )
  );

  // Round-trip normalization handles valid + ignores malformed entries
  const normalized = normalizeCustomVariantsMap({
    ...customMap,
    InvalidType: [{ id: 'x', label: 'Bad' }],
    Button: [...(customMap.Button || []), { id: '', label: 'Invalid' }],
  });
  assert.equal(normalized.Button?.length, 1);
  assert.equal(normalized.Button?.[0].id, 'custom-emerald-pill');

  // Add a second default button and apply the saved custom variant to it
  const added = addNodeToTree(INITIAL_NODES, 'hero-1', 'Button', () => 'btn-2');
  const appliedToSecond = applyVariantLibraryPresetInTree(
    added.nodes,
    ['btn-2'],
    'custom-emerald-pill',
    normalized
  );
  const secondBtnCls = appliedToSecond['btn-2'].props.className || '';
  assert.equal(appliedToSecond['btn-2'].variant, 'custom-emerald-pill');
  assert.ok(secondBtnCls.includes('bg-emerald-600'));
  assert.ok(secondBtnCls.includes('rounded-full'));
  assert.equal(secondBtnCls.includes('bg-blue-600'), false);
  assert.equal(
    detectActiveVariantPresetId(
      'Button',
      appliedToSecond['btn-2'].variant,
      secondBtnCls,
      normalized
    ),
    'custom-emerald-pill'
  );

  // Deleting custom variant removes it immutably
  const afterDelete = deleteCustomVariantFromMap(
    normalized,
    'Button',
    'custom-emerald-pill'
  );
  assert.equal(afterDelete.Button?.length, 0);
  assert.equal(normalized.Button?.length, 1);
});

test('Bulk Distribution distributes spacing evenly horizontally and vertically for multiple selected nodes', () => {
  // Single selection cannot bulk distribute
  const singleInfo = resolveBulkDistributeInfo(INITIAL_NODES, ['btn-1']);
  assert.equal(singleInfo.canBulkDistribute, false);

  // Multi-select of 2+ unlocked siblings inside hero-1 enables bulk distribution
  const multiInfo = resolveBulkDistributeInfo(INITIAL_NODES, [
    'heading-1',
    'btn-1',
  ]);
  assert.equal(multiInfo.canBulkDistribute, true);
  assert.equal(multiInfo.selectedCount, 2);
  assert.equal(multiInfo.sharedParentId, 'hero-1');

  // Add conflicting auto-margin on btn-1 to verify it gets cleared during horizontal bulk distribute
  const withMargin = updateNodeInTree(
    INITIAL_NODES,
    'btn-1',
    'className',
    `${INITIAL_NODES['btn-1'].props.className || ''} ml-auto`,
    true
  );

  const bulkH = bulkDistributeSelectedNodesInTree(
    withMargin,
    ['heading-1', 'btn-1'],
    'horizontal',
    { gapClass: 'gap-6' }
  );
  const heroHCls = bulkH['hero-1'].props.className || '';
  assert.ok(heroHCls.includes('flex-row'));
  assert.ok(heroHCls.includes('justify-evenly'));
  assert.ok(heroHCls.includes('gap-6'));
  assert.equal((bulkH['btn-1'].props.className || '').includes('ml-auto'), false);
  assert.equal(detectActiveBulkDistributeAxis(heroHCls), 'horizontal');

  // Switch to vertical even distribution
  const bulkV = bulkDistributeSelectedNodesInTree(
    bulkH,
    ['heading-1', 'btn-1'],
    'vertical',
    { gapClass: 'gap-8' }
  );
  const heroVCls = bulkV['hero-1'].props.className || '';
  assert.ok(heroVCls.includes('flex-col'));
  assert.ok(heroVCls.includes('justify-evenly'));
  assert.ok(heroVCls.includes('gap-8'));
  assert.ok(heroVCls.includes('min-h-[320px]'));
  assert.equal(detectActiveBulkDistributeAxis(heroVCls), 'vertical');

  // Clear bulk distribution removes justify-evenly
  const bulkCleared = bulkDistributeSelectedNodesInTree(
    bulkV,
    ['heading-1', 'btn-1'],
    'clear'
  );
  assert.equal(
    detectActiveBulkDistributeAxis(bulkCleared['hero-1'].props.className || ''),
    ''
  );

  // Locked parent rejects bulk distribution
  const lockedHero = toggleNodeLockInTree(INITIAL_NODES, 'hero-1');
  assert.equal(
    resolveBulkDistributeInfo(lockedHero, ['heading-1', 'btn-1'])
      .canBulkDistribute,
    false
  );
  assert.equal(
    bulkDistributeSelectedNodesInTree(
      lockedHero,
      ['heading-1', 'btn-1'],
      'horizontal'
    ),
    lockedHero
  );
});

test('Auto-Layout analyzes container children count and dimensions, applies Flexbox classes cleanly, and respects locks', async () => {
  const {
    analyzeContainerAutoLayout,
    applyAutoLayoutClasses,
    applyAutoLayoutToContainerInTree,
  } = await import('./autoLayout.ts');
  const { toggleNodeLockInTree } = await import('./alignAndLock.ts');

  // 1. Default hero-1 (Badge + Heading + Text + Button — editorial stack) -> flex-col justify-center items-center gap-4
  const heroAnalysis = analyzeContainerAutoLayout(INITIAL_NODES, 'hero-1');
  assert.equal(heroAnalysis.canApply, true);
  assert.equal(heroAnalysis.visibleChildCount, 4);
  assert.equal(heroAnalysis.direction, 'flex-col');
  assert.equal(heroAnalysis.justify, 'justify-center');
  assert.equal(heroAnalysis.align, 'items-center');
  assert.equal(heroAnalysis.gap, 'gap-4');

  const appliedHero = applyAutoLayoutToContainerInTree(INITIAL_NODES, 'hero-1');
  const heroCls = appliedHero['hero-1'].props.className || '';
  assert.ok(heroCls.includes('flex'));
  assert.ok(heroCls.includes('flex-col'));
  assert.ok(heroCls.includes('justify-center'));
  assert.ok(heroCls.includes('items-center'));
  assert.ok(heroCls.includes('gap-4'));
  // Visual styles preserved from original hero-1
  const origVisualTokens = (INITIAL_NODES['hero-1'].props.className || '')
    .split(/\s+/)
    .filter((t) => /^(p-|px-|py-|bg-|border|rounded|shadow)/.test(t));
  assert.ok(origVisualTokens.length > 0);
  for (const token of origVisualTokens) {
    assert.ok(heroCls.includes(token), `Expected visual token "${token}" to be preserved`);
  }

  // 2. Empty container -> centered ready-to-drop flex-col justify-center items-center gap-4
  const emptyRes = addNodeToTree(INITIAL_NODES, 'root', 'Container', () => 'empty-box');
  const emptyAnalysis = analyzeContainerAutoLayout(emptyRes.nodes, 'empty-box');
  assert.equal(emptyAnalysis.visibleChildCount, 0);
  assert.equal(emptyAnalysis.classSummary, 'flex flex-col justify-center items-center gap-4');

  // 3. Compact 3-button row -> horizontal flex-row flex-wrap justify-center items-center gap-4
  let tree = emptyRes.nodes;
  for (let i = 1; i <= 3; i++) {
    tree = addNodeToTree(tree, 'empty-box', 'Button', () => `compact-btn-${i}`).nodes;
  }
  const compactAnalysis = analyzeContainerAutoLayout(tree, 'empty-box');
  assert.equal(compactAnalysis.visibleChildCount, 3);
  assert.equal(compactAnalysis.direction, 'flex-row');
  assert.equal(compactAnalysis.wrap, true);
  assert.equal(compactAnalysis.justify, 'justify-center');
  assert.equal(compactAnalysis.align, 'items-center');
  assert.equal(compactAnalysis.gap, 'gap-4');

  // 4. DOM measurements override inferred dimensions (e.g. wide elements force vertical stack)
  const domForcedStack = analyzeContainerAutoLayout(tree, 'empty-box', {
    'compact-btn-1': { width: 420, height: 110 },
    'compact-btn-2': { width: 420, height: 110 },
    'compact-btn-3': { width: 420, height: 110 },
  });
  assert.equal(domForcedStack.measurementSource, 'dom');
  assert.equal(domForcedStack.avgWidth, 420);
  assert.equal(domForcedStack.direction, 'flex-col');

  // 5. Dense 5+ compact children tighten spacing to gap-3
  for (let i = 4; i <= 5; i++) {
    tree = addNodeToTree(tree, 'empty-box', 'Button', () => `compact-btn-${i}`).nodes;
  }
  const denseAnalysis = analyzeContainerAutoLayout(tree, 'empty-box');
  assert.equal(denseAnalysis.visibleChildCount, 5);
  assert.equal(denseAnalysis.gap, 'gap-3');

  // 6. Conflicting Grid & old Flex classes are replaced while preserving colors/padding/border
  const cleaned = applyAutoLayoutClasses(
    'p-6 bg-slate-50 border rounded-xl grid grid-cols-1 md:grid-cols-3 gap-8 items-start',
    ['flex', 'flex-row', 'justify-between', 'items-center', 'gap-4']
  );
  assert.ok(cleaned.includes('p-6'));
  assert.ok(cleaned.includes('bg-slate-50'));
  assert.ok(cleaned.includes('flex-row'));
  assert.ok(cleaned.includes('justify-between'));
  assert.ok(cleaned.includes('gap-4'));
  assert.equal(cleaned.includes('grid-cols-1'), false);
  assert.equal(cleaned.includes('md:grid-cols-3'), false);
  assert.equal(cleaned.includes('gap-8'), false);
  assert.equal(cleaned.includes('items-start'), false);

  // 7. Quick presets and locked container guard
  const rowPresetTree = applyAutoLayoutToContainerInTree(INITIAL_NODES, 'hero-1', {
    preset: 'space-between-row',
  });
  assert.ok((rowPresetTree['hero-1'].props.className || '').includes('justify-between'));
  assert.ok((rowPresetTree['hero-1'].props.className || '').includes('flex-row'));

  const lockedHero = toggleNodeLockInTree(INITIAL_NODES, 'hero-1');
  assert.equal(analyzeContainerAutoLayout(lockedHero, 'hero-1').canApply, false);
  assert.equal(applyAutoLayoutToContainerInTree(lockedHero, 'hero-1'), lockedHero);

  // 8. Non-container node rejects Auto-Layout
  assert.equal(analyzeContainerAutoLayout(INITIAL_NODES, 'btn-1').canApply, false);
  assert.equal(applyAutoLayoutToContainerInTree(INITIAL_NODES, 'btn-1'), INITIAL_NODES);
});

test('Library visual thumbnail profiles cover every UI_LIBRARY_COMPONENTS blueprint with valid Tailwind scaling classes', async () => {
  const { UI_LIBRARY_COMPONENTS } = await import('./uiLibrary.ts');
  const { getLibraryThumbnailProfile } = await import('./libraryPreview.ts');
  const { LUCIDE_ICON_MAP } = await import('../constants/lucideIcons.ts');

  assert.ok(UI_LIBRARY_COMPONENTS.length >= 10);

  const collectIcons = (bp: (typeof UI_LIBRARY_COMPONENTS)[number]['blueprint']): string[] => {
    const found: string[] = [];
    if (bp.type === 'Icon' && bp.props.iconName) found.push(bp.props.iconName);
    for (const child of bp.children || []) {
      found.push(...collectIcons(child));
    }
    return found;
  };

  for (const item of UI_LIBRARY_COMPONENTS) {
    const profile = getLibraryThumbnailProfile(item.previewKind);
    assert.ok(profile, `Missing thumbnail profile for ${item.id}`);
    assert.ok(profile.stageHeightClass.startsWith('h-'));
    assert.ok(profile.gridStageHeightClass.startsWith('h-'));
    assert.ok(profile.canvasWidthClass.startsWith('w-['));
    assert.ok(profile.scaleClass.startsWith('[transform:scale('));
    assert.ok(profile.gridScaleClass.startsWith('[transform:scale('));
    assert.ok(profile.zoomPercent >= 35 && profile.zoomPercent <= 75);

    const widthMatch = profile.canvasWidthClass.match(/w-\[(\d+)px\]/);
    const gridScaleMatch = profile.gridScaleClass.match(/scale\(([\d.]+)\)/);
    assert.ok(widthMatch && gridScaleMatch, `Invalid width/gridScale for ${item.id}`);
    const renderedGridWidth = Number(widthMatch[1]) * Number(gridScaleMatch[1]);
    assert.ok(
      renderedGridWidth <= 108,
      `Grid thumbnail ${item.id} renders at ${renderedGridWidth}px, exceeding 108px safe tile width`
    );

    for (const iconName of collectIcons(item.blueprint)) {
      assert.ok(
        LUCIDE_ICON_MAP[iconName],
        `Library blueprint ${item.id} references unknown Lucide icon "${iconName}"`
      );
    }
  }
});

test('formatNodeCssForClipboard builds clean CSS with selector, applied classes, custom CSS rules, and theme overrides', async () => {
  const { buildNodeCssSelector, formatNodeCssForClipboard } = await import(
    './copyNodeCss.ts'
  );

  // Selector slugification handles Polish diacritics and spaces cleanly
  assert.equal(
    buildNodeCssSelector({ id: 'n-1', name: 'Główny Przycisk CTA' }),
    '.glowny-przycisk-cta'
  );
  assert.equal(
    buildNodeCssSelector({ id: 'n-2', name: '2x Grid Card' }),
    '.el-2x-grid-card'
  );

  // Full node with Tailwind classes, bare custom CSS declarations, nested rule, and theme overrides
  const richNode = {
    ...INITIAL_NODES['btn-1'],
    name: 'Hero CTA Button',
    customStyleCss:
      'box-shadow: 0 10px 25px rgba(37, 99, 235, 0.25);\nletter-spacing: 0.02em\n&:hover { transform: translateY(-1px); }',
    themeOverrides: {
      '--color-primary': '#1d4ed8',
    },
  };

  const formatted = formatNodeCssForClipboard(richNode);
  assert.equal(formatted.selector, '.hero-cta-button');
  assert.ok(formatted.classCount > 0);
  assert.equal(formatted.hasCustomCss, true);
  assert.equal(formatted.hasThemeOverrides, true);
  assert.ok(formatted.text.includes('/* Hero CTA Button (Button) */'));
  assert.ok(formatted.text.includes('/* Classes: '));
  assert.ok(formatted.text.includes('@apply '));
  assert.ok(formatted.text.includes('--color-primary: #1d4ed8;'));
  assert.ok(
    formatted.text.includes('box-shadow: 0 10px 25px rgba(37, 99, 235, 0.25);')
  );
  assert.ok(formatted.text.includes('letter-spacing: 0.02em;'));
  assert.ok(formatted.text.includes('&:hover { transform: translateY(-1px); }'));

  // Node with no classes and no custom CSS outputs a clean valid stub
  const bareNode = {
    ...INITIAL_NODES['btn-1'],
    name: 'Bare Box',
    props: { className: '' },
    customStyleCss: '',
    themeOverrides: undefined,
  };
  const bareFormatted = formatNodeCssForClipboard(bareNode);
  assert.equal(bareFormatted.classCount, 0);
  assert.equal(bareFormatted.hasCustomCss, false);
  assert.ok(bareFormatted.text.includes('.bare-box {'));
  assert.ok(bareFormatted.text.includes('/* No classes or custom CSS applied */'));
});

test('Surface Effect Presets apply, swap, detect, and clear box-shadow + border-radius Tailwind combinations cleanly', async () => {
  const {
    SURFACE_EFFECT_PRESETS,
    applySurfaceEffectPreset,
    clearSurfaceEffectPreset,
    detectActiveSurfaceEffectPresetId,
    detectSharedSurfaceEffectPresetId,
  } = await import('./effectPresets.ts');

  assert.ok(SURFACE_EFFECT_PRESETS.length >= 6);

  const floatingPreset = SURFACE_EFFECT_PRESETS.find(
    (p) => p.id === 'floating-modal'
  );
  const pillPreset = SURFACE_EFFECT_PRESETS.find((p) => p.id === 'soft-pill');
  assert.ok(floatingPreset);
  assert.ok(pillPreset);

  // Applying a preset replaces existing base radius/shadow (including arbitrary tokens) while preserving hover variants & other styles
  const baseCls =
    'px-5 py-3 bg-white border border-slate-200 rounded-[10px] shadow-sm hover:shadow-lg transition-all';
  const withFloating = applySurfaceEffectPreset(baseCls, floatingPreset);
  assert.ok(withFloating.includes('px-5'));
  assert.ok(withFloating.includes('bg-white'));
  assert.ok(withFloating.includes('hover:shadow-lg'));
  assert.ok(withFloating.includes('rounded-2xl'));
  assert.ok(withFloating.includes('shadow-xl'));
  assert.equal(withFloating.includes('rounded-[10px]'), false);
  assert.equal(withFloating.includes('shadow-sm'), false);
  assert.equal(
    detectActiveSurfaceEffectPresetId(withFloating),
    'floating-modal'
  );

  // Swapping to Soft Pill cleanly replaces rounded-2xl & shadow-xl without duplicates
  const withPill = applySurfaceEffectPreset(withFloating, pillPreset);
  assert.ok(withPill.includes('rounded-full'));
  assert.ok(withPill.includes('shadow-lg'));
  assert.equal(withPill.includes('rounded-2xl'), false);
  assert.equal(withPill.includes('shadow-xl'), false);
  assert.equal(detectActiveSurfaceEffectPresetId(withPill), 'soft-pill');

  // Multi-select shared preset detection
  assert.equal(
    detectSharedSurfaceEffectPresetId([withPill, 'p-4 rounded-full shadow-lg']),
    'soft-pill'
  );
  assert.equal(
    detectSharedSurfaceEffectPresetId([withPill, withFloating]),
    ''
  );

  // Clearing removes base radius & shadow while preserving other classes & hover variants
  const cleared = clearSurfaceEffectPreset(withPill);
  assert.equal(cleared.includes('rounded-full'), false);
  assert.equal(cleared.split(/\s+/).includes('shadow-lg'), false);
  assert.ok(cleared.includes('hover:shadow-lg'));
  assert.ok(cleared.includes('bg-white'));
  assert.equal(detectActiveSurfaceEffectPresetId(cleared), '');
});

test('Global Animations helpers summarize entrance animations across the canvas and parse persisted toggle state cleanly', async () => {
  const {
    parseStoredGlobalAnimationsFlag,
    summarizeCanvasEntranceAnimations,
  } = await import('./effectPresets.ts');

  assert.equal(parseStoredGlobalAnimationsFlag(null), true);
  assert.equal(parseStoredGlobalAnimationsFlag('true'), true);
  assert.equal(parseStoredGlobalAnimationsFlag('false'), false);
  assert.equal(parseStoredGlobalAnimationsFlag('disabled'), false);

  // Default INITIAL_NODES has 0 entrance animations
  const initialSummary = summarizeCanvasEntranceAnimations(INITIAL_NODES);
  assert.equal(initialSummary.totalCount, 0);
  assert.deepEqual(initialSummary.nodeIds, []);

  // Apply fade-in, slide-up, and scale-in across 3 distinct nodes
  let tree = updateNodeInTree(
    INITIAL_NODES,
    'hero-1',
    'className',
    `${INITIAL_NODES['hero-1'].props.className || ''} animate-fade-in`,
    true
  );
  tree = updateNodeInTree(
    tree,
    'heading-1',
    'className',
    `${tree['heading-1'].props.className || ''} animate-slide-up`,
    true
  );
  tree = updateNodeInTree(
    tree,
    'btn-1',
    'className',
    `${tree['btn-1'].props.className || ''} animate-scale-in`,
    true
  );

  const summary = summarizeCanvasEntranceAnimations(tree);
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.countsByClass['animate-fade-in'], 1);
  assert.equal(summary.countsByClass['animate-slide-up'], 1);
  assert.equal(summary.countsByClass['animate-scale-in'], 1);
  assert.ok(summary.nodeIds.includes('hero-1'));
  assert.ok(summary.nodeIds.includes('heading-1'));
  assert.ok(summary.nodeIds.includes('btn-1'));
});

test('electronBridge validates URLs, sanitizes filenames, routes saves through Electron or browser fallback, and enforces native Electron build security config', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    buildElectronSaveFilters,
    isElectronRuntime,
    openProjectFileNative,
    sanitizeElectronFilename,
    saveFileWithNativeFallback,
    subscribeToElectronMenuActions,
    validateExternalUrl,
  } = await import('./electronBridge.ts');

  // Web mode detection
  assert.equal(isElectronRuntime({}), false);
  assert.equal(isElectronRuntime(null), false);

  // External URL protocol allowlist (http/https only)
  assert.equal(
    validateExternalUrl('https://react.dev/learn'),
    'https://react.dev/learn'
  );
  assert.equal(
    validateExternalUrl('http://localhost:3000'),
    'http://localhost:3000/'
  );
  assert.equal(validateExternalUrl('javascript:alert(1)'), null);
  assert.equal(validateExternalUrl('file:///etc/passwd'), null);
  assert.equal(validateExternalUrl('data:text/html,<h1>x</h1>'), null);

  // Filename sanitization strips directory traversal and enforces allowlisted extensions
  assert.equal(
    sanitizeElectronFilename('../../etc/passwd.exe', 'json'),
    'passwd.json'
  );
  assert.equal(
    sanitizeElectronFilename('My Landing Page.html'),
    'My-Landing-Page.html'
  );
  assert.equal(
    sanitizeElectronFilename('...evil<>name.jsx'),
    'evil--name.jsx'
  );

  // Save filters include matched extension first
  const filters = buildElectronSaveFilters('project.json');
  assert.deepEqual(filters[0].extensions, ['json']);
  assert.ok(filters[1].extensions.includes('tsx'));

  // Browser fallback path when not in Electron
  const capture: {
    fallback: { content: string; fileName: string; mimeType: string } | null;
    ipcPayload: { content: string; defaultFileName: string } | null;
    menuCb: ((action: import('../types/electron').ElectronMenuAction) => void) | null;
  } = {
    fallback: null,
    ipcPayload: null,
    menuCb: null,
  };

  const webResult = await saveFileWithNativeFallback(
    '<div>hello</div>',
    'demo.html',
    'text/html',
    (content, fileName, mimeType) => {
      capture.fallback = { content, fileName, mimeType };
    },
    {}
  );
  assert.equal(webResult.saved, true);
  assert.equal(capture.fallback?.fileName, 'demo.html');

  // Electron IPC path when window.electronStudio is present
  const mockBridge: import('../types/electron').ElectronStudioBridge = {
    isElectron: true,
    platform: 'linux',
    getRuntimeInfo: async () => ({
      isElectron: true,
      appName: 'React UI Studio',
      appVersion: '1.0.0',
      platform: 'linux',
      arch: 'x64',
      electronVersion: '45.5.0',
      chromeVersion: '136.0.0',
      nodeVersion: '22.0.0',
    }),
    saveFile: async (payload) => {
      capture.ipcPayload = payload;
      return { saved: true, fileName: payload.defaultFileName };
    },
    openProjectFile: async () => ({
      opened: true,
      fileName: 'design.json',
      content: '{"version":1}',
    }),
    openExternalUrl: async () => ({ opened: true }),
    onMenuAction: (cb) => {
      capture.menuCb = cb;
      return () => {
        capture.menuCb = null;
      };
    },
  };

  assert.equal(isElectronRuntime({ electronStudio: mockBridge }), true);
  let fallbackRanInElectron = false;
  const nativeSaveResult = await saveFileWithNativeFallback(
    'export default function App() {}',
    '../App.tsx',
    'text/typescript',
    () => {
      fallbackRanInElectron = true;
    },
    { electronStudio: mockBridge }
  );
  assert.equal(nativeSaveResult.saved, true);
  assert.equal(fallbackRanInElectron, false);
  assert.equal(capture.ipcPayload?.defaultFileName, 'App.tsx');

  const opened = await openProjectFileNative({ electronStudio: mockBridge });
  assert.equal(opened.opened, true);
  assert.equal(opened.fileName, 'design.json');

  const receivedActions: string[] = [];
  const unsubscribe = subscribeToElectronMenuActions(
    (action) => receivedActions.push(action),
    { electronStudio: mockBridge }
  );
  capture.menuCb?.('save-project');
  capture.menuCb?.('toggle-theme');
  assert.deepEqual(receivedActions, ['save-project', 'toggle-theme']);
  unsubscribe();
  assert.equal(capture.menuCb, null);

  // Verify native Electron build files & security hardening flags exist on disk
  const rootDir = path.resolve(process.cwd());
  const mainSrc = fs.readFileSync(path.join(rootDir, 'electron/main.cjs'), 'utf8');
  const preloadSrc = fs.readFileSync(
    path.join(rootDir, 'electron/preload.cjs'),
    'utf8'
  );
  const builderCfg = fs.readFileSync(
    path.join(rootDir, 'electron-builder.yml'),
    'utf8'
  );
  const pkgJson = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')
  );

  assert.ok(mainSrc.includes('contextIsolation: true'));
  assert.ok(mainSrc.includes('nodeIntegration: false'));
  assert.ok(mainSrc.includes('sandbox: true'));
  assert.ok(mainSrc.includes('setWindowOpenHandler'));
  assert.ok(preloadSrc.includes('contextBridge.exposeInMainWorld'));
  assert.ok(builderCfg.includes('productName: React UI Studio'));
  assert.ok(fs.existsSync(path.join(rootDir, 'electron/resources/icon.png')));
  assert.equal(pkgJson.main, 'electron/main.cjs');
  assert.ok(typeof pkgJson.scripts['electron:build'] === 'string');
  assert.ok(typeof pkgJson.scripts['electron:pack'] === 'string');
});

test('studioEnhancements supports inline canvas editing, style clipboard copy/paste, command palette search, and WCAG AA accessibility contrast audit & 1-click fixes', async () => {
  const {
    applyAccessibilityIssueFix,
    applyStyleClipboardToNodes,
    buildCommandPaletteItems,
    canInlineEditNode,
    commitInlineNodeContent,
    computeWcagContrastRatio,
    extractStyleClipboardPayload,
    runAccessibilityAudit,
  } = await import('./studioEnhancements.ts');
  const { toggleNodeLockInTree } = await import('./alignAndLock.ts');

  // 1. Inline canvas editing rules
  assert.equal(canInlineEditNode(INITIAL_NODES, 'heading-1', false), true);
  assert.equal(canInlineEditNode(INITIAL_NODES, 'btn-1', false), true);
  assert.equal(canInlineEditNode(INITIAL_NODES, 'hero-1', false), false);
  assert.equal(canInlineEditNode(INITIAL_NODES, 'heading-1', true), false);

  const lockedTree = toggleNodeLockInTree(INITIAL_NODES, 'heading-1');
  assert.equal(canInlineEditNode(lockedTree, 'heading-1', false), false);

  const committed = commitInlineNodeContent(
    INITIAL_NODES,
    'heading-1',
    'Nowy tytuł sekcji Hero'
  );
  assert.equal(committed.changed, true);
  assert.equal(
    committed.nodes['heading-1'].content,
    'Nowy tytuł sekcji Hero'
  );

  // 2. Style Clipboard (Copy & Paste Style across single or multiple nodes)
  const customStyledTree = {
    ...INITIAL_NODES,
    'btn-1': {
      ...INITIAL_NODES['btn-1'],
      props: {
        ...INITIAL_NODES['btn-1'].props,
        className: 'px-6 py-3 bg-indigo-600 text-white rounded-xl shadow-lg',
      },
      customStyleCss: 'letter-spacing: 0.04em;',
      themeOverrides: { '--color-primary': '#4f46e5' },
    },
  };

  const payload = extractStyleClipboardPayload(customStyledTree['btn-1'], 12345);
  assert.ok(payload);
  assert.equal(payload.sourceNodeId, 'btn-1');
  assert.equal(payload.customStyleCss, 'letter-spacing: 0.04em;');

  const pasted = applyStyleClipboardToNodes(
    customStyledTree,
    ['heading-1', 'text-1'],
    payload
  );
  assert.equal(pasted.appliedCount, 2);
  assert.equal(
    pasted.nodes['heading-1'].props.className,
    'px-6 py-3 bg-indigo-600 text-white rounded-xl shadow-lg'
  );
  assert.equal(
    pasted.nodes['text-1'].customStyleCss,
    'letter-spacing: 0.04em;'
  );
  assert.deepEqual(pasted.nodes['heading-1'].themeOverrides, {
    '--color-primary': '#4f46e5',
  });

  // 3. Command Palette filtering & layer matching
  const allCmds = buildCommandPaletteItems(INITIAL_NODES, '');
  assert.ok(allCmds.some((c) => c.id === 'cmd:copy-style'));
  assert.ok(allCmds.some((c) => c.id === 'cmd:auto-layout'));

  const gridCmds = buildCommandPaletteItems(INITIAL_NODES, 'grid');
  assert.ok(gridCmds.length > 0);
  assert.equal(gridCmds[0].id, 'cmd:add-grid');

  // 4. WCAG AA contrast ratio calculation & accessibility audit + 1-click fixes
  const bwRatio = computeWcagContrastRatio('#000000', '#ffffff');
  assert.equal(bwRatio, 21);

  const lowContrastTree: typeof INITIAL_NODES = {
    ...INITIAL_NODES,
    'text-1': {
      ...INITIAL_NODES['text-1'],
      props: {
        ...INITIAL_NODES['text-1'].props,
        className: 'text-slate-300 bg-white',
      },
    },
    'btn-1': {
      ...INITIAL_NODES['btn-1'],
      content: '',
      htmlAttrs: {},
    },
  };

  const audit = runAccessibilityAudit(lowContrastTree);
  assert.ok(audit.issues.length >= 2);
  const contrastIssue = audit.issues.find((i) => i.nodeId === 'text-1');
  const labelIssue = audit.issues.find((i) => i.nodeId === 'btn-1');
  assert.ok(contrastIssue);
  assert.ok(labelIssue);

  let fixedTree = applyAccessibilityIssueFix(lowContrastTree, contrastIssue);
  fixedTree = applyAccessibilityIssueFix(fixedTree, labelIssue);
  assert.ok(fixedTree['text-1'].props.className?.includes('text-slate-900'));
  assert.ok(Boolean(fixedTree['btn-1'].htmlAttrs?.['aria-label']));
});

test('uiFrameworkEngine detects node frameworks, summarizes canvas consistency, converts canvas trees between Tailwind CSS, Bootstrap 4/5, and Material UI v9, and generates scoped live canvas CSS', () => {
  // 1. Initial canvas is 100% Tailwind CSS
  const initialSummary = summarizeCanvasFrameworks(INITIAL_NODES, 'tailwind');
  assert.equal(initialSummary.isAlignedWithActive, true);
  assert.equal(initialSummary.isMixed, false);
  assert.equal(initialSummary.counts.tailwind, initialSummary.totalNodes);
  assert.equal(initialSummary.counts.bootstrap, 0);
  assert.equal(initialSummary.counts.material, 0);

  // 2. Convert canvas tree to Bootstrap 5.2.3
  const bs5Res = convertCanvasTreeToFramework(INITIAL_NODES, 'bootstrap', {
    bootstrapVersion: '5.2.3',
    tailwindVersion: 'v4',
  });
  assert.ok(bs5Res.convertedCount > 0);
  assert.equal(bs5Res.nodes['btn-1'].sourceLibrary, 'bootstrap-5.2.3');
  assert.ok((bs5Res.nodes['btn-1'].props.className || '').includes('btn btn-primary'));
  assert.ok((bs5Res.nodes['badge-1'].props.className || '').includes('badge rounded-pill bg-primary'));
  assert.ok((bs5Res.nodes['hero-1'].props.className || '').includes('card'));
  assert.equal(detectNodeGraphicFramework(bs5Res.nodes['btn-1']), 'bootstrap');

  const bsSummary = summarizeCanvasFrameworks(bs5Res.nodes, 'bootstrap');
  assert.equal(bsSummary.isAlignedWithActive, true);
  assert.equal(bsSummary.counts.bootstrap, bsSummary.totalNodes);
  assert.equal(
    bs5Res.themeVars.find((v) => v.name === '--color-primary')?.value,
    '#0d6efd'
  );

  // 3. Convert canvas tree to Material UI v9
  const muiRes = convertCanvasTreeToFramework(bs5Res.nodes, 'material', {
    bootstrapVersion: '5.2.3',
    tailwindVersion: 'v4',
  });
  assert.equal(muiRes.nodes['btn-1'].sourceLibrary, 'mui-v9');
  assert.equal(muiRes.nodes['btn-1'].materialMeta?.componentTag, 'Button');
  assert.equal(muiRes.nodes['btn-1'].materialMeta?.muiProps?.variant, 'contained');
  assert.equal(muiRes.nodes['badge-1'].materialMeta?.componentTag, 'Chip');
  assert.equal(muiRes.nodes['hero-1'].materialMeta?.componentTag, 'Card');
  assert.equal(detectNodeGraphicFramework(muiRes.nodes['btn-1']), 'material');

  const muiSummary = summarizeCanvasFrameworks(muiRes.nodes, 'material');
  assert.equal(muiSummary.isAlignedWithActive, true);
  assert.equal(muiSummary.counts.material, muiSummary.totalNodes);

  // 4. Convert back to Tailwind CSS
  const twRes = convertCanvasTreeToFramework(muiRes.nodes, 'tailwind', {
    bootstrapVersion: '5.2.3',
    tailwindVersion: 'v4',
  });
  assert.equal(twRes.nodes['btn-1'].sourceLibrary, 'tailwind');
  assert.equal(twRes.nodes['btn-1'].materialMeta, undefined);
  assert.ok((twRes.nodes['btn-1'].props.className || '').includes('bg-blue-600'));

  // 5. Newly created nodes automatically adapt to active framework
  const addedInTw = addNodeToTree(bs5Res.nodes, 'hero-1', 'Button');
  const adaptedToBs = adaptNewlyCreatedNodesToFramework(
    bs5Res.nodes,
    addedInTw.nodes,
    'bootstrap',
    { bootstrapVersion: '5.2.3', tailwindVersion: 'v4' }
  );
  assert.ok(addedInTw.createdId);
  assert.equal(
    adaptedToBs[addedInTw.createdId!].sourceLibrary,
    'bootstrap-5.2.3'
  );
  assert.ok(
    (adaptedToBs[addedInTw.createdId!].props.className || '').includes(
      'btn btn-primary'
    )
  );

  // 6. Scoped live canvas CSS & badge formatting
  const scopedCss = buildCanvasFrameworkScopedCss('5.2.3', bs5Res.themeVars);
  assert.ok(scopedCss.includes('[data-canvas-artboard="true"] .btn-primary'));
  assert.ok(scopedCss.includes('--bs-primary: #0d6efd'));
  assert.equal(
    formatActiveFrameworkBadge('bootstrap', {
      tailwindVersion: 'v4',
      bootstrapVersion: '5.2.3',
    }),
    'Bootstrap 5.2'
  );
});

test('autoSave controller tracks change detection for toast notifications and formats save timestamps', async () => {
  const {
    AUTO_SAVE_TOAST_DURATION_MS,
    createAutoSaveController,
    formatAutoSaveTime,
    shouldNotifyAutoSave,
  } = await import('./autoSave.ts');

  assert.equal(AUTO_SAVE_TOAST_DURATION_MS, 2800);
  assert.equal(shouldNotifyAutoSave('{"a":1}', '{"a":1}'), false);
  assert.equal(shouldNotifyAutoSave('{"a":2}', '{"a":1}'), true);
  assert.equal(shouldNotifyAutoSave('{"a":1}', null), true);

  const sampleTimestamp = new Date(2026, 11, 5, 9, 4, 7).getTime();
  assert.equal(formatAutoSaveTime(sampleTimestamp), '09:04:07');

  const memStore = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => memStore.get(key) ?? null,
    setItem: (key: string, val: string) => {
      memStore.set(key, val);
    },
  };

  let currentNodes = INITIAL_NODES;
  const savedEvents: Array<{ changed: boolean; savedAt: number }> = [];
  let intervalCb: (() => void) | null = null;

  const controller = createAutoSaveController({
    getNodes: () => currentNodes,
    storage: mockStorage,
    storageKey: 'autosave_toast_test',
    initialSerialized: JSON.stringify(INITIAL_NODES),
    nowFn: () => sampleTimestamp,
    setIntervalFn: (fn) => {
      intervalCb = fn;
      return 7;
    },
    clearIntervalFn: () => {},
    onSaved: (_serialized, meta) => {
      savedEvents.push(meta);
    },
  });

  controller.start();
  assert.ok(intervalCb);

  // Unchanged initial state -> persists silently, changed=false (no unsolicited toast)
  (intervalCb as () => void)();
  assert.equal(savedEvents.length, 1);
  assert.equal(savedEvents[0].changed, false);

  // Modify node tree -> next autosave emits changed=true for toast trigger
  currentNodes = {
    ...INITIAL_NODES,
    root: { ...INITIAL_NODES.root, name: 'Modified Canvas' },
  };
  (intervalCb as () => void)();
  assert.equal(savedEvents.length, 2);
  assert.equal(savedEvents[1].changed, true);
  assert.equal(savedEvents[1].savedAt, sampleTimestamp);

  // Subsequent idle tick -> changed=false (no spam toast)
  (intervalCb as () => void)();
  assert.equal(savedEvents.length, 3);
  assert.equal(savedEvents[2].changed, false);

  controller.stop();
});

test('Component Library provides curated Tailwind blocks with sections category and drag-and-drop blueprint insertion', async () => {
  const { DND_LIBRARY_COMPONENT_TYPE } = await import('../types/editor.ts');
  const {
    UI_LIBRARY_CATEGORIES,
    UI_LIBRARY_COMPONENTS,
    filterLibraryComponents,
  } = await import('./uiLibrary.ts');
  const { insertBlueprintAtTarget } = await import('./editorLogic.ts');

  assert.equal(DND_LIBRARY_COMPONENT_TYPE, 'LIBRARY_COMPONENT');
  assert.ok(UI_LIBRARY_COMPONENTS.length >= 14);
  assert.ok(UI_LIBRARY_CATEGORIES.some((cat) => cat.id === 'sections'));

  const sections = filterLibraryComponents(UI_LIBRARY_COMPONENTS, 'sections', '');
  assert.ok(sections.some((item) => item.id === 'lib-hero-banner'));
  assert.ok(sections.some((item) => item.id === 'lib-cta-strip'));

  const pricing = filterLibraryComponents(UI_LIBRARY_COMPONENTS, 'all', 'pricing');
  assert.ok(pricing.some((item) => item.id === 'lib-pricing-card'));

  const footer = UI_LIBRARY_COMPONENTS.find((item) => item.id === 'lib-footer');
  assert.ok(footer);

  // Drop before/after/inside target nodes cleanly via insertBlueprintAtTarget
  let seq = 1;
  const heroItem = UI_LIBRARY_COMPONENTS.find(
    (item) => item.id === 'lib-hero-banner'
  )!;
  const droppedInsideRoot = insertBlueprintAtTarget(
    INITIAL_NODES,
    heroItem.blueprint,
    'root',
    'inside',
    () => `dnd_lib_${seq++}`
  );
  assert.ok(droppedInsideRoot.createdId);
  assert.equal(
    droppedInsideRoot.nodes[droppedInsideRoot.createdId!].parentId,
    'root'
  );
  assert.equal(
    droppedInsideRoot.nodes[droppedInsideRoot.createdId!].htmlAttrs?.role,
    'region'
  );

  const droppedBeforeBtn = insertBlueprintAtTarget(
    droppedInsideRoot.nodes,
    footer!.blueprint,
    'btn-1',
    'before',
    () => `dnd_lib_${seq++}`
  );
  assert.ok(droppedBeforeBtn.createdId);
  const heroChildren = droppedBeforeBtn.nodes['hero-1'].children;
  assert.ok(
    heroChildren.indexOf(droppedBeforeBtn.createdId!) <
      heroChildren.indexOf('btn-1')
  );
});

test('Edge resize handles compute all 8 directions, clear conflicting max/min constraints, and sync Tailwind size tokens', async () => {
  const {
    applyNamedTailwindSizeToken,
    applySizeClassesToClassName,
    buildArbitrarySizeCssRules,
    computeProposedResizeRect,
    computeResizeSmartGuides,
    extractTailwindSizeTokens,
    formatResizeBadgeText,
  } = await import('./smartGuides.ts');

  const initialBox = { left: 120, top: 100, width: 200, height: 100 };

  // West edge dragged left by 40px widens to 240px and shifts left edge to 80px
  const westExpanded = computeProposedResizeRect(initialBox, 'w', -40, 15);
  assert.equal(westExpanded.width, 240);
  assert.equal(westExpanded.left, 80);
  assert.equal(westExpanded.height, 100);

  // North edge dragged up by 30px heightens to 130px and shifts top edge to 70px
  const northExpanded = computeProposedResizeRect(initialBox, 'n', 20, -30);
  assert.equal(northExpanded.height, 130);
  assert.equal(northExpanded.top, 70);
  assert.equal(northExpanded.width, 200);

  // North-West corner clamped cleanly to min width/height without crossing opposite anchor
  const nwClamped = computeProposedResizeRect(initialBox, 'nw', 500, 500);
  assert.equal(nwClamped.width, 24);
  assert.equal(nwClamped.height, 20);
  assert.equal(nwClamped.left + nwClamped.width, initialBox.left + initialBox.width);
  assert.equal(nwClamped.top + nwClamped.height, initialBox.top + initialBox.height);

  // West/North smart guide snapping aligns to parent/sibling left & top edges
  const parentRect = { left: 0, top: 0, width: 600, height: 400 };
  const siblingRects = [{ id: 'sib', left: 76, top: 68, width: 140, height: 60 }];
  const snapNW = computeResizeSmartGuides(
    { left: 80, top: 72, width: 240, height: 128 },
    'nw',
    parentRect,
    siblingRects,
    6
  );
  assert.equal(snapNW.snappedX, true);
  assert.equal(snapNW.snappedY, true);
  assert.equal(snapNW.snappedRect.left, 76);
  assert.equal(snapNW.snappedRect.top, 68);
  assert.equal(snapNW.snappedRect.width, 244);
  assert.equal(snapNW.snappedRect.height, 132);

  // Replacing size classes strips max-w-*/min-h-* constraints that block visual resize
  const cardResized = applySizeClassesToClassName(
    'p-6 bg-white max-w-sm w-full min-h-[120px] rounded-xl',
    480,
    90
  );
  assert.equal(cardResized, 'p-6 bg-white rounded-xl w-[480px] h-[90px]');

  // Shift-snapping uses standard Tailwind scale classes and buildArbitrarySizeCssRules emits runtime CSS
  const scaleSnapped = applySizeClassesToClassName(
    'p-4 bg-slate-50 w-full',
    318,
    129,
    { useTailwindScale: true }
  );
  assert.equal(scaleSnapped, 'p-4 bg-slate-50 w-80 h-32');
  const scaleCss = buildArbitrarySizeCssRules({
    box: { props: { className: scaleSnapped } },
  });
  assert.ok(scaleCss.includes('.w-80 { width: 320px !important; }'));
  assert.ok(scaleCss.includes('.h-32 { height: 128px !important; }'));

  // Token extraction, Inspector named-token update, and live badge formatting
  assert.deepEqual(extractTailwindSizeTokens('p-4 w-[320px] h-32'), {
    widthToken: 'w-[320px]',
    heightToken: 'h-32',
  });
  assert.equal(
    applyNamedTailwindSizeToken('p-4 max-w-md w-[320px] h-32', 'w', 'w-full'),
    'p-4 h-32 w-full'
  );
  assert.equal(
    formatResizeBadgeText(320, 128, 'p-4 w-[320px] h-32'),
    '320 × 128 · w-[320px] h-32'
  );
});

test('figmaBridge exports Figma Document JSON with Auto Layout & tokens and imports Figma JSON + SVG back into editable blueprints', async () => {
  const {
    exportCanvasToFigmaDocument,
    parseFigmaInputToBlueprint,
    SAMPLE_FIGMA_JSON,
  } = await import('./figmaBridge.ts');
  const { DEFAULT_THEME_VARS } = await import('../constants/editorDefaults.ts');

  const figmaDoc = exportCanvasToFigmaDocument(
    INITIAL_NODES,
    DEFAULT_THEME_VARS,
    { title: 'Landing Demo', description: 'Hero page', canonicalUrl: '' }
  );

  assert.equal(figmaDoc.document.type, 'DOCUMENT');
  assert.equal(figmaDoc.name, 'Landing Demo');
  assert.ok(figmaDoc.designTokens.length >= DEFAULT_THEME_VARS.length);

  const canvasNode = figmaDoc.document.children?.[0];
  assert.equal(canvasNode?.type, 'CANVAS');
  const rootFrame = canvasNode?.children?.[0];
  assert.equal(rootFrame?.type, 'FRAME');
  assert.ok((rootFrame?.children || []).length >= 1);

  // Round-trip import of exported .figma.json
  const roundTrip = parseFigmaInputToBlueprint(JSON.stringify(figmaDoc));
  assert.equal(roundTrip.sourceKind, 'figma-json');
  assert.equal(roundTrip.pageTitle, 'Landing Demo');
  assert.ok(roundTrip.nodeCount >= 4);
  assert.ok(roundTrip.extractedTokens.length >= DEFAULT_THEME_VARS.length);

  // Sample Figma JSON import recognizes Badge, Heading, Text, and Button
  const sampleImport = parseFigmaInputToBlueprint(SAMPLE_FIGMA_JSON);
  assert.equal(sampleImport.sourceKind, 'figma-json');
  assert.ok(sampleImport.blueprint.props.className?.includes('items-start'));
  const sampleChildren = sampleImport.blueprint.children || [];
  assert.ok(sampleChildren.some((c) => c.type === 'Badge'));
  assert.ok(sampleChildren.some((c) => c.type === 'Heading'));
  assert.ok(sampleChildren.some((c) => c.type === 'Text'));
  assert.ok(sampleChildren.some((c) => c.type === 'Button'));

  // Figma REST API /v1/files/:key/nodes format
  const restNodesImport = parseFigmaInputToBlueprint(
    JSON.stringify({
      nodes: {
        '2:4': {
          document: {
            id: '2:4',
            name: 'Pricing Card Frame',
            type: 'FRAME',
            layoutMode: 'VERTICAL',
            itemSpacing: 16,
            paddingTop: 24,
            paddingRight: 24,
            paddingBottom: 24,
            paddingLeft: 24,
            cornerRadius: 16,
            children: [
              {
                id: '2:5',
                name: 'Plan Heading',
                type: 'TEXT',
                characters: 'Plan Pro',
                style: { fontFamily: 'Inter', fontWeight: 700, fontSize: 24 },
              },
              {
                id: '2:6',
                name: 'Primary Button',
                type: 'FRAME',
                cornerRadius: 8,
                fills: [{ type: 'SOLID', color: { r: 0.145, g: 0.388, b: 0.922, a: 1 } }],
                children: [
                  { id: '2:7', name: 'Label', type: 'TEXT', characters: 'Wybierz plan' },
                ],
              },
            ],
          },
        },
      },
    })
  );
  assert.equal(restNodesImport.blueprint.type, 'Container');
  assert.ok(restNodesImport.blueprint.props.className?.includes('rounded-2xl'));
  assert.ok(restNodesImport.blueprint.children?.some((c) => c.type === 'Heading'));
  assert.ok(restNodesImport.blueprint.children?.some((c) => c.type === 'Button'));

  // Copy-as-SVG import from Figma
  const svgImport = parseFigmaInputToBlueprint(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400">
    <title>Figma Card</title>
    <text x="32" y="60" font-size="28" font-weight="700" fill="#0f172a">Nagłówek SVG</text>
    <rect x="32" y="100" width="160" height="44" rx="8" fill="#2563eb" />
    <text x="112" y="126" font-size="14" font-weight="600" text-anchor="middle" fill="#ffffff">Kliknij</text>
  </svg>`);
  assert.equal(svgImport.sourceKind, 'figma-svg');
  assert.equal(svgImport.pageTitle, 'Figma Card');
  assert.ok(svgImport.blueprint.children?.some((c) => c.type === 'Heading' && c.content === 'Nagłówek SVG'));
  assert.ok(svgImport.blueprint.children?.some((c) => c.type === 'Button' && c.content === 'Kliknij'));

  // Rejects invalid input with readable Polish message
  assert.throws(() => parseFigmaInputToBlueprint('not valid json or svg'), /Nieprawidłowy format/);
});

test('pageTemplates exposes full-page & section presets, saves current page as template, and supports replace vs append modes', async () => {
  const { PAGE_TEMPLATES } = await import('../constants/editorDefaults.ts');
  const {
    applyPageTemplateToTree,
    createCustomPageTemplateFromCanvas,
  } = await import('./pageTemplates.ts');

  const fullPages = PAGE_TEMPLATES.filter((t) => t.kind === 'page');
  const sections = PAGE_TEMPLATES.filter((t) => t.kind === 'section');
  assert.ok(fullPages.length >= 4);
  assert.ok(sections.length >= 4);

  const saasPage = fullPages.find((t) => t.id === 'saas-landing-page')!;
  assert.ok(saasPage);

  // Replace mode clears old children and optionally flattens page sections under root
  let seq = 1;
  const replaced = applyPageTemplateToTree(
    INITIAL_NODES,
    'btn-1',
    saasPage.root,
    'replace',
    { flattenChildrenOnReplace: true },
    () => `tpl_node_${seq++}`
  );
  assert.ok(replaced.createdId);
  assert.equal(replaced.nodes['hero-1'], undefined);
  assert.equal(
    replaced.nodes.root.children.length,
    saasPage.root.children!.length
  );

  // Append mode preserves existing nodes and adds section at end
  const cta = sections.find((t) => t.id === 'cta-banner')!;
  const appended = applyPageTemplateToTree(
    replaced.nodes,
    'root',
    cta.root,
    'append',
    undefined,
    () => `tpl_node_${seq++}`
  );
  assert.equal(
    appended.nodes.root.children.length,
    saasPage.root.children!.length + 1
  );

  // Serialize current multi-section canvas into reusable custom page template
  const savedTemplate = createCustomPageTemplateFromCanvas(
    appended.nodes,
    'Mój SaaS v2',
    'Zmodyfikowany układ główny'
  );
  assert.ok(savedTemplate);
  assert.equal(savedTemplate!.name, 'Mój SaaS v2');
  assert.equal(savedTemplate!.kind, 'page');
  assert.ok(savedTemplate!.nodeCount >= 10);
});

test('escaping helpers and generateReactJSX safely escape JSX text braces and HTML/XML characters', async () => {
  const {
    escapeHtmlAttr,
    escapeHtmlText,
    escapeJsxText,
    escapeXml,
  } = await import('./escaping.ts');
  const { generateReactJSX } = await import('./editorLogic.ts');

  assert.equal(
    escapeHtmlAttr('a & "b" <c>'),
    'a &amp; &quot;b&quot; &lt;c&gt;'
  );
  assert.equal(escapeHtmlText('<script> & "ok"'), '&lt;script&gt; &amp; "ok"');
  assert.equal(escapeXml("it's <ok>"), 'it&apos;s &lt;ok&gt;');
  assert.equal(
    escapeJsxText('Cena: {99} < 100 & > 50'),
    'Cena: &#123;99&#125; &lt; 100 &amp; &gt; 50'
  );

  const trickyTree = {
    ...INITIAL_NODES,
    'text-1': {
      ...INITIAL_NODES['text-1'],
      content: 'Użyj {zmiennej} & sprawdź <tag>',
    },
    'btn-1': {
      ...INITIAL_NODES['btn-1'],
      props: {
        ...INITIAL_NODES['btn-1'].props,
        className: 'px-4 "quoted"',
      },
    },
  };

  const jsx = generateReactJSX(trickyTree);
  assert.ok(jsx.includes('Użyj &#123;zmiennej&#125; &amp; sprawdź &lt;tag&gt;'));
  assert.ok(jsx.includes('className="px-4 &quot;quoted&quot;"'));
});

test('normalizeDomRectToUnscaled unscales zoomed coordinates and generateStaticSvgExport skips hidden nodes', async () => {
  const {
    generateStaticSvgExport,
    normalizeDomRectToUnscaled,
  } = await import('./exportFormats.ts');
  const { DEFAULT_THEME_VARS } = await import('../constants/editorDefaults.ts');

  const unscaled = normalizeDomRectToUnscaled(
    { left: 250, top: 175, width: 300, height: 150 },
    { left: 100, top: 50, width: 1500, height: 900 },
    1.5
  );
  assert.deepEqual(unscaled, { x: 100, y: 83.33333333333333, width: 200, height: 100 });

  // Invalid scale falls back safely to 1 instead of dividing by zero/NaN
  assert.deepEqual(
    normalizeDomRectToUnscaled(
      { left: 60, top: 40, width: 120, height: 48 },
      { left: 10, top: 10, width: 500, height: 400 },
      0
    ),
    { x: 50, y: 30, width: 120, height: 48 }
  );

  const treeWithHidden = {
    ...INITIAL_NODES,
    'text-1': {
      ...INITIAL_NODES['text-1'],
      hidden: true,
      content: 'Ukryty akapit nie powinien trafić do SVG',
    },
  };
  const svg = generateStaticSvgExport(treeWithHidden, DEFAULT_THEME_VARS);
  assert.ok(!svg.includes('Ukryty akapit nie powinien trafić do SVG'));
  assert.ok(svg.includes('Zbuduj interfejs React wizualnie'));
});

test('validateExternalWebpageUrl blocks internal/private/loopback targets and allows public HTTP(S) URLs', async () => {
  const {
    isBlockedInternalHostname,
    validateExternalWebpageUrl,
  } = await import('./urlSecurity.ts');

  const blockedInputs = [
    'http://localhost:3000',
    'http://sub.localhost/test',
    'http://127.0.0.1:8080',
    'http://10.0.0.1/admin',
    'http://172.16.5.4',
    'http://192.168.1.1',
    'http://169.254.169.254/latest/meta-data/',
    'http://metadata.google.internal/computeMetadata/v1/',
    'http://[::1]:3000',
    'http://[::ffff:127.0.0.1]/',
    'http://0.0.0.0',
    'http://2130706433',
    'http://service.internal/health',
  ];

  for (const input of blockedInputs) {
    const res = validateExternalWebpageUrl(input);
    assert.equal(res.ok, false, `Expected ${input} to be blocked`);
    if (!res.ok) {
      assert.equal(res.status, 403);
    }
  }

  assert.equal(validateExternalWebpageUrl('file:///etc/passwd').ok, false);
  assert.equal(validateExternalWebpageUrl('   ').ok, false);
  assert.equal(isBlockedInternalHostname('example.com'), false);

  const valid = validateExternalWebpageUrl('https://example.com/pricing');
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.url.hostname, 'example.com');
  }

  const normalizedBare = validateExternalWebpageUrl('example.org/docs');
  assert.equal(normalizedBare.ok, true);
  if (normalizedBare.ok) {
    assert.equal(normalizedBare.url.href, 'https://example.org/docs');
  }
});

test('reconcileSelectionWithTree drops deleted IDs and falls back to root after Undo/deletion', async () => {
  const {
    deleteNodeFromTree,
    reconcileSelectionWithTree,
  } = await import('./editorLogic.ts');

  const afterDelete = deleteNodeFromTree(INITIAL_NODES, 'hero-1').nodes;
  assert.deepEqual(reconcileSelectionWithTree(afterDelete, ['btn-1']), ['root']);
  assert.deepEqual(reconcileSelectionWithTree(INITIAL_NODES, ['btn-1', 'missing-99']), [
    'btn-1',
  ]);
  assert.deepEqual(reconcileSelectionWithTree(INITIAL_NODES, ['root', 'heading-1']), [
    'heading-1',
  ]);
  assert.deepEqual(reconcileSelectionWithTree(INITIAL_NODES, []), ['root']);
});
