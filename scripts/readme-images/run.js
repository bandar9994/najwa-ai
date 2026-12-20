// Najwa AI — © 2026 Bandar Altariqi. All rights reserved.
// Licensed under the Najwa AI License (see LICENSE): non-commercial use only;
// keep the Najwa AI name and the "Najwa AI by Bandar Altariqi" credit; no rebranding.

// The README's pictures (docs/images/*.png), taken from the real interface:
// the app (www/) opens in Chromium with sample chats, is photographed at a
// computer's and a phone's size, and the photos are laid out on the brand's
// navy-to-rose background, in a window frame and a phone frame.
//
//   npm run build:web && node scripts/readme-images/run.js
//
// With "windows": store screenshots of the Windows app instead (English, in
// a Windows 11 window with the menu bar the app has there), in
// docs/images/windows/:  node scripts/readme-images/run.js windows
//
// Needs Playwright with Chromium (not a dependency of the app). The sample
// chats are in demo.js.

const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { setupDemo } = require('./demo');

const root = path.join(__dirname, '..', '..');
const www = path.join(root, 'www');
const out = path.join(root, 'docs', 'images');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

const DESKTOP = { width: 1280, height: 860 };
const PHONE = { width: 390, height: 844 };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const f = path.join(www, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
      fs.readFile(f, (e, b) => {
        if (e) { res.statusCode = 404; return res.end(); }
        res.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream');
        res.end(b);
      });
    }).listen(0, () => resolve(srv));
  });
}

// One photo of the app: a size, light or dark, and a scene from demo.js.
async function shot(browser, url, { size, scheme = 'light', scene, after }) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 2, colorScheme: scheme });
  await page.goto(url);
  await page.waitForTimeout(1200);
  await page.evaluate(setupDemo, { scene, desktop: size.width > 700 });
  await page.waitForTimeout(400);
  if (after) await after(page);
  await page.waitForTimeout(300);
  const png = await page.screenshot();
  await page.close();
  return `data:image/png;base64,${png.toString('base64')}`;
}

// The layout: the brand's background, a window frame, phone frames, captions.
const CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; font: 600 15px -apple-system, "Segoe UI", system-ui, sans-serif; color: #fff; }
  .stage { position: relative; overflow: hidden;
    background: radial-gradient(120% 90% at 100% 0%, rgba(240,166,156,.55) 0%, rgba(240,166,156,0) 55%),
                linear-gradient(135deg, #172540 0%, #22355c 45%, #34507f 75%, #c98a93 100%); }
  .win { position: absolute; border-radius: 14px; overflow: hidden; background: #fff;
    box-shadow: 0 40px 80px -24px rgba(5,10,25,.6), 0 0 0 1px rgba(255,255,255,.12); }
  .win .bar { height: 30px; display: flex; align-items: center; gap: 8px; padding: 0 14px; background: #ececeb; }
  .win.dark .bar { background: #1e1e1d; }
  .win .bar i { width: 12px; height: 12px; border-radius: 50%; display: block; }
  .win img { display: block; width: 100%; }
  .phone { position: absolute; padding: 10px; border-radius: 52px; background: #0d0d0f;
    box-shadow: 0 40px 70px -20px rgba(5,10,25,.65), inset 0 0 0 2px #2a2a2e; }
  .phone img { display: block; width: 100%; border-radius: 42px; }
  .cap { position: absolute; line-height: 1.25; white-space: nowrap; text-shadow: 0 2px 10px rgba(0,0,0,.25); }
  .cap b { display: block; font-size: 22px; font-weight: 750; }
  .cap span { font-size: 14px; font-weight: 500; opacity: .85; }
`;
// A Windows 11 window: the app's icon and name, minimize / maximize / close,
// and the menu bar Najwa AI shows on Windows (main.js).
const GLYPH = {
  min: '<svg width="10" height="10"><path d="M0 5.5h10" stroke="currentColor"/></svg>',
  max: '<svg width="10" height="10"><rect x=".5" y=".5" width="9" height="9" fill="none" stroke="currentColor"/></svg>',
  close: '<svg width="10" height="10"><path d="M.5 .5l9 9M9.5 .5l-9 9" stroke="currentColor"/></svg>'
};
const winWindows = (src, icon, { x, y, w, dark = false }) =>
  `<div class="ww${dark ? ' dark' : ''}" style="left:${x}px;top:${y}px;width:${w}px">` +
  `<div class="tb"><img class="ic" src="${icon}"><span>Najwa AI</span><b>${GLYPH.min}</b><b>${GLYPH.max}</b><b>${GLYPH.close}</b></div>` +
  `<div class="mb"><span>File</span><span>Edit</span><span>View</span><span>Window</span></div><img class="app" src="${src}"></div>`;
const WINDOWS_CSS = (font) => `
  @font-face { font-family: Inter; src: url(${font}) format('woff2'); font-weight: 100 900; }
  .ww { position: absolute; border-radius: 8px; overflow: hidden; background: #fff; font: 400 12px Inter, "Segoe UI", sans-serif; color: #1a1a1a;
    box-shadow: 0 32px 64px -16px rgba(5,10,25,.55), 0 0 0 1px rgba(0,0,0,.18); }
  .ww .tb { height: 32px; display: flex; align-items: center; background: #f3f3f3; }
  .ww .tb .ic { width: 16px; height: 16px; margin: 0 10px 0 12px; }
  .ww .tb span { flex: 1; }
  .ww .tb b { width: 46px; height: 32px; display: grid; place-items: center; color: #1a1a1a; }
  .ww .mb { height: 24px; display: flex; align-items: center; gap: 2px; padding: 0 4px; background: #f3f3f3; border-bottom: 1px solid #e5e5e5; }
  .ww .mb span { padding: 3px 8px; font-size: 12px; }
  .ww.dark { background: #202020; color: #fff; box-shadow: 0 32px 64px -16px rgba(5,10,25,.55), 0 0 0 1px rgba(255,255,255,.1); }
  .ww.dark .tb, .ww.dark .mb { background: #202020; }
  .ww.dark .tb b { color: #fff; }
  .ww.dark .mb { border-bottom-color: #2d2d2d; }
  .ww .app { display: block; width: 100%; }
`;

const win = (src, { x, y, w, dark = false }) =>
  `<div class="win${dark ? ' dark' : ''}" style="left:${x}px;top:${y}px;width:${w}px"><div class="bar"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></div><img src="${src}"></div>`;
const phone = (src, { x, y, w }) => `<div class="phone" style="left:${x}px;top:${y}px;width:${w}px"><img src="${src}"></div>`;
// A caption from its left edge, or with align 'right' from its right edge (x).
const cap = (title, sub, { x, y, align = 'left' }) =>
  `<div class="cap" style="${align === 'right' ? `right:calc(100% - ${x}px)` : `left:${x}px`};top:${y}px;text-align:${align}"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;

async function compose(browser, file, { width, height }, html, css = '') {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><style>${CSS}${css}</style><div class="stage" style="width:${width}px;height:${height}px">${html}</div>`);
  await page.waitForTimeout(300);
  fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
  await page.screenshot({ path: path.join(out, file) });
  await page.close();
  console.log('wrote', path.relative(root, path.join(out, file)));
}

(async () => {
  const srv = await serve();
  const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch();
  const S = (opts) => shot(browser, url, opts);

  if (process.argv[2] === 'windows') {
    const icon = `data:image/png;base64,${fs.readFileSync(path.join(root, 'build', 'icon.png')).toString('base64')}`;
    const css = WINDOWS_CSS(`data:font/woff2;base64,${fs.readFileSync(path.join(www, 'fonts', 'Inter-Latin.woff2')).toString('base64')}`);
    const settings = (tab) => (page) => page.evaluate((t) => { openSettings(t); setTimeout(() => document.activeElement.blur(), 50); }, tab);
    const shots = [
      ['windows/1-chat.png', { size: DESKTOP, scene: 'code' }],
      ['windows/2-hermes.png', { size: DESKTOP, scene: 'hermes-ask' }],
      ['windows/3-dark.png', { size: DESKTOP, scheme: 'dark', scene: 'cafe-pc' }],
      ['windows/4-memory.png', { size: DESKTOP, scheme: 'dark', scene: 'code', after: settings('memory') }]
    ];
    for (const [file, opts] of shots) {
      const src = await S(opts);
      await compose(browser, file, { width: 1400, height: 1000 }, winWindows(src, icon, { x: 60, y: 30, w: 1280, dark: opts.scheme === 'dark' }), css);
    }
    await browser.close();
    srv.close();
    return;
  }

  // hero: the computer with a coding chat, the phone with a trip plan.
  const heroDesk = await S({ size: DESKTOP, scene: 'code' });
  const heroPhone = await S({ size: PHONE, scene: 'trip' });
  await compose(browser, 'hero.png', { width: 1600, height: 900 },
    win(heroDesk, { x: 50, y: 90, w: 1070 }) + phone(heroPhone, { x: 1150, y: 110, w: 360 }));

  // sync: the same chat on the PC (dark, a big model) and the phone (light, offline).
  const syncDesk = await S({ size: DESKTOP, scheme: 'dark', scene: 'cafe-pc' });
  const syncPhone = await S({ size: PHONE, scene: 'cafe-phone' });
  await compose(browser, 'sync.png', { width: 1600, height: 900 },
    cap('💻 On your PC', 'Qwen 3.5 27B through Ollama', { x: 70, y: 34 }) +
    win(syncDesk, { x: 70, y: 100, w: 1080, dark: true }) +
    cap('📱 On your phone', 'Qwen 3 4B, offline on the GPU', { x: 1530, y: 34, align: 'right' }) +
    phone(syncPhone, { x: 1170, y: 100, w: 360 }));

  // phones: the computer's model on the phone, the chats list, code.
  const p1 = await S({ size: PHONE, scene: 'trip' });
  const p2 = await S({ size: PHONE, scene: 'trip', after: (page) => page.click('#toggleSidebarBtn') });
  const p3 = await S({ size: PHONE, scheme: 'dark', scene: 'code' });
  await compose(browser, 'phones.png', { width: 1600, height: 980 },
    phone(p1, { x: 150, y: 60, w: 400 }) + phone(p2, { x: 600, y: 60, w: 400 }) + phone(p3, { x: 1050, y: 60, w: 400 }));

  // hermes: asking for permission on the computer, the finished task on the phone.
  const hermesDesk = await S({ size: DESKTOP, scene: 'hermes-ask' });
  const hermesPhone = await S({ size: PHONE, scheme: 'dark', scene: 'hermes-done' });
  await compose(browser, 'hermes.png', { width: 1600, height: 900 },
    cap('💻 On your computer', 'Hermes asks before deleting anything', { x: 70, y: 34 }) +
    win(hermesDesk, { x: 70, y: 100, w: 1080 }) +
    cap('📱 On your phone', 'Same approvals, through your computer', { x: 1530, y: 34, align: 'right' }) +
    phone(hermesPhone, { x: 1170, y: 100, w: 360 }));

  // arabic: the app in Arabic, right to left. memory: Settings → Memory, dark.
  const arabic = await S({ size: DESKTOP, scene: 'arabic' });
  await compose(browser, 'arabic.png', { width: 1400, height: 950 }, win(arabic, { x: 60, y: 30, w: 1280 }));
  const memory = await S({ size: DESKTOP, scheme: 'dark', scene: 'code', after: (page) => page.evaluate(() => { openSettings('memory'); setTimeout(() => document.activeElement.blur(), 50); }) });
  await compose(browser, 'memory.png', { width: 1400, height: 950 }, win(memory, { x: 60, y: 30, w: 1280, dark: true }));

  await browser.close();
  srv.close();
})();
