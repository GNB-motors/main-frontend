import fs from 'node:fs';
const base = new Map(JSON.parse(fs.readFileSync('base_modules.json','utf8')));
const head = new Map(JSON.parse(fs.readFileSync('head_modules.json','utf8')));
const keys = new Set([...base.keys(), ...head.keys()]);
const rows=[];
for (const k of keys) { const b=base.get(k)||0,h=head.get(k)||0; if(h-b>1500) rows.push([h-b,b,h,k]); }
rows.sort((a,b)=>b[0]-a[0]);
for (const [d,b,h,k] of rows.slice(0,55)) console.log(String(d).padStart(6), String(b).padStart(6), String(h).padStart(6), k);
