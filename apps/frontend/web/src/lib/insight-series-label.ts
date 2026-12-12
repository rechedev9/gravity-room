import type { TFunction } from 'i18next';
import { localizedExerciseName } from './catalog-display';
import { parseInsightSeriesKey } from '@gzclp/domain/insight-series';

export function insightSeriesLabel(t: TFunction, key: string): string {
  const { exerciseId, tier } = parseInsightSeriesKey(key);
  const name = localizedExerciseName(t, exerciseId, exerciseId);
  return tier === null ? name : `${name} ${tier.toUpperCase()}`;
}
