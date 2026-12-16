import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useDragLayer, useDrop } from 'react-dnd';
import { DND_ITEM_TYPE, DND_NEW_COMPONENT_TYPE, type NodeType } from '../types/editor';
import { edgeScroll } from '../utils/canvasDrop';
import { isNodeLockedInTree } from '../utils/alignAndLock';
import type { SiteCanvas } from '../hooks/useSiteCanvas';
import { resolveCanvasDrop } from './CanvasDrop';

type DragItem = { id?: string; newComponentType?: NodeType };

export function SiteCanvasFrame({ canvas }: { canvas: SiteCanvas }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const latest = useRef(canvas);
  latest.current = canvas;
  const [html, setHtml] = useState('');
  const [error, setError] = useState('');
  const scroll = useRef(0);
  const autoScroll = useRef(0);
  const marker = useRef<HTMLElement | null>(null);
  const { nodes, document: page, id } = canvas;

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const next = page.preview(nodes);
        scroll.current = frame.current?.contentWindow?.scrollY ?? 0;
        setHtml(next);
        setError('');
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Błąd podglądu');
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [page, nodes]);

  function highlight(reveal = false) {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    doc.querySelector('[data-zip-selected]')?.removeAttribute('data-zip-selected');
    const active = doc.querySelector(`[data-node-id="${CSS.escape(latest.current.id)}"]`);
    active?.setAttribute('data-zip-selected', '');
    if (reveal && active && latest.current.id !== 'root') {
      const rect = active.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > doc.documentElement.clientHeight) active.scrollIntoView({ block: 'nearest' });
    }
  }
  useLayoutEffect(() => highlight(true), [id]);

  function clearMarker() {
    cancelAnimationFrame(autoScroll.current);
    marker.current?.removeAttribute('data-zip-drop');
    marker.current = null;
  }

  useEffect(() => clearMarker, [html]);

  function target(x: number, y: number, source?: string) {
    clearMarker();
    const doc = frame.current?.contentDocument;
    const view = doc?.defaultView;
    if (!doc?.body || !view) return;
    const dy = edgeScroll(y, 0, view.innerHeight);
    if (dy) {
      autoScroll.current = requestAnimationFrame(() => {
        const top = view.scrollY;
        view.scrollBy({ top: dy, behavior: 'instant' });
        if (view.scrollY !== top) target(x, y, source);
      });
    }
    const hit = resolveCanvasDrop(doc.body, latest.current.nodes, { x, y }, source);
    if (!hit?.valid) return;
    const first = (hit.position === 'before') !== hit.axis.reverse;
    const side = hit.axis.horizontal ? (first ? 'left' : 'right') : (first ? 'top' : 'bottom');
    hit.element.dataset.zipDrop = hit.position === 'inside' ? 'inside' : side;
    marker.current = hit.element;
    return hit;
  }

  // Pointer events stay in page coordinates even when the artboard is zoomed.
  function attach() {
    const doc = frame.current?.contentDocument;
    if (!doc?.body) return;
    doc.defaultView?.scrollTo(0, scroll.current);
    highlight();
    let drag: { id: string; x: number; y: number; pointer: number } | undefined;
    doc.addEventListener('keydown', event => {
      if (event.key === 'Escape' && drag) {
        drag = undefined;
        clearMarker();
      } else latest.current.keydown(event);
    });
    for (const type of ['click', 'auxclick', 'dragstart', 'submit']) doc.addEventListener(type, event => event.preventDefault(), true);
    doc.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      const source = (event.target as Element).closest<HTMLElement>('[data-node-id]')?.dataset.nodeId;
      if (!source || !Object.hasOwn(latest.current.nodes, source) || isNodeLockedInTree(latest.current.nodes, source)) return;
      event.preventDefault();
      latest.current.select(source);
      if (source === 'root') return;
      drag = { id: source, x: event.clientX, y: event.clientY, pointer: event.pointerId };
      doc.body.setPointerCapture(event.pointerId);
    });
    function moving(event: PointerEvent) {
      return drag && event.pointerId === drag.pointer && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) >= 5;
    }
    doc.addEventListener('pointermove', event => {
      if (moving(event)) target(event.clientX, event.clientY, drag?.id);
      else clearMarker();
    });
    doc.addEventListener('pointerup', event => {
      if (drag && moving(event)) {
        const hit = target(event.clientX, event.clientY, drag.id);
        if (hit) latest.current.move(drag.id, hit.id, hit.position);
      }
      drag = undefined;
      clearMarker();
    });
    doc.addEventListener('lostpointercapture', () => { drag = undefined; clearMarker(); });
  }

  // During a sidebar drag the parent document owns the HTML5 drag session.
  const external = useDragLayer(monitor => monitor.isDragging());
  function sidebarTarget(item: DragItem, point: { x: number; y: number } | null) {
    const element = frame.current;
    if (!element || !point) return;
    const rect = element.getBoundingClientRect();
    return target((point.x - rect.left) * element.clientWidth / rect.width,
      (point.y - rect.top) * element.clientHeight / rect.height, item.id);
  }
  const [{ over }, drop] = useDrop<DragItem, void, { over: boolean }>({
    accept: [DND_ITEM_TYPE, DND_NEW_COMPONENT_TYPE],
    hover: (item, monitor) => { sidebarTarget(item, monitor.getClientOffset()); },
    drop: (item, monitor) => {
      const hit = sidebarTarget(item, monitor.getClientOffset());
      clearMarker();
      if (!hit) return;
      if (item.id) canvas.move(item.id, hit.id, hit.position);
      else if (item.newComponentType) canvas.add(item.newComponentType, hit.id, hit.position);
    },
    collect: monitor => ({ over: monitor.isOver() }),
  });
  useEffect(() => { if (!over) clearMarker(); }, [over]);

  // Never add allow-scripts. The parent attaches editing handlers to this
  // document, while the separate Run preview uses an opaque origin.
  return <div ref={element => { drop(element); }} className="relative flex-1 min-h-0">
    {error && <div role="alert" className="absolute z-10 bg-red-50 text-red-800 p-3">{error}</div>}
    <iframe ref={frame} title="Płótno ZIP" data-testid="zip-canvas-frame" sandbox="allow-same-origin"
      referrerPolicy="no-referrer" srcDoc={html} onLoad={attach}
      className="absolute inset-0 w-full h-full border-0 bg-white" style={{ pointerEvents: external ? 'none' : undefined }} />
  </div>;
}
