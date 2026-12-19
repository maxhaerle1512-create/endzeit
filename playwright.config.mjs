// Klick-Tests für die Spielseite (Playwright). Ein Programm bedient das Spiel wie ein Mensch.
// Lokal: sh ../endzeit-werkzeuge/klicktests.sh   ·   GitHub: Schritt „Klick-Tests“ in deploy.yml
// Der Test-Server (tools/devserver.mjs) startet von selbst und nutzt die Datenbank aus PGDB.
import { defineConfig, devices } from '@playwright/test';
const PORT = +process.env.UI_PORT || 8797;
const CI = !!process.env.CI;
const channel = process.env.BROWSER_CHANNEL || (CI ? 'chrome' : 'msedge');
export default defineConfig({
  testDir: 'tools/tests/ui',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: CI ? 1 : 0,
  workers: +process.env.UI_WORKERS || 1,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  outputDir: 'test-results',
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel, locale: 'de-DE',
    screenshot: 'only-on-failure', trace: 'retain-on-failure',
  },
  projects: [
    { name: 'pc', use: { viewport: { width: 1280, height: 900 } } },
    { name: 'handy', use: { ...devices['Pixel 7'], channel } },
  ],
  webServer: {
    command: 'node tools/devserver.mjs',
    url: `http://localhost:${PORT}/config.js`,
    reuseExistingServer: !CI,
    env: { PORT: String(PORT) },
    stdout: 'ignore', stderr: 'pipe',
  },
});
