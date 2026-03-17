/**
 * Injected into every page by Playwright's addInitScript.
 * Runs in the browser context — no Node.js APIs available.
 * Communicates back to the recorder via window.__recordStep (exposed by exposeBinding).
 */
(function () {
  'use strict';

  function safeEmit(data) {
    try {
      window.__recordStep(data);
    } catch (_) {
      // Binding not ready or recording stopped — ignore
    }
  }

  function isOverlayElement(el) {
    if (!el) return false;
    if (el.id === '__tr_overlay') return true;
    return !!(el.closest && el.closest('#__tr_overlay'));
  }

  // ── Selector helpers ────────────────────────────────────────────────────────

  function getCssSelector(el) {
    if (!el || el === document.documentElement) return 'html';
    if (el === document.body) return 'body';
    if (el.id) return '#' + CSS.escape(el.id);

    const priorityAttrs = ['data-testid', 'data-cy', 'data-test', 'name'];
    for (const attr of priorityAttrs) {
      const val = el.getAttribute(attr);
      if (val) return `${el.tagName.toLowerCase()}[${attr}="${CSS.escape(val)}"]`;
    }

    const parts = [];
    let node = el;
    while (node && node !== document.body) {
      let part = node.tagName.toLowerCase();
      const parent = node.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter(
          (c) => c.tagName === node.tagName
        );
        if (siblings.length > 1) {
          part += `:nth-of-type(${siblings.indexOf(node) + 1})`;
        }
      }
      parts.unshift(part);
      node = node.parentElement;
      if (node && node.id) {
        parts.unshift('#' + CSS.escape(node.id));
        break;
      }
    }
    return parts.join(' > ');
  }

  function getXPath(el) {
    if (el.id) return `//*[@id="${el.id}"]`;
    const parts = [];
    let node = el;
    while (node && node.nodeType === Node.ELEMENT_NODE) {
      let idx = 1;
      let sib = node.previousSibling;
      while (sib) {
        if (sib.nodeType === Node.ELEMENT_NODE && sib.nodeName === node.nodeName) idx++;
        sib = sib.previousSibling;
      }
      parts.unshift(`${node.nodeName.toLowerCase()}[${idx}]`);
      node = node.parentNode;
    }
    return '/' + parts.join('/');
  }

  function getLabel(el) {
    if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');
    if (el.placeholder) return el.placeholder;
    if (el.id) {
      const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (lbl) return lbl.textContent.trim();
    }
    const wrapping = el.closest('label');
    if (wrapping) return wrapping.textContent.trim().slice(0, 80);
    return '';
  }

  function rect(el) {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top) };
  }

  // ── Click ───────────────────────────────────────────────────────────────────

  document.addEventListener(
    'click',
    (e) => {
      if (isOverlayElement(e.target)) return;
      const el = e.target;
      safeEmit({
        type: 'click',
        selector: getCssSelector(el),
        xpath: getXPath(el),
        x: Math.round(e.clientX),
        y: Math.round(e.clientY),
        text: (el.textContent || '').trim().slice(0, 100),
        tag: el.tagName.toLowerCase(),
        href: el.href || (el.closest('a') ? el.closest('a').href : '') || '',
      });
    },
    true
  );

  // ── Input / select (fires on change = when user finishes editing) ───────────

  document.addEventListener(
    'change',
    (e) => {
      if (isOverlayElement(e.target)) return;
      const el = e.target;
      const tag = el.tagName.toLowerCase();

      if (tag === 'select') {
        safeEmit({
          type: 'select',
          selector: getCssSelector(el),
          xpath: getXPath(el),
          ...rect(el),
          value: el.value,
          text: el.options[el.selectedIndex]?.text || el.value,
          label: getLabel(el),
        });
        return;
      }

      if (tag === 'input' || tag === 'textarea') {
        const inputType = (el.type || 'text').toLowerCase();
        if (inputType === 'checkbox' || inputType === 'radio') {
          safeEmit({
            type: 'check',
            selector: getCssSelector(el),
            xpath: getXPath(el),
            ...rect(el),
            checked: el.checked,
            label: getLabel(el),
          });
        } else {
          safeEmit({
            type: 'fill',
            selector: getCssSelector(el),
            xpath: getXPath(el),
            ...rect(el),
            value: el.value,
            inputType,
            label: getLabel(el),
          });
        }
      }
    },
    true
  );

  // ── File upload ──────────────────────────────────────────────────────────────

  document.addEventListener(
    'input',
    (e) => {
      if (isOverlayElement(e.target)) return;
      const el = e.target;
      if (el.type === 'file' && el.files && el.files.length > 0) {
        safeEmit({
          type: 'upload',
          selector: getCssSelector(el),
          xpath: getXPath(el),
          ...rect(el),
          files: Array.from(el.files).map((f) => f.name),
          label: getLabel(el),
        });
      }
    },
    true
  );

  // ── Special keys ─────────────────────────────────────────────────────────────

  const CAPTURE_KEYS = new Set([
    'Enter', 'Tab', 'Escape',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Backspace', 'Delete',
    'F1', 'F2', 'F3', 'F4', 'F5',
  ]);

  document.addEventListener(
    'keydown',
    (e) => {
      if (!CAPTURE_KEYS.has(e.key)) return;
      if (isOverlayElement(e.target)) return;
      safeEmit({
        type: 'keypress',
        key: e.key,
        selector: e.target !== document.body ? getCssSelector(e.target) : null,
        xpath: e.target !== document.body ? getXPath(e.target) : null,
      });
    },
    true
  );

  // ── Scroll (debounced, threshold-gated) ──────────────────────────────────────

  let scrollTimer = null;
  let lastScrollX = 0;
  let lastScrollY = 0;
  const SCROLL_THRESHOLD = 150;

  window.addEventListener(
    'scroll',
    () => {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        const dx = Math.abs(window.scrollX - lastScrollX);
        const dy = Math.abs(window.scrollY - lastScrollY);
        if (dx < SCROLL_THRESHOLD && dy < SCROLL_THRESHOLD) return;
        lastScrollX = window.scrollX;
        lastScrollY = window.scrollY;
        safeEmit({
          type: 'scroll',
          x: Math.round(window.scrollX),
          y: Math.round(window.scrollY),
        });
      }, 400);
    },
    true
  );
})();
