import fs from 'node:fs';
import path from 'node:path';
const dir='dist/assets';
for (const f of ['getDisabledMountTransitionStyles-C3Xg1VLt.js.map','safePolygon-Cwz0DGrv.js.map','tooltip-BuZ5LWaP.js.map','tabs-VBlcoqU5.js.map']) {
  const p=path.join(dir,f);
  if(!fs.existsSync(p)) { console.log('MISSING '+f); continue; }
  const m=JSON.parse(fs.readFileSync(p,'utf8'));
  console.log('=== '+f+' ('+m.sources.length+' srcs)');
  m.sources.forEach(s=>console.log('   '+s.replace(/^.*\/node_modules\//,'nm/').replace(/^.*\/frontend\//,'')));
}
