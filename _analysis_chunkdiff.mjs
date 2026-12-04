import fs from 'node:fs';
const base = new Map(), head = new Map();
for (const [file,map] of [['base_sizes.txt',base],['head_sizes.txt',head]]) {
  for (const line of fs.readFileSync(file,'utf8').split('\n')) {
    const [sz,name]=line.split('\t'); if(!name) continue;
    const key=name.replace(/-[A-Za-z0-9_-]{8}\.js$/,'');
    map.set(key,(map.get(key)||0)+Number(sz));
  }
}
let newBytes=0, growBytes=0, shrinkBytes=0;
const newOnes=[], grown=[];
for (const [k,v] of head) {
  const b=base.get(k)||0;
  if (!b) { newBytes+=v; newOnes.push([v,k]); }
  else if (v>b) { growBytes+=v-b; grown.push([v-b,k,b,v]); }
}
for (const [k,v] of base) { const h=head.get(k)||0; if (!h) shrinkBytes+=v; else if (h<v) shrinkBytes+=v-h; }
console.log('NEW chunks total', newBytes, 'in', newOnes.length);
console.log('GROWTH in shared chunks', growBytes);
console.log('SHRINK', shrinkBytes);
newOnes.sort((a,b)=>b[0]-a[0]);
console.log('--- new chunks ---');
for(const [v,k] of newOnes.slice(0,45)) console.log(String(v).padStart(7), k);
