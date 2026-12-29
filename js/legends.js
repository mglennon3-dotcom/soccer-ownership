/* Fan favourites, club legends, popular signings, and players who go into coaching.
   - Every player builds affection (p.love[clubId]) with each club he plays for, every season: appearances, goals,
     assists, loyalty, and more if he came through its academy. 70+ makes him a fan favourite there (about two good seasons); a legend needs 500+, eight seasons in the side (1.2.268)
     and 400 games for the club (1.2.270).
     Trophies, big goal and assist hauls, and clean sheets (keepers and defenders) add to it.
   - Selling or releasing a favourite upsets your supporters; keeping favourites sells shirts.
   - Legends who retire are remembered on the club's legends list, with a testimonial match that pays the club.
   - Signing a big name for your division (or bringing a favourite home) brings a wave of excitement.
   - Some retiring players move into coaching and turn up among the candidates for your staff; your own legends are
     always offered. Appointing a legend lifts the fans, the supporters' trust and the dressing room. */
"use strict";

const FAV = 70, LEGEND = 200;  // about two good seasons for a favourite, six or more for a legend
const loveOf = (p, cid) => (p.love || {})[cid] || 0;
/* (1.2.268) A legend takes more than a points total: much more affection (LEG_BAR) and at least LEG_YRS seasons in the
   club's side. Before, a youngster playing every week could be a "legend" at 21. LEGEND stays the scale for how much the
   fans' love counts elsewhere (staying, asking to leave). */
const LEG_BAR = 500, LEG_YRS = 8, LEG_GAMES = 400;
function seasonsAt(p, cid) { const c = G.clubs[cid]; if (!c) return 0; const ys = new Set();
  for (const r of p.prog || []) if (r[3] === c.short && (r[4] || 0) > 0) ys.add(r[0]);
  if (p.club === cid && p.s && p.s.app) ys.add(G.year); return ys.size; }
// (1.2.270) Games for the club, all competitions: past seasons from his record, this season's so far.
function gamesAt(p, cid) { const c = G.clubs[cid]; if (!c) return 0; let n = 0;
  for (const r of p.prog || []) if (r[0] < G.year && r[3] === c.short) n += r[4] || 0;
  const by = p.sc && p.sc.y === G.year && p.sc.by ? p.sc.by[cid] : null;
  return n + (by ? by[0] || 0 : p.club === cid && p.s ? p.s.app || 0 : 0); }
const legendAt = (p, cid) => loveOf(p, cid) >= LEG_BAR && seasonsAt(p, cid) >= LEG_YRS && gamesAt(p, cid) >= LEG_GAMES;
const favLevel = (p, cid) => { const l = loveOf(p, cid); return l >= FAV && legendAt(p, cid) ? 2 : l >= FAV ? 1 : 0; };
const isLegendOf = (s, cid) => !!(s.ex && s.ex.legendOf.includes(cid));
const favCount = c => c.squad.filter(id => favLevel(P(id), c.id) >= 1).length;

/* (1.2.268) What else the fans remember from his season at the club he's at: trophies, a big haul of goals or assists,
   clean sheets for keepers and defenders, and individual honours. */
const LOVE_ACC = { title: 30, cup: 20, euro: 40, promo: 15, boot: 15, glove: 15, assist: 10, pots: 20, ypots: 10, tots: 8, eupots: 25, euypots: 10, euboot: 15, euassist: 10, eutots: 10 };
function loveExtra(p) {
  let x = 0; const g = p.s.g || 0, a = p.s.a || 0, cs = p.ls && p.ls.y === G.year ? p.ls.cs || 0 : 0;
  if (p.pos === "GK") x += cs * 1.5 + (cs >= 15 ? 10 : 0);
  else if (p.pos === "CB" || p.pos === "FB") x += cs * 1.2 + (cs >= 15 ? 10 : 0);
  if (g >= 20) x += 15; if (a >= 15) x += 10;
  for (const r of p.acc || []) if (r[0] === G.year) x += LOVE_ACC[r[1]] || 0;
  return x;
}
/* Each summer, before the season's numbers are cleared. */
function loveSeason() {
  /* Each club he played for this season gets the credit for his games there. (Loans have already ended by now, so
     "where he is" would credit a loanee's parent club with his season elsewhere; his per-club split doesn't.) A loan
     club, or one he left mid-season, gets a little less. */
  const byShort = new Map(G.clubs.map(x => [x.short, x]));
  for (const p of Object.values(G.players)) {
    if (!p.s.app) continue;
    const loanAt = p.loanedAt && p.loanedAt.y === G.year ? byShort.get(p.loanedAt.short) : null;
    const parts = p.sc && p.sc.y === G.year && Object.keys(p.sc.by).length ? Object.entries(p.sc.by).map(([cid, v]) => [CL(+cid), v])
      : [[loanAt || (p.club >= 0 ? CL(p.club) : null), [p.s.app, p.s.g, p.s.a]]];
    for (const [c, v] of parts) {
      if (!c || !v[0]) continue;
      const home = p.hist.length && p.hist[0][1] === c.short && p.hist[0][0] <= G.year - 1, away = c.id !== p.club || c === loanAt;
      const add = v[0] * .6 + v[1] * 2 + v[2] * 1.2 + 3 + (home ? 3 : 0) + (away ? -3 : 0) + (c.id === p.club ? loveExtra(p) : 0);
      const before = favLevel(p, c.id);
      (p.love ||= {})[c.id] = Math.round((loveOf(p, c.id) + Math.max(0, add)) * 10) / 10;
      const after = favLevel(p, c.id);
      // (1.2.268) The legend news comes once, the first summer he qualifies (his eighth season can tip it without a change in affection).
      const newLeg = after === 2 && !(p.legN ||= {})[c.id]; if (newLeg) p.legN[c.id] = 1;
      if (isMine(c) && (newLeg || after > before)) news(after === 2 ? `${p.name} is now a club legend in the eyes of the supporters.` : `${p.name} has become a fan favourite.`, after === 2);
    }
  }
}
/* A favourite leaving (sold, released, contract not renewed) hurts. */
function favLeaves(p) {
  if (G.club == null || p.club !== G.club || p._retiring) return;
  const lv = favLevel(p, G.club); if (!lv) return;
  // (1.2.158) A favourite well past his best goes with the fans' blessing.
  // (Not in the side, and either hardly playing this season or clearly below it: 10% under its average rating, or 3 shown points.)
  const xi = pickXI(my()), avg = xi.length ? xi.reduce((s, o) => s + o.p.ovr, 0) / xi.length : 0, avg20 = xi.length ? xi.reduce((s, o) => s + r20(o.p.ovr), 0) / xi.length : 0;
  if (!xi.some(o => o.p === p) && ((p.s.app || 0) < 10 || p.ovr <= avg * .9 || r20(p.ovr) <= avg20 - 3)) { news(lv === 2 ? `Club legend ${p.name} moves on. His best days here are behind him, and supporters give him a warm send-off.` : `Fan favourite ${p.name} moves on, with the supporters' best wishes.`, lv === 2); recordLegend(p, my()); return; }
  moodHit(my(), lv === 2 ? -10 : -4);
  news(lv === 2 ? `Supporters are furious that club legend ${p.name} is leaving.` : `Supporters are sorry to see fan favourite ${p.name} go.`, lv === 2);
  recordLegend(p, my());
}
function recordLegend(p, c) {
  if (favLevel(p, c.id) < 2) return;
  const L = (c.legends ||= []);
  const here = (p.cs || {})[c.id];  // his games for this club (the season in progress included when it's yours)
  if (!L.some(x => x.name === p.name)) L.push({ name: p.name, pos: p.pos, nat: p.nat, peak: p.peak, apps: p.tot[0] + p.s.app, goals: p.tot[1] + p.s.g,
    here: here ? [here[0] + (p.club === c.id ? p.s.app : 0), here[1] + (p.club === c.id ? p.s.g : 0), (here[2] || 0) + (p.club === c.id ? p.s.a : 0)] : null,
    from: (p.hist.find(h => h[1] === c.short) || [G.year])[0], to: G.year, how: p._retiring ? "retired" : "left" });
}
/* Retirement: legends are honoured, and some players stay in football as staff. */
function onRetire(p) {
  for (const [cid, l] of Object.entries(p.love || {})) {
    const c = G.clubs[+cid]; if (!c || c.gone || !legendAt(p, +cid)) continue;
    recordLegend(p, c);
    // (1.2.158) Your legend retires (wherever he finished): you choose whether to hold a testimonial. The bigger the legend, the bigger the crowd.
    if (isMine(c)) { const gate = Math.round(c.fans * 1.4 * REF_TICKET[c.tier] * (1 + Math.min(1, (l - LEG_BAR) / 400)) / 1000) * 1000;
      addChoice("testimonial", `Club legend ${p.name} retires: hold a testimonial?`, `${p.name} has hung up his boots${p.club !== c.id ? ` (he finished his career at ${p.club >= 0 && CL(p.club) ? CL(p.club).name : "another club"})` : ""}. A testimonial match at your ground would bring the supporters out to say goodbye: about ${money(gate)} for the club, and a lift for the fans. Turning it down would disappoint them.`,
        ["Hold a testimonial match", "No testimonial"], { name: p.name, gate }, 0); }
  }
  becomeStaff(p);
}
/* (1.2.321) A former favourite of your supporters (not a club legend: that's a testimonial) who retires into the hall
   of fame: you can invite him back for a lap of honour before a home game. A smaller gate, a lift for the fans. */
function lapOfHonour(p) {
  const c = my(); if (!c || legendAt(p, c.id) || favLevel(p, c.id) < 1) return;
  const here = (p.cs || {})[c.id] || [0, 0], gate = Math.round(c.fans * .35 * REF_TICKET[c.tier] / 1000) * 1000;
  addChoice("lapHonour", `${p.name} retires: invite him back for a lap of honour?`, `${p.name} has retired and enters the hall of fame. He played ${here[0]} game${here[0] === 1 ? "" : "s"} for you (${here[1]} goal${here[1] === 1 ? "" : "s"}) and the supporters still remember him fondly${Object.entries(p.cs || {}).some(([k, v]) => +k !== c.id && v && v[0] > here[0]) ? ", though he made his name elsewhere" : ""}. A lap of honour before a home game would lift the fans and bring in a little extra, about ${money(gate)}.`,
    ["Invite him back", "No thanks"], { name: p.name, gate }, 0);
}
DECIDE.lapHonour = (m, i) => { const c = my(), d = m.data || {};
  if (i === 0) { earn("events", d.gate || 0); moodHit(c, 2); news(`${d.name} is back for a lap of honour: the crowd gives him a standing ovation, and it brings in ${money(d.gate || 0)}.`, true); }
  else news(`${d.name} won't be back for a lap of honour.`); };
DECIDE.testimonial = (m, i) => { const c = my(), d = m.data || {};
  if (i === 0) { earn("events", d.gate || 0); moodHit(c, 4); news(`${d.name}'s testimonial: a full house says goodbye, and it raises ${money(d.gate || 0)} for the club.`, true); }
  else { moodHit(c, -3); news(`No testimonial for ${d.name}: supporters are disappointed.`); } };
function becomeStaff(p) {
  const legendOf = Object.keys(p.love || {}).filter(c => legendAt(p, +c)).map(c => +c), favOf = Object.entries(p.love || {}).filter(([, l]) => l >= FAV).map(([c]) => +c);
  const mine = G.club != null && (legendOf.includes(G.club) || favOf.includes(G.club));
  if (!mine && R() > .14 + (legendOf.length ? .3 : 0) + (p.peak >= 80 ? .15 : 0)) return;
  const a = p.at, brain = p.pos === "GK" ? (a.dis + a.cmp) / 2 : (a.vis + a.cmp + a.pas) / 3;
  const role = brain > p.peak + 4 || ["CM", "DM", "CB"].includes(p.pos) && R() < .5 ? "manager" : R() < .5 ? "youth" : "recruit";
  const rep = clamp(Math.round(p.peak * .7 - 22 + legendOf.length * 4), 3, 90);
  const s = genStaff(role, rep);
  s.name = p.name; s.g = "m"; s.age = clamp(p.age + ri(0, 2), 32, 45);
  const base = k => clamp(rh(s.at[k] * .6 + (brain - 20) * .4 + normal() * 4), 5, 95);
  for (const k of Object.keys(s.at)) s.at[k] = base(k);
  if (role === "manager") s.at.mot = clamp(rh(s.at.mot + legendOf.length * 6), 5, 95);
  if (role === "recruit") s.at.net = clamp(rh(s.at.net + new Set(p.hist.map(h => h[1])).size * 3), 5, 95);
  s.ex = { peak: p.peak, pos: p.pos, apps: p.tot[0], goals: p.tot[1], clubs: [...new Set(p.hist.map(h => h[1]))].slice(-5), legendOf, favOf };
  (G.exPros ||= []).push({ y: G.year, s });
  G.exPros = G.exPros.filter(x => G.year - x.y <= 10).slice(-150);
  if (mine) news(`${p.name} wants to stay in football: he's now among the candidates for ${ROLES_STAFF[role].l.toLowerCase()}.`, legendOf.includes(G.club));
}
// Former players who could join you: your own favourites and legends always, plus a few others at your level.
function exProCands(role) {
  const a = attraction(), own = [], others = [];
  for (const x of G.exPros || []) { if (x.s.role !== role) continue; (x.s.ex.favOf.includes(G.club) ? own : others).push(x.s); }
  // Which three of the others are about this week: fixed for the week (not reshuffled every time the list is drawn,
  // which made the list jump about when sorting and could open the wrong person's card).
  const wk = G.year * 100 + (G.phase === "summer" ? G.week : 10 + G.week), h = s => { let x = wk; for (const ch of s.name) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x; };
  return [...own, ...others.filter(s => Math.abs(s.rep - a) < 25).sort((x, y) => h(x) - h(y)).slice(0, 3)];
}
function hiredExPro(s) {
  G.exPros = (G.exPros || []).filter(x => x.s !== s);
  if (!s.ex) return;
  const c = my();
  if (isLegendOf(s, c.id)) { moodHit(c, 10); trustRel(10); c.morale = clamp(c.morale + 8, 20, 95); { const t0 = s.trust; s.trust = Math.max(s.trust, 75); if (s.tbase) s.tbase.t = s.trust; if (s.trust > t0 && s.tbase) s.tbase.k += "; a club legend coming home, so more"; } news(`A club legend comes home: ${s.name} takes charge as ${ROLES_STAFF[s.role].l.toLowerCase()}. The supporters are delighted.`, true); bumpMedia(4); }
  else if (s.ex.favOf.includes(c.id)) { moodHit(c, 4); trustRel(4); news(`Former fan favourite ${s.name} returns to the club.`); }
}

/* Popular signings: how much a new arrival excites the supporters (0-30). */
function signingBuzz(p, c) {
  let b = Math.max(0, (p.ovr - TIER_LVL[c.tier] - 6) * 1.3) + Math.max(0, (p.peak - TIER_LVL[c.tier] - 10) * .4);
  if (favLevel(p, c.id) === 2) b += 15; else if (favLevel(p, c.id) === 1) b += 7;
  if (Object.keys(p.love || {}).some(c => legendAt(p, +c))) b += 4;
  return clamp(Math.round(b), 0, 30);
}
function signingBoost(p, c) {
  const b = signingBuzz(p, c); if (b < 4) return;
  moodHit(c, b * .4); c.fans = Math.round(c.fans * (1 + b * .004)); c.buzz = { w: 8, k: 1 + b / 40 }; bumpMedia(b / 4); addHoney(c, "star", clamp(b / 25, .2, .6));
  news(favLevel(p, c.id) ? `${p.name} is back! Supporters queue for shirts with his name on.` : `The signing of ${p.name} has the supporters buzzing: season ticket enquiries and shirt sales are up.`, b >= 10);
}
// Shirts: favourites in the squad, and a recent big signing, both sell more.
const shirtBoost = c => (1 + Math.min(.25, favCount(c) * .03)) * (c.buzz && c.buzz.w > 0 ? c.buzz.k : 1);
function buzzWeek(c) { if (c.buzz && c.buzz.w > 0) c.buzz.w--; }

/* A standout season: goals and assists per game against what's normal for the position (keepers and centre-backs are
   judged more on simply playing every week). -1 poor, 0 ordinary, 1 very good, 2 exceptional. Uses this season once he
   has ten games, otherwise last season. */
const POS_RETURN = { ST: .42, W: .3, AM: .3, CM: .15, DM: .08, FB: .08, CB: .05, GK: 0 };
function seasonForm(p) {
  const s = p.s.app >= 10 ? p.s : p.last && p.last.app >= 10 ? p.last : null; if (!s) return 0;
  // Ever-presents get noticed: this season against the league games his club has played so far, last season against 30.
  if (p.pos === "GK" || p.pos === "CB") { const x = p.club >= 0 ? CL(p.club) : null, row = x && !x.abroad && G.leagues[x.lg] ? G.leagues[x.lg].tab[x.id] : null;
    if (s === p.s && row && row.p) return clamp((s.app / row.p - .7) / .25, -1, .8);  // "very good", short of a star season until it is complete
    return clamp((s.app - 30) / 12, -1, 1); }
  const exp = POS_RETURN[p.pos], cpg = (s.g + s.a * .6) / s.app;
  return clamp((cpg / exp - 1) * Math.min(1, s.app / 25), -1, 2);
}
const formWord = f => f >= 1.2 ? "an exceptional season" : f >= .5 ? "a very good season" : null;

/* ---------- all-time records (1.2.159) ----------
   Every player in the game: the most goals, appearances and assists in a career, and the most goals and assists in a
   single season (all competitions). Finished seasons and retired careers are kept here (the top 15 of each); players
   still playing are read live. The first time it runs, the seasons of everyone still playing and the careers of the
   Hall of Fame are filled in from what the game already holds. */
const WREC_N = 15;
function wrecList(L, e, k) { if (!e[k]) return; if (L.length >= WREC_N && e[k] <= L[L.length - 1][k]) return; L.push(e); L.sort((a, b) => b[k] - a[k]); if (L.length > WREC_N) L.length = WREC_N; }
function wrec() {
  if (G.wrec) return G.wrec;
  const W = G.wrec = { sea: { g: [], a: [], app: [], cs: [] }, car: { g: [], app: [], a: [], cs: [] } };
  for (const p of Object.values(G.players)) { if (!p || !p.prog) continue; const by = {};
    // A season he ended without a club is written twice (his club's row and a free agent's row with the same numbers): skip the copy.
    const yrs = {}; for (const r of p.prog) (yrs[r[0]] ||= []).push(r);
    for (const r of p.prog) { if ((r[3] === "FA" || r[3] === "ABR") && yrs[r[0]].length > 1) continue; const o = (by[r[0]] ||= { y: r[0], app: 0, g: 0, a: 0, clubs: [] }); o.app += r[4] || 0; o.g += r[5] || 0; o.a += r[6] || 0; if (r[3]) o.clubs.push(r[3]); }
    for (const o of Object.values(by)) { const e = { id: p.id, n: p.name, pos: p.pos, nat: p.nat, y: o.y, club: o.clubs.join(", "), g: o.g, a: o.a, app: o.app }; for (const k of ["g", "a", "app"]) wrecList(W.sea[k], { ...e }, k); } }
  for (const h of G.hof || []) { const e = { n: h.name, pos: h.pos, nat: h.nat, y: h.y, club: (h.clubs || []).join(", "), g: h.goals || 0, app: h.apps || 0, a: h.ast || 0 }; for (const k of ["g", "app", "a"]) wrecList(W.car[k], { ...e }, k); }
  return W;
}
// A finished season (all competitions), before the season's numbers are cleared.
function wrecSeason(p) { const cs = p.ls && p.ls.y === G.year ? p.ls.cs || 0 : 0; if (cs) p.cst = (p.cst || 0) + cs;  // career clean sheets (league), kept from 1.2.159
  if (!p.s || !p.s.app) return; const W = wrec(); W.sea.app ||= []; W.sea.cs ||= [];
  const e = { id: p.id, n: p.name, pos: p.pos, nat: p.nat, y: G.year, club: p.club >= 0 && CL(p.club) ? CL(p.club).short : p.club === -2 ? "ABR" : "FA", g: p.s.g || 0, a: p.s.a || 0, app: p.s.app || 0, cs };
  for (const k of ["g", "a", "app", "cs"]) wrecList(W.sea[k], { ...e }, k); }
const careerAst = p => sum(Object.values(p.cs || {}), v => v[2] || 0);
// A career that's over.
function wrecRetire(p) { const W = wrec(); W.car.cs ||= []; W.car.gpg ||= []; const sx = p.sIn === G.year ? 0 : 1;  // (1.2.631) his last season was being counted twice
  const e = { id: p.id, n: p.name, pos: p.pos, nat: p.nat, y: G.year, club: [...new Set((p.hist || []).map(h => h[1]))].slice(-3).join(", "), g: (p.tot[1] || 0) + ((p.s && p.s.g) || 0) * sx, app: (p.tot[0] || 0) + ((p.s && p.s.app) || 0) * sx, a: careerAst(p), cs: (p.cst || 0) + (p.ls && p.ls.y === G.year ? p.ls.cs || 0 : 0) };  // this season counts too (it isn't folded in until the summer) e.gpg = e.app >= 100 ? Math.round(e.g / e.app * 100) / 100 : 0;
  if (W.car.g.concat(W.car.app, W.car.a).some(x => x.n === e.n && x.y === e.y)) return; for (const k of ["g", "app", "a", "cs", "gpg"]) wrecList(W.car[k], { ...e }, k); }
// The career boards: the retired, plus everyone still playing (this season included).
function wrecCareer(k) { const W = wrec(), live = Object.values(G.players).filter(p => p && p.tot).map(p => { const e = { id: p.id, n: p.name, pos: p.pos, nat: p.nat, now: true, club: p.club >= 0 && CL(p.club) ? CL(p.club).short : "", g: (p.tot[1] || 0) + (p.s.g || 0), app: (p.tot[0] || 0) + (p.s.app || 0), a: careerAst(p), cs: (p.cst || 0) + (p.ls && p.ls.y === G.year ? p.ls.cs || 0 : 0) };
    e.gpg = e.app >= 100 ? Math.round(e.g / e.app * 100) / 100 : 0; return e; });
  const out = []; for (const e of [...(W.car[k] || []), ...live]) wrecList(out, e, k); return out; }

/* (1.2.160) A slim card for a retired player who's on a record list (or in the Hall of Fame): his career numbers, his
   clubs, his transfers, his seasons and his honours. Cards no record list points to any more are let go. */
function wrecArchive(p) {
  const W = wrec(), lists = [...Object.values(W.sea), ...Object.values(W.car)], onList = lists.some(L => L.some(e => e.id === p.id));
  const hof = typeof hofWorthy === "function" && hofWorthy(p.peak, p.tot[0], p.acc, p.tot[1], careerAst(p)); if (!onList && !hof) return;
  const nm = id => id >= 0 && G.clubs[id] ? G.clubs[id].name : id === -2 ? "abroad" : "free agent";
  const A = (G.arch ||= {});
  A[p.id] = { id: p.id, n: p.name, pos: p.pos, nat: p.nat, age: p.age, y: G.year, peak: p.peak, app: (p.tot[0] || 0) + ((p.s && p.s.app) || 0), g: (p.tot[1] || 0) + ((p.s && p.s.g) || 0), a: careerAst(p), cs: (p.cst || 0) + (p.ls && p.ls.y === G.year ? p.ls.cs || 0 : 0), hof,
    clubs: Object.entries(p.cs || {}).filter(([, v]) => v && v[0]).sort((a, b) => b[1][0] - a[1][0]).map(([id, v]) => [nm(+id), v[0], v[1], v[2] || 0]),
    tx: (p.tx || []).map(t => [t[0], t[1], nm(t[2]), nm(t[3]), t[4] || 0]),
    prog: (p.prog || []).map(r => [r[0], r[3], r[4], r[5], r[6]]),
    acc: (p.acc || []).map(a => [a[0], a[2], a[1]]) };  // (1.2.601) and the kind, so the card can group them
  // Let go of cards no list points to (the Hall of Fame's stay).
  const ids = new Set(lists.flatMap(L => L.map(e => e.id)));
  for (const k of Object.keys(A)) if (!ids.has(+k) && !A[k].hof) delete A[k];
}
