/* Pre-season friendlies and transfer requests. */
"use strict";

/* ---------- pre-season friendlies ----------
   One in each pre-season week if you like (all eight), arranged any time before that week is played. Away, the host pays you a fee: bigger clubs pay more, and every
   club pays more the keener it is to face a side of your ability (a much stronger club gets little from playing you;
   neighbours like a local game). Home, you keep a reduced gate; bigger visitors draw bigger crowds but take a third of
   it as an appearance fee. Friendlies don't count in players' records. A side with fewer than two starts the season
   rusty for its first four league games; three or more gives it a small edge. */
const MAX_FRIENDLIES = 8;  // one per pre-season week (SUMMER_WEEKS, defined later in season.js)
// Your side's level (cached for a moment: the friendlies page asks it for every club in the game).
let ML_ = { t: 0 };
const myLevel = c => { const k = c.id + ":" + c.squad.length + ":" + G.week; if (ML_.k === k && Date.now() - ML_.t < 2000) return ML_.v; const v = avg(pickXI(c).map(o => o.p.ovr)); ML_ = { k, v, t: Date.now() }; return v; };
/* (1.2.587) A club you used to own always takes a friendly with you. */
const formerClub = x => !!x && !isMine(x) && (G.career || []).some(e => e.id != null ? e.id === x.id : e.club === x.name);
// How keen club x is to play you: 0.1-1.2.
function friendlyInterest(x, c = my()) {
  const gap = x.lvl - myLevel(c);  // how much stronger they are
  let i = 1 - Math.max(0, gap - 4) / 18 - Math.max(0, -gap - 2) / 10;
  if (x.region === c.region) i += .25; else if (x.half === c.half) i += .08;
  i += (c.media || 10) / 400;
  if (x.abroad) i = Math.max(i + .3, .3);  // clubs abroad like an English side on a pre-season tour, whatever its level
  return clamp(i, .03, 1.2);
}
const TOUR_FEE = [0, 400e3, 200e3, 100e3, 50e3, 25e3, 12e3, 6e3];
/* (1.2.589) A club you used to own pays a quarter more for goodwill, and takes no share of the gate at yours. */
const GOODWILL = 1.25;
// (1.2.596) The most an ordinary English club would pay you to visit (worked out once a week): (1.2.642) any club you can book.
let TOP_AF = null;
function topAwayFee(c = my()) { const k = `${G.year}:${G.phase}:${G.week}:${c.id}`; if (TOP_AF && TOP_AF.k === k) return TOP_AF.v;
  TOP_AF = { k, v: 0 }; let v = 0; try { for (const x of [...friendlyAll(), ...(G.friendlies || []).map(f => CL(f.opp))]) if (x && !x.abroad && !formerClub(x)) v = Math.max(v, awayFee0(x, c)); } catch (e) {} /* (1.2.642) any club you could book, not just the shortlist */ TOP_AF.v = v; return v; }
function awayFee(x, c = my()) {
  if (!x.abroad && formerClub(x)) return Math.round(Math.max(awayFee0(x, c), topAwayFee(c)) * GOODWILL / 50) * 50;  // (1.2.596) at least what the best-paying club would, plus goodwill
  return awayFee0(x, c);
}
function awayFee0(x, c = my()) {
  const gate = Math.min(x.cap, x.fans * .6) * REF_TICKET[x.tier] * .5;  // a friendly crowd at friendly prices
  // A club abroad pays a tour fee that covers the trip, and pays it whoever you are: an English side sells tickets.
  // It's set by your standing: several times what an English club of any size would pay a side at your level.
  if (x.abroad) return Math.round(TOUR_FEE[c.tier] * (1 + c.rep / 100) * (.8 + .4 * friendlyInterest(x, c)) / 500) * 500;
  return Math.max(250, Math.round(gate * .35 * Math.pow(friendlyInterest(x, c), 1.5) / 50) * 50);  // little interest, little crowd, little fee
}
function homeFriendly(x, c = my()) {
  const draw = clamp(.35 + (x.rep - c.rep) / 80 + (x.region === c.region ? .1 : 0), .25, 1.2);
  const crowd = Math.min(capacity(c), Math.round(c.fans * draw + x.fans * .02));
  const gate = crowd * c.prices.ticket * .6, fee = x.tier < c.tier && !formerClub(x) ? Math.round(gate / 3) : 0;
  return { crowd, gate: Math.round(gate), fee };
}
/* Opponents worth asking: neighbours, plenty of clubs around your level, a few from every division above you (the
   nearest first), and a couple of clubs abroad for a pre-season tour. The list is fixed for the pre-season (G.fOpts)
   so it doesn't reshuffle while you work through it. */
function friendlyOptions() {
  if (G.fOpts && G.fOpts.y === G.year && G.fOpts.v === 3) return G.fOpts.ids.map(CL).filter(x => x && (!x.gone || x.abroad));
  const c = my(), lv = myLevel(c), all = G.clubs.filter(x => !x.gone && !isMine(x)), taken = new Set();
  const take = l => l.filter(x => !taken.has(x.id)).map(x => (taken.add(x.id), x));
  const old = take(all.filter(formerClub));  // (1.2.587) your old clubs first
  const near = take(all.filter(x => x.region === c.region).sort((a, b) => Math.abs(a.lvl - lv) - Math.abs(b.lvl - lv)).slice(0, 6));
  const level = take(all.filter(x => !taken.has(x.id)).sort((a, b) => Math.abs(a.lvl - lv) - Math.abs(b.lvl - lv)).slice(0, 12));  // the closest to your level, however weak you are
  // Every division above: three from each, those nearest you (same region, then same half) first.
  const above = [];
  for (let t = c.tier - 1; t >= 1; t--) above.push(...take(shuffle(all.filter(x => x.tier === t && !taken.has(x.id)))
    .sort((a, b) => (b.region === c.region) - (a.region === c.region) || (b.half === c.half) - (a.half === c.half)).slice(0, 3)));
  const tour = take(shuffle((G.foreign || []).map(CL).filter(Boolean)).slice(0, 3));
  const list = [...old, ...near, ...level, ...above, ...tour];
  G.fOpts = { y: G.year, v: 3, ids: list.map(x => x.id) };
  return list;
}
// Every club you could ask: all of England's (except yours) and every club abroad. Most won't be keen; you can still ask.
const friendlyAll = () => G.clubs.filter(x => !isMine(x) && (x.abroad ? (G.foreign || []).includes(x.id) : !x.gone));
const freeWeeks = () => { const used = new Set((G.friendlies || []).map(f => f.w)); const out = []; for (let w = G.phase === "summer" ? G.week : SUMMER_WEEKS; w < SUMMER_WEEKS; w++) if (!used.has(w)) out.push(w); return out; };
function askFriendly(x, home, week, quiet) {
  const c = my(), F = (G.friendlies ||= []), free = freeWeeks();
  const w = free.includes(week) ? week : free[0]; if (w == null) return "Every pre-season week already has a friendly.";
  if ((G.fAsked ||= []).includes(x.id)) return `${x.name} have already given you an answer this summer.`;
  G.fAsked.push(x.id);
  if (!formerClub(x) && R() > Math.min(.95, friendlyInterest(x))) { if (!quiet) news(`${x.name} turn down a pre-season friendly.`); return `${x.name} said no.`; }
  F.push({ w, opp: x.id, home, fee: home ? 0 : awayFee(x) }); if (!quiet) try { oldFeesUp(); } catch (e) {}
  news(`Friendly arranged: ${home ? `${x.name} visit` : `away to ${x.name}`} in pre-season week ${w + 1}${home ? "" : ` (they'll pay ${money(awayFee(x))})`}.`);
  return null;
}
/* (1.2.274) One tap: fill every free pre-season week with the best-paying friendly that will have you. Clubs are asked
   in order of what you'd make (home or away, whichever pays more) until each week has a game. Refusals use up that
   club's answer for the summer as usual, but don't each make a news line. */
/* (1.2.591) Every pre-season your old clubs come to visit: booked at home in the last weeks of pre-season (the most
   recent club last), in place of anything already in those weeks. */
/* (1.2.596) An old club's friendly is played wherever pays you more: your gate at home, or their fee away. */
const friendlyNet = x => { const h = homeFriendly(x); return h.gate - h.fee; };
const oldBest = x => { const h = friendlyNet(x), a = awayFee(x); return h >= a ? { home: true, fee: 0 } : { home: false, fee: a }; };
// (1.2.609) Old-club friendlies still to come, booked home or away again for the club you have now (after a move).
function oldRebook() { const from = G.phase === "summer" ? G.week : SUMMER_WEEKS;
  for (const f of G.friendlies || []) if (f.old && f.w >= from && CL(f.opp)) Object.assign(f, oldBest(CL(f.opp))); }
function oldClubFriendlies() {
  if (G.club == null) return [];
  const old = (G.career || []).map(e => G.clubs.find(x => x && !x.gone && !x.abroad && !isMine(x) && (e.id != null ? x.id === e.id : x.name === e.club))).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).slice(-3);
  const from = G.phase === "summer" ? G.week : 0, F = (G.friendlies ||= []), done = [];
  old.forEach((x, i) => { let w = SUMMER_WEEKS - old.length + i;
    if (F.some(f => f.opp === x.id)) return;  // already booked this summer
    /* (1.2.608) its usual slot is gone or holds another old club (a club bought mid-summer): the latest week that's free,
       else the latest week that isn't another old club's */
    const at = k => F.find(f => f.w === k);
    if (w < from || (at(w) && at(w).old)) { w = null; for (let k = SUMMER_WEEKS - 1; k >= from; k--) if (!at(k)) { w = k; break; }
      if (w == null) for (let k = SUMMER_WEEKS - 1; k >= from; k--) if (!at(k).old) { w = k; break; } if (w == null) return; }
    for (let j = F.length - 1; j >= 0; j--) if (F[j].w === w) F.splice(j, 1);
    F.push({ w, opp: x.id, ...oldBest(x), old: true }); (G.fAsked ||= []).includes(x.id) || G.fAsked.push(x.id); done.push([x, w]); });
  if (done.length) news(`Friendlies with your old club${done.length > 1 ? "s" : ""}, wherever pays more: ${done.map(([x, w]) => { const f = F.find(f => f.opp === x.id); return `${x.name} in week ${w + 1} (${f.home ? `at home, about ${money(friendlyNet(x))} on the gate` : `away, they pay you ${money(f.fee)}`})`; }).join(", ")}.`);
  return done;
}
function autoFriendlies() {
  const asked = new Set(G.fAsked || []), val = x => { const h = homeFriendly(x); return Math.max(awayFee(x), h.gate - h.fee); };
  const cands = friendlyAll().filter(x => !asked.has(x.id)).map(x => [x, val(x)]).sort((a, b) => b[1] - a[1]);
  let tried = 0, got = 0, total = 0;
  for (const [x, v] of cands) { const free = freeWeeks(); if (!free.length) break; const h = homeFriendly(x), home = h.gate - h.fee > awayFee(x);
    tried++; if (askFriendly(x, home, free[0], true) == null) { got++; total += v; } }
  return { tried, got, total, left: freeWeeks().length };
}
/* (1.2.642) An old club's away fee is booked at the end of the season, before promotion and the new friendly list; it
   keeps up with what the best-paying club would pay you now, plus goodwill (never less than it was booked at). */
function oldFeesUp() { if (G.club == null || G.phase !== "summer") return;
  for (const f of G.friendlies || []) { if (f.home || f.w < G.week) continue; const x = CL(f.opp); if (!x || x.abroad || !formerClub(x)) continue;
    const bk = Math.max(0, ...(G.friendlies || []).filter(g => !g.home && g.w >= G.week && (y => y && !y.abroad && !formerClub(y))(CL(g.opp))).map(g => g.fee || 0));  // and more than any club you've booked
    const a = Math.max(awayFee(x), Math.round(bk * GOODWILL / 50) * 50); if (a > (f.fee || 0)) f.fee = a; } }
function friendlyWeek() {
  try { oldFeesUp(); } catch (e) { console.error("oldFeesUp", e); }
  const c = my(), f = (G.friendlies || []).find(f => f.w === G.week); if (!f) return;
  const x = CL(f.opp), h = f.home ? c.id : x.id, a = f.home ? x.id : c.id;
  const r = playMatch(h, a, false, true);
  const gf = f.home ? r.hg : r.ag, ga = f.home ? r.ag : r.hg, res = gf > ga ? "W" : gf < ga ? "L" : "D";
  let crowd = null;
  if (f.home) { const m = homeFriendly(x); crowd = m.crowd; earn("friendly", m.gate); if (m.fee) spend("rent", m.fee); }  // (1.2.149) its own line
  else earn("friendly", f.fee);
  c.morale = clamp(c.morale + (res === "W" ? 1.5 : res === "L" ? -1 : 0), 20, 95);
  if (res === "W" && x.tier < c.tier - 1) { moodHit(c, 2); news(`A pre-season win over ${x.name} has the supporters dreaming.`); }
  c.prep = (c.prep || 0) + 1;
  G.myRes.push({ rep: r && r.rep, w: G.week, comp: "F", label: "Friendly", home: f.home, opp: x.id, gf, ga, res, crowd, ev: r.ev, fit: r.fit[f.home ? 0 : 1], plan: r.plan && r.plan[f.home ? 0 : 1], edge: r.edge == null ? null : r.edge * (f.home ? 1 : -1) });
}
// Rust and sharpness at the start of the season.
const prepBonus = c => !isMine(c) || G.phase !== "season" || G.week > 5 ? 0 : (c.prep || 0) < 2 ? -1.5 : (c.prep || 0) >= 3 ? .5 : 0;

/* ---------- transfer requests ----------
   Players get unhappy: good enough to start but on the bench, far too good for your division, paid well below their
   worth, or kept from a move they wanted. Every four weeks an unhappy player may hand in a transfer request. */
function unhappiness(p, c) {
  if ((p.calm != null && p.calm === p.club) || (p.mindY && p.mindY >= G.year) || p.acad || p.loan || p.age > 33 || p.req || lastDealY(p) === G.year || p.inW === windowId() || p.keep) return null;  // not in the season he signed or re-signed
  const why = [], xi = pickXI(c).map(o => o.p), med = avg(xi.map(q => q.ovr)), games = ((G.leagues[c.lg].tab || {})[c.id] || {}).p || 0;
  let s = 0;
  if (games >= 10 && !xi.includes(p) && p.ovr >= med && p.s.app < games * .3) { s += 2; why.push("playing time"); }
  // Ambition: a player far too good for the division wants to play higher. In the Premier Division there's nowhere
  // higher: he only wants a club that wins things and plays in Europe, so a successful club (champions or top-four
  // recently, in Europe, or near the top now) gives him none. Lower down, a club going up (top of the table, or just
  // promoted) holds him a while longer.
  { const H = G.history || [], pos = G.leagues[c.lg].tab ? table(c.lg).findIndex(r => r.id === c.id) + 1 : 0;
    const winning = c.tier === 1 ? (inEurope(c) || H.slice(0, 2).some(h => h.club === c.name && h.tier === 1 && h.pos <= 4) || (pos && pos <= 4)) : (H[0] && H[0].up) || (pos && pos <= 2);
    const over = p.ovr - TIER_LVL[c.tier];
    // (1.2.144) Not while he holds your promise that the club is going places: it's judged at the end of the season.
    const promised = (p.ambPromise && p.ambPromise.y === G.year) || (p.glad && p.glad >= G.year) || sellNextLive(p) || (p.yAcad === c.id && p.age <= 18);  // (1.2.148) nor a lad from your own academy, 18 or under
    if (!promised && (c.tier === 1 ? !winning && over >= 6 : over >= 10 && !(winning && over < 16))) { s += 1 + Math.max(0, over - 10) / 6; why.push(c.tier === 1 ? "wanting to win trophies and play in Europe" : "ambition"); } }
  // He agreed his wage: no complaint about it until he's played a season on it.
  // (1.2.141) Not while his pay is frozen.
  if (!(p.payFreeze && G.year < p.payFreeze) && ((p.wage < marketWage(p.ovr, (my() || {}).tier) * .6 && settledPay(p)) || p.payGrudge)) { s += 1 + (p.payGrudge || 0) * .5; why.push("wages"); }
  if (p.blocked) { s += p.blocked * 1.2; why.push("a blocked move"); }
  if (p.mgrGrief && !(p.mgrGrief.angry && !p.follow) && G.year * 100 + G.week - p.mgrGrief.t < 24 && !(p.cb && p.cb.v >= .4)) { s += 1 + p.mgrGrief.v * 2; why.push(p.mgrGrief.to != null ? "wanting to follow his old manager" : "the manager leaving"); }
  if (p.nfs && nfsGrudge(p, c)) { s += 1; why.push("being made not for sale"); }
  // The manager's system: no place for his position, or a style that doesn't suit him, matters to those who care.
  const pr = prefsOf(p, P_FACTORS), fit = systemFit(p), cares = 1 + (pr.pri.form + pr.pri.time) * 3;
  if (fit.slots === 0) { s += .8 * cares; why.push("having no place in the manager's system"); }
  else if (fit.style < -.4) { s += .5 * cares; why.push("a style of play that doesn't suit him"); }
  if (fit.slots > 0 && fit.mates < -.5 && xi.includes(p)) { s += .4 * cares; why.push("not clicking with the players around him"); }
  // How the club is doing: a starter clearly too good for the division below doesn't want to go down with it; a title
  // race or promotion push keeps everyone happier.
  { const st = clubSit(c);
    if (st.fight && games >= 15 && c.tier < 7 && xi.includes(p) && p.ovr >= TIER_LVL[c.tier + 1] + 8) { s += .8 + (pr.top.includes("prest") ? .8 : 0); why.push("the relegation fight"); }
    if (st.m >= .4 && s) s = Math.max(0, s - .8 * st.m); }
  if (p.bond) s = Math.max(0, s - p.bond * .25);  // your congratulations (or criticism) colour how he feels
  return s ? { s, why } : null;
}
/* Pay rises: every four weeks a player paid well under his worth (under 80% of the going rate for his rating) may ask
   for one, up to the going rate. Give it, meet him halfway (he'll take it, a little grudgingly), or refuse (he's
   unsettled and the grievance stays). Left unanswered, your head of recruitment decides on the wage budget. */
// A player who joined this season (summer or January) doesn't ask for a new deal until next season.
// The season he signed, joined, or last had his pay settled (a new deal or a rise).
const lastDealY = p => Math.max(p.dealY || 0, ...(p.payLog || []).filter(x => ["signed", "new deal", "pay rise", "first professional contract", "contract renewal"].includes(x.why)).map(x => x.y), ...(G.tlog || []).filter(m => m.kind === "in" && m.id === p.id).map(m => m.y));
// He agreed his wage when he signed or re-signed, so he doesn't ask for more until the season after next: a full
// season on the deal after the one he joined in. A breakout season can still bring a demand the season after.
const settledPay = p => G.year - lastDealY(p) >= 2;
const joinedThisSeason = p => (p.payLog || []).some(x => x.why === "signed" && x.y === G.year) || (G.tlog || []).some(m => m.kind === "in" && m.id === p.id && m.y === G.year);
function payReviews() {
  const c = my(); if (G.phase === "playoffs" || G.week % 4 !== 0) return;
  let n = 0;
  for (const p of c.squad.map(P)) {
    if (n >= 2) break;
    if (p.acad || p.loan || p.agreed || p.age > 35 || p.payY === G.year || (p.payFreeze && G.year < p.payFreeze) || joinedThisSeason(p) || G.inbox.some(m => m.key === "raise" && !m.done && m.data.pid === p.id)) continue;
    const form = Math.max(0, seasonForm(p)), star = form >= .9 && p.s.app >= 10;
    // A breakout season: he wants paying like the player he's become, and he'll threaten to go if you won't.
    // What he asks for: what it would take to keep him (the figure on his contract page), plus 10-20% for the season he's had.
    // Never more than a quarter over the going rate for his level, however good the season.
    const keep = star ? renewTerms(p).min : null, ask = star ? Math.round(Math.min(Math.max(p.wage * 1.15, (keep || demandWage(p, c) * 1.2) * (1.1 + form * .1)), Math.max(p.wage * 1.15, demandWage(p, c) * 1.25)) / 100) * 100 : 0;
    // A player who took less to join (he wanted to come) honours it: no breakout demand until the season after next.
    const gaveUp = p.keen && p.keen.club === c.id && G.year - (p.keen.y || 0) < 2;
    if (star && !gaveUp && G.year > lastDealY(p) && p.wage < ask / 1.15 && R() < .5) {
      const half = Math.round((p.wage + ask) / 2 / 100) * 100;
      p.payY = G.year; n++;
      addChoice("raise", `${p.name} wants a new deal after ${formWord(form) || "a great season"}`, `${POS_NAME[p.pos]}, ${p.age}, rated ${r20(p.ovr)}: ${p.s.g} goals and ${p.s.a} assists in ${p.s.app} games. He earns ${pw(p.wage)} and wants ${pw(ask)}. His agent says he'll hand in a transfer request if he doesn't get it.`,
        [`Give him ${pw(ask)}`, `Offer ${pw(half)}`, "Refuse"], { pid: p.id, worth: ask, half, threat: true }, 1);
      continue;
    }
    if (!settledPay(p)) continue;
    const worth = Math.round(demandWage(p, c) / 100) * 100; if (p.wage >= worth * .8 || R() > .35) continue;
    p.payY = G.year; n++;
    const half = Math.round((p.wage + worth) / 2 / 100) * 100, room = c.budget.wages - wageBill(c) >= worth - p.wage;
    addChoice("raise", `${p.name} asks for a pay rise`, `${POS_NAME[p.pos]}, ${p.age}, rated ${r20(p.ovr)}. He earns ${pw(p.wage)}; players of his standard get about ${pw(worth)}. He wants that.`,
      [`Give him ${pw(worth)}`, `Meet him halfway (${pw(half)})`, "Refuse"], { pid: p.id, worth, half }, room ? 0 : 2);
  }
}
DECIDE.raise = (m, i) => {
  const p = G.players[m.data.pid]; if (!p || p.club !== G.club) return;
  const was = p.wage;
  // A pay rise comes with a new contract: four years (three if you met him halfway), or longer if he already had it.
  if (i === 0) { p.wage = Math.max(p.wage, m.data.worth); logPay(p, was, "pay rise"); p.unsettled = 0; p.payGrudge = 0; p.dealY = G.year; p.yrs = Math.max(p.yrs, 4); p.expiring = false; news(`${p.name} gets his pay rise: ${pw(p.wage)} on a new deal with ${p.yrs} years to run.`); }
  else if (i === 1 && !(m.data.threat && R() < .4)) { p.wage = Math.max(p.wage, m.data.half); logPay(p, was, "pay rise"); p.dealY = G.year; p.yrs = Math.max(p.yrs, 3); p.expiring = false; news(`${p.name} accepts ${pw(p.wage)} on a new deal with ${p.yrs} years to run, though he wanted more.`); }
  else if (m.data.threat) {
    // He carries out the threat (a half-hearted offer can do it too).
    p.req = G.year; p.reqWhy = { y: G.year, w: ["wages"] }; p.list = true; p.unsettled = Math.max(p.unsettled || 0, 10); p.unsW = "you turned down his request for a pay rise"; p.payGrudge = (p.payGrudge || 0) + 1;
    news(`${p.name} hands in a transfer request after ${i === 1 ? "your offer fell short" : "his demands were turned down"}. He's on the transfer list.`, true);
  }
  else { p.unsettled = Math.max(p.unsettled || 0, 6); p.unsW = "you turned down his request for a pay rise"; p.payGrudge = (p.payGrudge || 0) + 1; news(`${p.name}'s request for a pay rise is turned down. He's unsettled.`, true); }
};
function requestsCheck() {
  payReviews();
  const c = my(); if (G.phase === "playoffs" || G.week % 4 !== 2) return;
  mindChange(c);
  for (const p of c.squad.map(P)) {
    // Loyal players (and fan favourites) put up with more before asking to leave; mercenaries ask sooner.
    const u = unhappiness(p, c), stay = (1.6 - 1.2 * loyaltyOf(p)) * (1 - Math.min(1, loveOf(p, c.id) / LEGEND) * .4);
    if (!u || R() > clamp(u.s * .07 * stay, 0, .35 * Math.max(1, stay))) continue;
    p.req = G.year; p.reqWhy = { y: G.year, w: u.why };
    addChoice("treq", `${p.name} hands in a transfer request`, `${POS_NAME[p.pos]}, ${p.age}, rated ${r20(p.ovr)}. He's unhappy about ${u.why.join(" and ")}.`,
      ["Accept: put him on the transfer list", `Offer a new deal (${pw(newDealWage(p))})`, "Ask what it would take to keep him"], { pid: p.id, why: u.why }, 0);
    return;  // one at a time
  }
}
/* (1.2.290) Talking to a player who's above your level about his future, before he asks to go. Two offers:
   - Sell him next summer: he settles for the rest of the season, and next summer he goes on the transfer list. Turn
     down a bid for him from a club at a higher level then and he won't forgive you.
   - Promotion first: he stays to help you go up this season. Go up and he's glad he stayed; miss out and, as agreed, he
     goes on the transfer list next summer. Not every player will wait: the further above your level, and the further
     you are from the top two, the less likely he is to agree. If he says no, ask again next season. */
// (1.2.296) The summer you promised to sell him: he stays on the transfer list (you can't take him off, protect him or make
// him not for sale), and if he's still here when the window shuts he's furious.
const promisedSale = p => !!p && p.sellNext === G.year && G.phase === "summer" && p.club === G.club;
const sellNextLive = p => !!p.sellNext && (G.year < p.sellNext || (G.year === p.sellNext && G.phase === "summer"));
const overLevel = (p, c = my()) => c.tier === 1 ? 0 : p.ovr - TIER_LVL[c.tier];
const futureOK = p => { const c = my(); return !!p && p.club === G.club && !p.acad && !p.loan && c.tier > 1 && !p.req && overLevel(p, c) > 4 && !sellNextLive(p) && !(p.ambPromise && p.ambPromise.y === G.year); };
function upChance(p) {
  const c = my(), over = overLevel(p, c), T = G.leagues[c.lg].tab ? table(c.lg) : [], pos = T.findIndex(r => r.id === c.id) + 1, games = ((G.leagues[c.lg].tab || {})[c.id] || {}).p || 0;
  const H = G.history || [], rising = (H[0] && H[0].up) || (pos && pos <= 2 && games >= 5);
  return clamp(.85 - Math.max(0, over - 10) * .05 + (rising ? .1 : 0) - (games >= 10 && pos > T.length / 2 ? .25 : 0) + loyaltyOf(p) * .1, .1, .95);
}
// The summer window shuts with him still here: a broken promise. He's furious: a transfer request, deeply unsettled, and
// the rest of the squad notes it.
function promiseUnkept() {
  for (const p of my().squad.map(P)) { if (!p || p.sellNext !== G.year) continue; delete p.sellNext;
    p.req = G.year; p.reqWhy = { y: G.year, w: ["a broken promise"] }; p.list = true; p.nfs = false; p.keep = false; p.unsettled = Math.max(p.unsettled || 0, 30); p.unsW = "you broke your promise to sell him this summer"; p.blocked = (p.blocked || 0) + 2; p.payGrudge = (p.payGrudge || 0) + 2; p.bond = 0;
    trust("manager", -3, null, "Players' trust in your word");
    news(`${p.name} is furious: you promised to sell him this summer and the window has shut with him still here. He's handed in a transfer request.`, true);
    addMsg({ type: "info", pid: p.id, title: `${p.name} is furious`, body: `You promised to sell him this summer, and the window shut with him still at the club. He's handed in a transfer request, he's deeply unsettled and it will show in his football. He stays on the transfer list; sell him in January if you can.` }); }
}
/* (1.2.300) A change of heart. A player who asked to leave this summer (a transfer request, or your promise to sell him
   next summer) may decide to stay after all, if the reason he wanted out has gone away:
   - the team is doing far better than expected (in the promotion places, or the top four in the Premier Division, or
     well above where it was tipped to finish), or it has just gone up; this counts most for those who wanted out for
     ambition, trophies or the relegation fight;
   - he wanted games and he's now a regular in the side;
   - and the more loyal he is, the more the fans love him and the more faith you've shown in him, the likelier.
   Money and blocked moves aren't answered by results: those players rarely change their minds; a broken promise never.
   Checked every four weeks from the tenth game, and at the end of the season. He withdraws the request (or lets you off
   the promise), comes off the list and is settled for the rest of the season. You can still sell him if you want to. */
const reqWhyOf = p => p.reqWhy && p.reqWhy.y === p.req ? p.reqWhy.w : ((G.inbox || []).filter(m => m.key === "treq" && m.data && m.data.pid === p.id && Array.isArray(m.data.why)).pop() || { data: {} }).data.why || [];
function mindChange(c = my(), end = null) {
  if (!c || c.abroad || !c.lg || !G.leagues[c.lg]) return;
  const T = G.leagues[c.lg].tab ? table(c.lg) : [], pos = T.findIndex(r => r.id === c.id) + 1, games = ((G.leagues[c.lg].tab || {})[c.id] || {}).p || 0;
  if (!end && (G.phase !== "season" || games < 10)) return;
  const e = (G.expRank || {})[c.id], sit = clubSit(c).m, n = T.length || 20, well = q => e && q && q <= e - 8 && q <= n / 2;  // well above where it was tipped, and in the top half
  const flying = end ? (end.up || (c.tier === 1 && end.pos <= 4) || well(end.pos)) : (sit >= .4 || well(pos));
  const xi = pickXI(c).map(o => o.p);
  for (const p of c.squad.map(P)) {
    if (!p || p.loan || p.acad || p.agreed || p.age > 33 || G.inbox.some(m => m.type === "bid" && !m.done && m.pid === p.id)) continue;
    const asked = p.req && (listWho(p) === "req" || !p.list), promised = !p.req && sellNextLive(p) && !promisedSale(p);
    if (!asked && !promised) continue;
    const why = promised ? ["ambition"] : reqWhyOf(p); if (why.includes("a broken promise")) continue;
    const amb = why.some(w => /ambition|trophies|relegation/.test(w)) || promised;
    let ch = 0; const R2 = [];
    if (flying) { ch += amb ? .3 : .12;
      R2.push(end && end.up ? "the club's promotion" : `the season the club ${end ? "has had" : "is having"} (${ord(end ? end.pos : pos)}${e && (end ? end.pos : pos) < e ? `, when it was tipped for ${ord(e)}` : ""})`); }
    if (why.includes("playing time") && xi.includes(p) && p.s.app >= games * .6 && games >= 10) { ch += .3; R2.push("a regular place in the side"); }
    if (!ch) continue;
    if (why.includes("wages") && p.payGrudge) ch *= .4;
    if (why.includes("a blocked move") || p.blocked) ch *= .5;
    if (amb && overLevel(p, c) - (end && end.up ? 8 : 0) >= 16) ch *= .4;  // far too good for you, whatever the results
    ch *= .7 + loyaltyOf(p) * .6 + Math.min(1, loveOf(p, c.id) / LEGEND) * .3;
    if (p.bond > 0) ch += Math.min(.15, p.bond * .04);
    if (end) ch *= 1.5;  // the summer is about to decide it: a season's worth of thinking
    if (R() > clamp(ch, 0, .7)) continue;
    // He stays.
    const wasListed = p.list, byReq = p.req && listWho(p) === "req";
    if (promised) { delete p.sellNext; if (p.goPromise && p.goPromise <= G.year + 1) delete p.goPromise; }
    else { p.req = 0; if (byReq) { p.list = false; delete p.askP; } delete p.strike; delete p.struck; delete p.reqK; delete p.reqN; delete p.reqWhy; }
    p.unsettled = 0; p.blocked = Math.max(0, (p.blocked || 0) - 1); p.mindY = G.year; p.bond = Math.min(6, (p.bond || 0) + .5); if (p.wm) delete p.wm;
    for (const m of G.inbox || []) if (!m.done && ["treq", "keepTerms"].includes(m.key) && m.data && m.data.pid === p.id) { m.done = true; m.answer = "withdrawn: he's changed his mind"; }
    const say = R2.join(" and "), what = promised ? "He no longer wants you to sell him this summer: you're released from your promise." : `He's withdrawn his transfer request${byReq && wasListed ? " and comes off the transfer list" : ""}.`;
    news(`${p.name} has changed his mind: ${say} ${R2.length > 1 ? "have" : "has"} persuaded him to stay.`, true);
    addMsg({ type: "info", pid: p.id, title: `${p.name} wants to stay`, body: `${say[0].toUpperCase() + say.slice(1)} ${R2.length > 1 ? "have" : "has"} changed his mind. ${what} ${end ? "He's happy to stay." : "He's settled for the rest of the season."} If you'd still rather sell him, you can put him on the transfer list yourself.`, go: "squad" });
  }
}
function futurePromise(p, k) {
  const c = my(); if (!futureOK(p)) return null;
  if (k === "sell") { p.sellNext = G.year + 1; dropPoachCards(p); dropBidsStay(p); p.goPromise = Math.max(p.goPromise || 0, G.year + 1); p.unsettled = 0;
    news(`You tell ${p.name} you'll sell him next summer to a club at his level. He settles down for the rest of the season.`, true);
    return { ok: true, t: `He's happy with that, and settles down for the rest of the season. Next summer he goes on the transfer list and stays there. If he's still here when the window shuts, or you turn down a bid from a club at a higher level, he'll be furious.` }; }
  if (p.promNo === G.year) return { ok: false, t: `He's already told you he won't wait. Ask again next season.` };
  if (R() < upChance(p)) { p.ambPromise = { y: G.year, tier: c.tier, go: true }; p.unsettled = 0; dropPoachCards(p); dropBidsStay(p);
    news(`${p.name} agrees to stay and help get the club promoted. If you don't go up, he goes on the transfer list next summer.`, true);
    return { ok: true, t: `He'll stay and help get you promoted. If you go up, he's glad he stayed. If you don't, he goes on the transfer list next summer, as agreed.` }; }
  p.promNo = G.year; news(`${p.name} won't wait for promotion: he wants to know he'll be moving on.`, true);
  return { ok: false, t: `He won't wait for promotion. You can still offer to sell him next summer.` };
}
/* Asking a player what it would take to keep him: he names his terms, one for each thing he's unhappy about, and you
   pick one (or let him go, or refuse him). Each term settles him if it answers what's really bothering him. */
// A club bigger than yours, for a player's "let me go if a big club comes in": a bigger name than you, a Champions Cup
// side, or one of the top four (by standing) in its own country abroad.
function bigClubFor(x, c = my()) {
  if (!x || x.id === c.id) return false;
  if ((x.rep || 0) > (c.rep || 0)) return true;
  if ((((G.cont || {}).CC || {}).teams || []).includes(x.id)) return true;
  if (x.abroad) { const same = G.clubs.filter(y => y.abroad && y.country === x.country && (G.foreign || []).includes(y.id)).sort((a, b) => (b.rep || 0) - (a.rep || 0)); return same.indexOf(x) >= 0 && same.indexOf(x) < 4; }
  return false;
}
function keepTerms(p, why) {
  const c = my(), T = [], keepWage = Math.round(Math.max(p.wage * 1.1, renewTerms(p).min || demandWage(p, c)) / 100) * 100;
  if (why.some(w => /manager/.test(w))) T.push({ k: "pay", l: `A new contract at ${pw(keepWage)}`, d: "and a promise the new manager will build around him" });
  if (why.includes("wages") || why.includes("a blocked move")) T.push({ k: "pay", l: `A new contract at ${pw(keepWage)}`, d: `what he thinks he's worth, less than his agent's ${pw(newDealWage(p))}` });
  if (why.includes("a blocked move")) T.push({ k: "promise", l: "A promise he can go if a big club bids next summer", d: "a club bigger than us: a Champions Cup side, a bigger name than ours, or one of the top four abroad; break it and he won't forgive you" });
  if (why.includes("playing time")) T.push({ k: "start", l: "A guaranteed place in the side", d: "he starts whenever he's fit (\"Insist he starts\")" });
  if (why.includes("being made not for sale")) T.push({ k: "nfs", l: "Take him off \"not for sale\"", d: "clubs can bid for him again" });
  if (why.some(w => /trophies|ambition/.test(w))) T.push({ k: "ambition", l: c.tier === 1 ? "A promise of a title challenge and Europe" : "A promise of promotion", d: "he'll judge you on it at the end of the season" });
  if (!T.length) T.push({ k: "pay", l: `A new contract at ${pw(keepWage)}`, d: "a fresh start" });
  addChoice("keepTerms", `${p.name}: what it would take to keep me`, `He tells you straight. ${T.map(t => `${t.l} (${t.d})`).join("; ")}.`,
    [...T.map(t => t.l), "Let him go: put him on the transfer list"], { pid: p.id, terms: T.map(t => t.k), wage: keepWage }, T.length);
}
DECIDE.keepTerms = (m, i) => {
  const p = G.players[m.data.pid]; if (!p || p.club !== G.club) return; const k = m.data.terms[i];
  const settle = why => { p.req = 0; p.unsettled = 0; p.blocked = 0; p.payGrudge = 0; news(`${p.name} withdraws his transfer request: ${why}.`, true); };
  if (k === "pay") { const was = p.wage; p.wage = Math.max(p.wage, m.data.wage); logPay(p, was, "new deal"); p.yrs = Math.max(p.yrs, 4); p.dealY = G.year; p.expiring = false; settle(`he signs a new ${p.yrs}-year deal at ${pw(p.wage)}`); }
  else if (k === "promise") { p.goPromise = G.year + 1; dropBidsStay(p); settle("you've promised he can go if a big club comes in next summer"); }
  else if (k === "start") { p.force = true; settle("he's promised a place in the side"); }
  else if (k === "nfs") { setNotForSale(p, false); settle("he's available again"); }
  else if (k === "ambition") { p.ambPromise = { y: G.year, tier: (my() || {}).tier }; dropBidsStay(p); settle("you've promised him the club is going places"); }
  else { p.list = true; p.nfs = false; p.req ||= G.year; news(`${p.name} is transfer-listed at his own request.`); }
};
// (1.2.199) A transfer request can't be refused: he goes on the list unless he withdraws it (a new deal that answers him,
// or terms that keep him). Cards from before have a "Refuse": that now lists him too.
DECIDE.treq = (m, i) => {
  const p = G.players[m.data.pid]; if (!p || p.club !== G.club) return; const o = (m.opts || [])[i] || "";
  if (/^Ask what/.test(o)) return keepTerms(p, m.data.why || []);
  if (!/^Offer a new deal/.test(o)) { p.list = true; p.nfs = false; p.req ||= G.year; news(`${p.name} is transfer-listed at his own request.`); return; }
  {
    // Money and blocked moves are fixed by a better contract; playing time and ambition only sometimes.
    const fixable = m.data.why.every(w => w === "wages" || w === "a blocked move") || (m.data.why.some(w => /manager/.test(w)) && R() < .65) || R() < .4;
    newDeal(p);
    if (fixable) { p.req = 0; news(`${p.name} withdraws his transfer request.`); }
    else { p.list = true; p.req ||= G.year; news(`${p.name} takes the new contract but still wants to leave. He's on the transfer list.`, true); }
    return;
  }
};
