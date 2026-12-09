import { defineConfig, devices } from '@playwright/test';

// Uses the Edge already on Windows, so no browser download is needed. Runs without Supabase keys (local mode).
export default defineConfig({
  testDir: 'tests-browser',
  use: { baseURL: 'http://127.0.0.1:4791', channel: 'msedge' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'msedge' } },
  ],
  webServer: {
    command: 'npx vite build --mode e2e && npx vite preview --mode e2e --host 127.0.0.1 --port 4791 --strictPort',
    url: 'http://127.0.0.1:4791',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
