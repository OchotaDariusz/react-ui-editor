import { useEffect, useState, type RefObject } from 'react';
import { horizontalOverflow } from '../utils/responsiveCanvasDevices';

interface Overflow {
  id: string;
  pixels: number;
}

function measureOverflow(canvas: HTMLElement, width: number): Overflow | null {
  const bounds = canvas.getBoundingClientRect();
  let worst: Overflow | null = null;
  for (const layer of canvas.querySelectorAll<HTMLElement>('[data-node-id]')) {
    const id = layer.dataset.nodeId;
    if (!id) continue;
    let pixels = horizontalOverflow(bounds, layer.getBoundingClientRect(), width);
    // A long word can extend past a perfectly sized text box. Ignore the
    // editor's floating handles, and respect intentional clipped/scroll areas.
    if (layer.scrollWidth > layer.clientWidth && getComputedStyle(layer).overflowX === 'visible') {
      for (const child of layer.childNodes) {
        if (child.nodeType !== Node.TEXT_NODE || !child.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(child);
        pixels = Math.max(pixels, horizontalOverflow(bounds, range.getBoundingClientRect(), width));
      }
    }
    if (pixels <= (worst?.pixels ?? 0) || getComputedStyle(layer).visibility === 'hidden') continue;
    let parent = layer.parentElement;
    while (parent && parent !== canvas && getComputedStyle(parent).overflowX === 'visible') {
      parent = parent.parentElement;
    }
    if (parent === canvas) worst = { id, pixels };
  }
  return worst;
}

export function useCanvasOverflow(canvasRef: RefObject<HTMLElement | null>, width: number) {
  const [overflow, setOverflow] = useState<Overflow | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const next = measureOverflow(canvas, width);
        setOverflow(previous => previous?.id === next?.id && previous?.pixels === next?.pixels ? previous : next);
      });
    };
    const resize = new ResizeObserver(schedule);
    const observeLayers = () => {
      resize.disconnect();
      resize.observe(canvas);
      canvas.querySelectorAll('[data-node-id]').forEach(layer => resize.observe(layer));
    };
    const changes = new MutationObserver(records => {
      if (records.some(record => record.type === 'childList')) observeLayers();
      schedule();
    });
    changes.observe(canvas, {
      subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['class', 'style', 'hidden'],
    });
    observeLayers();
    return () => {
      changes.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [canvasRef, width]);
  return overflow;
}
