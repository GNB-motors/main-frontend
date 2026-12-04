import fs from 'node:fs';
const read = (f) => { const m=new Map(); const txt=fs.readFileSync(f,'utf8').replace(/\r/g,'');
  for (const line of txt.split('\n')) { const i=line.indexOf('\t'); if(i<0) continue;
    const sz=Number(line.slice(0,i)); const name=line.slice(i+1).trim();
    const key=name.replace(/-[A-Za-z0-9_-]{8}\.js$/,''); m.set(key,(m.get(key)||0)+sz); } return m; };
const base=read('base_sizes.txt'), head=read('head_sizes.txt');
const g=[];
for (const [k,v] of head) { const b=base.get(k)||0; if (b && v>b) g.push([v-b,k,b,v]); }
g.sort((a,b)=>b[0]-a[0]);
console.log('--- grown shared chunks ---');
for (const [d,k,b,h] of g) console.log(String(d).padStart(7), String(b).padStart(7), '->', String(h).padStart(7), k);
