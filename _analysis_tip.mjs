import fs from 'node:fs';
const head=new Map(JSON.parse(fs.readFileSync('F:/gnb/frontend/fe-redesign/_analysis_head_modules.json','utf8')));
const base=new Map(JSON.parse(fs.readFileSync('F:/gnb/frontend/fe-redesign/_analysis_base_modules.json','utf8')));
let t=0;
for (const [k,v] of head) {
  const isTooltip = /@base-ui\/react\/esm\/tooltip/.test(k);
  const isFloatNew = /floating-ui-react/.test(k) && !base.has(k);
  if (isTooltip || isFloatNew) { t+=v; console.log(String(v).padStart(7), k); }
}
console.log('TOTAL new base-ui tooltip-ish source bytes:', t);
