import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, buildUrl, clearCache, requestJson } from '../src/http-client.js';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('buildUrl', () => {
  it('skips empty values and repeats array parameters', () => {
    expect(buildUrl('https://x.test/api', '/v2/units', { a: 'ö', b: undefined, c: '', d: ['1', '2'], e: false })).toBe(
      'https://x.test/api/v2/units?a=%C3%B6&d=1&d=2&e=false',
    );
  });
});

describe('requestJson', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    clearCache();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('SKOLVERKET_RETRY_DELAY_MS', '1');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('caches successful GET responses', async () => {
    fetchMock.mockResolvedValue(json({ ok: 1 }));
    await requestJson('https://x.test', '/a');
    await requestJson('https://x.test', '/a');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not cache when cacheTtlMs is 0', async () => {
    fetchMock.mockImplementation(async () => json({ ok: 1 }));
    await requestJson('https://x.test', '/b', { cacheTtlMs: 0 });
    await requestJson('https://x.test', '/b', { cacheTtlMs: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries server errors and then succeeds', async () => {
    fetchMock.mockResolvedValueOnce(json({}, 503)).mockResolvedValueOnce(json({ ok: 1 }));
    await expect(requestJson('https://x.test', '/c')).resolves.toEqual({ ok: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry client errors and surfaces the API message', async () => {
    fetchMock.mockResolvedValue(json({ detail: 'Skolenheten 1 finns inte' }, 404));
    const error = await requestJson('https://x.test', '/d').catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(404);
    expect(error.message).toContain('Skolenheten 1 finns inte');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends a JSON body as POST', async () => {
    fetchMock.mockResolvedValue(json([]));
    await requestJson('https://x.test', '/e', { body: [{ a: 1 }] });
    const init = fetchMock.mock.calls[0][1];
    expect(init.method).toBe('POST');
    expect(init.body).toBe('[{"a":1}]');
  });
});
