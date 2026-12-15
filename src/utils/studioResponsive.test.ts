import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_NODES } from '../constants/editorDefaults';
import { RESPONSIVE_STYLE_CONTROLS } from './responsiveStyles';
import { countStudioStyles, readStudioStyle, setStudioStyle, studioResponsiveCss } from './studioResponsive';

const page = (className: string) => ({ root: { ...INITIAL_NODES.root, props: { className } } });

test('phone-only overrides leave the base and larger breakpoints intact', () => {
  const initial = 'btn btn-primary md:p-4';
  const larger = setStudioStyle(initial, 'md', 'padding', 'p-6');
  const base = setStudioStyle(larger, 'base', 'padding', 'p-4');
  const phone = setStudioStyle(base, 'phone', 'padding', 'p-1');
  assert.equal(readStudioStyle(phone, 'base', 'padding').effective, 'p-4');
  assert.equal(readStudioStyle(phone, 'phone', 'padding').effective, 'p-1');
  assert.equal(readStudioStyle(phone, 'lg', 'padding').effective, 'p-6');
  assert.equal(countStudioStyles(phone, 'phone'), 1);
  assert.equal(setStudioStyle(phone, 'phone'), base);
  assert.equal(setStudioStyle(phone, 'md', 'padding', 'w-full'), phone);
  assert.equal(setStudioStyle(phone, 'md', 'padding', 'p-2').includes('studio-md-p-6'), false);
});

test('studio CSS includes only used controls sorted by breakpoint, scoped to the artboard in the editor', () => {
  assert.equal(studioResponsiveCss(page('btn btn-primary studio-phone-unknown')), '');
  const nodes = page('studio-lg-grid-cols-3 studio-base-w-1-2 studio-phone-hidden studio-md-text-xl');
  const canvas = studioResponsiveCss(nodes, true);
  assert.match(canvas, /@container studio-canvas \(width < 768px\)/);
  assert.match(canvas, /width: 50%/);
  assert.match(canvas, /font-size: 20px/);
  assert.match(canvas, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.ok(canvas.indexOf('768px') < canvas.indexOf('1024px'));
  const exported = studioResponsiveCss(nodes);
  assert.match(exported, /@media \(width < 768px\)/);
  assert.doesNotMatch(exported, /@container/);
  assert.doesNotMatch(exported, /studio-lg-grid-cols-2/);
});

test('each responsive control can be edited without active framework classes', () => {
  for (const control of RESPONSIVE_STYLE_CONTROLS) {
    for (const [value] of control.options) {
      const name = setStudioStyle('', 'base', control.property, value);
      assert.equal(readStudioStyle(name, 'base', control.property).explicit, value);
      assert.match(studioResponsiveCss(page(name)), /[\w-]+: .+ !important/);
      assert.doesNotMatch(studioResponsiveCss(page(name)), /undefined|NaN/);
    }
  }
});
