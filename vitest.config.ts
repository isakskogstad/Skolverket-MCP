import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    env: { LOG_LEVEL: 'silent', SKOLVERKET_RETRY_DELAY_MS: '1' },
  },
});
