import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // With one worker per core (16) the forks crashed at start on Windows (0xC0000409) in about half
    // of the runs; 4 workers were stable (about 15 s instead of 9 s for the whole suite).
    maxWorkers: 4,
  },
});
