// Live tracking overlay check: prints the box of every `.ov` overlay stack
// (the union of everything drawn inside it) and FAILS (exit 1) if any two
// stacks intersect. Also reports fleet-rail clipping and horizontal scroll.
// Read-only: it only clicks a fleet card (opens the panel) and the legend toggle.
// Usage: node overlay-check.cjs [outDir]
const { chromium } = require('F:/gnb/graphprobe-scratch/node_modules/playwright');
const path = require('path');
const fs = require('fs');

const BASE = 'http://localhost:5173';
const PROFILE = 'C:/Users/devay/AppData/Local/Temp/claude/f--gnb/3bd46ce3-3e92-477c-b8c2-545a56a9e21c/scratchpad/shots/profile';
const OUT = process.argv[2] || path.join(__dirname, 'overlay-check');
const SIZES = [
  [1440, 900],
  [1280, 720],
  [1200, 800],
  [390, 844],
];

async function measure(page) {
  return page.evaluate(() => {
    const visible = (el) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const roots = [...document.querySelectorAll('.ov')].filter(
      (el) => visible(el) && !el.parentElement.closest('.ov'),
    );
    const boxes = roots.map((el) => {
      // The stack's items: the stack itself (unless it is a click-through
      // wrapper), its children, and the items of its rows. Their union is
      // what is drawn; scrolled-away content inside an item does not count.
      const pe = (n) => getComputedStyle(n).pointerEvents === 'none';
      const items = [];
      const walk = (n) => {
        for (const c of n.children) {
          if (!visible(c)) continue;
          if (pe(c)) walk(c);
          else items.push(c);
        }
      };
      if (!pe(el)) items.push(el);
      else walk(el);
      const parts = items;
      let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
      for (const n of parts) {
        const rc = n.getBoundingClientRect();
        l = Math.min(l, rc.left); t = Math.min(t, rc.top);
        r = Math.max(r, rc.right); b = Math.max(b, rc.bottom);
      }
      return { cls: el.className, l: Math.round(l), t: Math.round(t), r: Math.round(r), b: Math.round(b) };
    }).filter((x) => Number.isFinite(x.l));
    const hits = [];
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], c = boxes[j];
        if (a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b) hits.push(`${a.cls}  X  ${c.cls}`);
      }
    // The rail and its cards must sit inside the viewport.
    const rail = document.querySelector('.rail');
    const rr = rail ? rail.getBoundingClientRect() : null;
    const vw = document.documentElement.clientWidth;
    const clipped = [];
    if (rail) {
      for (const n of rail.querySelectorAll('*')) {
        if (!visible(n)) continue;
        if (n.closest('.railview--detail:not(.open)')) continue;
        const rc = n.getBoundingClientRect();
        if (rc.right > Math.min(rr.right, vw) + 1 && rc.width < 2000) {
          clipped.push(`${n.tagName}.${String(n.className).slice(0, 40)} "${(n.textContent || '').trim().slice(0, 30)}" right=${Math.round(rc.right)}`);
        }
      }
    }
    return {
      boxes,
      hits,
      rail: rr ? { l: Math.round(rr.left), r: Math.round(rr.right) } : null,
      vw,
      hScroll: document.documentElement.scrollWidth > vw,
      clipped: clipped.slice(0, 10),
    };
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    headless: true,
    executablePath: 'C:/Users/devay/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe',
    viewport: { width: 1440, height: 900 },
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto(BASE + '/login');
  if (!(await page.evaluate(() => !!localStorage.getItem('authToken')))) {
    console.log('NEED_LOGIN');
    await ctx.close();
    process.exit(2);
  }
  let failed = false;
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(BASE + '/live-tracking', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(3000);
    const states = [['fleet', null]];
    for (const [label] of states) {
      const m = await measure(page);
      await page.screenshot({ path: path.join(OUT, `lt-${w}x${h}-${label}.png`) });
      console.log(`\n== ${w}x${h} ${label}  vw=${m.vw} rail=${JSON.stringify(m.rail)} hScroll=${m.hScroll}`);
      for (const b of m.boxes) console.log(`  ${b.cls.padEnd(14)} [${b.l},${b.t}]-[${b.r},${b.b}]`);
      if (m.hits.length) { failed = true; console.log('  OVERLAP:', m.hits.join(' | ')); }
      if (m.clipped.length) { failed = true; console.log('  RAIL CLIPPED:', m.clipped.join(' | ')); }
      if (m.hScroll) { failed = true; console.log('  HORIZONTAL SCROLL'); }
    }
    // Open the legend if it is collapsed, and measure again.
    const opener = page.locator('section[aria-label="Map filters"] button[aria-expanded="false"]');
    if (await opener.count()) {
      await opener.first().click();
      await page.waitForTimeout(500);
      const m = await measure(page);
      await page.screenshot({ path: path.join(OUT, `lt-${w}x${h}-legend-open.png`) });
      console.log(`== ${w}x${h} legend-open`);
      for (const b of m.boxes) console.log(`  ${b.cls.padEnd(14)} [${b.l},${b.t}]-[${b.r},${b.b}]`);
      if (m.hits.length) { failed = true; console.log('  OVERLAP:', m.hits.join(' | ')); }
      // Put it back so the saved preference does not change the next run.
      await page.locator('section[aria-label="Map filters"] button[aria-label="Collapse filters"]').click().catch(() => {});
      await page.evaluate(() => { try { localStorage.removeItem('track.legend.open'); } catch { /* ignore */ } });
    }
    // Open a truck's panel and measure again.
    // A moving truck, so the panel is checked against a live, moving header.
    let card = page.locator('.rail .vcard').filter({ hasText: /moving/i }).first();
    if (!(await card.count())) card = page.locator('.rail .vcard').first();
    if (await card.count()) {
      await card.click().catch(() => {});
      await page.waitForTimeout(3500);
      const m = await measure(page);
      await page.screenshot({ path: path.join(OUT, `lt-${w}x${h}-panel.png`) });
      console.log(`== ${w}x${h} panel`);
      for (const b of m.boxes) console.log(`  ${b.cls.padEnd(14)} [${b.l},${b.t}]-[${b.r},${b.b}]`);
      if (m.hits.length) { failed = true; console.log('  OVERLAP:', m.hits.join(' | ')); }
      if (m.clipped.length) { failed = true; console.log('  RAIL CLIPPED:', m.clipped.join(' | ')); }
      if (m.hScroll) { failed = true; console.log('  HORIZONTAL SCROLL'); }
      await page.evaluate(() => { const b = document.querySelector('.dbody'); if (b) b.scrollTop = b.scrollHeight; });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(OUT, `lt-${w}x${h}-panel-bottom.png`) });
    } else console.log('  NO_CARD');
  }
  await ctx.close();
  console.log(failed ? '\nFAIL' : '\nPASS');
  process.exit(failed ? 1 : 0);
})();
