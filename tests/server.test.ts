import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../src/http-client.js';
import { createServer } from '../src/server.js';

const client = new Client({ name: 'test', version: '1.0.0' });

beforeAll(async () => {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await createServer().connect(serverTransport);
  await client.connect(clientTransport);
});
afterAll(() => client.close());

const text = (result: Awaited<ReturnType<typeof client.callTool>>) => (result.content as Array<{ text: string }>)[0].text;

describe('tool catalogue', () => {
  it('exposes valid JSON Schema for every tool', async () => {
    const { tools } = await client.listTools();
    expect(tools.length).toBeGreaterThan(20);
    for (const tool of tools) {
      expect(tool.name).toMatch(/^[a-z][a-z0-9_]{2,63}$/);
      expect(tool.description!.length).toBeGreaterThan(40);
      expect(tool.annotations?.readOnlyHint).toBe(true);
      expect(tool.inputSchema.type).toBe('object');
      // Regression guard for issue #6: Zod internals must never leak into the schema.
      expect(JSON.stringify(tool.inputSchema)).not.toMatch(/"_def"|"_cached"|~standard/);
      for (const [name, property] of Object.entries(tool.inputSchema.properties ?? {})) {
        const schema = property as Record<string, unknown>;
        expect(schema.type ?? schema.enum ?? schema.anyOf, `${tool.name}.${name} saknar typ`).toBeDefined();
        expect(schema.description, `${tool.name}.${name} saknar beskrivning`).toBeTruthy();
      }
    }
  });

  it('is fully documented in docs/TOOLS.md and counted correctly in the README', async () => {
    const { tools } = await client.listTools();
    const reference = readFileSync(new URL('../docs/TOOLS.md', import.meta.url), 'utf8');
    for (const tool of tools) expect(reference, `${tool.name} saknas i docs/TOOLS.md`).toContain(`### \`${tool.name}\``);
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    expect(readme).toContain(`${tools.length} verktyg`);
  });

  it('exposes prompts and resources', async () => {
    expect((await client.listPrompts()).prompts.length).toBe(5);
    expect((await client.listResources()).resources.length).toBe(4);
    const prompt = await client.getPrompt({ name: 'analysera_kurs', arguments: { kurs: 'Matematik 1c' } });
    expect((prompt.messages[0].content as { text: string }).text).toContain('Matematik 1c');
  });
});

describe('tool calls', () => {
  it('rejects invalid arguments with a readable error', async () => {
    const result = await client.callTool({ name: 'get_school_unit', arguments: { schoolUnitCode: '123' } });
    expect(result.isError).toBe(true);
    expect(text(result)).toContain('8 siffror');
  });

  it('filters, paginates and shapes syllabus search results', async () => {
    clearCache();
    const fetchMock = vi.fn(async () =>
      Response.json({
        subjects: [
          { code: 'MAT', name: 'Matematik', schoolTypes: ['GY'], version: 11, canceledDate: '2025-07-01', courses: [{ code: 'MATMAT01c', name: 'Matematik 1c', points: '100' }] },
          { code: 'MATE', name: 'Matematik', schoolTypes: ['GY'], version: 2, courses: [] },
          { code: 'SVE', name: 'Svenska', schoolTypes: ['GY'], version: 4, courses: [] },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    try {
      const result = await client.callTool({ name: 'search_subjects', arguments: { query: 'matematik', schooltype: 'GY', limit: 1, includeCourses: true } });
      const data = JSON.parse(text(result));
      expect(data).toMatchObject({ total: 2, returned: 1, hasMore: true, nextOffset: 1 });
      expect(data.items[0]).toMatchObject({ code: 'MAT', canceledDate: '2025-07-01', courses: [{ code: 'MATMAT01c' }] });
      const url = new URL(String(fetchMock.mock.calls[0][0]));
      expect(url.pathname).toBe('/syllabus/v1/subjects');
      expect(url.searchParams.get('schooltype')).toBe('GY');
      expect(url.searchParams.get('timespan')).toBe('LATEST');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('formats coordinates the way the Planned Educations API requires', async () => {
    clearCache();
    const fetchMock = vi.fn(async () => Response.json({ status: 'OK', body: { _embedded: { listedSchoolUnits: [{ code: '12345678', _links: {} }] }, page: { totalElements: 1 } } }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const result = await client.callTool({ name: 'search_school_units', arguments: { latitude: 59.33, longitude: 18.06, distanceKm: 2 } });
      expect(JSON.parse(text(result))).toEqual({ page: { totalElements: 1 }, items: [{ code: '12345678' }] });
      const [target, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      const url = new URL(target);
      expect(url.pathname).toBe('/planned-educations/v4/school-units');
      expect(url.searchParams.get('latitude')).toBe('59.330000');
      expect((init.headers as Record<string, string>).Accept).toContain('api.v4.hal+json');

      const partial = await client.callTool({ name: 'search_school_units', arguments: { latitude: 59.33 } });
      expect(partial.isError).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('reports upstream errors as tool errors', async () => {
    clearCache();
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ errorCode: 404, message: 'Kursen finns inte' }, { status: 404 })));
    try {
      const result = await client.callTool({ name: 'get_course', arguments: { code: 'FINNSINTE' } });
      expect(result.isError).toBe(true);
      expect(text(result)).toContain('Kursen finns inte');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
