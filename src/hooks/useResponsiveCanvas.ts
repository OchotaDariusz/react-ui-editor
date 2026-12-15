import { useLayoutEffect, useMemo, useState } from 'react';
import type { NodesMap } from '../types/editor';
import { buildResponsiveCanvasCss, isResponsiveClass } from '../utils/responsiveCanvas';

export function useResponsiveCanvas(nodes: NodesMap, namespace = 'studio') {
  const [css, setCss] = useState('');
  const signature = useMemo(() => [...new Set(Object.values(nodes).flatMap((node) => (node.props.className ?? '').split(/\s+/).filter(isResponsiveClass)))].sort().join(' '), [nodes]);

  useLayoutEffect(() => {
    if (!signature) {
      setCss('');
      return;
    }
    const aliases = new Map(signature.split(' ').filter(Boolean).map((token) => [`.${CSS.escape(token)}`, `.${CSS.escape(`${namespace}-${token}`)}`]));
    const rebuild = () => {
      const next = Array.from(document.styleSheets).map((sheet) => {
        if ((sheet.ownerNode as HTMLElement | null)?.hasAttribute('data-responsive-canvas')) return '';
        if (sheet.disabled) return '';
        try {
          return sheet.media.mediaText
            ? buildResponsiveCanvasCss([{ cssText: `@media ${sheet.media.mediaText} {}`, type: 4, conditionText: sheet.media.mediaText, cssRules: sheet.cssRules }], aliases)
            : buildResponsiveCanvasCss(sheet.cssRules, aliases);
        }
        catch { return ''; } // Cross-origin fonts do not expose CSS rules.
      }).join('\n');
      setCss((current) => current === next ? current : next);
    };
    rebuild();
    const affectsStyles = (node: Node, searchDescendants = false): boolean => {
      const element = node instanceof Element ? node : node.parentElement;
      if (!element || element.closest('[data-responsive-canvas]')) return false;
      return Boolean(element.closest('style, link')
        || (searchDescendants && element.querySelector('style:not([data-responsive-canvas]), link[rel="stylesheet"]')));
    };
    const observer = new MutationObserver((mutations) => {
      if (mutations.some((mutation) => affectsStyles(mutation.target)
        || Array.from(mutation.addedNodes).some((node) => affectsStyles(node, true))
        || Array.from(mutation.removedNodes).some((node) => affectsStyles(node, true)))) rebuild();
    });
    // Theme and arbitrary utility styles are mounted beside the canvas in body.
    observer.observe(document.documentElement, {
      childList: true, subtree: true, characterData: true, attributes: true,
      attributeFilter: ['href', 'media', 'disabled', 'rel'],
    });
    document.addEventListener('load', rebuild, true);
    return () => { observer.disconnect(); document.removeEventListener('load', rebuild, true); };
  }, [signature, namespace]);
  return css;
}
