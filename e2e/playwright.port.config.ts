/**
 * Same suite against a preview server on another port (E2E_PORT, default 4188),
 * for when 4173 is taken by another checkout's run. Build first, then:
 *   npx vite preview --port 4188 --strictPort
 *   npm run test:e2e -- -c e2e/playwright.port.config.ts e2e/teepee.spec.ts
 */
import { defineConfig } from '@playwright/test';
import base from '../playwright.config.js';
const PORT = process.env.E2E_PORT ?? '4188';
export default defineConfig({
  ...base,
  testDir: '.',
  use: { ...base.use, baseURL: `http://localhost:${PORT}` },
  webServer: { ...base.webServer!, url: `http://localhost:${PORT}`, command: `npx vite preview --port ${PORT} --strictPort`, reuseExistingServer: true },
});
