import { Check, X } from 'lucide-react';
import { formatAutoSaveTime } from '../utils/autoSave';

interface AutoSaveToastProps {
  visible: boolean;
  savedAt: number | null;
  onDismiss: () => void;
}

export function AutoSaveToast({
  visible,
  savedAt,
  onDismiss,
}: AutoSaveToastProps) {
  if (!visible || savedAt === null) {
    return null;
  }

  const formattedTime = formatAutoSaveTime(savedAt);

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="autosave-toast"
      className="fixed top-3 right-4 z-50 flex items-center gap-2 pl-2.5 pr-2 py-1.5 rounded-xl bg-white border border-emerald-300 shadow-lg shadow-slate-900/15 text-slate-800"
    >
      <span
        aria-hidden="true"
        className="w-5 h-5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0"
      >
        <Check className="w-3 h-3 text-emerald-600" strokeWidth={2.5} />
      </span>
      <div className="flex items-baseline gap-1.5 leading-none">
        <span className="text-xs font-semibold text-slate-800">
          Autozapisano
        </span>
        <span
          data-testid="autosave-toast-time"
          className="text-[11px] font-mono text-slate-500 tabular-nums"
        >
          {formattedTime}
        </span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Zamknij powiadomienie o autozapisie"
        title="Zamknij"
        className="p-0.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}
