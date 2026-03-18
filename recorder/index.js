const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { encrypt } = require('../crypto-util');

// Read once at module load — works inside an Electron asar because Node's fs
// is patched by Electron to read from asar archives transparently.
const injectScript = fs.readFileSync(path.join(__dirname, 'inject.js'), 'utf8');

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// Sensitive input types whose values should be encrypted at rest
const SENSITIVE_TYPES = new Set(['password', 'email', 'tel', 'hidden']);

class Recorder {
  constructor({ onStep }) {
    this.browser = null;
    this.context = null;
    this.steps = [];
    this.onStep = onStep;
    this.isRecording = false;
    // Dedup tracking for navigate events
    this._lastNavUrl = null;
    this._lastNavTime = 0;
  }

  async start(url) {
    this.isRecording = true;

    this.browser = await chromium.launch({ headless: false });
    this.context = await this.browser.newContext({ viewport: null });

    // Inject the event-capture script on every page load.
    // exposeFunction is set up per-page (see _setupPage) because that is
    // more reliable than context.exposeBinding in Playwright ≥ 1.40.
    await this.context.addInitScript({ content: injectScript });

    // Wire up new tabs / pop-ups
    this.context.on('page', async (page) => {
      await this._setupPage(page);
    });

    const page = await this.context.newPage();
    await this._setupPage(page);

    await page.goto(url, { waitUntil: 'domcontentloaded' });
  }

  async _setupPage(page) {
    // Expose the step capture function for this page.
    // Must be called before the page navigates so the binding is available
    // when addInitScript runs.
    await page.exposeFunction('__recordStep', (stepData) => {
      if (!this.isRecording) return;

      // Encrypt sensitive values before storing
      if ((stepData.type === 'fill') && stepData.value !== undefined) {
        const sensitive = SENSITIVE_TYPES.has((stepData.inputType || '').toLowerCase());
        if (sensitive) {
          stepData.value = encrypt(stepData.value);
          stepData.encrypted = true;
        }
      }

      const step = {
        id: generateId(),
        ...stepData,
        timestamp: Date.now(),
        narration: '',
      };
      this.steps.push(step);
      this.onStep(step);
    });

    // Track URL changes for navigation steps
    page.on('framenavigated', (frame) => {
      if (!this.isRecording) return;
      if (frame !== page.mainFrame()) return;

      const url = frame.url();
      if (!url.startsWith('http') && !url.startsWith('file')) return;

      // Deduplicate: skip if same URL within 2 seconds
      const now = Date.now();
      if (url === this._lastNavUrl && now - this._lastNavTime < 2000) return;

      this._lastNavUrl = url;
      this._lastNavTime = now;

      const step = {
        id: generateId(),
        type: 'navigate',
        url,
        timestamp: now,
        narration: '',
      };
      this.steps.push(step);
      this.onStep(step);
    });
  }

  async stop() {
    this.isRecording = false;
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
    return [...this.steps];
  }
}

module.exports = Recorder;
