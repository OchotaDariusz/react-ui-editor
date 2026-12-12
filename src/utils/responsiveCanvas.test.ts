import test from 'node:test';
import assert from 'node:assert/strict';
import { buildResponsiveCanvasCss, canvasClassName, canvasPageCss, containerCondition, isResponsiveClass, type CanvasCssRule } from './responsiveCanvas';
import { horizontalOverflow, PHONE_WIDTHS, rotatedPhoneWidth } from './responsiveCanvasDevices';

test('phone presets rotate reversibly and leave custom widths alone', () => {
  for (const { portrait, landscape } of PHONE_WIDTHS) {
    assert.equal(rotatedPhoneWidth(portrait), landscape);
    assert.equal(rotatedPhoneWidth(landscape), portrait);
  }
  assert.equal(rotatedPhoneWidth(401), undefined);
  assert.equal(rotatedPhoneWidth(1024), undefined);
});

test('overflow uses design pixels on both edges and ignores hidden or fitting layers', () => {
  const canvas = { left: 40, right: 235 };
  assert.equal(horizontalOverflow(canvas, { left: 40, right: 250 }, 390), 30);
  assert.equal(horizontalOverflow(canvas, { left: 20, right: 80 }, 390), 40);
  assert.equal(horizontalOverflow(canvas, { left: 45, right: 235 }, 390), 0);
  assert.equal(horizontalOverflow(canvas, { left: 0, right: 0 }, 390), 0);
  assert.equal(horizontalOverflow({ left: 0, right: 0 }, canvas, 390), 0);
});

test('page CSS follows the artboard width, including nested media queries and scopes', () => {
  const css = '@scope ([data-node-id="root"]) { @media (max-width: 430px) { .card { gap: 8px; } @media screen and (min-width: 360px) and (hover: hover) { .title { color: red } } } }';
  const preview = canvasPageCss(css);
  assert.ok(preview.startsWith('@scope ([data-node-id="root"]) { @container studio-canvas (max-width: 430px)'));
  assert.match(preview, /@media screen and \(hover: hover\)/);
  assert.match(preview, /@container studio-canvas \(min-width: 360px\)/);
  assert.match(preview, /\.card \{ gap: 8px; \}/);
  assert.match(preview, /\.title \{ color: red \}/);
  assert.ok(!css.includes('@container'));
});

test('page CSS leaves comments and quoted media-like text intact', () => {
  const css = '/* @media (max-width: 320px) {} */ p::before { content: "@media (width > 30rem)"; }';
  assert.equal(canvasPageCss(css), css);
  assert.match(canvasPageCss('@media print { p { display: none; } }'), /@media print/);
});

test('only viewport variants receive canvas aliases, including stacked states', () => {
  assert.equal(canvasClassName('grid md:grid-cols-2 lg:hover:p-8 hover:bg-blue-500'), 'grid studio-md:grid-cols-2 studio-lg:hover:p-8 hover:bg-blue-500');
  assert.equal(isResponsiveClass('[&:nth-child(2)]:flex'), false);
  assert.equal(isResponsiveClass('hover:md:text-xl'), true);
  assert.equal(isResponsiveClass('max-[900px]:hidden'), true);
});

test('media width conditions convert while device queries remain unchanged', () => {
  assert.equal(containerCondition('(width >= 48rem)'), '(width >= 48rem)');
  assert.equal(containerCondition('screen and (min-width: 768px) and (max-width: 1023px)'), '(min-width: 768px) and (max-width: 1023px)');
  assert.equal(containerCondition('(prefers-reduced-motion: reduce)'), null);
  assert.equal(containerCondition('print and (min-width: 768px)'), null);
});

test('nested Tailwind v4 rules preserve layers and hover while scoping width', () => {
  const rules: CanvasCssRule[] = [{ cssText: '@layer utilities {}', cssRules: [{
    cssText: '.md\\:flex {}', selectorText: '.md\\:flex', style: { cssText: '' }, cssRules: [{
      cssText: '@media (width >= 48rem) {}', type: 4, conditionText: '(width >= 48rem)', cssRules: [{ cssText: 'display: flex;' }],
    }],
  }] }];
  const css = buildResponsiveCanvasCss(rules, new Map([['.md\\:flex', '.studio-md\\:flex']]));
  assert.match(css, /@layer utilities/);
  assert.match(css, /@container studio-canvas \(width >= 48rem\)/);
  assert.ok(css.includes('.studio-md\\:flex'));
  assert.match(css, /display: flex/);
  assert.ok(!css.includes('@media'));
});

test('aliases do not rewrite longer class names or unrelated selectors', () => {
  const rules: CanvasCssRule[] = [
    { cssText: '', selectorText: '.md\\:p-40', style: { cssText: 'padding: 10rem;' } },
    { cssText: '', selectorText: '.md\\:p-4:hover', style: { cssText: 'padding: 1rem;' } },
  ];
  const css = buildResponsiveCanvasCss(rules, new Map([['.md\\:p-4', '.studio-md\\:p-4']]));
  assert.ok(!css.includes('10rem'));
  assert.ok(css.includes('.studio-md\\:p-4:hover'));
});

const flexAliases = new Map([['.md\\:flex', '.studio-md\\:flex']]);
const flexRule: CanvasCssRule = {
  cssText: '.md\\:flex { display: flex; }', selectorText: '.md\\:flex', style: { cssText: 'display: flex;' },
};

test('flat production media rules convert without losing declarations', () => {
  const css = buildResponsiveCanvasCss([{
    cssText: '@media (min-width: 768px) {}', type: 4, conditionText: '(min-width: 768px)', cssRules: [flexRule],
  }], flexAliases);
  assert.match(css, /@container studio-canvas \(min-width: 768px\)/);
  assert.match(css, /display: flex/);
  assert.ok(!css.includes('@media'));
});

test('combined width and hover media conditions retain the device condition', () => {
  const css = buildResponsiveCanvasCss([{
    cssText: '', type: 4, conditionText: 'screen and (width >= 48rem) and (hover: hover)', cssRules: [flexRule],
  }], flexAliases);
  assert.match(css, /@media screen and \(hover: hover\)/);
  assert.match(css, /@container studio-canvas \(width >= 48rem\)/);
  assert.ok(!css.includes('@media screen and (width'));
});

test('nested supports, hover selectors, declarations and important flags survive', () => {
  const css = buildResponsiveCanvasCss([{
    cssText: '@supports (display: grid) {}', cssRules: [{
      cssText: '', selectorText: '.md\\:flex', style: { cssText: '' }, cssRules: [{
        cssText: '', type: 4, conditionText: '(width >= 48rem)', cssRules: [{
          cssText: '', selectorText: '&:hover', style: { cssText: 'display: flex !important;' },
          cssRules: [{ cssText: 'color: red;', style: { cssText: 'color: red;' } }],
        }],
      }],
    }],
  }], flexAliases);
  assert.match(css, /@supports \(display: grid\)/);
  assert.match(css, /&:hover/);
  assert.match(css, /display: flex !important;/);
  assert.match(css, /color: red;/);
  assert.match(css, /@container studio-canvas/);
});

test('grouped selectors do not duplicate unrelated rules into a later cascade', () => {
  const css = buildResponsiveCanvasCss([{
    cssText: '', selectorText: '.unrelated, .md\\:flex:is(:hover, :focus)', style: { cssText: 'display: flex;' },
  }], flexAliases);
  assert.ok(!css.includes('.unrelated'));
  assert.ok(css.includes('.studio-md\\:flex:is(:hover, :focus)'));
});

test('quoted commas in attribute selectors are preserved', () => {
  const css = buildResponsiveCanvasCss([{
    cssText: '', selectorText: '.md\\:flex[data-label="a,b"], .unrelated', style: { cssText: 'display: flex;' },
  }], flexAliases);
  assert.ok(css.includes('.studio-md\\:flex[data-label="a,b"]'));
  assert.ok(!css.includes('.unrelated'));
});

test('range boundaries are retained without rounding breakpoint values', () => {
  assert.equal(containerCondition('(48rem <= width < 64rem)'), '(48rem <= width < 64rem)');
  const css = buildResponsiveCanvasCss([{
    cssText: '', type: 4, conditionText: '(48rem <= width < 64rem)', cssRules: [flexRule],
  }], flexAliases);
  assert.match(css, /@container studio-canvas \(48rem <= width < 64rem\)/);
});

test('unrelated media rules and empty alias maps emit no duplicate CSS', () => {
  assert.equal(buildResponsiveCanvasCss([{ cssText: '', type: 4, conditionText: '(min-width: 768px)', cssRules: [{
    cssText: '', selectorText: '.unrelated', style: { cssText: 'display: flex;' },
  }] }], flexAliases), '');
  assert.equal(buildResponsiveCanvasCss([flexRule], new Map()), '');
});

test('unsupported boolean media combinations retain their original semantics', () => {
  const condition = 'not all and (min-width: 768px)';
  const css = buildResponsiveCanvasCss([{ cssText: '', type: 4, conditionText: condition, cssRules: [flexRule] }], flexAliases);
  assert.ok(css.includes(`@media ${condition}`));
  assert.ok(!css.includes('@container'));
});

test('thumbnail aliases stay separate from canvas aliases at overlapping breakpoints', () => {
  const canvasClass = canvasClassName('md:grid-cols-2 lg:grid-cols-4');
  const thumbnailClass = canvasClassName('md:grid-cols-2', 'studio-section');
  assert.equal(canvasClass, 'studio-md:grid-cols-2 studio-lg:grid-cols-4');
  assert.equal(thumbnailClass, 'studio-section-md:grid-cols-2');
  const css = buildResponsiveCanvasCss([flexRule], new Map([['.md\\:flex', '.studio-section-md\\:flex']]));
  assert.ok(css.includes('.studio-section-md\\:flex'));
  assert.ok(!css.includes('.studio-md\\:flex'));
});

test('unmatched nested rules emit no empty CSS wrappers', () => {
  assert.equal(buildResponsiveCanvasCss([{
    cssText: '.container {}', selectorText: '.container', style: { cssText: 'width: 100%;' }, cssRules: [
      { cssText: '@media (min-width: 768px) {}', type: 4, conditionText: '(min-width: 768px)', cssRules: [] },
      { cssText: '@media (min-width: 1024px) {}', type: 4, conditionText: '(min-width: 1024px)', cssRules: [] },
    ],
  }], flexAliases), '');
});
