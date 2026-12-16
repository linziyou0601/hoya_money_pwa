/** Playwright 的設定：路由的端對端測試，用 Chromium、連上測試自己開的開發伺服器 */

import { defineConfig, devices } from '@playwright/test'

/** 開發伺服器的 port */
const PORT = 5174

/** 設定的說明：https://playwright.dev/docs/test-configuration */
export default defineConfig({
  expect: {
    timeout: 10_000,
  },
  forbidOnly: true,
  projects: [
    {
      name: 'e2e',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  reporter: [['html', { open: 'never' }]],
  retries: 0,
  testDir: './e2e',
  timeout: 600_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    headless: true,
    trace: 'retain-on-failure',
  },
  // 測試自己開一個開發伺服器：常駐的那一個在新增檔之後，送到頁面的 CSS 可能少了新的 utility
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort --bypass-lock`,
    port: PORT,
    reuseExistingServer: false,
  },
})
