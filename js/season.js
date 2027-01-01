/* The calendar: an eight-week summer (transfer window, hiring, building), a 46-week season with a January window,
   play-offs, then the summer turnover: promotion and relegation, ageing, retirements, contracts and youth intakes. */
"use strict";

const SUMMER_WEEKS = 8, SEASON_WEEKS = 46, JAN = [20, 21, 22, 23];
const REST20 = new Set([4, 9, 14, 19, 26, 31, 36, 41]);  // 20-club leagues play 38 rounds in 46 weeks
const windowOpen = () => G.phase === "summer" || (G.phase === "season" && JAN.includes(G.week));

/* ---------- fixtures and tables ---------- */
function roundRobin(ids) {
  const a = ids.slice(); if (a.length % 2) a.push(null);
  const n = a.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const rd = []; for (let i = 0; i < n / 2; i++) { const x = a[i], y = a[n - 1 - i]; if (x != null && y != null) rd.push(r % 2 ? [y, x] : [x, y]); }
    rounds.push(rd); a.splice(1, 0, a.pop());
  }
  return rounds.concat(rounds.map(rd => rd.map(([x, y]) => [y, x])));
}
function startSeason() {
  for (const p of Object.values(G.players)) { if (p.r0 == null) p.r0 = r20(p.ovr); if (p.p0 == null) p.p0 = r20(Math.max(p.pot, p.ovr)); }  // a first season's arrows start here (1.2.302: potential too)
  for (const k of LG_KEYS) {
    const L = G.leagues[k]; L.rounds = roundRobin(shuffle(L.clubs.slice())); L.next = 0; L.tab = {};
    for (const id of L.clubs) L.tab[id] = { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] };
  }
  G.myRes = []; G.po = null;
  for (const c of G.clubs) if (!c.gone && c.ded && G.leagues[c.lg].tab[c.id]) G.leagues[c.lg].tab[c.id].pts -= c.ded;  // administration
  for (const k of LG_KEYS) G.leagues[k].pend = [];
  for (const id of G.foreign || []) CL(id).gp = 0;
  startCups(); startContinental();
  if (G.club != null) { const c = my(), cr = clubSeasonForm(c);
    if (cr && cr.y === G.year) news(`Something isn't right at the club going into the season: ${cr.why}. Results may suffer${cr.left ? " for a while" : ""}.`, true);
    else if (cr) news(`The problems from last season haven't gone away: ${cr.why}.`, true);
    else if (c.surge === G.year) news("Pre-season has gone brilliantly: there's a buzz about the squad.", true);
    // (1.2.403) ...and what you can do about it. (A crisis in its final year is held as sfWhy, so it's offered too.)
    { const why = (cr && cr.why) || c.sfWhy; if (why && (c.sf || 0) <= -3) crisisCard(c, { why }); } }
  if (typeof aiListings === "function" && G.club != null) aiListings();
  // Last season's minutes targets: how they went (the manager's report), then they're cleared.
  if (G.club != null) { const T = Object.values(G.players).filter(p => p.minT && p.club === G.club);
    if (T.length) news(`Minutes targets last season: ${T.map(p => `${p.name} ${((p.s && p.s.min) || 0).toLocaleString("en-GB")} of ${p.minT.toLocaleString("en-GB")}${((p.s && p.s.min) || 0) >= p.minT ? " ✓" : ""}`).join(", ")}. Set new ones on their player cards.`, true);
    for (const p of Object.values(G.players)) delete p.minT; }
  for (const p of Object.values(G.players)) p.s = { app: 0, g: 0, a: 0, min: 0 };
  const c = my(); if (c) { c.att = []; c.hgs = null; c.morale = 55; }
}
function tally(L, r) {
  const H = L.tab[r.h], A = L.tab[r.a]; H.p++; A.p++; H.gf += r.hg; H.ga += r.ag; A.gf += r.ag; A.ga += r.hg;
  if (r.hg > r.ag) { H.w++; A.l++; H.pts += 3; H.form.push("W"); A.form.push("L"); }
  else if (r.hg < r.ag) { A.w++; H.l++; A.pts += 3; H.form.push("L"); A.form.push("W"); }
  else { H.d++; A.d++; H.pts++; A.pts++; H.form.push("D"); A.form.push("D"); }
  if (H.form.length > 5) H.form.shift(); if (A.form.length > 5) A.form.shift();
}
const table = k => Object.values(G.leagues[k].tab).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || CL(b.id).rep - CL(a.id).rep);
const posOf = (k, id) => table(k).findIndex(r => r.id === id) + 1;
function nextFixture() {
  const c = my(); if (!c) return null; const L = G.leagues[c.lg];
  if (G.phase !== "season" || !L.rounds) return null;
  for (let w = G.week, n = L.next; w < SEASON_WEEKS && n < L.rounds.length; w++) {
    if (L.clubs.length === 20 && REST20.has(w)) continue;
    const f = L.rounds[n].find(([h, a]) => h === c.id || a === c.id); if (f) return { h: f[0], a: f[1], w }; n++;
  }
  return null;
}

/* ---------- a week ---------- */
/* (1.2.237) Academy only: down to one goalkeeper (first team and academy together), the club holds an emergency trial
   day for keepers: two local lads join the academy. */
const gkCount = c => c.squad.map(P).filter(p => p && p.pos === "GK" && !(p.loan && p.loan.from === c.id) && !p.inj).length;  // (1.2.380) an injured keeper doesn't count
function gkTrial(c, why) {
  const sp = intakeSpec(c), got = [];
  for (let i = 0; i < 2; i++) { const age = ri(15, 16), pot = Math.round(oldToNew(drawPotential(sp.mean, sp.exc, gemMult(c)))), ovr = clamp(Math.round(pot * rf(.48, .6) + (age - 15) * 2 + normal() * 3), 12, pot);
    const p = makePlayer({ pos: "GK", ovr, age, nat: "ENG", club: -3, pot, acad: true, lean: LEAN[sp.phil], wage: 500 }); p.yrs = 3; joinAcademy(p, c); acadLocal(p, c); growthType(p); got.push(p); }
  acadCards(got.map(p => ({ p, how: `from ${why ? "an emergency" : "a"} goalkeeper trial`, note: why || "" })));
  news(`${why ? "An emergency" : "A"} goalkeeper trial day: ${got.map(p => p.name).join(" and ")} join the academy.`, true);
}
function gkTrialWeek(c) {
  if (!G.acadOnly || !c || !c.fac.acad.lvl || gkCount(c) > 1) return;
  gkTrial(c, `You were down to ${gkCount(c) ? "one fit goalkeeper" : "no fit goalkeepers"}, so the club held an emergency trial day.`);
}
/* (1.2.632) Between clubs the world carries on: the weeks run as usual (every league, cup and transfer window), only
   nothing of your own club's runs. Owners and supporters' groups keep coming to you now and then. */
function idleWeek() {
  MSG_MARK = G.nextMsg;
  weatherWeek(); for (const p of Object.values(G.players)) { if (p.inj) p.inj--; if (p.unsettled > 0) p.unsettled--; if (p.unfit > 0) p.unfit--; if (p.low > 0) p.low--; }
  if (G.phase === "summer") summerWeek(); else if (G.phase === "season") seasonWeek(); else if (G.phase === "playoffs") playoffWeek();
  try { storiesWeek(); } catch (e) { console.error("stories", e); }
  try { aiBuildWeek(); } catch (e) { console.error("ai build", e); }
  try { apprWeek(); } catch (e) { console.error("approaches", e); }
  settleInbox();
}
function advance() {
  if (G.ended) return; if (G.club == null) return idleWeek();
  const c = my();
  MSG_MARK = G.nextMsg;
  weatherWeek(); rtWeek(); try { seatWarnWeek(c); } catch (e) { console.error("seats", e); }
  for (const p of Object.values(G.players)) { if (p.inj) p.inj--; if (p.unsettled > 0) p.unsettled--; if (p.unfit > 0) p.unfit--; if (p.low > 0) p.low--; }
  // (1.2.136) Academy-only games: how fit the squad has been this season (the head of medical's targets).
  if (G.acadOnly && G.club != null && G.phase === "season") { const L = G.medLog && G.medLog.y === G.year ? G.medLog : (G.medLog = { y: G.year, fit: 0, tot: 0, sharp: 0 });
    const sq = my().squad.map(P).filter(p => p && !p.acad); L.tot += sq.length; L.fit += sq.filter(p => !p.inj).length; L.sharp += sum(sq, p => p.fit ?? 100); }
  try { gkTrialWeek(c); } catch (e) { console.error("gk trial", e); }
  syncReg(c);
  if (G.phase === "summer") summerWeek();
  else if (G.phase === "season") seasonWeek();
  else if (G.phase === "playoffs") playoffWeek();
  try { matchRecapWeek(); } catch (e) { console.error("recap", e); }
  try { if (G.club != null) crisisRunWeek(); } catch (e) { console.error("crisis run", e); }
  try { if (G.club != null) favWatchWeek(); } catch (e) { console.error("fav watch", e); }
  try { storiesWeek(); } catch (e) { console.error("stories", e); }  // (1.2.439)
  try { if (G.club != null) rallyWeek(); } catch (e) { console.error("rally", e); }
  try { if (G.club != null) runinWeek(); } catch (e) { console.error("run-in", e); }  // (1.2.548)
  try { if (G.club != null) bigGameWeek(); } catch (e) { console.error("big game", e); }  // (1.2.553)
  try { if (G.club != null) { paradeWeek(); watchPartyWeek(); cupWatchWeek(); } } catch (e) { console.error("parade/watch", e); }
  buzzWeek(c); buildWeek(c); try { landWatch(c); } catch (e) { console.error("land", e); } aiBuildWeek(); pitchWeek(c, c._home); c._home = false; fansWeek(c); weeklyAccounts(c);
  for (const o of c.offers) o.exp--;
  c.offers = c.offers.filter(o => o.exp > 0);
  if (G.phase !== "playoffs" || G.week === 0) refreshOffers(c);
  if (G.saleOffers) { for (const o of G.saleOffers) o.exp--; G.saleOffers = G.saleOffers.filter(o => o.exp > 0); if (!G.saleOffers.length) G.saleOffers = null; }
  mediaWeek(); trustWeek(c); poachWeek(); staffTrustWeek(); recoverWeek(); forcedWeek(); if (!windowOpen() && loansOpen()) loanOffersWeek(c); requestsCheck(); bidForMyClub();
  try { grudgeWeek(c); exTalkWeek(c); } catch (e) { console.error("grudge", e); }
  youthTieAsk(c); euroYouthAsk(c); coverAsk(c); turn18Ask(); achWeek(c); ventWeek(c); settleInbox();
  if (c.cash < -Math.max(250000, TV[c.tier]) && !G.warnedDebt) { G.warnedDebt = true; news(`The club is ${money(-c.cash)} overdrawn and paying 10% interest. Put money in from Finances or cut costs.`, true); }
  if (c.cash >= 0) G.warnedDebt = false;
}
/* Before a domestic cup tie against a club from a lower division, the manager asks whether to rotate in the youngsters
   (your five highest-potential players 21 or under who aren't regulars, academy lads included). Not asked when your
   standing instruction already covers the game. */
function youthTieAsk(c) {
  for (const { k, K, t } of (typeof myCupTie === "function" ? myCupTie() : [])) {
    const D = CUP_DEF[k], wk = D.weeks[K.round], opp = CL(t.h === c.id ? t.a : t.h), gap = opp.tier - c.tier, key = `${k}.${K.round}.${G.year}`;
    if (wk !== G.week || gap < 1 || (G.ytAsked || []).includes(key)) continue;
    const lesser = k !== "NC" || !/quarter|semi|final/i.test(K.name || ""); if (G.youthCups && lesser) continue;
    (G.ytAsked ||= []).push(key); if (G.ytAsked.length > 20) G.ytAsked.shift();
    const m = mgr(), them = teamAvg20(opp), us = teamAvg20(c);
    addChoice("ytie", `${D.name} ${(K.name || "").toLowerCase()}: ${opp.name}, ${gap} division${gap > 1 ? "s" : ""} below us`, `${t.h === c.id ? "At home" : "Away"} this week. ${opp.name} are in the ${TIER_NAME[opp.tier]}: their side is rated about ${them}, ours ${us}. ${m.name ? m.name : "The manager"} asks: should we rotate in the youngsters? ${pr(m, "He")}'d start our five highest-potential players 21 or under who aren't regulars, academy lads included.`,
      ["Yes, give the youngsters a game", "No, play our strongest side"], { opp: opp.id, w: wk, comp: k }, 1);
  }
}
DECIDE.ytie = (m, i) => { G.ytie = i === 0 ? { opp: m.data.opp, w: m.data.w, y: G.year } : null; news(i === 0 ? `The youngsters get their chance against ${CL(m.data.opp).name}.` : `The strongest side for the tie against ${CL(m.data.opp).name}.`); };
/* (1.2.149) Your summer sales target: set an amount, and while the window's open your spare players (not starting, not in
   the top places of your depth chart, not protected or not-for-sale, no academy players) go on the transfer list until the
   listed players' worth covers what's still to raise. Bids for them come in as usual. Once it's met, the rest come off. */
const saleRaised = c => (c.fin && c.fin.sales) || 0;  // the ledger starts afresh each summer
function salesTargetWeek() {
  const c = my(), T = c.saleT; if (!T || T.y !== G.year || !T.amt) return;
  const left = T.amt - saleRaised(c), mine = c.squad.map(P).filter(p => p && p.list && p.listBy === "target");
  if (left <= 0) { if (mine.length) { for (const p of mine) { p.list = false; delete p.askP; } news(`Summer sales target met (${money(saleRaised(c))} of ${money(T.amt)}): ${mine.map(p => p.name).join(", ")} come off the transfer list.`, true); } return; }
  let cover = sum(mine, p => valueOf(p) * .8); if (cover >= left) return;
  const xi = new Set(pickXI(c).map(o => o.p.id)), F = FORMS[clubForm(c)] || [], topD = new Set();
  const K = F.map((s, i) => depthKey(F, i)); for (const r of new Set(K)) { const L = depthSync(c, r); if (L) L.slice(0, K.filter(s => s === r).length).forEach(id => topD.add(id)); }
  const spare = c.squad.map(P).filter(p => p && !p.acad && !p.list && !p.keep && !p.nfs && !p.loan && !xi.has(p.id) && !topD.has(p.id) && canSell(p) && coverOK(c, p)).sort((a, b) => valueOf(b) - valueOf(a));
  const added = []; for (const p of spare) { if (cover >= left) break; p.list = true; p.listBy = "target"; added.push(p); cover += valueOf(p) * .8; }
  if (added.length) news(`To reach your ${money(T.amt)} summer sales target (${money(Math.max(0, left))} to go), ${added.map(p => p.name).join(", ")} ${added.length > 1 ? "are" : "is"} put on the transfer list.`, true);
}
function salesTargetEnd() { const c = my(), T = c.saleT; if (!T || T.y !== G.year) return;
  for (const p of c.squad.map(P).filter(p => p && p.list && p.listBy === "target")) { p.list = false; delete p.askP; }
  addMsg({ type: "info", title: `Summer sales: ${money(saleRaised(c))} of your ${money(T.amt)} target`, body: saleRaised(c) >= T.amt ? "Target met." : "The window has closed short of the target: the players listed for it come off the transfer list." }); }
function summerWeek() {
  if (G.week === 0) summerRelay();
  try { depthWarnWeek(); } catch (e) { console.error("depth warn", e); }
  try { declWeek(); } catch (e) { console.error("decl", e); }
  try { sillyRetireWeek(); } catch (e) { console.error("silly", e); }
  // (1.2.149) Season tickets go on sale as pre-season starts: the money's in at the end of its first week.
  if (G.club != null && G.week === 0 && !(my().st && my().st.y === G.year)) sellSeasonTickets(my());
  if (G.club != null) salesTargetWeek();
  if (G.week === 1) partnerWindow();
  if (G.week === 2 || G.week === 5) { foreignLoans(); domesticLoanAsks(); }
  if (G.club != null) friendlyWeek();
  marketWeek(); eliteCap();
  G.week++;
  try { forumWeek(); } catch (e) { console.error("forum", e); }  /* (1.2.555) */
  if (G.sumOnce === G.year && G.week === 1) { G.sumOnce = 0; try { summerStories(true, 1); } catch (e) { console.error("summer stories", e); } }  // (1.2.220) the one-off: week 2 of pre-season
  if (G.sumRrY === G.year && G.week === 2) { G.sumRrY = 0; try { summerReroll(2); } catch (e) { console.error("summer reroll", e); } }
  if (G.sumDue === G.year && G.week === 1) { G.sumDue = 0; try { summerStories(false, 1); } catch (e) { console.error("summer stories", e); } }
  if (G.club != null) for (const p of my().squad.map(P)) if (promisedSale(p)) { p.list = true; p.nfs = false; p.keep = false; }  // (1.2.296) your promise: he stays listed
  if (G.week >= SUMMER_WEEKS && G.club == null) { G.phase = "season"; G.week = 0; trimVeterans();  // (1.2.632) between clubs
    for (const c of G.clubs) if (!c.gone && !isMine(c)) aiSquadCheck(c, true);
    news(`The ${seasonLabel(G.year)} season begins.`, true); }
  if (G.week >= SUMMER_WEEKS) { promiseUnkept();
    G.phase = "season"; G.week = 0; trimVeterans(); if (!(my().st && my().st.y === G.year)) sellSeasonTickets(my());
    salesTargetEnd();
    if (my().offers.length) { my().offers = []; news("The commercial window closes for the season: offers not taken have lapsed. Sponsors can be signed again next pre-season."); }
    for (const c of G.clubs) if (!c.gone && !isMine(c)) aiSquadCheck(c, true);
    news(`The ${seasonLabel(G.year)} season begins. ${my().name} are in the ${LEAGUES[my().lg].name}.`, true);
    /* (1.2.476) the season preview is waiting in the inbox in week 1, before the first games */
    if (!(G.inbox || []).some(m => m.type === "preview" && m.y === G.year)) try { seasonPreview(); } catch (e) { console.error("preview", e); }
  }
}
/* (1.2.326) A starter 3 or more (out of 20) below someone else in that position's depth chart who's fit, available and
   not starting elsewhere: an inbox note, once a season for each pairing. A first choice being rested (tired) doesn't count. */
function xiWarnWeek() {
  const c = my(); if (!c || G.phase !== "season") return;
  const slots = FORMS[clubForm(c)], xi = pickXI(c), on = new Set(xi.map(o => o.p.id)), out = [];
  const W = G.xiWarn && G.xiWarn.y === G.year ? G.xiWarn : (G.xiWarn = { y: G.year, k: {} });
  for (const o of xi) {
    const role = depthKey(slots, o.i), r = r20(depthRating(o.p, role)), mineL = depthSync(c, role);
    const ids = mineL || c.squad.filter(id => { const q = P(id); return q && depthLine(q, role); });
    const best = ids.map(P).filter(q => q && q !== o.p && !on.has(q.id) && avail(q) && isReg(q, c) && (role === "GK") === (q.pos === "GK") && !(q.loan && q.loan.from === c.id)
      && (!q.acad || acadOK(q, c)) && (q.fit ?? 100) >= restAt(c)).map(q => ({ q, r: r20(depthRating(q, role)) })).sort((a, b) => b.r - a.r)[0];
    if (!best || best.r - r < 3) continue;
    const key = `${role}:${o.p.id}:${best.q.id}`; if (W.k[key]) continue; W.k[key] = 1;
    const why = o.p.force ? "you've told the manager to play him" : minStart(o.p) ? "he's behind on his minutes target" : mineL && mineL.indexOf(o.p.id) >= 0 && mineL.indexOf(o.p.id) < mineL.indexOf(best.q.id) ? `your depth chart lists him above ${best.q.name}` : "";
    out.push(`${roleName(role)}: ${o.p.name} (${r}) starts, but ${best.q.name} (${best.r}) is ${best.r - r} better there${why ? ` (${why})` : ""}.`);
  }
  if (out.length) addMsg({ type: "info", title: out.length === 1 ? "A starter is 3+ worse than an option on the bench" : `${out.length} starters are 3+ worse than options on the bench`,
    body: out.join(" ") + " Change it on the Depth chart." });
}
/* (1.2.515) Someone in an order you've set should move up it: an inbox note when that's new (not again for the same
   move). The order itself is left as you set it. */
function depthWarnWeek() {
  const c = my(); if (!c || !G.depth) return; const W = (G.depthWarn ||= {}), dm = []; let n = 0;
  for (const k in G.dszU || {}) { const [r, pq] = k.split(":"), [a, b] = pq.split(">"); if (G.dszU[k] !== dSig(r, +a, +b)) { delete G.dszU[k]; if (W[r]) W[r] = W[r].filter(x => x !== pq); } }
  for (const k in G.dsz || {}) if (--G.dsz[k] <= 0) { delete G.dsz[k]; const [r, pq] = k.split(":"); if (W[r]) W[r] = W[r].filter(x => x !== pq); }  /* a hidden move comes back if it still applies */
  for (const role in G.depth) { const L = depthSync(c, role); if (!L) continue;
    const M = depthMoves(role, L), seen = new Set(W[role] || []), keys = M.map(m => m.p.id + ">" + m.q.id);
    /* (1.2.519) laid out by position: who should move up, grouped by the player they should go above */
    M.forEach((m, k) => { if (seen.has(keys[k]) || dSnoozed(role, m.p.id, m.q.id)) return; n++; let g = dm.find(x => x.r === role && x.over === m.q.id); if (!g) dm.push(g = { r: role, over: m.q.id, up: [] }); g.up.push(m.p.id); });
    W[role] = keys; }
  if (n) addMsg({ type: "info", title: n === 1 ? "Someone should move up your depth chart" : `${n} players should move up your depth chart`,
    body: "Your order hasn't been changed: tap Make the change, or move them yourself on the depth chart.", dm });
}
/* (1.2.523) Interest you declared last week: his club replies with their terms, and he reacts. If he wants the move he's
   unsettled, and half the time he pushes for it: a transfer request (on their transfer list, cheaper), or for a loan,
   his club agrees to lend him for less. */
function declWeek() {
  const c = my(); if (!c) return; const now = absWeek();
  for (const p of Object.values(G.players)) { const d = p && p.decl; if (!d || d.done || d.wk >= now) continue; d.done = true;
    const b = p.club >= 0 && p.club !== G.club ? CL(p.club) : null; if (!b) { d.reply = "He moved on before anything came of it."; continue; }
    const keen = wantsMove(p, c, b), out = [];
    if (keen) { p.unsettled = Math.max(p.unsettled || 0, 6); p.unsW = `${c.name} want him`;
      if (R() < .5 && !d.loan && !p.req) { p.req = G.year; p.list = true; out.push(`He wants the move: he's unsettled, and he's handed in a transfer request, so ${b.name} have put him on the transfer list.`); }
      else if (d.loan && R() < .5 && lendsTo(p) && !inTheirXI(p)) { const T = playerLoanTerms(p, b); T.no = false; T.min = clamp(Math.round((T.min - .1) * 10) / 10, 0, 1); out.push(`He wants the move: he's unsettled, and he's talked ${b.name} into lending him for less.`); }
      else out.push(`He wants the move: he's unsettled, and he's pushing ${b.name} to let him go.`); }
    else out.push("He's happy where he is for now.");
    if (d.loan) { const pay = loanPay(p); out.push(!lendsTo(p) ? `${b.name} won't lend him to a club at your level.` : inTheirXI(p) ? `${b.name} won't lend him: he's in their starting eleven.` : pay == null ? `${b.name} won't lend him this window.` : `${b.name} would lend him if you pay ${pw(pay)} of his wages${loansOpen() ? "" : ", once a window opens"}.`); }
    else out.push(`${b.name} want about ${money(askingFee(p))} for him${windowOpen() ? "" : ", once the window opens"}.`);
    d.reply = out.join(" ");
    addMsg({ type: "info", pid: p.id, title: `${b.name} reply about ${p.name}`, body: d.reply }); }
}
function seasonWeek() {
  const w = G.week;
  // (1.2.454) Where the squad is tipped to finish, from the season's start (for an unexpected promotion).
  if (G.club != null && (!G.tip || G.tip.y !== G.year)) try { G.tip = { y: G.year, exp: expectedPos(my()) }; } catch (e) { console.error("tip", e); }
  try { xiWarnWeek(); } catch (e) { console.error("xi warn", e); }
  try { depthWarnWeek(); } catch (e) { console.error("depth warn", e); }
  try { declWeek(); } catch (e) { console.error("decl", e); }
  try { sillyRetireWeek(); } catch (e) { console.error("silly", e); }
  if (w === 0 && G.club != null && !(G.inbox || []).some(m => m.type === "preview" && m.y === G.year)) try { seasonPreview(); } catch (e) { console.error("preview", e); }  // (1.2.473) before the first games
  /* (1.2.476) a preview owed (this season's, sent again): it comes with this week's results */
  if (G.prevPend === G.year && G.club != null) { G.prevPend = 0; G.inbox = G.inbox.filter(m => !(m.type === "preview" && m.y === G.year)); try { seasonPreview(); } catch (e) { console.error("preview", e); } }
  for (const k of LG_KEYS) {
    const L = G.leagues[k];
    // Games postponed last week (frost, snow) are played first; some go off again.
    const todo = (L.pend || []).splice(0);
    if (L.next < L.rounds.length && !(L.clubs.length === 20 && REST20.has(w))) { todo.push(...L.rounds[L.next]); L.next++; }
    for (const [h, a] of todo) {
      if (postponed(h) && w < SEASON_WEEKS - 1) { L.pend.push([h, a]); if (h === G.club || a === G.club) news(`${CL(h).name} v ${CL(a).name} is postponed: ${wxAt(CL(h)).l.toLowerCase()} has left the pitch unplayable.`, true); continue; }
      const r = playMatch(h, a); tally(L, r); afterMatch(r, k);
    }
  }
  cupWeek(w); contWeek(w); foreignDomestic(w); ownersCheck(w);
  if (w >= MID_INTAKE_WK) try { midIntake(); } catch (e) { console.error("mid intake", e); }
  if (w === JAN[0]) { partnerWindow(); aiListings(); levelSample(); }
  // (1.2.213) Early in the season (this used to sit in the transfer-window code, which doesn't run then, so it never happened):
  // the Premier clubs' revenue for the squad cost rule, and who's expected to finish where (by strength), for the season's
  // shocks and for players at a club that misses out on Europe.
  if (w === 1) { for (const x of G.clubs) if (!x.gone && !x.abroad && x.tier === 1) plAgree(x);
    // (1.2.335) Expected by the squads they actually have (the best sixteen players, so depth counts), not by the club's
    // usual standard: a club that has sold its stars isn't still expected to finish 3rd.
    const sq = c => { const o = c.squad.map(P).filter(p => p && !p.loan).map(p => p.ovr).sort((a, b) => b - a).slice(0, 16); return o.length ? o.reduce((a, b) => a + b, 0) / o.length : c.lvl || 0; };
    G.expRank = {}; for (const k of LG_KEYS) G.leagues[k].clubs.map(CL).map(c => [c, sq(c)]).sort((a, b) => b[1] - a[1]).forEach(([c], i) => G.expRank[c.id] = i + 1); }
  if (w === JAN[0] || w === JAN[2]) { foreignLoans(); domesticLoanAsks(); }
  chargesWeek();
  // (1.2.151) Mid-season: the forecast stops using your pre-season budget and follows your position. A reminder to look.
  if (G.club != null && G.phase === "season" && G.week === Math.ceil(SEASON_WEEKS / 2)) devReport(my(), true);  // (1.2.462) a mid-season development report
  if (G.club != null && G.phase === "season" && G.week === Math.ceil(SEASON_WEEKS / 2)) { const c = my(), F = seasonForecast(c);
    addMsg({ type: "info", title: "Mid-season: check the season forecast", body: `The forecast now follows where you are (${ord(F.pos)}) instead of your pre-season budget; you can change what it budgets for there. Projected result for the season: ${F.net < 0 ? "−" : "+"}${money(Math.abs(F.net))}.`, go: "fin", goSk: "fin", goSv: "budgets", goL: "Season forecast" }); }
  // In the Regional League's relegation places: a warning (dropping out of the pyramid ends the game).
  if (G.club != null && G.phase === "season" && (my() || {}).tier === 7 && !G.noDrop && [30, 38, 43].includes(G.week)) { const L = LEAGUES[my().lg], ids = table(my().lg).map(r => r.id), pos = ids.indexOf(G.club) + 1;
    if (L.down && pos > ids.length - L.down - 1) news(`Danger: ${ord(pos)} in the ${L.name}. Finish in the bottom ${L.down} and the club drops out of the league system altogether: that's the end of your time as owner.`, true); }
  if (G.club != null && w === JAN[0] - 2) expiringReminder(my());  // (1.2.291)
  if (JAN.includes(w)) marketWeek(); else { if (G.club != null) { offWindowBids(); headOffWindow(my()); } faPickup(.6); faDrain(); }  // free agents sign any time
  awayHelpWeek();
  if (G.findPend) { G.findY = 0; inSeasonFind(G.findPend); if (G.findY === G.year) { delete G.findPend; G.findWk = G.findClock ?? 2 * (SEASON_WEEKS - 6); delete G.findClock; } } else inSeasonFind(); eliteCap();  // (1.2.457) a promised find
  if (w % 3 === 2) devTick(1 / 16);
  G.week++;
  if (G.week === JAN[0]) completeAgreed();  // the January window opens: sales agreed since the summer go through
  if (G.week >= SEASON_WEEKS) startPlayoffs();
}
function afterMatch(r, k) {
  const c = my(); if (!c || (r.h !== c.id && r.a !== c.id)) return;
  const home = r.h === c.id, gf = home ? r.hg : r.ag, ga = home ? r.ag : r.hg, opp = CL(home ? r.a : r.h);
  let crowd = null; if (home) { crowd = homeGameMoney(c, opp, true); c._home = true; } else { awayTrip(c, opp); awayRefundCheck(c, opp, gf, ga); }
  const res = gf > ga ? "W" : gf < ga ? "L" : "D", m = mgr().at.mot, derby = [1, 1.5, 2][derbyLevel(c, opp)];
  c.morale = clamp(c.morale + (res === "W" ? 4 : res === "L" ? -5 + m / 25 : 0) + (55 + vpt("results") - c.morale) * .1, 20, 95);
  moodHit(c, (res === "W" ? 1.6 : res === "L" ? -1.6 : 0) * derby);
  h2hAdd(opp.id, res); G.myRes.push({ rep: r && r.rep, w: G.week, comp: k, derby: derby > 1, home, opp: opp.id, gf, ga, res, crowd, ev: r.ev, fit: r.fit[home ? 0 : 1], plan: r.plan && r.plan[home ? 0 : 1], edge: r.edge == null ? null : r.edge * (home ? 1 : -1) });
  try { rivalMgrAfter(opp, res, gf, ga); } catch (e) { console.error("rival mgr", e); }  // (1.2.439)
  // The grudge match is played: the press come back for your reaction (unless it was a draw).
  const fd = (c.feud || {})[opp.id];
  if (fd && fd.g) { fd.g = false; const own = opp.own ? opp.own.name : "their owner", score = `${gf}–${ga}`;
    if (res === "W") addChoice("pressGrudge", `Press: You beat ${opp.name} ${score}. Anything to say to ${own}?`, "The grudge match is done, and the reporters want a reaction.", ["Let the football do the talking", "Who's the vanity project now?"], { club: opp.id, res }, 0);
    else if (res === "L") addChoice("pressGrudge", `Press: ${opp.name} beat you ${ga}–${gf}. Anything to say to ${own}?`, "They got one over on you, and the reporters want a reaction.", ["Fair play to them", "One game changes nothing"], { club: opp.id, res }, 0);
    else news(`The grudge match with ${opp.name} ends ${score}: honours even.`); }
}

/* ---------- play-offs: one-off semi-finals at the higher seed, a final at a neutral ground ---------- */
function startPlayoffs() {
  for (const k of LG_KEYS) { const L = G.leagues[k]; for (const [h, a] of (L.pend || []).splice(0)) { const r = playMatch(h, a); tally(L, r); afterMatch(r, k); } }
  G.phase = "playoffs"; G.week = 0; G.po = {};
  for (const k of LG_KEYS) { const po = LEAGUES[k].po; if (!po) continue; const t = table(k).slice(po[0] - 1, po[1]).map(r => r.id); G.po[k] = { semis: [[t[0], t[3]], [t[1], t[2]]], final: null, win: null, res: [] }; }
  const mine = Object.entries(G.po).find(([, x]) => x.semis.flat().includes(G.club));
  news(mine ? `${my().name} are in the ${LEAGUES[mine[0]].name} play-offs!` : "The regular season is over. The play-offs are next.", !!mine);
}
// Your play-off: which league, and where you stand in it (semi to play, final to play, out, or won).
function myPlayoff() {
  const e = Object.entries(G.po || {}).find(([, x]) => x.semis.flat().includes(G.club)); if (!e) return null;
  const [k, x] = e, semi = x.semis.find(s => s.includes(G.club));
  if (G.week === 0) return { k, stage: "semi", h: semi[0], a: semi[1] };
  if (x.final && x.final.includes(G.club)) return { k, stage: "final", h: x.final[0], a: x.final[1] };
  return { k, stage: "out", opp: semi[0] === G.club ? semi[1] : semi[0] };
}
function koMatch(h, a, neutral, k) {
  const { w, r } = playKO(h, a, neutral, "PO", neutral ? "Play-off final" : "Play-off semi-final");
  G.po[k].res.push({ h, a, hg: r.hg, ag: r.ag, pens: r.pens, w });
  return w;
}
function playoffWeek() {
  if (G.week === 0) { for (const [k, x] of Object.entries(G.po)) x.final = x.semis.map(([h, a]) => koMatch(h, a, false, k)); G.week = 1; return; }
  for (const [k, x] of Object.entries(G.po)) {
    x.win = koMatch(x.final[0], x.final[1], true, k);
    if (x.win === G.club) { (G.paradeX ||= []).push(`${LEAGUES[k].name} play-off final`); fwAdd("Promoted!", `${my().name} win the ${LEAGUES[k].name} play-off final`); }  // (1.2.414) a celebration card for it too
    if (x.final.includes(G.club)) news(x.win === G.club ? `Play-off winners! ${my().name} win the ${LEAGUES[k].name} play-off final.` : `Heartbreak: ${my().name} lose the ${LEAGUES[k].name} play-off final.`, true);
  }
  endSeason();
}

/* ---------- development ---------- */
function devTick(dt) {
  const games = {};
  for (const k of LG_KEYS) for (const r of Object.values(G.leagues[k].tab || {})) games[r.id] = r.p;
  for (const id of G.foreign || []) games[id] = CL(id).gp || 0;  // foreign clubs' domestic seasons
  for (const p of Object.values(G.players)) if (p.club !== -2) develop(p, dt, p.club >= 0 ? games[p.club] || 0 : 0);
  eliteCap();  // (1.2.281) straight after growth, so no one plays or shows above a full level even for a week
}

/* ---------- accomplishments ----------
   Each player's honours (p.acc: [season, kind, text]): the Golden Boot (most league goals in his division), most league
   assists, the Golden Glove (most league clean sheets, goalkeepers), and the team's titles, promotions and cups for
   those who played their part (10+ games that season for the league, 5+ for a cup). */
// (1.2.269) Academy only: the first Premier Division title and the first Champions Cup make the news with how long they took.
function acadMilestone(name) {
  if (!G.acadOnly || G.club == null || typeof acadChallenge !== "function") return; const c = my(), from = ownFrom(c);
  if (c.trophies.filter(t => t[0] >= from && t[1] === name).length !== 1) return;
  const A = acadChallenge(), n = G.year - from + 1;
  news(`Academy challenge: ${c.name} win the ${name} for the first time, ${n} season${n === 1 ? "" : "s"} in, with only home-grown players.${A.both === G.year ? ` That's the Premier Division and the Champions Cup both done in ${n} seasons.` : ""}`, true);
}
// (1.2.428) Every season's awards, by year and division: { pots, young, tots, boot, assist, glove }.
const awardsOf = (y, k) => (((G.awardsH ||= {})[y] ||= {})[k] ||= {});
/* (1.2.438) Your academy's old boys out in the game: the big things they win elsewhere, their moves up and their
   retirements make your news, and History > Our graduates follows every one of them. */
const oldBoy = p => !!p && G.club != null && p.yAcad === G.club && p.club !== G.club && !p.acad;
const OB_KINDS = { title: 1, cup: 1, euro: 1, boot: 1, pots: 1, ypots: 1, eupots: 1, euypots: 1, euboot: 1 };
const obHon = p => (p.acc || []).filter(a => OB_KINDS[a[1]] && (a[1] !== "cup" || /National Cup|League Cup/.test(a[2]))).length;
const obAt = p => p.club >= 0 && CL(p.club) ? CL(p.club).name : "";
function accAdd(p, kind, text) { if (!p) return; (p.acc ||= []).push([G.year, kind, text]);
  if (oldBoy(p) && OB_KINDS[kind] && (kind !== "cup" || /National Cup|League Cup/.test(text))) news(`🎓 Academy old boy ${p.name}${obAt(p) ? ` (${obAt(p)})` : ""}: ${text}.`, true); }
const accSquad = (c, min) => c.squad.map(P).filter(p => p && !p.acad && !(p.loan && p.loan.from === c.id) && seasonAt(p, c.id)[0] >= min);
function seasonAwards(k) {
  const L = LEAGUES[k], ps = G.leagues[k].clubs.flatMap(id => CL(id).squad.map(P)).filter(p => p && p.ls && p.ls.y === G.year), lbl = seasonLabel(G.year);
  const best = (f, ok = () => true) => { const q = ps.filter(ok), top = Math.max(0, ...q.map(f)); return top > 0 ? q.filter(p => f(p) === top) : []; };
  // (1.2.428) kept for the awards card, every season
  const AW = awardsOf(G.year, k), row = (p, v) => [p.id, v, p.club, p.name];
  AW.boot = best(p => p.ls.g).map(p => row(p, p.ls.g)); AW.assist = best(p => p.ls.a).map(p => row(p, p.ls.a)); AW.glove = best(p => p.ls.cs, p => p.pos === "GK").map(p => row(p, p.ls.cs));
  for (const p of best(p => p.ls.g)) accAdd(p, "boot", `Golden Boot, ${L.name} ${lbl} (${p.ls.g} goals)`);
  for (const p of best(p => p.ls.a)) accAdd(p, "assist", `Most assists, ${L.name} ${lbl} (${p.ls.a})`);
  for (const p of best(p => p.ls.cs, p => p.pos === "GK")) accAdd(p, "glove", `Golden Glove, ${L.name} ${lbl} (${p.ls.cs} clean sheets)`);
  try { ratingAwards(k); } catch (e) { console.error("ratingAwards", e); }
}
/* (1.2.341) Awards by match rating, for each division: Player of the Season (the best average rating), Young Player of
   the Season (21 or under) and a Team of the Season (4-3-3), from players who played at least half the league season
   for a club in it (all competitions count toward the average). Kept for the League page (G.awards) and on the
   players' records; the Premier Division's and your division's are in the news. */
const AVG_RT = p => p.s && p.s.x && p.s.x[12] ? p.s.x[11] / p.s.x[12] : 0;
const TOTS_SLOTS = [["GK", ["GK"]], ["FB", ["FB"]], ["CB", ["CB"]], ["CB", ["CB"]], ["FB", ["FB"]], ["DM", ["DM", "CM"]], ["CM", ["CM", "DM", "AM"]], ["AM", ["AM", "CM"]], ["W", ["W"]], ["ST", ["ST"]], ["W", ["W", "AM"]]];
function ratingAwards(k) {
  const L = LEAGUES[k], lbl = seasonLabel(G.year), need = Math.round((G.leagues[k].clubs.length - 1) * 2 * .5);
  /* (1.2.577) Played enough: half the league season's minutes for the Team of the Season, 60% for Player and Young
     Player of the Season (substitute appearances no longer count as full games). Rated games stand in where minutes weren't kept. */
  const mins = (G.leagues[k].clubs.length - 1) * 2 * 90, played = (p, f) => p.s.min != null ? p.s.min >= mins * f : (p.s.x || [])[12] >= need * f / .5;
  const el = G.leagues[k].clubs.flatMap(id => CL(id).squad.map(P)).filter(p => p && !(p.loan && p.loan.from === p.club) && (p.s.x || [])[12] >= need && played(p, .5)).sort((a, b) => AVG_RT(b) - AVG_RT(a));
  if (!el.length) return;
  const r2 = p => Math.round(AVG_RT(p) * 100) / 100, big = el.filter(p => played(p, .6)), pots = big[0] || el[0], young = big.find(p => p.age <= 21), used = new Set(), tots = [];
  for (const [slot, ok] of TOTS_SLOTS) { const p = el.find(p => !used.has(p.id) && ok.includes(p.pos)); if (p) { used.add(p.id); tots.push([p.id, p.pos, r2(p)]); } }
  accAdd(pots, "pots", `Player of the Season, ${L.name} ${lbl} (average rating ${r2(pots).toFixed(2)})`);
  if (young) accAdd(young, "ypots", `Young Player of the Season, ${L.name} ${lbl} (average rating ${r2(young).toFixed(2)})`);
  for (const [id] of tots) accAdd(P(id), "tots", `Team of the Season, ${L.name} ${lbl}`);
  const A = (G.awards && G.awards.y === G.year ? G.awards : (G.awards = { y: G.year, by: {} }));
  A.by[k] = { pots: [pots.id, r2(pots), pots.club, pots.name], young: young ? [young.id, r2(young), young.club, young.name] : null, tots: tots.map(([id, slot, v]) => [id, slot, v, P(id).club, P(id).name]) };
  Object.assign(awardsOf(G.year, k), A.by[k]);
  const club = p => CL(p.club) ? CL(p.club).name : "";
  if (L.tier === 1 || k === (my() || {}).lg) news(`${L.name} awards ${lbl}: Player of the Season ${pots.name} (${club(pots)}, average ${r2(pots).toFixed(2)})${young ? `; Young Player of the Season ${young.name} (${club(young)})` : ""}.`, pots.club === G.club || (young && young.club === G.club));
  const mine = tots.map(([id]) => P(id)).filter(p => p.club === G.club);
  if (mine.length) news(`In the ${L.name} Team of the Season: ${mine.map(p => p.name).join(", ")}.`, true);
}

/* (1.2.429) The European awards, given after each final: Player and Young Player of the Tournament and a Team of the
   Tournament (by average rating in that competition, at least half as many games as the most anyone played, four at
   least), its top scorer and most assists. */
function contAwards(K) {
  const D = CONT[K.key], lbl = seasonLabel(G.year), teams = new Set(K.teams);
  const ps = Object.values(G.players).filter(p => p && teams.has(p.club) && p.ss && p.ss.y === G.year && p.ss.E[0] > 0); if (!ps.length) return;
  const eg = p => p.ss.E[1], ea = p => p.ss.E[2], en = p => p.eur && p.eur.y === G.year ? p.eur.n : 0, ert = p => en(p) ? p.eur.rt / p.eur.n : 0, r2 = p => Math.round(ert(p) * 100) / 100;
  const best = f => { const top = Math.max(0, ...ps.map(f)); return top > 0 ? ps.filter(p => f(p) === top) : []; }, row = (p, v) => [p.id, v, p.club, p.name];
  const need = Math.max(4, Math.ceil(Math.max(0, ...ps.map(en)) * .5)), el = ps.filter(p => en(p) >= need).sort((a, b) => ert(b) - ert(a));
  const AW = awardsOf(G.year, K.key), boot = best(eg), ast = best(ea);
  AW.boot = boot.map(p => row(p, eg(p))); AW.assist = ast.map(p => row(p, ea(p)));
  for (const p of boot) accAdd(p, "euboot", `Top scorer, ${D.name} ${lbl} (${eg(p)} goals)`);
  for (const p of ast) accAdd(p, "euassist", `Most assists, ${D.name} ${lbl} (${ea(p)})`);
  let pots = null, young = null;
  if (el.length) { pots = el[0]; young = el.find(p => p.age <= 21) || null; const used = new Set(), tots = [];
    for (const [slot, ok] of TOTS_SLOTS) { const p = el.find(p => !used.has(p.id) && ok.includes(p.pos)); if (p) { used.add(p.id); tots.push([p.id, p.pos, r2(p), p.club, p.name]); } }
    AW.pots = row(pots, r2(pots)); AW.young = young ? row(young, r2(young)) : null; AW.tots = tots;
    accAdd(pots, "eupots", `Player of the Tournament, ${D.name} ${lbl} (average rating ${r2(pots).toFixed(2)})`);
    if (young) accAdd(young, "euypots", `Young Player of the Tournament, ${D.name} ${lbl} (average rating ${r2(young).toFixed(2)})`);
    for (const [id] of tots) accAdd(P(id), "eutots", `Team of the Tournament, ${D.name} ${lbl}`); }
  const club = p => CL(p.club) ? CL(p.club).name : "", mineIn = K.teams.includes(G.club), mineWon = [pots, young, ...boot, ...ast].some(p => p && p.club === G.club) || (AW.tots || []).some(t => t[3] === G.club);
  if (K.key === "CC" || mineIn) news(`${D.name} awards ${lbl}: ${pots ? `Player of the Tournament ${pots.name} (${club(pots)}, average ${r2(pots).toFixed(2)}); ` : ""}top scorer ${boot.map(p => `${p.name} (${club(p)})`).join(", ")}, ${boot.length ? eg(boot[0]) : 0} goals.`, mineWon);
}

/* ---------- the end of the season ---------- */
function endSeason() {
  try { if (G.club != null) tradSeason(); } catch (e) { console.error("traditions", e); }  // (1.2.439) before the season's minutes are cleared
  // Each player's shown rating as the season ends: the squad page's arrows show movement since then.
  for (const p of Object.values(G.players)) p.r0 = r20(p.ovr);
  qualify();  // Champions Cup and Continental Shield places for next season, from this table and the National Cup
  try { euroMiss(); } catch (e) { console.error("euroMiss", e); }
  const moves = [], mine = my(), report = { y: G.year };
  for (const k of LG_KEYS) {
    const L = LEAGUES[k], t = table(k), ids = t.map(r => r.id);
    const champ = CL(ids[0]); champ.trophies.push([G.year, L.name]); seasonAwards(k); if (ids[0] === G.club) fwAdd("Champions!", `${champ.name} win the ${L.name}${L.tier > 1 ? ", and they're going up" : ""}`);
    if (isMine(champ) && L.name === TIER_NAME[1]) acadMilestone(TIER_NAME[1]);
    for (const p of accSquad(champ, 10)) accAdd(p, "title", `${L.name} champions ${seasonLabel(G.year)}`);
    if (L.tier === 1) titleRivals(ids);
    ids.forEach((id, i) => { const x = CL(id); if (!isMine(x)) x.push = i < Math.max(2, Math.round(ids.length * .25)); x.lastF = { y: G.year, tier: L.tier, pos: i + 1, n: ids.length }; tlAdd(x, G.year, k, i + 1); });
    if (champ.id === G.club) news(`CHAMPIONS! ${mine.name} win the ${L.name}.`, true);
    if (ABOVE[k]) {
      const up = ids.slice(0, L.auto); if (G.po[k] && G.po[k].win != null) up.push(G.po[k].win);
      // Promoted clubs go up whatever their ground holds. Only one too small for the league's ground rules adds (temporary)
      // seating to reach the minimum; otherwise they grow it later, if ever.
      const final = up;
      for (const id of up) { const c = CL(id), min = Math.round(STADIUM_T[LEAGUES[ABOVE[k]].tier] * .3 / 100) * 100; if (!isMine(c) && c.cap < min) c.cap = Math.min(Math.max(aiSite(c), min), min); }
      for (const id of final) { addHoney(CL(id), "promo"); moves.push([id, ABOVE[k]]); for (const p of accSquad(CL(id), 10)) accAdd(p, "promo", `Promoted from the ${L.name} ${seasonLabel(G.year)}${ids[0] === id ? "" : G.po[k] && G.po[k].win === id ? " (play-offs)" : ""}`); }
    }
    if (L.down && L.tier < 7) for (const id of ids.slice(-L.down)) moves.push([id, null]);
    // The bottom of the Regional League drops out of the pyramid. If that's your club, it's the end: game over.
    if (L.tier === 7) { if (ids.slice(-L.down).includes(G.club) && G.noDrop) news(`${ord(ids.indexOf(G.club) + 1)} in the ${L.name}, but this career has no relegation from the bottom division: ${my().name} stay in the league.`, true);
      if (ids.slice(-L.down).includes(G.club) && !G.noGameOver && !G.noDrop) G.ended = { y: G.year, kind: "out", pos: ids.indexOf(G.club) + 1, lg: k, n: ids.length };
      const drop = ids.filter(id => id !== G.club).slice(-L.down); for (const id of drop) moves.push([id, "OUT"]); }
    if (ids.includes(G.club)) { report.lg = k; report.pos = ids.indexOf(G.club) + 1; report.pts = t[report.pos - 1].pts; report.size = ids.length; report.tier = L.tier; }
  }
  try { if (report.lg) leagueReview(report.lg, moves); } catch (e) { console.error("league review", e); }  // (1.2.491)
  // Merit money and sponsor bonuses
  let wentUp = false, wentDown = false;  // (1.2.632) between clubs: none of your club's season end
  if (mine) { const pos = report.pos, size = report.size, merit = Math.round(PRIZE_TOP[mine.tier] * (1 - (pos - 1) / size) / 1000) * 1000;
  earn("prize", merit);
  { const tm = tvMerit(mine.tier, pos, size); if (tm) { earn("tv", tm); news(`TV merit payment for finishing ${ord(pos)}: ${money(tm)}.`, true); report.tvm = tm; } }
  wentUp = moves.some(([id, to]) => id === G.club && to && to !== "OUT");
  wentDown = moves.some(([id, to]) => id === G.club && to === null);
  if (wentUp && report.pos !== 1 && !(G.po[report.lg] && G.po[report.lg].win === G.club)) fwAdd("Promoted!", `${mine.name} finish ${ord(pos)} and go up`);  /* (1.2.555) */
  if (wentUp) { const b = sum(mine.deals, d => d.bonus); if (b) { earn("spons", b); news(`Sponsors pay ${money(b)} in promotion bonuses.`); } }
  judgeObjectives({ ...report, up: wentUp, po: G.po[report.lg] && G.po[report.lg].semis.flat().includes(G.club) });
  seasonTax(mine);
  if (G.wary) G.wary = G.wary < .03 ? 0 : Math.round(G.wary * .6 * 100) / 100;  // brands' wariness after broken deals fades
  if (G.goodwill) G.goodwill = Math.round(G.goodwill * .7 * 100) / 100;  // and goodwill from honoured deals fades
  dealsSeasonEnd(mine);
  { const f0 = mine.fin, inc = ledgerIncome(f0), net = inc - (ledgerCosts(f0) - f0.build - (f0.pitch || 0) - f0.acad), r = spendRule(mine, net, inc);
    mine.ded = r.pen; if (r.pen) charge(mine, r.pen, "breaking the spending rule"); scrJudgeMine(mine, f0); if (scrLive()) ssrTest(mine); if (r.pen) news(`The league docks you ${r.pen} points for next season: over three seasons you lost ${Math.round(r.ratio * 100)}% of your income, past the 35% the spending rule allows.`, true); }
  // History
  const f = mine.fin;
  if (G.history[0] && G.history[0].y === G.year && G.history[0].club === mine.name) G.history.shift();  // (a retried season's end: written once)
  G.history.unshift({ club: mine.name, obj: (G.objRes || []).map(o => (o.met ? "✓ " : "✗ ") + o.t), cups: [...Object.entries(G.cups || {}).map(([k, K]) => { if (K.win === G.club) return CUP_DEF[k].name + ": winners"; const last = K.log.filter(x => x.h === G.club || x.a === G.club).pop(); return last ? `${CUP_DEF[k].name}: ${last.r.toLowerCase()}` : null; }),
    ...Object.values(G.cont || {}).map(K => { if (!K.teams.includes(G.club)) return null; if (K.win === G.club) return CONT[K.key].name + ": winners"; const r = K.ko.filter(R => R.ties.some(t => t.h === G.club || t.a === G.club)).pop(); return `${CONT[K.key].name}: ${r ? r.n.toLowerCase() : "group stage"}`; })].filter(Boolean), y: G.year, lg: report.lg, tier: report.tier, pos, size, exp: (G.obj && G.obj.y === G.year && G.obj.exp) || (G.tip && G.tip.y === G.year ? G.tip.exp : null), pts: report.pts, up: wentUp, down: wentDown, po: G.po[report.lg] && G.po[report.lg].semis.flat().includes(G.club),
    inc: ledgerIncome(f), cost: ledgerCosts(f), att: Math.round(avg(mine.att || [])), st: stHolders(mine), stp: mine.st && mine.st.y === G.year ? mine.st.price : null, fans: mine.fans, cash: mine.cash, mgr: mgr().name,
    top: seasonPlayers(mine).sort((a, b) => clubS(b, mine.id).g - clubS(a, mine.id).g)[0]?.name || "" });  // (1.2.239) for you only, those who left included achSeason(G.history[0], mine);
  if (ownType().subs) { const subs = Math.round(mine.fans * .4 * ownType().subs / 100) * 100; if (subs > 0) { earn("equity", subs); news(`The trust's members renew their subscriptions: ${money(subs)} for the club.`); } }
  if (G.sTrust && G.sTrust.books) { trustRel(2); news(`The club publishes its accounts for ${seasonLabel(G.year - 1)}: income ${money(ledgerIncome(mine.finLast || mine.fin))}. The supporters' trust welcomes the openness.`); }
  for (const p of mine.squad.map(P)) if (p && p.blocked) p.blocked = Math.max(0, p.blocked - 1);  // a blocked move fades with time
  { const h = G.history[0] || {}; if (h.y === G.year) mindChange(mine, { up: !!h.up, pos: h.pos }); }  // (1.2.300) a change of heart before the summer
  // Promises to players: a title challenge and Europe (top four), or promotion, judged now.
  for (const p of mine.squad.map(P)) if (p && p.ambPromise && p.ambPromise.y === G.year) { const h = G.history[0] || {}, kept = p.ambPromise.tier === 1 ? h.pos <= 4 : h.up;
    if (kept) { p.bond = (p.bond || 0) + 1; p.glad = G.year + 1; news(`${p.name}: you kept your promise, and he's glad he stayed.`); } else if (p.ambPromise.go) { p.sellNext = G.year + 1; p.goPromise = Math.max(p.goPromise || 0, G.year + 1); news(`${p.name}: the club didn't go up, so as agreed he goes on the transfer list this summer.`, true); } else { p.unsettled = Math.max(p.unsettled || 0, 16); p.unsW = "the club didn't win the promotion you promised him"; p.payGrudge = (p.payGrudge || 0) + 1; news(`${p.name} reminds you of your promise: the club didn't deliver, and he's unsettled.`, true); }  // (1.2.303) settled for the next season; (1.2.643) this line had been cut off by that comment since 1.2.445
    delete p.ambPromise; }
  investorsSummer({ up: wentUp, down: wentDown }); fanCultureSummer(mine, wentUp, wentDown); wageClauses(mine, wentUp, wentDown);
  endLoans();
  G.meddle = (G.meddle || 0) * .6;
  mine.fac.stadium.held = 0; mine.fac.stadium.hd = {};
  if (mine.tier <= PSIZE_STD_TIER && (mine.fac.stadium.psize || "std") !== "std") { mine.fac.stadium.psize = "std"; news(`League rules: in the ${TIER_NAME[mine.tier]} the pitch must be the standard size, so it's marked out again at 105 × 68 m.`, true); }  // interference is slowly forgotten
  mine.finLast = mine.fin; mine.fin = newLedger(); mine.spentT = 0;
  summerRelay(mine);  // the pitch is re-laid the moment the season ends, so it's under way as pre-season starts
  completeAgreed(mine);  // the summer window opens: sales agreed during the season go through, before contracts run out
  addMsg({ type: "info", title: "Pre-season: arrange your friendlies", body: "Each of the eight pre-season weeks can have a friendly. Away games earn a fee from the host, home games a gate; with fewer than two, the side starts the season rusty for its first four league games, and three or more gives it a small edge.", go: "league", goL: "Arrange friendlies" }); }  // (1.2.632) end of your club's part
  // Parachute payments move on a season; a club that has had them all stops getting them.
  for (const c of G.clubs) if (c.para && ++c.para.i >= c.para.n) delete c.para;
  try { if (scrLive()) plAccounts(); } catch (e) { console.error("accounts test", e); }  // the Premier Division's accounts test, on the season just played there
  // The season's shocks, in the top two divisions and yours.
  for (const k of LG_KEYS) { const L = LEAGUES[k]; if (L.tier > 2 && k !== (mine || {}).lg) continue; const ids = table(k).map(r => r.id), n = ids.length;
    ids.forEach((id, i) => { const c = CL(id), e = (G.expRank || {})[id]; if (!e) return; const pos = i + 1;
      // (1.2.335) Rarer: champions from 8th or lower, a top-three favourite relegated (or a top-two one in a fight), a
      // bottom-three pick in the top four (top two below the Premier).
      if (pos === 1 && e >= 8) story(`Shock champions: ${c.name}, expected around ${ord(e)}, win the ${L.name}.`, "shock", 3);
      else if (e <= 3 && pos > n - (L.down || 3) || e <= 2 && pos > n - (L.down || 3) - 2) story(`${c.name}, expected to finish around ${ord(e)}, ${pos > n - (L.down || 3) ? "are relegated" : "end up in a relegation fight"} (${ord(pos)}).`, "shock", 3);
      else if (e >= n - 2 && pos <= (L.tier === 1 ? 4 : 2)) story(`${c.name}, tipped to struggle, finish ${ord(pos)} in the ${L.name}.`, "shock", 2); }); }
  // Apply the moves
  G.lgWas = { y: G.year, m: Object.fromEntries(G.clubs.filter(x => x.lg).map(x => [x.id, x.lg])) };  // (1.2.162) the leagues the season was played in, for players' season rows
  // (1.2.294) Once a season: a season's end that crashed and was run again used to apply the moves a second time
  // (relegated clubs dropping two divisions, the gaps filled from the bottom), leaving divisions the wrong size.
  const moveNow = G.movedY !== G.year; G.movedY = G.year;
  if (moveNow) for (const [id, to] of moves) {
    const c = CL(id), from = c.lg;
    if (!from || !LEAGUES[from] || (to !== "OUT" && !LEAGUES[to || leagueFor(LEAGUES[from].tier + 1, c.half)])) continue;  // (a club already moved, or with nowhere to go)
    if (to !== "OUT") { const ft = LEAGUES[from].tier;
      if (to) delete c.para;  // promoted: the parachute stops
      else if (PARA[ft]) { const up = G.year - (c.tierSince ?? -99) + 1, n = ft === 1 && up < 2 ? 2 : PARA[ft].length, np = { from: ft, i: 0, n };
        if (!c.para || TV[ft] * PARA[ft][0] > paraOf(c)) c.para = np; }
      c.tierSince = G.year + 1; }
    G.leagues[from].clubs = G.leagues[from].clubs.filter(x => x !== id);
    if (to === "OUT") { c.gone = true; for (const pid of c.squad.slice()) toFreeAgent(P(pid)); c.squad = []; continue; }
    const dest = to || leagueFor(LEAGUES[from].tier + 1, c.half);
    c.lg = dest; c.tier = LEAGUES[dest].tier; G.leagues[dest].clubs.push(id);
    if (isMine(c) && !to && c.para && c.para.i === 0 && c.para.from === LEAGUES[from].tier) news(`Parachute payments: as a relegated club you'll receive ${paraPlan(c).map(money).join(", then ")} over the next ${paraPlan(c).length} seasons, unless you go straight back up.`, true);
    if (isMine(c)) {
      if (to) { moodHit(c, 18); news(`PROMOTED! ${c.name} will play in the ${LEAGUES[dest].name} next season.`, true);
        const g = gradingCost(c, LEAGUES[dest].tier); if (g) { spend("grading", g); news(`The ${LEAGUES[dest].name} requires ground-grading works before the season: ${money(g)}${c.fac.stadium.own ? "" : " (your share of the work at your landlord's ground)"}.`, true); } }
      else { moodHit(c, -15); news(`Relegated. ${c.name} drop into the ${LEAGUES[dest].name}.`, true); }
    }
  }
  for (const [id, to] of moves) { const c = CL(id); if (c.lastF && to !== "OUT") c.lastF[to ? "up" : "down"] = true; }
  try { if (mine) seasonFans(mine); } catch (e) { console.error("supporters", e); }  // (1.2.42) your support moves with the season, like everyone's
  try { relegationExodus(moves.filter(([, to]) => to === null).map(([id]) => id)); } catch (e) { console.error("relegation sales", e); }
  // Full-time or part-time: a club promoted out of National North/South goes full-time, one relegated into it part-time.
  for (const [id, to] of moves) { if (to === "OUT") continue; const c = CL(id); if (!c || c.gone) continue; const was = to ? c.tier + 1 : c.tier - 1;
    if ((was >= 6) !== (c.tier >= 6)) try { contractSwitch(c, c.tier < 6); } catch (e) { console.error("contract switch", e); } }
  balanceHalves("L6N", "L6S"); balanceHalves("L7N", "L7S");
  for (const k of ["L7N", "L7S"]) while (G.leagues[k].clubs.length < LEAGUES[k].size) { const c = newClub(k, LEAGUES[k].size - 1); c.half = LEAGUES[k].half; squadFromFA(c); G.leagues[k].clubs.push(c.id); c.founded = G.year; try { clubBackstory(c, G.year); } catch (e) { console.error("backstory", e); } }
  // Standing: reputation drifts toward the club's division, plus a little for finishing high.
  for (const k of LG_KEYS) { const ids = G.leagues[k].clubs, n = ids.length; ids.forEach(id => { const c = CL(id); const prev = table2(k, id, n); c.rep = clamp(Math.round(c.rep + (TIER_REP[c.tier] + prev - c.rep) * .3), 1, 99); }); }
  if (mine) (G.repLog ||= []).push([G.year, my().rep]);  // the prestige tracker's season-by-season line
  try { const mv = moves.find(([id, to]) => id === G.club && to !== "OUT"); if (mv) tierPricesAsk(!!mv[1]); } catch (e) { console.error("tier prices", e); }  /* (1.2.537) once the new standing is set */
  linkCheck();
  ownersSummer();
  diversitySummer();
  /* (1.2.362) An error in any of the summer's steps used to stop the season's end halfway, the half-done state was
     saved, and pressing Continue ran it all again: two youth intakes, everyone two years older, titles awarded twice.
     Now each step that can fail is caught on its own, and the turnover runs at most once a year. */
  if (G.turnY !== G.year) { G.turnY = G.year; yearTurnover(); }
  for (const [k, f] of [["academy dropouts", () => mine && acadDropouts(mine)], ["feeders", feedersSummer], ["staff", staffSummer]]) try { f(); } catch (e) { console.error(k, e); }
  if (G.sTrust && G.sTrust.freeze === G.year) { G.sTrust.freeze = 0; delete G.sTrust.fp; }
  G.cupsLast = G.cups; G.contLast = G.cont; G.friendlies = []; G.fAsked = []; G.fOpts = null; if (mine) mine.prep = 0; try { if (mine) oldClubFriendlies(); } catch (e) { console.error("old friendlies", e); }
  G.poLast = G.po; G.year++; G.phase = "summer"; G.week = 0; G.po = null;
  if (mine) for (const p of mine.squad.map(P)) if (p && p.sellNext === G.year) { p.list = true; p.nfs = false; p.keep = false; news(`${p.name} goes on the transfer list, as you promised him.`, true); }  // (1.2.290)
  startSeason();
  completeIncoming();  // agreed deals and pre-contracts go through as the summer window opens, before pre-season week 1
  if (mine) refreshOffers(mine);
  if (mine) seasonReview(report, wentUp, wentDown);
  // (1.2.242) The summer stories: there as pre-season week 1 opens (signings that have just arrived included).
  try { summerStories(false, 0); } catch (e) { console.error("summer stories", e); }
}
const capacity2 = c => isMine(c) ? capacity(c) : c.cap;
function table2(k, id) { const t = G.leagues[k].tab && G.leagues[k].tab[id]; if (!t) return 0; const rows = Object.values(G.leagues[k].tab); const pos = rows.filter(r => r.pts > t.pts).length; return Math.round(4 - pos * 8 / rows.length); }
function fixLeagueSizes() {
  const S = k => G.leagues[k].clubs, keysAt = t => LG_KEYS.filter(k => LEAGUES[k].tier === t), cnt = ks => ks.reduce((s, k) => s + S(k).length, 0);
  const mv = (id, to) => { const c = CL(id); G.leagues[c.lg].clubs = S(c.lg).filter(x => x !== id); const was = c.tier; c.lg = to; c.tier = LEAGUES[to].tier; if (LEAGUES[to].half) c.half = LEAGUES[to].half; S(to).push(id); c.tierSince = G.year;
    if ((was >= 6) !== (c.tier >= 6)) try { contractSwitch(c, c.tier < 6); } catch (e) { console.error("contract switch", e); } };
  let n = 0;
  for (let t = 1; t <= 6; t++) {
    const ks = keysAt(t), want = ks.reduce((s, k) => s + LEAGUES[k].size, 0), below = keysAt(t + 1);
    while (cnt(ks) > want) { const k = ks.slice().sort((a, b) => S(b).length - S(a).length)[0], c = pick(S(k).map(CL).filter(x => !isMine(x))); if (!c) break;
      mv(c.id, leagueFor(t + 1, c.half || pick(["N", "S"]))); n++; }
    while (cnt(ks) < want) { const c = pick(below.flatMap(k => S(k).map(CL)).filter(x => !isMine(x))); if (!c) break;
      mv(c.id, ks.slice().sort((a, b) => S(a).length - S(b).length)[0]); n++; }
    if (t === 6) balanceHalves("L6N", "L6S");
  }
  balanceHalves("L7N", "L7S");
  for (const k of keysAt(7)) {
    while (S(k).length > LEAGUES[k].size) { const c = pick(S(k).map(CL).filter(x => !isMine(x))); if (!c) break; G.leagues[k].clubs = S(k).filter(x => x !== c.id); c.gone = true; for (const pid of c.squad.slice()) toFreeAgent(P(pid)); c.squad = []; n++; }
    while (S(k).length < LEAGUES[k].size) { const c = newClub(k, LEAGUES[k].size - 1); c.half = LEAGUES[k].half; squadFromFA(c); S(k).push(c.id); c.founded = G.year; try { clubBackstory(c, G.year); } catch (e) { console.error("backstory", e); } n++; }
  }
  if (!n) return 0;
  // The fixtures drawn again (nothing has been played yet).
  for (const k of LG_KEYS) { const L = G.leagues[k]; L.rounds = roundRobin(shuffle(L.clubs.slice())); L.next = 0; L.tab = {};
    for (const id of L.clubs) { L.tab[id] = { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }; const c = CL(id); if (c.ded) L.tab[id].pts -= c.ded; } }
  return n;
}
function balanceHalves(n, s) {
  const N = G.leagues[n], S = G.leagues[s], size = LEAGUES[n].size;
  while (N.clubs.length > size) { const id = N.clubs.filter(x => x !== G.club).sort((a, b) => CL(a).region.localeCompare(CL(b).region))[0]; N.clubs = N.clubs.filter(x => x !== id); S.clubs.push(id); const c = CL(id); c.lg = s; c.half = "S"; }
  while (S.clubs.length > size) { const id = S.clubs.filter(x => x !== G.club)[0]; S.clubs = S.clubs.filter(x => x !== id); N.clubs.push(id); const c = CL(id); c.lg = n; c.half = "N"; }
}
function seasonReview(r, up, down) {
  try { docuAirs(r.y, r, up, down); } catch (e) { console.error("documentary", e); }
  const c = my(), h = G.history[0];
  addMsg({ type: "review", title: `${seasonLabel(r.y)} in review`, body: `${ord(r.pos)} of ${r.size} in the ${LEAGUES[r.lg].name}, ${r.pts} points${up ? " — promoted" : down ? " — relegated" : ""}. Average crowd ${h.att.toLocaleString("en-GB")}. Income ${money(h.inc)}, costs ${money(h.cost)}.` });
  // Staff react to the season against what the club could expect.
  const exp = Math.round(r.size * .5), diff = exp - r.pos;
  if (staffOf("manager")) trust("manager", clamp(Math.round(diff / 2), -6, 8) + (up ? 8 : 0), null, "How the season went");
}

/* How long your head of recruitment renews for: long deals for young players and the core of the side, shorter as
   they age (one year at a time from 32), a year longer for a player you've protected; never more than he'd sign. */
function autoYears(p, T, core) {
  const base = p.age <= 23 ? 4 : p.age <= 28 ? 3 : p.age <= 30 ? 2 : 1;
  return clamp(base + (core ? 1 : 0) + (p.keep ? 1 : 0) - (R() < .3 ? 1 : 0), 1, (T && T.maxY) || 3);
}
// AI clubs: the same rules, with "core" meaning he's among the club's best 18 seniors.
function aiYears(p, c) {
  const sen = c ? c.squad.map(P).filter(q => q && !q.acad && q.id !== p.id).map(q => q.ovr).sort((a, b) => b - a) : [];
  return autoYears(p, { maxY: p.age >= 32 ? 2 : p.age >= 30 ? 3 : 5 }, p.ovr >= (sen[17] ?? 0));
}
/* Each summer: everyone a year older, retirements, contracts, youth intakes, squads rebuilt. */
function yearTurnover() {
  try { if (G.club != null) sqStatsSave(my()); } catch (e) { console.error("sqH", e); }  // (1.2.607) the squad's season, for the Stats tab's year picker
  loveSeason();
  for (const p of Object.values(G.players)) { p.last = { app: p.s.app, g: p.s.g, a: p.s.a }; if (p.s.x && p.s.x[12]) p.last.rt = Math.round(p.s.x[11] / p.s.x[12] * 100) / 100; if (p.req && !p.list) p.req = 0; }  // a refused request can come again next season  // remembered for next season's market
  const mine = my();
  // Contracts: your head of recruitment renews those he wants (you can flag players to keep); the rest leave.
  // He keeps enough players to field a side: the best 18 seniors are renewed if the wage budget allows.
  if (mine) {  // (1.2.632) your club's contracts and staff: not between clubs
  const seniors = mine.squad.map(P).filter(p => !p.acad).sort((a, b) => b.ovr - a.ovr), core = new Set(seniors.slice(0, 18).map(p => p.id));
  const kept = [], gone = [];
  for (const p of seniors) {
    p.yrs--;
    if (p.yrs > 0) { delete p.noRenew; continue; }  // (1.2.318) "let go" is for a contract ending now
    if (p.noRenew) { delete p.noRenew; logMove("expired", p, { wage: p.wage }); toFreeAgent(p); gone.push(`${p.name} (you let him go)`); continue; }
    // He has his say too: the least he'd re-sign for, or he won't (no place in the system, no football, a bigger club calls).
    // His answer weighs everything he cares about, his loyalty and the fans, as when you offer him a deal yourself.
    const want = p.keep || wantsRenewal(p, core.has(p.id)), T = want ? renewTerms(p) : null, un = T && T.no ? unhappiness(p, mine) : null;
    // She won't pay more than half as much again as his going rate to keep him: above that, he goes.
    const greedy = T && !T.no && T.min > Math.max(p.wage, demandWage(p, mine) * 1.5);
    const ask = want ? (T.no || greedy ? null : T.min) : undefined;
    if (ask === null) { logMove("expired", p, { wage: p.wage }); toFreeAgent(p); const why = greedy ? `wanted ${pw(T.min)}, more than he's worth to us` : `turned down a new deal${un ? `: ${un.why[0]}` : loyaltyOf(p) <= .25 ? ": a mercenary, off to the highest bidder" : ""}`; gone.push(`${p.name} (${why})`); continue; }
    if (ask !== undefined) { const was = p.wage; p.yrs = autoYears(p, T, core.has(p.id)); p.wage = Math.max(p.wage, Math.round(ask / 100) * 100); logPay(p, was, "contract renewal"); kept.push(`${p.name} (${p.yrs} yr, ${pw(p.wage)})`); }
    else { logMove("expired", p, { wage: p.wage }); toFreeAgent(p); gone.push(p.name); }
  }
  if (kept.length || gone.length) addMsg({ type: "contracts", title: `Contracts: ${kept.length} renewed, ${gone.length} released`, body: (kept.length ? `New contracts: ${kept.join(", ")}. ` : "") + (gone.length ? `Leaving: ${gone.join(", ")}.` : "") });
  for (const s of Object.values(mine.staff).filter(Boolean)) { s.yrs--; if (s.yrs <= 0) { const role = s.role; news(`${s.name}'s contract as ${ROLES_STAFF[role].l.toLowerCase()} has ended. Renew it from the Staff page within the summer or ${pr(s, "he")} goes.`, true); s.yrs = 0; s.expiring = true; } }
  }
  // Youth pedigree (1.2.276): every club's, from the top-quality graduates it has produced (see pedigreeSummer).
  if (!mine) pedigreeSummer(); else { const before = youthPedigree(mine); pedigreeSummer(); const after = youthPedigree(mine), w = pedigreeWord(mine);
    if (Math.floor(after) !== Math.floor(before) && (after >= 2 || before >= 2)) news(after > before ? `Your academy's reputation grows: it's now ${w ? w[0].toLowerCase() : "well thought of"}, and better boys will want to join.` : `Your academy's reputation slips${w ? `: ${w[0].toLowerCase()}` : " back"}. Other academies are producing more top players.`); }
  if (mine) devReport(mine);  // (1.2.301) who improved and who went backwards this season, before this season's rows are written
  for (const p of Object.values(G.players)) {
    // Progression: one compact row a season [season, age, rating, club, apps, goals, assists, potential], last ten kept.
    // (when his season is split by club, the loan club's own row carries the loan; this one is his own club's)
    const splitLoan = p.loanedAt && p.loanedAt.y === G.year && p.sc && p.sc.y === G.year && Object.keys(p.sc.by).some(cid => +cid !== p.club && CL(+cid) && CL(+cid).short === p.loanedAt.short);
    const club = p.loanedAt && p.loanedAt.y === G.year && !splitLoan ? `${p.loanedAt.short} (loan)` : p.club >= 0 ? CL(p.club).short : p.club === -2 ? "ABR" : "FA";
    const by = p.sc && p.sc.y === G.year ? Object.entries(p.sc.by).filter(([cid]) => +cid !== p.club) : [];  // moved mid-season: a row for each club
    const lo = p.loanedAt && p.loanedAt.y === G.year ? p.loanedAt.short : null;  // a loan club's row is marked as the loan
    for (const [cid, v] of by) { const sh = CL(+cid) ? CL(+cid).short : "—"; (p.prog ||= []).push([G.year, p.age, p.ovr, sh === lo ? `${sh} (loan)` : sh, v[0], v[1], v[2], p.pot, 0, null, lgKeyWas(CL(+cid))]); }
    const here = by.length && p.club >= 0 ? seasonAt(p, p.club) : [p.s.app, p.s.g, p.s.a];
    const lgClub = p.loanedAt && p.loanedAt.y === G.year && !splitLoan ? G.clubs.find(x => x.short === p.loanedAt.short && (!x.gone || x.abroad)) : p.club >= 0 ? CL(p.club) : null;
    (p.prog ||= []).push([G.year, p.age, p.ovr, club, here[0], here[1], here[2], p.pot, 0, p.wage, lgKeyWas(lgClub)]);  // [10] the league that season (1.2.162)  // [8] spare, [9] his wage that season if (p.prog.length > 10) p.prog.shift();
    wrecSeason(p);  // (1.2.159) all-time season records, before the numbers are cleared
    p.tot[0] += p.s.app; p.tot[1] += p.s.g; p.sIn = G.year;  /* (1.2.631) folded in: a retirement now mustn't count it again */ if (p.s.sub) p.tsub = (p.tsub || 0) + p.s.sub; if (p.s.x) p.cx = Array.from({ length: Math.max(14, p.s.x.length, (p.cx || []).length) }, (_, i) => Math.round(((p.s.x[i] || 0) + ((p.cx || [])[i] || 0)) * 100) / 100); p.age++;  // (1.2.643) cut off by a comment from 1.2.631 to 1.2.642: nobody aged
    if (p.acad && p.age >= 18 && p.club === G.club) (G.turn18 ||= []).push(p.id);  // (1.2.644) 18 or over: one who missed turning 18 is still asked  // your academy players turning 18: you're asked (see turn18Ask)
    // AI wages drift toward what the club pays for the player's rating: about a third of the gap a year, down as he declines, up as he improves.
    if (p.club >= 0 && !isMine(CL(p.club)) && !p.acad && !p.loan && p.stunC !== p.club) { /* a statement signing keeps his huge wage while he stays */ const go = aiWage(p, CL(p.club)); p.wage = Math.round((p.wage + (go - p.wage) * .35) / 100) * 100; }
    if (p.club >= 0 && !isMine(CL(p.club)) && !p.acad) { const stays = p.age < 34 && (renewsAI(p) || freshBuy(p)) && !(p.toMe && p.toMe.pre); p.yrs--; if (p.yrs <= 0) { if (stays) { p.yrs = aiYears(p, CL(p.club)); if (p.renewW) p.wage = p.renewW; delete p.renewW; } else { leaveClub(p); toFreeAgent(p); } } }
    // Veterans nobody signs hang up their boots sooner.
    const ch = p.age >= 39 ? 1 : p.club < 0 && p.age >= 33 ? Math.min(1, .4 + (p.age - 33) * .2) : p.age >= 33 ? (p.age - 32) * .14 * (p.ovr > 75 ? .7 : 1) : 0;
    if (R() < ch) { if (p.club === G.club) news(`${p.name} retires, aged ${p.age}.`); retire(p); }
    // Three summers without a club and he's out of the game for good (no newcomer replaces him: he was never missed).
    else if (p.club === -1 && p.age >= 24 && G.year - (p.faY ?? G.year) >= 3) retire(p, true);  // youngsters keep trying
  }
  // A generational talent this summer? Rare: about once every seven years (five to ten), at one academy somewhere: better academies and clubs with
  // a youth record are likelier, but anyone can be lucky.
  G.genClub = null;
  if (R() < .14) { const cs = G.clubs.filter(x => !x.gone && !x.abroad && (isMine(x) ? x.fac.acad.lvl : x.acadLvl) > 0);
    if (cs.length) G.genClub = wpick(cs, x => ((isMine(x) ? x.fac.acad.lvl : x.acadLvl) + 1) * (1 + Math.max(0, youthPedigree(x)) / 3)).id; }
  // Academy graduates: AI clubs keep the good ones; yours are decided by your youth manager (or you, on the Academy page).
  const pid0 = G.nextPid;
  for (const c of G.clubs) {
    if (c.gone && !c.abroad) continue;  // clubs abroad have academies too
    for (const id of c.squad.slice()) { const p = P(id); if (!p.acad || p.age < 19) continue;
      if (isMine(c)) { if (p.keep || p.ovr >= TIER_LVL[c.tier] - 8 || potEstimate(p)[0] >= TIER_LVL[c.tier] + 4) { p.acad = false; p.yrs = proYrs(p, c); closePoach(p); p.dealY = G.year; const was = p.wage; p.wage = firstProWage(c, Math.max(p.wage, demandWage(p, c))); logPay(p, was, "first professional contract"); news(`Academy graduate ${p.name} (${p.pos}, ${r20(p.ovr)}) signs a professional contract.`, true); } else { leaveClub(p); toFreeAgent(p); news(`${p.name} is released by the academy.`); } }
      /* (1.2.647) who an AI club keeps at 19 depends on its outlook: a youth-minded club keeps more of them, a win-now one only the nearly ready */
      else if ((ph19 => ph19 === "potential" ? p.ovr >= c.lvl - 12 || p.pot >= c.lvl + 3 : ph19 === "proven" ? p.ovr >= c.lvl - 6 || p.pot >= c.lvl + 8 : p.ovr >= c.lvl - 10 || p.pot >= c.lvl + 5)(c.abroad ? "potential" : recPhilOf(c))) { p.acad = false; p.yrs = aiYears(p, c); p.wage = aiWage(p, c); } else { leaveClub(p); toFreeAgent(p); } }
    youthIntake(c);
  }
  try { capIntakes(pid0); } catch (e) { console.error("intakes", e); }
  try { turnoverTail(); } catch (e) { console.error("turnover", e); }
}
// (1.2.362) The rest of the summer turnover (the market's moves), caught as one: an error here can't stop the season's end.
function turnoverTail() {
  // The free-agent pool is kept to a sensible size: the least employable drift out of the game. Only players 24 and
  // over below the National Division's standard are trimmed (the best 600 of them stay); anyone better stays on the
  // market through the summer (faDrain moves them on once the window shuts), and under-24s still have a chance to make it.
  { const weak = G.fa.map(P).filter(p => p && p.age >= 24 && naturalTier(p) >= 6).sort((a, b) => b.ovr - a.ovr); for (const p of weak.slice(600)) retire(p, true); }
  starMoves();
  // Talent moves up: players far better than their club are bought by a club at their level.
  for (const p of Object.values(G.players)) {
    if (p.club < 0 || p.acad || p.age > 30 || p.loan) continue; const c = CL(p.club); if (isMine(c)) continue;
    // A great season gets him noticed sooner: clubs a division up come in for a player only a little better than his club.
    const sf = seasonForm(p), hot = sf >= .5 && p.ovr > c.lvl + 3 && c.tier > 1;
    if ((p.ovr > c.lvl + 7 || hot) && R() < (hot ? .4 + Math.min(.3, (sf - .5) * .4) : .5)) { const buyer = buyerFor(p, c.tier, 1, hot ? 3 : 0); if (buyer) { aiTransfer(p, buyer); p.wage = offerWage(p, buyer); p.yrs = aiYears(p, buyer); } }
  }
  // Good free agents don't stay unemployed: a club at their level takes them on.
  { const fresh = G.fa.map(P).filter(p => faFresh(p) && p.age < 32 && p.ovr >= TIER_LVL[Math.min(6, (my() || {}).tier + 1)]).sort((a, b) => b.ovr - a.ovr);
    if (fresh.length) news(`Out of contract and looking for clubs: ${fresh.length} player${fresh.length > 1 ? "s" : ""} under 32 who could play at your level or near it${fresh.length ? `, among them ${fresh.slice(0, 4).map(p => `${p.name} (${p.pos}, ${p.age}, rated ${r20(p.ovr)})`).join(", ")}` : ""}. Clubs move in after three weeks: see Market → Free agents.`, true); }
  for (const p of G.fa.map(P).filter(p => p && !faFresh(p) && p.ovr >= 55 && p.age <= 33)) { const b = buyerFor(p, 8); if (b) { moveTo(p, b); p.wage = aiWage(p, b); p.yrs = aiYears(p, b); if (!b.abroad && hugeAsk(p, b)) p.wage = Math.max(p.wage, Math.round(hugeWage(p, b) / 100) * 100); } }
  for (const c of G.clubs) if (!c.gone && !isMine(c)) aiSquadCheck(c, false);
  freshFreeAgents();
  foreignSummer(); aiListings(); starMoves();  // (1.2.202) and anyone who has just asked to go gets his chance at once
  wonderWatch();
}
// (1.2.318) Would your staff renew him as things stand (the summer's call, made now: the best 18 seniors count as core)?
function staffRenews(p) { const c = my(), top = c.squad.map(P).filter(q => q && !q.acad).sort((a, b) => b.ovr - a.ovr).slice(0, 18); return wantsRenewal(p, top.includes(p)); }
function wantsRenewal(p, core) {
  const c = my(), s = staffOf("recruit");
  const useful = core || p.ovr >= TIER_LVL[c.tier] - 6 || (p.age <= 22 && potEstimate(p)[1] >= TIER_LVL[c.tier]);
  // (1.2.136) Academy only: the manager renews the players he'd use, within the wage budget (nobody can be signed to replace them).
  if (G.acadOnly) return (useful || pickXI(c).some(o => o.p === p) || (acadNeed(c) && p.age <= 33)) && wageBill(c) + Math.max(0, demandWage(p, c) - p.wage) <= c.budget.wages * 1.1;
  if (!s) return pickXI(c).some(o => o.p === p);
  if (s.phil === "potential" && p.age >= 30) return false;
  return useful && wageBill(c) + Math.max(0, demandWage(p, c) - p.wage) <= c.budget.wages * 1.05;
}
// The club below a player's level that would buy him: one whose standard matches his rating.
/* The least a club will pay a fee for: a player near its division's standard (Premier Division: about a 10; one of the
   weakest sides there, about a 9). Below that it goes for a free agent or its academy instead. */
const feeFloor = c => c.abroad ? 0 : TIER_LVL[c.tier] - ((c.lvl || TIER_LVL[c.tier]) < TIER_LVL[c.tier] - 4 ? 8 : 6);
/* Where a player goes is his choice. Every club that wants him (he'd be one of its better players, he's at least its
   division's standard, it can pay the fee and his wage within the rules) offers him its own wage; he weighs the offers
   on his own priorities (aiAppeal): most pick a club at their level, where they'd play and the standing suits them; a
   money-motivated one may take the biggest wage, further down if need be (within the usual step-down rules). */
const offerWage = (p, x) => Math.min(wageCap(x), !x.abroad && hugeAsk(p, x) ? hugeWage(p, x) : aiWage(p, x));
function playerChooses(p, clubs, feeF = 1, reach = 0) {
  // A club whose top wage is well below what he's worth at his own level isn't in the running.
  clubs = clubs.filter(x => x.abroad || wageCap(x) >= marketWage(p.ovr, naturalTier(p)) * .6);
  // The clubs closest to his level, and any big-spending owner who wants him, make offers.
  const wants = clubs.filter(x => x !== (p.club >= 0 ? CL(p.club) : null) && p.ovr >= (x.lvl || 0) - 2 - reach && p.ovr >= feeFloor(x));  // a hot prospect: clubs a little above him want him too
  const near = wants.slice().sort((a, b) => Math.abs(a.lvl - p.ovr) - Math.abs(b.lvl - p.ovr)).slice(0, 10), rich = wants.filter(x => ownStyle(x).spend >= 3 && !near.includes(x)).slice(0, 4);
  const offers = [...near, ...rich].filter(x => canAfford(x, aiFee(p, x) * feeF) && fitsRules(x, offerWage(p, x), aiFee(p, x) * feeF, 3) && (x.abroad || x.tier > 4 || reckless(x) || ruleRoom(x)))
    .map(x => [x, aiAppeal(p, x, offerWage(p, x)) + normal() * .03]).filter(([, a]) => a > -1);
  return offers.length ? offers.sort((a, b) => b[1] - a[1])[0][0] : null;
}
/* (1.2.202) Stars on the market go first. Before anything else in the summer, every AI player rated 13 or better who has
   asked to leave or been listed (best first) is looked at by the clubs he'd walk into: the Premier and First Divisions
   and clubs abroad at his level. A club can stretch past its budget with the owner's help. He picks the one he likes
   best; if none can afford him or he wants none of them, he stays (and asks again). */
function starMoves() {
  // (1.2.213) Also a player of any rating who has outgrown his club: offered to the English clubs above it that he'd improve.
  const outg = p => p.req && p.outg === p.req && r20(p.ovr) < 13;
  const stars = Object.values(G.players).filter(p => p.club >= 0 && !p.acad && !p.loan && p.age <= 31 && CL(p.club) && !isMine(CL(p.club)) && ((p.req || p.list) && r20(p.ovr) >= 13 || outg(p))).sort((a, b) => b.ovr - a.ovr);
  for (const p of stars) {
    // An earlier move this pass may have released or moved him.
    const from = p.club >= 0 ? CL(p.club) : null, fee = c => aiFee(p, c); if (!from || isMine(from) || p.loan) continue;
    const cands = outg(p) ? G.clubs.filter(c => !c.gone && !c.abroad && !isMine(c) && !c.emb && c.tier < from.tier && upgradeFor(c, p) && R() > [0, .7, .9][derbyLevel(from, c)])
      : G.clubs.filter(c => c !== from && !isMine(c) && !c.emb && (c.abroad ? c.lvl >= p.ovr - 12 : !c.gone && (c.tier === 1 || (c.tier === 2 && r20(p.ovr) <= 15))) && p.ovr >= (c.lvl || 0) - 1 && R() > [0, .7, .9][derbyLevel(from, c)]);
    const offers = [];
    for (const c of cands) {
      const f = fee(c);
      if (c.abroad) { if (homeBound(p) || !canAfford(c, f) || !acceptsMove(p, c)) continue; offers.push([c, 1 + normal() * .03]); continue; }
      if (wageCap(c) < marketWage(p.ovr, naturalTier(p)) * .6 || !fitsRules(c, offerWage(p, c), f, 3) || (!canAfford(c, f) && !ownerTopUp(c, f))) continue;
      const a = aiAppeal(p, c, offerWage(p, c)) + normal() * .03; if (a > -1) offers.push([c, a + (c.rep || 0) / 100]);
    }
    if (!offers.length) continue;
    const to = offers.sort((a, b) => b[1] - a[1])[0][0], f = fee(to);
    aiTransfer(p, to, f); p.wage = to.abroad ? aiWage(p, to) : offerWage(p, to); p.yrs = aiYears(p, to);
    if (from.lg === (my() || {}).lg || to.lg === (my() || {}).lg || r20(p.ovr) >= 16) news(`${p.name} (${p.pos}, ${p.age}, rated ${r20(p.ovr)}) gets his move: ${from.name} sell him to ${to.name}${to.abroad ? ` (${COUNTRY[to.country].name})` : ""} for ${money(f)}.`);
  }
}
function buyerFor(p, belowTier, feeF = 1, reach = 0) {
  // Clubs in the divisions above (rivals of his club rarely deal with it); he chooses among those that want him.
  const seller = p.club >= 0 ? CL(p.club) : null;
  return playerChooses(p, G.clubs.filter(c => !c.gone && !isMine(c) && c.tier < belowTier && !(p.cutBy && p.cutBy.id === c.id && p.cutBy.y === G.year) && !(seller && R() < [0, .7, .9][derbyLevel(seller, c)]) && (c.abroad || starPays(p, c))), feeF, reach);  // (1.2.591) only a club that can pay what it takes
}

/* ---------- youth intakes ---------- */
/* Where an intake centres: the academy's level matters most (better coaching, better players choose it), and so does the
   club's division (a bigger club draws better players). Most still won't make it: a typical player's potential sits a few
   divisions below the first team; the best in ten reaches about the club's own level, the best in a hundred well above. */
const youthBase = (c, lvl) => 40 + lvl * 2.2 + (7 - c.tier) * 1.2 + youthPedigree(c) * (youthPedigree(c) > 0 ? .3 : 1);  // on the old scale; each draw is converted (1.2.276: a good name counts 60%; 1.2.283: 30%, so a name alone doesn't keep itself going)
/* Youth pedigree: some clubs have always produced players, whatever their division; a few never have. AI clubs have it
   from history (about 1 in 8 renowned, 1 in 10 poor). Yours is earned: it grows only while your graduates are
   regulars at Premier standard (rated 13+, at any club), and fades without them (1.2.276). Points of potential on every intake. */
/* (1.2.276) Every club's youth name is earned, and only a handful are renowned, as in real football (a few in England,
   mostly at the top, and a dozen or so elsewhere). Each club keeps a production score (c.ysc): every summer, each of its
   graduates who was a regular that season (20+ games, for any club) adds 1 if rated 13+, 2 if 16+, 3 if 18+, and the
   score fades 15% a year. Clubs are then ranked: in England the top 5 (with enough production) are renowned, the next 10
   have a good record; abroad, the top 12 and the next 20. The rest sit near zero; a few have a poor record. A new game
   starts with a random handful of clubs, at any level, holding a name; then it's all down to what they produce. */
const PED_N = { eng: [5, 10], abroad: [12, 20] };
function pedigreePts() {
  const pts = {}; for (const q of Object.values(G.players)) { if (!q || q.acad || q.yAcad == null || (q.s && q.s.app || 0) < 20) continue;
    const r = r20(q.ovr); if (r >= 13) pts[q.yAcad] = (pts[q.yAcad] || 0) + (r >= 18 ? 3 : r >= 16 ? 2 : 1); }
  return pts;
}
/* (1.2.284) Abroad, no more than 7 of the renowned academies can be in the four big leagues (Germany, Spain, Italy,
   France) together; the next best there count as good instead. */
const PED_BIG = new Set(["GER", "ESP", "ITA", "FRA"]), PED_BIG_MAX = 7;
function pedigreeRank() {
  const live = G.clubs.filter(x => !x.gone || x.abroad);
  for (const [abroad, [nr, ng]] of [[false, PED_N.eng], [true, PED_N.abroad]]) {
    const L = live.filter(x => !!x.abroad === abroad).sort((a, b) => (b.ysc || 0) - (a.ysc || 0));
    const ren = []; let big = 0;
    for (const x of L) { if (ren.length >= nr || (x.ysc || 0) < 6) break;
      if (abroad && PED_BIG.has(x.country)) { if (big >= PED_BIG_MAX) continue; big++; }
      ren.push(x); }
    const isRen = new Set(ren), rest = L.filter(x => !isRen.has(x));
    ren.forEach((x, i) => { x.ypd = Math.round((8 - i * (4 / Math.max(1, nr - 1))) * 10) / 10; });
    rest.forEach((x, j) => { const v = x.ysc || 0;
      x.ypd = j < ng && v >= 2 ? Math.round((3.8 - j * (1.6 / Math.max(1, ng - 1))) * 10) / 10
        : x.ypoor && v < 1 ? x.ypoor : Math.round(clamp(v * .15, 0, 1.5) * 10) / 10; });
  }
}
function pedigreeInit() {
  G.ped2 = 1; const pts = {}; for (const q of Object.values(G.players)) { if (!q || q.acad || q.yAcad == null) continue;
    const g = Math.max(q.s && q.s.app || 0, (q.last && q.last.app) || 0); if (g < 20) continue; const r = r20(q.ovr); if (r >= 13) pts[q.yAcad] = (pts[q.yAcad] || 0) + (r >= 18 ? 3 : r >= 16 ? 2 : 1); }
  // Who starts with a name is down to chance, at any level: a handful of random clubs in England and abroad have a long
  // record of producing players, a few more a decent one. (Where a save already has graduates playing, they count too.)
  const seed = new Map();
  for (const [abroad, [nr, ng]] of [[false, PED_N.eng], [true, PED_N.abroad]]) {
    const pool = shuffle(G.clubs.filter(x => (!x.gone || x.abroad) && !!x.abroad === abroad && !isMine(x)));
    pool.forEach((x, i) => seed.set(x.id, i < nr ? rf(25, 45) : i < nr + ng ? rf(8, 20) : Math.max(0, normal() * 1.2)));
  }
  for (const x of G.clubs) {
    x.ysc = Math.round(Math.max(seed.get(x.id) || 0, (pts[x.id] || 0) * 4) * 10) / 10;
    if (!isMine(x) && x.ysc < 2 && R() < .08) x.ypoor = Math.round(rf(-3, -1) * 10) / 10;
  }
  pedigreeRank();
}
function pedigreeSummer() {
  if (!G.ped2) pedigreeInit(); const pts = pedigreePts();
  // (1.2.630) a Youth Cup win adds to the academy's name (worth a couple of top graduates), counted once
  for (const w of G.ycupW || []) if (!w[2] && w[0] >= G.year - 2) { pts[w[1]] = (pts[w[1]] || 0) + 4; w[2] = 1; }
  for (const x of G.clubs) x.ysc = Math.round(((x.ysc || 0) * .8 + (pts[x.id] || 0)) * 10) / 10;  // (1.2.283) fades a little faster
  pedigreeRank();
}
const youthPedigree = c => { if (!G.ped2) pedigreeInit(); return c.ypd ?? 0; };
// [label, colour, what it means for the club's academy intakes]
const pedigreeWord = c => { const v = youthPedigree(c); return v >= 4 ? ["Renowned for developing youth", "good", "its intakes have much higher potential, and more gems"] : v >= 2 ? ["A good record with youth", "good", "its intakes have a little higher potential"] : v <= -1 ? ["A poor record with youth", "warn", "its intakes have a little lower potential than its academy level suggests"] : null; };
// (old) Premier-standard graduates of club c who were regulars this season.
const acadQualityPts = (c, games = p => p.s.app || 0) => sum(Object.values(G.players).filter(p => p && p.yAcad === c.id && !p.acad && games(p) >= 20 && r20(p.ovr) >= 13), p => r20(p.ovr) >= 16 ? 2 : 1);
const GOLD_RATE = .006;
// (1.2.276) A renowned academy finds gems a little more often (up to half as often again), not up to three times.
const gemMult = c => 1 + Math.max(0, youthPedigree(c)) / 40;  // (1.2.283) half the old lift
// An AI club's youth scouting (its youth manager's scouting, as yours has): how well it finds players (staff-style 0-100). Better at clubs known for youth
// and further up the pyramid; it lifts their intakes like a youth manager's scouting does yours.
// Mostly set by the club's level (bigger clubs, better scouts), with a spread; clubs renowned for youth rate well anywhere.
const YSCOUT_T = [0, 74, 62, 52, 46, 40, 34, 28];
const aiYouthScout = c => c.yscout ??= clamp(Math.round(YSCOUT_T[c.tier] + normal() * 7 + youthPedigree(c) * 3), 5, 97);
const MY_INTAKE = 12, AI_INTAKE = 5;  // (1.2.322) summer intakes, yours and every other club's (1.2.324: all twelve of yours in the summer)
function intakeSpec(c) {
  if (isMine(c)) {
    const lvl = c.fac.acad.lvl; if (!lvl) return null;
    const y = staffOf("youth"), bf = budgetFactor(c.budget.acad, acadRef(lvl)), wide = y && y.focus === "wide";
    // (1.2.136) Academy only: a bigger intake (about 60% more, and one extra), since the academy is the only way in.
    // (1.2.322) A fixed 12 a year (1.2.324: all in the summer intake; the youth manager's scouting dates no longer add boys).
    // The academy, budget and youth manager decide how good they are, not how many.
    return { n: MY_INTAKE,
      mean: youthBase(c, lvl) + vpt("youth") * .4 + (y ? (y.at.reach - 50) * .05 + (y.at.judge - 50) * .03 : -3) + bf + (wide ? 1.5 : 0),
      exc: 1 + lvl * .1 + (wide ? .5 : 0), phil: y ? y.phil : "balanced", wide };
  }
  return { n: AI_INTAKE, mean: youthBase(c, c.acadLvl) + (aiYouthScout(c) - 50) * .05, exc: 1 + c.acadLvl * .1, phil: "balanced", wide: c.tier <= 2 };
}
const LEAN = { technical: { pas: 5, tec: 6, vis: 5, dri: 3, str: -4, pac: -2 }, physical: { pac: 5, str: 6, sta: 5, hea: 3, tec: -4, vis: -3 }, balanced: null };
/* (1.2.85) An isolated club (on an island, or placed far out from the rest of its region, like Land's End) takes in
   local boys: nine in ten from close to home (seven in ten for an academy that scouts widely), the rest from anywhere
   in the country. Elsewhere boys come from all over, as before. */
const isolated = c => { const A = areaOf(c), K = A && COUNTRY.ENG.regions.find(r => r[0] === c.region); return !!A && (!!A[5] || (!!K && gcKm([A[1], A[2]], [K[1], K[2]]) > 150)); };
function localKid(p, c, share) {
  if (p.nat !== "ENG" || c.abroad) return;
  if (R() < share) { p.reg = c.region; if (c.area) p.near = c.area; } else p.reg = pick(ENG_REGIONS().filter(r => r !== c.region));
}
/* (1.2.198) The world's intakes, taken together, hold about as many top prospects each year as the game began with
   (its stars last about a decade): roughly one ceiling of 20 every seven years, one of 19 every two, one 18 and three 17s a
   year, and so on. Above that, the best boys' ceilings are trimmed to the next level down. A generational talent is
   apart from this (his own rare draw). Without it, top-level players multiplied year on year. */
const INTAKE_TOP = { 20: .15, 19: .5, 18: 1, 17: 3, 16: 8, 15: 14, 14: 22 };
function capIntakes(pid0) {
  const kids = []; for (let id = pid0; id < G.nextPid; id++) { const p = G.players[id]; if (p && p.acad && p.gt !== "wonder") kids.push(p); }
  kids.sort((a, b) => b.pot - a.pot);
  // (1.2.212) Each level has its own quota: a spare place at 18-20 no longer becomes an extra 17 (they used to spill down).
  const left = {}; for (let b = 20; b >= 14; b--) left[b] = Math.floor(INTAKE_TOP[b] + R());
  G.potLeft = { y: G.year, left };  // (1.2.276) what's left goes to boys your head of youth scouts during the year
  for (const p of kids) { const r = r20(p.pot); if (r < 14) continue;
    let top = 13; for (let b = Math.min(20, r); b >= 14; b--) if (left[b] > 0) { top = b; break; }
    if (top >= 14) left[top]--;
    if (top < r) { p.pot = Math.round(from20(top + rf(0, .4))); if (r20(p.pot) > top) p.pot = Math.round(from20(top)); p.ovr = Math.min(p.ovr, p.pot); } }
  G.wonders = (G.wonders || []).filter(w => { const p = G.players[w.id]; return !p || p.pot >= 95; });
}
/* (1.2.276) A boy your head of youth scouts (trials, January, other academies) comes out of the same yearly world
   allowance as the summer intakes: if the levels at and below his ceiling are used up, it's trimmed to the next free one. */
function capScouted(p) {
  if (!G.potLeft || G.potLeft.y !== G.year) G.potLeft = { y: G.year, left: { 20: 0, 19: 0, 18: 0, 17: 0, 16: Math.floor(INTAKE_TOP[16] / 4), 15: Math.floor(INTAKE_TOP[15] / 4), 14: Math.floor(INTAKE_TOP[14] / 4) } };
  const left = G.potLeft.left, r = r20(p.pot); if (r < 14) return;
  let top = 13; for (let b = Math.min(20, r); b >= 14; b--) if (left[b] > 0) { top = b; break; }
  if (top >= 14) left[top]--;
  if (top < r) { p.pot = Math.round(from20(top + rf(0, .4))); if (r20(p.pot) > top) p.pot = Math.round(from20(top)); p.ovr = Math.min(p.ovr, p.pot); }
}
/* (1.2.277) World-class is rare: at any one time the world has only a couple of 20s, a handful of 19s, about twenty 18s
   and thirty 17s. Only players actually at a level take its places (a boy's potential doesn't: 1.2.279); the best keep
   theirs, and anyone else can't rise past the highest level with room until a place comes free. */
const ELITE_MAX = { 20: 2, 19: 6, 18: 20, 17: 30 };
/* (1.2.280) The 17s and 18s aren't a fixed number: each year the room at those levels wanders a little above or below
   the average (about 8% either way since 1.2.282), and drifts back to it over a few years. 19 and 20 stay fixed. */
const ELITE_SD = { 18: .08, 17: .08 };
function eliteLimits() {
  const L = G.eliteLim; if (L && L.y === G.year) return L.max;
  const d = { ...(L && L.d || {}) }, max = { ...ELITE_MAX };
  for (const k in ELITE_SD) { d[k] = clamp((d[k] || 0) * .5 + normal() * ELITE_SD[k], -.2, .2); max[k] = Math.max(1, Math.round(ELITE_MAX[k] * (1 + d[k]))); }
  G.eliteLim = { y: G.year, d, max }; return max;
}
/* (1.2.282) A player who loses his place at a level doesn't just slip a number: something happened. The story goes in the
   news for your own players, your academy's graduates and favourites, and for any star (18+) elsewhere. */
function eliteStory(p, from, to) {
  const mine = p.club === G.club, ours = mine || p.yAcad === G.club || (G.favs || []).includes(p.id);
  if (!ours && from < 18) return;
  const c = p.club >= 0 ? CL(p.club) : null, at = c ? ` (${c.name})` : "", inj = (p.inj || 0) > 0;
  const opts = [];
  if (inj) opts.push(`the injury he's carrying hasn't healed as it should, and he's lost something he may not get back`);
  if (p.age >= 29) opts.push(`age is starting to catch up with him: a yard of pace has gone`, `his body is taking longer to recover between games, and it shows`);
  if (p.age <= 24) opts.push(`the pressure of being a star so young has got to him, and his confidence has taken a knock`, `he's been distracted off the pitch since his breakthrough, and his game has suffered`);
  opts.push(`a nagging ${pick(["hamstring", "knee", "ankle", "groin", "back"])} problem he can't quite shake has taken the edge off him`,
    `personal troubles at home have affected his focus`, `he's lost his sharpness after a difficult spell, and the spark isn't quite there`,
    `a change of role hasn't suited him, and he's no longer quite the player he was`);
  news(`${(G.favs || []).includes(p.id) ? "★ " : ""}${p.name}${mine ? "" : at} drops from ${from} to ${to}: ${pick(opts)}.`, ours);
}
function eliteCap() {
  const lo = from20(16.5), top = [];
  for (const id in G.players) { const p = G.players[id]; if (!p || p.retired) continue; if (p.ovr >= lo) top.push(p); else if (p.eSeat) delete p.eSeat; }
  if (!top.length) return;
  top.sort((a, b) => b.ovr - a.ovr || b.pot - a.pot);
  const left = { ...eliteLimits() };
  for (const p of top) { const r = r20(p.ovr); if (r < 17) { delete p.eSeat; continue; }
    let b = 16; for (let k = r; k >= 17; k--) if (left[k] > 0) { b = k; break; }
    if (b >= 17) left[b]--;
    if (b < r) { p.ovr = Math.min(p.ovr, Math.floor(from20(b + .49))); if (p.eSeat === r) eliteStory(p, r, b); }
    if (b >= 17) p.eSeat = b; else delete p.eSeat; }
}
/* (1.2.311) A card in the inbox for each new academy player, as for a signing: who he is, how he came in, and (on the
   card) his rating, potential and where he stands. The best prospect ends up on top. */
function acadCards(L) {
  L.slice().sort((a, b) => !!a.top - !!b.top || potEstimate(a.p)[1] - potEstimate(b.p)[1]).forEach(({ p, how, note }) =>
    addMsg({ type: "info", acadNew: true, pid: p.id, title: `New academy player: ${p.name}`, body: `${POS_NAME[p.pos]}, ${p.age}, joins the academy ${how}.${note ? " " + note : ""}` }));
}
/* (1.2.360) Academy only: a second, smaller intake of 6 at mid-season (week 23), on top of the summer's. */
// (1.2.361) Only in your first season, to fill out the squad you start with.
const MID_INTAKE = 6, MID_INTAKE_WK = 23;
/* (1.2.501) your first season: also when the club's start year reads otherwise (no season finished yet), and from week 23 on (so a missed week catches up) */
const firstSeason = c => G.year === G.y0 || G.year === ownFrom(c) || !(G.history || []).length;
function midIntake() { const c = my(); if (!G.acadOnly || !c || !c.fac.acad.lvl || G.midIntY === G.year || !firstSeason(c) || !(G.phase === "season" && G.week >= MID_INTAKE_WK)) return; G.midIntY = G.year; youthIntake(c, MID_INTAKE); }
/* (1.2.508) Stories for some of your own academy players: how they came to the club. Mostly ordinary, some not. */
const GRAD_STORIES = [
  p => `Came to the club's Saturday morning sessions aged six, and on his first day told the coach he was doing it wrong. He was right.`,
  p => `Won a five-a-side tournament at the leisure centre on his own; his four teammates were his cousins, aged three to seven.`,
  p => `Recommended by his PE teacher, who wrote "please, just watch him once".`,
  p => `His dad played for the club's reserves in the nineties and has never let anyone forget it.`,
  p => `Scored eleven in one game for his school team; the other side asked for a recount.`,
  p => `Joined after the local boys' club folded, partly because he'd scored so many past their keeper that the keeper retired, aged eleven.`,
  p => `Came to the open trial in his school shoes because the dog had eaten both his boots, and still stood out.`,
  p => `Caught the coaches' eye playing for the ${pick(["scouts", "church", "cadets", "sea cadets"])} team, where he was also the referee, the kit man and the only one who knew the rules.`,
  p => `Was so good at the club's holiday camp that the other parents asked for a refund.`,
  p => `Followed his older cousin to training one day, and has refused to leave ever since. They've given up asking.`,
  p => `Spent his first trial in goal by mistake, kept a clean sheet, was moved outfield and scored a hat-trick. He still thinks he's a keeper.`,
  p => `Turned up for his trial three hours early on a tandem with his grandad, who also asked for a trial.`,
  p => `The coaches went to watch somebody else; he was the boy on the other side who nutmegged their target four times.`,
  p => `Delivered newspapers to the head of youth's house and kept chipping them onto the doorstep from the gate.`,
  p => `Kicked a ball over the training ground fence so often the groundsman suggested they just sign him.`,
  p => `Was once banned from his school playground for "being too good at headers" (the dinner ladies' words).`,
  p => `Practises every night against his garage door; his neighbours have started a petition, and a fund for a new door.`,
  p => `Learned the game on the beach at low tide, which is why he hates playing on a dry pitch.`,
  p => `Was sent to the club's summer camp by his mum "to tire him out". It didn't work.`,
  p => `Arrived for his trial in fancy dress, having been told it was a fun day. He scored twice as a dinosaur.`,
  p => `Won a "train with the academy for a day" raffle prize his grandad bought. He's still there.`,
  p => `Was a ball boy who kept returning the ball with a rabona until someone asked who he was.`,
  p => `His first coach was his gran, who still sends the youth staff tactical notes.`,
  p => `Got lost on a school trip to the ground and was found in the dressing room, already in a kit.`,
  p => `Once played a full game for the under-12s with a goldfish in a bag on the touchline, because he was minding it for a friend.`,
  p => `Swears he learned to ${p.pos === "GK" ? "dive" : "dribble"} by ${p.pos === "GK" ? "saving his brothers' shots in the hallway" : "chasing seagulls off the harbour wall"}.`,
  p => `Is the only player the youth coach has ever seen score directly from his own kick-off, twice in one match.`,
  p => `Was discovered by a coach who'd stopped for a pasty and saw him through the shop window, juggling in the car park.`,
  p => `Signed his first forms on the back of a chip-shop menu, which his mum has framed.`,
  p => `Played in a wedding kickabout in his suit and was the best man in more ways than one.`,
];
function gradStory(p) { if (p.origin) return; const used = new Set(my().squad.map(id => G.players[id] && G.players[id].origin && G.players[id].origin.t).filter(Boolean));
  const opts = GRAD_STORIES.map(f => f(p)).filter(t => !used.has(t)), t = opts.length ? pick(opts) : pick(GRAD_STORIES)(p);  /* no two in the squad with the same story */ p.origin = { y: G.year, w: whenLabel(), t, grad: true }; return t; }
/* (1.2.610) A club bought in the summer had its intake under the old owner (or none, with no academy): you get your own,
   straight away if it has an academy, else as soon as the first level is built (in place of a first season's mid-season one). */
function owedIntake(c) { const O = G.intakeOwed; if (O && (O.y !== G.year || !isMine(CL(O.id)))) delete G.intakeOwed; if (!O || O.y !== G.year || O.id !== c.id || !c.fac.acad.lvl) return; delete G.intakeOwed; G.midIntY = G.year;
  news(`Your first youth intake at ${c.name}: the academy's doors open and the first boys arrive.`, true); youthIntake(c); }
function youthIntake(c, nMid) {
  const s0 = intakeSpec(c); if (!s0) return; const s = nMid ? { ...s0, n: nMid } : s0, when = nMid ? "mid-season" : "summer";
  const got = [];
  // A golden generation: now and then an academy, often a modest one, turns up several gems in one intake.
  const gold = R() < GOLD_RATE * gemMult(c) ? Math.min(s.n, ri(2, 4)) : 0;
  for (let i = 0; i < s.n; i++) {
    const pot = Math.round(oldToNew(i < gold ? gemPot(s.mean) : drawPotential(s.mean, s.exc, gemMult(c)))), age = ri(15, 16);
    // A generational talent (the rare summer one is drawn, see endSeason): a ceiling of 18.5+ and already among the best (14-17 at 16).
    const gen = i === 0 && G.genClub === c.id, potG = gen ? Math.round(from20(rf(18.6, 20))) : pot;
    const wonder = gen, ovr = wonder ? clamp(Math.round(from20(Math.max(14, to20(potG) - rf(2.5, 4)))), 12, potG) : clamp(Math.round(pot * rf(.48, .6) + normal() * 3), 12, pot);
    const nat = c.abroad ? (R() < .85 ? c.country : pickNat(c.country)) : s.wide && R() < .3 && !(G.acadOnly && isMine(c)) ? pickNat("ENG") : "ENG";
    const p = makePlayer({ pos: pick(["GK", "CB", "CB", "FB", "DM", "CM", "AM", "W", "ST", "ST"]), ovr, age, nat, club: c.id, pot: potG, acad: true, lean: LEAN[s.phil], wage: 500 }); p.yAcad = c.id;
    p.gt = wonder ? "wonder" : undefined; p.wk2 = true; if (!wonder) growthType(p);
    if (wonder) news(`${isMine(c) ? "Your" : `${c.name}'s`} academy has produced a generational talent: ${p.name} (${p.pos}, ${p.age}) is already one of the best in the world.`, isMine(c));
    p.yrs = 3; c.squad.push(p.id); p.hist.push([G.year, c.short]); got.push(p); if (isolated(c)) localKid(p, c, s.wide ? .7 : .9); acadLocal(p, c);
    if (potG >= 95) G.wonders.push({ id: p.id, name: p.name, pot: potG, club: c.id, y: G.year });
  }
  try { if (G.club != null && !nMid) sonsIntake(c, got); } catch (e) { console.error("sons", e); }  // (1.2.439)
  if (gold) { (G.golden ||= []).push({ club: c.id, y: G.year, n: gold });
    if (isMine(c)) news(`A golden generation: the coaches think this year's intake holds ${gold} exceptional prospects.`, true);
    else if (c.lg === (my() || {}).lg) news(`${c.name}'s academy is said to have a golden generation coming through.`); }
  if (isMine(c)) {
    const best = got.slice().sort((a, b) => potEstimate(b)[1] - potEstimate(a)[1])[0];
    const y = staffOf("youth");
    { const top = got.slice().sort((a, b) => b.ovr - a.ovr)[0]; if (top) gradStory(top); }  /* (1.2.544) one story per intake: the highest-rated boy's */
    acadCards(got.map(p => ({ p, top: p === best, how: `from the ${when === "summer" ? "summer's" : "mid-season"} youth intake`, note: [p === best && got.length > 1 ? `${y ? y.name + " rates" : "The coaches rate"} him the pick of the ${got.length} in this ${when === "summer" ? "year's" : "mid-season"} intake.` : "", p.origin && p.origin.grad ? p.origin.t : ""].filter(Boolean).join(" ") })));
  }
}
/* ---------- youth scouting ----------
   Besides the summer intake, the youth manager brings in players his scouts find, three times a year: late summer,
   January and a spring trial day. How many, and how good, depends on his scouting reach and eye for potential, the
   academy budget and level, and whether he looks locally or nationally and abroad. Trialists cost nothing; players from
   other academies cost a little compensation. */
const YOUTH_SCOUT = [["summer", 4, "Late-summer scouting"], ["season", 20, "January scouting"], ["season", 34, "Spring trial day"]];
// (1.2.141) Academy-only careers get one more: an autumn trial day in week 10 of the season.
const youthScoutDates = () => G.acadOnly ? [...YOUTH_SCOUT, ["season", 9, "Autumn trial day"]] : YOUTH_SCOUT;
const YOUTH_COMP = [0, 60e3, 40e3, 25e3, 15e3, 8e3, 5e3, 3e3];
/* What an academy player is worth in compensation, buying or selling: the division's base, rising steeply with his
   potential (each point above 8 adds one and a half times the base), so a prospect with potential 16 costs about 13
   times one with potential 8. The same scale whether you sign one from another academy or lose one of yours. */
/* (1.2.100) Academy compensation is the boy's value, like any other player's price: rating, potential, age (at least
   EUR1,000). It applies both ways: approaching another club's academy player, your head of youth's signings from other
   academies, a parent club taking one of yours, and one of yours leaving for another academy. */
const youthComp = p => Math.max(1000, feeRound(valueOf(p)));
const youthFee = (pot, tier) => Math.round(YOUTH_COMP[tier] * (1 + Math.max(0, to20(pot) - 8) * 1.5) / 500) * 500;
/* Academy players who stop improving drift away. Each summer, a player of 16 or older who's been with you a year and gained
   less than 3 rating points may leave: likelier the less he improved, once he's 18, when his prospects look bleak and
   with no youth manager; a good youth manager keeps more of them. A player your staff still rate highly asks first (you can try to talk him round); the rest
   move to another club's academy (a little compensation) or give up the game. */
function acadDropouts(c) {
  const y = staffOf("youth"), keep = y ? staffAvg(y) / 100 * .12 + (y.at.dev - 50) / 100 * .1 : -.08, asked = [];
  for (const p of c.squad.map(P).filter(p => p && p.acad && p.age >= 16 && p.club === c.id)) {
    const rows = p.prog || []; if (rows.length < 2 || p.stayY === G.year) continue;
    const gain = rows[rows.length - 1][2] - rows[rows.length - 2][2]; if (gain >= 3) continue;
    const [a, b] = potEstimate(p), mid = (a + b) / 2, rated = mid >= TIER_LVL[c.tier] - 6, bleak = mid < TIER_LVL[c.tier] - 12;
    if (R() > clamp(.28 + (3 - gain) * .1 + (p.age >= 18 ? .1 : 0) + (bleak ? .1 : 0) - keep, .05, .75)) continue;
    if (rated && asked.length < 3) { asked.push(p.id); addChoice("acadLeave", `${p.name} (${p.pos}, ${p.age}) wants to leave the academy`, `Rated ${r20(p.ovr)} now. He feels he's stopped improving (${gain > 0 ? `up only ${gain} in a year` : "no better than a year ago"}) and wants a fresh start elsewhere. ${y ? y.name + " still rates him" : "The coaches still rate him"}: potential ${est20([a, b])}. You can let him go, or try to talk him round.`, ["Let him go", "Talk him round"], { pid: p.id }, 0); }
    else acadLeave(p, c);
  }
}
function acadLeave(p, c) {
  const to = R() < .65 ? pick(G.clubs.filter(x => !x.gone && !x.abroad && !isMine(x) && Math.abs(x.tier - c.tier) <= 2)) : null;
  if (to) { const fee = youthComp(p); leaveClub(p); moveTo(p, to); p.acad = true; if (fee) earn("sales", fee);  // he'd stopped improving: below his full worth logMove("out", p, { club: to.name, fee, wage: 0, by: "academy" });
    news(`Academy player ${p.name} (${p.age}) leaves for ${to.name}${to.name.endsWith("s") ? "'" : "'s"} academy${fee ? `: ${money(fee)} compensation` : ""}. He'd stopped improving here.`); }
  else { leaveClub(p); toFreeAgent(p); news(`Academy player ${p.name} (${p.age}) leaves the club. He'd stopped improving and wants to try something else.`); }
}
// (1.2.324) No longer called: every academy boy now arrives in the summer intake (or as a rare in-season find).
function youthScoutWeek() {
  const c = my(), y = staffOf("youth"), lvl = c.fac.acad.lvl; if (!y || !lvl) return;
  const r = youthScoutDates().find(([ph, w]) => G.phase === ph && G.week === w); if (!r) return;
  const sp = intakeSpec(c), bf = budgetFactor(c.budget.acad, acadRef(lvl)), wide = y.focus === "wide", trial = r[1] === 34 || r[1] === 9;
  const room = 14 + lvl * 2 + (G.acadOnly ? 8 : 0) - c.squad.filter(id => P(id).acad).length;  // a bigger academy holds more players (more still in an academy-only game)
  const n = Math.min(room, 1), got = [];  // (1.2.322) one boy each time: with the summer's 8, twelve a year
  if (n <= 0) return;
  const asks = [];
  for (let i = 0; i < n; i++) {
    const from = trial || G.acadOnly ? "trial" : wide && R() < .35 ? "abroad" : R() < .5 ? "academy" : "trial";  // academy only: local trials only (1.2.138)
    const pot = Math.round(oldToNew(drawPotential(sp.mean - 2 + (y.at.judge - 50) * .04 + (from === "academy" ? 1 : 0), sp.exc, gemMult(c)))), age = trial ? ri(15, 16) : ri(15, 17);
    const ovr = clamp(Math.round(pot * rf(.48, .6) + (age - 15) * 2 + normal() * 3), 12, pot);
    const paid = from !== "trial";
    const tmp = { pot, ovr }; capScouted(tmp); const pot2 = tmp.pot, ovr2 = Math.min(ovr, pot2);
    // Trialists join straight away. A player from another academy (or abroad) costs compensation, so he waits for your say:
    // until then he's nobody's (club -3).
    const p = makePlayer({ pos: pick(["GK", "CB", "CB", "FB", "DM", "CM", "AM", "W", "ST", "ST"]), ovr: ovr2, age, nat: from === "abroad" ? pickNat("ENG") : "ENG", club: paid ? -3 : c.id, pot: pot2, acad: true, lean: LEAN[sp.phil], wage: 500 });
    p.yrs = 3; const fee = paid ? youthComp(p) : 0;
    if (fee) { asks.push({ p, from, fee }); continue; }
    joinAcademy(p, c); acadLocal(p, c); got.push({ p, from, fee });
  }
  const where = { trial: "from a trial", academy: "from another academy", abroad: "from abroad" };
  if (got.length) acadCards(got.map(({ p, from }) => ({ p, how: `${where[from]} (${r[2].toLowerCase()})`, note: `Found by ${y.name}'s scouts.` })));
  for (const { p, from, fee } of asks)
    addChoice("ySign", `${y.name} wants to sign ${p.name} (${p.pos}, ${p.age}) ${where[from]}`, `${y.name} rates his potential ${est20(potEstimate(p))} (rating now ${r20(p.ovr)}). His ${from === "abroad" ? "club abroad" : "academy"} wants ${money(fee)} in compensation. If you don't answer within three weeks, the chance goes.`, [`Sign him (${money(fee)})`, "Pass"], { pid: p.id, fee, from }, 1);
}
/* (1.2.97) Approaching another club's academy player for yours: you pay his club the youth compensation (the same scale
   as your head of youth's signings, at the selling club's level) and he decides. A better academy than his, a bigger club
   than his and being close to home pull him; being settled at his own academy (a local lad most of all) holds him. One
   approach a season for each boy. */
const yAppFee = p => youthComp(p);
function yAppChance(p) {
  const c = my(), x = CL(p.club), mine = c.fac.acad.lvl, theirs = x.abroad ? 6 : x.acadLvl || 0;
  const home = p.nat === "ENG" && !c.abroad ? (homeOf(p) === c.region ? .15 : -.05) : -.1;
  return clamp(.35 + (mine - theirs) * .06 + ((x.abroad ? 1 : x.tier) - c.tier) * .05 + home - acadLoy(p) * 1.2, .03, .9);
}
const yAppOK = p => !G.acadOnly && p && p.acad && p.club >= 0 && !isMine(CL(p.club)) && my().fac.acad.lvl > 0 && p.age <= 18 && p.yAsk !== G.year;
function yApproach(p) {
  if (!yAppOK(p)) return null; const c = my(), x = CL(p.club), fee = yAppFee(p), ch = yAppChance(p); p.yAsk = G.year;
  if (R() >= ch) { news(`${p.name} (${p.pos}, ${p.age}) turns down your approach: he's staying in ${x.name}'s academy.`); return { ok: false, t: `${p.name} would rather stay at ${x.name}. You can try again next season.` }; }
  spend("acad", fee); payFee(null, x, fee); NEXT_FEE = 0; leaveClub(p); joinAcademy(p, c); p.acad = true; p.yrs = 3; p.wage = 500;
  logMove("youth", p, { club: x.name, fee, by: "you" });
  news(`${p.name} (${p.pos}, ${p.age}) leaves ${x.name}'s academy for yours: ${money(fee)} in compensation.`, true);
  acadCards([{ p, how: `from ${x.name}'s academy for ${money(fee)} in compensation` }]);
  return { ok: true, t: `${p.name} joins your academy from ${x.name}. ${money(fee)} compensation is paid.` };
}
function joinAcademy(p, c) {
  if (isMine(c)) { delete p.restyled; delete p.retrained; }  // (1.2.132) your own retrain, as with any signing
  p.club = c.id; c.squad.push(p.id); p.hist.push([G.year, c.short]); p.yAcad = c.id;
  if (p.pot >= 95) G.wonders.push({ id: p.id, name: p.name, pot: p.pot, club: c.id, y: G.year });
}
/* ---------- overruling the youth manager ----------
   The youth manager judges each academy player as at graduation: keep him if he's close to first-team level or his
   potential (as estimated) is clearly above the division; ready for a pro contract if close to first-team level, or 18+
   with that potential. Going against that costs trust (scaled by how she or he takes a hands-on owner), and counts as
   stepping in: releasing a player rated highly (4 each), promoting one not ready (2), keeping one marked to go (1), or
   turning down a signing asked for (0.5). A bulk action costs at most 10. */
const youthRates = (p, c = my()) => p.ovr >= TIER_LVL[c.tier] - 8 || potEstimate(p)[0] >= TIER_LVL[c.tier] + 4;
const youthReady = (p, c = my()) => p.ovr >= TIER_LVL[c.tier] - 8 || (p.age >= 18 && potEstimate(p)[0] >= TIER_LVL[c.tier] + 4);
const YOUTH_COST = { release: 4, promote: 2, keep: 1, pass: .5 };
function youthOverrides(kind, ps) { return ps.filter(p => kind === "release" ? youthRates(p) : kind === "promote" ? !youthReady(p) : kind === "keep" ? !youthRates(p) : true); }
function overruleYouth(kind, ps) {
  const y = staffOf("youth"), bad = youthOverrides(kind, ps); if (!y || !bad.length) return;
  const d = Math.min(10, bad.length * YOUTH_COST[kind]), names = bad.map(p => p.name).join(", "), one = bad.length === 1;
  G.meddle = (G.meddle || 0) + .15 * bad.length;
  const why = kind === "release" ? `rated ${names} and didn't want ${one ? "him" : "them"} released.` : kind === "promote" ? `doesn't think ${names} ${one ? "is" : "are"} ready for the first team.` : kind === "keep" ? `would have let ${names} go.` : `wanted to sign ${names}.`;
  if (d * tolF(y) < 5) news(`${y.name} (youth manager): ${why}`);  // smaller hits get a word in the news too
  meddled("youth", -d, kind === "release" ? `rated ${names} and didn't want ${one ? "him" : "them"} released.` : kind === "promote" ? `doesn't think ${names} ${one ? "is" : "are"} ready for the first team.` : kind === "keep" ? `would have let ${names} go.` : `wanted to sign ${names}.`, "Academy decisions overruled");
}
DECIDE.ySign = (m, i) => {
  const p = G.players[m.data.pid]; if (!p || p.club !== -3) return;
  if (i === 0) { const c = my(); spend("acad", m.data.fee); joinAcademy(p, c); logMove("youth", p, { club: m.data.from === "abroad" ? "a club abroad" : "another academy", fee: m.data.fee, by: "you" }); news(`${p.name} (${p.pos}, ${p.age}) joins the academy for ${money(m.data.fee)} in compensation.`);
    acadCards([{ p, how: `${m.data.from === "abroad" ? "from abroad" : "from another academy"} for ${money(m.data.fee)} in compensation` }]); }
  else { if (!m.auto) overruleYouth("pass", [p]); delete G.players[p.id]; news(m.auto ? `The chance to sign ${p.name} for the academy has gone.` : `You pass on ${p.name}.`); }
};
/* (1.2.323) In-season finds: now and then (about once in eight seasons) a boy turns up out of nowhere during the season,
   and he's better than most of an intake. Eleven kinds of story; each is a free signing for the academy (or two, for twins),
   on top of the year's twelve. Most wait three weeks for your answer; the schools cup final boy only a week, as a rival
   club is on to him. */
/* (1.2.451) A refugee's story, by where he's from: a war or persecution, and with his family or (more often from
   Afghanistan, Eritrea and Sudan) on his own. Fixed per player. [what he fled, the find's text, his card's line] */
function refFled(p) {
  const n = NAT_NAME[p.nat] || "home", war = !["IRN", "ERI"].includes(p.nat), what = war ? `the war in ${n}` : `persecution in ${n}`;
  p.refAlone ??= ["AFG", "ERI", "SDN"].includes(p.nat) ? R() < .6 : R() < .15;
  return p.refAlone
    ? [what, `came to Britain on his own after fleeing ${what}, a journey that took him most of a year. He lives with a foster family in the town now and is learning English fast`, `Came to Britain alone after fleeing ${what}; lives with a foster family`]
    : [what, `arrived in the town a few months ago with his mother and sisters, after the family fled ${what} with what they could carry`, `Arrived with his mother and sisters after the family fled ${what}`];
}
const FIND_CERTAIN = 8 * (SEASON_WEEKS - 6), FIND_RATE = 1 / FIND_CERTAIN, FIND_KINDS = ["ballboy", "viral", "convert", "reject", "brother", "twins", "bloomer", "schools", "family", "penalty", "refugee", "nan", "lost", "mascot", "window", "dog", "delivery", "gull", "wedding", "paper", "walking", "grounds", "wrongsub", "icecream", "drone"];  /* (1.2.505) and some lighter ones (1.2.582: and eight more) */
const surname = p => p.name.split(" ").slice(1).join(" ");
// (1.2.324) The same in every division, whatever the academy: a ceiling of about 13 (a Premier Division starter), mostly
// 11-15, and a starting rating of 5-8 (a convert from another sport at the low end, the late bloomer at the top). Yours only.
// (1.2.469) No ceiling: most still land at 11-15, but about one in twenty is a rare gem who could go all the way (16-20).
const findPot = () => Math.round(from20(R() < .05 ? clamp(16.5 + Math.abs(normal()) * 1.6, 16.5, 20) : clamp(13 + normal() * 1.3, 10.5, 20)));
function inSeasonFind(force) { if (G.club == null) return;  /* (1.2.632) not between clubs */
  const c = my(), lvl = c.fac.acad.lvl; if (!lvl || (G.phase !== "season" && !force)) return;  // (1.2.458) a forced one can come in the summer
  // (1.2.457) The chance starts at about one every eight seasons and rises each week without one; after eight seasons'
  // worth of weeks (weeks 3-42, 40 a season) one is certain.
  if (!force) { if (G.findY === G.year || G.week < 3 || G.week > SEASON_WEEKS - 4) return;
    const k = G.findWk = (G.findWk || 0) + 1; if (k < FIND_CERTAIN && R() >= FIND_RATE * (1 + k / FIND_CERTAIN)) return; }
  const room = 14 + lvl * 2 + (G.acadOnly ? 8 : 0) - c.squad.filter(id => P(id).acad).length; if (room <= 0) return;
  const bros = c.squad.map(P).filter(q => q && !q.acad && q.nat === "ENG" && q.age <= 30);
  const kinds = FIND_KINDS.filter(k => (k !== "brother" || bros.length) && (k !== "twins" || room >= 2) && (k !== "reject" || G.clubs.some(x => !x.abroad && x.tier === 1 && !isMine(x))));
  const kind = force && kinds.includes(force) ? force : pick(kinds); G.findY = G.year; G.findWk = 0;
  const big = kind === "reject" ? pick(G.clubs.filter(x => !x.abroad && x.tier === 1 && !isMine(x)).sort((a, b) => b.rep - a.rep).slice(0, 6)) : null;
  const bro = kind === "brother" ? pick(bros) : null;
  const age = kind === "bloomer" ? 18 : kind === "convert" || kind === "reject" ? ri(16, 17) : kind === "ballboy" ? ri(15, 16) : ri(15, 17);
  const pos = kind === "convert" ? (R() < .6 ? "GK" : pick(["CB", "ST"])) : kind === "penalty" ? pick(["ST", "ST", "W", "AM"]) : kind === "ballboy" ? pick(["W", "FB", "AM", "CM"]) : kind === "dog" ? pick(["W", "W", "FB", "ST"]) : kind === "window" ? pick(["ST", "ST", "AM", "CM"]) : kind === "delivery" ? pick(["W", "ST", "FB"]) : pick(["GK", "CB", "CB", "FB", "DM", "CM", "AM", "W", "ST", "ST"]);
  /* (1.2.506) Why the family came: from abroad, or from elsewhere in Britain, and what brought them. */
  const famCity = kind === "family" && R() < .4 ? pick([["London", "ENG"], ["Manchester", "ENG"], ["Birmingham", "ENG"], ["Leeds", "ENG"], ["Liverpool", "ENG"], ["Newcastle", "ENG"], ["Bristol", "ENG"], ["Glasgow", "SCO"], ["Sheffield", "ENG"]]) : null;
  const famWhy = kind === "family" ? pick([/* (1.2.511) all funny now */ "his dad's satnav sent them here on holiday, and they decided to stay", "his mum won a house in a raffle and they came to see it", "his parents fell in love with the place on holiday and simply never went home", "his dad is the new vicar and has already been told off for the length of his sermons", "his mum is the new head teacher and he'd like everyone to stop mentioning it",
    "his parents took over the pub and his dad has already been barred from it", "his dad joined the lifeboat crew after watching one documentary", "his gran wanted to retire by the sea and refused to go without the whole family",
    /* (1.2.507) and the stranger ones */
    "his dad lost a bet on the darts and had to move to the first town he could point to on a map", "his parents are in witness protection, so his name may not be his name", "his mum inherited a lighthouse from a great-aunt nobody knew they had", "the family's houseboat came loose in a storm and washed up in the harbour, so they stayed",
    "his dad is the new town crier and takes it very seriously", "his mum is a treasure hunter who is sure there's a shipwreck in the bay", "their hot-air balloon came down in a field on the edge of town and they liked the view", "his grandad bought the local castle at an online auction by accident",
    "his dad is a magician who made the family's old house disappear (the council say it was knocked down)", "his mum swapped houses for a fortnight with a local family three years ago, and neither side has asked for theirs back", "his parents run a llama farm and the llamas preferred the sea air", "his dad is convinced the town has the best chips in Britain and wanted to be near them"]) : null;
  const nat = kind === "family" ? (famCity ? famCity[1] : migrantNat()) : kind === "refugee" ? refugeeNat() : "ENG";
  const mk = (ps = pos) => {
    const pot = findPot(), r = kind === "bloomer" ? rf(6.5, 8) : kind === "convert" ? rf(5, 6.5) : rf(5, 8);  // a starting rating of 5-8
    const ovr = Math.min(Math.round(from20(r)), pot - 2);
    const p = makePlayer({ pos: ps, ovr, age, nat, club: -3, pot, acad: true, wage: 500 });
    p.yrs = 3; growthType(p); p.find = kind;
    if (kind !== "family") { p.reg = c.region; if (c.area) p.near = c.area; }
    if (kind === "reject" || kind === "refugee") p.gs = clamp(p.gs + 12, 10, 95);  // a point to prove (or a hard road behind him)
    if (kind === "dog" || kind === "delivery") { p.at.pac = clamp(p.at.pac + 12, 1, 100); p.at.sta = clamp(p.at.sta + 6, 1, 100); }  /* (1.2.505) quick, and he never stops */
    if (kind === "window") { p.at.fin = clamp(p.at.fin + 10, 1, 100); p.at.str = clamp(p.at.str + 6, 1, 100); }  /* he can hit a ball */
    return p;
  };
  const p = mk(); let p2 = null;
  if (bro) p.name = `${p.name.split(" ")[0]} ${surname(bro)}`;
  if (kind === "twins") { p2 = mk(pick(["GK", "CB", "FB", "DM", "CM", "AM", "W", "ST"])); p2.name = `${p2.name.split(" ")[0]} ${surname(p)}`; p2.pot = clamp(p.pot + ri(-3, 3), 20, 99); p2.ovr = Math.min(p2.ovr, p2.pot); p.twin = p2.id; p2.twin = p.id; }
  const y = staffOf("youth"), who = y ? y.name : "The academy coaches", est = q => `${who} rate${y ? "s" : ""} his potential ${est20(potEstimate(q))} (rating now ${r20(q.ovr)})`;
  const T = {
    ballboy: [`A ball boy with a touch`, `${p.name} (${p.pos}, ${p.age}) has been a ball boy at your ground for two seasons. Warming up behind the goal before the last home game, he juggled a loose ball for the whole of half-time and the coaches couldn't stop watching. ${est(p)}. The fans already know him.`],
    viral: [`A kid's video goes viral`, `A clip of ${p.name} (${p.pos}, ${p.age}) beating five boys and chipping the keeper in a local park game has been watched over a million times. Reporters are asking whether you'll sign him. ${est(p)}, though some think the hype is running ahead of him.`],
    convert: [`A convert from another sport`, `${p.name} (${p.age}) has played ${p.pos === "GK" ? pick(["basketball", "cricket (as a wicketkeeper)", "handball"]) : pick(["rugby", "basketball"])} until now, and only kicked a ball for fun. The coaches saw him at a schools athletics day and want to make him a ${POS_NAME[p.pos].toLowerCase()}. He's raw: ${est(p)}.`],
    reject: [`Released by ${big ? big.name : "a giant"}`, `${p.name} (${p.pos}, ${p.age}) has been let go by ${big ? big.name : "a top club"}'s academy, told he was too small. He's grown four inches since and has a point to prove. ${est(p)}.`],
    brother: [`${bro ? bro.name : "A player"}'s little brother`, `${bro ? bro.name : "One of your players"} has been bringing his younger brother ${p.name} (${p.pos}, ${p.age}) to training, and the coaches have noticed. ${est(p)}. ${bro ? bro.name.split(" ")[0] : "His brother"} would love to see him at the club; turning him away won't go down well.`],
    twins: [`Twins at the trial`, `${p.name} (${p.pos}) and ${p2 ? p2.name : ""} (${p2 ? p2.pos : ""}), twins aged ${p.age}, came to an open trial together and both stood out. They come as a pair: sign both or neither. ${est(p)}; for ${p2 ? p2.name.split(" ")[0] : "his brother"}, ${p2 ? `${est20(potEstimate(p2))} (rating now ${r20(p2.ovr)})` : ""}.`],
    bloomer: [`A late bloomer from Sunday league`, `${p.name} (${p.pos}, 18) has been scoring for fun in Sunday league and working on a building site. Nobody picked him up as a boy; he's grown into himself since. He's closer to first-team level than most of the academy. ${est(p)}.`],
    schools: [`Schools cup final: decide this week`, `${p.name} (${p.pos}, ${p.age}) ran the county schools cup final. A rival club's scout was there too: if you don't sign him this week, they will. ${est(p)}.`],
    family: [`A new family in town`, `${p.name} (${p.pos}, ${p.age}) has just moved to the area with his family from ${famCity ? famCity[0] : natFrom(p.nat)}: ${famWhy}. He turned up at a local club the first weekend, and the coaches there called you straight away. ${est(p)}.`],
    refugee: [`A boy who fled ${refFled(p)[0]}`, `${p.name} (${p.pos}, ${p.age}) ${refFled(p)[1]}. He plays every evening in the park, in borrowed boots, and a local coach says he's the best he's seen in years. ${est(p)}. He works harder than anyone; football is the one thing he brought with him.`],
    nan: [`His nan wrote in. Again.`, `${p.name}'s grandmother has written to the club every week for a year (${p.pos}, ${p.age}, "better than anyone you've got"), once with a drawing. The coaches finally went to watch him to make the letters stop. She was right. ${est(p)}. She's asked whether she can have a season ticket "for the trouble".`],
    lost: [`He came to the wrong trial`, `${p.name} (${p.pos}, ${p.age}) came to the training ground for a ${pick(["rugby", "drama club", "cross-country", "brass band"])} trial, got lost, and joined in the academy session instead. Nobody noticed until he'd scored a hat-trick. ${est(p)}. He still isn't sure how it happened, but he'd like to come back.`],
    mascot: [`The lad inside the mascot`, `It turns out the club mascot is ${p.name} (${p.pos}, ${p.age}), a local lad who does it for pocket money. At half-time last week he hit an overhead kick in the full costume, and the crowd gave it a bigger cheer than either goal. ${est(p)}. The fans want him signed, and want him to keep the costume on.`],
    window: [`He smashed the chairman's window`, `A shot from the car park went through the window of the chairman's office this week. The culprit, ${p.name} (${p.pos}, ${p.age}), knocked on the door to say sorry. The coaches measured the distance, then asked for his details. ${est(p)}. The window has been billed to his first wages.`],
    dog: [`He outran a loose dog`, `A dog got loose on the training pitch and nobody could catch it, until ${p.name} (${p.pos}, ${p.age}), its owner's son, sprinted from the far touchline and caught it in about four seconds. The fitness coach wants the time checked. ${est(p)}. The dog has been banned; the boy has been invited back.`],
    delivery: [`The takeaway delivery rider`, `${p.name} (${p.pos}, ${p.age}), who delivers takeaways on his bike in the evenings, kicked a stray ball back over the fence from the road, sixty yards, onto the head of a striker in training. He then delivered the food on time. ${est(p)}. The players have started ordering just to watch him.`],
    gull: [`The seagull incident`, `A seagull stole the kit man's sandwich at the training ground this week. ${p.name} (${p.pos}, ${p.age}), watching through the fence, knocked it clean out of its beak with a forty-yard pass. The sandwich survived. The kit man wants him signed. ${est(p)}.`],
    wedding: [`The wedding video`, `A video of ${p.name} (${p.pos}, ${p.age}) volleying his sister's bouquet into the top tier of the wedding cake has been shared all over town. His sister has forgiven him; the coaches want to see what he can do with a ball. ${est(p)}.`],
    paper: [`The paperboy who never misses`, `${p.name} (${p.pos}, ${p.age}) has delivered papers on his bike for three years and never once missed a doorstep, from the road, at speed. One of the coaches lives on his round. ${est(p)}.`],
    walking: [`Banned from walking football`, `${p.name} (${p.pos}, ${p.age}) has been banned from his gran's walking football team for running. Eleven times. His gran, the team's captain, says the club should take him off her hands. ${est(p)}.`],
    grounds: [`The groundsman's lad`, `The groundsman's son, ${p.name} (${p.pos}, ${p.age}), has been sneaking onto the pitch at night to practise free kicks against the sprinklers. He's been beating them, which the groundsman says shouldn't be possible. ${est(p)}.`],
    wrongsub: [`He came on by mistake`, `In the club's charity match, ${p.name} (${p.pos}, ${p.age}), a spectator wearing the right colour shirt, was waved on as a substitute by mistake. He scored twice before anyone checked. ${est(p)}.`],
    icecream: [`The ice cream van boy`, `${p.name} (${p.pos}, ${p.age}) works in the ice cream van outside the ground. A loose ball came over the stand on Saturday and he volleyed it straight back in, holding a cone in each hand. Neither one dropped. ${est(p)}.`],
    drone: [`He shot down a drone`, `A drone was spotted hovering over a closed training session. ${p.name} (${p.pos}, ${p.age}), walking his dog past the ground, knocked it out of the sky with one kick from the path. Nobody knows whose it was, and nobody has come to collect it. ${est(p)}.`],
    penalty: [`The half-time penalty challenge`, `${p.name} (${p.pos}, ${p.age}), a fan picked out of the crowd for the half-time penalty challenge, scored all five, top corner every time, then showed some tricks on the way off. The coaches got his details. ${est(p)}.`],
  };
  let [title, body] = T[kind];
  /* (1.2.509) Now and then the same kind of find comes with a stranger story: [title, body, origin]. */
  const n2 = p2 ? p2.name.split(" ")[0] : "his brother", sport = pick(["sheepdog trials", "competitive egg-and-spoon", "underwater hockey", "Morris dancing", "the county tiddlywinks team"]);
  const FUNNY_BASE = new Set(["nan", "lost", "mascot", "window", "dog", "delivery"]);
  const WILD = {
    ballboy: [[`A ball boy with a touch`, `${p.name} (${p.pos}, ${p.age}), one of your ball boys, threw the ball back to your full-back so far and so accurately that it was a better cross than any in the match. The full-back scored from it. ${est(p)}.`, `A ball boy whose throw was the best cross of the match.`], [`A ball boy with a touch`, `${p.name} (${p.pos}, ${p.age}) has been a ball boy for three seasons and has never once given the away side the ball back quickly. The fans love him; the coaches have finally noticed he can also play. ${est(p)}.`, `The ball boy who never gave the away side the ball back quickly.`], [`A ball boy with a touch`, `${p.name} (${p.pos}, ${p.age}), a ball boy, was sent off by the referee for "excessive skill" after flicking a ball back over his own head to the keeper. The crowd chanted his name for ten minutes. ${est(p)}.`, `The only ball boy ever sent off, for excessive skill.`], [[`A ball boy with a touch`, `${p.name} (${p.pos}, ${p.age}), one of your ball boys, was asked to stop doing keepy-ups behind the goal because the crowd were watching him instead of the match. He did it anyway, on one leg, while eating a sandwich. ${est(p)}.`, `A ball boy told off for doing keepy-ups so well the crowd stopped watching the match.`], `A ball boy with a touch`, `${p.name} (${p.pos}, ${p.age}), one of your ball boys, caught a wayward clearance on his chest, flicked it over the away manager's head and volleyed it back to the keeper without the ball touching the ground. The away manager applauded. ${est(p)}.`, `A ball boy who volleyed a clearance back over the away manager's head.`]],
    viral: [[`A kid's video goes viral`, `A clip of ${p.name} (${p.pos}, ${p.age}) scoring from his own garden into the neighbour's paddling pool, over a hedge and a shed, has been watched three million times. The neighbour wants a new pool. ${est(p)}, though some think the hype is running ahead of him.`, `Went viral for scoring over a shed into the neighbour's paddling pool.`], [`A kid's video goes viral`, `${p.name} (${p.pos}, ${p.age}) went viral after his school's sports day: he won the egg-and-spoon race while dribbling a football the whole way. The egg survived. ${est(p)}, though some think the hype is running ahead of him.`, `Went viral for winning the egg-and-spoon race while dribbling a football.`], [`A kid's video goes viral`, `A video of ${p.name} (${p.pos}, ${p.age}) doing kick-ups with a satsuma at a supermarket checkout for six minutes has gone round the world. The supermarket has offered him a sponsorship deal, in satsumas. ${est(p)}, though some think the hype is running ahead of him.`, `Went viral for doing kick-ups with a satsuma at a supermarket checkout.`], [`A kid's video goes viral`, `${p.name} (${p.pos}, ${p.age}) has gone viral for keeping a ball up for forty minutes while waiting for a bus, then getting on the bus still doing it. The driver let him off the fare. ${est(p)}, though some think the hype is running ahead of him.`, `Went viral for keeping a ball up all the way onto a bus.`],
      [`A kid's video goes viral`, `A clip of ${p.name} (${p.pos}, ${p.age}) nutmegging a goat on a family farm has been watched more times than your last ten highlights put together. The goat has its own fan page now. ${est(p)}, though some think the hype is running ahead of him.`, `Went viral for nutmegging a goat.`]],
    convert: [[`A convert from another sport`, `${p.name} (${p.age}) has been the town's darts champion since he was fourteen and only played football in the pub car park. His aim is frightening. The coaches want to make him a ${POS_NAME[p.pos].toLowerCase()}. He's raw: ${est(p)}.`, `Came to football from the darts board in his local pub.`], [`A convert from another sport`, `${p.name} (${p.age}) is the youngest ever winner of the county cheese-rolling, and the coaches reckon anyone who can run down that hill can run up a touchline. They want to make him a ${POS_NAME[p.pos].toLowerCase()}. He's raw: ${est(p)}.`, `Came to football from cheese-rolling.`], [`A convert from another sport`, `${p.name} (${p.age}) was a champion ballroom dancer until his partner moved away. The coaches saw him dance past three defenders in a school kickabout and want to make him a ${POS_NAME[p.pos].toLowerCase()}. He's raw: ${est(p)}.`, `Came to football from ballroom dancing.`], [`A convert from another sport`, `${p.name} (${p.age}) was the county champion at welly-wanging until a coach saw how far he could kick a welly and asked what he could do with a ball. The coaches want to make him a ${POS_NAME[p.pos].toLowerCase()}. He's raw: ${est(p)}.`, `Came to football from welly-wanging, after a coach saw how far he kicked a welly.`], [`A convert from another sport`, `${p.name} (${p.age}) has spent his life on ${sport}, and only kicked a ball for fun. The coaches saw him at a schools athletics day and want to make him a ${POS_NAME[p.pos].toLowerCase()}. Nobody is quite sure what skills will carry over. He's raw: ${est(p)}.`, `Came to football late, from ${sport}.`]],
    reject: [[`Released by ${big ? big.name : "a giant"}`, `${p.name} (${p.pos}, ${p.age}) was released by ${big ? big.name : "a top club"}'s academy after he nutmegged the first-team manager in a charity game. The manager has not forgotten. ${est(p)}.`, `Released by ${big ? big.name : "a top club"} for nutmegging their manager in a charity game.`], [`Released by ${big ? big.name : "a giant"}`, `${p.name} (${p.pos}, ${p.age}) was released by ${big ? big.name : "a top club"}'s academy because, they said, he "smiled too much while playing". He's still smiling. ${est(p)}.`, `Released by ${big ? big.name : "a top club"} for smiling too much while playing.`], [`Released by ${big ? big.name : "a giant"}`, `${p.name} (${p.pos}, ${p.age}) was released by ${big ? big.name : "a top club"}'s academy when his mum complained about the car park. Both sides now admit it got out of hand. ${est(p)}.`, `Released by ${big ? big.name : "a top club"} after his mum fell out with them over the car park.`], [[`Released by ${big ? big.name : "a giant"}`, `${p.name} (${p.pos}, ${p.age}) was released by ${big ? big.name : "a top club"}'s academy for "talking too much". He has talked about it to everyone he's met since, including your coaches, for forty minutes. ${est(p)}.`, `Released by ${big ? big.name : "a top club"} for talking too much; he hasn't stopped since.`], `Released by ${big ? big.name : "a giant"}`, `${p.name} (${p.pos}, ${p.age}) was released by ${big ? big.name : "a top club"}'s academy after a mix-up with his paperwork: they released a different boy with the same name, then lost his file. He's had a point to prove ever since. ${est(p)}.`, `Released by ${big ? big.name : "a top club"} by mistake, in a paperwork mix-up.`]],
    brother: [[`${bro ? bro.name : "A player"}'s little brother`, `${bro ? bro.name : "One of your players"}'s younger brother ${p.name} (${p.pos}, ${p.age}) keeps turning up at training dressed exactly like him, and the coaches have twice picked the wrong one. The wrong one was better both times. ${est(p)}. ${bro ? bro.name.split(" ")[0] : "His brother"} would love to see him at the club; turning him away won't go down well.`, `${bro ? bro.name : "A first-team player"}'s little brother, picked by mistake at training, twice.`], [`${bro ? bro.name : "A player"}'s little brother`, `${bro ? bro.name : "One of your players"} asked the coaches to look at his younger brother ${p.name} (${p.pos}, ${p.age}) "just to stop him going on about it". He hasn't stopped going on about it since. ${est(p)}. ${bro ? bro.name.split(" ")[0] : "His brother"} would love to see him at the club; turning him away won't go down well.`, `${bro ? bro.name : "A first-team player"}'s little brother, who never stops going on about it.`], [`${bro ? bro.name : "A player"}'s little brother`, `${bro ? bro.name : "One of your players"}'s younger brother ${p.name} (${p.pos}, ${p.age}) has been coming to home games to heckle him. The coaches noticed the heckling was very tactically accurate, then watched him play. ${est(p)}. ${bro ? bro.name.split(" ")[0] : "His brother"} would love to see him at the club; turning him away won't go down well.`, `${bro ? bro.name : "A first-team player"}'s little brother, whose heckling was tactically spot on.`], [[`${bro ? bro.name : "A player"}'s little brother`, `${bro ? bro.name : "One of your players"} keeps losing to his younger brother ${p.name} (${p.pos}, ${p.age}) in the back garden and has finally admitted it to the coaches. ${est(p)}. ${bro ? bro.name.split(" ")[0] : "His brother"} would love to see him at the club, if only so he can stop losing at home.`, `${bro ? bro.name : "A first-team player"}'s little brother, who always beat him in the back garden.`], `${bro ? bro.name : "A player"}'s little brother`, `${bro ? bro.name : "One of your players"} has been bringing his younger brother ${p.name} (${p.pos}, ${p.age}) to training because their mum won't let him stay home alone. He's spent the time beating the first team at crossbar challenge. ${est(p)}. ${bro ? bro.name.split(" ")[0] : "His brother"} would love to see him at the club; turning him away won't go down well.`, `${bro ? bro.name : "A first-team player"}'s little brother, who beat the first team at crossbar challenge.`]],
    twins: [[`Twins at the trial`, `${p.name} (${p.pos}) and ${p2 ? p2.name : ""} (${p2 ? p2.pos : ""}), twins aged ${p.age}, turned up to an open trial, and the coaches spent an hour thinking one boy was everywhere at once. They come as a pair: sign both or neither. ${est(p)}; for ${n2}, ${p2 ? `${est20(potEstimate(p2))} (rating now ${r20(p2.ovr)})` : ""}.`, `One of the twins the coaches thought were one boy who was everywhere at once.`], [`Twins at the trial`, `${p.name} (${p.pos}) and ${p2 ? p2.name : ""} (${p2 ? p2.pos : ""}), twins aged ${p.age}, argued with each other for the whole of their trial and both played brilliantly. Their mum says it's always like this. They come as a pair: sign both or neither. ${est(p)}; for ${n2}, ${p2 ? `${est20(potEstimate(p2))} (rating now ${r20(p2.ovr)})` : ""}.`, `One of the twins who argued all through their trial and both played brilliantly.`], [`Twins at the trial`, `${p.name} (${p.pos}) and ${p2 ? p2.name : ""} (${p2 ? p2.pos : ""}), twins aged ${p.age}, have a secret language and used it to run rings round the trial's other team. Nobody else knows what they're saying, including their parents. They come as a pair: sign both or neither. ${est(p)}; for ${n2}, ${p2 ? `${est20(potEstimate(p2))} (rating now ${r20(p2.ovr)})` : ""}.`, `One of the twins with a secret language they use on the pitch.`], [[`Twins at the trial`, `${p.name} (${p.pos}) and ${p2 ? p2.name : ""} (${p2 ? p2.pos : ""}), twins aged ${p.age}, have played in the same team since they were five and have never once passed to each other. They both still stood out at the open trial. They come as a pair: sign both or neither. ${est(p)}; for ${n2}, ${p2 ? `${est20(potEstimate(p2))} (rating now ${r20(p2.ovr)})` : ""}.`, `One of the twins who have never once passed to each other.`], `Twins at the trial`, `${p.name} (${p.pos}) and ${p2 ? p2.name : ""} (${p2 ? p2.pos : ""}), twins aged ${p.age}, swapped shirts at half-time of their trial to confuse the coaches. It worked; both stood out anyway. They come as a pair: sign both or neither. ${est(p)}; for ${n2}, ${p2 ? `${est20(potEstimate(p2))} (rating now ${r20(p2.ovr)})` : ""}.`, `One of the twins who swapped shirts at half-time of their trial.`]],
    bloomer: [[`A late bloomer from Sunday league`, `${p.name} (${p.pos}, 18) is a postman who plays Sunday league and has scored in every game for two years, usually still in his uniform. Nobody has ever got his round finished late. ${est(p)}.`, `A Sunday league goalscorer and postman, who often played in his uniform.`], [`A late bloomer from Sunday league`, `${p.name} (${p.pos}, 18) was spotted when a coach got lost driving to a different game and stopped to ask him for directions. He gave the directions while doing keepy-ups. ${est(p)}.`, `A Sunday league player spotted giving a lost coach directions while doing keepy-ups.`], [`A late bloomer from Sunday league`, `${p.name} (${p.pos}, 18) plays for his dad's Sunday league team, managed from a deckchair. They've won the league three years running and his dad has never once stood up. ${est(p)}.`, `The star of his dad's Sunday league team, managed from a deckchair.`], [[`A late bloomer from Sunday league`, `${p.name} (${p.pos}, 18) only plays Sunday league because his mates needed an eleventh man; he turned up hungover, in jeans, and scored four. He's done it every week since. ${est(p)}.`, `A Sunday league goalscorer who first played in jeans as the eleventh man.`], `A late bloomer from Sunday league`, `${p.name} (${p.pos}, 18) plays Sunday league for a pub team called ${pick(["The Dog & Duck", "Real Ale Madrid", "Inter Ham", "Borussia Teeth", "Sporting Chance"])} and scored forty last season, mostly in borrowed boots two sizes too big. He's been working nights at a bakery. ${est(p)}.`, `A Sunday league goalscorer for a pub team, playing in borrowed boots two sizes too big.`]],
    schools: [[`Schools cup final: decide this week`, `${p.name} (${p.pos}, ${p.age}) scored the winner in the county schools cup final from his own half, then apologised to the other keeper. A rival club's scout was there too: if you don't sign him this week, they will. ${est(p)}.`, `Scored the schools cup final winner from his own half, then said sorry to the keeper.`], [`Schools cup final: decide this week`, `${p.name} (${p.pos}, ${p.age}) played the county schools cup final in goal, at centre-back and up front, because his school only had eleven boys and two were off sick. They won. A rival club's scout was there too: if you don't sign him this week, they will. ${est(p)}.`, `Played the schools cup final in three positions, and won it.`], [`Schools cup final: decide this week`, `${p.name} (${p.pos}, ${p.age}) was the star of the county schools cup final, though his headteacher refereed the first half before anyone noticed. They won anyway. A rival club's scout was there too: if you don't sign him this week, they will. ${est(p)}.`, `The star of a schools cup final half-refereed by his own headteacher.`], [[`Schools cup final: decide this week`, `${p.name} (${p.pos}, ${p.age}) scored a hat-trick in the county schools cup final, then had to be fetched off the pitch by his maths teacher because he had a test. A rival club's scout was there too: if you don't sign him this week, they will. ${est(p)}.`, `Scored a hat-trick in the schools cup final, then left for a maths test.`], `Schools cup final: decide this week`, `${p.name} (${p.pos}, ${p.age}) won the county schools cup final on his own, then took the trophy home on the school minibus and slept with it. A rival club's scout was there too: if you don't sign him this week, they will. ${est(p)}.`, `Won the county schools cup final almost alone, then slept with the trophy.`]],
    penalty: [[`The half-time penalty challenge`, `${p.name} (${p.pos}, ${p.age}), picked from the crowd for the half-time penalty challenge, scored all five, then took one more for the mascot, who missed. The coaches got his details. ${est(p)}.`, `A fan who scored all five half-time penalties, and one for the mascot.`], [`The half-time penalty challenge`, `${p.name} (${p.pos}, ${p.age}) was picked from the crowd for the half-time penalty challenge as a joke by his mates. He scored all five, each one in a different corner, and the joke is now on them. The coaches got his details. ${est(p)}.`, `Put up for the half-time penalty challenge as a joke by his mates; scored all five.`], [`The half-time penalty challenge`, `${p.name} (${p.pos}, ${p.age}) scored all five in the half-time penalty challenge in flip-flops, having lost a shoe in the queue for the toilets. The coaches got his details. ${est(p)}.`, `A fan who scored all five half-time penalties in flip-flops.`], [[`The half-time penalty challenge`, `${p.name} (${p.pos}, ${p.age}), picked from the crowd for the half-time penalty challenge, scored all five with his weaker foot, then told your keeper which way he'd go each time. He went that way each time. The coaches got his details. ${est(p)}.`, `A fan who scored all five half-time penalties after telling the keeper where each one was going.`], `The half-time penalty challenge`, `${p.name} (${p.pos}, ${p.age}), picked from the crowd for the half-time penalty challenge, scored all five while still holding his pie. He didn't drop a crumb. The coaches got his details. ${est(p)}.`, `A fan who scored all five half-time penalties without putting his pie down.`]],
    nan: [[`His nan wrote in. Again.`, `${p.name} (${p.pos}, ${p.age})'s nan has phoned the club so often that the receptionist knows her by name and sends her a Christmas card. The coaches finally went to watch him. She was right. ${est(p)}.`, `Signed after his nan rang the club so often the receptionist sends her a Christmas card.`], [`His nan wrote in. Again.`, `${p.name} (${p.pos}, ${p.age})'s nan knitted the head of youth a scarf with "SIGN MY GRANDSON" on it and posted it to him. He wore it to watch the lad, and she was right. ${est(p)}.`, `Signed after his nan knitted the head of youth a scarf saying "SIGN MY GRANDSON".`], [`His nan wrote in. Again.`, `${p.name} (${p.pos}, ${p.age})'s nan took out an advert in the local paper about him. Then another. Then a full page. The coaches went to watch him to stop the adverts. She was right. ${est(p)}.`, `Signed after his nan took out a full-page advert in the local paper.`], [`His nan wrote in. Again.`, `${p.name} (${p.pos}, ${p.age})'s nan turned up at the training ground with a flask of tea and a folding chair and said she'd wait until someone watched him. She waited four hours. She was right. ${est(p)}.`, `Signed after his nan sat outside the training ground with a flask until someone watched him.`]],
    lost: [[`He came to the wrong trial`, `${p.name} (${p.pos}, ${p.age}) turned up at your training ground thinking it was his dentist's. By the time he'd worked it out he'd played forty minutes and scored twice. He still needs a filling. ${est(p)}.`, `Came to the training ground thinking it was his dentist's, and scored twice.`], [`He came to the wrong trial`, `${p.name} (${p.pos}, ${p.age}) came for a trial at your rivals, followed the wrong signs and ended up at yours. He's decided he likes it better here. ${est(p)}.`, `Came for a trial at your rivals, followed the wrong signs, and stayed.`], [`He came to the wrong trial`, `${p.name} (${p.pos}, ${p.age}) was delivering a parcel to the training ground, got waved into a session by a coach who thought he was a triallist, and was the best player there. The parcel was for the coach. ${est(p)}.`, `Delivering a parcel to the training ground, got waved into a session by mistake.`], [`He came to the wrong trial`, `${p.name} (${p.pos}, ${p.age}) thought he'd signed up for a cookery course and came to the training ground in an apron. He played in it, too, and was the best on the pitch. ${est(p)}.`, `Came to the training ground for a cookery course, and played in his apron.`]],
    mascot: [[`The lad inside the mascot`, `The club mascot, it turns out, is ${p.name} (${p.pos}, ${p.age}). He beat three of the away side's players in the pre-match warm-up, by accident, while waving to the crowd. ${est(p)}. The fans want him signed.`, `The lad inside the mascot, who beat three away players in the warm-up by accident.`], [`The lad inside the mascot`, `${p.name} (${p.pos}, ${p.age}), inside the mascot costume, won the half-time crossbar challenge against the away side's mascot so convincingly that the other mascot asked for a rematch. ${est(p)}. The fans want him signed.`, `The lad inside the mascot, who thrashed the away mascot at crossbar challenge.`], [`The lad inside the mascot`, `${p.name} (${p.pos}, ${p.age}) has been the club mascot for a year. The coaches only realised he could play when the costume's head came off during a half-time kickabout and he kept going, scoring with it in one hand. ${est(p)}. The fans want him signed.`, `The lad inside the mascot, who scored with the costume's head in one hand.`], [`The lad inside the mascot`, `${p.name} (${p.pos}, ${p.age}), inside the mascot costume, headed the ball back on to the pitch from the stands during the match, straight to your striker, who scored. The goal stood. ${est(p)}. The fans want him signed.`, `The lad inside the mascot, who headed the ball out of the stand for an assist.`]],
    window: [[`He smashed the chairman's window`, `${p.name} (${p.pos}, ${p.age}) put a shot through the windscreen of the chairman's car in the car park, from forty yards, on the volley. The chairman wants it paid for; the coaches want his details. ${est(p)}.`, `Volleyed a ball through the chairman's windscreen from forty yards.`], [`He smashed the chairman's window`, `${p.name} (${p.pos}, ${p.age}) has smashed three windows in the club shop this year, each from further away. The shop manager asked the coaches to do something about him. They signed him. ${est(p)}.`, `Smashed three club shop windows in a year, each from further away.`], [`He smashed the chairman's window`, `${p.name} (${p.pos}, ${p.age}) kicked a ball onto the roof of the main stand from the street outside, then climbed up to get it, then kicked it down to the groundsman. The groundsman caught it. ${est(p)}.`, `Kicked a ball onto the main stand roof from the street outside.`], [`He smashed the chairman's window`, `${p.name} (${p.pos}, ${p.age}) took out the scoreboard with a shot from the car park during an away fixture, which is why the final score was never shown. The coaches measured the distance. ${est(p)}.`, `Knocked out the scoreboard with a shot from the car park.`]],
    dog: [[`He outran a loose dog`, `${p.name} (${p.pos}, ${p.age}) chased a dog that had stolen the match ball across two pitches and a car park, and got the ball back. The dog has been released without charge. ${est(p)}.`, `Chased down a dog that had stolen the match ball.`], [`He outran a loose dog`, `${p.name} (${p.pos}, ${p.age}) walks six dogs at once for pocket money and has done it at a sprint for years. The fitness coach saw him go past the training ground and couldn't believe it. ${est(p)}.`, `A dog walker who walks six dogs at a sprint.`], [`He outran a loose dog`, `${p.name} (${p.pos}, ${p.age}) won the town's fun run against a greyhound, who had entered by mistake. The greyhound's owner wants a rematch. ${est(p)}.`, `Beat a greyhound in the town fun run.`], [`He outran a loose dog`, `${p.name} (${p.pos}, ${p.age}) chased a seagull that stole his chips the full length of the seafront and got them back. The fitness coach was there and timed it. ${est(p)}.`, `Ran down a seagull that had stolen his chips.`]],
    delivery: [[`The takeaway delivery rider`, `${p.name} (${p.pos}, ${p.age}), a delivery rider, cycled past the training ground with a pizza in one hand and volleyed a stray ball back into the net with the other foot. The pizza was fine. ${est(p)}.`, `A delivery rider who volleyed a stray ball into the net while holding a pizza.`], [`The takeaway delivery rider`, `${p.name} (${p.pos}, ${p.age}) delivers the first team's takeaways after away games and keeps getting there before the team bus. The coaches have checked: he's on a bike. ${est(p)}.`, `A delivery rider who beat the team bus home on his bike.`], [`The takeaway delivery rider`, `${p.name} (${p.pos}, ${p.age}), on his delivery round, joined in a kickabout in the park for two minutes, scored twice, then cycled off to finish the round. A coach on the bench followed him for a mile. ${est(p)}.`, `A delivery rider who scored twice in a park kickabout mid-round.`], [`The takeaway delivery rider`, `${p.name} (${p.pos}, ${p.age}) has delivered to the head of youth's house twice a week for a year, and always arrives by flicking the bag over the gate onto the doorstep. Nothing has ever spilled. ${est(p)}.`, `A delivery rider who flicks the bag over the gate onto the doorstep without spilling.`]],
  };
  for (const k in WILD) WILD[k] = WILD[k].flatMap(e => Array.isArray(e[0]) ? [e[0], e.slice(1)] : [e]);  /* (1.2.512) a story nested inside the next one's brackets is lifted out */
  /* (1.2.516) More of each: twenty a kind (the lighter kinds count their first story as one of the twenty). */
  const W_ = `${p.name} (${p.pos}, ${p.age})`, E_ = est(p), POS_ = POS_NAME[p.pos].toLowerCase(), BIG_ = big ? big.name : "a top club",
    B_ = bro ? bro.name : "One of your players", bb_ = bro ? bro.name.split(" ")[0] : "his brother", B1_ = bro ? bro.name.split(" ")[0] : "His brother",
    TW_ = `${p.name} (${p.pos}) and ${p2 ? p2.name : ""} (${p2 ? p2.pos : ""}), twins aged ${p.age}`, E2_ = p2 ? `for ${n2}, ${est20(potEstimate(p2))} (rating now ${r20(p2.ovr)})` : "";
  const WILD2 = {
    ballboy: [[T.ballboy[0], `${W_} has been a ball boy so long the players ask him for advice. Last week he told your striker to go near post. He scored. ${E_}.`, `A ball boy whose tip to the striker won a match.`], [T.ballboy[0], `${W_} caught a clearance on his chest behind the goal, flicked it over his head and volleyed it back to the keeper without getting off his stool. ${E_}.`, `A ball boy who returned a clearance without getting off his stool.`], [T.ballboy[0], `${W_} kept the ball up behind the goal for so long while the physio was on that the referee booked him for time-wasting. ${E_}.`, `A ball boy booked for time-wasting while keeping the ball up.`], [T.ballboy[0], `${W_} has been a ball boy for three seasons and has never once given the away side the ball back quickly. The fans love him for it; the coaches love his first touch. ${E_}.`, `The ball boy who never gave the away side the ball back quickly.`], [T.ballboy[0], `${W_} took a corner by mistake during a home game. The referee let it stand, and your centre-back headed it in. ${E_}.`, `A ball boy who took a corner by mistake, and set up a goal.`], [T.ballboy[0], `${W_}, a ball boy, was hit on the head by a wayward shot, didn't flinch, and cushioned it straight to the throw-in taker. The physio checked him over; the coaches checked his date of birth. ${E_}.`, `A ball boy who cushioned a shot with his head and didn't flinch.`], [T.ballboy[0], `${W_} has a towel for the away side's long throws, which he uses to dry the ball and then, somehow, make it wetter. The coaches like his technique with a real ball even more. ${E_}.`, `A ball boy who made the ball wetter for the away side's long throws.`], [T.ballboy[0], `${W_} was asked to stop warming up behind the goal because the away keeper kept watching him instead of the game. ${E_}.`, `A ball boy the away keeper couldn't stop watching.`], [T.ballboy[0], `${W_} was sent to fetch the ball from the river behind the ground. He came back twenty minutes later with the ball, three others and a fishing rod. ${E_}.`, `A ball boy who came back from the river with four balls and a fishing rod.`], [T.ballboy[0], `${W_} has been sent off twice as a ball boy for celebrating goals more than the players. The coaches like the passion, and the left foot. ${E_}.`, `A ball boy sent off twice for celebrating goals.`], [T.ballboy[0], `${W_} rolled the ball back to the away keeper so slowly that it stopped halfway, then chipped it over him into the net when he came for it. It didn't count. The coaches still want him. ${E_}.`, `A ball boy who chipped the away keeper from the touchline.`], [T.ballboy[0], `${W_} juggled a ball behind the goal through a whole penalty shoot-out and never once looked up. He'd like to know who won. ${E_}.`, `A ball boy who juggled through a whole penalty shoot-out.`], [T.ballboy[0], `${W_} has been a ball boy since he was six and keeps a notebook on every player who has played at your ground. The scouts have asked to borrow it. ${E_}.`, `A ball boy whose notebook on every player impressed the scouts.`], [T.ballboy[0], `${W_} stopped a goal-bound shot at a youth game because he thought it was going out. It wasn't. He has been banned from ball-boying and invited to train. ${E_}.`, `A ball boy who saved a shot by accident and was banned from ball-boying.`], [T.ballboy[0], `${W_} got a ball down off the stand roof with one kick from the pitch, then knocked a second one down with the first. ${E_}.`, `A ball boy who kicked two balls off the stand roof at once.`], [T.ballboy[0], `${W_} warmed up with the first team by mistake because nobody told him not to. He was the only one the manager praised. ${E_}.`, `A ball boy who warmed up with the first team by mistake, and was the only one praised.`]],
    viral: [[T.viral[0], `A video of ${W_} keeping a ball up on a unicycle all the way down the high street has been watched two million times. The council would like a word. ${E_}, though some think the hype is running ahead of him.`, `Went viral keeping a ball up on a unicycle down the high street.`], [T.viral[0], `A clip of ${W_} bending a free kick round his mum while she hung out the washing has gone round the world. The washing was untouched. ${E_}, though some think the hype is running ahead of him.`, `Went viral bending a free kick round his mum hanging out the washing.`], [T.viral[0], `${W_} scored a bicycle kick at his cousin's wedding, in a suit, and the clip has more views than the first dance. ${E_}, though some think the hype is running ahead of him.`, `Went viral for a bicycle kick at his cousin's wedding.`], [T.viral[0], `A clip of ${W_} hitting the crossbar a hundred times in a row has been watched by millions. His dad can be seen falling asleep in the background at about sixty. ${E_}, though some think the hype is running ahead of him.`, `Went viral hitting the crossbar a hundred times in a row.`], [T.viral[0], `A video of ${W_} dribbling past four stewards at a charity match has been shared everywhere. The stewards have asked for a rematch. ${E_}, though some think the hype is running ahead of him.`, `Went viral dribbling past four stewards at a charity match.`], [T.viral[0], `A clip of ${W_} on the beach, heading away a seagull's stolen bag of chips and volleying it into a bin, has been watched four million times. The seagull has not commented. ${E_}, though some think the hype is running ahead of him.`, `Went viral volleying a seagull's stolen chips into a bin.`], [T.viral[0], `A video of ${W_} hitting a rabona into a supermarket trolley from the top of a car park has gone viral. The supermarket has used it in an advert without asking. ${E_}, though some think the hype is running ahead of him.`, `Went viral for a rabona into a supermarket trolley.`], [T.viral[0], `${W_} kept a satsuma up for an hour during a school fire drill, and the clip has been everywhere. The fire brigade gave him a round of applause. ${E_}, though some think the hype is running ahead of him.`, `Went viral keeping a satsuma up through a school fire drill.`], [T.viral[0], `A clip of ${W_} beating his PE teacher one-on-one eleven times in a row has been watched by millions. The teacher has taken early retirement. ${E_}, though some think the hype is running ahead of him.`, `Went viral beating his PE teacher eleven times in a row.`], [T.viral[0], `A video of ${W_} scoring direct from a corner in a snowstorm has gone viral, mostly because nobody could see it happen until the replay. ${E_}, though some think the hype is running ahead of him.`, `Went viral scoring from a corner in a snowstorm.`], [T.viral[0], `A clip of ${W_} passing a ball through the letterbox of a house across the road has been watched two million times. The neighbours have now had nine footballs delivered. ${E_}, though some think the hype is running ahead of him.`, `Went viral passing a ball through a neighbour's letterbox.`], [T.viral[0], `His grandad filmed ${W_} curling a ball round a lamppost into a bin, upright, with a thumb over half the screen. Three million views anyway. ${E_}, though some think the hype is running ahead of him.`, `Went viral in his grandad's very shaky video.`], [T.viral[0], `A clip of ${W_} nutmegging the mayor at the opening of a new park has been everywhere. The mayor took it well; the mayor's wife did not. ${E_}, though some think the hype is running ahead of him.`, `Went viral for nutmegging the mayor.`], [T.viral[0], `A video of ${W_} taking free kicks against a wall of garden gnomes has gone viral. He hasn't hit a gnome yet. ${E_}, though some think the hype is running ahead of him.`, `Went viral taking free kicks over a wall of garden gnomes.`], [T.viral[0], `A clip of ${W_} keeping a ball up on a pedalo for the whole length of the boating lake has been watched millions of times. The pedalo did not survive. ${E_}, though some think the hype is running ahead of him.`, `Went viral juggling a ball on a sinking pedalo.`]],
    convert: [[T.convert[0], `${p.name} (${p.age}) is the county's welly-wanging champion, with a throw nobody has come close to. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from welly-wanging.`], [T.convert[0], `${p.name} (${p.age}) has spent five years cheese-rolling and has never once been caught on the way down the hill. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from cheese-rolling.`], [T.convert[0], `${p.name} (${p.age}) is the national under-18 conker champion, with wrists like steel. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from competitive conkers.`], [T.convert[0], `${p.name} (${p.age}) has been the star of his school's water polo team and keeps asking where the water is. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from water polo, and still asks where the water is.`], [T.convert[0], `${p.name} (${p.age}) has played the bagpipes in a marching band since he was nine, so his lungs are enormous. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from a bagpipe band.`], [T.convert[0], `${p.name} (${p.age}) is a champion ballroom dancer with the best footwork the coaches have ever seen. He has asked whether he can wear sequins. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from ballroom dancing.`], [T.convert[0], `${p.name} (${p.age}) does sheepdog trials, and is the only competitor who runs instead of the dog. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from sheepdog trials, where he did the running.`], [T.convert[0], `${p.name} (${p.age}) is a schools chess champion who only took up football to annoy his chess coach. He sees every move coming. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from chess, to annoy his chess coach.`], [T.convert[0], `${p.name} (${p.age}) is a competitive pie eater who took up football to burn it off. He's surprisingly quick. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from competitive pie eating.`], [T.convert[0], `${p.name} (${p.age}) was a jockey until he grew too tall, and has the balance of a cat. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football after growing too tall to be a jockey.`], [T.convert[0], `${p.name} (${p.age}) is a county rock-paper-scissors champion who reads opponents like a book. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from competitive rock-paper-scissors.`], [T.convert[0], `${p.name} (${p.age}) is a trampolinist who jumps higher than any centre-back the coaches have seen. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from trampolining.`], [T.convert[0], `${p.name} (${p.age}) throws the javelin for the county, and the coaches have seen his long throws. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from the javelin.`], [T.convert[0], `${p.name} (${p.age}) has won the town's pancake race six years running, carrying a frying pan the whole way. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from the town pancake race.`], [T.convert[0], `${p.name} (${p.age}) was a rower who wanted a sport where he could face the way he was going. The coaches want to make him a ${POS_}. He's raw: ${E_}.`, `Came to football from rowing, to face the right way.`]],
    reject: [[T.reject[0], `${W_} was released by ${BIG_}'s academy because he kept beating the coach's son. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy for beating the coach's son.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy after he scored an own goal in a trial, on purpose, to see if anyone was paying attention. Nobody was. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy after an own goal, on purpose, that nobody noticed.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy because their scouts mixed his file up with a boy of the same name who plays the tuba. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy after a mix-up with a tuba player of the same name.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy for turning up to a trial in his school shoes and scoring four. They said it showed a lack of preparation. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy for scoring four in his school shoes.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy after he asked the academy director whether he had ever played. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy for asking the director if he'd ever played.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy for being too short, too slow and too quiet. He has since grown, sped up, and won't stop talking. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy for being too short, slow and quiet. He's none of those now.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy after he nutmegged the academy director's dog. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy for nutmegging the director's dog.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy because a computer said no. Their analysts rated him below a boy who has since taken up golf. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy because a computer said no.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy for eating the first team's pre-match pasta. All of it. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy for eating the first team's pre-match pasta.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy because he kept turning up a day early. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy for turning up a day early, every time.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy after laughing during the manager's team talk. It was a very funny team talk. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy for laughing in a team talk.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy when his release letter went to the wrong boy. Nobody ever corrected it, and now he doesn't want to go back. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy by a letter meant for someone else.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy because they said his left foot was only for standing on. It scored eleven goals for his school this season. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy because his left foot was "only for standing on".`], [T.reject[0], `${W_} was released by ${BIG_}'s academy after he beat their best academy player in a race, in flip-flops. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy after beating their best boy in a race in flip-flops.`], [T.reject[0], `${W_} was released by ${BIG_}'s academy for calling the head coach "sir" in a sarcastic voice. He says it wasn't sarcastic. Nobody believes him. He has a point to prove. ${E_}.`, `Released by ${BIG_}'s academy for a sarcastic "sir".`]],
    brother: [[T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) once came to training in ${bb_}'s kit, sat on the bench, and was brought on in a practice game before anyone noticed. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, who came on in a practice game wearing his brother's kit.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) has been nicking ${bb_}'s boots for years. They fit him better. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, who has always nicked his brother's boots.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) beat ${bb_} at keepie-uppies, then at a race, then at a penalty shoot-out in the car park. His brother has asked the coaches to stop watching. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, who beat his brother at everything in the car park.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) has been doing ${bb_}'s fitness tests for him on the app. The numbers were too good to be true. They were true, just not his brother's. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, who did his brother's fitness tests for him.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) is the reason ${bb_} is always late: he won't get out of the car until he has done 500 keepie-uppies. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, who won't leave the car until he's done 500 keepie-uppies.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) gives ${bb_} a mark out of ten after every game, and the coaches have started to agree with him. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, who marks his brother out of ten after every game.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) wrote to the manager to say he's the better brother. The coaches went to watch. He might be. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, who wrote in to say he's the better brother.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) turns up to every game in a homemade shirt with his own name on the back. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, who wears a homemade shirt with his own name on it.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) ran onto the pitch to celebrate ${bb_}'s goal at a friendly, and got a touch on the ball on the way back. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, who ran onto the pitch to celebrate, and got a touch.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) was left at the training ground by mistake and joined in a session until the family came back for him. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, left at the training ground by mistake.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) has a better haircut, better boots and, the coaches think, a better left foot than ${bb_}. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, with a better haircut, boots and left foot than his brother.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) was a ball boy last week and only ever threw the ball to ${bb_}. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, who, as a ball boy, only threw the ball to his brother.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) does ${bb_}'s goal celebrations in the stand, better, and the crowd now cheer his. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, whose celebrations in the stand got more cheers than the goals.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) cleans ${bb_}'s boots for pocket money and has been wearing them in for him. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, who wears his brother's boots in for him.`], [T.brother[0], `${B_}'s younger brother ${p.name} (${p.pos}, ${p.age}) sends ${bb_} tactical notes before every game, and the manager has used two of them. ${E_}. ${B1_} would love to see him at the club; turning him away won't go down well.`, `${B_}'s little brother, whose tactical notes the manager has used.`]],
    twins: [[T.twins[0], `${TW_}, swapped shirts at half-time of their trial, and the coaches only noticed because the left winger was suddenly right-footed. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who swapped shirts at half-time of their trial.`], [T.twins[0], `${TW_}, finish each other's sentences and, it seems, each other's one-twos. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who finish each other's one-twos.`], [T.twins[0], `${TW_}, turned up to the trial in identical boots, identical haircuts and opposite moods. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who came to the trial in opposite moods.`], [T.twins[0], `${TW_}, have never been in the same room without arguing, except on a pitch. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who only stop arguing on a pitch.`], [T.twins[0], `${TW_}, were each told they had failed the trial, and each went home and told the other they'd passed. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who each told the other they'd passed.`], [T.twins[0], `${TW_}, both claim to be the older one. Their mum says it was twelve minutes and won't say which way. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who both claim to be the older one.`], [T.twins[0], `${TW_}, turned up to the trial with matching sweatbands and a matching sulk, and scored a goal each from the other's cross. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who scored from each other's crosses at their trial.`], [T.twins[0], `${TW_}, got lost on the way to the trial in opposite directions and arrived from either end of the pitch at exactly the same time. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who arrived at their trial from opposite ends at the same moment.`], [T.twins[0], `${TW_}, played the trial in different positions, because neither would let the other play the one he wanted. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who wouldn't share a position.`], [T.twins[0], `${TW_}, arrived at the trial on a tandem and left on it, after scoring twice each. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who arrived at the trial on a tandem.`], [T.twins[0], `${TW_}, took a penalty together at the trial, one running up and the other striking it. The referee had no rule for it. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who took a penalty together.`], [T.twins[0], `${TW_}, played on opposite sides at the trial, and it finished 4-4: each scored all four. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who scored all four each in a 4-4 trial.`], [T.twins[0], `${TW_}, tossed a coin to decide who would go to the trial. They both went anyway. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who tossed a coin over the trial, then both went.`], [T.twins[0], `${TW_}, share one phone, one pair of shin pads and, the coaches think, one brain. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who share one phone, one pair of shin pads and one brain.`], [T.twins[0], `${TW_}, were taken for one player by the scout, who wrote a glowing report on a boy who "never stopped running". They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who the scout thought was one boy who never stopped running.`], [T.twins[0], `${TW_}, cut their own hair before the trial so the coaches could tell them apart. It hasn't helped. They come as a pair: sign both or neither. ${E_}; ${E2_}.`, `One of the twins who cut their hair so they could be told apart. It didn't help.`]],
    bloomer: [[T.bloomer[0], `${p.name} (${p.pos}, 18) is a milkman who plays Sunday league and has scored at every ground on his round. ${E_}.`, `A Sunday league goalscorer and milkman.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) drives his Sunday league team's minibus and still scores two a game. ${E_}.`, `A Sunday league goalscorer who drives the team minibus.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) works in the chip shop and has scored more Sunday league goals than the shop sells pies. ${E_}.`, `A Sunday league goalscorer from the chip shop.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) only started playing two years ago, when his mates were one short. He hasn't missed a game since, or the target. ${E_}.`, `Started playing when his mates were one short, and never stopped scoring.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) is a trainee hairdresser who has scored 60 Sunday league goals and cut half the league's hair. ${E_}.`, `A Sunday league goalscorer who cuts half the league's hair.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) plays Sunday league in goalkeeper gloves because he likes the feel. He is not a goalkeeper. ${E_}.`, `A Sunday league outfielder who plays in goalkeeper gloves.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) was spotted by a scout who had gone to the wrong game. ${E_}.`, `Spotted by a scout who'd gone to the wrong game.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) is a scaffolder who heads the ball as if it has been dropped from a great height. ${E_}.`, `A Sunday league scaffolder who heads everything.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) was cut from his school team three times and has scored against all three coaches since. ${E_}.`, `Cut from his school team three times.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) plays Sunday league in shin pads knitted by his gran and is the league's top scorer. ${E_}.`, `The Sunday league top scorer in knitted shin pads.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) is a window cleaner with a great head for heights, and an even better one for crosses. ${E_}.`, `A window cleaner with a head for crosses.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) works nights at a bakery and turns up to Sunday league with flour on his boots. He scored 41 this season. ${E_}.`, `A night-shift baker who scored 41 in Sunday league.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) only started playing Sunday league to get out of peeling potatoes for the roast. Now his mum comes to every game. ${E_}.`, `Took up Sunday league to get out of peeling the potatoes.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) grew eight inches in a year and has only just found out where his feet are. Once he finds them, he's very good. ${E_}.`, `Grew eight inches in a year and found his feet.`], [T.bloomer[0], `${p.name} (${p.pos}, 18) plays for a Sunday league side made up of his uncles, and is the only one who can still run. ${E_}.`, `The only one who can run in a Sunday league side of his uncles.`]],
    schools: [[T.schools[0], `${W_} played the county schools cup final with his arm in a sling and scored twice. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Scored twice in the schools cup final with his arm in a sling.`], [T.schools[0], `${W_} scored a hat-trick in the county schools cup final, then left early for a maths exam. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Left the schools cup final early for a maths exam, after a hat-trick.`], [T.schools[0], `${W_} won the county schools cup final on penalties after taking all five for his side, because nobody else would. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Took all five penalties in the schools cup final.`], [T.schools[0], `${W_} played the county schools cup final in borrowed boots two sizes too big and still beat everyone. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Won the schools cup final in boots two sizes too big.`], [T.schools[0], `${W_} scored direct from a corner in the county schools cup final, and says it was a cross. Nobody believes him. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Scored from a corner in the schools cup final. He says it was a cross.`], [T.schools[0], `${W_} ran the county schools cup final even though the referee was the other school's head teacher. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Won the schools cup final against the other side's head teacher, refereeing.`], [T.schools[0], `${W_} scored the winner in the county schools cup final and celebrated with the school dance routine. Badly. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Scored the schools cup final winner, and danced badly.`], [T.schools[0], `${W_} played in goal and up front at the same time in the county schools cup final after the keeper went off sick. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Played in goal and up front in the schools cup final.`], [T.schools[0], `${W_} won the county schools cup final after his PE teacher told him he would never make it. The teacher cheered loudest. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Proved his PE teacher wrong in the schools cup final.`], [T.schools[0], `${W_} missed the bus to the county schools cup final and ran there. He arrived at kick-off and was still the best player. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Ran to the schools cup final after missing the bus.`], [T.schools[0], `${W_} scored an overhead kick in the county schools cup final in front of the girl he's been trying to impress. She was looking at her phone. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Scored an overhead kick in the schools cup final, unseen by the one person he hoped would see it.`], [T.schools[0], `${W_} was so good in the county schools cup final that the other side's coach asked to see his birth certificate. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `So good in the schools cup final they checked his birth certificate.`], [T.schools[0], `${W_} scored four in the county schools cup final, then apologised to each defender in turn. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Scored four in the schools cup final, and said sorry to every defender.`], [T.schools[0], `${W_} won the county schools cup final and the school spelling bee on the same day. He spelt "nutmeg" correctly. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Won the schools cup final and the spelling bee on the same day.`], [T.schools[0], `${W_} played the whole county schools cup final with his laces undone and his mum shouting about it. A rival club's scout was there too: if you don't sign him this week, they will. ${E_}.`, `Won the schools cup final with his laces undone.`]],
    penalty: [[T.penalty[0], `${W_}, picked from the crowd for the half-time penalty challenge, took his run-up from the halfway line and still scored all five. The coaches got his details. ${E_}.`, `A fan who scored all five half-time penalties from a halfway-line run-up.`], [T.penalty[0], `${W_}, picked for the half-time penalty challenge, scored all five, then went in goal for the next fan and saved all five of his. The coaches got his details. ${E_}.`, `A fan who scored five half-time penalties and saved five more.`], [T.penalty[0], `${W_}, a fan dressed as a banana, scored all five half-time penalties without the costume coming off. The coaches got his details. ${E_}.`, `A fan dressed as a banana who scored all five half-time penalties.`], [T.penalty[0], `${W_}, picked for the half-time penalty challenge, took them with his eyes shut "to make it fair" and scored all five. The coaches got his details. ${E_}.`, `A fan who scored all five half-time penalties with his eyes shut.`], [T.penalty[0], `${W_}, picked for the half-time penalty challenge, scored all five with his left foot, then told the announcer he's right-footed. The coaches got his details. ${E_}.`, `A fan who scored all five half-time penalties with his weaker foot.`], [T.penalty[0], `${W_}, picked by mistake for the half-time penalty challenge (they read out the wrong seat number), scored all five anyway. The coaches got his details. ${E_}.`, `A fan picked by mistake for the penalty challenge, who scored all five.`], [T.penalty[0], `${W_}, picked for the half-time penalty challenge, scored all five a different way, including a backheel. The coaches got his details. ${E_}.`, `A fan who scored five half-time penalties five different ways.`], [T.penalty[0], `${W_}, picked for the half-time penalty challenge, scored all five in flip-flops, and lost one flip-flop in the net. The coaches got his details. ${E_}.`, `A fan who scored all five half-time penalties in flip-flops.`], [T.penalty[0], `${W_}, won the half-time penalty challenge and its prize, a curry for two. He has asked whether he can swap it for a trial. The coaches got his details. ${E_}.`, `A fan who swapped his penalty challenge prize for a trial.`], [T.penalty[0], `${W_}, picked for the half-time penalty challenge, chipped all five, and the keeper (a club director) has stepped down from the job. The coaches got his details. ${E_}.`, `A fan who chipped all five half-time penalties past a director.`], [T.penalty[0], `${W_}, picked for the half-time penalty challenge, scored all five, then signed autographs on the way back to his seat. Nobody had asked. The coaches got his details. ${E_}.`, `A fan who scored five half-time penalties and signed autographs nobody asked for.`], [T.penalty[0], `${W_}, picked for the half-time penalty challenge, scored all five, then told the coaches he'd only come for the pies. The coaches got his details. ${E_}.`, `A fan who scored five half-time penalties and had only come for the pies.`], [T.penalty[0], `${W_}, had won the half-time penalty challenge so often this season that the club stopped picking him. He sneaked back in wearing his mum's coat. The coaches got his details. ${E_}.`, `A fan who won the penalty challenge so often he needed a disguise.`], [T.penalty[0], `${W_}, picked for the half-time penalty challenge, hit the crossbar on purpose with the first four, then scored the fifth in off the bar. The coaches got his details. ${E_}.`, `A fan who hit the bar four times on purpose, then scored off it.`], [T.penalty[0], `${W_}, picked for the half-time penalty challenge, scored all five while the away fans sang at him, then bowed to them. The coaches got his details. ${E_}.`, `A fan who scored five half-time penalties and bowed to the away end.`], [T.penalty[0], `${W_}, picked for the half-time penalty challenge, beat the club mascot in goal five times, then nutmegged him on the way off. The coaches got his details. ${E_}.`, `A fan who scored five past the mascot, then nutmegged him.`]],
    nan: [[T.nan[0], `${W_}'s nan knitted a scarf in the club colours with "SIGN HIM" on it and posted it to the chairman. The coaches went to watch. She was right. ${E_}.`, `Signed after his nan posted the chairman a scarf saying "SIGN HIM".`], [T.nan[0], `${W_}'s nan turned up at the training ground with a flask and a folding chair and refused to leave until somebody watched him play. She was right. ${E_}.`, `Signed after his nan camped at the training ground with a flask and a folding chair.`], [T.nan[0], `${W_}'s nan rang the local radio phone-in every week to say he should be in the team, until the coaches went to see. She was right. ${E_}.`, `Signed after his nan rang the local radio every week about him.`], [T.nan[0], `${W_}'s nan baked the coaches a cake with his name piped on top. The cake was excellent, so they went to watch him. She was right. ${E_}.`, `Signed after his nan baked the coaches a cake with his name on it.`], [T.nan[0], `${W_}'s nan got up a petition at the bingo hall: 312 signatures, most of them from the bingo hall. The coaches went to watch. She was right. ${E_}.`, `Signed after his nan got up a petition at the bingo hall.`], [T.nan[0], `${W_}'s nan sent the club a DVD of his best goals, narrated by her, with a lot of shouting. The coaches went to watch. She was right. ${E_}.`, `Signed after his nan sent in a DVD of his goals, narrated by her.`], [T.nan[0], `${W_}'s nan stood outside the ground with a placard for three home games. Nobody could read it, but everyone got the idea. The coaches went to watch. She was right. ${E_}.`, `Signed after his nan stood outside the ground with a placard.`], [T.nan[0], `${W_}'s nan emailed the club 47 times, all in capitals, all signed "His Nan". The coaches went to watch. She was right. ${E_}.`, `Signed after his nan emailed the club 47 times in capitals.`], [T.nan[0], `${W_}'s nan got her whole aqua aerobics class to write in. The coaches went to watch. She was right. ${E_}.`, `Signed after his nan got her aqua aerobics class to write in.`], [T.nan[0], `${W_}'s nan told the academy coach she taught him everything, then showed him a Cruyff turn. The coaches went to watch the grandson too. She was right. ${E_}.`, `Signed after his nan showed the academy coach a Cruyff turn.`], [T.nan[0], `${W_}'s nan followed the head of youth round the supermarket until he agreed to come and watch a game. She was right. ${E_}.`, `Signed after his nan followed the head of youth round the supermarket.`], [T.nan[0], `${W_}'s nan sent a letter, a photo and a pork pie. The coaches aren't sure which one worked, but they went to watch. She was right. ${E_}.`, `Signed after his nan sent in a letter, a photo and a pork pie.`], [T.nan[0], `${W_}'s nan wrote to the chairman's wife instead, which worked much faster. The coaches went to watch. She was right. ${E_}.`, `Signed after his nan wrote to the chairman's wife.`], [T.nan[0], `${W_}'s nan made a 300-page scrapbook of every goal he has scored since he was five and dropped it at reception. The coaches went to watch. She was right. ${E_}.`, `Signed after his nan left a 300-page scrapbook at reception.`], [T.nan[0], `${W_}'s nan promised sandwiches at every home game if he signs. The kit man pushed hard, and the coaches went to watch. She was right. ${E_}.`, `Signed after his nan promised sandwiches at every home game.`]],
    lost: [[T.lost[0], `${W_} came to the training ground looking for a lost cat, joined a drill by accident and scored twice. The cat turned up later in the kit room. ${E_}.`, `Came looking for a lost cat and scored twice.`], [T.lost[0], `${W_} came for an interview as a groundsman, was handed a bib by mistake and ran the session. He didn't get the groundsman job. ${E_}.`, `Came for a groundsman interview and ran the session instead.`], [T.lost[0], `${W_} followed his satnav to a wedding and ended up in your academy match. He was the best man there, and then the best man on the pitch. ${E_}.`, `Followed his satnav to a wedding and ended up in an academy match.`], [T.lost[0], `${W_} came for a parents' evening at the school next door and wandered into the academy session in his school uniform. He still bossed it. ${E_}.`, `Wandered in from a parents' evening and bossed an academy session.`], [T.lost[0], `${W_} came to deliver a parcel, got waved into a practice match, and the parcel was eventually signed for by the goalkeeper. ${E_}.`, `Came to deliver a parcel and played a practice match.`], [T.lost[0], `${W_} was on his way to a ballet audition, went into the wrong building and joined the academy warm-up. His footwork was the best there. ${E_}.`, `Took a wrong turn on the way to a ballet audition.`], [T.lost[0], `${W_} was on a school trip to a farm next door and took a wrong turn on the way back from the toilets. ${E_}.`, `Got lost on a school trip and joined an academy session.`], [T.lost[0], `${W_} thought he had been invited to a five-a-side birthday party. There was no cake, only a trial, which he passed. ${E_}.`, `Came to a birthday party that turned out to be a trial.`], [T.lost[0], `${W_} came to the training ground to return a ball that had come over the fence two years ago, and was asked to stay. ${E_}.`, `Came to return a ball and was asked to stay.`], [T.lost[0], `${W_} got on the wrong bus and ended up at the academy's open trial instead of the cinema. He still wants to see the film. ${E_}.`, `Got on the wrong bus and ended up at a trial instead of the cinema.`], [T.lost[0], `${W_} was looking for the swimming baths, found the training ground, and joined in still holding his goggles. ${E_}.`, `Came looking for the swimming baths, goggles in hand.`], [T.lost[0], `${W_} joined what he thought was the queue for a concert. It was the queue for an open trial. He missed the concert. ${E_}.`, `Queued for a concert and ended up at a trial.`], [T.lost[0], `${W_} came to fix the academy boiler and stayed for a session. The boiler is still broken. ${E_}.`, `Came to fix the boiler and stayed for a session.`], [T.lost[0], `${W_} walked into the academy dressing room thinking it was the changing room for a fun run, and ended up in the starting XI. ${E_}.`, `Came for a fun run and ended up in the starting XI.`], [T.lost[0], `${W_} came looking for his dad, who was at the pub next door, found an academy match instead, and was found by his dad two hours later. ${E_}.`, `Came looking for his dad and found an academy match.`]],
    mascot: [[T.mascot[0], `The club mascot, it turns out, is ${W_}. He scored a penalty past the away keeper in the warm-up, in the full costume, then did a cartwheel. ${E_}. The fans want him signed.`, `The lad inside the mascot, who scored past the away keeper in the warm-up.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. He took a throw-in at a youth game because the ball came near him and nobody stopped him. It led to a goal. ${E_}. The fans want him signed.`, `The lad inside the mascot, who took a throw-in that led to a goal.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. He beat the away side's winger in a pre-match race, in the costume, with the head on backwards. ${E_}. The fans want him signed.`, `The lad inside the mascot, who outran the away winger with the head on backwards.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. He was sent off at a cup tie for "excessive dancing" and did a step-over on his way out. ${E_}. The fans want him signed.`, `The lad inside the mascot, who was sent off for excessive dancing.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. The fans worked it out when he nutmegged a steward. ${E_}. The fans want him signed.`, `The lad inside the mascot, who nutmegged a steward.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. He has played in the half-time five-a-side for two years and never lost. Nobody knew who was inside. ${E_}. The fans want him signed.`, `The lad inside the mascot, who never lost a half-time five-a-side.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. He scored from the halfway line in the costume, then fell over, because he can't see his feet. ${E_}. The fans want him signed.`, `The lad inside the mascot, who scored from halfway and fell over.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. The scouts spotted him doing keepie-uppies in the car park, in the costume, waiting for his lift. ${E_}. The fans want him signed.`, `The lad inside the mascot, who did keepie-uppies in the car park in costume.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. He lost a wrestle with the rival mascot at a derby, then beat their whole bench at crossbar challenge. ${E_}. The fans want him signed.`, `The lad inside the mascot, who beat a rival bench at crossbar challenge.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. The costume shrank in the wash, the head had to come off, and the coaches recognised the boy who has been running Sunday league. ${E_}. The fans want him signed.`, `The lad inside the mascot, who was found out when the costume shrank.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. He saved a penalty in the half-time shoot-out by lying down, because the costume is nearly as wide as the goal. ${E_}. The fans want him signed.`, `The lad inside the mascot, who saved a penalty by lying down.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. He has been training in the costume for months because nobody told him he could take it off. ${E_}. The fans want him signed.`, `The lad inside the mascot, who trained in the costume for months.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. The away manager complained he was the best player in their warm-up. ${E_}. The fans want him signed.`, `The lad inside the mascot, who was the best player in the away warm-up.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. He scored a scissor kick at a charity game, and the costume's tail now has its own chant. ${E_}. The fans want him signed.`, `The lad inside the mascot, who scored a scissor kick, tail and all.`], [T.mascot[0], `The club mascot, it turns out, is ${W_}. He has asked whether he can be the mascot and a player, because "it's the same club". ${E_}. The fans want him signed.`, `The lad inside the mascot, who wants to be the mascot and a player.`]],
    window: [[T.window[0], `${W_} hit the clubhouse clock from the car park. It stopped at the exact time of the shot, and the chairman has had it framed. The coaches want his details. ${E_}.`, `Stopped the clubhouse clock with a shot from the car park.`], [T.window[0], `${W_} knocked the chairman's hat off from forty yards. The chairman was still wearing it. The coaches want his details. ${E_}.`, `Knocked the chairman's hat off from forty yards.`], [T.window[0], `${W_} broke the trophy cabinet window with a free kick. The trophy was fine; it has been lonely. The coaches want his details. ${E_}.`, `Broke the trophy cabinet window with a free kick.`], [T.window[0], `${W_} smashed the kit room skylight from the far end of the car park. The kit man wants him signed or banned, and doesn't mind which. The coaches want his details. ${E_}.`, `Smashed the kit room skylight from the far end of the car park.`], [T.window[0], `${W_} put a ball through the chairman's office window, then another through the same hole. The coaches want his details. ${E_}.`, `Put two balls through the same hole in the chairman's window.`], [T.window[0], `${W_} hit the team bus with a volley from the road. The driver has forgiven him; the bus has not. The coaches want his details. ${E_}.`, `Volleyed a ball into the team bus from the road.`], [T.window[0], `${W_} knocked the "No ball games" sign off the wall outside the ground. With a ball. The coaches want his details. ${E_}.`, `Knocked the "No ball games" sign down with a ball.`], [T.window[0], `${W_} smashed the press box window during a youth game. The local reporter wrote about him anyway. The coaches want his details. ${E_}.`, `Smashed the press box window.`], [T.window[0], `${W_} dented the chairman's car four times in one afternoon, practising free kicks against the training-ground wall. The chairman parks somewhere else now. The coaches want his details. ${E_}.`, `Dented the chairman's car four times in one afternoon.`], [T.window[0], `${W_} broke a floodlight bulb above the main stand with a shot from the street. Nobody knows how. The coaches want his details. ${E_}.`, `Broke a floodlight bulb from the street.`], [T.window[0], `${W_} knocked the burger van's chimney off from the car park. The burger man wants compensation and a signed shirt. The coaches want his details. ${E_}.`, `Knocked the chimney off the burger van.`], [T.window[0], `${W_} put a shot through the ticket office window, then bought a ticket. The coaches want his details. ${E_}.`, `Put a shot through the ticket office window, then bought a ticket.`], [T.window[0], `${W_} hit the manager's office window, which was open, and the ball landed in the manager's tea. The coaches want his details. ${E_}.`, `Landed a shot in the manager's tea.`], [T.window[0], `${W_} broke the club shop window, and the ball landed on the Player of the Year mugs. Fitting, the coaches say. The coaches want his details. ${E_}.`, `Broke the club shop window, onto the Player of the Year mugs.`], [T.window[0], `${W_} smashed the scoreboard from outside the ground. It now says he's winning 7-0. The coaches want his details. ${E_}.`, `Smashed the scoreboard from outside the ground.`]],
    dog: [[T.dog[0], `${W_} walks the neighbour's greyhound, and keeps up with it. The greyhound is retired; he is not. ${E_}.`, `Keeps up with a greyhound on his walks.`], [T.dog[0], `${W_} was chased the length of the beach by a sausage dog and kept a ball at his feet the whole way. ${E_}.`, `Dribbled the length of the beach with a sausage dog chasing.`], [T.dog[0], `${W_} ran down a dog that had stolen the referee's whistle at a youth game. The referee is very grateful. ${E_}.`, `Ran down a dog that stole the referee's whistle.`], [T.dog[0], `${W_} raced a whippet at the dog track for charity and came second, which is still very fast. ${E_}.`, `Came second to a whippet in a charity race.`], [T.dog[0], `${W_} has a collie that herds him round the park, so he has learned to turn very quickly. ${E_}.`, `Learned to turn quickly from being herded by a collie.`], [T.dog[0], `${W_} beat a Labrador to a loose ball, then gave it back because the Labrador looked so sad. ${E_}.`, `Beat a Labrador to a loose ball, then gave it back.`], [T.dog[0], `${W_} fished the groundsman's terrier out of the river, then sprinted back to take his shot. ${E_}.`, `Saved a terrier from the river and still took his shot.`], [T.dog[0], `${W_} was chased off a farm by three sheepdogs, and none of them got near him. ${E_}.`, `Outran three sheepdogs.`], [T.dog[0], `${W_} won the local fun run while being towed by his gran's Great Dane. ${E_}.`, `Won the fun run towed by a Great Dane.`], [T.dog[0], `${W_} raced the postman's dog every morning. The postman now takes the long way round. ${E_}.`, `Raced the postman's dog every morning.`], [T.dog[0], `${W_} caught a runaway dog at the town carnival, then won the carnival five-a-side. ${E_}.`, `Caught a runaway dog, then won the carnival five-a-side.`], [T.dog[0], `${W_} plays fetch with his dog using a football, and it's always the dog that's tired first. ${E_}.`, `Tires out his dog playing fetch with a football.`], [T.dog[0], `${W_} trained alongside his uncle's police dog for years. The dog is retiring; he's just starting. ${E_}.`, `Trained alongside a police dog.`], [T.dog[0], `${W_} chased a dog across a muddy pitch without getting a speck on his boots. ${E_}.`, `Chased down a dog across a muddy pitch without getting muddy.`], [T.dog[0], `${W_} was called "The Whippet" at school before anyone had seen him run. Then they saw him run. ${E_}.`, `Known at school as "The Whippet".`]],
    delivery: [[T.delivery[0], `${W_} delivered a curry to the training ground and played in goal for twenty minutes while the coaches ate. He kept a clean sheet, and the curry was still hot. ${E_}.`, `A delivery rider who kept a clean sheet while the coaches ate.`], [T.delivery[0], `${W_} delivers newspapers and throws them so accurately that the coaches want to see his long throws. ${E_}.`, `A paperboy with a very accurate throw.`], [T.delivery[0], `${W_} dribbles a ball the whole length of his delivery round, and nobody has ever had a late parcel. ${E_}.`, `A delivery rider who dribbles a ball round his round.`], [T.delivery[0], `${W_} cycled past training, chested down a ball heading for the road and laid it off, without stopping or spilling a milkshake. ${E_}.`, `A delivery rider who laid off a ball without spilling a milkshake.`], [T.delivery[0], `${W_} delivers for the chip shop and has been seen racing the bus between stops. He wins. ${E_}.`, `A chip shop delivery rider who beats the bus.`], [T.delivery[0], `${W_} brought pizzas to the dressing room, was asked to join the five-a-side, and nutmegged the captain twice. ${E_}.`, `A pizza delivery rider who nutmegged the captain twice.`], [T.delivery[0], `${W_} delivers flowers by bike and is quicker than your fastest winger with a bouquet under one arm. ${E_}.`, `A flower delivery rider, quicker than your fastest winger.`], [T.delivery[0], `${W_} knocks on doors with his foot because his hands are full, and the coaches noticed how good his touch is. ${E_}.`, `A delivery rider who knocks on doors with his foot.`], [T.delivery[0], `${W_} kicked a parcel up onto a first-floor balcony when nobody answered the door. The customer was delighted. ${E_}.`, `A delivery rider who kicked a parcel onto a balcony.`], [T.delivery[0], `${W_} delivered the food for the club Christmas party, joined the staff match and won it 9-0 on his own. ${E_}.`, `Delivered the Christmas party food and won the staff match.`], [T.delivery[0], `${W_} cycles fifty miles a night on deliveries and has never once looked tired in a Sunday league game. ${E_}.`, `A delivery rider who cycles fifty miles a night.`], [T.delivery[0], `${W_} delivered a kebab to the chairman with a step-over at the front door. ${E_}.`, `Delivered the chairman's kebab with a step-over.`], [T.delivery[0], `${W_} did his whole round on foot when his bike was stolen, and still beat the app's times. ${E_}.`, `Did his delivery round on foot and beat the app's times.`], [T.delivery[0], `${W_} won his delivery company's five-a-side tournament on his own, because everyone else was out on jobs. ${E_}.`, `Won a five-a-side tournament on his own.`], [T.delivery[0], `${W_} kicks the ball back for the kids on every street of his round, and the kids say he's better than anyone at your club. ${E_}.`, `A delivery rider the street kids rate above your whole squad.`]],
  };
  for (const k in WILD2) WILD[k].push(...WILD2[k]);
  let wildO = null; if (WILD[kind] && !(FUNNY_BASE.has(kind) && R() < 1 / (WILD[kind].length + 1))) {  /* (1.2.511) always the funny version (1.2.512: five of each; the lighter kinds keep their first story as one of the five) */ const w = pick(WILD[kind]); [title, body, wildO] = w; }
  // (1.2.325) His story stays with him: on his player card, and in this season's stories if he signs.
  const O = {
    ballboy: `A ball boy at the club, spotted juggling behind the goal at half-time.`,
    viral: `Signed after a clip of him in a park game went viral.`,
    convert: `Came to football late, from ${T.convert[1].match(/played (.+?) until now/)?.[1] || "another sport"}, spotted at a schools athletics day.`,
    reject: `Let go by ${big ? big.name : "a top club"}'s academy for being too small; he grew, and came to prove them wrong.`,
    brother: `${bro ? bro.name : "A first-team player"}'s little brother, noticed tagging along to training.`,
    twins: `One of the twins who came to an open trial together and both stood out.`,
    bloomer: `A Sunday league goalscorer working on a building site, missed by every academy as a boy.`,
    schools: `The star of the county schools cup final.`,
    family: `Moved to the area from ${famCity ? famCity[0] : natFrom(p.nat)} with his family (${famWhy}), and the local club called straight away.`,
    refugee: `${refFled(p)[2]}; spotted playing in the park in borrowed boots.`,
    penalty: `A fan picked from the crowd for the half-time penalty challenge, who scored all five.`,
    nan: `Signed after his grandmother wrote to the club every week for a year. She was right.`,
    lost: `Came to the wrong trial, got lost, joined the academy session and scored a hat-trick.`,
    mascot: `The lad inside the club mascot, who scored an overhead kick in the costume at half-time.`,
    window: `Smashed the chairman's office window with a shot from the car park, and knocked to say sorry.`,
    dog: `Caught a loose dog on the training pitch faster than anyone had seen a player run.`,
    delivery: `A takeaway delivery rider who kicked a stray ball back from the road onto a striker's head.`,
    gull: `Knocked the kit man's sandwich out of a seagull's beak with a forty-yard pass.`,
    wedding: `Volleyed his sister's wedding bouquet into the top tier of the cake.`,
    paper: `A paperboy who never once missed a doorstep from his bike.`,
    walking: `Banned from his gran's walking football team for running, eleven times.`,
    grounds: `The groundsman's son, who practised free kicks against the sprinklers at night.`,
    wrongsub: `A spectator waved on by mistake in the charity match, who scored twice.`,
    icecream: `Volleyed a ball back over the stand from the ice cream van, holding a cone in each hand.`,
    drone: `Knocked a drone out of the sky over a closed training session.`,
  }[kind];
  delete G.findWild; for (const q of [p, p2]) if (q) q.origin = { y: G.year, w: whenLabel(), t: wildO || O };
  addChoice("find", title, body, kind === "twins" ? ["Sign both", "Pass"] : ["Sign him", "Pass"], { pid: p.id, pid2: p2 && p2.id, kind, bro: bro && bro.id, fast: kind === "schools" }, kind === "schools" ? 1 : 0);
  news(`${title}: ${p.name}${p2 ? ` and ${p2.name}` : ""}.`, true);
}
DECIDE.find = (m, i) => {
  const d = m.data, c = my(), ps = [d.pid, d.pid2].map(id => id != null && G.players[id]).filter(p => p && p.club === -3); if (!ps.length) return;
  const how = { ballboy: "from the ball boys", viral: "after his video went viral", convert: "from another sport", reject: "after his release by a bigger club", brother: "to join his brother", twins: "with his twin", bloomer: "from Sunday league", schools: "after the schools cup final", family: "after moving to the area", refugee: "after his family fled the war at home", penalty: "from the half-time penalty challenge", nan: "after his nan wrote in", lost: "after coming to the wrong trial", mascot: "from inside the mascot costume", window: "after smashing the chairman's window", dog: "after outrunning a loose dog", delivery: "from his delivery round", gull: "after the seagull incident", wedding: "after the wedding video", paper: "from his paper round", walking: "after his walking football ban", grounds: "from the groundsman's shed", wrongsub: "after coming on by mistake", icecream: "from the ice cream van", drone: "after shooting down a drone" }[d.kind];
  if (i === 0) {
    for (const p of ps) { joinAcademy(p, c); logMove("youth", p, { club: "found in the season", fee: 0, by: "you" }); }
    acadCards(ps.map(p => ({ p, how })));
    if (d.kind === "ballboy" || d.kind === "penalty" || d.kind === "mascot") moodHit(c, 2);
    if (["nan", "dog", "delivery", "window", "lost", "gull", "wedding", "paper", "walking", "grounds", "wrongsub", "icecream", "drone"].includes(d.kind)) moodHit(c, 1);
    if (d.kind === "refugee") { moodHit(c, 1); bumpMedia(1); }
    if (d.kind === "viral") { bumpMedia(3); if (R() < .3) for (const p of ps) { p.pot = Math.max(p.ovr, p.pot - ri(2, 5)); } }
    if (d.kind === "brother") { const b = G.players[d.bro]; if (b) { b.bro = ps[0].id; ps[0].bro = b.id; b.bond = (b.bond || 0) + 1; } }
    news(`${ps.map(p => p.name).join(" and ")} join${ps.length > 1 ? "" : "s"} the academy.`);
    story(`${ps.map(p => p.name).join(" and ")} join${ps.length > 1 ? "" : "s"} your academy: ${ps[0].origin ? ps[0].origin.t.charAt(0).toLowerCase() + ps[0].origin.t.slice(1) : "a find in the season"}`, "find", 2);
    return;
  }
  if (d.kind === "schools") {
    const rivals = G.clubs.filter(x => !x.abroad && x.lg === c.lg && !isMine(x) && x.acadLvl > 0), x = rivals.length ? pick(rivals) : null;
    if (x) { for (const p of ps) { p.acad = true; joinAcademy(p, x); } news(`${ps[0].name} signs for ${x.name}'s academy instead.`, true); return; }
  }
  if (d.kind === "brother" && !m.auto) { const b = G.players[d.bro]; if (b && b.club === G.club) { b.unsettled = Math.max(b.unsettled || 0, 4); b.unsW = "you turned down his little brother"; } }
  for (const p of ps) delete G.players[p.id];
  news(m.auto ? `The chance to sign ${ps.map(p => p.name).join(" and ")} has gone.` : `You pass on ${ps.map(p => p.name).join(" and ")}.`);
};
/* New faces among the free agents each summer: players released by clubs outside the game's leagues, back from abroad
   or out of university football, so the pool is never only veterans. Topped up to about 130 aged 29 or under, mostly
   at lower-division level with a few better ones. */
// Veterans without a club beyond about sixty retire, the least employable first.
function trimVeterans() { const v = G.fa.map(P).filter(p => p && p.age >= 33).sort((a, b) => b.ovr - a.ovr); for (const p of v.slice(60)) retire(p, true); }
// Each summer the veterans nobody wants retire. (The pool fills from released players and academy leavers: no players
// are invented.)
function freshFreeAgents() {
  trimVeterans(); return;
  const young = G.fa.map(P).filter(p => p && p.age <= 29).length;
  for (let i = young; i < target; i++) {
    const age = ri(18, 29), ovr = clamp(Math.round(rf(24, 50) + (R() < .1 ? rf(5, 12) : 0)), 20, 66);
    toFreeAgent(makePlayer({ pos: pick(POS), ovr, age, nat: R() < .75 ? "ENG" : pickNat("ENG"), pot: seniorPot(ovr, age) }));
  }
}
/* Promotion and relegation clauses: every contract at your club pays 25% more after a promotion and 25% less after a
   relegation (loanees are paid by their own clubs; academy players are on youth terms). Money-motivated players don't
   take a cut quietly: the greedier they are, the likelier they hand in a transfer request, and the rest grumble. */
const CLAUSE = .25;
/* Full-time and part-time contracts (1.2.19). A club promoted into the National Division turns professional: every
   contract becomes full-time, and anyone paid below the division's standard for his rating is raised to it. A club
   relegated into National North/South goes part-time: contracts drop to part-time terms, cut to the standard there if
   paid above it (after any relegation clause). A money-minded player may not stand for the cut and asks to leave.
   Loanees count with the club that holds their contract. */
function contractSwitch(c, ft) {
  const ref = isMine(c) ? { tier: c.tier, id: -9 } : c, ps = c.squad.map(P).filter(p => p && !p.acad && !(p.loan && p.loan.to === c.id));
  for (const q of G.clubs.length ? Object.values(G.players) : []) if (q && q.loan && q.loan.from === c.id && q.club !== c.id && !ps.includes(q)) ps.push(q);
  const before = isMine(c) ? wageBill(c) : 0, quit = []; let n = 0;
  for (const p of ps) {
    const std = aiWage(p, ref), was = p.wage;
    if (ft && cheapPro(c) && p.payFreeze && G.year < p.payFreeze) continue;  // (1.2.141) academy only: his contract stands until it ends
    if (ft ? p.wage < std : p.wage > std) { p.wage = std; n++; logPay(p, was, ft ? "full-time contract" : "part-time contract"); }
    if (!ft && was > std * 1.15 && !p.keep && !p.req) { const pr = prefsOf(p, P_FACTORS), cut = 1 - std / was;
      if (R() < clamp(cut * 1.2 + (pr.top.includes("money") ? .25 : 0) - (loyaltyOf(p) - .5) * .5, 0, .85)) { p.req = G.year; p.list = true; if (isMine(c)) { p.unsettled = Math.max(p.unsettled || 0, 6); p.unsW = "his wages were cut"; quit.push(p.name); } } }
  }
  if (!isMine(c)) return;
  news(ft ? `Full-time football: every contract at ${c.name} becomes full-time.${n ? ` ${n} player${n === 1 ? " is" : "s are"} raised to the ${TIER_NAME[c.tier]} standard for their rating (the wage bill goes from ${money(before)} to ${money(wageBill(c))} a year).` : ""}`
    : `Part-time football: every contract at ${c.name} goes part-time.${n ? ` ${n} player${n === 1 ? " drops" : "s drop"} to the ${TIER_NAME[c.tier]} standard for their rating (the wage bill goes from ${money(before)} to ${money(wageBill(c))} a year).` : ""}${quit.length ? ` ${quit.join(", ")} won't accept part-time money and ${quit.length === 1 ? "asks" : "ask"} to leave.` : ""}`, true);
}
const contractType = p => { const c = p.loan ? CL(p.loan.from) : p.club >= 0 ? CL(p.club) : null; return !c || c.abroad ? "" : c.tier >= 6 ? "part-time" : "full-time"; };
function wageClauses(c, up, down) {
  if (!up && !down) return;
  const ps = c.squad.map(P).filter(p => p && !p.acad && !(p.loan && p.loan.to === c.id)), before = wageBill(c), quit = [];
  for (const p of ps) {
    { const was = p.wage; p.wage = Math.round(p.wage * (up ? 1 + CLAUSE : 1 - CLAUSE) / 100) * 100; logPay(p, was, up ? "promotion clause" : "relegation clause"); }
    if (down) {
      const pr = prefsOf(p, P_FACTORS), greed = wageMult(p, c);
      if (pr.top.includes("money") || greed > 1.1) {
        p.payGrudge = (p.payGrudge || 0) + 1; p.unsettled = Math.max(p.unsettled || 0, 6); p.unsW = "his relegation pay cut";
        if (!p.keep && !p.req && R() < clamp((greed - 1) * 2.5 + (pr.top[0] === "money" ? .3 : .1), .1, .85)) { p.req = G.year; p.list = true; quit.push(p.name); }
      }
    }
  }
  news(up ? `Promotion clauses kick in: ${ps.length} players' wages rise by 25% (the wage bill goes from ${money(before)} to ${money(wageBill(c))} a year).`
    : `Relegation clauses kick in: ${ps.length} players' wages fall by 25% (the wage bill goes from ${money(before)} to ${money(wageBill(c))} a year).${quit.length ? ` Money-motivated players won't take the cut: ${quit.join(", ")} hand${quit.length > 1 ? "" : "s"} in transfer request${quit.length > 1 ? "s" : ""}.` : ""}`, true);
}
/* Relegation: players clearly too good for the division below push to leave. At your club the better ones hand in
   transfer requests (loyal players and fan favourites mostly stay; the ambitious ones most want out); at AI clubs up to
   three leave, each choosing among the clubs that want him (playerChooses): most a club at their level, a money-minded
   one perhaps the biggest wage, even a rich club in the new division.
   AI clubs' contracts also pay 25% less after relegation, as yours do. */
/* A forced loan: a relegated club that can't sell a player, or must cut its wage bill to get within its limits, loans
   him out for the season. It's forced on the club, but the player chooses where: every club that will have him (at or
   above his new division, at about his level, not a rival, able to fit its share of his wage) makes an offer, and he
   picks on his own priorities (playing time, standing and form, the system, home; his wage is unchanged). The borrower
   pays a third to a half of it; his club the rest. */
function forcedLoan(p, c) {
  const share = Math.round(rf(.35, .5) * 20) / 20;
  const offers = G.clubs.filter(x => !x.gone && !x.abroad && !isMine(x) && x !== c && x.tier <= c.tier && Math.abs((x.lvl || 0) - p.ovr) <= 6 && !derbyLevel(c, x) && !loanFull(x) && fitsRules(x, p.wage * share, 0, 1))
    .map(x => [x, aiAppeal(p, x, p.wage) + normal() * .03]).filter(([, a]) => a > -1).sort((a, b) => b[1] - a[1]);
  if (!offers.length) return false; const d = offers[0][0];
  aiLoanMove(p, c, d, share); p.loan.forced = true;
  if (storyWorthy(c) || storyWorthy(d)) story(`Relegated ${c.name} must loan out ${p.name}: he chooses ${d.name}.`, "clause", 1);
  return true;
}
/* (1.2.213) A Premier club expected to finish in the top six that misses out on Europe: its best players (rated 13+,
   31 or under) may want a club that will give them European football, the ambitious most, the loyal least. Up to two a club. */
function euroMiss() {
  const q = G.qual || {}, inEu = new Set([...(q.CC || []), ...(q.CS || [])]);
  for (const r of table("L1")) { const c = CL(r.id), e = (G.expRank || {})[r.id]; if (!c || !e || e > 6 || inEu.has(r.id)) continue; let n = 0;
    for (const p of c.squad.map(P).filter(p => p && !p.acad && !p.loan && !p.req && !p.keep && p.age <= 31 && r20(p.ovr) >= 13).sort((a, b) => b.ovr - a.ovr).slice(0, 5)) {
      if (n >= 2) break; const pr = prefsOf(p, P_FACTORS);
      const love = Math.min(1, loveOf(p, c.id) / LEGEND);
      if (R() < clamp(.25 - loyaltyOf(p) * .25 - love * .15 + (pr.top.includes("prest") ? .2 : 0) + (r20(p.ovr) >= 16 ? .1 : 0), .03, .5)) { n++; p.req = G.year; p.unsettled = Math.max(p.unsettled || 0, 8); p.unsW = "the club missed out on Europe";
        // Yours comes to you, as any transfer request does.
        if (isMine(c)) addChoice("treq", `${p.name} hands in a transfer request`, `${POS_NAME[p.pos]}, ${p.age}, rated ${r20(p.ovr)}. The club was expected to finish around ${ord(e)} and has missed out on Europe: he wants European football.`,
          ["Accept: put him on the transfer list", `Offer a new deal (${pw(newDealWage(p))})`, "Ask what it would take to keep him"], { pid: p.id, why: ["ambition: no European football"] }, 0);
        else { p.list = true; news(`${p.name} wants out of ${c.name} after they miss out on Europe.`); } } } }
}
function relegationExodus(ids) {
  const sold = [];
  for (const id of ids) { const c = CL(id); if (!c || c.gone || c.abroad) continue;
    // Relegation clauses at AI clubs too: every contract pays 25% less in the division below (yours: wageClauses), and a
    // wage far above the new division's level (a Premier contract in the First Division) 40% less.
    // Anything still above the new division's top wage is cut to it; a player who won't accept that asks to leave.
    if (!isMine(c)) for (const q of c.squad.map(P)) if (q && !q.acad && !q.loan && q.wage) { q.wage = Math.round(q.wage * (q.wage > marketWage(q.ovr, c.tier) * 1.5 ? .6 : 1 - CLAUSE) / 100) * 100;
      if (q.wage > wageCap(c)) { q.wage = wageCap(c); if (prefsOf(q, P_FACTORS).top.includes("money") || R() < .4) { q.list = true; q.req = G.year; } } }
    const ps = c.squad.map(P).filter(p => p && !p.acad && !p.loan && p.age <= 33 && p.ovr >= TIER_LVL[c.tier] + 8).sort((a, b) => b.ovr - a.ovr);
    if (isMine(c)) { let n = 0;
      for (const p of ps) { if (n >= 3 || p.req || p.keep) continue;
        const L = loyaltyOf(p), love = Math.min(1, loveOf(p, c.id) / LEGEND), pr = prefsOf(p, P_FACTORS);
        const ch = clamp(.55 - L * .5 - love * .25 + (pr.top.includes("prest") ? .2 : 0) + Math.min(.2, (p.ovr - TIER_LVL[c.tier] - 8) * .02), .05, .85);
        if (R() > ch) continue; n++; p.req = G.year; p.unsettled = Math.max(p.unsettled || 0, 10); p.unsW = "relegation: he thinks he's too good for this division";
        addChoice("treq", `${p.name} hands in a transfer request`, `${POS_NAME[p.pos]}, ${p.age}, rated ${r20(p.ovr)}. He doesn't want to play in the ${LEAGUES[c.lg].name}: he's unhappy about ambition after relegation.`,
          ["Accept: put him on the transfer list", `Offer a new deal (${pw(newDealWage(p))})`, "Ask what it would take to keep him"], { pid: p.id, why: ["ambition after relegation"] }, 0); } }
    else { let n = 0;
      // Relegated clubs are stripped of their best: a player of the division above's standard almost always goes, others often.
      for (const p of ps) { if (n >= 5 || p.keep || R() > (r20(p.ovr) >= 16 ? 1 : p.ovr >= TIER_LVL[c.tier - 1] - 3 ? .92 : .5)) continue;
        const b = playerChooses(p, G.clubs.filter(x => !x.gone && !x.abroad && !isMine(x) && x !== c && x.tier <= c.tier && x.tier >= c.tier - 2));
        if (!b) { if (p.ovr >= TIER_LVL[c.tier - 1] - 3 && R() < (r20(p.ovr) >= 16 ? 1 : .7)) forcedLoan(p, c); continue; }  // a world-class player always goes: sold or loaned
        aiTransfer(p, b); p.wage = offerWage(p, b); p.yrs = aiYears(p, b); n++; if (c.lg === (my() || {}).lg || b.lg === (my() || {}).lg || c.tier <= 2) sold.push(`${p.name} (${c.name} to ${b.name})`); }
      // (1.2.213) Those still there who are too good for the division below often ask to leave (the loyal less often).
      for (const p of ps) if (p.club === c.id && !p.loan && !p.keep && !p.req) { const pr = prefsOf(p, P_FACTORS);
        if (R() < clamp(.5 - loyaltyOf(p) * .4 - Math.min(1, loveOf(p, c.id) / LEGEND) * .2 + (pr.top.includes("prest") ? .15 : 0), .05, .75)) { p.req = G.year; p.list = true; p.unsettled = Math.max(p.unsettled || 0, 8); p.unsW = "relegation: he thinks he's too good for this division"; } } }
  }
  // Still over its limits (wage budget, squad cost rule): the club must loan out its highest earners, up to four.
  for (const id of ids) { const c = CL(id); if (!c || c.gone || c.abroad || isMine(c) || c.tier > 5) continue;  // Football League clubs (relegated as far as the National Division)
    for (let k = 0; k < 4; k++) { const over = aiBill(c) > aiBudget(c) * 1.05 || (c.tier <= 4 && squadRoom(c) < 0); if (!over) break;
      const p = c.squad.map(P).filter(q => q && !q.acad && !q.loan && !q.forcedTried).sort((a, b) => b.wage - a.wage)[0]; if (!p) break;
      p.forcedTried = true; forcedLoan(p, c); }
    for (const q of c.squad.map(P)) if (q) delete q.forcedTried; }
  if (sold.length) news(`Relegated clubs lose their best players: ${sold.slice(0, 5).join(", ")}${sold.length > 5 ? ` and ${sold.length - 5} more` : ""}.`);
}
// A club joining the pyramid from below signs its first squad from the free agents (no players are invented; only if
// the pool has run dry is anyone made up).
function squadFromFA(c) {
  for (const [pos, n] of Object.entries(SQUAD_MIX)) for (let i = 0; i < n; i++) {
    const q = G.fa.map(P).filter(x => x && x.pos === pos && x.age <= 33 && x.ovr <= TIER_LVL[c.tier] + 10).sort((a, b) => b.ovr - a.ovr)[0];
    if (q) { moveTo(q, c); q.wage = aiWage(q, c); q.yrs = ri(1, 2); } }
  if (c.squad.length < 16) genSquad(c);
}
function wonderWatch() { G.wonders = G.wonders.filter(w => G.players[w.id]); }

/* ---------- AI squads ---------- */
/* (1.2.464) Dead wood: a senior player far below the club's level (8 or more points under its standard on the 1-20
   scale) who isn't a young prospect. A big club doesn't keep a 4 in its squad: it releases him in the summer, and it
   won't sign one as a stopgap unless it's down to its last one or two at his position. */
const deadWood = (p, c) => { const lv = to20(c.lvl || 50); return r20(p.ovr) <= lv - 8 && !(p.age <= 21 && r20(Math.max(p.pot, p.ovr)) >= lv - 4); };
function releaseDeadWood(c) {
  const sq = c.squad.map(P).filter(p => p && !p.acad && !p.loan), out = [];
  for (const p of sq.filter(p => deadWood(p, c) && !p.keep).sort((a, b) => a.ovr - b.ovr)) {
    if (out.length >= 4 || sq.length - out.length <= 18) break;
    if (sq.filter(q => q.pos === p.pos && !out.includes(q)).length <= 2) continue;  // keeps two at every position
    out.push(p); }
  for (const p of out) { toFreeAgent(p); if (G.club != null && c.lg === (my() || {}).lg && !c.abroad) news(`${c.name} release ${p.name} (${p.pos}, ${p.age}, rated ${r20(p.ovr)}).`); }
}
function aiSquadCheck(c, light) {
  const sq = () => c.squad.map(P).filter(p => !p.acad && !p.loan);
  if (!light) releaseDeadWood(c);  // (1.2.464) summer (and a takeover)
  // Too many: release the weakest
  capSquad(c);
  // Too few at a position: sign
  for (const [pos, n] of Object.entries(SQUAD_MIX)) {
    let have = sq().filter(p => p.pos === pos && (!p.retiring)).length, guard = 0;
    while (have < n - (light ? 1 : 0) && guard++ < 4) { aiSign(c, pos); have++; }
  }
  // Too weak: replace the weakest regular if he's well below the standard. A club with money to spend (wages under its
  // budget, or a healthy transfer kitty, often from selling) buys to get better, not just to fill a gap: any regular below
  // the club's own standard (two above it while chasing promotion), up to two a window, three under a big spender
  // (1.2.39). Money in the bank doesn't win matches.
  if (!light) { const room = !c.abroad && !c.cut && (aiBill(c) < aiBudget(c) * .9 || tbOf(c) > aiIncome(c) * .15), maxUp = ownStyle(c).spend >= 3 ? 3 : 2; let ups = 0;
    for (const pos of shuffle(POS.slice())) {
      const ps = sq().filter(p => p.pos === pos).sort((a, b) => b.ovr - a.ovr), need = Math.ceil(SQUAD_MIX[pos] / 2), up = room && ups < maxUp;
      const bar = up ? c.lvl + (c.chase || c.push ? 2 : 0) + (c.tier <= 2 && aiBill(c) < aiBudget(c) * .8 ? 1 : 0) : c.lvl - 6 + Math.max(0, ownStyle(c).spend) * .5;  // a top-two club with plenty unspent aims higher
      const weak = ps[need - 1]; if (weak && weak.ovr < bar && (up || R() < clamp(.6 + ownStyle(c).spend * .05, .35, .9)) && aiBill(c) < aiBudget(c) * .95) { const n0 = c.squad.length; aiSign(c, pos, true); if (c.squad.length > n0) { ups++; if (!weak.keep && !freshBuy(weak) && weak.ovr < c.lvl - 2) weak.list = true; } }  // an upgrade: the man he replaces is made available
    } }
}
// An AI club short of a player promotes its best academy prospect at that position, if he's anywhere near ready.
function promoteAcad(c, pos, target) {
  /* (1.2.647) how ready he must be depends on the club: a win-now club wants him nearly there, a youth-minded one gives a lad his chance early */
  const ph = recPhilOf(c), gap = ph === "proven" ? 5 : ph === "potential" ? 13 : 9;
  const a = c.squad.map(P).filter(q => q && q.acad && q.pos === pos && q.age >= 17 && (q.ovr >= target - gap || (ph !== "proven" && q.pot >= target))).sort((x, y) => y.ovr + y.pot * .3 - x.ovr - x.pot * .3)[0];
  if (!a) return false; a.acad = false; a.yrs = aiYears(a, c); a.wage = aiWage(a, c); return true;
}
/* Short of budget for a player he wants: an owner who doesn't mind losing money may put in more (a billionaire
   benefactor or a gambler readily, a lifelong fan rarely, an asset stripper never). The extra comes out of his pocket at
   the year's end, like any loss. These are the clubs at every level that outspend everyone to try to go up quickly. */
function ownerTopUp(c, fee) {
  const short = fee - tbOf(c); if (short <= 0) return true;
  if (!c.own || c.abroad || c.emb || c.own.style === "fanowned") return false;
  const lw = ownStyle(c).loss || 0; if (lw <= 0) return false;
  // However rich he is, he puts in at most about his willingness to lose times half the club's income in a season.
  if (!c.topY || c.topY.y !== G.year) c.topY = { y: G.year, amt: 0 };
  if (c.topY.amt + short > aiIncome(c) * lw * (c.tier >= 5 ? .3 : .5) || short > c.own.wealth * .04 || R() > clamp(.05 + lw * .45, 0, .8)) return false;
  c.tb = tbOf(c) + short; c.topY.amt += short; c.topUp = (c.topUp || 0) + short; return true;
}
/* AI clubs' heads of recruitment (1.2.40): like yours, each has a philosophy (value, potential, proven, fit), and it shapes
   who the club signs. The owner hires one who shares his vision more often than not (a youth evangelist a potential man,
   a data-driven investor a value one, a big spender a proven one, a lifelong fan a fit one); the post changes hands now
   and then, and with a new owner. */
const REC_LEAN = { academy: "potential", multiclub: "potential", moneyball: "value", stripper: "value", sugar: "proven", gambler: "proven", crypto: "proven", celebrity: "proven", dynasty: "proven", local: "fit", fanowned: "fit", explayer: "fit" };
function recPhilOf(c) {
  if (!c.recPhil || (c.recY !== G.year && R() < .06) || (c.own && c.recOwn !== c.own.name)) {
    const lean = REC_LEAN[(c.own || {}).style]; c.recPhil = lean && R() < .65 ? lean : pick(["value", "potential", "proven", "fit"]); c.recOwn = c.own ? c.own.name : null; }
  c.recY = G.year; return c.recPhil;
}
// What his philosophy adds to a player's rating when choosing (in shown 1-20 points), as your head of recruitment's
// shortlist does: the potential man wants young players with room to grow (rarely anyone over 23), the proven man
// players in their prime who are good now, the value man a player cheap for what he is, the fit man the right type for
// the manager's style.
function recPref(c, q, fee) {
  const room = Math.max(0, to20(q.pot) - to20(q.ovr)), tf = typeFit(c, q, baseStyle(c)), v = Math.max(1, valueOf(q)), form = Math.max(0, seasonForm(q));
  switch (recPhilOf(c)) {
    case "potential": return q.age <= 23 ? 1.5 + room * .4 : -3;
    case "proven": return (q.age >= 25 && q.age <= 31 ? 1.5 : -1.5) + (q.age <= 21 ? -1 : 0) + tf * .5;
    case "value": return (fee ? -clamp(fee / v - .7, 0, 2) * 2 : 1) + form * 1.5 - (q.age >= 31 ? 1 : 0);
    case "fit": return tf * 1.5;
  }
  return 0;
}
/* (1.2.591) Anyone can sign anywhere, at the wage it takes: his own level's rate, more for each division he drops
   (hugeWage). A club short of players can take a free agent above its level only if that fits under its division's
   top wage and its budget. */
const starPays = (q, c) => { if (!hugeAsk(q, c)) return true; const need = hugeWage(q, c); return need <= wageCap(c) && aiBill(c) + need <= aiBudget(c) * 1.1; };
function aiSign(c, pos, upgrade) {
  // c.lvl already carries the owner's spending; a big spender also aims a little higher and buys more readily.
  // At the salary cap (and not cooking the books) he can only add cheaper players.
  const sp = ownStyle(c).spend, target = Math.round(c.lvl + sp * .3 + normal() * 4.5 - (!c.cook && !c.abroad && aiBill(c) > salaryCap(c.tier) * .95 ? 5 : 0) - (c.emb ? 5 : 0));  // under an embargo: whoever will come for nothing
  let p = null;
  // Players choose too: one who rates the club below what he wants (playing time, the system, standing, how it's
  // doing, home, on his own priorities) may turn it down, so a struggling club finds the better players harder to get.
  const wont = q => { if (!c.abroad && wageCap(c) < marketWage(q.ovr, naturalTier(q)) * .6) return true;
    if (!c.abroad && !starPays(q, c)) return true;  // (1.2.591) dropping further than he'd like: only for the wage it takes  // can't pay him near his worth
    if (loyalStay(q, c)) return true;  // (1.2.227) an academy boy staying loyal to the club that brought him through
    const a = aiAppeal(q, c); return a <= -1 || a < 0 && R() < clamp(-a * 5, 0, .8); };
  // The rules (squad cost, UEFA, a non-league owner's limit): his wage plus a year's share of the fee must fit.
  // An upgrade (not filling a gap) has to fit the wage budget, with room to spare: no buying past it and selling to make up.
  // (1.2.647) a win-now club signs finished players: 22 or under only if he's clearly above what it's looking for
  const provenOK = q => recPhilOf(c) !== "proven" || q.age >= 23 || q.ovr >= target + 3;
  const estW = q => offerWage(q, c), fits = (q, fee) => fitsRules(c, estW(q), fee, 3) && (!upgrade || c.abroad || aiBill(c) + estW(q) <= aiBudget(c) * .95);
  const fas = G.fa.map(P).filter(q => !faFresh(q) && q.pos === pos && !(q.inj > 0) && q.ovr >= target - 5 && q.ovr <= target + 4 && q.age <= aiAgeCap(c, true) && provenOK(q) && !wont(q) && fits(q, 0));  // (1.2.647) by the club's outlook
  const tf = q => typeFit(c, q, baseStyle(c)) * 2;  // how he'd fit the side and the style
  // The best free agent and the best player he could buy: he takes the free agent unless the other is clearly better.
  const lv = to20(c.lvl || 50), slope = from20(Math.min(20, lv + 1)) - from20(lv) || 3, pref = (q, fee) => recPref(c, q, fee) * slope;  // his head of recruitment's philosophy, in underlying points at the club's level
  let fa = fas.length ? fas.sort((a, b) => b.ovr + tf(b) + pref(b, 0) - a.ovr - tf(a) - pref(a, 0))[0] : null;
  // Part-time clubs (National North/South, Regional League) live on free agents: buying a part-timer from another club
  // costs a fee, so they only shop now and then (a spender more often), and only for a player clearly better (1.2.26).
  const pt = partTimeClub(c);
  if (R() < (pt ? clamp(.12 + sp * .04, .05, .3) : clamp(.55 + sp * .07, .2, .92))) {
    // (1.2.197) Anyone can buy anyone: a club looks at players in every division (and abroad), at its own level or better,
    // as long as it can afford him and he'll come. A seller keeps at least 20 players.
    // (1.2.214) English clubs scout abroad too (foreign clubs are kept as "gone" from the English pyramid, which used to shut
    // them out, so almost nobody came the other way).
    const lower = G.clubs.filter(x => !isMine(x) && x !== c && (!x.gone || (x.abroad && !c.abroad)) && x.squad.length >= 20);
    const pool = []; for (const x of lower) for (const id of x.squad) { const q = P(id); if (q && q.pos === pos && !(q.inj > 0) && q.ovr >= feeFloor(c) && !q.acad && !q.loan && q.inW !== windowId() && !q.toMe && q.ovr >= target - 2 && q.age <= aiAgeCap(c) && provenOK(q) && (!x.abroad || engOpen(q))) pool.push(q); }  // (1.2.647) was 30 for everyone
    const willing = pool.filter(q => !wont(q) && fits(q, aiFee(q, c))), scored = willing.map(q => [q, q.ovr + tf(q) + pref(q, aiFee(q, c)) + normal() * 2]).sort((a, b) => b[1] - a[1]);
    const best = scored.find(([q]) => canAfford(c, aiFee(q, c)));
    // The one he really wants is beyond the budget: the owner may find the money.
    const dream = scored[0] && !canAfford(c, aiFee(scored[0][0], c)) && (!best || scored[0][1] > best[1] + 2) && ownerTopUp(c, aiFee(scored[0][0], c)) ? scored[0] : null;
    const pickd = dream || best;
    if (pickd && (!fa || pickd[1] > fa.ovr + tf(fa) + pref(fa, 0) + (pt ? 4 : 1))) p = pickd[0];
  }
  if (!p && fa) p = fa;
  // (1.2.465) The order: sign one at the club's level (above), then borrow one at its level, then promote from the
  // academy, and only then sign someone below its level.
  if (!p && windowOpen() && aiBorrow(c, pos, target)) return;  // a loan from a bigger club, at the club's level
  if (!p && promoteAcad(c, pos, target)) return;  // an academy player gets his chance
  // A cheaper free agent, a level or two below what he wanted.
  const last = c.squad.map(P).filter(q => q && !q.acad && !q.loan && q.pos === pos).length < 2;  // (1.2.464) down to his last one: anyone will do
  if (!p) { const cheap = G.fa.map(P).filter(q => q && !faFresh(q) && q.pos === pos && (last || !deadWood(q, c)) && q.ovr >= target - 14 && q.ovr < target - 5 && q.age <= 33 && !wont(q) && fits(q, 0)); if (cheap.length) p = cheap.sort((a, b) => b.ovr + tf(b) - a.ovr - tf(a))[0]; }
  /* Nobody at all: the best free agent who'll come, at any level, or the gap stays open until the next window (the
     academy and loans having been tried). No players are invented: they come from the world as it began, from
     academies and from youth scouting. */
  if (!p) { const any = G.fa.map(P).filter(q => q && !faFresh(q) && q.pos === pos && q.age <= 34 && (last || !deadWood(q, c)) && (!isMine(c) && (last || c.squad.map(P).filter(x => x && !x.acad && !x.loan).length < 18) ? starPays(q, c) : !wont(q) && fits(q, 0))  /* (1.2.591) as long as the club can pay what it takes to drop down */);  /* (1.2.586) down to his last one, or a squad under 18, a free agent takes what's offered: the new clubs at the bottom were left with half a team */ if (any.length) p = any.sort((a, b) => b.ovr + tf(b) - a.ovr - tf(a))[0]; }
  if (!p) return;
  else aiTransfer(p, c);
  p.wage = aiWage(p, c); p.yrs = aiYears(p, c);
  if (!c.abroad && hugeAsk(p, c)) { const need = Math.round(hugeWage(p, c) / 100) * 100; if (need <= wageCap(c)) p.wage = Math.max(p.wage, need); }  /* (1.2.591) */
  if (!c.abroad && hugeAsk(p, c)) p.wage = Math.min(wageCap(c), Math.max(p.wage, Math.round(hugeWage(p, c) / 100) * 100));  // stepping down past his room: paid like it (within the division's top wage)
}

/* ---------- inbox ---------- */
/* (1.2.301) The season's development report: every player of yours (on loan elsewhere too, academy included) whose rating
   is different from a year ago, on the 1-20 scale: the improvers first, biggest gains at the top, then those who went
   backwards. Compared with his rating at the end of last season, or when the game began in its first season.
   (1.2.302) And his potential: up or down (an arrow, as on his card: the true figure stays hidden; the line shows your
   staff's estimate now). A player whose rating held but whose potential moved gets a line of his own. */
/* (1.2.462) mid: the same report at the halfway point of the season, against the start of the season. */
function devReport(c = my(), mid = false) {
  const ps = Object.values(G.players).filter(p => p && !p.retired && (p.club === c.id ? !(p.loan && p.loan.to === c.id) : p.loan && p.loan.from === c.id));
  const up = [], down = [], pot = []; let same = 0;
  for (const p of ps) { const last = (p.prog || []).filter(r => r[0] < G.year).pop(); if (!last && p.r0 == null) continue;
    const a = last ? r20(last[2]) : p.r0, b = r20(p.ovr);  // (in the game's first season: his rating when it began)
    const pa = last && last[7] != null ? r20(last[7]) : p.p0 ?? null, pb = r20(Math.max(p.pot, p.ovr)), dp = pa == null ? 0 : Math.sign(pb - pa);
    const row = [p.id, a, b, p.name, p.pos, p.age, dp];
    if (a === b) { if (dp) pot.push(row); else same++; continue; }
    (b > a ? up : down).push(row); }
  if (!up.length && !down.length && !pot.length && !same) return;
  up.sort((x, y) => (y[2] - y[1]) - (x[2] - x[1]) || y[2] - x[2]); down.sort((x, y) => (x[2] - x[1]) - (y[2] - y[1]) || y[2] - x[2]); pot.sort((x, y) => y[6] - x[6] || y[2] - x[2]);
  const all = [...up, ...down, ...pot], pu = all.filter(r => r[6] > 0).length, pd = all.filter(r => r[6] < 0).length, any = all.length;
  addMsg({ type: "devReport", title: any ? `${mid ? "Mid-season development" : "Player development"}: ${up.length} improved, ${down.length} got worse${pu || pd ? ` · potential: ${[pu ? `${pu} up` : "", pd ? `${pd} down` : ""].filter(Boolean).join(", ")}` : ""}` : `${mid ? "Mid-season development" : "Player development"}: no changes`,
    body: any ? `How your players' ratings ${mid ? `have changed since the start of ${seasonLabel(G.year)}, halfway through` : `changed over ${seasonLabel(G.year)}`}.${pu || pd ? ` Potential: ${pu} up, ${pd} down (your staff's estimate now in brackets).` : ""}` : `None of your players' ratings or potential ${mid ? "have changed so far this season" : `changed over ${seasonLabel(G.year)}`}.`, up, down, pot, same, mid, go: "squad" });
}
function addMsg(m) { m.id = G.nextMsg++; m.y = G.year; m.w = whenLabel(); m.age = 0; G.inbox.unshift(m); if (G.inbox.length > 60) G.inbox.length = 60; return m; }
const openDecisions = () => (sweepBids(), G.inbox).filter(m => (m.type === "bid" || m.type === "choice") && !m.done);
/* (1.2.194) A bid you haven't answered gets a reminder after a week; leave it another week (or past deadline day) and it's turned down. */
/* (1.2.211) Messages that arrived during this week's advance aren't aged until next week, so you always get to see them
   (deadline-day bids used to be turned down in the same week they arrived). */
let MSG_MARK = Infinity;
function settleInbox() {
  for (const m of G.inbox.slice()) { if (m.id >= MSG_MARK) continue;
    m.age++; if (m.done) continue;
    // (1.2.145) An approach for an academy player closes once he's no longer in the academy (promoted, or gone).
    if (m.key === "acadPoach") { const q = G.players[m.data.pid]; if (!q || !q.acad || q.club !== G.club) { m.done = true; m.answer = q && q.club === G.club ? "lapsed: he's in the first team now" : "lapsed"; continue; } }
    if ((m.type === "bid" || m.type === "war") && bidGone(m)) { const q = G.players[m.pid]; m.done = true; m.answer = q && q.loan && q.loan.from === G.club ? "lapsed: he's out on loan" : "lapsed: he's left the club"; continue; }
    if ((m.type === "bid" || m.type === "war") && m.age === 1 && !m.deadline && !m.reminded) { const p = G.players[m.pid]; m.reminded = true;
      if (p && p.club === G.club) addMsg({ type: "info", title: `Reminder: ${m.type === "war" ? `clubs are still fighting over ${p.name}` : `${CL(m.club) ? clubLabel(CL(m.club)) : "a club"}'s ${money(m.amt)} bid for ${p.name} needs an answer`}`, body: "Answer it this week, or it's turned down." }); }
    if (m.type === "bid" && (m.age >= 2 || (m.deadline && m.age >= 1))) { const p = G.players[m.pid], c = my();
      // Turning down a club the player wants to join, he offers the improved deal if the wage budget allows it.
      const deal = m.keen && p && p.dealY !== G.year && wageBill(c) + newDealWage(p) - p.wage <= c.budget.wages;
      answerBid(m, deal ? 2 : false, true); }
    if (m.type === "war" && (m.age >= 2 || (m.deadline && m.age >= 1))) warKeep(m, true);
    if (m.type === "race" && (m.age >= 2 || lastWindowWeek())) settleRace(m);  // a week to improve your offer (or the window shuts)
    if (m.type === "choice" && (m.age >= 3 || (m.data && m.data.fast && m.age >= 1))) { m.auto = true; answerChoice(m, m.dflt); } }
}

/* ---------- academy players turning 18 ----------
   Each summer, for every academy player who has turned 18: offer him a professional contract or release him. Your youth
   manager says what he'd do; if you don't answer, that's what happens. */
// Your youth manager's view of an academy player, as of now.
function youthAdvice(p, c = my()) {
  const y = staffOf("youth"); if (!y) return "You have no youth manager to advise you.";
  const rates = youthRates(p, c), ready = youthReady(p);
  return `${y.name}: ${rates ? (ready ? "rates him and thinks he's ready for a professional contract." : "rates him, though he isn't ready for the first team yet: a contract keeps him.") : acadNeed(c) ? "wouldn't normally keep him, but the first team needs the numbers: keep him." : "wouldn't keep him."}`;
}
// (1.2.136) Academy only: is the first team short of players? (No signings, so the academy and renewals keep it going.)
const acadNeed = (c = my()) => !!G.acadOnly && c.squad.filter(id => P(id) && !P(id).acad && !(P(id).loan && P(id).loan.to === c.id)).length < 22;
function turn18Ask() {
  const c = my(), y = staffOf("youth");
  for (const id of (G.turn18 || []).splice(0)) {
    const p = G.players[id]; if (!p || !p.acad || p.club !== c.id) continue;
    const rates = youthRates(p, c), ready = youthReady(p), wage = firstProWage(c, Math.round(demandWage(p, c) / 100) * 100);
    // The youth manager's view is read when the card is shown (youthAdvice), so a manager hired since still gets his say.
    // (1.2.136) Academy only: while the first team is short of numbers (under 22), he's kept whatever his level.
    const need = acadNeed(c);
    addChoice("turn18", `${p.name} ${p.age > 18 ? `is ${p.age}` : "has turned 18"}: professional contract or release?`, `${POS_NAME[p.pos]}, rated ${r20(p.ovr)}, potential ${est20(potEstimate(p))}.${need && !rates ? " The first team is short of players: with no signings, he's kept." : ""}`,
      [`Offer a professional contract (${pw(wage)}, ${ACAD_PRO_YRS} years)`, "Offer a contract and loan-list him", "Offer a contract and transfer-list him", "Release him"], { pid: p.id, wage, v: 2 }, rates || need ? 0 : 3);
  }
}
DECIDE.turn18 = (m, i) => {
  const p = G.players[m.data.pid], c = my(); if (!p || !p.acad || p.club !== c.id) return;
  /* (1.2.481) 0 contract, 1 and loan-list him, 2 and transfer-list him, 3 release (older cards: 0 contract, 1 release) */
  if (!m.data.v) i = i === 1 ? 3 : 0; const pro = i !== 3;
  if (!m.auto && !(pro && acadNeed(c))) overruleYouth(pro ? "promote" : "release", [p]);
  if (pro) { const was = p.wage; p.acad = false; p.yrs = proYrs(p, c); closePoach(p); p.wage = firstProWage(c, Math.max(p.wage, m.data.wage)); logPay(p, was, "first professional contract"); p.dealY = G.year; news(`${p.name} signs his first professional contract: ${pw(p.wage)} for ${ACAD_PRO_YRS} years${i === 1 ? ", and is available for loan" : i === 2 ? ", and is on the transfer list" : ""}.`, true);
    if (i === 1) p.loanList = true; else if (i === 2) { p.list = true; p.nfs = false; p.listBy = "you"; } }
  else { leaveClub(p); toFreeAgent(p); news(`${p.name} is released from the academy.`); }
};

/* ---------- injury cover ----------
   When injuries leave the formation short of players for a position (fewer fit, registered first-teamers who play
   there than it needs), the manager asks: bring in an academy player who plays there, or move someone across? Your
   answer holds until enough of them are fit again (or the formation changes). */
// (1.2.215) Fit for a position: a senior player of that position, or anyone you've put in its depth chart (academy lads
// and players from another position you've added there). It used to count only seniors of the position, so the manager
// asked about injury cover, and the academy pick then took the place of better players in your depth chart.
const depthRolesOf = pos => pos === "FB" ? ["LB", "RB"] : pos === "W" ? ["LW", "RW"] : [pos];
const naturalFit = (c, pos) => c.squad.map(P).filter(p => p && avail(p) && isReg(p, c) && !(p.loan && p.loan.from === c.id) &&
  (!p.acad && p.pos === pos || (isMine(c) && depthRolesOf(pos).some(r => (G.depth && G.depth[r] ? G.depth[r].includes(p.id) : p.pos === pos) && depthOK(p, c, r)))));  // (1.2.616) an academy player in the depth chart there counts, your order or the default one
function coverAsk(c) {
  if (G.phase === "summer" && G.week < SUMMER_WEEKS - 2) return;
  const slots = FORMS[clubForm(c)] || [], need = {}; for (const s of slots) need[s] = (need[s] || 0) + 1;
  const C = (G.cover ||= {});
  for (const pos of Object.keys(C)) if (!need[pos] || naturalFit(c, pos).length >= need[pos]) { if (C[pos].ans) news(`Enough ${POS_NAME[pos].toLowerCase()}s are fit again: the injury cover ends.`); delete C[pos]; for (const m of G.inbox) if (m.key === "cover" && !m.done && m.data && m.data.pos === pos) m.done = true; }
  for (const [pos, n] of Object.entries(need)) {
    const have = naturalFit(c, pos).length; if (have >= n || C[pos]) continue;
    const acs = c.squad.map(P).filter(p => p && p.acad && p.age >= minPlayAge(c) && avail(p) && p.pos === pos).sort((a, b) => b.ovr - a.ovr).slice(0, n - have), ac = acs[0];
    const xi = pickXI(c, false, { coverOff: true }), oop = xi.find(o => o.slot === pos && o.p.pos !== pos);
    C[pos] = { ans: null };
    if (!ac) continue;  // no academy player for the position: he moves someone across, as he would anyway
    const sw = oop ? `${oop.p.name} (normally a ${POS_NAME[oop.p.pos].toLowerCase()}), rated ${r20(roleRating(oop.p, pos))} there` : "the best of the rest";
    addChoice("cover", `Injuries: ${have ? `only ${have}` : "no"} fit ${POS_NAME[pos].toLowerCase()}${have === 1 ? "" : "s"} for ${n} place${n > 1 ? "s" : ""}`,
      `${mgr().name || "The manager"} asks how to cover it until they're back: bring in academy ${POS_NAME[pos].toLowerCase()}${acs.length > 1 ? "s" : ""} ${acs.map(a => `${a.name} (${a.age}, rated ${r20(a.ovr)}, potential ${est20(potEstimate(a))})`).join(" and ")}, or play ${sw}?`,
      [`Play academy ${acs.length > 1 ? "players" : "player"} ${acs.map(a => a.name).join(" and ")}`, `Play ${oop ? oop.p.name : "someone"} out of position`], { pos, pid: ac.id, pids: acs.map(a => a.id) }, 1);
  }
}
DECIDE.cover = (m, i) => { const C = (G.cover ||= {}), k = m.data.pos; if (!C[k]) return; C[k].ans = i === 0 ? "acad" : "oop"; C[k].pid = m.data.pid; C[k].pids = m.data.pids || [m.data.pid];
  news(i === 0 ? `${G.players[m.data.pid] ? G.players[m.data.pid].name : "An academy player"} comes in at ${POS_NAME[k].toLowerCase()} until the injuries clear.` : `Out of position at ${POS_NAME[k].toLowerCase()} until the injuries clear.`); };

/* ---------- European ties against much weaker sides: rotate in the youngsters? ----------
   Before a European game (group or knockout leg, not the final) against a side rated 3+ points below yours, the
   manager asks, as he does before a cup tie against a lower-division club. */
function euroYouthAsk(c) {
  const us = teamAvg20(c);
  for (const K of Object.values(G.cont || {})) {
    if (!K.teams || !K.teams.includes(c.id) || K.win != null) continue;
    const D = CONT[K.key]; let opp = null, stage = "";
    if (K.md < 6 && CONT_GROUP_WEEKS[K.md] === G.week) { const g = K.groups.findIndex(x => x.includes(c.id)), i = K.groups[g].indexOf(c.id), pr = GROUP_MD[K.md].find(p => p.includes(i)); if (pr) { opp = CL(K.groups[g][pr[0] === i ? pr[1] : pr[0]]); stage = `group game ${K.md + 1}`; } }
    const RD = K.round >= 0 ? K.ko[K.round] : null, t = RD && RD.ties.find(t => (t.h === c.id || t.a === c.id) && t.w == null);
    if (!opp && t && RD.n !== "Final" && CONT_KO[K.round].w.includes(G.week)) { opp = CL(t.h === c.id ? t.a : t.h); stage = `${RD.n.toLowerCase()}, ${CONT_KO[K.round].w.indexOf(G.week) === 0 ? "first" : "second"} leg`; }
    if (!opp) continue;
    const them = teamAvg20(opp), key = `E.${K.key}.${G.year}.${G.week}`;
    if (them > us - 3 || (G.ytAsked || []).includes(key)) continue;
    (G.ytAsked ||= []).push(key); if (G.ytAsked.length > 20) G.ytAsked.shift();
    const m = mgr();
    addChoice("ytie", `${D.name} ${stage}: ${opp.name}, a side rated ${us - them} below ours`, `This week${opp.abroad ? `, ${opp.name} of ${countryOf(opp)}` : ""}: their side is rated about ${them}, ours ${us}. ${m.name ? m.name : "The manager"} asks: should we rotate in the youngsters? ${pr(m, "He")}'d start our five highest-potential players 21 or under who aren't regulars, academy lads included.`,
      ["Yes, give the youngsters a game", "No, play our strongest side"], { opp: opp.id, w: G.week, comp: K.key }, 1);
  }
}

/* ---------- achievements ----------
   A card in your inbox (and a news item) the first time the club does something worth remembering: trophies and
   promotions, records, runs and big wins, players' milestones, and the club's own growth. Each is marked once; records
   (biggest win, longest run, record crowd, record fee, best finish) come again whenever they're beaten. The first time
   this runs on a save, what's already been done is noted quietly, so you aren't flooded. */
let ACH_QUIET = false;
/* Who an achievement is about, from its key: a player (by id, or a hat-trick scorer by name), the team and manager
   (trophies, promotions, results, runs), or the head of youth (academy debuts). You can congratulate them on the card. */
function achWho(key) {
  const k = key.split("."), c = my(), byName = n => (c.squad.map(P).find(p => p && p.name === n) || {}).id;
  if (k[0] === "hat") return { pid: byName(k.slice(3).join(".")) };
  if (/^(apps\d+|gls\d+|legend|acc)$/.test(k[0])) return { pid: +k[1] };
  if (k[0] === "debut") return { pid: +k[1], role: "youth" };
  if (k[0] === "acad3") return { role: "youth", team: true };
  if (/^(firstTrophy|firstTitle|firstEuro|tro|double|gk|fierce|euroAway|ddouble|euroKO|euroQual|up|b2b|best|unbeaten|pts100|pts|margin|wrun|urun|csrun)$/.test(k[0])) return { team: true, role: "manager" };
  return null;
}
function ach(key, title, body) {
  const A = (G.achs ||= {}); if (A[key]) return false; A[key] = G.year;
  if (!ACH_QUIET) { addMsg({ type: "ach", title: `🏅 ${title}`, body, who: achWho(key) }); news(`🏅 ${title}`, true); }
  return true;
}
const REC = () => (G.achRec ||= {});
function record(k, v, title, body, min = -Infinity) { const R = REC(); if (v <= (R[k] ?? -Infinity)) return; const had = R[k] != null; R[k] = v; if (had && v >= min && !ACH_QUIET) { addMsg({ type: "ach", title: `🏅 ${title}`, body, who: achWho(k) }); news(`🏅 ${title}`, true); } }
const nth = n => n.toLocaleString("en-GB");
function achWeek(c) {
  if (!G.achInit) { G.achInit = true; ACH_QUIET = true; G.achTro = (c.trophies || []).length; achChecks(c); ACH_QUIET = false; return; }
  achChecks(c);
}
function achChecks(c) {
  const R = REC(), ps = c.squad.map(P).filter(Boolean);
  // Trophies, as they're won
  const T = c.trophies || [], LN = new Set(Object.values(LEAGUES).map(L => L.name)), EU = new Set(Object.values(CONT).map(D => D.name));
  for (let i = G.achTro ?? T.length; i < T.length; i++) {
    const [y, name] = T[i], before = T.slice(0, i), lg = LN.has(name), eu = EU.has(name);
    if (!before.length) ach("firstTrophy", `The first trophy in the club's history: the ${name}`, `${seasonLabel(y)}. Whatever comes next, this was the first.`);
    else if (lg && !before.some(t => LN.has(t[1]))) ach("firstTitle", `Champions for the first time: the ${name}`, `${seasonLabel(y)}: the club's first league title.`);
    else if (eu && !before.some(t => EU.has(t[1]))) ach("firstEuro", `European trophy winners: the ${name}`, `${seasonLabel(y)}: the club's first European trophy.`);
    else ach(`tro.${y}.${name}`, `${name} winners`, `${seasonLabel(y)}: trophy number ${i + 1} for the club.`);
    const same = T.slice(0, i + 1).filter(t => t[0] === y);
    if (same.length >= 2 && same.some(t => LN.has(t[1]))) ach(`double.${y}`, `The double: ${same.map(t => t[1]).join(" and ")}`, `${seasonLabel(y)}: ${same.length} trophies in a season.`);
  }
  G.achTro = T.length;
  // Results (competitive games)
  const res = (G.myRes || []).filter(r => r.comp && r.comp !== "F"), start = G.achRes && G.achRes.y === G.year ? G.achRes.n : 0;
  for (const r of res.slice(start)) {
    const opp = CL(r.opp), m = r.gf - r.ga;
    if (m >= 4) record("margin", m, `Biggest win in the club's history: ${r.gf}–${r.ga} against ${opp.name}`, `${r.label || "League"}, ${seasonLabel(G.year)}.`);
    if (r.res === "W" && CUP_DEF[r.comp] && opp.tier < c.tier) ach(`gk.${G.year}.${r.opp}`, `${c.tier - opp.tier > 1 && opp.tier === 1 ? "Giant-killing" : "Cup upset"}: ${opp.name} knocked out`, `${CUP_DEF[r.comp].name}: ${r.gf}–${r.ga} against a side ${c.tier - opp.tier} division${c.tier - opp.tier > 1 ? "s" : ""} above us.`);
    if (r.res === "W" && derbyLevel(c, opp) === 2) ach(`fierce.${r.opp}`, `A first win over fierce rivals ${opp.name}`, `${r.gf}–${r.ga}${r.home ? " at home" : " away"}.`);
    if (r.res === "W" && CONT[r.comp] && !r.home && !r.neutral) ach("euroAway", `A first away win in Europe: ${r.gf}–${r.ga} at ${opp.name}`, `${CONT[r.comp].name}, ${seasonLabel(G.year)}.`);
    const mine = (r.ev || []).filter(e => (e.side === 0) === !!r.home || (r.neutral && false)), count = {}; for (const e of mine) count[e.g] = (count[e.g] || 0) + 1;
    for (const [n, k] of Object.entries(count)) if (k >= 3) ach(`hat.${G.year}.${r.w}.${n}`, `Hat-trick: ${n}${k > 3 ? ` (${k} goals)` : ""}`, `Against ${opp.name}, ${r.gf}–${r.ga}.`);
  }
  if (res.length > start) {
    // Runs, over the club's competitive games (kept across seasons)
    // A run makes a card once, the game it passes the old record (and the record keeps growing quietly after that).
    const S = (G.achRun ||= { w: 0, u: 0, cs: 0 }), RUNS = [["w", "wrun", r => r.res === "W", 5, n => [`Club-record winning run: ${n} in a row, and counting`, `Every competition counted.`]],
      ["u", "urun", r => r.res !== "L", 10, n => [`Club-record unbeaten run: ${n} games, and counting`, `Every competition counted.`]], ["cs", "csrun", r => r.ga === 0, 4, n => [`Club-record clean sheets: ${n} in a row, and counting`, `Nothing conceded in ${n} games.`]]];
    for (const r of res.slice(start)) for (const [k, rk, ok, min, txt] of RUNS) {
      if (!ok(r)) { S[k] = 0; continue; } if (S[k] === 0) S["b" + k] = R[rk] ?? 0; S[k]++;
      if (S[k] === S["b" + k] + 1 && S[k] >= min && R[rk] != null) { const [t, b] = txt(S[k]); addMsg({ type: "ach", title: `🏅 ${t}`, body: b, who: achWho(rk) }); news(`🏅 ${t}`, true); }
      R[rk] = Math.max(R[rk] ?? 0, S[k]); }
    // Doing the double over a derby rival (both league games won this season)
    for (const id of new Set(res.filter(r => LEAGUES[r.comp]).map(r => r.opp))) { const two = res.filter(r => LEAGUES[r.comp] && r.opp === id); if (two.length >= 2 && two.every(r => r.res === "W") && isDerby(c, CL(id))) ach(`ddouble.${G.year}.${id}`, `The double over ${CL(id).name}`, `Both league derbies won in ${seasonLabel(G.year)}.`); }
  }
  G.achRes = { y: G.year, n: res.length };
  // Europe
  for (const K of Object.values(G.cont || {})) if ((K.ko || []).some(RD => RD.ties.some(t => t.w === c.id))) ach("euroKO", `Through a European knockout tie for the first time`, `${CONT[K.key].name}, ${seasonLabel(G.year)}.`);
  if (G.qual && [...(G.qual.CC || []), ...(G.qual.CS || [])].includes(c.id)) ach("euroQual", `Qualified for Europe for the first time`, `The ${(G.qual.CC || []).includes(c.id) ? "Champions Cup" : "Continental Shield"} awaits next season.`);
  // Players
  for (const p of ps) {
    const h = (p.cs || {})[c.id] || [0, 0, 0];
    for (const n of [100, 250, 500]) if (h[0] >= n) ach(`apps${n}.${p.id}`, `${p.name}: ${n} games for the club`, `${POS_NAME[p.pos]}, ${p.age}. ${h[1]} goals along the way.`);
    for (const n of [50, 100, 200]) if (h[1] >= n) ach(`gls${n}.${p.id}`, `${p.name}: ${n} goals for the club`, `In ${h[0]} games.`);
    // (1.2.272) The week he first plays for the club, academy contract or not (it used to wait for his first pro contract,
    // so a boy who'd played the season before was announced in the summer). The inbox card only: no second line in the news.
    if (p.yAcad === c.id && h[0] >= 1 && !(G.achs ||= {})[`debut.${p.id}`]) { G.achs[`debut.${p.id}`] = G.year;
      if (!ACH_QUIET) addMsg({ type: "ach", title: `🏅 Academy graduate ${p.name} makes his debut`, body: `${POS_NAME[p.pos]}, ${p.age}: one of our own.`, who: achWho(`debut.${p.id}`) }); }
    if (favLevel(p, c.id) === 2) ach(`legend.${p.id}`, `${p.name} is a club legend`, `The supporters will be singing his name for years.`);
    for (const a of (p.acc || []).filter(a => a[0] === G.year && ["boot", "glove", "assist"].includes(a[1]))) ach(`acc.${p.id}.${a[0]}.${a[1]}`, `${p.name}: ${a[2]}`, `An individual honour for one of ours.`);
  }
  if (pickXI(c).filter(o => o.p.yAcad === c.id).length >= 3) ach("acad3", `Three of our own in the starting side`, `${pickXI(c).filter(o => o.p.yAcad === c.id).map(o => o.p.name).join(", ")}: academy graduates in the first team.`);
  for (const h of (G.hof || []).filter(h => h.mine)) ach(`hof.${h.name}`, `${h.name} enters the hall of fame`, `Peak rating ${r20(h.peak)}, ${h.apps} games and ${h.goals} goals in his career.`);
  // Fees, crowds and the club
  const tl = (G.tlog || []).filter(m => m.fee > 0);
  const paid = Math.max(0, ...tl.filter(m => m.kind === "in").map(m => m.fee)), got = Math.max(0, ...tl.filter(m => m.kind === "out").map(m => m.fee));
  if (paid) record("feeIn", paid, `Club-record signing: ${money(paid)}`, `${(tl.find(m => m.kind === "in" && m.fee === paid) || {}).name || ""}.`); if (got) record("feeOut", got, `Club-record sale: ${money(got)}`, `${(tl.find(m => m.kind === "out" && m.fee === got) || {}).name || ""}.`);
  const crowd = Math.max(0, ...(c.att || [])); if (crowd) record("crowd", crowd, `Record crowd: ${nth(crowd)}`, `The biggest home crowd in the club's history.`);
  const stBest = Math.max(stHolders(c) || 0, ...(G.history || []).map(h => h.st || 0));
  for (const n of [10000, 25000, 50000]) if (stBest >= n && (ACH_QUIET || (stHolders(c) || 0) >= n)) ach(`st${n}`, `${nth(n)} season-ticket holders`, `${nth(stHolders(c))} have committed for the season.`);
  for (const n of [10000, 25000, 50000, 100000]) if (c.fans >= n) ach(`fans${n}`, `${nth(n)} supporters`, `The club's following has passed ${nth(n)}.`);
  if (G.leagues[c.lg].clubs.every(id => id === c.id || CL(id).fans < c.fans)) ach(`mostFans.${c.tier}`, `The biggest support in the ${LEAGUES[c.lg].name}`, `${nth(c.fans)} supporters: more than any other club in the division.`);
  for (const n of [10e6, 50e6, 100e6, 250e6, 500e6]) if (c.cash >= n) ach(`cash${n}`, `${money(n)} in the bank`, `Club cash has passed ${money(n)}.`);
  for (const n of [20000, 40000, 60000]) if (capacity(c) >= n) ach(`cap${n}`, `A ${nth(n)}-capacity ground`, `${nth(capacity(c))} can now watch us at home.`);
  for (const [k, l] of [["train", "training ground"], ["acad", "academy"]]) for (const n of [5, 10]) if (c.fac[k].lvl >= n) ach(`${k}${n}`, `The ${l} reaches level ${n}`, n === 10 ? `As good as it gets.` : `Halfway to the best there is.`);
  for (const n of [10, 25, 50]) if ((G.history || []).length >= n) ach(`yrs${n}`, `${n} seasons under your ownership`, `Since ${seasonLabel(G.year - n)}.`);
}
// At the end of a season: promotions, finishes, points, an unbeaten league season, a sold-out season, a first profit.
function achSeason(h, c) {
  if (!G.achInit) return; const prev = (G.history || []).slice(1), lr = (G.myRes || []).filter(r => r.comp === h.lg);
  if (h.up) { ach(`up.${h.y}`, `Promoted from the ${LEAGUES[h.lg].name}`, `${seasonLabel(h.y)}: ${ordinal(h.pos)} with ${h.pts} points.`); if (prev[0] && prev[0].up) ach(`b2b.${h.y}`, `Back-to-back promotions`, `Two seasons, two promotions.`); }
  const rank = x => (x.tier - 1) * 40 + x.pos; if (prev.length && prev.every(x => rank(h) < rank(x))) ach(`best.${h.y}`, `The club's highest-ever finish: ${ordinal(h.pos)} in the ${LEAGUES[h.lg].name}`, `${h.pts} points in ${seasonLabel(h.y)}.`);
  if (lr.length >= 20 && lr.every(r => r.res !== "L")) ach(`unbeaten.${h.y}`, `Unbeaten in the league all season`, `${lr.length} games, not one lost.`);
  if (h.pts >= 100) ach(`pts100.${h.y}`, `A 100-point season`, `${h.pts} points.`); else if (prev.length && prev.every(x => h.pts > x.pts)) ach(`pts.${h.y}`, `Club-record points: ${h.pts}`, `More than in any season before.`);
  const homes = c.att || []; if (homes.length >= 10 && homes.every(a => a >= capacity(c) * .995)) ach(`sellout.${h.y}`, `Sold out all season`, `Every home game full.`);
  if (h.inc > h.cost && !prev.some(x => x.inc > x.cost)) ach("firstProfit", `The club's first profitable season`, `${money(h.inc - h.cost)} in profit.`);
}

/* ---------- (1.2.473) The season preview ----------
   Week 1: the bookmakers' view of your division (title, promotion, relegation, the golden boot) and of any European
   competition you're in. Each is the season played out 2,000 times on the clubs' current strength (each side's best
   eleven, as the match engine rates it), with the luck of the match engine's goals: favourites, not certainties. The
   simulation uses its own dice, so it doesn't change what actually happens. */
const PREV_N = 2000;
const prevPois = l => { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; };
function prevSide(c) { const xi = pickXI(c), t = teamPower(c, xi), b = clubBoost(c); return { atk: t.atk + b, def: t.def + b, xi }; }
const prevLam = (A, B, adv) => Math.min(3.5, 1.3 * Math.exp(.065 * (A.atk - B.def + adv)));
// A single game (or a tie) settled on a neutral ground: penalties a coin toss.
function prevGame(A, B, adv) { const x = prevPois(prevLam(A, B, adv)), y = prevPois(prevLam(B, A, -adv)); return x === y ? (Math.random() < .5 ? 0 : 1) : x > y ? 0 : 1; }
function prevTie(A, B) { const x = prevPois(prevLam(A, B, 2)) + prevPois(prevLam(A, B, -2)), y = prevPois(prevLam(B, A, -2)) + prevPois(prevLam(B, A, 2)); return x === y ? (Math.random() < .5 ? 0 : 1) : x > y ? 0 : 1; }
// His share of his side's goals, as the match engine hands them out (position, style, formation, finishing).
function prevShares(c, xi) {
  const md = chModOf(c), w0 = { ST: 5, W: 3, AM: 3, CM: 1.3, DM: .5, FB: .5, CB: .7, GK: 0 };
  const ws = xi.map(o => w0[o.slot] * ((md.sh || {})[o.slot] ?? 1) * Math.pow((o.p.at.fin || 30) / 50, 1.5)), tot = ws.reduce((a, b) => a + b, 0) || 1;
  return xi.map((o, i) => [o.p, Math.min(ws[i], .35 / .65 * (tot - ws[i])) / tot]);
}
function previewLeague(lg) {
  const L = LEAGUES[lg], ids = G.leagues[lg].clubs.slice(), n = ids.length, S = ids.map(id => prevSide(CL(id)));
  const lam = ids.map((_, i) => ids.map((_, j) => i === j ? null : [prevLam(S[i], S[j], 2), prevLam(S[j], S[i], -2)]));
  const top = [], up = Array(n).fill(0), down = Array(n).fill(0), champ = Array(n).fill(0), posSum = Array(n).fill(0);
  // The golden boot: the likeliest scorers (by share of an average side's goals), followed through every run.
  const sh = ids.flatMap((id, i) => prevShares(CL(id), S[i].xi).map(([p, s]) => ({ p, s, i }))).sort((a, b) => b.s - a.s).slice(0, 30);
  const boot = new Map(sh.map(o => [o.p.id, { ...o, w: 0, g: 0 }]));
  const auto = L.auto || 0, po = L.po, dn = L.down || 0;
  for (let s = 0; s < PREV_N; s++) {
    const pts = ids.map(id => -(CL(id).ded || 0)), gd = Array(n).fill(0), gf = Array(n).fill(0);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) { const [a, b] = lam[i][j], x = prevPois(a), y = prevPois(b);
      gf[i] += x; gf[j] += y; gd[i] += x - y; gd[j] += y - x; if (x > y) pts[i] += 3; else if (x < y) pts[j] += 3; else { pts[i]++; pts[j]++; } }
    const ord = ids.map((_, i) => i).sort((a, b) => pts[b] - pts[a] || gd[b] - gd[a] || Math.random() - .5);
    ord.forEach((i, k) => { posSum[i] += k + 1; if (k >= n - dn) down[i]++; if (k < auto) up[i]++; }); champ[ord[0]]++;
    if (po) { const q = ord.slice(po[0] - 1, po[1]); if (q.length === 4) { const a = prevTie(S[q[0]], S[q[3]]) ? q[3] : q[0], b = prevTie(S[q[1]], S[q[2]]) ? q[2] : q[1]; up[prevGame(S[a], S[b], 0) ? b : a]++; } }
    let best = null, bg = -1; for (const o of boot.values()) { const g = prevPois(o.s * gf[o.i] * .88); o.g += g; if (g > bg || (g === bg && Math.random() < .5)) { bg = g; best = o; } } if (best) best.w++;
  }
  const pc = v => v / PREV_N;
  return {
    lg, name: L.name, n, auto, po, dn, tier: L.tier,
    clubs: ids.map((id, i) => ({ id, champ: pc(champ[i]), up: pc(up[i]), down: pc(down[i]), pos: posSum[i] / PREV_N })),
    boot: [...boot.values()].map(o => ({ pid: o.p.id, club: ids[o.i], win: pc(o.w), g: o.g / PREV_N })).sort((a, b) => b.win - a.win || b.g - a.g).slice(0, 5),
  };
}
function previewCont(K) {
  const ids = [...new Set([...K.teams, ...K.groups.flat()])], S = new Map(ids.map(id => [id, prevSide(CL(id))])), win = new Map(ids.map(id => [id, 0]));
  for (let s = 0; s < PREV_N; s++) {
    const first = [], second = [];
    for (const grp of K.groups) { const pts = new Map(grp.map(id => [id, 0])), gd = new Map(grp.map(id => [id, 0]));
      for (const h of grp) for (const a of grp) if (h !== a) { const x = prevPois(prevLam(S.get(h), S.get(a), 2)), y = prevPois(prevLam(S.get(a), S.get(h), -2));
        gd.set(h, gd.get(h) + x - y); gd.set(a, gd.get(a) + y - x); if (x > y) pts.set(h, pts.get(h) + 3); else if (x < y) pts.set(a, pts.get(a) + 3); else { pts.set(h, pts.get(h) + 1); pts.set(a, pts.get(a) + 1); } }
      const o = grp.slice().sort((a, b) => pts.get(b) - pts.get(a) || gd.get(b) - gd.get(a) || Math.random() - .5); first.push(o[0]); if (o[1] != null) second.push(o[1]); }
    let left = shuffle([...first, ...second]);
    while (left.length > 2) { const nx = []; for (let i = 0; i + 1 < left.length; i += 2) nx.push(prevTie(S.get(left[i]), S.get(left[i + 1])) ? left[i + 1] : left[i]); left = shuffle(nx); }
    const w = left.length === 2 ? left[prevGame(S.get(left[0]), S.get(left[1]), 0)] : left[0]; if (w != null) win.set(w, win.get(w) + 1);
  }
  return { key: K.key, name: CONT[K.key].name, clubs: ids.map(id => ({ id, win: win.get(id) / PREV_N })).sort((a, b) => b.win - a.win) };
}
function seasonPreview() {
  const c = my(); if (!c || !G.leagues[c.lg]) return;
  const lg = previewLeague(c.lg), eu = Object.values(G.cont || {}).filter(K => K.teams.includes(c.id)).map(previewCont);
  const me = lg.clubs.find(x => x.id === c.id), fav = lg.clubs.slice().sort((a, b) => b.champ - a.champ)[0];
  G.prevExp = { y: G.year, lg: c.lg, pos: Object.fromEntries(lg.clubs.map(x => [x.id, Math.round(x.pos * 10) / 10])) };  // (1.2.491) for the league review's surprises
  addMsg({ type: "preview", title: `Season preview: ${lg.name}${eu.length ? ` and the ${eu.map(e => e.name).join(" and ")}` : ""}`,
    body: `${CL(fav.id).name} are favourites for the title. The bookmakers expect ${c.name} to finish about ${ord(Math.max(1, Math.round(me.pos)))}.`, lg, eu });
}

/* ---------- (1.2.491) The league review ----------
   At the season's end, for your division: champions and runners-up, who went up and down, the awards (Golden Boot,
   most assists, Golden Glove, Player and Young Player of the Season, Team of the Season), the surprises against the
   pre-season expectation (the season preview's, or failing that the clubs' strength), and the cup winners. */
// The strength of a club's best eleven (its 11 best-rated players), for the surprises when there's no preview to go by.
const squadStr = c => { const r = c.squad.map(P).filter(p => p && !p.acad).map(p => p.ovr).sort((a, b) => b - a).slice(0, 11); return r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0; };
function leagueReview(k, moves) {
  const L = LEAGUES[k], t = table(k), ids = t.map(r => r.id), A = awardsOf(G.year, k);
  const exp = G.prevExp && G.prevExp.y === G.year && G.prevExp.lg === k ? G.prevExp.pos : null;
  const byLvl = ids.slice().sort((a, b) => squadStr(CL(b)) - squadStr(CL(a))), expOf = id => exp && exp[id] != null ? exp[id] : byLvl.indexOf(id) + 1;
  const sur = ids.map((id, i) => ({ id, exp: expOf(id), act: i + 1 })).map(x => ({ ...x, d: x.exp - x.act }));
  const over = sur.filter(x => x.d >= 3).sort((a, b) => b.d - a.d).slice(0, 3), under = sur.filter(x => x.d <= -3).sort((a, b) => a.d - b.d).slice(0, 3);
  const up = moves.filter(([id, to]) => to && to !== "OUT" && ids.includes(id)).map(([id]) => id), down = moves.filter(([id, to]) => (to === null || to === "OUT") && ids.includes(id)).map(([id]) => id);
  const cups = [...Object.entries(G.cups || {}).filter(([, K]) => K.win != null).map(([ck, K]) => [CUP_DEF[ck].name, K.win]), ...Object.values(G.cont || {}).filter(K => K.win != null).map(K => [CONT[K.key].name, K.win])];
  const top = L.tier === 1 ? null : (() => { const pk = LG_KEYS.find(x => LEAGUES[x].tier === 1), pt = table(pk); return pk ? { name: LEAGUES[pk].name, champ: pt[0].id, pots: (awardsOf(G.year, pk).pots || null) } : null; })();
  const me = ids.indexOf(G.club) + 1, champ = CL(ids[0]);
  addMsg({ type: "lgReview", title: `${L.name} ${seasonLabel(G.year)}: the season in review`,
    body: `${champ.name} are champions with ${t[0].pts} points${t[1] ? `, ${t[0].pts - t[1].pts} ahead of ${CL(ids[1]).name}` : ""}.${me ? ` ${my().name} finished ${ord(me)}${exp ? ` (tipped for about ${ord(Math.max(1, Math.round(expOf(G.club))))})` : ""}.` : ""}`,
    d: { k, y: G.year, tab: t.map(r => [r.id, r.pts]), up, down, A: { boot: A.boot || [], assist: A.assist || [], glove: A.glove || [], pots: A.pots || null, young: A.young || null, tots: A.tots || [] }, over, under, cups, top, fromPrev: !!exp } });
}
/* (1.2.491) The same review for a season already over (no points kept: positions only), from the clubs' finishing
   positions, the stored awards and last season's cups. */
function leagueReviewPast(k, y) {
  const L = LEAGUES[k], fin = G.clubs.map(c => [c, (c.tl || []).find(r => r[0] === y && r[1] === k)]).filter(([, r]) => r && r[2] != null).sort((a, b) => a[1][2] - b[1][2]);
  if (!fin.length) return null; const ids = fin.map(([c]) => c.id), A = awardsOf(y, k);
  const nowTier = id => { const c = CL(id), r = (c.tl || []).find(r => r[0] === y + 1); return r && LEAGUES[r[1]] ? LEAGUES[r[1]].tier : c.gone ? 99 : LEAGUES[c.lg] ? LEAGUES[c.lg].tier : L.tier; };
  const up = ids.filter(id => nowTier(id) < L.tier), down = ids.filter(id => nowTier(id) > L.tier);
  const byLvl = ids.slice().sort((a, b) => squadStr(CL(b)) - squadStr(CL(a))), sur = ids.map((id, i) => ({ id, exp: byLvl.indexOf(id) + 1, act: i + 1 })).map(x => ({ ...x, d: x.exp - x.act }));
  const over = sur.filter(x => x.d >= 3).sort((a, b) => b.d - a.d).slice(0, 3), under = sur.filter(x => x.d <= -3).sort((a, b) => a.d - b.d).slice(0, 3);
  const cups = [...Object.entries(G.cupsLast || {}).filter(([, K]) => K.win != null).map(([ck, K]) => [CUP_DEF[ck].name, K.win]), ...Object.values(G.contLast || {}).filter(K => K.win != null).map(K => [CONT[K.key].name, K.win])];
  const pk = LG_KEYS.find(x => LEAGUES[x].tier === 1), pc = L.tier === 1 ? null : G.clubs.find(c => (c.tl || []).some(r => r[0] === y && r[1] === pk && r[2] === 1));
  const top = pc ? { name: LEAGUES[pk].name, champ: pc.id, pots: awardsOf(y, pk).pots || null } : null, me = ids.indexOf(G.club) + 1;
  return addMsg({ type: "lgReview", title: `${L.name} ${seasonLabel(y)}: the season in review`,
    body: `${CL(ids[0]).name} were champions${ids[1] ? `, ahead of ${CL(ids[1]).name}` : ""}.${me ? ` ${my().name} finished ${ord(me)}.` : ""}`,
    d: { k, y, tab: ids.map(id => [id, null]), up, down, A: { boot: A.boot || [], assist: A.assist || [], glove: A.glove || [], pots: A.pots || null, young: A.young || null, tots: A.tots || [] }, over, under, cups, top, fromPrev: false } });
}

/* (1.2.537) Promoted or relegated: an inbox item to reset ticket and season-ticket prices for the new division. */
function tierPricesAsk(up) {
  const c = my(), t = c.prices.ticket, st = c.prices.st, rt = ticketRef(c), rs = stRef(c), fz = priceFrozen();
  G.tierPxDue = { y: G.year + 1, up };  /* (1.2.538) also on the Office to-do list until you've set them */
  addChoice("tierPrices", `${up ? "Promoted" : "Relegated"}: reset your ticket prices?`, `In the ${TIER_NAME[c.tier]}, the going rate for a club like yours is about ${eur(rt)} a ticket and ${eur(rs)} for a season ticket. You charge ${eur(t)} a ticket${st != null ? ` and ${eur(st)} for a season ticket` : " (season tickets already follow the going rate)"}${t > rt * 1.15 ? ", which is high for this level: crowds will fall" : t < rt * .85 ? ", which is cheap for this level: you're leaving money on the table" : ""}.${fz ? " Match tickets are frozen by your promise to the supporters' trust: only season tickets can change." : ""}`,
    ["Set the going rate", "Set the most profitable", "Keep my prices"], { up }, 2);
}
DECIDE.tierPrices = (m, i) => { if (G.tierPxDue && !m.auto) G.tierPxDue.done = true; if (i === 2) return; const c = my(), fz = priceFrozen(), done = [];
  for (const k of fz ? ["st"] : ["ticket", "st"]) { if (i === 0 && k === "st") { delete c.prices.st; done.push(`season tickets ${eur(stRef(c))} (following the going rate)`); continue; }
    const p = i === 0 ? ticketRef(c) : bestPrice(c, k); if (p != null) { c.prices[k] = p; done.push(`${k === "ticket" ? "tickets" : "season tickets"} ${eur(p)}`); } }
  if (done.length) toast(`Prices set: ${done.join(", ")}.`); };
