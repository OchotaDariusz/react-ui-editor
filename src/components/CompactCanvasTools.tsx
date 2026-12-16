import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Layers, LayoutTemplate, Plus, SlidersHorizontal, X } from 'lucide-react';
import type { LeftTab, NodesMap } from '../types/editor';
import { layerDestinations, siblingMove, type MoveLayer } from '../utils/layerMoves';

interface Props {
  showTemplates?: boolean;
  nodes: NodesMap;
  selectedId: string;
  onMove: MoveLayer;
  onBrowse: (tab: LeftTab) => void;
  onInspect: () => void;
}

const action = 'flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-medium text-slate-600 active:bg-blue-50 active:text-blue-700 disabled:opacity-40';
const choice = 'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-2 text-sm font-medium hover:border-blue-400 disabled:opacity-40';

export function CompactCanvasTools({ showTemplates = true, nodes, selectedId, onMove, onBrowse, onInspect }: Props) {
  const [moving, setMoving] = useState(false);
  const selected = nodes[selectedId];
  return (
    <nav aria-label="Editing tools" className={`grid shrink-0 ${showTemplates ? 'grid-cols-5' : 'grid-cols-4'} border-t border-slate-200 bg-white px-1 pt-1 pb-[max(4px,env(safe-area-inset-bottom))]`}>
      <button className={action} onClick={() => onBrowse('library')}><Plus size={18} />Add</button>
      {showTemplates && <button className={action} onClick={() => onBrowse('templates')}><LayoutTemplate size={17} />Templates</button>}
      <button className={action} onClick={() => onBrowse('layers')}><Layers size={17} />Layers</button>
      <button className={action} disabled={!selected?.parentId} onClick={() => setMoving(true)} aria-haspopup="dialog"><ArrowUpDown size={17} />Move</button>
      <button className={action} onClick={onInspect}><SlidersHorizontal size={17} />Inspect</button>
      {moving && selected && (
        <MoveSheet nodes={nodes} selectedId={selectedId} onMove={onMove} onClose={() => setMoving(false)} />
      )}
    </nav>
  );
}

function MoveSheet({ nodes, selectedId, onMove, onClose }: Pick<Props, 'nodes' | 'selectedId' | 'onMove'> & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const targets = layerDestinations(nodes, selectedId);
  const [destination, setDestination] = useState('');
  const target = targets.find((entry) => entry.id === destination);
  const node = nodes[selectedId];
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} role="dialog" aria-labelledby="move-title" onClose={onClose}
      onClick={(event) => { if (event.target === dialog.current) dialog.current.close(); }}
      className="m-auto mb-0 max-h-[85dvh] w-full max-w-md rounded-t-2xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:mb-auto sm:rounded-2xl">
      <div className="space-y-4 p-4 pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-2">
          <h2 id="move-title" className="truncate font-semibold">Move {node.name || node.type}</h2>
          <button className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-slate-50" onClick={() => dialog.current?.close()} aria-label="Close move controls"><X size={18} /></button>
        </div>
        <div className="flex gap-2">
          {([-1, 1] as const).map((direction) => {
            const move = siblingMove(nodes, selectedId, direction);
            return (
              <button key={direction} className={choice} disabled={!move} onClick={() => {
                if (move) onMove(selectedId, move.targetId, move.position);
              }}>
                {direction < 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                {direction < 0 ? 'Move up' : 'Move down'}
              </button>
            );
          })}
        </div>
        <p aria-live="polite" className="truncate text-xs text-slate-500">
          {node.parentId && nodes[node.parentId] && (
            <>{nodes[node.parentId].name} · {nodes[node.parentId].children.indexOf(selectedId) + 1} of {nodes[node.parentId].children.length}</>
          )}
        </p>
        <label className="block text-xs font-medium text-slate-600">
          Place relative to
          <select value={destination} disabled={!targets.length} onChange={(e) => setDestination(e.target.value)}
            className="mt-1 block h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900">
            <option value="">{targets.length ? 'Choose a layer' : 'No available destinations'}</option>
            {targets.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {target && <div className="flex gap-2">
          {target.positions.map((position) => (
            <button key={position} className={choice + ' text-blue-700'} onClick={() => {
              onMove(selectedId, target.id, position);
              dialog.current?.close();
            }}>{position.charAt(0).toUpperCase() + position.slice(1)}</button>
          ))}
        </div>}
      </div>
    </dialog>
  );
}
