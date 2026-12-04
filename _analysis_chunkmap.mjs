import fs from 'node:fs';
import path from 'node:path';
const dir='dist/assets';
for (const f of fs.readdirSync(dir).filter(f=>f.endsWith('.js.map'))) {
  const m=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
  if(!m.sources) continue;
  const srcs=m.sources.filter(s=>s.includes('/src/'));
  if (srcs.length>3) {
    console.log('=== '+f+' ('+m.sources.length+' srcs)');
    srcs.slice(0,12).forEach(s=>console.log('   '+s.replace(/^.*\/frontend\//,'')));
  }
}
