/* Decisions in your inbox, and the media.
   A decision has options; if you don't answer within two weeks the default (shown) is taken for you.
   Handlers live in DECIDE by key so saved games can resume them. */
"use strict";

const DECIDE = {};
// (1.2.136) Academy-only games: no offers of players from outside (loans, first refusal).
const NO_IN_KEYS = new Set(["pLoan", "fFirst", "fLoanIn", "recAsk"]);
function addChoice(key, title, body, opts, data, dflt = 0) { if (G.acadOnly && NO_IN_KEYS.has(key)) return null; return addMsg({ type: "choice", key, title, body, opts, data, dflt }); }
function answerChoice(m, i) { if (m.done) return; m.done = true; m.answer = m.opts[i]; const f = DECIDE[m.key]; if (f) f(m, i); }

/* ---------- media ----------
   Your media profile (0-100) grows with your division, cup runs and how you handle the press, and raises what
   sponsors will pay. Every few weeks reporters want an answer; what you say moves the fans, your staff, your
   investors and the expectations you'll be judged on. */
function bumpMedia(d) { const c = my(); c.media = clamp((c.media ?? 10) + d, 0, 100); }
const mediaMult = c => .85 + (c.media ?? 10) / 330;
function mediaWeek() {
  const c = my(); c.media = c.media ?? 10;
  c.media += ((8 - c.tier) * 6 - c.media) * .01;  // drifts toward what your division warrants
  if (G.inbox.some(m => m.key && m.key.startsWith("press") && !m.done)) return;
  /* (1.2.547) a long-term injury comes first: the press ask about it straight away (summer too) */
  G.injPress = (G.injPress || []).filter(x => { const p = G.players[x.pid]; return p && p.club === G.club && p.inj >= 3 && x.y * 100 + x.w >= G.year * 100 + G.week - 3; });
  const ij = G.injPress.shift(); if (ij) { const q = injQuestion(c, G.players[ij.pid]); if (q) { addChoice(q.key, `Press: ${q.q}`, q.body, q.opts, q.data, q.opts.length - 1); return; } }
  if (G.phase !== "season" || R() > .22) return;
  const q = pickQuestion(c); if (q) addChoice(q.key, `Press: ${q.q}`, q.body || "", q.opts, q.data || {}, q.dflt ?? q.opts.length - 1);
}
/* (1.2.547) Questions about the ground, from its history (its age, an anniversary, the club's founding), its stands
   (terraces, seats, roofs, the family stand) and its surroundings (the weather, the pitch, the crowds, the town). */
function groundQs(c) {
  const S = c.fac.stadium, out = [], add = (key, q, opts, body) => out.push({ key, q, opts: [...opts, "No comment"], body: body || "" });
  if (!S.own || S.cap < STADIUM_T[c.tier] * .5) add("pressGround", "What are your plans for the ground?", ["Big plans: watch this space", "We're looking at our options", "Not a priority"]);
  if (!S.own) return out;
  const nm = S.name || "the ground", age = S.opened != null ? G.year - S.opened : null, st = Object.entries(standsOf(S)), wx = (G.wx || {})[c.half];
  const att = (c.att || []).slice(-4), cap = capacity(c), full = att.length >= 3 && att.every(a => a >= cap * .98), empty = att.length >= 3 && avg(att) < cap * .55;
  // Its history.
  if (age >= 50) add("pressGrOld", `${nm} has been home since ${S.opened}. Will the club ever leave it?`, ["Never: this is our home", "Not while I'm in charge", "If we outgrow it, we'll have to look"]);
  if (age != null && age <= 3) add("pressGrNew", `How are the supporters settling in at ${nm}?`, ["It already feels like home", "It takes time to build an atmosphere"]);
  if (age >= 10 && age % 25 === 0) add("pressGrBday", `${nm} is ${age} years old this season. How will you mark it?`, ["A celebration day for the supporters", "With a win on the pitch"]);
  if (c.founded && c.founded <= G.year - 75) add("pressGrPast", `The club goes back to ${c.founded}. How do you keep that history alive at ${nm}?`, ["A heritage wall and a club museum", "The badge and the colours say it all"]);
  // Its stands.
  const terr = st.filter(([, x]) => x.type === "terrace"), bare = st.filter(([, x]) => !x.roof), fam = st.find(([, x]) => x.family);
  if (terr.length && c.tier > ALL_SEATER) { const [k] = pick(terr); add("pressGrTerr", `Supporters love standing in the ${SIDES[k].replace(" stand", "")} terrace. Will it stay?`, ["The terraces are the heart of this club", "As long as the rules let us", "Seats would earn the club more"]); }
  if (terr.length && c.tier <= ALL_SEATER) add("pressGrShut", `Your terracing is shut under the all-seater rules. What happens to it now?`, ["We'll put seats in", "We're looking at safe standing"]);
  if (!terr.length && c.tier > ALL_SEATER && !(S.feat || {}).safe) add("pressGrStand", `Supporters are asking for somewhere to stand at ${nm}. Will you listen?`, ["We'll look at it", "Seats are the future"]);
  if (bare.length && !(S.feat || {}).retroof) { const [k] = pick(bare), wet = ["rain", "storm", "snow"].includes(wx);
    add("pressGrRoof", `Supporters in the ${SIDES[k]} are ${wet ? "getting soaked again" : "still out in the open"}. Will it get a roof?`, ["It's on the list", "A bit of weather never hurt anyone"], wet ? "It's a wet week at the ground." : ""); }
  if (fam) add("pressGrFam", `How important is the family stand at ${nm}?`, ["It's where the next generation of supporters comes from", "Every supporter matters the same"]);
  if ((S.feat || {}).landmark) add("pressGrIcon", `${nm} is one of the most recognisable grounds in the country. What does it mean to the club?`, ["It's who we are", "It pays its way"]);
  // Its surroundings.
  if (S.ptype === "grass" && S.pitch < 70) add("pressGrPitch", `The pitch at ${nm} is cutting up badly. What are you doing about it?`, ["We'll put money into it", "It's the same for both sides"], `The pitch is at ${Math.round(S.pitch)}%.`);
  if (G.phase === "season" && [10, 11, 0, 1].includes(monthOf(G.week)) && !S.heat && !(S.feat || {}).retroof) add("pressGrFrost", `Frost and snow are on the way${c.half === "N" ? " up north" : ""}. Will ${nm} get undersoil heating?`, ["We'll look at it", "We'll take our chances"]);
  if (wx === "heat") add("pressGrHot", `It's a heatwave. Is ${nm} ready for it?`, ["Free water for every supporter", "It's the same for everyone"]);
  if (full) add("pressGrFull", `${nm} is sold out every week. Will you make it bigger?`, ["Watch this space", "We like it full"]);
  if (empty) add("pressGrEmpty", `${nm} is often half empty. Is ${c.town} behind the club?`, ["The town will come: we'll earn it", "We'll look at ticket prices"]);
  return out;
}
/* The answers: what the supporters want to hear moves their mood; a hard-headed one pleases investors. */
const grA = (i, a) => { const v = a[i]; if (!v) return; if (v.m) moodHit(my(), v.m); if (v.md) bumpMedia(v.md); if (v.inv) investorMood(null, v.inv); if (v.h) G.hype = (G.hype || 0) + v.h; };
DECIDE.pressGrOld = (m, i) => grA(i, [{ m: 3 }, { m: 2 }, { m: -2, inv: 1 }]);
DECIDE.pressGrNew = (m, i) => grA(i, [{ m: 1, md: 1 }, { m: 1 }]);
DECIDE.pressGrBday = (m, i) => grA(i, [{ m: 3, md: 2 }, { m: 1 }]);
DECIDE.pressGrPast = (m, i) => grA(i, [{ m: 2, md: 1 }, { m: 1 }]);
DECIDE.pressGrTerr = (m, i) => grA(i, [{ m: 3 }, { m: 1 }, { m: -3, inv: 1 }]);
DECIDE.pressGrShut = (m, i) => grA(i, [{ m: 1 }, { m: 2, md: 1 }]);
DECIDE.pressGrStand = (m, i) => grA(i, [{ m: 2 }, { m: -1, inv: 1 }]);
DECIDE.pressGrRoof = (m, i) => grA(i, [{ m: 1 }, { m: -1, md: 1 }]);
DECIDE.pressGrFam = (m, i) => grA(i, [{ m: 1, md: 1 }, { m: 1 }]);
DECIDE.pressGrIcon = (m, i) => grA(i, [{ m: 2, md: 1 }, { inv: 1 }]);
DECIDE.pressGrPitch = (m, i) => grA(i, [{ m: 1 }, { m: -1 }]);
DECIDE.pressGrFrost = (m, i) => grA(i, [{ m: 1 }, { inv: 1 }]);
DECIDE.pressGrHot = (m, i) => grA(i, [{ m: 2, md: 1 }, {}]);
DECIDE.pressGrFull = (m, i) => grA(i, [{ m: 2, h: 1 }, { m: 1 }]);
DECIDE.pressGrEmpty = (m, i) => grA(i, [{ m: 1, md: 1 }, { m: 2 }]);
function injQuestion(c, p) {
  if (!p) return null; const wks = p.inj, what = (p.injK && p.injK[0]) || "an injury", xi = c.squad.map(P).filter(q => q && !q.acad).sort((a, b) => b.ovr - a.ovr).slice(0, 11).includes(p);
  const left = G.phase === "season" ? SEASON_WEEKS - G.week : null, rest = left != null && wks >= left;
  return { key: "pressInjLong", q: `${p.name} is out for ${rest ? "the rest of the season" : `about ${wks} weeks`}. How big a blow is it?`,
    body: `He has ${what}${xi ? ", and he's one of your best players" : ""}.`,
    opts: ["We'll be with him every step of the way back", "Others will step up: that's what a squad is for", "We'll look for cover", "No comment"], data: { pid: p.id } };
}
// Backing him helps him through it; trusting the squad pleases the manager; talk of cover pleases the fans, but he hears it.
DECIDE.pressInjLong = (m, i) => { const p = G.players[m.data.pid]; if (!p) return;
  if (i === 0) { p.bond = Math.min(6, (p.bond || 0) + 1); p.unsettled = Math.max(0, (p.unsettled || 0) - 1); moodHit(my(), 1); }
  else if (i === 1) { trust("manager", 2, null, "Your public backing"); my().morale = clamp(my().morale + 1, 20, 95); }
  else if (i === 2) { moodHit(my(), 2); G.hype = (G.hype || 0) + 1; if (R() < .3) { p.unsettled = Math.max(p.unsettled || 0, 2); p.unsW = "you talked about cover while he was injured"; } } };
function form5() { return (G.myRes || []).filter(r => r.comp === (my() || {}).lg).slice(-5); }
const teamAvg20 = c => r20(avg(pickXI(c).map(o => o.p.ovr)));
function pickQuestion(c) {
  // (1.2.621) a new manager is judged only on his own games: his last five, once he's had five
  const m0 = staffOf("manager"), new0 = m0 && m0.since === G.year && m0.sinceW != null && m0.sinceW >= 0;
  const f = new0 ? form5().filter(r => r.w >= m0.sinceW) : form5(), pts = sum(f, r => r.res === "W" ? 3 : r.res === "D" ? 1 : 0), m = staffOf("manager"), qs = [];
  if (f.length === 5 && pts <= 4 && m) qs.push({ key: "pressSack", q: `Is ${m.name}'s job safe?`, body: `${pts} points from the last five games.`, opts: ["Full backing", "Results must improve", "No comment"] });
  if (f.length === 5 && pts >= 12) qs.push({ key: "pressUp", q: c.tier === 1 ? "Is this a title-winning side?" : "Can you go up this season?", body: `${pts} points from the last five.`, opts: ["Yes, that's the aim", "One game at a time", "No comment"] });
  if (c.prices.ticket > ticketRef(c) * 1.2) qs.push({ key: "pressPrice", q: "Supporters say tickets are too expensive", opts: ["Cut prices to the going rate", "Prices reflect our ambition", "No comment"] });
  const star = c.squad.map(P).find(p => G.inbox.some(x => x.type === "bid" && x.pid === p.id && x.age < 6));
  if (star) qs.push({ key: "pressStar", q: `Will ${star.name} be sold?`, opts: ["He's not for sale", "We'll reward him with a new deal", "Everyone has a price", "No comment"], data: { pid: star.id } });
  // (1.2.52) A new ground already going up (your first, a move, or a rebuild): they ask about that instead of your plans.
  const gb = c.fac.stadium.build && ["new", "move", "reground"].includes(c.fac.stadium.build.type) ? c.fac.stadium.build : null;
  if (gb) { if (gb.left > 4 && R() < .5) qs.push({ key: "pressNewGround", q: "How is the new ground coming along?", body: `About ${gb.left} weeks of work left on ${gb.name || "the new ground"}.`, opts: ["On schedule: it'll be worth the wait", "There's a lot still to do", "No comment"] }); }
  else { const gq = groundQs(c); if (gq.length) qs.push(pick(gq)); }  /* (1.2.547) one ground question at a time, from what's true of yours */
  // (1.2.170) A streaming service can come back for another series three seasons after the last one was filmed.
  if (c.media > 25 && (!G.docu || G.year - G.docu >= 3)) qs.push({ key: "pressDocu", q: G.docu ? "A streaming service wants to film another documentary" : "A streaming service wants to film a documentary", body: `Cameras everywhere for a season. They'd pay ${money(DOCU_FEE[c.tier] || 25000)}, and a series wins new supporters and raises the club's profile; managers tend to hate it.`, opts: ["Let them film", "Decline"] });
  // Ambition: asked once a season early on, worded for where the club is.
  if (G.week < 6) qs.push(c.tier === 1 ? { key: "pressAmb", q: "Where will the club be in five years?", opts: ["Champions, and a force in Europe", "Established among the top clubs", "No comment"] }
    : { key: "pressAmb", q: "Where will the club be in five years?", opts: [c.tier === 2 ? "In the Premier Division, and staying there" : "In the Premier Division", c.tier <= 4 ? `Pushing for the ${TIER_NAME[c.tier - 1]}` : "Climbing, one step at a time", "No comment"] });
  const pos = G.leagues[c.lg].tab ? table(c.lg).findIndex(r => r.id === c.id) + 1 : 0, n = G.leagues[c.lg].clubs.length;
  if (G.phase === "season" && G.week >= 15 && pos && pos > n - 3) qs.push({ key: "pressDrop", q: "Can you stay up?", body: `${ord(pos)} of ${n} with ${SEASON_WEEKS - G.week} weeks to go.`, opts: ["We'll survive, no question", "Whatever happens, we stay together", "No comment"] });
  if (G.phase === "season" && G.week >= 15 && pos && pos <= 2 && c.tier === 1) qs.push({ key: "pressTitle", q: "Are you title favourites now?", body: `${ord(pos)} in the Premier Division.`, opts: ["We expect to win it", "Plenty of football left", "No comment"] });
  if (inEurope(c) && G.week >= 4 && G.week <= 30) qs.push({ key: "pressEurope", q: "How far can you go in Europe?", opts: ["All the way", "We'll enjoy every game", "The league comes first", "No comment"] });
  /* (1.2.562) academy-only: no questions about signing other clubs' players; the window questions are about your own graduates */
  if ((JAN.includes(G.week) || G.week < 2)) qs.push(G.acadOnly ? { key: "pressSign", q: "Will you bring any of your old academy players home this window?", opts: ["If the right one wants to come home", "We back the lads we have", "No comment"] }
    : { key: "pressSign", q: "Will you strengthen the squad this window?", opts: ["Yes: the money is there", "We're happy with what we have", "No comment"] });
  const kid = c.squad.map(P).filter(p => p.age <= 21 && !p.acad && (p.s.app || 0) >= 5).sort((a, b) => b.pot - a.pot)[0];
  // A youngster who's already among the best in the side gets a different question: can you keep him?
  if (kid && r20(kid.ovr) >= teamAvg20(c) + 1) qs.push({ key: "pressKidStar", q: `${kid.name} is ${kid.age} and already one of the best in the league. Can you keep him?`, body: `Rated ${r20(kid.ovr)}, ${kid.s.app} games this season. The big clubs are said to be watching.`,
    opts: ["He's going nowhere", "He's happy here, and we'll look after him", "If someone pays a record fee, we'll listen", "No comment"], data: { pid: kid.id } });
  else if (kid) qs.push({ key: "pressKid", q: `Everyone's talking about ${kid.name}. Is he the real deal?`, body: `${kid.age}, ${kid.s.app} games this season.`, opts: ["He'll be a star", "He has a lot still to learn", "Let's not put pressure on him", "No comment"], data: { pid: kid.id } });
  if (G.myRes && G.myRes.length >= 3 && G.myRes.slice(-3).every(r => r.res === "L") && !(f.length === 5 && pts <= 4)) qs.push({ key: "pressSlump", q: "Three defeats in a row: what's going wrong?", opts: ["It's a blip; we'll bounce back", "Changes are coming", "No comment"] });
  if (G.owner && G.owner.wealth > 50e6) qs.push({ key: "pressMoney", q: "Will you put more of your own money in?", opts: ["Whatever it takes", "When it's needed", "The club has to pay its way", "No comment"] });
  const rival = G.clubs.find(x => !x.gone && !isMine(x) && x.own && x.lg === c.lg && OWNER_STYLES[x.own.style].media >= 3);
  if (rival) qs.push({ key: "pressRival", q: `${rival.own.name} of ${rival.name} calls your club "a vanity project"`, opts: ["Fire back", "Rise above it"], data: { club: rival.id } });
  if (G.sTrust && G.sTrust.rel < 35) qs.push({ key: "pressTrust", q: "The supporters' trust says you don't listen", opts: ["Promise to meet them", "Ignore it"] });
  // The questions owners get at real press conferences.
  const nf = typeof nextFixture === "function" ? nextFixture() : null, opp = nf ? CL(nf.h === c.id ? nf.a : nf.h) : null;
  if (opp && nf.w === G.week && isDerby(c, opp)) qs.push({ key: "pressDerby", q: `It's ${opp.name} this weekend. What's your message to the fans?`, opts: ["We owe them a win", "We respect them, but we'll be ready", "It's three points like any other", "No comment"], data: { opp: opp.id } });
  // (1.2.110) Your side's level worked out once (it was being worked out again for every player in the game: a long freeze).
  const ta = teamAvg20(c), target = G.acadOnly ? (R() < .25 ? pick(Object.values(G.players).filter(p => acadBack(p) && p.club >= 0 && p.age <= 31 && r20(p.ovr) >= ta && (!CL(p.club).gone || CL(p.club).abroad))) || null : null)
    : Object.values(G.players).find(p => p.club >= 0 && p.club !== c.id && p.age <= 27 && r20(p.ovr) >= ta + 2 && R() < .002 && (!CL(p.club).gone || CL(p.club).abroad) && willJoin(p, c));
  if (target && (windowOpen() || G.week >= JAN[0] - 3)) qs.push(G.acadOnly ? { key: "pressLink", q: `Reports say ${target.name}, who came through your academy, wants to come home from ${CL(target.club).name}. Any truth in it?`, opts: ["He's one of ours: the door's always open", "I don't talk about other clubs' players", "No comment"], data: { pid: target.id } }
    : { key: "pressLink", q: `Reports link you with ${target.name} of ${CL(target.club).name}. Any truth in it?`, opts: ["We admire him, and we're ambitious", "I don't talk about other clubs' players", "No comment"], data: { pid: target.id } });
  const want = c.squad.map(P).find(p => p.req || p.unsettled >= 3);
  if (want) qs.push({ key: "pressWant", q: `${want.name} wants to leave. Will you let him go?`, opts: ["Nobody leaves on the cheap", "We'll sit down with him and talk", "If the right offer comes, yes", "No comment"], data: { pid: want.id } });
  const inj = c.squad.map(P).filter(p => p.inj && !p.acad).length;
  if (inj >= 5) qs.push({ key: "pressInj", q: `You've got ${inj} players injured. Is the squad deep enough?`, opts: [G.acadOnly ? "The academy lads will step up" : "We'll add cover", "We have the players to cope", "No comment"] });
  const last = (G.myRes || []).slice(-1)[0];
  if (last && last.w >= G.week - 1 && last.res === "L" && last.ga - last.gf <= 1) qs.push({ key: "pressRef", q: `Your manager was furious with the referee. Do you back ${pr(mgr(), "him")}?`, opts: ["The decisions cost us the game", "We'll be writing to the league", "We move on: no excuses", "No comment"] });
  if (c.mood < 30) qs.push({ key: "pressProtest", q: "Supporters protested outside the ground. What's your response?", opts: ["I hear them, and I'll put it right", "I'll meet the trust this week", "The plan won't change", "No comment"] });
  const expiring = c.squad.map(P).filter(p => !p.acad && p.yrs <= 1 && !p.loan).sort((a, b) => b.ovr - a.ovr)[0];
  if (expiring && r20(expiring.ovr) >= teamAvg20(c)) qs.push({ key: "pressContract", q: `${expiring.name} is into the last year of his contract. Will he sign a new one?`, opts: ["Talks are going well", "We want him to stay, and he knows it", "No player is bigger than the club", "No comment"], data: { pid: expiring.id } });
  if ((G.loans || []).length || c.cash < 0) qs.push({ key: "pressDebt", q: "The club's debts are rising. Should supporters be worried?", opts: ["The finances are under control", "We're investing for the future", "No comment"] });
  if (G.inbox.some(m => m.key === "poach" && !m.done)) qs.push({ key: "pressPoach", q: "Another club wants to talk to one of your staff. Will you stand in the way?", opts: ["They're going nowhere", "We won't stand in anyone's way"] });
  const cupRun = Object.values(G.cups || {}).some(K => K.win == null && (K.alive || []).includes(c.id) && K.round >= 3);
  if (cupRun) qs.push({ key: "pressCup", q: "Is the cup run a distraction from the league?", opts: ["We want to win it", "We'll take it game by game", "The league comes first", "No comment"] });
  if (R() < .3) qs.push({ key: "pressSell", q: "There are rumours you're looking to sell the club. True?", opts: ["The club is not for sale", "I'm here for the long run", "I'd always listen to the right offer", "No comment"] });
  if (c.fac.acad.lvl >= 4) qs.push({ key: "pressAcad", q: "What's the long-term plan for the academy?", opts: ["Our own players are the future", G.acadOnly ? "Our own, and our old boys coming home" : "A mix of our own and the best we can sign", "The first team comes first", "No comment"] });
  // Vary them: nothing asked again within about twenty weeks (the five-year question once a season).
  const seen = G.pressSeen ||= {}, now = G.year * 100 + G.week, fresh = qs.filter(q => !seen[q.key] || now - seen[q.key] >= (q.key === "pressAmb" ? 100 : 20));
  const q = fresh.length ? pick(fresh) : null; if (q) seen[q.key] = now; return q;
}
DECIDE.pressSack = (m, i) => { if (i === 0) { trust("manager", 8, "appreciates your public backing.", "Your public backing"); moodHit(my(), -1); } if (i === 1) { trust("manager", -7, "didn't like being put under pressure in public.", "Being put under pressure in public"); moodHit(my(), 2); } if (i === 2) bumpMedia(-1); };
DECIDE.pressUp = (m, i) => { if (i === 0) { moodHit(my(), 4); G.hype = (G.hype || 0) + 1; bumpMedia(2); } };
DECIDE.pressPrice = (m, i) => { const c = my(); if (i === 0) { c.prices.ticket = ticketRef(c); moodHit(c, 5); } if (i === 1) { moodHit(c, -3); investorMood("pe", 3); } };
DECIDE.pressStar = (m, i) => { const p = G.players[m.data.pid]; if (!p) return; if (i === 0) { p.keep = true; moodHit(my(), 2); } else if (i === 1) { moodHit(my(), 1); p.bond = (p.bond || 0) + 1; p.unsettled = Math.max(0, (p.unsettled || 0) - 2); } else if (i === 2) { moodHit(my(), -3); investorMood(null, 1); } };
DECIDE.pressGround = (m, i) => { if (i === 0) { moodHit(my(), 2); bumpMedia(2); G.promise = { kind: "ground", y: G.year }; } else if (i === 1) moodHit(my(), 1); else if (i === 2) moodHit(my(), -1); };
DECIDE.pressNewGround = (m, i) => { if (i === 0) { moodHit(my(), 2); bumpMedia(1); } };
/* (1.2.142) The streaming service pays for the access, and the series brings new supporters (about 8%, at least 25). */
const DOCU_FEE = { 1: 4e6, 2: 1.5e6, 3: 600000, 4: 300000, 5: 150000, 6: 60000, 7: 25000 };
DECIDE.pressDocu = (m, i) => { if (i === 0) { const c = my(), fee = DOCU_FEE[c.tier] || 25000;
  G.docu = G.year; bumpMedia(18); earn("media", fee); trust("manager", -4, "isn't keen on the cameras.", "The documentary cameras");
  news(`A documentary crew will follow the club all season. The streaming service pays ${money(fee)}; the series airs after the season, and should win the club new supporters.`, true); } };
// (1.2.143) The series airs once the season's over: the new supporters it brings (about 8% more, at least 25), counted.
/* How many it wins depends on the season it shows: about 8% more supporters plus 40 for a middling one, nearly twice that
   for a promotion, half for a relegation (a small club gains most, relative to its size). */
/* (1.2.173) The stories that make a series a hit: trophies won in the season (a European one, or two or more), or a
   surprise cup run (a semi-final or better, knocking out a side from a higher division on the way). */
function docuStory(c, y) {
  const won = (c.trophies || []).filter(t => t[0] === y).map(t => t[1]), EU = new Set(Object.values(CONT).map(D => D.name)), eu = won.find(n => EU.has(n));
  const n = won.length, multi = n >= 4 ? "a quadruple" : n === 3 ? "a treble" : n === 2 ? "a double" : "";
  let cup = "";
  for (const [k, K] of Object.entries(G.cupsLast || {})) { const mine = (K.log || []).filter(l => l.h === c.id || l.a === c.id); if (!mine.length) continue;
    const far = mine.some(l => /Semi|Final/.test(l.r)), gk = mine.some(l => l.w === c.id && CL(l.w === l.h ? l.a : l.h).tier < c.tier);
    const gk2 = mine.some(l => l.w === c.id && (o => o.tier === 1 && o.tier < c.tier - 1)(CL(l.w === l.h ? l.a : l.h)));  // (1.2.637) a Premier side beaten from two or more divisions below: giant-killing; otherwise upsets
    if (far && gk) { cup = K.win === c.id ? `${gk2 ? "a giant-killing run" : "a run of cup upsets"} to win the ${CUP_DEF[k].name}` : `a surprise run to the ${CUP_DEF[k].name} ${mine.some(l => l.r === "Final") ? "final" : "semi-finals"}`; break; } }
  const bits = [multi && `${multi} (${won.join(", ")})`, eu && !multi && `winning the ${eu}`, eu && multi && `European glory`, cup].filter(Boolean);
  return bits.length ? { text: bits.join(" and "), k: (n >= 2 ? .3 * (n - 1) : 0) + (eu ? .5 : 0) + (cup ? .4 : 0) } : null;
}
function docuAirs(y = G.year, r = null, up = false, down = false) { const c = my(); if (!c || G.docu !== y || G.docuAired === y) return; G.docuAired = y;
  const st = docuStory(c, y);
  const k = (up ? 1.8 : down ? .5 : r && r.size > 1 ? .6 + (1 - (r.pos - 1) / (r.size - 1)) * .8 : 1) + (st ? st.k : 0), gain = Math.max(10, Math.round((c.fans * .08 + 40) * k)); c.fans += gain; bumpMedia(4);
  const how = st ? `${st.text}${up ? ", and promotion," : ""} made it a huge hit` : up ? "a promotion season made for great television" : down ? "a relegation season was hard viewing" : r ? (k >= 1.1 ? `a ${ord(r.pos)}-place finish made it a good watch` : k >= .85 ? `a ${ord(r.pos)}-place finish` : `a ${ord(r.pos)}-place finish didn't win many over`) : "";
  addMsg({ type: "info", title: `The documentary airs: ${gain.toLocaleString("en-GB")} new supporters`, body: `The streaming series about ${c.name}'s ${seasonLabel(y)} season has gone out${how ? ` (${how})` : ""}. It won the club about ${gain.toLocaleString("en-GB")} new supporters (${c.fans.toLocaleString("en-GB")} now).` });
  news(`The documentary series airs: about ${gain.toLocaleString("en-GB")} new supporters for ${c.name}.`, true);
  // (1.2.172) A huge hit (a promotion, or a finish near the top) and they want a second series straight away, for more money.
  if (up || st || k >= 1.3) { const fee = Math.round((DOCU_FEE[c.tier] || 25000) * 1.5 / 1000) * 1000;
    addChoice("docuAgain", "The streaming service wants another series", `The ${seasonLabel(y)} series was a huge hit${st ? ` (${st.text})` : ""}, and they want to film again this season. They'd pay ${money(fee)}, half as much again as a first series at this level. More new supporters when it airs; the manager won't be pleased to have the cameras back.`, ["Let them film", "Decline"], { fee }, 0); } }
DECIDE.docuAgain = (m, i) => { if (i !== 0 || G.docu === G.year) return; const fee = m.data.fee;
  G.docu = G.year; bumpMedia(12); earn("media", fee); trust("manager", -5, "is fed up with the cameras.", "The documentary cameras");
  news(`The documentary crew are back for a second series. The streaming service pays ${money(fee)}.`, true); };
DECIDE.pressAmb = (m, i) => { if (i === 0) { bumpMedia(5); moodHit(my(), 3); investorMood(null, 2); G.hype = (G.hype || 0) + 1; } };
// Your head of recruitment asked about a suggested player while the window was shut.
DECIDE.recAsk = (m, i) => { const p = G.players[m.data.pid], s = staffOf("recruit"); const x = sugg().find(y => y.id === m.data.pid); if (!p || !s) return;
  if (i === 0) { if (p.club >= 0 && p.club !== G.club && !p.toMe) { agreeIncoming(p, m.data.fee, m.data.wage, s); G.sugg = sugg().filter(y => y.id !== p.id); trust("recruit", 2, null, "Your tips"); } }
  else if (i === 1) { if (m.data.pre && preContractOK(p)) { const a = playerAppeal(p, m.data.preW); if (a.score >= a.pr.thr) { agreePre(p, m.data.preW, s); G.sugg = sugg().filter(y => y.id !== p.id); news(`${s.name} gets the pre-contract done: ${p.name} joins on a free in the summer.`, true); } else { if (x) x.wait = true; news(`${p.name} won't sign a pre-contract with you. ${s.name} will try again when the window opens.`); } }
    else if (x) { x.wait = true; news(`${s.name} will go after ${p.name} when the window opens.`); } }
  else G.sugg = sugg().filter(y => y.id !== p.id); };
DECIDE.pressDrop = (m, i) => { if (i === 0) { moodHit(my(), 2); G.hype = (G.hype || 0) + 1; } if (i === 1) { moodHit(my(), 1); trust("manager", 2, null, "Your public backing"); } };
DECIDE.pressTitle = (m, i) => { if (i === 0) { bumpMedia(4); moodHit(my(), 3); G.hype = (G.hype || 0) + 1; } };
DECIDE.pressEurope = (m, i) => { if (i === 0) { bumpMedia(3); moodHit(my(), 2); } else if (i === 1) moodHit(my(), 1); else if (i === 2) { moodHit(my(), -1); trust("manager", 1, null, "Your public backing"); } };
DECIDE.pressSign = (m, i) => { if (G.acadOnly) { if (i === 0) moodHit(my(), 1.5); else if (i === 1) { moodHit(my(), 1); trust("youth", 2, null, "Backing the academy lads in public"); } return; } if (i === 0) { moodHit(my(), 3); G.hype = (G.hype || 0) + 1; } if (i === 1) moodHit(my(), -2); };
DECIDE.pressKid = (m, i) => { const p = G.players[m.data.pid]; if (!p) return; if (i === 0) { bumpMedia(2); moodHit(my(), 2); if (R() < .25) { p.unsettled = Math.max(p.unsettled || 0, 4); p.unsW = "the press attention after you talked him up"; } } else if (i === 1) trust("manager", 1, null, "Your public backing"); else if (i === 2) trust("youth", 2, null, "Protecting a youngster in public"); };
// The young star: keep him (he hears it; a raise may follow), look after him (calms him), or open the door to offers.
DECIDE.pressKidStar = (m, i) => { const p = G.players[m.data.pid]; if (!p) return;
  if (i === 0) { p.keep = true; moodHit(my(), 3); bumpMedia(2); }
  else if (i === 1) { moodHit(my(), 1); p.bond = (p.bond || 0) + 1; p.unsettled = Math.max(0, (p.unsettled || 0) - 2); }
  else if (i === 2) { moodHit(my(), -4); investorMood(null, 1); p.unsettled = Math.max(p.unsettled || 0, 3); p.unsW = "you let it be known he could go for a record fee"; news(`Clubs take note: ${p.name} could be available for a record fee.`); } };
DECIDE.pressSlump = (m, i) => { if (i === 0) { moodHit(my(), 1); trust("manager", 3, null, "Your public backing"); } if (i === 1) { moodHit(my(), 2); trust("manager", -5, "didn't like hearing that changes are coming.", "Being put under pressure in public"); } };
DECIDE.pressMoney = (m, i) => { if (i === 0) { moodHit(my(), 4); G.hype = (G.hype || 0) + 1; } else if (i === 1) moodHit(my(), 1); else if (i === 2) moodHit(my(), -2); };
DECIDE.pressDerby = (m, i) => { if (i === 0) { moodHit(my(), 2); G.hype = (G.hype || 0) + 1; } else if (i === 1) moodHit(my(), 1); else if (i === 2) moodHit(my(), -1); };
DECIDE.pressLink = (m, i) => { if (i === 0) { bumpMedia(3); moodHit(my(), 2); const p = G.players[m.data.pid]; if (p && p.club >= 0) { const x = CL(p.club); if (x && !isMine(x) && R() < .3) { p.unsettled = Math.max(p.unsettled || 0, 3); p.unsW = `you played up the link with ${x.name}`; } } } };
DECIDE.pressWant = (m, i) => { const p = G.players[m.data.pid]; if (!p) return; if (i === 0) { p.unsettled = (p.unsettled || 0) + 1; if (!p.unsW) p.unsW = "you told the press nobody leaves on the cheap"; moodHit(my(), 1); } else if (i === 1) { p.unsettled = Math.max(0, (p.unsettled || 0) - 1); p.bond = (p.bond || 0) + .5; } else if (i === 2) { p.list = true; p.unsettled = Math.max(0, (p.unsettled || 0) - 2); news(`${p.name} is transfer-listed after your comments.`); } };
DECIDE.pressInj = (m, i) => { if (i === 0) moodHit(my(), 1); else if (i === 1) trust("manager", 1, null, "Your public backing"); };
DECIDE.pressRef = (m, i) => { if (i === 0) { moodHit(my(), 2); trust("manager", 3, null, "Your public backing"); if (R() < .3) { bumpMedia(3); investorMood(null, -1); news("The FA warns the club about your comments on the referee."); } } else if (i === 1) { moodHit(my(), 1); trust("manager", 2, null, "Your public backing"); } };
DECIDE.pressProtest = (m, i) => { if (i === 0) { moodHit(my(), 5); trustRel(4); G.promise = { kind: "fans", y: G.year }; } else if (i === 1) { moodHit(my(), 2); trustRel(6, "You promise the trust a meeting."); } else if (i === 2) { moodHit(my(), -3); trustRel(-4); } };
DECIDE.pressContract = (m, i) => { const p = G.players[m.data.pid]; if (!p) return; if (i === 0) moodHit(my(), 1); else if (i === 1) { moodHit(my(), 1); p.bond = (p.bond || 0) + .5; } else if (i === 2 && R() < .4) { p.unsettled = Math.max(p.unsettled || 0, 2); p.unsW = "what you told the press about his contract"; } };
DECIDE.pressDebt = (m, i) => { if (i === 0) investorMood(null, 1); else if (i === 1) { moodHit(my(), 1); investorMood(null, -1); } };
DECIDE.pressPoach = (m, i) => { if (i === 0) moodHit(my(), 1); };
DECIDE.pressCup = (m, i) => { if (i === 0) { moodHit(my(), 2); G.hype = (G.hype || 0) + 1; } else if (i === 1) moodHit(my(), 1); else if (i === 2) { moodHit(my(), -1); trust("manager", 1, null, "Your public backing"); } };
DECIDE.pressSell = (m, i) => { if (i === 0) { moodHit(my(), 2); trustRel(2); } else if (i === 1) { moodHit(my(), 3); trustRel(3); } else if (i === 2) { moodHit(my(), -3); investorMood(null, 2); } };
DECIDE.pressAcad = (m, i) => { if (i === 0) { moodHit(my(), 1); trust("youth", 3, null, "Backing the academy in public"); } else if (i === 1) { moodHit(my(), 1); trust("youth", 1, null, "Backing the academy in public"); } else if (i === 2) trust("youth", -2, null, "Putting the first team ahead of the academy"); };
// Firing back starts a feud: the next game against them is a grudge match (and three feuds make a lasting rivalry).
// It plays well with the supporters and the press, less so with investors. Rising above it is the reverse.
DECIDE.pressRival = (m, i) => { const f = ((my().feud ||= {})[m.data.club] ||= { n: 0 });
  if (i === 0) { bumpMedia(4); moodHit(my(), 2); investorMood(null, -1); f.n++; f.g = true; news(`Your next game against ${CL(m.data.club).name} is a grudge match.${f.n === 3 ? " It's a full-blown rivalry now: every meeting will be." : ""}`); }
  else { investorMood(null, 1); moodHit(my(), -1); } };
// After a grudge match, the press want your reaction.
DECIDE.pressGrudge = (m, i) => { const f = (my().feud || {})[m.data.club]; const won = m.data.res === "W";
  if (won && i === 1) { moodHit(my(), 3); bumpMedia(3); investorMood(null, -1); if (f) { f.n++; if (f.n === 3) news(`That's it: ${CL(m.data.club).name} are now your club's bitter rivals.`, true); } }
  else if (won) { moodHit(my(), 1); investorMood(null, 1); }
  else if (i === 1) { moodHit(my(), 1); bumpMedia(2); if (f) f.n++; }
  else { investorMood(null, 1); bumpMedia(1); } };
DECIDE.pressTrust = (m, i) => { if (i === 0) trustRel(8, "You promise the trust a meeting."); else { trustRel(-6); moodHit(my(), -2); } };

// An academy player who's stopped improving wants to leave: let him go, or the youth manager tries to talk him round.
DECIDE.acadLeave = (m, i) => { const p = G.players[m.data.pid], c = my(); if (!p || p.club !== c.id || !p.acad) return;
  if (i === 0) { acadLeave(p, c); return; }
  const y = staffOf("youth"), ok = R() < (y ? .35 + staffAvg(y) / 200 : .25);
  if (ok) { p.stayY = G.year; news(`${y ? y.name : "The coaches"} talk${y ? "s" : ""} ${p.name} round: he'll give it another year.`); }
  else { news(`${p.name} can't be persuaded.`); acadLeave(p, c); } };
// A foreign player wants to go home: sell him to the club in his country, or try to keep him (he may sulk).
DECIDE.homeGo = (m, i) => { const p = G.players[m.data.pid], to = CL(m.data.to), c = my(); if (!p || p.club !== c.id) return;
  if (i === 0 && to) { const fee = Math.round(valueOf(p) * .8 / 1000) * 1000; logMove("out", p, { club: to.name, fee, wage: p.wage, by: "you" }); NEXT_FEE = fee; moveTo(p, to); p.wage = aiWage(p, to); p.yrs = boughtYears(p, to); earn("sales", fee); news(`${p.name} goes home to ${to.name} for ${money(fee)}.`, true); return; }
  if (R() < .5) news(`${p.name} agrees to stay for now.`); else { p.unsettled = Math.max(p.unsettled || 0, 10); p.unsW = "you wouldn't let him go home"; news(`${p.name} is unhappy at being kept from going home.`, true); } };
// Away days (see club.js): helping supporters travel, and refunds after a heavy away defeat.
DECIDE.awayHelp = (m, i) => { const c = my(), k = fanCare(c);
  if (i === 0) { spend("travel", m.data.cost); moodHit(c, 2.5 * k); trustRel(6); news("The club pays for supporters' coaches to the away game. The trust is delighted."); }
  else if (i === 1) { spend("travel", Math.round(m.data.cost / 2)); moodHit(c, 1.2 * k); trustRel(3); }
  else { moodHit(c, -1.2 * k); trustRel(-4); } };
DECIDE.awayRefund = (m, i) => { const c = my(), k = fanCare(c);
  if (i === 0) { spend("refunds", m.data.cost); moodHit(c, 3 * k); trustRel(8); bumpMedia(2); news("The club refunds the travelling supporters after the heavy defeat. It goes down well."); }
  else moodHit(c, -1 * k); };

DECIDE.relayAsk = (m, i) => { const S = my().fac.stadium; if (i === 0 && S.own && !S.relay) relayPitch(m.data.type || S.ptype || "grass"); };

/* ---------- praise and criticism ----------
   On an achievement card you can congratulate whoever it's about: privately (it means more to them) or in the press
   (the supporters and the papers like it too). After a bad defeat or a poor run you get the chance to say something:
   about the players or the manager, in public or in private. Criticism can light a fire or start a sulk. */
const PRAISE_HOW = { private: "privately", press: "in the press" };
function praiseTargets(m) {
  const w = m.who || {}, out = [], p = w.pid != null ? G.players[w.pid] : null;
  if (p && p.club === G.club) out.push({ t: "p", l: p.name });
  if (w.role && staffOf(w.role)) out.push({ t: "s:" + w.role, l: staffOf(w.role).name });
  if (w.team) out.push({ t: "team", l: "The players" });
  return out;
}
function praiseDo(id, t, how) {
  const m = G.inbox.find(x => x.id === id); if (!m || (m.praised ||= {})[t]) return;
  const c = my(), pub = how === "press"; let say = "";
  if (t === "p") { const p = G.players[m.who.pid]; if (!p || p.club !== G.club) return;
    // A word from the owner settles him: less likely to want away (his bond with you), and any grievance eases.
    p.bond = Math.min(6, (p.bond || 0) + (pub ? 1 : 2)); p.unsettled = Math.max(0, (p.unsettled || 0) - (pub ? 1 : 3)); if (!pub && p.payGrudge) p.payGrudge--;
    if (pub) { moodHit(c, 1); bumpMedia(1); }
    // A young player praised in public can get carried away.
    const giddy = pub && p.age <= 21 && R() < .2; if (giddy) { p.unsettled = Math.max(p.unsettled || 0, 2); p.unsW = "your public praise went to his head"; }
    say = pub ? (giddy ? `The headlines went to ${p.name}'s head a little: he's been distracted in training.` : `${p.name} enjoyed the headlines, and the supporters loved it.`) : `${p.name} was touched you called him personally.`; }
  else if (t === "team") { c.morale = clamp(c.morale + (pub ? 2 : 3), 20, 95); if (pub) { moodHit(c, 2); bumpMedia(1); }
    say = pub ? "The players read every word. The dressing room is buzzing." : "You went into the dressing room to thank the players. They won't forget it."; }
  else if (t.startsWith("s:")) { const role = t.slice(2), st = staffOf(role); if (!st) return;
    trust(role, pub ? 3 : 5, null, pub ? "Your public praise" : "Your congratulations");
    if (pub) { moodHit(c, 1); bumpMedia(1); st.praised = G.year * 100 + G.week; }
    say = pub ? `${st.name} appreciated the public credit. Other clubs will have read it too.` : `${st.name} appreciated the personal thanks.`; }
  m.praised[t] = how; (m.praiseSay ||= []).push(say); news(say);
}

/* (1.2.547) Talk to one of your players: congratulate him on his form, privately (it means more to him) or in the press
   (the supporters like it too, but a young player can get carried away). His form is his last five match ratings
   (three at least); once every six weeks for each player. */
const FORM_GOOD = 7, TALK_GAP = 6;
const recentForm = p => p && (p.rf || []).length >= 3 ? Math.round(avg(p.rf) * 100) / 100 : null;
const talkedLately = p => p.talkW && G.year * 100 + G.week - p.talkW < TALK_GAP;
const formTalkOK = p => p && p.club === G.club && recentForm(p) >= FORM_GOOD && !talkedLately(p);
function formTalk(id, how) {
  const p = G.players[id]; if (!formTalkOK(p)) return; const c = my(), pub = how === "press";
  p.talkW = G.year * 100 + G.week;
  p.bond = Math.min(6, (p.bond || 0) + (pub ? 1 : 2)); p.unsettled = Math.max(0, (p.unsettled || 0) - (pub ? 1 : 2)); if (!pub && p.payGrudge) p.payGrudge--;
  if (pub) { moodHit(c, 1); bumpMedia(1); }
  const giddy = pub && p.age <= 21 && R() < .2; if (giddy) { p.unsettled = Math.max(p.unsettled || 0, 2); p.unsW = "your public praise went to his head"; }
  p.talkSay = giddy ? `You praised ${p.name}'s form in the press, and it went to his head a little: he's been distracted in training.`
    : pub ? `You told the press how well ${p.name} is playing. He enjoyed the headlines, and the supporters loved it.`
    : `You called ${p.name} to congratulate him on his form. He was touched.`;
  news(p.talkSay);
}
function formTalkBox(p) {
  if (!p || p.club !== G.club) return ""; const f = recentForm(p), n = (p.rf || []).length;
  const head = `<p class="small"><b>His form:</b> ${f == null ? "not enough games yet to judge (three or more)" : `an average rating of ${f.toFixed(2)} over his last ${n} games${f >= 7.5 ? ", excellent" : f >= FORM_GOOD ? ", good" : ""}`}.</p>`;
  if (talkedLately(p)) return `<div class="sugg">${head}<p class="small muted">${esc(p.talkSay || "You spoke to him recently.")} You can talk to him again in a few weeks.</p></div>`;
  if (f != null && f >= FORM_GOOD) return `<div class="sugg">${head}<b class="small">Congratulate him on his form</b>
    <div class="row" style="margin-top:6px"><button class="btn sm" data-act="formtalk" data-id="${p.id}" data-how="private">Privately</button><button class="btn sm" data-act="formtalk" data-id="${p.id}" data-how="press">In the press</button></div>
    <p class="small muted">Privately means more to him. In the press the supporters enjoy it too, but a young player can get carried away.</p></div>`;
  return `<div class="sugg">${head}<p class="small muted">When he's playing well (an average of ${FORM_GOOD.toFixed(1)} or better), you can congratulate him.</p></div>`;
}

/* A bad result or a bad run: do you say something? At most once every six weeks. */
function ventWeek(c) {
  if (G.phase !== "season" && G.phase !== "playoffs") return;
  const res = (G.myRes || []).filter(r => r.comp && r.comp !== "F"), from = G.ventN && G.ventN.y === G.year ? G.ventN.n : res.length;
  const fresh = res.slice(from); G.ventN = { y: G.year, n: res.length };
  if (!fresh.length || (G.ventW && G.year * 100 + G.week - G.ventW < 6) || G.inbox.some(m => m.key === "vent" && !m.done)) return;
  const last = fresh[fresh.length - 1], opp = CL(last.opp), tail = n => res.slice(-n);
  let why = null;
  if (last.res === "L" && last.ga - last.gf >= 3) why = `A ${last.gf}–${last.ga} hammering ${last.home ? "at home to" : "at"} ${opp.name}.`;
  else if (last.res === "L" && isDerby(c, opp)) why = `Beaten ${last.gf}–${last.ga} by ${opp.name}, of all teams.`;
  else if (last.res === "L" && (opp.tier > c.tier || teamAvg20(opp) <= teamAvg20(c) - 2)) why = `A ${last.gf}–${last.ga} defeat to ${opp.name}, a side we should be beating.`;
  else if (res.length >= 3 && tail(3).every(r => r.res === "L")) why = `Three defeats in a row.`;
  else if (res.length >= 6 && tail(6).every(r => r.res !== "W")) why = `${tail(6).filter(r => r.res === "D").length ? "Six games without a win" : "Six defeats in a row"}.`;
  if (!why) return;
  G.ventW = G.year * 100 + G.week;
  const m = staffOf("manager"), k = ["pp", "pv", ...(m ? ["mp", "mv"] : []), "no"];
  const L = { pp: "Criticise the players in the press", pv: "Have a private word with the players", mp: `Criticise ${m ? m.name : "the manager"} in the press`, mv: `Have a private word with ${m ? m.name : "the manager"}`, no: "Say nothing" };
  addChoice("vent", "Say something about that?", `${why} Reporters want your reaction, and the dressing room is waiting to see what you do. Public words carry further, and cut deeper.`, k.map(x => L[x]), { k }, k.length - 1);
}
DECIDE.vent = (m, i) => {
  const c = my(), k = m.data.k[i], M = staffOf("manager"), mot = M && M.at ? M.at.mot : 40, xi = pickXI(c).map(o => o.p).filter(p => !p.acad).sort((a, b) => b.age - a.age);
  let title = "", body = "";
  if (k === "pp") { moodHit(c, 1); bumpMedia(1); trust("manager", -2, null, `Criticising ${pr(M, "his")} players in public`);
    if (R() < .45 + mot / 400) { c.morale = clamp(c.morale + 6, 20, 95); title = "The players respond"; body = "Your words stung, and the squad have trained with a point to prove. The supporters liked the honesty."; }
    else { c.morale = clamp(c.morale - 4, 20, 95); const hurt = xi.slice(0, 2); for (const p of hurt) { p.unsettled = Math.max(p.unsettled || 0, 3); p.unsW = "you criticised the players in public"; p.bond = (p.bond || 0) - 1; }
      title = "The dressing room isn't happy"; body = `Senior players resent being criticised in public${hurt.length ? `: ${hurt.map(p => p.name).join(" and ")} took it personally` : ""}. The supporters liked the honesty, though.`; } }
  else if (k === "pv") { if (R() < .6 + mot / 400) { c.morale = clamp(c.morale + 4, 20, 95); title = "A word in the dressing room"; body = "The players took it on board. There's a sharper edge in training."; }
    else { title = "A word in the dressing room"; body = "The players listened politely. Hard to say it changed much."; } }
  else if (k === "mp") { moodHit(c, 2); bumpMedia(2); trust("manager", -10, "is angry at being criticised in public.", "Being criticised in public");
    if (R() < .3) { c.morale = clamp(c.morale + 3, 20, 95); title = `${M ? M.name : "The manager"} answers back on the pitch`; body = `Stung by your words, ${pr(M, "he")}'s driven the players hard all week. The supporters approve of you holding ${pr(M, "him")} to account.`; }
    else { c.morale = clamp(c.morale - 2, 20, 95); title = "Tension at the top"; body = `${M ? M.name : "The manager"} is furious at being called out in public, and the players can feel the tension. The supporters approve of you holding ${pr(M, "him")} to account.`; } }
  else if (k === "mv") { trust("manager", -3, null, "A private warning");
    if (R() < .5 + mot / 300) { c.morale = clamp(c.morale + 3, 20, 95); title = "Message received"; body = `${M ? M.name : "The manager"} took your private warning seriously, and has made changes in training.`; }
    else { title = "Message received"; body = `${M ? M.name : "The manager"} heard you out. ${pr(M, "He")} thinks it's a blip.`; } }
  if (title) addMsg({ type: "info", title, body });
};

/* ---------- summer stories (1.2.218) ----------
   Off the pitch over the summer, at every club: one story at most per player a year. Some come back better for the
   work they put in, some worse for doing none, some hurt, overweight or in trouble. Your own players' stories make the
   news (the bigger ones the inbox), and stay on their card for the season ("This summer: ..."). */
// Weeks short of fitness into the season (on top of the eight pre-season weeks).
const SUM_K = .45;  // about one or two stories a club a summer (the tournament aside)
const SUM_WEEKS_UNFIT = { lazy: 3, heavy: 5, tour: 2, grief: 3 };
// Weeks out from the end of the season: how much of pre-season and the season he misses.
const outFor = w => (w += G.phase === "summer" ? G.week : 0) <= SUMMER_WEEKS ? `misses ${w >= SUMMER_WEEKS - 1 ? "all" : "much"} of pre-season` : `misses pre-season and about ${w - SUMMER_WEEKS} week${w - SUMMER_WEEKS > 1 ? "s" : ""} of the season`;
// (1.2.220) mineOnly: just your players (a one-off in an old save); off: pre-season weeks already gone.
// (1.2.231) What a summer story moved, for the player card: the rating, any one or two attributes, and the potential (arrow only).
const sumSnap = p => ({ o: r20(p.ovr), pot: Math.round(p.pot), at: Object.fromEntries(Object.entries(p.at).map(([k, v]) => [k, r20(v)])) });
// (1.2.233) A new summer story: the one before goes into his history (p.sums), shown on his card.
const setSum = (p, S) => { if (p.sum && p.sum.y !== S.y) (p.sums ||= []).push(p.sum); p.sum = S; };
function sumMoves(p, b) { if (!b) return []; const m = [], o = r20(p.ovr);
  if (o !== b.o) m.push([ "Rating", b.o, o ]);
  const at = Object.keys(p.at).filter(k => r20(p.at[k]) !== b.at[k]); if (at.length && at.length <= 2) for (const k of at) m.push([ATTR[k], b.at[k], r20(p.at[k])]);
  const dp = Math.round(p.pot) - b.pot; if (dp) m.push(["Potential", 0, dp > 0 ? 1 : -1, true]);
  return m; }
// (1.2.317) No season behind him yet (this summer's youth intake, the scouts' finds): there's no summer break to come back from.
const newThisSummer = p => !(p.prog || []).length;
function summerStories(mineOnly = false, off = 0, k = 1) {
  G.sumRan = true; const Y = G.year + (G.phase === "summer" ? 0 : 1), cup = Y % 4 === 2 ? "the World Cup" : Y % 2 === 0 ? "a summer international tournament" : null;
  const shift20 = (p, d, potK = 1) => { const s = to20(p.ovr), sp = to20(Math.max(p.pot, p.ovr)), ovr = clamp(Math.round(from20(clamp(s + d, 1, 20))), 1, 100), was = p.ovr;
    shiftPlayer(p, ovr - p.ovr); p.pot = clamp(Math.max(p.ovr, Math.round(from20(clamp(sp + d * potK, 1, 20)))), p.ovr, 100); return r20(p.ovr) - r20(was); };
  const unfit = (p, w) => { p.unfit = Math.max(p.unfit || 0, SUMMER_WEEKS - off + w); p.fit = Math.min(p.fit ?? 100, 70); };
  for (const p of Object.values(G.players)) {
    if (p.club < 0 || p.retired || newThisSummer(p)) continue; const c = CL(p.club); if (!c || (c.gone && !c.abroad)) continue;
    const mine = p.club === G.club || (p.loan && p.loan.from === G.club); if (mineOnly && !mine) continue; if (typeof mineOnly === "number" && p.id !== mineOnly) continue; if (mineOnly === "new" && p.sum && p.sum.y === Y) continue; const pr = prefsOf(p, P_FACTORS).top, keen = pr.includes("prest") || pr.includes("fac"), greedy = pr.includes("money");
    const first = p.name.split(" ").slice(-1)[0], he = (t, hi, title) => { if (!mine) return; news(t, hi); addMsg({ type: "info", pid: p.id, title: title || `Over the summer: ${p.name}`, body: t }); }, b4 = mine ? sumSnap(p) : null, note = t => { if (mine) setSum(p, { y: Y, t, m: sumMoves(p, b4) }); };
    // The summer tournament first: the best players are away with their countries.
    if (cup && !p.acad && r20(p.ovr) >= 14 && R() < (r20(p.ovr) >= 16 ? .45 : .15)) {
      unfit(p, SUM_WEEKS_UNFIT.tour); const grew = p.age <= 24 && R() < .5 ? shift20(p, rf(.4, .8)) : 0, hurt = R() < .12 ? ri(4, 10) : 0;
      if (hurt) { p.inj = Math.max(p.inj || 0, 3 - off + hurt); p.injT = p.inj; injSet(p); }
      const t = `played for ${NAT_NAME[p.nat] || "his country"} at ${cup} and is back late and tired${hurt ? `, and carrying an injury (${outFor(p.inj)})` : ""}${grew ? `; the experience has made him a better player (now ${r20(p.ovr)})` : ""}.`;
      note(t[0].toUpperCase() + t.slice(1)); he(`${p.name} ${t}`, !!hurt, `${p.name} back from ${cup}`); continue; }
    const r = R(); let a = 0; const at = x => (a += x * SUM_K * k) > r;
    if (at(.03 * (keen ? 1.6 : 1) * (p.age <= 27 ? 1.3 : p.age >= 32 ? .5 : 1) * (greedy ? .7 : 1))) {  // 1: a summer of hard work
      const d = shift20(p, Math.max(1, rf(.5, 1.5) * clamp((to20(p.ovr) - 2) / 8, .3, 1)), .6); if (d <= 0) continue;  // (1.2.230) at least a point: it used to round away at the lower levels
      note(`Worked hard all summer and came back sharper (+${d}).`); he(`${p.name} has worked hard all summer with a personal trainer and comes back a better player: now rated ${r20(p.ovr)}.`, false, `${p.name} worked hard all summer`); continue; }
    if (at(.025 * (greedy ? 1.5 : 1) * (keen ? .5 : 1))) {  // 2: a summer of nothing
      const d = shift20(p, -rf(.5, 1.2) * clamp((to20(p.ovr) - 2) / 8, .3, 1), .5); unfit(p, SUM_WEEKS_UNFIT.lazy);
      note(`Did nothing all summer: came back worse${d < 0 ? ` (${d})` : ""} and short of fitness.`); he(`${p.name} has done nothing all summer. He's reported back short of fitness and looks a yard off it${d < 0 ? `: now rated ${r20(p.ovr)}` : ""}.`, false, `${p.name} did nothing all summer`); continue; }
    if (at(.006)) {  // 3: hurt on holiday
      const how = pick(["in a jet-ski accident on holiday", "playing in a charity match", "playing five-a-side with friends", "falling down the stairs at home", "in a go-karting crash on holiday", "playing tennis on holiday"]), wks = SUMMER_WEEKS - off - ri(0, 3) + ri(1, 10);
      p.inj = Math.max(p.inj || 0, wks); p.injT = p.inj; injSet(p); note(`Hurt ${how} (${p.injK[0]}): ${outFor(wks)}.`);
      he(`${p.name} was hurt ${how}. He ${outFor(wks)}.`, true, `${p.name} injured on his summer break`); continue; }
    if (at(.012 * (greedy ? 1.5 : 1) * (p.age >= 28 ? 1.3 : 1) * (keen ? .4 : 1))) {  // 4: overweight
      unfit(p, SUM_WEEKS_UNFIT.heavy); note("Came back overweight: a month or more to get fit.");
      if (mine) { moodHit(my(), -1); bumpMedia(1); } he(`${p.name} has come back from the summer overweight. The pictures are all over the papers, and he'll need a month or more to get fit.`, false, `${p.name} back overweight`); continue; }
    if (!p.acad && at(.015 * (keen ? 1.5 : 1))) {  // 5: a specialist coach
      const W = POS_W[p.pos] || {}, k = pick(Object.keys(W).sort((x, y) => W[y] - W[x]).slice(0, 3)), was = p.ovr; p.at[k] = clamp(rh(p.at[k] + rf(5, 10)), 1, 100); setOvr(p); p.pot = Math.max(p.pot, p.ovr);
      note(`Spent the summer with a ${ATTR[k].toLowerCase()} specialist: his ${ATTR[k].toLowerCase()} is much improved.`); he(`${p.name} has spent the summer working with a ${ATTR[k].toLowerCase()} coach, and it shows${r20(p.ovr) > r20(was) ? `: now rated ${r20(p.ovr)}` : ""}.`, false, `${p.name}'s summer with a ${ATTR[k].toLowerCase()} coach`); continue; }
    if (p.age <= 21 && at(.03)) {  // 6: a mentor
      const vet = c.squad.map(P).filter(x => x && x !== p && !x.acad && x.age >= 29 && x.ovr >= p.ovr).sort((x, y) => y.ovr - x.ovr)[0];
      p.pot = potBump(p, p.pot + rf(1, 2.5));
      if (!vet) { note("Spent the summer training one-to-one with a coach: his potential has grown.");  // (1.2.230) no old pro in a young squad: a coach instead
        he(`${p.name} has spent the summer training one-to-one with ${pick(["a former pro", "one of the coaches", "a coach from the national set-up"])}. The coaches think the youngster has more in him than they thought.`, false, `${p.name}'s summer of one-to-one training`); continue; }
      note(`Spent the summer training with ${vet.name}, who has taken him under his wing: his potential has grown.`);
      he(`${vet.name} has taken ${p.name} under his wing over the summer. The coaches think the youngster has more in him than they thought.`, false, `${vet.name} takes ${p.name} under his wing`); continue; }
    if (!p.acad && at(.006 * (greedy ? 1.5 : 1) * (p.age <= 25 ? 1.5 : 1))) {  // 8: trouble off the pitch
      const what = pick(["a nightclub incident", "a fight outside a bar", "a speeding charge", "a row with a photographer on holiday"]);
      if (mine) { note(`In trouble over ${what}.`); addChoice("offField", `${p.name} in trouble off the pitch`, `${p.name} is in the papers over ${what}. The supporters want to know what the club will do.`,
        [`Fine him two weeks' wages (${money(Math.round((p.wage || 0) / 26))})`, "Suspend him for two games", "Deal with it privately"], { pid: p.id, what }, 0);
        }
      else if (R() < .5) p.ban = (p.ban || 0) + 1;
      continue; }
    if (!p.acad && p.age >= 23 && p.age <= 35 && at(.025)) {  // 9: family news
      if (R() < .8) { p.unsettled = 0; p.loy = Math.min(1, loyBase(p) + .04); note("Became a father over the summer."); he(`Congratulations to ${p.name}, who became a father over the summer.`); }
      else { unfit(p, SUM_WEEKS_UNFIT.grief); p.low = Math.max(p.low || 0, SUMMER_WEEKS - off + 6); note("Lost a close family member over the summer: he's missed pre-season."); he(`${p.name} lost a close family member over the summer and has been given time away. He's missed pre-season and may take a while to find his form.`); }
      continue; }
    if (!p.acad && p.age >= 24 && p.age <= 33 && at(.015)) {  // 10: married
      p.loy = Math.min(1, loyBase(p) + .1); p.unsettled = 0; note("Got married over the summer: settled and happy where he is.");
      he(`${p.name} got married over the summer. He says he's settled and happy at ${c.name}.`, false, `${p.name} gets married`); continue; }
    if (!c.abroad && langOf(p.nat) !== "en" && !p.lang && at(.12)) {  // 11: language lessons
      p.lang = true; p.unsettled = 0; p.loy = Math.min(1, loyBase(p) + .05); if (mine) p.bond = Math.min(6, (p.bond || 0) + 1);
      note("Spent the summer learning English: settling in well."); he(`${p.name} has spent the summer having English lessons and is settling in well; his team-mates have noticed.`); continue; }
    if (mine && !p.acad && p.age >= 21 && at(.025)) { note(charityAsk(p, my())); continue; }  // 13: a charity (1.2.582)
    if (at(.01 * (p.age <= 27 ? 2 : 1))) {  // 12: a social media gaffe
      if (mine) { moodHit(my(), -1); bumpMedia(1); note("A social media gaffe over the summer annoyed the supporters.");
        he(`${p.name} has annoyed the supporters with ${pick(["a post mocking a rival club", "a careless post about the club's kit", "liking a post criticising the manager", "a video from a holiday party"])}. He's deleted it and apologised.`, false, `${p.name}'s social media gaffe`); }
      continue; }
  }
  if (!mineOnly) summerAtLeastOne(off);
}
// (1.2.240) Always at least one story at your club a summer: if none came, the dice are rolled again (more generously)
// for your players until one does.
const mineSum = () => { const Y = G.year + (G.phase === "summer" ? 0 : 1); return Object.values(G.players).some(p => p.sum && p.sum.y === Y && (p.club === G.club || (p.loan && p.loan.from === G.club))); };
// (1.2.241) A one-off reroll for your players (those without a story this summer), then at least one.
function summerReroll(off) { summerStories("new", off); summerAtLeastOne(off); }
function summerAtLeastOne(off = 0) { if (G.club == null || mineSum()) return;
  // One player at a time, so it stays one story (not a burst of them).
  const ids = my().squad.filter(id => G.players[id] && !G.players[id].retired).sort(() => R() - .5);
  for (const id of ids) { summerStories(id, off, 3); if (mineSum()) return; }
  summerGood(1); }
/* (1.2.230) A one-off: three good summer stories for your players (a summer of hard work, a specialist coach, a mentor),
   for those who haven't had a story this summer. */
function summerGood(n = 3, kinds0 = null, pool = null) {
  const c = my(), Y = G.year + (G.phase === "summer" ? 0 : 1), done = [];
  const ps = c.squad.map(P).filter(p => p && !newThisSummer(p) && !(p.loan && p.loan.from === c.id) && !(p.sum && p.sum.y === Y) && !p.inj && (!pool || pool.has(p.id))).sort((a, b) => pool ? R() - .5 : b.ovr - a.ovr);
  const vetFor = p => c.squad.map(P).filter(x => x && x !== p && !x.acad && x.age >= 29 && x.ovr >= p.ovr).sort((x, y) => y.ovr - x.ovr)[0];
  const tell = (p, t, body, title) => { setSum(p, { y: Y, t, m: sumMoves(p, B4[p.id]) }); news(body); addMsg({ type: "info", pid: p.id, title, body }); done.push(p.name); };
  const B4 = Object.fromEntries(ps.map(p => [p.id, sumSnap(p)])), kinds = kinds0 || ["work", "coach", "mentor"];
  for (const k of kinds) {
    if (done.length >= n) break;
    const p = k === "mentor" ? ps.find(p => p.age <= 21 && !done.includes(p.name)) || ps.find(p => !done.includes(p.name) && !p.acad)
      : ps.find(p => !done.includes(p.name) && (k === "coach" ? !p.acad : true));
    if (!p) continue;
    if (k === "mentor" && p.age <= 21 && !vetFor(p)) { p.pot = potBump(p, p.pot + rf(1, 2.5));
      tell(p, "Spent the summer training one-to-one with a coach: his potential has grown.", `${p.name} has spent the summer training one-to-one with ${pick(["a former pro", "one of the coaches", "a coach from the national set-up"])}. The coaches think the youngster has more in him than they thought.`, `${p.name}'s summer of one-to-one training`); continue; }
    if (k === "mentor" && p.age <= 21 && vetFor(p)) { const vet = vetFor(p); p.pot = potBump(p, p.pot + rf(1, 2.5));
      tell(p, `Spent the summer training with ${vet.name}, who has taken him under his wing: his potential has grown.`, `${vet.name} has taken ${p.name} under his wing over the summer. The coaches think the youngster has more in him than they thought.`, `${vet.name} takes ${p.name} under his wing`); continue; }
    if (k === "coach" || k === "mentor") { const W = POS_W[p.pos] || {}, a = pick(Object.keys(W).sort((x, y) => W[y] - W[x]).slice(0, 3)), was = p.ovr;
      p.at[a] = clamp(rh(p.at[a] + rf(6, 10)), 1, 100); setOvr(p); p.pot = Math.max(p.pot, p.ovr); const an = ATTR[a].toLowerCase();
      tell(p, `Spent the summer with a ${an} specialist: his ${an} is much improved.`, `${p.name} has spent the summer working with a ${an} coach, and it shows${r20(p.ovr) > r20(was) ? `: now rated ${r20(p.ovr)}` : ""}.`, `${p.name}'s summer with a ${an} coach`); continue; }
    const s0 = to20(p.ovr), was = p.ovr, sp = to20(Math.max(p.pot, p.ovr)), d = rf(1, 1.5);
    shiftPlayer(p, clamp(Math.round(from20(clamp(s0 + d, 1, 20))), 1, 100) - p.ovr); p.pot = Math.max(p.ovr, potBump(p, from20(clamp(sp + d * .6, 1, 20))));
    const g = r20(p.ovr) - r20(was);
    tell(p, `Worked hard all summer and came back sharper${g > 0 ? ` (+${g})` : ""}.`, `${p.name} has worked hard all summer with a personal trainer and comes back a better player: now rated ${r20(p.ovr)}.`, `${p.name} worked hard all summer`);
  }
  return done;
}
DECIDE.offField = (m, i) => { const p = G.players[m.data.pid]; if (!p) return; const c = my();
  if (i === 0) { const f = Math.round((p.wage || 0) / 26); c.cash += f; book("wages", -f); moodHit(c, 1); p.unsettled = Math.max(p.unsettled || 0, 2); p.unsW = "you fined him"; news(`${p.name} is fined two weeks' wages over ${m.data.what}.`); }
  else if (i === 1) { p.ban = (p.ban || 0) + 2; moodHit(c, 2); p.unsettled = Math.max(p.unsettled || 0, 4); p.unsW = "you suspended him"; news(`${p.name} is suspended for two games over ${m.data.what}.`); }
  else { moodHit(c, -2); p.bond = Math.min(6, (p.bond || 0) + 1); news(`The club deals with ${p.name}'s ${m.data.what} privately. Some supporters think he's got off lightly.`); } };

/* (1.2.403) Clearing a bad season. When a crisis hits your club (or carries on from last season), a card offers fixes
   that fit it, each with its cost and its odds; any time in a season, a training camp lifts the mood a little; and a
   winning run eases it, game by game. Each fix eases the bad form (c.sf) this season and the crisis behind it (smaller,
   and shorter, so it may not carry on into next season). */
const crisisCost = (c, k = 1) => Math.round(({ 1: 3e6, 2: 1.2e6, 3: 5e5, 4: 2.5e5 }[c.tier] || 1.5e5) * k / 1e4) * 1e4;
function easeCrisis(c, f) {
  if ((c.sf || 0) < 0) c.sf = Math.round(c.sf * (1 - f) * 10) / 10;
  if (c.crisis) { c.crisis.v *= 1 - f; if (f >= .5 && c.crisis.left > 0) c.crisis.left--; if (c.crisis.v > -1.5 || c.crisis.left <= 0) delete c.crisis; }
  if ((c.sf || 0) > -1) delete c.sfWhy;
}
const crisisPay = (c, f) => { c.cash -= f; book("staff", -f); };
const crisisMorale = (c, d) => { c.morale = clamp((c.morale || 55) + d, 20, 95); };
// The ringleader of a revolt: the best-paid senior player who's unhappy, or else the best-paid senior player.
const ringleader = c => { const ps = c.squad.map(P).filter(p => p && !p.loan && p.age >= 18); return ps.sort((a, b) => ((b.unsettled > 0) - (a.unsettled > 0)) || (b.wage || 0) - (a.wage || 0))[0] || null; };
const paid = (c, k, row) => c.cash >= crisisCost(c, k) ? row : null;  // a fix that costs money: only if you have it
const CRISIS_FIX = {
  "a dressing-room revolt": c => { const p = ringleader(c); return [
    ["Back the manager in public", "Half the time it works and the revolt fades; otherwise the players dig in (a hit to morale)."],
    p ? [`Transfer-list the ringleader, ${p.name}`, `It ends most of it at once. He goes on the transfer list and he's unsettled.`, { pid: p.id }] : null,
    ["Hold a clear-the-air meeting", "A small hit to morale now; two times in three it ends most of it."]]; },
  "a rebuild that isn't working": c => [
    ["Back to basics in training", "Two times in three it settles things a good deal."],
    ["Give the senior players more say", "It helps a little for sure, and the dressing room likes it."],
    paid(c, 2, [`Bring in a specialist coaching team (${money(crisisCost(c, 2))})`, "It settles most of it, for sure."])],
  "chaos in the boardroom": c => [
    paid(c, 3, [`Put money in to steady the club (${money(crisisCost(c, 3))})`, "It settles most of it, for sure, and the fans like it."]),
    ["Restructure the board", "Two times in three it ends most of it; otherwise it drags on."]],
  "a manager who has lost the players": c => [
    [`Back ${pr(mgr(), "him")}: tell ${pr(mgr(), "him")} to win them back`, `One time in three ${pr(mgr(), "he")} does. Sacking ${pr(mgr(), "him")} (on the Staff page) clears it in full.`],
    ["Hold a clear-the-air meeting", "A small hit to morale now; half the time it ends most of it."]],
  "an injury-ravaged squad": c => [
    paid(c, 2, [`Spend on extra medical staff (${money(crisisCost(c, 2))})`, "It settles most of it, and every injured player is back a week or two sooner."]),
    ["Ease off in training", "It helps a little, for sure."]],
  "a trophy hangover": c => [
    ["Back to basics in training", "Two times in three it settles things a good deal."],
    ["Give the senior players more say", "It helps a little for sure, and the dressing room likes it."]],
  "a cursed season: nothing goes right": c => [
    paid(c, 1, [`A team-bonding trip (${money(crisisCost(c, 1))})`, "Nothing really fixes a cursed season, but it helps a little."])],
};
function crisisCard(c, cr) {
  const opts = (CRISIS_FIX[cr.why] || CRISIS_FIX["a cursed season: nothing goes right"])(c).filter(Boolean);
  G.inbox = G.inbox.filter(m => !(m.key === "crisis" && !m.done));
  addChoice("crisis", `The club is in a slump: ${cr.why}`, `Club form is ${Math.round((c.sf || 0) * 10) / 10} on attack and defence (most seasons it's within ±2). How do you want to deal with it? A run of wins eases it too, and so does a training camp (on the Office page).`,
    [...opts.map(o => o[0]), "Leave it: ride it out"], { why: cr.why, opts: opts.map(o => [o[0], o[2] || null]), tips: opts.map(o => [o[0], o[1]]) }, opts.length);
}
DECIDE.crisis = (m, i) => { const c = my(), o = (m.data.opts || [])[i]; if (!o) return; const why = m.data.why, ok = p => R() < p, t = o[0];
  const say = (s, good) => news(s, true), done = f => { easeCrisis(c, f); say(`${t}: it works. Club form is now ${c.sf} on attack and defence.`); }, fail = s => say(`${t}: ${s}`);
  if (/^Back the manager in public/.test(t)) { trust("manager", 3, "appreciates your public backing.", "Your public backing"); if (ok(.5)) done(.6); else { crisisMorale(c, -3); fail("the players dig in."); } }
  else if (/^Transfer-list the ringleader/.test(t)) { const p = o[1] && G.players[o[1].pid]; if (p && p.club === c.id) { p.list = true; p.unsettled = Math.max(p.unsettled || 0, 6); p.unsW = "you transfer-listed him as the ringleader"; } done(.7); }
  else if (/^Hold a clear-the-air meeting/.test(t)) { crisisMorale(c, -2); if (ok(why === "a dressing-room revolt" ? .67 : .5)) done(.6); else { easeCrisis(c, .15); fail("it clears the air a little, no more."); } }
  else if (/^Back to basics/.test(t)) { if (ok(.67)) done(.5); else fail("no change yet."); }
  else if (/^Give the senior players more say/.test(t)) { crisisMorale(c, 3); done(.3); }
  else if (/^Bring in a specialist coaching team/.test(t)) { crisisPay(c, crisisCost(c, 2)); done(.65); }
  else if (/^Put money in/.test(t)) { crisisPay(c, crisisCost(c, 3)); moodHit(c, 3); done(.7); }
  else if (/^Restructure the board/.test(t)) { if (ok(.67)) done(.65); else fail("it drags on."); }
  else if (/^Back (him|her)/.test(t)) { trust("manager", 4, "appreciates your backing.", "Your backing"); if (ok(.33)) done(.65); else fail("the players aren't convinced."); }
  else if (/^Spend on extra medical staff/.test(t)) { crisisPay(c, crisisCost(c, 2)); for (const p of c.squad.map(P)) if (p && p.inj > 0) p.inj = Math.max(1, p.inj - ri(1, 2)); done(.6); }
  else if (/^Ease off in training/.test(t)) done(.3);
  else if (/^A team-bonding trip/.test(t)) { crisisPay(c, crisisCost(c, 1)); done(.3); } };
// A training camp: once a season, any time but the play-offs. It lifts club form a little, whatever the cause.
const campCost = c => crisisCost(c, 1.5);
const campOK = c => G.phase !== "playoffs" && c.camp !== G.year;
function trainingCamp() { const c = my(); if (!campOK(c)) return; const f = campCost(c);
  if (c.cash < f) { toast("Not enough cash for a training camp."); return; }
  crisisPay(c, f); c.camp = G.year; const was = c.sf || 0;
  if (was < 0) easeCrisis(c, .25); c.sf = Math.round(Math.min(4, (c.sf || 0) + .8) * 10) / 10; crisisMorale(c, 3);
  news(`A training camp (${money(f)}): club form ${was} → ${c.sf} on attack and defence.`, true); }
// A winning run: from the third win in a row, each win eases a bad season a little.
function crisisRunWeek() { const c = my(); if (!c) return;
  const res = (G.myRes || []).filter(r => r.comp && r.comp !== "F"), S = G.cRun && G.cRun.y === G.year ? G.cRun : (G.cRun = { y: G.year, n: 0, w: 0 });
  for (const r of res.slice(S.n)) { S.w = r.res === "W" ? S.w + 1 : 0;
    if (S.w >= 3 && (c.sf || 0) < -.5) { const was = c.sf; easeCrisis(c, .15); news(`${S.w} wins in a row: the gloom is lifting (club form ${was} → ${c.sf}).`); } }
  S.n = res.length; }

/* (1.2.406) Your favourites: when one is put on the transfer list by his club, or becomes a free agent, an inbox note
   (once each time it happens; checked weekly, and for anyone already listed or free the first time he's checked). */
function favWatchWeek() {
  const F = G.favs || [], S = (G.favSt ||= {}), fa = new Set(G.fa || []);
  for (const id of Object.keys(S)) if (!F.includes(+id)) delete S[id];
  for (const id of F) { const p = G.players[id]; if (!p || p.retired) continue;
    const c = p.club >= 0 ? CL(p.club) : null, now = fa.has(p.id) || p.club === -1 ? "fa" : c && !isMine(c) && p.list ? "list" : "";
    if (now && S[id] !== now) { const what = `${POS_NAME[p.pos]}, ${p.age}, rated ${r20(p.ovr)}. Valued at about ${money(valueOf(p))}.`;
      addMsg({ type: "info", pid: p.id, title: now === "fa" ? `★ ${p.name} is a free agent` : `★ ${p.name} is on the transfer list at ${c.name}`,
        body: now === "fa" ? `${what} He can sign for anyone, with no fee.` : `${what} ${c.name} will listen to offers.` }); }
    S[id] = now; }
}

/* (1.2.409) The run-in: with a dozen league games or fewer left and something to play for (the title, promotion, the
   play-offs, survival), a card offers ways to rally the side for the rest of the season. Each adds to club form
   (c.rally, on attack and defence, this season only, up to +3 in all). A second card comes with four games left, for
   anything not yet tried. */
const RALLY_MAX = 3;
function raceOf(c) {
  const L = LEAGUES[c.lg], t = table(c.lg), i = t.findIndex(r => r.id === c.id), me = t[i], n = t.length; if (!me || !me.p) return null;
  const left = 2 * (n - 1) - me.p; if (left < 1 || left > 12) return null;  /* (1.2.564) the last game counts too (it was left out, so the last-day watch party never came) */
  const pts = pos => (t[pos - 1] || me).pts, reach = Math.max(4, left * 1.5), pos = i + 1;
  if (L.tier === 1 && (pos === 1 ? me.pts - t[1].pts <= reach : pts(1) - me.pts <= reach)) return { k: "title", l: "the title", left };
  /* (1.2.606) Europe: the Champions Cup (top four) and the Continental Shield (fifth and sixth; seventh too unless the
     National Cup winner already finishes in the top six) */
  if (L.tier === 1 && !L.abroad && c.lg === "L1") { const nc = G.cups && G.cups.NC && G.cups.NC.win, eu = nc != null && t.slice(0, 6).some(r => r.id === nc) ? 7 : 6, near = (line, d) => pos <= line ? me.pts - (t[line] || me).pts <= d : pts(line) - me.pts <= d;
    if (near(4, reach)) return { k: "cc", l: "the Champions Cup", left };
    if (near(eu, reach)) return { k: "eu", l: "a European place", left }; }
  if (L.auto && L.tier > 1 && (pos <= L.auto ? me.pts - (t[L.auto] || me).pts <= reach : pts(L.auto) - me.pts <= reach)) return { k: "up", l: "automatic promotion", left };
  if (L.po && (pos >= L.po[0] && pos <= L.po[1] ? me.pts - (t[L.po[1]] || me).pts <= reach : pos > L.po[1] && pts(L.po[1]) - me.pts <= reach)) return { k: "po", l: "a play-off place", left };
  if (L.down) { const safe = n - L.down; if (pos > safe ? pts(safe) - me.pts <= reach + 3 : me.pts - (t[safe] || me).pts <= Math.min(reach, 5)) return { k: "down", l: "survival", left }; }
  return null;
}
const rallyBonus = (c, left) => Math.max(1e4, Math.round(wageBill(c) / 52 * left * .5 / 1e4) * 1e4);
const RALLY = {
  bonus: (c, r) => [`A win bonus for the run-in (${money(rallyBonus(c, r.left))})`, "Half a week's wages per game on top, for every player. A sure lift: +1.5."],
  talk: () => ["Speak to the players yourself", "Free. Two times in three it fires them up (+1.5); otherwise a little (+0.3)."],
  tickets: (c) => [`Cheap tickets to pack the ground (${money(crisisCost(c, 1.5))} in lost gate money)`, "A full, loud ground for the run-in: +1, and the fans love it."],
  break: (c) => [`A warm-weather break (${money(crisisCost(c, 2))})`, "A few days away: +1, and everyone comes back fresh (fully fit)."],
};
function rallyWeek() {
  const c = my(); if (!c || G.phase !== "season") return; const R0 = c.rallyC && c.rallyC.y === G.year ? c.rallyC : (c.rallyC = { y: G.year, used: [], n: 0 });
  if (R0.n >= 2 || G.inbox.some(m => m.key === "rally" && !m.done)) return;
  const r = raceOf(c); if (!r || (R0.n === 1 && r.left > 4)) return;
  const ks = Object.keys(RALLY).filter(k => !R0.used.includes(k) && (k !== "bonus" || c.cash >= rallyBonus(c, r.left)) && (k === "bonus" || k === "talk" || c.cash >= crisisCost(c, 2))); if (!ks.length) return;
  R0.n++; const opts = ks.map(k => RALLY[k](c, r)), now = (c.rally && c.rally.y === G.year ? c.rally.v : 0);
  addChoice("rally", `${R0.n === 2 ? "The final push" : "The run-in"}: fighting for ${r.l}`, `${r.left} league games to go. How do you want to rally the team? Club form gets the lift for the rest of the season${now ? ` (it's +${now} from the run-in so far)` : ""}.`,
    [...opts.map(o => o[0]), "Leave it to the manager"], { ks, race: r.k, left: r.left, tips: opts.map(o => [o[0], o[1]]) }, ks.length);
}
DECIDE.rally = (m, i) => { const c = my(), k = (m.data.ks || [])[i]; if (!k) return; const R0 = c.rallyC || (c.rallyC = { y: G.year, used: [], n: 1 }); R0.used.push(k);
  const add = v => { const was = c.rally && c.rally.y === G.year ? c.rally.v : 0; c.rally = { y: G.year, v: Math.round(Math.min(RALLY_MAX, was + v) * 10) / 10 }; return c.rally.v; };
  let v, txt;
  if (k === "bonus") { const f = rallyBonus(c, m.data.left || 6); c.cash -= f; book("wages", -f); v = add(1.5); txt = `A win bonus for the run-in (${money(f)})`; }
  else if (k === "talk") { const ok = R() < .67; v = add(ok ? 1.5 : .3); txt = ok ? "Your talk fires the players up" : "Your talk goes down politely, no more"; }
  else if (k === "tickets") { const f = crisisCost(c, 1.5); c.cash -= f; book("gate", -f); moodHit(c, 3); v = add(1); txt = `Cheap tickets for the run-in (${money(f)} in lost gate money)`; }
  else if (k === "break") { const f = crisisCost(c, 2); crisisPay(c, f); for (const p of c.squad.map(P)) if (p) { p.fit = 100; if (p.unfit) p.unfit = 0; } v = add(1); txt = `A warm-weather break (${money(f)})`; }
  news(`${txt}: club form +${v} for the rest of the season.`, true); };

/* (1.2.548) Before every league game in the run-in, a card: for an away game, send a huge following (free coaches and
   tickets) or help with the coaches; at home, cheap tickets to pack the ground. A big away end cuts the home side's
   advantage (up to 1.5, the more of the away ground you fill); a packed home crowd adds 0.8. The card shows the run-in
   as a timeline: results so far, this game, and the games to come. */
const runinOn = () => G.runin && G.runin.y === G.year;
const fixKey = (w, h, a) => `${w}:${h}:${a}`;
function leagueLeft(c) {
  const L = G.leagues[c.lg], out = []; if (!L || !L.rounds) return out;
  for (let w = G.week, n = L.next; w < SEASON_WEEKS && n < L.rounds.length; w++) { if (L.clubs.length === 20 && REST20.has(w)) continue;
    const f = L.rounds[n].find(([h, a]) => h === c.id || a === c.id); if (f) out.push({ h: f[0], a: f[1], w }); n++; }
  return out;
}
const coachFare = (c, opp) => Math.max(8, Math.round(14 * tripF(c, opp)));
function awayPlans(c, opp) {
  const base = travellers(c, opp), end = Math.max(base * 3, Math.round((opp.cap || 5000) * .25)), big = Math.max(base + 20, Math.min(end, Math.round(c.fans * .35)));
  const mid = Math.round(base + (big - base) * .45), fill = n => Math.min(1, n / Math.max(50, (opp.cap || 5000) * .12)), fare = coachFare(c, opp), tk = ticketRef(opp);
  return { base, big: { n: big, cost: Math.round(big * (fare + tk) / 100) * 100, edge: Math.round((.3 + 1.2 * fill(big)) * 10) / 10 },
    coach: { n: mid, cost: Math.round(mid * fare * .5 / 100) * 100, edge: Math.round((.15 + .6 * fill(mid)) * 10) / 10 } };
}
const packCost = c => Math.round(capacity(c) * ticketRef(c) * .5 / 100) * 100;
function runinWeek() {
  const c = my(); if (!c || G.phase !== "season") return;
  if (!runinOn()) { if (!raceOf(c)) return; G.runin = { y: G.year, w0: G.week, picks: {} }; }
  const nf = nextFixture(); if (!nf || nf.w !== G.week) return; const key = fixKey(nf.w, nf.h, nf.a);
  if (G.runin.picks[key] || G.inbox.some(m => m.key === "runin" && !m.done)) return;
  const home = nf.h === c.id, opp = CL(home ? nf.a : nf.h), left = leagueLeft(c).length, tag = `${left === 1 ? "The last game" : `${left} games to go`}`;
  if (home) { const f = packCost(c), ok = c.cash >= f;
    addChoice("runin", `The run-in: ${opp.name} at home`, `${tag}. ${ok ? "Do you want to pack the ground for this one?" : "The club can't afford cheap tickets right now."}`,
      [...(ok ? [`Cheap tickets to pack the ground (${money(f)} in lost gate money)`] : []), "Normal prices"], { key, home, opp: opp.id, ks: ok ? ["pack"] : [], f,
        tips: ok ? [["Cheap tickets", "A full, loud ground for this game: +0.8 for your side, and the fans love it."]] : [] }, ok ? 1 : 0); return; }
  const P0 = awayPlans(c, opp), ks = ["big", "coach"].filter(k => c.cash >= P0[k].cost);
  const L = { big: `Free coaches and tickets for a huge away following: about ${P0.big.n.toLocaleString("en-GB")} fans (${money(P0.big.cost)})`, coach: `Half-price coaches: about ${P0.coach.n.toLocaleString("en-GB")} fans (${money(P0.coach.cost)})` };
  addChoice("runin", `The run-in: away to ${opp.name}`, `${tag}. About ${P0.base.toLocaleString("en-GB")} of your supporters would travel anyway${tripF(c, opp) > 1.5 ? ", and it's a long way" : tripF(c, opp) < 1 ? ", and it's a short trip" : ""}. ${ks.length ? "Do you want to send more?" : "The club can't afford to send more right now (put money in from Finances and the offer is there next game)."}`,
    [...ks.map(k => L[k]), "Just the usual away following"], { key, home, opp: opp.id, ks, plans: P0,
      tips: ks.map(k => [k === "big" ? "A huge away following" : "Half-price coaches", `${k === "big" ? "Takes over" : "Fills"} part of ${opp.name}${opp.name.endsWith("s") ? "'" : "'s"} ground: their home advantage down by ${P0[k].edge}, and the supporters love it.`]) }, ks.length);
}
DECIDE.runin = (m, i) => { const c = my(), d = m.data, k = (d.ks || [])[i]; if (!runinOn()) return; const opp = CL(d.opp);
  if (!k) { G.runin.picks[d.key] = { k: "none" }; return; }
  if (k === "pack") { c.cash -= d.f; book("gate", -d.f); moodHit(c, 1); G.runin.picks[d.key] = { k, edge: .8 }; news(`Cheap tickets for ${opp.name} at home: the ground should be packed (${money(d.f)} in lost gate money).`, true); return; }
  const p = d.plans[k]; spend("travel", p.cost); moodHit(c, k === "big" ? 2 : 1); G.runin.picks[d.key] = { k, edge: p.edge, n: p.n };
  news(`${k === "big" ? "Free coaches and tickets" : "Half-price coaches"} for the trip to ${opp.name}: about ${p.n.toLocaleString("en-GB")} supporters will travel (${money(p.cost)}).`, true); };
/* (1.2.553) The same for the play-offs and the finals (domestic cups and Europe): a card before each one. A play-off
   semi-final is home or away, as in the run-in; a final is at a neutral ground, where you can fill your end (free coaches
   and tickets for the whole allocation) or help with the coaches. */
const bigOn = () => G.bigG && G.bigG.y === G.year;
const bigKey = (ct, w, h, a) => `${ct}:${w}:${h}:${a}`;
function neutralPlans(c, opp) {
  const venue = Math.min(40000, Math.round((c.fans + opp.fans) * .8)), alloc = Math.max(20, Math.min(Math.round(venue / 2), Math.round(c.fans * 1.2))), base = Math.round(alloc * .55), mid = Math.round(base + (alloc - base) * .5);
  const fare = Math.max(10, Math.round(14 * 1.8)), tk = Math.round(ticketRef(c) * 1.5);
  return { base, big: { n: alloc, cost: Math.round(alloc * (fare + tk) / 100) * 100, edge: 1.2 }, coach: { n: mid, cost: Math.round(mid * fare * .5 / 100) * 100, edge: .6 } };
}
// This week's big game, if any: a play-off tie, or a final.
function bigGameNow(c) {
  if (G.phase === "playoffs") { const mp = myPlayoff(); if (!mp || mp.stage === "out" || (mp.stage === "semi") !== (G.week === 0)) return null;
    return { ct: "PO", h: mp.h, a: mp.a, neutral: mp.stage === "final", name: `the ${LEAGUES[mp.k].name} play-off ${mp.stage === "final" ? "final" : "semi-final"}`, comp: "PO" }; }
  if (G.phase !== "season") return null;
  for (const { k, K, t } of myCupTie()) if (K.name === "Final" && CUP_DEF[k].weeks[K.round] === G.week && t.w == null) return { ct: "C", h: t.h, a: t.a, neutral: true, name: `the ${CUP_DEF[k].name} final`, comp: k };
  for (const K of Object.values(G.cont || {})) { if (!K.teams || !K.teams.includes(G.club) || K.win != null) continue; const RD = K.ko && K.ko[K.round];
    if (!RD || CONT_KO[K.round].n !== "Final" || CONT_KO[K.round].w[0] !== G.week) continue; const t = RD.ties.find(t => t.h === G.club || t.a === G.club);
    if (t) return { ct: "E", h: t.h, a: t.a, neutral: true, name: `the ${CONT[K.key].name} final`, comp: K.key }; }
  return null;
}
function bigGameWeek() {
  const c = my(); if (!c) return; const g = bigGameNow(c); if (!g) return;
  if (!bigOn()) G.bigG = { y: G.year, picks: {} }; const key = bigKey(g.ct, G.week, g.h, g.a);
  if (G.bigG.picks[key] || G.inbox.some(m => m.key === "bigGame" && !m.done)) return;
  const home = !g.neutral && g.h === c.id, opp = CL(g.h === c.id ? g.a : g.h), base = { key, opp: opp.id, comp: g.comp, ct: g.ct };
  if (home) { const f = packCost(c), ok = c.cash >= f;
    addChoice("bigGame", `${cap1(g.name)}: ${opp.name} at home`, ok ? "Do you want to pack the ground for this one?" : "The club can't afford cheap tickets right now.",
      [...(ok ? [`Cheap tickets to pack the ground (${money(f)} in lost gate money)`] : []), "Normal prices"], { ...base, ks: ok ? ["pack"] : [], f,
        tips: ok ? [["Cheap tickets", "A full, loud ground for this game: +0.8 for your side, and the fans love it."]] : [] }, ok ? 1 : 0); return; }
  const P0 = g.neutral ? neutralPlans(c, opp) : awayPlans(c, opp), ks = ["big", "coach"].filter(k => c.cash >= P0[k].cost);
  const L = { big: g.neutral ? `Free coaches and tickets for your whole end: about ${P0.big.n.toLocaleString("en-GB")} fans (${money(P0.big.cost)})` : `Free coaches and tickets for a huge away following: about ${P0.big.n.toLocaleString("en-GB")} fans (${money(P0.big.cost)})`,
    coach: `Half-price coaches: about ${P0.coach.n.toLocaleString("en-GB")} fans (${money(P0.coach.cost)})` };
  const where = g.neutral ? "your end of the ground" : `part of ${opp.name}${opp.name.endsWith("s") ? "'" : "'s"} ground`;
  addChoice("bigGame", `${cap1(g.name)}${g.neutral ? `: against ${opp.name}` : `: away to ${opp.name}`}`,
    `About ${P0.base.toLocaleString("en-GB")} of your supporters would go anyway. ${ks.length ? "Do you want to send more?" : "The club can't afford to send more right now (put money in from Finances)."}`,
    [...ks.map(k => L[k]), g.neutral ? "Just the usual following" : "Just the usual away following"], { ...base, plans: P0, ks,
      tips: ks.map(k => [k === "big" ? (g.neutral ? "Your whole end" : "A huge away following") : "Half-price coaches", `${k === "big" ? "Fills" : "Fills more of"} ${where}: ${g.neutral ? `+${P0[k].edge} for your side` : `their home advantage down by ${P0[k].edge}`}, and the supporters love it.`]) }, ks.length);
}
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
// The road to it, scrolled sideways: the cup run (or the last league games and the play-offs), then this game.
function bigTimeline(d) {
  const c = my(), plan = k => ({ big: "🚌 Huge following", coach: "🚌 Half-price coaches", pack: "🎟 Packed ground" })[k] || "";
  const tile = (cls, top, opp, ha, mid, low) => `<div class="rti ${cls}"><div class="small muted">${top}</div><div class="rti-o"><b>${ha}</b> ${esc(CL(opp).name)}</div><div class="small">${mid}</div>${low ? `<div class="small muted">${low}</div>` : ""}</div>`;
  const res = r => `<b class="${r.res === "W" ? "good" : r.res === "L" ? "bad" : ""}">${r.res} ${r.gf}–${r.ga}</b>${Array.isArray(r.pens) ? ` <span class="small muted">(${r.pens[0]}–${r.pens[1]} pens)</span>` : ""}`;
  const R0 = (G.myRes || []).filter(r => d.ct === "PO" ? (r.comp === c.lg || r.comp === "PO") : r.comp === d.comp), past = d.ct === "PO" ? [...R0.filter(r => r.comp === c.lg).slice(-5), ...R0.filter(r => r.comp === "PO")] : R0;
  const T = past.map(r => { const x = bigOn() && G.bigG.picks[bigKey(d.ct, r.w - (G.phase === "playoffs" && r.comp === "PO" ? SEASON_WEEKS : 0), r.home ? c.id : r.opp, r.home ? r.opp : c.id)];
    return tile(`res-${r.res}`, esc(r.comp === c.lg ? `Wk ${r.w + 1}` : r.label || "Cup"), r.opp, r.neutral ? "N" : r.home ? "H" : "A", res(r), x ? plan(x.k) : ""); });
  const g = bigGameNow(c); if (g) T.push(tile("now", `${g.neutral && g.ct !== "PO" ? "Final" : g.ct === "PO" ? (g.neutral ? "Play-off final" : "Play-off semi") : ""} · this week`, g.h === c.id ? g.a : g.h, g.neutral ? "N" : g.h === c.id ? "H" : "A", "", ""));
  return T.length ? `<div class="runin" role="list" aria-label="The road to it">${T.join("")}</div>` : "";
}
DECIDE.bigGame = (m, i) => { const c = my(), d = m.data, k = (d.ks || [])[i]; if (!bigOn()) G.bigG = { y: G.year, picks: {} }; const opp = CL(d.opp);
  if (!k) { G.bigG.picks[d.key] = { k: "none" }; return; }
  if (k === "pack") { c.cash -= d.f; book("gate", -d.f); moodHit(c, 1); G.bigG.picks[d.key] = { k, edge: .8 }; news(`Cheap tickets for ${opp.name}: the ground should be packed (${money(d.f)} in lost gate money).`, true); return; }
  const p = d.plans[k]; spend("travel", p.cost); moodHit(c, k === "big" ? 2 : 1); G.bigG.picks[d.key] = { k, edge: p.edge, n: p.n };
  news(`${k === "big" ? "Free coaches and tickets" : "Half-price coaches"} for the game against ${opp.name}: about ${p.n.toLocaleString("en-GB")} supporters will go (${money(p.cost)}).`, true); };
// The edge in a league game from your run-in plans: added to the home side's advantage (negative for a big away end).
function runinEdge(h, a) {
  if (h !== G.club && a !== G.club) return 0;
  const e0 = hungerEdge(CL(h === G.club ? a : h)), gr = h === G.club ? e0 : -e0;  // (1.2.617/618) a grudge match: the manager who walked out, the players who left for a rival or mid-season
  return gr + runinEdge0(h, a);
}
function runinEdge0(h, a) {
  if (bigOn() && (G.phase === "playoffs" || MATCH_CT === "C" || MATCH_CT === "E")) { const x = G.bigG.picks[bigKey(G.phase === "playoffs" ? "PO" : MATCH_CT, G.week, h, a)]; if (x && x.edge) return h === G.club ? x.edge : -x.edge; }
  if (!runinOn() || MATCH_CT !== "L" || G.phase !== "season") return 0;
  const x = G.runin.picks[fixKey(G.week, h, a)]; return !x || !x.edge ? 0 : h === G.club ? x.edge : -x.edge;
}
// The run-in as a timeline, scrolled sideways: what's been played since it began, this game, the rest.
function runinTimeline() {
  const c = my(); if (!runinOn()) return ""; const done = (G.myRes || []).filter(r => r.comp === c.lg && r.w >= G.runin.w0), next = leagueLeft(c);
  const posOf = id => table(c.lg).findIndex(r => r.id === id) + 1, plan = k => ({ big: "🚌 Huge away following", coach: "🚌 Half-price coaches", pack: "🎟 Packed ground" })[k] || "";
  const tile = (cls, top, opp, home, mid, low) => `<div class="rti ${cls}"><div class="small muted">${top}</div><div class="rti-o"><b>${home ? "H" : "A"}</b> ${esc(CL(opp).name)}</div><div class="small">${mid}</div>${low ? `<div class="small muted">${low}</div>` : ""}</div>`;
  const T = [...done.map(r => { const x = G.runin.picks[fixKey(r.w, r.home ? c.id : r.opp, r.home ? r.opp : c.id)];
      return tile(`res-${r.res}`, `Wk ${r.w + 1}`, r.opp, r.home, `<b class="${r.res === "W" ? "good" : r.res === "L" ? "bad" : ""}">${r.res} ${r.gf}–${r.ga}</b>`, x ? plan(x.k) : ""); }),
    ...next.map((f, i) => { const home = f.h === c.id, opp = home ? f.a : f.h, x = G.runin.picks[fixKey(f.w, f.h, f.a)];
      return tile(i === 0 && f.w === G.week ? "now" : "", `Wk ${f.w + 1}${i === 0 && f.w === G.week ? " · this week" : ""}`, opp, home, `${ord(posOf(opp))} in the table`, x ? plan(x.k) : ""); })];
  return T.length ? `<div class="runin" role="list" aria-label="The run-in">${T.join("")}</div>` : "";
}

/* (1.2.411) Celebrations. A trophy won (league, cup or continental): a card offers an open-top bus parade through the
   town, or a parade and a party at the ground. More supporters, happier ones, and a lift for the players next season
   start. One card for everything won since the last one (a double gets one parade). */
// Smaller clubs and towns: the party's down the local pub, the club paying (the same pub each time).
const smallClub = c => c.tier >= 5 || c.fans < 5000;
const pubOf = c => `${c.pub ||= pick(PUBS)}, ${c.town || c.name.split(" ")[0]}`;
const pubCost = c => Math.max(2e3, Math.round(Math.min(400, Math.max(60, c.fans * .08)) * 25 / 500) * 500);  // a few hundred in, at about £25 a head
const paradeCost = (c, k) => Math.max(1e4 * k, Math.round(c.fans * 15 * k / 1e3) * 1e3);  // the bus, the stewards and the police, by the size of the crowd
function paradeWeek() {
  const c = my(); if (!c) return; const T = c.trophies || [];
  if (c.winMerch) { if (c.winMerch.until) delete c.winMerch; else if (--c.winMerch.left <= 0) delete c.winMerch; }  // the winners' lines sell for a few months
  if (G.paradeN == null || G.paradeN > T.length) { G.paradeN = T.length; return; }
  const X = G.paradeX || [];
  /* (1.2.550) the winners' merchandise goes on sale straight away; the parade waits for the end of the season, one for everything won */
  if (T.length > G.paradeN || X.length) { const got = [...T.slice(G.paradeN).map(t => t[1]), ...X]; G.paradeN = T.length; delete G.paradeX; (G.paradeQ ||= []).push(...got);
    const W = c.winMerch && c.winMerch.left > 0 ? c.winMerch.n : 0; c.winMerch = { left: WIN_MERCH_WEEKS, n: W + got.length };
    news(`🛍️ Winners' merchandise goes on sale: ${got.join(" and ")} on shirts, scarves and everything else. Merchandise sales up ${Math.round((winMerchK(c) - 1) * 100)}% for the next few months.`, true);
    if (G.phase !== "summer") news(`🏆 The celebrations will wait for the end of the season: one parade for everything the club wins.`); }
  if (G.phase !== "summer" || !(G.paradeQ || []).length || G.inbox.some(m => m.key === "parade" && !m.done)) return;
  const won = G.paradeQ; delete G.paradeQ;
  const town = c.town || c.name.split(" ")[0], what = won.length > 1 ? won.slice(0, -1).join(", ") + " and " + won[won.length - 1] : won[0];
  const opts = [[`An open-top bus parade through ${town} (${money(paradeCost(c, 1))})`, "Thousands line the streets: more supporters (+3%), happier ones, and the players love it."],
    [`A parade and a party at the ground (${money(paradeCost(c, 2))})`, "The full works: the bus, then a stage, music and the trophy on the pitch (+5% supporters, the happiest fans)."]];
  const cost = [paradeCost(c, 1), paradeCost(c, 2)], ks = ["bus", "party"];
  if (smallClub(c)) { opts.unshift([`A party at ${pubOf(c)}, on the club (${money(pubCost(c))})`, "The trophy on the bar and the drinks on the club: the town's night out (+2% supporters, happy fans)."]); cost.unshift(pubCost(c)); ks.unshift("pub"); }
  addChoice("parade", `🏆 ${what}: time to celebrate?`, `The town wants to see the ${won.length > 1 ? "trophies" : "trophy"}. How do you want to celebrate?`,
    [...opts.map(o => o[0]), "No parade"], { won, tips: opts, cost, ks }, 0);
}
DECIDE.parade = (m, i) => { const c = my(), town = c.town || c.name.split(" ")[0], was = c.fans, ks = m.data.ks || ["bus", "party"], k = ks[i];
  if (!k) { moodHit(c, -1); news(`No parade this time. Some supporters are disappointed.`); return; }
  if (k === "pub") { const f = (m.data.cost || [])[i] ?? pubCost(c); crisisPay(c, f); c.fans = Math.round(c.fans * 1.02); moodHit(c, 5); crisisMorale(c, 3);
    news(`🍻 A party at ${pubOf(c)}, on the club (${money(f)}): ${town} celebrates the ${m.data.won.join(" and ")}. ${(c.fans - was).toLocaleString("en-GB")} more supporters.`, true); return; }
  const big = k === "party", f = (m.data.cost || [])[i] ?? paradeCost(c, big ? 2 : 1); crisisPay(c, f);
  c.fans = Math.round(c.fans * (big ? 1.05 : 1.03)); moodHit(c, big ? 9 : 6); crisisMorale(c, big ? 4 : 3); G.hype = (G.hype || 0) + 1;
  news(`🚌 ${big ? "A parade and a party at the ground" : "An open-top bus parade"}: ${town} turns out to celebrate the ${m.data.won.join(" and ")}. ${(c.fans - was).toLocaleString("en-GB")} more supporters.`, true); };

/* The last day: an away game that decides the title, promotion, the play-offs or survival. A card offers a watch party
   at your ground, the game on the big screens. */
function watchPartyWeek() {
  const c = my(); if (!c || G.phase !== "season" || c.watchY === G.year) return;
  /* (1.2.566) every last-day away game, not only one with something at stake: anyone who can't travel watches at home */
  const left = leagueLeft(c), f = nextFixture(); if (left.length !== 1 || !f || f.a !== c.id) return;
  const r = raceOf(c), L = LEAGUES[c.lg], t = table(c.lg), pos = t.findIndex(x => x.id === c.id) + 1, me = t[pos - 1], clear = me && t[1] && pos === 1 && me.pts - t[1].pts > 3;
  const up = !r && L.auto && L.tier > 1 && pos <= L.auto, first = up && !(G.history || []).some(h => h.tier === L.tier - 1 && h.club === c.name), next = up && ABOVE[c.lg] ? `the ${LEAGUES[ABOVE[c.lg]].name}` : "";
  const tag = r ? `fighting for ${r.l}` : up && first ? `${clear ? "champions" : "promoted"}, and into ${next} for the first time` : clear ? "already champions, and the party's on" : up ? "promotion sealed, and the party's on" : "the last game of the season";
  const why = up && first ? ` It's a historic day: ${c.name} have never played in ${next}.` : "";
  c.watchY = G.year; const opp = CL(f.h), price = Math.max(5, Math.round((c.prices && c.prices.ticket || 20) / 4)), crowd = Math.round(Math.min(c.cap || c.fans, c.fans * .35)), sc = screensCost(crowd, price);
  const opts = [[`A watch party at the ground (£${price} a ticket, screens ${money(sc)})`, `About ${crowd.toLocaleString("en-GB")} expected, with the bars and kiosks open. It pays for itself, and the fans love it.`],
    [`Open the doors for free (screens ${money(sc)})`, `A packed ground (the bars and kiosks still take money): more supporters, and the players hear about it.`]];
  const ks = ["ground", "free"]; if (smallClub(c)) { opts.unshift([`Watch it at ${pubOf(c)}, the club paying (${money(pubCost(c))})`, "The game on the pub's screens, the drinks on the club. The fans love it, and the players hear about it."]); ks.unshift("pub"); }
  addChoice("watch", `The last day: away at ${opp.name}, ${tag}`, `The final game is away, and not everyone can travel.${why} Do you want to put it on the big screens for them${smallClub(c) ? ", at the ground or down the pub" : " at the ground"}?`,
    [...opts.map(o => o[0]), "No watch party"], { price, crowd, sc, ks, pc: pubCost(c), opp: opp.id, tips: opts }, ks.length);
}
const screensCost = (crowd, price) => Math.max(2e3, Math.round(crowd * price * .6 / 1e3) * 1e3);
DECIDE.watch = (m, i) => { const c = my(), d = m.data, k = (d.ks || ["ground", "free"])[i]; if (!k) return; const when = d.final ? `the ${d.final} final` : "the last day"; const sc = d.sc ?? screensCost(d.crowd, d.price);
  if (k === "pub") { const f = d.pc ?? pubCost(c); crisisPay(c, f); moodHit(c, 5); crisisMorale(c, 2); news(`🍻 ${when[0].toUpperCase() + when.slice(1)} at ${pubOf(c)}, the drinks on the club (${money(f)}): the place is packed.`, true); return; }
  crisisPay(c, sc);
  // (1.2.413) The kiosks and bars are open: concessions sell as on a matchday.
  const conc = n => { const x = concessionsFor(c, n); earn("conc", x.net); return x.net; };
  if (k === "ground") { const take = d.crowd * d.price, cn = conc(d.crowd); earn("gate", take); moodHit(c, 3); crisisMorale(c, 2); news(`📺 A watch party at the ground for ${when}: ${d.crowd.toLocaleString("en-GB")} there, ${money(take)} on the gate and ${money(cn)} from the bars and kiosks.`, true); }
  else { const crowd = Math.round(Math.min(c.cap || c.fans, d.crowd * 1.6)), cn = conc(crowd); c.fans = Math.round(c.fans * 1.01); moodHit(c, 6); crisisMorale(c, 3); news(`📺 Free entry for ${when}: ${crowd.toLocaleString("en-GB")} pack the ground to watch on the big screens, and the bars and kiosks take ${money(cn)}.`, true); } };

/* (1.2.415) A cup final (or a continental final), at a neutral ground: a watch party back home, like the last day. */
function cupWatchWeek() {
  const c = my(); if (!c || (G.phase !== "season" && G.phase !== "playoffs")) return; const seen = (c.watchF ||= []);
  const finals = [];
  /* (1.2.564) the play-off final, at a neutral ground, too */
  if (G.phase === "playoffs") { const mp = myPlayoff(); if (mp && mp.stage === "final" && G.week === 1) finals.push({ key: `${G.year}:PO`, name: `${LEAGUES[mp.k].name} play-off`, opp: mp.h === G.club ? mp.a : mp.h }); }
  else {
  for (const { k, K, t } of myCupTie()) if (K.name === "Final") finals.push({ key: `${G.year}:${k}`, name: CUP_DEF[k].name, opp: t.h === G.club ? t.a : t.h });
  for (const K of Object.values(G.cont || {})) { if (!K.teams || !K.teams.includes(G.club) || K.win != null) continue; const R = K.ko && K.ko[K.round]; if (!R || R.n !== "Final") continue;
    const t = R.ties.find(t => (t.h === G.club || t.a === G.club) && t.w == null); if (t) finals.push({ key: `${G.year}:${K.key}`, name: CONT[K.key].name, opp: t.h === G.club ? t.a : t.h }); } }
  const f = finals.find(x => !seen.includes(x.key)); if (!f || G.inbox.some(m => m.key === "watch" && !m.done)) return;
  seen.push(f.key); const opp = CL(f.opp), price = Math.max(5, Math.round((c.prices && c.prices.ticket || 20) / 4)), crowd = Math.round(Math.min(c.cap || c.fans, c.fans * .35)), sc = screensCost(crowd, price);
  const opts = [[`A watch party at the ground (£${price} a ticket, screens ${money(sc)})`, `About ${crowd.toLocaleString("en-GB")} expected, with the bars and kiosks open, for those who couldn't get to the final. It pays for itself.`],
    [`Open the doors for free (screens ${money(sc)})`, `A packed ground (the bars and kiosks still take money): more supporters, and the players hear about it.`]];
  const ks = ["ground", "free"]; if (smallClub(c)) { opts.unshift([`Watch it at ${pubOf(c)}, the club paying (${money(pubCost(c))})`, "The final on the pub's screens, the drinks on the club."]); ks.unshift("pub"); }
  addChoice("watch", `The ${f.name} final against ${opp.name}: a watch party back home?`, `Not everyone can get to the final. Do you want to put it on the big screens${smallClub(c) ? ", at the ground or down the pub" : " at the ground"}?`,
    [...opts.map(o => o[0]), "No watch party"], { price, crowd, sc, ks, pc: pubCost(c), opp: opp.id, tips: opts, final: f.name }, ks.length);
}

/* (1.2.555) Fireworks: a trophy or promotion for my club queues a celebration, shown over the next page drawn. */
function fwAdd(t, s) { if (G.club == null) return; (G.fwQ ||= []).push({ t, s }); }

/* (1.2.555) The fan forum: one pre-season thread a summer, the supporters talking about last season, the summer's
   comings and goings, ticket prices, the manager, the owner and the season ahead. */
function forumUser(c) { const t = (c.town || c.name.split(" ")[0]).replace(/[^A-Za-z]/g, ""), s = c.short || t.slice(0, 4), y = ri(58, 99);
  return pick([`${t}Til${ri(1, 99) < 50 ? "IDie" : y}`, `Exiled_${t}`, `OldStand${ri(70, 99)}`, `${s}_Ultra`, `${t}Lad${y}`, `SeasonTicket${ri(2, 41)}yrs`, `${s}Mum${ri(1, 9)}`, `TerraceTalk_${s}`, `${t}Born`, `ProperFan${y}`,
    `ArmchairGaffer`, `PieAndBovril`, `${s}Away${ri(1, 99)}`, `Block${pick("ABCDEFGH")}Row${ri(1, 30)}`, `Grandad_${t}`, `${t}Exile${y}`, `NoFoxGiven${ri(1, 9)}`, `TheGaffersCat`]); }
function forumWeek() {
  const c = my(); if (!c || G.phase !== "summer" || G.week !== 5 || G.forumY === G.year) return; G.forumY = G.year;
  const h = G.history[0] && G.history[0].y === G.year - 1 ? G.history[0] : null, L = LEAGUES[c.lg], Q = [], notes = [];
  const m = c.mood ?? 50, mg = staffOf("manager"), mgN = mg ? mg.name : "", tier1 = L.tier === 1;
  const ask = (q, ans, tone = 0) => Q.push({ q, ans, tone });
  /* last summer's promises, judged now */
  const FP = G.forumP && G.forumP.y === G.year - 1 ? G.forumP : null; delete G.forumP;
  if (FP) for (const k of FP.k || []) {
    if (k.t === "up") { const ok = h && (k.tier1 ? h.pos <= 4 : h.up);
      if (ok) { moodHit(c, 2); notes.push(`You promised ${k.tier1 ? "a top-four finish" : "promotion"} last summer, and you delivered. The fans haven't forgotten.`); }
      else { moodHit(c, -3); notes.push(`You promised ${k.tier1 ? "a top-four finish" : "promotion"} last summer. It didn't happen, and the fans haven't forgotten.`);
        ask(`You promised us ${k.tier1 ? "the top four" : "promotion"} last year. Why should we believe anything you say now?`, [["I got it wrong, and I'm sorry", 1.5, 2], ["This year we'll do it, I promise", 1, 0, { t: "up", tier1 }], ["Judge me at the end of the season", 0, 0]], -2); } }
    if (k.t === "keep") { const p = G.players[k.pid]; if (!p) continue;
      if (!(G.tlog || []).some(x => x.kind === "out" && x.id === p.id && x.y === FP.y)) { moodHit(c, 1.5); notes.push(`You said ${p.name} was going nowhere, and he's still here.`); }
      else { moodHit(c, -3); notes.push(`You promised ${p.name} would stay. He's gone.`);
        ask(`You told us ${p.name} was going nowhere. Then he went. What happened?`, [["It was out of my hands, I'm sorry", 1, 1], ["The deal was right for the club", -.5, 0], ["No comment", -2, -2]], -2); } }
    if (k.t === "ysc") { if ((c.budget.acad || 0) > k.b * 1.04) { moodHit(c, 1.5); notes.push(`You promised more money for youth scouting, and the academy budget went up.`); }
      else { moodHit(c, -2.5); notes.push(`You promised more money for youth scouting. The academy budget hasn't moved.`); G.__acadQ = 1;
        ask(`You promised more money for youth scouting last year. What happened?`, [["It's coming this year, I promise", 1, 0, { t: "ysc", b: c.budget.acad || 0 }], ["Money's tight, I'm sorry", .5, 1], ["No comment", -2, -2]], -2); } }
    if (k.t === "acad") { const F = c.fac.acad; if (F.lvl > k.lvl || F.build) { moodHit(c, 1.5); notes.push(`You promised to invest in the academy, and you did.`); }
      else { moodHit(c, -2.5); notes.push(`You promised to invest in the academy. Nothing happened.`); G.__acadQ = 1;
        ask(`You promised us a better academy last year. Where is it?`, [["It's coming this year, I promise", 1, 0, { t: "acad", lvl: F.lvl }], ["Money's tight, I'm sorry", .5, 1], ["No comment", -2, -2]], -2); } }
    if (k.t === "back") { const p = G.players[k.pid]; if (!p) continue;
      if (p.club === c.id) { moodHit(c, 2); notes.push(`You said you'd try to bring ${p.name} home, and he's back.`); }
      else notes.push(`You said you'd try to bring ${p.name} home. He's still away${p.club >= 0 && CL(p.club) ? ` at ${CL(p.club).name}` : ""}.`); }
    if (k.t === "price") { if (c.prices.ticket <= k.p * 1.001) { moodHit(c, 1.5); notes.push(`You kept ticket prices down, as you promised.`); }
      else { moodHit(c, -2.5); notes.push(`You promised ticket prices wouldn't go up. They have.`);
        ask(`You promised us ticket prices wouldn't go up. They have. Explain.`, [["I'll put them back down", 1, 2], ["Costs went up, I had no choice", -.5, 0], ["No comment", -2, -2]], -2); } }
  }
  /* the season ahead */
  if (h && h.down) ask(`We got relegated. What are you going to do about it?`, [["We'll bounce straight back, I promise", 3, 1, { t: "up", tier1 }], ["Rebuild properly, even if it takes time", 1, 1], ["Football goes in cycles", -2, -1]], -2);
  else if (h && (h.up || h.pos === 1)) ask(tier1 && !h.up ? `Champions! Can we do it again?` : `We're up! What's the target in the ${L.name}?`,
    tier1 && h.up ? [["Stay up first, then build", 1, 1], ["Top half, nothing less", 1.5, 0], ["Just enjoy it", .5, 0]] : tier1 ? [["We'll be back in the top four at least, I promise", 2.5, 0, { t: "up", tier1 }], ["We'll give it everything", 1, 1], ["Let's just enjoy it for now", .5, 0]]
      : [["Stay up first, then build", 1, 1], ["Another promotion, I promise", 3, 0, { t: "up", tier1 }], ["Just enjoy it", .5, 0]], 2);
  else ask(tier1 ? `What's the aim this season? Be honest.` : `Are we going up this season?`,
    tier1 ? [["Top four. I promise", 2.5, 0, { t: "up", tier1 }], ["Steady progress", .5, 1], ["Ask the manager", 0, -1]] : [["Yes. I promise", 2.5, 0, { t: "up", tier1 }], ["We're building towards it", .5, 1], ["Ask the manager", 0, -1]], 0);
  /* the summer's comings and goings */
  const ws = (G.tlog || []).filter(x => x.y === G.year && x.ph === "summer"), out = ws.filter(x => x.kind === "out" && !c.squad.includes(x.id) && G.players[x.id] && G.players[x.id].club !== c.id).sort((a, b) => b.r - a.r);
  if (out[0] && out[0].r >= r20(avg(c.squad.map(P).filter(Boolean).map(p => p.ovr)) || 0)) { const x = out[0];
    ask(x.fee ? `Why did you sell ${x.name}?` : `How did we let ${x.name} walk out for nothing?`, x.fee ? [[`${money(x.fee)} was too much to turn down`, .5, 0], ["He wanted to go", .5, 1], ["No comment", -1.5, -2]] : [["He wanted to go, and we couldn't stop him", 0, 1], ["We'll learn from it", .5, 1], ["No comment", -1.5, -2]], -1); }
  /* the best player */
  { const best = c.squad.map(P).filter(p => p && !p.acad && !p.loan && p.age < 33).sort((a, b) => b.ovr - a.ovr)[0];
    if (best && (!out[0] || R() < .6)) ask(`Will ${best.name} still be here at the end of the season?`, [["He's going nowhere, I promise", 2, 0, { t: "keep", pid: best.id }], ["Every player has a price", -1, 0], ["We'll see", 0, 0]], 0); }
  /* tickets */
  { const r = c.prices.ticket / ticketRef(c);
    ask(r > 1.15 ? `${money(c.prices.ticket)} for a ticket in the ${L.name}? Will you bring prices down?` : `Will ticket prices go up next year?`,
      r > 1.15 ? [["I'll look at it, and they won't go up again, I promise", 1.5, 2, { t: "price", p: c.prices.ticket }], ["They're fair for what you get", -1.5, -1], ["We need the money", -1, 0]]
        : [["They won't go up, I promise", 2, 2, { t: "price", p: c.prices.ticket }], ["They may have to", -1, 0], ["We'll see", 0, 0]], r > 1.15 ? -1 : 0); }
  /* signings */
  const aq0 = Q.length; const brokeA = G.__acadQ; delete G.__acadQ;
  if (G.acadOnly) {  /* (1.2.562) academy-only: questions about the academy and the lads who came through it and left, not signings */
    { const y = staffOf("youth"), rv = G.clubs.find(x => !x.gone && !x.abroad && !isMine(x) && x.region === c.region && x.tier <= c.tier + 1) || null;
      if (!brokeA) ask(`Are our scouts finding the best kids? ${rv ? `I heard ${rv.name} picked up a lad from round here last month.` : "There's talent all over the country."}`,
        [["I'll put more money into youth scouting, I promise", 2, 1, { t: "ysc", b: c.budget.acad || 0 }], [y ? `I trust ${y.name.split(" ").pop()} and ${pr(y, "his")} scouts` : "We'll hire a youth manager who can find them", .5, 0], [y && y.focus === "wide" ? "We look nationally and abroad already" : "Local lads first, always", .5, 1]], 0); }
    const gone = Object.values(G.players).filter(p => acadBack(p) && p.age <= 33).sort((a, b) => b.ovr - a.ovr)[0];
    if (gone) ask(`Any chance of bringing ${gone.name} back home? He's one of ours${gone.club >= 0 && CL(gone.club) ? ` and he's doing well at ${CL(gone.club).name}` : ""}.`, [["I'll try to bring him home", 1.5, 1, { t: "back", pid: gone.id }], ["He's moved on, and so have we", -.5, 0], ["Never say never", .5, 0]], 0);
    const kid = c.squad.map(P).filter(p => p && p.acad).sort((a, b) => (b.pot || 0) - (a.pot || 0))[0];
    if (kid) ask(`Everyone's talking about ${kid.name} in the academy. Is he the real deal?`, [["He'll be a star", 1.5, 0], ["Let's not put pressure on him", .5, 1], ["Too early to say", 0, 0]], 0);
  } else ask(`Will you back ${mgN || "the manager"} in the transfer market?`, [["The money's there for the right players", 1.5, 0], ["Within reason", .5, 1], ["We have to live within our means", 0, 1]], 0);
  if (G.acadOnly) for (const x of Q.slice(aq0)) x.aca = 1;
  /* the manager */
  if (mg) ask(h && h.down ? `Is ${mgN} the right person to take us back up?` : `Is ${mgN}'s job safe?`, [[`${pr(mg, "He")} has my full backing`, 1, 0], [`${pr(mg, "He")} has to improve`, 0, 1], ["No comment", -1, -1]], h && h.down ? -1 : 0);
  /* the fun one */
  ask(pick([`Will you come and stand with us at an away game this season?`, `Will you come for a pint with the supporters before a home game?`, `Can we have the old badge back on the away kit?`]),
    [["Count me in", 1.5, 3], ["Maybe once", .5, 1], ["I'll be in the directors' box", -.5, -1]], 1);
  { const A = Q.filter(x => x.aca); if (A.length) pick(A).must = 1; }  /* academy-only: always one question about the academy */
  const first = Q.filter(x => x.tone <= -2 || x.must), rest = shuffle(Q.filter(x => x.tone > -2 && !x.must)), qs = [...first, ...rest].slice(0, 4);
  const scale = Math.max(1, Math.sqrt((c.fans || 500) / 400)), us = new Set();
  for (const x of qs) { let u = forumUser(c); for (let k = 0; k < 9 && us.has(u); k++) u = forumUser(c); us.add(u); x.u = u; x.l = Math.round(ri(4, 40) * scale * (x.tone <= -2 ? 2 : 1)); }
  const [word, cls] = m >= 70 ? ["buzzing", "good"] : m >= 55 ? ["hopeful", "good"] : m >= 42 ? ["mixed", ""] : m >= 28 ? ["restless", "bad"] : ["angry", "bad"];
  addMsg({ type: "forum", qa: 1, title: `The fan forum: questions for the owner, ${seasonLabel(G.year)}`, body: `${notes.join(" ")}${notes.length ? " " : ""}The mood on the ${c.short || c.name} forum: ${word}. The supporters have some questions for you.`, cls, qs });
}
/* answering a forum question: the reply's effect on the fans' mood and the supporters' trust, and any promise kept to be judged next summer */
function forumAnswer(m, qi, ai) {
  const c = my(), x = m && m.qs && m.qs[qi]; if (!c || !x || x.a != null) return; const a = x.ans[ai]; if (!a) return; x.a = ai;
  moodHit(c, a[1] * .6 * (typeof fanCare === "function" ? fanCare(c) : 1)); if (a[2] && G.sTrust) trustRel(a[2]);
  if (a[3]) { const FP = G.forumP && G.forumP.y === G.year ? G.forumP : (G.forumP = { y: G.year, k: [] }); FP.k.push(a[3]); }
}

/* (1.2.557) Captains. Every player has a hidden leadership (1-20), a little better with age. You pick a captain and a
   vice-captain (or leave it to the manager); the one on the pitch leads the side. A good captain rallies the players in
   a slump and keeps a winning run going; a poor one makes a slump worse and lets a run go to their heads.
   The manager gives his read of each player's leadership: the better his man-management, the truer it is. */
const leadBase = p => p.lead ??= Math.max(1, Math.min(20, ri(1, 7) + ri(0, 7) + ri(0, 6)));
const leadOf = p => clamp(leadBase(p) + clamp((p.age - 21) * .3, -1, 3), 1, 20);
function leadRead(p) { const M = mgr(), mot = (M.at && M.at.mot) || 40, k = `${p.id}|${mgrKey(staffOf("manager")) || "ct"}`;
  let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) | 0; const u = ((h >>> 0) % 1000) / 1000 - .5;
  return clamp(leadOf(p) + u * (100 - mot) / 12, 1, 20); }
const leadWord = v => v >= 15 ? ["A born leader", "good"] : v >= 12 ? ["A good leader", "good"] : v >= 9 ? ["Leads by example", ""] : v >= 6 ? ["Quiet", "muted"] : ["Not a leader", "bad"];
const captPool = c => c.squad.map(P).filter(p => p && !p.acad && !(p.loan && p.loan.from === c.id));
function captains(c = my()) { const K = c.capt ||= {}, ok = id => id != null && c.squad.includes(id) && P(id) && !P(id).acad && !(P(id).loan && P(id).loan.from === c.id);
  if (K.c != null && !ok(K.c)) delete K.c; if (K.v != null && (!ok(K.v) || K.v === K.c)) delete K.v;
  const auto = captPool(c).sort((a, b) => leadRead(b) - leadRead(a));
  const cap = K.c != null ? P(K.c) : auto[0] || null, vice = K.v != null ? P(K.v) : auto.find(p => p !== cap) || null;
  return { cap, vice, autoC: K.c == null, autoV: K.v == null }; }
function setCaptain(id, role) { const c = my(), K = c.capt ||= {}, p = P(id); if (!p || !c.squad.includes(id)) return;
  if (role === "c") { if (K.v === id) K.v = K.c; K.c = id; news(`${p.name} is the new club captain.`); }
  else if (role === "v") { if (K.c === id) K.c = K.v; K.v = id; news(`${p.name} is the new vice-captain.`); }
  else if (role === "autoc") delete K.c; else if (role === "autov") delete K.v;
  if (K.c == null) delete K.c; if (K.v == null) delete K.v; }
/* the side's form: a slump (no win in four, two or more defeats, or three defeats in a row) or a winning run (three wins in a row) */
function formState() { const R0 = (G.myRes || []).filter(r => r.comp && r.comp !== "F"), L4 = R0.slice(-4), L3 = R0.slice(-3);
  if (L3.length === 3 && L3.every(r => r.res === "W")) return { k: "run", n: (() => { let n = 0; for (let i = R0.length - 1; i >= 0 && R0[i].res === "W"; i--) n++; return n; })() };
  if ((L4.length === 4 && !L4.some(r => r.res === "W") && L4.filter(r => r.res === "L").length >= 2) || (L3.length === 3 && L3.every(r => r.res === "L"))) return { k: "slump" };
  return { k: "" }; }
/* who leads the side today: the captain if he plays, or the vice-captain */
function captOnPitch(c, xi) { const ids = new Set(xi.map(o => o.p.id)), { cap, vice } = captains(c);
  return cap && ids.has(cap.id) ? { p: cap, vice: false } : vice && ids.has(vice.id) ? { p: vice, vice: true } : null; }
function captEdge(c, xi) {
  if (!isMine(c)) return 0; const F = formState(); if (!F.k) return 0;
  const L = captOnPitch(c, xi); if (!L) return F.k === "slump" ? -.2 : 0;  // no leader on the pitch
  const k = clamp((leadOf(L.p) - 10) / 8, -1, 1) * (L.vice ? .8 : 1), e = F.k === "slump" ? (k > 0 ? k * 1.0 : k * .5) : (k > 0 ? k * .6 : k * .4);
  const key = `${G.year}:${F.k}:${(G.myRes || []).length}`, N = G.captN ||= {};
  if (N.k !== F.k || N.y !== G.year || N.at < (G.myRes || []).length - 6) { G.captN = { k: F.k, y: G.year, at: (G.myRes || []).length };
    const nm = L.p.name, f = nm.split(" ")[0];
    if (F.k === "slump") news(k >= .4 ? `🫡 ${nm}${L.vice ? ", leading the side as vice-captain," : ""} calls a players-only meeting after the bad run. The dressing room comes out fighting.` : k > 0 ? `${nm} tries to lift the players after the bad run.` : `The bad run is getting to the players, and ${f} isn't the one to turn it round: heads are down.`, k >= .4 || k <= -.3);
    else news(k >= .4 ? `🫡 ${nm} keeps the dressing room's feet on the ground: ${F.n} wins in a row, and nobody's getting carried away.` : k > 0 ? `${F.n} wins in a row: ${f} keeps the players focused.` : `${F.n} wins in a row, and the players are starting to believe their own press. ${f} isn't reining them in.`, k >= .4 || k <= -.3); }
  return e;
}

/* (1.2.575) A team meeting: when four or more players are unsettled, clear the air with the whole squad, at most once
   every six weeks. The manager can lead it (his motivation decides how well it goes), the captain (his leadership), or
   you can speak to them yourself (it goes fairly well, but the manager may feel undermined). A player unsettled over
   something talk alone can't fix (a transfer request, his pay, a move you blocked) is only eased; the others can be
   settled outright. It can go badly: a poor speaker can leave one or two more unsettled than before. */
const MEET_MIN = 4, MEET_GAP = 6;
const unsetList = (c = my()) => c.squad.map(P).filter(p => p && !p.acad && unsettledNow(p));
const meetWait = () => G.meetW ? Math.max(0, G.meetW + MEET_GAP - absWeek()) : 0;
const meetHard = p => !!(p.req || p.payGrudge || p.blocked);
function meetPow(how) { const M = staffOf("manager"), cap = captains().cap;
  return how === "mgr" ? (M ? (M.at.mot - 50) / 100 : -.25) : how === "cap" ? (cap ? (leadOf(cap) - 10) / 16 : -.3) : .12; }
function teamMeeting(how) {
  const c = my(), L = unsetList(c); if (L.length < MEET_MIN || meetWait()) return null; G.meetW = absWeek();
  const M = staffOf("manager"), cap = captains(c).cap, pow = meetPow(how), out = { settled: [], eased: [], worse: [] };
  for (const p of L) { const hard = meetHard(p), r = R(), ch = clamp(.45 + pow - (hard ? .2 : 0), .05, .9), bad = clamp(.1 - pow * .4, .02, .3);
    if (r < ch) { if (hard) { p.unsettled = Math.max(1, Math.ceil(p.unsettled / 2)); out.eased.push(p); } else { p.unsettled = 0; delete p.unsW; out.settled.push(p); } }
    else if (r > 1 - bad) { p.unsettled += 2; out.worse.push(p); }
    else { p.unsettled = Math.max(1, Math.ceil(p.unsettled * .75)); out.eased.push(p); } }
  if (how === "owner") { G.meddle = (G.meddle || 0) + .3; if (M) trust("manager", -(tolOf(M) < 40 ? 4 : 2), null, "You holding the team meeting yourself"); }
  const who = how === "mgr" ? (M ? M.name : "The caretaker") : how === "cap" ? (cap ? `${cap.name}, the captain,` : "The senior players") : "You",
    nm = a => a.map(p => p.name).join(", ");
  const t = `${who} ${how === "owner" ? "hold" : "holds"} a team meeting with the ${L.length} unsettled players. ${out.settled.length ? `Settled: ${nm(out.settled)}. ` : ""}${out.eased.length ? `Feeling a little better: ${nm(out.eased)}. ` : ""}${out.worse.length ? `It went badly with ${nm(out.worse)}: more unsettled than before.` : ""}`.trim();
  /* (1.2.576) the results on the Office page too, as an inbox item */
  addMsg({ type: "info", title: `Team meeting: ${out.settled.length} settled, ${out.eased.length} feeling a little better${out.worse.length ? `, ${out.worse.length} worse` : ""}`,
    body: `${who} ${how === "owner" ? "spoke" : "spoke"} to the ${L.length} unsettled players.${out.settled.length ? ` Settled, and back to their best: ${nm(out.settled)}.` : ""}${out.eased.length ? ` Feeling a little better, but not settled yet: ${nm(out.eased)}.` : ""}${out.worse.length ? ` It went badly with ${nm(out.worse)}: they're more unsettled than before.` : ""}${how === "owner" && M ? ` ${M.name} didn't love you taking it.` : ""} The next meeting is possible in ${MEET_GAP} weeks.` });
  news(t, true); G.meetR = { y: G.year, w: G.week, ph: G.phase, how, n: L.length, s: out.settled.length, e: out.eased.length, b: out.worse.length, t };
  return out;
}
function meetBox(c = my()) {
  const L = unsetList(c); if (L.length < MEET_MIN) return G.meetR && G.meetR.y === G.year ? `<p class="small muted" style="margin-top:10px">Last team meeting: ${esc(G.meetR.t)}</p>` : "";
  const why = {}; for (const p of L) { const w = (unsWhy(p) || "unrecorded reasons").replace(/^the [a-z ]+ he was close to, (.+?), (has gone|left)$/, "$1 leaving"); why[w] = (why[w] || 0) + 1; }
  const M = staffOf("manager"), cap = captains(c).cap, wait = meetWait(), lw = cap ? leadWord(leadRead(cap)) : null, mw = M ? (M.at.mot >= 70 ? ["a strong motivator", "good"] : M.at.mot >= 50 ? ["a decent motivator", ""] : ["not much of a motivator", "warn"]) : ["no manager", "warn"];
  return `<div class="sugg" style="margin-top:14px"><b>Hold a team meeting</b><p class="small" style="margin:4px 0">${L.length} players are unsettled: ${Object.entries(why).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${esc(w)} (${n})`).join(", ")}.</p>
    <p class="small muted" style="margin:4px 0">Talking can settle most of them. A transfer request, a pay grievance or a move you blocked can only be eased. A poor speaker can make one or two worse.</p>
    ${wait ? `<p class="small muted">The next team meeting is possible in ${wait} week${wait > 1 ? "s" : ""}.</p>` : `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">
      <button class="btn sm" data-act="meet" data-k="mgr">${M ? `${esc(M.name)} leads it` : "The caretaker leads it"} <span class="${mw[1]}">(${mw[0]})</span></button>
      <button class="btn sm" data-act="meet" data-k="cap">${cap ? `${esc(cap.name)} (captain) leads it` : "The senior players lead it"} ${lw ? `<span class="${lw[1]}">(${lw[0].toLowerCase()})</span>` : ""}</button>
      <button class="btn sm" data-act="meet" data-k="owner">Speak to them yourself <span class="muted">(the manager may feel undermined)</span></button></div>`}
    ${G.meetR && G.meetR.y === G.year ? `<p class="small muted" style="margin-top:6px">Last time: ${esc(G.meetR.t)}</p>` : ""}</div>`;
}

/* (1.2.582) The rare silly retirement: any player, any week, at any club (yours too), walks away from football to try
   something else entirely. About one every five seasons across the whole game. */
const SILLY_K = 7e-7;  // a week, a player: about one every five seasons across the whole game (1.2.588; it was about five a season)
const SILLY_JOBS = [
  s => `open a hot dog stand outside a rival's ground`,
  s => `become a competitive eater. He wants to be the first man to eat 80 pies in an hour`,
  s => `go full-time on his cheese-rolling career`,
  s => `open a cereal café that only serves one cereal`,
  s => `become a professional ice cream taster`,
  s => `join the circus as a clown on stilts`,
  s => `become a mime. He hasn't said a word since`,
  s => `join a touring Elvis tribute act`,
  s => `become the mascot at another club`,
  s => `join a boy band`,
  s => `become a children's party magician, "The Great ${s}"`,
  s => `turn professional at Rock Paper Scissors`,
  s => `join the world bog-snorkelling circuit`,
  s => `become a professional hide-and-seek player`,
  s => `take up competitive dog grooming`,
  s => `try out for the national curling team. He has never curled`,
  s => `take up extreme ironing. His first board is going up a mountain`,
  s => `become a lighthouse keeper on a remote island`,
  s => `become a professional queuer, paid to stand in line for people`,
  s => `become a full-time Santa, all year round`,
  s => `become a hot-air balloon pilot`,
  s => `become a professional sleeper for a mattress company`,
  s => `teach goat yoga`,
  s => `become a cowboy in Texas`,
  s => `find the Loch Ness Monster`,
  s => `live as a hermit on a remote island. He's taking only a guitar`,
  s => `write his autobiography`,
  s => `break the world record for the longest kickabout`,
  s => `"sort things out" as a wizard. He says he has always been one`,
  s => `row the Atlantic in a bathtub`,
  s => `hunt UFOs in Nevada`,
];
function sillyRetireWeek() {
  const k = (G.sillyK || SILLY_K) * (G.phase === "summer" ? SEASON_WEEKS / SUMMER_WEEKS / 4 : 1);  // summer weeks count for less
  for (const p of Object.values(G.players)) {
    if (!p || p.retired || p.club < 0 || p.acad || p.toMe || R() >= k) continue; const c = CL(p.club); if (!c || c.gone) continue;
    const s = p.name.split(" ").slice(-1)[0], what = pick(SILLY_JOBS)(s), mine = p.club === G.club || (p.loan && p.loan.from === G.club);
    (G.silly ||= []).push([G.year, p.name, c.name, p.age, what, mine ? 1 : 0, r20(p.ovr)]);
    const t = `${p.name} (${c.name}, ${p.age}) has retired from football with immediate effect, to ${what}.`;
    if (mine) { addMsg({ type: "info", title: `${p.name} retires to ${what.split(".")[0]}`, body: `${p.name} has walked into the office and retired from football with immediate effect. He's leaving to ${what}. There's no talking him round: he's already gone.` }); news(`🤡 ${t}`, true); }
    else { addMsg({ type: "info", title: `${p.name} retires to ${what.split(".")[0]}`, body: `${t} ${c.name} say they're as surprised as anyone.` }); news(`🤡 ${t}`, false); }
    retire(p); }
}

/* (1.2.582) A summer story at your club: a player starts a charity and asks the club to help get it off the ground. */
const CHARITY_FOR = ["the children's hospital", "food banks", "grassroots football", "a hospice", "mental health support for young men", "a homeless shelter", "kids' sport in poorer areas", "a cancer charity", "a dementia charity"];
function charityAsk(p, c) {
  const what = pick(CHARITY_FOR), where = typeof homeTown === "function" && homeTown(p) ? ` in ${homeTown(p).split(",")[0]}` : "";
  const big = ([0, 250000, 100000, 50000, 25000, 12000, 6000, 4000][c.tier] || 3000), small = Math.round(big * .3 / 1000) * 1000;  // by division
  addChoice("charity", `${p.name} starts a charity`, `${p.name} has set up a charity for ${what}${where}, and has asked the club to help get it off the ground.`,
    [`Back it properly: a donation and a fundraising match (${money(big)})`, `Lend the club's name and the ground for one event (${money(small)})`, "Wish him well, but stay out of it"],
    { pid: p.id, what, big, small }, 0);
  return `Started a charity for ${what}${where}.`;
}
DECIDE.charity = (m, i) => { const p = G.players[m.data.pid], c = my(); if (!p) return;
  if (i === 0) { spend("comm", m.data.big); moodHit(c, 3); bumpMedia(1); p.loy = Math.min(1, loyBase(p) + .12); p.unsettled = 0; p.bond = Math.min(6, (p.bond || 0) + 2);
    news(`The club backs ${p.name}'s charity for ${m.data.what} with a donation and a fundraising match. The supporters turn out in numbers.`, true); }
  else if (i === 1) { spend("comm", m.data.small); moodHit(c, 1); p.loy = Math.min(1, loyBase(p) + .05); p.bond = Math.min(6, (p.bond || 0) + 1);
    news(`The club hosts a fundraising event at the ground for ${p.name}'s charity for ${m.data.what}.`); }
  else { p.unsettled = Math.max(p.unsettled || 0, 1); p.unsW = "you wouldn't help his charity"; news(`${p.name}'s charity for ${m.data.what} gets going without the club's help.`); } };
