import { lazy, Suspense, useRef, useState } from 'react';
import {
  AlertCircle, ArrowUpRight, Check, CircleHelp, FileCode2, Maximize2,
  Minimize2, RefreshCw, RotateCcw, X,
} from 'lucide-react';
import './pageSourcePanel.css';

const SourceEditor = lazy(() => import('./SourceEditor'));
const minimum = 20;
const maximum = 80;
const initialSize = 42;
const statusNames = {
  synced: 'Synced',
  pending: 'Syncing…',
  invalid: 'Check source',
  conflict: 'Canvas changed',
};

interface PageSourcePanelProps {
  language: 'html' | 'css';
  onLanguageChange: (language: 'html' | 'css') => void;
  value: string;
  onChange: (value: string) => void;
  onSync: () => void;
  onReset: () => void;
  onClose: () => void;
  onScripts: () => void;
  onExport: () => void;
  status: keyof typeof statusNames;
  error?: { message: string; offset: number };
  onCursor: (offset: number) => void;
  reveal?: { from: number; to: number };
}

export function PageSourcePanel({
  language, onLanguageChange, value, onChange, onSync, onReset, onClose,
  onScripts, onExport, status, error, onCursor, reveal,
}: PageSourcePanelProps) {
  const [height, setHeight] = useState(initialSize);
  const [expanded, setExpanded] = useState(false);
  const [jump, setJump] = useState<{ from: number; to: number; focus: boolean }>();
  const panel = useRef<HTMLElement>(null);
  const drag = useRef({ y: 0, height: 0, available: 1 });
  const line = error && value.slice(0, error.offset).split('\n').length;
  const resize = (size: number) => setHeight(Math.max(minimum, Math.min(maximum, Math.round(size))));
  const help = language === 'html'
    ? 'Edit the page HTML. Keep data-node-id on existing elements to preserve their inspector settings and script selectors. New elements receive IDs automatically.'
    : 'Edit CSS scoped to this page. Use :scope to target the page root.';
  const expandLabel = expanded ? 'Restore split view' : 'Expand page source';
  const syncLabel = status === 'conflict' ? 'Use source' : 'Sync now';

  return (
    <section
      ref={panel}
      className="page-source"
      style={{ flexBasis: expanded ? '100%' : height + '%' }}
      aria-label="Page source"
      data-status={status}
      onBlur={event => {
        if (status === 'pending' && !event.currentTarget.contains(event.relatedTarget)) onSync();
      }}
      onKeyDownCapture={event => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          event.stopPropagation();
          if (status !== 'conflict') onSync();
        }
      }}
      onKeyDown={event => event.stopPropagation()}
    >
      {!expanded && (
        <div
          className="ps-resize"
          role="separator"
          tabIndex={0}
          aria-label="Page source height"
          aria-orientation="horizontal"
          aria-valuemin={minimum}
          aria-valuemax={maximum}
          aria-valuenow={height}
          aria-valuetext={height + '%'}
          title="Drag or use ↑ and ↓ to resize. Double-click to reset."
          onDoubleClick={() => setHeight(initialSize)}
          onPointerDown={event => {
            if (event.button !== 0 || !panel.current) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = {
              y: event.clientY,
              height,
              available: panel.current.parentElement?.clientHeight || 1,
            };
          }}
          onPointerMove={event => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const start = drag.current;
            resize(start.height + 100 * (start.y - event.clientY) / start.available);
          }}
          onKeyDown={event => {
            if (event.key === 'ArrowUp') resize(height + 5);
            else if (event.key === 'ArrowDown') resize(height - 5);
            else if (event.key === 'Home') resize(minimum);
            else if (event.key === 'End') resize(maximum);
            else return;
            event.preventDefault();
          }}
        />
      )}
      <header className="ps-toolbar">
        <div className="ps-tabs" role="group" aria-label="Page language">
          {(['html', 'css'] as const).map(tab => (
            <button type="button" key={tab} aria-pressed={tab === language}
              onClick={() => { setJump(undefined); onLanguageChange(tab); }}>
              {tab.toUpperCase()}
            </button>
          ))}
          <button type="button" onClick={onScripts} title="Open page scripts">JS <ArrowUpRight /></button>
        </div>
        <span className="ps-help" aria-label={help} tabIndex={0} role="note" title={help}><CircleHelp /></span>
        <span className="ps-status" role="status" title={statusNames[status]}>
          {status === 'synced' ? <Check /> : status === 'pending' ? <RefreshCw /> : <AlertCircle />}
          <span>{statusNames[status]}</span>
        </span>
        <div className="ps-actions">
          <button type="button" className="ps-sync" onClick={onSync} disabled={status === 'synced'}
            aria-label={syncLabel} title={status === 'conflict' ? syncLabel : syncLabel + ' (Ctrl/Cmd+S)'}>
            <RefreshCw /><span>{syncLabel}</span>
          </button>
          <button type="button" onClick={() => { setJump(undefined); onReset(); }} disabled={status === 'synced'}
            title="Revert to canvas" aria-label="Revert to canvas"><RotateCcw /></button>
          <button type="button" onClick={onExport} aria-label="View export code" title="View export code"><FileCode2 /></button>
          <button type="button" onClick={() => setExpanded(!expanded)} aria-label={expandLabel} title={expandLabel}>
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </button>
          <button type="button" onClick={onClose} aria-label="Close page source" title="Close page source"><X /></button>
        </div>
      </header>
      {error && (
        <div className="ps-error" role="alert">
          {status === 'invalid' && (
            <button type="button" title="Go to error" onClick={() => setJump({ from: error.offset, to: error.offset, focus: true })}>
              Line {line}
            </button>
          )}
          <span>{error.message}</span>
        </div>
      )}
      <div className="ps-editor">
        <Suspense fallback={<span className="ps-loading">Loading editor…</span>}>
          <SourceEditor
            language={language}
            value={value}
            readOnly={false}
            onChange={next => { setJump(undefined); onChange(next); }}
            onCursor={onCursor}
            reveal={jump ?? reveal}
          />
        </Suspense>
      </div>
    </section>
  );
}
