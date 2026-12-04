import fs from 'node:fs';
import path from 'node:path';
const dir='dist/assets';
const f=fs.readdirSync(dir).find(x=>x.startsWith('LiveTrackingPage')&&x.endsWith('.js.map'));
const m=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
const rows=m.sources.map((s,i)=>[s.replace(/^.*\/frontend\//,'').replace(/^.*\/node_modules\//,'nm/'), (m.sourcesContent[i]||'').length]);
rows.sort((a,b)=>b[1]-a[1]);
console.log('sources',rows.length,'total src bytes',rows.reduce((a,b)=>a+b[1],0));
for(const [s,l] of rows.slice(0,30)) console.log(String(l).padStart(7), s);
