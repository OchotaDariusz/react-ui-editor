import type { ActiveSmartGuidesState } from '../utils/smartGuides';

interface SmartGuidesOverlayProps {
  state: ActiveSmartGuidesState | null;
}

export function SmartGuidesOverlay({ state }: SmartGuidesOverlayProps) {
  if (!state || (state.guides.length === 0 && !state.badgeText)) {
    return null;
  }

  const { guides, activeBox, badgeText } = state;

  return (
    <svg
      data-testid="smart-snap-guides-overlay"
      data-guides-mode={state.mode}
      data-guides-count={guides.length}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-40 overflow-visible"
    >
      {guides.map((guide) => {
        const strokeColor =
          guide.source === 'parent' ? '#2563eb' : '#e11d48';
        const dashArray = guide.kind === 'center' ? '4 3' : undefined;
        const isVertical = guide.orientation === 'vertical';
        const labelX = isVertical
          ? guide.position + 5
          : (guide.start + guide.end) / 2;
        const labelY = isVertical
          ? Math.max(14, guide.start + 12)
          : Math.max(14, guide.position - 6);
        const pillWidth = Math.max(46, guide.label.length * 6.2 + 10);

        return (
          <g
            key={guide.id}
            data-testid={`smart-guide-line-${guide.orientation}`}
            data-guide-source={guide.source}
            data-guide-kind={guide.kind}
          >
            {isVertical ? (
              <>
                <line
                  x1={guide.position}
                  y1={guide.start}
                  x2={guide.position}
                  y2={guide.end}
                  stroke={strokeColor}
                  strokeWidth={1.5}
                  strokeDasharray={dashArray}
                />
                <circle
                  cx={guide.position}
                  cy={guide.start}
                  r={2.5}
                  fill={strokeColor}
                />
                <circle
                  cx={guide.position}
                  cy={guide.end}
                  r={2.5}
                  fill={strokeColor}
                />
              </>
            ) : (
              <>
                <line
                  x1={guide.start}
                  y1={guide.position}
                  x2={guide.end}
                  y2={guide.position}
                  stroke={strokeColor}
                  strokeWidth={1.5}
                  strokeDasharray={dashArray}
                />
                <circle
                  cx={guide.start}
                  cy={guide.position}
                  r={2.5}
                  fill={strokeColor}
                />
                <circle
                  cx={guide.end}
                  cy={guide.position}
                  r={2.5}
                  fill={strokeColor}
                />
              </>
            )}

            <rect
              x={isVertical ? labelX - 2 : labelX - pillWidth / 2}
              y={labelY - 11}
              width={pillWidth}
              height={15}
              rx={4}
              fill={strokeColor}
            />
            <text
              x={isVertical ? labelX + pillWidth / 2 - 2 : labelX}
              y={labelY - 1}
              fill="#ffffff"
              fontSize={9.5}
              fontWeight={600}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              textAnchor="middle"
            >
              {guide.label}
            </text>
          </g>
        );
      })}

      {badgeText && activeBox && (() => {
        const badgeWidth = Math.max(104, Math.round(badgeText.length * 6.3 + 18));
        const badgeCenterX = Math.max(
          badgeWidth / 2 + 6,
          activeBox.left + activeBox.width / 2
        );
        const badgeX = badgeCenterX - badgeWidth / 2;
        const badgeY =
          activeBox.top + activeBox.height + 12;

        return (
          <g data-testid="smart-resize-dimensions-badge">
            <rect
              x={badgeX}
              y={badgeY}
              width={badgeWidth}
              height={20}
              rx={6}
              fill="#0f172a"
            />
            <text
              x={badgeCenterX}
              y={badgeY + 13}
              fill="#f8fafc"
              fontSize={10}
              fontWeight={600}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              textAnchor="middle"
            >
              {badgeText}
            </text>
          </g>
        );
      })()}
    </svg>
  );
}
