import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_FILE = path.join(ROOT, 'dist', 'labcota-standalone.html');
const DIST_URL = pathToFileURL(DIST_FILE).href;
const CHROME_BIN = '/usr/bin/google-chrome';

const roundArg = String(process.argv[2] || '6').trim();
const roundNum = /^\d+$/.test(roundArg) ? Number(roundArg) : roundArg;
const OUT_DIR = path.join(ROOT, 'qa-screenshots', `round-${roundArg}`);

fs.mkdirSync(OUT_DIR, { recursive: true });

if (!fs.existsSync(DIST_FILE)) {
  console.error(`Standalone bundle not found: ${DIST_FILE}`);
  process.exit(1);
}

const bundleBytes = fs.statSync(DIST_FILE).size;

const SEARCH_QUERIES = [
  'acido cloridrico',
  'alcool absoluto',
  'ponteira',
  'pipeta',
  '75-05-8',
];

const PASTE_LIST_LINES = [
  '2x ponteira com filtro 200uL',
  'agarose 100g - 1',
  'kit extracao dna 2',
  'soro fetal 500ml',
  'reagente raro xyz 500g',
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForDevToolsPort(proc, userDataDir, timeoutMs = 15000) {
  const portFile = path.join(userDataDir, 'DevToolsActivePort');
  let stderrBuf = '';

  return await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chrome DevTools port. stderr:\n${stderrBuf}`));
    }, timeoutMs);

    const onData = (chunk) => {
      stderrBuf += chunk.toString('utf8');
      const m = stderrBuf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (m) {
        clearTimeout(timer);
        clearInterval(poll);
        proc.stderr.off('data', onData);
        resolve(Number(m[1]));
      }
    };

    proc.stderr.on('data', onData);

    proc.once('exit', (code, signal) => {
      clearTimeout(timer);
      clearInterval(poll);
      reject(new Error(`Chrome exited early (code=${code}, signal=${signal}). stderr:\n${stderrBuf}`));
    });

    const poll = setInterval(() => {
      if (fs.existsSync(portFile)) {
        try {
          const firstLine = fs.readFileSync(portFile, 'utf8').split(/\r?\n/)[0].trim();
          const port = Number(firstLine);
          if (port > 0) {
            clearTimeout(timer);
            clearInterval(poll);
            proc.stderr.off('data', onData);
            resolve(port);
          }
        } catch {
          // retry until ready
        }
      }
    }, 100);
  });
}

async function getPageWebSocketUrl(port, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {
      // retry
    }
    await sleep(100);
  }
  throw new Error('Could not find Chrome page target WebSocket URL');
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      const onOpen = () => {
        cleanup();
        resolve();
      };
      const onError = (err) => {
        cleanup();
        reject(err instanceof Error ? err : new Error(String(err.message || err)));
      };
      const cleanup = () => {
        this.ws.removeEventListener('open', onOpen);
        this.ws.removeEventListener('error', onError);
      };
      this.ws.addEventListener('open', onOpen);
      this.ws.addEventListener('error', onError);
    });

    this.ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) {
          reject(new Error(`CDP error ${msg.error.code}: ${msg.error.message}`));
        } else {
          resolve(msg.result || {});
        }
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const cb of this.listeners.get(msg.method)) {
          try {
            cb(msg.params || {});
          } catch {
            // keep listener loop safe
          }
        }
      }
    });

    this.ws.addEventListener('close', () => {
      for (const { reject } of this.pending.values()) {
        reject(new Error('CDP WebSocket closed'));
      }
      this.pending.clear();
    });
  }

  on(method, cb) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(cb);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const desc =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        'Unknown evaluation exception';
      throw new Error(`Runtime.evaluate exception: ${desc}`);
    }
    return res.result ? res.result.value : undefined;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function waitForPaint(cdp, extraMs = 180) {
  await cdp.evaluate(`
    (async () => {
      if (document.fonts && document.fonts.ready) {
        try { await document.fonts.ready; } catch {}
      }
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    })()
  `);
  if (extraMs > 0) await sleep(extraMs);
}

async function setViewport(cdp, width, height, mobile = false) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
    screenWidth: width,
    screenHeight: height,
  });
  await cdp.send(
    'Emulation.setTouchEmulationEnabled',
    mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false }
  );
  await waitForPaint(cdp, 220);
}

async function capturePng(cdp, filename, { width, height, maxHeight = null, viewportOnly = false } = {}) {
  await cdp.evaluate('window.scrollTo(0, 0)');
  await waitForPaint(cdp, 180);

  const dims = await cdp.evaluate(`({
    scrollHeight: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
    scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight
  })`);

  const params = { format: 'png' };
  if (!viewportOnly) {
    const clipHeight = maxHeight ? Math.min(dims.scrollHeight, maxHeight) : dims.scrollHeight;
    params.captureBeyondViewport = true;
    params.clip = {
      x: 0,
      y: 0,
      width: width || dims.innerWidth,
      height: Math.max(height || dims.innerHeight, clipHeight),
      scale: 1,
    };
  }

  const { data } = await cdp.send('Page.captureScreenshot', params);
  const outPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
  const size = fs.statSync(outPath).size;
  return {
    filename,
    path: outPath,
    bytes: size,
    capturedHeight: viewportOnly ? height : params.clip.height,
    scrollHeight: dims.scrollHeight,
  };
}

async function measureOverflow(cdp, expectedWidth) {
  return await cdp.evaluate(`(() => {
    const docSw = document.documentElement.scrollWidth;
    const bodySw = document.body.scrollWidth;
    const sw = Math.max(docSw, bodySw);
    const iw = window.innerWidth;
    const limit = ${expectedWidth};
    const offenders = [];
    if (sw > limit) {
      for (const el of document.querySelectorAll('*')) {
        if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') continue;
        const rect = el.getBoundingClientRect();
        if (rect.right > limit + 1 || rect.width > limit + 1) {
          const parent = el.parentElement;
          const pRect = parent ? parent.getBoundingClientRect() : null;
          if (!pRect || pRect.right <= limit + 1 || el.scrollWidth > el.clientWidth + 1) {
            offenders.push({
              tag: el.tagName.toLowerCase(),
              id: el.id || null,
              cls: typeof el.className === 'string' ? el.className.trim().slice(0, 80) : '',
              width: Math.round(rect.width),
              right: Math.round(rect.right),
              scrollWidth: el.scrollWidth,
              text: (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 50),
            });
          }
        }
        if (offenders.length >= 12) break;
      }
    }
    return {
      hasOverflow: sw > limit,
      scrollWidth: sw,
      docScrollWidth: docSw,
      bodyScrollWidth: bodySw,
      innerWidth: iw,
      scrollHeight: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
      offenders,
    };
  })()`);
}

async function dismissToasts(cdp) {
  await cdp.evaluate(`(() => {
    document.querySelectorAll('#toast-container .toast-close').forEach(b => b.click());
  })()`);
  await waitForPaint(cdp, 100);
}

async function killProcessCleanly(proc) {
  if (!proc || proc.exitCode !== null || proc.killed) return;
  const exited = new Promise((resolve) => proc.once('exit', resolve));
  try {
    proc.kill('SIGTERM');
  } catch {
    return;
  }
  const result = await Promise.race([exited.then(() => 'exited'), sleep(2500).then(() => 'timeout')]);
  if (result === 'timeout' && proc.exitCode === null) {
    try {
      proc.kill('SIGKILL');
    } catch {
      // ignore
    }
    await Promise.race([exited, sleep(1500)]);
  }
}

async function main() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'labcota-cdp-'));
  let chromeProc = null;
  let cdp = null;

  const consoleErrors = [];
  const consoleWarnings = [];
  const uncaughtExceptions = [];

  try {
    const args = [
      '--headless=new',
      '--remote-debugging-port=0',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--disable-background-networking',
      '--disable-default-apps',
      '--disable-extensions',
      '--disable-sync',
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1440,900',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ];

    chromeProc = spawn(CHROME_BIN, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const port = await waitForDevToolsPort(chromeProc, userDataDir);
    const wsUrl = await getPageWebSocketUrl(port);

    cdp = new CDPClient(wsUrl);
    await cdp.connect();

    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || []).map((a) => a.value ?? a.description ?? a.type).join(' ');
        consoleErrors.push(text);
      } else if (params.type === 'warning') {
        const text = (params.args || []).map((a) => a.value ?? a.description ?? a.type).join(' ');
        consoleWarnings.push(text);
      }
    });

    cdp.on('Runtime.exceptionThrown', (params) => {
      const d = params.exceptionDetails || {};
      const msg = d.exception?.description || d.text || 'Uncaught exception';
      uncaughtExceptions.push({
        message: msg,
        line: d.lineNumber,
        column: d.columnNumber,
      });
    });

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('DOM.enable');

    const loadDone = new Promise((resolve) => {
      cdp.on('Page.loadEventFired', () => resolve());
    });

    await setViewport(cdp, 1440, 900, false);
    await cdp.send('Page.navigate', { url: DIST_URL });
    await Promise.race([loadDone, sleep(8000)]);
    await waitForPaint(cdp, 300);

    // Ensure clean initial state (clear localStorage and reload once)
    await cdp.evaluate('try { localStorage.clear(); sessionStorage.clear(); } catch {}');
    const reloadDone = new Promise((resolve) => {
      let fired = false;
      cdp.on('Page.loadEventFired', () => {
        if (!fired) {
          fired = true;
          resolve();
        }
      });
    });
    await cdp.send('Page.reload', { ignoreCache: true });
    await Promise.race([reloadDone, sleep(6000)]);
    await waitForPaint(cdp, 350);

    const screenshots = [];

    // 1. Desktop Storefront — clean initial landing (1440x900 above the fold)
    const desktopCatalog = await cdp.evaluate(`(() => {
      const header = document.querySelector('header.store-header, header');
      const kitBanner = document.querySelector('.kit-banner');
      const cards = Array.from(document.querySelectorAll('.product-card')).filter(c => c.offsetParent !== null);
      const cardRects = cards.slice(0, 6).map(c => {
        const r = c.getBoundingClientRect();
        return {
          title: (c.querySelector('.product-name, h3')?.textContent || '').trim().slice(0, 40),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          height: Math.round(r.height),
        };
      });
      const aboveFoldCardsDesktop = cards.filter(c => c.getBoundingClientRect().top < 900).length;
      const catTabs = Array.from(document.querySelectorAll('#category-tabs [data-category], #category-tabs button')).length;
      const svgVisuals = cards.filter(c => c.querySelector('.product-visual svg')).length;
      return {
        headerHeight: header ? Math.round(header.getBoundingClientRect().height) : 0,
        kitBannerHeight: kitBanner ? Math.round(kitBanner.getBoundingClientRect().height) : 0,
        totalCatalogItems: cards.length,
        svgVisuals,
        aboveFoldCardsDesktop,
        firstCards: cardRects,
        categoryTabsCount: catTabs,
      };
    })()`);

    const desktopOverflow = {
      catalog: await measureOverflow(cdp, 1440),
    };

    screenshots.push(
      await capturePng(cdp, '01-storefront-desktop.png', {
        width: 1440,
        height: 900,
        viewportOnly: true,
      })
    );

    // Autocomplete test: type "aceto" into #catalog-search, confirm #search-suggestions visible with >= 1 row
    const autocompleteCheck = await cdp.evaluate(`(async () => {
      const input = document.getElementById('catalog-search');
      const box = document.getElementById('search-suggestions');
      if (!input || !box) return { works: false, error: 'Missing #catalog-search or #search-suggestions' };
      input.focus();
      input.value = 'aceto';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(r => setTimeout(r, 320));
      const rows = Array.from(box.querySelectorAll('.suggestion-item, [role="option"]'));
      const visible = !box.hidden && box.offsetParent !== null && getComputedStyle(box).display !== 'none';
      const sample = rows.slice(0, 4).map(r => (r.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 60));
      // Close & clear cleanly
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(r => setTimeout(r, 260));
      return {
        works: visible && rows.length >= 1,
        visible,
        rowCount: rows.length,
        sample,
      };
    })()`);
    await waitForPaint(cdp, 150);

    // Search tests via real #catalog-search input (wait for debounce)
    const searchTests = await cdp.evaluate(`(async () => {
      const queries = ${JSON.stringify(SEARCH_QUERIES)};
      const input = document.getElementById('catalog-search');
      if (!input) return { error: 'catalog-search not found' };
      const results = {};
      for (const q of queries) {
        input.value = q;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(r => setTimeout(r, 260));
        const cards = Array.from(document.querySelectorAll('.product-card')).filter(c => c.offsetParent !== null);
        results[q] = {
          count: cards.length,
          titles: cards.slice(0, 5).map(c => (c.querySelector('.product-name, h3')?.textContent || '').trim()),
        };
      }
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(r => setTimeout(r, 260));
      return results;
    })()`);
    await waitForPaint(cdp, 150);

    // Check Guide modal
    const guideCheck = await cdp.evaluate(`(() => {
      const btn = document.getElementById('open-guide-btn');
      if (!btn) return { opened: false, closed: false };
      btn.click();
      const modal = document.getElementById('modal-guide');
      const opened = Boolean(modal && !modal.hidden);
      const closeBtn = document.querySelector('#modal-guide [data-close-modal]');
      if (closeBtn) closeBtn.click();
      return { opened, closed: Boolean(modal && modal.hidden) };
    })()`);

    // 3. Product Detail Modal (2-column Buscapé-style #modal-compare on Acetonitrila HPLC)
    const compareCheck = await cdp.evaluate(`(() => {
      const btn = document.querySelector('[data-action="compare-item"][data-item-id="reag-acn-hplc"]') ||
                  document.querySelector('[data-compare-id="reag-acn-hplc"]');
      if (!btn) return { opened: false, hasSubTag: false, hasTwoCol: false };
      btn.click();
      const modal = document.getElementById('modal-compare');
      const opened = Boolean(modal && !modal.hidden);
      const hasTwoCol = Boolean(modal && modal.querySelector('.product-detail-layout'));
      const hasSubTag = Boolean(modal && modal.querySelector('.pubchem-strip sub, .pubchem-meta-row sub, .detail-left sub'));
      const offerRows = modal ? modal.querySelectorAll('.offer-row').length : 0;
      return { opened, hasSubTag, hasTwoCol, offerRows };
    })()`);
    await waitForPaint(cdp, 280);

    screenshots.push(
      await capturePng(cdp, '03-product-detail-modal.png', {
        width: 1440,
        height: 900,
        viewportOnly: true,
      })
    );

    const compareClosed = await cdp.evaluate(`(() => {
      const closeBtn = document.querySelector('#modal-compare [data-close-modal]');
      if (closeBtn) closeBtn.click();
      const modal = document.getElementById('modal-compare');
      return Boolean(modal && modal.hidden);
    })()`);
    await waitForPaint(cdp, 150);

    // Check paste-list & custom-item modals cleanly
    const pasteListTest = await cdp.evaluate(`(() => {
      const lines = ${JSON.stringify(PASTE_LIST_LINES)};
      const rawText = lines.join('\\n');
      const openBtn = document.getElementById('open-paste-list-btn');
      if (openBtn) openBtn.click();
      const modal = document.getElementById('modal-paste-list');
      const opened = Boolean(modal && !modal.hidden);
      const textarea = document.getElementById('paste-list-input');
      if (textarea) textarea.value = rawText;
      const parseBtn = document.getElementById('paste-list-parse-btn');
      if (parseBtn) parseBtn.click();
      let engineResult = null;
      if (window.LabCotaEngine && window.LabCotaData && typeof window.LabCotaEngine.parseQuickList === 'function') {
        const res = window.LabCotaEngine.parseQuickList(rawText, window.LabCotaData.items);
        engineResult = {
          matchedCount: (res.matched || []).length,
          customCount: (res.custom || []).length,
        };
      }
      const closeBtn = document.querySelector('#modal-paste-list [data-close-modal]');
      if (closeBtn) closeBtn.click();
      return { opened, closed: Boolean(modal && modal.hidden), ...engineResult };
    })()`);

    // 2. Cart Drawer Desktop (load hplc-rp kit & open #cart-drawer-backdrop)
    const cartDrawerState = await cdp.evaluate(`(() => {
      const protoBtn = document.querySelector('#protocol-kits-grid [data-action="load-protocol"][data-protocol-id="hplc-rp"]') ||
                       document.querySelector('[data-action="load-protocol"][data-protocol-id="hplc-rp"]') ||
                       document.querySelector('[data-load-protocol="hplc-rp"]');
      if (protoBtn) protoBtn.click();
      const cartBtn = document.getElementById('open-cart-drawer-btn');
      if (cartBtn) cartBtn.click();
      const backdrop = document.getElementById('cart-drawer-backdrop');
      const opened = Boolean(backdrop && !backdrop.hidden);
      const itemsCount = backdrop ? backdrop.querySelectorAll('.cart-item').length : 0;
      const countBadge = document.getElementById('basket-count-badge')?.textContent?.trim();
      const totalBadge = document.getElementById('basket-total-badge')?.textContent?.trim();
      return {
        clickedProtocol: Boolean(protoBtn),
        opened,
        itemsCount,
        countBadge,
        totalBadge,
      };
    })()`);
    await waitForPaint(cdp, 360);
    await dismissToasts(cdp);
    desktopOverflow.cartDrawer = await measureOverflow(cdp, 1440);

    screenshots.push(
      await capturePng(cdp, '02-cart-drawer-desktop.png', {
        width: 1440,
        height: 900,
        viewportOnly: true,
      })
    );

    // 4. Checkout Quote Desktop (click #cart-checkout-btn)
    await cdp.evaluate(`(() => {
      const checkoutBtn = document.getElementById('cart-checkout-btn');
      if (checkoutBtn) checkoutBtn.click();
    })()`);
    await waitForPaint(cdp, 320);
    await dismissToasts(cdp);
    const quoteDesktopInfo = await cdp.evaluate(`(() => {
      const qv = document.getElementById('view-quote');
      const ws = document.getElementById('quote-active-workspace');
      const summary = document.getElementById('quote-summary-box');
      const rows = document.querySelectorAll('#quote-items-container .quote-item-row').length;
      return {
        viewVisible: Boolean(qv && !qv.hidden),
        workspaceVisible: Boolean(ws && !ws.hidden),
        hasSummaryBox: Boolean(summary && summary.offsetParent !== null),
        itemRows: rows,
      };
    })()`);
    desktopOverflow.quoteMap = await measureOverflow(cdp, 1440);

    screenshots.push(
      await capturePng(cdp, '04-checkout-quote-desktop.png', {
        width: 1440,
        height: 900,
        maxHeight: 1600,
      })
    );

    // Verify 2-tab switcher on Quote view (suppliers tab)
    const detailTabCheck = await cdp.evaluate(`(() => {
      const supBtn = document.querySelector('#quote-detail-tabs [data-detail-tab="suppliers"]');
      const mapBtn = document.querySelector('#quote-detail-tabs [data-detail-tab="map"]');
      const mapWrap = document.getElementById('comparative-map-table-wrap');
      const supGrid = document.getElementById('supplier-breakdown-grid');
      if (!supBtn || !mapBtn || !mapWrap || !supGrid) return { ok: false };
      supBtn.click();
      const supShown = !supGrid.hidden && mapWrap.hidden;
      mapBtn.click();
      const mapShown = !mapWrap.hidden && supGrid.hidden;
      return { ok: supShown && mapShown, supShown, mapShown };
    })()`);

    // Check custom-item, RFQ, Print Map modals from Quote view
    const customItemModal = await cdp.evaluate(`(() => {
      const btn = document.getElementById('quote-add-custom-btn') || document.getElementById('open-custom-item-btn');
      if (btn) btn.click();
      const modal = document.getElementById('modal-custom-item');
      const opened = Boolean(modal && !modal.hidden);
      const closeBtn = document.querySelector('#modal-custom-item [data-close-modal]');
      if (closeBtn) closeBtn.click();
      return { opened, closed: Boolean(modal && modal.hidden) };
    })()`);

    const rfqModal = await cdp.evaluate(`(() => {
      const btn = document.getElementById('quote-rfq-btn');
      if (btn) btn.click();
      const modal = document.getElementById('modal-rfq');
      const opened = Boolean(modal && !modal.hidden);
      const closeBtn = document.querySelector('#modal-rfq [data-close-modal]');
      if (closeBtn) closeBtn.click();
      return { opened, closed: Boolean(modal && modal.hidden) };
    })()`);

    const printMapModal = await cdp.evaluate(`(() => {
      const btn = document.getElementById('quote-print-btn');
      if (btn) btn.click();
      const modal = document.getElementById('modal-print-map');
      const opened = Boolean(modal && !modal.hidden);
      const closeBtn = document.querySelector('#modal-print-map [data-close-modal]');
      if (closeBtn) closeBtn.click();
      return { opened, closed: Boolean(modal && modal.hidden) };
    })()`);

    // Desktop Suppliers & Compliance overflow + Supplier Apply modal
    await cdp.evaluate(`(() => {
      const tab = document.querySelector('[data-tab="suppliers"]');
      if (tab) tab.click();
    })()`);
    await waitForPaint(cdp, 220);
    desktopOverflow.suppliers = await measureOverflow(cdp, 1440);

    const supplierApplyModal = await cdp.evaluate(`(() => {
      const btn = document.getElementById('open-become-supplier-btn');
      if (btn) btn.click();
      const modal = document.getElementById('modal-supplier-apply');
      const opened = Boolean(modal && !modal.hidden);
      const closeBtn = document.querySelector('#modal-supplier-apply [data-close-modal]');
      if (closeBtn) closeBtn.click();
      return { opened, closed: Boolean(modal && modal.hidden) };
    })()`);

    await cdp.evaluate(`(() => {
      const tab = document.querySelector('[data-tab="compliance"]');
      if (tab) tab.click();
    })()`);
    await waitForPaint(cdp, 220);
    desktopOverflow.compliance = await measureOverflow(cdp, 1440);

    // 5. New Product Modal (#modal-new-product) + end-to-end User Product Registration (60 -> 61)
    await cdp.evaluate(`(() => {
      const tab = document.querySelector('[data-tab="catalog"]') || document.getElementById('brand-home');
      if (tab) tab.click();
    })()`);
    await waitForPaint(cdp, 220);

    const beforeAddCount = await cdp.evaluate(`document.querySelectorAll('#catalog-grid .product-card').length`);

    const newProductOpened = await cdp.evaluate(`(() => {
      const btn = document.getElementById('open-new-product-btn');
      if (!btn) return false;
      btn.click();
      const modal = document.getElementById('modal-new-product');
      return Boolean(modal && !modal.hidden);
    })()`);
    await waitForPaint(cdp, 260);

    screenshots.push(
      await capturePng(cdp, '05-new-product-modal.png', {
        width: 1440,
        height: 900,
        viewportOnly: true,
      })
    );

    const userProductAddCheck = await cdp.evaluate(`(async () => {
      const modal = document.getElementById('modal-new-product');
      const form = document.getElementById('new-product-form');
      if (!modal || !form) return { works: false, error: 'Missing form/modal' };
      const setVal = (id, v) => {
        const el = document.getElementById(id);
        if (el) {
          el.value = v;
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }
      };
      setVal('np-name', 'Etanol Deuterado D6');
      setVal('np-category', 'reagentes');
      setVal('np-unit', 'Frasco 100 mL');
      setVal('np-sup1', 'SínteseLab');
      setVal('np-price1', '680');
      if (typeof form.requestSubmit === 'function') {
        form.requestSubmit();
      } else {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
      await new Promise(r => setTimeout(r, 300));
      const cards = Array.from(document.querySelectorAll('#catalog-grid .product-card'));
      const firstTitle = (cards[0]?.querySelector('.product-name')?.textContent || '').trim();
      const closed = Boolean(modal.hidden);
      return {
        opened: ${newProductOpened},
        closed,
        beforeCount: ${beforeAddCount},
        afterCount: cards.length,
        firstTitle,
        works: ${newProductOpened} && closed && ${beforeAddCount} === 60 && cards.length === 61 && firstTitle.includes('Etanol Deuterado D6'),
      };
    })()`);
    await waitForPaint(cdp, 220);
    await dismissToasts(cdp);

    // ==================== MOBILE (390x844) CHECKS & CAPTURES ====================
    await setViewport(cdp, 390, 844, true);
    await cdp.evaluate(`(() => {
      const tab = document.querySelector('[data-tab="catalog"]') || document.getElementById('brand-home');
      if (tab) tab.click();
    })()`);
    await waitForPaint(cdp, 300);
    await dismissToasts(cdp);

    const mobileCatalogState = await cdp.evaluate(`(() => {
      const header = document.querySelector('header.store-header, header');
      const bar = document.getElementById('mobile-basket-bar');
      const barVisible = Boolean(bar && !bar.hidden && getComputedStyle(bar).display !== 'none');
      const barText = bar ? bar.textContent.trim().replace(/\\s+/g, ' ') : '';
      return {
        headerHeight: header ? Math.round(header.getBoundingClientRect().height) : 0,
        mobileBasketBarVisible: barVisible,
        mobileBasketBarText: barText,
      };
    })()`);

    const mobileOverflow = {
      catalog: await measureOverflow(cdp, 390),
    };

    // 6. Mobile Storefront with items + bottom bar
    screenshots.push(
      await capturePng(cdp, '06-storefront-mobile.png', {
        width: 390,
        height: 844,
        viewportOnly: true,
      })
    );

    // Check Mobile Cart Drawer overflow & route to Checkout Quote
    await cdp.evaluate(`(() => {
      const goBtn = document.getElementById('mobile-basket-go-btn') || document.getElementById('open-cart-drawer-btn');
      if (goBtn) goBtn.click();
    })()`);
    await waitForPaint(cdp, 320);
    mobileOverflow.cartDrawer = await measureOverflow(cdp, 390);

    await cdp.evaluate(`(() => {
      const checkoutBtn = document.getElementById('cart-checkout-btn');
      if (checkoutBtn) checkoutBtn.click();
      else {
        const qTab = document.querySelector('[data-tab="quote"]');
        if (qTab) qTab.click();
      }
    })()`);
    await waitForPaint(cdp, 320);
    await dismissToasts(cdp);

    const mobileBarHiddenOnQuote = await cdp.evaluate(`(() => {
      const bar = document.getElementById('mobile-basket-bar');
      return Boolean(bar && (bar.hidden || getComputedStyle(bar).display === 'none'));
    })()`);

    mobileOverflow.quote = await measureOverflow(cdp, 390);

    // 7. Mobile Checkout Quote
    screenshots.push(
      await capturePng(cdp, '07-checkout-mobile.png', {
        width: 390,
        height: 844,
        maxHeight: 2200,
      })
    );

    // Mobile Suppliers overflow check
    await cdp.evaluate(`(() => {
      const tab = document.querySelector('[data-tab="suppliers"]');
      if (tab) tab.click();
    })()`);
    await waitForPaint(cdp, 250);
    mobileOverflow.suppliers = await measureOverflow(cdp, 390);

    // Mobile Compliance overflow check
    await cdp.evaluate(`(() => {
      const tab = document.querySelector('[data-tab="compliance"]');
      if (tab) tab.click();
    })()`);
    await waitForPaint(cdp, 250);
    mobileOverflow.compliance = await measureOverflow(cdp, 390);

    const anyDesktopOverflow = Object.values(desktopOverflow).some((v) => v.hasOverflow);
    const anyMobileOverflow = Object.values(mobileOverflow).some((v) => v.hasOverflow);

    const metrics = {
      round: roundNum,
      capturedAt: new Date().toISOString(),
      bundleBytes,
      consoleErrors,
      consoleWarnings,
      uncaughtExceptions,
      totalCatalogItems: desktopCatalog.totalCatalogItems,
      svgVisualsRenderedOnLoad: desktopCatalog.svgVisuals,
      aboveFoldCardsDesktop: desktopCatalog.aboveFoldCardsDesktop,
      aboveFoldCardsInfo: desktopCatalog.firstCards,
      headerHeightDesktop: desktopCatalog.headerHeight,
      kitBannerHeightDesktop: desktopCatalog.kitBannerHeight,
      headerHeightMobile: mobileCatalogState.headerHeight,
      categoryTabsCount: desktopCatalog.categoryTabsCount,
      autocompleteWorks: autocompleteCheck.works,
      autocompleteDetails: autocompleteCheck,
      userProductAddWorks: userProductAddCheck.works,
      userProductAddDetails: userProductAddCheck,
      cartDrawerSummary: cartDrawerState,
      quoteDesktopInfo,
      detailTabCheck,
      mobileBasketBar: {
        visibleOnCatalogWithItems: mobileCatalogState.mobileBasketBarVisible,
        text: mobileCatalogState.mobileBasketBarText,
        hiddenOnQuote: mobileBarHiddenOnQuote,
      },
      compareModalCheck: {
        hasTwoCol: compareCheck.hasTwoCol,
        hasSubTag: compareCheck.hasSubTag,
        offerRows: compareCheck.offerRows,
      },
      desktopOverflow: {
        anyOverflow: anyDesktopOverflow,
        ...desktopOverflow,
      },
      mobileOverflow: {
        anyOverflow: anyMobileOverflow,
        ...mobileOverflow,
      },
      searchTests,
      pasteListTest: {
        matchedCount: pasteListTest.matchedCount ?? 0,
        customCount: pasteListTest.customCount ?? 0,
      },
      modalsChecked: {
        guide: guideCheck,
        compare: { opened: compareCheck.opened, closed: compareClosed },
        'new-product': { opened: userProductAddCheck.opened, closed: userProductAddCheck.closed },
        'paste-list': { opened: pasteListTest.opened, closed: pasteListTest.closed },
        'custom-item': customItemModal,
        rfq: rfqModal,
        'print-map': printMapModal,
        'supplier-apply': supplierApplyModal,
      },
      screenshots: screenshots.map((s) => ({
        file: s.filename,
        bytes: s.bytes,
        capturedHeight: s.capturedHeight,
        scrollHeight: s.scrollHeight,
      })),
    };

    const metricsPath = path.join(OUT_DIR, 'metrics.json');
    fs.writeFileSync(metricsPath, JSON.stringify(metrics, null, 2) + '\n', 'utf8');

    console.log(`ROUND ${roundArg} CAPTURED -> ${OUT_DIR}`);
    console.log(`Bundle: ${bundleBytes} bytes | Console errors: ${consoleErrors.length} | Uncaught exceptions: ${uncaughtExceptions.length}`);
    console.log(`Catalog: totalCatalogItems=${desktopCatalog.totalCatalogItems}, svgVisuals=${desktopCatalog.svgVisuals}, aboveFoldCardsDesktop=${desktopCatalog.aboveFoldCardsDesktop}`);
    console.log(`Header: desktop=${desktopCatalog.headerHeight}px, kitBanner=${desktopCatalog.kitBannerHeight}px, mobile=${mobileCatalogState.headerHeight}px, catTabs=${desktopCatalog.categoryTabsCount}`);
    console.log(`Autocomplete ("aceto"): works=${autocompleteCheck.works}, rows=${autocompleteCheck.rowCount}, visible=${autocompleteCheck.visible}`);
    console.log(`User Product Add: works=${userProductAddCheck.works} (${userProductAddCheck.beforeCount} -> ${userProductAddCheck.afterCount}, first="${userProductAddCheck.firstTitle}")`);
    console.log(`Cart Drawer: opened=${cartDrawerState.opened}, items=${cartDrawerState.itemsCount}, total=${cartDrawerState.totalBadge}`);
    console.log(`Detail Modal (#modal-compare): 2col=${compareCheck.hasTwoCol}, <sub>=${compareCheck.hasSubTag}, offers=${compareCheck.offerRows}`);
    console.log(`Quote Detail Tabs switcher: ok=${detailTabCheck.ok}`);
    console.log(`Mobile basket bar: catalogVisible=${mobileCatalogState.mobileBasketBarVisible}, hiddenOnQuote=${mobileBarHiddenOnQuote}`);
    console.log('Desktop overflow:', Object.fromEntries(Object.entries(desktopOverflow).map(([k, v]) => [k, `${v.scrollWidth}/${v.innerWidth}(${v.hasOverflow})`])));
    console.log('Mobile overflow:', Object.fromEntries(Object.entries(mobileOverflow).map(([k, v]) => [k, `${v.scrollWidth}/${v.innerWidth}(${v.hasOverflow})`])));
    console.log('Modals:', Object.fromEntries(Object.entries(metrics.modalsChecked).map(([k, v]) => [k, v.opened && v.closed ? 'OK' : `FAIL(${JSON.stringify(v)})`])));
    for (const s of screenshots) {
      console.log(`  - ${s.filename}: ${(s.bytes / 1024).toFixed(1)} KB (${s.capturedHeight}px / ${s.scrollHeight}px)`);
    }
    console.log(`  - metrics.json: ${fs.statSync(metricsPath).size} bytes`);
  } finally {
    if (cdp) cdp.close();
    await killProcessCleanly(chromeProc);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup failure
    }
  }
}

main().catch((err) => {
  console.error('CAPTURE FAILED:', err);
  process.exit(1);
});
