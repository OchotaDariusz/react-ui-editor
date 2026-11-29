import { useEffect, useState } from 'react';
import { Accessibility, Plus, Tag, Trash2 } from 'lucide-react';
import type { EditorNode } from '../types/editor';
import {
  COMMON_ARIA_ROLES,
  getNodeMetadataAttrs,
  normalizeMetadataAttrName,
  type MetadataAttrKind,
} from '../utils/elementMetadata';

interface ElementMetadataSectionProps {
  selectedNode: EditorNode;
  onSetHtmlAttr: (nodeId: string, attrName: string, attrValue: string) => void;
  onRemoveHtmlAttr: (nodeId: string, attrName: string) => void;
}

export function ElementMetadataSection({
  selectedNode,
  onSetHtmlAttr,
  onRemoveHtmlAttr,
}: ElementMetadataSectionProps) {
  const [attrKind, setAttrKind] = useState<MetadataAttrKind>('data');
  const [attrNameDraft, setAttrNameDraft] = useState('');
  const [attrValueDraft, setAttrValueDraft] = useState('');
  const [attrError, setAttrError] = useState('');

  useEffect(() => {
    setAttrNameDraft('');
    setAttrValueDraft('');
    setAttrError('');
  }, [selectedNode.id]);

  const ariaLabelValue = selectedNode.htmlAttrs?.['aria-label'] || '';
  const roleValue = selectedNode.htmlAttrs?.role || '';
  const allEntries = getNodeMetadataAttrs(selectedNode);
  const customEntries = allEntries.filter(
    (entry) => entry.name !== 'aria-label' && entry.name !== 'role'
  );
  const totalCount = allEntries.length;

  const handleAddAttribute = (e: React.FormEvent) => {
    e.preventDefault();
    const { name, error } = normalizeMetadataAttrName(attrNameDraft, attrKind);
    if (error || !name) {
      setAttrError(error || 'Nieprawidłowa nazwa atrybutu.');
      return;
    }
    onSetHtmlAttr(selectedNode.id, name, attrValueDraft.trim());
    setAttrNameDraft('');
    setAttrValueDraft('');
    setAttrError('');
  };

  return (
    <section
      aria-label="Element Metadata"
      data-testid="inspector-element-metadata-section"
      className="space-y-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200/80"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Tag className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
          <h3 className="text-[11px] font-bold text-slate-600 tracking-wide truncate">
            Element Metadata
          </h3>
        </div>
        <span
          data-testid="metadata-attr-count"
          className="text-[10px] font-mono font-semibold text-slate-500 tabular-nums shrink-0"
        >
          {totalCount} {totalCount === 1 ? 'atr.' : 'atr.'}
        </span>
      </div>

      <div className="space-y-2">
        <label className="block space-y-1">
          <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-600">
            <Accessibility className="w-3 h-3 text-violet-600" aria-hidden="true" />
            ARIA Label (<code className="font-mono text-[9.5px]">aria-label</code>)
          </span>
          <input
            type="text"
            data-testid="metadata-aria-label-input"
            aria-label="ARIA Label"
            placeholder="np. Rozpocznij darmowy okres próbny"
            value={ariaLabelValue}
            onChange={(e) => {
              const nextVal = e.target.value;
              if (nextVal.trim() === '') {
                onRemoveHtmlAttr(selectedNode.id, 'aria-label');
              } else {
                onSetHtmlAttr(selectedNode.id, 'aria-label', nextVal);
              }
            }}
            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </label>

        <label className="block space-y-1">
          <span className="block text-[10px] font-semibold text-slate-600">
            ARIA Role (<code className="font-mono text-[9.5px]">role</code>)
          </span>
          <select
            data-testid="metadata-role-select"
            aria-label="ARIA Role"
            value={roleValue}
            onChange={(e) => {
              const nextRole = e.target.value;
              if (!nextRole) {
                onRemoveHtmlAttr(selectedNode.id, 'role');
              } else {
                onSetHtmlAttr(selectedNode.id, 'role', nextRole);
              }
            }}
            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Domyślna (brak)</option>
            {COMMON_ARIA_ROLES.map((roleOpt) => (
              <option key={roleOpt} value={roleOpt}>
                {roleOpt}
              </option>
            ))}
          </select>
        </label>
      </div>

      <form
        onSubmit={handleAddAttribute}
        className="space-y-1.5 pt-2 border-t border-slate-200/80"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold text-slate-600">
            Dodaj atrybut HTML / JSX
          </span>
          <div
            role="group"
            aria-label="Typ atrybutu metadanych"
            className="inline-flex bg-slate-200/70 p-0.5 rounded-md"
          >
            <button
              type="button"
              data-testid="metadata-kind-data"
              aria-pressed={attrKind === 'data'}
              onClick={() => {
                setAttrKind('data');
                setAttrError('');
              }}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold transition-colors ${
                attrKind === 'data'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              data-*
            </button>
            <button
              type="button"
              data-testid="metadata-kind-aria"
              aria-pressed={attrKind === 'aria'}
              onClick={() => {
                setAttrKind('aria');
                setAttrError('');
              }}
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold transition-colors ${
                attrKind === 'aria'
                  ? 'bg-white text-violet-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              aria-*
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="text"
            data-testid="metadata-attr-name-input"
            aria-label="Nazwa atrybutu"
            placeholder={attrKind === 'data' ? 'np. data-track' : 'np. aria-describedby'}
            value={attrNameDraft}
            onChange={(e) => {
              setAttrNameDraft(e.target.value);
              if (attrError) setAttrError('');
            }}
            className="px-2 py-1.5 bg-white border border-slate-200 rounded-md text-[11px] font-mono text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="text"
            data-testid="metadata-attr-value-input"
            aria-label="Wartość atrybutu"
            placeholder="Wartość (np. hero-cta)"
            value={attrValueDraft}
            onChange={(e) => setAttrValueDraft(e.target.value)}
            className="px-2 py-1.5 bg-white border border-slate-200 rounded-md text-[11px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {attrError && (
          <p
            data-testid="metadata-attr-error"
            role="alert"
            className="text-[10px] text-red-600 font-medium"
          >
            {attrError}
          </p>
        )}

        <button
          type="submit"
          data-testid="metadata-attr-add-btn"
          className="w-full inline-flex items-center justify-center gap-1 py-1.5 px-2.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <Plus className="w-3 h-3" />
          Dodaj {attrKind === 'data' ? 'data-*' : 'aria-*'}
        </button>
      </form>

      {customEntries.length > 0 && (
        <div
          data-testid="metadata-attr-list"
          className="space-y-1.5 pt-2 border-t border-slate-200/80"
        >
          {customEntries.map((entry) => (
            <div
              key={entry.name}
              data-testid={`metadata-attr-row-${entry.name}`}
              className="flex items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-md"
            >
              <span
                className={`px-1 py-0.5 rounded text-[9px] font-mono font-bold uppercase shrink-0 ${
                  entry.kind === 'aria'
                    ? 'bg-violet-50 text-violet-700 border border-violet-200'
                    : entry.kind === 'data'
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {entry.kind}
              </span>
              <span
                title={entry.name}
                className="text-[10.5px] font-mono font-semibold text-slate-700 truncate max-w-[100px] shrink-0"
              >
                {entry.name}
              </span>
              <input
                type="text"
                aria-label={`Wartość atrybutu ${entry.name}`}
                value={entry.value}
                onChange={(e) =>
                  onSetHtmlAttr(selectedNode.id, entry.name, e.target.value)
                }
                className="flex-1 min-w-0 px-1.5 py-0.5 bg-slate-50 border border-slate-200 rounded text-[10.5px] font-mono text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
              />
              <button
                type="button"
                data-testid={`metadata-attr-remove-${entry.name}`}
                aria-label={`Usuń atrybut ${entry.name}`}
                title={`Usuń ${entry.name}`}
                onClick={() => onRemoveHtmlAttr(selectedNode.id, entry.name)}
                className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {totalCount === 0 && (
        <p className="text-[10px] text-slate-400 leading-relaxed">
          Zdefiniowane atrybuty <code className="font-mono">data-*</code> oraz{' '}
          <code className="font-mono">aria-*</code> zostaną automatycznie dołączone do
          eksportu HTML i React JSX.
        </p>
      )}
    </section>
  );
}
