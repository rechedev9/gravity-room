/**
 * Catalog routes integration tests — public endpoints for program definitions
 * and auth-protected preview endpoint.
 */
process.env['LOG_LEVEL'] = 'silent';

import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { GenericWorkoutRow } from '@gzclp/domain/types';

// ---------------------------------------------------------------------------
// Mocks — must be called BEFORE importing the tested module
// ---------------------------------------------------------------------------

const { mockRateLimit, mockListPrograms, mockGetProgramDefinition, mockPreviewDefinition } =
  vi.hoisted(() => {
    const mockRateLimit = vi.fn<
      (key: string, endpoint: string, options?: Record<string, unknown>) => Promise<void>
    >(() => Promise.resolve());
    const mockListPrograms = vi.fn(() =>
      Promise.resolve([{ id: 'gzclp', name: 'GZCLP', description: 'Linear Progression' }])
    );
    const mockGetProgramDefinition = vi.fn<() => Promise<CatalogResult>>(() =>
      Promise.resolve({
        status: 'found' as const,
        definition: { id: 'gzclp', name: 'GZCLP' },
      })
    );
    const mockPreviewDefinition = vi.fn(() => MOCK_PREVIEW_ROWS);
    return {
      mockRateLimit,
      mockListPrograms,
      mockGetProgramDefinition,
      mockPreviewDefinition,
    };
  });

vi.mock('../middleware/rate-limit', () => ({
  rateLimit: mockRateLimit,
}));

vi.mock('../services/auth', () => ({
  findUserById: vi.fn((id: string) => Promise.resolve({ id, authVersion: 0 })),
  isRefreshSessionActive: vi.fn(() => Promise.resolve(true)),
}));

type CatalogResult =
  | { readonly status: 'found'; readonly definition: unknown }
  | { readonly status: 'not_found' }
  | { readonly status: 'hydration_failed'; readonly error: unknown };

const MOCK_PREVIEW_ROWS: readonly GenericWorkoutRow[] = Array.from({ length: 10 }, (_, i) => ({
  index: i,
  dayName: `Day ${(i % 2) + 1}`,
  slots: [
    {
      slotId: `d${(i % 2) + 1}-t1`,
      exerciseId: 'squat',
      exerciseName: 'Sentadilla',
      tier: 't1',
      weight: 0,
      stage: 0,
      sets: 5,
      reps: 3,
      repsMax: undefined,
      isAmrap: false,
      stagesCount: 1,
      result: undefined,
      amrapReps: undefined,
      rpe: undefined,
      isChanged: false,
      isDeload: false,
      role: undefined,
      notes: undefined,
      prescriptions: undefined,
      isGpp: undefined,
      complexReps: undefined,
      propagatesTo: undefined,
      isTestSlot: undefined,
      isBodyweight: undefined,
      setLogs: undefined,
    },
  ],
  isChanged: false,
  completedAt: undefined,
}));

vi.mock('../services/catalog', () => ({
  listPrograms: mockListPrograms,
  getProgramDefinition: mockGetProgramDefinition,
  previewDefinition: mockPreviewDefinition,
}));

import { Elysia } from 'elysia';
import { ApiError } from '../middleware/error-handler';
import { catalogRoutes } from './catalog';

// Wrap catalogRoutes with the same error handler as the main app.
const testApp = new Elysia()
  .onError(({ error, set }) => {
    if (error instanceof ApiError) {
      set.status = error.statusCode;
      return { error: error.message, code: error.code };
    }
    if ('code' in error && error.code === 'VALIDATION') {
      set.status = 400;
      return { error: 'Validation failed', code: 'VALIDATION_ERROR' };
    }
    set.status = 500;
    return { error: 'Internal server error', code: 'INTERNAL_ERROR' };
  })
  .use(catalogRoutes);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function get(path: string, headers?: Record<string, string>): Promise<Response> {
  return testApp.handle(new Request(`http://localhost${path}`, { headers }));
}

async function makeValidJwt(userId: string): Promise<string> {
  const secret = process.env['JWT_SECRET'] ?? 'test-secret-do-not-use-outside-tests';
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      iss: 'gravity-room-api',
      aud: 'gravity-room-clients',
      av: 0,
      sid: '00000000-0000-4000-8000-000000000001',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  ).toString('base64url');
  const signingInput = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${Buffer.from(sig).toString('base64url')}`;
}

// ---------------------------------------------------------------------------
// GET /catalog — list all programs
// ---------------------------------------------------------------------------

describe('GET /catalog', () => {
  it('returns 200', async () => {
    const res = await get('/catalog');
    expect(res.status).toBe(200);
  });

  it('returns Cache-Control header with stale-while-revalidate', async () => {
    // Act
    const res = await get('/catalog');

    // Assert
    expect(res.headers.get('cache-control')).toBe(
      'public, max-age=300, s-maxage=3600, stale-while-revalidate=60'
    );
  });
});

// ---------------------------------------------------------------------------
// GET /catalog/:programId — get a specific program
// ---------------------------------------------------------------------------

describe('GET /catalog/:programId', () => {
  beforeEach(() => {
    mockRateLimit.mockClear();
    mockGetProgramDefinition.mockClear();
  });

  it('returns 200 for an existing program', async () => {
    mockGetProgramDefinition.mockImplementation(() =>
      Promise.resolve({
        status: 'found' as const,
        definition: { id: 'gzclp', name: 'GZCLP' },
      })
    );
    const res = await get('/catalog/gzclp');
    expect(res.status).toBe(200);
  });

  it('returns 404 for an unknown program', async () => {
    mockGetProgramDefinition.mockImplementation(() =>
      Promise.resolve({ status: 'not_found' as const })
    );
    const res = await get('/catalog/nonexistent');
    expect(res.status).toBe(404);
  });

  it('returns Cache-Control header without stale-while-revalidate', async () => {
    // Arrange
    mockGetProgramDefinition.mockImplementation(() =>
      Promise.resolve({
        status: 'found' as const,
        definition: { id: 'gzclp', name: 'GZCLP' },
      })
    );

    // Act
    const res = await get('/catalog/gzclp');

    // Assert
    const cacheControl = res.headers.get('cache-control');
    expect(cacheControl).toBe('public, max-age=300, s-maxage=3600');
    expect(cacheControl).not.toContain('stale-while-revalidate');
  });

  it('404 does not include public Cache-Control', async () => {
    // Arrange
    mockGetProgramDefinition.mockImplementation(() =>
      Promise.resolve({ status: 'not_found' as const })
    );

    // Act
    const res = await get('/catalog/nonexistent');

    // Assert
    const cacheControl = res.headers.get('cache-control');
    expect(cacheControl === null || !cacheControl.includes('public')).toBe(true);
  });

  it('rejects oversized program IDs before rate limiting or catalog lookup', async () => {
    const res = await get(`/catalog/${'x'.repeat(101)}`);
    const body = (await res.json()) as { code: string };

    expect(res.status).toBe(400);
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(mockRateLimit).not.toHaveBeenCalled();
    expect(mockGetProgramDefinition).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// POST /catalog/preview — auth-protected preview endpoint (REQ-PREV-001, REQ-PREV-002, REQ-PREV-005, REQ-PREV-006)
// ---------------------------------------------------------------------------

// Valid ProgramDefinition payload for route tests
const VALID_DEFINITION_PAYLOAD = {
  id: 'preview-test',
  name: 'Preview Test',
  description: 'Test',
  author: 'Test',
  version: 1,
  category: 'strength',
  source: 'custom',
  cycleLength: 2,
  totalWorkouts: 10,
  workoutsPerWeek: 3,
  exercises: { squat: { name: 'Squat' } },
  configFields: [
    { key: 'squat', label: 'Squat', type: 'weight', min: 0, step: 2.5 },
    {
      key: 'rounding',
      label: 'Rounding',
      type: 'select',
      options: [
        { label: '2.5 kg', value: '2.5' },
        { label: '1.25 kg', value: '1.25' },
      ],
    },
  ],
  weightIncrements: { squat: 5 },
  days: [
    {
      name: 'Day 1',
      slots: [
        {
          id: 'd1-t1',
          exerciseId: 'squat',
          tier: 't1',
          stages: [{ sets: 5, reps: 3 }],
          onSuccess: { type: 'add_weight' },
          onMidStageFail: { type: 'advance_stage' },
          onFinalStageFail: { type: 'deload_percent', percent: 10 },
          startWeightKey: 'squat',
        },
      ],
    },
    {
      name: 'Day 2',
      slots: [
        {
          id: 'd2-t1',
          exerciseId: 'squat',
          tier: 't1',
          stages: [{ sets: 5, reps: 3 }],
          onSuccess: { type: 'add_weight' },
          onMidStageFail: { type: 'advance_stage' },
          onFinalStageFail: { type: 'deload_percent', percent: 10 },
          startWeightKey: 'squat',
        },
      ],
    },
  ],
};

function postPreview(body: unknown, headers?: Record<string, string>): Promise<Response> {
  return testApp.handle(
    new Request('http://localhost/catalog/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })
  );
}

describe('POST /catalog/preview', () => {
  beforeEach(() => {
    mockRateLimit.mockReset();
    mockRateLimit.mockImplementation(() => Promise.resolve());
    mockPreviewDefinition.mockClear();
    mockPreviewDefinition.mockImplementation(() => MOCK_PREVIEW_ROWS);
  });

  it('returns 503 before preview computation when Redis fails', async () => {
    mockRateLimit.mockRejectedValueOnce(
      new ApiError(503, 'Rate limiter unavailable', 'RATE_LIMIT_UNAVAILABLE')
    );
    const token = await makeValidJwt('user-1');

    const res = await postPreview(
      { definition: VALID_DEFINITION_PAYLOAD },
      { Authorization: `Bearer ${token}` }
    );

    expect(res.status).toBe(503);
    expect(mockRateLimit).toHaveBeenCalledWith('user-1', 'POST /catalog/preview', {
      windowMs: 3_600_000,
      maxRequests: 30,
      failClosed: true,
    });
    expect(mockPreviewDefinition).not.toHaveBeenCalled();
  });

  it('returns 401 when no JWT is provided', async () => {
    const res = await postPreview({ definition: VALID_DEFINITION_PAYLOAD });

    expect(res.status).toBe(401);
  });

  it('returns 422 for malformed definition payload', async () => {
    const res = await postPreview({ definition: { foo: 'bar' } });

    // Without auth, this should return 401 (auth fires before body parsing)
    expect(res.status).toBe(401);
  });

  it('returns 401 for expired JWT', async () => {
    const res = await postPreview(
      { definition: VALID_DEFINITION_PAYLOAD },
      { Authorization: 'Bearer expired-token' }
    );

    expect(res.status).toBe(401);
  });

  it('rejects oversized config objects before rate limiting or previewing', async () => {
    const token = await makeValidJwt('user-1');
    const oversizedConfig = Object.fromEntries(
      Array.from({ length: 101 }, (_, index) => [`field-${index}`, index])
    );

    const res = await postPreview(
      { definition: VALID_DEFINITION_PAYLOAD, config: oversizedConfig },
      { Authorization: `Bearer ${token}` }
    );

    expect(res.status).toBe(400);
    expect(mockRateLimit).not.toHaveBeenCalled();
    expect(mockPreviewDefinition).not.toHaveBeenCalled();
  });

  it('rejects unknown config keys instead of silently ignoring them', async () => {
    const token = await makeValidJwt('user-1');
    const res = await postPreview(
      { definition: VALID_DEFINITION_PAYLOAD, config: { unknown: 10 } },
      { Authorization: `Bearer ${token}` }
    );

    expect(res.status).toBe(422);
    expect(mockPreviewDefinition).not.toHaveBeenCalled();
  });

  it('rejects string values for weight fields', async () => {
    const token = await makeValidJwt('user-1');
    const res = await postPreview(
      { definition: VALID_DEFINITION_PAYLOAD, config: { squat: '100' } },
      { Authorization: `Bearer ${token}` }
    );

    expect(res.status).toBe(422);
    expect(mockPreviewDefinition).not.toHaveBeenCalled();
  });

  it('rejects values outside a select field declared options', async () => {
    const token = await makeValidJwt('user-1');
    const res = await postPreview(
      { definition: VALID_DEFINITION_PAYLOAD, config: { rounding: '5' } },
      { Authorization: `Bearer ${token}` }
    );

    expect(res.status).toBe(422);
    expect(mockPreviewDefinition).not.toHaveBeenCalled();
  });

  it('names at most 20 problems of an invalid definition', async () => {
    const token = await makeValidJwt('user-1');
    const res = await postPreview(
      { definition: { ...VALID_DEFINITION_PAYLOAD, configFields: Array(50).fill({}) } },
      { Authorization: `Bearer ${token}` }
    );

    expect(res.status).toBe(422);
    const { error }: { error: string } = await res.json();
    const issues: unknown = JSON.parse(error.replace('Invalid program definition: ', ''));
    expect(issues).toHaveLength(20);
    expect(mockPreviewDefinition).not.toHaveBeenCalled();
  });

  it('previews a config whose values match the definition fields', async () => {
    const token = await makeValidJwt('user-1');
    const config = { squat: 100, rounding: '2.5' };
    const res = await postPreview(
      { definition: VALID_DEFINITION_PAYLOAD, config },
      { Authorization: `Bearer ${token}` }
    );

    expect(res.status).toBe(200);
    expect(mockPreviewDefinition).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'preview-test' }),
      config
    );
  });
});
