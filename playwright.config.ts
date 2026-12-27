import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: 'http://127.0.0.1:5184/wuxai-game/',
    viewport: { width: 1280, height: 720 },
  },
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 5184 --strictPort',
    url: 'http://127.0.0.1:5184/wuxai-game/',
  },
});
