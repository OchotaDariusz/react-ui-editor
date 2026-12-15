import { useState } from 'react';
import { Monitor, RotateCcw, Smartphone, Tablet } from 'lucide-react';
import type { UiGraphicFramework, ViewportMode } from '../types/editor';
import { UI_FRAMEWORK_PROFILES } from '../utils/uiFrameworkEngine';
import { countStudioStyles, readStudioStyle, setStudioStyle } from '../utils/studioResponsive';
import {
  clearResponsiveStyles,
  getResponsiveOverrideCount,
  readResponsiveStyle,
  RESPONSIVE_STYLE_CONTROLS,
  setResponsiveStyle,
  type StyleBreakpoint,
} from '../utils/responsiveStyles';

interface ResponsiveStyleSectionProps {
  className: string;
  uiFramework: UiGraphicFramework;
  disabled?: boolean;
  viewport?: ViewportMode;
  onChangeViewport?: (viewport: ViewportMode) => void;
  onChange: (className: string) => void;
}

const BREAKPOINTS = [
  { id: 'base', viewport: 'mobile', label: 'Base', detail: 'All sizes · mobile first', icon: Smartphone },
  { id: 'md', viewport: 'tablet', label: 'Tablet', detail: '768 px and wider', icon: Tablet },
  { id: 'lg', viewport: 'desktop', label: 'Desktop', detail: '1024 px and wider', icon: Monitor },
] as const;

export function ResponsiveStyleSection({
  className,
  uiFramework,
  disabled = false,
  viewport,
  onChangeViewport,
  onChange,
}: ResponsiveStyleSectionProps) {
  const [localBreakpoint, setLocalBreakpoint] = useState<StyleBreakpoint>('base');
  const breakpoint = viewport && onChangeViewport
    ? BREAKPOINTS.find((entry) => entry.viewport === viewport)!.id
    : localBreakpoint;
  const active = BREAKPOINTS.find((entry) => entry.id === breakpoint)!;
  const [phoneOnly, setPhoneOnly] = useState(false);
  const scope = breakpoint === 'base' && phoneOnly ? 'phone' : breakpoint;
  const usesUtilities = uiFramework === 'tailwind' || uiFramework === 'shadcn';
  const studio = scope === 'phone' || !usesUtilities;
  const phoneCount = countStudioStyles(className, 'phone');
  const overrideCount = studio
    ? countStudioStyles(className, scope)
    : getResponsiveOverrideCount(className, breakpoint);
  const changeBreakpoint = (id: StyleBreakpoint) => {
    setLocalBreakpoint(id);
    onChangeViewport?.(BREAKPOINTS.find((entry) => entry.id === id)!.viewport);
  };

  return (
    <section aria-label="Responsive styles" data-testid="responsive-style-section" className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-slate-900">Responsive styles</h3>
        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500">{UI_FRAMEWORK_PROFILES[uiFramework].shortLabel}</span>
      </div>
      <div role="tablist" aria-label="Style breakpoint" className="grid grid-cols-3 gap-1 rounded-lg bg-white p-1 border border-slate-200">
        {BREAKPOINTS.map(({ id, label, icon: Icon }, index) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`responsive-style-tab-${id}`}
            aria-selected={breakpoint === id}
            aria-controls="responsive-style-controls"
            tabIndex={breakpoint === id ? 0 : -1}
            onClick={() => changeBreakpoint(id)}
            onKeyDown={(event) => {
              let nextIndex = index;
              if (event.key === 'ArrowRight') nextIndex = (index + 1) % BREAKPOINTS.length;
              else if (event.key === 'ArrowLeft') nextIndex = (index + BREAKPOINTS.length - 1) % BREAKPOINTS.length;
              else if (event.key === 'Home') nextIndex = 0;
              else if (event.key === 'End') nextIndex = BREAKPOINTS.length - 1;
              else return;
              event.preventDefault();
              changeBreakpoint(BREAKPOINTS[nextIndex].id);
              const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
              buttons?.[nextIndex]?.focus();
            }}
            className={`flex items-center justify-center gap-1 rounded-md py-2 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${breakpoint === id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
          >
            <Icon className="h-3 w-3" aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      {breakpoint === 'base' && (
        <div className="flex items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-slate-700">
            <input type="checkbox" className="size-4 accent-blue-600"
              checked={phoneOnly} onChange={event => setPhoneOnly(event.target.checked)} />
            Phone only
          </label>
          {phoneCount > 0 && <span className="text-[10px] font-medium text-blue-700">
            {phoneCount} phone {phoneCount === 1 ? 'override' : 'overrides'}
          </span>}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] text-slate-500">{scope === 'phone' ? 'Under 768 px' : active.detail}</p>
        <button
          type="button"
          disabled={disabled || overrideCount === 0}
          aria-label={`Reset ${scope === 'phone' ? 'phone' : active.label.toLowerCase()} styles`}
          title="Clear the layout and typography values managed by these controls"
          onClick={() => onChange(studio ? setStudioStyle(className, scope) : clearResponsiveStyles(className, breakpoint))}
          className="flex items-center gap-1 rounded px-1 text-[10px] font-semibold text-blue-600 hover:text-blue-800 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />Reset {overrideCount > 0 ? `(${overrideCount})` : ''}
        </button>
      </div>
      <div role="tabpanel" id="responsive-style-controls" aria-labelledby={`responsive-style-tab-${breakpoint}`}>
        <fieldset disabled={disabled} className="grid grid-cols-2 gap-x-2 gap-y-2.5 disabled:opacity-50">
          <legend className="sr-only">{active.label} layout and typography</legend>
          {RESPONSIVE_STYLE_CONTROLS.map(({ property, label, options }) => {
            let value = studio
              ? readStudioStyle(className, scope, property)
              : readResponsiveStyle(className, breakpoint, property);
            if (scope === 'phone' && usesUtilities && !value.explicit) {
              value = { ...readResponsiveStyle(className, 'base', property), explicit: '' };
            }
            const inherited = value.source && value.source !== scope;
            const effectiveLabel = options.find(([utility]) => utility === value.effective)?.[1] || value.effective;
            const custom = value.explicit && !options.some(([utility]) => utility === value.explicit);
            return (
              <label key={property} className="min-w-0 space-y-1">
                <span className="flex items-center justify-between text-[10px] font-semibold text-slate-600">
                  {label}
                  {value.explicit && <span className="h-1.5 w-1.5 rounded-full bg-blue-500" title={`Set at ${scope === 'phone' ? 'Phone' : active.label}`} />}
                </span>
                <select
                  aria-label={`${scope === 'phone' ? 'Phone' : active.label} ${label.toLowerCase()}`}
                  data-testid={`responsive-style-${property}`}
                  value={value.explicit}
                  onChange={(event) => onChange(studio
                    ? setStudioStyle(className, scope, property, event.target.value)
                    : setResponsiveStyle(className, breakpoint, property, event.target.value))}
                  className="w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-2 text-[11px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">{inherited ? `Inherit · ${effectiveLabel}` : 'Default'}</option>
                  {custom && <option value={value.explicit}>{value.explicit}</option>}
                  {options.map(([utility, optionLabel]) => <option key={utility} value={utility}>{optionLabel}</option>)}
                </select>
              </label>
            );
          })}
        </fieldset>
      </div>
      <p className="text-[10px] leading-relaxed text-slate-500">
        {disabled
          ? 'Unlock this layer or its parent to edit responsive styles.'
          : scope === 'phone'
            ? 'Changes apply only below 768 px. Reset to restore the wider layout.'
          : breakpoint === 'base'
            ? 'Base styles flow to every size. Tablet and desktop values override them.'
            : 'Changes apply at this width and above. Choose Inherit / Default to remove an override.'}
      </p>
    </section>
  );
}
