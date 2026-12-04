// Read-only GET of /api/owner-alerts with the saved login, to see the record shape.
const { chromium } = require('F:/gnb/graphprobe-scratch/node_modules/playwright');
const PROFILE = 'C:/Users/devay/AppData/Local/Temp/claude/f--gnb/3bd46ce3-3e92-477c-b8c2-545a56a9e21c/scratchpad/shots/profile';
(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, { headless: true,
    executablePath: 'C:/Users/devay/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe' });
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto('http://localhost:5173/login');
  const out = await page.evaluate(async (qs) => {
    const ls = { ...localStorage };
    const token = ls.authToken;
    if (!token) return 'NEED_LOGIN';
    const h = { Authorization: `Bearer ${token}` };
    const keys = Object.keys(ls).filter((k) => /org|branch/i.test(k));
    const res = {};
    for (const q of qs) {
      const r = await fetch('https://api.app.gnbedge.in/v1/api/owner-alerts?' + q, { headers: h });
      const j = await r.json();
      const d = j.data || {};
      res[q] = { status: r.status, keys: Object.keys(d), meta: d.meta, total: d.total, unack: d.unacknowledgedCount,
        rec0: d.records && d.records[0] ? Object.keys(d.records[0]) : null,
        sev: d.records ? d.records.map((x) => [x.type, x.severity]).slice(0, 8) : null };
    }
    return { keys, res };
  }, ['limit=5&acknowledged=false', 'limit=5&acknowledged=false&severity=critical']);
  console.log(JSON.stringify(out, null, 1));
  await ctx.close();
})();
