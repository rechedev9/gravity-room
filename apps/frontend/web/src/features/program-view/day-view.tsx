import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ResultValue, GenericWorkoutRow, SetLogEntry } from '@gzclp/domain/types';
import { PrescriptionScheme } from './prescription-scheme';
import { SetIndicators } from './set-indicators';
import { SlotCardShell } from './slot-card-shell';
import { SlotResultFooter } from './slot-result-footer';

/** All slot-level interaction callbacks, grouped for prop-drilling convenience. */
export interface SlotActions {
  readonly onMark: (workoutIndex: number, slotId: string, value: ResultValue) => void;
  readonly onUndo: (workoutIndex: number, slotId: string) => void;
  readonly onSetAmrapReps: (workoutIndex: number, slotId: string, reps: number | undefined) => void;
  readonly onSetRpe?: (workoutIndex: number, slotId: string, rpe: number | undefined) => void;
  /** Called when user confirms reps for a set via the inline stepper. */
  readonly onSetTap?: (
    workoutIndex: number,
    slotId: string,
    setIndex: number,
    reps: number,
    weight?: number,
    rpe?: number
  ) => void;
  /** Get in-progress set logs for a slot (from useSetLogging). */
  readonly getSetLogs?: (
    workoutIndex: number,
    slotId: string
  ) => readonly SetLogEntry[] | undefined;
  /** Check if set logging is in progress for a slot. */
  readonly isSlotLogging?: (workoutIndex: number, slotId: string) => boolean;
}

export interface DayViewProps {
  readonly workout: GenericWorkoutRow;
  readonly isCurrent: boolean;
  readonly onMark: SlotActions['onMark'];
  readonly onUndo: SlotActions['onUndo'];
  readonly onSetAmrapReps: SlotActions['onSetAmrapReps'];
  readonly onSetRpe?: SlotActions['onSetRpe'];
  readonly onSetTap?: SlotActions['onSetTap'];
  readonly getSetLogs?: SlotActions['getSetLogs'];
  readonly isSlotLogging?: SlotActions['isSlotLogging'];
}

export function DayView({
  workout,
  isCurrent,
  onMark,
  onUndo,
  onSetAmrapReps,
  onSetRpe,
  onSetTap,
  getSetLogs,
  isSlotLogging,
}: DayViewProps): ReactNode {
  const { t } = useTranslation();
  const nextSlotId = isCurrent ? workout.slots.find((s) => s.result === undefined)?.slotId : null;
  return (
    <div
      data-testid="compact-day-grid"
      className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3"
      aria-label={t('tracker.day_view.workout_aria', { number: workout.index + 1 })}
    >
      {workout.slots.map((slot) => {
        const isDone = slot.result !== undefined;
        const hasPrescriptions = slot.prescriptions !== undefined;
        const isGpp = slot.isGpp === true;

        return (
          <SlotCardShell key={slot.slotId} slot={slot} focal={slot.slotId === nextSlotId}>
            {hasPrescriptions && <PrescriptionScheme slot={slot} />}

            {/* Set indicators (standard slots only, not prescription/GPP) */}
            {!hasPrescriptions && !isGpp && (
              <SetIndicators
                sets={slot.sets}
                result={slot.result}
                isAmrap={slot.isAmrap}
                targetReps={slot.reps}
                setLogs={getSetLogs?.(workout.index, slot.slotId)}
                committedSetLogs={slot.setLogs}
                onSetTap={
                  onSetTap && !isDone
                    ? (setIndex, reps) => onSetTap(workout.index, slot.slotId, setIndex, reps)
                    : undefined
                }
              />
            )}

            <SlotResultFooter
              slot={slot}
              workoutIndex={workout.index}
              isLogging={isSlotLogging?.(workout.index, slot.slotId) === true}
              onMark={onMark}
              onUndo={onUndo}
              onSetAmrapReps={onSetAmrapReps}
              onSetRpe={onSetRpe}
            />
          </SlotCardShell>
        );
      })}
    </div>
  );
}
