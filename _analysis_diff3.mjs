import fs from 'node:fs';
const base = new Map(JSON.parse(fs.readFileSync('base_modules.json','utf8')));
const head = new Map(JSON.parse(fs.readFileSync('head_modules.json','utf8')));
const keys = new Set([...base.keys(), ...head.keys()]);
const groups = new Map();
for (const k of keys) {
  const b=base.get(k)||0, h=head.get(k)||0;
  const d=h-b; if (d===0) continue;
  let g;
  if (k.startsWith('nm/zod')) g='zod';
  else if (k.startsWith('nm/@base-ui')) g='base-ui';
  else if (k.startsWith('nm/lucide')) g='lucide';
  else if (k.startsWith('nm/react')) g='react';
  else if (k.startsWith('nm/')) g='nm:'+k.split('/')[1];
  else g='src';
  groups.set(g, (groups.get(g)||0)+d);
}
console.log('--- net growth by package ---');
for (const [g,d] of [...groups.entries()].sort((a,b)=>b[1]-a[1])) console.log(String(d).padStart(8), g);
console.log('--- zod detail ---');
for (const k of [...keys].filter(k=>k.startsWith('nm/zod')).sort()) {
  const b=base.get(k)||0,h=head.get(k)||0; if(h!==b) console.log(String(h-b).padStart(8), b, h, k);
}
