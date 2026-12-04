import fs from 'node:fs';
import path from 'node:path';
const dir = 'dist/assets';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js.map'));
const totals = new Map();
for (const f of files) {
  const map = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  if (!map.sources || !map.sourcesContent) continue;
  map.sources.forEach((s, i) => {
    const c = map.sourcesContent[i];
    if (!c) return;
    const key = s.replace(/^.*\/node_modules\//, 'nm/').replace(/^\.\.\/\.\.\//, 'src/').replace(/^webpack:\/\/\//, '');
    totals.set(key, (totals.get(key) || 0) + c.length);
  });
}
fs.writeFileSync('module_totals.json', JSON.stringify([...totals.entries()].sort((a,b)=>b[1]-a[1])));
console.log('modules', totals.size);
