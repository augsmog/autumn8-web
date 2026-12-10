// Site checks. Run against a local `next start` or a deployed URL:
//   BASE_URL=https://example.vercel.app node tests/site.test.mjs
// Uses the Playwright that is installed on the machine and axe-core from devDependencies.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const BASE = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const EXTRA_HEADERS = process.env.BYPASS ? { 'x-vercel-protection-bypass': process.env.BYPASS } : {};
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) failed++; };

async function status(path) {
  const r = await fetch(BASE + path, { redirect: 'manual', headers: EXTRA_HEADERS });
  return { code: r.status, location: r.headers.get('location'), text: await r.text() };
}

// 1. Routes
const home = await status('/');
ok(home.code === 200, `/ returns 200 (got ${home.code})`);
ok(home.text.includes('<title>Autumn8 Studios</title>'), '/ has the studio title');
ok(!/Curious City|Sector Zero/i.test(home.text), '/ does not mention Curious City or Sector Zero');
for (const p of ['/pricing', '/features', '/how-it-works', '/industries', '/audit', '/get-started', '/onboarding']) {
  const r = await status(p);
  ok(r.code === 301 && /\/$/.test(r.location || ''), `${p} is 301 to / (got ${r.code} ${r.location})`);
}
for (const p of ['/track/abc123', '/job-complete/abc123', '/crew', '/crew/today', '/welcome']) {
  const r = await status(p);
  ok(r.code === 410 && r.text.includes('This service has ended'), `${p} is 410 with the ended page (got ${r.code})`);
}
for (const p of ['/api/checkout', '/api/crew/auth', '/api/onboarding/message']) {
  const r = await status(p);
  ok(r.code === 410, `${p} is 410 (got ${r.code})`);
}
const sw = await status('/sw.js');
ok(sw.code === 200 && sw.text.includes('unregister') && sw.text.includes('caches.delete'), '/sw.js is the cleanup worker');
const man = await status('/manifest.json');
ok(man.code === 200 && JSON.parse(man.text).name === 'Autumn8 Studios', 'manifest is the studio one');
const sm = await status('/sitemap.xml');
ok(sm.code === 200 && (sm.text.match(/<loc>/g) || []).length === 1, 'sitemap lists only the home page');
for (const p of ['/icon.svg', '/favicon.png', '/apple-touch-icon.png', '/og.png', '/img/snapscore.jpg']) {
  ok((await status(p)).code === 200, `${p} exists`);
}

// 2. Page behaviour at three widths
const browser = await chromium.launch();
for (const [w, h] of [[1280, 800], [720, 900], [390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, extraHTTPHeaders: EXTRA_HEADERS });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(sideways <= 0, `${w}px: no sideways scroll (${sideways}px over)`);
  ok(errors.length === 0, `${w}px: no console errors ${errors.length ? JSON.stringify(errors) : ''}`);
  ok((await page.getByText('Workbench', { exact: false }).filter({ visible: true }).count()) === 0, `${w}px: no visible "Workbench" heading`);
  ok(await page.locator('a.wb-art[href="https://snapscore.autumn8.me"]').isVisible(), `${w}px: SnapScore piece links to snapscore.autumn8.me`);
  ok(await page.locator('[data-id="unearth"]').isVisible(), `${w}px: Unearth piece is shown`);

  const piece = page.locator('[data-id="snapscore"]');
  const grip = piece.locator('.wb-grip');
  const before = await piece.boundingBox();
  const g = await grip.boundingBox();
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  await page.mouse.move(g.x + g.width / 2 + 40, g.y + g.height / 2 + 30, { steps: 6 });
  await page.mouse.up();
  const after = await piece.boundingBox();
  ok(Math.abs(after.x - before.x) > 10 || Math.abs(after.y - before.y) > 10, `${w}px: dragging the grip moves the piece`);
  ok(await page.locator('#reset, #wb-help-line').count() === 0, `${w}px: no help bar or reset button`);
  ok(!(await page.textContent('body')).includes('Explore a piece'), `${w}px: no help text`);
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('table'), '::before').content) === 'none', `${w}px: no ruler above the table`);
  await grip.focus();
  await page.keyboard.press('ArrowRight');
  const nudged = await piece.boundingBox();
  ok(nudged.x > after.x, `${w}px: arrow key nudges the piece`);

  await page.addScriptTag({ content: AXE });
  const axe = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id));
  ok(axe.length === 0, `${w}px: axe finds no serious or critical issues ${axe.length ? JSON.stringify(axe) : ''}`);
  await ctx.close();
}

// 3. Old offline copy gets cleared: a cache left by the old app plus a worker registration
//    are both gone after the new /sw.js activates.
{
  const ctx = await browser.newContext({ extraHTTPHeaders: EXTRA_HEADERS });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const result = await page.evaluate(async () => {
    const c = await caches.open('autumn8-v1');
    await c.put('/', new Response('old field app'));
    await navigator.serviceWorker.register('/sw.js');
    for (let i = 0; i < 50; i++) {
      await new Promise((r) => setTimeout(r, 100));
      const regs = await navigator.serviceWorker.getRegistrations();
      const keys = await caches.keys();
      if (regs.length === 0 && keys.length === 0) return { regs: 0, keys: 0 };
    }
    return { regs: (await navigator.serviceWorker.getRegistrations()).length, keys: (await caches.keys()).length };
  });
  ok(result.regs === 0 && result.keys === 0, `cleanup worker removes old caches and unregisters (${JSON.stringify(result)})`);
  await ctx.close();
}
await browser.close();

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
