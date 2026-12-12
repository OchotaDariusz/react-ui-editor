import { useState } from 'react';
import { Monitor, RotateCcw, Smartphone, Tablet } from 'lucide-react';
import type { ViewportMode } from '../types/editor';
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
  const overrideCount = getResponsiveOverrideCount(className, breakpoint);
  const changeBreakpoint = (id: StyleBreakpoint) => {
    setLocalBreakpoint(id);
    onChangeViewport?.(BREAKPOINTS.find((entry) => entry.id === id)!.viewport);
  };

  return (
    <section aria-label="Responsive styles" data-testid="responsive-style-section" className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-slate-900">Responsive styles</h3>
        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500">Tailwind</span>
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
            className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${breakpoint === id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
          >
            <Icon className="h-3 w-3" aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] text-slate-500">{active.detail}</p>
        <button
          type="button"
          disabled={disabled || overrideCount === 0}
          aria-label={`Reset ${active.label.toLowerCase()} styles`}
          title="Clear the layout and typography values managed by these controls"
          onClick={() => onChange(clearResponsiveStyles(className, breakpoint))}
          className="flex items-center gap-1 rounded px-1 text-[10px] font-semibold text-blue-600 hover:text-blue-800 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />Reset {overrideCount > 0 ? `(${overrideCount})` : ''}
        </button>
      </div>
      <div role="tabpanel" id="responsive-style-controls" aria-labelledby={`responsive-style-tab-${breakpoint}`}>
        <fieldset disabled={disabled} className="grid grid-cols-2 gap-x-2 gap-y-2.5 disabled:opacity-50">
          <legend className="sr-only">{active.label} layout and typography</legend>
          {RESPONSIVE_STYLE_CONTROLS.map(({ property, label, options }) => {
            const value = readResponsiveStyle(className, breakpoint, property);
            const inherited = value.source && value.source !== breakpoint;
            const effectiveLabel = options.find(([utility]) => utility === value.effective)?.[1] || value.effective;
            const custom = value.explicit && !options.some(([utility]) => utility === value.explicit);
            return (
              <label key={property} className="min-w-0 space-y-1">
                <span className="flex items-center justify-between text-[10px] font-semibold text-slate-600">
                  {label}
                  {value.explicit && <span className="h-1.5 w-1.5 rounded-full bg-blue-500" title={`Set at ${active.label}`} />}
                </span>
                <select
                  aria-label={`${active.label} ${label.toLowerCase()}`}
                  data-testid={`responsive-style-${property}`}
                  value={value.explicit}
                  onChange={(event) => onChange(setResponsiveStyle(className, breakpoint, property, event.target.value))}
                  className="w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
          : breakpoint === 'base'
            ? 'Base styles flow to every size. Tablet and desktop values override them.'
            : 'Changes apply at this width and above. Choose Inherit / Default to remove an override.'}
      </p>
    </section>
  );
}
