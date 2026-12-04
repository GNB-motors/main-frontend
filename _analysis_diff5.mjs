import fs from 'node:fs';
const base = new Map(JSON.parse(fs.readFileSync('base_modules.json','utf8')));
const head = new Map(JSON.parse(fs.readFileSync('head_modules.json','utf8')));
for (const k of [...base.keys(), ...head.keys()]) {
  if (/lottie|framer-motion|motion-dom|three|xlsx|leaflet|d3|recharts/i.test(k)) {
    const b=base.get(k)||0,h=head.get(k)||0;
    if (h!==b) console.log(String(h-b).padStart(8), String(b).padStart(8), String(h).padStart(8), k);
  }
}
