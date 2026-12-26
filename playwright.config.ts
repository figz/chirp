import { defineConfig, devices } from '@playwright/test'

const phone = (width: number, height: number) => ({
  ...devices['iPhone 14'],
  viewport: { width, height },
  screen: { width, height },
})

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173' },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: false },
  projects: [
    { name: '375x667', use: phone(375, 667) },
    { name: '390x844', use: phone(390, 844) },
    { name: '430x932', use: phone(430, 932) },
    // Small phone, and a 667pt iPhone with Safari's toolbars showing.
    { name: '320x568', use: phone(320, 568) },
    { name: '375x548', use: phone(375, 548) },
    { name: 'offline-chromium', testMatch: /offline\.spec/, use: devices['Pixel 7'] },
  ].map((p) => (p.name === 'offline-chromium' ? p : { ...p, testIgnore: /offline\.spec/ })),
})
