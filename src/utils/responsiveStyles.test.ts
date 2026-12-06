import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { compile } from '@tailwindcss/node';
import { clearResponsiveStyles, getResponsiveOverrideCount, readResponsiveStyle, RESPONSIVE_STYLE_CONTROLS, setResponsiveStyle } from './responsiveStyles';

test('editing a breakpoint preserves base, other breakpoints and interaction variants', () => {
  const source = 'flex flex-col sm:flex-row md:flex-col md:hover:flex-row lg:flex-col dark:md:flex-row';
  assert.equal(setResponsiveStyle(source, 'md', 'direction', 'flex-row'),
    'flex flex-col sm:flex-row md:hover:flex-row lg:flex-col dark:md:flex-row md:flex-row');
});

test('the mobile-first cascade follows breakpoint order instead of class string order', () => {
  const source = 'lg:grid-cols-4 md:grid-cols-3 grid-cols-1 sm:grid-cols-2';
  assert.deepEqual(readResponsiveStyle(source, 'base', 'columns'), { explicit: 'grid-cols-1', effective: 'grid-cols-1', source: 'base', important: false });
  assert.equal(readResponsiveStyle(source, 'md', 'columns').effective, 'grid-cols-3');
  assert.equal(readResponsiveStyle(source, 'lg', 'columns').effective, 'grid-cols-4');
  assert.deepEqual(readResponsiveStyle('grid-cols-1 sm:grid-cols-2 lg:grid-cols-4', 'md', 'columns'),
    { explicit: '', effective: 'grid-cols-2', source: 'sm', important: false });
});

test('removing an override restores inheritance and preserves other properties', () => {
  const next = setResponsiveStyle('p-4 md:p-8 lg:p-12 md:text-center', 'md', 'padding', '');
  assert.equal(next, 'p-4 lg:p-12 md:text-center');
  assert.equal(readResponsiveStyle(next, 'md', 'padding').effective, 'p-4');
});

test('uniform spacing replaces axis and side conflicts only in the selected breakpoint', () => {
  assert.equal(setResponsiveStyle('p-4 md:px-8 md:pt-12 md:p-2 lg:pr-4 md:hover:p-1', 'md', 'padding', 'p-6'),
    'p-4 lg:pr-4 md:hover:p-1 md:p-6');
  assert.equal(setResponsiveStyle('gap-2 md:gap-x-8 md:gap-y-2 lg:gap-4', 'md', 'gap', 'gap-6'),
    'gap-2 lg:gap-4 md:gap-6');
});

test('arbitrary typography values do not remove text color or alignment', () => {
  const next = setResponsiveStyle('text-[#123456] md:text-[length:var(--title)] md:text-white md:text-center md:hover:text-4xl', 'md', 'fontSize', 'text-3xl');
  assert.equal(next, 'text-[#123456] md:text-white md:text-center md:hover:text-4xl md:text-3xl');
});

test('arbitrary selectors and state modifiers are never treated as plain breakpoint styles', () => {
  const source = '[&:nth-child(2)]:md:grid md:[&:hover]:grid md:focus:grid md:grid';
  assert.equal(setResponsiveStyle(source, 'md', 'display', 'flex'),
    '[&:nth-child(2)]:md:grid md:[&:hover]:grid md:focus:grid md:flex');
});

test('font size changes replace slash line-height syntax while preserving text color', () => {
  assert.equal(setResponsiveStyle('md:text-lg/7 md:text-blue-600 text-sm/6', 'md', 'fontSize', 'text-xl'),
    'md:text-blue-600 text-sm/6 md:text-xl');
});

test('important flags are recognized and retained when an inherited style requires them', () => {
  assert.equal(readResponsiveStyle('!flex md:grid', 'md', 'display').effective, 'flex');
  assert.equal(setResponsiveStyle('!flex md:grid', 'md', 'display', 'block'), '!flex md:!block');
  assert.equal(setResponsiveStyle('md:flex! md:grid', 'md', 'display', 'hidden'), 'md:!hidden');
});

test('reset clears only managed styles in the exact breakpoint', () => {
  const source = 'p-4 md:p-8 md:pl-2 md:text-3xl md:bg-red-500 md:rounded-xl md:hover:p-2 lg:p-12';
  assert.equal(getResponsiveOverrideCount(source, 'md'), 3);
  assert.equal(clearResponsiveStyles(source, 'md'), 'p-4 md:bg-red-500 md:rounded-xl md:hover:p-2 lg:p-12');
});

test('invalid utilities cannot inject unrelated class changes', () => {
  assert.equal(setResponsiveStyle('md:p-4', 'md', 'padding', 'p-4 md:hidden'), 'md:p-4');
  assert.equal(setResponsiveStyle('md:flex', 'md', 'display', 'md:grid'), 'md:flex');
});

test('the production safelist emits every control value and important variant', async () => {
  const source = await readFile(new URL('../styles/responsiveUtilities.css', import.meta.url), 'utf8');
  const compiler = await compile(`@import "tailwindcss";\n${source}`, {
    base: fileURLToPath(new URL('../../', import.meta.url)),
    onDependency: () => {},
  });
  const css = compiler.build([]);
  for (const { options } of RESPONSIVE_STYLE_CONTROLS) {
    for (const [utility] of options) {
      for (const scope of ['', 'md:', 'lg:']) {
        for (const important of ['', '!']) {
          const candidate = `${scope}${important}${utility}`;
          const selector = `.${candidate.replace(/([^a-zA-Z0-9_-])/g, '\\$1')}`;
          assert.ok(css.includes(`${selector} {`), `Missing compiled utility ${candidate}`);
        }
      }
    }
  }
});
