import fs from 'node:fs';
const base = new Map(JSON.parse(fs.readFileSync('base_modules.json','utf8')));
const head = new Map(JSON.parse(fs.readFileSync('head_modules.json','utf8')));
const keys = new Set([...base.keys(), ...head.keys()]);
const rows = [];
for (const k of keys) {
  const b = base.get(k)||0, h = head.get(k)||0;
  if (h - b > 0) rows.push([h-b, b, h, k]);
}
rows.sort((a,b)=>b[0]-a[0]);
let total=0; for (const r of rows) total+=r[0];
console.log('TOTAL GROWTH', total);
console.log('--- top 40 growing modules ---');
for (const [d,b,h,k] of rows.slice(0,40)) console.log(String(d).padStart(7), String(b).padStart(7), String(h).padStart(7), k);
