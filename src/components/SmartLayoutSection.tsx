import { useEffect, useRef, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import type { EditorNode, NodesMap } from '../types/editor';
import { applySmartLayoutClasses } from '../utils/editorLogic';

export interface SmartLayoutSuggestion {
  name: string;
  description: string;
  classes: string;
  patternType: string;
}

const SMART_LAYOUT_PRESET_GOALS = [
  'Centered card',
  'Sidebar-content layout',
  'Header row',
  'Auto-align center',
  'Justify-between row',
] as const;

interface SmartLayoutSectionProps {
  selectedNode: EditorNode;
  nodes: NodesMap;
  onApplyClassName: (nextClassName: string) => void;
}

export function SmartLayoutSection({
  selectedNode,
  nodes,
  onApplyClassName,
}: SmartLayoutSectionProps) {
  const [smartLayoutGoal, setSmartLayoutGoal] = useState('');
  const [smartLayoutSuggestions, setSmartLayoutSuggestions] = useState<
    SmartLayoutSuggestion[]
  >([]);
  const [isGeneratingLayout, setIsGeneratingLayout] = useState(false);
  const [smartLayoutError, setSmartLayoutError] = useState('');
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    requestIdRef.current += 1;
    setSmartLayoutSuggestions([]);
    setSmartLayoutError('');
    setIsGeneratingLayout(false);
  }, [selectedNode.id]);

  const handleSuggestSmartLayout = async (goalOverride?: string) => {
    const activeGoal = (goalOverride ?? smartLayoutGoal).trim();
    if (goalOverride !== undefined) {
      setSmartLayoutGoal(goalOverride);
    }

    const requestId = ++requestIdRef.current;
    setIsGeneratingLayout(true);
    setSmartLayoutError('');

    try {
      const response = await fetch('/api/ai/smart-layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          node: {
            id: selectedNode.id,
            type: selectedNode.type,
            name: selectedNode.name,
            className: selectedNode.props.className || '',
            childrenSummary: (selectedNode.children || [])
              .map((cid) => nodes[cid])
              .filter((child): child is EditorNode => Boolean(child))
              .map((child) => ({
                type: child.type,
                name: child.name,
                content:
                  child.content ||
                  child.props.placeholder ||
                  child.props.iconName ||
                  '',
              })),
          },
          goal: activeGoal,
        }),
      });

      const payload = (await response.json()) as {
        suggestions?: SmartLayoutSuggestion[];
        error?: string;
      };

      if (!mountedRef.current || requestId !== requestIdRef.current) return;

      if (!response.ok) {
        setSmartLayoutSuggestions([]);
        setSmartLayoutError(
          payload.error || 'Nie udało się pobrać sugestii Smart Layout.'
        );
        return;
      }

      setSmartLayoutSuggestions(
        Array.isArray(payload.suggestions) ? payload.suggestions : []
      );
    } catch {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setSmartLayoutSuggestions([]);
      setSmartLayoutError(
        'Błąd połączenia z serwerem podczas generowania Smart Layout.'
      );
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setIsGeneratingLayout(false);
      }
    }
  };

  return (
    <section
      aria-label="Smart Layout"
      className="space-y-2.5 p-3 bg-indigo-50/50 rounded-xl border border-indigo-200/80"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <h3 className="text-[11px] font-bold text-indigo-950 tracking-wide">
            Smart Layout
          </h3>
        </div>
        <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-[10px] font-semibold text-indigo-700">
          AI
        </span>
      </div>

      <div className="flex flex-wrap gap-1">
        {SMART_LAYOUT_PRESET_GOALS.map((presetLabel) => (
          <button
            key={presetLabel}
            type="button"
            disabled={isGeneratingLayout}
            onClick={() => void handleSuggestSmartLayout(presetLabel)}
            className="px-2 py-0.5 bg-white hover:bg-indigo-100/70 border border-indigo-200 rounded text-[10px] font-medium text-indigo-800 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {presetLabel}
          </button>
        ))}
      </div>

      <div className="flex gap-1.5">
        <input
          type="text"
          aria-label="Cel układu Smart Layout"
          placeholder="np. Centered card, items-center, justify-between..."
          value={smartLayoutGoal}
          onChange={(e) => setSmartLayoutGoal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleSuggestSmartLayout();
            }
          }}
          className="flex-1 min-w-0 px-2.5 py-1.5 bg-white border border-indigo-200 rounded-md text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="button"
          aria-label="Zaproponuj układ Smart Layout AI"
          disabled={isGeneratingLayout}
          onClick={() => void handleSuggestSmartLayout()}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 shrink-0"
        >
          {isGeneratingLayout ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          {isGeneratingLayout ? 'Analiza...' : 'Sugeruj'}
        </button>
      </div>

      {smartLayoutError && (
        <p
          role="alert"
          className="p-2 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-700 leading-snug"
        >
          {smartLayoutError}
        </p>
      )}

      {smartLayoutSuggestions.length > 0 && (
        <div className="space-y-1.5">
          {smartLayoutSuggestions.map((item) => (
            <div
              key={`${item.name}-${item.classes}`}
              className="p-2 bg-white border border-indigo-200/80 rounded-lg space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 truncate">
                    {item.name}
                  </div>
                  {item.description && (
                    <p className="text-[10px] text-slate-500 leading-snug">
                      {item.description}
                    </p>
                  )}
                </div>
                <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 shrink-0">
                  {item.patternType}
                </span>
              </div>
              <code className="block text-[10px] font-mono text-slate-700 bg-slate-50 border border-slate-200/80 rounded px-1.5 py-1 break-words">
                {item.classes}
              </code>
              <button
                type="button"
                onClick={() => {
                  const updated = applySmartLayoutClasses(
                    selectedNode.props.className || '',
                    item.classes
                  );
                  onApplyClassName(updated);
                }}
                className="w-full py-1 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded text-[11px] font-semibold text-indigo-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Zastosuj układ
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
