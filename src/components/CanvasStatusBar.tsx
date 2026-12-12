import {
  ChevronDown, Copy, Group, Maximize, Monitor, MousePointer2, RotateCw, SlidersHorizontal,
  Smartphone, Tablet, Trash2, TriangleAlert,
} from 'lucide-react';
import { useEffect, useState, type RefObject } from 'react';
import { useCanvasOverflow } from '../hooks/useCanvasOverflow';
import { PHONE_WIDTHS, rotatedPhoneWidth } from '../utils/responsiveCanvasDevices';
import './canvasStatusBar.css';

const LARGE_PRESETS = [
  { width: 768, label: 'Tablet' },
  { width: 1024, label: 'Desktop' },
  { width: 1280, label: 'Laptop' },
  { width: 1440, label: 'Wide' },
];

interface CanvasStatusBarProps {
  width: number;
  onChangeWidth: (width: number) => void;
  onFit: () => void;
  onActualSize: () => void;
  canvasRef: RefObject<HTMLDivElement | null>;
  onSelectOverflow: (id: string) => void;
  nodeCount: number;
  selectionName: string;
  selectionCount: number;
  canEdit: boolean;
  onDuplicate: () => void;
  onDelete: () => void;
  onGroup: () => void;
}

export function CanvasStatusBar({
  width, onChangeWidth, onFit, onActualSize, canvasRef, onSelectOverflow,
  nodeCount, selectionName, selectionCount, canEdit, onDuplicate, onDelete, onGroup,
}: CanvasStatusBarProps) {
  const [draftWidth, setDraftWidth] = useState(String(width));
  const overflow = useCanvasOverflow(canvasRef, width);
  const rotated = rotatedPhoneWidth(width);
  const largeDevice = LARGE_PRESETS.find(device => device.width === width);
  const device = rotated ? 'Phone' : largeDevice?.label ?? 'Custom';
  const Icon = rotated ? Smartphone : !largeDevice ? SlidersHorizontal : width === 768 ? Tablet : Monitor;
  const landscape = rotated !== undefined && width > rotated;
  const rotationLabel = landscape ? 'Rotate to portrait' : 'Rotate to landscape';
  useEffect(() => setDraftWidth(String(width)), [width]);
  const applyWidth = (value: string) => {
    const parsed = Number(value);
    const next = Number.isFinite(parsed) && parsed >= 320 && parsed <= 2560 ? Math.round(parsed) : width;
    setDraftWidth(String(next));
    if (next !== width) onChangeWidth(next);
  };
  const button = 'inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500';
  return (
    <footer aria-label="Canvas actions" className="canvas-status shrink-0 border-t border-slate-200 bg-white">
      <div className="canvas-status-row">
        <div className="canvas-selection flex min-w-0 items-center gap-2 text-[11px] text-slate-500">
          <MousePointer2 className="canvas-layer-label h-3.5 w-3.5 shrink-0 text-blue-500" aria-hidden="true" />
          <span className="canvas-layer-label max-w-40 truncate font-semibold text-slate-700" title={selectionName}>{selectionCount > 1 ? `${selectionCount} layers selected` : selectionName}</span>
          <span className="canvas-layer-count shrink-0">{nodeCount} layers</span>
          <div className="flex items-center border-l border-slate-200 pl-1">
            {selectionCount > 1 ? <button className={button} disabled={!canEdit} onClick={onGroup} title="Group selected layers" aria-label="Group selected layers"><Group className="h-3.5 w-3.5" /></button>
              : <button className={button} disabled={!canEdit} onClick={onDuplicate} title="Duplicate selection" aria-label="Duplicate selection"><Copy className="h-3.5 w-3.5" /></button>}
            <button className={button} disabled={!canEdit} onClick={onDelete} title="Delete selection" aria-label="Delete selection"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        </div>
        <div className="canvas-device-tools flex items-center gap-1">
          {overflow && (
            <button type="button" className={`${button} canvas-overflow`}
              aria-label={`Select layer overflowing by ${overflow.pixels} px`}
              title={`Horizontal overflow of ${overflow.pixels} px. Select the affected layer.`}
              onClick={() => onSelectOverflow(overflow.id)}>
              <TriangleAlert className="h-3.5 w-3.5" />
              <span className="canvas-overflow-label">{overflow.pixels} px</span>
            </button>
          )}
          <label className="canvas-device-picker relative inline-flex h-7 items-center gap-1 rounded-md bg-slate-100 px-2 text-[11px] font-medium text-slate-700 focus-within:ring-2 focus-within:ring-blue-500"
            title={`${device} · ${width} px${rotated ? landscape ? ' landscape' : ' portrait' : ''}`}>
            <Icon className={`h-3.5 w-3.5 ${landscape ? 'rotate-90' : ''}`} aria-hidden="true" />
            <span className="canvas-device-label">{device}</span>
            <ChevronDown className="h-3 w-3" aria-hidden="true" />
            <select aria-label="Device preset" value={width} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onChange={event => onChangeWidth(Number(event.target.value))}>
              {!rotated && !largeDevice && <option value={width}>Custom · {width} px</option>}
              <optgroup label="Phone · portrait">
                {PHONE_WIDTHS.map(({ portrait }) => <option key={portrait} value={portrait}>Phone · {portrait} px</option>)}
              </optgroup>
              <optgroup label="Phone · landscape">
                {PHONE_WIDTHS.map(({ portrait, landscape }) => <option key={landscape} value={landscape}>{portrait} → {landscape} px</option>)}
              </optgroup>
              <optgroup label="Larger screens">
                {LARGE_PRESETS.map(item => <option key={item.width} value={item.width}>{item.label} · {item.width} px</option>)}
              </optgroup>
            </select>
          </label>
          <label className="flex items-center gap-1 text-[10px] text-slate-500">
            <input aria-label="Canvas width" type="number" min="320" max="2560" value={draftWidth}
              onChange={(event) => setDraftWidth(event.target.value)} onBlur={(event) => applyWidth(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
                if (event.key === 'Escape') {
                  event.stopPropagation();
                  event.currentTarget.value = String(width);
                  event.currentTarget.blur();
                }
              }}
              className="h-7 w-16 rounded border border-slate-200 bg-slate-50 px-1.5 text-right font-mono text-[11px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500" />
            px
          </label>
          {rotated !== undefined && (
            <button type="button" className={button} onClick={() => onChangeWidth(rotated)}
              aria-label={rotationLabel} title={`${rotationLabel} · ${rotated} px`}>
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          )}
          <button type="button" className={button} onClick={onFit} title="Fit artboard to available workspace" aria-label="Fit">
            <Maximize className="h-3.5 w-3.5" /><span className="canvas-fit-label">Fit</span>
          </button>
          <button type="button" className={`${button} canvas-actual-size`} onClick={onActualSize} title="Actual size">100%</button>
        </div>
      </div>
    </footer>
  );
}
