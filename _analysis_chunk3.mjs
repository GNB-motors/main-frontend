import fs from 'node:fs';
import path from 'node:path';
const dir='dist/assets';
for (const f of fs.readdirSync(dir).filter(f=>f.endsWith('.js.map') && /^(getDisabled|safePolygon|tooltip|tabs|IntelligencePage|LiveTrackingPage|DailyDigestPage)/.test(f))) {
  const m=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
  const own = m.sourcesContent ? m.sourcesContent.reduce((a,b)=>a+(b?b.length:0),0) : 0;
  console.log('=== '+f+'  srcs='+m.sources.length+'  srcBytes='+own);
  m.sources.forEach(s=>console.log('   '+s.replace(/^.*\/node_modules\//,'nm/').replace(/^.*\/frontend\//,'')));
}
