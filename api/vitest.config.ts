import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // On Windows a worker sometimes dies (0xC0000409, a native crash of Node, no test fails): run the
    // suite again. With one worker per core (16) it was about half of the runs.
    maxWorkers: 4,
    // Reuses the 4 processes: about 10 s instead of 42 s, and it crashed in 2 of 15 runs (threads: 5 of
    // 15). A test must not leave global state changed for the next file.
    isolate: false,
  },
});
