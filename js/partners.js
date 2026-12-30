/* Your network: a bigger partner club that lends you players, and up to three feeder clubs in lower divisions that
   you fund. Feeders take your young players on loan first, get stronger with your money, and give you first refusal
   on their best youngsters. Loans last until the end of the season. */
"use strict";

const MAX_FEEDERS = 3;
const net = () => G.net || (G.net = { partner: null, feeders: [] });
const isFeeder = id => net().feeders.some(f => f.id === id);

/* ---------- loans ---------- */
// share: the part of his wage the borrowing club pays.
function loanOut(p, to, share = .5) {
  const c = my(); logMove("loanout", p, { club: to.name, share, wage: p.wage, by: "you" }); p.loan = { from: c.id, to: to.id, share };
  if (p.rt) { delete p.rt; news(`${p.name}'s retraining is called off while he's on loan. He keeps his one retrain.`, true); }  /* (1.2.492) no retraining on loan */
  c.squad = c.squad.filter(id => id !== p.id); to.squad.push(p.id); p.club = to.id; capSquad(to, p);
  (G.loanList ||= []).push(p.id);
  p.loanList = false; lapseBids(p, "he's gone out on loan");
  news(`${p.name} goes on loan to ${to.name}${to.abroad ? ` in ${COUNTRY[to.country].name}` : ""} for the rest of the season. They pay ${share >= 1 ? "all" : Math.round(share * 100) + "%"} of his wages.`);
}
// Loan targets: young players a club would lend (not in its first team), from English or foreign clubs.
const loanable = p => p.club >= 0 && p.club !== G.club && !p.loan && !p.acad && (!CL(p.club).gone || CL(p.club).abroad);  // (1.2.377) any age, not just 23 or under
// What your club pays him a year: his full wage, or your share of it while he is on loan to you.
const myWage = p => p.loan && p.loan.to === G.club ? p.wage * p.loan.share : p.wage;
/* A loan is about games at the right level: any club, however big, lends a player to a club in the division that suits
   his ability, or one below it, but not further down (he'd learn nothing). */
// ...but a youngster already good enough to start for an average side in his own division only goes to that division.
const lendsTo = (p, c = my()) => { const nt = naturalTier(p); return c.tier - nt <= (p.ovr >= TIER_XI[nt] - 1 ? 0 : 1); };
const inTheirXI = p => pickXI(CL(p.club)).some(o => o.p === p);
// Non-league football (the National Division and below) allows loans all season; above that, only in a window.
const loansOpen = () => windowOpen() || (G.club != null && (my() || {}).tier >= 5);
/* (1.2.310) A loan agreed ahead of January: in the autumn, with the window shut, you can agree a loan now and he joins
   when the January window opens (until the end of the season). It counts towards your five loans from the day it's agreed. */
const preLoanOK = () => G.club != null && G.phase === "season" && G.week < JAN[0] && !loansOpen();
const loansDue = () => Object.values(G.players).filter(q => q && q.loanToMe);
/* Borrowing: you name the share of his wages you'll pay. Each club has a figure in mind for this window (lower for your
   partner club and for youngsters who need games, higher abroad); offer at least that and he comes. Below it they
   tell you what they want, and after three tries they stop listening. Some won't lend him at all. */
/* A parent club's loan policy: how much of a borrowed player's wages it usually covers (40% to all of it; generous
   owners more). Not a promise: for a given player in a given window it may cover a tenth or two less, now and then more. */
const partnerCover = x => x.pcov ??= clamp(Math.round((.68 + normal() * .15 + (ownStyle(x).spend > 0 ? .08 : 0)) * 10) / 10, .4, 1);
function playerLoanTerms(p, from = CL(p.club)) {
  const w = windowId(), partner = isPartner(from.id);
  // A partner never refuses, whatever was decided before (an older save, or terms set before the partnership began).
  if (p.lt && p.lt.w === w) { if (partner) { p.lt.no = false; if (!p.lt.pc) { p.lt.pc = true; p.lt.min = clamp(Math.round((1 - partnerCover(from)) * 10) / 10, 0, .6); } } return p.lt; }
  if (partner) { const d = R() < .55 ? 0 : R() < .7 ? -.1 * ri(1, 2) : .1;  // a partner always lends, covering about its usual share
    return p.lt = { w, min: clamp(Math.round((1 - partnerCover(from) - d) * 10) / 10, 0, .6), tries: 0, no: false }; }
  const v = .55 + normal() * .15 + (from.abroad ? .05 : 0) - (p.age <= 20 ? .1 : 0);
  return p.lt = { w, min: clamp(Math.round(v * 10) / 10, 0, 1), tries: 0, no: R() < .2 };
}
// What his club wants you to pay in wages to borrow him this window, or null if he isn't available to you.
const loanPay = p => { if (p.club < 0 || !lendsTo(p)) return null; const T = playerLoanTerms(p); return T.no ? null : Math.round(p.wage * T.min / 100) * 100; };
/* At most five players on loan at any club at once (1.2.37): every way in counts (your requests, partner clubs, your head
   of recruitment, AI loans, AI borrowing, relegated clubs' forced loans). */
const LOAN_MAX = 5, loansIn = c => c.squad.reduce((n, id) => { const q = G.players[id]; return n + (q && q.loan && q.loan.to === c.id ? 1 : 0); }, 0);
const loanFull = c => loansIn(c) + (c.id === G.club ? loansDue().length : 0) >= LOAN_MAX;
function askLoan(p, share) {
  if (G.acadOnly && !acadBack(p)) return { ok: false, t: "Academy only: no loans in, except players who came through your academy." };
  const from = CL(p.club), T = playerLoanTerms(p);
  if (embargoed(my())) return { ok: false, t: "You can't take players on loan: the club is under a transfer embargo." };
  if (loanFull(my())) return { ok: false, t: `You already have ${LOAN_MAX} players on loan, the most a club can have: send one back or wait for the summer.` };
  if (!lendsTo(p)) return { ok: false, t: `${from.name} won't send ${p.name} that far down: he's a ${TIER_NAME[naturalTier(p)]} player and they want him playing at that level.` };
  if (T.no) return { ok: false, t: `${from.name} want to keep ${p.name}: he isn't available on loan.` };
  if (share >= T.min && preLoanOK()) { p.loanToMe = { from: from.id, share, y: G.year, w: G.week };
    news(`Loan agreed: ${p.name} (${p.pos}, rated ${r20(p.ovr)}) will join from ${from.name} when the January window opens, until the end of the season; you'll pay ${Math.round(share * 100)}% of his wages.`, true);
    return { ok: true, t: `${from.name} agree: ${p.name} joins on loan when the January window opens (week ${JAN[0]}), until the end of the season. You'll pay ${Math.round(share * 100)}% of his wages (${pw(p.wage * share)}).` }; }
  if (share >= T.min) { loanIn(p, from, share); return { ok: true, t: `${from.name} agree: ${p.name} joins on loan until the end of the season. You pay ${Math.round(share * 100)}% of his wages (${pw(p.wage * share)}).` }; }
  if (++T.tries >= 3) { T.no = true; return { ok: false, t: `${from.name} have had enough of haggling: ${p.name} isn't available to you this window.` }; }
  return { ok: false, t: `${from.name} say no: they want you to pay at least ${Math.round(T.min * 100)}% of his wages (${pw(p.wage * T.min)}). ${3 - T.tries} more ${3 - T.tries === 1 ? "try" : "tries"} before they give up.` };
}
/* A loan agreed before shares could be negotiated was fixed at half his wages: you get one chance to renegotiate it,
   on the same terms as a new loan (offer at least what his club has in mind; three tries). */
function redoLoan(p, share) {
  const from = CL(p.loan.from), T = playerLoanTerms(p, from), was = p.loan.share;
  if (share >= T.min) { p.loan.share = share; p.loan.redo = false; return { ok: true, t: `${from.name} agree: you now pay ${Math.round(share * 100)}% of ${p.name}'s wages (${pw(p.wage * share)}), down from ${Math.round(was * 100)}%.` }; }
  if (++T.tries >= 3) { p.loan.redo = false; return { ok: false, t: `${from.name} won't discuss it any more: you keep paying ${Math.round(was * 100)}% of his wages.` }; }
  return { ok: false, t: `${from.name} say no: they want you to pay at least ${Math.round(T.min * 100)}% (${pw(p.wage * T.min)}). ${3 - T.tries} more ${3 - T.tries === 1 ? "try" : "tries"}.` };
}
// (1.2.310) The January window opens: loans agreed ahead of it go through (if he's still at the club that agreed it).
function completeLoansDue() {
  for (const p of loansDue()) { const A = p.loanToMe, from = CL(A.from); delete p.loanToMe;
    if (!from || p.club !== A.from || p.loan || p.retired) { news(`${p.name}'s agreed loan falls through: he's no longer at ${from ? from.name : "the club"}.`, true); continue; }
    loanIn(p, from, A.share); }
}
function loanIn(p, from, share = .5, how) {
  if (G.acadOnly && !acadBack(p)) return false;  // (1.2.136) academy only: no loans in (1.2.256: except your own academy graduates)
  if (embargoed(my())) { news(`${p.name}'s loan is blocked: the club is under a transfer embargo.`, true); return false; }
  if (loanFull(my())) { news(`${p.name}'s loan falls through: you already have ${LOAN_MAX} players on loan, the most allowed.`, true); return false; }
  const c = my(); logMove("loanin", p, { club: clubLabel(from), share, wage: p.wage, by: how || "you" }); p.loan = { from: from.id, to: c.id, share, neg: true }; p.unsettled = 0; p.list = false; delete p.listBy; delete p.askP;  // (1.2.461) not on anyone's list while on loan
  from.squad = from.squad.filter(id => id !== p.id); c.squad.push(p.id); p.club = c.id; registerNew(p, c);
  (G.loanList ||= []).push(p.id);
  // (1.2.93) The new-signing card on the Office page, as for any signing.
  { const lr = (p.prog || []).slice(-1)[0], pre = G.phase === "summer" && lr;
    (G.newSign ||= []).unshift({ pid: p.id, loan: { share, from: from.name }, by: how || "you", fee: 0, wage: Math.round(p.wage * share), from: from.name, fromId: from.id, lastApp: pre ? lr[4] : (p.s || {}).app || 0, lastG: pre ? lr[5] : (p.s || {}).g || 0, lastA: pre ? lr[6] : (p.s || {}).a || 0, statL: pre ? "Last season" : "This season", y: G.year, w: whenLabel(), rec: staffOf("recruit") ? staffOf("recruit").name : null }); }
  news(`${p.name} (${p.pos}, rated ${r20(p.ovr)}) joins on loan from ${from.name} until the end of the season; you pay ${Math.round(share * 100)}% of his wages.`, true);
}
function endLoans() {
  for (const id of G.loanList || []) {
    const p = G.players[id]; if (!p || !p.loan) continue;
    const at = CL(p.club), home = CL(p.loan.from);
    if (at) p.loanedAt = { y: G.year, short: at.short, name: at.name, tier: at.abroad ? null : at.tier, country: at.abroad ? at.country : null };  // the season's progression row names the loan club
    if (home && isMine(home)) logMove("loanback", p, { club: at ? at.name : "" }); else if (at && isMine(at)) logMove("loanend", p, { club: home ? home.name : "" });
    if (at) at.squad = at.squad.filter(x => x !== id);
    if (home && (!home.gone || home.abroad)) { home.squad.push(id); p.club = home.id; p.loan = null; capSquad(home, p);
      // Back at a club that has dropped a division while he was away: his wage comes down to its top wage too (a player who won't accept it asks to leave).
      if (!home.abroad && !isMine(home) && p.wage > wageCap(home)) { p.wage = wageCap(home); if (prefsOf(p, P_FACTORS).top.includes("money") || R() < .4) { p.list = true; p.req = G.year; } } }
    else toFreeAgent(p);  // foreign clubs count as still going
    if (home && isMine(home)) news(`${p.name} returns from his loan at ${at ? at.name : "his loan club"} (${p.s.app} games).`);
    p.loan = null;
  }
  G.loanList = []; for (const c of G.clubs) if (c.loanOutW) c.loanOutW = 0;
}
/* ---------- loans between AI clubs ----------
   Late in each window, AI clubs lend out players who need games: young players not in the first team (most of all those
   with room to grow) and older fringe players, to clubs a division or two down where they'd play. The borrowing club
   pays part of the wage. They come back at the end of the season (endLoans). A club short of a player and of money can
   also borrow one instead of signing someone cheap (aiBorrow). */
function aiLoanMove(p, from, to, share = Math.round(rf(.3, 1) * 20) / 20) {
  from.squad = from.squad.filter(id => id !== p.id); to.squad.push(p.id); p.club = to.id;
  delete p.rt; p.loan = { from: from.id, to: to.id, share, ai: true }; p.list = false; delete p.listBy; delete p.askP; (G.loanList ||= []).push(p.id); capSquad(to, p);
  if (!from.abroad && !isMine(from)) from.loanOutW = (from.loanOutW || 0) + (p.wage || 0) * (1 - share);  // he still pays the rest
}
function aiLoans() {
  const seniors = c => c.squad.reduce((n, id) => { const q = P(id); return n + (q && !q.acad ? 1 : 0); }, 0);
  const dests = G.clubs.filter(x => !x.gone && !x.abroad && !isMine(x) && x.tier <= 7);
  for (const c of G.clubs) { if (c.gone || c.abroad || isMine(c) || c.emb || seniors(c) < 22) continue;
    const xi = xiSet(c), ranked = c.squad.map(P).filter(q => q && !q.acad && !q.loan).sort((a, b) => b.ovr - a.ovr);
    const cands = c.squad.map(P).filter(q => q && !q.loan && !xi.has(q.id) && q.inW !== windowId() && !freshBuy(q) && (q.acad ? q.age >= 18 && q.pot >= c.lvl - 4 : q.age <= 23 || ranked.indexOf(q) >= 20));
    let n = 0;
    for (const p of cands.sort((a, b) => (b.pot - b.ovr) - (a.pot - a.ovr))) { if (n >= 3 || R() > (p.age <= 23 && p.pot >= p.ovr + 3 ? .6 : .3)) continue;
      const to = dests.filter(x => x !== c && Math.abs((x.lvl || 0) - p.ovr) <= 4 && seniors(x) < AI_MAX && !derbyLevel(c, x) && !loanFull(x));
      if (!to.length) continue; const cnt = x => x.squad.reduce((k, id) => { const q = P(id); return k + (q && !q.acad && q.pos === p.pos ? 1 : 0); }, 0);
      const d = to.sort((a, b) => cnt(a) - cnt(b)).slice(0, 4); p.acad = false; aiLoanMove(p, c, pick(d)); n++; }
  }
}
// Short of a player: borrow one at the club's level from any English club where he isn't playing (1.2.466).
function aiBorrow(c, pos, target) {
  if (c.abroad || c.emb || loanFull(c)) return false;
  const pool = []; for (const x of G.clubs) { if (x.gone || x.abroad || isMine(x) || x === c || derbyLevel(c, x)) continue;  /* (1.2.466) any English club, top flight included */ const xi = xiSet(x);
    for (const id of x.squad) { const q = P(id); if (q && !q.loan && !q.acad && q.pos === pos && !xi.has(q.id) && q.ovr >= target - 4 && q.ovr <= target + 4 && q.inW !== windowId() && !freshBuy(q)) pool.push([q, x]); } }
  if (!pool.length) return false; const [q, x] = pool.sort((a, b) => b[0].ovr - a[0].ovr)[0]; aiLoanMove(q, x, c); return true;
}
// Your share of wages: a loanee in costs you his share; a player out on loan still costs you the rest.
/* (1.2.525) A selling club paying part of his wages: a fixed amount a year (their share of what they paid him, at most),
   until his contract with you runs out, while he's still with you. */
const wsubLive = p => !!(p && p.wsub && p.club === p.wsub.to && G.year < p.wsub.until);
function wsubAdj(c) { let t = 0; for (const id of G.wsubs || []) { const p = G.players[id]; if (!wsubLive(p)) continue; if (p.club === c.id) t -= p.wsub.amt; else if (p.wsub.club === c.id) t += p.wsub.amt; } return t; }
/* The most of his wages his club will cover to move him on (0 to 50%): if he's listed or has asked to go, if he's out of
   their side, if he earns more than they'd want to pay. */
function wsubMax(p) { const b = p.club >= 0 ? CL(p.club) : null; if (!b || (b.gone && !b.abroad)) return 0; if (isPartner(b.id)) return .5;
  let m = (p.list || p.req ? .25 : 0) + (!inTheirXI(p) ? .15 : 0) + (p.wage > aiWage(p, b) * 1.1 ? .1 : 0) + (p.yrs >= 2 ? .05 : 0);
  if (p.ng) m += p.ng.n * .05; return clamp(Math.floor(m * 10 + 1e-9) / 10, 0, .5); }
function loanWageAdj(c) {
  let t = 0;
  t += wsubAdj(c);  /* (1.2.525) wages a selling club still pays */
  for (const id of G.loanList || []) { const p = G.players[id]; if (!p || !p.loan) continue;
    if (p.loan.to === c.id) t -= p.wage * (1 - p.loan.share);
    if (p.loan.from === c.id) t += p.wage * (1 - p.loan.share); }
  return t;
}

/* ---------- partner clubs ----------
   You can be a feeder to up to three bigger clubs: English clubs in any division above you, or clubs abroad. A club
   agrees if you're worth having in its network (your standing against theirs, your training ground, and multi-club
   owners are keener). Each window a partner offers a young player or two on loan, at a wage share it's happy with;
   in return they can approach your best academy prospects (see parentPoachWeek). A partnership lapses if they're no
   longer above you. */
const MAX_PARTNERS = 3;
const partners = () => { const N = net(); if (!N.partners) { N.partners = N.partner ? [N.partner] : []; delete N.partner; } return N.partners; };
const isPartner = id => partners().some(x => x.id === id);
const clubWhere = x => x.abroad ? COUNTRY[x.country].name : LEAGUES[x.lg].name;
const aboveMe = (x, c = my()) => x.abroad ? x.lvl > c.lvl + 2 : x.tier < c.tier;
function partnerCands() {
  const c = my(); return G.clubs.filter(x => (!x.gone || x.abroad) && !isMine(x) && aboveMe(x, c) && !isFeeder(x.id) && !isPartner(x.id)).sort((a, b) => b.rep - a.rep);
}
function partnerChance(x) { const c = my(); return clamp(.25 + (c.rep - x.rep + 40) / 80 + (c.fac.train.lvl - 3) * .04 + (x.own && x.own.style === "multiclub" ? .2 : 0) - (x.abroad ? .05 : 0), .05, .95); }
const askedPartner = x => ((net().askedIds || {})[x.id]) === G.year;
function approachPartner(x, quiet) {
  (net().askedIds ||= {})[x.id] = G.year;
  if (R() < partnerChance(x)) { partners().push({ id: x.id, rel: 60, since: G.year }); news(`${x.name}${x.abroad ? ` (${COUNTRY[x.country].name})` : ""} agree a partnership: you're now one of their feeder clubs. Expect loan offers each window.`, true); return true; }
  if (!quiet) news(`${x.name} turn down a partnership for now.`); return false;
}
/* (1.2.274) One tap: approach partner clubs in order of the yearly fee they'd pay you until your places are full.
   Each club can still only be asked once a year; refusals don't each make a news line. */
function autoPartners() {
  const cands = partnerCands().filter(x => !askedPartner(x)).sort((a, b) => affilFee(b) - affilFee(a) || partnerChance(b) - partnerChance(a));
  let tried = 0; const got = [];
  for (const x of cands) { if (partners().length >= MAX_PARTNERS) break; tried++; if (approachPartner(x, true)) got.push(x); }
  return { tried, got };
}
/* Being a feeder pays: each partner pays you a yearly affiliation fee, set by your division (more from a club abroad
   or in the Premier Division, less from a club just above you), paid weekly. */
const AFFIL_FEE = [0, 1.5e6, 750e3, 350e3, 150e3, 60e3, 30e3, 15e3];
// The yearly fee a partner pays: by your division and how far above you they are, then by the club itself: a bigger,
// better-known club pays more, a multi-club group or big-spending owner more again, a careful one less.
const AFFIL_STYLE = { multiclub: 1.25, sugar: 1.2, celebrity: 1.15, crypto: 1.1, gambler: 1.05, moneyball: .85, fanowned: .8, academy: .9 };
const affilFee = (x, c = my()) => Math.round(AFFIL_FEE[c.tier] * (x.abroad || x.tier === 1 ? 1.5 : x.tier <= c.tier - 3 ? 1 : .6)
  * clamp(.7 + ((x.rep || 50) - 60) / 80, .6, 1.4) * (AFFIL_STYLE[(x.own || {}).style] || 1) / 1000) * 1000;
const partnerFees = (c = my()) => sum(partners(), p => CL(p.id) ? affilFee(CL(p.id), c) : 0);
const netPaid = k => { const c = my(); return c.preN && c.preN.y === G.year ? c.preN[k] || 0 : 0; };
function partnersWeek() {
  const c = my(), fee = partnerFees(c), fund = net().feeders.length ? feederFunding() : 0, left = Math.max(0, 1 - yearTick() / YEAR_TICKS());
  if (!c.preN || c.preN.y !== G.year) { c.preN = { y: G.year, net: fee, feed: fund };
    if (fee) earn("network", fee * left); if (fund) spend("feeders", fund * left);
    if (fee || fund) news(`${seasonLabel(G.year)}: network settled up front${fee ? `, partner fees in ${money(fee * left)}` : ""}${fund ? `; feeder funding paid ${money(fund * left)}` : ""}.`); return; }
  if (Math.abs(fee - c.preN.net) >= 1) { earn("network", (fee - c.preN.net) * left); c.preN.net = fee; }
  if (Math.abs(fund - c.preN.feed) >= 1) { spend("feeders", (fund - c.preN.feed) * left); c.preN.feed = fund; }
}
function endPartner(id) { net().partners = partners().filter(x => x.id !== id); news(`The partnership with ${CL(id).name} ends.`); }
function partnerWindow() { if (G.club == null) return;  /* (1.2.632) not between clubs */
  const c = my(), myXI = avg(pickXI(c).map(o => o.p.ovr));
  for (const pt of partners().slice()) {
    const x = CL(pt.id);
    if (!x || (x.gone && !x.abroad) || !aboveMe(x, c)) { net().partners = partners().filter(y => y !== pt); news(`The partnership with ${x ? x.name : "a partner"} lapses: they're no longer above you.`); continue; }
    const xi = new Set(pickXI(x).map(o => o.p.id));
    const cands = x.squad.map(P).filter(p => !p.acad && !p.loan && p.ovr >= myXI - 2 && lendsTo(p, c) && !xi.has(p.id)).sort((a, b) => b.pot - a.pot).slice(0, 2);
    for (const p of cands) if (!G.inbox.some(m => m.key === "pLoan" && !m.done && m.data.pid === p.id)) {
      const T = playerLoanTerms(p, x), share = T.min; T.no = false;  // the offer and his card agree
      addChoice("pLoan", `${clubLabel(x)} offer ${p.name} on loan`, `${POS_NAME[p.pos]}, ${p.age}, rated ${r20(p.ovr)}, potential ${est20(potEstimate(p))}. You'd pay ${Math.round(share * 100)}% of his ${pw(p.wage)} wage (${pw(p.wage * share)}).`, ["Take him", "No thanks"], { pid: p.id, from: x.id, share }, 1);
    }
  }
}
DECIDE.pLoan = (m, i) => { const p = G.players[m.data.pid], x = CL(m.data.from); if (i === 0 && p && p.club === x.id) { loanIn(p, x, m.data.share ?? .5, "partner"); const pt = partners().find(y => y.id === x.id); if (pt) pt.rel += 3; } };

/* ---------- feeders ---------- */
function feederCands() { const c = my(); return G.clubs.filter(x => !x.gone && !isMine(x) && x.tier > c.tier && !isFeeder(x.id) && !isPartner(x.id) && (x.half === c.half || x.tier <= 5)).sort((a, b) => a.tier - b.tier || b.rep - a.rep); }
/* What a feeder wants from you each year: set by its division and its needs (a fixed ask; you pay it or don't have
   the arrangement). */
const feederRef = x => aiIncome(x) * .015;  // about one and a half per cent of the club's income (what the funding does is measured against this)
const feederAsk = x => x.feedAsk ??= Math.round(feederRef(x) * rf(.6, 1.1) / 1000) * 1000;
function addFeeder(x) { net().feeders.push({ id: x.id, fund: feederAsk(x), rel: 55, since: G.year }); news(`${x.name} become a feeder club: ${money(feederAsk(x))} a year.`, true); }
/* Clubs in the same division can't be linked. After the season's promotions and relegations, a partner that is no
   longer above you, or a feeder that is no longer below you, ends (foreign partners only while they're stronger). */
function linkCheck() {
  if (G.club == null) return; const c = my();
  for (const pt of partners().slice()) { const x = CL(pt.id); if (!x || (x.gone && !x.abroad) || !aboveMe(x, c)) { net().partners = partners().filter(y => y !== pt); news(`The partnership with ${x ? x.name : "a partner"} ends: ${x && !x.abroad && x.tier === c.tier ? "you're now in the same division" : "they're no longer above you"}.`, true); } }
  for (const f of net().feeders.slice()) { const x = CL(f.id); if (!x || x.gone || x.tier <= c.tier) { net().feeders = net().feeders.filter(y => y !== f); news(`${x ? x.name : "A feeder"} ${x && x.tier === c.tier ? "are now in your division" : "are now above you"}: they're no longer a feeder club.`, true); } }
}
function dropFeeder(id) { net().feeders = net().feeders.filter(f => f.id !== id); news(`${CL(id).name} are no longer a feeder club.`); }
const feederFunding = () => sum(net().feeders, f => f.fund);
/* Funding each summer: the feeder recruits to a higher standard and improves its facilities; the relationship grows. */
function feedersSummer() {
  const c = my();
  for (const f of net().feeders.slice()) {
    const x = CL(f.id); if (!x || x.gone || x.tier <= c.tier) { news(`${x ? x.name : "A feeder"} can no longer be a feeder club.`); dropFeeder(f.id); continue; }
    f.fund = feederAsk(x); const ref = feederRef(x), k = clamp(f.fund / ref, 0, 3);
    x.lvl += k * 1.5; if (R() < k * .3) x.train = Math.min(10, x.train + 1); if (R() < k * .25) x.acadLvl = Math.min(10, x.acadLvl + 1);
    f.rel = clamp(f.rel + (k - .5) * 10, 0, 100);
    // First refusal on their best youngster.
    const y = x.squad.map(P).filter(p => p.age <= 21 && !p.loan).sort((a, b) => b.pot - a.pot)[0];
    if (y && y.pot >= TIER_LVL[c.tier] - 2) { const fee = Math.round(valueOf(y) * (1 - f.rel / 250) / 1000) * 1000;
      addChoice("fFirst", `First refusal: ${y.name} from ${x.name}`, `${POS_NAME[y.pos]}, ${y.age}, rated ${r20(y.ovr)}, potential ${est20(potEstimate(y))}. Yours for ${money(fee)}, below his value, before anyone else hears about him.`, ["Sign him", "Pass"], { pid: y.id, fee, from: x.id }, 1); }
  }
}
DECIDE.fFirst = (m, i) => { const p = G.players[m.data.pid]; if (i !== 0 || !p || p.club !== m.data.from) return; signPlayer(p, m.data.fee, Math.max(p.wage, demandWage(p, my())), false, "first refusal"); };
// What's spent on feeders each week.
function feedersWeek() { partnersWeek(); parentPoachWeek(); proOfferWeek(); }

/* ---------- a parent club after one of your academy players ----------
   Every six weeks or so a parent club may come for your best academy prospect (16-18, good enough for their plans),
   offering him a professional contract. You hear first: offer him a professional contract of your own (a little more
   than theirs), pay him a loyalty bonus to stay in the academy, or let him go for compensation. He may still choose
   them: the more loyal he is, the likelier he stays. */
const poachComp = (p, c = my()) => youthComp(p);  // his value, as for any academy compensation (1.2.100)
/* The chance he stays on a professional contract at a given wage (a year), against the parent's offer: matching it,
   a mercenary stays about 45% of the time, a loyal player about 90%; every 10% more than their offer adds about 3-6
   points (more for a player driven by money); less than their offer costs twice as fast. */
function poachChance(p, wage, theirs) {
  const L = loyaltyOf(p), money = prefsOf(p, P_FACTORS).pri.money, k = .3 + money * .8, r = wage / Math.max(1, theirs);
  return clamp(.45 + L * .45 + (r >= 1 ? (r - 1) * k : (r - 1) * k * 2), .03, .98);
}
function parentPoachWeek() {
  const c = my(); if (G.phase === "playoffs" || G.week % 6 !== 3 || G.inbox.some(m => m.key === "acadPoach" && !m.done)) return;
  for (const pt of partners()) {
    const x = CL(pt.id); if (!x || (x.gone && !x.abroad)) continue;  // clubs abroad carry a gone flag but are very much there
    const p = c.squad.map(P).filter(p => p && p.acad && !promisedStay(p) && p.age >= 16 && p.age <= 18 && p.poachY !== G.year && p.pot >= (x.lvl || TIER_LVL[x.tier]) - 4).sort((a, b) => b.pot - a.pot)[0];
    if (!p || R() > .15) continue;
    p.poachY = G.year;
    const theirs = Math.max(26000, Math.round(aiWage(p, x) / 100) * 100), ours = Math.round(Math.max(theirs * 1.15, demandWage(p, c)) / 100) * 100, bonus = Math.round(theirs / 1000) * 1000, comp = poachComp(p, c), y = staffOf("youth");
    addChoice("acadPoach", `${x.name} want your academy player ${p.name}`, `${x.name}, one of your parent clubs, have approached ${p.name} (${POS_NAME[p.pos].toLowerCase()}, ${p.age}, rated ${r20(p.ovr)}, potential ${est20(potEstimate(p))}) with a professional contract worth ${pw(theirs)}. ${y ? `${y.name} ${youthRates(p) ? "rates him highly and wants to keep him" : "thinks he's one of the better ones, but not a must-keep"}. ` : ""}${loyaltyOf(p) >= .6 ? "He's loyal to the club." : loyaltyOf(p) <= .35 ? "He isn't the loyal type: he's tempted." : "He's weighing it up."}`,
      [`Offer him a professional contract (${pw(ours)})`, `Pay him a ${money(bonus)} loyalty bonus to stay in the academy`, `Talk to him: try to convince him to stay (about ${Math.round(poachTalk(p) * 100)}%)`, `Let him go (${money(comp)} compensation)`], { pid: p.id, from: x.id, theirs, ours, bonus, comp, talk: 1 }, 0);
    return;
  }
}
// (1.2.145) He's left the academy (promoted): any approach for him closes.
// (1.2.219) Also his "wants to leave the academy" choice: he isn't in the academy any more.
function closePoach(p) { for (const m of G.inbox) if ((m.key === "acadPoach" || m.key === "acadLeave") && !m.done && m.data && m.data.pid === p.id) { m.done = true; m.answer = "lapsed: he's in the first team now"; } }
// (1.2.145) Talking him round, at no cost: it works on a loyal lad far more often than on one who isn't.
const poachTalk = p => clamp(.15 + loyaltyOf(p) * .45 + Math.min(6, p.bond || 0) * .02, .1, .7);
DECIDE.acadPoach = (m, i) => {
  if (promisedStay(G.players[m.data.pid])) { m.answer = "withdrawn: he's promised to stay"; return; }
  const p = G.players[m.data.pid], x = CL(m.data.from), c = my(); if (!p || !p.acad || p.club !== c.id || !x || (x.gone && !x.abroad)) { m.answer = p && !p.acad ? "lapsed: he's in the first team now" : "lapsed"; return; }
  // The four-option card (1.2.145): 0 contract, 1 bonus, 2 talk, 3 let him go. Older cards had no talk (2 was let him go).
  if (m.data.talk) { if (i === 2) { const ch = poachTalk(p); if (R() < ch) { p.bond = Math.min(6, (p.bond || 0) + 1);
        news(`${p.name} turns down ${x.name}: you talked him into staying in the academy.`, true);
        addMsg({ type: "info", pid: p.id, title: `${p.name} stays in the academy`, body: `You talked to him and he turned down ${x.name}. He had about a ${Math.round(ch * 100)}% chance of staying.` }); return; }
      // Not convinced: he's still tempted. The approach comes back with the other choices: a contract, a bonus, or let him go.
      const d = m.data; news(`${p.name} isn't convinced: he's still tempted by ${x.name}.`, true);
      addChoice("acadPoach", `${p.name} is still tempted by ${x.name}`, `You talked to ${p.name}, but he's still tempted by ${x.name}'s professional contract (${pw(d.theirs)}). You can offer him a contract or a loyalty bonus, or let him go.`,
        [`Offer him a professional contract (${pw(d.ours)})`, `Pay him a ${money(d.bonus)} loyalty bonus to stay in the academy`, `Let him go (${money(d.comp)} compensation)`], { pid: d.pid, from: d.from, theirs: d.theirs, ours: d.ours, bonus: d.bonus, comp: d.comp }, 0);
      return; } else if (i === 3) i = 2; }
  const L = loyaltyOf(p), wage = m.data.offer ?? m.data.ours, stay = i === 0 ? poachChance(p, wage, m.data.theirs) : i === 1 ? clamp(.35 + L * .45, .3, .85) : 0;
  if (i < 2 && R() < stay) {
    if (i === 0) { const was = p.wage; p.acad = false; p.yrs = proYrs(p, my()); delete p.payFreeze; p.wage = Math.max(p.wage, wage); logPay(p, was, "first professional contract"); p.dealY = G.year; news(`${p.name} turns down ${x.name}: he signs his first professional contract with you, ${pw(p.wage)} for ${p.yrs} years.`, true);
      addMsg({ type: "info", pid: p.id, title: `${p.name} stays: he signs for you`, body: `He turned down ${x.name} and signed his first professional contract with you: ${pw(p.wage)} for ${p.yrs} years (they offered ${pw(m.data.theirs)}). He had a ${Math.round(stay * 100)}% chance of staying at that wage.` }); }
    else { spend("acad", m.data.bonus); news(`${p.name} takes the ${money(m.data.bonus)} loyalty bonus and stays in the academy, turning down ${x.name}.`, true);
      addMsg({ type: "info", pid: p.id, title: `${p.name} stays in the academy`, body: `He took the ${money(m.data.bonus)} loyalty bonus and turned down ${x.name}. He had a ${Math.round(stay * 100)}% chance of staying.` }); }
    return;
  }
  // He goes: compensation for the club that developed him.
  leaveClub(p); NEXT_FEE = m.data.comp; moveTo(p, x); p.acad = false; p.yrs = 3; p.wage = m.data.theirs; earn("sales", m.data.comp);
  logMove("out", p, { club: x.name, fee: m.data.comp, wage: p.wage, by: i === 2 ? "you" : "academy" });
  const tried = i === 0 ? "offer" : i === 1 ? "bonus" : "efforts to talk him round";
  news(i === 2 ? `${p.name} leaves the academy for ${x.name}: ${money(m.data.comp)} compensation.` : `${p.name} turns down your ${tried} and joins ${x.name}. You receive ${money(m.data.comp)} compensation.`, true);
  addMsg({ type: "info", pid: p.id, title: i === 2 ? `${p.name} joins ${x.name}` : `${p.name} turns you down: he joins ${x.name}`, body: i === 2 ? `You let him go. ${x.name} pay ${money(m.data.comp)} compensation; he earns ${pw(m.data.theirs)} there.`
    : `He turned down your ${i === 0 ? `professional contract (${pw(wage)})` : i === 1 ? `${money(m.data.bonus)} loyalty bonus` : "efforts to talk him round"} and signed for ${x.name} on ${pw(m.data.theirs)}.${i < 2 ? ` He had a ${Math.round(stay * 100)}% chance of staying.` : ""} You receive ${money(m.data.comp)} compensation.` });
};

/* ---------- professional contracts for your part-timers (1.2.89) ----------
   While you're part-time (the National Division North/South and the Regional League), a full-time club can offer one
   of your players a professional contract at any time of year, window or not. A part-time club can't stand in a
   player's way: he decides. You can try to talk him round, or let him go; either way, if he goes, you get his full value
   in compensation, straight away. It's rare, and it's the players too good for your level, or young ones with a big
   future, they come for. At most three a season. */
/* (1.2.500) He's promised to stay (to help win promotion this season, or until you sell him next summer): no club's
   contract offer tempts him away meanwhile, and any card about one is withdrawn. */
const POACH_KEYS = ["proOffer", "proOffer2", "acadPoach"];
const promisedStay = p => !!p && ((p.ambPromise && p.ambPromise.y === G.year) || (p.sellNext && p.sellNext > G.year));
function dropPoachCards(p, why = "withdrawn: he's promised to stay") { for (const m of G.inbox || []) if (!m.done && POACH_KEYS.includes(m.key) && m.data && m.data.pid === p.id) { m.done = true; m.answer = why; } }
function proStay(p, x) {
  const L = loyaltyOf(p), money = prefsOf(p, P_FACTORS).pri.money, un = unhappiness(p, my()), step = Math.max(0, 5 - x.tier) * .04;
  return clamp(.1 + L * .7 + Math.min(6, p.bond || 0) * .03 - money * .8 + (p.nfs ? .05 : 0) - (un ? .1 + Math.min(.15, un.s * .03) : 0) - step, .03, .92);
}
const stayWord = s => s >= .7 ? "is likely to stay" : s >= .45 ? "could go either way" : s >= .25 ? "is leaning towards going" : "is very likely to go";
function proOfferWeek() {
  const c = my(); if (!c || c.abroad || !partTimeClub(c) || G.phase === "playoffs" || G.inbox.some(m => m.key === "proOffer" && !m.done)) return;
  const O = G.proOff && G.proOff.y === G.year ? G.proOff : (G.proOff = { y: G.year, n: 0 }); if (O.n >= 3) return;
  const bar = TIER_LVL[5];  // the National Division: the first full-time level
  for (const p of c.squad.map(P).filter(Boolean).sort(() => R() - .5)) {
    if (p.acad || p.loan || p.agreed || p.age > 31 || p.proY === G.year || promisedStay(p)) continue;
    const w = Math.max((p.ovr - (bar - 3)) / 6, p.age <= 21 ? (p.pot - TIER_LVL[4]) / 10 : 0); if (w <= 0 || R() > Math.min(.05, .006 + w * .012)) continue;
    const comp = Math.max(1000, feeRound(valueOf(p)));
    const buyers = G.clubs.filter(x => !x.gone && !x.abroad && !isMine(x) && !partTimeClub(x) && (x.lvl || TIER_LVL[x.tier]) >= p.ovr - 4 && (x.lvl || TIER_LVL[x.tier]) <= Math.max(p.ovr, p.pot) + 8 && canAfford(x, comp));
    if (!buyers.length) continue;
    const x = wpick(buyers, b => 1 + (b.tier === 5 ? 2 : 0)), theirs = Math.round(Math.max(p.wage * 1.5, aiWage(p, x)) / 100) * 100, stay = proStay(p, x);
    p.proY = G.year; O.n++;
    addChoice("proOffer", `${x.name} offer ${p.name} a professional contract`, `${x.name} (${TIER_NAME[x.tier]}) have offered ${p.name} (${POS_NAME[p.pos].toLowerCase()}, ${p.age}, rated ${r20(p.ovr)}) a full-time professional contract worth ${pw(theirs)}; he's on ${pw(p.wage)} with you. As a part-time club you can't stop him: it's his decision. If he goes, you receive ${money(comp)} in compensation (his value). Right now he ${stayWord(stay)}.`,
      [`Try to talk him round`, `Let him go (${money(comp)} compensation)`], { pid: p.id, from: x.id, theirs, comp, stay }, 0);
    return;
  }
}
DECIDE.proOffer = (m, i) => {
  if (promisedStay(G.players[m.data.pid])) { m.answer = "withdrawn: he's promised to stay"; return; }
  const p = G.players[m.data.pid], x = CL(m.data.from), c = my(); if (!p || p.club !== c.id || !x || x.gone) { m.answer = "lapsed"; return; }
  const stay = proStay(p, x);
  if (i === 0 && R() < stay) { p.bond = Math.min(6, (p.bond || 0) + 1);
    news(`${p.name} turns down ${x.name}'s professional contract: he's staying${m.auto ? "" : " after you talked to him"}.`, true);
    addMsg({ type: "info", pid: p.id, title: `${p.name} stays`, body: `He turned down ${x.name}'s full-time contract (${pw(m.data.theirs)}) to stay with you. He had a ${Math.round(stay * 100)}% chance of staying.` });
    return; }
  // (1.2.146) Talking didn't work: you can still offer him better terms (his wage up to theirs, or a lump sum), or let him go.
  if (i === 0 && !m.auto) { const d = m.data, W = Math.max(p.wage, d.theirs), L = Math.max(1000, Math.round(d.theirs * .5 / 1000) * 1000);
    news(`${p.name} isn't convinced: he's still tempted by ${x.name}.`, true);
    addChoice("proOffer2", `${p.name} is still tempted by ${x.name}`, `You talked to ${p.name}, but ${x.name}${/s$/.test(x.name) ? "'" : "'s"} full-time contract (${pw(d.theirs)}) still tempts him; he's on ${pw(p.wage)} with you. You can match their wage, pay him a lump sum to stay, or let him go.`,
      [`Match their wage (${pw(W)}, 3 years): about ${Math.round(proBetter(stay, "wage") * 100)}% he stays`, `Pay him ${money(L)} to stay: about ${Math.round(proBetter(stay, "lump") * 100)}% he stays`, `Let him go (${money(d.comp)} compensation)`], { pid: d.pid, from: d.from, theirs: d.theirs, comp: d.comp, W, L }, 2);
    return; }
  proGo(p, x, m.data, i === 1 ? "let" : "talk", stay);
};
// Better terms after a failed talk: matching their wage helps most, a lump sum less.
const proBetter = (stay, how) => how === "wage" ? clamp(stay + .45, .1, .95) : clamp(stay + .3, .08, .9);
DECIDE.proOffer2 = (m, i) => {
  if (promisedStay(G.players[m.data.pid])) { m.answer = "withdrawn: he's promised to stay"; return; }
  const p = G.players[m.data.pid], x = CL(m.data.from), c = my(); if (!p || p.club !== c.id || !x || x.gone) { m.answer = "lapsed"; return; }
  const base = proStay(p, x), d = m.data;
  if (i === 0 || i === 1) { const ch = proBetter(base, i === 0 ? "wage" : "lump");
    if (R() < ch) { if (i === 0) { const was = p.wage; p.wage = d.W; p.yrs = 3; p.dealY = G.year; delete p.payFreeze; logPay(p, was, "new deal"); } else { spend("wages", d.L); p.dealY = G.year; }
      p.bond = Math.min(6, (p.bond || 0) + 1);
      news(`${p.name} turns down ${x.name}: he stays ${i === 0 ? `on a new contract (${pw(d.W)})` : `for a ${money(d.L)} lump sum`}.`, true);
      addMsg({ type: "info", pid: p.id, title: `${p.name} stays`, body: `He turned down ${x.name}'s full-time contract (${pw(d.theirs)}) ${i === 0 ? `for a new contract with you at ${pw(d.W)} for 3 years` : `after a ${money(d.L)} payment`}. He had about a ${Math.round(ch * 100)}% chance of staying.` });
      return; }
    proGo(p, x, d, i === 0 ? "wage" : "lump", ch); return; }
  proGo(p, x, d, "let", base);
};
// He goes: full compensation, straight away.
function proGo(p, x, d, how, ch) {
  const c = my(), comp = d.comp, starter = pickXI(c).some(o => o.p === p);
  logMove("out", p, { club: clubLabel(x), fee: comp, wage: d.theirs, by: how === "let" ? "you" : "player" });
  favSoldFans(p, c, x); leaveClub(p); payFee(x, null, comp); moveTo(p, x); p.wage = d.theirs; p.yrs = 3; earn("sales", comp);
  if (starter && how === "let" && !mgrUnderstands(p, x, true)) meddled("manager", -3, `would rather you'd fought to keep ${p.name}.`, "Losing first-choice players");
  const tried = { talk: "your appeal to stay", wage: "your new contract", lump: "your offer to pay him to stay" }[how];
  news(`${p.name} turns professional: he joins ${x.name}${tried ? `, turning down ${tried}` : ""}. You receive ${money(comp)} in compensation.`, true);
  addMsg({ type: "info", pid: p.id, title: `${p.name} joins ${x.name}`, body: `${tried ? `He turned down ${tried} and took ${x.name}'s full-time contract (${pw(d.theirs)}). He had about a ${Math.round(ch * 100)}% chance of staying.` : `You let him go to ${x.name} on a full-time contract (${pw(d.theirs)}).`} ${money(comp)} in compensation is paid now.` });
}

/* ---------- your loan list ----------
   Make a player available for loan and clubs at his level come in during a window: a club where he'd play (its
   standard close to his), English or abroad, offering to pay a share of his wages (more for a better player, more from
   a richer club). Offers wait in your inbox; one at a time for each player. */
function loanListToggle(p) { p.loanList = !p.loanList; news(p.loanList ? `${p.name} is available for loan. Clubs will make offers ${(my() || {}).tier >= 5 ? "(non-league loans run all season)" : "while a window is open"}.` : `${p.name} is no longer available for loan.`); }
function loanOffersWeek(c) { if (G.club == null) return;  /* (1.2.632) not between clubs */
  for (const p of c.squad.map(P)) {
    if (!p.loanList || p.inj > 0 || p.loan || p.acad || G.inbox.some(m => m.key === "loanOffer" && !m.done && m.data.pid === p.id)) continue;
    if (R() > .45) continue;
    // A player below every club's standard still finds a taker among the weakest clubs, as a squad player.
    const floor = Math.min(...G.clubs.filter(x => !x.gone && !isMine(x)).map(x => x.lvl)), hi = Math.max(p.ovr + 6, floor + 3);
    const want = G.clubs.filter(x => (!x.gone || x.abroad) && !isMine(x) && x.lvl >= p.ovr - 8 && x.lvl <= hi);
    if (!want.length) continue;
    /* (1.2.489) Three offers (or as many clubs as want him), each with its youth development rating (out of 20): you choose. */
    const shareOf = x => clamp(Math.round((.4 + (p.ovr - x.lvl + 4) * .05 + (x.abroad || x.tier <= 2 ? .2 : 0) + rf(-.1, .15)) * 10) / 10, .2, 1);
    const pool = want.slice(), offers = []; while (pool.length && offers.length < 3) { const x = pool.splice(Math.floor(R() * pool.length), 1)[0]; offers.push({ club: x.id, share: shareOf(x), yd: youthDev20(x) }); }
    const m = addChoice("loanOffer", "", "", [], { pid: p.id, offers: [...offers, ...feederLoanOffers(p, offers)] }, 0); if (m) loanOfferText(m);
  }
}
/* (1.2.574) Your feeder clubs join a loan offer whenever they'd suit him: he'd get games there (their standard no more
   than about his own plus 6) and it wouldn't hold him back (a standard high enough to test him). A feeder pays half his wage. */
function feederLoanOffers(p, have = []) {
  const hi = p.ovr + 6;
  return net().feeders.map(f => CL(f.id)).filter(x => x && !x.gone && !have.some(o => o.club === x.id) && x.lvl <= hi && challengeF(p, x) >= .99)
    .map(x => ({ club: x.id, share: .5, yd: youthDev20(x), feeder: true }));
}
function loanOfferText(m) {
  const p = G.players[m.data.pid], offers = m.data.offers; for (const o of offers) if (isFeeder(o.club)) o.feeder = true; offers.sort((a, b) => (b.feeder ? 1 : 0) - (a.feeder ? 1 : 0) || b.yd - a.yd || b.share - a.share);
  const where = x => x.abroad ? (COUNTRY[x.country] ? COUNTRY[x.country].name : "abroad") : LEAGUES[x.lg].name;
  const line = o => { const x = CL(o.club); return `${x.name} (${o.feeder ? "your feeder club, " : ""}${where(x)}, standard about ${r20(x.lvl)}, youth development ${o.yd}/20): ${o.feeder ? "he'd play regularly; they" : "they"}'d pay ${Math.round(o.share * 100)}% of his wage, you'd pay ${pw(p.wage * (1 - o.share))}.`; };
  const nf = offers.filter(o => !o.feeder).length, nF = offers.length - nf;
  m.title = nf > 1 ? `${nf} clubs want ${p.name} on loan` : nf ? `${clubLabel(CL(offers.find(o => !o.feeder).club))} want ${p.name} on loan` : `${p.name}: a loan to your feeder club`;
  if (nf && nF) m.title += ` (and ${nF === 1 ? "a feeder club" : `${nF} feeder clubs`} would suit him)`;
  m.body = `Rated ${r20(p.ovr)}, on ${pw(p.wage)}. To the end of the season. ${offers.map(line).join(" ")}`;
  m.opts = [...offers.map(o => `Loan him to ${CL(o.club).name}${o.feeder ? " (feeder" : " ("}${o.feeder ? ", " : ""}youth development ${o.yd}/20)`), "No thanks"]; m.dflt = offers.length; return m;
}
DECIDE.loanOffer = (m, i) => { const p = G.players[m.data.pid], o = m.data.offers ? m.data.offers[i] : i === 0 ? m.data : null, x = o && CL(o.club); if (!o || !p || p.club !== G.club || p.loan || !x) return; loanOut(p, x, o.share); };

/* Recalling a player you've lent out: he comes straight back. The borrowing club is owed a month of his wages for the
   trouble (and a feeder or partner minds a little). If your 25-man list is full he can't play until you register him. */
const recallFee = p => Math.round(p.wage * 4 / 52 / 100) * 100;
/* A loan ended early (1.2.38): you send him back, or his club recalls him in January. He goes home at once, and the
   place he took up in the borrowing club's loan limit is free again. */
function returnLoan(p, why) {
  if (!p || !p.loan) return; const at = CL(p.club), home = CL(p.loan.from);
  if (at) p.loanedAt = { y: G.year, short: at.short, name: at.name, tier: at.abroad ? null : at.tier, country: at.abroad ? at.country : null };
  if (at && isMine(at)) logMove("loanend", p, { club: home ? home.name : "" });
  if (at) at.squad = at.squad.filter(id => id !== p.id); G.loanList = (G.loanList || []).filter(id => id !== p.id);
  if (home && (!home.gone || home.abroad)) { home.squad.push(p.id); p.club = home.id; capSquad(home, p); } else toFreeAgent(p);
  p.loan = null;
  if (at && isMine(at)) { syncReg(at); news(why === "you" ? `You send ${p.name} back to ${home ? home.name : "his club"}: his loan is over, and the loan place is free.` : `${home ? home.name : "His club"} recall ${p.name} from his loan${why ? ` (${why})` : ""}. The loan place is free again.`, true);
    // (1.2.392) A recall by his club goes to your inbox too, not just the news.
    if (why !== "you") addMsg({ type: "info", pid: p.id, title: `${home ? home.name : "His club"} have recalled ${p.name}`, body: `${p.name} has gone back to ${home ? home.name : "his club"}${why ? `: ${why}` : ""}. His loan with you is over, and the loan place is free again.` }); }
}
// January: a club may recall a player it lent out who isn't getting games, or one it now needs (short in his position
// through injuries). Not a forced loan (that club had to shed his wages), and not yours (you recall your own).
function janRecalls() {
  for (const id of (G.loanList || []).slice()) { const p = G.players[id]; if (!p || !p.loan || p.loan.forced) continue;
    const home = CL(p.loan.from), at = CL(p.club); if (!home || !at || isMine(home) || (home.gone && !home.abroad)) continue;
    const row = at.abroad || !G.leagues[at.lg] ? null : G.leagues[at.lg].tab[at.id], games = row ? row.p : 0;
    const idle = games >= 8 && (p.s.app || 0) < games * .3;
    const short = home.squad.map(P).filter(q => q && q.pos === p.pos && !q.acad && !q.inj).length < (p.pos === "GK" ? 2 : 3);
    if ((idle || short) && R() < (short ? .6 : .45)) returnLoan(p, short ? "they're short at " + POS_NAME[p.pos].toLowerCase() : "he isn't getting games");
  }
}
function recallLoan(p) {
  const c = my(), at = CL(p.club); if (!p.loan || p.loan.from !== c.id) return;
  const fee = recallFee(p); if (fee) spend("wages", fee);
  logMove("loanback", p, { club: at ? at.name : "", by: "you" });
  if (at) at.squad = at.squad.filter(id => id !== p.id);
  c.squad.push(p.id); p.club = c.id; p.loan = null; G.loanList = (G.loanList || []).filter(id => id !== p.id);
  const f = net().feeders.find(f => at && f.id === at.id); if (f) f.rel = Math.max(0, f.rel - 3);
  registerNew(p, c);
  news(`You recall ${p.name} from his loan at ${at ? at.name : "his loan club"}${fee ? ` (${money(fee)} to them for the trouble)` : ""}.`, true);
}

/* (1.2.418) English clubs come asking too: in each window (twice in the summer, twice in January), a club where he'd go
   straight into the side may ask to borrow one of your young players who isn't getting games, paying a share of his
   wages. The same players as the requests from abroad: not one who's only out injured or suspended, nor (early on) one
   who was a regular last season. */
function domesticLoanAsks() {
  const c = my(); if (!c || G.inbox.some(m => (m.key === "dLoanOut" || (m.key === "loanAsk" && m.data.offers.some(o => !o.abroad))) && !m.done) || R() > .5) return;
  const xi = new Set(pickXI(c).map(o => o.p.id)), games = (G.leagues[c.lg].tab[c.id] || {}).p || 0;
  const mine = c.squad.map(P).filter(p => p && !p.acad && !p.loan && !p.loanList && p.age <= 22 && !xi.has(p.id) && !p.keep && !(p.inj > 0) && !(p.ban > 0) && !(games < 5 && p.last && (p.last.app || 0) >= 15) && (games < 5 || p.s.app < games * .3));
  const p = mine.sort((a, b) => b.pot - a.pot)[0]; if (!p) return;
  const x = shuffle(G.clubs.filter(x => !x.gone && !x.abroad && !isMine(x) && !x.emb && !loanFull(x) && x.lvl >= p.ovr - 8 && x.lvl <= p.ovr + 2))
    .find(x => pickXI(x).some(o => o.slot === p.pos && roleRating(o.p, o.slot) < roleRating(p, p.pos) - 1)); if (!x) return;
  const share = clamp(Math.round((.5 + (p.ovr - x.lvl + 4) * .05 + (x.tier <= 2 ? .2 : 0) + rf(-.1, .15)) * 10) / 10, .3, 1);
  loanAsk(p, x, share);
}
/* (1.2.565) A request to borrow one of your players (from an English club or one abroad). Requests for the same player
   go into one inbox item, each with the club's youth development rating (out of 20), and you pick one or keep him. */
function loanAsk(p, x, share) {
  const m = G.inbox.find(m => m.key === "loanAsk" && !m.done && m.data.pid === p.id), o = { club: x.id, share, yd: youthDev20(x), abroad: !!x.abroad };
  const offers0 = m ? [...m.data.offers.filter(q => q.club !== x.id && !q.feeder), o] : [o], offers = [...offers0, ...feederLoanOffers(p, offers0)]; for (const q of offers) if (isFeeder(q.club)) q.feeder = true; offers.sort((a, b) => (b.feeder ? 1 : 0) - (a.feeder ? 1 : 0) || b.yd - a.yd || b.share - a.share);
  const line = q => { const y = CL(q.club); return `${y.name} (${q.feeder ? "your feeder club, " : ""}${y.abroad ? COUNTRY[y.country].name : LEAGUES[y.lg].name}, standard about ${r20(y.lvl)}, youth development ${q.yd}/20): they'd play him regularly and pay ${q.share >= 1 ? "all" : Math.round(q.share * 100) + "%"} of his wage${q.share < 1 ? `, you'd pay ${pw(p.wage * (1 - q.share))}` : ""}.`; };
  const nf = offers.filter(q => !q.feeder).length, nF = offers.length - nf, title = (nf > 1 ? `${nf} clubs want ${p.name} on loan` : `${x.name}${x.abroad ? ` (${COUNTRY[x.country].name})` : ""} want ${p.name} on loan`) + (nF ? ` (and ${nF === 1 ? "a feeder club" : `${nF} feeder clubs`} would suit him)` : ""),
    body = `${POS_NAME[p.pos]}, ${p.age}, rated ${r20(p.ovr)}, on ${pw(p.wage)}. He isn't getting games here. Until the end of the season. ${offers.map(line).join(" ")}`,
    opts = [...offers.map(q => `Loan him to ${CL(q.club).name} (${q.feeder ? "feeder, " : ""}youth development ${q.yd}/20)`), "Keep him"];
  if (m) { Object.assign(m, { title, body, opts, dflt: opts.length - 1 }); m.data.offers = offers; m.seen = false; return m; }
  return addChoice("loanAsk", title, body, opts, { pid: p.id, offers }, opts.length - 1);
}
DECIDE.loanAsk = (m, i) => { const p = G.players[m.data.pid], o = m.data.offers[i], x = o && CL(o.club); if (!o || !p || !x || p.club !== G.club || p.loan) return; loanOut(p, x, o.share); };
DECIDE.dLoanOut = (m, i) => { const p = G.players[m.data.pid], x = CL(m.data.to); if (i === 0 && p && x && p.club === G.club && !p.loan) loanOut(p, x, m.data.share); };
