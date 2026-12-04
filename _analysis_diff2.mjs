import fs from 'node:fs';
const base = new Map(JSON.parse(fs.readFileSync('base_modules.json','utf8')));
const head = new Map(JSON.parse(fs.readFileSync('head_modules.json','utf8')));
const keys = new Set([...base.keys(), ...head.keys()]);
let nb=0, nh=0, grew=0, shrank=0;
const shrunk=[];
for (const k of keys) {
  const b=base.get(k)||0, h=head.get(k)||0;
  if (h>b) grew+=h-b; else if (b>h) { shrank+=b-h; shrunk.push([b-h,k,b,h]); }
  if (k.startsWith('nm/@base-ui')) { nb+=b; nh+=h; }
}
console.log('grew', grew, 'shrank', shrank);
console.log('base-ui source bytes base', nb, 'head', nh, 'delta', nh-nb);
shrunk.sort((a,b)=>b[0]-a[0]);
console.log('--- top 15 SHRUNK modules ---');
for (const [d,k,b,h] of shrunk.slice(0,15)) console.log(String(d).padStart(7), String(b).padStart(7), String(h).padStart(7), k);
