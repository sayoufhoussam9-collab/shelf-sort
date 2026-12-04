// Shelf Sort core rules + solver. Shared by the game (inlined) and the Node level generator.
// Level: {shelves:[{f:[t,t,t], L:[[t,t,t],...], lock?:clearsNeeded}], ...}  t = type index, -1 = empty slot
// Rules: drag a front item to an empty front slot on another shelf. Three of one type in a shelf's
// front row clear. When a front row is completely empty, the next back layer slides forward.
// A locked shelf can't be touched until the player has made `lock` clears.
var SSCore = (function () {
  function initState(lv) {
    var n = lv.shelves.length, f = new Array(n * 3), li = new Array(n);
    for (var i = 0; i < n; i++) { for (var k = 0; k < 3; k++) f[i * 3 + k] = lv.shelves[i].f[k]; li[i] = 0; }
    var st = { f: f, li: li, c: 0 };
    settle(lv, st);
    return st;
  }
  function locked(lv, st, i) { var l = lv.shelves[i].lock; return !!l && st.c < l; }
  // returns list of events {type:'clear',shelf,t} / {type:'advance',shelf}
  function settle(lv, st, ev) {
    var n = lv.shelves.length, changed = true;
    while (changed) {
      changed = false;
      for (var i = 0; i < n; i++) {
        var a = st.f[i * 3], b = st.f[i * 3 + 1], c = st.f[i * 3 + 2];
        if (a >= 0 && a === b && b === c && !locked(lv, st, i)) {
          st.f[i * 3] = st.f[i * 3 + 1] = st.f[i * 3 + 2] = -1; st.c++; changed = true;
          if (ev) ev.push({ type: 'clear', shelf: i, t: a });
        }
        if (st.f[i * 3] < 0 && st.f[i * 3 + 1] < 0 && st.f[i * 3 + 2] < 0) {
          var L = lv.shelves[i].L || [];
          if (st.li[i] < L.length) {
            var lay = L[st.li[i]]; st.li[i]++;
            for (var k = 0; k < 3; k++) st.f[i * 3 + k] = lay[k];
            changed = true;
            if (ev) ev.push({ type: 'advance', shelf: i });
          }
        }
      }
    }
  }
  function clone(st) { return { f: st.f.slice(), li: st.li.slice(), c: st.c }; }
  // move one item of type ty from shelf s to shelf d (first empty slot). Returns new state (or null if illegal)
  function apply(lv, st, s, ty, d, ev, fromSlot, toSlot) {
    if (s === d || locked(lv, st, s) || locked(lv, st, d)) return null;
    var ns = clone(st), k;
    if (fromSlot == null) { for (k = 0; k < 3; k++) if (ns.f[s * 3 + k] === ty) { fromSlot = k; break; } }
    if (fromSlot == null || ns.f[s * 3 + fromSlot] !== ty) return null;
    if (toSlot == null) { for (k = 0; k < 3; k++) if (ns.f[d * 3 + k] < 0) { toSlot = k; break; } }
    if (toSlot == null || ns.f[d * 3 + toSlot] >= 0) return null;
    ns.f[s * 3 + fromSlot] = -1; ns.f[d * 3 + toSlot] = ty;
    settle(lv, ns, ev);
    return ns;
  }
  function solved(lv, st) {
    for (var i = 0; i < st.f.length; i++) if (st.f[i] >= 0) return false;
    for (var j = 0; j < st.li.length; j++) if (st.li[j] < (lv.shelves[j].L || []).length) return false;
    return true;
  }
  function key(st) {
    var out = '', n = st.li.length;
    for (var i = 0; i < n; i++) {
      var a = st.f[i * 3], b = st.f[i * 3 + 1], c = st.f[i * 3 + 2], t;
      if (a > b) { t = a; a = b; b = t; } if (b > c) { t = b; b = c; c = t; } if (a > b) { t = a; a = b; b = t; }
      out += st.li[i] + ',' + a + ',' + b + ',' + c + ';';
    }
    return out;
  }
  function moves(lv, st) {
    var n = st.li.length, res = [], i, d, k;
    var hasEmpty = [];
    for (d = 0; d < n; d++) hasEmpty[d] = !locked(lv, st, d) && (st.f[d * 3] < 0 || st.f[d * 3 + 1] < 0 || st.f[d * 3 + 2] < 0);
    for (i = 0; i < n; i++) {
      if (locked(lv, st, i)) continue;
      var seen = {};
      for (k = 0; k < 3; k++) {
        var t = st.f[i * 3 + k]; if (t < 0 || seen[t]) continue; seen[t] = 1;
        for (d = 0; d < n; d++) if (d !== i && hasEmpty[d]) res.push([i, t, d]);
      }
    }
    return res;
  }
  function stuck(lv, st) { return !solved(lv, st) && moves(lv, st).length === 0; }
  function score(lv, st) {
    var s = st.c * 60, n = st.li.length;
    for (var i = 0; i < n; i++) {
      var a = st.f[i * 3], b = st.f[i * 3 + 1], c = st.f[i * 3 + 2];
      var cnt = (a >= 0) + (b >= 0) + (c >= 0);
      if (cnt === 0) { s += 6; continue; }
      var pair = (a >= 0 && (a === b || a === c)) || (b >= 0 && b === c);
      if (pair) s += (cnt === 2 ? 14 : 4);
      var distinct = {}; distinct[a] = 1; distinct[b] = 1; distinct[c] = 1; delete distinct[-1];
      s -= (Object.keys(distinct).length - 1) * 5;
      s += (3 - cnt);
      // items still buried behind this shelf weigh a little
      s -= ((lv.shelves[i].L || []).length - st.li[i]) * 2;
    }
    return s;
  }
  // Beam search. Returns array of moves [s,t,d] or null.
  function solve(lv, st, W, maxD, budget) {
    st = st || initState(lv); W = W || 600; maxD = maxD || 120; budget = budget || 4e6;
    if (solved(lv, st)) return [];
    var beam = [{ st: st, p: null, m: null }], seen = new Set([key(st)]), work = 0;
    for (var depth = 0; depth < maxD; depth++) {
      var next = [];
      for (var b = 0; b < beam.length; b++) {
        var node = beam[b], ms = moves(lv, node.st);
        for (var m = 0; m < ms.length; m++) {
          var ns = apply(lv, node.st, ms[m][0], ms[m][1], ms[m][2]); work++;
          if (!ns) continue;
          var k = key(ns); if (seen.has(k)) continue; seen.add(k);
          var nn = { st: ns, p: node, m: ms[m] };
          if (solved(lv, ns)) { var path = []; while (nn.p) { path.push(nn.m); nn = nn.p; } return path.reverse(); }
          nn.sc = score(lv, ns) + Math.random() * 0.5;
          next.push(nn);
        }
        if (work > budget) return null;
      }
      if (!next.length) return null;
      next.sort(function (x, y) { return y.sc - x.sc; });
      beam = next.length > W ? next.slice(0, W) : next;
    }
    return null;
  }
  // random playouts with a "take clears when you see them" policy; returns success rate
  function playouts(lv, runs, limit, rnd) {
    rnd = rnd || Math.random; var ok = 0;
    for (var r = 0; r < runs; r++) {
      var st = initState(lv), used = 0;
      while (used < limit) {
        var ms = moves(lv, st); if (!ms.length) break;
        var best = [], c0 = st.c, pairs = [];
        for (var i = 0; i < ms.length; i++) {
          var ns = apply(lv, st, ms[i][0], ms[i][1], ms[i][2]);
          if (ns.c > c0) best.push(ns);
          else {
            var d = ms[i][2], a = ns.f[d * 3], b = ns.f[d * 3 + 1], c = ns.f[d * 3 + 2];
            if ((a >= 0 && (a === b || a === c)) || (b >= 0 && b === c)) pairs.push(ns);
          }
        }
        if (best.length) st = best[Math.floor(rnd() * best.length)];
        else if (pairs.length && rnd() < 0.6) st = pairs[Math.floor(rnd() * pairs.length)];
        else { var mv = ms[Math.floor(rnd() * ms.length)]; st = apply(lv, st, mv[0], mv[1], mv[2]); }
        used++;
        if (solved(lv, st)) { ok++; break; }
      }
    }
    return ok / runs;
  }
  return { initState: initState, settle: settle, apply: apply, solved: solved, moves: moves, stuck: stuck, solve: solve, key: key, locked: locked, playouts: playouts, clone: clone };
})();
if (typeof module !== 'undefined') module.exports = SSCore;
