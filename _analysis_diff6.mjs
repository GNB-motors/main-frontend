import fs from 'node:fs';
const base = new Map(JSON.parse(fs.readFileSync('base_modules.json','utf8')));
const head = new Map(JSON.parse(fs.readFileSync('head_modules.json','utf8')));
const keys = new Set([...base.keys(), ...head.keys()]);
const g = new Map();
for (const k of keys) {
  const b=base.get(k)||0,h=head.get(k)||0; const d=h-b; if(!d) continue;
  let key;
  if (k.startsWith('nm/')) key='nm:'+k.split('/').slice(1,3).join('/');
  else { const p=k.replace(/^src\/src\//,'').split('/'); key = p.slice(0,2).join('/'); }
  g.set(key,(g.get(key)||0)+d);
}
let t=0; for(const v of g.values()) t+=v;
console.log('NET SOURCE DELTA', t);
for (const [k,v] of [...g.entries()].sort((a,b)=>b[1]-a[1]).slice(0,30)) console.log(String(v).padStart(8), k);
