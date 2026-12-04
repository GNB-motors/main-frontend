import fs from 'node:fs';
import path from 'node:path';
const dir='dist/assets';
for (const f of fs.readdirSync(dir).filter(f=>f.endsWith('.js.map') && /^(IntelligencePage|RunsTab|IssuesTab|InstancesTab|PlacesTab|ReportCardsTab|MileageDefTab)/.test(f))) {
  const m=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
  const own=(m.sourcesContent||[]).reduce((a,b)=>a+(b?b.length:0),0);
  const nm=m.sources.filter(s=>s.includes('node_modules')).length;
  console.log(f.replace('.js.map',''), 'srcs='+m.sources.length, 'nm='+nm, 'srcBytes='+own);
}
