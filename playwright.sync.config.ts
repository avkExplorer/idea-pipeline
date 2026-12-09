import { defineConfig } from '@playwright/test';

// Builds against a stand-in Supabase address; the test answers those requests itself.
export default defineConfig({
  testDir: 'tests-sync',
  use: { baseURL: 'http://127.0.0.1:4791', channel: 'msedge', serviceWorkers: 'block' },
  webServer: {
    command: 'npx vite build --mode synctest --outDir test-results-sync && npx vite preview --mode synctest --outDir test-results-sync --host 127.0.0.1 --port 4791 --strictPort',
    url: 'http://127.0.0.1:4791',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
