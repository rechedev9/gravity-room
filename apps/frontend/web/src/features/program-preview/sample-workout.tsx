import type { GenericWorkoutRow } from '@gzclp/domain/types';
import { useTranslation } from 'react-i18next';
import { useUnitPreference } from '@/hooks/use-unit-preference';
import type { ViewMode } from '@/lib/view-preference';
import { buildSetRows } from '@/features/program-view/detailed-day-view';
import { PrescriptionScheme } from '@/features/program-view/prescription-scheme';
import { SlotCardShell } from '@/features/program-view/slot-card-shell';

interface SampleWorkoutProps {
  readonly workout: GenericWorkoutRow;
  readonly mode: ViewMode;
}

/** Keep the tracker's prescription and unit formatting without offering logging controls. */
export function SampleWorkout({ workout, mode }: SampleWorkoutProps): React.ReactNode {
  const { t } = useTranslation();
  const { format } = useUnitPreference();
  return (
    <div className="grid items-start gap-3 sm:grid-cols-2">
      {workout.slots.map((slot) => (
        <SlotCardShell key={slot.slotId} slot={slot} preview>
          {mode === 'compact' ? (
            <PrescriptionScheme slot={slot} />
          ) : (
            <table className="w-full text-right text-sm tabular-nums text-main">
              <thead className="text-xs text-muted">
                <tr>
                  <th scope="col" className="text-left">
                    {t('catalog.program_preview.set')}
                  </th>
                  {!slot.isGpp && !slot.isBodyweight && (
                    <th scope="col">{t('catalog.program_preview.load')}</th>
                  )}
                  <th scope="col">{t('tracker.detailed_day_view.col_reps')}</th>
                </tr>
              </thead>
              <tbody>
                {buildSetRows(slot).map((row) => (
                  <tr key={row.setIndex} className="border-t border-rule">
                    <th scope="row" className="py-2 text-left font-normal text-muted">
                      {row.label}
                    </th>
                    {row.plannedWeight !== undefined && <td>{format(row.plannedWeight)}</td>}
                    <td>
                      {slot.complexReps ?? row.plannedReps}
                      {row.isAmrap ? '+' : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </SlotCardShell>
      ))}
    </div>
  );
}
