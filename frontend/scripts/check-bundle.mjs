// Fails the build if the JS bundle grows past its budgets:
//   1. the main entry chunk (what every visitor downloads first),
//   2. the largest single chunk (a lazy route can't balloon unnoticed),
//   3. all emitted JS together.
// The entry chunk is resolved from dist/index.html — not by filename —
// because Rollup may also emit small shared vendor chunks named index-*.js
// once routes are code-split.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Main-chunk budget history:
//   ab12b74 (pre-split, all routes eager)          = 4,417,756 B
//   Phase 3 route splitting                        = 1,608,035 B
//   Phase 4 dependency purge + async Sentry/lottie = 580,376 B ← current basis
const BUDGET = 600_000; // bytes; ~3% headroom — the plan target

// Basis 2026-11-14: largest chunk three.module (Vehicle360 3D) = 734,293 B;
// all JS ~7.95 MB over 578 files; 8.2 MB budget provides ~3% headroom for
// fresh CI dependency resolution without a committed lockfile.
// Basis 2026-11-29: Trip Operations (Trip details tabs, E-way Bills, Vehicle
// Downtime, Costs, Setup) added ~208 KB of lazy route code: all JS 8,260,964 B
// over 617 files (origin/main was 8,053,147 B). 8.5 MB keeps ~3% headroom;
// the main-chunk budget above is unchanged (394,410 B).
const LARGEST_CHUNK_BUDGET = 800_000;
// Basis 2026-12-02: a clean build of main with the same dependencies is
// 8,497,129 B. Feature coverage table, fair Driving DNA, breakdown evidence
// and metric reports add 30,172 B (8,527,301 B total). Leave ~1.4% room for
// dependency-resolution variance; entry and largest-chunk limits stay fixed.
// Basis 2026-12-16 (raised on the owner's call): main after #259 (papers, GST),
// #297 (fuel hotspot page) and #298 (operational charts, Signa model) is
// 8,765,895 B on a fresh `npm install` (as CI and Vercel build: no lockfile).
// Of today's growth ~152 KB is code; fresh resolution (recharts 3.11 and
// others) adds ~140 KB over an older local install. 8.95 MB leaves ~2.1% room;
// entry and largest-chunk limits stay fixed.
// Basis 2027-01-02 (raised on the owner's call): main on a fresh install is
// ~8,898,500 B, 51 KB under the old 8.95 MB. The Reports hub's Hinglish, Hindi
// and Bengali words add 173,741 B in one lazy shared chunk (the rest of that
// rework is 1,893 B smaller): 9,070,384 B on CI. 9.2 MB leaves ~1.4% room;
// entry (404 KB) and largest-chunk limits stay fixed.
const TOTAL_JS_BUDGET = 9_200_000;

const DIST = join(process.cwd(), 'dist');
const ASSETS = join(DIST, 'assets');
const html = readFileSync(join(DIST, 'index.html'), 'utf8');
const match = html.match(/src="\/assets\/(index-[^"]+\.js)"/);
if (!match) {
    console.error('could not find the module script in dist/index.html');
    process.exit(1);
}

const chunks = readdirSync(ASSETS)
    .filter((f) => f.endsWith('.js'))
    .map((f) => ({ file: f, size: statSync(join(ASSETS, f)).size }))
    .sort((a, b) => b.size - a.size);
const total = chunks.reduce((sum, c) => sum + c.size, 0);
const main = chunks.find((c) => c.file === match[1]);
const largest = chunks[0];

const failures = [];
if (main.size > BUDGET) failures.push(`main chunk ${main.file} is ${main.size} B, over budget ${BUDGET} B`);
if (largest.size > LARGEST_CHUNK_BUDGET) {
    failures.push(`largest chunk ${largest.file} is ${largest.size} B, over budget ${LARGEST_CHUNK_BUDGET} B`);
}
if (total > TOTAL_JS_BUDGET) failures.push(`all JS is ${total} B, over budget ${TOTAL_JS_BUDGET} B`);

if (failures.length) {
    failures.forEach((f) => console.error(f));
    console.error(`largest chunks: ${chunks.slice(0, 5).map((c) => `${c.file} ${c.size} B`).join(', ')}`);
    process.exit(1);
}
console.log(`bundle ok: ${main.file} ${main.size} B <= ${BUDGET} B`);
console.log(`largest chunk ok: ${largest.file} ${largest.size} B <= ${LARGEST_CHUNK_BUDGET} B`);
console.log(`all JS ok: ${total} B in ${chunks.length} files <= ${TOTAL_JS_BUDGET} B`);
