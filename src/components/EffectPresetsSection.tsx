import { Layers, PauseCircle, PlayCircle, RotateCcw } from 'lucide-react';
import type { NodesMap } from '../types/editor';
import {
  SURFACE_EFFECT_PRESETS,
  applySurfaceEffectPreset,
  clearSurfaceEffectPreset,
  detectSharedSurfaceEffectPresetId,
  summarizeCanvasEntranceAnimations,
  type SurfaceEffectPreset,
} from '../utils/effectPresets';

interface EffectPresetsSectionProps {
  nodes: NodesMap;
  selectedClassNames: string[];
  hasActiveShadowOrRadius: boolean;
  onTransformClassName: (updater: (curr: string) => string) => void;
  globalAnimationsEnabled: boolean;
  onToggleGlobalAnimations: () => void;
}

export function EffectPresetsSection({
  nodes,
  selectedClassNames,
  hasActiveShadowOrRadius,
  onTransformClassName,
  globalAnimationsEnabled,
  onToggleGlobalAnimations,
}: EffectPresetsSectionProps) {
  const activePresetId = detectSharedSurfaceEffectPresetId(selectedClassNames);
  const activePreset = SURFACE_EFFECT_PRESETS.find(
    (p) => p.id === activePresetId
  );
  const entranceSummary = summarizeCanvasEntranceAnimations(nodes);

  const handleSelectPreset = (preset: SurfaceEffectPreset) => {
    const isAlreadyActive = activePresetId === preset.id;
    onTransformClassName((curr) =>
      isAlreadyActive
        ? clearSurfaceEffectPreset(curr)
        : applySurfaceEffectPreset(curr, preset)
    );
  };

  const handleReset = () => {
    onTransformClassName((curr) => clearSurfaceEffectPreset(curr));
  };

  return (
    <section
      aria-label="Presets"
      data-testid="inspector-presets-section"
      className="space-y-2.5 p-3 bg-slate-50 dark:bg-slate-900/70 rounded-xl border border-slate-200/80 dark:border-slate-800"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Layers
            className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0"
            aria-hidden="true"
          />
          <h3 className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tracking-wide truncate">
            Presets
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate max-w-[110px]">
            {activePreset ? activePreset.name : 'Cień + Zaokrąglenie'}
          </span>
          {hasActiveShadowOrRadius && (
            <button
              type="button"
              data-testid="presets-reset-btn"
              aria-label="Resetuj cień i zaokrąglenie"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded px-1"
            >
              <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>

      <div
        role="group"
        aria-label="Gotowe kombinacje cienia i zaokrąglenia"
        className="grid grid-cols-2 gap-1.5"
      >
        {SURFACE_EFFECT_PRESETS.map((preset) => {
          const isActive = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`effect-preset-${preset.id}`}
              aria-pressed={isActive}
              title={`${preset.name} — ${preset.radiusClass} ${preset.shadowClass}`}
              onClick={() => handleSelectPreset(preset)}
              className={`p-2 rounded-lg border text-left transition-all space-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isActive
                  ? 'bg-blue-50/90 dark:bg-blue-950/60 border-blue-400 dark:border-blue-600 ring-1 ring-blue-300/80 dark:ring-blue-700/70'
                  : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-blue-50/30 dark:hover:bg-slate-900'
              }`}
            >
              <div
                aria-hidden="true"
                className="w-full h-9 rounded-md bg-slate-100/90 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-center justify-center px-2"
              >
                <div
                  className={`w-14 h-5 bg-white dark:bg-slate-700 border border-slate-200/90 dark:border-slate-500/80 ${preset.radiusClass} ${preset.shadowClass}`}
                />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div
                  className={`text-[11px] font-semibold truncate ${
                    isActive
                      ? 'text-blue-700 dark:text-blue-300'
                      : 'text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {preset.name}
                </div>
                <div className="flex flex-wrap items-center gap-x-1.5 text-[9.5px] font-mono leading-tight text-slate-500 dark:text-slate-400">
                  <span>{preset.radiusClass}</span>
                  <span>{preset.shadowClass}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Global Entrance Animations Toggle */}
      <div
        data-testid="global-animations-row"
        className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2.5"
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5">
            {globalAnimationsEnabled ? (
              <PlayCircle
                className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <PauseCircle
                className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                aria-hidden="true"
              />
            )}
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
              Global Animations
            </span>
          </div>
          <p
            data-testid="global-animations-status"
            className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug tabular-nums"
          >
            {globalAnimationsEnabled
              ? entranceSummary.totalCount > 0
                ? `Aktywne (${entranceSummary.totalCount} elem. · fade-in, slide-up, scale-in)`
                : 'Aktywne · fade-in, slide-up, scale-in'
              : entranceSummary.totalCount > 0
                ? `Wstrzymane dla ${entranceSummary.totalCount} elem. (tryb przeglądu)`
                : 'Wstrzymane na płótnie (tryb przeglądu)'}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          data-testid="global-animations-toggle"
          aria-checked={globalAnimationsEnabled}
          aria-label="Global Animations — włącz lub wyłącz animacje wejścia na całym płótnie"
          onClick={onToggleGlobalAnimations}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10.5px] font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            globalAnimationsEnabled
              ? 'bg-blue-50 dark:bg-blue-950/70 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60'
              : 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60'
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full transition-colors ${
              globalAnimationsEnabled
                ? 'bg-blue-600 dark:bg-blue-400'
                : 'bg-amber-500 dark:bg-amber-400'
            }`}
          />
          {globalAnimationsEnabled ? 'Wł.' : 'Wył.'}
        </button>
      </div>
    </section>
  );
}
