import { describe, expect, it } from 'vitest';
import { createInstance } from 'i18next';
import { insightSeriesLabel } from './insight-series-label';
import es from './i18n/locales/es/translation.json';
import en from './i18n/locales/en/translation.json';

describe('insightSeriesLabel', () => {
  it('uses the tracker name in either language and preserves unknown IDs and tiers', async () => {
    const i18n = createInstance();
    await i18n.init({ resources: { es: { translation: es }, en: { translation: en } } });
    expect(insightSeriesLabel(i18n.getFixedT('es'), 'bench:t1')).toBe('Press Banca T1');
    expect(insightSeriesLabel(i18n.getFixedT('en'), 'bench:t2')).toBe('Bench Press T2');
    expect(insightSeriesLabel(i18n.getFixedT('es'), 'squat')).toBe('Sentadilla');
    expect(insightSeriesLabel(i18n.getFixedT('es'), 'custom-lift:t2')).toBe('custom-lift T2');
  });
});
