import { Fragment, type ReactNode } from 'react';
import type { GenericSlotRow } from '@gzclp/domain/types';

/** Render prescription ladder: warm-ups -> working set separated by | */
export function PrescriptionScheme({ slot }: { readonly slot: GenericSlotRow }): ReactNode {
  const prescriptions = slot.prescriptions;
  if (prescriptions === undefined || prescriptions.length === 0) {
    return null;
  }

  const warmups = prescriptions.slice(0, -1);
  const workingSet = prescriptions[prescriptions.length - 1];

  return (
    <div className="text-xs leading-relaxed">
      {warmups.map((entry, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="text-muted mx-0.5">{'\u2192'}</span>}
          <span className="text-muted">
            {`${entry.percent}%\u00d7${slot.complexReps ?? entry.reps}`}
          </span>
        </Fragment>
      ))}
      {warmups.length > 0 && <span className="text-muted mx-1">|</span>}
      <span className="font-bold text-main">
        {`${workingSet.percent}%\u00d7${slot.complexReps ?? workingSet.reps}\u00d7${workingSet.sets}`}
      </span>
    </div>
  );
}
