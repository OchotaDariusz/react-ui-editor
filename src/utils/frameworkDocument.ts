import type { BootstrapVersion, NodesMap, SeoMetadata, TailwindVersion, ThemeVariable, UiGraphicFramework } from '../types/editor';
import { buildCanvasFrameworkScopedCss } from './uiFrameworkEngine';
import { buildShadcnCss, generateShadcnReactJsxExport } from './shadcn';
import { buildThemeCssRules, generateReactJSX } from './editorLogic';
import { buildElementCustomStyleCssRules } from './cssEditor';
import { buildConditionalPlainHtmlDocument, generateMuiReactJsxExport } from './materialSupport';
import { getBootstrapAssets } from './bootstrapSupport';
import { generateHtmlExport } from './exportFormats';
import { studioResponsiveCss } from './studioResponsive';

interface DocumentOptions {
  uiFramework: UiGraphicFramework;
  themeVars?: ThemeVariable[];
  bootstrapVersion?: BootstrapVersion;
  tailwindVersion?: TailwindVersion;
  seo?: SeoMetadata;
  sharedThemeCss?: string;
  pretty?: boolean;
  includeScripts?: boolean;
  semanticHtml5?: boolean;
}

function layoutCss(framework: UiGraphicFramework, canvas: boolean) {
  if (framework !== 'bootstrap' && framework !== 'material') return '';
  const query = canvas ? '@container studio-canvas' : '@media';
  const materialCss = framework === 'material' ? `
.studio-full { width: 100%; }
.studio-card-title { margin: 0; font-size: 1.125rem; line-height: 1.75rem; font-weight: 600; color: #0f172a; }
.studio-card-description { margin: 0; font-size: .875rem; line-height: 1.25rem; color: #475569; }
` : '';
  return `${materialCss}
.studio-page, .studio-stack { display: flex; flex-direction: column; min-width: 0; gap: 1rem; }
.studio-page { padding: 1rem; background: var(--color-surface, white); color: var(--color-text, #1d1b20); }
.studio-row { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; }
.studio-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
.studio-card { min-width: 0; }
.studio-media { max-width: 100%; height: auto; border-radius: 12px; }
.studio-inline { width: fit-content; max-width: 100%; }
.studio-field { width: 100%; }
.studio-heading { font-size: var(--font-size-heading, 1.75rem); line-height: 1.2; font-weight: 600; }
.studio-body { font-size: var(--font-size-body, 1rem); line-height: 1.5; }
${query} (min-width: 768px) {
  .studio-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .studio-page { padding: 2rem; gap: 1.5rem; }
}
`;
}

export function scopeCanvasCss(css: string) {
  if (!css) return '';
  return `@scope ([data-canvas-artboard="true"]) {\n${css}\n}`;
}

export function frameworkCanvasCss(nodes: NodesMap, options: DocumentOptions) {
  const { uiFramework, bootstrapVersion = '5.2.3', themeVars = [] } = options;
  // Bootstrap selectors already include the artboard itself. Nesting those
  // in @scope would require a second artboard inside the first one.
  const bootstrap = uiFramework === 'bootstrap' ? buildCanvasFrameworkScopedCss(bootstrapVersion, themeVars) : '';
  const scoped = [
    uiFramework === 'shadcn' ? buildShadcnCss(themeVars) : '',
    layoutCss(uiFramework, true),
    studioResponsiveCss(nodes, true),
  ].filter(Boolean).join('\n');
  return [bootstrap, scopeCanvasCss(scoped)].filter(Boolean).join('\n');
}

function documentCss(nodes: NodesMap, options: DocumentOptions) {
  return [layoutCss(options.uiFramework, false), options.sharedThemeCss, studioResponsiveCss(nodes)]
    .filter(Boolean).join('\n');
}

export function generateFrameworkHtml(nodes: NodesMap, options: DocumentOptions) {
  const { uiFramework, themeVars = [], bootstrapVersion = '5.2.3', seo, includeScripts = true } = options;
  const css = documentCss(nodes, options);
  if (uiFramework === 'material') {
    // MUI is a React renderer. Use native HTML and scoped style equivalents for the static format.
    const staticCss = `
      .studio-card { background: white; padding: 1.5rem; display:flex; flex-direction:column; gap:.75rem; border-radius: 8px; box-shadow:0 2px 6px #0002; }
      button.studio-inline, span.studio-inline { background:var(--color-primary,#1976d2); color:white; border:0; border-radius:4px; padding:.625rem 1rem; }
      span.studio-inline { border-radius:1rem; font-size:.8125rem; }
      .studio-field { box-sizing:border-box; padding:.875rem; border:1px solid #bbb; border-radius:4px; }`;
    return buildConditionalPlainHtmlDocument({ nodes, themeVars, sharedThemeCss: staticCss + '\n' + css, seo, includeScripts });
  }
  const sharedThemeCss = uiFramework === 'shadcn' ? buildShadcnCss(themeVars) + '\n' + css : css;
  return generateHtmlExport(nodes, themeVars, seo, {
    sharedThemeCss, semanticHtml5: options.semanticHtml5, includeScripts,
    bootstrapVersion: uiFramework === 'bootstrap' ? bootstrapVersion : undefined,
    tailwindVersion: uiFramework === 'shadcn' ? 'v4' : options.tailwindVersion,
  });
}

export function generateFrameworkJsx(nodes: NodesMap, options: DocumentOptions) {
  const { uiFramework, themeVars = [], bootstrapVersion = '5.2.3', pretty = true, seo } = options;
  const sharedCss = documentCss(nodes, options);
  if (uiFramework === 'shadcn') return generateShadcnReactJsxExport(nodes, themeVars, pretty, seo, sharedCss);
  const css = [buildThemeCssRules(themeVars, nodes, '[data-node-id="root"]'), sharedCss, buildElementCustomStyleCssRules(nodes)]
    .filter(Boolean).join('\n');
  if (uiFramework === 'material') return generateMuiReactJsxExport(nodes, themeVars, pretty, css);
  return generateReactJSX(nodes, seo, pretty ? 'pretty' : 'minified', {
    css,
    bootstrapStylesheet: uiFramework === 'bootstrap' ? getBootstrapAssets(bootstrapVersion).cssUrl : undefined,
  });
}
