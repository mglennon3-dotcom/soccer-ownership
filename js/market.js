/* Transfers. Your head of recruitment signs and sells players inside the budgets you set, following his own
   philosophy. You can overrule him (buy someone yourself, sell or release a player, answer a bid against his
   advice), but he and the manager notice. */
"use strict";

/* What a player wants to join you: his rating's going rate, more to drop down divisions. */
/* Still without a club once the season has started: he lowers his sights. About 30% less than his going rate from the
   opening week, 40% less from January (a player released during the season gets there after a month on the market). */
function faDiscount(p) {
  if (p.club !== -1 || (G.phase !== "season" && G.phase !== "playoffs")) return 1;
  const start = G.year * 100 + SUMMER_WEEKS, since = p.faAt == null || p.faAt < start ? 0 : absWeek() - p.faAt;
  if (p.faAt != null && p.faAt >= start && since < 4) return 1;
  return G.phase === "playoffs" || G.week >= JAN[0] ? .6 : .7;
}
function demandWage(p, c) {
  const from = p.club >= 0 ? CL(p.club).tier : p.club === -2 ? Math.max(1, Math.min(7, Math.round((90 - p.ovr) / 6))) : 7;
  // Dropping divisions is weighed as prestige in appeal.js; this is just his going rate.
  return Math.min(500e3 * 52, Math.round((c ? (c.abroad ? wageAt(p.ovr, 1) : marketWage(p.ovr, c.tier)) : wageFor(p.ovr)) * (p.club === -2 ? 1.15 : 1) * (c ? wageMult(p, c) : 1) * faDiscount(p) / 100) * 100);  // nobody earns more than £500k a week  // his values: greed, home; a free agent still unsigned takes less
}
// Will he come at all? Players rarely drop more than two divisions.
/* Would he even consider a club in this division? Every player has a natural level: the division whose typical starter
   is nearest his rating. He'll drop one division below it (two once he's 31 and winding down), but no further,
   whatever the money. Free agents included. */
const naturalTier = p => { let best = 7; for (let t = 1; t <= 7; t++) if (Math.abs(TIER_LVL[t] - p.ovr) < Math.abs(TIER_LVL[best] - p.ovr)) best = t; return best; };
/* How far down he'll go. In his prime (under 31) a player good enough to start for an average side in his division won't
   drop out of it at all; a weaker one will go one division lower. From 31 he'll go two lower, less the further he stands
   above his division's average starter: a 15 one division, a 16 or better not at all. */
const joinRoom = p => { const t = naturalTier(p), over = p.ovr - TIER_XI[t];
  return p.age < 31 ? (over >= -1 ? 0 : 1) : Math.max(0, 2 - Math.floor(Math.max(0, over) / 3)); };
/* Past his room, only two kinds of player can be tempted, and only by a huge wage: a money-motivated one, or one with an
   affinity for the club (he grew up supporting it, came through its academy, or was a favourite there). Never more than
   two divisions past his room, and never the very best players in the game (a shown 16.5 or better). */
const STAR_NEVER = 90;
function boyhoodOf(p) {
  if (p.boy !== undefined) return p.boy;
  const reg = homeOf(p), cs = reg ? G.clubs.filter(x => !x.gone && !x.abroad && x.region === reg) : [];
  return (p.boy = cs.length && R() < .6 ? pick(cs).id : null);
}
const affinity = (p, c) => boyhoodOf(p) === c.id ? "grew up supporting the club" : p.yAcad === c.id ? "came through the club's academy" : favLevel(p, c.id) ? "was a favourite here" : null;
const greedy = p => prefsOf(p, P_FACTORS).top.includes("money");
const tempted = (p, c) => p.ovr < STAR_NEVER && (greedy(p) || !!affinity(p, c));
const hugeAsk = (p, c = my()) => c.tier - naturalTier(p) > joinRoom(p);
const willJoin = (p, c) => { if (c.abroad) return true; const d = c.tier - naturalTier(p), r = joinRoom(p); return d <= r || (d <= r + 2 && tempted(p, c)); };
// What it takes: his own level's rate, 15% more per division dropped and, past his room, at least double again.
function hugeWage(p, c) { const nt = naturalTier(p), drop = Math.max(0, c.tier - nt), beyond = drop - joinRoom(p), over = Math.max(0, p.ovr - TIER_XI[nt]);
  return marketWage(p.ovr, nt) * wageMult(p, c) * faDiscount(p) * (1 + .15 * drop) * (beyond > 0 ? 2 + (beyond - 1) * .5 + over * .1 : 1); }
/* What a club asks for a player: the same rule whoever is buying, you or an AI club.
   - His value (valueOf: rating, age, potential, years left), plus 15%.
   - A club lower down the pyramid can't hold out for quite as much: full price in the top two divisions, 90% in the
     Second, 80% in the Third. Non-league moves are basically free: a token 2% in the National Division, 0.5% in
     National North/South, nothing in the Regional League. (Your own players are priced in full.)
   - 30% more for a first-choice player, and 20% more again for the club's best player.
   - 10% more with four or more years left on his deal.
   - 20% less once he's on the transfer list.
   - Selling to a rival only at a premium: 25%, or 50% for a fierce one.
   A player in his last year who won't re-sign is already cheaper through his value, and his club gives up the premiums.
   xi: optional cache (club id -> Set of first-choice player ids) for pricing many players at once. buyer: who's buying
   (you unless said otherwise; null for no one in particular). */
// (SELL_DIV, the old discount by selling division, removed in 1.2.43: a player's price is his price.)
const XI_SET = new Map();
function xiSet(c, xi) {
  if (xi) return xi[c.id] ||= new Set(pickXI(c).map(o => o.p.id));
  if (isMine(c)) return new Set(pickXI(c).map(o => o.p.id));
  const k = `${G.year}:${G.phase}:${G.week}`; let e = XI_SET.get(c.id);
  if (!e || e.k !== k) { e = { k, s: new Set(pickXI(c).map(o => o.p.id)) }; XI_SET.set(c.id, e); if (XI_SET.size > 400) XI_SET.clear(); }
  return e.s;
}
const bestOf = c => { let b = null; for (const id of c.squad) { const q = P(id); if (q && !q.acad && !q.loan && (!b || q.ovr > b.ovr)) b = q; } return b; };
// (1.2.90) Your academy players' first professional contracts run four years.
const ACAD_PRO_YRS = 4;
const partTimeClub = c => !!c && !c.abroad && c.tier >= 6;
// A professional club signing a part-timer can do it at any time, not only in a window.
const proSigning = (p, buyer = my()) => p.club >= 0 && partTimeClub(CL(p.club)) && !partTimeClub(buyer);
function askingFee(p, xi, buyer = my()) {
  if (p.club === -1) return 0;
  let f = valueOf(p) * 1.15;
  if (p.club >= 0) {
    const c = CL(p.club), mine = isMine(c);
    const leaving = !mine && p.yrs <= 1 && !renewsAI(p);  // he won't re-sign: better a fee now than nothing in the summer
    // (1.2.43) A player's price is his price: no discount for a smaller division or a smaller league abroad (his value
    // already reflects his rating, potential, age and contract).
    if (!leaving && xiSet(c, xi).has(p.id)) { f *= 1.3; if (bestOf(c) === p) f *= 1.2; }
    if (!leaving && p.yrs >= 4) f *= 1.1;
    if (p.list && !promisedList(p)) f *= .8;
    // (1.2.213) An AI club's player who has asked to go: 15% less for each window he's gone unsold (to 55% at most).
    if (!mine && p.req && p.reqK === p.req && p.reqN) f *= Math.max(.55, 1 - .15 * p.reqN);
    f *= [1, 1.25, 1.5][derbyLevel(buyer, c)];  // selling to a rival: only at a premium (more for a fierce one)
    // Part-time football (National North/South and the Regional League): a player under contract at a part-time club
    // costs another part-time club a fee; a club offering him a professional contract (the National Division and up)
    // can take him at any time, paying his club compensation.
    // (1.2.36) The fee or compensation is what he's worth: his value (rating, potential, age and contract), no discount,
    // at least £1,000. A raw 19-year-old with real potential costs far more than a journeyman of the same rating.
    if (!c.abroad && partTimeClub(c) && buyer && !buyer.abroad) f = Math.max(f, 1000, feeRound(valueOf(p)));
    // A release clause: a bigger club (standing well above his club's) can take him for the set fee.
    if (p.clause && !mine && buyer && (buyer.rep || 0) >= p.clause.rep) f = Math.min(f, p.clause.fee);
  }
  return Math.round(f / 1000) * 1000;
}
const negotiated = fee => Math.round(fee * (1.08 - staffAttr("recruit", "neg", 30) / 300) / 1000) * 1000;

/* ---------- what the squad needs (judged on the manager's formation) ---------- */
function squadNeeds(c) {
  const slots = FORMS[mgr().form || "4-4-2"], xi = pickXI(c), out = [];
  const senior = c.squad.map(P).filter(p => !p.acad || p.age >= 18);
  for (const pos of POS) {
    const n = slots.filter(s => s === pos).length; if (!n && pos !== "GK") continue;
    const depth = senior.filter(p => p.pos === pos && !(p.inj > 4) && !p.list).length, want = pos === "GK" ? 2 : Math.max(2, n * 2);
    const starters = xi.filter(o => o.slot === pos).map(o => roleRating(o.p, pos)), weakest = starters.length ? Math.min(...starters) : 0;
    if (depth < want) out.push({ pos, kind: "depth", weakest, short: want - depth });
    else if (weakest < TIER_LVL[c.tier] + 2) out.push({ pos, kind: "upgrade", weakest });
  }
  return out.sort((a, b) => (a.kind === "depth" ? 0 : 1) - (b.kind === "depth" ? 0 : 1) || a.weakest - b.weakest);
}

/* ---------- the pool he searches ----------
   English clubs and free agents; with a European or worldwide brief, players abroad too (made on demand: they
   live outside the simulated leagues and are cleared when the window shuts). */
const EURO_FOCUS = new Set(["ESP", "GER", "ITA", "FRA", "POR", "NED", "BEL", "DEN", "CRO", "AUT", "SUI", "SWE", "NOR"]);
function abroadPool(level) {
  // Real players at the clubs abroad, around the level asked for (a European brief: the leagues nearer home).
  const s = staffOf("recruit"); if (!s || s.focus === "domestic") return [];
  const key = windowId() + ":" + s.focus + ":" + Math.round(level / 3);
  if (!G.abroadK || G.abroadK !== key) { G.abroadK = key;
    const ps = []; for (const id of G.foreign || []) { const c = CL(id); if (!c || (s.focus !== "world" && !EURO_FOCUS.has(c.country))) continue;
      for (const pid of c.squad) { const p = P(pid); if (p && !p.acad && !p.loan && Math.abs(p.ovr - level) <= 9) ps.push(p.id); } }
    G.abroadReal = shuffle(ps).slice(0, s.focus === "world" ? 40 : 22); }
  return (G.abroadReal || []).map(id => G.players[id]).filter(p => p && p.club >= 0 && CL(p.club).abroad);
}
function clearAbroad() { for (const id of G.abroad || []) { const p = G.players[id]; if (p && p.club === -2) delete G.players[id]; } G.abroad = []; }
const fromName = p => p.club >= 0 ? CL(p.club).name : p.club === -2 ? `a club in ${NAT_NAME[p.nat] || "Europe"}` : "Free agent";

/* How the head of recruitment rates a target, on what he thinks the player is (his estimates, not the truth). */
function scoutScore(p, need, c, phil) {
  const [o1, o2] = ovrEstimate(p), [p1, p2] = potEstimate(p), eo = (o1 + o2) / 2, ep = (p1 + p2) / 2;
  const fee = negotiated(askingFee(p)), wage = p._ask || demandWage(p, c), gain = eo - need.weakest, tf = typeFit(c, p, mgr().phil);
  if (need.kind === "upgrade" && gain < 2) return -1;
  if (need.kind === "depth" && r20(eo) < r20(TIER_LVL[c.tier]) - 2) return -1;  // (1.2.109) cover: no more than two points below a typical starter in your division
  switch (phil) {
    case "potential": return p.age <= 23 ? ep * 1.2 + eo * .4 - p.age + tf : eo * .3;
    case "proven": return eo * 1.5 + (p.age >= 25 && p.age <= 31 ? 4 : -4) + tf * 1.5;
    case "value": return (Math.max(1, gain + 6)) * 1e5 / (fee + wage * 2 + 20000);
    case "fit": { const k = STYLES[mgr().phil].keys; return eo + (p.pos === "GK" ? 0 : (avg(k.map(x => p.at[x])) - avg(OUT_KEYS.map(x => p.at[x]))) * .8) + tf * 3; }
  }
  return eo + tf;
}
// A player who left your club (sold, released or let go) this season or last: your head of recruitment won't bring
// him back on her own. (You can still suggest him or buy him yourself.)
const leftUs = p => (G.tlog || []).some(m => m.id === p.id && ["out", "release", "expired"].includes(m.kind) && m.y >= G.year - 1);
function shortlist(c, need, max = 6) {
  const H = isMine(c) ? suggHold() : { t: 0, w: 0 }, s = staffOf("recruit"), left = c.budget.transfer - c.spentT - pendFees() - H.t, wageRoom = c.budget.wages - wageBill(c) - pendWages() - H.w;
  const reach = s ? s.at.net : 0, phil = s ? s.phil : "proven";
  // Contacts and scouting budget decide how much of the market he actually sees.
  const seeTier = c.tier - 1 - Math.floor((reach + scoutBoost() * 3) / 35);
  const pool = [];
  for (const q of Object.values(G.players)) {
    if (q.pos !== need.pos || q.club === c.id || q.acad || q.club === -2 || q.loan || leftUs(q)) continue;
    if (q.club >= 0 && (CL(q.club).tier < seeTier)) continue;
    pool.push(q);
  }
  for (const q of abroadPool(TIER_LVL[c.tier])) if (q.pos === need.pos) pool.push(q);
  const full = regList(c).length >= REG_MAX;  // a full 25-man list: only under-21s could play
  // Stars dropping down for a huge wage are only chased if you've told him to (Market page).
  // A youth-and-potential recruiter only buys young players (23 or under): he'd rather leave a place unfilled.
  const emb = embargoed(c);  // under an embargo: free agents only
  const ok = pool.filter(q => { if ((emb && q.club !== -1) || (phil === "potential" && q.age > 23) || (full && !regExempt(q)) || !willJoin(q, c) || (!G.starHunt && hugeAsk(q, c)) || q.age > 34 || (!emb && negotiated(askingFee(q)) > left) || demandWage(q, c) * .85 > wageRoom) return false; q._ask = playerAsk(q, c); return q._ask != null && q._ask <= wageRoom; });
  return ok.map(q => ({ p: q, sc: scoutScore(q, need, c, phil) })).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, max);
}

/* ---------- signing ---------- */
/* ---------- your club's transfer activity ----------
   Every move in and out of your club, kept for the Activity page: who, when, from or to whom, the fee, the wage, and
   who did the deal. */
// (1.2.295) A sale that goes through at the season's end (agreed while the window was shut) belongs to the new season,
// whose accounts its fee is paid into: logged as the summer window opens (pre-season week 1).
function logMove(kind, p, o = {}) { const nx = kind === "out" && G.phase === "playoffs";
  (G.tlog ||= []).unshift({ t: (G.tseq = (G.tseq || 0) + 1), y: nx ? G.year + 1 : G.year, ph: nx ? "summer" : G.phase, w: nx ? 0 : G.week, kind, id: p.id, name: p.name, pos: p.pos, age: p.age, r: r20(p.ovr), ...o });
  if (G.tlog.length > 800) G.tlog.length = 800;
}
// How long a new signing's contract runs: as for renewals (autoYears), by his age and whether he walks into the best
// 18 of the squad, up to what a player of his age will sign for.
function signYears(p, c) {
  const sen = c.squad.map(P).filter(q => q && !q.acad && q.id !== p.id).map(q => q.ovr).sort((a, b) => b - a);
  return autoYears(p, { maxY: p.age >= 32 ? 2 : p.age >= 30 ? 3 : 5 }, p.ovr >= (sen[17] ?? 0));
}
// (1.2.253) Academy only: a player who came through your academy and has left (sold, released, at another club or a
// free agent) can be signed back. Not one you've lent out.
const acadBack = p => !!G.acadOnly && !!p && p.yAcad === G.club && p.club !== G.club && p.club >= -1 && !(p.loan && p.loan.from === G.club);
function signPlayer(p, fee, wage, byOwner, how) {
  if (G.acadOnly && !acadBack(p)) { if (typeof toast === "function") toast("Academy only: you can't sign players."); return false; }  // (1.2.136)
  if (fee > (G.recFee || 0) && fee > 50e6) { G.recFee = fee; story(`A record fee: you pay ${money(fee)} for ${p.name}.`, "record", 3); }
  if (embargoed(my()) && fee > 0) { news(`The deal for ${p.name} is blocked: the club is under a transfer embargo.`, true); return false; }
  const c = my(), seller = p.club >= 0 ? CL(p.club) : null, keen = tookLess(p, c, wage);
  const ws = p.wsubAsk && seller && p.wsubAsk.club === seller.id ? p.wsubAsk : null; delete p.wsubAsk;  /* (1.2.525) */
  if (keen) p.keen = keen; else delete p.keen;
  p.joinR = { y: G.year, from: fromName(p), fee, wage, by: byOwner ? "you" : how || "recruit" };
  // (1.2.94) Every signing goes to the top of the Office page: yours, and those made for you (your head of recruitment,
  // your suggestions, first refusal...).
  (G.newSign ||= []).unshift({ pid: p.id, by: byOwner ? "you" : how || "recruit", fee, wage, keen, from: fromName(p), fromId: seller ? seller.id : null, ...(() => { const lr = (p.prog || []).slice(-1)[0], pre = G.phase === "summer" && lr; return { lastApp: pre ? lr[4] : (p.s || {}).app || 0, lastG: pre ? lr[5] : (p.s || {}).g || 0, lastA: pre ? lr[6] : (p.s || {}).a || 0, statL: pre ? "Last season" : "This season" }; })(), y: G.year, w: whenLabel(), rec: staffOf("recruit") ? staffOf("recruit").name : null });
  try { welcomeHome(p, c); } catch (e) { console.error("welcome home", e); }  // (1.2.482)
  logMove("in", p, { club: fromName(p), fee, wage, by: byOwner ? "you" : how || "recruit" });
  if (p.club === -2) G.abroad = G.abroad.filter(id => id !== p.id);
  p.abroad = undefined;
  NEXT_FEE = fee; moveTo(p, c); p.wage = wage; p.yrs = signYears(p, c); registerNew(p, c); logPay(p, 0, "signed");
  signingBoost(p, c);
  if (ws) { p.wsub = { club: ws.club, to: c.id, amt: ws.amt, share: ws.share, until: G.year + p.yrs }; (G.wsubs ||= []).push(p.id);
    news(`${seller ? seller.name : "His old club"} will pay ${Math.round(ws.share * 100)}% of ${p.name}'s wages (${pw(ws.amt)}) until his contract ends.`); }
  c.cash -= fee; book("buys", fee); if (fee) p.am = { book: fee, fee, y: G.year }; if (!byOwner) c.spentT += fee;  // cash now; the accounts spread it over his contract
  if (seller && !seller.gone) aiSquadCheck(seller, true);
  news(`${byOwner ? "You sign" : `${staffOf("recruit") ? staffOf("recruit").name + " signs" : "The club signs"}`} ${p.name} (${p.pos}, ${p.age}, rated ${r20(p.ovr)}) from ${seller ? seller.name : p.nat !== "ENG" ? "abroad" : "free agency"}${fee ? " for " + money(fee) : " on a free"}, on ${pw(wage)}.`, true);
  if (keen) news(`${p.name} ${keenLine(keen).replace(/^Took/, "took")}`, true);
}
/* Position cover: two keepers, and for every outfield position in the manager's formation one more than it has places.
   Your staff never list, sell or release a player if that would leave his position short (long injuries don't count
   as cover). */
function coverNeed(c, pos) { const n = FORMS[mgr().form || "4-4-2"].filter(s => s === pos).length; return pos === "GK" ? 2 : n ? n + 1 : 0; }
function coverOK(c, p) {
  const left = c.squad.map(P).filter(q => q !== p && q.pos === p.pos && !q.acad && !q.list && !(q.inj > 4) && !(q.loan && q.loan.from === c.id)).length;
  return left >= coverNeed(c, p.pos);
}
function headWeek(c) {
  const s = staffOf("recruit");
  if (!s) return;
  let signed = 0, waitFor = null;
  let lim = G.phase === "summer" ? (c.squad.filter(id => !P(id).acad).length < 18 ? 4 : 2) : 1;
  // Your suggestions come first, and don't count against his own list (he'll still only take ones he agrees with).
  for (const x of sugg().slice()) {
    const p = G.players[x.id]; x.wait = false;  // the window's open: no more waiting
    if (!p || p.club === c.id) { G.sugg = sugg().filter(y => y !== x); continue; }
    const v = suggView(p, c, x.loan);
    if (!v.ok) { if (v.money && x.raised && !waitFor) waitFor = { p, v, x }; continue; }
    if (embargoed(c) && (x.loan || v.fee > 0)) continue;  // the embargo: he can't do it (it waits)
    if (x.loan) loanIn(p, CL(p.club), v.share, "suggestion");
    else { const fromClub = fromName(p); signPlayer(p, v.fee, v.ask, false, "suggestion"); news(`${s.name} negotiated the deal for ${p.name}: ${v.N.ask ? (v.fee < v.N.ask ? `${fromClub} asked ${money(v.N.ask)}, ${pr(s, "he")} paid ${money(v.fee)}` : `${fromClub} wouldn't move from ${money(v.N.ask)}`) : "a free transfer"}; the agent wanted ${pw(v.N.agent)}, ${pr(s, "he")} agreed ${pw(v.ask)}.`); }
    G.sugg = sugg().filter(y => y !== x);
    news(`${p.name} was your suggestion: ${s.name} thanks you for the tip.`); trust("recruit", 2, null, "Your tips");
  }
  // You raised a budget for a suggestion and it's still a little short (his read of the price moved): he doesn't spend
  // that money on anyone else. He tells you once a window what it needs, and waits.
  if (waitFor) { const { p, v, x } = waitFor; if (x.toldW !== windowId()) { x.toldW = windowId(); const f = budgetFit(p, x.loan);
      news(`${s.name}: "${p.name} is still just out of reach${f ? `: it needs ${budgetFitText(f)} more` : ""}. I'm holding the budget for him and not signing anyone else meanwhile."`, true); }
    lim = 0; }
  for (const need of squadNeeds(c)) {
    if (signed >= lim) break;
    const best = shortlist(c, need, 1)[0];
    if (!best) { const s = staffOf("recruit"); if (s && s.phil === "potential" && G.phase === "summer" && G.week === SUMMER_WEEKS - 2 && need.kind === "depth" && need.short >= 2) news(`${s.name} can't find a young ${POS_NAME[need.pos].toLowerCase()} the budget stretches to, and won't sign an older one: the squad is ${need.short} short there.`, true); continue; }
    signPlayer(best.p, negotiated(askingFee(best.p)), best.p._ask, false); signed++;
  }
  // Too many seniors: he transfer-lists the least useful and waits for offers. Only a squad far too big at the end of
  // the window gets players released.
  const seniors = () => c.squad.map(P).filter(p => !p.acad && !p.loan);
  const xi = new Set(pickXI(c).map(o => o.p.id)), spare = seniors().filter(q => !xi.has(q.id) && !q.keep && !q.loan && canSell(q)).sort((a, b) => a.ovr - b.ovr);
  for (const p of spare.slice(0, Math.max(0, seniors().length - 26))) if (!p.list && coverOK(c, p)) { p.list = true; p.listBy = "rec"; news(`${s.name} transfer-lists ${p.name}.`); }

}
const lastWindowWeek = () => (G.phase === "summer" && G.week === SUMMER_WEEKS - 1) || (G.phase === "season" && G.week === JAN[JAN.length - 1]);
const deadlineEve = () => (G.phase === "summer" && G.week === SUMMER_WEEKS - 2) || (G.phase === "season" && G.week === JAN[JAN.length - 2]);  // played now, the next week is deadline day
/* A forced sale (administration): the administrators take what a club at his level will pay. */
function sellToAI(p, byOwner, fee) {
  const c = my(), buyer = G.clubs.filter(x => !x.gone && !isMine(x) && Math.abs(x.lvl - p.ovr) < 6).sort(() => R() - .5)[0];
  if (!buyer) return release(p, byOwner);
  fee = fee ?? Math.round(valueOf(p) * rf(.75, 1.05) / 1000) * 1000;
  logMove("out", p, { club: buyer.name, fee, wage: p.wage, by: byOwner ? "you" : "administrators" });
  favSoldFans(p, c, buyer);
  payFee(buyer, null, fee); moveTo(p, buyer); p.wage = aiWage(p, buyer); p.yrs = boughtYears(p, buyer); earn("sales", fee);
  news(`${p.name} is sold to ${buyer.name} for ${money(fee)}${byOwner ? " (your decision)" : ""}.`, true);
  return buyer;
}
const releaseCost = p => Math.round(p.wage * Math.max(1, p.yrs) * .5);
function release(p, byOwner) {
  if (p.club === G.club) logMove("release", p, { fee: releaseCost(p), wage: p.wage, by: byOwner ? "you" : "recruit" });
  if (p.club === G.club) favSoldFans(p, my(), null, true);
  spend("wages", releaseCost(p)); leaveClub(p); toFreeAgent(p);
  news(`${p.name} is released${releaseCost(p) ? `, with ${money(releaseCost(p))} paid up` : ""}${byOwner ? " (your decision)" : ""}.`);
}

/* Clubs that can bid: every English club still going and every foreign club. */
const bidders = () => G.clubs.filter(x => (!x.gone || x.abroad) && !isMine(x));
// Foreign clubs like bringing their own countrymen home.
/* (1.2.533) A foreign club bids like the English club of its strength: matched to the division its level fits (a
   level-84 side pulls like the Premier Division, a level-58 one like the Third Division), then discounted, as most
   players' moves stay at home. Their own countrymen are the exception. Before, every foreign club pulled like a
   Premier Division side, which from the Third Division made a third or more of the bids foreign. */
const ABROAD_BID = .12;
/* (1.2.536) How much clubs abroad look at him, from what he cares about: a home bird rarely gets a call, a money-motivated
   or ambitious player more, a loyal one less. About 1 on average, so the overall share stays the same. */
function abroadPull(p) { if (!p || !p.id) return 1; const pr = prefsOf(p, P_FACTORS), t = pr.top || [], l = loyaltyOf(p);
  let k = (t[0] === "home" ? .15 : t[1] === "home" ? .45 : 1) * (t[0] === "money" ? 1.9 : t[1] === "money" ? 1.4 : 1) * (t[0] === "prest" ? 1.6 : t[1] === "prest" ? 1.3 : 1) * (1.4 - .8 * l);
  return Math.round(k / ABROAD_NORM * 100) / 100; }
const ABROAD_NORM = 1.14;  /* the average of the raw figure across English players, so the average is 1 */
const abroadWord = p => { const k = abroadPull(p), t = prefsOf(p, P_FACTORS).top || [];
  return k <= .4 ? `Clubs abroad rarely look at him${t.includes("home") ? ": he wants to stay close to home" : loyaltyOf(p) >= .6 ? ": he's loyal" : ""}.`
    : k >= 1.6 ? `Clubs abroad keep an eye on him${t.includes("money") ? ": he'd go where the money is" : t.includes("prest") ? ": he's ambitious" : ""}.` : ""; };
const likeTier = x => { if (!x.abroad) return x.tier; for (let t = 1; t < TIER_LVL.length - 1; t++) if (x.lvl >= (TIER_LVL[t] + TIER_LVL[t + 1]) / 2) return t; return TIER_LVL.length - 1; };
const bidWeight = (x, p, c) => (1 + Math.max(0, c.tier - likeTier(x)) * 1.5) * (x.abroad ? ABROAD_BID * (x.country === p.nat ? 4.5 : abroadPull(p)) : 1) * [1, .3, .1][derbyLevel(c, x)];  // rivals rarely deal with each other
const clubLabel = x => x.abroad ? `${x.name} (${COUNTRY[x.country].name})` : x.name;
/* ---------- offers for your players ----------
   Real offers only, and only in a window. Clubs bid for players you've transfer-listed (usually below their value:
   everyone knows you want to sell), and the bigger clubs come in for your stars whether they're listed or not. */
/* Does he want the move? (1.2.49) He weighs the bidding club against yours on what he cares about, as he does when
   choosing a club: playing time, wages (what they'd pay him against what he earns), standing and the project, the
   system, home. Loyalty, being a fan favourite or a legend, and a new deal signed in the last year keep him; being
   unsettled, having asked to go, or being on the list push him. The answer holds for that club all window. */
/* (1.2.503) ...or he's agreed to stay until next summer (he can go then, or you've promised to sell him then): until that summer he isn't looking to leave. */
const staysPut = p => !!p && p.club === G.club && !p.req && ((p.glad && p.glad >= G.year) || (p.ambPromise && p.ambPromise.y === G.year) || (p.goPromise && p.goPromise > G.year) || (p.sellNext && p.sellNext > G.year) || (p.mindY && p.mindY >= G.year));  /* (1.2.513) ...or he's changed his mind and said he wants to stay: settled for the rest of the season */
function dropBidsStay(p) { for (const m of G.inbox || []) if ((m.type === "bid" || m.type === "war") && !m.done && m.pid === p.id) { m.done = true; m.answer = "withdrawn: he's agreed to stay"; } if (p.wm) delete p.wm; }
/* (1.2.532) He signed a new contract with you this window (or since the last one closed): he's happy, and won't push for a move until the next one. */
const RENEW_WHY = ["new deal", "pay rise", "contract renewal", "first professional contract"];
const justRenewed = p => !!p && p.club === G.club && (p.payLog || []).some(e => RENEW_WHY.includes(e.why) && (e.ph === "summer" ? "S" : "J") + e.y === windowId());
function wantsMove(p, buyer, c = my()) {
  if (!p || !buyer) return false; const k = `${buyer.id}:${windowId()}`; if (p.wm && p.wm.k === k) return p.wm.v;
  // (1.2.303) He stayed to get you promoted and you went up: he's glad he stayed, and isn't looking to leave for a season.
  // Nor while he's agreed to stay this season to help you go up (or win things): he's given you his word.
  if (c.id === G.club && (staysPut(p) || justRenewed(p))) return (p.wm = { k, v: false }).v;
  const there = aiAppeal(p, buyer, buyer.abroad || isMine(buyer) ? null : aiWage(p, buyer)), here = aiAppeal(p, c, p.wage);
  if (there <= -1) return (p.wm = { k, v: false }).v;
  const love = Math.min(1, loveOf(p, c.id) / LEGEND), recent = (p.dealY || 0) >= G.year - 1 || (p.payLog || []).some(x => x.y >= G.year - 1 && ["new deal", "pay rise", "contract renewal"].includes(x.why));
  const push = (p.req ? .15 : 0) + (p.unsettled > 0 ? .08 : 0) + (p.list ? .08 : 0) + (p.goPromise && G.year <= p.goPromise ? .1 : 0);
  const pull = (loyaltyOf(p) - .5) * .2 + love * .15 + (recent ? .08 : 0);
  // The pull of a higher level: each division up is a step most players want to take (less so a loyal one); abroad counts as a step up from below the top two.
  const up = buyer.abroad ? (c.tier >= 3 ? 1 : 0) : Math.max(0, c.tier - buyer.tier), lure = Math.min(3, up) * .07 * (1 - loyaltyOf(p) * .5);
  const ch = c.id === G.club ? stayChance(p, buyer, c) : null; if (ch != null) return (p.wm = { k, v: !staysFor(p, buyer, ch) }).v;  // (1.2.226) your academy players
  const v = there - here + lure + push - pull + normal() * .03 > .04;
  return (p.wm = { k, v }).v;
}
/* (1.2.226) Your academy players' hidden will to stay: 0, 25, 50 or 75%, set when he's created. Each offer from a bigger
   club (a higher division, or abroad) is a roll against it, scaled by how big the step is, at any level: a club a little
   bigger than yours gets the full figure; the bigger the gap in standing, the smaller his chance of staying, down to
   almost nothing when a giant comes in for a boy from a small club (a top Premier side for a League One or National
   League youngster, say). */
const STAY_P = [0, .25, .5, .75];
// (1.2.227) Every club's academy players have one, while they're still at the club that brought them through.
const stayPOf = (p, c = my()) => p.yAcad != null && p.yAcad === c.id ? (p.stayP ??= pick(STAY_P)) : null;
function stayChance(p, buyer, c = my()) {
  const sp = stayPOf(p, c); if (sp == null || !buyer || buyer.id === c.id) return null;
  const gap = (buyer.rep || 0) - (c.rep || 0); if (!(buyer.abroad ? gap > 8 : buyer.tier < c.tier)) return null;  // only offers from bigger clubs
  return sp * clamp(1 - (gap - 8) / 30, .03, 1);
}
// A computer-run club's academy player turning a bigger club down (his own club stays his choice).
const loyalStay = (p, buyer) => { const from = p.club >= 0 ? CL(p.club) : null; if (!from || isMine(from) || p.acad) return false; const ch = stayChance(p, buyer, from); return ch != null && staysFor(p, buyer, ch); };
// The roll for this club this window (fixed, so asking twice gives the same answer).
const staysFor = (p, buyer, ch) => ((p.id * 2654435761 + buyer.id * 97 + (windowId()[0] === "S" ? 0 : 7919) + G.year * 40503) >>> 0) % 1000 / 1000 < ch;
const NFS_MIN = 3;  // a bid for a not-for-sale player at or below this multiple of his value is rejected automatically
/* (1.2.499) The first pre-season of a new game: clubs only bid for players you've transfer-listed. */
const firstSummer = () => G.phase === "summer" && G.year === (G.y0 ?? 2026);
function bidsWeek(c) { if (G.club == null) return;  /* (1.2.632) not between clubs */
  for (const p of c.squad.map(P)) {
    if (p.inj > 0 || (firstSummer() && !p.list) || p.acad || p.loan || p.agreed || !canSell(p) || G.inbox.some(m => m.type === "bid" && !m.done && m.pid === p.id)) continue;  /* (1.2.497) nobody bids for an injured player */
    let buyer = null, amt = 0;
    if (p.nfs) {
      // Not for sale: only a star for your division or a player coming off a big season draws bids, and they have to
      // blow you away: two to five times his value (more after a huge season).
      if (p.age > 33) continue;
      const star = starAtLevel(p, c), form = Math.max(0, seasonForm(p));
      if (!star && form < .5) continue;
      if (R() > (star ? .03 : 0) + form * .05) continue;
      const want = bidders().filter(x => x.lvl >= p.ovr - 4 && (x.tier < c.tier || x.abroad || (x.tier === c.tier && x.rep > c.rep + 5)));
      if (!want.length) continue;
      buyer = wpick(want, x => bidWeight(x, p, c)); amt = feeRound(valueOf(p) * rf(2, 5) * (1 + form * .1));
      if (!canAfford(buyer, amt)) continue;  // they can't raise it
      const m = addMsg({ type: "bid", keen: wantsMove(p, buyer, c), nfs: true, pid: p.id, club: buyer.id, amt, rec: headAdvice(p, amt), title: `${clubLabel(buyer)} bid ${money(amt)} for ${p.name}, though he's not for sale` });
      // Not for sale means it (1.2.29): anything up to three times his value is turned down at once. Only a bid
      // above that reaches you to decide.
      if (amt <= valueOf(p) * NFS_MIN) { answerBid(m, false, true); m.answer = `turned down: he's not for sale (${NFS_MIN}x his value or less)`; }
      continue;
    }
    if (p.list) {
      // Listed means you'll sell, not that he's cheap: what he fetches depends on demand (listDemand). An ordinary player
      // draws bids from a bit over half his value to a little above it; one coming off a big season, good for the level, draws more bids, from
      // bigger clubs, at or above his value, and several clubs may chase him at once.
      const d = listDemand(p, c), form = Math.max(0, seasonForm(p));
      if (R() > .35 + d * .45) continue;
      const want = bidders().filter(x => x.lvl >= p.ovr - 4 && x.lvl <= p.ovr + 9 + form * 4 && p.age <= 33);
      if (!want.length) continue;
      const n = 1 + (d > .35 && R() < d ? 1 : 0) + (d > .65 && R() < d - .3 ? 1 : 0), seen = new Set(), offers = [];
      for (let i = 0; i < n * 2 && offers.length < n; i++) { const b = wpick(want, x => bidWeight(x, p, c)); if (!b || seen.has(b.id)) continue; seen.add(b.id);
        const a = Math.max(1000, feeRound(valueOf(p) * listBidK(p, d))); if (canAfford(b, a)) offers.push([b, a]); }
      if (!offers.length) continue;
      if (askMet(p, offers, 0)) continue;  // your asking price: met, and he's sold
      offers.sort((x, y) => y[1] - x[1]); [buyer, amt] = offers[0];  // competition: the best bid is the one you see
      if (offers.length > 1 && p.chaseW !== windowId()) p.chaseW = windowId(), news(`${offers.length} clubs are chasing ${p.name}: ${clubLabel(buyer)} lead the way with ${money(amt)}.`);
    } else {
      // Unlisted players draw bids too: anyone who'd be a regular somewhere, more often the better he is for your
      // level, and at or above his value, since the club has to tempt you.
      if (p.age > 33) continue;
      const star = p.ovr >= TIER_LVL[c.tier] + 5 || (p.age <= 21 && p.pot >= TIER_LVL[c.tier] + 10);
      // A standout season puts him in the shop window: more bids, bigger ones, from bigger clubs.
      const form = Math.max(0, seasonForm(p));
      const chance = .025 + (star ? .1 : 0) + Math.max(0, p.ovr - TIER_LVL[c.tier]) * .006 + form * .07;
      if (R() > chance) continue;
      const h = hostileOf(c), want = bidders().filter(x => x.lvl >= p.ovr - 3 && x.lvl <= p.ovr + 7 + form * 4 && x.tier <= c.tier + 1);
      buyer = h && star && R() < .4 ? h : want.length ? wpick(want, x => bidWeight(x, p, c)) : null;
      if (!buyer) continue;
      amt = Math.round(valueOf(p) * rf(.9, 1.45) * (1 + form * .2) * (buyer.own ? 1 + OWNER_STYLES[buyer.own.style].poach * .3 : 1) / 1000) * 1000;
    }
    if (DEADLINE) amt = feeRound(amt * rf(1.1, 1.25));  // (1.2.154) deadline day: clubs pay over the odds to get it done
    if (amt < 1000) amt = 1000;
    if (!canAfford(buyer, amt)) continue;  // they haven't the budget for it
    const fw = formWord(seasonForm(p)), keen = wantsMove(p, buyer, c);
    addMsg({ type: "bid", keen, pid: p.id, club: buyer.id, amt, rec: headAdvice(p, amt), deadline: DEADLINE || undefined, title: `${DEADLINE ? "Deadline day: " : ""}${clubLabel(buyer)} bid ${money(amt)} for ${p.name}${p.list ? " (listed)" : fw ? ` after ${fw}` : ""}` });
  }
}
/* Your asking price for a listed player (1.2.20). A bidder goes as high as it would in talks (a little above its opening
   bid, more for a player it really wants); if that reaches your asking price, it pays exactly that and the sale goes
   through (in a closed window, it's agreed and he joins when it opens). Bids below it still arrive for you to answer. */
/* How much clubs want a listed player, 0-1: his season (the big one), how good he is for your level, his age and
   potential. His contract is already in his value. */
/* (1.2.524) Listed only because you promised him a move: clubs don't see a cut-price sale, and bid as for anyone they want. */
const promisedList = p => !!p && p.club === G.club && !!p.list && (sellNextLive(p) || promisedSale(p) || (!!p.goPromise && p.goPromise >= G.year));
const listBidK = (p, d) => promisedList(p) ? rf(.9, 1.45) * (1 + Math.max(0, seasonForm(p)) * .2) : rf(.6 + d * .4, 1.1 + d * .35);
function listDemand(p, c = my()) {
  const form = Math.max(0, seasonForm(p)), above = p.ovr - TIER_LVL[c.tier];
  let d = form * .55 + clamp(above * .04, -.2, .35) + (starAtLevel(p, c) ? .15 : 0) + (p.age <= 23 && p.pot > p.ovr + 5 ? .1 : 0);
  if (p.age >= 31) d -= (p.age - 30) * .1;
  return clamp(d, 0, 1);
}
// The most a club will go to for him (in talks, or to meet an asking price): more for a player in demand, and more
// from a bigger club.
const bidTop = (p, buyer, amt) => Math.min(tbOf(buyer), amt * rf(1.04 + listDemand(p) * .1, 1.25 + listDemand(p) * .25) * (buyer.tier < (my() || {}).tier || buyer.abroad ? rf(1, 1.25) : 1) * (1 + Math.max(0, seasonForm(p)) * .1));
/* (1.2.135) The likely interest at an asking price: the week's bidding for a listed player played out many times
   (the same rules as bidsWeek), counting the weeks a club would go that high. Also the bids he'd usually draw. */
function askOdds(p, X, trials = 2000) {
  const c = my(), d = listDemand(p, c), form = Math.max(0, seasonForm(p)), v = valueOf(p);
  const want = p.age <= 33 ? bidders().filter(x => x.lvl >= p.ovr - 4 && x.lvl <= p.ovr + 9 + form * 4) : [];
  const could = want.filter(b => tbOf(b) >= X && canAfford(b, X)).length;
  if (!want.length) return { pw: 0, could: 0, lo: 0, hi: 0 };
  let hit = 0; const best = [];
  for (let t = 0; t < trials; t++) {
    if (R() > .35 + d * .45) continue;
    const n = 1 + (d > .35 && R() < d ? 1 : 0) + (d > .65 && R() < d - .3 ? 1 : 0), seen = new Set(), offers = [];
    for (let i = 0; i < n * 2 && offers.length < n; i++) { const b = wpick(want, x => bidWeight(x, p, c)); if (!b || seen.has(b.id)) continue; seen.add(b.id);
      const a = Math.max(1000, feeRound(v * rf(.6 + d * .4, 1.1 + d * .35))); if (canAfford(b, a)) offers.push([b, a]); }
    if (!offers.length) continue; best.push(Math.max(...offers.map(o => o[1])));
    if (offers.some(([b, a]) => bidTop(p, b, a) >= X && canAfford(b, X))) hit++;
  }
  best.sort((a, b) => a - b); const q = f => best.length ? best[Math.floor(f * (best.length - 1))] : 0;
  return { pw: hit / trials, could, lo: q(.2), hi: q(.8) };
}
/* (1.2.287) While you sim to the end of the season (or the start of the next), the only way a player leaves is a club
   meeting his asking price or paying his release clause; when that happens the sim stops (SIM_HIT) to tell you. */
let SIM_RUN = false, SIM_HIT = [];
function askMet(p, bids, amt, pre) {
  if (!p.askP || p.inj > 0) return false;
  if (!Array.isArray(bids)) bids = bids ? [[bids, amt]] : [];
  const can = bids.map(([b, a]) => [b, bidTop(p, b, a)]).filter(([b, top]) => top >= p.askP && canAfford(b, p.askP)).sort((x, y) => y[1] - x[1]);
  if (!can.length) return false;
  // Two or more clubs at your price: a bidding war. The keenest pays a little over the next best, up to its own limit.
  const [buyer, top] = can[0], fee = can.length > 1 ? Math.min(top, feeRound(p.askP + (can[1][1] - p.askP) * rf(.2, .4))) : p.askP;
  const m = addMsg({ type: "bid", pre: !!pre, keen: true, pid: p.id, club: buyer.id, amt: fee, rec: "accept", title: fee > p.askP ? `${clubLabel(buyer)} win the race for ${p.name}: ${money(fee)}, above your ${money(p.askP)} asking price` : `${clubLabel(buyer)} meet your ${money(p.askP)} asking price for ${p.name}` });
  if (can.length > 1) news(`${can.length} clubs met your asking price for ${p.name}; ${buyer.name} went highest, ${money(fee)}.`, true);
  answerBid(m, true, "ask"); if (SIM_RUN) SIM_HIT.push(`${buyer.name} met ${p.name}'s asking price: he joins them for ${money(fee)}.`); return true;
}
// A bigger club that wants one of your players with a release clause can simply pay it: the sale goes through.
function clauseWeek(c) { if (G.club == null) return;  /* (1.2.632) not between clubs */
  for (const p of c.squad.map(P)) { if (!p || !p.clause || p.loan || p.inj > 0 || firstSummer() || R() > .08) continue;
    const bs = G.clubs.filter(x => !x.gone && !isMine(x) && (x.rep || 0) >= p.clause.rep && canAfford(x, p.clause.fee) && (x.abroad ? !homeBound(p) : true) && p.ovr >= (x.lvl || 0) - 4 && acceptsMove(p, x));
    if (!bs.length) continue; const b = pick(bs);
    const m = addMsg({ type: "bid", keen: true, pid: p.id, club: b.id, amt: p.clause.fee, rec: "accept", title: `${clubLabel(b)} trigger ${p.name}'s ${money(p.clause.fee)} release clause` });
    news(`${b.name} pay ${p.name}'s ${money(p.clause.fee)} release clause: he's going.`, true); story(`${b.name} trigger ${p.name}'s ${money(p.clause.fee)} release clause: he leaves ${c.name}.`, "clause", 3); answerBid(m, true, true); if (SIM_RUN) SIM_HIT.push(`${b.name} paid ${p.name}'s ${money(m.amt)} release clause: he's gone.`); return; }
}
function headAdvice(p, amt) {
  const s = staffOf("recruit"), v = valueOf(p), starter = pickXI(my()).some(o => o.p === p);
  if (p.keep || p.nfs) return "reject";  // your call: he isn't for sale (you can still accept it yourself)
  if (my().squad.filter(id => !P(id).acad).length <= (G.acadOnly ? 19 : 16)) return "reject";  // the squad is too thin to sell (with no signings, a bigger margin)  // the squad is too thin to sell
  if (!coverOK(my(), p)) return "reject";  // it would leave his position short
  if (p.list && p.askP) return amt >= p.askP ? "accept" : "reject";  // your asking price
  if (p.list) return amt >= v * ((s && s.phil === "value" ? .75 : .6) + listDemand(p) * .45) ? "accept" : "reject";  // in demand: he holds out for more  // he wants him gone, at a fair price
  // (1.2.136) Academy only: the manager answers. He keeps his starters unless it's a huge offer, and lets spare players go at a fair price.
  if (G.acadOnly) return amt >= v * (starter ? 2 : p.age <= 21 && potEstimate(p)[1] >= TIER_LVL[(my() || {}).tier] ? 1.6 : 1) ? "accept" : "reject";
  if (!s) return amt >= v * 1.4 ? "accept" : "reject";
  const r = { value: amt >= v * 1.15, potential: p.age >= 24 ? amt >= v : amt >= v * 1.6, proven: starter ? amt >= v * 1.8 : amt >= v, fit: amt >= v * 1.3 }[s.phil];
  return r ? "accept" : "reject";
}
/* The improved contract that keeps a wanted player happy: about 30% more, for three or four years. */
const newDealWage = p => Math.round(Math.max(p.wage * 1.3, demandWage(p, my()) * 1.15) / 100) * 100;
// (1.2.293) A new contract with you settles a full-time club's offer for him: any open question about it is closed.
function closeProOffers(p) { for (const m of G.inbox) if (!m.done && m.data && m.data.pid === p.id && (m.key === "proOffer" || m.key === "proOffer2")) { m.done = true; m.answer = "settled: he signed a new contract with you"; } }
function newDeal(p) {
  const w = newDealWage(p), was = p.wage; p.wage = w; delete p.payFreeze; logPay(p, was, "new deal"); p.yrs = ri(3, 4); p.unsettled = 0; p.blocked = 0; p.payGrudge = 0; p.dealY = G.year;
  news(`${p.name} signs an improved ${p.yrs}-year contract: ${pw(w)}. He's happy to stay.`, true);
}
/* choice: true/1 accept, false/0 reject, 2 reject and offer him a new deal. */
/* (1.2.154) A sell-on clause: accept 15% less now for 20% of whatever he's next sold for. */
const SELL_ON = { pct: .2, cut: .15 };
/* (1.2.235) Offering a player who wants the move a new deal instead: he may still turn it down. Likelier to sign the
   more loyal he is and the more the money matters to him; far less likely the bigger the club he wants (a continental or
   Premier club for a non-league lad), the more he's outgrown your level and the more often he's been blocked before. */
function dealChance(p, buyer) {
  const gapF = clamp(((buyer.rep || 0) - (my().rep || 0)) / 40, 0, 1), money = prefsOf(p, P_FACTORS).pri.money || 0;
  return clamp(.65 - gapF * .45 - outgrown(p, my()) * .25 + loyaltyOf(p) * .25 + money * .15 - (p.blocked || 0) * .1, .05, .9);
}
// (1.2.236) Some won't even talk about a new contract: the less likely he'd sign one, the likelier he won't hear of it
// (none of it when he'd probably sign; up to about half for a lad set on a far bigger club). Fixed for the bid.
const noTalk = (m, p, buyer) => m.noTalk ??= ((m.id * 2654435761 + p.id * 40503) >>> 0) % 1000 / 1000 < clamp((.55 - dealChance(p, buyer)) * 1.2, 0, .5);
// (1.2.315) A bid or bidding war for a player who's no longer with you (gone on loan, sold, released) lapses.
function lapseBids(p, why) { for (const m of G.inbox) if ((m.type === "bid" || m.type === "war") && !m.done && m.pid === p.id) { m.done = true; m.answer = `lapsed: ${why}`; } }
const bidGone = m => { const p = G.players[m.pid]; return !p || p.club !== G.club; };
function sweepBids() { for (const m of G.inbox || []) if ((m.type === "bid" || m.type === "war") && !m.done && !bidGone(m) && G.players[m.pid] && G.players[m.pid].inj > 0) { m.done = true; m.answer = "lapsed: he's injured"; }
  for (const m of G.inbox || []) if ((m.type === "bid" || m.type === "war") && !m.done && bidGone(m)) { const p = G.players[m.pid]; m.done = true; m.answer = p && p.loan && p.loan.from === G.club ? "lapsed: he's out on loan" : "lapsed: he's left the club"; } }
function answerBid(m, accept, auto) {
  if (bidGone(m)) { const p = G.players[m.pid]; m.done = true; m.answer = p && p.loan && p.loan.from === G.club ? "lapsed: he's out on loan" : "lapsed: he's left the club"; return; }
  let deal = accept === 2; const sellOn = accept === 3; accept = accept === true || accept === 1 || sellOn;
  if (deal && G.players[m.pid] && CL(m.club) && m.keen && noTalk(m, G.players[m.pid], CL(m.club))) deal = false;  // he won't talk: a plain no
  if (deal) { const p0 = G.players[m.pid], b0 = CL(m.club);
    if (p0 && b0 && p0.club === G.club && m.keen && R() >= dealChance(p0, b0)) {
      if (!auto) { m.dealTried = true;  // the bid stays open: accept it, counter, or turn it down
        addMsg({ type: "info", pid: p0.id, title: `${p0.name} turns down your new deal`, body: `He wants the move to ${b0.name}. ${clubLabel(b0)}'s ${money(m.amt)} bid is still open: accept it, counter, or turn it down.` });
        news(`${p0.name} turns down an improved contract: he wants the move to ${b0.name}.`, true); return; }
      deal = false; } }
  if (sellOn) { m.amt = Math.max(1000, feeRound(m.amt * (1 - SELL_ON.cut))); m.sellOn = SELL_ON.pct; }
  m.done = true; m.answer = accept ? "accepted" : deal ? "rejected, with a new contract" : "rejected";
  const p = G.players[m.pid], buyer = CL(m.club);
  if (!p || p.club !== G.club) { m.answer = "lapsed"; return; }
  if (!accept && m.keen && staysPut(p)) news(`${p.name} isn't bothered: ${p.ambPromise && p.ambPromise.y === G.year ? "he's staying to help get the club promoted" : "he's told you he wants to stay"}.`);  // (1.2.303) a bid made before he gave his word
  else if (!accept && m.keen && p.dealY !== G.year) {
    if (deal) newDeal(p);
    else if (p.goPromise && !sellNextLive(p) && (G.year < p.goPromise || (G.phase === "summer" && G.year === p.goPromise && !bigClubFor(buyer)))) { /* (1.2.456) he's been promised a big club next summer: a bid turned down before then, or from a smaller club, doesn't trouble him */ }
    else if ((p.goPromise && G.year === p.goPromise && G.phase === "summer" && bigClubFor(buyer) && !sellNextLive(p)) || (!auto && promisedSale(p) && (bigClubFor(buyer) || divLevel20(buyer) > divLevel20(my())))) { delete p.goPromise; p.blocked = (p.blocked || 0) + 2; p.unsettled = 24; p.unsW = "you broke your promise to let him go"; p.req = G.year; p.list = true; trust("manager", -3, null, "Players' trust in your word"); news(`You promised ${p.name} he could go if a club like ${buyer.name} came in. You've broken it: he won't forgive you, and he's on the transfer list.`, true); }
    else if (sellNextLive(p) && !promisedSale(p)) { /* (1.2.296) an early bid turned down: he knows he goes in the summer */ }
    else { p.blocked = (p.blocked || 0) + 1; p.unsettled = 8 + p.blocked * 4; p.unsW = "you turned down a move he wanted";
      // (1.2.234) He may hand in a transfer request, protected or not: far likelier the bigger the club he wanted (a
      // continental or Premier club for a non-league lad: most will), the more he's outgrown your level and the more often
      // he's been blocked; a little less likely the more loyal he is.
      const gapF = clamp(((buyer.rep || 0) - (my().rep || 0)) / 40, 0, 1);
      const ch = clamp(.2 + gapF * .4 + outgrown(p, my()) * .3 + (p.blocked - 1) * .15 - loyaltyOf(p) * .15, .05, .9);
      if (!p.req && R() < ch) { p.req = G.year;
        news(`${p.name} hands in a transfer request after his move to ${buyer.name} is blocked.`, true);
        addChoice("treq", `${p.name} hands in a transfer request`, `${POS_NAME[p.pos]}, ${p.age}, rated ${r20(p.ovr)}. He wanted the move to ${buyer.name}, and you turned it down.`,
          ["Accept: put him on the transfer list", `Offer a new deal (${pw(newDealWage(p))})`, "Ask what it would take to keep him"], { pid: p.id, why: ["a blocked move"] }, 0); }
      else news(`${p.name} wanted the move to ${buyer.name} and is unsettled${p.blocked >= 2 ? ". He's been blocked before and it shows" : ""}.`, p.blocked >= 2); }
  }
  if (!auto && !deal && (accept ? "accept" : "reject") !== m.rec) {
    // Answering a bid is the owner's call: your head of recruitment brings players in, selling isn't her department.
    // Only the manager minds, and only when you sell one of his first-choice players.
    if (accept && !mgrUnderstands(p, buyer, m.keen) && pickXI(my()).some(o => o.p === p)) meddled("manager", -3, `would rather have kept ${p.name}.`, "Selling first-choice players");
  }
  if (accept && m.pre) {
    // Agreed out of the window: he joins them when the next one opens.
    p.agreed = { club: buyer.id, amt: m.amt, auto: !!auto, sellOn: m.sellOn }; m.answer = "agreed: he joins when the window opens";
    G.inbox = G.inbox.filter(x => !(x.key === "raise" && !x.done && x.data && x.data.pid === p.id));  // (1.2.371) he's leaving: no pay talks
    news(`${p.name} will join ${clubLabel(buyer)} for ${money(m.amt)} when the transfer window opens${auto === "ask" ? " (your asking price)" : auto ? ` (${staffOf("recruit") ? staffOf("recruit").name : "the club"} accepted)` : ""}. Until then he stays and plays for you.`, true);
    return;
  }
  if (accept) {
    if (!auto && maybeWar(m, p, buyer)) return;  // word gets out and other clubs come in
    completeSale(p, buyer, m.amt, auto, m.sellOn);
  } else if (auto) news(`A ${money(m.amt)} bid from ${buyer.name} for ${p.name} is turned down${m.nfs && m.amt <= valueOf(p) * NFS_MIN ? `: he's not for sale, and it's no more than ${NFS_MIN} times his value` : ""}.`);
}
/* (1.2.246) The manager understands losing a player who was forcing his way out: one who'd asked to go, one far too
   good for the division, or one who wanted the move to a much bigger club. Only other sales of his starters cost his trust. */
const mgrUnderstands = (p, buyer, keen = p.wm && p.wm.v) => !!(p.req || outgrown(p, my()) >= .15 || (keen && buyer && (buyer.rep || 0) - (my().rep || 0) >= 15));
// (1.2.312) A club that pays you a fee gives him a proper contract: at least two years (one past 32).
const boughtYears = (p, c) => Math.max(p.age >= 33 ? 1 : 2, aiYears(p, c));
function completeSale(p, buyer, amt, auto, sellOn) {
  if (!auto && !mgrUnderstands(p, buyer) && pickXI(my()).some(o => o.p === p)) meddled("manager", -6, `didn't want to lose ${p.name}.`, "Selling first-choice players");
  logMove("out", p, { club: clubLabel(buyer), fee: amt, wage: p.wage, by: auto && auto !== "ask" ? "recruit" : "you" });
  favSoldFans(p, my(), buyer);
  leaveClub(p); payFee(buyer, null, amt); moveTo(p, buyer); p.wage = aiWage(p, buyer); p.yrs = boughtYears(p, buyer); earn("sales", amt);
  if (sellOn) p.sellOn = { club: G.club, pct: Math.max(sellOn, p.sellOn && p.sellOn.club === G.club ? p.sellOn.pct : 0), y: G.year };
  news(`${p.name} joins ${clubLabel(buyer)} for ${money(amt)}${sellOn ? ` (with a ${Math.round(sellOn * 100)}% sell-on clause)` : ""}${auto === "ask" ? ", meeting your asking price" : auto ? ` (${staffOf("recruit") ? staffOf("recruit").name : "the club"} accepted)` : ""}.`, true);
}

/* ---------- negotiating a bid ----------
   Each bidder has a most it will pay (hidden): well above its opening bid for a player it really wants, not much above
   it for a listed one. Counter at or under that and they agree. A little over it and they come back with an improved
   offer; too far over, or a third time, and they may walk away. */
// Rounding a fee to a sensible step for its size, so small fees still have room to negotiate.
const feeRound = v => { const st = v < 10e3 ? 100 : v < 100e3 ? 500 : v < 1e6 ? 5000 : 50000; return Math.round(v / st) * st; };
function bidMax(m) {
  const p = G.players[m.pid];
  return m.max ??= Math.max(m.amt, Math.min(tbOf(CL(m.club)), feeRound(m.amt * (p && p.list ? rf(1.04 + listDemand(p) * .1, 1.25 + listDemand(p) * .25) : rf(1.1, 1.5)) * (1 + Math.max(0, seasonForm(p || {})) * .1))));
}
/* (1.2.275) A counter can ask for a sell-on clause too: the buyer weighs it as the fee plus what the clause gives
   up (the same 15% they'd knock off to accept one), so asking X with a 20% sell-on is like asking X / 0.85 without. */
function counterBid(m, ask, sellOn) {
  const p = G.players[m.pid], buyer = CL(m.club), max = bidMax(m), eq = sellOn ? ask / (1 - SELL_ON.cut) : ask;
  if (!p || p.club !== G.club || m.done) return "That bid has lapsed.";
  const agree = () => { m.amt = ask; if (sellOn) m.sellOn = SELL_ON.pct; m.title = `${clubLabel(buyer)} agree ${money(ask)}${sellOn ? ` plus a ${Math.round(SELL_ON.pct * 100)}% sell-on` : ""} for ${p.name}`; answerBid(m, true, false); };
  if (eq <= m.amt) { agree(); return sellOn ? `${buyer.name} agree to ${money(ask)} with a ${Math.round(SELL_ON.pct * 100)}% sell-on.` : null; }
  m.tries = (m.tries || 0) + 1; m.age = 0;
  if (eq <= max) { agree(); return `${buyer.name} agree to ${money(ask)}${sellOn ? ` with a ${Math.round(SELL_ON.pct * 100)}% sell-on` : ""}.`; }
  if (m.tries >= 3 || eq > max * 1.35 || (eq > max * 1.15 && R() < .4)) {
    const what = `${money(ask)}${sellOn ? " with a sell-on" : ""}`; m.done = true; m.answer = `you asked ${what}; they walked away`;
    news(`${buyer.name} walk away from talks for ${p.name}: ${what} was too much.`);
    return `${buyer.name} walk away: ${what} was too much.`;
  }
  let up = Math.min(max, feeRound((m.amt + max) / 2)); if (up <= m.amt) up = max;
  m.amt = up; m.final = up >= max; m.title = `${clubLabel(buyer)} improve their bid to ${money(up)} for ${p.name}${m.final ? " (final offer)" : ""}`;
  return `${buyer.name} won't pay ${money(ask)}${sellOn ? " with a sell-on" : ""}, but they've improved their offer to ${money(up)}${m.final ? ". They say it's their final offer" : ""}.`;
}

/* ---------- bidding wars ----------
   Accept a bid and word gets out: for a player in demand (a star, one coming off a fine season, one you're selling
   below his value) other clubs may come in before the deal is done. You can take the best offer, ask everyone for
   their best and final bids once, or call it off and keep him. Left alone, he goes to the highest bidder. */
function maybeWar(m, p, buyer) {
  const c = my(), star = p.ovr >= TIER_LVL[c.tier] + 5 || (p.age <= 21 && p.pot >= TIER_LVL[c.tier] + 10), form = Math.max(0, seasonForm(p));
  const chance = clamp(.12 + (star ? .25 : 0) + form * .15 + (valueOf(p) > m.amt ? .1 : 0), 0, .6);
  if (R() > chance) return false;
  const rivals = shuffle(bidders().filter(x => x.id !== buyer.id && x.lvl >= p.ovr - 4 && x.lvl <= p.ovr + 8 && canAfford(x, m.amt * 1.2))).slice(0, R() < .4 ? 2 : 1);
  if (!rivals.length) return false;
  const bids = [{ id: buyer.id, amt: m.amt, max: bidMax(m) }, ...rivals.map(x => { const amt = feeRound(m.amt * rf(1.04, 1.2)); return { id: x.id, amt, max: Math.max(amt, Math.min(tbOf(x), feeRound(amt * rf(1.03, 1.35)))) }; })];
  m.answer = "accepted: then other clubs came in";
  addMsg({ type: "war", pid: p.id, bids, keen: m.keen, rec: m.rec, deadline: m.deadline || (lastWindowWeek() || deadlineEve() ? true : undefined), title: `Bidding war for ${p.name}!` });
  news(`Word gets out that you've accepted ${money(m.amt)} for ${p.name}: ${rivals.map(x => clubLabel(x)).join(" and ")} come in with higher offers.`, true);
  return true;
}
const warTop = w => w.bids.filter(b => !b.out).sort((a, b) => b.amt - a.amt)[0];
function warRaise(w) {
  const top = warTop(w).amt;
  for (const b of w.bids) if (!b.out) { if (b.amt >= top && b === warTop(w)) continue; if (b.max > top) b.amt = Math.min(b.max, Math.max(top + 100, feeRound(top * rf(1.03, 1.12)))); else b.out = true; }
  // The leader may stretch once more if someone has passed him.
  const t = warTop(w); for (const b of w.bids) if (!b.out && b !== t && b.max > t.amt && R() < .5) b.amt = Math.min(b.max, Math.max(t.amt + 100, feeRound(t.amt * rf(1.02, 1.08))));
  w.final = true; w.age = 0;
  const p = G.players[w.pid], T = warTop(w);
  news(`Best and final offers for ${p.name}: ${w.bids.map(b => `${CL(b.id).name} ${b.out ? "drop out" : money(b.amt)}`).join(", ")}.`);
  return T;
}
function warSell(w, auto) {
  const p = G.players[w.pid], T = warTop(w); w.done = true;
  if (!p || p.club !== G.club) { w.answer = "lapsed"; return; }
  w.answer = `sold to ${CL(T.id).name} for ${money(T.amt)}`;
  completeSale(p, CL(T.id), T.amt, auto);
}
function warKeep(w, auto) {
  const p = G.players[w.pid]; w.done = true; w.answer = auto ? "not answered: turned down" : "you kept him";
  if (!p || p.club !== G.club) return;
  if (w.keen && !staysPut(p) && p.dealY !== G.year) { p.blocked = (p.blocked || 0) + 1; p.unsettled = 8 + p.blocked * 4; p.unsW = "you kept him when clubs were fighting over him"; news(`${p.name} had clubs fighting over him and you kept him: he's unsettled.`, true); }
  else news(auto ? `No answer to the clubs chasing ${p.name}: the bids are turned down and he stays.` : `You call off the sale: ${p.name} stays.`);
  if (!auto) G.meddle = (G.meddle || 0) + .5;
}

/* ---------- your suggestions ----------
   Point your head of recruitment at a player. He sizes him up the way he does his own targets and tells you what he
   thinks; while a window is open he goes after the ones he agrees with before his own list. Asking isn't overruling:
   he doesn't mind being asked, and he's pleased when a tip comes off. */
const sugg = () => (G.sugg ||= []);
/* Money held for your suggestions (1.2.23): once your head of recruitment has said he can do a deal you suggested (or you
   raised a budget to make it possible), its fee and wages are set aside, and his own shopping list can't spend them.
   Released when the deal is done or the suggestion is withdrawn. */
const suggHold = (except = -1) => { let t = 0, w = 0; for (const x of sugg()) { const p = G.players[x.id]; if (!x.hold || x.id === except || !p || p.club === G.club) continue; t += x.hold.t || 0; w += x.hold.w || 0; } return { t, w }; };
function setHold(p, loan) { const x = sugg().find(y => y.id === p.id); if (!x) return; const v = suggView(p, my(), loan); x.hold = v.ok ? { t: v.fee || 0, w: v.loan ? p.wage * (v.share || 0) : v.ask || 0 } : x.hold || null; }
const suggested = (p, loan) => sugg().find(x => x.id === p.id && (loan == null || !!x.loan === !!loan));
function suggView(p, c = my(), loan = false) {
  const s = staffOf("recruit");
  if (!s) return { ok: false, w: "There's no head of recruitment to ask." };
  if (p.club === c.id) return { ok: false, w: "He's ours." };
  if (loan) {
    if (!loanable(p)) return { ok: false, w: "Not a loan: his club doesn't lend him out." };
    if (loanFull(c)) return { ok: false, w: `We already have ${LOAN_MAX} players on loan, the most allowed: one has to go back first.` };
    if (!lendsTo(p, c)) return { ok: false, w: `${CL(p.club).name} won't lend him this far down: he's a ${TIER_NAME[naturalTier(p)]} player and they want him playing at that level.` };
    if (inTheirXI(p)) return { ok: false, w: "He's in their first team: they won't lend him." };
    if (windowOpen() && playerLoanTerms(p).no) return { ok: false, w: `${CL(p.club).name} won't lend him this window.` };
  } else {
    if (p.age > 34) return { ok: false, w: "Too old to sign: he'd be gone within a season." };
    if (!willJoin(p, c)) return { ok: false, w: "He wouldn't come here: he's too good for our level." };
  }
  const [o1, o2] = ovrEstimate(p), eo = (o1 + o2) / 2, [p1, p2] = potEstimate(p), ep = (p1 + p2) / 2, T = TIER_LVL[c.tier];
  const st = pickXI(c).filter(o => o.slot === p.pos).map(o => roleRating(o.p, p.pos)), weakest = st.length ? Math.min(...st) : 0;
  const depth = c.squad.map(P).filter(q => q.pos === p.pos && !q.acad && !q.list && !(q.inj > 4)).length;
  const starter = eo >= weakest + (s.phil === "proven" ? 1 : 0) && eo >= T - 10;
  const cover = depth <= coverNeed(c, p.pos) && eo >= T - 8;
  const prospect = p.age <= 21 && ep >= T + (s.phil === "potential" ? 3 : 7);
  if (!starter && !cover && !prospect) return { ok: false, w: st.length ? `He wouldn't improve us: I have him at about ${r20(eo)}, and our weakest starter there is ${r20(weakest)}.` : `He isn't good enough for this level.` };
  if (!regExempt(p) && regList(c).length >= REG_MAX) return { ok: false, w: "I'd take him, but the 25-man list is full: he couldn't play. Unregister someone in a window first." };
  const what = starter ? "He'd go straight into the side" : prospect ? "A real prospect" : "Good cover";
  if (loan) {
    // He pays what the lending club has in mind, less a little if he's a good negotiator; outside a window he can only guess.
    const room = c.budget.wages - wageBill(c) - suggHold(p.id).w;
    if (!windowOpen()) return p.wage * .5 > room ? { ok: false, money: true, need: { wages: p.wage * .5 - room }, w: `A loan would cost about ${pw(p.wage * .5)} and the wage budget only has ${pw(Math.max(0, room))} to spare.` } : { ok: false, wait: true, w: `${what} on loan. I'll ask about him when the window opens.` };
    const T = playerLoanTerms(p), share = Math.max(0, Math.round((T.min - (s.at.neg >= 65 ? .1 : 0)) * 10) / 10);
    if (!p.ng || p.ng.w !== windowId()) p.ng = { w: windowId(), n: normal(), m: normal() };
    T.min = clamp(Math.round(negGuess(T.min, p.ng.m, .25) * 10) / 10, 0, 1);  // what he reckons they want (his read)
    if (share > 0 && p.wage * share > room) return { ok: false, money: true, need: { wages: p.wage * share - room }, w: `They want us to pay ${Math.round(T.min * 100)}% of his wages (${pw(p.wage * T.min)}), and the wage budget only has ${pw(Math.max(0, room))} to spare.` };
    return { ok: true, loan: true, share, w: `${what} on loan. ${share < T.min ? `They want us to pay ${Math.round(T.min * 100)}% of his wages; I can talk them down to ${Math.round(share * 100)}%` : `They want us to pay ${Math.round(share * 100)}% of his wages`} (${pw(p.wage * share)}). I'll borrow him this week.` };
  }
  const N = negotiate(p, c);
  if (!N) return { ok: false, w: "He isn't interested in joining us." };
  const H = suggHold(p.id), fee = N.fee, ask = N.wage, left = c.budget.transfer - c.spentT - pendFees() - H.t, room = c.budget.wages - wageBill(c) - pendWages() - H.w;
  const deal = `${N.ask ? (fee < N.ask ? `They want ${money(N.ask)}; I think I can get him for about ${money(N.feeG)}` : `They want ${money(N.ask)} and I don't think they'll take less`) : "He's a free agent"}, on about ${pw(N.wageG)} (his agent's asking ${pw(N.agent)}; ${negWord()})`;
  const need = { transfer: Math.max(0, fee - left), wages: Math.max(0, ask - room) };
  if (fee > left) return { ok: false, money: true, need, w: `I'd take him, but even talked down to about ${money(fee)} his fee is more than the ${money(Math.max(0, left))} left in the transfer budget.` };
  if (ask > room) return { ok: false, money: true, need, w: `I'd take him, but even talked down to ${pw(ask)} his wages are more than the ${pw(Math.max(0, room))} the wage budget has to spare${pendWages() ? ` once the ${incoming().length} player${incoming().length > 1 ? "s" : ""} already agreed to join (${pw(pendWages())}) are counted` : ""}.` };
  return { ok: true, fee, ask, N, w: `${what}. ${deal}. ${windowOpen() || proSigning(p) ? "I'll go after him this week." : p.club >= 0 ? "I'll agree a deal now, and he'll join when the window opens." : "I'll sign him this week."}` };
}
/* His negotiation on a deal you suggested. The fee: he talks the asking price down, more the better a negotiator he is
   and the weaker the seller's hand (a listed player, one with a year or less left, one who's asked to leave); a little
   luck either way. The wage: the agent opens a quarter above the least the player would take, and he talks it down
   toward that floor. Settled once per window, so the figures don't jump about each time you look. */
// How well your head of recruitment reads the other side: a strong negotiator sees close to the truth, a poor one (or
// nobody) is guessing. n is a stable draw for the deal (it doesn't change each time you look); spread the size of the miss.
const negRead = () => { const s = staffOf(G.acadOnly ? "manager" : "recruit"); return s ? clamp((s.at.neg ?? s.at.mot) / 100, 0, 1) : .1; };
const negGuess = (v, n, spread) => v * (1 + clamp(n || 0, -2, 2) * spread * (1 - negRead()));
const negWord = () => { const r = negRead(), s = staffOf("recruit"); return !s ? (G.acadOnly ? "the manager's guess" : "a guess: you have no head of recruitment") : r >= .75 ? "a sharp read" : r >= .5 ? "a fair read, give or take" : "only a rough guess"; };
function negotiate(p, c = my()) {
  const s = staffOf("recruit"), neg = s ? s.at.neg : 30, min = playerAsk(p, c); if (min == null) return null;
  const w = windowId(); if (!p.ng || p.ng.w !== w) p.ng = { w, n: normal(), m: normal() };
  const lever = (neg - 50) / 250 + (p.list ? .08 : 0) + (p.club >= 0 && p.yrs <= 1 ? .1 : 0) + (p.req ? .08 : 0);
  const ask = askingFee(p), fee = Math.round(ask * clamp(1 - lever + p.ng.n * .03, .55, 1) / 1000) * 1000;
  // His wage: the agent opens a quarter above what he'd really take; your head of recruitment talks him down to that
  // (the same figure you'd get dealing yourself). Negotiating skill shows in the fee.
  const agent = Math.round(min * 1.25 / 100) * 100, wage = Math.round(min / 100) * 100;
  p.ng.m2 ??= normal();
  return { ask, fee, agent, wage, feeG: Math.round(negGuess(fee, p.ng.m, .12) / 1000) * 1000, wageG: Math.round(negGuess(wage, p.ng.m2, .1) / 100) * 100 };
}
function suggest(p, loan) {
  const s = staffOf("recruit"); if (!s) return;
  if (suggested(p, loan)) { G.sugg = sugg().filter(x => x.id !== p.id); return news(`You withdraw your suggestion of ${p.name}.`); }
  G.sugg = sugg().filter(x => x.id !== p.id);  // a player is suggested as a signing or a loan, not both
  sugg().push({ id: p.id, y: G.year, w: G.week, loan: !!loan }); setHold(p, loan);
  news(`You suggest ${loan ? "borrowing" : "signing"} ${p.name} to ${s.name}: "${suggView(p, my(), loan).w}"`);
}

/* What the budgets would need to rise by for your head of recruitment to do a deal he says he can't afford:
   transfer to the next 10,000, wages to the next 1,000 a year. */
function budgetFit(p, loan) {
  const v = suggView(p, my(), loan); if (!v.money || !v.need) return null;
  const t = Math.ceil((v.need.transfer || 0) / 1e4) * 1e4, w = Math.ceil((v.need.wages || 0) / 1e3) * 1e3;
  return t > 0 || w > 0 ? { transfer: t, wages: w } : null;
}
const budgetFitText = f => [f.transfer ? `the transfer budget by ${money(f.transfer)}` : "", f.wages ? `the wage budget by ${money(f.wages)} a year (${pw(f.wages)})` : ""].filter(Boolean).join(" and ");

/* A new contract for one of your players, offered by you at any time from his card. Whether he signs is everything he
   weighs up, not just the money: is he actually playing, does the formation and style suit him, is he near home, is
   the club big enough for him, the facilities, the project, and how loyal he is (a mercenary goes where the money is;
   a loyal player, more so a fan favourite, wants to stay). Grievances other than pay count against you. Each season he
   has a mood you can't see (so the same offer can go either way between seasons). Your head of recruitment reads him:
   the better a negotiator, the closer her advice. Three refusals a season and his agent ends talks until next season.
   He won't take a pay cut mid-contract (in his last year an overpaid player takes up to 10% less); older players want
   shorter deals. */
const loyBase = p => p.loy ??= Math.round(clamp(.5 + normal() * .22 - (prefsOf(p, P_FACTORS).pri.money - .14) * 1.5, 0, 1) * 100) / 100;
/* (1.2.86) A boy at the club whose academy brought him through is more loyal to it: a little for growing up there,
   more if he's a local lad, most if he's from close to home at an isolated club (the only club for miles). */
function acadLoy(p) {
  if (p.yAcad == null || p.club !== p.yAcad) return 0; const c = CL(p.club); if (!c) return 0;
  return p.near && isolated(c) ? .2 : p.nat === "ENG" && !c.abroad && homeOf(p) === c.region ? .15 : .05;
}
const loyaltyOf = p => Math.round(clamp(loyBase(p) + acadLoy(p), 0, 1) * 100) / 100;
const loyalWord = p => { const l = loyaltyOf(p); return l >= .75 ? "Highly loyal" : l >= .6 ? "Loyal" : l <= .25 ? "A mercenary" : l <= .4 ? "Follows the money" : null; };
// Everything but the money, worked out once: s0 is his appeal without wages; the money adds pri.money * moneyF(wage).
function stayScore(p) {
  const c = my(), a = playerAppeal(p, p.wage, c), games = ((G.leagues[c.lg].tab || {})[c.id] || {}).p || 0;
  const real = games >= 5 ? clamp(p.s.app / games / .8, 0, 1) : null;  // is he actually playing?
  const f = { ...a.f, time: real == null ? a.f.time : (a.f.time + real) / 2 };
  const L = loyaltyOf(p), love = Math.min(1, loveOf(p, c.id) / LEGEND), un = unhappiness(p, c), gr = un ? un.why.filter(w => w !== "wages") : [];
  const s0 = sum(Object.entries(a.pr.pri).filter(([k]) => k !== "money"), ([k, w]) => w * f[k]) + (L - .5) * .12 + love * .08 * (.5 + L) - (gr.length ? Math.min(.15, un.s * .03) : 0) + clubSit(c).m * .06;  // how the club is doing
  const og = outgrown(p, c);
  return { s0: s0 - og, og, thr: a.pr.thr, f, pr: a.pr, L, love, real, gr, dem: demandWage(p, c) };
}
/* (1.2.225) Outgrowing the club: a player well above his division's level wants to play higher, and a new deal at a
   small club gets harder to agree the further above it he is (loyalty softens it, but even a club man has ambitions).
   A club going up (just promoted, or in the top two) holds him better; none of it in the Premier Division. */
function outgrown(p, c) {
  if (c.tier === 1) return 0; const over = p.ovr - TIER_LVL[c.tier]; if (over <= 4) return 0;
  const H = G.history || [], pos = G.leagues[c.lg].tab ? table(c.lg).findIndex(r => r.id === c.id) + 1 : 0, rising = (H[0] && H[0].up) || (pos && pos <= 2);
  return clamp((over - 4) / 15, 0, .8) * (1 - loyaltyOf(p) * .25) * (rising ? .7 : 1);
}
// The least he'd sign for, given a reading of his mood (m): null if no money would keep him.
function stayMin(S, floor, m) {
  const ok = w => S.s0 + S.pr.pri.money * moneyF(w / S.dem) + m >= S.thr, top = S.dem * 3;
  if (ok(floor)) return floor; if (!ok(top)) return null;
  let lo = floor, hi = top; for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
  return Math.ceil(hi / 100) * 100;
}
function renewTerms(p, cm = 0) {
  const c = my(), k = "R" + G.year; if (!p.rn || p.rn.k !== k || p.rn.m == null) p.rn = { k, tries: 0, n: normal(), m: clamp(normal(), -2, 2) * .03, off: false };
  // (1.2.155) Academy only: the manager advises on contracts (his motivation stands in for a negotiator's read).
  const s = staffOf(G.acadOnly ? "manager" : "recruit"), maxY = p.age >= 32 ? 2 : p.age >= 30 ? 3 : 5, S0 = stayScore(p), S = cm ? { ...S0, s0: S0.s0 + clauseLift(p, cm) } : S0;
  // No pay cut mid-contract; and a new deal is paid by his loyalty: a mercenary wants up to a quarter over his going
  // rate, an average player about the going rate (95-105%), a loyal one takes as little as 75% (a little less again
  // if the fans love him, but never under 75%).
  const worthF = clamp(1.25 - S.L * .5 - S.love * .05 + (S.og || 0) * .8, .75, 1.5);  // (1.2.225) no loyalty discount from a player who's outgrown the club
  const floor = Math.ceil(Math.max(p.yrs <= 1 ? p.wage * .9 : p.wage, S.dem * worthF) / 100) * 100;
  let min = stayMin(S, floor, p.rn.m); const read = s ? clamp((s.at.neg ?? s.at.mot) / 100, 0, 1) : 0;
  // Her read of his mood: a good negotiator sees most of it, a poor one guesses.
  const guess = p.rn.m * read + clamp(p.rn.n, -2, 2) * .03 * (1 - read);
  let advice = s ? stayMin(S, floor, guess) : null;
  // He's asked for a rise (it's in your inbox): a new contract has to meet him at least halfway.
  const pend = G.inbox.find(m => m.key === "raise" && !m.done && m.data && m.data.pid === p.id);
  if (pend && min != null) { min = Math.max(min, pend.data.half); if (advice != null) advice = Math.max(advice, pend.data.half); }
  const notes = [], pri = S.pr.pri, top = S.pr.top, cares = k => top.includes(k) || pri[k] >= .2;
  if (S.real != null) notes.push(S.real >= .7 ? ["good", "he's playing every week"] : S.real < .35 ? ["bad", "he isn't playing enough"] : ["", "he's in and out of the side"]);
  { const st = clubSit(c); if (st.fight) notes.push(["bad", "he's worried about the relegation fight"]); else if (st.m >= .4) notes.push(["good", "he likes where the club is going"]); else if (st.m <= -.4) notes.push(["bad", "he isn't sure where the club is going"]); }
  if (S.f.form >= .75) notes.push(["good", "the system suits him"]); else if (S.f.form < .45) notes.push(["bad", "the formation and style don't suit him"]);
  { const sf = systemFit(p); if (sf.mates >= .4) notes.push(["good", "he clicks with the players around him"]); else if (sf.mates <= -.4) notes.push(["bad", "he doesn't click with the players around him"]); }
  if (cares("home")) notes.push(S.f.home >= 1 ? ["good", "he's at home here"] : ["bad", `he'd like to be closer to home${homeOf(p) ? ` (${homeOf(p)})` : ""}`]);
  if (S.og >= .12) notes.push(["bad", S.og >= .3 ? "he's far too good for this level and wants to play higher" : "he thinks he's outgrowing the club"]);
  else if (cares("prest") && S.f.prest < .45) notes.push(["bad", "he thinks he's outgrowing the club"]);
  if (cares("money")) notes.push(["", "it's mostly about the money for him"]);
  if (S.love >= FAV / LEGEND) notes.push(["good", `the fans ${S.love >= 1 ? "worship" : "love"} him`]);
  notes.push(S.L >= .75 ? ["good", "he's loyal to the club"] : S.L <= .25 ? ["bad", "he's a mercenary: he'll go wherever pays most"] : S.L <= .4 ? ["", "he isn't the loyal type"] : null);
  for (const g of S.gr) if (!["playing time", "having no place in the manager's system", "a style of play that doesn't suit him", "not clicking with the players around him"].includes(g)) notes.push(["bad", `he's unhappy about ${g}`]);
  return { no: min == null, min, advice, pend, guessNo: s && advice == null, s, maxY, tries: p.rn.tries, off: p.rn.off, notes: notes.filter(Boolean), S };
}
function offerRenewal(p, wage, yrs, cm = 0) {
  const T = renewTerms(p, cm); wage = Math.round(wage / 100) * 100;
  if (T.no) { if (++p.rn.tries >= 3) p.rn.off = true; return { ok: false, t: `${p.name} doesn't want to stay, whatever the money.` }; }
  if (T.off) return { ok: false, t: `${p.name}'s agent has ended talks until next season.` };
  if (clauseInsult(p, cm)) { p.unsettled = Math.max(p.unsettled || 0, 4); p.unsW = "your contract offer insulted him"; if (++p.rn.tries >= 3) { p.rn.off = true; return { ok: false, t: `${p.name} is offended by a ${money(Math.round(fullValue(p) * cm / 1e5) * 1e5)} release clause: his agent ends talks until next season.` }; }
    return { ok: false, t: `${p.name} is offended by a release clause that high and turns the offer down. ${3 - p.rn.tries} more ${3 - p.rn.tries === 1 ? "try" : "tries"} this season.` }; }
  if (wage >= T.min) {
    const was = p.wage; p.wage = wage; p.yrs = clamp(Math.round(yrs), 1, T.maxY); logPay(p, was, "new deal");
    p.dealY = G.year; p.unsettled = 0; p.payGrudge = 0; p.expiring = false; delete p.rn;
    if (cm) giveClause(p, my(), cm); else delete p.clause;  // a release clause, if one was agreed
    if (T.pend) { T.pend.done = true; T.pend.answer = `New contract agreed: ${pw(wage)}`; }
    news(`${p.name} signs a new ${p.yrs}-year contract: ${pw(wage)}${was !== wage ? ` (was ${pw(was)})` : ""}${cm ? `, with a ${money(p.clause.fee)} release clause for bigger clubs` : ""}.`, true);
    return { ok: true, t: `${p.name} signs: ${pw(wage)} for ${p.yrs} year${p.yrs > 1 ? "s" : ""}.` };
  }
  if (++p.rn.tries >= 3) { p.rn.off = true; return { ok: false, t: `${p.name}'s agent turns it down and ends talks until next season.` }; }
  return { ok: false, t: `${p.name}'s agent turns ${pw(wage)} down: he wants more. ${3 - p.rn.tries} more ${3 - p.rn.tries === 1 ? "try" : "tries"} this season.` };
}

/* Retraining: once in his career, one of your outfield players can learn a neighbouring position (AM to CM, CM to
   DM, DM to CB, and so on). His rating there starts from his attributes as they are (a passer may suit DM better than
   AM); he learns the role, closing about half the gap to his rating now; then how well he takes to it, an aptitude
   nobody can see for sure, moves the new position's key attributes up or down. His potential moves with his rating; a young player's aptitude counts again as he grows into
   the role. The manager estimates the outcome, the better his player development the closer. */
const RETRAIN = { CB: ["FB", "DM"], FB: ["CB", "W", "DM"], DM: ["CB", "CM", "FB"], CM: ["DM", "AM"], AM: ["CM", "W", "ST"], W: ["FB", "AM", "ST"], ST: ["W", "AM"], GK: [] };
/* Natural moves (1.2.66): the roles a type already half-plays. An inside forward is nearly a shadow striker or a poacher,
   a workhorse winger an overlapping full-back, a stopper an anchor. He takes to a natural move far more readily (most of
   the gap closes, little left to luck) and plays as that type there. Any position can be natural, not just a neighbour. */
const NATURAL = {
  STP: [["DM", "ANC"]], AER: [["ST", "TM"]], BPD: [["DM", "DLP"]], COV: [["FB", "DFB"]],
  OFB: [["W", "WW"]], DFB: [["CB", "COV"]], IFB: [["DM", "DLP"], ["CM", "PM"]],
  BW: [["CM", "DES"]], DLP: [["CM", "PM"]], ANC: [["CB", "STP"]],
  B2B: [["DM", "BW"], ["AM", "SHS"]], PM: [["AM", "CRE"], ["DM", "DLP"]], BC: [["W", "DW"], ["W", "TW"], ["AM", "DRB"]], DES: [["DM", "BW"]],
  CRE: [["CM", "PM"]], SHS: [["ST", "POA"]], DRB: [["W", "IF"], ["W", "TW"]],
  DW: [["FB", "OFB"], ["ST", "RIB"]], IF: [["AM", "SHS"], ["ST", "POA"]], WPM: [["AM", "CRE"], ["CM", "PM"], ["CM", "DLP"]], WW: [["FB", "OFB"], ["CM", "B2B"]], TW: [["AM", "DRB"], ["AM", "CRE"]],
  POA: [["AM", "SHS"]], RIB: [["W", "DW"]], DLF: [["AM", "CRE"]],
};
// Natural only if his attributes already carry him there: his rating in the new position, as he is, within two points
// of his rating now (a striker's tackling and marking won't make him a centre-back, whatever his type).
const natFits = (p, to) => r20(rawRole({ ...p, pos: to }, to)) >= r20(p.ovr) - 2;
/* Where a type has more than one natural fit at the same position, he takes the one his attributes suit best */
// judged against players of his own position, the way his own type is: what he is good at for a winger, say, not in absolute terms
const natSuit = (p, to, code) => { const t = (ARCHETYPES[to] || []).find(a => a[3] === code), W = POS_W[p.pos] || {}; return t ? t[1].reduce((s, k) => s + (p.at[k] || 0) - (W[k] ? 3 : -11), 0) / t[1].length : 0; };
const naturalTo = (p, to) => { const a = archetypeOf(p); if (!a || !natFits(p, to)) return null; const ns = (NATURAL[a[3]] || []).filter(x => x[0] === to); return ns.length ? ns.reduce((b, x) => natSuit(p, to, x[1]) > natSuit(p, to, b[1]) ? x : b) : null; };
// Where he can retrain: the neighbouring positions, and his type's natural moves.
const retrainTargets = p => { const a = archetypeOf(p), nat = a ? (NATURAL[a[3]] || []).map(x => x[0]).filter(t => natFits(p, t)) : []; return [...new Set([...nat, ...(RETRAIN[p.pos] || []), ...(p.rtOpen || [])])].filter(t => t !== p.pos && t !== "GK"); };
/* (1.2.386) Played out of position in the same spot long enough (OOP_MIN minutes, about 30 full games, league and cups,
   starting or off the bench), he's learned something of the role: retraining there opens up (wherever it is), comes a
   step easier, and you get an inbox note. */
const OOP_MIN = 2700;
function oopMins(p, slot, m) {
  const o = (p.oop ||= {}), was0 = o[slot] || 0; o[slot] = was0 + m; if (was0 >= OOP_MIN || o[slot] < OOP_MIN || (p.rtOpen || []).includes(slot)) return;
  const was = retrainTargets(p).includes(slot); (p.rtOpen ||= []).push(slot);
  if (!retrainOK(p)) return; const role = POS_NAME[slot].toLowerCase(), an = /^[aeiou]/.test(role) ? "an" : "a";
  addMsg({ type: "info", pid: p.id, title: `${p.name} could retrain as ${an} ${role}`, body: `He's played ${o[slot].toLocaleString("en-GB")} minutes as ${an} ${role} (about ${Math.round(o[slot] / 90)} games), out of position. ${was ? "Retraining him there will come a step easier now he knows the role." : "He's learned enough of the role that retraining him there is now open."} You'll find it on his card (Ratings tab, "Retrain to a new position").` });
}
const mineRestyle = p => !!p.restyled && !p.restyled.ai;  /* (1.2.552) a type another club set never blocks a retrain at yours */
const retrainOK = p => p.club === G.club && p.pos !== "GK" && !p.retrained && !mineRestyle(p) && !p.rt && !(p.loan && p.loan.to === G.club);  // one or the other: a new position or a new type (1.2.65)
const aptOf = (p, to) => ((p.apt ||= {})[to] ??= Math.round(clamp(normal(), -2.5, 2.5) * 4 * 10) / 10);
// What retraining would do: his new rating and potential (raw), from his attributes and his aptitude.
function retrainOutcome(p, to, apt = aptOf(p, to)) {
  // He learns the role: about half the gap between his attributes there and his rating now closes, then his aptitude.
  // A natural move for his type: three-quarters of it closes, and his aptitude counts for half as much (and helps a little).
  const nat = naturalTo(p, to), raw = rawRole({ ...p, pos: to }, to), now = p.ovr + (raw - p.ovr) * (nat ? .75 : .5) + (nat ? apt * .5 + 1 : apt), ovr = clamp(Math.max(Math.round(now), Math.ceil(raw), Math.ceil(rawRole(p, to))), 1, 100), d = ovr - p.ovr;  // (1.2.440) never below what he already plays there (his depth chart rating)
  const pot = Math.max(ovr, Math.round(p.pot + d + (p.age <= 21 ? apt * .5 : 0)));
  return { ovr, pot };
}
// The manager's estimate: his read of the aptitude is better the better his player development (dev 0-100).
function retrainView(p, to) {
  const m = mgr(), dev = m && m.at ? m.at.dev : 20, acc = clamp(dev / 100, .1, .95);
  const guess = aptOf(p, to) * acc + clamp(((p.rtn ||= {})[to] ??= normal()), -2, 2) * 3 * (1 - acc);
  const E = retrainOutcome(p, to, guess), spread = (1 - acc) * 4;
  const d = to20(E.ovr) - to20(p.ovr), dp = to20(E.pot) - to20(p.pot), score = d + dp * (p.age <= 25 ? .7 : .2);
  const verdict = score >= .6 ? "good" : score <= -.6 ? "bad" : "neutral";
  const now20 = r20(Math.max(rawRole({ ...p, pos: to }, to), rawRole(p, to))), r = v => { const a = Math.max(1, now20, Math.round(to20(v - spread))); return [a, Math.max(a, Math.min(20, Math.round(to20(v + spread))))]; };  // (1.2.440) never below what he plays there now
  // Potential is shown as your scouts' range for him, moved by the change he expects.
  const [pa, pb] = potEstimate(p), dP = E.pot - p.pot, pot = [Math.max(1, Math.round(to20(pa + dP - spread))), Math.min(20, Math.round(to20(pb + dP + spread)))];
  return { verdict, ovr: r(E.ovr), pot, sure: acc >= .7 ? "confident" : acc >= .45 ? "fairly sure" : "guessing" };
}
// Retraining his type, once, within his position; loanees can't. (1.2.289) Academy players can: the head of youth runs it.
const restyleOK = p => p.club === G.club && !mineRestyle(p) && !p.retrained && !p.rt && !(p.loan && p.loan.to === G.club) && (ARCHETYPES[p.pos] || []).length > 1;
/* Retraining his type (1.2.72): his attributes and rating don't change, only how he's asked to play. Open to the types
   his attributes are already close to: on average within TYPE_REACH of the type they suit best (about a point out of
   20), and none of the new type's key attributes more than KEY_REACH short (about two points). A workhorse winger who
   can't dribble doesn't become a tricky winger. */
const TYPE_REACH = 5, KEY_REACH = 10;
/* (1.2.102) Any type in his position is open; how well it suits him is shown: a natural fit (his attributes already close
   to it: on average within TYPE_REACH of his best, no key attribute more than KEY_REACH short), a stretch, or a big
   stretch (his attributes don't suit it). */
function typeFit(p, code) {
  const list = ARCHETYPES[p.pos] || [], to = list.find(a => a[3] === code); if (!to) return null;
  const W = POS_W[p.pos] || {}, best = Math.max(...list.map(a => typeScore(p, a[3]))), gap = best - typeScore(p, code), short = Math.max(...to[1].map(k => best - ((p.at[k] ?? 0) - (W[k] ? 3 : -11))));
  return gap <= TYPE_REACH && short <= KEY_REACH ? { k: "fit", w: "a natural fit", cls: "good" } : gap <= TYPE_REACH * 2.5 && short <= KEY_REACH * 2 ? { k: "stretch", w: "a stretch", cls: "warn" } : { k: "big", w: "a big stretch: his attributes don't suit it", cls: "bad" };
}
function restyleOutcome(p, code) {
  const list = ARCHETYPES[p.pos] || [], to = list.find(a => a[3] === code), cur = archetypeOf(p); if (!to || !cur || cur[3] === code) return null;
  return { at: p.at, ovr: clamp(rh(rawRole({ ...p, style: code }, p.pos)), 1, 100), name: to[0], d: to[2], fit: typeFit(p, code) };
}
// Reshape his attributes into a type (used when a natural position move settles him into his new type).
function reshapeTo(p, code) {
  const list = ARCHETYPES[p.pos] || [], to = list.find(a => a[3] === code), cur = archetypeOf(p); if (!to || !cur || cur[3] === code) return null;
  const at = { ...p.at }, up = to[1].filter(k => !cur[1].includes(k)), down = cur[1].filter(k => !to[1].includes(k)), q = { ...p, at };
  for (let step = 0; step < 40 && archetypeOf(q)[3] !== code; step++) { for (const k of up) at[k] = Math.min(100, at[k] + 1); const per = up.length / Math.max(1, down.length); for (const k of down) at[k] = Math.max(1, at[k] - per); }
  if (archetypeOf(q)[3] !== code) return null; for (const k in at) at[k] = Math.round(at[k]);
  return { at, ovr: clamp(rh(rawRole(q, p.pos)), 1, 100), name: to[0], d: to[2] };
}
function restyleNow(p, code) { const O = restyleOutcome(p, code); if (!O) return; const from = archetypeOf(p)[0];
  const was = p.ovr; p.style = code; p.restyled = { from, y: G.year }; setOvr(p); p.pot = Math.max(p.ovr, p.pot + (p.ovr - was));  // (1.2.104) his rating follows his new type
  if (isMine(CL(p.club))) news(`${p.name} retrains as ${/^[AEIOU]/.test(O.name) ? "an" : "a"} ${O.name.toLowerCase()} (was ${/^[AEIOU]/.test(from) ? "an" : "a"} ${from.toLowerCase()}).`, true);
}
/* ---------- retraining takes time, and can fail (1.2.104) ----------
   Every player has a hidden adaptability: how readily he takes to something new (younger and more professional players
   adapt better). A retrain, of his type or his position, takes weeks: about 6 for a natural fit, 10 for a stretch, 16 for
   a big stretch; an adaptable player up to a third faster (a stubborn one slower), a good manager and training ground up to
   a quarter faster. Nothing changes while it goes on: he plays as he was. At the end it works (he takes the new type or
   position), partly works (he does, but plays it about a point below his best for a season while he settles), or fails
   (he stays as he was). Either way it's his one retrain. How well his attributes fit sets how good he'll be if it works;
   his adaptability, whether it works. Moving club cancels one in progress (it isn't used). */
const adaptOf = p => { p.adp ??= Math.round(clamp(.5 + normal() * .2, 0, 1) * 100) / 100; return clamp(p.adp + (p.age <= 21 ? .1 : p.age >= 30 ? -.1 : 0) + ((p.gs ?? 50) - 50) / 500, 0, 1); };
const RT_WEEKS = { fit: 6, stretch: 10, big: 16 }, RT_BASE = { fit: .85, stretch: .6, big: .35 }, RT_SLOPE = { fit: .42, stretch: .67, big: .67 };
// How far the move is: a type change by how his attributes suit it; a position change natural (his type's natural move), or by how his rating there compares.
function rtFit(p, kind, to) {
  if (kind === "type") return (typeFit(p, to) || { k: "stretch" }).k;
  if (naturalTo(p, to)) return "fit"; const there = r20(rawRole({ ...p, pos: to, style: null }, to)), now = r20(p.ovr);
  const k = there >= now - 1 ? "fit" : there >= now - 3 ? "stretch" : "big";
  return (p.rtOpen || []).includes(to) ? (k === "big" ? "stretch" : "fit") : k;  // (1.2.386) he's played there: a step easier
}
// Who runs your player's retrain: the manager, or for an academy player the head of youth.
const rtCoach = p => (p && p.acad && staffOf("youth")) || mgr();
const staffRT = (c, p) => isMine(c) ? clamp(((rtCoach(p) && rtCoach(p).at ? rtCoach(p).at.dev : 30) / 100) * .7 + (c.fac.train.lvl / 10) * .3, 0, 1) : clamp(((c.coach && c.coach.dev) || 40) / 100 * .7 + ((c.train || 3) / 10) * .3, 0, 1);
const rtWeeks = (p, f, c) => Math.max(3, Math.round(RT_WEEKS[f] * (1 + (.5 - adaptOf(p)) * (2 / 3)) * (1 - .25 * staffRT(c, p))));
const rtChance = (p, f) => clamp(RT_BASE[f] + RT_SLOPE[f] * (adaptOf(p) - .5), .05, .97);
// Your manager's read of how adaptable he is: the better his player development, the closer to the truth.
function adaptRead(p) { const m = rtCoach(p), acc = clamp(((m && m.at ? m.at.dev : 20) / 100), .1, .95), g = adaptOf(p) * acc + clamp(((p.rtn ||= {}).adp ??= normal()), -2, 2) * .15 * (1 - acc) + .5 * (1 - acc);
  return g >= .65 ? ["adapts easily", "good"] : g >= .45 ? ["adapts reasonably well", ""] : g >= .3 ? ["is slow to adapt", "warn"] : ["is set in his ways", "bad"]; }
function startRetrain(p, kind, to, c = CL(p.club)) {
  const f = rtFit(p, kind, to), w = rtWeeks(p, f, c); p.rt = { kind, to, f, weeks: w, left: w, y: G.year };
  (G.rtList ||= []).includes(p.id) || G.rtList.push(p.id); return p.rt;
}
// The coaches' word on how it's going, from his adaptability (and a little noise).
const rtNote = p => { const a = adaptOf(p) + ((p.rtn ||= {}).rtw ??= normal() * .1); return a >= .6 ? ["taking to it well", "good"] : a >= .4 ? ["getting there", ""] : ["struggling with it", "warn"]; };
function finishRetrain(p) {
  const R0 = p.rt; delete p.rt; if (p.loan) return;  /* (1.2.492) never finished while he's on loan: the loan called it off */
  const c = CL(p.club); if (!c) return; const mine = isMine(c), was = p.ovr;
  const ch = rtChance(p, R0.f), r = R(), res = r < ch ? "ok" : r < ch + (1 - ch) * .35 ? "partial" : "fail";
  const label = R0.kind === "type" ? ((ARCHETYPES[p.pos] || []).find(a => a[3] === R0.to) || ["a new type"])[0].toLowerCase() : POS_NAME[R0.to].toLowerCase();
  if (res === "fail") { if (R0.kind === "type") p.restyled = { from: archetypeOf(p)[0], y: G.year, failed: true, ai: !mine || undefined }; else p.retrained = { from: p.pos, y: G.year, failed: true };
    if (prefsOf(p, P_FACTORS).pri.form > .2) { p.unsettled = Math.max(p.unsettled || 0, 4); p.unsW = `his ${R0.kind === "type" ? "change of type" : "retraining"} failed`; }
    if (mine) { news(`${p.name}'s retraining as ${/^[aeiou]/.test(label) ? "an" : "a"} ${label} hasn't worked: he stays as he was.`, true); addMsg({ type: "info", pid: p.id, title: `${p.name}'s retraining didn't work`, body: `After ${R0.weeks} weeks he hasn't taken to playing as ${/^[aeiou]/.test(label) ? "an" : "a"} ${label}, and stays as he was. That was his one retrain. He had about a ${Math.round(ch * 100)}% chance.` }); }
    return; }
  if (R0.kind === "type") restyleNow(p, R0.to); else retrainNow(p, R0.to);
  if (!mine && R0.kind === "type" && p.restyled) p.restyled.ai = true;
  if (res === "partial") { p.rtPen = { v: 5, end: absWeek() + 52 }; setOvr(p); }
  if (mine) addMsg({ type: "info", pid: p.id, title: res === "ok" ? `${p.name} has retrained as ${/^[aeiou]/.test(label) ? "an" : "a"} ${label}` : `${p.name} is settling in as ${/^[aeiou]/.test(label) ? "an" : "a"} ${label}`,
    body: res === "ok" ? `It worked: after ${R0.weeks} weeks he's rated ${r20(p.ovr)} (was ${r20(was)}).` : `He's made the change, but he's still settling: about a point below his best for the next season (rated ${r20(p.ovr)} now, was ${r20(was)}).` });
}
function rtWeek() {
  const L = G.rtList || []; if (!L.length) return;
  G.rtList = L.filter(id => { const p = G.players[id]; if (!p || !p.rt) return false; if (--p.rt.left <= 0) { finishRetrain(p); return false; } return true; });
  // A partial retrain's settling-in fades over the season.
  if (absWeek() % 4 === 0) for (const p of Object.values(G.players)) if (p && p.rtPen) { if (absWeek() >= p.rtPen.end) delete p.rtPen; setOvr(p); }
}
// The type he'd be in the new position: his attributes as retraining leaves them (on an average aptitude).
function retrainType(p, to) { const nat = naturalTo(p, to); if (nat) return (ARCHETYPES[to] || []).find(a => a[3] === nat[1]) || null;
  const O = retrainOutcome(p, to, 0), q = { ...p, pos: to, at: { ...p.at } }, lift = O.ovr - rawRole(q, to); for (const k of Object.keys(POS_W[to])) q.at[k] = clamp(rh(q.at[k] + lift), 1, 100); return archetypeOf(q); }
function retrainNow(p, to) {
  const from = p.pos, was = p.ovr, wasPot = p.pot, apt = aptOf(p, to), O = retrainOutcome(p, to, apt), nat = naturalTo(p, to);
  p.pos = to; delete p.style; const lift = O.ovr - rawRole(p, to); for (const k of Object.keys(POS_W[to])) p.at[k] = clamp(rh(p.at[k] + lift), 1, 100);  // the new role's skills, learned well or badly
  // A natural move: he plays as that type there (his attributes settle into its shape, his rating held where it landed).
  if (nat) { const keep = rawRole(p, to); for (let i = 0; i < 6 && archetypeOf(p) && archetypeOf(p)[3] !== nat[1]; i++) { const S = reshapeTo(p, nat[1]); if (!S) break; p.at = S.at; const d = keep - rawRole(p, to);
    // hold his rating where it landed, on the attributes his new type doesn't rest on (so the shape holds)
    const sig = new Set(((ARCHETYPES[to] || []).find(a => a[3] === nat[1]) || [0, []])[1]), ks = Object.keys(POS_W[to]).filter(k => !sig.has(k)), wsum = sum(ks, k => POS_W[to][k]) || 1;
    for (const k of ks) p.at[k] = clamp(rh(p.at[k] + d / wsum), 1, 100); } }
  if (nat) p.style = nat[1];
  setOvr(p); p.pot = Math.max(p.ovr, O.pot + (p.ovr - O.ovr)); delete p.dvb; p.retrained = { from, y: G.year };
  // Your depth charts re-slot him by his new ratings (he'd otherwise keep the place he had in his old position).
  for (const role in G.depth || {}) G.depth[role] = G.depth[role].filter(id => id !== p.id);
  news(`${p.name} retrains from ${POS_NAME[from].toLowerCase()} to ${POS_NAME[to].toLowerCase()}: now rated ${r20(p.ovr)} (was ${r20(was)}).`, true);
  return { was, wasPot };
}

/* Your own pre-contracts and loans aren't held to the wage budget, but the screens say whether he fits and offer to
   raise it just enough (to the next 1,000 a year). Room counts deals already agreed. */
const wageRoom = () => my().budget.wages - wageBill(my()) - pendWages();
const wageShort = annual => Math.max(0, Math.ceil((annual - wageRoom()) / 1e3) * 1e3);
function wageFitLine(p, annual, re) { const s = wageShort(annual);
  return s ? `<div style="margin:6px 0"><p class="small warn" style="margin-bottom:4px">At ${pw(annual)} he'd take the wage budget over by ${pw(s)}: raising it by ${money(s)} a year covers him.</p><button class="btn sm" data-act="fitwage" data-id="${p.id}" data-amt="${s}" data-re="${re}">Raise the wage budget to fit him</button></div>`
    : `<p class="small muted" style="margin:4px 0">Fits the wage budget: ${pw(Math.max(0, wageRoom()))} to spare${pendWages() ? " after the deals already agreed" : ""}.</p>`; }
function raiseWages(amt, p) { my().budget.wages += amt; news(`You raise the wage budget by ${money(amt)} a year to make room for ${p.name}.`); }
async function offerWageRaise(p, annual, s = wageShort(annual)) { if (!s) return;
  if (await ask(`${p.name}'s ${pw(annual)} takes the wage budget over by ${pw(s)}. Raise it by ${money(s)} a year to fit him? The deal goes ahead either way.`, "Raise the budget")) raiseWages(s, p); }

/* ---------- you, overruling your staff ---------- */
/* Agreed out of the window: a player at another club can agree to join you; the deal goes through, and the fee is paid,
   when the next window opens. Until then his club won't sell him to anyone else. If he leaves the game (or the club is
   gone) the deal falls through; if his contract runs out in the meantime he comes on a free. */
// Which window an agreed deal completes in: January (this season's books and budget) or the summer (next season's).
const toMeWhen = p => p.toMe.when || (p.toMe.y === G.year && G.phase === "season" && p.toMe.w < JAN[0] ? "jan" : "summer");
/* Pre-contracts: once the January window has closed, a player at another club in the last months of his contract can
   agree to join you on a free in the summer. No fee and no say for his club; he only has to want to come. */
const preContractOK = p => p.club >= 0 && p.club !== G.club && (!CL(p.club).gone || CL(p.club).abroad) && p.yrs <= 1 && !p.acad && !p.loan && !p.toMe && G.phase === "season" && G.week > JAN[JAN.length - 1];
// A player who means to re-sign with his club wants a big offer to change his mind: about 60% more than he'd otherwise ask.
const preAsk = p => { const w = playerAsk(p) || demandWage(p, my()); return Math.round(w * (renewsAI(p) ? 1.6 : 1) / 100) * 100; };
function agreePre(p, wage, rec) { agreeIncoming(p, 0, wage, rec, true); p.toMe.pre = true; p.toMe.when = "summer"; G.news[0].t = `Pre-contract agreed: ${p.name} will join from ${fromName(p)} on a free when his contract ends in the summer, on ${pw(wage)}.`;
  if (rec) agreedMsg(p, rec, true); }
// An inbox notice for deals your head of recruitment agrees: who, what it costs, and when he arrives.
function agreedMsg(p, rec, pre) { const A = p.toMe;
  addMsg({ type: "info", title: `${rec.name} ${pre ? "signs a pre-contract with" : "agrees a deal for"} ${p.name}`,
    body: `${POS_NAME[p.pos]}, ${p.age}, rated ${est20(ovrEstimate(p))}, potential ${est20(potEstimate(p))}, from ${fromName(p)}. Signed this week. ${pre ? "No fee" : A.fee ? `${money(A.fee)}, paid when he arrives` : "No fee"}. ${pw(A.wage)}. ${pre ? "He joins on a free when his contract ends this summer (his wages start then, in next season's accounts)" : `He joins ${A.when === "jan" ? "when the January window opens (this season's accounts)" : "when the summer window opens (next season's accounts)"}`}. You can pull out from his player card.` }); }
/* ---------- competing for a player (1.2.60) ----------
   Bid for a player other clubs want too (a good one, coming off a big season, young with potential) and one or two AI
   clubs may bid at the same time. The selling club looks at every bid close to the best fee; the player then picks the
   club he prefers on his own priorities (playing time, wages, standing, the project, home), so the best fee doesn't
   always win. You have a week to raise your fee or your wage offer, or pull out. */
function raceRivals(p, fee, wage) {
  const c = my(), from = p.club >= 0 ? CL(p.club) : null, d = from ? listDemand(p, from) : listDemand(p, c);
  if (R() > .12 + d * .55) return [];
  const ask = from ? askingFee(p) : 0, cands = bidders().filter(x => x !== from && !x.gone && x.lvl >= p.ovr - 4 && x.lvl <= p.ovr + 9 && (!from || canAfford(x, ask)) && acceptsMove(p, x));
  const out = []; for (let i = 0; i < 6 && out.length < (d > .6 && R() < .5 ? 2 : 1); i++) { const x = wpick(cands, y => bidWeight(y, p, from || c)); if (!x || out.some(o => o.club === x.id)) continue;
    out.push({ club: x.id, fee: from ? feeRound(Math.max(ask, fee * rf(.92, 1.15))) : 0, wage: Math.min(wageCap(x), Math.round(aiWage(p, x) * rf(1, 1.2) / 100) * 100) }); }
  return out;
}
function startRace(p, fee, wage) {
  const rivals = raceRivals(p, fee, wage); if (!rivals.length) return false;
  addMsg({ type: "race", pid: p.id, fee, wage, rivals, title: `${p.name}: ${rivals.length === 1 ? `${clubLabel(CL(rivals[0].club))} are` : `${rivals.length} clubs are`} in for him too` });
  news(`Your bid for ${p.name} has competition: ${rivals.map(r => CL(r.club).name).join(" and ")} ${rivals.length > 1 ? "have" : "has"} bid too.`, true); return true;
}
// The decision: bids within 10% of the best fee stay in; the player chooses among them.
function settleRace(m, now) {
  const p = G.players[m.pid]; m.done = true; if (!p || p.club === G.club) { m.answer = "lapsed"; return; }
  const from = p.club >= 0 ? CL(p.club) : null, best = Math.max(m.fee, ...m.rivals.map(r => r.fee));
  const mine = playerAppeal(p, m.wage), opts = [{ me: true, fee: m.fee, score: mine.score - mine.pr.thr + normal() * .03 }].concat(m.rivals.map(r => ({ r, fee: r.fee, score: aiAppeal(p, CL(r.club), r.wage) + normal() * .03 })));
  const live = opts.filter(o => !from || o.fee >= best * .9), win = live.sort((a, b) => b.score - a.score)[0];
  if (win && win.me && win.score > -.02) { m.answer = "you won him"; if (!windowOpen() && from && !proSigning(p)) agreeIncoming(p, m.fee, m.wage); else ownerBuy(p, m.fee, m.wage); news(`${p.name} chooses ${my().name}${m.rivals.length ? ` over ${m.rivals.map(r => CL(r.club).name).join(" and ")}` : ""}.`, true); return; }
  const w = win && !win.me ? win : live.filter(o => !o.me).sort((a, b) => b.score - a.score)[0];
  if (!w) { m.answer = "he stayed put"; news(`${p.name} turns everyone down and stays where he is.`); return; }
  const x = CL(w.r.club); m.answer = `he chose ${x.name}`; aiTransfer(p, x, w.r.fee); p.wage = w.r.wage; p.yrs = aiYears(p, x);
  news(`${p.name} chooses ${x.name} over you${w.r.fee > m.fee ? ` (they bid ${money(w.r.fee)})` : w.r.wage > m.wage ? ` (they offered ${pw(w.r.wage)})` : ""}.`, true);
}
function agreeIncoming(p, fee, wage, rec, quiet) { p.toMe = { fee, wage, y: G.year, w: G.week, rec: !!rec, by: rec ? "recruit" : "you", when: G.phase === "season" && G.week < JAN[0] ? "jan" : "summer" }; news(`${rec ? `${rec.name} agrees a deal` : "Agreed"}: ${p.name} will join from ${fromName(p)} when the ${p.toMe.when === "jan" ? "January window opens (this season's accounts)" : "summer window opens (next season's accounts)"}${fee ? `, for ${money(fee)}` : ""}, on ${pw(wage)}.`, true);  if (rec && !quiet) agreedMsg(p, rec, false); }
// What deals agreed by your head of recruitment have already promised from the budgets (all agreed players' wages count).
const pendFees = () => sum(incoming().filter(p => p.toMe.rec && toMeWhen(p) === "jan"), p => p.toMe.fee);  // summer deals come out of next season's budget
const pendWages = () => sum(incoming(), p => p.toMe.wage);
/* Out of the window your head of recruitment only acts on your suggestions: he agrees the deal (a free agent he signs
   straight away) and the player joins when the window opens. His own targets wait for the window. */
function headOffWindow(c) {
  const s = staffOf("recruit"); if (!s || G.club == null) return;
  for (const x of sugg().slice()) { if (x.loan) continue; const p = G.players[x.id];
    if (!p || p.club === c.id) { G.sugg = sugg().filter(y => y !== x); continue; }
    if (p.toMe) continue; const v = suggView(p, c, false); if (!v.ok) continue;
    if (p.club === -1) { signPlayer(p, 0, v.ask, false, "suggestion"); G.sugg = sugg().filter(y => y !== x); news(`${p.name} was your suggestion: ${s.name} thanks you for the tip.`); trust("recruit", 2, null, "Your tips"); continue; }
    // A player at another club: she asks you first. Agree the deal now (he joins when the window opens), or wait.
    if (x.wait || G.inbox.some(m => m.key === "recAsk" && !m.done && m.data.pid === p.id)) continue;
    const pre = preContractOK(p), preW = pre ? preAsk(p) : 0, next = G.week < JAN[0] ? "the January window" : "the summer";
    addChoice("recAsk", `${s.name}: shall I agree a deal for ${p.name}?`,
      `The window is shut, so he can't join until ${next}. I can agree it now: ${v.fee ? `${money(v.fee)} to ${fromName(p)}` : "no fee"}, on ${pw(v.ask)} for ${p.age >= 31 ? "1–2" : "2–4"} years, and he joins then (the fee is paid then). ${pre ? `Or I offer him a pre-contract now instead: no fee, as his contract runs out in the summer, and he'd join then, though he'd want about ${pw(preW)}${renewsAI(p) ? ", as he means to re-sign with them and it'd take a big offer" : ""}.` : `Or we wait and I'll go after him when the window opens; his club and his demands may have changed by then.`}`,
      ["Agree the transfer now", pre ? `Pre-contract instead (free, ~${pw(preW)})` : "Wait for the window", "Forget him"], { pid: p.id, fee: v.fee, wage: v.ask, pre, preW }, 1); }
}
function completeIncoming() {
  for (const p of Object.values(G.players)) { if (!p.toMe) continue; const A = p.toMe; delete p.toMe;
    if (p.club === G.club) continue;
    const seller = p.club >= 0 ? CL(p.club) : null;
    if (seller && seller.gone && !seller.abroad) { news(`${p.name}'s move falls through: ${seller.name} no longer exist.`, true); continue; }
    if (embargoed(my()) && A.fee > 0 && p.club !== -1) { news(`${p.name}'s move falls through: the club is under a transfer embargo.`, true); continue; }
    if (A.rec) { G.sugg = sugg().filter(x => x.id !== p.id); signPlayer(p, p.club === -1 ? 0 : A.fee, A.wage, false, "recruit"); } else ownerBuy(p, p.club === -1 ? 0 : A.fee, A.wage);
    if (A.pre && p.club === G.club) p.yrs = 4; } }  // a pre-contract is a four-year deal
const incoming = () => Object.values(G.players).filter(p => p.toMe);
function ownerBuy(p, fee, wage) {
  G.meddle = (G.meddle || 0) + 1;
  const c = my(), onList = shortlist(c, { pos: p.pos, kind: "depth", weakest: 0 }, 8).some(x => x.p === p);
  signPlayer(p, fee, wage, true); G.sugg = sugg().filter(x => x.id !== p.id);
  if (staffOf("recruit")) meddled("recruit", onList ? -3 : -10, onList ? `would rather have done the deal ${pr(staffOf("recruit"), "himself")}.` : `wasn't consulted about ${p.name} and isn't happy.`, "Signings made without consulting");
  const xi = pickXI(c); if (xi.some(o => o.p === p)) trust("manager", 3, null, "Your signings who make the team"); else meddled("manager", -3, null, "Signings the manager didn't want");
}
/* You put a player on the transfer list (or take him off). Offers then come in through the inbox. */
/* A star for the division: rating at the top of the division's range (shown about: Regional League and National
   North/South 4+, National Division 5+, Third 7+, Second 8+, First 11+, Premier 16+), or a teenager with that kind of potential. */
// (Held as underlying ratings so a change to the shown 1-20 scale doesn't move them.)
const STAR_RAW = [0, 86.9, 74, 67.8, 65.6, 57.1, 44.6, 44.6], STAR_POT = [0, 101, 80.6, 74, 72, 67.8, 62.1, 62.1];
const starAtLevel = (p, c = my()) => p.ovr >= STAR_RAW[c.tier] || (p.age <= 21 && p.pot >= STAR_POT[c.tier]);
// Would being kept off the market rankle? He's well above the division, or paid well below his worth.
const nfsGrudge = (p, c) => p.age <= 31 && (p.ovr - TIER_LVL[c.tier] >= 6 || p.wage < marketWage(p.ovr, c.tier) * .8);
/* Not for sale: you tell the world he isn't available. Nobody bids for him, open bids are turned down, and your staff
   never list him. A player who wanted the move he's now been denied may be unsettled. */
function setNotForSale(p, on) {
  if (on && p.req) return news(`${p.name} has asked to leave: you can't make him not for sale.`);
  if (on && promisedSale(p)) return news(`You promised ${p.name} you'd sell him this summer: he can't be made not for sale.`);
  p.nfs = on; if (!on) return news(`${p.name} is available again: clubs can bid for him.`);
  p.list = false;
  for (const m of G.inbox.filter(m => m.type === "bid" && !m.done && m.pid === p.id)) { m.done = true; m.answer = "rejected: not for sale"; }
  news(`You declare ${p.name} not for sale. Clubs are told only a huge offer will do.`);
  // A player who has outgrown the club, or is paid well under his worth, doesn't like being told he can't leave.
  if (nfsGrudge(p, my())) { p.unsettled = Math.max(p.unsettled || 0, 4); p.unsW = "you made him not for sale"; news(`${p.name} isn't happy about being made not for sale: he thinks he deserves ${p.wage < wageAt(p.ovr, (my() || {}).tier) * .8 ? "more money" : "a bigger club"}.`, true); }
}
function ownerList(p) {
  if (p.list && promisedSale(p)) return news(`You promised ${p.name} you'd sell him this summer: he stays on the transfer list.`);
  if (p.list && p.req) return news(`${p.name} has asked to leave: you can't take him off the transfer list.`);
  p.list = !p.list; if (p.list) { p.nfs = false; p.listBy = "you"; } else delete p.askP;
  if (!p.list) return news(`${p.name} is taken off the transfer list.`);
  // Deciding who's for sale is the owner's call: your head of recruitment just handles the offers. Only listing one of
  // the manager's first-choice players annoys anyone.
  const starter = pickXI(my()).some(o => o.p === p);
  if (starter) meddled("manager", -6, `is unhappy you've transfer-listed ${p.name}, one of ${pr(staffOf("manager"), "his")} first-choice players.`, "Transfer-listing first-choice players");
  news(`You put ${p.name} on the transfer list. Offers will come in while the window is open.`);
}
function ownerRelease(p) {
  G.meddle = (G.meddle || 0) + .5;
  const starter = pickXI(my()).some(o => o.p === p);
  release(p, true);
  if (starter) meddled("manager", -8, `is angry you released ${p.name}.`, "Releasing first-choice players");
}

/* ---------- each week of a window ---------- */
/* Out of the windows clubs still bid for players you've transfer-listed. A sale agreed then goes through when the next
   window opens; until then the player stays (and plays) for you, and nobody else bids for him. */
function offWindowBids(c = my()) {
  for (const p of c.squad.map(P)) {
    // (1.2.296) A player you've promised to sell next summer: after the January window, clubs try to agree his move ahead of it.
    const early = !p.list && sellNextLive(p) && G.year < p.sellNext && G.phase === "season" && G.week > JAN[JAN.length - 1];
    if ((!p.list && !early) || p.inj > 0 || p.acad || p.loan || p.agreed || !canSell(p) || p.age > 33 || R() > (early ? .15 : .08) || G.inbox.some(m => m.type === "bid" && !m.done && m.pid === p.id)) continue;
    const want = bidders().filter(x => x.lvl >= p.ovr - 4 && x.lvl <= p.ovr + 9); if (!want.length) continue;
    const d = listDemand(p, c), buyer = wpick(want, x => bidWeight(x, p, c)), amt = Math.max(1000, feeRound(valueOf(p) * listBidK(p, d)));
    if (!canAfford(buyer, amt) || askMet(p, buyer, amt, true)) continue;
    addMsg({ type: "bid", pre: true, keen: wantsMove(p, buyer, c), pid: p.id, club: buyer.id, amt, rec: headAdvice(p, amt), title: `${clubLabel(buyer)} bid ${money(amt)} for ${p.name} (${early ? "you've promised to sell him" : "listed"}): he'd join when the window opens` });
  }
}
// When a window opens, sales agreed while it was shut go through.
function completeAgreed(c = my()) { if (G.club == null) return;  /* (1.2.632) not between clubs */
  for (const p of c.squad.map(P)) { if (!p || !p.agreed) continue; const A = p.agreed, buyer = CL(A.club); delete p.agreed;
    if (!buyer || (buyer.gone && !buyer.abroad)) { news(`${p.name}'s move to ${buyer ? buyer.name : "his new club"} falls through: the club no longer exists.`, true); continue; }
    completeSale(p, buyer, A.amt, A.auto, A.sellOn); }
}
/* Free agents don't hang around at the top of the game: a player good enough for the Football League who nobody here
   signs soon goes abroad or drops into the game below ours. The better he is, the sooner: League One standard and up
   within a few weeks, League Two within a couple of months, the National Division within a season or so; young ones
   faster, veterans (30+) slower, so the good free agents left are mostly older. The pool lower down stays full:
   semi-pros and part-timers wait for a club; the weakest (released kids who never made it) give up within a year. */
/* A player in the last year of his deal who won't sign a new one, and is good enough to fetch a fee (young, or well
   above his club), is sold rather than lost for nothing: at the start of his final year, or in January. */
function aiSellExpiring() {
  for (const c of G.clubs) { if (c.gone || c.abroad || isMine(c)) continue;
    for (const p of c.squad.map(P)) { if (!p) continue; const wc = r20(p.ovr) >= 17; if (p.acad || p.loan || p.yrs > 1 || p.toMe || (p.age > 26 && p.ovr < c.lvl + 3 && !wc) || renewsAI(p) || R() > (wc ? .95 : .6)) continue;
      const b = playerChooses(p, G.clubs.filter(x => !x.gone && !isMine(x) && x !== c && (x.abroad ? !homeBound(p) : x.tier <= c.tier)), .8);
      // Nobody can afford him: a young star usually signs a new deal after all (a big rise, a release clause); only now and then does one run it down.
      if (!b) { if ((p.age <= 24 && p.ovr >= c.lvl && R() < .8) || (wc && R() < .95)) { p.renew = { y: G.year, ok: true }; if (p.age <= 24) giveClause(p, c); p.wage = Math.min(wageCap(c), Math.max(p.wage, Math.round(aiWage(p, c) * 1.3 / 100) * 100)); } continue; }  // (nobody earns more than £500k a week)
      aiTransfer(p, b, Math.round(aiFee(p, b) * .8 / 1e3) * 1e3); p.wage = offerWage(p, b); p.yrs = aiYears(p, b); } }
}
/* Free agents can sign at any time, not only in the windows. Each week a club at (or a little below) a good free agent's
   level may take him on, the better he is the likelier; the longer he's been waiting, the less he asks (down to 70% of
   his going rate once the season starts, 60% from January: faDiscount), so more of them take the deal. */
function faPickup(k) {
  for (const p of G.fa.map(P).filter(p => p && !faFresh(p) && !p.toMe && p.ovr >= 55 && p.age <= 35)) {
    if (R() > clamp(.25 + (p.ovr - 60) * .015, .2, .6) * k * (faDiscount(p) < 1 ? 1.4 : 1)) continue;
    const b = buyerFor(p, 8); if (!b || isMine(b)) continue;
    /* (1.2.636) not back to a club that released him this season, and a full squad only for a clear upgrade: signing
       him there releases someone else, who used to be picked up again a few weeks later, round and round */
    if (p.cutBy && p.cutBy.id === b.id && p.cutBy.y === G.year) continue;
    { const sen = b.squad.map(P).filter(q => q && !q.acad); if (sen.length >= AI_MAX) { const w = sen.filter(q => !q.loan && !freshBuy(q)).sort((x, y) => keepScore(b, x) - keepScore(b, y))[0]; if (!w || keepScore(b, p) < keepScore(b, w) + 3) continue; } }  // (1.2.647) a clear upgrade on what the club needs
    moveTo(p, b); p.wage = Math.round(aiWage(p, b) * faDiscount(p) / 100) * 100; p.yrs = p.age >= 31 ? 1 : aiYears(p, b); if (!b.abroad && hugeAsk(p, b)) p.wage = Math.max(p.wage, Math.round(hugeWage(p, b) / 100) * 100); }
}
function faDrain() {
  const now = absWeek();
  for (const p of G.fa.map(P)) { if (!p || p.toMe || faFresh(p)) continue;
    const wk = Math.max(0, now - (p.faAt ?? 0)), t = naturalTier(p);
    let ch = t <= 3 ? (wk > 2 ? .25 : 0) : t === 4 ? (wk > 6 ? .1 : 0) : t === 5 ? (wk > 16 ? .04 : 0) : p.ovr < 30 ? (wk > 26 ? .06 : 0) : (wk > 100 ? .02 : 0);
    // A good young player is snapped up (abroad or below) faster still; a good veteran waits longer for the right offer.
    if (t <= 4) ch *= p.age <= 27 ? 2 : p.age >= 30 ? .35 : 1;
    if (t <= 4 && G.phase === "season" && G.week < 8) ch = 0;  // the first weeks of the season: clubs still pick up who's left
    if (t <= 4 && G.phase === "summer") ch = 0;  // the summer market: out-of-contract players stay available all window
    if (ch && R() < ch) retire(p, true); }
}
/* (1.2.154) Transfer deadline day: the last week of each window. Clubs that haven't done their business pile in: three
   times the usual chance of a bid for each of your players, at 10-25% over the usual price. Anything unanswered when the
   window shuts is decided then. */
let DEADLINE = false;
// (1.2.291) Two weeks before the January window: every player whose contract ends this season, in one inbox item.
function expiringReminder(c) {
  const L = c.squad.map(P).filter(p => p && !p.acad && !(p.loan && p.loan.to === c.id) && p.yrs <= 1).sort((a, b) => b.ovr - a.ovr); if (!L.length) return;
  addMsg({ type: "info", title: `${L.length} contract${L.length > 1 ? "s" : ""} ending this season`, body: `Before the January window opens: these players' contracts run out at the end of the season. Renew the ones you want to keep, or sell them in January while they still have a fee. ${L.map(p => `${p.name} (${p.pos}, ${p.age}, rated ${r20(p.ovr)}, ${pw(p.wage)}${p.keep ? ", protected" : p.noRenew ? ", you're letting him go" : ""})`).join("; ")}. On the Final year tab you can tick who to renew and who to let go.`, go: "squad", goSk: "squad", goSv: "exp", goL: "Final year" });
}
function marketWeek() {
  const c = my();
  // (1.2.369) Deadline day's bids arrive as its week starts (they used to come with the window's closing, so you met
  // them in the first week after it), and nothing new comes in as the window shuts.
  const closing = lastWindowWeek();
  if (deadlineEve()) { addMsg({ type: "info", title: "Transfer deadline day", body: "The window shuts at the end of this week. Clubs that haven't finished their business are making late bids, often over the odds: you have to answer every bid before the game moves on." });
    DEADLINE = true; bidsWeek(c); bidsWeek(c); }
  if ((G.phase === "summer" && G.week === 0) || (G.phase === "season" && G.week === JAN[0])) { completeAgreed(c); completeIncoming(); if (G.phase === "season") completeLoansDue(); }
  try { followWeek(c); } catch (e) { console.error("follow", e); }  // (1.2.617)
  headWeek(c); if (!closing) { bidsWeek(c); clauseWeek(c); } DEADLINE = false; loanOffersWeek(c); faDrain();
  if ((G.phase === "summer" && G.week === SUMMER_WEEKS - 2) || (G.phase === "season" && G.week === JAN[JAN.length - 2])) aiLoans();  // late in each window
  if ((G.phase === "summer" && G.week === 2) || (G.phase === "season" && G.week === JAN[0])) aiSellExpiring();
  if (G.phase === "season" && G.week === JAN[0]) { janRecalls(); starMoves(); }  // (1.2.202) stars on the market get a January look too
  if (G.phase === "season" && G.week === JAN[JAN.length - 1] + 6 && scrLive()) plMarch();  // early March
  // Free agents whose three weeks are up: each week of a window a club at their level may take one on (the better he is, the sooner).
  faPickup(1);
  acadBackWeek(c);
  for (const x of G.clubs) if (!x.gone && !isMine(x) && R() < .25) aiSquadCheck(x, true);
  foreignJanuary();  // foreign clubs look at the free agents every week of a window, as English clubs do
  const last = (G.phase === "summer" && G.week === SUMMER_WEEKS - 1) || (G.phase === "season" && G.week === JAN[JAN.length - 1]);
  if (last) { clearAbroad(); autoRegister(c); news("The transfer window has closed.", true);
    addMsg({ type: "info", title: "The transfer window has closed", body: G.phase === "summer" ? "Until the January window, only free agents can join straight away. Players at other clubs can agree to join when it opens." : "Until the summer, only free agents can join straight away. Players at other clubs can agree to join in the summer, and anyone in the last months of his contract can sign a pre-contract with you." }); }
  // Opening, and a week's warning before it shuts.
  if ((G.phase === "summer" && G.week === 0) || (G.phase === "season" && G.week === JAN[0])) addMsg({ type: "info", title: G.phase === "summer" ? "The summer transfer window is open" : "The January transfer window is open", body: `It closes at the end of ${G.phase === "summer" ? `pre-season (${SUMMER_WEEKS} weeks)` : `week ${JAN[JAN.length - 1] + 1} (${JAN.length} weeks)`}. Players at other clubs can join straight away while it's open.` });
  if ((G.phase === "summer" && G.week === SUMMER_WEEKS - 3) || (G.phase === "season" && G.week === JAN[JAN.length - 3])) addMsg({ type: "info", title: "The transfer window closes next week", body: "Anything you want done before it shuts has to be agreed this week or next. After that, players at other clubs can only agree to join when the next window opens." });
}

/* (1.2.253) Academy only: in a window, former academy players who'd like to come home have their agents call you.
   Each is one who'd join (your level suits him, he'd take a wage you can offer) and either has no club, isn't in his
   club's side, or is keen on you. (1.2.254) All in one inbox card, up to ten, once a window. */
/* (1.2.463) Not one who left you in this window or the last one: a player you've just sold doesn't ask to come back. */
const leftUsLately = p => { const now = G.year * 2 + (G.phase === "summer" || G.phase === "playoffs" ? 0 : 1);
  return (p.tx || []).some(t => t[2] === G.club && t[0] * 2 + t[1] > now - 2); };
function acadBackWeek(c) {
  if (!G.acadOnly || !windowOpen() || G.club == null) return;
  const w = windowId(); if (G.backN && G.backN.w === w) return;
  G.backN = { w };
  const top = Math.max(...c.squad.map(P).filter(Boolean).map(q => q.wage || 0), 1);
  const L = Object.values(G.players).filter(p => acadBack(p) && !p.toMe && !leftUsLately(p) && p.age <= 34 && willJoin(p, c) && playerAsk(p, c) != null
    && (p.club === -1 || !inTheirXI(p) || keenToJoin(p, c))
    // ...good enough to be worth a call: near your level, or a youngster with the potential for it...
    && (p.ovr >= TIER_LVL[c.tier] - 8 || (p.age <= 21 && p.ovr >= TIER_LVL[c.tier] - 18 && potEstimate(p)[1] >= TIER_LVL[c.tier]))
    // ...and a deal you could do: the fee within the club's cash, the wage no more than half again your top earner's.
    && (p.club >= 0 ? askingFee(p) : 0) <= c.cash && playerAsk(p, c) * (1 - wsubMax(p)) <= 1.5 * top)  /* (1.2.526) his old club may pay part */
    .filter(() => R() < .6).sort((a, b) => b.ovr - a.ovr).slice(0, 10);
  if (!L.length) return;
  const list = L.map(p => ({ pid: p.id, fee: p.club >= 0 ? askingFee(p) : 0, wage: Math.round(playerAsk(p, c) / 100) * 100, from: p.club,
    why: p.club === -1 ? "without a club" : !inTheirXI(p) ? "not getting games" : "keen to come back" }));
  addChoice("acadBacks", `${L.length === 1 ? "One of our own wants" : `${L.length} of our own want`} to come home`, `Agents have called: ${L.length === 1 ? "this player, who came" : "these players, who came"} through your academy, would like to come back to ${c.name}. Sign any you want at these terms (fees from club cash), or tap a name for his card and negotiate yourself.`, ["Done"], { list });
}
// (1.2.256) The share of his wages his club wants to lend him to you now, or null if he can't be borrowed.
const acadLoanShare = p => { if (!p || p.club < 0 || !acadBack(p) || !loansOpen() || !loanable(p) || !lendsTo(p) || inTheirXI(p) || loanFull(my())) return null; const T = playerLoanTerms(p); return T.no ? null : T.min; };
// One of them: sign him at the terms the agent gave, borrow him (yes === 2), or pass.
function acadBackAnswer(m, k, yes) {
  const x = m.data.list[k], p = G.players[x.pid]; if (!x || x.res) return;
  if (!yes) { x.res = "passed"; return; }
  if (!acadBack(p) || p.club !== x.from) { x.res = "gone"; return toast(`Too late: ${p ? p.name : "he"} has moved on.`); }
  if (yes === 2) { const sh = acadLoanShare(p); if (sh == null) return toast(`${p.name} can't be borrowed now.`); const r = askLoan(p, sh); toast(r.t); if (r.ok) x.res = "loaned"; if (m.data.list.every(y => y.res)) { m.done = true; m.answer = "Done"; } return; }
  if (x.fee > my().cash) return toast(`You can't afford ${p.name}'s fee (${money(x.fee)}): the club has ${money(my().cash)}.`);
  /* (1.2.526) ask his club to keep paying part of his wages, as in a normal offer */
  const sub = p.club >= 0 && $(`#ab-sub-${m.id}-${k}`) ? +$(`#ab-sub-${m.id}-${k}`).value / 100 : 0;
  if (sub > 0) { const mx = wsubMax(p); if (sub > mx + 1e-9) return toast(mx > 0 ? `${CL(p.club).name} will pay up to ${Math.round(mx * 100)}% of his wages, not ${Math.round(sub * 100)}%.` : `${CL(p.club).name} won't pay any of his wages: they're happy to keep paying him themselves.`); }
  const amt = Math.round(Math.min(x.wage * sub, p.wage) / 100) * 100; if (sub > 0 && amt > 0) p.wsubAsk = { club: p.club, share: sub, amt }; else delete p.wsubAsk;
  if (!windowOpen() && p.club >= 0 && !proSigning(p)) agreeIncoming(p, x.fee, x.wage);
  else signPlayer(p, x.fee, x.wage, true, "agent");
  x.res = "signed"; toast(`${p.name} is coming home${x.fee ? ` for ${money(x.fee)}` : ""}, on ${pw(x.wage)}.`);
  if (m.data.list.every(y => y.res)) { m.done = true; m.answer = "Done"; }
}

/* (1.2.482, reworked 1.2.484) Who he is lifts the dressing room: a club legend coming home most, then a superstar
   (17+, or 8 above the division's level), a fan favourite, a wonderkid (21 or under, rated to reach 17+), an academy
   old boy. The supporters' side is signingBoost's (legends.js), which already covers big names and favourites; here
   the fans get a lift only for a wonderkid or an old boy it doesn't cover. Shown on his signing card. */
const LIFT = { legend: [6, "A club legend comes home: a big lift for the supporters and the dressing room."], star: [5, "A superstar signing: a big lift for the supporters and the dressing room."],
  fav: [3, "A fan favourite returns: the supporters and players are pleased."], wonder: [2, "A wonderkid: the supporters are excited, and the players too."], old: [1, "One of our own: a small lift for the supporters."] };
function liftKind(p, c) {
  const fl = favLevel(p, c.id), r = r20(p.ovr);
  if (fl >= 2) return "legend"; if (r >= 17 || (TIER_LVL[c.tier] && r >= r20(TIER_LVL[c.tier]) + 8)) return "star"; if (fl >= 1) return "fav";
  if (p.age <= 21 && (p.gt === "wonder" || potEstimate(p)[1] >= from20(17))) return "wonder"; if (p.yAcad === c.id && gamesAt(p, c.id) > 0) return "old"; return null;
}
function welcomeHome(p, c = my(), force) {
  const k = force || liftKind(p, c); if (!k) return null;
  c.morale = clamp((c.morale || 55) + LIFT[k][0], 20, 95);
  const fansDone = !force && typeof signingBuzz === "function" && signingBuzz(p, c) >= 4;
  if (force) { moodHit(c, 10); bumpMedia(2); } else if (!fansDone && (k === "wonder" || k === "old")) { moodHit(c, k === "wonder" ? 5 : 2); if (k === "wonder") bumpMedia(2); }
  const ns = (G.newSign || []).find(x => x.pid === p.id); if (ns) ns.lift = k;
  news(k === "legend" ? `A club legend comes home: the dressing room is buzzing to have ${p.name} back.` : k === "star" ? `The players are excited to share a dressing room with ${p.name}.` : k === "fav" ? `${p.name} is back: the players are glad to see him.` : k === "wonder" ? `A buzz around the club: ${p.name}, one of the brightest young talents around, has signed.` : `${p.name}, one of our own, is back at the club where he started.`, k !== "old");
  return k;
}
