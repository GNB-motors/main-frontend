import fs from 'node:fs';
const base=new Map(JSON.parse(fs.readFileSync('F:/gnb/frontend/fe-redesign/_analysis_base_modules.json','utf8')));
const head=new Map(JSON.parse(fs.readFileSync('F:/gnb/frontend/fe-redesign/_analysis_head_modules.json','utf8')));
for (const [k,v] of head) if (/lottie/i.test(k)) console.log('HEAD', v, k);
for (const [k,v] of base) if (/lottie/i.test(k)) console.log('BASE', v, k);
