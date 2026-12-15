import { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Eye, ShieldCheck, Wrench } from 'lucide-react';
import type { NodesMap, ThemeVariable } from '../types/editor';
import {
  applyAccessibilityIssueFix,
  runAccessibilityAudit,
  type AccessibilityAuditIssue,
} from '../utils/studioEnhancements';

interface AccessibilityAuditPanelProps {
  allowUtilityFixes: boolean;
  nodes: NodesMap;
  themeVars: ThemeVariable[];
  selectedId: string;
  onSelectNode: (nodeId: string) => void;
  onReplaceNodes: (nextNodes: NodesMap) => void;
}

export function AccessibilityAuditPanel({
  allowUtilityFixes,
  nodes,
  themeVars,
  selectedId,
  onSelectNode,
  onReplaceNodes,
}: AccessibilityAuditPanelProps) {
  const report = useMemo(
    () => runAccessibilityAudit(nodes, themeVars),
    [nodes, themeVars]
  );

  const canFix = (issue: AccessibilityAuditIssue) =>
    Boolean((allowUtilityFixes && issue.suggestedClassFix) || issue.suggestedAttrFix);

  const handleFixSingle = (issue: AccessibilityAuditIssue) => {
    const updated = applyAccessibilityIssueFix(nodes, issue);
    onReplaceNodes(updated);
  };

  const handleFixAll = () => {
    let curr = nodes;
    for (const issue of report.issues) {
      if (canFix(issue)) curr = applyAccessibilityIssueFix(curr, issue);
    }
    onReplaceNodes(curr);
  };

  return (
    <section
      aria-label="Audyt dostępności WCAG i kontrastu"
      data-testid="accessibility-audit-section"
      className="space-y-2.5 p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200/80 dark:border-slate-800"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <h3 className="text-[11px] font-bold text-slate-700 dark:text-slate-200 tracking-wide">
            Audyt Dostępności (WCAG AA)
          </h3>
        </div>
        <span className="text-[11px] font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
          {report.score}/100 · {report.issues.length} uwag
        </span>
      </div>

      {report.issues.length === 0 ? (
        <div className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-lg flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            Wszystkie widoczne elementy spełniają kryteria kontrastu WCAG AA oraz posiadają etykiety ARIA.
          </span>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              Wykryto problemy z kontrastem lub brakujące atrybuty ARIA:
            </span>
            <button
              type="button"
              data-testid="fix-all-a11y-btn"
              disabled={!report.issues.some(canFix)}
              onClick={handleFixAll}
              className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <Wrench className="w-3 h-3" />
              Napraw wszystkie ({report.issues.length})
            </button>
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
            {report.issues.map((issue) => {
              const isSelected = issue.nodeId === selectedId;
              return (
                <div
                  key={issue.id}
                  data-testid={`a11y-issue-${issue.id}`}
                  className={`p-2.5 bg-white dark:bg-slate-900 border rounded-lg space-y-1.5 transition-colors ${
                    isSelected
                      ? 'border-blue-300 dark:border-blue-700'
                      : 'border-slate-200/90 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-1.5 min-w-0">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                          issue.severity === 'error'
                            ? 'text-red-600'
                            : 'text-amber-600'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                          {issue.title}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          Warstwa: {issue.nodeName} ({issue.nodeType})
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      title="Zaznacz warstwę na płótnie"
                      aria-label={`Zaznacz warstwę ${issue.nodeName}`}
                      onClick={() => onSelectNode(issue.nodeId)}
                      className="p-1 text-slate-500 hover:text-blue-600 rounded hover:bg-slate-100 shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                    {issue.description}
                  </p>

                  {canFix(issue) && (
                    <button
                      type="button"
                      data-testid={`fix-a11y-issue-${issue.nodeId}`}
                      onClick={() => handleFixSingle(issue)}
                      className="w-full py-1 px-2 bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/50 border border-slate-200 hover:border-emerald-300 rounded text-[11px] font-semibold text-slate-700 hover:text-emerald-700 dark:text-slate-200 transition-colors text-center"
                    >
                      {issue.suggestedClassFix?.fixLabel ||
                        issue.suggestedAttrFix?.fixLabel}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
