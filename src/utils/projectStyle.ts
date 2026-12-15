import type { NodesMap, ProjectStyle, UiGraphicFramework } from '../types/editor';
import {
  adaptNewlyCreatedNodesToFramework, convertCanvasTreeToFramework, convertSingleNodeToFramework,
  frameworkSource, UI_FRAMEWORK_PROFILES,
} from './uiFrameworkEngine';
import type { NodesUpdater } from './editorHistory';
import { DEFAULT_THEME_VARS } from '../constants/editorDefaults';

function withStyle(nodes: NodesMap, projectStyle: ProjectStyle): NodesMap {
  return nodes.root.projectStyle === projectStyle ? nodes
    : { ...nodes, root: { ...nodes.root, projectStyle } };
}

// Only migrate the original presets when opening a save. Edited classes and
// raw source updates belong to the author.
function migrateMuiPresets(nodes: NodesMap) {
  let result = nodes;
  for (const node of Object.values(nodes)) {
    if (node.sourceLibrary !== 'mui-v9') continue;
    const current = node.props.className;
    let className;
    if (node.name === 'MUI Card Title' && current === 'text-lg font-semibold text-slate-900') className = 'studio-card-title';
    if (node.name === 'MUI Card Body' && current === 'text-sm text-slate-600') className = 'studio-card-description';
    if (current === 'w-full' && ['TextField', 'Menubar', 'Card', 'Alert'].includes(node.materialMeta?.componentTag ?? '')) {
      className = 'studio-full';
    }
    if (!className) continue;
    if (result === nodes) result = { ...nodes };
    result[node.id] = { ...node, props: { ...node.props, className } };
  }
  return result;
}

/** Normalize legacy mixed projects once, before their first editable snapshot. */
export function openStyledPage(nodes: NodesMap, style: ProjectStyle): NodesMap {
  const tree = adaptNewlyCreatedNodesToFramework({}, nodes, style.uiFramework, style);
  return withStyle(style.uiFramework === 'material' ? migrateMuiPresets(tree) : tree, style);
}

export function changePageFramework(nodes: NodesMap, framework: UiGraphicFramework): NodesMap {
  const style = nodes.root.projectStyle!;
  if (style.uiFramework === framework) return nodes;
  const { nodes: tree, themeVars } = convertCanvasTreeToFramework(nodes, framework, style);
  const oldDefaults = UI_FRAMEWORK_PROFILES[style.uiFramework].defaultThemeVars;
  for (const token of style.themeVars) {
    if (oldDefaults.some(item => item.name === token.name && item.value === token.value)) continue;
    if (DEFAULT_THEME_VARS.some(item => item.id === token.id && item.name === token.name && item.value === token.value)
      && themeVars.some(item => item.name === token.name)) continue;
    const index = themeVars.findIndex(item => item.name === token.name);
    if (index < 0) themeVars.push(token);
    else themeVars[index] = token;
  }
  return withStyle(tree, { ...style, uiFramework: framework, themeVars });
}

/** All insertion paths (library, drag, import, templates, reset and paste) share this adapter. */
export function updateStyledPage(current: NodesMap, update: NodesUpdater): NodesMap {
  const next = typeof update === 'function' ? update(current) : update;
  if (current === next) return current;
  const style = current.root.projectStyle!;
  const tree = adaptNewlyCreatedNodesToFramework(current, next, style.uiFramework, style);
  return withStyle(tree, style);
}

/** Raw markup owns class names. New layers still use the project's component renderer. */
export function bindSourceNodes(previous: NodesMap, next: NodesMap): NodesMap {
  const style = previous.root.projectStyle;
  if (previous === next || !style) return next;
  const library = frameworkSource(style.uiFramework, style.bootstrapVersion);
  let result = next;
  for (const node of Object.values(next)) {
    if (node.type === 'CodeBlock' || node.sourceLibrary === library) continue;
    const converted = convertSingleNodeToFramework(node, style.uiFramework, style, next);
    if (result === next) result = { ...next };
    result[node.id] = { ...converted, props: { ...node.props } };
  }
  return withStyle(result, style);
}
