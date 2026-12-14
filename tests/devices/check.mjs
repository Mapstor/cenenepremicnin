// Phone browser check: real Chrome on an Android emulator, real Safari on an iOS Simulator,
// both driven through Appium (.github/workflows/devices.yml). Usage: node check.mjs android|ios
// Env BASE_URL (default production). Writes out/results.json and out/*.png; exits 1 on a failure.
import { remote } from 'webdriverio';
import fs from 'node:fs';

const platform = process.argv[2];
const base = (process.env.BASE_URL || 'https://www.cenenepremicnin.com').replace(/\/$/, '');
const out = 'out';
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const capabilities = platform === 'ios'
  ? {
      platformName: 'iOS', browserName: 'Safari', 'appium:automationName': 'XCUITest',
      'appium:deviceName': process.env.IOS_DEVICE || 'iPhone 16', 'appium:platformVersion': process.env.IOS_VERSION,
      'appium:wdaLaunchTimeout': 300000, 'appium:newCommandTimeout': 300, 'appium:safariAllowPopups': false,
      'appium:safariIgnoreFraudWarning': true, 'appium:nativeWebTap': true,
    }
  : {
      platformName: 'Android', browserName: 'Chrome', 'appium:automationName': 'UiAutomator2',
      'appium:chromedriverAutodownload': true, 'appium:newCommandTimeout': 300,
      'goog:chromeOptions': { args: ['--disable-fre', '--no-first-run', '--no-default-browser-check'] },
    };
if (!capabilities['appium:platformVersion']) delete capabilities['appium:platformVersion'];
capabilities['wdio:enforceWebDriverClassic'] = true; // Appium speaks classic WebDriver only

const results = [];
async function check(name, fn) {
  try {
    const r = await fn();
    results.push({ name, ok: !!r.ok, ...r });
    console.log(r.ok ? 'PASS' : 'FAIL', name, JSON.stringify(r));
  } catch (e) {
    results.push({ name, ok: false, error: String(e).slice(0, 400) });
    console.log('FAIL', name, String(e).slice(0, 400));
  }
}

const b = await remote({ hostname: '127.0.0.1', port: 4723, path: '/', capabilities, connectionRetryTimeout: 900000, logLevel: 'warn' });
const shot = (name) => b.saveScreenshot(`${out}/${platform}-${name}.png`).catch(() => {});
const webContext = async () => {
  const ctx = await b.getContexts();
  const web = ctx.map((c) => (typeof c === 'string' ? c : c.id)).find((c) => c !== 'NATIVE_APP');
  if (web) await b.switchContext(web);
};

/** A real finger tap at CSS pixel (x, y) of the page viewport. */
async function tap(x, y) {
  if (platform === 'android') {
    // Chromedriver sends touch actions to the page as real touch events.
    await b.action('pointer', { parameters: { pointerType: 'touch' } }).move({ x: Math.round(x), y: Math.round(y), origin: 'viewport' }).down().pause(80).up().perform();
    return;
  }
  // iOS: put a 2 px marker (pointer-events: none) at the spot and let Appium tap it natively
  // (nativeWebTap), so the finger lands on whatever is under it. Appium works out the offset of
  // Safari's bars and safe areas, which a hand-made offset got wrong by about one row.
  await b.execute((px, py) => {
    let m = document.getElementById('cn-tap');
    if (!m) { m = document.createElement('div'); m.id = 'cn-tap'; document.body.append(m); }
    m.style.cssText = `position:fixed;left:${px - 1}px;top:${py - 1}px;width:2px;height:2px;pointer-events:none;z-index:2147483647`;
  }, x, y);
  await (await b.$('#cn-tap')).click();
}

async function load(path, wait = 3000) {
  await b.url(base + path);
  await b.waitUntil(() => b.execute(() => document.readyState === 'complete'), { timeout: 60000 });
  await sleep(wait);
}

try {
  await webContext();
  const vp = await b.execute(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, ua: navigator.userAgent }));
  results.push({ name: 'device', ok: true, ...vp });
  console.log('device', JSON.stringify(vp));

  // 1. Every page type: loads, has its h1, no sideways scroll.
  const pages = ['/', '/statistika/maribor', '/regije/podravska', '/prodaja/2026/1061464', '/statistika', '/lestvice', '/lestvice/najdrazje-nepremicnine', '/lestvice/novogradnje', '/o-podatkih'];
  for (const p of pages) {
    await check(`page ${p}`, async () => {
      await load(p);
      const r = await b.execute(() => ({
        h1: document.querySelector('h1')?.textContent ?? '',
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      await shot(`page${p.replace(/\//g, '_') || '_home'}`);
      return { ok: !!r.h1 && r.sideways <= 1, ...r };
    });
  }

  // 2. Map on the homepage: real size, dots drawn.
  await load('/?cn-debug=1', 9000);
  await b.execute(() => [...document.querySelectorAll('button')].find((x) => x.textContent === 'Zavrni')?.click());
  await check('map renders', async () => {
    // The dots arrive after the base map; give a slow emulator up to 30 s.
    await b.waitUntil(() => b.execute(() => !!window.__cnMap && window.__cnMap.queryRenderedFeatures({ layers: ['sales'] }).length > 100), { timeout: 30000 }).catch(() => {});
    const r = await b.execute(() => {
      const m = window.__cnMap;
      const c = document.querySelector('.maplibregl-canvas')?.getBoundingClientRect();
      return { map: !!m, canvasW: c ? Math.round(c.width) : 0, canvasH: c ? Math.round(c.height) : 0, dots: m ? m.queryRenderedFeatures({ layers: ['sales'] }).length : 0 };
    });
    await shot('map');
    return { ok: r.map && r.canvasH > 250 && r.dots > 100, ...r };
  });

  // 3. Tap a sale dot with a finger: the info sheet opens and fits on screen.
  await check('tap dot opens sheet', async () => {
    const pt = await b.execute(() => {
      const m = window.__cnMap;
      document.getElementById('zemljevid')?.scrollIntoView();
      m.jumpTo({ center: [14.5058, 46.0514], zoom: 14 });
      return true;
    });
    await sleep(2500);
    const p = await b.execute(() => {
      const m = window.__cnMap;
      const r = m.getCanvas().getBoundingClientRect();
      const f = m.queryRenderedFeatures({ layers: ['sales'] })
        .map((x) => m.project(x.geometry.coordinates))
        .find((q) => q.x > 60 && q.x < r.width - 60 && q.y > 60 && q.y < r.height * 0.5 && r.top + q.y > 40 && r.top + q.y < innerHeight - 40);
      return f ? { x: r.left + f.x, y: r.top + f.y } : null;
    });
    if (!pt || !p) return { ok: false, why: 'no dot in view' };
    await tap(p.x, p.y);
    await sleep(2500);
    const r = await b.execute(() => {
      const d = document.querySelector('[role=dialog][aria-label="Podrobnosti prodaje"]');
      const q = d?.getBoundingClientRect();
      return { open: !!d && !d.hidden, text: d?.innerText.slice(0, 120) ?? '', left: q?.left, right: q?.right, top: q?.top, bottom: q?.bottom, vw: innerWidth, vh: innerHeight };
    });
    await shot('sheet');
    const fits = r.open && r.left >= 0 && r.right <= r.vw + 1 && /€/.test(r.text);
    return { ok: fits, tapped: p, ...r };
  });

  // 4. Address search with the phone keyboard: suggestions, pick, street list.
  await check('address search', async () => {
    await b.execute(() => window.scrollTo(0, 0));
    const input = await b.$('input[type=search]');
    await input.click();
    await input.setValue('Prusnikova 52');
    await b.waitUntil(async () => (await b.execute(() => document.querySelectorAll('[role=option]').length)) > 0, { timeout: 15000 });
    const sugs = await b.execute(() => [...document.querySelectorAll('[role=option]')].map((o) => o.innerText.replace(/\n/g, ' | ')));
    await shot('suggestions');
    const opt = await b.execute(() => {
      const o = [...document.querySelectorAll('[role=option]')].find((x) => x.innerText.includes('Maribor'));
      const r = o?.getBoundingClientRect();
      return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
    });
    if (!opt) return { ok: false, sugs };
    await tap(opt.x, opt.y);
    await sleep(4000);
    const r = await b.execute(() => ({
      rows: document.querySelectorAll('#naslov tbody tr').length,
      h2: [...document.querySelectorAll('#naslov h2')].map((h) => h.textContent),
      rings: window.__cnMap.queryRenderedFeatures({ layers: ['addr-pts'] }).length,
    }));
    await shot('street');
    return { ok: r.rows > 0 && r.rings > 0 && r.h2.some((h) => h.includes('Maribor')), sugs, ...r };
  });
} finally {
  fs.writeFileSync(`${out}/results-${platform}.json`, JSON.stringify(results, null, 1));
  await b.deleteSession().catch(() => {});
}
const failed = results.filter((r) => !r.ok);
console.log(`${results.length - failed.length}/${results.length} passed on ${platform}`);
process.exit(failed.length ? 1 : 0);
