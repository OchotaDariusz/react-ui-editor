import type { BootstrapVersion, LibrarySourceId, NodeBlueprint, UiGraphicFramework } from '../types/editor';
import { getBootstrapComponentsForVersion } from './bootstrapSupport';
import { MATERIAL_COMPONENT_EXAMPLES } from './materialSupport';
import { libraryBlocks } from './libraryBlocks';
import { SHADCN_LIBRARY_COMPONENTS } from './shadcn';
import { UI_LIBRARY_COMPONENTS, type UiLibraryComponent } from './uiLibrary';
import { frameworkSource } from './uiFrameworkEngine';

function tagBlueprint(blueprint: NodeBlueprint, sourceLibrary: LibrarySourceId): NodeBlueprint {
  return {
    ...blueprint,
    sourceLibrary,
    children: blueprint.children?.map(child => tagBlueprint(child, sourceLibrary)),
  };
}

export function frameworkLibrary(framework: UiGraphicFramework, version: BootstrapVersion): UiLibraryComponent[] {
  if (framework === 'shadcn') return SHADCN_LIBRARY_COMPONENTS;
  const blocks = libraryBlocks(framework, version);
  if (framework === 'tailwind') return [...UI_LIBRARY_COMPONENTS, ...blocks];
  const items = framework === 'bootstrap'
    ? getBootstrapComponentsForVersion(version)
    : MATERIAL_COMPONENT_EXAMPLES.filter(item => item.source === 'mui-v9');
  const examples = items.map<UiLibraryComponent>(({ id, title, description, blueprint, category }) => {
    const form = category.includes('Forms');
    const navigation = category.includes('Layout');
    const feedback = category === 'Feedback' || id.includes('alert');
    return {
      id, name: title, description, keywords: [title, description, category, framework].join(' '),
      category: form ? 'forms' : navigation ? 'navigation' : feedback ? 'feedback' : 'cards',
      categoryLabel: category,
      previewKind: form ? 'login-card' : navigation ? 'navbar' : feedback ? 'info-alert' : 'feature-card',
      blueprint: tagBlueprint(blueprint, frameworkSource(framework, version)),
    };
  });
  return [...examples, ...blocks];
}
