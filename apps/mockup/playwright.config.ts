import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { defineConfig, devices } from '@playwright/test'

// Reuse an already-downloaded Chromium on the VPS if Playwright's pinned build isn't installed.
const cached = `${homedir()}/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome`
const executablePath = process.env.PW_CHROMIUM ?? (existsSync(cached) ? cached : undefined)

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5181/mockup/',
    launchOptions: { executablePath },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], launchOptions: { executablePath } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], launchOptions: { executablePath } } },
  ],
  webServer: {
    command: 'npx vite --port 5181 --strictPort',
    url: 'http://localhost:5181/mockup/',
    reuseExistingServer: true,
  },
})
