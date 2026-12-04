import fs from 'node:fs';
import path from 'node:path';
const dir='dist/assets';
const where=new Map();
for (const f of fs.readdirSync(dir).filter(f=>f.endsWith('.js.map'))) {
  const m=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
  if(!m.sources) continue;
  m.sources.forEach((s,i)=>{
    const key=s.replace(/^.*\/frontend\/src\//,'src/').replace(/^.*\/node_modules\//,'nm/');
    if(!where.has(key)) where.set(key,[]);
    where.get(key).push({f,len:(m.sourcesContent[i]||'').length});
  });
}
const dups=[...where.entries()].filter(([k,v])=>v.length>1);
let waste=0;
for (const [k,v] of dups) { const extra=v.slice(1).reduce((a,b)=>a+b.len,0); waste+=extra; }
console.log('modules shipped in >1 chunk:', dups.length, 'approx extra source bytes:', waste);
dups.sort((a,b)=>b[1].slice(1).reduce((x,y)=>x+y.len,0)-a[1].slice(1).reduce((x,y)=>x+y.len,0));
for (const [k,v] of dups.slice(0,25)) console.log(v.length+'x', String(v.slice(1).reduce((a,b)=>a+b.len,0)).padStart(7), k);
