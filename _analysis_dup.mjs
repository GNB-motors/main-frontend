import fs from 'node:fs';
import path from 'node:path';
const dir='dist/assets';
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.js.map'));
const groups=new Map();
for (const f of files) {
  const key=f.replace(/-[A-Za-z0-9_-]{8}\.js\.map$/,'');
  const m=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
  const own=(m.sourcesContent||[]).reduce((a,b)=>a+(b?b.length:0),0);
  const srcs=m.sources.map(s=>s.replace(/^.*\/frontend\//,'').replace(/^.*\/node_modules\//,'nm/'));
  if(!groups.has(key)) groups.set(key,[]);
  groups.get(key).push({f,own,srcs});
}
for (const [k,v] of groups) {
  if (v.length<2) continue;
  // overlap of source sets
  const sets=v.map(x=>new Set(x.srcs));
  let shared=[];
  for (const s of sets[0]) if (sets[1].has(s)) shared.push(s);
  console.log('=== '+k+' ('+v.length+' chunks) overlap='+shared.length);
  v.forEach(x=>console.log('    '+x.f+' srcs='+x.srcs.length+' bytes='+x.own));
  if (shared.length) console.log('    shared: '+shared.slice(0,8).join(', '));
}
