/* Selling up and buying another club. Put your club up for sale (or get an unsolicited bid in the summer), take the
   money for your stake, then buy any club whose owner will sell. The world carries on: the club you sold gets its new
   owner's style, and the club you buy keeps its squad, staff, ground and debts become yours to manage. */
"use strict";

const BUYERS = ["sugar", "multiclub", "celebrity", "developer", "stripper", "moneyball", "crypto", "dynasty", "explayer", "gambler"];
function saleOffers() {
  const v = valuation(), stake = ownPct() / 100;
  return shuffle(BUYERS.slice()).slice(0, 3).map(style => ({ style, name: newOwner(my(), style).name, amt: Math.round(v * stake * rf(.85, 1.35) / 1e4) * 1e4, exp: 4 }));
}
// Unsolicited: now and then in the summer, someone wants to buy you out.
function bidForMyClub() {
  if (G.phase !== "summer" || G.week !== 3 || R() > .2 || G.history.length < 2) return;
  const o = saleOffers()[0];
  addChoice("takeover", `Takeover bid: ${money(o.amt)} for your ${ownPct()}%`, `${o.name}, a ${OWNER_STYLES[o.style].l.toLowerCase()}, wants to buy you out. ${OWNER_STYLES[o.style].d} You could then buy another club.`, ["Sell the club", "Not for sale"], o, 1);
}
DECIDE.takeover = (m, i) => { if (i === 0) sellMyClub(m.data); else moodHit(my(), 2); };

function sellMyClub(o) {
  const c = my();
  G.owner.wealth += o.amt + (G.owner.lent || 0); G.owner.lent = 0;
  (G.career ||= []).push({ id: c.id, club: c.name, from: ownFrom(c), how: c.ownedFrom != null ? "Bought" : (c.founded || 0) < ownFrom(c) ? "Took over" : "Founded", to: G.year, sold: o.amt, by: o.name, tier: c.tier });
  news(`You sell ${c.name} to ${o.name} for ${money(o.amt)}.`, true);
  toAIClub(c, o);
  G.club = null; G.saleOffers = null; G.appr = null; try { apprMore(); } catch (e) { console.error("approaches", e); }
  for (const m of G.inbox) if (!m.done && (m.type === "choice" || m.type === "bid")) { m.done = true; m.answer = "lapsed"; }
}
/* (1.2.627) Between clubs, people come to you: owners who want out (money worries, a cash-strapped or bored owner)
   offer you their club below its asking price, and supporters' groups at clubs in trouble (a bad owner, debts, a
   relegation fight) ask you to rescue them, having got the owner to sell (even ones who normally won't). Bought that
   way, the fans welcome you. More come if you wait, three rounds at most. */
// (1.2.632) While you wait, the weeks bring new approaches now and then, and old ones lapse after about two months.
function apprWeek() {
  const A = (G.appr ||= { list: [], n: 0 }), now = G.idleW = (G.idleW || 0) + 1;
  for (const a of A.list) a.at ??= now; const n0 = A.list.length;
  A.list = A.list.filter(a => now - a.at < 9 && CL(a.id) && !CL(a.id).gone && CL(a.id).own);
  if (A.list.length < n0) news(`${n0 - A.list.length === 1 ? "An offer of a club to you has" : `${n0 - A.list.length} offers of clubs to you have`} lapsed.`);
  if (A.list.length < 5 && R() < .2) { A.n = Math.min(A.n, 2); const k = A.list.length; apprMore(); for (const a of A.list.slice(k)) { a.at = now; news(`New approach: ${a.t}.`, true); } }
}
function apprMore() {
  const A = (G.appr ||= { list: [], n: 0 }); if (A.n >= 3) return; A.n++; const w = G.owner.wealth, had = new Set(A.list.map(a => a.id));
  const last = (G.career || []).slice(-1)[0], cs = G.clubs.filter(c => c && !c.gone && !c.abroad && c.own && !had.has(c.id) && !(last && last.id === c.id));
  const pos = c => { try { return posOf(c.lg, c.id); } catch (e) { return 0; } }, size = c => G.leagues[c.lg] ? G.leagues[c.lg].clubs.length : 20;
  const inc = c => (c.aiFin && c.aiFin.inc) || aiIncome(c);
  const own = shuffle(cs.filter(c => askPrice(c) && askPrice(c) * .75 <= w * 1.05 && (c.cut || (c.aiFin && c.aiFin.net < 0) || (c.debt || 0) > inc(c) * .3 || ["absentee", "gambler", "stripper", "crypto"].includes(c.own.style)))).slice(0, 2);
  for (const c of own) { const amt = Math.round(askPrice(c) * rf(.7, .85) / 1e4) * 1e4; if (amt > w) continue;
    const why = c.cut ? "costs are being cut" : (c.debt || 0) > inc(c) * .3 ? "the club's debts are mounting" : c.aiFin && c.aiFin.net < 0 ? "the club is losing money" : "the owner has lost interest";
    A.list.push({ id: c.id, k: "own", amt, ask: askPrice(c), t: `${c.own.name} wants out of ${c.name}`, b: `${OWNER_STYLES[c.own.style].l}: ${why}. ${c.own.name} will let you have the club for ${money(amt)}, below the usual asking price of ${money(askPrice(c))}.` }); }
  const fan = shuffle(cs.filter(c => c.own.style !== "fanowned" && (["stripper", "hostile", "absentee", "gambler"].includes(c.own.style) || (c.debt || 0) > inc(c) * .5 || (pos(c) && pos(c) > size(c) - 4)))).slice(0, 2);
  for (const c of fan) { const amt = Math.round(aiValue(c) * rf(.75, .95) / 1e4) * 1e4; if (amt > w) continue;
    const why = c.own.style === "stripper" ? `${c.own.name} is stripping the club of everything it owns` : c.own.style === "hostile" ? `${c.own.name} has never had the club's interests at heart` : (c.debt || 0) > inc(c) * .5 ? "the debts are piling up and administration is a real fear" : c.own.style === "absentee" ? "the owner is never seen and nothing gets done" : pos(c) && pos(c) > size(c) - 4 ? `the club is ${ord(pos(c))} and sinking` : "the owner is gambling the club's future";
    A.list.push({ id: c.id, k: "fans", amt, t: `${c.name} supporters ask you to save their club`, b: `The ${c.town} supporters' trust says ${why}. They've persuaded ${c.own.name} to sell for ${money(amt)}, and they'd welcome you with open arms.` }); }
}
/* The club you leave becomes an ordinary AI club under its new owner. Loans and investors go with it. */
function toAIClub(c, o) {
  const m = c.staff.manager;
  c.coach = m ? { name: m.name, g: sexOf(m), age: m.age, style: m.phil, form: m.form, tac: m.at.tac, dev: m.at.dev } : aiCoach(c.rep);
  c.cap = capacity(c); c.train = c.fac.train.lvl; c.acadLvl = c.fac.acad.lvl;
  c.own = newOwner(c, o.style); c.own.name = o.name; c.own.wealth = Math.max(c.own.wealth, o.amt * 3);
  c.lvl = clubStandard(c);
  for (const k of ["fac", "budget", "prices", "staff", "deals", "offers", "fin", "finLast", "att", "spentT", "ask", "cash"]) delete c[k];
}

/* What an AI club's owner wants for it. Some won't sell at any price. */
function aiValue(c) {
  const ground = c.cap * valSeat(c.cap) * .6, squad = sum(c.squad, id => valueOf(P(id))) * .7;
  return Math.round((TV[c.tier] * 1.5 + COMM_T[c.tier] + c.fans * 400 + ground + squad + (c.train + c.acadLvl) * 2e5) / 1e4) * 1e4;
}
const SELL_MULT = { local: 1.2, sugar: 1.7, stripper: .85, moneyball: 1.2, developer: 1.1, celebrity: 1.4, multiclub: 1.3, absentee: .8, gambler: .95, meddler: 1.25, academy: 1.15, dynasty: 1.5, crypto: .9, explayer: 1.3 };
const askPrice = c => SELL_MULT[c.own.style] ? Math.round(aiValue(c) * SELL_MULT[c.own.style] / 1e4) * 1e4 : null;  // supporter-owned and hostile owners won't sell

/* The club you buy becomes yours, as it stands: its squad, its manager (and new recruitment and youth staff of its
   standard), its ground, facilities and sponsors. */
function buyClub(c, deal) {
  /* (1.2.586) The old owner fills the squad first, as every club does in the summer: a club bought early in the window
     (or one new to the pyramid, on short deals) could otherwise come with half a team. */
  try { aiSquadCheck(c, false); } catch (e) { console.error("buy squad", e); }
  const price = deal ? deal.amt : askPrice(c); G.owner.wealth -= price;
  const rep = c.rep, old = c.own;
  Object.assign(c, {
    cash: Math.round(aiValue(c) * .05), mood: 55, morale: 55, media: (8 - c.tier) * 6, ownedFrom: G.year,
    prices: { ticket: REF_TICKET[c.tier], conc: REF_CONC[c.tier], shirt: REF_SHIRT[c.tier], suite: REF_SUITE[c.tier] },
    fac: { stadium: { own: true, name: `${c.town} Stadium`, cap: c.cap, amen: clamp(6 - c.tier, 1, 5), host: 0, build: null, suites: Math.floor(c.cap / 250 * (c.tier <= 2 ? .5 : .15)), pitch: 80, ptype: c.tier <= 2 ? "hybrid" : "grass", relay: null, heat: c.tier <= 3, vent: c.tier <= 2 ? { shop: { y: G.year }, park: { y: G.year } } : {} },
      train: { lvl: c.train, build: null }, acad: { lvl: c.acadLvl, build: null } },
    deals: [], offers: [], fin: newLedger(), finLast: null, spentT: 0, att: [],
    staff: { manager: null, youth: null, recruit: null },
  });
  c.budget = { wages: Math.round(wageBill(c) * 1.05), transfer: Math.round(TV[c.tier] * .3), acad: Math.round(acadRef(c.acadLvl)), scout: scoutRef(c.tier) };
  G.club = c.id; addHoney(c, "owner");
  // The manager stays; the other jobs are filled at the club's level.
  const m = genStaff("manager", rep); Object.assign(m, { name: c.coach.name, age: c.coach.age || m.age, phil: c.coach.style, form: c.coach.form, yrs: 2, trust: 55 });
  m.at.tac = c.coach.tac; m.at.dev = c.coach.dev; m.wage = staffWage("manager", rep); c.staff.manager = m;
  for (const r of staffRoles().slice(1)) { const s = genStaff(r, clamp(rep - 5, 3, 95)); s.wage = staffWage(r, s.rep); s.yrs = 2; c.staff[r] = s; }
  for (const slot of ["shirt", "kit", "sleeve", "stadium"]) { const L0 = makeOffers(slot), o = L0[1] || L0[0]; o.yrs = ri(1, 3); acceptOffer(o); }
  delete c.own; delete c.coach;
  G.board = { own: 100, inv: [], offers: [] }; G.sTrust = { rel: 50, members: 0, seat: false }; G.net = { partner: null, feeders: [] };
  G.loans = []; G.wary = 0; G.broken = []; G.obj = null; G.hype = 0; G.meddle = 0; G.myRes = []; G.redWeeks = 0;
  news(`You buy ${c.name} from ${old.name} for ${money(price)}. A new chapter begins in the ${LEAGUES[c.lg].name}.`, true);
  if (deal && deal.k === "fans") { c.mood = 78; c.morale = 60; news(`The supporters of ${c.name} are delighted: their campaign to bring you in has worked.`, true); }  // (1.2.627)
  G.appr = null;
  if (G.phase === "summer") { G.intakeOwed = { id: c.id, y: G.year }; try { owedIntake(c); } catch (e) { console.error("owed intake", e); } }
  if (G.phase === "summer") try { oldRebook(); oldClubFriendlies(); } catch (e) { console.error("old friendlies", e); }  // (1.2.608) the club you just left is an old club now
}
