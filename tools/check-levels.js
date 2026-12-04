// node tools/check-levels.js  -> confirms every level can be finished within its move limit
const SS = require('../src/core.js'), L = require('../levels/levels.json');
let bad = 0;
L.forEach((l, i) => { let best = null; for (let t = 0; t < 3 && !(best && best.length <= l.limit); t++) { const s = SS.solve(l, null, 600, 150, 3e6); if (s && (!best || s.length < best.length)) best = s; }
  const ok = best && best.length <= l.limit; if (!ok) bad++; console.log(`level ${i + 1}: ${best ? best.length : 'no'} moves found, limit ${l.limit} ${ok ? 'ok' : 'FAIL'}`); });
if (bad) { console.error(bad + ' level(s) failed'); process.exit(1); }
