/**
 * Installs Playwright's Chromium browser into ./playwright-browsers/ so
 * electron-builder can bundle it as extraResources, then removes the
 * chromium_headless_shell directory (~187 MB) which is only used for
 * headless operations — we always run headless:false.
 *
 * Run via:  npm run install:browsers
 */
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const browsersPath = path.join(__dirname, '..', 'playwright-browsers');
process.env.PLAYWRIGHT_BROWSERS_PATH = browsersPath;

console.log(`Installing Chromium to: ${browsersPath}`);
execSync('npx playwright install chromium', { stdio: 'inherit', env: process.env });

// Remove the headless shell — saves ~187 MB.
// The full Chromium browser (chromium-XXXX/) is what we need for visible windows.
for (const entry of fs.readdirSync(browsersPath)) {
  if (entry.startsWith('chromium_headless_shell')) {
    const target = path.join(browsersPath, entry);
    console.log(`Removing headless shell (not needed): ${entry}`);
    fs.rmSync(target, { recursive: true, force: true });
  }
}
console.log('Done.');
