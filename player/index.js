const { chromium } = require('playwright');
const { decrypt } = require('../crypto-util');

function normalizeUrl(url) {
  try {
    const u = new URL(url);
    return u.origin + u.pathname.replace(/\/$/, '') + u.search;
  } catch {
    return url;
  }
}

class Player {
  constructor() {
    this.browser = null;
    this.context = null;
    this.page = null;
  }

  async play(script, outputDir) {
    const { steps = [], startUrl, overlayStyle = {} } = script;

    this.browser = await chromium.launch({ headless: false });
    this.context = await this.browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: {
        dir: outputDir,
        size: { width: 1280, height: 720 },
      },
    });

    this.page = await this.context.newPage();

    const resolvedStyle = {
      backgroundColor: 'rgba(0,0,0,0.8)',
      color: '#ffffff',
      fontSize: '16px',
      fontFamily: 'system-ui, sans-serif',
      padding: '14px 24px',
      ...overlayStyle,
    };

    for (const step of steps) {
      // Show narration before performing the action so the viewer sees it first
      if (step.narration) {
        await this._showOverlay(step.narration, resolvedStyle);
        await this.page.waitForTimeout(900);
      } else {
        await this._hideOverlay();
      }

      await this._performStep(step);
      await this.page.waitForTimeout(500);
    }

    await this._hideOverlay();
    await this.page.waitForTimeout(600);

    // Capture the video reference before closing
    const video = this.page.video();
    await this.context.close();
    await this.browser.close();
    this.browser = null;

    // After context.close(), the file is fully written
    return video ? await video.path() : null;
  }

  async _showOverlay(text, style) {
    try {
      await this.page.evaluate(
        ({ text, style }) => {
          let overlay = document.getElementById('__tr_overlay');
          if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = '__tr_overlay';
            document.body.appendChild(overlay);
          }
          // Reset then apply
          overlay.removeAttribute('style');
          overlay.style.cssText = [
            'position:fixed',
            'bottom:0',
            'left:0',
            'right:0',
            'z-index:2147483647',
            'pointer-events:none',
            'display:block',
          ].join(';');
          Object.assign(overlay.style, style);
          overlay.textContent = text;
        },
        { text, style }
      );
    } catch (_) {
      // Page may be mid-navigation — ignore
    }
  }

  async _hideOverlay() {
    try {
      await this.page.evaluate(() => {
        const overlay = document.getElementById('__tr_overlay');
        if (overlay) overlay.style.display = 'none';
      });
    } catch (_) {}
  }

  async _performStep(step) {
    try {
      switch (step.type) {
        case 'navigate': {
          // Skip if we're already on this URL (e.g. navigation was caused by a prior click)
          if (normalizeUrl(this.page.url()) !== normalizeUrl(step.url)) {
            await this.page.goto(step.url, {
              waitUntil: 'domcontentloaded',
              timeout: 20000,
            });
          }
          break;
        }

        case 'click':
          await this._tryClick(step);
          break;

        case 'fill':
          await this._tryFill(step);
          break;

        case 'select':
          await this._trySelect(step);
          break;

        case 'check':
          await this._tryCheck(step);
          break;

        case 'keypress':
          if (step.selector) {
            try { await this.page.focus(step.selector, { timeout: 2000 }); } catch (_) {}
          }
          await this.page.keyboard.press(step.key);
          break;

        case 'scroll':
          await this.page.evaluate(
            ({ x, y }) => window.scrollTo(x, y),
            { x: step.x, y: step.y }
          );
          break;

        case 'upload':
          // File uploads cannot be replayed without access to the original files;
          // silently skip so the rest of the journey still plays.
          break;

        default:
          break;
      }
    } catch (err) {
      console.warn(`[player] step "${step.type}" failed: ${err.message}`);
    }
  }

  // ── Action helpers with selector → xpath → coordinates fallback ────────────

  async _tryClick(step) {
    if (step.selector) {
      try {
        await this.page.click(step.selector, { timeout: 4000 });
        return;
      } catch (_) {}
    }
    if (step.xpath) {
      try {
        await this.page.click(`xpath=${step.xpath}`, { timeout: 4000 });
        return;
      } catch (_) {}
    }
    await this.page.mouse.click(step.x, step.y);
  }

  async _tryFill(step) {
    const value = step.encrypted ? decrypt(step.value) : step.value;
    if (step.selector) {
      try {
        await this.page.fill(step.selector, value, { timeout: 4000 });
        return;
      } catch (_) {}
    }
    if (step.xpath) {
      try {
        await this.page.fill(`xpath=${step.xpath}`, value, { timeout: 4000 });
        return;
      } catch (_) {}
    }
    await this.page.mouse.click(step.x, step.y);
    await this.page.keyboard.type(value);
  }

  async _trySelect(step) {
    const selectors = [step.selector, step.xpath ? `xpath=${step.xpath}` : null].filter(Boolean);
    for (const sel of selectors) {
      try {
        await this.page.selectOption(sel, step.value, { timeout: 4000 });
        return;
      } catch (_) {}
    }
  }

  async _tryCheck(step) {
    const selectors = [step.selector, step.xpath ? `xpath=${step.xpath}` : null].filter(Boolean);
    for (const sel of selectors) {
      try {
        if (step.checked) {
          await this.page.check(sel, { timeout: 4000 });
        } else {
          await this.page.uncheck(sel, { timeout: 4000 });
        }
        return;
      } catch (_) {}
    }
  }
}

module.exports = Player;
