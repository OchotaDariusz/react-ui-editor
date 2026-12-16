import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, FilePlus2, X } from 'lucide-react';
import type { NewProjectOptions } from '../utils/projectStorage';
import { UI_FRAMEWORK_PROFILES } from '../utils/uiFrameworkEngine';

interface NewProjectDialogProps {
  defaults: Omit<NewProjectOptions, 'name'>;
  draftName: string | null;
  hasCodeDraft: boolean;
  error: string | null;
  onClose: () => void;
  onCreate: (options: NewProjectOptions, saveDraft: boolean) => void;
}

const frameworks = [
  ['tailwind', 'Klasy narzędziowe CSS'],
  ['bootstrap', 'Siatka i gotowe style'],
  ['material', 'Material Design dla React'],
  ['shadcn', 'React i Tailwind CSS'],
] as const;

const fieldClass = 'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 focus:outline-2 focus:outline-blue-500';

export function NewProjectDialog({ defaults, draftName, hasCodeDraft, error, onCreate, onClose }: NewProjectDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');
  const [uiFramework, setUiFramework] = useState(defaults.uiFramework);
  const [targetFramework, setTargetFramework] = useState(defaults.targetFramework);
  const [tailwindVersion, setTailwindVersion] = useState(defaults.tailwindVersion);
  const [bootstrapVersion, setBootstrapVersion] = useState(defaults.bootstrapVersion);
  const [saveDraft, setSaveDraft] = useState(true);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    element.querySelector('input')?.focus();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      data-testid="new-project-dialog"
      aria-labelledby="new-project-title"
      onCancel={onClose}
      onKeyDown={event => {
        event.stopPropagation();
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') event.preventDefault();
      }}
      className="m-auto w-[min(32rem,94vw)] max-h-[92dvh] rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl backdrop:bg-slate-950/55 backdrop:backdrop-blur-xs"
    >
      <form className="flex max-h-[91dvh] flex-col text-xs" onSubmit={event => {
        event.preventDefault();
        if (hasCodeDraft || !name.trim()) return;
        onCreate({ name, uiFramework, targetFramework, tailwindVersion, bootstrapVersion }, Boolean(draftName && saveDraft));
      }}>
        <header className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <span className="rounded-xl bg-blue-50 p-2.5 text-blue-600"><FilePlus2 size={20} /></span>
          <div>
            <h2 className="text-base font-bold" id="new-project-title">Nowy projekt</h2>
            <p className="mt-0.5 text-slate-600">Zacznij od pustego płótna.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Zamknij" className="ml-auto rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={17} /></button>
        </header>

        <div className="space-y-4 overflow-y-auto p-4 min-[460px]:space-y-5 min-[460px]:p-5">
          <label className="block font-semibold">
            Nazwa projektu
            <input required maxLength={80} data-testid="new-project-name" value={name} onChange={event => setName(event.target.value)}
              placeholder="np. Portfolio" className={fieldClass} />
          </label>
          <fieldset>
            <legend className="mb-2 font-semibold">Framework UI</legend>
            <div className="grid min-[460px]:grid-cols-2 gap-2">
              {frameworks.map(([id, hint]) => {
                const profile = UI_FRAMEWORK_PROFILES[id];
                return (
                  <label key={id} className={`flex items-center gap-2.5 rounded-xl border p-2 min-[460px]:p-3 cursor-pointer focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-blue-500 ${
                    uiFramework === id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                  }`}>
                    <span className="studio-system-mark shrink-0" data-framework={id} aria-hidden="true">{profile.badge}</span>
                    <span>
                      <span className="block font-bold">{profile.label}</span>
                      <span className="mt-0.5 hidden min-[460px]:block text-[11px] text-slate-600">{hint}</span>
                    </span>
                    <input type="radio" name="uiFramework" aria-label={profile.label} value={id} checked={uiFramework === id}
                      onChange={() => setUiFramework(id)} className="ml-auto accent-blue-600" />
                  </label>
                );
              })}
            </div>
          </fieldset>
          <div className="flex gap-3 font-semibold">
            <label className="flex-1">
              Format kodu
              <select className={fieldClass} value={targetFramework} onChange={event => setTargetFramework(event.target.value === 'html5' ? 'html5' : 'react')}>
                <option value="react">React JSX</option>
                <option value="html5">HTML5</option>
              </select>
            </label>
            {uiFramework === 'tailwind' && (
              <label className="flex-1">
                Wersja Tailwind CSS
                <select className={fieldClass} value={tailwindVersion} onChange={event => setTailwindVersion(event.target.value === 'v3' ? 'v3' : 'v4')}>
                  <option value="v4">v4</option>
                  <option value="v3">v3</option>
                </select>
              </label>
            )}
            {uiFramework === 'bootstrap' && (
              <label className="flex-1">
                Wersja Bootstrap
                <select className={fieldClass} value={bootstrapVersion} onChange={event => setBootstrapVersion(event.target.value === '4.6.2' ? '4.6.2' : '5.2.3')}>
                  <option>5.2.3</option>
                  <option>4.6.2</option>
                </select>
              </label>
            )}
          </div>
          {hasCodeDraft && (
            <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-800">Przed utworzeniem projektu zastosuj lub wycofaj niezapisane zmiany w kodzie strony lub skryptach.</p>
          )}
          {draftName && !hasCodeDraft && (
            <label className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-slate-700">
              <input type="checkbox" className="mt-0.5 accent-blue-600" checked={saveDraft} onChange={event => setSaveDraft(event.target.checked)} />
              <span className="wrap-anywhere">Zachowaj niezapisane zmiany jako „{draftName}” w bibliotece.</span>
            </label>
          )}
          {error && <p role="alert" className="text-red-600">{error}</p>}
        </div>
        <footer className="flex justify-end gap-2 border-t border-slate-200 px-3 min-[460px]:px-5 py-4 font-semibold">
          <button type="button" className="rounded-lg px-4 py-2.5 text-slate-600 hover:bg-slate-100" onClick={onClose}>Anuluj</button>
          <button type="submit" data-testid="create-project-btn" disabled={!name.trim() || hasCodeDraft}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-white hover:bg-blue-700 disabled:opacity-50">
            Utwórz projekt <ArrowRight size={15} />
          </button>
        </footer>
      </form>
    </dialog>
  );
}
