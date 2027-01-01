/* Boot, saves (IndexedDB, one record per career) and the button router. */
"use strict";

const DB = { name: "touchline-owner", store: "saves" };  // the database keeps its first name so existing careers still load
function idb() { return new Promise((ok, no) => { const r = indexedDB.open(DB.name, 1); r.onupgradeneeded = () => r.result.createObjectStore(DB.store); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
async function dbDo(mode, fn) { const db = await idb(); return new Promise((ok, no) => { const t = db.transaction(DB.store, mode), st = t.objectStore(DB.store), r = fn(st); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); }); }
async function saveGame() {
  if (!G) return;
  G.saveId = G.saveId || "c" + Date.now();
  let wins = ""; try { wins = winsLine(); } catch (e) {}
  const c = my(), info = c ? `${seasonLabel(G.year)} · ${LEAGUES[c.lg].name} · ${money(G.owner.wealth)}` : `${seasonLabel(G.year)} · between clubs · ${money(G.owner.wealth)}`;
  try { await dbDo("readwrite", st => st.put({ id: G.saveId, name: c ? c.name : "Between clubs", info, wins, wv: 7, at: Date.now(), g: JSON.stringify(G) }, G.saveId)); }
  catch (e) { toast("Couldn't save: " + e.message); }
}
/* (1.2.271) The start screen's line of wins for each save: trophies by competition and, in academy only, how many
   seasons the Premier title and the Champions Cup took. Saves from before this are read once and the line kept. */
function winsLine() {
  // (1.2.332) Short lines, not a list: how many and of what kind; the best of them; the academy challenge.
  if (G.club == null) return ""; const R = ownerRecord(), T = R.trophies;
  const isLg = k => Object.values(LEAGUES).some(L => L.name === k), isEu = k => /Champions Cup|Continental Shield/.test(k);
  const lg = T.filter(t => isLg(t[1])), eu = T.filter(t => isEu(t[1])), cup = T.filter(t => !isLg(t[1]) && !isEu(t[1]));
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  // (1.2.373) Four counts: trophies, Premier Division titles, European trophies, and the highest of them (Champions Cups).
  const lgTier = k => (Object.values(LEAGUES).find(L => L.name === k) || { tier: 9 }).tier;
  const top = lg.filter(t => lgTier(t[1]) === 1).length, cc = eu.filter(t => /Champions Cup/.test(t[1])).length;
  const lines = [`🏆 Trophies: ${T.length}`, `Premier Division titles: ${top}`, `European trophies: ${eu.length}`, `Champions Cups: ${cc}`];
  if (G.acadOnly) { const A = acadChallenge(), yrs = y => `${y - A.from + 1} seasons`;
    lines.unshift(`Academy challenge: Premier title ${A.pd != null ? "in " + yrs(A.pd) : "still to win"} · Champions Cup ${A.cc != null ? "in " + yrs(A.cc) : "still to win"}`); }
  return lines.join("\n");
}
async function savesWins(all) {
  for (const s of all) { if ((s.wins != null && s.wv === 7) || !s.g) continue; const keep = G; s.wv = 7;
    try { G = JSON.parse(s.g); const c = G.club != null && G.clubs.find(x => x && x.id === G.club); if (c && c.trophies) { const seen = new Set(); c.trophies = c.trophies.filter(t => { const k = t[0] + "|" + t[1]; if (seen.has(k)) return false; seen.add(k); return true; }); } s.wins = winsLine(); await dbDo("readwrite", st => st.put(s, s.id)); } catch (e) { s.wins = ""; } finally { G = keep; } }
  return all;
}
async function listSaves() { try { const all = await dbDo("readonly", st => st.getAll()); return (all || []).sort((a, b) => b.at - a.at); } catch { return []; } }
// (1.2.435) A new game is already up to date: every one-off below is marked done for it, so none runs on it later
// (one re-made an academy-only club's founding squad on its first reload, and Porthgwarra's one-offs would hit a new
// Porthgwarra game). A one-off is any "!G.flag" check whose flag the function sets to true (or 1).
function markOneOffs() { const src = upgradeSave.toString();
  for (const [, f] of src.matchAll(/!G\.(\w+)/g)) if (new RegExp(`G\\.${f} = (true|1\\b|G\\.)|= G\\.${f} = `).test(src)) G[f] = G[f] || true; }
function upgradeSave() {
  G.board ||= { own: 100, inv: [], offers: [] }; G.sTrust ||= { rel: 50, members: 0, seat: false };
  if (G.sTrust && G.sTrust.freeze && G.sTrust.freeze >= G.year && G.sTrust.fp == null && G.club != null && my()) G.sTrust.fp = my().prices.ticket; G.net ||= { partner: null, feeders: [] }; G.loans ||= [];
  for (const c of G.clubs) if (!c.gone && !isMine(c) && !c.own) c.own = newOwner(c);
  if (!G.cups) startCups();
  if (!G.foreign) { makeForeign(); G.cont = {}; }
  // 0.73.1: staff hired before their trust was recorded get a starting point: where they stood before the records begin.
  for (const st of Object.values((G.club != null && my().staff) || {}).filter(Boolean)) if (!st.tbase) { const logged = sum(st.tlog || [], x => x.d);
    st.tbase = { t: Math.round((st.trust - logged) * 10) / 10, y: (st.tlog && st.tlog.length ? Math.min(...st.tlog.map(x => x.y)) : G.year), old: true, k: `Where things stood when records began (hired ${st.since || "earlier"}; what happened before that wasn't kept)` }; }
  // 0.73.4: a one-off top-up of the free agents, for careers whose summer passed before the out-of-contract players
  // reached the market (they were all snapped up the moment their deals ended): players under 32 around your level.
  if (!G.fa4 && G.club != null && false) { G.fa4 = true; const t = (my() || {}).tier, mix = Object.entries(SQUAD_MIX).flatMap(([pos, n]) => Array(n).fill(pos)); let n = 0;
    for (let i = 0; i < 40; i++) { const ovr = clamp(Math.round(TIER_XI[t] - 12 + R() * 15), 20, 92), age = ri(21, 31);
      const p = makePlayer({ pos: pick(mix), ovr, age, nat: R() < .6 ? "ENG" : pickNat("ENG"), pot: seniorPot(ovr, age) }); toFreeAgent(p); p.faAt = absWeek(); n++; }
    news(`${n} more players are out of contract and looking for clubs, around your level and under 32: see Market → Free agents. Other clubs move in after three weeks.`, true); }
  // 0.74.7: partner clubs always lend: clear any refusal already rolled this window for their players.
  if (!G.lt2) { G.lt2 = true; for (const pt of (G.net && G.net.partners) || []) { const x = CL(pt.id); if (x) for (const id of x.squad) { const q = G.players[id]; if (q && q.lt) { q.lt.no = false; q.lt.min = Math.min(q.lt.min, .5); } } } }
  // 0.75.3: a one-off reset you asked for: every feeder arrangement ends, with no fallout. Players you've lent to them
  // stay on loan there until the end of the season.
  if (!G.fdrop1 && G.club != null) { G.fdrop1 = true; const n = (net().feeders || []).length;
    if (n) { const names = net().feeders.map(f => CL(f.id) ? CL(f.id).name : "a feeder").join(", "); net().feeders = []; news(`A fresh start: your feeder arrangements end (${names}), with no hard feelings. Players you've lent them stay on loan until the end of the season.`, true); } }
  if (G.club != null && typeof linkCheck === "function") linkCheck();  // same-division links (from before 0.75.2) end on loading
  // 0.76.1: a one-off: every parent club you've approached this year can be approached again.
  if (!G.ask2 && G.club != null) { G.ask2 = true; const n = Object.values(net().askedIds || {}).filter(y => y === G.year).length; net().askedIds = {}; if (n) news(`You can approach again the ${n} club${n > 1 ? "s" : ""} you asked to be a partner this year.`); }
  if (!G.reg1 && G.club != null) { G.reg1 = true; if (/kensington/i.test(my().name) && (my() || {}).region !== "London") { (my() || {}).region = "London"; (my() || {}).half = "S"; } }  // 0.77.8: South Kensington is in London
  // 0.79.0: a one-off you asked for: the Rosborg FF midfielder your head of recruitment agreed to bring in next summer
  // joins now, for the fee his club was asking (£20.7M) on the wage he asked you for (£62,400 a week).
  if (!G.fix1 && G.club != null) { const p = Object.values(G.players).find(p => p.club >= 0 && p.club !== G.club && CL(p.club) && /Rosborg/i.test(CL(p.club).name) && (p.toMe || sugg().some(x => x.id === p.id)));
    if (p) { G.fix1 = true; delete p.toMe; G.sugg = sugg().filter(x => x.id !== p.id); signPlayer(p, 20.7e6, 62400 * 52, false, "suggestion"); } }
  if (G.club != null && G.phase === "summer" && G.week === 0 && typeof summerRelay === "function") summerRelay();
  if (G.club != null && G.phase === "summer" && G.week === 0 && typeof completeIncoming === "function") completeIncoming();  // 0.80.2: agreed summer deals go through at the start of pre-season  // 0.80.0: start of pre-season: the pitch is re-laid straight away
  if (!G.ilk1 && G.club != null) { G.ilk1 = true; const x = G.clubs.find(o => !o.gone && !o.abroad && /^Ilkby\b/.test(o.name)); if (x && (my() || {}).region === "London") { x.region = "London"; x.half = "S"; (G.kmFix ||= {})[pairKey(my(), x)] = 3; } }  // 0.80.8: one-off: Ilkby move to London, 2 miles away
  if (!G.lon2 && G.club != null) { G.lon2 = true; if (!G.derby) buildDerbies(); const lon = G.clubs.filter(x => !x.gone && !x.abroad && x.region === "London");  // 0.80.9: one-off: London's local derbies; Ilkby fierce
    for (const a of lon) for (const b of lon) if (a.id < b.id && !G.derby[pairKey(a, b)] && geoDerby(a, b)) G.derby[pairKey(a, b)] = 1;
    const x = G.clubs.find(o => !o.gone && !o.abroad && /^Ilkby\b/.test(o.name)); if (x) G.derby[pairKey(my(), x)] = 2; }
  if (!G.t18a && G.club != null) { G.t18a = true; for (const p of my().squad.map(P)) if (p && p.acad && p.age === 18) (G.turn18 ||= []).push(p.id); }  // 0.96.0: one-off: your academy 18-year-olds get the question too
  if (!G.tk1 && G.club != null) { G.tk1 = true; const c = my();  // 0.93.1: one-off: your match ticket set to your going rate (unless you've promised a freeze)
    if (!(typeof priceFrozen === "function" && priceFrozen())) { const was = c.prices.ticket; c.prices.ticket = ticketRef(c); if (was !== c.prices.ticket) news(`Match tickets set to the going rate: ${eur(c.prices.ticket)} (were ${eur(was)}).`); } }
  if (!G.csfix2 && G.club != null) { G.csfix2 = G.csfix1 = true;  // 0.91.11: one-off: undo 0.91.10's handing you a Shield final you lost on penalties
    for (const K of [...Object.values(G.cont || {}), ...Object.values(G.contLast || {})]) {
      const D = CONT[K.key], RD = (K.ko || []).find(R => R.n === "Final"), t = RD && RD.ties[0]; if (!t || !t.pens || t.w !== G.club) continue;
      const msg = G.news.find(n => n.t.startsWith(`EUROPEAN CHAMPIONS! ${my().name} win the ${D.name} on penalties against `)); if (!msg) continue;  // only the one it handed you
      const them = CL(t.h === G.club ? t.a : t.h), c = my(), y = K === G.cont[K.key] ? G.year : G.year - 1, lbl = seasonLabel(y);
      t.w = them.id; K.win = them.id;
      c.trophies = c.trophies.filter(x => !(x[0] === y && x[1] === D.name)); c.rep = Math.max(1, c.rep - 4); c.cash -= D.champ; c.fin.prize -= D.champ; moodHit(c, -25);
      them.trophies.push([y, D.name]); them.rep = Math.min(99, them.rep + 4);
      for (const p of c.squad.map(P)) if (p && p.acc) p.acc = p.acc.filter(a => !(a[1] === "euro" && a[2] === `${D.name} winner ${lbl}`));
      for (const p of them.squad.map(P)) if (p && !p.acad && seasonAt(p, them.id)[0] >= 5) (p.acc ||= []).push([y, "euro", `${D.name} winner ${lbl}`]);
      const r = (G.myRes || []).find(r => r.comp === K.key && / final$/i.test(r.label || "")); if (r) r.res = "L";
      G.news = G.news.filter(n => n !== msg); news(`${them.name}${them.abroad ? ` (${countryOf(them)})` : ""} win the ${D.name}.`); } }
  if (!G.sc2) { G.sc2 = true;  // 0.91.6: one-off: the season's games from before the split by club began go back in (to his earlier club if he moved, else this one)
    for (const p of Object.values(G.players)) { if (!p.sc || p.sc.y !== G.year || p.club < 0) continue;
      const by = p.sc.by, keys = Object.keys(by), tot = [0, 1, 2].map(i => keys.reduce((s, k) => s + (by[k][i] || 0), 0)), miss = [p.s.app - tot[0], p.s.g - tot[1], p.s.a - tot[2]];
      if (miss.every(v => v <= 0)) continue; const to = keys.length > 1 || (keys.length === 1 && +keys[0] !== p.club) ? keys[0] : String(p.club);
      const b = (by[to] ||= [0, 0, 0]); for (let i = 0; i < 3; i++) b[i] += Math.max(0, miss[i]); } }
  if (!G.sc1) { G.sc1 = true;  // 0.90.5: one-off: players who moved this season get their season split by club (from their career record)
    for (const p of Object.values(G.players)) { if (p.club < 0 || (p.sc && p.sc.y === G.year)) continue;
      const t = (p.tx || []).filter(x => x[0] === G.year && x[3] === p.club).pop(); if (!t || t[2] == null || t[2] < 0) continue;
      const here = ((p.cs || {})[p.club] || [0, 0, 0]).map((v, i) => Math.min(v, [p.s.app, p.s.g, p.s.a][i])), s = [p.s.app, p.s.g, p.s.a];
      p.sc = { y: G.year, by: { [t[2]]: s.map((v, i) => Math.max(0, v - here[i])), [p.club]: here } }; } }
  if (!G.back1 && G.club != null) { G.back1 = true; const c = my();  // 0.89.2: one-off: Adam Brannigan and Zach Palmer come back from the parent clubs on pro deals; compensation repaid
    for (const name of ["Adam Brannigan", "Zach Palmer"]) {
      const p = Object.values(G.players).find(p => p.name === name && p.club >= 0 && p.club !== c.id && partners().some(pt => pt.id === p.club)); if (!p) continue;
      const from = CL(p.club), t = (G.tlog || []).find(m => m.kind === "out" && m.id === p.id && m.y === G.year), comp = t ? t.fee || 0 : 0;
      if (comp) { c.cash -= comp; c.fin.sales -= comp; } G.tlog = (G.tlog || []).filter(m => m !== t);
      leaveClub(p); NEXT_FEE = 0; moveTo(p, c); p.tx = (p.tx || []).filter(x => !(x[0] === G.year && (x[3] === from.id || x[2] === from.id)));
      p.acad = false; p.yrs = 3; p.wage = Math.max(p.wage, Math.round(Math.max(p.wage * 1.15, demandWage(p, c)) / 100) * 100); p.dealY = G.year; p.loy = Math.max(loyBase(p), .6);
      if (typeof registerNew === "function") registerNew(p, c, true);
      news(`${p.name} is back from ${from.name} on a professional contract: ${pw(p.wage)} for 3 years${comp ? `. The ${money(comp)} compensation goes back to them` : ""}.`, true); } }
  if (!G.acc1) { G.acc1 = true;  // 0.87.0: one-off: past titles, cups and your promotions, for those who played their part (from season records)
    const LN = new Set(Object.values(LEAGUES).map(L => L.name)), byShort = {}; for (const c of G.clubs) if (!c.abroad) (byShort[c.short] ||= []).push(c);
    const rowAt = (p, y, short) => (p.prog || []).find(r => r[0] === y && typeof r[3] === "string" && r[3].split(" ")[0] === short);
    const ps = Object.values(G.players).filter(p => p.prog && p.prog.length);
    for (const c of G.clubs) if (!c.abroad) for (const [y, name] of c.trophies || []) {
      const lg = LN.has(name), min = lg ? 10 : 5;
      for (const p of ps) { const r = rowAt(p, y, c.short); if (r && r[4] >= min) (p.acc ||= []).push([y, lg ? "title" : /Champions Cup|Continental Shield/.test(name) ? "euro" : "cup", lg ? `${name} champions ${seasonLabel(y)}` : `${name} winner ${seasonLabel(y)}`]); } }
    if (G.club != null) for (const h of G.history || []) if (h.up && (!h.club || h.club === my().name)) for (const p of ps) { const r = rowAt(p, h.y, my().short); if (r && r[4] >= 10) (p.acc ||= []).push([h.y, "promo", `Promoted from the ${LEAGUES[h.lg].name} ${seasonLabel(h.y)}`]); }
    for (const p of ps) if (p.acc) p.acc.sort((a, b) => a[0] - b[0]); }
  if (!G.chof1 && G.club != null) { G.chof1 = true; const c = my();  // 0.86.0: one-off: older legends get their games for you, peak and nationality where he's still in the game
    for (const l of c.legends || []) { if (l.here) continue; const p = Object.values(G.players).find(p => p.name === l.name && p.pos === l.pos);
      if (p) { const h = (p.cs || {})[c.id]; if (h) l.here = [h[0], h[1], h[2] || 0]; l.peak = p.peak; l.nat = p.nat; l.how = "left"; }
      else { const H = (G.hof || []).find(h => h.name === l.name); if (H) { l.peak = H.peak; l.nat = H.nat; } l.how = "retired"; } } }
  if (!G.hof4) { G.hof2 = G.hof3 = G.hof4 = true; const legs = new Set(G.club != null ? (my().legends || []).map(l => l.name) : []); G.hof = (G.hof || []).filter(h => hofWorthy(h.peak, h.apps)); for (const h of G.hof) if (legs.has(h.name)) { h.leg = true; h.mine = true; } }  // 0.85.1/0.85.2: one-off: the hall of fame keeps only those who'd get in now
  if (!G.am1 && G.club != null) { G.am1 = true; const c = my(), YT = YEAR_TICKS(), now = yearTick();  // 0.83.0: one-off: fees already paid go on the books at what's left of them
    for (const p of c.squad.map(P).concat((G.loanList || []).map(id => G.players[id]).filter(p => p && p.loan && p.loan.from === c.id))) {
      const t = (p.tx || []).filter(x => x[3] === c.id && x[4] > 0).pop(); if (!t || p.am) continue;
      const done = (G.year - t[0]) * YT + now - (t[1] ? SUMMER_WEEKS + JAN[0] : 0), left = Math.max(0, (p.yrs || 0) * YT - now);
      const bk = Math.round(t[4] * left / Math.max(1, done + left)); if (bk > 0) p.am = { book: bk, fee: t[4], y: t[0] }; } }
  if (!G.rtd1 && G.club != null) { G.rtd1 = true; const ids = new Set(my().squad.filter(id => G.players[id] && G.players[id].retrained)); for (const role in G.depth || {}) G.depth[role] = G.depth[role].filter(id => !ids.has(id)); }  // 0.82.3: one-off: retrained players re-slotted in the depth charts
  if (!G.treq2 && G.club != null) { G.treq2 = true; for (const m of G.inbox) { const p = m.key === "treq" && !m.done && G.players[m.data.pid]; if (p && lastDealY(p) === G.year) { m.done = true; m.drop = true; p.req = 0; } } G.inbox = G.inbox.filter(m => !m.drop); }  // 0.81.3: one-off: drop transfer requests from players who only just signed
  if ((!G.love2 || !G.love3) && G.club != null) {
    /* 0.98.1/0.98.4: one-off: a loan season's fan affection went to the parent club; give it to the club he played for.
       A loan season is a row marked "(loan)" or, where his season was split by club, the row for that same club
       (the marked row is then empty). love2 did the marked rows; love3 the split ones it missed. */
    const do2 = !G.love2, do3 = !G.love3; G.love2 = G.love3 = true;
    const byShort = new Map(G.clubs.map(x => [x.short, x])), fixed = [], LN = / \(loan\)$/;
    for (const p of Object.values(G.players)) { const pr = p.prog || []; if (!pr.some(r => LN.test(r[3]))) continue;
      const split = r => typeof r[3] === "string" && !LN.test(r[3]) && pr.some(q => q !== r && q[0] === r[0] && q[3] === r[3] + " (loan)");
      const loanish = r => LN.test(r[3]) || split(r), lv0 = favLevel(p, G.club);
      pr.forEach((r, i) => { if (!r[4]) return; const marked = LN.test(r[3]); if (marked ? !do2 : !(do3 && split(r))) return;
        const at = byShort.get(r[3].replace(LN, ""));
        // (his permanent moves first: the club he'd last joined by then; failing that, the nearest season he wasn't on loan)
        const hj = [...(p.hist || [])].reverse().find(h => h[0] <= r[0] && byShort.get(h[1])), own = [...pr.slice(0, i).reverse(), ...pr.slice(i + 1)].find(q => !loanish(q) && byShort.get(q[3]));
        const par = hj ? byShort.get(hj[1]) : own && byShort.get(own[3]); if (!par || !at || par === at) return;
        const home = p.hist.length && p.hist[0][1] === par.short && p.hist[0][0] < r[0], base = r[4] * .6 + r[5] * 1.5 + r[6] * .7 + 3;
        p.love ||= {}; p.love[par.id] = Math.max(0, Math.round(((p.love[par.id] || 0) - base - (home ? 3 : 0)) * 10) / 10); if (!p.love[par.id]) delete p.love[par.id];
        p.love[at.id] = Math.round(((p.love[at.id] || 0) + base - 3) * 10) / 10; });
      // the split rows: label the loan club's row as the loan, and the empty one as his own club
      if (do3) for (const r of pr.filter(split)) { const e = pr.find(q => q[0] === r[0] && q[3] === r[3] + " (loan)" && !q[4]); r[3] += " (loan)"; if (e) { const nx = pr.find(q => q[0] > r[0] && !LN.test(q[3])) || {}; e[3] = p.club >= 0 && !(p.loan) ? CL(p.club).short : nx[3] || e[3]; } }
      if (lv0 && favLevel(p, G.club) < lv0) { fixed.push(p.name); if (G.achs && favLevel(p, G.club) < 2) delete G.achs[`legend.${p.id}`]; } }
    if (fixed.length) news(`Records corrected: ${fixed.join(", ")} ${fixed.length > 1 ? "were" : "was"} wrongly counted a fan favourite or legend here for seasons spent on loan elsewhere.`); }
  // A "club legend" card for someone who isn't one (any more): the loan-season repair took it away, so the card goes too.
  // 1.0.21: transfer-listing no longer costs your head of recruitment's trust: give back what it cost this season and
  // last, and take it off the reasons on the Staff page.
  if (G.club != null && !G.tlrec1) { G.tlrec1 = true; const s = staffOf("recruit");
    const SELL = ["Transfer-listing players yourself", "Your calls on offers for players", "Taking a star off the market"];
    if (s && s.tlog) { const back = -s.tlog.filter(x => SELL.includes(x.k) && x.y >= G.year - 1).reduce((t, x) => t + x.d, 0);
      s.tlog = s.tlog.filter(x => !SELL.includes(x.k));
      if (back > 0) { const t0 = s.trust; s.trust = clamp(s.trust + back, 0, 100); news(`${s.name} no longer minds your decisions on selling players (it isn't ${pr(s, "his")} department): ${pr(s, "his")} trust in you is back up from ${Math.round(t0)} to ${Math.round(s.trust)}.`, true); } } }
  /* 1.0.23: undo your head of recruitment buying back a player you'd just sold (before 1.0.22 stopped it): he goes
     back to the club you sold him to, the fee comes back, and the deal is struck from the books. */
  if (G.club != null && !G.unbuy1) { G.unbuy1 = true; const c = my();
    for (const p of c.squad.map(P).filter(Boolean)) {
      const T = (G.tlog || []), inn = T.find(m => m.id === p.id && m.kind === "in"); if (!inn || inn.by !== "recruit" || !inn.fee) continue;
      const out = T.find(m => m.id === p.id && m.kind === "out" && m.t < inn.t && m.club === inn.club && m.y >= inn.y - 1); if (!out) continue;
      const to = G.clubs.find(k => k.name === inn.club && !k.gone); if (!to) continue;
      const fee = inn.fee; delete p.am; c.cash += fee; book("buys", -fee); c.spentT = Math.max(0, (c.spentT || 0) - fee);
      if (!to.abroad) { to.tnet = (to.tnet || 0) - fee; to.tsold = (to.tsold || 0) - fee; to.tb = tbOf(to) - fee * .5; }
      NEXT_FEE = 0; moveTo(p, to); p.tx.pop(); p.hist.pop(); const tx = p.tx[p.tx.length - 1]; if (tx && tx[3] === c.id && tx[2] === to.id) { p.tx.pop(); p.hist.pop(); }
      p.wage = aiWage(p, to); p.yrs = aiYears(p, to); delete p.joinR; delete p.keen;
      G.tlog = T.filter(m => m !== inn); G.newSign = (G.newSign || []).filter(x => x.pid !== p.id); syncReg(c);
      news(`${p.name}'s return is undone: he stays at ${to.name}, and the ${money(fee)} fee is back in the club's account.`, true);
    } }
  /* 1.0.25, one-off: your European tie that went out on a coin flip (before shootouts were played out) gets a real
     shootout. Win it and you take your opponent's place: if the next round has been played, it's replayed now with you
     in it, and the winner goes on to the final (if that hasn't been played yet). */
  if (G.club != null && !G.pens1) { G.pens1 = true;
    for (const K of Object.values(G.cont || {})) for (let qi = 0; qi < (K.ko || []).length; qi++) {
      const RD = K.ko[qi], t = RD.ties.find(x => (x.h === G.club || x.a === G.club) && x.pens === true && x.w != null && x.w !== G.club); if (!t || RD.n === "Final") continue;
      const D = CONT[K.key], opp = t.w, s = shootout(t.h, t.a); t.pens = s.ps;
      if (s.w !== G.club) { news(`The ${D.name} ${RD.n.toLowerCase()} shootout against ${CL(opp).name}, replayed: you lose it ${penStr(t, G.club)}. ${CL(opp).name} stay through.`, true); continue; }
      t.w = G.club; earn("prize", D.rounds[Math.min(qi + 1, D.rounds.length - 1)]); moodHit(my(), 4);
      news(`The ${D.name} ${RD.n.toLowerCase()} shootout against ${CL(opp).name}, replayed: you win it ${penStr(t, G.club)}! ${my().name} go through in their place.`, true);
      const nx = K.ko[qi + 1]; if (!nx) { K.round = Math.max(K.round, qi); break; }
      const t2 = nx.ties.find(x => x.h === opp || x.a === opp); if (!t2) break;
      if (t2.h === opp) t2.h = G.club; else t2.a = G.club;
      if (nx.n === "Final") { if (t2.w != null) news(`(The final has already been played, so it stands.)`, true); break; }
      if (t2.w == null && !t2.g1) { news(`${CL(t2.h === G.club ? t2.a : t2.h).name} are your ${nx.n.toLowerCase()} opponents.`, true); break; }
      // The next round was already played with them in it: replay it now with you.
      const was = t2.w; delete t2.g1; delete t2.g2; delete t2.pens; delete t2.et; t2.w = null;
      const r1 = contMatch(t2.h, t2.a, false, K.key, `${D.short} ${nx.n.toLowerCase()}, first leg`); t2.g1 = [r1.hg, r1.ag];
      secondLeg(K, D, nx, t2, qi + 1);
      const fin = K.ko[qi + 2]; if (fin && fin.n === "Final" && was != null && t2.w !== was) { const tf = fin.ties[0]; if (tf && tf.w == null) { if (tf.h === was) tf.h = t2.w; else if (tf.a === was) tf.a = t2.w; }
        else if (tf) news(`(The final has already been played, so it stands.)`, true); }
      break;
    } }
  if (!G.sites4) { G.sites4 = true; G.sites3 = true; G.sites = null; }  // 1.0.28/1.0.31: bigger plots on offer
  // 1.0.36: every ground gets a setting (city centre, terraced streets, suburbs, industrial, retail park, market town,
  // village, open country); other clubs' support takes on its colour.
  if (!G.locs1) { G.locs1 = true; for (const c of G.clubs) { if (c.gone) continue; const had = !!c.loc; locOf(c); if (!had && !isMine(c) && c.fanMix) locMix(c); } }
  /* 1.0.38, one-off (asked for): AFC Gilstow is a village club in the South West. Its London derbies go, and it picks
     up its new neighbours' (worked out as for any club, from distance). */
  if (!G.gisSW1 && G.club != null && my().name === "AFC Gilstow") { G.gisSW1 = true; const c = my();
    c.region = "South West"; c.half = "S"; c.loc = "village";
    if (G.derby) { for (const k of Object.keys(G.derby)) if (k.split("-").includes(String(c.id))) delete G.derby[k];
      for (const o of G.clubs.filter(x => !x.gone && !x.abroad && x !== c && (x.region === c.region || roadKm(c, x) <= 40))) { const l = geoDerby(c, o); if (l) G.derby[pairKey(c, o)] = l; } }
    news(`AFC Gilstow is a village club in the South West: ${LOC(c).d} It has ${catchWord(c)}, so the support grows slowly.`, true); }
  if (!G.books1 && G.club != null && G.sTrust) { G.books1 = true; if (G.inbox.some(m => m.key === "trustAsk" && m.done && m.data && m.data.k === "accounts" && m.answer === "Agree")) G.sTrust.books = G.year; }
  // 1.0.56: breakout pay demands already in the inbox follow the new rules: withdrawn from a player who took less to
  // join within the last two seasons; otherwise capped at a quarter over his going rate, defaulting to the middle offer.
  if (!G.brk56 && G.club != null) { G.brk56 = true; const c = my();
    for (const m of G.inbox.filter(m => m.key === "raise" && !m.done && m.data && m.data.threat)) { const p = G.players[m.data.pid]; if (!p || p.club !== c.id) continue;
      if (p.keen && p.keen.club === c.id && G.year - (p.keen.y || 0) < 2) { G.inbox = G.inbox.filter(x => x !== m); news(`${p.name} withdraws his demand for a new deal: he took less to join and he's happy to honour it for now.`, true); continue; }
      const cap = Math.round(Math.max(p.wage * 1.15, demandWage(p, c) * 1.25) / 100) * 100; if (m.data.worth <= cap) { m.dflt = 1; continue; }
      m.data.worth = cap; m.data.half = Math.round((p.wage + cap) / 2 / 100) * 100; m.opts = [`Give him ${pw(cap)}`, `Offer ${pw(m.data.half)}`, "Refuse"]; m.dflt = 1;
      m.body = m.body.replace(/wants £[\d,]+\/wk/, `wants ${pw(cap)}`); } }
  // 1.0.58: transfer requests made before the Premier Division ambition fix lose "ambition" as a reason (a request
  // that had no other reason is withdrawn).
  if (!G.amb58 && G.club != null) { G.amb58 = true; const c = my();
    if (c.tier === 1) for (const m of G.inbox.filter(m => m.key === "treq" && !m.done && /unhappy about .*ambition/.test(m.body || ""))) { const p = G.players[m.data.pid]; if (!p) continue;
      const why = (m.body.match(/unhappy about (.*)\.$/) || [])[1], rest = why ? why.split(" and ").filter(w => w !== "ambition") : [];
      if (!rest.length) { G.inbox = G.inbox.filter(x => x !== m); p.req = 0; news(`${p.name} withdraws his transfer request.`, true); }
      else m.body = m.body.replace(/unhappy about .*\.$/, `unhappy about ${rest.join(" and ")}.`); } }
  // 1.0.59: ...and the reason itself, not just the wording (it decides whether a new deal settles him).
  if (!G.amb59 && G.club != null) { G.amb59 = true; if ((my() || {}).tier === 1) for (const m of G.inbox.filter(m => m.key === "treq" && !m.done && m.data && Array.isArray(m.data.why))) m.data.why = m.data.why.filter(w => w !== "ambition"); }
  if (!G.treq60) { G.treq60 = true; for (const m of G.inbox) if (m.key === "treq" && !m.done && m.opts && m.opts.length === 3) m.opts.push("Ask what it would take to keep him"); }
  /* 1.0.62, one-off (asked for): Moritz Görtz's transfer request starts again, as a fresh card with today's options
     (any half-answered request or terms card for him is cleared first). */
  if (!G.gortz62 && G.club != null) { G.gortz62 = true; const c = my(), p = c.squad.map(P).find(q => q && q.name === "Moritz Görtz");
    if (p) { G.inbox = G.inbox.filter(m => !(["treq", "keepTerms"].includes(m.key) && m.data && m.data.pid === p.id && !m.done));
      p.req = G.year; delete p.goPromise; delete p.ambPromise; if (p.list) p.list = false;
      addChoice("treq", `${p.name} hands in a transfer request`, `${POS_NAME[p.pos]}, ${p.age}, rated ${r20(p.ovr)}. He's unhappy about a blocked move.`,
        ["Accept: put him on the transfer list", `Offer a new deal (${pw(newDealWage(p))})`, "Ask what it would take to keep him"], { pid: p.id, why: ["a blocked move"] }, 0); } }
  /* 1.0.63, one-off (asked for): a clean slate for your squad: every open transfer request, terms card and pay demand
     from your players is cleared, along with the grievances behind them (requests, unsettled mood, blocked moves, pay
     grudges, promises). */
  if (!G.clean63 && G.club != null) { G.clean63 = true; const c = my(), ids = new Set(c.squad);
    const n = G.inbox.filter(m => !m.done && ["treq", "keepTerms", "raise"].includes(m.key) && m.data && ids.has(m.data.pid)).length;
    G.inbox = G.inbox.filter(m => !(!m.done && ["treq", "keepTerms", "raise"].includes(m.key) && m.data && ids.has(m.data.pid)));
    for (const p of c.squad.map(P)) if (p) { p.req = 0; p.unsettled = 0; p.blocked = 0; p.payGrudge = 0; delete p.goPromise; delete p.ambPromise; }
    news(`A clean slate in the dressing room: ${n ? `${n} open request${n > 1 ? "s" : ""} cleared, and ` : ""}every player's grievances are forgotten.`, true); }
  // 1.0.92, one-off: players abroad were on English-scale contracts from the start (Norway's league was missed out of
  // the strength table entirely): every contract abroad is reset to what his league pays.
  if (!G.fwage92) { G.fwage92 = true; for (const id of G.foreign || []) { const c = CL(id); if (!c) continue; for (const pid of c.squad) { const p = P(pid); if (p && !p.acad && !p.loan) p.wage = aiWage(p, c); } } }
  // 1.2.0, one-off: AI contracts from the start of the game were on a single pay scale whatever the division (a player
  // in League One paid like one anywhere): every AI club's contracts reset to its division's standard.
  if (!G.stdWage121 && G.club != null) { G.stdWage121 = true; standardWages(); }  // (and the leagues abroad)
  // 1.2.11: a save left half-way through the end of a season (some clubs already promoted or relegated, some with no
  // division at all) is put back as the season's tables have it, so the season can end properly.
  if (G.phase !== "summer" && G.leagues && G.clubs.some(c => !c.gone && !c.abroad && (!c.lg || !LEAGUES[c.lg] || !(G.leagues[c.lg].tab || {})[c.id]))) {
    let n = 0; for (const k of LG_KEYS) { const ids = Object.keys(G.leagues[k].tab || {}).map(Number); if (!ids.length) continue;
      for (const id of ids) { const c = G.clubs[id]; if (!c) continue; if (c.lg !== k || c.tier !== LEAGUES[k].tier) { n++; c.lg = k; c.tier = LEAGUES[k].tier; if (LEAGUES[k].half) c.half = LEAGUES[k].half; } if (c.tierSince === G.year + 1) c.tierSince = G.year; }
      G.leagues[k].clubs = ids; }
    for (const c of G.clubs) if (!c.gone && !c.abroad && (!c.lg || !LEAGUES[c.lg])) { c.gone = true; for (const pid of c.squad.slice()) toFreeAgent(P(pid)); c.squad = []; }
    delete G.movedY;
    if (n) news(`The season's final table has been restored: ${n} clubs put back where they finished, so the season can end.`); }
  // 1.2.14: clean up after a season's end that crashed and was retried: each retry wrote the season's records again
  // (history, trophies, honours), which made, for example, "50 seasons under your ownership" fire. Keep one of each.
  if (!G.dedup1214 && G.club != null) { G.dedup1214 = true; let fix = 0;
    if (Array.isArray(G.history)) { const seen = new Set(), h = []; for (const x of G.history) { const k = x.y + "|" + x.club; if (x.y != null && seen.has(k)) { fix++; continue; } seen.add(k); h.push(x); } G.history = h; }
    for (const c of G.clubs) if (Array.isArray(c.trophies)) { const seen = new Set(); c.trophies = c.trophies.filter(t => { const k = t[0] + "|" + t[1]; if (seen.has(k)) { fix++; return false; } seen.add(k); return true; }); }
    for (const p of Object.values(G.players)) if (Array.isArray(p.acc)) { const seen = new Set(); p.acc = p.acc.filter(a => { const k = a.join("|"); if (seen.has(k)) return false; seen.add(k); return true; }); }
    const H = (G.history || []).length; for (const n of [10, 25, 50]) if (G.achs && G.achs["yrs" + n] && H < n) { delete G.achs["yrs" + n]; G.inbox = (G.inbox || []).filter(m => !(m.type === "ach" && m.title && m.title.includes(`${n} seasons under your ownership`))); fix++; }
    if (fix) news(`Records tidied: a season's end that had to be retried had been counted more than once (${fix} duplicate records removed).`); }
  /* Supporters (1.2.16): one-off. Your supporter count jumped several-fold in one go (Montclair: about 150 to over 1,100), which sent the
     typical ticket to the top of its range. Put it back to the last level before the jump, using the season history. */
  if (!G.fansFix1216 && G.club != null) {
    G.fansFix1216 = true;
    try {
      const mine = CL(G.club), hist = (G.history || []).filter(h => h.club === mine.name && h.fans > 0);
      const seq = [mine.fans, ...hist.map(h => h.fans)];
      for (let i = 0; i < seq.length - 1; i++) {
        if (seq[i] > 2.5 * seq[i + 1] && seq[i] - seq[i + 1] > 200) {
          const back = seq[i + 1];
          mine.fans = back;
          for (let j = 0; j < i; j++) hist[j].fans = back;
          break;
        }
      }
    } catch (e) { console.warn("fansFix1216", e); }
  }
  /* Supporters (1.2.42): one-off. Under the old rules AI clubs' support crept up season after season; any club now above
     one and a half times its natural size (division, following, catchment, standing) has the excess halved. Fallen
     giants keep a big following. From now on support has to be earned (seasonFans). */
  if (!G.fansFix1242) { G.fansFix1242 = true;
    try { let n = 0; for (const c of G.clubs) { if (c.gone || c.abroad || isMine(c) || !(c.fans > 0)) continue; const cap = natFans(c) * 1.5; if (c.fans > cap) { c.fans = Math.round(cap + (c.fans - cap) * .5); n++; } }
      if (n && G.club != null) news(`Across the game, ${n} clubs' support settles back toward what their size can hold. From now on supporters are won by promotions, titles, cups and star signings, and lost by relegation, bad seasons and selling the fans' favourites.`); } catch (e) { console.warn("fansFix1242", e); } }
  // (1.2.52) A press question about your plans for the ground, asked while a new one was already going up: withdrawn.
  if (G.club != null && my().fac.stadium.build && ["new", "move", "reground"].includes(my().fac.stadium.build.type)) G.inbox = (G.inbox || []).filter(m => !(m.key === "pressGround" && !m.done));
  /* (1.2.74) The Premier Division's squad cost levy read your club's income from the new season's empty ledger, an
     income of nothing, and charged a levy in the quadrillions (with interest on the overdraft). Refund both, then
     charge the levy as it should have been, on the season just played. */
  { const c = my(), f = c && c.fin;
    if (f && !G.fixLevy && (f.tax || 0) > 1e12) { G.fixLevy = true; const back = f.tax + (f.interest || 0); c.cash += back; f.tax = 0; f.interest = 0;
      if (c.scrH && c.scrH.length && c.scrH[c.scrH.length - 1] > 100) c.scrH.pop(); delete c.scrA;
      G.news = G.news.filter(n => !/squad cost levy: \d{4,}%|overdrawn and paying/.test(n.t));
      const cash0 = c.cash, cur = c.fin; if (c.finLast) c.fin = c.finLast; try { plJudge(c); } finally { c.fin = cur; } const levy = Math.round(cash0 - c.cash);
      news(`Correction: the squad cost levy was miscalculated. ${levy > 0 ? `The right figure, ${money(levy)}, has been charged instead` : "On the right figures there's no levy to pay"}, and the overdraft interest on it refunded. Club cash: ${money(c.cash)}.`, true); } }
  /* (1.2.83) Porthgwarra FC: a former pro pays the academy's upkeep while the club is part-time. Switch it on and
     refund last season's academy upkeep (its share of the season's facility upkeep). */
  { const c = my();
    if (c && !G.fixPatron && c.name === "Porthgwarra FC" && partTimeClub(c)) { G.fixPatron = true; G.acadPatron = true;
      const f = c.finLast, all = facUpkeep("acad", c.fac.acad.lvl) + facUpkeep("train", c.fac.train.lvl, c.tier) + (c.fac.stadium.soldOld ? 0 : upkeepMult() * (stadiumUpkeep(c) + (c.fac.stadium.heat ? heatQuote(c).upkeep : 0)) + ventureUpkeep(c));
      const back = f && f.fac ? Math.round(f.fac * facUpkeep("acad", c.fac.acad.lvl) / Math.max(1, all)) : 0;
      if (back > 0) { c.cash += back; f.fac -= back; }
      news(`A former pro will pay the academy's upkeep each year until the club reaches full-time football${back ? `, and covers last season's too: ${money(back)} back into the club's account` : ""}.`, true); } }
  /* (1.2.84) Your academy's own products: nine in ten from the club's region and close to home, as intakes now are.
     Those already from the region stay; enough of the rest come home to make it nine in ten. */
  { const c = my();
    if (c && !G.fixLocalKids && !c.abroad) { G.fixLocalKids = true;
      const ps = Object.values(G.players).filter(p => p && p.yAcad === c.id && p.nat === "ENG"), want = Math.round(ps.length * .9);
      let local = ps.filter(p => homeOf(p) === c.region);
      for (const p of ps) if (local.length < want && homeOf(p) !== c.region) { p.reg = c.region; local.push(p); }
      if (c.area) for (const p of local) p.near = c.area; } }
  // (1.2.88) Porthgwarra FC: Ethan Entwistle is content at his club (p.calm: no grievances while he's here).
  { const c = my(), p = c && !G.fixEthanCalm && c.squad.map(P).find(q => q && q.name === "Ethan Entwistle"); if (p) { G.fixEthanCalm = true; p.calm = c.id; p.unsettled = 0; p.payGrudge = 0; p.blocked = 0; delete p.mgrGrief; delete p.req; } }
  // (1.2.87) Porthgwarra FC: Ethan Entwistle's loyalty set to 0.85 (his own 0.65, plus the local academy lad's 0.2).
  { const c = my(), p = c && !G.fixEthanLoy && c.squad.map(P).find(q => q && q.name === "Ethan Entwistle"); if (p) { G.fixEthanLoy = true; p.loy = Math.round((.85 - acadLoy(p)) * 100) / 100; } }
  // (1.2.91) Porthgwarra FC: Louis Okafor settled again (no unrest, request or grudge carried over).
  { const c = my(), p = c && !G.fixLouisCalm && c.squad.map(P).find(q => q && q.name === "Louis Okafor"); if (p) { G.fixLouisCalm = true; p.unsettled = 0; p.payGrudge = 0; p.blocked = 0; p.req = 0; delete p.mgrGrief; } }
  // (1.2.90) Academy graduates in your squad: their contracts set to four years, as first professional deals now are.
  { const c = my(); if (c && !G.fixAcadYrs) { G.fixAcadYrs = true; for (const p of c.squad.map(P)) if (p && !p.acad && !p.loan && p.yAcad === c.id && (p.yrs || 0) < ACAD_PRO_YRS) p.yrs = ACAD_PRO_YRS; } }
  // (1.2.104) Ratings now take in each player's type: everyone's rating worked out afresh, once (potential moves with it).
  if (!G.typeRate) { G.typeRate = true; for (const p of Object.values(G.players)) if (p && p.at) { const was = p.ovr;
    if (!p.style && !p.restyled && !p.retrained && ARCHETYPES[p.pos] && ARCHETYPES[p.pos].length > 1) p.style = pick(ARCHETYPES[p.pos])[3];  // (1.2.104) random types
    setOvr(p); if (p.pot != null) p.pot = Math.max(p.ovr, p.pot + (p.ovr - was)); }
    for (const c of G.clubs) if (!isMine(c) && (!c.gone || c.abroad)) aiTypeFix(c); }  // AI managers start their first retrains now, not a year from now
  // (1.2.105) Porthgwarra FC: retrains made before 1.2.104 are reset. Each of those players gets his one retrain back and a
  // random type, like everyone else (a position change stays: he keeps the new position).
  { const c = my(); if (c && !G.fixRtReset && c.name === "Porthgwarra FC" && G.typeRate) { G.fixRtReset = true; const ids = new Set([8454, 15603, 17403, 16411, 14204, 12934, 12077, 17326, 14315, 20919, 18357]);
    for (const id of c.squad) { const p = G.players[id]; if (!p || !ids.has(p.id) || p.rt) continue; const was = p.ovr; delete p.restyled; delete p.retrained; delete p.rtPen;
      if (ARCHETYPES[p.pos] && ARCHETYPES[p.pos].length > 1) p.style = pick(ARCHETYPES[p.pos])[3]; setOvr(p); p.pot = Math.max(p.ovr, p.pot + (p.ovr - was)); } } }
  /* (1.2.108) Porthgwarra FC: Tobias Dahl was signed outright from Sporting Caone by mistake (the loan was meant). The
     transfer is undone (the fee back, the amortisation so far reversed, the deal struck from the books) and he joins on
     loan instead, his club paying all his wages. */
  { const c = my(), p = c && !G.fixDahl && c.squad.map(P).find(q => q && q.name === "Tobias Dahl" && !q.loan && q.joinR && q.joinR.fee > 0);
    const from = p && G.clubs.find(k => k.name === "Sporting Caone");
    if (p && from) { G.fixDahl = true; const fee = p.joinR.fee, T = G.tlog || [], inn = T.find(m => m.id === p.id && m.kind === "in");
      if (p.am) { const done = p.am.fee - p.am.book; if (c.fin && done > 0) c.fin.amort = Math.max(0, (c.fin.amort || 0) - done); }
      // the wages paid him since he signed (he was on the full wage): back too
      { const ns = (G.newSign || []).find(x => x.pid === p.id), wk = ns && /wk (\d+)/.exec(ns.w || ""), n = wk && G.phase === "summer" && /Pre-season/.test(ns.w) ? Math.max(0, G.week - +wk[1]) : 0;
        const back = Math.round(p.wage / YEAR_TICKS() * n); if (back > 0) { c.cash += back; if (c.fin) c.fin.wages = Math.max(0, (c.fin.wages || 0) - back); } }
      delete p.am; c.cash += fee; book("buys", -fee); c.spentT = Math.max(0, (c.spentT || 0) - fee);
      if (from.abroad) { from.tb = tbOf(from) - fee * .5; from.fsold = Math.max(0, (from.fsold || 0) - fee); } else { from.tnet = (from.tnet || 0) - fee; from.tsold = (from.tsold || 0) - fee; from.tb = tbOf(from) - fee * .5; }
      NEXT_FEE = 0; moveTo(p, from); p.tx.pop(); p.hist.pop(); const tx = p.tx[p.tx.length - 1]; if (tx && tx[3] === c.id && tx[2] === from.id) { p.tx.pop(); p.hist.pop(); }
      p.wage = aiWage(p, from); p.yrs = aiYears(p, from); delete p.joinR; delete p.keen; delete p.payLog;
      G.tlog = T.filter(m => m !== inn); G.newSign = (G.newSign || []).filter(x => x.pid !== p.id);
      const ok = loanIn(p, from, 0, "suggestion") !== false; syncReg(c);
      news(ok ? `Correction: Tobias Dahl joins on loan from Sporting Caone, not on a permanent deal. The ${money(fee)} fee is back in the club's account, and Sporting Caone pay all his wages.` : `Correction: the permanent deal for Tobias Dahl is undone and the ${money(fee)} fee is back, but the loan couldn't be made: you're at the limit for loan players.`, true); } }
  // (1.2.111) Players you signed after their old club retrained them get their retrain back.
  { const c = my(); if (c && !G.fixRtNewClub) { G.fixRtNewClub = true; for (const id of c.squad) { const p = G.players[id]; if (!p || p.rt) continue; if (p.restyled && p.restyled.ai) delete p.restyled;
      if ((p.restyled || p.retrained) && p.joinR && (p.restyled || p.retrained).y < p.joinR.y) { delete p.restyled; delete p.retrained; } } } }
  /* (1.2.126) Crossing, and the new rating weights. Every outfield player gets a crossing figure, from his passing,
     technique and dribbling with his own variation; where crossing now counts in his rating (full-backs, wingers) it's
     set so his rating doesn't jump on the day. Then everyone's rating is worked out the new way (potential moves with it). */
  if (!G.rate2) { G.rate2 = true;
    for (const p of Object.values(G.players)) { if (!p || !p.at) continue; const was = p.ovr;
      if (p.pos !== "GK" && p.at.cro == null) { const base = clamp(Math.round(((p.at.pas + p.at.tec + p.at.dri) / 3 + normal() * 5) * 2) / 2, 1, 100); p.at.cro = base;
        const r0 = rawRole(p, p.pos); p.at.cro = base + 1; const slope = rawRole(p, p.pos) - r0; p.at.cro = base;
        if (slope > .01 && was != null) p.at.cro = clamp(Math.round((base + clamp((was - r0) / slope, -15, 15)) * 2) / 2, 1, 100); }
      setOvr(p); if (was != null && p.pot != null) p.pot = Math.max(p.ovr, p.pot + (p.ovr - was));
      // Your players whose rating went down get their retrain back, even if they've already had one.
      if (was != null && p.club === G.club && !p.rt && r20(p.ovr) < r20(was)) { delete p.restyled; delete p.retrained; } } }
  // (1.2.127) Shadow strikers: pace now counts. Attacking midfielders' ratings are worked out again (potential moves with it);
  // yours that go down get their retrain back.
  if (!G.rate3) { G.rate3 = true; for (const p of Object.values(G.players)) { if (!p || !p.at || p.pos !== "AM") continue; const was = p.ovr; setOvr(p);
      if (was != null && p.pot != null) p.pot = Math.max(p.ovr, p.pot + (p.ovr - was));
      if (was != null && p.club === G.club && !p.rt && r20(p.ovr) < r20(was)) { delete p.restyled; delete p.retrained; } } }
  /* (1.2.128) Retrains back, properly: your players whose rating is lower under the new weights (1.2.126-127) than it
     would be under the old ones, by any amount, get their retrain back (the old check only counted a drop in the 1-20 figure). */
  if (G.club != null && !G.rtback2) { G.rtback2 = true;
    const OW = { GK: { ss: .4, han: .2, aer: .15, dis: .1, cmp: .15 }, CB: { tac: .25, mar: .25, hea: .2, str: .15, pac: .1, cmp: .05 },
      FB: { pac: .22, tac: .2, mar: .15, sta: .15, pas: .14, dri: .14 }, DM: { tac: .25, pas: .2, mar: .15, sta: .15, str: .1, vis: .1, cmp: .05 },
      CM: { pas: .25, vis: .18, tec: .15, sta: .15, tac: .12, cmp: .15 }, AM: { vis: .22, pas: .18, tec: .2, dri: .18, fin: .12, cmp: .1 },
      W: { pac: .25, dri: .25, tec: .15, pas: .12, fin: .1, sta: .13 }, ST: { fin: .3, cmp: .18, pac: .14, hea: .12, dri: .12, str: .14 } };
    const OK = { OFB: ["pac", "sta", "dri"], DLP: ["pas", "vis", "cmp"], DES: ["tac", "pac", "sta"], DW: ["pac", "dri"], WPM: ["pas", "vis", "tec"], SHS: ["fin", "cmp"] };
    const OC = { GK: 1.6, CB: 2, FB: 1.6, DM: 1.6, CM: 1.75, AM: 1.75, W: 1.95, ST: 1.95 };
    const old = p => { const W = OW[p.pos]; let r = 0; for (const k in W) r += (p.at[k] ?? 30) * W[k];
      const list = ARCHETYPES[p.pos]; if (list && list.length > 1) { let sum = 0, best = -1e9, mine = null;
        for (const x of list) { const ks = OK[x[3]] || x[1]; let t = 0; for (const k of ks) t += (p.at[k] ?? 0) - (W[k] ? 3 : -11); t /= ks.length; sum += t; if (t > best) best = t; if (p.style && x[3] === p.style) mine = t; }
        r += .5 * ((mine ?? best) - sum / list.length) - OC[p.pos]; }
      return r; };
    for (const id of my().squad) { const p = G.players[id]; if (!p || !p.at || p.rt || !(p.restyled || p.retrained)) continue;
      if (rawRole(p, p.pos) < old(p) - .25) { delete p.restyled; delete p.retrained; } } }
  // (1.2.132) Academy players you approached from other clubs get their retrain back (that signing skipped it).
  if (G.club != null && !G.fixRtAcad) { G.fixRtAcad = true; for (const id of my().squad) { const p = G.players[id]; if (!p || p.rt || p.yAcad !== G.club) continue;
      if (p.restyled && p.restyled.ai) delete p.restyled; } }  // AI clubs only retrain types
  // (1.2.138) An academy-only career that hasn't kicked a ball: its founding squad becomes local lads aged 16-18.
  if (G.club != null && G.acadOnly && !G.acadKids1) { G.acadKids1 = true; const c = my();
    if (G.phase === "summer" && !(G.history || []).length && c.squad.every(id => { const p = P(id); return p && !p.tot[0] && !p.s.app; })) { acadFounders(c); syncReg(c); G.depth = {}; } }
  // (1.2.138) Porthgwarra United (academy only): the new 10,000 ground cut to 1,000 before a ball is kicked (each stand in proportion).
  if (G.club != null && !G.fixPU1k) { const c = my(), S = c.fac.stadium;
    if (c.name === "Porthgwarra United" && G.acadOnly && S.own && S.cap === 10000 && S.opened === G.year && !(G.history || []).length) { G.fixPU1k = true;
      const k0 = S.cap; for (const k in S.stands) S.stands[k].cap = Math.round(S.stands[k].cap * 1000 / k0 / 10) * 10; syncCap(S); c.cap = capacity(c);
      news(`${S.name} is scaled down to ${S.cap.toLocaleString("en-GB")} before its first season: smaller stands, and much lower upkeep.`, true); } }
  // (1.2.139) Porthgwarra United: the manager appointed by mistake this pre-season leaves at no cost (any compensation paid for him comes back).
  if (G.club != null && !G.fixPUmgr) { const c = my(), s = c.staff.manager;
    if (c.name === "Porthgwarra United" && s && s.since === G.year && G.phase === "summer" && !(G.history || []).length) { G.fixPUmgr = true;
      const n = (G.news || []).find(x => x.y === G.year && x.t.includes(`in compensation to bring ${s.name} in`)), m = n && n.t.match(/£([\d.,]+)(k|M)?/);
      const fee = m ? Math.round(parseFloat(m[1].replace(/,/g, "")) * (m[2] === "M" ? 1e6 : m[2] === "k" ? 1e3 : 1)) : 0;
      if (fee) spend("staff", -fee);
      c.staff.manager = null; news(`Correction: ${s.name}'s appointment as manager is cancelled at no cost to the club${fee ? ` (the ${money(fee)} compensation is refunded)` : ""}. The job is vacant.`, true); } }
  if (G.club != null && G.acadOnly) { my().budget.transfer = 0; my().budget.scout = 0; }  // (1.2.140) academy only: always zero
  // (1.2.140) Porthgwarra United: the founding lads asked for pay rises straight away. Any granted are undone, everyone is on
  // £20 a week, and nobody asks for a rise for two years.
  if (G.club != null && !G.fixPUpay) { const c = my();
    if (c.name === "Porthgwarra United" && G.acadOnly && G.year === 2026) { G.fixPUpay = true;
      for (const p of c.squad.map(P).filter(p => p && !p.acad)) { const was = p.wage; p.wage = 20 * 52; if (was !== p.wage) logPay(p, was, "contract reset"); p.payFreeze = G.year + 2; p.dealY = G.year; p.unsettled = 0; p.payGrudge = 0; delete p.payY; }
      const ids = new Set(c.squad); G.inbox = G.inbox.filter(m => !(m.key === "raise" && !m.done && m.data && ids.has(m.data.pid)));
      news("Correction: every player is back on £20 a week (any pay rises undone), and nobody will ask for a rise for two years.", true); } }
  // (1.2.140) Porthgwarra United: £20k put back into the club (what the mistaken pay rises and appointment cost).
  if (G.club != null && !G.fixPUcash) { const c = my(); if (c.name === "Porthgwarra United" && G.acadOnly && G.year === 2026) { G.fixPUcash = true; c.cash += 20000; news("Correction: £20k is put back into the club's account.", true); } }
  // (1.2.141) Porthgwarra United: nobody unhappy about wages (grudges cleared, requests to leave over pay withdrawn).
  if (G.club != null && !G.fixPUhappy) { const c = my(); if (c.name === "Porthgwarra United" && G.acadOnly && G.year <= 2027) { G.fixPUhappy = true; const ids = new Set(c.squad);
      for (const p of c.squad.map(P).filter(Boolean)) { p.payGrudge = 0; p.unsettled = 0; p.blocked = 0; if (p.req) { p.req = 0; if (p.list && listWho(p) !== "you") p.list = false; } if (!p.acad) p.payFreeze = Math.max(p.payFreeze || 0, 2028); }
      G.inbox = G.inbox.filter(m => !(!m.done && ["treq", "keepTerms", "raise"].includes(m.key) && m.data && ids.has(m.data.pid)));
      news("Correction: the squad's wage grievances are cleared; nobody is unhappy about pay.", true); } }
  // (1.2.141) Porthgwarra United: everyone promoted on a first professional contract goes onto £20 a week (no rise asked for until 2028).
  if (G.club != null && !G.fixPUpro) { const c = my(); if (c.name === "Porthgwarra United" && G.acadOnly) { G.fixPUpro = true; const fixed = [];
      for (const p of c.squad.map(P).filter(p => p && !p.acad && (p.payLog || []).some(x => x.why === "first professional contract"))) { const was = p.wage; if (was > 20 * 52) { p.wage = 20 * 52; logPay(p, was, "contract reset"); fixed.push(p.name); } p.payFreeze = Math.max(p.payFreeze || 0, 2028); p.payGrudge = 0; }
      if (fixed.length) news(`Correction: first professional contracts are £20 a week: ${fixed.join(", ")} move onto it.`, true); } }
  // (1.2.141) Porthgwarra United: everyone on £20 a week keeps it until his contract ends (then renews at the going rate).
  if (G.club != null && !G.fixPUfreeze) { const c = my(); if (c.name === "Porthgwarra United" && G.acadOnly) { G.fixPUfreeze = true;
      for (const p of c.squad.map(P).filter(p => p && !p.acad && p.wage <= 20 * 52)) { if (p.yrs > 3 && (p.payLog || []).some(x => x.why === "first professional contract" && x.y === G.year)) p.yrs = 3; p.payFreeze = G.year + Math.max(1, p.yrs || 1); } } }  // this summer's first contracts: three years, as from now on
  // (1.2.142) No club comes for a head of medical (AI clubs don't have one): any such approach is withdrawn.
  if (G.club != null && G.acadOnly) G.inbox = G.inbox.filter(m => !(m.key === "poach" && !m.done && m.data && m.data.role === "med"));
  // (1.2.143) A documentary agreed under 1.2.142 already brought its supporters at once: it doesn't bring them again when it airs.
  if (G.docu && G.docuAired == null && (G.news || []).some(n => /and the series brings about/.test(n.t))) G.docuAired = G.docu;
  // (1.2.143) A documentary fee booked under ventures & events (1.2.142) moves to its own line, media deals.
  if (G.club != null && !G.docuFin1) { G.docuFin1 = true; const c = my(), n = (G.news || []).find(x => x.y === G.year && /The streaming service pays £([\d.,]+)(k|M)?/.test(x.t));
    if (n && G.docu === G.year && c.fin) { const m = n.t.match(/pays £([\d.,]+)(k|M)?/), fee = Math.round(parseFloat(m[1].replace(/,/g, "")) * (m[2] === "M" ? 1e6 : m[2] === "k" ? 1e3 : 1));
      if ((c.fin.events || 0) >= fee && !(c.fin.media > 0)) { c.fin.events -= fee; c.fin.media = (c.fin.media || 0) + fee; } } }
  // (1.2.145) Porthgwarra United: Lewis Denton back from AFC Aldton (if he went), on £20 a week for three years; the compensation goes back.
  if (G.club != null && !G.fixDenton) { const c = my(), p = c && c.name === "Porthgwarra United" && Object.values(G.players).find(q => q && q.name === "Lewis Denton");
    if (p) { G.fixDenton = true;
      if (p.club !== c.id && p.club >= 0) { const x = CL(p.club), n = (G.news || []).find(t => /Lewis Denton/.test(t.t) && /compensation/.test(t.t) && x && t.t.includes(x.name)), m = n && n.t.match(/£([\d.,]+)(k|M)?/);
        const comp = m ? Math.round(parseFloat(m[1].replace(/,/g, "")) * (m[2] === "M" ? 1e6 : m[2] === "k" ? 1e3 : 1)) : 0;
        leaveClub(p); moveTo(p, c); registerNew(p, c, true); if (comp) { earn("sales", -comp); if (x && x.cash != null) x.cash += comp; }
        news(`Correction: Lewis Denton returns from ${x ? x.name : "his new club"}${comp ? ` and the ${money(comp)} compensation goes back` : ""}.`, true); }
      if (p.club === c.id) { const was = p.wage; p.acad = false; p.wage = 20 * 52; p.yrs = 3; p.dealY = G.year; p.payFreeze = G.year + 3; if (was !== p.wage) logPay(p, was, "contract reset"); } } }
  // (1.2.146) Porthgwarra United: Liam Brook back from AFC Elmdale (the talk failed with no chance to offer better terms):
  // £20 a week for three years, and the compensation goes back.
  if (G.club != null && !G.fixBrook) { const c = my(), p = c && c.name === "Porthgwarra United" && Object.values(G.players).find(q => q && q.name === "Liam Brook");
    if (p) { G.fixBrook = true;
      if (p.club !== c.id && p.club >= 0) { const x = CL(p.club), n = (G.news || []).find(t => /Liam Brook/.test(t.t) && /compensation/.test(t.t) && x && t.t.includes(x.name)), m = n && n.t.match(/£([\d.,]+)(k|M)?/);
        const comp = m ? Math.round(parseFloat(m[1].replace(/,/g, "")) * (m[2] === "M" ? 1e6 : m[2] === "k" ? 1e3 : 1)) : 0;
        leaveClub(p); moveTo(p, c); registerNew(p, c, true); if (comp) { earn("sales", -comp); if (x && !x.abroad) { x.tb = tbOf(x) + comp; x.tnet = (x.tnet || 0) + comp; x.tsold = (x.tsold || 0) + comp; } }
        news(`Correction: Liam Brook returns from ${x ? x.name : "his new club"}${comp ? `, and the ${money(comp)} compensation goes back` : ""}.`, true); }
      if (p.club === c.id) { const was = p.wage; p.acad = false; p.wage = 20 * 52; p.yrs = 3; p.dealY = G.year; p.payFreeze = G.year + 3; if (was !== p.wage) logPay(p, was, "contract reset"); } } }
  // (1.2.147) Porthgwarra United: a one-off trial day for goalkeepers (only one in the squad): two local lads join the academy.
  if (G.club != null && !G.fixPUgk) { const c = my(); if (c.name === "Porthgwarra United" && G.acadOnly && c.fac.acad.lvl) { G.fixPUgk = true;
      gkTrial(c); } }
  // (1.2.148) A lad from your own academy (18 or under) doesn't complain about ambition: any such transfer request is withdrawn.
  if (G.club != null) { const c = my(); for (const m of G.inbox) { if (m.done || m.key !== "treq" || !m.data) continue; const p = G.players[m.data.pid];
      if (p && p.club === c.id && p.yAcad === c.id && p.age <= 18 && /ambition/.test(m.body || "") && !/wages|manager|playing/.test(m.body || "")) { m.done = true; m.answer = "withdrawn: he's happy at his academy club"; p.req = 0; p.unsettled = 0; if (p.list && listWho(p) !== "you") p.list = false; } } }
  // (1.2.152) Porthgwarra United: a one-off chance to sign new sponsors in season (for the rest of this season).
  if (G.club != null && !G.fixPUcomm) { const c = my(); if (c.name === "Porthgwarra United") { G.fixPUcomm = true; if (G.phase === "season") { G.commExtra = { y: G.year };
        addMsg({ type: "info", title: "Commercial window open (one-off)", body: "You can ask for offers and sign or replace sponsors for the rest of this season.", go: "comm", goL: "Commercial" }); } } }
  // (1.2.153) Porthgwarra United: Luke Ramsden and Luke Sutcliffe, released in the 2035 summer, come back on new
  // contracts at the going rate (3 years).
  if (G.club != null && !G.fixPUrel35) { const c = my(); if (c.name === "Porthgwarra United") { G.fixPUrel35 = true; const back = [];
      for (const nm of ["Luke Ramsden", "Luke Sutcliffe"]) { const p = Object.values(G.players).find(q => q && q.name === nm && (q.hist || []).some(h => h[1] === c.short)); if (!p || p.club === c.id || p.retired) continue;
        if (p.club >= 0) leaveClub(p); moveTo(p, c); registerNew(p, c, true); const was = p.wage; p.acad = false; p.wage = Math.round(demandWage(p, c) / 100) * 100; p.yrs = 3; p.dealY = G.year; p.expiring = false; logPay(p, was, "contract renewal"); back.push(`${p.name} (${pw(p.wage)})`); }
      if (back.length) news(`Correction: ${back.join(" and ")} ${back.length > 1 ? "are" : "is"} back on ${back.length > 1 ? "new three-year contracts" : "a new three-year contract"}.`, true); } }
  // (1.2.156) Porthgwarra United: as last season's Continental Shield winners, into this season's Shield. Before the draw,
  // they're added to the entrants; during the group stage they take the place (and record) of the weakest foreign entrant.
  if (G.club != null && !G.fixPUcs) { const c = my(); if (c.name === "Porthgwarra United") { const K = G.cont && G.cont.CS, inCC = G.cont && G.cont.CC && G.cont.CC.teams.includes(c.id);
      if (inCC || (K && K.teams.includes(c.id))) G.fixPUcs = true;
      else if (!K && G.qual && G.qual.y === G.year) { G.fixPUcs = true; if (!G.qual.CS.includes(c.id)) G.qual.CS.push(c.id); news(`As holders, ${c.name} are in this season's Continental Shield.`, true); }
      else if (K && K.win == null) { G.fixPUcs = true;
        // Who to replace: in the group stage the weakest foreign entrant; in the knockouts the weakest foreign club still in.
        const RD = K.round >= 0 ? K.ko[K.round] : null, alive = RD ? RD.ties.flatMap(t => t.w != null ? [t.w] : [t.h, t.a]) : K.teams;
        const out = alive.filter(id => CL(id).abroad).sort((a, b) => CL(a).lvl - CL(b).lvl)[0];
        if (out != null) { const sw = id => id === out ? c.id : id; K.teams = K.teams.map(sw); K.groups = K.groups.map(g => g.map(sw)); for (const r of K.gres) { r.h = sw(r.h); r.a = sw(r.a); }
          for (const R0 of K.ko) if (R0) for (const t of R0.ties) { t.h = sw(t.h); t.a = sw(t.a); if (t.w != null) t.w = sw(t.w); }
          earn("prize", CONT.CS.join); const g = K.groups.findIndex(x => x.includes(c.id));
          news(`As holders, ${c.name} take their place in the Continental Shield${RD ? ` in the ${RD.n.toLowerCase()}` : `: Group ${"ABCDEFGH"[g]}`}, in place of ${CL(out).name}${RD || K.md ? ", with their results so far" : ""}.`, true); } } } }
  // (1.2.175) Lundy FC: the academy upkeep missed for 2026-27 to 2029-30 (the free academy box wasn't ticked), charged once.
  if (G.club != null && !G.fixLundyAcad) { G.fixLundyAcad = true; const c = my();
    if (c.name === "Lundy FC" && G.acadOnly && !G.acadFreeAll) { const n = (G.history || []).filter(h => h.y >= 2026 && h.y < G.year).length, amt = Math.round(facUpkeep("acad", Math.max(1, c.fac.acad.lvl)) * n);
      if (amt > 0) { spend("fac", amt); news(`Correction: ${money(amt)} of academy upkeep the club should have paid over the last ${n} seasons has been charged.`, true); } } }
  // (1.2.176) Lundy FC: the 2029-30 series (a promotion season) came before second-series offers existed; the offer, once.
  if (G.club != null && !G.fixLundyDocu) { G.fixLundyDocu = true; const c = my();
    if (c.name === "Lundy FC" && G.docu === 2029 && G.year === 2030 && G.phase === "summer") { const fee = Math.round((DOCU_FEE[c.tier] || 25000) * 1.5 / 1000) * 1000;
      addChoice("docuAgain", "The streaming service wants another series", `The ${seasonLabel(2029)} series was a huge hit (promotion made for great television), and they want to film again this season. They'd pay ${money(fee)}, half as much again as a first series at this level. More new supporters when it airs; the manager won't be pleased to have the cameras back.`, ["Let them film", "Decline"], { fee }, 0); } }
  // (1.2.181) Depth charts for the flanks: your full-back and winger orders become left and right lists (same order, players on their stronger side first).
  if (!G.depthSides) { G.depthSides = true;
    for (const [b, l, r] of [["FB", "LB", "RB"], ["W", "LW", "RW"]]) for (const T of [G.depth, G.depthX, G.depthCards, G.depthOpen]) { if (!T || T[b] == null) continue;
      if (Array.isArray(T[b])) { for (const [k, sd] of [[l, "L"], [r, "R"]]) T[k] = T === G.depth ? T[b].slice().sort((x, y) => (G.players[x] ? sidePen(G.players[x], sd) : 0) - (G.players[y] ? sidePen(G.players[y], sd) : 0)) : T[b].slice(); }
      else { T[l] = T[b]; T[r] = T[b]; } delete T[b]; } }
  // (1.2.185) Lundy FC: this summer's pitch re-lay moves from Construction to its own line.
  if (G.club != null && !G.fixLundyPitch) { G.fixLundyPitch = true; const c = my(), f = c.fin || {};
    if (c.name === "Lundy FC" && G.year === 2031 && c.fac.stadium.relay && (f.build || 0) >= 283000) { f.build -= 283000; f.pitch = (f.pitch || 0) + 283000; } }
  /* (1.2.187) One-off you asked for: Lundy's automatic summer re-lay (the pitch was at 77, above the new 60 line) refunded in full. */
  if (G.club != null && !G.fixLundyRelay) { G.fixLundyRelay = true; const c = my(), f = c.fin || {}, S = c.fac.stadium;
    if (c.name === "Lundy FC" && G.year === 2031) { c.cash += 283000; f.pitch = Math.max(0, (f.pitch || 0) - 283000);
      if (S.relay) { delete S.relay; S.pitch = Math.max(S.pitch, 77); }
      news("The summer pitch re-lay is cancelled and its £283k refunded: the pitch didn't need it.", true); } }
  /* (1.2.190) Everyone back in his own position: the players you'd added to other positions' depth charts come out. */
  if (G.club != null && !G.depthOwn) { G.depthOwn = true; delete G.depthX; }
  /* (1.2.194) One-off you asked for: Lucas Bramwell's deadline-day sale to Slovan Ostky (nobody answered the bid) is
     undone. He's back on the £24,900 a week he asked for, off the transfer list, and the £23.6M goes back. */
  if (G.club != null && !G.fixBramwell) { G.fixBramwell = true; const c = my(), p = G.players[21023], amt = 23650000;
    if (c.name === "Lundy FC" && p && /Bramwell/.test(p.name) && p.club === 287) {
      const h0 = (p.hist || []).filter(h => !(h[0] === G.year && h[1] !== "LFC")); leaveClub(p); moveTo(p, c); p.hist = h0; p.wage = 1295300; p.dealY = G.year; p.list = false; p.listBy = undefined; delete p.askP; p.req = 0; p.payGrudge = 0; p.unsettled = 0; p.yrs = Math.max(p.yrs || 0, 3);
      c.cash -= amt; c.fin.sales = (c.fin.sales || 0) - amt;
      G.tlog = (G.tlog || []).filter(m => !(m.id === p.id && m.kind === "out" && m.fee === amt));
      G.inbox = G.inbox.filter(m => !(m.type === "ach" && /Club-record sale/.test(m.title) && /Bramwell/.test(m.body)));
      if (G.achRec && G.achRec.feeOut === amt) delete G.achRec.feeOut;
      news(`Lucas Bramwell's move to Slovan Ostky is called off: he stays, on a new deal of £24,900 a week. The £23.6M goes back.`, true); } }
  if (!G.payStart) { G.payStart = true; if (G.club != null) logStart(); }  // (1.2.210) deals players were already on go into contract history
  // (1.2.215) Division pay rates: from what clubs can pay for their squads, not from the starting contracts (which left the
  // First Division's going rate a third too low). New contracts only; existing wages stand.
  if (!G.payRate2 && G.wBase) { G.payRate2 = true; for (let t = 1; t <= 7; t++) { const cs = G.clubs.filter(c => !c.gone && !c.abroad && !isMine(c) && c.tier === t); if (cs.length < 6) continue;
    const g = cs.map(c => WAGE_SHARE[t] * aiIncome(c) / Math.max(1, aiGoRate(c, true))).sort((a, b) => a - b), w = Math.round(clamp(g[g.length >> 1], .3, 4) * 1000) / 1000;
    G.wInf[t] = G.wBase[t] = w; for (const c of cs) c.pay = Math.round(payLevel(c) * 100) / 100; } G.tierW = null; }
  // (1.2.217) The Championship's wage target came down from 85% of income to 75%: its going rate comes down with it.
  if (!G.chWage75 && G.wBase) { G.chWage75 = true; const k = .75 / .85; G.wInf[2] = Math.round(G.wInf[2] * k * 1000) / 1000; G.wBase[2] = Math.round(G.wBase[2] * k * 1000) / 1000; G.tierW = null; }
  // (1.2.219) Academy choices about a player who's since left the academy (promoted, sold, released) lapse.
  for (const m of G.inbox || []) if ((m.key === "acadPoach" || m.key === "acadLeave") && !m.done && m.data) { const p = G.players[m.data.pid]; if (!p || !p.acad || p.club !== G.club) { m.done = true; m.answer = "lapsed: he's not in the academy now"; } }
  // (1.2.220) A save from before summer stories, in pre-season: your players' stories this summer arrive in week 2.
  if (!G.sumRan && G.club != null) { G.sumRan = true; if (G.phase === "summer" && G.week <= 1) G.sumOnce = G.year; }
  // (1.2.222) First professional contracts run four years: your graduates of the last two summers go up to four years left.
  if (!G.pro4 && G.club != null) { G.pro4 = true; const fixed = [];
    for (const p of my().squad.map(P)) { if (!p || p.acad || p.club !== G.club) continue; const L = (p.payLog || []).filter(x => x.why === "first professional contract").pop();
      if (!L || L.y < G.year - 1 || (p.payLog || []).some(x => x.y >= L.y && x !== L && ["new deal", "contract renewal"].includes(x.why))) continue;
      if (p.yrs < ACAD_PRO_YRS) { fixed.push(`${p.name} ${p.yrs}→${ACAD_PRO_YRS}`); p.yrs = ACAD_PRO_YRS; p.expiring = false; } }
    if (fixed.length) news(`Academy graduates' contracts extended to four years: ${fixed.join(", ")}.`, true); }
  // (1.2.223) Lundy FC: Victor Goossens's renewal (pre-season 2035, pressed by mistake) undone: his contract has ended again.
  if (!G.undoVG && G.club != null) { G.undoVG = true; const c = my(), m = c.staff && c.staff.manager;
    if (/Lundy/.test(c.name) && m && m.name === "Victor Goossens" && G.year === 2035 && G.phase === "summer" && m.yrs === 3) { m.yrs = 0; m.expiring = true;
      G.news = G.news.filter(n => !(n.y === 2035 && /^Victor Goossens signs a new three-year contract/.test(n.t))); news("Victor Goossens's new contract is undone: his contract as manager has ended. Renew it from the Staff page within the summer or he goes.", true); } }
  // (1.2.224) The turned-18 choice said "2 years"; the contract was always four. Its wording in waiting messages fixed.
  for (const m of G.inbox || []) { if (m.key === "turn18" && m.opts && m.opts[0]) m.opts[0] = m.opts[0].replace(/, 2 years\)$/, `, ${ACAD_PRO_YRS} years)`); if (m.key === "turn18" && typeof m.answer === "string") m.answer = m.answer.replace(/, 2 years\)$/, `, ${ACAD_PRO_YRS} years)`); }
  // (1.2.230) A one-off: three good summer stories to balance a bad summer.
  if (!G.sumGood && G.club != null) { G.sumGood = true; try { summerGood(3); } catch (e) { console.error("summerGood", e); } }
  // (1.2.231) This summer's stories from before the card showed what moved: read it back from the story.
  for (const p of Object.values(G.players)) { const S = p.sum; if (!S || S.m || S.y !== G.year) continue; S.m = [];
    const d = /\(([+-]\d+)\)/.exec(S.t); if (d) S.m.push(["Rating", r20(p.ovr) - +d[1], r20(p.ovr)]);
    const sp = /with an? (.+?) specialist/.exec(S.t), k = sp && Object.keys(ATTR).find(k => ATTR[k].toLowerCase() === sp[1]); if (k) S.m.push([ATTR[k], 0, 1, true]);
    if (/potential has grown/.test(S.t)) S.m.push(["Potential", 0, 1, true]); }
  // (1.2.238) "he's could go either way" in open offers.
  for (const m of G.inbox) if (m.body && m.body.includes("Right now he's ")) m.body = m.body.replace("Right now he's could", "Right now he could").replace("Right now he's ", "Right now he is ");
  // (1.2.241) A one-off reroll of this summer's stories for your players: in pre-season week 3 (now, if that's passed).
  if (!G.sumRr && G.club != null) { G.sumRr = true; G.sumMin1 = true;
    if (G.phase === "summer" && G.week >= 2) { try { summerReroll(G.week); } catch (e) { console.error("summer reroll", e); } } else if (G.phase === "summer") G.sumRrY = G.year; }
  // (1.2.240) A one-off: no story at your club this summer (and none still to come): one now.
  if (!G.sumMin1 && G.club != null) { G.sumMin1 = true; if (G.phase === "summer" && G.sumDue !== G.year && G.week >= 1) try { summerAtLeastOne(G.week); } catch (e) { console.error("summer min", e); } }
  // (1.2.243) Lundy FC, summer 2029: Jay Varley and Elliot Barstow (sold) lose their "worked hard all summer" stories;
  // two of your starters get one instead.
  if (!G.fixVB && G.club != null && my().name === "Lundy FC" && G.year === 2029 && G.phase === "summer") { G.fixVB = true; const gone = [];
    for (const p of Object.values(G.players)) if (p && /^(Jay Varley|Elliot Barstow)$/.test(p.name) && p.sum && p.sum.y === 2029 && /Worked hard/.test(p.sum.t)) { delete p.sum; gone.push(p);
      G.inbox = G.inbox.filter(m => !(m.pid === p.id && /worked hard all summer/.test(m.title || ""))); G.news = G.news.filter(x => !(x.t.startsWith(p.name + " has worked hard all summer"))); }
    if (gone.length) { const xi = new Set(pickXI(my()).map(o => o.p.id)); try { summerGood(gone.length, gone.map(() => "work"), xi); } catch (e) { console.error("fixVB", e); } } }
  // (1.2.244) Your first season as owner, for a club with an old founding year: the earliest season in your history.
  if (G.club != null && my().ownedFrom == null && my().ownStart == null) { const H = (G.history || []).filter(h => h.club === my().name), y0 = H.length ? Math.min(...H.map(h => h.y)) : G.year; my().ownStart = Math.max(my().founded || 0, y0); }
  // (1.2.246) A one-off: your manager gets back the trust he lost this season and last over player sales.
  if (!G.mgrSaleBack && G.club != null) { G.mgrSaleBack = true; const s = staffOf("manager");
    if (s && s.tlog) { let back = 0; for (const e of s.tlog) if ((e.y === G.year || e.y === G.year - 1) && /first-choice players/.test(e.k) && e.d < 0) { back -= e.d; e.d = 0; }
      if (back >= 1) { s.trust = clamp(s.trust + back, 0, 100); news(`${s.name} accepts that the players who left were too good to keep at this level: ${pr(s, "his")} trust in you recovers (+${Math.round(back)}).`); } } }
  // (1.2.249) Lundy FC: Gareth Mulder switches to possession football in a 3-5-2 (the owner's request).
  if (!G.fixMulder && G.club != null && my().name === "Lundy FC") { const s = staffOf("manager"); if (s && s.name === "Gareth Mulder") { G.fixMulder = true; s.phil = "possession"; s.form = "3-5-2"; news(`${s.name} switches to possession football in a 3-5-2.`); } }
  // (1.2.257) One-off: Malcolm Gilmore (Lundy FC academy) becomes a central midfielder, a playmaker, at the same rating.
  if (G.club != null && !G.fixGilmore) { G.fixGilmore = true; const c = my(), p = c.name === "Lundy FC" && c.squad.map(P).find(q => q && q.name === "Malcolm Gilmore");
    if (p && p.pos === "AM") { const was = p.ovr, pot = p.pot, raw = rawRole(p, "AM"); p.pos = "CM"; p.style = "PM"; delete p.rt;
      const d = raw - rawRole(p, "CM"), ks = Object.keys(POS_W.CM), wsum = sum(ks, k => POS_W.CM[k]) || 1; for (const k of ks) p.at[k] = clamp(rh(p.at[k] + d / wsum), 1, 100);
      setOvr(p); p.pot = Math.max(p.ovr, pot + (p.ovr - was)); for (const role in G.depth || {}) G.depth[role] = G.depth[role].filter(id => id !== p.id);
      news(`Malcolm Gilmore moves to central midfield as a playmaker: rated ${r20(p.ovr)}.`); } }
  // (1.2.258) One-off: players who signed a new contract this year while a transfer request stood (Fraser Lewis-Potter) drop it.
  if (G.club != null && !G.fixReqDeal) { G.fixReqDeal = true; for (const p of my().squad.map(P)) if (p && p.req && p.dealY === G.year && (p.payLog || []).some(e => e.y === G.year && ["new deal", "contract renewal", "pay rise"].includes(e.why))) dropRequest(p); }
  // (1.2.259) One-off (Lundy FC, summer 2043): undo the fallout of the manager's exit: this summer's transfer requests
  // withdrawn, nobody unsettled or grieving, morale back up.
  if (G.club != null && !G.fixLundyGrief) { const c = my(); if (c.name === "Lundy FC" && G.year === 2043) { G.fixLundyGrief = true; const back = [];
    for (const p of c.squad.map(P)) { if (!p) continue; delete p.mgrGrief; p.unsettled = 0; p.blocked = 0; p.payGrudge = 0;
      if (p.req) { back.push(p.name); const byReq = listWho(p) === "req"; p.req = 0; if (byReq) p.list = false; delete p.strike; delete p.struck; delete p.reqK; delete p.reqN; } }
    for (const m of G.inbox) if (!m.done && m.key === "treq") { m.done = true; m.answer = "withdrawn"; }
    c.morale = Math.max(c.morale || 55, 65); c.sf = Math.max(c.sf || 0, 0); if (c.crisis && /lost the players|manager/.test(c.crisis.why || "")) delete c.crisis;
    news(`The dressing room settles${back.length ? `: ${back.join(", ")} withdraw${back.length === 1 ? "s his" : " their"} transfer request${back.length === 1 ? "" : "s"}` : ""}.`, true); } }
  // (1.2.262-263) Pay levels above the new ceilings come down to them: every AI contract in that division scaled to match.
  if (G.club != null && !G.fixWinfMax && G.wInf) { G.fixWinfMax = true; const cut = [];
    for (let t = 1; t <= 7; t++) { const w0 = G.wInf[t] || 1, mx = winfMax(t); if (w0 <= mx) continue; const k = mx / w0;
      for (const c of G.clubs) if (!c.gone && !c.abroad && !isMine(c) && c.tier === t) for (const id of c.squad) { const p = G.players[id]; if (p && !p.acad && !p.loan) p.wage = Math.max(1000, Math.round(p.wage * k / 100) * 100); }
      G.wInf[t] = mx; if (G.wBase) G.wBase[t] = Math.min(G.wBase[t] || 1, mx); cut.push(TIER_NAME[t]); }
    if (cut.length) { G.tierW = null; news(`The money at the top comes down: Premier Division TV and commercial income is scaled back, and pay across the ${cut.join(" and the ")} with it.`, true); } }
  // (1.2.260) One-off (Lundy FC, summer 2043): this summer's first professional contracts were at the full going rate; they're halved.
  if (G.club != null && !G.fixLundyPro) { const c = my(); if (c.name === "Lundy FC" && G.year === 2043 && !cheapPro(c)) { G.fixLundyPro = true; const L = [];
    for (const p of c.squad.map(P)) { if (!p) continue; const e = (p.payLog || []).find(x => x.why === "first professional contract" && x.y === 2043);
      if (!e || p.wage !== e.to || p.wage <= 2000) continue; const was = p.wage; p.wage = Math.max(1000, Math.min(Math.round(was * FIRST_PRO / 100) * 100, firstProWage(c, demandWage(p, c)))); logPay(p, was, "contract reset"); p.payGrudge = 0; L.push(`${p.name} ${pw(p.wage)}`); }
    if (L.length) news(`Correction: this summer's first professional contracts are halved: ${L.join(", ")}.`, true); } }
  // (1.2.261) One-off (Lundy FC, 2043): Chris Hollins gets Ian Ogden's development, 20.
  if (G.club != null && !G.fixHollinsDev) { const c = my(), m = c.staff.manager; if (c.name === "Lundy FC" && m && m.name === "Chris Hollins") { G.fixHollinsDev = true;
    let v = m.at.dev || 50; while (v < 99 && sr20(v) < 20) v++; m.at.dev = Math.max(m.at.dev || 0, v); news(`${m.name}'s development rating is now ${sr20(m.at.dev)}.`); } }
  // (1.2.264) One-off (Lundy FC): your players' contracts were signed at the old, inflated pay levels: nobody stays above
  // his going rate under the new ones (players already below it keep their deals). They accept it without a grievance.
  if (G.club != null && !G.fixMyWages && G.fixWinfMax) { const c = my(); if (c.name === "Lundy FC") { G.fixMyWages = true; const b0 = wageBill(c); let n = 0;
    for (const p of c.squad.map(P)) { if (!p || p.acad || (p.loan && p.loan.to === c.id)) continue; const go = Math.round(demandWage(p, c) / 100) * 100;
      if (p.wage > go) { const was = p.wage; p.wage = Math.max(1000, go); logPay(p, was, "contract reset"); p.payGrudge = 0; n++; } }
    if (n) news(`Correction: ${n} players' contracts come down to the new going rates: the wage bill falls from ${money(b0)} to ${money(wageBill(c))} a year.`, true); } }
  /* (1.2.268) Legends are harder to earn (much more of the fans' love, and eight seasons in the side). Those who still qualify keep it
     without a second announcement; your squad hears who no longer counts as a legend. */
  if (!G.legFix) { G.legFix = 1; const c = G.club != null ? G.clubs[G.club] : null, lost = [];
    for (const p of Object.values(G.players)) { if (!p || !p.love) continue;
      for (const cid of Object.keys(p.love)) { if (legendAt(p, +cid)) (p.legN ||= {})[cid] = 1;
        else if (c && +cid === c.id && p.love[cid] >= LEGEND && c.squad.includes(p.id)) lost.push(p.name); } }
    if (lost.length) news(`Club legend status is harder to earn now: eight seasons in the side, 400 games for the club and much more of the fans' love, which trophies, goals, assists and clean sheets all add to. For now, ${lost.join(", ")} ${lost.length > 1 ? "are fan favourites" : "is a fan favourite"} instead.`); }
  /* (1.2.270) Legends also need 400 games for the club: your players who were legends without them are fan favourites for now. */
  if (!G.legFix2) { G.legFix2 = 1; const c = G.club != null ? G.clubs[G.club] : null;
    const lost = c ? c.squad.map(P).filter(p => p && loveOf(p, c.id) >= LEG_BAR && seasonsAt(p, c.id) >= LEG_YRS && gamesAt(p, c.id) < LEG_GAMES) : [];
    if (lost.length) news(`Club legends now need 400 games for the club as well. ${lost.map(p => `${p.name} (${gamesAt(p, c.id)})`).join(", ")} ${lost.length > 1 ? "are fan favourites" : "is a fan favourite"} until then.`); }
  /* (1.2.271) Your club's Hall of Fame was filled under the old, easy rules. Each entry is checked again: a player still
     playing must meet today's rules (500 affection, eight seasons, 400 games for the club); a retired one needs 400 games
     and eight seasons here. The rest come off the list (they stay fan favourites). */
  if (!G.legFix3 && G.club != null) { G.legFix3 = 1; const c = my(), out = [];
    c.legends = (c.legends || []).filter(L => {
      const p = Object.values(G.players).find(q => q && q.name === L.name && (q.love || {})[c.id] != null);
      const ok = p ? legendAt(p, c.id) : (L.here ? L.here[0] >= LEG_GAMES : true) && (L.to - L.from + 1) >= LEG_YRS;
      if (!ok) out.push(L.name); return ok; });
    if (out.length) news(`Hall of Fame correction: under the new legend rules (eight seasons, 400 games for the club, and the fans' love), ${out.join(", ")} ${out.length > 1 ? "come" : "comes"} off the club legends list.`, true); }
  /* (1.2.272) Debut cards now come the week an academy boy first plays. Boys who've already played are marked as announced,
     so none of them gets a late card. */
  if (!G.debFix && G.club != null) { G.debFix = 1; const c = my(), A = (G.achs ||= {});
    for (const p of c.squad.map(P)) if (p && p.yAcad === c.id && ((p.cs || {})[c.id] || [0])[0] >= 1) A[`debut.${p.id}`] ??= G.year; }
  /* (1.2.276) Youth reputations are re-earned: every club's comes from the top-quality graduates it produces, and only
     a handful are renowned. Tell the owner where his academy stands now. */
  if (!G.ped2 && G.club != null) { const c = my(), was = c.ypd; pedigreeInit(); const w = pedigreeWord(c);
    const ren = G.clubs.filter(x => !x.gone && !x.abroad && youthPedigree(x) >= 4).map(x => x.name);
    news(`Correction: academy reputations now come only from producing top-quality players consistently, and only a few clubs are renowned (in England: ${ren.join(", ") || "none yet"}). Yours ${was != null ? `goes from ${was} to ${c.ypd}` : `is ${c.ypd}`}${w ? `: ${w[0].toLowerCase()}` : ""}.`, true); }
  if (G.club != null && !G.eliteFix) { G.eliteFix = true; const mine = new Set(my().squad), was = {}; for (const id of mine) { const p = P(id); if (p) was[id] = r20(p.ovr); }
    eliteCap(); const hit = [...mine].filter(id => P(id) && r20(P(id).ovr) < was[id]).map(id => P(id).name);
    news(`Correction: world-class players are now rare. At any one time the world has room for only ${ELITE_MAX[20]} players rated 20, ${ELITE_MAX[19]} at 19, ${ELITE_MAX[18]} at 18 and ${ELITE_MAX[17]} at 17; anyone else waits a step below until a place comes free.${hit.length ? ` At your club: ${hit.join(", ")}.` : ""}`, true); }
  // (1.2.291) Lundy FC: Patrick Farrell, whose contract ran out without you noticing, back on a one-year deal.
  if (G.club != null && !G.fixLundyFarrell) { const c = my(); if (c.name === "Lundy FC") { G.fixLundyFarrell = true;
      const p = Object.values(G.players).find(q => q && q.name === "Patrick Farrell" && (q.hist || []).some(h => h[1] === c.short));
      if (p && p.club !== c.id && !p.retired) { if (p.club >= 0) leaveClub(p); moveTo(p, c); registerNew(p, c, true); const was = p.wage; p.acad = false; p.yrs = 1; p.dealY = G.year; p.expiring = false; delete p.inW; logPay(p, was, "contract renewal");
        news(`Correction: ${p.name} is back on a one-year contract at ${pw(p.wage)}.`, true); } } }
  // (1.2.292) ...and he wasn't really signed this window: he can be sold now.
  if (G.club != null && !G.fixLundyFarrell2) { const c = my(); if (c.name === "Lundy FC") { G.fixLundyFarrell2 = true;
      const p = c.squad.map(id => G.players[id]).find(q => q && q.name === "Patrick Farrell"); if (p) { delete p.inW; if (p.tx && p.tx.length && p.tx[p.tx.length - 1][2] === -1 && p.tx[p.tx.length - 1][3] === c.id) p.tx.pop(); } } }
  // (1.2.293) A full-time club's offer left open after he'd already signed a new contract with you (from his card): closed.
  if (G.club != null && !G.fixProSigned) { G.fixProSigned = true; for (const m of G.inbox) { if (m.done || !m.data || (m.key !== "proOffer" && m.key !== "proOffer2")) continue; const p = G.players[m.data.pid];
      if (p && p.club === G.club && (p.payLog || []).some(x => x.y === G.year && x.ph !== "summer" && ["new deal", "contract renewal", "pay rise"].includes(x.why) && x.to > x.from)) { m.done = true; m.answer = "settled: he signed a new contract with you"; } } }
  // (1.2.294) Divisions the wrong size (a season's end that ran twice moved clubs twice): put right in pre-season,
  // before a ball is kicked. Division by division from the top, extra clubs picked at random are relegated, and a gap is
  // filled by clubs picked at random from the division below; extras that reach the Regional Leagues drop out of the
  // league, and any gap there is filled with new clubs. Then the fixtures are drawn again. Your club doesn't move.
  if (G.club != null && !G.fixLgSize && G.phase === "summer" && LG_KEYS.every(k => !G.leagues[k].next)) { G.fixLgSize = true; const n = fixLeagueSizes(); if (n) { news(`The league has put its divisions right before the new season: clubs drawn at random from the divisions that were too big are relegated, and gaps filled from below, so every division has its proper number of clubs (the National Division is back to 24). The fixtures have been redrawn.`, true);
      // This season's targets, worked out again for the right-sized division (the levels you chose stay).
      if (G.obj && G.obj.y === G.year) { const c = my(), exp = expectedPos(c); G.obj.exp = exp; G.obj.v = clubTargetLevels(c, exp); if (G.obj.lg) news(`Your league target is now: ${objText("lg", G.obj.lg)}.`, true); } } }
  // (1.2.295) Sales that went through at a season's end, logged under the old season: moved to the new season's
  // pre-season week 1, where their fees were paid (the player's own transfer record too).
  if (G.club != null && !G.fixSaleSeason) { G.fixSaleSeason = true;
    for (const m of G.tlog || []) { if (m.kind !== "out" || m.ph !== "playoffs") continue;
      const p = G.players[m.id], t = p && (p.tx || []).find(x => x[0] === m.y && x[1] === 1 && x[2] === G.club && (x[4] || 0) === (m.fee || 0)); if (t) { t[0] = m.y + 1; t[1] = 0; }
      m.y++; m.ph = "summer"; m.w = 0; } }
  // (1.2.297) Lundy FC: Luther Steele and Darius Norman withdraw their transfer requests (off the list, settled again).
  if (G.club != null && !G.fixLundyReq35) { const c = my(); if (c.name === "Lundy FC") { G.fixLundyReq35 = true; const back = [];
      for (const nm of ["Luther Steele", "Darius Norman"]) { const p = c.squad.map(id => G.players[id]).find(q => q && q.name === nm); if (!p) continue;
        p.req = 0; p.list = false; delete p.askP; delete p.listBy; p.unsettled = 0; p.blocked = 0; p.payGrudge = 0; delete p.strike; delete p.struck; delete p.reqK; delete p.reqN;
        for (const m of G.inbox) if (!m.done && ((m.data && m.data.pid === p.id && (m.key === "treq" || m.key === "keepTerms")) || (m.type === "bid" && m.pid === p.id))) { m.done = true; m.answer = "withdrawn: he's staying"; }
        back.push(p.name); }
      if (back.length) news(`${back.join(" and ")} withdraw${back.length > 1 ? "" : "s"} ${back.length > 1 ? "their transfer requests" : "his transfer request"} and ${back.length > 1 ? "are" : "is"} off the transfer list.`, true); } }
  /* 1.2.303, one-off (asked for): Jason Sparks stayed to help Lundy go up, and they did; turning down Fenport's bid
     shouldn't have made him hand in a transfer request, and he's agreed to stay again this season. The request goes (with
     its inbox card), the blocked moves are forgotten, he's settled, and he's no wish to move this season. */
  if (G.club != null && !G.fixSparks303) { G.fixSparks303 = true; const c = my(), p = c && c.name === "Lundy FC" && c.squad.map(P).find(q => q && q.name === "Jason Sparks");
    if (p) { const byReq = (p.req && listWho(p) === "req") || (p.list && !p.listBy); p.req = 0; if (byReq) { p.list = false; delete p.askP; } delete p.reqWhy; delete p.strike; delete p.struck; delete p.reqK; delete p.reqN;
      p.unsettled = 0; p.blocked = 0; p.glad = G.year; delete p.wm;
      G.inbox = G.inbox.filter(m => !(!m.done && ["treq", "keepTerms"].includes(m.key) && m.data && m.data.pid === p.id));
      news(`Jason Sparks withdraws his transfer request: he stayed to get the club promoted, and he's glad he did.`, true); } }
  /* 1.2.304, one-off (asked for): Jarrell Latham is in the same position as Jason Sparks (staying to help Lundy go up):
     every grievance is cleared (any transfer request and its card, blocked moves, unsettled mood, pay grudges, a lost
     manager), and he's no wish to move this season. */
  // (1.2.305: his name is spelt "Jarell": the first run missed him, so it runs again, matching either spelling)
  if (G.club != null && !G.fixLatham305) { G.fixLatham305 = true; const c = my(), p = c && c.name === "Lundy FC" && [...c.squad, ...Object.values(G.players).filter(q => q && q.loan && q.loan.from === c.id).map(q => q.id)].map(P).find(q => q && /^jarr?ell latham$/i.test(q.name));
    if (p) { const byReq = (p.req && listWho(p) === "req") || (p.list && !p.listBy); p.req = 0; if (byReq) { p.list = false; delete p.askP; }
      for (const k of ["reqWhy", "strike", "struck", "reqK", "reqN", "mgrGrief", "wm"]) delete p[k];
      p.unsettled = 0; p.blocked = 0; p.payGrudge = 0; p.glad = G.year;
      G.inbox = G.inbox.filter(m => !(!m.done && ["treq", "keepTerms"].includes(m.key) && m.data && m.data.pid === p.id));
      for (const m of G.inbox) if (m.type === "bid" && !m.done && m.pid === p.id) m.keen = false;
      news(`${p.name} withdraws his transfer request and comes off the list: he's staying to help get the club promoted.`, true); } }
  // 1.2.312: players you sold in the last year: their new clubs give them a proper contract and take them off the
  // transfer and loan lists (unless they asked to go).
  if (G.club != null && !G.soldFix312) { G.soldFix312 = true;
    for (const p of Object.values(G.players)) { const t = (p.tx || [])[(p.tx || []).length - 1]; if (!t || t[2] !== G.club || !(t[4] > 0) || p.club !== t[3] || p.club === G.club || p.club < 0) continue;
      const w = t[0] * 100 + (t[1] ? SUMMER_WEEKS + JAN[0] : 0); if (absWeek() - w >= 100) continue; if (!CL(p.club)) continue;
      p.buyW = w; p.yrs = Math.max(p.yrs || 0, p.age >= 33 ? 1 : 2); if (p.list && !p.req) p.list = false; } }
  // 1.2.317: a summer story for a player who only joined this summer (a new academy boy back "overweight") is undone.
  if (G.club != null && !G.sumNew317) { G.sumNew317 = true; const Y = G.year + (G.phase === "summer" ? 0 : 1);
    for (const p of my().squad.map(P)) { if (!p || !p.sum || p.sum.y !== Y || (p.prog || []).length) continue;
      if (/overweight|did nothing|short of fitness/i.test(p.sum.t)) { p.unfit = 0; p.fit = 100; }
      for (const m of G.inbox) if (m.pid === p.id && m.type === "info" && m.y === G.year && /summer|overweight/i.test(m.title || "")) m.done = m.seen = true;
      delete p.sum; } }
  // 1.2.325: Lundy FC, a one-off: this season's season tickets at £580 and executive suites at £213k, as if set before
  // the season. Season tickets are resold at the new price (the number sold follows the price) and the difference paid
  // in; the suites' takings so far this season are worked out again at the new price.
  if (G.club != null && !G.tix325 && my().name === "Lundy FC") { G.tix325 = true; const c = my(), yld = ticketYield(c), out = [];
    if (c.st && c.st.y === G.year) { const o = c.st, n = stDemand(c, 580), d = Math.round((n * 580 - o.n * o.price) * yld);
      const hit = r => r < .8 ? 2 : r > 1.3 ? -3 : 0, ref = Math.max(1, stRef(c)); moodHit(c, hit(580 / ref) - hit(o.price / ref));
      c.prices.st = 580; c.st = { y: G.year, n, price: 580 }; if (d) earn("stix", d);
      out.push(`Season tickets: ${o.n.toLocaleString("en-GB")} at ${money(o.price)} become ${n.toLocaleString("en-GB")} at ${money(580)} (${d >= 0 ? "+" : "−"}${money(Math.abs(d))}).`); }
    else { c.prices.st = 580; out.push(`Season tickets: set to ${money(580)}.`); }
    const was = c.prices.suite, wk = G.phase === "season" ? G.week : 0, d2 = Math.round((suitesLet(c, 213000) * 213000 - suitesLet(c, was) * was) * wk / SEASON_WEEKS);
    out.push(`Executive suites: ${suitesLet(c, was)} let at ${money(was)} become ${suitesLet(c, 213000)} at ${money(213000)}${wk ? ` (${d2 >= 0 ? "+" : "−"}${money(Math.abs(d2))} for the ${wk} weeks so far)` : ""}.`);
    c.prices.suite = 213000; if (d2) earn("suites", d2);
    addMsg({ type: "info", title: "Ticket prices reset for this season", body: out.join(" ") }); }
  // 1.2.327: Lundy FC, a one-off: Mick Barlow wasn't offered a new deal when his contract ended. He's back, on a one-year deal
  // at the wage he was on.
  if (G.club != null && !G.barlow327 && my().name === "Lundy FC") { const c = my(), p = Object.values(G.players).find(q => q && q.name === "Mick Barlow" && (q.hist || []).some(h => h[1] === c.short));
    if (p) { G.barlow327 = true;
      if (p.club !== c.id) { const from = p.club >= 0 ? CL(p.club) : null; NEXT_FEE = 0; leaveClub(p); moveTo(p, c); registerNew(p, c, true);
        p.tx = (p.tx || []).filter(t => !(t[0] >= G.year - 1 && (t[2] === -1 || t[3] === c.id)));  // his release and any move since never happened
        if (p.wage <= 0) p.wage = demandWage(p, c);
        news(`Correction: Mick Barlow is back${from ? ` from ${from.name}` : ""} on a one-year deal.`, true); }
      p.acad = false; p.yrs = 1; p.dealY = G.year; delete p.noRenew;
      addMsg({ type: "info", pid: p.id, title: "Mick Barlow re-signed", body: `${p.name} is back on a one-year deal at ${pw(p.wage)}.` }); } }
  // 1.2.329: a manager who retired was treated as a walkout: the players close to him are settled again, their transfer
  // requests over it withdrawn (and the listing undone if you hadn't chosen it), and the morale hit given back.
  if (G.club != null && !G.retMgr329) { G.retMgr329 = true; const c = my();
    const gone = new Set(G.news.filter(n => n.y >= G.year - 1).map(n => (n.t.match(/^(.+?) retires as manager at /) || [])[1]).filter(Boolean)), fixed = [];
    for (const p of c.squad.map(P)) { if (!p || !p.mgrGrief || !gone.has(p.mgrGrief.name)) continue;
      p.unsettled = 0; delete p.mgrGrief; fixed.push(p.name);
      const m = G.inbox.find(q => q.key === "treq" && q.data && q.data.pid === p.id && (q.data.why || []).some(w => /manager/.test(w)));
      if (m && !m.done) { m.done = true; m.answer = "withdrawn: the manager retired"; p.req = 0; } else if (m && m.auto) { p.list = false; p.req = 0; } }
    if (fixed.length) { c.morale = clamp((c.morale || 55) + 8, 20, 95);
      addMsg({ type: "info", title: "The dressing room has settled", body: `Your manager retired rather than walking out. ${fixed.join(", ")} ${fixed.length > 1 ? "are" : "is"} settled again, and any transfer request over it is withdrawn.` }); } }
  if (!G.tl334) { G.tl334 = true; try { tlBackfill(); } catch (e) { console.error("tlBackfill", e); } }
  /* Contract lengths (1.0.17-18): this summer's renewals by your head of recruitment and last season's and this
     summer's signings had a random length; give them what the new rules would have (never shorter than they have). */
  if (G.club != null && !G.yrs3) { G.yrs3 = true; const c = my(), fixed = [];
    const longer = (p, n) => { if (p && p.club === G.club && n > p.yrs) { fixed.push(`${p.name} ${p.yrs}→${n}`); p.yrs = n; p.expiring = false; } };
    const asAge = (p, a, f) => { const keep = p.age; p.age = a; try { return f(); } finally { p.age = keep; } };
    // The renewals: the head of recruitment's summer contracts message (this summer's, or last summer's if the new one hasn't come yet).
    const last = G.phase === "summer" ? G.year - 1 : G.year;
    const msg = G.inbox.find(m => m.type === "contracts" && m.y === last) || G.inbox.find(m => m.type === "contracts" && m.y === last - 1);
    if (msg) { const body = (msg.body || "").split("Leaving:")[0]; for (const [, nm, y] of body.matchAll(/(?:New contracts: |, )([^,(]+?) \((\d) yr,/g)) {
      const p = c.squad.map(P).find(q => q && q.name === nm.trim()); if (!p) continue;
      const core = new Set(c.squad.map(P).filter(q => !q.acad).sort((a, b) => b.ovr - a.ovr).slice(0, 18).map(q => q.id)).has(p.id);
      const used = Math.max(0, G.year - (msg.y + 1)); longer(p, autoYears(p, renewTerms(p), core) - used); } }
    // The signings: last season's and this summer's, counting the year already gone for last season's.
    for (const p of c.squad.map(P)) if (p && !p.acad && p.joinR && p.joinR.y >= G.year - 1 && !(p.loan && p.loan.to === G.club)) {
      const used = G.year - p.joinR.y - (G.phase === "summer" ? 0 : 0); longer(p, asAge(p, p.age - used, () => signYears(p, c)) - used); }
    if (fixed.length) news(`Contract lengths put right: renewals and recent signings now run as long as they should. ${fixed.join(", ")} years.`, true); }
  // Minutes (tracked from 1.0.10): an estimate for the season so far from starts and sub appearances.
  for (const p of Object.values(G.players)) if (p.s && p.s.min == null) p.s.min = Math.max(0, (p.s.app - (p.s.sub || 0)) * 84 + (p.s.sub || 0) * 22);
  // A pay-rise request from a player whose pay was settled this season (e.g. his first professional contract) shouldn't exist: withdraw it.
  if (G.club != null) G.inbox = G.inbox.filter(m => !(m.key === "raise" && !m.done && m.data && G.players[m.data.pid] && lastDealY(G.players[m.data.pid]) >= G.year));
  if (G.club != null) G.inbox = G.inbox.filter(m => !(m.type === "ach" && / is a club legend$/.test(m.title || "") && (() => { const p = m.who && m.who.pid != null ? G.players[m.who.pid] : Object.values(G.players).find(q => (m.title || "").includes(q.name + " is a club legend")); return p && favLevel(p, G.club) < 2; })()));
  if (!G.raise3 && G.club != null) { G.raise3 = true;  // 0.97.0: one-off: a breakout pay demand already in the inbox re-priced off what it'd take to keep him
    for (const m of G.inbox.filter(m => m.key === "raise" && !m.done && m.data && m.data.threat)) { const p = G.players[m.data.pid]; if (!p || p.club !== G.club) continue;
      const keep = renewTerms(p).min, form = Math.max(0, seasonForm(p)), ask = Math.round(Math.max(p.wage * 1.15, (keep || demandWage(p, my()) * 1.2) * (1.1 + form * .1)) / 100) * 100, half = Math.round((p.wage + ask) / 2 / 100) * 100;
      if (ask >= m.data.worth) continue;
      const rep = t => t.split(pw(m.data.worth)).join(pw(ask)).split(pw(m.data.half)).join(pw(half));
      m.body = rep(m.body); m.opts = m.opts.map(rep); m.data.worth = ask; m.data.half = half; } }
  if (!G.raise2 && G.club != null) { G.raise2 = true; G.inbox = G.inbox.filter(m => !(m.key === "raise" && !m.done && !m.data.threat && G.players[m.data.pid] && !settledPay(G.players[m.data.pid]))); }  // 0.81.2: one-off: drop pay-rise asks from players too new to ask
  if (!G.fix2 && G.club != null) { G.fix2 = true; const sd = my().squad.map(P).find(p => p && /Simon Dalsgaard/i.test(p.name)); if (sd) sd.yrs = 4; }  // 0.80.3: one-off: his deal is four years
  if (!G.derby && G.club != null) buildDerbies();  // 0.78.4: derbies are historical, settled once
  if (!G.fd2) { G.fd2 = true; for (const x of G.clubs) delete x.feedAsk; if (G.club != null) for (const f of net().feeders || []) { const x = CL(f.id); if (x) f.fund = feederAsk(x); } }  // 0.75.5: feeder asks re-set at the new, lower rate
  if (!G.foreign4) { G.foreign4 = true; addForeignLeagues(); }  // 0.72: fifteen more leagues abroad
  // 0.38.0: foreign clubs spread down through the levels (each country's smaller clubs well below its best); existing
  // worlds drift there over a few seasons as standards and squads move.
  if (!G.foreign3) { G.foreign3 = true; const by = {}; for (const id of G.foreign || []) { const c = CL(id); (by[c.country] ||= []).push(c); }
    for (const [k, l] of Object.entries(by)) { const top = (FOREIGN[k] || [0, 85])[1]; l.sort((a, b) => b.lvl - a.lvl).forEach((c, i) => c.base = top - i * 2.2); } }
  if (!G.foreign2) { for (const id of G.foreign) CL(id).lvl = Math.max(CL(id).lvl, 72) + 1.5; G.foreign2 = true; }
  // 0.14.2: intakes got bigger, so a career from before runs this year's intake again, once (on top of the players it has).
  // 0.14.12: loans agreed before wage shares were negotiable get one chance to be renegotiated.
  for (const id of G.loanList || []) { const p = G.players[id]; if (p && p.loan && p.loan.to === G.club && !p.loan.neg) { p.loan.neg = true; p.loan.redo = true; if (p.lt) p.lt = null; } }
  // 0.17.1: the free-agent pool had drained of younger players; top it up once.
  if (!G.fa2) { G.fa2 = true; if (G.club != null) freshFreeAgents(); }
  // 0.31.2: staff wages were halved for new contracts; your current staff's pay follows suit, once (a rebalance, not a cut
  // they hold against you), and the managers in work at other clubs are re-quoted.
  if (!G.pay2) { G.pay2 = true; if (G.club != null) { for (const st of Object.values(my().staff).filter(Boolean)) { st.wage = Math.round(st.wage / 2 / 1000) * 1000; st.demand = Math.round(staffWage(st.role, st.rep) * rf(.85, 1.2) / 1000) * 1000; }
    for (const U of Object.values(G.pools || {})) U.empT = 0; } }
  // 0.31.3: staff pay re-based on players' pay (the 0.31.2 halving overshot): current staff move onto the new scale.
  if (!G.pay3) { G.pay3 = true; if (G.club != null) { for (const st of Object.values(my().staff).filter(Boolean)) { st.demand = Math.round(staffWage(st.role, st.rep) * rf(.85, 1.2) / 1000) * 1000; st.wage = Math.max(st.wage, Math.round(staffWage(st.role, st.rep) / 1000) * 1000); }
    for (const U of Object.values(G.pools || {})) U.empT = 0; } }
  // 0.31.5: non-league staff are part-time: your staff's pay drops to the new scale if it's lower.
  if (!G.pay6) { G.pay6 = true; G.pay5 = false; }  // 0.31.6: part-time pay cut further; re-run the part-time step
  if (!G.pay5) { G.pay5 = true; if (G.club != null) for (const st of Object.values(my().staff).filter(Boolean)) { const w = Math.round(staffWage(st.role, st.rep) / 1000) * 1000; st.demand = Math.round(staffWage(st.role, st.rep) * rf(.85, 1.2) / 1000) * 1000; if (partTime(st.rep) && w < st.wage) { news(`${st.name} goes part-time as ${ROLES_STAFF[st.role].l.toLowerCase()}: ${money(w)} a year (was ${money(st.wage)}).`); st.wage = w; } }
    for (const U of Object.values(G.pools || {})) { U.empT = 0; for (const x of U.list || []) x.demand = Math.round(staffWage(x.role, x.rep) * rf(.85, 1.2) / 1000) * 1000; } }
  if (!G.pay4) { G.pay4 = true; if (G.club != null) for (const st of Object.values(my().staff).filter(Boolean)) st.demand = Math.round(staffWage(st.role, st.rep) * rf(.85, 1.2) / 1000) * 1000; for (const U of Object.values(G.pools || {})) { U.empT = 0; for (const x of U.list || []) x.demand = Math.round(staffWage(x.role, x.rep) * rf(.85, 1.2) / 1000) * 1000; } }
  // 0.33.0: non-league players are part-time: every contract below the National Division moves onto the part-time scale,
  // and your wage budget shrinks in step with your wage bill.
  if (!G.pay7) { G.pay7 = true; const before = G.club != null ? wageBill(my()) : 0;
    for (const p of Object.values(G.players)) if (p.wage > 1000) p.wage = Math.max(1000, Math.round(p.wage * partTimeF(p.ovr) / 100) * 100);
    if (G.club != null && before > 0) my().budget.wages = Math.round(my().budget.wages * wageBill(my()) / before / 1000) * 1000; }
  // 0.35.0: outliers: a few clubs have far bigger or smaller followings than their division suggests.
  if (!G.fans2) { G.fans2 = true; for (const c of G.clubs) { if (c.gone || isMine(c)) continue; const d = drawOf(c); if (d > 1.5 || d < .7) c.fans = Math.round(c.fans * d); if (d > 1.5) c.cap = Math.min(80000, Math.max(c.cap, Math.round(c.cap * Math.min(d, 2) / 100) * 100)); } }
  // 0.38.2: staff pay is set by the job (0.35.2): your current staff move onto it if they're paid more than it.
  // 0.46.1: every existing ground gets a freshly drawn site: some hemmed in, some with room, a few spacious. Never smaller
  // than what's on it now (stands and extras), and work in progress is grandfathered.
  // 0.46.6: no planning stage: work already under way drops any planning weeks it had left.
  if (G.club != null) { const b = my().fac.stadium.build; if (b && b.plan) { const done = b.total - b.left; b.left = Math.max(1, b.left - Math.max(0, b.plan - done)); b.total -= b.plan; b.plan = 0; } }
  // 0.47.3: your academy players' potential is re-drawn once under the new intake rules (academy level, division, gems).
  if (!G.reroll1) { G.reroll1 = true; if (G.club != null) { const c = my(), ps = c.squad.map(P).filter(p => p && p.acad);
    if (ps.length) { const lvl = Math.max(1, c.fac.acad.lvl), y = staffOf("youth"), mean = youthBase(c, lvl) + (y ? (y.at.reach - 50) * .05 + (y.at.judge - 50) * .03 : -3);
      for (const p of ps) { p.pot = Math.max(p.ovr, Math.round(oldToNew(drawPotential(mean, 1 + lvl * .1, gemMult(c))))); p.yAcad = c.id; }
      const best = ps.slice().sort((a, b) => potEstimate(b)[1] - potEstimate(a)[1])[0];
      news(`The youth coaches have re-assessed all ${ps.length} academy players. ${best.name} (${best.pos}, ${best.age}) now looks the pick of them, potential ${est20(potEstimate(best))}.`, true); } } }
  // 0.47.6: feeders ask a set amount; your current feeders move onto what they ask.
  if (G.club != null && G.net) for (const f of G.net.feeders || []) { const x = CL(f.id); if (x) f.fund = feederAsk(x); }
  // 0.48.0: top-flight pay re-scaled (a Messi-level player £500k a week, the Premier's best £250-300k): contracts above
  // First Division level move onto the new scale, and your wage budget moves with your wage bill.
  if (!G.pay9) { G.pay9 = true; const before = G.club != null ? wageBill(my()) : 0, oldBase = o => 3000 * Math.pow(1.12, o - 30) * Math.pow(1.12, Math.max(0, o - 72));
    for (const p of Object.values(G.players)) if (p.ovr > 72 && p.wage > 0) p.wage = Math.max(1000, Math.round(p.wage * valueBase(p.ovr) / oldBase(p.ovr) / 100) * 100);
    G.tierW = null; if (G.club != null && before > 0) { const now = wageBill(my()); if (now < before) my().budget.wages = Math.round(my().budget.wages * now / before / 1000) * 1000; } }
  // 0.48.1: First Division pay rises (its average starter £50-100k a week; the Premier above it): contracts from just
  // above Second Division level move onto the new scale, and your wage budget rises with your wage bill.
  if (!G.pay10) { G.pay10 = true; const before = G.club != null ? wageBill(my()) : 0;
    for (const p of Object.values(G.players)) if (p.ovr > 68 && p.wage > 0) p.wage = Math.max(1000, Math.round(p.wage * wageBase(p.ovr) / valueBase(p.ovr) / 100) * 100);
    G.tierW = null; if (G.club != null && before > 0) { const now = wageBill(my()); if (now > before) my().budget.wages = Math.round(my().budget.wages * now / before / 1000) * 1000; } }
  // 0.49.0: the lower leagues sit lower on the rating scale (200-scale average starters: Regional 60, North/South 80,
  // National 100). Every player below 60 (120 on the 200 scale) moves down: his attributes shift together, so he keeps
  // his shape; potential, peak and career history follow. Pay and values are unchanged (they use the old-scale equivalent).
  if (!G.low1) { G.low1 = true;
    for (const p of Object.values(G.players)) {
      const d = Math.round(oldToNew(p.ovr) - p.ovr); if (d) { for (const k in p.at) p.at[k] = clamp(p.at[k] + d, 1, 100); const pk = p.peak; setOvr(p); p.peak = Math.round(oldToNew(pk || p.ovr)); }
      p.pot = Math.max(p.ovr, Math.round(oldToNew(p.pot))); if (p.prog) for (const r of p.prog) { r[2] = Math.round(oldToNew(r[2])); if (r[7] != null) r[7] = Math.round(oldToNew(r[7])); } }
    for (const c of G.clubs) if (c.lvl != null && !isMine(c)) c.lvl = oldToNew(c.lvl);
    G.tierW = null; }
  // 0.49.1: pay climbs evenly from 50 to 100 on the 200 scale: contracts there move onto the new scale (by the same
  // ratio as the going rate), and your wage budget moves with your bill.
  if (!G.pay11) { G.pay11 = true; const before = G.club != null ? wageBill(my()) : 0;
    for (const p of Object.values(G.players)) if (p.wage > 1000) { const r = wageFor(p.ovr) / Math.max(1, wageForV1(p.ovr)); if (Math.abs(r - 1) > .01) p.wage = Math.max(1000, Math.round(p.wage * r / 100) * 100); }
    G.tierW = null; if (G.club != null && before > 0) my().budget.wages = Math.round(my().budget.wages * wageBill(my()) / before / 1000) * 1000; }
  // 0.50.0: First Division average starter about £40k a week, Premier about £75k: contracts move by the ratio of the
  // new going rate to the old, and your wage budget moves with your bill.
  if (!G.pay12) { G.pay12 = true; const before = G.club != null ? wageBill(my()) : 0;
    for (const p of Object.values(G.players)) if (p.wage > 1000) { const r = wageFor(p.ovr) / Math.max(1, payOn(PAY200_V2, p.ovr)); if (Math.abs(r - 1) > .01) p.wage = Math.max(1000, Math.round(p.wage * r / 100) * 100); }
    G.tierW = null; if (G.club != null && before > 0) my().budget.wages = Math.round(my().budget.wages * wageBill(my()) / before / 1000) * 1000; }
  // 0.50.1: staff pay re-based on the corrected player pay: the candidate pools' market rates are redrawn, and your
  // staff move onto the new rate if they're paid more than it (nobody gets a pay rise).
  if (!G.spay2) { G.spay2 = true;
    for (const U of Object.values(G.pools || {})) { U.empT = 0; for (const x of U.list || []) x.demand = Math.round(staffWage(x.role, x.rep) * rf(.85, 1.2) / 1000) * 1000; }
    if (G.club != null) for (const st of Object.values(my().staff).filter(Boolean)) { st.demand = Math.round(staffWage(st.role, st.rep) * rf(.85, 1.2) / 1000) * 1000; const w = Math.ceil(effDemand(st) / 1000) * 1000; if (st.wage > w) st.wage = w; } }
  // 0.50.2: staff pay follows skill as well as reputation: market rates redrawn; your staff move down if paid above it.
  if (!G.spay3) { G.spay3 = true;
    for (const U of Object.values(G.pools || {})) { U.empT = 0; for (const x of U.list || []) x.demand = Math.round(staffMarket(x) * rf(.85, 1.2) / 1000) * 1000; }
    if (G.club != null) for (const st of Object.values(my().staff).filter(Boolean)) { st.demand = Math.round(staffMarket(st) * rf(.85, 1.2) / 1000) * 1000; const w = Math.ceil(effDemand(st) / 1000) * 1000; if (st.wage > w) st.wage = w; } }
  // 0.50.3: AI managers' and youth scouting ratings now follow their club's level: existing ones are re-rated.
  if (!G.aistaff2) { G.aistaff2 = true; for (const c of G.clubs) { if (c.gone && !c.abroad) continue; if (c.coach && !isMine(c)) { c.coach.dev = clamp(Math.round(aiStaffLvl(c.rep) + normal() * 9), 5, 97); c.coach.tac = clamp(Math.round((c.coach.tac + aiStaffLvl(c.rep) + normal() * 9) / 2), 5, 97); } delete c.yscout; } }
  // 0.50.4: emergency signings were paid by their own going rate (a former star keeper could cost millions at a small
  // club); any still at your club on such a contract moves onto the emergency cap.
  // Ratings as they stand (a save from before the arrows had none): the arrows start from here.
  for (const p of Object.values(G.players)) if (p.r0 == null) p.r0 = r20(p.ovr);
  if (G.board && G.board.dir) delete G.board.dir;  // directors were removed
  // Staff targets: the first summer they exist can be set in any week of it; old-style targets are cleared.
  if (!G.sgrace1) { G.sgrace1 = true; if (G.phase === "summer") G.sgrace = G.year; if (G.sobj && G.sobj.manager && Object.values(G.sobj.manager).some(v => typeof v === "number")) G.sobj = null; }
  // The manager's assists target became one player's assists: a target set the old way is converted.
  { const a = G.sobj && G.sobj.manager && G.sobj.manager.assists; if (a && a.v && a.v[0] > 25) { a.v = [6, 10, 14, 20]; a.label = "Top assister's assists"; } }
  // One-off: Max Cutler's pay rise at South Kensington should have come with a new contract.
  if (!G.cutler4 && G.club != null) { G.cutler4 = true; const c = my(); if (/South Kensington/.test(c.name)) { const p = c.squad.map(id => G.players[id]).find(p => p && p.name === "Max Cutler"); if (p && p.yrs < 4) { p.yrs = 4; p.dealY = G.year; p.expiring = false; } } }
  // Statement signings' wages were uncapped: anyone above £500k a week comes down to it (once).
  if (!G.stunCap) { G.stunCap = true; for (const p of Object.values(G.players)) if (p.stunC != null && p.wage > 500e3 * 52) p.wage = 500e3 * 52; }
  if (G.club != null) syncReg();  // auto-registration: the best 25 while a window is open
  if (!G.brk1) { G.brk1 = true; if (G.club != null) for (const id of my().squad.slice()) { const p = G.players[id]; if (p) breakSlump(p); } }  // one-off: the summer roll this squad missed
  if (!G.list2) { G.list2 = true; if (G.club != null) aiListings(); }  // clubs abroad now transfer-list players too
  if (!G.pay13) { G.pay13 = true; for (const c of G.clubs) if (!isMine(c) && c.pay > 1.45) c.pay = 1.45; }  // AI pay levels now top out at 1.45
  if (G.club != null && !G.emerg1) { G.emerg1 = true; const c = my(), ids = new Set((G.tlog || []).filter(m => m.by === "emergency").map(m => m.id));
    for (const p of c.squad.map(P)) if (p && ids.has(p.id)) { const w = emergencyWage(p, c, .6); if (p.wage > w) { news(`${p.name}'s emergency contract is corrected to ${pw(w)}.`); p.wage = w; } } }
  if (!G.site2) { G.site2 = true;
    for (const c of G.clubs) { if (c.gone || c.abroad) continue;
      if (isMine(c)) { const S = c.fac.stadium; if (S.own) S.site = Math.max(newSite(S.cap), S.cap + usedSpace(S), buildNeeds(S)); }
      else c.site = Math.max(c.cap || 0, newSite(c.cap || 1000)); } }
  if (G.club != null && my().fac.stadium.own && my().fac.stadium.opened == null) my().fac.stadium.opened = Math.max(my().founded, G.year - 1);  // 0.44.0: ground ages
  if (G.club != null) my().budget.comm ??= 0;  // 0.40.0: community foundation budget
  // 0.40.2: this season's share of the new costs (match-day operations, travel, utilities, insurance, medical bills for
  // current long injuries, grading works if you came up this summer), less anything already booked under them.
  // 0.40.2: smaller clubs abroad could end up with a negative ground and fanbase (0.38.0); repair them.
  for (const id of G.foreign || []) { const c = CL(id); if (!c) continue; if (!(c.cap > 0)) c.cap = foreignCap(c.base ?? c.lvl); if (!(c.fans > 0)) c.fans = foreignFans(c.base ?? c.lvl); }
  if (!G.retro40) { G.retro40 = true; if (G.club != null) retroCosts(my()); }
  if (!G.pay8) { G.pay8 = true; if (G.club != null) for (const st of Object.values(my().staff).filter(Boolean)) { const w = Math.ceil(effDemand(st) / 1000) * 1000; if (st.wage > w) st.wage = w; } }
  // (1.2.360) One-off: an academy-only save already past this season's mid-season intake gets it now.
  // (1.2.362) One-off: Porthgwarra FC's 2028 season end ran twice (an error stopped it halfway, Continue ran it again).
  if (!G.fixDbl28) { G.fixDbl28 = true; const c = G.club != null && my(); if (c && G.acadOnly && c.name === "Porthgwarra FC" && (c.trophies || []).filter(t => t[0] === 2028 && t[1] === "Regional League South").length === 2) try { fixDouble2028(c); } catch (e) { console.error("fix 2028", e); } }
  // (1.2.363) ...and the rest of what it doubled: players' honours (titles, promotions, awards), retired players' records, news.
  if (!G.fixDbl28c) { G.fixDbl28c = true; const c = G.club != null && my(); if (c && G.acadOnly && c.name === "Porthgwarra FC" && G.fixDbl28) try { fixDouble2028c(c); } catch (e) { console.error("fix 2028c", e); } }
  if (!G.fixDbl28b) { G.fixDbl28b = true; const c = G.club != null && my(); if (c && G.acadOnly && c.name === "Porthgwarra FC" && G.fixDbl28) try { fixDouble2028b(c); } catch (e) { console.error("fix 2028b", e); } }
  if (!G.fixDbl28d) { G.fixDbl28d = true; const c = G.club != null && my(); if (c && G.acadOnly && c.name === "Porthgwarra FC" && G.fixDbl28 && G.year === 2029) try { fixDouble2028d(c); } catch (e) { console.error("fix 2028d", e); } }
  if (!G.fixDbl28e) { G.fixDbl28e = true; const c = G.club != null && my(); if (c && G.acadOnly && c.name === "Porthgwarra FC" && G.fixDbl28 && G.year === 2029) try { fixDouble2028e(c); } catch (e) { console.error("fix 2028e", e); } }
  if (!G.fixDbl28f) { G.fixDbl28f = true; const c = G.club != null && my(); if (c && G.acadOnly && c.name === "Porthgwarra FC" && G.fixDbl28 && G.year === 2029) try { fixDouble2028f(c); } catch (e) { console.error("fix 2028f", e); } }
  // (1.2.368) Porthgwarra FC: Ivan Conti back on a three-year contract as manager, at his current wage.
  // (1.2.369) Porthgwarra FC: Roy Matthews and Alf Pascoe settle again (their deadline-day bids arrived after the window).
  // (1.2.371) A player whose sale is agreed doesn't ask for a pay rise: any such request still waiting goes.
  if (G.club != null) G.inbox = G.inbox.filter(m => !(m.key === "raise" && !m.done && m.data && G.players[m.data.pid] && G.players[m.data.pid].agreed));
  if (!G.hicks9 && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly) { const p = c.squad.map(P).find(x => x && x.name === "Jimmy Hicks" && x.pos === "W");
    if (p) { G.hicks9 = true; const was = p.ovr; delete p.rtPen; setOvr(p);
      for (let i = 0; i < 400 && to20(p.ovr) < 9; i++) { for (const k of Object.keys(POS_W[p.pos])) p.at[k] = clamp(p.at[k] + .25, 1, 100); setOvr(p); }
      p.pot = Math.max(p.ovr, p.pot + (p.ovr - was)); if (p.ovr > (p.peak || 0)) p.peak = p.ovr;
      news(`Jimmy Hicks has settled into his new position: now rated ${r20(p.ovr)} as a winger (was ${r20(was)}).`, true); } } }
  // (1.2.393) Porthgwarra FC: Lucas Lamb retrained as a poacher (done at once; it's his one retrain), and his composure to 12.
  // (1.2.457) one-off, asked for: the academy-only Porthgwarra save (11 seasons without a special academy find) gets one
  // now (or in the first week of the season, if it's the summer), and the clock then starts from the beginning of year 3.
  /* (1.2.494) one-off: Peter Madueke's move to AM shaped him as a dribbler (his ball carrier's natural move) before he was named a creator: his attributes are reshaped as a creator's */
  if (!G.cre494 && G.club != null && my().name === "Porthgwarra FC") { G.cre494 = true;
    for (const p of Object.values(G.players)) if (p && p.name === "Peter Madueke" && p.club === G.club && p.pos === "AM" && p.style === "CRE") try {
      const S = reshapeTo({ ...p, style: null }, "CRE"); if (!S) continue; const was = p.ovr; p.at = S.at; setOvr(p); p.pot = Math.max(p.ovr, p.pot + Math.max(0, p.ovr - was));
      news(`${p.name} settles in as a creator: his passing and vision come back to the front of his game (now rated ${r20(p.ovr)}, was ${r20(was)}).`, true); } catch (e) { console.error("cre494", e); } }
  /* (1.2.492) one-off, asked for: the Porthgwarra central midfielder a loan club retrained as a ball carrier moves to attacking midfield as a creator */
  if (!G.cre492 && G.club != null && my().name === "Porthgwarra FC" && G.year >= 2052) { G.cre492 = true;
    const own = p => p && (p.club === G.club || (p.loan && p.loan.from === G.club)) && p.pos === "CM" && p.at;
    let L = Object.values(G.players).filter(p => own(p) && p.restyled && p.restyled.ai && p.style === "BC");
    if (L.length !== 1) L = Object.values(G.players).filter(p => own(p) && r20(p.at.fin) === 5 && r20(p.at.str) === 4 && r20(p.at.pas) === 13 && r20(p.at.vis) === 13);
    const p = L.length === 1 ? L[0] : null;
    if (p) try { delete p.rt; delete p.restyled; const was = p.ovr; retrainNow(p, "AM"); const w2 = p.ovr; p.style = "CRE"; setOvr(p); p.pot = Math.max(p.ovr, p.pot + (p.ovr - w2));
      news(`${p.name} moves to attacking midfield as a creator: rated ${r20(p.ovr)} (was ${r20(was)} in central midfield). That's his one retrain.`, true); } catch (e) { console.error("cre492", e); } }
  /* (1.2.492) one-off: your players whose type was changed by a club they were on loan to keep their type and get their one retrain back */
  if (!G.rtl492 && G.club != null) { G.rtl492 = true; for (const p of Object.values(G.players)) { if (!p || !p.restyled || !p.restyled.ai || !(p.club === G.club || (p.loan && p.loan.from === G.club))) continue;
    if (p.joinR && p.joinR.y > p.restyled.y) continue; delete p.restyled;
    news(`${p.name} has his one retrain back (the club he was on loan to used it).`, true); } }
  /* (1.2.579) one-off: last season's awards (Player, Young Player and Team of the Season, every division) redone under the
     new rule. Minutes and starts aren't kept once a season ends, so a player needs three-quarters of the league games
     instead; the average rating is the one kept from that season. Anyone who no longer qualifies loses the award. */
  if (!G.aw579 && G.club != null) { G.aw579 = true; try { const y = G.year - 1, A = G.awards;
    if (G.phase === "summer" && A && A.y === y && A.by) { const lbl = seasonLabel(y), pool = {}, changed = [];
      for (const p of Object.values(G.players)) { if (!p || !p.last || p.last.rt == null) continue;
        const e = (p.prog || []).filter(r => r[0] === y).sort((a, b) => b[4] - a[4])[0]; if (!e || !e[10] || !A.by[e[10]]) continue;
        const la = p.ss && p.ss.y === y && p.ss.L ? p.ss.L[0] : e[4]; (pool[e[10]] ||= []).push({ p, la, rt: p.last.rt, age: e[1] }); }
      for (const [k, W] of Object.entries(A.by)) { const L = LEAGUES[k]; if (!L || !pool[k]) continue; const need = Math.ceil((L.size - 1) * 2 * .75);
        const el = pool[k].filter(x => x.la >= need).sort((a, b) => b.rt - a.rt); if (!el.length) continue;
        const pots = el[0], young = el.find(x => x.age <= 21), used = new Set(), tots = [];
        for (const [slot, ok] of TOTS_SLOTS) { const x = el.find(x => !used.has(x.p.id) && ok.includes(x.p.pos)); if (x) { used.add(x.p.id); tots.push(x); } }
        const strip = (id, kind) => { const p = G.players[id]; if (p && p.acc) p.acc = p.acc.filter(a => !(a[0] === y && a[1] === kind && a[2].includes(L.name))); };
        if (W.pots) strip(W.pots[0], "pots"); if (W.young) strip(W.young[0], "ypots"); for (const t of W.tots || []) strip(t[0], "tots");
        const add = (p, kind, t) => (p.acc ||= []).push([y, kind, t]);
        add(pots.p, "pots", `Player of the Season, ${L.name} ${lbl} (average rating ${pots.rt.toFixed(2)})`);
        if (young) add(young.p, "ypots", `Young Player of the Season, ${L.name} ${lbl} (average rating ${young.rt.toFixed(2)})`);
        for (const x of tots) add(x.p, "tots", `Team of the Season, ${L.name} ${lbl}`);
        const was = W.pots ? W.pots[3] : null, wasY = W.young ? W.young[3] : null;
        A.by[k] = { pots: [pots.p.id, pots.rt, pots.p.club, pots.p.name], young: young ? [young.p.id, young.rt, young.p.club, young.p.name] : null, tots: tots.map(x => [x.p.id, x.p.pos, x.rt, x.p.club, x.p.name]) };
        Object.assign(awardsOf(y, k), A.by[k]);
        if (was !== pots.p.name) changed.push(`${L.name} Player of the Season: ${pots.p.name} (was ${was || "nobody"})`);
        if (wasY !== (young ? young.p.name : null)) changed.push(`${L.name} Young Player of the Season: ${young ? young.p.name : "none"} (was ${wasY || "nobody"})`); }
      if (changed.length) addMsg({ type: "info", title: `${lbl} awards redone`, body: `Season awards now need a real share of the season, not appearances off the bench. ${lbl}'s have been redone: a player needed three-quarters of the league games. ${changed.join(". ")}.` });
    } } catch (e) { console.error("aw579", e); } }
  /* (1.2.643) one-off: from 1.2.631 nobody aged (a comment cut off the birthday). The first season-end it missed is the
     earliest year when nearly every player's age stayed the same into the next season; each player then gets the
     birthdays he missed since (or since he first appeared, for a player who arrived later). */
  if (!G.ag643) { G.ag643 = true; try {
    const ageAt = p => { const m = {}; for (const r of p.prog || []) if (r && r[1] != null) m[r[0]] = Math.max(m[r[0]] ?? -1, r[1]); return m; };
    const PS = Object.values(G.players || {}).filter(Boolean), same = {}, all = {};
    for (const p of PS) { const m = ageAt(p); m[G.year] = p.age; for (const y of Object.keys(m).map(Number)) if (m[y + 1] != null) { all[y] = (all[y] || 0) + 1; if (m[y + 1] === m[y]) same[y] = (same[y] || 0) + 1; } }
    const Yb = Object.keys(all).map(Number).sort((a, b) => a - b).find(y => all[y] >= 50 && (same[y] || 0) / all[y] > .8);
    if (Yb != null) { let n = 0; for (const p of PS) { const ys = Object.keys(ageAt(p)).map(Number), F = ys.length ? Math.min(...ys) : G.year, miss = G.year - Math.max(Yb, F);
        if (miss > 0) { p.age += miss; n++; } }
      if (n) news(`Correction: since ${seasonLabel(Yb)} players hadn't been getting older. ${n.toLocaleString("en-GB")} players have had their missed birthdays added.`, true); }
  } catch (e) { console.error("ag643", e); } }
  /* (1.2.644) one-off (after the ageing one): academy players who skipped 18 in the ageing correction get the professional-contract question */
  if (!G.t644 && G.club != null) { G.t644 = true; const q = (G.turn18 ||= []); for (const p of my().squad.map(P)) if (p && p.acad && p.age >= 18 && !q.includes(p.id)) q.push(p.id); }
  /* (1.2.642) one-off: old clubs' booked friendly fees catch up */
  if (!G.of642 && G.club != null) { G.of642 = true; try { oldFeesUp(); } catch (e) { console.error("of642", e); } }
  /* (1.2.638) one-off: a naming-rights sponsor whose name starts with "The" gave "The The Stadium". */
  if (!G.sn638 && G.club != null) { G.sn638 = true; const c = my(), d = (c.deals || []).find(x => x.slot === "stadium"); if (d && c.fac && c.fac.stadium.own) c.fac.stadium.name = sponsorGround(d.brand); }
  /* (1.2.636) one-off: clubs at their squad limit kept releasing and re-signing the same free agents. Each player's
     repeat signings by the same club from free agency in the same season are folded into the first, and the repeated
     club names in his list of clubs go too. */
  if (!G.rs636) { G.rs636 = true; let n = 0;
    for (const p of Object.values(G.players)) {
      if (p.tx && p.tx.length) { const seen = new Set(), L = p.tx.filter(t => { if (t[2] !== -1) return true; const k = t[0] + ":" + t[3]; if (seen.has(k)) return false; seen.add(k); return true; }); n += p.tx.length - L.length; p.tx = L; }
      if (p.hist && p.hist.length) p.hist = p.hist.filter((h, i, A) => !i || h[0] !== A[i - 1][0] || h[1] !== A[i - 1][1]);
    } if (n) console.log(`rs636: ${n} repeat signings folded`); }
  /* (1.2.634) one-off: clubs that joined the pyramid from below during the game get a past of their own (see clubBackstory). */
  if (!G.bs634) { G.bs634 = true; const y0 = G.y0 ?? Math.min(G.year, ...G.clubs.filter(Boolean).flatMap(c => (c.trophies || []).map(t => t[0])));
    for (const c of G.clubs) if (c && !c.abroad && !c.back && !isMine(c) && !(G.career || []).some(x => x.id === c.id) && c.founded != null && c.founded >= y0 && c.founded <= G.year) try { clubBackstory(c, c.founded); } catch (e) { console.error("bs634", e); } }
  /* (1.2.631) one-off: the career records counted a retired player's last season twice. Put right from what was kept
     when he retired: his Hall of Fame entry, or failing that every club's record book. */
  if (!G.wr631 && G.wrec && G.wrec.car) { G.wr631 = true; const W = G.wrec.car, al = Object.values(G.alum || {}).flat();
    for (const k of Object.keys(W)) { for (const e of W[k]) { if (e.now || e._fx) continue; e._fx = 1;
        const h = (G.hof || []).find(x => x.name === e.n && x.y === e.y);
        if (h) { e.app = Math.min(e.app, h.apps); e.g = Math.min(e.g, h.goals); if (h.ast != null) e.a = Math.min(e.a ?? h.ast, h.ast); }
        else { const A = al.filter(x => x && x.name === e.n && x.y === e.y), ap = sum(A, x => x.apps || 0); if (ap > 0 && ap < e.app && ap >= e.app - 75) { e.app = ap; e.g = Math.min(e.g, sum(A, x => x.g || 0)); } }
        e.gpg = e.app >= 100 ? Math.round(e.g / e.app * 100) / 100 : 0; }
      W[k].sort((a, b) => (b[k] || 0) - (a[k] || 0)); } }
  /* (1.2.623) one-off (asked for): Liam Howarth's stress fracture is gone */
  if (!G.lh623 && G.club != null) { const p = my().squad.map(P).find(q => q && q.name === "Liam Howarth"); if (p) { G.lh623 = true; p.inj = 0; delete p.injT; delete p.injK; p.unfit = 0; p.fit = 100;
    // and from his record: no major-injury entry, no news or inbox items about it
    if (p.big) { delete p.big; G.bigInj = (G.bigInj || []).filter(id => id !== p.id); }
    const hurt = t => typeof t === "string" && t.includes(p.name) && /injur|fracture|out for/i.test(t);
    G.news = (G.news || []).filter(n => !hurt(n.t)); G.inbox = (G.inbox || []).filter(m => !(m.pid === p.id && /injur/i.test(m.title || "")) && !hurt(m.title));
    for (const L of Object.values(G.stories || {})) for (let i = L.length - 1; i >= 0; i--) if (hurt(L[i].t)) L.splice(i, 1); } }
  /* (1.2.622) one-off: the players Klein walked out on are angry, not low: their unsettled spell goes, except for the
     few still loyal to him (a few weeks, torn) */
  if (!G.ang622) { G.ang622 = true; for (const p of Object.values(G.players)) if (p && p.unsW && /walked out on the team mid-season/.test(p.unsW)) {
      if (p.mgrGrief) p.mgrGrief.angry = true;
      if (p.follow) { p.unsettled = Math.min(p.unsettled || 0, 5); p.unsW = `torn: still loyal to ${p.follow.name}, who walked out mid-season`; } else { p.unsettled = 0; delete p.unsW; } }
    if (G.club != null) { const c = my(); c.morale = clamp((c.morale || 55) + 8, 20, 95); } }
  /* (1.2.621) one-off: the manager you just hired in-season (Nigel Pizarro) is judged from now on, not on the old man's games */
  if (!G.nm621) { G.nm621 = true; const s = G.club != null && staffOf("manager"); if (s && s.since === G.year && s.sinceW == null && G.phase === "season") s.sinceW = G.week;
    if (s) for (const m of G.inbox) if (!m.done && m.key === "pressSack") m.done = true; }
  /* (1.2.616) one-off: an injury-cover question for a position the depth chart already covers */
  if (!G.cv616 && G.club != null) { G.cv616 = true; try { coverAsk(my()); } catch (e) { console.error("cv616", e); } }
  /* (1.2.610) one-off: a club you bought this summer is owed its youth intake (when its academy is built, if it has none yet) */
  if (!G.yi610 && G.club != null) { G.yi610 = true; try { const c = my(); if (G.phase === "summer" && c.ownedFrom === G.year) { G.intakeOwed = { id: c.id, y: G.year }; owedIntake(c); } } catch (e) { console.error("yi610", e); } }
  /* (1.2.609) one-off: old-club friendlies booked for your last club, re-picked home or away for this one */
  if (!G.of609 && G.club != null) { G.of609 = true; try { if (G.phase === "summer") oldRebook(); } catch (e) { console.error("of609", e); } }
  /* (1.2.608) one-off: a club bought in the summer never booked the club you'd just left */
  if (!G.of608 && G.club != null) { G.of608 = true; try { if (G.phase === "summer") oldClubFriendlies(); } catch (e) { console.error("of608", e); } }
  /* (1.2.605) one-off: your manager Thomas Cole goes to a high press, rated 16 across the board, with a known potential of 20 */
  if (!G.tc605) { G.tc605 = true; try { const s = staffOf("manager");
      if (s && s.name === "Thomas Cole") { const want = from20(16); let lo = 0, hi = 100; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (staffEq(m) < want) lo = m; else hi = m; }
        const v = Math.round(hi * 10) / 10; for (const k of Object.keys(s.at)) s.at[k] = v; s.phil = "press"; s.ceil = 99; s.pfix = 1; } } catch (e) { console.error("tc605", e); } }
  /* (1.2.601) one-off: retired graduates were kept without their academy: each goes to the club you owned when he retired
     (in a year you changed clubs, the one he was last at, or else the newer) */
  if (!G.ob601) { G.ob601 = true; try { const SP = myAcadSpans();
      for (const o of G.oldBoys || []) { if (o.ac != null) continue; const fits = SP.filter(sp => o.y >= sp.from && o.y <= sp.to);
        const pickSp = fits.find(sp => CL(sp.id) && CL(sp.id).name === o.last) || fits.sort((a, b) => b.from - a.from)[0]; if (pickSp) o.ac = pickSp.id; } } catch (e) { console.error("ob601", e); } }
  /* (1.2.596) one-off: this pre-season's old-club friendlies still to come go wherever pays more */
  if (!G.of596) { G.of596 = true; try { if (G.phase === "summer") for (const f of G.friendlies || []) { const x = CL(f.opp); if (!x || f.w < G.week || !(f.old || formerClub(x))) continue; Object.assign(f, oldBest(x), { old: true }); } } catch (e) { console.error("of596", e); } }
  /* (1.2.594) one-off: the sell-on for your other academy graduates who left you for a professional club and haven't been sold on since */
  if (!G.so594) { G.so594 = true; try { const got = [];
      for (const p of Object.values(G.players)) { if (!oldBoy(p) || p.retired || p.sellOn || p.club < 0) continue; const c = CL(p.club); if (!c || c.gone || partTimeClub(c)) continue;
        const t = (p.tx || [])[(p.tx || []).length - 1]; if (!t || t[2] !== G.club || t[3] !== c.id) continue;
        p.sellOn = { club: G.club, pct: SELL_ON.pct, y: G.year, auto: true }; got.push(`${p.name} (${c.name})`); }
      if (got.length) news(`Sell-on clauses for ${got.length} of your academy graduates now at professional clubs: you'll get 20% of whatever they're next sold for. ${got.slice(0, 10).join(", ")}${got.length > 10 ? ` and ${got.length - 10} more` : ""}.`, true); } catch (e) { console.error("so594", e); } }
  /* (1.2.593) one-off: Cameron Lawrence turned professional at Lanminster United from your club: your 20% sell-on */
  if (!G.so593) { G.so593 = true; try { const p = Object.values(G.players).find(q => q && q.name === "Cameron Lawrence" && q.club >= 0 && CL(q.club).name === "Lanminster United");
      if (p && !p.sellOn) { p.sellOn = { club: G.club, pct: SELL_ON.pct, y: G.year, auto: true }; news(`Cameron Lawrence turned professional at Lanminster United: you'll get 20% of whatever they sell him for.`, true); } } catch (e) { console.error("so593", e); } }
  /* (1.2.592) one-off: the money is in pounds now: old news and inbox text too */
  if (!G.gbp592) { G.gbp592 = true; try { const fix = v => typeof v === "string" ? v.replace(/\u20ac/g, "\u00a3") : Array.isArray(v) ? v.map(fix) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)])) : v;
    G.news = fix(G.news || []); G.inbox = fix(G.inbox || []); } catch (e) { console.error("gbp592", e); } }
  /* (1.2.591) one-off: players far above a lower-league club's level who signed for it from the free agents (a bug in
     1.2.586 let a club short of players take anyone) go back to the free agents, for clubs at their level to sign. */
  if (!G.star591 && G.club != null) { G.star591 = true; try { const out = [];
    for (const p of Object.values(G.players)) { const c = p && p.club >= 0 ? CL(p.club) : null; if (!c || c.abroad || c.gone || isMine(c) || p.acad) continue;
      if (!hugeAsk(p, c) || p.wage >= hugeWage(p, c) * .5 || !(p.tx || []).some(x => x[0] >= G.year - 3 && x[3] === c.id && x[2] === -1)) continue;  // paid well under what it should have taken
      out.push(`${p.name} (${c.name})`); toFreeAgent(p); }
    if (out.length) news(`${out.length} player${out.length > 1 ? "s" : ""} who signed for far less than ${out.length > 1 ? "they were" : "he was"} worth ${out.length > 1 ? "are" : "is"} back on the market: ${out.slice(0, 8).join(", ")}${out.length > 8 ? ` and ${out.length - 8} more` : ""}.`, true);
  } catch (e) { console.error("star591", e); } }
  /* (1.2.591) one-off: this pre-season too */
  if (!G.ofr591 && G.club != null) { G.ofr591 = true; try { if (G.phase === "summer") oldClubFriendlies(); } catch (e) { console.error("ofr591", e); } }
  /* (1.2.590) one-off: friendlies at home to your old clubs in the last two weeks of pre-season, in place of what was there. */
  if (!G.ofr590 && G.club != null) { G.ofr590 = true; try { if (G.phase === "summer" && G.week <= SUMMER_WEEKS - 2) {
    const old = (G.career || []).map(e => G.clubs.find(x => x && !x.gone && !isMine(x) && (e.id != null ? x.id === e.id : x.name === e.club))).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).reverse().slice(0, 2);
    const ws = [SUMMER_WEEKS - 2, SUMMER_WEEKS - 1];
    if (old.length) { G.friendlies = (G.friendlies || []).filter(f => !ws.slice(0, old.length).includes(f.w));
      old.forEach((x, i) => { G.friendlies.push({ w: ws[i], opp: x.id, home: true, fee: 0 }); (G.fAsked ||= []).includes(x.id) || G.fAsked.push(x.id); });
      news(`Friendlies arranged with your old clubs: ${old.map((x, i) => `${x.name} visit in pre-season week ${ws[i] + 1}`).join("; ")}.`, true); } }
  } catch (e) { console.error("ofr590", e); } }
  /* (1.2.586) one-off: a club you've just bought with too few players (bought before it could re-sign anyone this
     summer) gets thirteen academy graduates, made like an academy-only club's founders, at the positions it's short of. */
  if (!G.bq586 && G.club != null) { G.bq586 = true; try { const c = my(), first = () => c.squad.map(P).filter(p => p && !p.acad);
    if (c.ownedFrom === G.year && G.phase === "summer" && first().length < 16) {
      const need = [], mean = youthBase(c, c.fac.acad.lvl || 1) - 2, have = {}; for (const p of first()) have[p.pos] = (have[p.pos] || 0) + 1;
      while (need.length < 13) { const pos = Object.keys(SQUAD_MIX).sort((a, b) => (have[a] || 0) / SQUAD_MIX[a] - (have[b] || 0) / SQUAD_MIX[b])[0]; need.push(pos); have[pos] = (have[pos] || 0) + 1; }
      const added = need.map(pos => { const age = ri(16, 18), pot = Math.round(oldToNew(drawPotential(mean, 1, 1))), ovr = clamp(Math.round(pot * rf(.48, .6) + (age - 15) * 2 + normal() * 3), 12, pot);
        const p = makePlayer({ pos, ovr, age, nat: "ENG", club: c.id, pot, wage: Math.max(1000, Math.round(wageAt(ovr, c.tier) / 100) * 100) });
        p.yrs = 4; p.dealY = G.year; p.yAcad = c.id; acadLocal(p, c); growthType(p); c.squad.push(p.id); p.hist.push([G.year, c.short]); return p; });
      c.budget.wages = Math.max(c.budget.wages, Math.round(wageBill(c) * 1.05));
      addMsg({ type: "info", title: "13 academy graduates join the first team", body: `The academy has stepped up: ${added.map(p => `${p.name} (${p.pos}, ${p.age})`).join(", ")} sign four-year deals.` }); }
  } catch (e) { console.error("bq586", e); } }
  /* (1.2.574) one-off: open loan offers get your feeder clubs, where they'd suit the player */
  if (!G.fl574 && G.club != null) { G.fl574 = true; try { for (const m of G.inbox.filter(m => m.key === "loanOffer" && !m.done && m.data.offers && G.players[m.data.pid])) { const add = feederLoanOffers(G.players[m.data.pid], m.data.offers); if (add.length) { m.data.offers.push(...add); loanOfferText(m); } } } catch (e) { console.error("fl574", e); } }
  /* (1.2.573) one-off: a manager who left you this year or last, and isn't in a job, goes back on the hiring list */
  if (!G.exm573 && G.club != null) { G.exm573 = true; try { const busy = new Set(G.clubs.filter(x => x && x.coach).map(x => x.coach.name)), L = (candidates("manager"), G.pools.manager.list);
    for (const e of (G.exMgr || []).filter(e => G.year - e.y <= 1 && !busy.has(e.name) && e.age + (G.year - e.y) < 68 && !L.some(x => x.name === e.name))) {
      const s = genStaff("manager", Math.max(attraction(), 60)); Object.assign(s, { name: e.name, g: e.g || "m", age: e.age + (G.year - e.y), emp: null, coachOf: null, left: { how: e.how, y: e.y } });
      if (e.style) s.phil = e.style; if (e.form) s.form = e.form; if (e.tac != null) s.at.tac = e.tac; if (e.dev != null) s.at.dev = e.dev; if (e.tac != null && e.dev != null) s.at.mot = Math.round((e.tac + e.dev) / 2);
      s.demand = Math.round(staffMarket(s) * 1.1 / 1000) * 1000; L.push(s); } } catch (e) { console.error("exm573", e); } }
  /* (1.2.568) one-off: corporate seats now have a price of their own; a game that has them keeps what they were let for */
  if (!G.corp568 && G.club != null) { G.corp568 = true; const c = my(); if (c && c.prices && c.prices.corp == null && corpSeats(c)) c.prices.corp = REF_CORP[c.tier]; }
  /* (1.2.566) one-off: a game already on its last week, with the last game away, gets its watch party offer now */
  if (!G.wp566 && G.club != null) { G.wp566 = true; try { if (G.phase === "season" && !G.inbox.some(m => m.key === "watch" && m.y === G.year)) watchPartyWeek(); } catch (e) { console.error("wp566", e); } }
  /* (1.2.560) one-off: in the Fenmere FC game, Sam Ashdown's ratings go up together until he's rated 9 */
  if (!G.ash560 && G.club != null) { G.ash560 = true; const c = my(), p = c && c.name === "Fenmere FC" && c.squad.map(P).find(q => q && q.name === "Sam Ashdown");
    if (p && r20(p.ovr) < 9) { for (let i = 0; i < 80 && r20(p.ovr) < 9; i++) { for (const k in p.at) p.at[k] = Math.min(99, p.at[k] + 1); setOvr(p); }
      if (p.pot != null && p.pot < p.ovr) p.pot = p.ovr; news(`Sam Ashdown is now rated ${r20(p.ovr)}.`); } }
  /* (1.2.549) one-off: anyone in the game (not retired) with a famous footballer's surname gets the slightly different one */
  if (!G.sur549) { G.sur549 = true; const L = [], swap = n => { const [f, ...r] = n.split(" "), s = SURNAME_SWAP[r.join(" ")]; return s ? f + " " + s : null; };
    for (const p of Object.values(G.players)) { if (!p || p.retired || !p.name) continue; const nn = swap(p.name); if (!nn || REAL_NAMES.has(nn)) continue;
      if (G.club != null && p.club === G.club) L.push(`${p.name} is now ${nn}`); p.name = nn; }
    for (const c of G.clubs || []) { if (!c) continue; if (c.coach && c.coach.name && swap(c.coach.name)) c.coach.name = swap(c.coach.name);
      for (const s of Object.values(c.staff || {})) if (s && s.name && swap(s.name)) { const nn = swap(s.name); if (c.id === G.club) L.push(`${s.name} (staff) is now ${nn}`); s.name = nn; } }
    if (L.length) news(`A name change, so nobody in your club has a famous footballer's surname: ${L.join(", ")}.`, true); }
  /* (1.2.543) one-off: anyone in the game (not retired) whose made-up name is a real footballer's or manager's gets a new
     first name, keeping his surname */
  if (!G.real543) { G.real543 = true; const L = [], re = n => { const sur = n.split(" ").slice(1).join(" ");
      return notReal(() => engName().split(" ")[0] + " " + sur); };
    for (const p of Object.values(G.players)) { if (!p || p.retired || !REAL_NAMES.has(p.name)) continue; const was = p.name;
      p.name = notReal(() => (p.nat && p.nat !== "ENG" && NAMES[p.nat] ? pick(NAMES[p.nat][0]) : engName().split(" ")[0]) + " " + was.split(" ").slice(1).join(" "));
      if (G.club != null && p.club === G.club) L.push(`${was} is now ${p.name}`); }
    for (const c of G.clubs || []) { if (!c) continue; if (c.coach && REAL_NAMES.has(c.coach.name)) c.coach.name = re(c.coach.name);
      for (const s of Object.values(c.staff || {})) if (s && REAL_NAMES.has(s.name)) { const was = s.name; s.name = re(was); if (c.id === G.club) L.push(`${was} (staff) is now ${s.name}`); } }
    if (L.length) news(`A name change, so nobody in your club shares a real footballer's name: ${L.join(", ")}.`, true); }
  /* (1.2.532) a bid that said he wanted the move just after he signed a new contract with you: he doesn't */
  if (!G.renew532 && G.year <= 2036 && G.club != null && my().name === "Porthgwarra FC") { G.renew532 = true;
    for (const m of G.inbox || []) if ((m.type === "bid" || m.type === "war") && !m.done && m.keen && justRenewed(G.players[m.pid])) { m.keen = false; delete G.players[m.pid].wm; } }
  /* (1.2.531) wage help was worked out on the wage his old club paid him, not the one you agreed: put it right */
  if (!G.wfix531 && G.year <= 2035 && G.club != null && my().name === "Porthgwarra FC") { G.wfix531 = true;
    for (const id of G.wsubs || []) { const p = G.players[id]; if (!p || !p.wsub || !p.wsub.share || p.club !== G.club) continue;
      const was = p.wsub.amt / p.wsub.share, amt = Math.round(Math.min(p.wage * p.wsub.share, was) / 100) * 100;
      if (amt > p.wsub.amt) { news(`${CL(p.wsub.club) ? CL(p.wsub.club).name : "His old club"} now pay ${pw(amt)} of ${p.name}'s wages (${Math.round(p.wsub.share * 100)}%), as agreed.`); p.wsub.amt = amt; } } }
  /* (1.2.519) a depth chart alert in the old one-paragraph layout is sent again in the new one */
  if (G.club != null && (G.inbox || []).some(m => !m.dm && /should move up your depth chart/.test(m.title || ""))) try {
    G.inbox = G.inbox.filter(m => m.dm || !/should move up your depth chart/.test(m.title || "")); G.depthWarn = {}; depthWarnWeek(); } catch (e) { console.error("dm519", e); }
  /* (1.2.518) one-off, asked for: Jamie Brennan becomes a runner in behind, his pace and stamina raised until he's rated 10 as one */
  if (!G.rib518 && G.club != null && my().name === "Porthgwarra FC" && G.year >= 2030) { G.rib518 = true;
    const p = my().squad.map(P).find(x => x && x.name === "Jamie Brennan" && x.pos === "ST");
    if (p) try { const was = p.ovr, from = (archetypeOf(p) || ["Poacher"])[0], a0 = { pac: p.at.pac, sta: p.at.sta };
      p.style = "RIB"; p.restyled = { from, y: G.year }; setOvr(p);
      for (let i = 0; r20(p.ovr) < 10 && p.at.pac < 99 && i < 200; i++) { p.at.pac++; if (p.at.sta < 99) p.at.sta++; setOvr(p); }  /* stamina rises with it (it doesn't count in a striker's rating) */
      p.pot = Math.max(p.pot, p.ovr);
      news(`${p.name} becomes a runner in behind (was ${/^[AEIOU]/.test(from) ? "an" : "a"} ${from.toLowerCase()}): extra work on his pace (${r20(a0.pac)} to ${r20(p.at.pac)}) and stamina (${r20(a0.sta)} to ${r20(p.at.sta)}), and he's now rated ${r20(p.ovr)} (was ${r20(was)}).`, true); } catch (e) { console.error("rib518", e); } }
  /* (1.2.510) one-off, asked for: Porthgwarra get a wild storyline find now; the find clock stays where it is */
  if (!G.wild510 && G.club != null) { G.wild510 = true; const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly && G.year >= 2027) { G.findPend = pick(["nan", "lost", "mascot", "window", "dog", "delivery", "ballboy", "viral", "convert", "penalty", "schools", "bloomer"]); G.findWild = true; G.findClock = G.findWk || 0; } }
  /* (1.2.508) one-off, asked for: about half of your academy players and graduates without a story get one */
  if (!G.grad508 && G.club != null) { G.grad508 = true; for (const id of my().squad) { const p = G.players[id]; if (p && p.yAcad === G.club && !p.origin && R() < .5) try { gradStory(p); const h = (p.hist || []).find(r => r[1] === my().short); if (h) p.origin.y = h[0]; } catch (e) { console.error("grad", e); } } }
  /* (1.2.504) one-off, asked for: Porthgwarra get a storyline find, a lad whose family has just moved to the town, and the find clock restarts at the beginning of year 5 */
  if (!G.fam504 && G.club != null) { G.fam504 = true; const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly && G.year >= 2027) { G.findPend = "family"; G.findClock = 4 * (SEASON_WEEKS - 6); } }
  /* (1.2.503) bids waiting for a player who has since agreed to stay are withdrawn */
  try { for (const p of Object.values(G.players)) if (p && staysPut(p) && (G.inbox || []).some(m => (m.type === "bid" || m.type === "war") && !m.done && m.pid === p.id)) dropBidsStay(p); } catch (e) { console.error("stay bids", e); }
  /* (1.2.501) a missed first-season mid-season intake happens now */
  try { if (G.club != null) midIntake(); } catch (e) { console.error("mid intake", e); }
  /* (1.2.500) cards about contract offers for players who've promised to stay are withdrawn (and stay withdrawn: the check runs every load) */
  try { for (const m of G.inbox || []) if (!m.done && POACH_KEYS.includes(m.key) && m.data && promisedStay(G.players[m.data.pid])) { m.done = true; m.answer = "withdrawn: he's promised to stay"; } } catch (e) { console.error("poach", e); }
  /* (1.2.491) one-off: last season's league review, as asked */
  if (!G.lgr491 && G.club != null) { G.lgr491 = true; const c = my(), y = G.phase === "summer" ? G.year - 1 : null, r = y != null && (c.tl || []).find(r => r[0] === y);
    if (r && !(G.inbox || []).some(m => m.type === "lgReview" && m.d && m.d.y === y)) try { leagueReviewPast(r[1], y); } catch (e) { console.error("league review", e); } }
  /* (1.2.488) one-off: the winning feeling again, replacing a trophy hangover drawn this season (1.2.486 left it alone), as asked */
  if (!G.win488 && G.club != null) { G.win488 = true; const c = my(); if (c.name === "Porthgwarra FC" && G.year >= 2050 && majorWin(c) && c.sfWhy !== "the winning feeling") {
    if (c.crisis && c.crisis.y === G.year) delete c.crisis;
    c.sf = Math.round(Math.min(4, Math.max(c.sf || 0, 0) + winFeel(c)) * 10) / 10; c.sfWhy = "the winning feeling"; G.win486 = true;
    news(`The winning feeling: after last season's trophies, the squad starts the new season full of confidence (club form ${c.sf > 0 ? "+" : ""}${c.sf}).`, true); } }
  /* (1.2.486) one-off: the winning feeling for this season (the Premier Division and a cup last season), as asked */
  if (!G.win486 && G.club != null) { G.win486 = true; const c = my(); if (c.name === "Porthgwarra FC" && G.year >= 2050 && majorWin(c) && !(c.crisis && c.crisis.y === G.year)) {
    c.sf = Math.round(Math.min(4, Math.max(c.sf || 0, 0) + winFeel(c)) * 10) / 10; c.sfWhy = "the winning feeling"; news(`The winning feeling: after last season's trophies, the squad starts the new season full of confidence (club form ${c.sf > 0 ? "+" : ""}${c.sf}).`, true); } }
  /* (1.2.482) one-off: Fabian Watkins, a club legend re-signed this summer, gets his welcome home, as asked */
  if (!G.fab482 && G.club != null) { G.fab482 = true; const c = my(); if (c.name === "Porthgwarra FC" && G.year >= 2049)
    for (const p of Object.values(G.players)) if (p && p.club === G.club && p.name === "Fabian Watkins") try { welcomeHome(p, c, "legend"); } catch (e) { console.error("fabian", e); } }
  /* (1.2.479) one-off: Rio Tyler set back to where he was before this summer's slump, as asked */
  if (!G.rio479 && G.club != null) { G.rio479 = true; const c = my(); if (c.name === "Porthgwarra FC" && G.year >= 2047)
    for (const p of Object.values(G.players)) if (p && p.club === G.club && p.name === "Rio Tyler") { const row = (p.prog || []).filter(r => r[0] === G.year - 1).pop();
      const d = row && p.r0 != null ? p.r0 - r20(row[2]) : 0; if (d <= 0 || d > 3) continue;
      const s = to20(p.ovr), sp = to20(Math.max(p.pot, p.ovr)), ovr = clamp(Math.round(from20(clamp(s + d, 1, 20))), 1, 100);
      for (let n = 0; r20(p.ovr) < r20(ovr) && n < 40; n++) shiftPlayer(p, 1); p.pot = clamp(Math.max(p.ovr, Math.round(from20(clamp(sp + d, 1, 20)))), p.ovr, 100);
      news(`${p.name} gets back what he lost in the summer's slump: now rated ${r20(p.ovr)}.`, true); } }
  /* (1.2.476) one-off: this season's preview, sent again in week 2 (the season had begun), as asked */
  if (!G.prev476 && G.club != null) { G.prev476 = true; if (my().name === "Porthgwarra FC" && G.year >= 2046 && G.phase === "season" && G.week <= 1) G.prevPend = G.year; }
  /* (1.2.475) one-off: Arthur Fitzpatrick (Porthgwarra academy) moved from central to attacking midfield, as asked */
  if (!G.art475 && G.club != null) { G.art475 = true; const c = my(); if (c.name === "Porthgwarra FC" && G.year >= 2046)
    for (const p of Object.values(G.players)) if (p && p.club === G.club && p.name === "Arthur Fitzpatrick" && p.pos === "CM") { delete p.rt; try { retrainNow(p, "AM"); news(`${p.name} moves from central to attacking midfield.`, true); } catch (e) { console.error("arthur", e); } } }
  /* (1.2.474) one-off: Tom Scott (Porthgwarra academy) moved from central to defensive midfield, as asked */
  if (!G.tom474 && G.club != null) { G.tom474 = true; const c = my(); if (c.name === "Porthgwarra FC" && G.year >= 2046)
    for (const p of Object.values(G.players)) if (p && p.club === G.club && p.name === "Tom Scott" && p.pos === "CM") { delete p.rt; try { retrainNow(p, "DM"); news(`${p.name} moves from central to defensive midfield.`, true); } catch (e) { console.error("tom", e); } } }
  /* (1.2.473) one-off: this season's preview, if it has already begun (a preview comes at week 1 from now on) */
  if (!G.prev473 && G.club != null) { G.prev473 = true; if (G.phase === "season" && !(G.inbox || []).some(m => m.type === "preview" && m.y === G.year)) try { seasonPreview(); } catch (e) { console.error("preview", e); } }
  /* (1.2.471) one-off: swap this season's find (from 1.2.470) for a different one, as asked */
  if (!G.find471 && G.find469 && G.club != null) { G.find471 = true; const c = my();
    if (c.name === "Porthgwarra FC" && G.acadOnly && G.year >= 2044) {
      const m = (G.inbox || []).filter(x => x.key === "find" && x.y === G.year).sort((x, y) => y.id - x.id)[0];
      if (m) { for (const id of [m.data.pid, m.data.pid2]) { const p = id != null && G.players[id]; if (!p || !p.find) continue;
          if (p.club >= 0) { leaveClub(p); c.squad = c.squad.filter(i => i !== p.id); } G.fa = (G.fa || []).filter(i => i !== p.id); delete G.players[p.id]; }
        G.inbox = G.inbox.filter(x => x !== m && !(x.pid != null && (x.pid === m.data.pid || x.pid === m.data.pid2))); }
      try { G.findY = 0; inSeasonFind(true); } catch (e) { console.error("find", e); } if (G.findY !== G.year) G.findPend = true; } }
  /* (1.2.469) one-off: an academy find this season, as asked (the clock starts again from it, as with any find) */
  if (!G.find469 && G.club != null) { G.find469 = true; const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly && G.year >= 2044) { try { G.findY = 0; inSeasonFind(true); } catch (e) { console.error("find", e); } if (G.findY !== G.year) G.findPend = true; } }
  /* (1.2.463) one-off: take players who've just left you off an open "come home" card */
  if (!G.back463) { G.back463 = true; for (const m of G.inbox || []) if (m.key === "acadBacks" && !m.done && m.data && m.data.list) { m.data.list = m.data.list.filter(e => { const q = G.players[e.pid]; return !q || !leftUsLately(q); }); if (m.data.list.length) { const n = m.data.list.length; m.title = `${n === 1 ? "One of our own wants" : `${n} of our own want`} to come home`; } else { m.done = true; m.answer = "lapsed"; } } }
  /* (1.2.461) one-off: a player on loan isn't on a transfer list (a stale flag showed as "listed by you") */
  if (!G.loanTL461) { G.loanTL461 = true; for (const p of Object.values(G.players)) if (p && p.loan && p.list && !p.req) { p.list = false; delete p.listBy; delete p.askP; } }
  /* (1.2.459) one-off: Rhys Trevithick (Porthgwarra academy) retrained as a ball-winner, as asked */
  if (!G.rhys459 && G.club != null) { G.rhys459 = true; const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly && G.year >= 2035) Object.values(G.players).filter(p => p && p.club === G.club && p.name === "Rhys Trevithick" && p.pos === "DM" && p.style !== "BW").forEach(p => {
    const from = archetypeOf(p)[0], was = p.ovr; p.style = "BW"; p.restyled = { from, y: G.year }; delete p.rt; setOvr(p); p.pot = Math.max(p.ovr, p.pot + (p.ovr - was));
    news(`${p.name} retrains as a ball-winner (was ${/^[AEIOU]/.test(from) ? "an" : "a"} ${from.toLowerCase()}).`, true); }); }
  if (!G.find457 && G.club != null) { G.find457 = true; const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly && G.year >= 2035) G.findPend = true; }
  if (G.findPend) { /* (1.2.458) in the summer too */ try { G.findY = 0; inSeasonFind(G.findPend); } catch (e) { console.error("find", e); } if (G.findY === G.year) { delete G.findPend; G.findWk = G.findClock ?? 2 * (SEASON_WEEKS - 6); delete G.findClock; } }
  // (1.2.456) one-off, asked for: Porthgwarra's Jarell Kitson was promised a move if a big club came in next summer, but
  // bids turned down before then upset him (a bug, now fixed). His grievances go, and the promise stands for next summer.
  if (!G.kitson456 && G.club != null) { G.kitson456 = true; const c = my(); const p = c.name === "Porthgwarra FC" ? c.squad.map(P).find(q => q && q.name === "Jarell Kitson") : null;
    if (p) { const byReq = p.req && listWho(p) === "req"; p.req = 0; if (byReq || p.list) p.list = false; delete p.strike; delete p.struck; delete p.reqK; delete p.reqN; p.blocked = 0; p.unsettled = 0; p.payGrudge = 0; delete p.mgrGrief;
      p.goPromise = G.phase === "summer" ? G.year : G.year + 1;
      for (const m of G.inbox || []) if (!m.done && ["treq", "homeGo"].includes(m.key) && m.data && m.data.pid === p.id) { m.done = true; m.answer = "settled"; }
      news(`${p.name} has settled: he knows he can go if a big club comes in next summer, as you promised.`); } }
  // (1.2.448) one-off, asked for: every other Crowther in the 2035 Porthgwarra save gets a new surname, everywhere it appears
  // (players, old boys, records, news). Each full name maps to one new name, so the same person stays the same person.
  if (!G.crow448 && G.club != null) { G.crow448 = true; const c = my();
    if (c.name === "Porthgwarra FC" && G.year >= 2035 && G.year <= 2037) {
      const names = new Map([["Riley Crowther", "Riley Jeter"]]), used = new Set(), sur = NAMES.ENG[1].filter(n => n !== "Crowther");  // Riley is Riley Jeter (1.2.446)
      for (const p of Object.values(G.players)) if (/ Crowther$/.test(p.name) && !names.has(p.name)) { let n; do n = pick(sur); while (used.has(n)); used.add(n); names.set(p.name, p.name.replace(/ Crowther$/, " " + n)); }
      const walk = o => { for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === "string") { if (v.includes("Crowther")) o[k] = v.replace(/([A-Z][\w'-]+) Crowther/g, (m, f) => { if (!names.has(m)) { let n; do n = pick(sur); while (used.has(n)); used.add(n); names.set(m, f + " " + n); } return names.get(m); }); } else if (v && typeof v === "object") walk(v); } };
      walk(G); } }
  // (1.2.446) one-off, asked for: Porthgwarra's academy winger Riley Crowther (2035) is renamed Riley Jeter, news and messages too.
  if (!G.jeter446 && G.club != null) { G.jeter446 = true; const p = G.players[24007], c = my();
    if (p && p.name === "Riley Crowther" && p.club === c.id && c.name === "Porthgwarra FC" && G.year >= 2035 && G.year <= 2037) { p.name = "Riley Jeter";
      const fix = o => { for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === "string") { if (v.includes("Riley Crowther")) o[k] = v.split("Riley Crowther").join("Riley Jeter"); } else if (v && typeof v === "object") fix(v); } };
      for (const k of ["news", "inbox", "msgs", "myRes", "stories"]) if (G[k]) fix(G[k]); } }
  // (1.2.443) The new-manager effect is always a lift now: any club in a dip from it gets the lift instead.
  if (!G.bounce443 && G.club != null) { G.bounce443 = true; for (const c of G.clubs) if (c.bounceS < 0) c.bounceS = 1; }
  // (1.2.436/437) one-off, asked for: the academy-only save (2028, manager vacant) gets a manager like Rob Massey (high press 4-2-3-1; 7/10/11,
  // hands-on 12, rotation 11, potential 11-13) on £20/wk for three years. The one he replaces goes with no payoff.
  if (!G.mgr437 && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly && G.year <= 2028 && !c.staff.manager) { G.mgr437 = G.mgr436 = G.mgr433 = true;
    const s = genStaff("manager", 14); Object.assign(s, { phil: "press", form: "4-2-3-1", focus: "balanced", age: 39, at: { tac: 49.5, mot: 63.5, dev: 68.5 }, ceil: 84, pn: -1, tol: 60, rot: 55, demand: 1040 });
    c.staff.manager = null; hire(s, 1040, 3); s.trust = 65; s.tbase = { t: 65, y: G.year, k: `When you hired ${pr(s, "him")}` }; } }
  // (1.2.435) one-off, asked for: the 2026 academy-only save whose founding squad was made twice. The first squad's boys
  // aren't academy graduates (they never played for the club); the "come home" card goes; the squad is rebuilt for the
  // style picked at the start, if it hasn't played yet.
  if (!G.found435 && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly && G.year === 2026 && !(G.history || []).length) { G.found435 = true;
    let n = 0; for (const p of Object.values(G.players)) if (p && p.yAcad === c.id && p.club !== c.id && !(p.hist || []).length && !(p.tot || [])[0] && !(p.s && p.s.app)) { delete p.yAcad; n++; }
    G.inbox = G.inbox.filter(m => !(m.key === "acadBacks" && !m.done));
    const sq = c.squad.map(P).filter(Boolean); if (G.build && STYLES[G.build] && sq.every(p => !(p.tot || [])[0] && !(p.s && p.s.app))) moldSquad(c, G.build);
    if (n) news(`Sorted: the ${n} boys from the first trial day never played for the club, so they aren't academy graduates. The squad is built for ${STYLES[G.build] ? STYLES[G.build].l.toLowerCase() : "your style"} again.`, true); } }
  // (1.2.433) one-off, asked for: Porthgwarra's 2026 save gets a high-press 4-2-3-1 manager on £20 a week, rated for the bottom division.
  if (!G.mgr433 && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly && G.year === 2026 && c.tier === 7) { G.mgr433 = true;
    const s = genStaff("manager", 14); Object.assign(s, { phil: "press", form: "4-2-3-1", focus: "balanced", age: 38, at: { tac: 48, mot: 38, dev: 36 }, ceil: 56, demand: 1040 });
    hire(s, 1040, 3); s.trust = 65; if (s.tbase) s.tbase = { t: 65, y: G.year, k: "When you hired him" }; } }
  // (1.2.428) The awards history: last season's card as it was, and earlier seasons rebuilt from the honours players hold.
  if (!G.awH428) { G.awH428 = true; try { const H = (G.awardsH ||= {});
    if (G.awards && G.awards.by) for (const [k, A] of Object.entries(G.awards.by)) Object.assign(((H[G.awards.y] ||= {})[k] ||= {}), A);
    const KIND = [["Young Player of the Season", "ypots"], ["Player of the Season", "pots"], ["Team of the Season", "tots"], ["Golden Boot", "boot"], ["Most assists", "assist"], ["Golden Glove", "glove"]];
    const lgOf = t => Object.keys(LEAGUES).find(k => t.includes(`, ${LEAGUES[k].name} `)), ORD = ["GK", "FB", "CB", "DM", "CM", "AM", "W", "ST"];
    const add = (id, name, pos, y, t, short) => { const kd = (KIND.find(([s]) => t.startsWith(s + ",")) || [])[1], k = kd && lgOf(t); if (!k) return;
      const A = ((H[y] ||= {})[k] ||= {}), m = t.match(/\(([^)]*)\)$/), v = m ? (m[1].match(/[\d.]+/) || [])[0] : null, nv = v == null ? null : +v, r = [id, nv, null, name, short || ""];
      if (kd === "pots" || kd === "ypots") { const f = kd === "pots" ? "pots" : "young"; if (!A[f]) A[f] = r; }
      else if (kd === "tots") { if (!A.totsFull) { (A.tots ||= []); if (!A.tots.some(x => x[0] === id)) A.tots.push([id, pos, null, null, name, short || ""]); } }
      else { const L = (A[kd + "X"] ||= []); if (!L.some(x => x[0] === id)) L.push(r); } };
    for (const y in H) for (const k in H[y]) if (H[y][k].tots) H[y][k].totsFull = true;
    for (const p of Object.values(G.players)) if (p && p.acc) for (const [y, , t] of p.acc) add(p.id, p.name, p.pos, y, t, ((p.hist || []).filter(h => h[0] <= y).pop() || [])[1]);
    for (const a of Object.values(G.arch || {})) for (const [y, t] of a.acc || []) add(a.id, a.n, a.pos, y, t, "");
    for (const y in H) for (const k in H[y]) { const A = H[y][k]; for (const f of ["boot", "assist", "glove"]) { if (A[f + "X"] && !A[f]) A[f] = A[f + "X"]; delete A[f + "X"]; }
      if (A.tots && !A.totsFull) A.tots.sort((a, b) => ORD.indexOf(a[1]) - ORD.indexOf(b[1])); delete A.totsFull; }
  } catch (e) { console.error("awH428", e); } }
  // (1.2.422) one-off, asked for: the boardroom slump rolled straight after the Champions Cup win is lifted.
  if (!G.slump422 && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly) { G.slump422 = true;
    if (c.crisis && c.crisis.y === G.year && c.crisis.why === "chaos in the boardroom") { c.sf = Math.round(((c.sf || 0) - c.crisis.v) * 10) / 10; delete c.crisis; delete c.sfWhy;
      G.inbox = G.inbox.filter(m => !(m.key === "crisis" && !m.done)); news(`The boardroom trouble is sorted before a ball is kicked: no slump this season. Club form is ${c.sf} on attack and defence.`, true); } } }
  // (1.2.404) one-off, asked for: Bradley Turton (academy) retrains from attacking midfielder to defensive midfielder.
  if (!G.turtonDM && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly) {
    const p = Object.values(G.players).find(x => x && x.club === c.id && x.name === "Bradley Turton" && x.pos === "AM");
    if (p) { G.turtonDM = true; if (p.rt) { delete p.rt; G.rtList = (G.rtList || []).filter(id => id !== p.id); } delete p.rtPen; retrainNow(p, "DM"); } } }
  // (1.2.402) one-off, asked for: Porthgwarra's bad season (a crisis whose record had gone, so the new manager couldn't
  // ease it) is cleared.
  if (!G.sfFix402 && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly) { G.sfFix402 = true;
    if ((c.sf || 0) < 0) { const was = c.sf; c.sf = 0; delete c.crisis; delete c.sfWhy;
      addMsg({ type: "info", title: "The cloud lifts", body: `Whatever had been holding the club back is gone: club form is back to normal (it was ${was} on attack and defence).` }); } } }
  // (1.2.401) one-off, asked for: nobody at Porthgwarra was close to Ian Alexander-Arnold, so his leaving shouldn't have
  // upset anyone: every grievance over it is cleared and the transfer requests over it withdrawn.
  if (!G.ianGone && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly) { G.ianGone = true; const fixed = [];
    for (const p of c.squad.map(P)) { if (!p) continue;
      const m = G.inbox.find(q => q.key === "treq" && !q.done && q.data && q.data.pid === p.id && (q.data.why || []).some(w => /manager/.test(w)));
      if (!p.mgrGrief && !m) continue;
      if (p.mgrGrief) { p.unsettled = 0; delete p.mgrGrief; }
      if (m) { m.done = true; m.answer = "withdrawn"; p.req = 0; delete p.reqWhy; }
      fixed.push(p.name); }
    if (fixed.length) addMsg({ type: "info", title: "The dressing room has settled", body: `Nobody was that close to the old manager after all. ${fixed.join(", ")} ${fixed.length > 1 ? "are" : "is"} settled again, and any transfer request over it is withdrawn.` }); } }
  // (1.2.399) one-off, asked for: Lucas Lamb back to a runner in behind (his composure stays).
  if (!G.lambRIB && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly) { const p = c.squad.map(P).find(x => x && x.name === "Lucas Lamb" && x.pos === "ST");
    if (p) { G.lambRIB = true; G.lambPOA = true; const was = p.ovr, from = (archetypeOf(p) || ["a poacher"])[0];
      p.style = "RIB"; p.restyled = { from, y: G.year }; setOvr(p); p.pot = Math.max(p.ovr, p.pot + (p.ovr - was));
      news(`${p.name} goes back to being a runner in behind (was ${/^[AEIOU]/.test(from) ? "an" : "a"} ${from.toLowerCase()}): now rated ${r20(p.ovr)} (was ${r20(was)}).`, true); } } }
  // (1.2.398) one-off, asked for: every player at the club is settled again.
  if (!G.settle398 && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly) { G.settle398 = true;
    const ps = Object.values(G.players).filter(p => p && p.club === c.id && p.unsettled > 0); for (const p of ps) p.unsettled = 0;
    if (ps.length) news(`The dressing room settles: ${ps.map(p => p.name).join(", ")} ${ps.length > 1 ? "are" : "is"} happy again.`); } }
  if (!G.lambPOA && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly) { const p = c.squad.map(P).find(x => x && x.name === "Lucas Lamb" && x.pos === "ST");
    if (p) { G.lambPOA = true; const was = p.ovr, from = (archetypeOf(p) || ["a deep-lying forward"])[0]; if (p.rt) { delete p.rt; G.rtList = (G.rtList || []).filter(id => id !== p.id); }
      delete p.rtPen; p.style = "POA"; p.restyled = { from, y: G.year }; const wc = r20(p.at.cmp); p.at.cmp = Math.max(p.at.cmp, 80); setOvr(p); p.pot = Math.max(p.ovr, p.pot + (p.ovr - was));
      news(`${p.name} retrains as a poacher (was ${/^[AEIOU]/.test(from) ? "an" : "a"} ${from.toLowerCase()}): now rated ${r20(p.ovr)} (was ${r20(was)}), and his composure is ${r20(p.at.cmp)} (was ${wc}).`, true); } } }
  // (1.2.392) Porthgwarra FC: Myles Harrop, recalled by Harstead United in January without a word, back on loan, his wages all paid by them.
  if (!G.harropLoan && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly) {
    const p = Object.values(G.players).find(x => x && x.name === "Myles Harrop" && x.club >= 0 && CL(x.club) && CL(x.club).name === "Harstead United" && !x.loan);
    if (p) { G.harropLoan = true; const h = CL(p.club);
      h.squad = h.squad.filter(id => id !== p.id); c.squad.push(p.id); p.club = c.id; p.loan = { from: h.id, to: c.id, share: 0, neg: true }; p.unsettled = 0;
      (G.loanList ||= []).includes(p.id) || G.loanList.push(p.id); if (typeof registerNew === "function") registerNew(p, c, true);
      news(`${p.name} is back with you on loan from ${h.name} until the end of the season; they pay all of his wages.`, true); } } }
  // (1.2.391) Porthgwarra FC: Nigel Budd's sale to Jönken IF (£1M, a wrong button) undone: he comes back on the terms he had.
  if (!G.buddBack && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly) {
    const p = Object.values(G.players).find(x => x && x.name === "Nigel Budd" && x.club >= 0 && CL(x.club) && /^J.nken/.test(CL(x.club).name));
    const L = p && (G.tlog || []).find(m => m.kind === "out" && m.id === p.id); if (p && L) { G.buddBack = true; const b = CL(p.club), fee = L.fee || 0;
      c.cash -= fee; book("sales", -fee); if (b.abroad) { b.tb = tbOf(b) + fee; b.fsold = b.fsold; } else { b.tb = tbOf(b) + fee; b.tnet = (b.tnet || 0) + fee; }
      b.squad = b.squad.filter(id => id !== p.id); p.club = c.id; c.squad.push(p.id); delete p.buyW; delete p.sellOn; delete p.list; delete p.inW;
      if (L.wage != null) p.wage = L.wage; const e = (p.payLog || [])[0]; p.yrs = e && e.yrs ? Math.max(1, e.yrs - (G.year - e.y)) : Math.max(1, p.yrs || 1);
      if (p.tx && p.tx.length && p.tx[p.tx.length - 1][3] === b.id) p.tx.pop(); if (p.hist && p.hist.length && p.hist[p.hist.length - 1][1] === b.short) p.hist.pop();
      G.tlog = G.tlog.filter(m => m !== L);
      // the manager's displeasure and the supporters' reaction to the sale, if there was any, go too
      const s = staffOf("manager"), t = s && (s.tlog || []).find(x => x.y === G.year && x.k === "Selling first-choice players");
      if (t && G.news.some(n => n.t && n.t.includes(p.name) && /rather have kept|want to lose/.test(n.t))) { s.trust = clamp(s.trust - t.d / t.n, 0, 100); t.d -= t.d / t.n; if (--t.n <= 0) s.tlog = s.tlog.filter(x => x !== t); }
      const ji = G.news.findIndex(n => n.t && n.t.startsWith(`${p.name} joins ${b.name}`)), near = ji < 0 ? [] : G.news.slice(ji, ji + 8).filter(n => n.w === G.news[ji].w && n.y === G.news[ji].y), drop = new Set(ji < 0 ? [] : [G.news[ji]]);
      const back = d => { c.mood = clamp(c.mood + d * (1 - fanShare(c, "loyal") * .8) * (1 + fanShare(c, "fair") * .8), 0, 100); };  // the exact hit, reversed
      for (const n of near) { const m = n.t.match(/^The supporters don't take selling (a club legend|a fan favourite) well: ([\d,]+) fewer supporters/);
        if (m) { c.fans += +m[2].replace(/,/g, ""); back(m[1] === "a club legend" ? 10 : 4); drop.add(n); }
        else if (n.t === `Supporters are furious that club legend ${p.name} is leaving.` || n.t === `Supporters are sorry to see fan favourite ${p.name} go.`) { back(/furious/.test(n.t) ? 10 : 4); drop.add(n); }
        else if (n.t.includes(p.name) && /rather have kept|want to lose/.test(n.t)) drop.add(n);
        else if (n !== G.news[ji]) break; }  // only the run of news the sale itself made
      G.news = G.news.filter(n => !drop.has(n));
      news(`${p.name}'s move to ${b.name} is called off: he stays at Porthgwarra FC, and the ${money(fee)} fee goes back.`, true); } } }
  // (1.2.383) Porthgwarra FC: Myles Harrop to Oakdale County for £95M with a 20% sell-on (the bid was turned down by mistake).
  if (!G.harropSold && G.club != null) { const c = my(), b = G.clubs.find(x => x && x.name === "Oakdale County"); if (c.name === "Porthgwarra FC" && G.acadOnly && b) {
    const p = c.squad.map(P).find(x => x && x.name === "Myles Harrop"); if (p) { G.harropSold = true;
      const m = G.inbox.filter(x => x.type === "bid" && x.pid === p.id && x.club === b.id).pop();
      if (m && /^rejected/.test(m.answer || "")) { p.blocked = Math.max(0, (p.blocked || 0) - 1); p.unsettled = 0; m.answer = "accepted"; }
      if (p.req === G.year) { delete p.req; p.list = false; }
      G.inbox = G.inbox.filter(x => !(x.type === "choice" && x.key === "treq" && !x.done && x.data && x.data.pid === p.id) && !(x.key === "raise" && !x.done && x.data && x.data.pid === p.id));
      if (windowOpen()) completeSale(p, b, 95e6, false, SELL_ON.pct);
      else { p.agreed = { club: b.id, amt: 95e6, auto: false, sellOn: SELL_ON.pct };
        news(`${p.name} will join ${clubLabel(b)} for ${money(95e6)} (with a 20% sell-on clause) when the transfer window opens. Until then he stays and plays for you.`, true); } } } }
  // (1.2.382) Porthgwarra FC: Myles Harrop's finishing to 20.
  if (!G.harrop20 && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly) { const p = Object.values(G.players).find(x => x && x.name === "Myles Harrop" && CL(x.club) === c);
    if (p) { G.harrop20 = true; const was = p.ovr, wf = r20(p.at.fin); p.at.fin = Math.max(p.at.fin, 97.5); setOvr(p); p.pot = Math.max(p.ovr, p.pot + (p.ovr - was));
      news(`Myles Harrop's finishing is now 20 (was ${wf}).`, true); } } }
  if (!G.unsetRA && G.club != null) { const c = my(); if (c.name === "Porthgwarra FC" && G.acadOnly && G.year === 2031) { G.unsetRA = true; const ok = [];
    for (const p of c.squad.map(P)) if (p && ["Roy Matthews", "Alf Pascoe"].includes(p.name)) { p.unsettled = 0; p.blocked = Math.max(0, (p.blocked || 0) - 1); if (p.req === G.year) { delete p.req; p.list = false; } ok.push(p.name); }
    if (ok.length) news(`${ok.join(" and ")} ${ok.length > 1 ? "have" : "has"} put the blocked move behind ${ok.length > 1 ? "them" : "him"}: settled again.`, true); } }
  if (!G.ivan3 && G.club != null) { const c = my(), m = c.staff && c.staff.manager;
    if (c.name === "Porthgwarra FC" && G.acadOnly && m && m.name === "Ivan Conti") { G.ivan3 = true; m.yrs = 3; m.expiring = false; news(`Ivan Conti signs a new three-year contract as manager (${money(m.wage)} a year).`, true); } }
  if (!G.midInt1) { G.midInt1 = true; if (G.club != null && G.acadOnly && G.phase === "season" && G.week >= MID_INTAKE_WK) midIntake(); }
  if (!G.intake2) { G.intake2 = true; if (G.club != null && my() && my().fac.acad.lvl) { youthIntake(my()); saveGame(); } }
}
function retroCosts(c) {
  const f = c.fin, res = (G.myRes || []).filter(r => !r.neutral || r.comp), wk = G.phase === "summer" ? G.week : G.phase === "season" ? SUMMER_WEEKS + G.week : SUMMER_WEEKS + SEASON_WEEKS + G.week;
  const due = { mdops: 0, travel: 0, util: utilities(c) / YEAR_TICKS() * wk, insure: wageBill(c) * INSURE / YEAR_TICKS() * wk, medical: 0, grading: 0 };
  for (const r of res) { const opp = CL(r.opp); if (!opp) continue; if (r.home && r.crowd) due.mdops += opsCost(c, r.crowd); else if (!r.home) due.travel += TRAVEL[c.tier] * tripF(c, opp); }
  for (const id of c.squad) { const p = P(id); if (p && p.inj >= 5 && p.injT == null) { due.medical += medBill(c, p.inj); p.injT = p.inj; } }
  const h = G.history[0]; if (h && h.up && h.y === G.year - 1 && !f.grading) due.grading = gradingCost(c, c.tier);
  let tot = 0; const parts = [];
  const NAME = { mdops: "match-day operations", travel: "team travel", util: "utilities", insure: "insurance", medical: "medical treatment", grading: "ground grading" };
  for (const [k, v] of Object.entries(due)) { const add = Math.round(Math.max(0, v - (f[k] || 0))); if (add >= 1) { spend(k, add); tot += add; parts.push(`${NAME[k]} ${money(add)}`); } }
  if (tot) news(`New running costs have been applied to this season so far: ${money(tot)} (${parts.join(", ")}).`, true);
  return { tot, parts };
}
async function loadSave(id) { const s = await dbDo("readonly", st => st.get(id)); if (!s) return; G = JSON.parse(s.g); upgradeSave(); PAGE = "home"; closeModal(); render(); }
async function start() { G = null; renderStart(await savesWins(await listSaves())); }

let busy = false;
// (1.2.195) Deadline-day bids must be answered before the game moves on.
const deadlinePending = () => G.inbox.filter(m => !m.done && m.deadline && (m.type === "bid" || m.type === "war") && G.players[m.pid] && G.players[m.pid].club === G.club);
async function advanceN(n, until, sim) {
  if (busy) return;
  if (!sim && deadlinePending().length) { const k = deadlinePending().length; PAGE = "home"; SUB.office = "today"; render(); toast(`Deadline day: answer the ${k === 1 ? "bid" : `${k} bids`} in your inbox before you continue.`); return; }
  busy = true; $("#busy").hidden = false;
  await new Promise(r => setTimeout(r, 20));
  try {
    for (let i = 0; i < n; i++) {
      const before = G.phase; advance();
      if (until && until(before)) break;
      if (!sim && (openDecisions().length || G.inbox.some(m => m.type === "choice" && !m.done && m.age === 1 && G.set?.stop !== false)) && i > 0) break;  // stop for something that needs your answer
      if (G.ended || (!sim && deadlinePending().length)) break;
      if (sim && SIM_HIT.length) break;  // a player has left on his asking price or release clause: stop and tell you
      if (i % 4 === 3) await new Promise(r => setTimeout(r, 0));
    }
  } catch (e) { console.error(e); toast("Error: " + e.message); }
  busy = false; $("#busy").hidden = true; closeModal(); render(); saveGame();
}

/* Confirmations happen on the page: browsers' own confirm() dialogs are blocked when the game runs inside claude.ai. */
let ASKING = null;
function ask(msg, yes = "Confirm") {
  return new Promise(res => { ASKING = res; modal(`<div class="modal-h"><h2>Are you sure?</h2></div><div class="modal-b"><p class="lead">${esc(msg)}</p><div class="row"><button class="btn primary" data-act="askyes">${esc(yes)}</button><button class="btn" data-act="askno">Cancel</button></div></div>`); });
}
// A result on the page, with an OK to close it.
const tell = (title, msg) => modal(`<div class="modal-h"><h2>${esc(title)}</h2><button class="btn modal-x" data-act="close">✕</button></div><div class="modal-b"><p class="lead">${esc(msg)}</p><div class="row"><button class="btn primary" data-act="close">OK</button></div></div>`);
const built = r => { if (typeof r === "string") toast(r); };
const ACT = {
  /* (1.2.638) renaming your own ground; under a naming-rights deal the sponsor's name stays until it ends */
  stadname: () => { const c = my(), S = c.fac.stadium, d = c.deals.find(x => x.slot === "stadium");
    modal(`<div class="modal-h"><h2>Rename the ground</h2><button class="btn modal-x" data-act="close">✕</button></div><div class="modal-b">
      ${d ? `<p class="small muted" style="margin-bottom:10px">While ${esc(d.brand)}'s naming-rights deal runs (${d.yrs} more season${d.yrs === 1 ? "" : "s"}), the ground is ${esc(S.name)}. The name you choose here is the one it goes back to when the deal ends.</p>` : ""}
      <label class="small">Name <input type="text" id="stadNm" maxlength="40" value="${esc(d ? ownGroundName(c) : S.name)}" style="width:100%"></label>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="stadsave">Save</button><button class="btn" data-act="close">Cancel</button></div></div>`); },
  stadsave: () => { const c = my(), S = c.fac.stadium, v = ($("#stadNm") || {}).value?.trim().replace(/\s+/g, " "); if (!v) return;
    const d = c.deals.find(x => x.slot === "stadium"); S.ownName = v; if (!d) { const was = S.name; S.name = v; if (was !== v) news(`The ground is renamed ${v}.`, true); } else news(`When the naming deal ends, the ground will be ${v}.`);
    closeModal(); render(); saveGame(); },
  askyes: () => { const r = ASKING; ASKING = null; closeModal(); if (r) r(true); },
  askno: () => { const r = ASKING; ASKING = null; closeModal(); if (r) r(false); },
  vpri: el => { const start = !!el.closest("#f-vision"), v = start ? START_V : vision(), k = el.dataset.k, d = +el.dataset.d;
    if (d > 0 && sum(Object.values(v.pri)) >= VISION_POINTS) return; v.pri[k] = clamp((v.pri[k] || 0) + d, 0, 4);
    if (start) $("#f-vision").outerHTML = visionCard(START_V, true); else render(); },
  hrole: el => { HIRE_F.role = el.dataset.k; HIRE_F.phil = HIRE_F.focus = HIRE_F.form = ""; render(); },
  hf: el => { if (el.dataset.v != null) { HIRE_F[el.dataset.k] = el.dataset.v; render(); } },
  cand: el => candModal(el.dataset.r, +el.dataset.n),
  friendly: el => { const err = askFriendly(CL(+el.dataset.id), el.dataset.h === "1", SUB.fw); if (err) toast(err); render(); saveGame(); },
  putsale: () => { G.saleOffers = saleOffers(); render(); },
  acceptsale: async el => { const o = G.saleOffers[+el.dataset.i]; if (await ask(`Sell your ${ownPct()}% of ${my().name} to ${o.name} for ${money(o.amt)}? You'll then choose a new club.`)) { sellMyClub(o); render(); saveGame(); } },
  apprbuy: async el => { const a = (G.appr || { list: [] }).list.find(x => x.id === +el.dataset.id), c = a && CL(a.id); if (!c) return;  // (1.2.627)
    if (await ask(`Buy ${c.name} for ${money(a.amt)}?`)) { buyClub(c, a); PAGE = "home"; render(); saveGame(); } },
  apprno: el => { const A = G.appr; if (A) A.list = A.list.filter(x => x.id !== +el.dataset.id); render(); saveGame(); },
  apprwait: () => { apprMore(); render(); saveGame(); },
  buyclub: async el => { const c = CL(+el.dataset.id); if (await ask(`Buy ${c.name} for ${money(askPrice(c))}?`)) { buyClub(c); PAGE = "home"; render(); saveGame(); } },
  mcty: el => { const k = el.dataset.k, off = new Set(MARKET_F.off || []); off.has(k) ? off.delete(k) : off.add(k); MARKET_F.off = [...off]; render(); },
  mctyall: el => { MARKET_F.off = el.dataset.v === "1" ? [] : MKT_COUNTRIES.slice(); render(); },
  nudge: el => { const a = el.dataset.a, k = el.dataset.k, inp = document.querySelector(`input[data-act="${a}"][data-k="${k}"]`); if (!inp) return;
    const v = el.dataset.set != null ? +el.dataset.set : Math.max(0, Math.round((num(inp) + +el.dataset.d) * 100) / 100); inp.value = String(v); CHANGE[a](inp); },
  mfind: el => { Object.assign(MARKET_F, { tab: "all", pos: el.dataset.k, arch: "", int: "sign" }); PAGE = "market"; render(); scrollTo(0, 0); },
  depth: el => { const role = el.dataset.role, id = +el.dataset.id, d = +el.dataset.d, L = (DEPTH_VIEW[role] || []).slice(), i = L.indexOf(id), j = i + d; if (el.closest("details")) (G.depthOpen ||= {})[role] = true;  // keep the fold open while you reorder inside it
    if (i < 0 || j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; (G.depth ||= {})[role] = L; render(); saveGame(); },
  depthadd: el => { const role = el.dataset.role, id = +el.dataset.id, X = ((G.depthX ||= {})[role] ||= []); if (!X.includes(id)) X.push(id); render(); saveGame(); },
  depthdrop: el => { const role = el.dataset.role, id = +el.dataset.id; if (G.depthX && G.depthX[role]) G.depthX[role] = G.depthX[role].filter(i => i !== id); if (G.depth && G.depth[role]) G.depth[role] = G.depth[role].filter(i => i !== id); render(); saveGame(); },
  depthresetall: async () => { const n = Object.keys(G.depth || {}).length, f = my().squad.map(P).filter(p => p && p.force).length; if (!n) return;
    if (!await ask(`Put all ${n} position${n > 1 ? "s" : ""} you've ordered back into the manager's order?${f ? ` (${f} "insist he starts" pick${f > 1 ? "s stay" : " stays"}: clear ${f > 1 ? "them" : "it"} on the player's card.)` : ""}`)) return;
    G.depth = {}; toast("Every position is back in the manager's order."); render(); saveGame(); },
  bestxi: async el => { const c = my(), chem = !!el.dataset.chem, xi = chem ? chemXI(c) : bestXI(c); if (!xi.length) return;
    const roles = [...new Set(xi.map(x => x.slot))], now = pickXI(c), sum = x => x.reduce((t, o) => t + roleRating(o.p, o.slot), 0) / 10, fmt = v => (v >= 0 ? "+" : "") + v.toFixed(1);
    const extra = ` Chemistry ${fmt(chemScore(now, c))} now, ${fmt(chemScore(xi, c))} with this side; combined rating ${(sum(xi) - sum(now) >= 0 ? "+" : "") + (sum(xi) - sum(now)).toFixed(1)} on the current XI.`;
    if (!await ask(`Make your ${chem ? "best-chemistry" : "best-fitting"} XI the starters? ${xi.map(x => `${x.p.name.split(" ").slice(-1)[0]} (${x.slot})`).join(", ")}.${extra} Each position's depth chart puts them first; the rest follow as they are.`)) return;
    const F = FORMS[clubForm(c)], key = (x, k) => depthKey(F, x.i ?? k), keys = [...new Set(xi.map(key))];
    G.depth ||= {}; for (const role of keys) { const top = xi.filter((x, k) => key(x, k) === role).sort((a, b) => depthRating(b.p, role) - depthRating(a.p, role)).map(x => x.p.id);
      const rest = depthOrder(c, role).filter(id => !top.includes(id)); G.depth[role] = [...top, ...rest]; }
    toast(`Your ${chem ? "best-chemistry" : "best-fitting"} XI are now the starters.`); render(); saveGame(); },
  depthfree: async () => { const c = my(), F = freeDepth(c), moved = F.pick.map((p, i) => p && p.pos !== baseRole(F.keys[i]) ? `${p.name.split(" ").slice(-1)[0]} (${p.pos} → ${F.keys[i]})` : null).filter(Boolean);
    if (!await ask(`Let ${mgr().name || "the manager"} redo the whole depth chart, putting players wherever they'd play best? Starters: ${F.pick.map((p, i) => p ? `${p.name.split(" ").slice(-1)[0]} (${F.keys[i]})` : "").filter(Boolean).join(", ")}.${moved.length ? ` Out of their usual position: ${moved.join(", ")}.` : " Everyone stays in his usual position."} Every position gets the best of the rest as cover. Your own orders are replaced.`)) return;
    G.depth = F.depth; G.depthX = F.X; toast(`${mgr().name || "The manager"} has redone the depth chart${moved.length ? `: ${moved.length} player${moved.length > 1 ? "s" : ""} moved position` : ""}.`); render(); saveGame(); },
  dsave: async () => { const inp = document.getElementById("ds-name"), n = ((inp && inp.value) || "").trim().slice(0, 30) || `Depth chart ${(G.depthSaves || []).length + 1}`, L = (G.depthSaves ||= []);
    const i = L.findIndex(s => s.n.toLowerCase() === n.toLowerCase());
    if (i >= 0 && !await ask(`Replace the saved depth chart "${n}" with the one you have now?`)) return;
    if (i < 0 && L.length >= DEPTH_SAVES_MAX) return toast(`You can keep ${DEPTH_SAVES_MAX} saved depth charts: delete one first.`);
    const s = { n, form: mgr().form || "4-4-2", depth: JSON.parse(JSON.stringify(G.depth || {})), X: JSON.parse(JSON.stringify(G.depthX || {})), force: my().squad.filter(id => P(id) && P(id).force), y: G.year, wl: whenLabel() };
    if (i >= 0) L[i] = s; else L.push(s); G.depthSavesOpen = true; toast(`Depth chart saved as "${n}".`); render(); saveGame(); },
  dload: async el => { const s = (G.depthSaves || [])[+el.dataset.i]; if (!s) return; const form = mgr().form || "4-4-2";
    if (!await ask(`Load "${s.n}"? It replaces the order you have now${s.form !== form ? ` (it was saved for a ${s.form}; you play ${form} now, so positions that aren't in your formation are left out)` : ""}.`)) return;
    G.depth = JSON.parse(JSON.stringify(s.depth || {})); G.depthX = JSON.parse(JSON.stringify(s.X || {}));
    const keep = new Set((s.force || []).filter(id => P(id) && P(id).club === G.club).slice(0, MAX_FORCED)); for (const id of my().squad) { const p = P(id); if (p) p.force = keep.has(id); }
    G.depthSavesOpen = true; toast(`"${s.n}" loaded.`); render(); saveGame(); },
  ddel: async el => { const L = G.depthSaves || [], s = L[+el.dataset.i]; if (!s || !await ask(`Delete the saved depth chart "${s.n}"?`)) return; L.splice(+el.dataset.i, 1); G.depthSavesOpen = true; render(); saveGame(); },
  depthreset: el => { if (G.depth) delete G.depth[el.dataset.role]; render(); saveGame(); },
  praise: el => { praiseDo(+el.dataset.id, el.dataset.t, el.dataset.how); render(); saveGame(); },
  optprice: el => { const c = my(), ks = el.dataset.k === "all" ? ["ticket", "st", "conc", "shirt", ...(c.fac.stadium.own && corpSeats(c) ? ["corp"] : []), ...(c.fac.stadium.own && c.fac.stadium.suites ? ["suite"] : [])] : [el.dataset.k], done = [];
    for (const k of ks) { if (k === "ticket" && priceFrozen()) { done.push("tickets frozen (your promise to the trust)"); continue; } const p = bestPrice(c, k); if (p != null) { c.prices[k] = p; done.push(`${{ ticket: "ticket", st: "season ticket", conc: "food & drink", shirt: "shirt", corp: "corporate seats", suite: "suites" }[k]} ${eur(p)}`); } }
    if (G.tierPxDue && ks.some(k => k === "ticket" || k === "st")) G.tierPxDue.done = true; toast(`Most profitable: ${done.join(", ")}.`); render(); saveGame(); },
  dsnooze: el => { const r = el.dataset.r, p = +el.dataset.p, q = +el.dataset.q; if (el.dataset.u) (G.dszU ||= {})[dsKey(r, p, q)] = dSig(r, p, q); else (G.dsz ||= {})[dsKey(r, p, q)] = 4; render(); saveGame(); },
  dsnoozeall: el => { const m = G.inbox.find(x => x.id === +el.dataset.id); if (!m || !m.dm) return; const u = !!el.dataset.u; G.dsz ||= {}; G.dszU ||= {};
    for (const g of m.dm) for (const id of g.up) { const k = dsKey(g.r, id, g.over); if (u) G.dszU[k] = dSig(g.r, id, g.over); else G.dsz[k] = 4; } m.seen = true; render(); saveGame(); },
  /* (1.2.535) "Make the change": move him straight above the player he should be ahead of (one move, or all of them) */
  dmove: el => { const m = G.inbox.find(x => x.id === +el.dataset.id); if (!m || !m.dm) return; const one = el.dataset.r ? [el.dataset.r, +el.dataset.p, +el.dataset.q] : null, done = [];
    const mv = (r, id, q) => { G.depth ||= {}; const L = (G.depth[r] ||= depthOrder(my(), r).slice()); if (!L.includes(id) || !L.includes(q)) return false;
      L.splice(L.indexOf(id), 1); L.splice(L.indexOf(q), 0, id); done.push([r, id, q]); return true; };
    if (one) mv(...one);
    else for (const r of new Set(m.dm.map(g => g.r))) for (let i = 0; i < 60; i++) {  /* keep going until nobody in that position should be higher */
      const L = (G.depth || {})[r] || depthOrder(my(), r), x = depthMoves(r, L).find(o => !dSnoozed(r, o.p.id, o.q.id)); if (!x || !mv(r, x.p.id, x.q.id)) break; }
    m.dm = one ? m.dm.map(g => ({ ...g, up: g.up.filter(id => !done.some(d => d[0] === g.r && d[1] === id && d[2] === g.over)) })).filter(g => g.up.length)
      : m.dm.map(g => ({ ...g, up: g.up.filter(id => dSnoozed(g.r, id, g.over)) })).filter(g => g.up.length);  /* all done: only the hidden ones are left */
    if (!m.dm.length) { m.done = true; m.seen = true; m.answer = "changed"; }
    toast(done.length ? done.length === 1 ? `${G.players[done[0][1]].name} moves above ${G.players[done[0][2]].name} at ${roleName(done[0][0]).toLowerCase()}.` : `${done.length} depth chart changes made.` : "Nothing to change: the depth chart has moved on.");
    render(); saveGame(); },
  msgseen: el => { for (const m of G.inbox) if (el.dataset.id === "all" ? !["bid", "war", "choice"].includes(m.type) : m.id === +el.dataset.id) m.seen = true; render(); saveGame(); },
  signseen: () => { G.newSign = []; render(); saveGame(); },
  mend: el => { staffMend(el.dataset.r, el.dataset.k); render(); saveGame(); },
  mtab: el => { MARKET_F.tab = el.dataset.k; render(); },
  meet: el => { const o = teamMeeting(el.dataset.k); if (!o) return; toast(`Team meeting: ${o.settled.length} settled, ${o.eased.length} feeling a little better${o.worse.length ? `, ${o.worse.length} worse` : ""}.`); render(); saveGame(); },
  sfav: el => { const n = el.dataset.n; G.favStaff ||= []; G.favStaff = G.favStaff.includes(n) ? G.favStaff.filter(x => x !== n) : [...G.favStaff, n]; toast(G.favStaff.includes(n) ? `${n} added to your favourite staff (Staff, Overview).` : `${n} removed from your favourite staff.`); if (document.querySelector(".modal") && CANDS && CANDS.list[0] && CANDS.list[0].name === n) { const r = CANDS.role; candModal(r, candidates(r).indexOf(CANDS.list[0])); } render(); saveGame(); },
  fav: el => { const id = +el.dataset.id; G.favs ||= []; G.favs = G.favs.includes(id) ? G.favs.filter(x => x !== id) : [...G.favs, id]; if (document.querySelector(".modal") && el.closest(".modal")) playerModal(id); render(); saveGame(); },
  loanredo: el => { const p = P(+el.dataset.id), r = redoLoan(p, +$("#rshare").value / 100); LOAN_SAY = r.ok ? null : { id: p.id, t: r.t }; toast(r.t); playerModal(p.id); render(); saveGame(); },
  loanask: async el => { const p = P(+el.dataset.id), share = +($("#lshare") ? $("#lshare").value : 50) / 100, short = wageShort(p.wage * share), r = askLoan(p, share);
    LOAN_SAY = r.ok ? null : { id: p.id, t: r.t };
    if (r.ok) { closeModal(); await offerWageRaise(p, p.wage * share, short); closeModal(); toast(r.t); } else playerModal(p.id);
    render(); saveGame(); },
  sort: el => { const [id, k] = el.dataset.v.split("|"), cur = SORTS[id]; SORTS[id] = { k, d: cur && cur.k === k ? -cur.d : SORT_UP.includes(k) ? 1 : -1 }; render(); },
  apoffer: el => { const m = G.inbox.find(x => x.id === +el.dataset.id), inp = $("#ap-w-" + el.dataset.id); if (!m || !inp) return; m.data.offer = Math.round(num(inp) * 52); answerChoice(m, 0); render(); saveGame(); },
  choose: el => { const m = G.inbox.find(x => x.id === +el.dataset.id); if (m) answerChoice(m, +el.dataset.i); render(); saveGame(); },
  seekinv: () => { G.board.offers = investmentOffers(); if (!G.board.offers.length) toast("You can't sell any more without losing control."); render(); },
  sellstake: async el => { const o = G.board.offers[+el.dataset.i]; if (o && await ask(`Sell ${o.pct}% of the club to ${o.name} for ${money(o.amt)}?`)) { sellStake(o); render(); saveGame(); } },
  buyback: async el => { const i = G.board.inv[+el.dataset.i]; if (await ask(`Buy back ${i.name}'s ${i.pct}% for ${money(buyBackPrice(i))} of your own money?`)) { buyBack(+el.dataset.i); render(); saveGame(); } },
  meettrust: () => { meetTrust(); render(); },
  u18: () => { toggleU18(); render(); saveGame(); },
  trustseat: async () => { if (await ask("Give the supporters' trust a seat on the board?")) { G.sTrust.seat = true; trustRel(12, "A supporters' trust director joins the board."); moodHit(my(), 3); render(); } },
  setobj: () => { const o = {}; for (const k of Object.keys(OBJ)) { const el = $("#obj-" + k); o[k] = el ? +el.value || 0 : 0; } setObjectives(o); render(); saveGame(); },
  objreset: () => { G.obj = null; render(); },
  sobjedit: el => { STO_EDIT = el.dataset.role; render(); },
  setsobj: el => { if (!staffTargetsOpen()) return toast("Staff targets are set in week 1 of pre-season."); const role = el.dataset.role, L = staffTargetLevels()[role], T = {};
    for (const [k, [label, v]] of Object.entries(L)) { const lv = +($(`#so-${role}-${k}`) || {}).value || 0; if (lv) T[k] = { lv, v, label }; }
    if (role === "recruit") T.posK = $("#so-recruit-posK").value; STO_EDIT = null; setStaffObjectives(role, T); render(); saveGame(); },
  approach: el => { approachPartner(CL(+el.dataset.id)); render(); saveGame(); },
  autopartners: () => { const r = autoPartners();
    toast(r.got.length ? `${r.got.map(x => x.name).join(", ")} agreed: ${money(sum(r.got, x => affilFee(x)))} a year (${r.tried} club${r.tried === 1 ? "" : "s"} asked).` : r.tried ? `${r.tried} club${r.tried === 1 ? "" : "s"} asked; none agreed this year.` : "No clubs left to ask this year.");
    render(); saveGame(); },
  autofriendlies: () => { const r = autoFriendlies();
    toast(r.got ? `${r.got} friendl${r.got === 1 ? "y" : "ies"} arranged, worth about ${money(r.total)} (${r.tried} club${r.tried === 1 ? "" : "s"} asked)${r.left ? `; ${r.left} week${r.left === 1 ? "" : "s"} still free` : ""}.` : "No club left would play you this summer.");
    if (r.got) news(`${r.got} pre-season friendl${r.got === 1 ? "y" : "ies"} arranged at the best prices on offer, worth about ${money(r.total)}.`);
    render(); saveGame(); },
  endpartner: async el => { const id = +el.dataset.id; if (await ask(`End the partnership with ${CL(id).name}?`)) { endPartner(id); render(); saveGame(); } },
  addfeeder: el => { addFeeder(CL(+el.dataset.id)); render(); saveGame(); },
  dropfeeder: async el => { if (await ask("End this feeder arrangement?")) { dropFeeder(+el.dataset.id); render(); } },
  repayloan: el => { repayLoan(+el.dataset.id); render(); saveGame(); },
  loanq: async () => { const amt = num($("#ln-amt")), yrs = +$("#ln-yrs").value, t = loanTerms(amt, yrs);
    if (amt <= 0) return; if (amt > t.max) return toast(`The bank will lend at most ${money(t.max)}.`);
    const block = boardBlocks(amt); if (block) return toast(block);
    if (await ask(`Borrow ${money(amt)} over ${yrs} years at ${(t.rate * 100).toFixed(1)}%: ${money(t.weekly)} a week, ${money(t.weekly * yrs * 52)} in all?`)) { takeLoan(amt, yrs); render(); saveGame(); } },
  olend: () => { ownerLend(num($("#ol-amt"))); render(); }, orecall: () => { ownerRecall(num($("#ol-amt"))); render(); },
  heat: async () => { const q = heatQuote(my()); if (await ask(`Install undersoil heating for ${money(q.cost)}?`)) { built(startBuild("stadium", { type: "heat", ...q, label: "undersoil heating" })); render(); saveGame(); } },
  page: el => { G.rgOpen = false; G.rbOpen = null; G.mvOpen = false;  /* (1.2.639) rebuild panels close when you leave */ PAGE = el.dataset.p; if (el.dataset.sk) SUB[el.dataset.sk] = el.dataset.sv; if (PAGE === "league" && G.phase === "summer" && G.club != null) SUB.comp = "pre"; /* pre-season: open on the friendlies */ MAST_COMPACT = false; closeModal(); render(); scrollTo(0, 0); lastY = 0; },
  sub: el => { G.rgOpen = false; G.rbOpen = null; G.mvOpen = false; SUB[el.dataset.k] = el.dataset.v; if (el.dataset.p) { PAGE = el.dataset.p; scrollTo(0, 0); } render(); },
  adv: el => advanceN(+el.dataset.n || 1),
  advmenu: () => modal(`<div class="modal-h"><h2>Continue</h2><button class="btn modal-x" data-act="close">✕</button></div><div class="modal-b"><div class="stack">
    <button class="btn" data-act="adv" data-n="1">One week</button><button class="btn" data-act="adv" data-n="4">Four weeks</button>
    ${G.phase === "season" && G.week < JAN[0] ? `<button class="btn" data-act="advjan">Go to the January transfer window</button>` : ""}
    <button class="btn" data-act="advto" data-k="phase">${G.phase === "summer" ? "To the start of the season" : "To the end of the season"}</button>
    <p class="small muted">A week or four stops early when something needs your answer. Simming to the end (or start) of the season doesn't stop for questions: bids are turned down, and it only pauses if a club meets a player's asking price or release clause.</p></div></div>`),
  /* (1.2.287) Straight through: it doesn't stop for anything you'd have to answer. Bids are turned down and other
     questions take your staff's usual answer; the one exception is a club meeting a player's asking price or paying his
     release clause: he goes, and the sim stops there so you can adjust (and carry on with the same button). */
  advto: async () => { const ph = G.phase, y = G.year, to = ph === "summer" ? "the start of the season" : "the end of the season";
    if (!await ask(`Sim straight to ${to}? It won't stop for questions: bids for your players are turned down and other questions are left for your staff to answer as they usually would. The exception: a club that meets a player's asking price or pays his release clause gets him, and the sim stops there to let you know.`, "Sim on")) return;
    SIM_RUN = true; SIM_HIT = []; try { await advanceN(80, () => (G.phase !== ph && !(ph === "season" && G.phase === "playoffs" && !myPlayoff())) || G.year !== y, true); } finally { SIM_RUN = false; }
    if (SIM_HIT.length) { const t = SIM_HIT.join(" "); SIM_HIT = []; tell("Sim paused: a player has left", `${t} Make any changes you need (asking prices, release clauses, the team), then carry on.`); } },
  // (1.2.370) Straight on to the January window's first week, the same way as simming to the season's end.
  advjan: async () => { if (G.phase !== "season" || G.week >= JAN[0]) return;
    if (!await ask("Sim straight to the January transfer window? It won't stop for questions: bids for your players are turned down and other questions are left for your staff to answer as they usually would. The exception: a club that meets a player's asking price or pays his release clause gets him, and the sim stops there to let you know.", "Sim on")) return;
    closeModal(); SIM_RUN = true; SIM_HIT = []; try { await advanceN(JAN[0] - G.week, () => G.phase !== "season" || G.week >= JAN[0], true); } finally { SIM_RUN = false; }
    if (SIM_HIT.length) { const t = SIM_HIT.join(" "); SIM_HIT = []; tell("Sim paused: a player has left", `${t} Make any changes you need (asking prices, release clauses, the team), then carry on.`); } },
  close: () => { if (ASKING) return ACT.askno(); closeModal(); }, closebg: (el, e) => { if (e.target === el) ACT.close(); },
  matchrep: el => { MREP_TAB = "sum"; matchReport(+el.dataset.i); },
  mreptab: el => { MREP_TAB = el.dataset.k; matchReport(+el.dataset.i); const b = document.querySelector(".scrim"); if (b) b.scrollTop = 0; },
  club: el => { CCARD = null; clubModal(+el.dataset.id); }, staff: el => staffModal(el.dataset.n), player: el => playerModal(+el.dataset.id), retired: el => retiredModal(+el.dataset.id),
  bidctr: el => { const m = G.inbox.find(x => x.id === +el.dataset.id); if (!m) return; const t = counterBid(m, num($("#ctr" + m.id)), el.dataset.so === "1"); BID_SAY = t ? { id: m.id, t } : null; if (t) toast(t); render(); saveGame(); },
  race: async el => { const m = G.inbox.find(x => x.id === +el.dataset.id); if (!m || m.done) return; const v = el.dataset.v, p = G.players[m.pid];
    if (v === "out") { m.done = true; m.answer = "you pulled out"; news(`You pull out of the race for ${p.name}.`); }
    else if (v === "raise") { const f = Math.round(num($("#rf" + m.id))), w = Math.round(num($("#rw" + m.id)) * 52); if (f < m.fee || w < m.wage) return toast("You can only improve your offer.");
      if (f > m.fee && my().scrBan === G.year) return toast("No transfer fees this season (the squad cost rule)."); m.fee = f; m.wage = w; toast(`Offer improved: ${money(f)}, ${pw(w)}.`); }
    else if (v === "now") { const n0 = G.news[0]; settleRace(m, true); render(); saveGame();
      const won = m.answer === "you won him", msg = G.news[0] !== n0 ? G.news[0].t : m.answer === "lapsed" ? `${p.name} isn't available any more.` : `${p.name}: ${m.answer}.`;
      return tell(won ? `${p.name} picks you` : m.answer === "lapsed" ? "The race is over" : `${p.name} decides`, msg + (won && p.toMe ? " He joins when the window opens." : "")); }
    render(); saveGame(); },
  war: el => { const w = G.inbox.find(x => x.id === +el.dataset.id); if (!w || w.done) return; const v = el.dataset.v; if (v === "sell") warSell(w, false); else if (v === "keep") warKeep(w); else { const T = warRaise(w); toast(`Best offer now: ${CL(T.id).name}, ${money(T.amt)}.`); } render(); saveGame(); },
  bid: el => { const m = G.inbox.find(x => x.id === +el.dataset.id); if (m) answerBid(m, el.dataset.v === "2" ? 2 : el.dataset.v === "3" ? 3 : el.dataset.v === "1", false); render(); saveGame(); },
  yapproach: async el => { const p = P(+el.dataset.id); if (!yAppOK(p)) return; if (!await ask(`Approach ${p.name} for your academy? If he says yes, ${CL(p.club).name} receive ${money(yAppFee(p))} in compensation.`)) return;
    const r = yApproach(p); playerModal(p.id); render(); saveGame(); if (r) tell(r.ok ? `${p.name} joins your academy` : `${p.name} says no`, r.t); },
  rtstop: async el => { const p = P(+el.dataset.id); if (!p || !p.rt || !await ask(`Call off ${p.name}'s retraining? He stays as he is, and he keeps his one retrain for later.`)) return; delete p.rt; playerModal(p.id); render(); saveGame(); },
  future: async el => { const p = P(+el.dataset.id), k = el.dataset.k; if (!p || !futureOK(p)) return;
    if (!await ask(k === "sell" ? `Tell ${p.name} you'll sell him next summer? He goes on the transfer list then and you can't take him off. If he's still here when the window shuts, or you turn down a bid from a club at a higher level, you've broken your word and he'll be furious.` : `Ask ${p.name} to stay and help get the club promoted? If you don't go up, he goes on the transfer list next summer.`, "Talk to him")) return;
    const r = futurePromise(p, k); playerModal(p.id); render(); saveGame(); if (r) tell(r.ok ? `${p.name} agrees` : `${p.name} says no`, r.t); },
  restyle: async el => { const p = P(+el.dataset.id), code = el.dataset.to, O = restyleOutcome(p, code); if (!O || !restyleOK(p)) return;
    if (!await ask(`Retrain ${p.name} as ${/^[AEIOU]/.test(O.name) ? "an" : "a"} ${O.name.toLowerCase()} (${O.fit.w})? If it works he'll be rated ${r20(O.ovr)}${r20(O.ovr) === r20(p.ovr) ? " (no change)" : ` (now ${r20(p.ovr)})`}. ` + rtAsk(p, "type", code) + " It's his one retrain, whether it works or not.")) return;
    startRetrain(p, "type", code, my()); playerModal(p.id); render(); saveGame(); },
  retrain: async el => { const p = P(+el.dataset.id), to = el.dataset.to, V = retrainView(p, to);
    if (!await ask(`Retrain ${p.name} as a ${POS_NAME[to].toLowerCase()}? ${mgr() && mgr().name ? mgr().name : "The manager"} thinks it's ${V.verdict === "neutral" ? "neutral" : `a ${V.verdict} move`}: about ${V.ovr[0]}${V.ovr[1] !== V.ovr[0] ? "–" + V.ovr[1] : ""} now if it works. ` + rtAsk(p, "pos", to) + " It's his one retrain, whether it works or not.", "Retrain him")) return playerModal(p.id);
    startRetrain(p, "pos", to, my()); playerModal(p.id); render(); saveGame(); },
  storyy: el => { STORY_Y = +el.value; render(); },
  rnclause: el => { RENEW_CL = { id: +el.dataset.id, m: +el.value }; render(); },
  renewgo: el => { const p = P(+el.dataset.id), r = offerRenewal(p, num($("#rn-wage")) * 52, +$("#rn-yrs").value, +(($("#rn-clause") || {}).value || 0));
    RENEW_SAY = r.ok ? null : { id: p.id, t: r.t }; if (r.ok) toast(r.t); playerModal(p.id); render(); saveGame(); },
  clubtab: el => { CCARD = { id: +el.dataset.id, tab: el.dataset.v }; clubModal(+el.dataset.id); },
  ptab: el => { PCARD = { id: +el.dataset.id, tab: el.dataset.v }; playerModal(+el.dataset.id); },
  hofsort: el => { HOF_SORT = el.dataset.v; render(); },
  fitwage: el => { const p = P(+el.dataset.id), sh = $("#lshare") ? $("#lshare").value : null; raiseWages(+el.dataset.amt, p); el.dataset.re === "pre" ? preModal(p.id) : playerModal(p.id);
    if (sh != null && $("#lshare")) { $("#lshare").value = sh; CHANGE.lshare($("#lshare")); } render(); saveGame(); },
  fitbudget: async el => { const p = P(+el.dataset.id), loan = !!el.dataset.loan, f = budgetFit(p, loan), c = my(), s = staffOf("recruit"); if (!f || !s) return;
    const on = suggested(p), also = !on || !!on.loan !== loan;
    if (!await ask(`Raise ${budgetFitText(f)} so ${s.name} can ${loan ? "borrow" : "sign"} ${p.name}?${also ? ` You'll also suggest ${loan ? "borrowing" : "signing"} him.` : ""}`)) return;
    c.budget.transfer += f.transfer; c.budget.wages += f.wages; news(`You raise ${budgetFitText(f)} to make room for ${p.name}.`);
    if (also) suggest(p, loan); else setHold(p, loan); { const x = sugg().find(y => y.id === p.id); if (x) x.raised = true; } playerModal(p.id); render(); saveGame(); },
  decl: el => { const p = P(+el.dataset.id); if (!p) return; if (el.dataset.v === "off") delete p.decl; else p.decl = { y: G.year, loan: el.dataset.v === "loan", wk: absWeek() }; if (document.querySelector(".modal")) playerModal(p.id); render(); saveGame(); },
  captset: el => { setCaptain(+el.dataset.id, el.dataset.r); render(); saveGame(); },  /* (1.2.557) */
  forumq: el => { const m = G.inbox.find(x => x.id === +el.dataset.id); forumAnswer(m, +el.dataset.q, +el.dataset.a); render(); saveGame(); },  /* (1.2.556) */
  formtalk: el => { const id = +el.dataset.id; formTalk(id, el.dataset.how); if (document.querySelector(".modal")) { MODAL_KEEP = true; playerModal(id); } render(); saveGame(); },
  suggest: el => { const p = P(+el.dataset.id); suggest(p, !!el.dataset.loan); if (document.querySelector(".modal")) playerModal(p.id); render(); saveGame(); },
  nfs: el => { const p = P(+el.dataset.id); setNotForSale(p, !p.nfs); toast(p.nfs ? `${p.name} is not for sale: no club will bid for him.` : `${p.name} is available again.`); playerModal(p.id); render(); saveGame(); },
  sugloan: el => { const p = P(+el.dataset.id); loanListToggle(p); render(); saveGame(); },
  loanlist: el => { const p = P(+el.dataset.id); loanListToggle(p); playerModal(p.id); render(); saveGame(); },
  fselall: () => { const c = my(), ids = c.squad.filter(id => { const p = P(id); return !p.acad && !(p.loan && p.loan.to === c.id); }); if (FSEL.size === ids.length) FSEL.clear(); else ids.forEach(id => FSEL.add(id)); render(); },
  aim2: el => { if (!secondHalf()) return; my().aim2 = { y: G.year, k: el.dataset.v }; render(); saveGame(); },
  aim: el => { if (G.phase !== "summer") return; my().aim = { y: G.year, k: el.dataset.v }; render(); saveGame(); },
  saletgt: el => { const c = my(), v = el.dataset.clear ? 0 : Math.round(num($("#saletgt"))); c.saleT = v ? { y: G.year, amt: v } : null;
    if (!v) for (const p of c.squad.map(P).filter(p => p && p.list && p.listBy === "target")) p.list = false;
    else if (G.phase === "summer") salesTargetWeek();
    toast(v ? `Summer sales target: ${money(v)}.` : "Sales target removed."); render(); saveGame(); },
  fbulk: async el => {
    const c = my(), v = el.dataset.v, ps = [...FSEL].map(P).filter(p => p && !p.acad && p.club === c.id && !(p.loan && p.loan.to === c.id)); if (!ps.length) return;
    if (v === "tl" && !await ask(`Put ${ps.length} player${ps.length > 1 ? "s" : ""} on the transfer list? ${ps.map(p => p.name).join(", ")}.`)) return;
    let n = 0;
    for (const p of ps) {
      if (v === "keep" && !p.keep) { p.keep = true; if (p.list) ownerList(p); n++; }
      else if (v === "unkeep" && p.keep) { p.keep = false; n++; }
      else if (v === "ll" && !p.loanList) { loanListToggle(p); n++; }
      else if (v === "unll" && p.loanList) { loanListToggle(p); n++; }
      else if (v === "tl" && !p.list) { p.keep = false; ownerList(p); n++; }
      else if (v === "untl" && p.list) { ownerList(p); n++; }
      else if (v === "nfs" && !p.nfs) { setNotForSale(p, true); n++; }
      else if (v === "unnfs" && p.nfs) { setNotForSale(p, false); n++; }
    }
    const what = { keep: "protected", unkeep: "no longer protected", ll: "loan-listed", unll: "taken off the loan list", tl: "transfer-listed", untl: "taken off the transfer list", nfs: "made not for sale", unnfs: "made available again" }[v];
    toast(n ? `${n} player${n > 1 ? "s" : ""} ${what}.` : `Nothing to change: ${{ keep: "they were all protected already", unkeep: "none of them was protected", ll: "they were all on the loan list already", unll: "none of them was on the loan list", tl: "they were all on the transfer list already", untl: "none of them was on the transfer list", nfs: "they were all not for sale already", unnfs: "none of them was marked not for sale" }[v]}.`);
    FSEL.clear(); render(); saveGame(); },
  aselall: () => { const ids = my().squad.filter(id => P(id).acad); if (ASEL.size === ids.length) ASEL.clear(); else ids.forEach(id => ASEL.add(id)); render(); },
  // (1.2.56) The youth coach picks who's ready for a professional contract: they're ticked, and he says why.
  ypick: () => { const c = my(), yc = staffOf("youth"); if (!yc) return; const ps = c.squad.map(P).filter(p => p && p.acad && p.age >= 16), picks = ps.filter(p => youthReady(p, c)), T = TIER_LVL[c.tier];
    ASEL.clear(); for (const p of picks) ASEL.add(p.id);
    YPICK_SAY = picks.length ? `<b>${esc(yc.name)}:</b> "${picks.length === 1 ? "He's" : "They're"} ready for a professional contract: ${picks.map(p => `${esc(p.name)} (${p.age}, ${p.ovr >= T - 8 ? `rated ${r20(p.ovr)}, good enough now` : `potential ${est20(potEstimate(p))}`})`).join(", ")}." Tap Pro contract to promote ${picks.length === 1 ? "him" : "them"}, or untick anyone first.`
      : `<b>${esc(yc.name)}:</b> "Nobody's ready yet. I'd give them another season." ${ps.length ? "" : "(No academy players are 16 or over.)"}`;
    render(); },
  abulk: async el => { YPICK_SAY = "";
    const c = my(), v0 = el.dataset.v, then = v0 === "promoteLoan" ? "loan" : v0 === "promoteList" ? "list" : null, v = then ? "promote" : v0, ps = [...ASEL].map(P).filter(p => p && p.acad && p.club === c.id); if (!ps.length) return;
    const y = staffOf("youth"), over = y && ["release", "promote", "keep"].includes(v) ? youthOverrides(v, ps) : [];
    const warn = over.length ? ` ${y.name} ${v === "release" ? `rates ${over.length === ps.length && over.length > 1 ? "all of them" : over.map(p => p.name).join(", ")} and won't like it` : v === "promote" ? `doesn't think ${over.map(p => p.name).join(", ")} ${over.length > 1 ? "are" : "is"} ready` : `would let ${over.map(p => p.name).join(", ")} go`}.` : "";
    if (v === "release" && !await ask(`Release ${ps.length} academy player${ps.length > 1 ? "s" : ""}? ${ps.map(p => p.name).join(", ")}.${warn}`)) return;
    if (v === "promote" && !await ask(`Offer professional contracts to ${ps.length} academy player${ps.length > 1 ? "s" : ""}? They join the first-team squad${then === "loan" ? " and go on the loan list" : then === "list" ? " and go on the transfer list" : ""}.${warn}`)) return;
    if (["release", "promote", "keep"].includes(v)) overruleYouth(v, ps);
    for (const p of ps) {
      if (v === "keep") p.keep = true; else if (v === "unkeep") p.keep = false;
      else if (v === "promote") { const was = p.wage; p.acad = false; p.yrs = proYrs(p, c); closePoach(p); p.dealY = G.year; p.wage = firstProWage(c, Math.max(p.wage, Math.round(demandWage(p, c) / 100) * 100)); logPay(p, was, "first professional contract");
        if (then === "loan") p.loanList = true; else if (then === "list") { p.list = true; p.nfs = false; p.listBy = "you"; } }  // (1.2.265) promote and list in one go
      else if (v === "release") { leaveClub(p); toFreeAgent(p); }
    }
    const names = ps.map(p => p.name).join(", ");
    news(v === "keep" ? `Kept on (they'll be given contracts when they come of age): ${names}.` : v === "unkeep" ? `No longer marked to keep: ${names}.` : v === "promote" ? `Promoted to the first-team squad on professional contracts${then === "loan" ? " and put on the loan list" : then === "list" ? " and put on the transfer list" : ""}: ${names}.` : `Released from the academy: ${names}.`, v !== "keep" && v !== "unkeep");
    toast(`${ps.length} player${ps.length > 1 ? "s" : ""} ${v === "keep" ? "kept" : v === "unkeep" ? "unmarked" : v === "promote" ? "promoted" : "released"}.`);
    ASEL.clear(); render(); saveGame();
  },
  eurostart: el => { const p = P(+el.dataset.id); p.euroStart = !p.euroStart; toast(p.euroStart ? `${p.name} will start the European games.` : `The manager picks the European side as usual.`); playerModal(p.id); saveGame(); },
  cupstart: el => { const p = P(+el.dataset.id); p.cupStart = !p.cupStart; toast(p.cupStart ? `${p.name} will start the cup games.` : `The manager picks the cup side as usual.`); if (el.dataset.stay) render(); else playerModal(p.id); saveGame(); },
  forcey: el => { const p = P(+el.dataset.id); if (!p.force && my().squad.filter(id => P(id).force).length >= MAX_FORCED) return toast(`You can insist on at most ${MAX_FORCED} players.`); p.force = !p.force; p.forceNoted = false; toast(p.force ? `${p.name} will start: the manager has been told.` : `The manager picks ${p.name} on merit again.`); render(); saveGame(); },
  force: el => { const p = P(+el.dataset.id); if (!p.force && my().squad.filter(id => P(id).force).length >= MAX_FORCED) return toast(`You can insist on at most ${MAX_FORCED} players.`); p.force = !p.force; p.forceNoted = false; toast(p.force ? `${p.name} will start: the manager has been told.` : `The manager picks ${p.name} on merit again.`); playerModal(p.id); render(); saveGame(); },
  sendback: async el => { const p = P(+el.dataset.id); if (!p || !p.loan || p.loan.to !== G.club) return; if (!await ask(`Send ${p.name} back to ${CL(p.loan.from).name}? His loan ends now and the loan place is free.`)) return; returnLoan(p, "you"); closeModal(); render(); saveGame(); },
  recall: async el => { const p = P(+el.dataset.id); if (!p || !p.loan) return; if (!await ask(`Recall ${p.name} from ${CL(p.club).name}?${recallFee(p) ? ` They're owed ${money(recallFee(p))} for the trouble.` : ""}`)) return; recallLoan(p); closeModal(); render(); saveGame(); },
  keep: el => { const p = P(+el.dataset.id); if (!p.keep && promisedSale(p)) { toast(`You promised ${p.name} you'd sell him this summer: you can't protect him.`); return; } if (!p.keep && p.req) { toast(`${p.name} has asked to leave: you can't protect him.`); return; } p.keep = !p.keep; if (p.keep) delete p.noRenew; if (p.keep && p.acad) overruleYouth("keep", [p]); toast(p.keep ? `${p.name} is protected: not for sale, and he'll be offered a new contract.` : `${p.name} is no longer protected.`); playerModal(p.id); render(); },
  promote: el => { const p = P(+el.dataset.id), c = my(), was = p.wage; overruleYouth("promote", [p]); p.acad = false; p.yrs = proYrs(p, c); closePoach(p); p.dealY = G.year; p.wage = firstProWage(c, Math.max(p.wage, Math.round(demandWage(p, c) / 100) * 100)); logPay(p, was, "first professional contract"); news(`${p.name} is promoted from the academy on a professional contract.`, true); closeModal(); render(); },
  askp: el => { const p = P(+el.dataset.id), v = el.dataset.clear ? 0 : Math.round(num($("#askp" + p.id))); if (v > 0) p.askP = v; else delete p.askP;
    toast(v > 0 ? `${p.name}: asking ${money(v)}. A club that pays it buys him.` : `${p.name}: no asking price.`); playerModal(p.id); render(); saveGame(); },
  fweek2: el => { SUB.fw = +el.dataset.v; render(); const s = document.querySelector('[data-act="fweek"]'); if (s) s.scrollIntoView({ block: "center" }); },
  list: el => { const p = P(+el.dataset.id); ownerList(p); playerModal(p.id); render(); saveGame(); },
  release: async el => { const p = P(+el.dataset.id); if (!await ask(`Release ${p.name}?${p.acad ? "" : ` It costs ${money(releaseCost(p))}.`}`)) return; if (p.acad) { overruleYouth("release", [p]); leaveClub(p); toFreeAgent(p); news(`${p.name} is released from the academy.`); } else ownerRelease(p); closeModal(); render(); saveGame(); },
  buy: el => buyModal(+el.dataset.id),
  pre: el => preModal(+el.dataset.id),
  prego: async el => { const p = P(+el.dataset.id), wage = num($("#pre-wage")) * 52, a = playerAppeal(p, wage);
    if (!preContractOK(p)) return toast("It's too late for that now.");
    if (renewsAI(p) && wage < preAsk(p) * .97) return toast(`${p.name} says he'll be signing a new deal with ${CL(p.club).name}. It would take about ${pw(preAsk(p))} to tempt him.`);
    if (a.score < a.pr.thr) return toast(`${p.name} turns you down. ${refusalReason(a, P_FACTORS)}`);
    await offerWageRaise(p, wage); agreePre(p, wage); closeModal(); render(); saveGame(); },
  buygo: el => {
    const p = P(+el.dataset.id), fee = num($("#b-fee")), wage = num($("#b-wage")) * 52, ask = askingFee(p), fin = el.dataset.final === "1";
    if (tiolShut(p)) return toast(`You made ${p.name} a final offer this window and it was turned down: try again when the next window opens.`);
    /* (1.2.528) take it or leave it: a little more likely to be accepted, but a no ends talks until the next window */
    const shut = why => { p.tiol = { w: windowId(), o: windowOpen() }; closeModal(); render(); saveGame(); toast(`${why} Talks are over until the next window.`); };
    if (ssrBound(my()) && fee > plSales(my())) return toast("You're on the league's spending limit (sustainability tests): no transfer fee that your sales this season don't cover.");
    if (my().scrBan === G.year && fee > 0) return toast("You broke the squad cost rule last season: no transfer fees this season. Free agents, loans and pre-contracts only.");
    if (p.loan && p.loan.ai) return toast(`${p.name} is on loan at ${CL(p.club).name} from ${CL(p.loan.from).name} until the end of the season: try again in the summer.`);
    if (embargoed(my()) && p.club !== -1) return toast("You're under a transfer embargo: free agents only (or a pre-contract) until the debts are cleared.");
    if (fee < ask * (fin ? tiolFee() : .95)) return fin ? shut(`${p.club >= 0 ? CL(p.club).name : "His club"} turn down your final offer: they wanted about ${money(ask)}.`) : toast(`${p.club >= 0 ? CL(p.club).name : "His club"} turn the offer down. They want about ${money(ask)}.`);
    const sub = ($("#b-sub") ? +$("#b-sub").value : 0) / 100;  /* (1.2.525) his club pays part of his wages */
    if (sub > 0) { const mx = Math.min(.5, wsubMax(p) + (fin ? tiolSub() : 0));  /* (1.2.530) a final offer gets more wage help, more near the deadline */
      if (sub > mx + 1e-9 && fin) return shut(`${CL(p.club).name} turn down your final offer: they'd pay ${mx > 0 ? `up to ${Math.round(mx * 100)}%` : "none"} of his wages, not ${Math.round(sub * 100)}%.`);
      if (sub > mx + 1e-9) return toast(mx > 0 ? `${CL(p.club).name} will pay up to ${Math.round(mx * 100)}% of his wages, not ${Math.round(sub * 100)}%.` : `${CL(p.club).name} won't pay any of his wages: they're happy to keep paying him themselves.`); }
    if (sub > 0) p.wsubAsk = { club: p.club, share: sub, amt: Math.round(Math.min(wage * sub, p.wage) / 100) * 100 };  /* (1.2.531) that share of the wage you agree, no more than they pay him now */ else delete p.wsubAsk;
    const a = playerAppeal(p, wage);
    if (a.score < a.pr.thr - (fin ? tiolPull() : 0)) { delete p.wsubAsk; return fin ? shut(`${p.name} turns down your final offer. ${refusalReason(a, P_FACTORS)}`) : toast(`${p.name} turns you down. ${refusalReason(a, P_FACTORS)}`); }
    if (windowOpen() && !fin && startRace(p, fee, wage)) { closeModal(); toast(`Other clubs are in for ${p.name} too: see your inbox.`); render(); saveGame(); return; }  // competition (1.2.60)
    if (!windowOpen() && p.club >= 0 && !proSigning(p)) { agreeIncoming(p, fee, wage); toast(`${p.name} says yes: the deal is agreed and goes through when the window opens.`); } else { ownerBuy(p, fee, wage); toast(`${p.name} says yes: he signs on ${pw(wage)}${fee > 0 ? `, fee ${money(fee)}` : ""}.`); }  /* a professional contract for a part-timer: any time */ closeModal(); render(); saveGame();
  },
  unloan: el => { const p = P(+el.dataset.id); if (p && p.loanToMe) { delete p.loanToMe; news(`You pull out of the agreed loan for ${p.name}.`); } closeModal(); render(); saveGame(); },
  unagree: el => { const p = P(+el.dataset.id); if (p && p.toMe) { delete p.toMe; news(`You pull out of the agreed deal for ${p.name}.`); } closeModal(); render(); saveGame(); },
  cands: el => { HIRE_F.role = el.dataset.r; HIRE_F.phil = HIRE_F.focus = HIRE_F.form = ""; PAGE = "hire"; closeModal(); render(); scrollTo(0, 0); },
  fstab: el => { const k = el.dataset.k; document.querySelectorAll(".start-tabs [data-k]").forEach(b => b.setAttribute("aria-pressed", b === el)); document.querySelectorAll(".start-pane").forEach(d => { d.hidden = d.dataset.pane !== k; }); el.scrollIntoView({ block: "nearest", inline: "center" }); },
  camp: () => { trainingCamp(); render(); saveGame(); },  // (1.2.403) a training camp, from the Office page
  depthgo: el => { const role = el.dataset.role; PAGE = "tactics"; SUB.tactics = "depth"; G.depthCards = { [role]: true }; MAST_COMPACT = false; closeModal(); render(); saveGame();  // (1.2.420) only his position open
    const d = document.querySelector(`details[data-dcard="${role}"]`); if (!d) return scrollTo(0, 0); d.scrollIntoView({ block: "start" }); { const m = document.querySelector(".mast"); if (m) scrollBy(0, -(m.offsetHeight + 8)); }  /* (1.2.517) clear of the masthead */
    const b = d.querySelector(`tr [data-act="player"][data-id="${el.dataset.id}"]`), tr = b && b.closest("tr"); if (tr) tr.style.background = "var(--hi, rgba(212,175,55,.18))"; },
  ctab: el => { const v = el.dataset.v; el.parentNode.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === el)); $("#ctab-offer").hidden = v !== "offer"; $("#ctab-xi").hidden = v !== "xi"; },  // (1.2.252) the tabs on a manager candidate's card
  acadback: el => { const m = G.inbox.find(x => x.id === +el.dataset.id); if (!m) return; acadBackAnswer(m, +el.dataset.k, +el.dataset.v); render(); saveGame(); },  // (1.2.254)
  hire: async el => {
    const s = CANDS.list[+el.dataset.i], wage = num($("#cw" + el.dataset.i)) * 52, yrs = +$("#cy" + el.dataset.i).value;
    if (!staffDropOK(s)) { toast(empDrop(s) >= 4 ? `${s.name} says no: ${pr(s, "he")} won't leave ${CL(s.emp).name} for a club ${empDrop(s)} divisions lower.` : `${s.name} says no: ${pr(s, "he")} won't drop to the ${TIER_NAME[(my() || {}).tier]}, whatever the money.`); return; }
    const a = staffAppeal(s, wage);
    if (a.score < a.pr.thr) { toast(`${s.name} says no. ${refusalReason(a, S_FACTORS, s)}`); return; }
    if (s.emp != null) {  // poaching: their club must accept your compensation
      const comp = Math.round(num($("#cc" + el.dataset.i))); s.compTries = (s.compTries || 0) + 1;
      if (comp < poachMin(s)) { const walked = s.compTries >= 3; toast(walked ? `${CL(s.emp).name} end the talks: ${s.name} stays put.` : `${CL(s.emp).name} turn down ${money(comp)}: they want more for ${s.name}.`); if (walked) { s.compBlocked = G.year; closeModal(); render(); } return; }
      s.compOffer = comp;
    }
    { const cur = staffOf(s.role); if (cur && cur !== s && !await ask(`This replaces ${cur.name} as ${ROLES_STAFF[s.role].l.toLowerCase()}${cur.yrs <= 0 ? " (contract ended)" : payoff(cur) ? `, and costs ${money(payoff(cur))} in compensation` : ""}. Go ahead?`, "Hire")) return; }  /* (1.2.573) */
    hire(s, wage, yrs); closeModal(); if (PAGE === "hire") { PAGE = "staff"; scrollTo(0, 0); } render(); saveGame();
  },
  dismiss: async el => { const s = staffOf(el.dataset.r); if (await ask(`Dismiss ${s.name}? It costs ${money(payoff(s))}.`)) { dismiss(el.dataset.r); G.meddle = (G.meddle || 0) + .5; render(); saveGame(); } },
  renewstaff: async el => { const s = staffOf(el.dataset.r), w = staffAsk(s); if (w == null) { toast(`${s.name} won't sign a new contract: ${refusalReason(staffAppeal(s, s.wage * 1.5), S_FACTORS, s)}`); return; }
    if (!await ask(`Renew ${s.name}'s contract for three years at ${money(Math.max(w, s.wage))} a year?`, "Renew")) return; s.wage = Math.max(w, s.wage); s.yrs = 3; s.expiring = false; news(`${s.name} signs a new three-year contract (${money(s.wage)} a year).`); render(); saveGame(); },
  invest: el => { invest(+el.dataset.v); render(); }, investx: () => { invest(num($("#inv-amt"))); render(); }, withdraw: () => { withdraw(num($("#inv-amt"))); render(); },
  sponsor: el => { if (!canSign(my(), el.dataset.k)) return toast("Outside pre-season you can only sign a sponsor for an empty slot."); const o = my().offers.filter(x => x.slot === el.dataset.k)[+el.dataset.i]; if (o) acceptOffer(o); render(); saveGame(); },
  askoffers: el => { if (!commOpen()) return toast("The agency only negotiates in pre-season."); const c = my(), k = el.dataset.k; (c.ask ||= {})[k] = G.week + G.year * 100; refreshOffers(c, k); const n = c.offers.filter(o => o.slot === k).length; toast(n ? `The agency comes back with ${n} offer${n > 1 ? "s" : ""}.` : "No offers came back this time."); render(); saveGame(); },
  host: el => { const i = el.dataset.i === "home" ? "home" : +el.dataset.i; setGround(my(), i); news(i === "home" ? `The club moves back to ${my().fac.stadium.name}.` : `The club moves to ${HOSTS[i].name}.`); render(); saveGame(); },
  buildst: async () => { const d = G.stDraft || standPlan(1500), q = groundQuote(d), name = ($("#st-name").value || my().town + " Park").trim();
    if (q.cap > SITE_MAX) return toast(`No site takes more than ${SITE_MAX.toLocaleString()}.`);
    if (!await ask(`Build ${name} (${q.cap.toLocaleString()} capacity) for ${money(q.cost)}?`)) return;
    if (q.over) return toast(`A compact box holds at most ${q.over.toLocaleString()}: make it smaller or choose another shape.`);
    built(startBuild("stadium", { type: "new", ...q, vent: d.vent || [], name, stands: d.stands, family: d.family, corp: d.corp, suites: d.suites || 0, label: `building ${name}, ${q.cap.toLocaleString()} capacity` })); G.stDraft = null; render(); saveGame(); },
  stplan: el => { if (my().fac.stadium.own) G.rgOpen = true; const keep = G.stDraft; G.stDraft = standPlan(+el.dataset.n); if (keep) { G.stDraft.family = keep.family; G.stDraft.vent = keep.vent || []; G.stDraft.corp = keep.corp || 0; G.stDraft.suites = keep.suites || 0; for (const k in SIDES) { G.stDraft.stands[k].type = keep.stands[k].type; G.stDraft.stands[k].roof = keep.stands[k].roof; } } render(); },
  sdnofam: () => { G.stDraft.family = ""; render(); },
  extend: async el => { const k = el.dataset.k, n = Math.round(num($("#ext-" + k)) / 50) * 50; if (n < 50) return toast("Add at least 50 places.");
    const lf = stStyle(standsOf(my().fac.stadium)[k]).land; if (n * lf > siteRoom(my().fac.stadium)) return toast(`Only room for ${Math.floor(siteRoom(my().fac.stadium) / lf).toLocaleString()} more places on this site.`);
    const q = standQuote(my(), k, n); if (!await ask(`Extend the ${SIDES[k]} by ${n.toLocaleString()} for ${money(q.cost)} (about ${q.weeks} weeks)? The stand's ${standsOf(my().fac.stadium)[k].cap.toLocaleString()} places close until it's done.`)) return;
    built(startBuild("stadium", { type: "expand", ...q, label: `extending the ${SIDES[k]} (+${n.toLocaleString()})` })); render(); saveGame(); },
  archfxgo: async () => { const c = my(), S = c.fac.stadium, D = G.archDraft; if (!D || !archFixOK(c)) return;
    const f = archFixCost(c, D);
    if (!await ask(`Set ${S.name}'s design${f > 0 ? ` for ${money(f)}` : f < 0 ? ` (${money(-f)} back)` : ""}? It takes effect at once. This is a one-off and can't be changed afterwards except by rebuilding.`)) return;
    if (f) spend("build", f);
    for (const [k, x] of Object.entries(standsOf(S))) x.style = D.styles[k] || "std"; S.shape = D.shape; S.feat = { ...D.feat }; S.archSet = true; syncCap(S); c.cap = capacity(c); G.archDraft = null;
    news(`${S.name}'s design is set: ${Object.values(standsOf(S)).map(x => stStyle(x).l.toLowerCase()).join(", ")}; ${shapeOf(S).l.toLowerCase()}${Object.keys(S.feat).filter(k => S.feat[k]).length ? `; ${Object.keys(S.feat).filter(k => S.feat[k]).map(k => FEATURES[k].l.toLowerCase()).join(", ")}` : ""}.`, true); render(); saveGame(); },
  feat: async el => { const c = my(), k = el.dataset.k, q = featQuote(c, k); if (c.fac.stadium.build) return toast("Finish the current building work first.");
    if (!await ask(`Add ${FEATURES[k].l.toLowerCase()} to ${c.fac.stadium.name} for ${money(q.cost)}? About ${q.weeks} weeks.`)) return; built(startBuild("stadium", { type: "feat", k, cost: q.cost, weeks: q.weeks, label: `adding ${FEATURES[k].l.toLowerCase()}` })); render(); saveGame(); },
  rebuild: async el => { const k = el.dataset.k, c = my(), r = (G.rb || {})[k] || standsOf(c.fac.stadium)[k], q = rebuildQuote(c, k, r.cap, r.type, r.roof, r.style), S0 = c.fac.stadium;
    if (rebuildFoot(S0, k, r) > siteCap(S0)) return toast("Too big for the site.");
    if (!await ask(`Demolish the ${SIDES[k]} and build ${r.cap.toLocaleString()} ${r.type === "terrace" ? "terrace places" : "seats"} for ${money(q.cost)}? It's closed for about ${q.weeks} weeks.`)) return;
    built(startBuild("stadium", { type: "rebuild", ...q, label: `rebuilding the ${SIDES[k]} (${r.cap.toLocaleString()})` })); G.rb = {}; G.rbOpen = null; render(); saveGame(); },
  mvsite: el => { G.moveK = el.dataset.k; G.plotN = null; G.mvOpen = true; render(); },
  mvstay: el => { G.mvStay = el.dataset.v; G.mvOpen = true; render(); },
  mvplot: el => { G.plotN = +el.dataset.n; G.mvOpen = true; render(); },
  mvplan: el => { G.mvOpen = true; const keep = G.mvDraft; G.mvDraft = standPlan(+el.dataset.n); if (keep) { G.mvDraft.family = keep.family; G.mvDraft.vent = keep.vent || []; G.mvDraft.corp = keep.corp || 0; G.mvDraft.suites = keep.suites || 0; for (const k in SIDES) { G.mvDraft.stands[k].type = keep.stands[k].type; G.mvDraft.stands[k].roof = keep.stands[k].roof; } } render(); },
  buyplot: async () => { const c = my(), { pick, plot } = mvChoice(c); if (ownPlot(c) || c.fac.stadium.build) return;
    if (!await ask(`Buy land ${pick.km} km away (${pick.l.toLowerCase()}) with room for a ground of up to ${plot.toLocaleString()}, for ${money(landCost(c, pick, plot))}? You can build on it whenever you like.`)) return;
    buyPlot(c, pick, plot); G.mvOpen = true; render(); saveGame(); },
  adjbuy: async el => { const c = my(), n = +el.dataset.n; if (!(n >= 500 && n <= adjMax(c))) return;
    if (!await ask(`Buy the land next to ${c.fac.stadium.name}, enough for ${n.toLocaleString()} more places, for ${money(adjCost(c, n))}?${adjAnger(c, n) >= 10 ? " Families will be bought out of their homes: the supporters and the town will be furious." : adjAnger(c, n) ? " Some neighbours will have to move: supporters won't like it." : ""}`)) return;
    buyAdjacent(c, n); render(); saveGame(); },
  vacbuy: async () => { const c = my(), v = vacantNow(c); if (!v) return; if (!await ask(`Buy ${v.l} next to ${c.fac.stadium.name} (room for ${v.size.toLocaleString()} more places) for ${money(vacantCost(c, v))}?`)) return; buyVacant(c); render(); saveGame(); },
  sellplot: async () => { const c = my(), P0 = ownPlot(c); if (!P0) return; if (!await ask(`Sell your land ${P0.km} km away for ${money(Math.round(P0.paid * .85 / 1e4) * 1e4)}?`)) return; sellPlot(c); render(); saveGame(); },
  movebuild: async () => { const c = my(), { pick: site, plots, plot } = mvChoice(c), d = G.mvDraft, q = moveQuote(c, d, site, plot), name = ($("#mv-name").value || c.town + " Stadium").trim();
    if (q.space > plot) return toast(`The stands and extras need room for ${q.space.toLocaleString()}; this plot takes ${plot.toLocaleString()}.`);
    const rent = G.mvStay === "rent", S = c.fac.stadium, h = tempHost(c);
    if (!await ask(`${site.owned ? `Build on your land ${site.km} km away (room for ${plot.toLocaleString()}):` : `Buy a plot ${site.km} km away (room for ${plot.toLocaleString()}) and build`} ${name} (${q.cap.toLocaleString()}) for ${money(q.cost)}? About ${q.weeks} weeks. ${rent ? `${S.name} is sold now for about ${money(q.sell)} and home games move to ${HOSTS[h].name} until the new ground opens.` : `You keep playing at ${S.name} and sell it on moving day.`}${site.km > 9 ? " Supporters won't like it." : ""}`)) return;
    if (q.over) return toast(`A compact box holds at most ${q.over.toLocaleString()}: make it smaller or choose another shape.`);
    const res = startBuild("stadium", { type: "move", ...q, vent: d.vent || [], sold: rent, name, stands: d.stands, family: d.family, corp: d.corp, suites: d.suites || 0, label: `building ${name} (${q.cap.toLocaleString()}), ${site.km} km away` });
    if (S.build && S.build.type === "move" && q.px && !site.owned) { trustRel(-Math.min(10, Math.round(q.px / 4))); news(`The council takes its time over a ${plot.toLocaleString()}-capacity plot for a club that draws about ${supportSize(c).toLocaleString()}: about ${q.px} extra weeks of planning. The supporters' trust asks whether the club can ever fill it.`, true); }
    if (S.build && S.build.type === "move") { if (rent) { earn("oldground", q.sell); S.soldOld = true; S.rebuilding = true; S.away = h; c.cap = capacity(c); news(`${S.name} is sold for ${money(q.sell)}. Home games move to ${HOSTS[h].name} until ${name} opens.`, true); } if (!site.owned) moveAnnounced(c, site.km, { k: site.k, km: site.km, site: plot }); delete S.plot; }
    built(res); G.mvDraft = null; G.mvOpen = false; G.sites = null; render(); saveGame(); },
  reground: async () => { const c = my(), S = c.fac.stadium, d = G.stDraft || standPlan(S.cap), q = regroundQuote(c, d), h = tempHost(c);
    if (q.space > siteCap(S)) return toast(`The stands and extras need room for ${q.space.toLocaleString()}; the site takes ${siteCap(S).toLocaleString()}.`);
    if (!await ask(`Demolish ${S.name} and build a new ${q.cap.toLocaleString()}-capacity ground for ${money(q.cost)}? About ${q.weeks} weeks, playing at ${HOSTS[h].name} meanwhile.`)) return;
    if (q.over) return toast(`A compact box holds at most ${q.over.toLocaleString()}: make it smaller or choose another shape.`);
    const res = startBuild("stadium", { type: "reground", ...q, vent: d.vent || [], name: S.name, stands: d.stands, family: d.family, corp: d.corp, suites: d.suites || 0, label: `rebuilding ${S.name}, ${q.cap.toLocaleString()} capacity` });
    if (S.build && S.build.type === "reground") { S.build.host = h; S.rebuilding = true; S.away = h; c.cap = capacity(c); news(`${S.name} closes for rebuilding. Home games move to ${HOSTS[h].name}.`, true); }
    built(res); G.stDraft = null; G.rgOpen = false; render(); saveGame(); },
  roof: async el => { const k = el.dataset.k, q = roofQuote(my(), k); if (!await ask(`Put a roof on the ${SIDES[k]} for ${money(q.cost)}? It closes for about ${q.weeks} weeks.`)) return; built(startBuild("stadium", { type: "roof", ...q, label: `a roof for the ${SIDES[k]}` })); render(); saveGame(); },
  convert: async el => { const k = el.dataset.k, q = convertQuote(my(), k); if (!await ask(`Make the ${SIDES[k]} ${q.to === "seat" ? "all-seated" : "a terrace"} for ${money(q.cost)}? It closes for about ${q.weeks} weeks.`)) return; built(startBuild("stadium", { type: "convert", ...q, label: `${q.to === "seat" ? "seating" : "terracing"} the ${SIDES[k]}` })); render(); saveGame(); },
  family: async el => { const k = el.dataset.k, x = standsOf(my().fac.stadium)[k]; if (!x.family && !await ask(`Make the ${SIDES[k]} the family stand for ${money(familyCost(my(), k))}?`)) return; setFamily(my(), k); render(); saveGame(); },
  corp: async () => { const c = my(), n = Math.min(Math.round(num($("#corp-n"))), corpMax(c) - corpSeats(c)); if (n < 1) return; const q = corpQuote(c, n); if (!await ask(`Fit ${n} corporate seats in the Main stand for ${money(q.cost)}?`)) return; built(startBuild("stadium", { type: "corp", ...q, label: `${n} corporate seats` })); render(); saveGame(); },
  expand: async el => { if (+el.dataset.n > siteRoom(my().fac.stadium)) return toast("No room on the site."); const q = expandQuote(my(), +el.dataset.n); if (!await ask(`Build a ${q.add.toLocaleString()}-seat stand for ${money(q.cost)}?`)) return; built(startBuild("stadium", { type: "expand", ...q, label: `a new ${q.add.toLocaleString()}-capacity stand` })); render(); saveGame(); },
  amen: () => { const q = amenQuote(my()); built(startBuild("stadium", { type: "amen", ...q, label: `stadium facilities to level ${q.lvl}` })); render(); saveGame(); },
  suites: el => { const q = suiteQuote(my(), +el.dataset.n || 4); built(startBuild("stadium", { type: "suites", ...q, label: `${q.add} executive suites` })); render(); saveGame(); },
  psize: async el => { const k = el.dataset.k; if (!psizeOK(my(), k) || !await ask(`Mark out a ${PSIZE[k].l.toLowerCase()} pitch (${PSIZE[k].dim}) for ${money(psizeCost(my()))}?`)) return; setPsize(k); render(); saveGame(); },
  relay: async el => { const k = el.dataset.k; if (!await ask(`Re-lay the pitch with ${PITCH[k].l.toLowerCase()} for ${money(PITCH[k].cost(my()))}?`)) return; relayPitch(k); render(); saveGame(); },
  vent: async el => { const k = el.dataset.k; if (!await ask(`Build the ${VENTURES[k].l.toLowerCase()} for ${money(VENTURES[k].cost(my()))}? It takes about ${VENT_WEEKS[k] || 8} weeks to build and earns nothing until it opens.`)) return; buildVenture(k); render(); saveGame(); },
  popupoff: async () => { if (await ask("End the pop-up fan zone? Supporters will be disappointed.")) { my().fac.stadium.popup = false; moodHit(my(), -2); trustRel(-3); news("The pop-up fan zone is wound up."); render(); } },
  unvent: async el => { if (await ask(`Close the ${VENTURES[el.dataset.k].l.toLowerCase()}?`)) { closeVenture(el.dataset.k); render(); } },
  upfac: el => { const k = el.dataset.k, lvl = my().fac[k].lvl + 1; built(startBuild(k, { lvl, cost: facCost(k, lvl), weeks: facWeeks(lvl), label: `${FAC_NAME[k].toLowerCase()} to level ${lvl}` })); render(); saveGame(); },
  export: async () => {
    const data = JSON.stringify(G), filename = `${(my() ? my().short : "owner").toLowerCase()}-${G.year}.json`;
    try { const dl = window.claude && await window.claude.use("downloads"); if (dl) { await dl.save({ filename, data: new Blob([data], { type: "application/json" }) }); return toast("Save file exported."); } } catch (e) { if (e && e.code === "declined") return; }
    try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: "application/json" })); a.download = filename; a.click(); } catch (e) { toast("Couldn't export the save here."); }
  },
  quit: async () => { await saveGame(); start(); },
  load: el => loadSave(el.dataset.id),
  delsave: async el => { if (!await ask("Delete this career?")) return; await dbDo("readwrite", st => st.delete(el.dataset.id)); start(); },
  preset: el => { const P = START_PRESETS[el.dataset.k]; if (!P) return;
    // The region first (its areas fill the area list), then everything else.
    if (P.v["f-region"]) { $("#f-region").value = P.v["f-region"]; if (P.v["f-loc"]) $("#f-loc").value = P.v["f-loc"]; CHANGE.fhint(); }
    for (const [id, v] of Object.entries(P.v)) { const x = $("#" + id); if (!x) continue; if (id === "f-groom" && ROOM_K[v]) x.dataset.pre = v; else x.value = v; }
    // (1.2.228) A full club preset: colours, game rules, ground features, extras and the owner's vision.
    for (const [g, c] of [["f-color", P.color], ["f-color2", P.color2]]) if (c) document.querySelectorAll(`#${g} [aria-pressed]`).forEach(b => b.setAttribute("aria-pressed", b.dataset.v === c));
    for (const [id, on] of Object.entries(P.chk || {})) { const x = $("#" + id); if (x) x.checked = on; }
    if (P.feat) document.querySelectorAll(".f-gfeat").forEach(x => { x.checked = P.feat.includes(x.value); });
    if (P.vent) document.querySelectorAll(".f-fvent").forEach(x => { x.checked = P.vent.includes(x.value); });
    if (P.vision) { Object.assign(START_V, JSON.parse(JSON.stringify(P.vision))); const vc = $("#f-vision"); if (vc) vc.outerHTML = visionCard(START_V, true); }
    if (P.wealth) document.querySelectorAll("#f-wealth [aria-pressed]").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === P.wealth));
    el.parentNode.querySelectorAll(".pick-card").forEach(b => b.setAttribute("aria-pressed", b === el)); CHANGE.fhint(); CHANGE.froom(); toast(`${P.l}: filled in. Change anything you like.`); },
  dcardall: el => { const on = el.dataset.v === "1"; G.depthCards = {}; for (const d of document.querySelectorAll("details[data-dcard]")) G.depthCards[d.dataset.dcard] = on; render(); },
  fmore: () => { SUB.fmore = (SUB.fmore || 40) + 40; render(); },
  found: async () => {
    const name = $("#f-name").value.trim(); if (!name) return toast("Give your club a name.");
    const sel = id => ($(`#${id} [aria-pressed="true"]`) || {}).dataset?.v;
    $("#busy").hidden = false; await new Promise(r => setTimeout(r, 30));
    const v = id => ($("#" + id) || {}).value, more = { tier: +v("f-tier") || 7, founded: +v("f-founded") || null, nick: (v("f-nick") || "").trim(), color2: sel("f-color2"), rep: v("f-rep") || "unknown", fans: v("f-fans") || "normal", mix: v("f-mix") || "bal",
      own: v("f-own") === "own", gname: (v("f-gname") || "").trim(), gcap: num($("#f-gcap") || { value: "" }) || 0, gage: +v("f-gage") || 0, glay: v("f-glay") || "mix", gstyle: v("f-gstyle") || "std", gshape: v("f-gshape") || "classic", gfeat: [...document.querySelectorAll(".f-gfeat:checked")].map(x => x.value), groom: v("f-groom") || "some", psize: v("f-psize") || "std", ptype: v("f-ptype") || "grass", loc: v("f-loc") || "sub",
      ftrain: +v("f-ftrain") || 0, facad: +v("f-facad") || 0, yrep: v("f-yrep") || "", famen: +v("f-famen") || 0, fsuites: num($("#f-fsuites") || { value: "" }) || 0, fheat: !!v("f-fheat"), fvent: [...document.querySelectorAll(".f-fvent:checked")].map(x => x.value) };
    more.build = v("f-build") || ""; more.acadOnly = !!($("#f-acadonly") || {}).checked; more.noDrop = !!($("#f-nodrop") || {}).checked; more.acadFreeAll = more.acadOnly && !!($("#f-acadfree") || {}).checked; more.cheapPro = !!($("#f-cheappro") || {}).checked;
    newWorld({ ...more, shortSet: !!$("#f-short").value.trim(), name, town: $("#f-town").value.trim() || name.split(" ")[0], short: ($("#f-short").value.trim() || name).toUpperCase(), owner: $("#f-owner").value.trim(), vision: JSON.parse(JSON.stringify(START_V)), half: (COUNTRY.ENG.regions.find(r => r[0] === $("#f-region").value) || [0, 0, 0, "S"])[3], region: $("#f-region").value, area: ($("#f-area") || {}).value || "", color: sel("f-color"), wealth: sel("f-wealth") || "wealthy" });
    G.y0 = G.year; markOneOffs();
    startSeason(); refreshOffers(my());
    $("#busy").hidden = true; PAGE = "home"; render(); saveGame();
  },
  letgo: el => { const p = P(+el.dataset.id); p.noRenew = !p.noRenew || undefined; if (p.noRenew) p.keep = false; toast(p.noRenew ? `${p.name} won't be offered a new contract: he leaves when it runs out this summer.` : `${p.name}'s contract: back to your staff's call.`); playerModal(p.id); render(); saveGame(); },
};
const CHANGE = {
  awy: el => { SUB.awy = el.value; render(); },
  fctry: el => { SUB.fctry = el.value; render(); },
  fq: el => { SUB.fq = el.value; SUB.fmore = 40; render(); const x = document.querySelector('[data-act="fq"]'); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } },
  froom: () => { const s = $("#f-groom"), cap = num($("#f-gcap") || { value: "" }) || 1500; if (!s) return; const want = roomExtra(cap, s.dataset.pre || s.value); delete s.dataset.pre; s.innerHTML = roomSel(cap, want); },
  fhint: () => { const a = $("#f-area"), r = $("#f-region").value; if (a && a.dataset.r !== r) { a.innerHTML = areaOpts(r, "", $("#f-loc").value); a.dataset.r = r; }
    placeSizes();
    const h = $("#f-hint"); if (h) h.innerHTML = startHint(r, $("#f-loc").value, a ? a.value : ""); },
  letgotick: el => { const p = P(+el.dataset.id); p.noRenew = el.checked || undefined; if (p.noRenew) p.keep = false; news(p.noRenew ? `${p.name} won't be offered a new contract: he leaves when his runs out this summer.` : `${p.name}'s contract: back to your staff's call.`); render(); saveGame(); },
  renewtick: el => { const p = P(+el.dataset.id); if (el.checked && promisedSale(p)) { el.checked = false; toast(`You promised ${p.name} you'd sell him this summer: you can't protect him.`); return; } p.keep = el.checked; if (p.keep) delete p.noRenew; if (p.keep && !p.req) { p.list = false; } news(p.keep ? `${p.name} will be offered a new contract when his runs out.` : `${p.name} is no longer marked to be kept.`); render(); saveGame(); },

  youthcups: el => { G.youthCups = el.checked; news(el.checked ? "You tell the manager to give your high-potential youngsters the lesser cup games." : `The manager picks ${pr(mgr(), "his")} strongest side in the cups again.`); render(); saveGame(); },
  autoreg: el => { G.autoReg = el.checked; if (el.checked) { syncReg(); toast(windowOpen() ? "Your best 25 are registered." : "Your best 25 will be registered when the next window opens."); } render(); saveGame(); },
  starhunt: el => { G.starHunt = el.checked; toast(el.checked ? "Your head of recruitment may now chase stars on huge wages." : "Your head of recruitment will leave the stars alone."); render(); },
  price: el => { const c = my(), k = el.dataset.k, v = num(el);
    if (k === "ticket" && priceFrozen()) { c.prices.ticket = G.sTrust.fp ?? c.prices.ticket; toast(`You promised the supporters' trust a price freeze: tickets stay at ${eur(c.prices.ticket)} until the end of ${seasonLabel(G.sTrust.freeze)}.`); render(); return; }
    c.prices[k] = v; if ((k === "ticket" || k === "st") && G.tierPxDue) G.tierPxDue.done = true; render(); },
  ffund: el => { const f = net().feeders.find(x => x.id === +el.dataset.id); if (f) f.fund = Math.round(num(el)); render(); },
  loanout: async el => { if (!el.value) return; const p = P(+el.dataset.id), x = CL(+el.value); if (await ask(`Loan ${p.name} to ${x.name} until the end of the season?`)) { loanOut(p, x); closeModal(); render(); saveGame(); } },
  budget: el => { const c = my(), k = el.dataset.k; if (G.acadOnly && (k === "transfer" || k === "scout")) { c.budget[k] = 0; render(); return; } const v = Math.round(num(el)), old = c.budget[k]; c.budget[k] = v;
    // Staff notice their budgets being cut hard.
    const role = { wages: "manager", transfer: "recruit", scout: "recruit", acad: "youth" }[k]; if (v < old * .7 && staffOf(role)) meddled(role, -4, `isn't happy about the ${k === "acad" ? "academy" : k} budget being cut.`, "Budget cuts");
    render(); },
  lshare: el => { const p = P(+el.dataset.id), box = $("#lfit"); if (p && box) box.innerHTML = wageFitLine(p, p.wage * +el.value / 100, "card"); },
  apw: el => { const m = G.inbox.find(x => x.id === +el.dataset.id), out = $("#ap-p-" + el.dataset.id); if (m && out) out.innerHTML = apChanceText(m, num(el)); },
  sugll: el => { const p = P(+el.dataset.id); if (!!p.loanList !== el.checked) loanListToggle(p); render(); saveGame(); },
  sugfd: async el => { const p = P(+el.dataset.id), x = CL(+el.dataset.to); if (!el.checked) return;
    if (await ask(`Loan ${p.name} to ${x.name} (${TIER_NAME[x.tier]}) until the end of the season?`, "Loan him")) { if (p.loanList) loanListToggle(p); loanOut(p, x); } render(); saveGame(); },
  fweek: el => { SUB.fw = +el.value; },
  oname: el => { const v = el.value.trim(); if (v) { G.owner.name = v; saveGame(); render(); } },
  mintgt: el => { const p = P(+el.dataset.id), n = +el.value; if (n) p.minT = n; else delete p.minT; toast(n ? `${p.name}: the manager will aim to give him ${n.toLocaleString("en-GB")} minutes this season.` : `${p.name}: no minutes target.`); if (el.dataset.stay) render(); else playerModal(p.id); saveGame(); },
  hirev: el => { const S = my().fac.stadium; if (S.concerts && !S.hire) { S.hire = { concert: S.concerts }; delete S.concerts; } (S.hire ||= {})[el.dataset.k] = +el.value; render(); },
  vset: el => { if (el.closest("#f-vision")) { START_V[el.dataset.k] = el.value; return; } vision()[el.dataset.k] = el.value; render(); },
  buyf: el => { BUYF[el.dataset.k] = el.type === "checkbox" ? el.checked : +el.value; render(); },
  lgsel: el => { SUB.league = el.value; render(); },
  lead: el => { SUB.lead = el.value; render(); },
  archfx: el => { const D = G.archDraft, k = el.dataset.k; if (!D) return; if (k === "shape") D.shape = el.value; else if (k.startsWith("style.")) D.styles[k.slice(6)] = el.value; else if (k.startsWith("feat.")) D.feat[k.slice(5)] = el.checked; render(); },
  sd: el => { const d = (G.stDraft ||= standPlan(my().fac.stadium.own ? my().fac.stadium.cap : 1500)), k = el.dataset.k; if (my().fac.stadium.own) G.rgOpen = true;
    if (k === "family") d.family = el.value; else if (k === "corp") d.corp = Math.max(0, Math.min(Math.round(num(el)), Math.floor((d.stands.W.cap || 0) * .15)));
    else if (k === "suites") d.suites = Math.max(0, Math.min(Math.round(num(el)), Math.floor(sum(Object.values(d.stands), x => x.cap || 0) / 250)));
    else if (k === "amen") d.amen = clamp(+el.value || 2, 1, 5); else if (k === "heat") d.heat = el.checked; else if (k === "shape") d.shape = el.value; else if (k.startsWith("feat.")) (d.feat ||= {})[k.slice(5)] = el.checked;
    else if (k.startsWith("vent.")) { const v = k.slice(5); d.vent = (d.vent || []).filter(x => x !== v); if (el.checked) d.vent.push(v); if (!el.checked && v === "shop") d.vent = d.vent.filter(x => x !== "mega"); }
    else { const [s, f] = k.split("."); d.stands[s][f] = f === "cap" ? Math.max(0, Math.round(num(el) / 50) * 50) : f === "roof" ? el.checked : el.value; }
    render(); },
  stname: el => { G.stName = el.value.trim(); },
  mvplotin: el => { G.plotN = clamp(Math.round(num(el) / 500) * 500, plotMin(my()), SITE_MAX); G.mvOpen = true; render(); },
  adjn: el => { G.adjN = clamp(Math.round(num(el) / 500) * 500, 500, Math.max(500, adjMax(my()))); render(); },
  extn: el => { (G.extN ||= {})[el.dataset.k] = Math.max(50, Math.round(num(el) / 50) * 50); render(); },
  stfin: el => { (G.stFin ||= { share: 0, years: 25 })[el.dataset.k] = +el.value; render(); },
  mvname: el => { G.mvName = el.value.trim(); },
  mvsd: el => { const d = G.mvDraft, k = el.dataset.k; G.mvOpen = true; if (!d) return;
    if (k === "family") d.family = el.value; else if (k === "corp") d.corp = Math.max(0, Math.min(Math.round(num(el)), Math.floor((d.stands.W.cap || 0) * .15)));
    else if (k === "suites") d.suites = Math.max(0, Math.min(Math.round(num(el)), Math.floor(sum(Object.values(d.stands), x => x.cap || 0) / 250)));
    else if (k === "amen") d.amen = clamp(+el.value || 2, 1, 5); else if (k === "heat") d.heat = el.checked; else if (k === "shape") d.shape = el.value; else if (k.startsWith("feat.")) (d.feat ||= {})[k.slice(5)] = el.checked;
    else if (k.startsWith("vent.")) { const v = k.slice(5); d.vent = (d.vent || []).filter(x => x !== v); if (el.checked) d.vent.push(v); if (!el.checked && v === "shop") d.vent = d.vent.filter(x => x !== "mega"); }
    else { const [s, f] = k.split("."); d.stands[s][f] = f === "cap" ? Math.max(0, Math.round(num(el) / 50) * 50) : f === "roof" ? el.checked : el.value; }
    render(); },
  rb: el => { const [s, f] = el.dataset.k.split("."), x = standsOf(my().fac.stadium)[s], r = ((G.rb ||= {})[s] ||= { cap: x.cap, type: x.type, roof: x.roof, style: x.style || "std" });
    r[f] = f === "cap" ? Math.max(0, Math.round(num(el) / 50) * 50) : f === "roof" ? el.checked : el.value; G.rbOpen = s; render(); },
  msel: el => { SUB.my = el.value === "all" ? "all" : +el.value; render(); },
  reg: el => { const p = P(+el.dataset.id), was = autoRegOn() && windowOpen(), e = toggleReg(p); if (e) toast(e); else if (was) { G.autoReg = false; toast("Auto-registration is off: you're choosing the 25 yourself."); } render(); saveGame(); },
  fsel: el => { const id = +el.dataset.id; if (el.checked) FSEL.add(id); else FSEL.delete(id); render(); },
  asel: el => { const id = +el.dataset.id; if (el.checked) ASEL.add(id); else ASEL.delete(id); render(); },
  pcty: el => { SUB.pcty = el.value; SUB.plg = ""; render(); },
  plg: el => { SUB.plg = el.value; render(); },
  psort: el => { SUB.psort = el.value; render(); },
  fsort: el => { SUB.fsort = el.value; render(); },
  pcover: el => { SUB.pcover = +el.value || 0; render(); },
  plshare: el => { SUB.plshare = +el.value || 0; render(); },
  hf: el => { const k = el.dataset.k; HIRE_F[k] = ["phil", "focus", "form", "vis", "st"].includes(k) ? el.value : +el.value || 0; render(); },
  mf: el => { const k = el.dataset.k; MARKET_F[k] = ["pos", "arch", "int", "lg"].includes(k) ? el.value : +el.value || 0;
    if (k === "pos" && MARKET_F.arch && !(ARCHETYPES[el.value] || []).some(a => a[0] === MARKET_F.arch)) MARKET_F.arch = "";
    if (k === "arch" && el.value && MARKET_F.pos && !(ARCHETYPES[MARKET_F.pos] || []).some(a => a[0] === el.value)) MARKET_F.pos = "";
    render(); },
};
// Depth-chart cards remember whether you left them open.
document.addEventListener("toggle", e => { const d = e.target; if (d && d.dataset && d.dataset.dcard) (G.depthCards ||= {})[d.dataset.dcard] = d.open; if (d && d.dataset && d.dataset.dsaves && G) G.depthSavesOpen = d.open;
  if (d && d.dataset && G) { if (d.dataset.rg) G.rgOpen = d.open; if (d.dataset.mv) G.mvOpen = d.open; if (d.dataset.rb) G.rbOpen = d.open ? d.dataset.rb : G.rbOpen === d.dataset.rb ? null : G.rbOpen; } }, true);  // (1.2.639) remember a rebuild panel you close
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]"); if (!el) return;
  if (el.tagName === "SELECT" || el.tagName === "INPUT") return;
  // pickers on the start screen
  const grp = el.closest("#f-half, #f-color, #f-color2, #f-wealth"); if (grp) { grp.querySelectorAll("[aria-pressed]").forEach(b => b.setAttribute("aria-pressed", b === el)); return; }
  const f = ACT[el.dataset.act]; if (f) f(el, e);
});
document.addEventListener("click", e => { const b = e.target.closest("#f-half button, #f-color button, #f-color2 button, #f-wealth button"); if (b) b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); });
document.addEventListener("input", e => { const el = e.target; if (el.id && /^askp\d/.test(el.id)) { const id = +el.id.slice(4), o = document.getElementById("askodds" + id), v = Math.round(num(el)); el.value = v ? v.toLocaleString("en-GB") : ""; const pk = document.getElementById("askpick" + id); if (pk) pk.value = [...pk.options].some(x => +x.value === v) ? String(v) : ""; if (o && P(id)) o.innerHTML = askOddsLine(P(id), v); }
  askPick(el); if (el.dataset && el.dataset.act === "apw") CHANGE.apw(el); if (el.dataset && el.dataset.act === "froom") CHANGE.froom(); });  // live: the chance he stays as you type
// The asking-price dropdown fills the box (and the interest line) with its price.
function askPick(el) { if (!el.id || !/^askpick\d/.test(el.id)) return; const id = +el.id.slice(7), inp = document.getElementById("askp" + id), v = +el.value || 0; if (inp) inp.value = v ? v.toLocaleString("en-GB") : ""; const o = document.getElementById("askodds" + id); if (o && P(id)) o.innerHTML = askOddsLine(P(id), v); }
document.addEventListener("change", e => { askPick(e.target);
  const el = e.target;
  if (el.id === "imp" && el.files[0]) { el.files[0].text().then(t => { try { G = JSON.parse(t); upgradeSave(); G.saveId = "c" + Date.now(); PAGE = "home"; render(); saveGame(); toast("Save imported."); } catch { toast("That isn't a save file."); } }); return; }
  const f = CHANGE[el.dataset.act]; if (f) f(el);
});
// Boxes that don't redraw the page (offers, loans, amounts) tidy their figure when you leave them.
document.addEventListener("focusout", e => { const el = e.target; if (el.classList && el.classList.contains("num-in") && el.value.trim()) el.value = fmtNum(num(el)); });
document.addEventListener("keydown", e => { if (e.key === "Escape") ACT.close(); });
try { if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && window.top === window) { navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => r.update()).catch(() => { });
  // When a new version takes over, reload once so you are never left looking at the old one.
  let reloaded = false; navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloaded || busy) return; reloaded = true; location.reload(); }); } } catch (e) { }
window.claude?.hot?.snapshot?.(() => ({ G, PAGE }));
start();

/* The whole masthead (numbers and section tabs) stays pinned at the top as you scroll, on phones too: it no longer
   shrinks to the club name and Continue. (MAST_SHRINK = true brings that back.) */
const MAST_SHRINK = false;
const phoneWidth = () => matchMedia("(max-width:760px)").matches;
let lastY = 0, upRun = 0, downRun = 0;
function setCompact(on) {
  const m = document.querySelector(".mast"); MAST_COMPACT = on; if (!m) return;
  const before = m.getBoundingClientRect().height;
  m.classList.toggle("compact", on);
  if (!on) { const nav = m.querySelector("nav.tabs"); if (nav) nav.scrollLeft = NAV_X; }
  // The masthead is sticky and takes up room in the page: scroll by the change so what you were reading stays put.
  const d = before - m.getBoundingClientRect().height; if (d) window.scrollBy(0, -d);
  lastY = scrollY; upRun = downRun = 0;
}
window.addEventListener("scroll", () => {
  const y = scrollY, dy = y - lastY; lastY = y;
  if (!MAST_SHRINK || !phoneWidth() || !document.querySelector(".mast")) return;
  if (dy > 0) { downRun += dy; upRun = 0; } else { upRun -= dy; downRun = 0; }
  if (!MAST_COMPACT && y > 140 && downRun > 40) setCompact(true);
  else if (MAST_COMPACT && (y < 30 || upRun > 70)) setCompact(false);
}, { passive: true });
window.addEventListener("resize", () => { if (!phoneWidth() && MAST_COMPACT) setCompact(false); });
/* (1.2.266) Pinned column headings: once a long table's heading row scrolls up under the masthead, a copy of it
   sits just below the masthead until the table has gone by. It follows the table's sideways scroll, frozen
   columns included, and its sort buttons work like the real ones. */
let FH = null;
function floatHead(reset) {
  if (reset) FH = null;
  const m = document.querySelector(".mast"), top = m ? m.getBoundingClientRect().bottom : 0;
  let pick = null;
  for (const t of document.querySelectorAll(".tbl-wrap > table")) {
    if (!t.tHead || !t.tBodies[0] || t.tBodies[0].rows.length < 8) continue;
    const r = t.getBoundingClientRect(), h = t.tHead.getBoundingClientRect().height;
    if (r.top < top && r.bottom > top + h * 2) { pick = t; break; }
  }
  let f = document.getElementById("float-head");
  if (!pick) { if (f) f.hidden = true; return; }
  if (!f) { f = document.createElement("div"); f.id = "float-head"; document.body.appendChild(f); FH = null; }
  if (FH !== pick || !f.firstChild) {
    FH = pick; const tb = pick.cloneNode(false), hd = pick.tHead.cloneNode(true);
    tb.style.width = pick.offsetWidth + "px"; tb.style.margin = "0";
    const src = pick.tHead.rows[0].cells, dst = hd.rows[0].cells;
    for (let i = 0; i < src.length; i++) dst[i].style.width = src[i].getBoundingClientRect().width + "px";
    tb.appendChild(hd); f.replaceChildren(tb);
  }
  const w = pick.parentElement, wr = w.getBoundingClientRect();
  f.hidden = false; f.style.top = top + "px"; f.style.left = wr.left + "px"; f.style.width = wr.width + "px";
  f.scrollLeft = w.scrollLeft;
}
document.addEventListener("scroll", () => floatHead(), { passive: true, capture: true });
window.addEventListener("resize", () => floatHead(true));

// iPhones close web apps in the background without warning: save whenever the game is put away.
document.addEventListener("visibilitychange", () => { if (document.hidden && G && G.club != null) saveGame(); });
window.addEventListener("pagehide", () => { if (G && G.club != null) saveGame(); });

/* (1.2.362) Undo what the second run of 2028's season end doubled: titles (and the "double" it gave you), the foreign
   champions the first run crowned, a second set of 2028 history rows and the season counted twice in career totals,
   season records listed twice, everyone a year too old (players before the second run's first new player, staff,
   managers), and the second academy intake. */
function fixDouble2028(c) {
  const Y = 2028, B = 13701, msgs = [];
  for (const x of G.clubs) if (x && x.trophies) { const seen = new Set(); x.trophies = x.trophies.filter(t => { if (t[0] !== Y) return true; if (seen.has(t[1])) return false; seen.add(t[1]); return true; }); }
  for (const [code, L] of Object.entries(G.fchamps || {})) { const ys = L.filter(e => e[0] === Y); if (ys.length < 2) continue; const [a, b] = ys; L.splice(L.indexOf(a), 1);
    if (a[1] !== b[1]) { const x = CL(a[1]), nm = `${COUNTRY[code].name} champions`; if (x && x.trophies) { const i = x.trophies.findIndex(t => t[0] === Y && t[1] === nm); if (i >= 0) x.trophies.splice(i, 1); } } }
  if (G.achs) delete G.achs["double." + Y];
  const dbl = /^🏅 The double: (.+) and \1$/; G.news = G.news.filter(n => !dbl.test(n.t)); G.inbox = G.inbox.filter(m => !dbl.test(m.title || ""));
  // The second intake (still in your academy) goes.
  const extra = c.squad.map(id => G.players[id]).filter(p => p && p.id >= B && p.acad && p.yAcad === c.id && p.hist && p.hist[0] && p.hist[0][0] === Y);
  for (const p of extra) { c.squad = c.squad.filter(id => id !== p.id); delete G.players[p.id]; G.inbox = G.inbox.filter(m => m.pid !== p.id); }
  // Every other club's second intake goes too, if he's still in an academy or a free agent (anyone already in a senior squad stays).
  let other = 0; const gone = new Set();
  for (const p of Object.values(G.players)) { if (!p || p.id < B || p.yAcad == null || p.yAcad === c.id || !p.hist || !p.hist[0] || p.hist[0][0] !== Y || !(p.acad || p.club < 0)) continue;
    const x = p.club >= 0 ? CL(p.club) : null; if (x && x.squad) x.squad = x.squad.filter(id => id !== p.id); gone.add(p.id); delete G.players[p.id]; other++; }
  if (gone.size) { G.fa = (G.fa || []).filter(id => !gone.has(id)); G.wonders = (G.wonders || []).filter(w => !gone.has(w.id)); G.inbox = G.inbox.filter(m => !gone.has(m.pid)); }
  for (const p of Object.values(G.players)) { if (!p) continue;
    if (p.id < B) p.age--;
    const rows = (p.prog || []).filter(r => r[0] === Y);
    if (p.id >= 11964 && p.id < B) { p.prog = (p.prog || []).filter(r => r[0] !== Y); continue; }  // new in the first run: no 2028 season to record
    if (rows.length >= 2 && rows.length % 2 === 0) { for (const r of rows.slice(rows.length / 2)) p.prog.splice(p.prog.lastIndexOf(r), 1);
      if (p.last && p.tot) { p.tot[0] -= p.last.app || 0; p.tot[1] -= p.last.g || 0; }
      if (p.ls && p.ls.y === Y && p.ls.cs && p.cst) p.cst -= p.ls.cs; }
  }
  const W = G.wrec && G.wrec.sea; if (W) for (const k of Object.keys(W)) { const seen = new Set(); W[k] = W[k].filter(e => { if (e.y !== Y) return true; if (seen.has(e.id)) return false; seen.add(e.id); return true; }); }
  // The play-off finals were played twice; promotion went by the first, so the record keeps the first.
  for (const x of Object.values(G.poLast || {})) if (x && x.res && x.res.length === 4) { x.res.pop(); x.win = x.res[2].w; }
  for (const s of Object.values(c.staff || {})) if (s) s.age--;
  for (const U of Object.values(G.pools || {})) for (const s of U.list || []) s.age--;
  for (const x of G.clubs) if (x && x.coach && !isMine(x) && x.coach.age) x.coach.age--;
  news(`Correction: the end of the 2028 season ran twice. The second academy intake has gone (your ${extra.length} players and ${other} at other clubs), everyone's age is right again, the league title is counted once, and the season's numbers aren't counted twice in career records.`, true);
}

// (1.2.363) The second part of the 2028 repair: one copy of each 2028 entry where the second run added an identical one.
function fixDouble2028c(c) {
  // The 2028 season's end ran twice: the second run paid the merit, TV and promotion-bonus money again (into a fresh
  // ledger that then replaced the season's accounts), raised wages a second time and counted contracts down again.
  const out = [], Y = 2028, h = G.history[0], fl = c.finLast || {};
  { const x = (fl.prize || 0) + (fl.tv || 0) + (fl.spons || 0);
    if (h && h.y === Y && x && Math.round(h.inc) === x) { c.cash -= x; const loss = Math.max(0, (h.cost || 0) - x); G.taxLoss = Math.max(0, (G.taxLoss || 0) - loss);
      fl.prize = 0; fl.tv = 0; fl.spons = 0; h.inc = 0; out.push(`the ${money(x)} of prize, TV and sponsor money paid a second time is taken back`); } }
  const twice = []; let extra = 0;
  for (const p of c.squad.map(P)) { const L = p && p.payLog; if (!L || L.length < 2) continue; const [a, b] = L;
    if (a.y === Y && b.y === Y && a.why === "promotion clause" && b.why === "promotion clause" && p.wage === a.to) {
      extra += a.to - a.from; p.wage = a.from; if (b.yrs > p.yrs) p.yrs = b.yrs; L.shift(); twice.push(p.name); } }
  const back = G.year === Y + 1 ? Math.round(extra * wkIdx() / YEAR_TICKS()) : 0; if (back > 0) c.cash += back;  // the extra wages paid since
  if (twice.length) out.push(`the promotion clause applied twice for ${twice.join(", ")}: their wages and contract lengths are back to what they should be${back > 0 ? ` and the ${money(back)} overpaid since is refunded` : ""}`);
  { const ended = n => G.news.filter(m => m && m.y === Y && m.w === "Play-offs" && m.t.startsWith(`${n}'s contract as `) && m.t.includes("has ended"));
    const st = Object.values(c.staff).filter(Boolean);
    if (st.some(s => ended(s.name).length >= 2)) for (const s of st) { const e = ended(s.name);
      if (e.length === 1 && s.yrs <= 0) { s.yrs = 1; delete s.expiring; G.news = G.news.filter(m => m !== e[0]); out.push(`${s.name}'s contract hadn't really ended: a year is left on it`); }
      else if (e.length >= 2) G.news = G.news.filter(m => !e.slice(1).includes(m)); } }
  if (out.length) news(`Correction (2028 season's end): ${out.join("; ")}. Club cash: ${money(c.cash)}. The detailed 2028 accounts were overwritten by the repeat.`, true);
}
function fixDouble2028d(c) {
  // More of the repeated 2028 season end: other clubs' contracts counted down twice, reputation drifted twice, and
  // every player's 2028 match stats went into his career numbers twice (the season's own copy is gone, so they're
  // taken off pro rata to his 2028 games; the average rating exactly).
  const Y = 2028, done = [];
  { let n = 0; for (const p of Object.values(G.players)) { if (!p || p.club < 0 || p.acad || !(p.yrs > 0)) continue; const x = CL(p.club); if (!x || isMine(x)) continue;
      if ((p.tx || []).some(t => t[0] === Y + 1)) continue;  // moved since: a new contract
      p.yrs++; n++; }
    if (n) done.push(`${n} players at other clubs get back the contract year they lost`); }
  { const L = (G.repLog || []).filter(r => r[0] === Y);
    if (L.length === 2) { const d = L[1][1] - L[0][1]; c.rep = clamp(c.rep - d, 1, 99); G.repLog.splice(G.repLog.indexOf(L[1]), 1);
      const f = sum((G.objRes || []).filter(o => o.met), o => o.dFans || 0); if (f) c.fans = Math.max(50, c.fans - f);
      for (const s of Object.values(c.staff).filter(Boolean)) if (s.rep != null) s.rep = Math.max(1, s.rep - 3);
      done.push(`your reputation is back to ${Math.round(c.rep)}${f ? `, the ${f} extra fans from the board's verdict go,` : ""} and your staff's standing rise counts once`); }
    let n = 0; for (const k of LG_KEYS) for (const id of G.leagues[k].clubs) { const x = CL(id); if (!x || isMine(x)) continue;
      const t = (x.tl || []).find(r => r[0] === Y), n0 = t && G.leagues[t[1]] ? (Object.keys(G.leagues[t[1]].tab || {}).length || LEAGUES[t[1]].size) : 0;
      const prev = t && t[1] === k && n0 ? Math.round(4 - (t[2] - 1) * 8 / n0) : 0, T = TIER_REP[x.tier] + prev, r1 = Math.round((x.rep - .3 * T) / .7);
      if (r1 !== x.rep) { x.rep = clamp(r1, 1, 99); n++; } }
    if (n) done.push(`${n} other clubs' reputations drift once`); }
  { let n = 0; for (const p of Object.values(G.players)) { if (!p) continue; const a = sum((p.prog || []).filter(r => r[0] === Y), r => r[4] || 0); if (!a) continue;
      if (p.cx && p.cx[12]) { const v = p.cx, f = v[12] <= 2 * a ? .5 : a / v[12], rt = p.last && p.last.app === a && p.last.rt ? p.last.rt * a : null;
        p.cx = v.map((z, i) => { const off = i === 12 ? Math.min(a, v[12] * f) : i === 11 && rt != null && v[12] > 2 * a ? rt : z * f; const r = z - off;
          return [2, 4, 11].includes(i) ? Math.round(Math.max(0, r) * 100) / 100 : Math.max(0, Math.round(r)); }); n++; }
      if (p.tsub && p.tot) p.tsub = Math.max(0, Math.round(p.tsub - p.tsub * a / (p.tot[0] + a))); }
    if (n) done.push(`${n} players' match stats count 2028 once`); }
  if (done.length) news(`Correction (2028 season's end): ${done.join("; ")}.`, true);
}
function fixDouble2028e(c) {
  // The money side of the repeated 2028 season end. Your spending-rule record got a second, bogus 2028 entry (the
  // real one gives back the season's income). Every other club's accounts ran twice: the owner paid for a loss (or took
  // his share of a profit) twice, debts were paid down twice, the spending-rule record got a second 2028 entry, and
  // the summer's first transfers were booked to 2028. The repeat also re-judged the squad cost rule after the first
  // run's summer signings: one UEFA fine and three points deductions that shouldn't have happened, and one club's
  // proper deduction replaced by a smaller one.
  const Y = 2028, done = [];
  { const P2 = c.psr || [], h = G.history[0], bad = P2[P2.length - 1];
    if (bad && P2.length >= 2 && bad[0] === 9500 && bad[1] === 39500) {  // (prize, TV and bonus money less the grading works)
      P2.pop(); const real = P2[P2.length - 1]; if (real && h && h.y === Y) { h.inc = real[1]; h.cost = real[1] - real[0]; }
      done.push("your spending-rule record has the real 2028 season again (the season's history line shows its income, and costs before academy and building spending)"); } }
  let n = 0, w = 0;
  for (const x of G.clubs) { if (!x || x.abroad || x.gone || isMine(x)) continue; const f = x.aiFin, P2 = x.psr || [], o = x.own;
    if (!f || f.y !== Y || !P2.length || P2[P2.length - 1][0] !== f.net || P2[P2.length - 1][1] !== f.inc) continue;
    P2.pop(); if (x.fee3 && x.fee3.length) x.fee3.pop(); x.tnet = (x.tnet || 0) + f.fees; if (x.feeAvg != null) x.feeAvg = Math.round(2 * x.feeAvg - f.fees);
    if (x.debt) x.debt = Math.round(x.debt / .955);
    if (o && o.style !== "fanowned" && !(o.since >= Y)) { const d = f.net < 0 ? f.net : f.net * (o.style === "stripper" ? 1 : OWNER_TAKE); o.wealth = Math.max(0, Math.round(o.wealth - d)); w += Math.abs(d); }
    if (o) o.lost = Math.max(0, (o.lost || 0) - Math.max(0, -f.net)); n++; }
  if (n) done.push(`${n} other clubs' accounts count 2028 once (their owners' money is back where it was)`);
  // The second UEFA fine: the newer of two 2028 fines on the same club goes back to its owner.
  { const fines = G.news.filter(m => m && m.y === Y && m.w === "Play-offs" && /^UEFA fine /.test(m.t)), seen = new Set(), val = t => { const m = t.match(/£([\d.,]+)(k|M)?/); return m ? parseFloat(m[1].replace(/,/g, "")) * (m[2] === "M" ? 1e6 : m[2] === "k" ? 1e3 : 1) : 0; };
    for (const m of fines.slice().reverse()) { const nm = m.t.slice(10, m.t.indexOf(" £")); if (!seen.has(nm)) { seen.add(nm); continue; }
      const x = G.clubs.find(y => y && y.name === nm && !y.abroad); if (x && x.own) { x.own.wealth += val(m.t); G.news = G.news.filter(z => z !== m); done.push(`${nm}'s second UEFA fine (${money(val(m.t))}) is refunded`); } } }
  // Points deductions: the first run's stand; the repeat's go.
  { const ch = (G.charges || []).filter(x => x.y === Y && x.why === "breaking the squad cost rule"), fix = [];
    const fixed = { "Gilwell Rovers": 6, "Halgate Athletic": 0, "Chiphurst Town": 0, "Penwood Albion": 0 };
    const run2 = ch.filter(x => CL(x.id) && fixed[CL(x.id).name] != null && x.pen === 3);
    if (ch.length === 5 && run2.length === 4) { G.charges = G.charges.filter(x => !run2.includes(x));
      for (const x of run2) { const k = CL(x.id), want = fixed[k.name], d = want - 3; k.ded = Math.max(0, (k.ded || 0) + d); const row = G.leagues[k.lg] && G.leagues[k.lg].tab && G.leagues[k.lg].tab[k.id]; if (row) row.pts -= d;
        if (!want && k.scrBan === Y + 1) delete k.scrBan; fix.push(want ? `${k.name} serve their original ${want}-point deduction` : `${k.name}'s 3-point deduction is cancelled`); }
      done.push(fix.join(", ")); } }
  if (done.length) news(`Correction (2028 season's end, the money): ${done.join("; ")}.`, true);
}
function fixDouble2028f(c) {
  // The last of the repeated 2028 season end: sponsor deals and parachutes counted down twice, the fan mix shifted
  // twice, the manager's trust for meeting the league target given twice, two stories told twice, and other clubs'
  // wages drifted twice. Also undoes the staff reputation cut in fixDouble2028d: their summer review only ran once.
  const Y = 2028, done = [];
  { const ds = c.deals.filter(d => ["Bardsley Bros Accountants", "The Royal Oak, Porthgwarra", "Porthgwarra Plumbing & Heating"].includes(d.brand));
    for (const d of ds) d.yrs++; if (ds.length) done.push(`your sponsor deals with ${ds.map(d => d.brand).join(", ")} each get back the year they lost`); }
  { let n = 0, back = []; const tierOf = k => LEAGUES[k] && LEAGUES[k].tier;
    for (const x of G.clubs) { if (!x || x.abroad || x.gone || !x.lg) continue;
      if (x.para) { if (x.para.i > 0) { x.para.i--; n++; } continue; }
      // a parachute the repeat ended a year early: relegated at the end of 2029 - n from a division with them, not up since
      const tl = (x.tl || []).slice().sort((a, b) => a[0] - b[0]); const tierIn = y => y === Y + 1 ? x.tier : (tl.find(r => r[0] === y) ? tierOf(tl.find(r => r[0] === y)[1]) : null);
      for (const ft of [1, 2, 3, 4]) for (const nn of [2, 3]) { const Yr = Y + 1 - nn; if ((PARA[ft] || []).length !== nn && !(ft === 1 && nn === 2)) continue;
        if (tierIn(Yr) !== ft || !(tierIn(Yr + 1) > ft)) continue; let ok = true; for (let y = Yr + 1; y <= Y + 1; y++) if (!(tierIn(y) > ft)) ok = false;
        if (ft === 1 && (tierIn(Yr - 1) === 1 || tierIn(Yr - 1) == null) !== (nn === 3)) ok = false;  // two or more seasons up there: three payments, not two
        if (ok && !x.para) { x.para = { from: ft, i: nn - 1, n: nn }; back.push(x.name); } } }
    if (n || back.length) done.push(`parachute payments are a year less far along for ${n} relegated clubs${back.length ? `, and ${back.join(", ")} get their last one back` : ""}`); }
  { const m = fanMix(c), m0 = { ...m }, keep = news; news = () => {}; try { fanCultureSummer(c, true, false); } finally { news = keep; }
    const inv = {}; for (const k in m0) inv[k] = Math.max(5, 2 * m0[k] - (m[k] || 0)); const t = sum(Object.values(inv), v => v);
    for (const k in m) delete m[k]; for (const k in inv) m[k] = Math.round(inv[k] / t * 100);
    done.push(`your supporters' mix shifts once: ${Object.entries(m).map(([k, v]) => `${FAN_KINDS[k] ? FAN_KINDS[k][0].toLowerCase() : k} ${v}%`).join(", ")}`); }
  for (const s of Object.values(c.staff).filter(Boolean)) { if (G.fixDbl28d && s.rep != null) s.rep = Math.min(99, s.rep + 3);
    for (const e of s.tlog || []) if (e.y === Y && e.k === "Meeting the league target" && e.n === 2) { s.trust = clamp(s.trust - e.d / 2, 0, 100); e.d /= 2; e.n = 1; done.push(`${s.name}'s trust from meeting the league target counts once`); } }
  { const L = G.stories && G.stories[Y]; if (Array.isArray(L)) { const seen = new Set(); G.stories[Y] = L.filter(x => { const k = JSON.stringify(x); if (seen.has(k)) return false; seen.add(k); return true; }); } }
  { let n = 0; for (const p of Object.values(G.players)) { if (!p || p.club < 0 || p.acad || p.loan || p.stunC === p.club) continue; const x = CL(p.club); if (!x || x.abroad || isMine(x)) continue;
      if ((p.tx || []).some(t => t[0] === Y + 1)) continue;  // moved since: a new contract
      const go = aiWage(p, x), w = (p.wage - .35 * go) / .65; if (w < p.wage * .75 || w > p.wage * 1.4) continue;  // (not a drift: his rating or club changed since)
      const nw = Math.round(w / 100) * 100;
      if (nw > 0 && nw !== p.wage) { p.wage = nw; n++; } }
    if (n) done.push(`${n} players' wages at other clubs drift once toward the going rate`); }
  if (done.length) news(`Correction (2028 season's end): ${done.join("; ")}.`, true);
}
function fixDouble2028b(c) {
  const Y = 2028, key = x => JSON.stringify(x), once = (L, isY) => { if (!Array.isArray(L)) return L; const seen = new Set(); return L.filter(x => { if (!isY(x)) return true; const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; }); };
  const yr = x => Array.isArray(x) && x[0] === Y;
  let n = 0;
  for (const p of [...Object.values(G.players), ...Object.values(G.arch || {})]) { if (!p) continue;
    if (p.acc) { const a = once(p.acc, yr); n += p.acc.length - a.length; p.acc = a; }
    if (p.hist) p.hist = p.hist.filter((h, i) => !(yr(h) && i > 0 && key(p.hist[i - 1]) === key(h)));
    // A player's 2028 rows from the second run carry an age a year older: they go (the first repair only caught exact
    // pairs, not a player it had moved between the runs, who also got an empty row at his new club).
    if (p.prog && G.players[p.id] === p) { const rows = p.prog.filter(yr); if (rows.length >= 2) { const a0 = Math.min(...rows.map(r => r[1])), late = rows.filter(r => r[1] > a0);
      if (late.length && late.length < rows.length) { p.prog = p.prog.filter(r => !late.includes(r)); const app = sum(late, r => r[4] || 0), g = sum(late, r => r[5] || 0); if (p.tot && app) { p.tot[0] -= app; p.tot[1] -= g; } if (app && p.ls && p.ls.y === Y && p.ls.cs && p.cst) p.cst -= p.ls.cs; } } }
    // A retired player's rows: [season, club, apps, goals, assists]; one 2028 row for each season's numbers (the second
    // run added a copy, or a "free agent" copy for a player it had just released).
    if (p.prog && G.arch && G.arch[p.id] === p) { const seen = new Set(); p.prog = p.prog.filter(r => { if (!yr(r)) return true; const k = r.slice(2, 5).join("|"); if (!seen.has(k) && !seen.has(r[1]) && !(r[2] === 0 && seen.size)) { seen.add(k); seen.add(r[1]); return true; } p.app -= r[2] || 0; p.g -= r[3] || 0; return false; }); } }
  for (const x of G.clubs) if (x && Array.isArray(x.uefa)) x.uefa = once(x.uefa, u => u && u.y === Y);
  G.news = once(G.news, m => m && m.y === Y && m.w === "Play-offs");
  { const seen = new Set(); G.inbox = G.inbox.filter(m => { if (m.y !== Y || m.w !== "Play-offs" || m.type === "choice") return true; const k = m.type + "|" + m.title; if (seen.has(k)) return false; seen.add(k); return true; }); }
  news(`Correction: players' 2028 honours were also recorded twice (${n} titles, promotions and awards). Each now counts once.`, true);
}
