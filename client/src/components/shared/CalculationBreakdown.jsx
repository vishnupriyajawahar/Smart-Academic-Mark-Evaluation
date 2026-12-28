import React from 'react';
import { CheckCircle2, MinusCircle, Calculator } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn, formatScore } from '@/lib/utils';
import { DEFAULT_ASSESSMENT_RULES, getRawTotalMax } from '@/lib/marksCalculator';

export function CalculationBreakdown({
  components = {},
  calculated = {},
  rules = DEFAULT_ASSESSMENT_RULES,
  compact = false,
}) {
  const dp = rules?.decimalPlaces ?? 2;
  const rawMax = calculated.rawTotalMax || getRawTotalMax(rules);
  const finalMax = calculated.finalMax || rules?.finalMax || 25;
  const bestKeys = calculated.bestCiaKeys || [];
  const droppedKeys = calculated.droppedCiaKeys || [];

  const ciaItems = (rules?.components || DEFAULT_ASSESSMENT_RULES.components).filter(
    (c) => c.group === 'cia'
  );
  const otherItems = (rules?.components || DEFAULT_ASSESSMENT_RULES.components).filter(
    (c) => c.group !== 'cia'
  );

  const bestExpr = (calculated.bestCiaValues || [])
    .map((v) => formatScore(v, dp))
    .join(' + ');

  return (
    <div className={cn('space-y-3', compact && 'text-xs')}>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-lavender-900/65 mb-2">
          CIA Exams — Best {rules?.ciaBestCount || 2} of {ciaItems.length} Selected
        </p>
        <div className="grid grid-cols-3 gap-2">
          {ciaItems.map((comp) => {
            const isBest = bestKeys.includes(comp.key);
            const isDropped = droppedKeys.includes(comp.key);
            return (
              <div
                key={comp.key}
                className={cn(
                  'rounded-xl border p-2.5 transition-colors',
                  isBest && 'bg-lavender-50 border-lavender-300',
                  isDropped && 'bg-slate-50 border-lavender-100 opacity-75'
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-navy-800">{comp.label}</span>
                  {isBest ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-lavender-700 shrink-0" />
                  ) : (
                    <MinusCircle className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  )}
                </div>
                <p
                  className={cn(
                    'mt-1 text-base font-extrabold tabular-nums',
                    isBest ? 'text-lavender-800' : 'text-slate-400 line-through'
                  )}
                >
                  {formatScore(components[comp.key], dp)}
                  <span className="text-[10px] font-medium text-slate-400 no-underline ml-1">
                    /{comp.maxMarks}
                  </span>
                </p>
                <p className="text-[10px] font-semibold mt-0.5 text-muted-foreground">
                  {isBest ? 'Selected' : 'Dropped'}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {otherItems.map((comp) => (
          <div
            key={comp.key}
            className="rounded-xl border border-lavender-200/75 bg-white p-2.5"
          >
            <p className="text-[11px] font-semibold text-muted-foreground">{comp.label}</p>
            <p className="mt-0.5 text-base font-bold text-navy-900 tabular-nums">
              {formatScore(components[comp.key], dp)}
              <span className="text-[10px] font-medium text-slate-400 ml-1">
                /{comp.maxMarks}
              </span>
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-lavender-200 bg-gradient-to-br from-lavender-50 via-white to-erpblue-50/80 p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-lavender-800 mb-2">
          <Calculator className="h-3.5 w-3.5" />
          <span>Step-by-Step Calculation</span>
        </div>
        <div className="space-y-1.5 text-xs text-navy-700 tabular-nums">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              CIA Average = ({bestExpr || '0.00'}) / {rules?.ciaBestCount || 2}
            </span>
            <span className="font-bold text-navy-900">
              {formatScore(calculated.ciaAverage, dp)}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Total = {formatScore(calculated.ciaAverage, dp)} +{' '}
              {formatScore(components.assignment1 ?? 0, dp)} +{' '}
              {formatScore(components.assignment2 ?? 0, dp)} +{' '}
              {formatScore(components.seminar ?? 0, dp)} +{' '}
              {formatScore(components.modelExam ?? 0, dp)}
            </span>
            <span className="font-bold text-navy-900">
              {formatScore(calculated.rawTotal, dp)} / {rawMax}
            </span>
          </div>
          <div className="border-t border-lavender-200/80 pt-2 mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-navy-800">
              Final Internal = ({formatScore(calculated.rawTotal, dp)} / {rawMax}) × {finalMax}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold text-lavender-800">
                {formatScore(calculated.finalInternal, dp)} / {finalMax}
              </span>
              {calculated.grade && (
                <Badge
                  variant={
                    calculated.resultStatus === 'Pass'
                      ? 'success'
                      : calculated.resultStatus === 'At Risk'
                        ? 'danger'
                        : 'muted'
                  }
                >
                  {calculated.grade}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
