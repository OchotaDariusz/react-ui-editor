import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useDrag } from 'react-dnd';
import { Eye, GripVertical, Monitor, Smartphone, Tablet, X, type LucideIcon } from 'lucide-react';
import type { PageTemplateDefinition } from '../constants/editorDefaults';
import { DND_LIBRARY_COMPONENT_TYPE, type NodesMap } from '../types/editor';
import { useResponsiveCanvas } from '../hooks/useResponsiveCanvas';
import { applyPageTemplateToTree, type TemplateInsertMode } from '../utils/pageTemplates';
import { updateStyledPage } from '../utils/projectStyle';
import { studioResponsiveCss } from '../utils/studioResponsive';
import { buildElementCustomStyleCssRules } from '../utils/cssEditor';
import { buildArbitraryGridCssRules } from '../utils/gridLayout';
import { buildArbitrarySizeCssRules } from '../utils/smartGuides';
import { CanvasNode } from './CanvasNode';

interface Props {
  template: PageTemplateDefinition;
  mode: TemplateInsertMode;
  nodes: NodesMap;
  onInsert: () => void;
}

export function TemplateCard({ template, icon: Icon, frameworkLabel, mode, nodes, onInsert }: Props & {
  icon: LucideIcon;
  frameworkLabel?: string;
}) {
  const [preview, setPreview] = useState(false);
  const [{ dragging }, drag] = useDrag(() => ({
    type: DND_LIBRARY_COMPONENT_TYPE,
    item: { libraryBlueprint: template.root, libraryItemId: template.id, libraryItemName: template.name },
    collect: (monitor) => ({ dragging: monitor.isDragging() }),
  }), [template]);
  return (
    <article className={`rounded-xl border border-slate-200 bg-white hover:border-blue-300 ${dragging ? 'opacity-50' : ''}`}>
      <button type="button" ref={(el) => { drag(el); }} data-testid={`template-card-${template.id}`}
        className="flex w-full cursor-grab items-start gap-2 rounded-xl p-3 text-left active:cursor-grabbing"
        onClick={onInsert} title={`Click to ${mode} · Drag to insert a copy`}>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700"><Icon size={16} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-slate-900">{template.name}</span>
          <span className="mt-1 block text-[11px] leading-snug text-slate-500">{template.description}</span>
        </span>
        <GripVertical size={14} className="shrink-0 text-slate-400" />
      </button>
      <div className="flex items-center justify-between gap-1 border-t border-slate-100 px-2">
        <span className="truncate pl-1 text-[10px] font-medium text-slate-500">
          {frameworkLabel ? `${frameworkLabel} · Responsive` : template.kind === 'page' ? 'Full page' : template.category}
        </span>
        <button type="button" aria-label={`Preview ${template.name}`} aria-haspopup="dialog"
          className="flex min-h-9 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 [@media(pointer:coarse)]:min-h-11"
          onClick={() => setPreview(true)}><Eye size={14} />Preview</button>
      </div>
      {preview && <TemplatePreview template={template} nodes={nodes} mode={mode}
        onClose={() => setPreview(false)} onInsert={onInsert} />}
    </article>
  );
}

const ignore = () => {};
const devices = [
  { width: 375, name: 'Phone', icon: Smartphone },
  { width: 768, name: 'Tablet', icon: Tablet },
  { width: 1280, name: 'Desktop', icon: Monitor },
];

function TemplatePreview({ template, nodes, mode, onInsert, onClose }: Props & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => window.innerWidth < 640 ? 375 : 1280);
  const [available, setAvailable] = useState(0);
  const tree = useMemo(() => updateStyledPage(nodes, applyPageTemplateToTree(
    nodes, 'root', template.root, 'replace', { flattenChildrenOnReplace: template.kind === 'page' }
  ).nodes), [nodes, template]);
  const responsive = useResponsiveCanvas(tree);
  const css = useMemo(() => [
    buildElementCustomStyleCssRules(tree), buildArbitraryGridCssRules(tree),
    buildArbitrarySizeCssRules(tree), studioResponsiveCss(tree, true),
  ].join('\n'), [tree]);
  useLayoutEffect(() => {
    dialog.current?.showModal();
    const area = stage.current!;
    const measure = () => setAvailable(area.clientWidth - 24);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, []);
  return (
    <dialog role="dialog" ref={dialog} onClose={onClose} aria-label={`Preview ${template.name}`}
      className="m-auto h-[92dvh] w-[96vw] max-w-6xl overflow-hidden rounded-2xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/50">
      <div className="flex h-full flex-col">
        <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2">
          <h2 className="min-w-0 flex-1 truncate text-sm font-bold">{template.name}</h2>
          <div className="flex rounded-lg bg-slate-100 p-1 max-sm:order-last max-sm:w-full">
            {devices.map(({ name, width: value, icon: Icon }) => (
              <button type="button" key={value} aria-label={name} aria-pressed={width === value}
                className="flex min-h-9 flex-1 items-center justify-center gap-2 rounded-md px-3 text-xs font-medium text-slate-600 aria-pressed:bg-white aria-pressed:text-blue-700 aria-pressed:shadow-sm"
                onClick={() => setWidth(value)}><Icon size={15} />{value}</button>
            ))}
          </div>
          <button type="button" className="grid h-10 w-10 place-items-center rounded-lg hover:bg-slate-100" aria-label="Close preview"
            onClick={() => dialog.current?.close()}><X size={18} /></button>
        </header>
        <div ref={stage} className="min-h-0 flex-1 overflow-auto overscroll-contain bg-slate-100 p-3">
          <style>{css}</style>
          <style data-responsive-canvas>{responsive}</style>
          <div data-canvas-artboard="true" data-testid="template-preview-artboard" inert
            className="mx-auto flex min-h-full flex-col overflow-hidden bg-white shadow-sm"
            style={{ width, zoom: Math.min(1, Math.max(.1, available / width)), containerName: 'studio-canvas', containerType: 'inline-size' }}>
            <CanvasNode id="root" nodes={tree} themeVars={tree.root.projectStyle?.themeVars}
              selectedId="" selectedIds={[]} previewMode showGuides={false} onSelect={ignore}
              onMoveNode={ignore} onDropNewIcon={ignore} onDropSavedComponent={ignore} onDropAsset={ignore} />
          </div>
        </div>
        <footer className="flex items-center justify-end gap-3 border-t border-slate-200 p-3">
          <button type="button" className="h-11 rounded-lg px-4 text-sm hover:bg-slate-100" onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" className="h-11 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
            onClick={() => { dialog.current?.close(); onInsert(); }}>
            {mode === 'replace' ? 'Replace page' : 'Append layout'}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
