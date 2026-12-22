import { defineConfig } from '@playwright/test';

// Its own port and its own content folder, so a running preview and its edits are left alone.
const port = 4311;

export default defineConfig({
  testDir: 'tests/e2e',
  // One worker: the tests that edit content share one content editor.
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    channel: 'chrome',
    viewport: { width: 1512, height: 690 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node preview/server.ts',
    url: `http://localhost:${port}`,
    env: { PORT: String(port), CONTENT_DIR: 'test-results/content' },
  },
});
