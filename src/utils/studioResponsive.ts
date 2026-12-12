import type { NodesMap } from '../types/editor';
import { CANVAS_CONTAINER_NAME } from './responsiveCanvas';
import { RESPONSIVE_STYLE_CONTROLS, type ResponsiveStyleProperty, type StyleBreakpoint } from './responsiveStyles';

type Scope = StyleBreakpoint | 'phone';
const scopes: Scope[] = ['base', 'phone', 'md', 'lg'];
const ranges = { phone: '(width < 768px)', md: '(min-width: 768px)', lg: '(min-width: 1024px)' };
const values: Record<string, string> = {
  block: 'display: block', flex: 'display: flex', grid: 'display: grid',
  'inline-flex': 'display: inline-flex', hidden: 'display: none',
  'flex-col': 'flex-direction: column', 'flex-row': 'flex-direction: row',
  'flex-col-reverse': 'flex-direction: column-reverse', 'flex-row-reverse': 'flex-direction: row-reverse',
  'w-auto': 'width: auto', 'w-full': 'width: 100%', 'w-fit': 'width: fit-content',
  'w-1/2': 'width: 50%', 'w-1/3': 'width: 33.333333%', 'w-2/3': 'width: 66.666667%',
  'items-start': 'align-items: flex-start', 'items-end': 'align-items: flex-end',
  'items-center': 'align-items: center', 'items-stretch': 'align-items: stretch', 'items-baseline': 'align-items: baseline',
  'justify-start': 'justify-content: flex-start', 'justify-end': 'justify-content: flex-end',
  'justify-center': 'justify-content: center', 'justify-between': 'justify-content: space-between',
  'justify-around': 'justify-content: space-around', 'justify-evenly': 'justify-content: space-evenly',
};

interface Rule {
  scope: Scope;
  property: ResponsiveStyleProperty;
  value: string;
  css: string;
}

// Keep the control vocabulary shared across frameworks. Only emit whitelisted declarations.
const rules = new Map<string, Rule>();
const token = (scope: Scope, value: string) => `studio-${scope}-${value.replace('/', '-')}`;
for (const { property, options } of RESPONSIVE_STYLE_CONTROLS) {
  for (const [value, label] of options) {
    let css = values[value];
    if (property === 'columns') css = `grid-template-columns: repeat(${value.slice(10)}, minmax(0, 1fr))`;
    if (property === 'textAlign') css = `text-align: ${value.slice(5)}`;
    if (property === 'padding' || property === 'gap' || property === 'fontSize') {
      css = `${property === 'fontSize' ? 'font-size' : property}: ${parseInt(label, 10)}px`;
    }
    for (const scope of scopes) rules.set(token(scope, value), { scope, property, value, css });
  }
}

export function studioResponsiveCss(nodes: NodesMap, canvas = false) {
  const selected = new Set<string>();
  const sizes = new Set<string>();
  for (const node of Object.values(nodes)) {
    const cls = node.props.className;
    if (!cls?.includes('studio-')) continue;
    for (const name of cls.split(/\s+/)) {
      if (rules.has(name)) selected.add(name);
      const size = /^studio-size-([wh])-(\d+)$/.exec(name);
      if (size) sizes.add(`.${name} { ${size[1] === 'w' ? 'width' : 'height'}: ${size[2]}px; }`);
    }
  }
  if (!selected.size) return [...sizes].join('\n');
  const atRule = canvas ? `@container ${CANVAS_CONTAINER_NAME}` : '@media';
  return [...sizes, ...scopes.map(scope => {
    const css = [...selected].flatMap(name => {
      const rule = rules.get(name)!;
      return rule.scope === scope ? [`.${name}.${name} { ${rule.css} !important; }`] : [];
    }).join('\n');
    return !css || scope === 'base' ? css : `${atRule} ${ranges[scope]} {\n${css}\n}`;
  })].filter(Boolean).join('\n');
}

function isMatch(name: string, scope: Scope, property?: ResponsiveStyleProperty) {
  const rule = rules.get(name);
  return rule?.scope === scope && (!property || property === rule.property);
}

export function readStudioStyle(className: string, scope: Scope, property: ResponsiveStyleProperty) {
  const names = className.split(/\s+/).reverse();
  const get = (at: Scope) => rules.get(names.find(name => isMatch(name, at, property)) || '')?.value || '';
  const explicit = get(scope);
  const source = explicit ? scope : scope === 'lg' && get('md') ? 'md' : scope !== 'base' && get('base') ? 'base' : null;
  return { explicit, source, effective: source ? get(source) : '' };
}

export function setStudioStyle(className: string, scope: Scope, property?: ResponsiveStyleProperty, value = '') {
  const name = token(scope, value);
  if (value && (!property || !isMatch(name, scope, property))) return className;
  const names = className.split(/\s+/).filter(name => name && !isMatch(name, scope, property));
  if (value) names.push(name);
  return names.join(' ');
}

export const countStudioStyles = (className: string, scope: Scope) =>
  className.split(/\s+/).filter(name => isMatch(name, scope)).length;
