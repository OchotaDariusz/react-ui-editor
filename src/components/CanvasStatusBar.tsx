import { Copy, Group, Maximize, MousePointer2, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

interface CanvasStatusBarProps {
  width: number;
  onChangeWidth: (width: number) => void;
  onFit: () => void;
  nodeCount: number;
  selectionName: string;
  selectionCount: number;
  canEdit: boolean;
  onDuplicate: () => void;
  onDelete: () => void;
  onGroup: () => void;
}

export function CanvasStatusBar({ width, onChangeWidth, onFit, nodeCount, selectionName, selectionCount, canEdit, onDuplicate, onDelete, onGroup }: CanvasStatusBarProps) {
  const [draftWidth, setDraftWidth] = useState(String(width));
  useEffect(() => setDraftWidth(String(width)), [width]);
  const applyWidth = (value: string) => {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 320 && parsed <= 2560) onChangeWidth(Math.round(parsed));
    else setDraftWidth(String(width));
  };
  const button = 'inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500';
  return (
    <footer aria-label="Canvas actions" className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-3 py-2">
      <div className="flex min-w-0 items-center gap-2 text-[11px] text-slate-500">
        <MousePointer2 className="h-3.5 w-3.5 shrink-0 text-blue-500" aria-hidden="true" />
        <span className="max-w-40 truncate font-semibold text-slate-700" title={selectionName}>{selectionCount > 1 ? `${selectionCount} layers selected` : selectionName}</span>
        <span className="hidden 2xl:inline">{nodeCount} layers</span>
        <div className="flex items-center border-l border-slate-200 pl-1">
          {selectionCount > 1 ? <button className={button} disabled={!canEdit} onClick={onGroup} title="Group selected layers" aria-label="Group selected layers"><Group className="h-3.5 w-3.5" /></button>
            : <button className={button} disabled={!canEdit} onClick={onDuplicate} title="Duplicate selection" aria-label="Duplicate selection"><Copy className="h-3.5 w-3.5" /></button>}
          <button className={button} disabled={!canEdit} onClick={onDelete} title="Delete selection" aria-label="Delete selection"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-1.5 text-[10px] text-slate-500">
          Width
          <input aria-label="Canvas width" type="number" min="320" max="2560" value={draftWidth}
            onChange={(event) => setDraftWidth(event.target.value)} onBlur={(event) => applyWidth(event.currentTarget.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') { event.currentTarget.value = String(width); setDraftWidth(String(width)); event.currentTarget.blur(); } }}
            className="h-7 w-16 rounded border border-slate-200 bg-slate-50 px-1.5 text-right font-mono text-[11px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500" />
          px
        </label>
        <button className={button} onClick={onFit} title="Fit artboard to available workspace"><Maximize className="h-3.5 w-3.5" />Fit</button>
      </div>
    </footer>
  );
}
