import type {
  NodeBlueprint,
  NodesMap,
} from '../types/editor';
import {
  generateId,
  insertPageTemplateIntoTree,
} from './editorLogic';
import { hasCode } from './codeWorkspace';

export type PageTemplateKind = 'page' | 'section';
export type TemplateInsertMode = 'append' | 'replace';

interface PageBlueprint extends NodeBlueprint {
  page?: {
    snippets?: string;
    css?: string;
    nodeIds: string[];
  };
}

export interface CustomPageTemplateRecord {
  id: string;
  name: string;
  description: string;
  category: string;
  kind: PageTemplateKind;
  nodeCount: number;
  createdAt: number;
  root: PageBlueprint;
}

export const CUSTOM_PAGE_TEMPLATES_STORAGE_KEY =
  'react-ui-studio:custom-page-templates:v1';

export const countBlueprintNodes = (bp: NodeBlueprint): number =>
  1 +
  (bp.children || []).reduce(
    (sum, child) => sum + countBlueprintNodes(child),
    0
  );

export const serializeNodeSubtreeToBlueprint = (
  nodes: NodesMap,
  nodeId: string,
  sourceIds?: string[]
): NodeBlueprint | null => {
  const node = nodes[nodeId];
  if (!node) return null;
  sourceIds?.push(nodeId);
  const children = node.children
    .map((childId) => serializeNodeSubtreeToBlueprint(nodes, childId, sourceIds))
    .filter((item): item is NodeBlueprint => item !== null);

  return {
    type: node.type,
    name: node.name,
    ...(node.variant !== undefined ? { variant: node.variant } : {}),
    ...(node.content !== undefined ? { content: node.content } : {}),
    ...(node.hidden ? { hidden: true } : {}),
    ...(node.locked ? { locked: true } : {}),
    props: { ...(node.props || {}) },
    ...(node.themeOverrides && Object.keys(node.themeOverrides).length > 0
      ? { themeOverrides: { ...node.themeOverrides } }
      : {}),
    ...(node.customStyleCss !== undefined
      ? { customStyleCss: node.customStyleCss }
      : {}),
    ...(node.htmlAttrs && Object.keys(node.htmlAttrs).length > 0
      ? { htmlAttrs: { ...node.htmlAttrs } }
      : {}),
    ...(node.sourceLibrary ? { sourceLibrary: node.sourceLibrary } : {}),
    ...(node.materialMeta ? { materialMeta: { ...node.materialMeta } } : {}),
    ...(children.length > 0 ? { children } : {}),
  };
};

export const createCustomPageTemplateFromCanvas = (
  nodes: NodesMap,
  rawName: string,
  rawDescription = ''
): CustomPageTemplateRecord | null => {
  const rootNode = nodes.root;
  if (!rootNode || rootNode.children.length === 0) return null;

  const trimmedName = rawName.trim() || 'Własny szablon strony';
  const trimmedDesc =
    rawDescription.trim() ||
    `Zapisany układ (${rootNode.children.length} ${
      rootNode.children.length === 1 ? 'sekcja' : 'sekcje/sekcji'
    })`;

  let templateRoot: PageBlueprint;
  const nodeIds = hasCode(nodes) || rootNode.props.pageCss ? [] as string[] : undefined;
  if (rootNode.children.length === 1) {
    const single = serializeNodeSubtreeToBlueprint(nodes, rootNode.children[0], nodeIds);
    if (!single) return null;
    templateRoot = single;
  } else {
    nodeIds?.push('root');
    const childBlueprints = rootNode.children
      .map((childId) => serializeNodeSubtreeToBlueprint(nodes, childId, nodeIds))
      .filter((item): item is NodeBlueprint => item !== null);
    if (childBlueprints.length === 0) return null;
    templateRoot = {
      type: 'Container',
      name: trimmedName,
      props: {
        className: 'w-full flex flex-col gap-6 bg-white',
      },
      children: childBlueprints,
    };
  }

  templateRoot.page = {
    snippets: rootNode.props.codeSnippets,
    css: rootNode.props.pageCss,
    nodeIds: nodeIds ?? [],
  };

  return {
    id: `custom-tpl-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`,
    name: trimmedName,
    description: trimmedDesc,
    category: 'Własne',
    kind: rootNode.children.length > 1 ? 'page' : 'section',
    nodeCount: countBlueprintNodes(templateRoot),
    createdAt: Date.now(),
    root: templateRoot,
  };
};

export const applyPageTemplateToTree = (
  prevNodes: NodesMap,
  selectedId: string,
  blueprint: PageBlueprint,
  mode: TemplateInsertMode,
  options?: { flattenChildrenOnReplace?: boolean },
  idFactory: () => string = generateId
): { nodes: NodesMap; createdId: string | null } => {
  if (mode === 'append') {
    return insertPageTemplateIntoTree(prevNodes, selectedId, blueprint, idFactory);
  }

  const root = prevNodes.root;
  if (!root) return { nodes: prevNodes, createdId: null };

  const props = { ...root.props };
  if (blueprint.page?.snippets) props.codeSnippets = blueprint.page.snippets;
  else delete props.codeSnippets;
  if (blueprint.page?.css) props.pageCss = blueprint.page.css;
  else delete props.pageCss;
  let nextNodes: NodesMap = {
    root: {
      ...root,
      props,
      children: [],
    },
  };

  const shouldFlatten =
    Boolean(options?.flattenChildrenOnReplace) &&
    blueprint.type === 'Container' &&
    Array.isArray(blueprint.children) &&
    blueprint.children.length > 1;

  let sourceIndex = shouldFlatten ? 1 : 0;
  const assigned = new Set(['root']);
  const restoreId = () => {
    const sourceId = blueprint.page?.nodeIds?.[sourceIndex++];
    const id = typeof sourceId === 'string' && sourceId && !(sourceId in Object.prototype) && !assigned.has(sourceId)
      ? sourceId
      : idFactory();
    assigned.add(id);
    return id;
  };

  if (shouldFlatten && blueprint.children) {
    let firstCreatedId: string | null = null;
    for (const sectionBp of blueprint.children) {
      const res = insertPageTemplateIntoTree(
        nextNodes,
        'root',
        sectionBp,
        restoreId
      );
      nextNodes = res.nodes;
      if (!firstCreatedId && res.createdId) {
        firstCreatedId = res.createdId;
      }
    }
    return {
      nodes: nextNodes,
      createdId: firstCreatedId || 'root',
    };
  }

  return insertPageTemplateIntoTree(nextNodes, 'root', blueprint, restoreId);
};

export const loadCustomPageTemplates = (): CustomPageTemplateRecord[] => {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(CUSTOM_PAGE_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomPageTemplateRecord =>
        Boolean(item && typeof item === 'object' && item.id && item.name && item.root)
    );
  } catch {
    return [];
  }
};

export const saveCustomPageTemplates = (
  records: CustomPageTemplateRecord[]
): void => {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      CUSTOM_PAGE_TEMPLATES_STORAGE_KEY,
      JSON.stringify(records.slice(0, 30))
    );
  } catch {
    // Ignore quota errors
  }
};
