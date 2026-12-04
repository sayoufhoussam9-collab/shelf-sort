// Level generator: node gen.js <from> <to> <out.json>
// Builds random shelf layouts per difficulty spec, keeps only ones the beam solver can finish,
// measures how often a casual "random-but-greedy" player jams, and picks the candidate closest to the target.
const SS = require('../src/core.js');
const fs = require('fs');
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const POOL = 14;
// [shelves, emptyFrontSlots, avgLayers, maxLayers, lockNeed, mystery, targetJamFree(0..1), slack]
const SPEC = {
  3: [4,3,.5,1,0,0,.8,.9],
  4: [4,3,.75,1,0,0,.7,.8],
  5: [5,3,.6,1,0,0,.6,.7],
  6: [5,3,.8,2,0,0,.55,.7],
  7: [5,3,1,2,0,0,.45,.6],
  8: [6,3,.8,2,0,0,.4,.6],
  9: [6,2,.8,2,0,0,.3,.6],
  10: [6,3,.8,2,3,0,.4,.6],
  11: [6,3,1,2,0,0,.3,.5],
  12: [7,3,.9,2,0,0,.25,.5],
  13: [5,3,.6,1,0,0,.7,.7],
  14: [7,3,1.1,2,0,0,.2,.5],
  15: [7,3,1.1,2,4,0,.2,.5],
  16: [7,2,1.2,3,0,0,.12,.5],
  17: [8,3,1.1,3,0,0,.15,.45],
  18: [6,3,.7,2,0,0,.55,.6],
  19: [8,3,1.3,3,0,0,.12,.45],
  20: [7,3,1,2,0,1,.3,.55],
  21: [8,3,1.3,3,0,1,.12,.45],
  22: [8,2,1.3,3,0,0,.08,.45],
  23: [8,3,1.4,3,5,0,.1,.4],
  24: [6,3,.8,2,0,0,.5,.6],
  25: [8,3,1.5,3,0,0,.08,.4],
  26: [8,3,1.5,3,0,1,.08,.4],
  27: [9,2,1.5,3,0,0,.05,.4],
  28: [9,3,1.6,3,4,0,.06,.4],
  29: [7,3,1,2,0,0,.4,.5],
  30: [9,3,1.7,3,0,0,.05,.35],
  31: [9,3,1.7,3,0,1,.05,.35],
  32: [9,2,1.8,4,0,0,.03,.35],
  33: [10,3,1.8,4,6,0,.04,.35],
  34: [7,3,1.1,2,0,0,.35,.5],
  35: [10,3,1.9,4,0,0,.03,.3],
  36: [10,2,1.9,4,0,1,.03,.3],
  37: [9,2,2,4,5,0,.02,.3],
  38: [10,3,2,4,0,0,.02,.3],
  39: [8,3,1.3,3,0,0,.3,.45],
  40: [10,2,2.1,4,7,1,.02,.3]
};
function makeLevel(i, r) {
  const [n, E, avgL, maxL, lockNeed, mys] = SPEC[i];
  // layers per shelf
  let lay = [];
  for (let s = 0; s < n; s++) { let x = Math.floor(avgL) + (r() < avgL - Math.floor(avgL) ? 1 : 0); x += r() < 0.3 ? (r() < 0.5 ? -1 : 1) : 0; lay.push(Math.max(0, Math.min(maxL, x))); }
  const lockShelf = lockNeed ? Math.floor(r() * n) : -1;
  if (lockShelf >= 0) lay[lockShelf] = Math.max(1, lay[lockShelf]);
  // back slots, each layer gets 1..3 items (mostly 2-3)
  let back = [];
  for (let s = 0; s < n; s++) for (let l = 0; l < lay[s]; l++) { const c = r() < 0.55 ? 3 : (r() < 0.8 ? 2 : 1); back.push({ s, l, c }); }
  // front: E empties, never on locked shelf
  let frontCnt = new Array(n).fill(3), e = E, guard = 0;
  while (e > 0 && guard++ < 200) { const s = Math.floor(r() * n); if (s === lockShelf || frontCnt[s] === 0) continue; if (frontCnt[s] === 1 && lay[s] > 0) continue; frontCnt[s]--; e--; }
  // shelves with 0 front but layers would auto-advance: forbid
  for (let s = 0; s < n; s++) if (frontCnt[s] === 0 && lay[s] > 0) return null;
  let total = frontCnt.reduce((a, b) => a + b, 0) + back.reduce((a, b) => a + b.c, 0);
  // round total to multiple of 3 by trimming back layers
  let k = 0; while (total % 3 && k < 100) { const b = back[Math.floor(r() * back.length)]; if (b && b.c > 1) { b.c--; total--; } k++; }
  if (total % 3) return null;
  const groups = total / 3; let T = Math.min(POOL, groups);
  // types: T types, extra groups reuse types (6 of one)
  let items = []; for (let g = 0; g < groups; g++) { const t = g < T ? g : Math.floor(r() * T); items.push(t, t, t); }
  for (let q = items.length - 1; q > 0; q--) { const j = Math.floor(r() * (q + 1)); [items[q], items[j]] = [items[j], items[q]]; }
  const shelves = [];
  for (let s = 0; s < n; s++) {
    const f = [-1, -1, -1]; const slots = [0, 1, 2].sort(() => r() - 0.5).slice(0, frontCnt[s]);
    for (const q of slots) f[q] = items.pop();
    const L = [];
    for (const b of back.filter(b => b.s === s)) { const a = [-1, -1, -1]; const sl = [0, 1, 2].sort(() => r() - 0.5).slice(0, b.c); for (const q of sl) a[q] = items.pop(); L.push(a); }
    const sh = { f, L }; if (s === lockShelf) sh.lock = lockNeed;
    shelves.push(sh);
  }
  // no ready-made triples anywhere
  for (const sh of shelves) for (const row of [sh.f, ...sh.L]) if (row[0] >= 0 && row[0] === row[1] && row[1] === row[2]) return null;
  // no shelf front with two identical (keeps opening moves non-obvious) — allow some
  // pick which art items map to the types
  const avail = Array.from({ length: Math.min(POOL, T + 2 + Math.floor(i / 6)) }, (_, q) => q).sort(() => r() - 0.5);
  const art = avail.slice(0, T);
  return { shelves, art, mys: mys ? 1 : 0 };
}
const LIST = process.argv[2].split(",").map(Number), out = process.argv[3];
const res = [];
for (const i of LIST) {
  const sp = SPEC[i]; const target = sp[6], slack = sp[7];
  let best = null, bestD = 9, tries = 0; const r = rng(i * 7919 + 17 + (+process.env.SEED || 0));
  const t0 = Date.now();
  while (tries < 400 && (Date.now() - t0) < 45000) {
    const lv = makeLevel(i, r); if (!lv) continue; tries++;
    const sol = SS.solve(lv, null, 120, 150, 6e5); if (!sol) continue;
    const rate = SS.playouts(lv, 80, Math.ceil(sol.length * 2), r);
    const d = Math.abs(rate - target);
    if (d < bestD) { bestD = d; best = { lv, rate, par: sol.length }; }
    if (d < 0.04 && tries > 8) break;
  }
  if (!best) { console.error('FAIL', i); continue; }
  // tighten par with a wider beam, take the best of a few runs
  let par = best.par, sol = null;
  for (let q = 0; q < 2; q++) { const s2 = SS.solve(best.lv, null, 700, 150, 2.5e6); if (s2 && s2.length <= par) { par = s2.length; sol = s2; } }
  const lv = best.lv; lv.par = par; lv.limit = par + Math.max(2, Math.ceil(par * slack)); lv.sol = sol; lv.id = i;
  lv.rate = +best.rate.toFixed(2);
  console.log(`L${i} n${lv.shelves.length} items${lv.shelves.reduce((a, s) => a + [s.f, ...s.L].flat().filter(x => x >= 0).length, 0)} par${par} limit${lv.limit} jamfree${lv.rate} (target ${target}) tries${tries} ${(Date.now() - t0) / 1000}s`);
  res.push(lv);
  fs.writeFileSync(out, JSON.stringify(res));
}
fs.writeFileSync(out, JSON.stringify(res));
