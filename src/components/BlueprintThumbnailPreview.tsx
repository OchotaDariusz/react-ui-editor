import { getLucideIcon } from '../constants/lucideIcons';
import type { NodeBlueprint } from '../types/editor';
import { getLibraryThumbnailProfile } from '../utils/libraryPreview';
import type { UiLibraryPreviewKind } from '../utils/uiLibrary';

interface BlueprintThumbnailPreviewProps {
  itemId: string;
  blueprint: NodeBlueprint;
  previewKind: UiLibraryPreviewKind;
  compactGrid?: boolean;
}

/**
 * Recursively renders a static, non-interactive live miniature of a NodeBlueprint
 * using its real Tailwind classes, typography, icons, and layout.
 * Uses non-interactive spans/divs for Button/Input so the preview is safely
 * nested inside the Library item <button> without invalid HTML nesting.
 */
export function BlueprintPreviewNode({
  node,
  nodeKey,
  transformClassName,
}: {
  node: NodeBlueprint;
  nodeKey: string;
  transformClassName?: (className: string) => string;
}) {
  const cls = transformClassName ? transformClassName(node.props.className || '') : node.props.className || '';
  const children = node.children || [];

  switch (node.type) {
    case 'Container':
    case 'Grid':
      return (
        <div className={cls}>
          {children.map((child, idx) => (
            <BlueprintPreviewNode
              key={`${nodeKey}-${idx}`}
              node={child}
              nodeKey={`${nodeKey}-${idx}`}
              transformClassName={transformClassName}
            />
          ))}
        </div>
      );

    case 'Heading':
      return (
        <div className={cls}>
          {node.content ?? node.props.content ?? 'Nagłówek'}
        </div>
      );

    case 'Text':
      return (
        <p className={cls}>{node.content ?? node.props.content ?? 'Tekst'}</p>
      );

    case 'Button':
      return (
        <span className={`inline-flex items-center justify-center ${cls}`}>
          {node.content ?? node.props.content ?? 'Przycisk'}
        </span>
      );

    case 'Badge':
      return (
        <span className={`inline-flex items-center ${cls}`}>
          {node.content ?? node.props.content ?? 'Etykieta'}
        </span>
      );

    case 'Input':
      return (
        <div className={`text-left text-slate-400 truncate ${cls}`}>
          {node.props.placeholder || 'Wpisz wartość...'}
        </div>
      );

    case 'Image':
      return (
        <div
          className={`bg-slate-200 flex items-center justify-center text-xs text-slate-500 ${cls}`}
        >
          {node.props.alt || 'Obraz'}
        </div>
      );

    case 'Icon': {
      const IconComponent = getLucideIcon(node.props.iconName);
      return <IconComponent className={cls} aria-hidden="true" />;
    }
  }
}

export function BlueprintThumbnailPreview({
  itemId,
  blueprint,
  previewKind,
  compactGrid = false,
}: BlueprintThumbnailPreviewProps) {
  const profile = getLibraryThumbnailProfile(previewKind);
  const stageHeightClass = compactGrid
    ? profile.gridStageHeightClass
    : profile.stageHeightClass;
  const scaleClass = compactGrid ? profile.gridScaleClass : profile.scaleClass;

  return (
    <div
      data-testid={`library-thumbnail-${itemId}`}
      aria-hidden="true"
      className={`relative w-full ${stageHeightClass} overflow-hidden rounded-lg border border-slate-200/90 dark:border-slate-700/80 ${profile.surfaceClass} pointer-events-none select-none`}
    >
      <div className="absolute inset-0 flex items-center justify-center p-2">
        <div
          className={`shrink-0 ${profile.canvasWidthClass} ${scaleClass} origin-center text-left`}
        >
          <BlueprintPreviewNode node={blueprint} nodeKey={itemId} />
        </div>
      </div>
    </div>
  );
}
