import { describe, expect, it } from 'vitest';
import { healthCheckSchema } from '../../src/tools/health.js';

describe('health_check input schema', () => {
  it('exports JSON Schema properties instead of a Zod object', () => {
    const inputSchema = {
      type: 'object',
      properties: healthCheckSchema,
    };

    expect(inputSchema.properties).toEqual({
      includeApiTests: {
        type: 'boolean',
        description: 'Test actual API endpoints (default: true)',
      },
    });
    expect(Object.keys(inputSchema.properties)).not.toContain('_cached');
    expect(JSON.stringify(inputSchema)).not.toContain('_def');
  });
});
