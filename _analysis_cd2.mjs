import fs from 'node:fs';
const read = (f) => {
  const m = new Map();
  const txt = fs.readFileSync(f,'utf8').replace(/\r/g,'');
  for (const line of txt.split('\n')) {
    const i = line.indexOf('\t'); if (i<0) continue;
    const sz = Number(line.slice(0,i)); const name = line.slice(i+1).trim();
    const key = name.replace(/-[A-Za-z0-9_-]{8}\.js$/,'');
    m.set(key, (m.get(key)||0) + sz);
  }
  return m;
};
const base = read('base_sizes.txt'), head = read('head_sizes.txt');
const news=[], grown=[];
let newT=0, growT=0, shrinkT=0;
for (const [k,v] of head) {
  const b = base.get(k)||0;
  if (!b) { newT+=v; news.push([v,k]); } else if (v>b) { growT+=v-b; grown.push([v-b,k,b,v]); }
}
for (const [k,v] of base) { const h=head.get(k)||0; shrinkT += (h<v? v-h : 0); }
console.log('NEW chunk bytes:', newT, 'in', news.length, 'chunks');
console.log('GROWN shared chunk bytes:', growT);
console.log('SHRUNK bytes:', shrinkT);
console.log('NET:', newT+growT-shrinkT);
news.sort((a,b)=>b[0]-a[0]);
console.log('--- top new chunks ---');
for (const [v,k] of news.slice(0,30)) console.log(String(v).padStart(7), k);
