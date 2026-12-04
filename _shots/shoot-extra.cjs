// Extra pages for round 3 (owner alerts + live tracking panel). Read-only browsing.
const { chromium } = require('F:/gnb/graphprobe-scratch/node_modules/playwright');
const path = require('path');
const fs = require('fs');
const PROFILE = 'C:/Users/devay/AppData/Local/Temp/claude/f--gnb/3bd46ce3-3e92-477c-b8c2-545a56a9e21c/scratchpad/shots/profile';
const OUT = process.argv[2];
const PAGES = (process.argv[3] || 'owner').split(',');
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const ctx = await chromium.launchPersistentContext(PROFILE, { headless: true,
    executablePath: 'C:/Users/devay/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe',
    viewport: { width: 1440, height: 900 } });
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto('http://localhost:5173/login');
  if (!(await page.evaluate(() => !!localStorage.getItem('authToken')))) { console.log('NEED_LOGIN'); process.exit(2); }
  const go = async (route) => {
    await page.goto('http://localhost:5173' + route, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(3000);
  };
  if (PAGES.includes('owner')) {
    await go('/owner-alerts');
    await page.screenshot({ path: path.join(OUT, '12-owner-alerts.png') });
    await page.screenshot({ path: path.join(OUT, '12-owner-alerts-full.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await go('/owner-alerts');
    await page.screenshot({ path: path.join(OUT, '12-owner-alerts-phone.png') });
    await page.setViewportSize({ width: 1440, height: 900 });
    console.log('SHOT owner');
  }
  if (PAGES.includes('panel')) {
    await go('/live-tracking');
    for (const [label, re] of [['moving', /moving/i], ['offline', /offline/i]]) {
      const card = page.locator('.rail .vcard').filter({ hasText: re }).first();
      if (!(await card.count())) continue;
      await card.click();
      await page.waitForTimeout(4000);
      await page.screenshot({ path: path.join(OUT, `02-panel-${label}.png`) });
      await page.evaluate(() => { const b = document.querySelector('.dbody'); if (b) b.scrollTop = b.scrollHeight; });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, `02-panel-${label}-bottom.png`) });
      await page.locator('.backbtn').click().catch(() => {});
      await page.waitForTimeout(800);
    }
    console.log('SHOT panel');
  }
  await ctx.close();
})();
