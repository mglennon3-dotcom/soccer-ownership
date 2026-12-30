/* (1.2.439) Stories that make the world feel lived in:
   - the Youth Cup: a knockout cup for academy sides (tiers 1-4, and your club whatever its level);
   - sons of legends: years later a former star's son turns up at an academy, and the fans expect a lot;
   - career-defining injuries: a rare serious injury, a long rehab, and a comeback that can change a player;
   - homesick signings: a player from abroad with nobody who shares his language can struggle to settle;
   - rumours and leaks: the papers link your best players with bigger clubs, and some stories are planted by agents;
   - rival managers with history: a manager you sacked, or one of your old players, takes charge of a rival;
   - club traditions: keep doing something long enough and it becomes the club's way, and the fans expect it. */
"use strict";

/* ---------- the Youth Cup ---------- */
const YCUP_WEEKS = [5, 11, 17, 23, 29, 35, 41], YCUP_PRIZE = 5000, YCUP_WIN = 25000;
// Each club's youth side: its academy players, topped up with first-team players aged 19 or under.
let YC_IDX = null;
function ycupIdx() { if (YC_IDX) return YC_IDX; const m = new Map();
  for (const p of Object.values(G.players)) if (p && p.club >= 0 && (p.acad || p.age <= 19) && !(p.loan && p.loan.to === p.club)) { const L = m.get(p.club); if (L) L.push(p); else m.set(p.club, [p]); }
  const ac = Object.values(G.players).filter(p => p && p.acad); if (ac.length > 50) YC_AVG = sum(ac, p => p.ovr) / ac.length;
  return (YC_IDX = m); }
const ycupSide = c => (ycupIdx().get(c.id) || []).slice().sort((a, b) => b.ovr - a.ovr).slice(0, 11);
// The rest of a youth side: unnamed youngsters, about as good as a typical academy player, better at a better academy.
let YC_AVG = 32;
const ycFill = c => YC_AVG + ((isMine(c) ? c.fac.acad.lvl : c.acadLvl ?? 2) - 2) * 1.5;
const ycupIn = c => !c.gone && !c.abroad && (isMine(c) ? c.fac.acad.lvl > 0 || ycupSide(c).length > 0 : c.tier <= 4);
function ycupPower(c) {
  const xi = ycupSide(c), base = (sum(xi, p => p.ovr) + (11 - xi.length) * ycFill(c)) / 11;
  const coach = isMine(c) ? (staffOf("youth") ? (sr20(staffOf("youth").at.dev) - 10) * .4 : -2) : c.coach ? (c.coach.dev - aiStaffLvl(c.rep || 40)) / 15 : 0;
  return base + coach;
}
function ycupStart() {
  YC_IDX = null; const ids = G.clubs.filter(ycupIn).map(c => c.id);
  G.ycup = { y: G.year, alive: ids, round: 0, ties: null, log: [], win: null };
  ycupDraw();
}
function ycupDraw() {
  const K = G.ycup, n = K.alive.length; if (n < 2) return;
  let pow = 1; while (pow * 2 <= n) pow *= 2;
  let ps; if (pow === n) ps = shuffle(K.alive.slice());
  else { const need = (n - pow) * 2, order = K.alive.slice().sort((a, b) => CL(b).tier - CL(a).tier || CL(a).rep - CL(b).rep); ps = shuffle(order.slice(0, need)); }
  K.ties = []; for (let i = 0; i + 1 < ps.length; i += 2) K.ties.push({ h: ps[i], a: ps[i + 1] });
  K.name = roundName(pow === n ? n : pow * 2);
  const t = K.ties.find(t => t.h === G.club || t.a === G.club);
  if (t) news(`Youth Cup ${K.name.toLowerCase()} draw: ${CL(t.h).name} v ${CL(t.a).name}.`);
  if (t && K.ties.length === 1) ycHostOffer(CL(t.h === G.club ? t.a : t.h));
}
/* (1.2.604) Your academy reaches the final: a coin toss decides who hosts it. Win it and you stage it at your own ground
   and fill it: cheap tickets bring in a gate; free entry packs every seat. Lose it and you play at theirs. A full house lifts the supporters (more if the kids win) and the young players feel at home. */
function ycHostPlan(c, opp, free) {
  const cap = capacity(c), price = Math.max(2, Math.round(ticketRef(c) * .25)), love = G.acadOnly ? 1.1 : .8;
  const crowd = Math.min(cap, Math.round(c.fans * love * (free ? 1.3 : 1) + (opp ? opp.fans * .03 : 0) + 500));
  return { crowd, price: free ? 0 : price, gate: free ? 0 : crowd * price, cost: Math.round(crowd * 1.5), full: crowd >= cap };
}
function ycHostOffer(opp) {
  const c = my(), g = ground(c).name, K = G.ycup;
  if (R() >= .5) { const crowd = Math.min(opp.cap || 5000, Math.round((opp.fans || 2000) * .4 + c.fans * .15 + 500)); K.host = { away: opp.id, crowd };
    news(`Coin toss for the Youth Cup final: ${opp.name} win it, so the academy play the final at their ground (about ${crowd.toLocaleString("en-GB")} expected).`, true); return; }
  const a = ycHostPlan(c, opp, false), b = ycHostPlan(c, opp, true);
  addChoice("ycHost", `Youth Cup final: you won the coin toss to host it at ${g}`, `The academy play ${opp.name} in the Youth Cup final, and it's at ${g} (${capacity(c).toLocaleString("en-GB")} seats): a home crowd behind the kids, and a big day for the supporters. Stewards and staff cost about ${money(a.cost)}. How do you fill it?`,
    [`Pack it out: £${a.price} tickets (about ${a.crowd.toLocaleString("en-GB")}${a.full ? ", a full house" : ""}, a gate of about ${money(a.gate)})`, `Throw the doors open: free entry (about ${b.crowd.toLocaleString("en-GB")}${b.full ? ", every seat taken" : ""})`], { opp: opp.id }, 0);
}
DECIDE.ycHost = (m, i) => { const K = G.ycup; if (!K || K.win != null) return;
  const c = my(), pl = ycHostPlan(c, CL(m.data.opp), i === 1); K.host = { free: i === 1, price: pl.price, crowd: pl.crowd };
  news(`The Youth Cup final will be played at ${ground(c).name}: ${i === 1 ? "free entry, and every seat is expected to be taken" : `£${pl.price} tickets, and about ${pl.crowd.toLocaleString("en-GB")} are expected`}.`, true); };
function ycupScorers(c, n) {
  const xi = ycupSide(c), w = p => ({ ST: 5, AM: 3, W: 3, CM: 1.5, DM: .6, FB: .5, CB: .4, GK: 0 })[p.pos] || 1, out = [];
  for (let i = 0; i < n; i++) { const p = wpick(xi, w); if (p) { out.push(p); p.ycg = (p.ycg || 0) + 1; } }
  return out;
}
function ycupWeek(w) {
  const K = G.ycup; if (!K || K.y !== G.year || K.win != null || !K.ties || YCUP_WEEKS[K.round] !== w) return; YC_IDX = null;
  const out = new Set(), final = K.alive.length === 2;
  for (const t of K.ties) {
    // A mismatch is a heavy defeat, not a cricket score: the expected goals level off as the main game's do.
    const inMe = final && K.host && (t.h === G.club || t.a === G.club), hostMe = inMe && !K.host.away, hostThem = inMe && !!K.host.away, H = CL(t.h), A = CL(t.a), adv = final ? (inMe ? ((t.h === G.club) === hostMe ? 1.2 : -1.2) : 0) : 1.5, d = clamp(ycupPower(H) - ycupPower(A), -25, 25), soft = l => l <= 2.2 ? l : 2.2 + 1.1 * (1 - Math.exp(-(l - 2.2) / 1.1));
    const hg = poisson(soft(1.35 * Math.exp(.07 * (d + adv)))), ag = poisson(soft(1.35 * Math.exp(.07 * (-d - adv))));
    let win = hg > ag ? t.h : ag > hg ? t.a : null, pens = null;
    if (win == null) { const ph = clamp(.5 + d * .01, .3, .7), s = [ri(2, 5), ri(2, 5)]; win = R() < ph ? t.h : t.a; if (win === t.h && s[0] <= s[1]) s[0] = s[1] + 1; if (win === t.a && s[1] <= s[0]) s[1] = s[0] + 1; pens = s; }
    out.add(win === t.h ? t.a : t.h); K.log.push({ r: K.name, h: t.h, a: t.a, hg, ag, pens, w: win, ...(final ? { fin: 1 } : {}), ...(inMe ? { at: hostMe ? G.club : K.host.away, crowd: K.host.crowd } : {}) });
    if (t.h === G.club || t.a === G.club) {
      const c = my(), home = t.h === G.club, gf = home ? hg : ag, ga = home ? ag : hg, opp = home ? A : H, won = win === G.club;
      const sc = ycupScorers(c, gf), names = [...new Set(sc.map(p => p.name))].map(n => { const k = sc.filter(p => p.name === n).length; return k > 1 ? `${n} ${k}` : n; });
      const score = `${gf}–${ga}${pens ? ` (${home ? pens[0] : pens[1]}–${home ? pens[1] : pens[0]} on penalties)` : ""}`;
      if (won && !final) earn("prize", YCUP_PRIZE);
      if (hostMe) { const hs = K.host, gn = ground(c).name; if (hs.price) earn("gate", hs.crowd * hs.price); spend("rent", Math.round(hs.crowd * 1.5)); moodHit(c, (hs.free ? 3 : 2) + (won ? 3 : 0));
        news(`${hs.crowd.toLocaleString("en-GB")} pack ${gn} for the Youth Cup final${hs.free ? " (free entry)" : `: a gate of ${money(hs.crowd * hs.price)}`}. ${won ? "They see the next generation lift the cup in front of them." : "The kids fall short, but the noise never stops: the supporters stay to applaud them off."}`, true); }
      if (!final) news(`Youth Cup ${K.name.toLowerCase()}: ${won ? "through" : "out"} after ${score} against ${opp.name}${opp.tier < c.tier ? ` (${TIER_NAME[opp.tier]})` : ""}.${names.length ? ` Scorers: ${names.join(", ")}.` : ""}`, won && K.alive.length <= 8);
      else if (won) { earn("prize", YCUP_WIN); moodHit(c, 3); news(`YOUTH CUP WINNERS! The academy beat ${opp.name} ${score} in the final.${names.length ? ` Scorers: ${names.join(", ")}.` : ""} The supporters turn out in numbers to see the next generation.`, true); }
      else { moodHit(c, 1); news(`Youth Cup final: beaten ${score} by ${opp.name}, but a run to the final has the supporters excited about the academy.`, true); }
    }
  }
  K.alive = K.alive.filter(id => !out.has(id)); K.round++;
  if (K.alive.length === 1) {
    K.win = K.alive[0]; K.ties = null; const c = CL(K.win); (G.ycupW ||= []).push([G.year, c.id]);
    for (const p of ycupSide(c)) accAdd(p, "ycup", `Youth Cup winner ${seasonLabel(G.year)}`);
    if (!isMine(c)) news(`${c.name} win the Youth Cup.`);
  } else ycupDraw();
}
// Your academy page: this season's run and the cup's past winners.
function ycupCard(c) {
  const K = G.ycup; if (!K || K.y < G.year - 1 || (K.y < G.year && G.phase !== "summer")) return ""; const last = K.y < G.year;
  const mine = K.log.filter(t => t.h === c.id || t.a === c.id), inIt = K.alive.includes(c.id) && K.win == null, wins = (G.ycupW || []).filter(x => x[1] === c.id).map(x => seasonLabel(x[0]));
  const row = t => { const home = t.h === c.id, opp = CL(home ? t.a : t.h), gf = home ? t.hg : t.ag, ga = home ? t.ag : t.hg, won = t.w === c.id;
    return `<div class="row between small" style="padding:2px 0"><span>${esc(t.r)}: ${esc(opp.name)} ${t.at === c.id ? `(at ${esc(ground(c).name)}, ${(t.crowd || 0).toLocaleString("en-GB")})` : t.at != null ? `(a, ${(t.crowd || 0).toLocaleString("en-GB")})` : t.fin || t.r === "Final" ? "(neutral)" : home ? "(h)" : "(a)"}</span><span class="num ${won ? "good" : "bad"}">${won ? "W" : "L"} ${gf}–${ga}${t.pens ? " pens" : ""}</span></div>`; };
  const nextT = inIt && K.ties && K.ties.find(t => t.h === c.id || t.a === c.id);
  const status = K.win === c.id ? `<b class="good">Winners!</b>` : inIt ? (nextT ? `Next: ${esc(K.name)} v ${esc(CL(nextT.h === c.id ? nextT.a : nextT.h).name)}` : `Through to the ${esc(K.name.toLowerCase())}: the draw is still to come`) : K.alive.includes(c.id) ? "" : mine.length ? "Knocked out" : "Not entered: you need an academy";
  return `<section class="card" style="margin-bottom:12px"><div class="card-h"><h3>Youth Cup${last ? ` ${seasonLabel(K.y)}` : ""}</h3><span class="small muted">${K.win != null ? `won by ${esc(CL(K.win).name)}` : `${K.alive.length} left`}</span></div>
    <p class="small">${status}${wins.length ? ` · Won ${wins.length}× (${wins.join(", ")})` : ""}</p>${mine.map(row).join("")}
    <p class="small muted" style="margin-top:6px">The academy sides of the top four divisions, and yours: academy players and first-teamers aged 19 or under. £${(YCUP_PRIZE / 1000).toFixed(0)}k a round won and £${(YCUP_WIN / 1000).toFixed(0)}k for the cup; a good run lifts the supporters.</p></section>`;
}

/* ---------- sons of legends ---------- */
const surnameOf = n => String(n).split(" ").slice(1).join(" ") || n;
// Fathers for your club: your legends and long-serving players who retired 12+ years ago, and the hall of famers who played for you.
function dadsFor(c) {
  const used = new Set((G.sons || []).map(s => s.dad.name)), Y = G.year, out = [];
  for (const l of c.legends || []) if (l.how === "retired" && l.to <= Y - 12 && l.to >= Y - 30) out.push({ name: l.name, pos: l.pos, peak: l.peak, apps: l.here ? l.here[0] : l.apps, g: l.here ? l.here[1] : l.goals, k: "club legend" });
  for (const r of (G.alum || {})[c.id] || []) if (r.apps >= 150 && r.y <= Y - 12 && r.y >= Y - 30) out.push({ name: r.name, pos: r.pos, peak: r.peak, apps: r.apps, g: r.g, k: "former player" });
  for (const h of G.hof || []) if (h.y <= Y - 12 && h.y >= Y - 30) { const cs = (h.cs || []).find(x => x[3] === c.id); if (cs && cs[1] >= 60) out.push({ name: h.name, pos: h.pos, peak: h.peak, apps: cs[1], g: cs[2], k: "hall of famer" }); }
  return out.filter(d => !used.has(d.name));
}
// A legend from before your time, for a club with no history of its own in the game yet.
function oldDad(c) {
  const pos = pick(["GK", "CB", "FB", "DM", "CM", "AM", "W", "ST", "ST"]), apps = ri(220, 480), end = G.year - ri(14, 24);
  return { name: notReal(() => pick(NAMES.ENG[0]) + " " + pick(NAMES.ENG[1])), pos, peak: from20(rf(TIER_LVL[c.tier] ? r20(TIER_LVL[c.tier]) + 1 : 10, 16)), apps, g: Math.round(apps * ({ ST: .38, AM: .2, W: .18, CM: .08, DM: .04, FB: .03, CB: .04, GK: 0 })[pos]), k: "club legend", old: `${end - Math.round(apps / 38)}–${end}` };
}
function makeSon(p, dad, c) {
  p.name = `${p.name.split(" ")[0]} ${surnameOf(dad.name)}`;
  const bust = R() < .3, target = Math.round(dad.peak - rf(-2, 10));
  if (!bust && target > p.pot && p.gt !== "wonder") p.pot = clamp(target, p.pot, 95);
  p.dad = { name: dad.name, pos: dad.pos, apps: dad.apps, g: dad.g, k: dad.k, club: c.id, old: dad.old };
  (G.sons ||= []).push({ id: p.id, club: c.id, y: G.year, dad: { name: dad.name }, deb: false, gone: false });
}
function sonsIntake(c, got) {
  if (!got.length) return;
  if (isMine(c)) {
    if (R() > .2) return; const real = dadsFor(c), dad = real.length ? pick(real) : oldDad(c), p = pick(got);
    makeSon(p, dad, c); moodHit(c, 1);
    news(`Like father, like son? ${p.name} (${POS_NAME[p.pos].toLowerCase()}, ${p.age}) joins the academy: the son of ${dad.k} ${dad.name}, who played ${dad.apps} games${dad.g ? ` and scored ${dad.g} goals` : ""} for the club${dad.old ? ` (${dad.old})` : ""}. The supporters are already singing his dad's name.`, true);
  } else if (!c.abroad && c.tier <= 4 && R() < .02) {
    const hs = (G.hof || []).filter(h => h.y <= G.year - 14 && h.y >= G.year - 30 && (h.cs || [])[0] && h.cs[0][3] === c.id && !(G.sons || []).some(s => s.dad.name === h.name));
    if (!hs.length) return; const h = pick(hs), p = pick(got);
    makeSon(p, { name: h.name, pos: h.pos, peak: h.peak, apps: h.cs[0][1], g: h.cs[0][2], k: "hall of famer" }, c);
    news(`${p.name}, the son of hall of famer ${h.name}, joins ${c.name}'s academy, where his father made his name.`);
  }
}
function sonsWeek() {
  for (const s of G.sons || []) { if (s.club !== G.club || s.deb || s.gone) continue;
    const p = G.players[s.id];
    if (p && p.club === G.club && (((p.cs || {})[G.club] || [0])[0] >= 1 || (!p.acad && p.s && p.s.app >= 1))) { s.deb = true; moodHit(my(), 2);
      news(`${p.name} makes his first-team debut, and the crowd stand for the son of ${s.dad.name}. ${pick(["There wasn't a dry eye in the stand.", "His dad was in the crowd, of course.", "The chant for his father rang round the ground."])}`, true); }
    else if (!p || p.club !== G.club) { s.gone = true; moodHit(my(), -3);
      news(`The supporters are disappointed: ${p ? p.name : "the son of " + s.dad.name} leaves without ever playing for the first team. They'd hoped to see another ${surnameOf(s.dad.name)} in the side.`, true); }
  }
}

/* ---------- career-defining injuries ---------- */
/* (1.2.477) as long as in real life: 9-12 months (a dislocated knee 7-10) */
/* (1.2.495) What the injury is, by how long he's out. p.injK = [name, weeks] is kept with the injury it names (p.injT);
   an injury from before this was kept is named from its length (the same name every time for that player). */
const INJ_NAMES = [[2, ["a dead leg", "a tight hamstring", "a calf strain", "a twisted ankle", "a bruised knee", "a tight groin"]],
  [4, ["a hamstring strain", "a sprained ankle", "a groin strain", "a calf tear", "a thigh strain", "a hip flexor strain"]],
  [8, ["a torn hamstring", "ankle ligament damage", "a knee ligament sprain", "a torn thigh muscle", "a cracked rib", "a back injury"]],
  [16, ["a broken foot", "a torn knee ligament", "a stress fracture in his foot", "a broken ankle", "a torn calf muscle", "a broken metatarsal"]],
  [99, ["a broken leg", "knee cartilage surgery", "a broken ankle that needed surgery", "a torn hamstring tendon that needed surgery", "a fractured kneecap"]]];
const injName = (wks, seed) => { const L = (INJ_NAMES.find(b => wks <= b[0]) || INJ_NAMES[INJ_NAMES.length - 1])[1]; return L[seed == null ? Math.floor(R() * L.length) : Math.abs(Math.round(seed)) % L.length]; };
const injSet = (p, name) => { p.injK = [name || injName(p.injT || p.inj), p.injT || p.inj];
  /* (1.2.547) a long-term injury to one of your players: the press will want to ask about it */
  if (G && G.club != null && p.club === G.club && !p.acad && p.injK[1] >= LONG_INJ) { G.injPress = (G.injPress || []).filter(x => x.pid !== p.id); G.injPress.push({ pid: p.id, y: G.year, w: G.week, ph: G.phase }); } };
function injLabel(p) { if (!(p.inj > 0)) return "";
  if (p.big && !p.big.back && p.big.wks >= p.inj) return p.big.k;
  if (p.injK && p.injK[1] === p.injT) return p.injK[0]; return injName(p.injT || p.inj, p.id); }
const BIG_INJ = [["a ruptured cruciate ligament", 39, 52], ["a snapped Achilles tendon", 39, 52], ["a double leg break", 39, 52], ["a dislocated knee and torn cartilage", 30, 43]];
const bigNews = p => p.club === G.club || oldBoy(p) || (G.favs || []).includes(p.id) || r20(p.ovr) >= 16;
function bigInjury(p, c, wks) {
  if (p.acad || G.phase === "summer") return wks;
  const ch = (wks >= 13 ? .22 : .006) * (p.age >= 30 ? 1.5 : 1); if (R() > ch) return wks;
  const [k, a, b] = pick(BIG_INJ), w = Math.max(wks, Math.round(ri(a, b) * Math.max(.85, typeof medK === "function" ? medK("wks", c) : 1)));  /* (1.2.477) the best medical staff take 15% off at most */
  p.big = { y: G.year, k, wks: w, club: c.id, back: false }; (G.bigInj ||= []).push(p.id);
  if (bigNews(p) && !isMine(c)) news(`${oldBoy(p) ? "🎓 Academy old boy " : ""}${p.name} (${c.name}) suffers ${k}: he's out for about ${Math.round(w / 4.3)} months.`, oldBoy(p));
  else if (isMine(c)) news(`A huge blow: ${p.name} has suffered ${k}. He'll be out for about ${Math.round(w / 4.3)} months, and nobody can say yet whether he'll be the same player.`, true);
  return w;
}
function bigInjWeek() {
  const left = [];
  for (const id of G.bigInj || []) { const p = G.players[id]; if (!p || !p.big || p.big.back) continue; if (p.inj > 0) { left.push(id); continue; }
    const B = p.big, r = R(), old = p.age >= 31, keys = ["pac", "sta", "str", "dri"].filter(k => k in p.at);
    const out = !old && r < .12 ? "more" : r < (old ? .3 : .55) ? "same" : old && r > .8 ? "never" : "less";
    if (out === "less" || out === "never") { for (const k of keys) p.at[k] = clamp(p.at[k] - rf(out === "never" ? 7 : 3, out === "never" ? 14 : 8), 5, 99); setOvr(p); p.pot = Math.max(p.ovr, p.pot - (out === "never" ? 6 : 3)); }
    if (out === "more") { for (const k of ["cmp", "vis", "mar"].filter(k => k in p.at)) p.at[k] = clamp(p.at[k] + rf(2, 5), 5, 99); setOvr(p); }
    B.back = true; B.out = out; B.y2 = G.year;
    const line = { more: "and if anything he's come back stronger: the long months have sharpened his mind", same: "and he looks every inch the player he was", less: "but he's lost a yard of pace, and he may never quite be the same", never: "but the injury has taken too much: he's a shadow of the player he was" }[out];
    if (p.club === G.club) { const c = my(); moodHit(c, 2); c.morale = clamp(c.morale + 3, 20, 95); news(`${p.name} is back after ${B.k}, ${Math.round(B.wks / 4.3)} months out, ${line}. The supporters give him a standing ovation.`, true); }
    else if (bigNews(p)) news(`${oldBoy(p) ? "🎓 Academy old boy " : ""}${p.name}${p.club >= 0 && CL(p.club) ? ` (${CL(p.club).name})` : ""} returns from ${B.k}, ${line}.`);
  }
  G.bigInj = left;
}

/* ---------- homesick signings ---------- */
const LANG = { ENG: "en", SCO: "en", USA: "en", WAF: "en", NGA: "en", ESP: "es", ARG: "es", COL: "es", URU: "es", POR: "pt", BRA: "pt", FRA: "fr", BEL: "fr", SEN: "fr", CIV: "fr",
  GER: "de", AUT: "de", SUI: "de", NED: "nl", ITA: "it", SCA: "nordic", DEN: "nordic", SWE: "nordic", CRO: "bcs", SRB: "bcs", JPN: "ja", KOR: "ko", TUR: "tr", GRE: "el", CYP: "el", CZE: "cz", POL: "pl", HUN: "hu", ROU: "ro", UKR: "uk", AFG: "fa", IRN: "fa", SYR: "ar", IRQ: "ar", YEM: "ar", SDN: "ar", ERI: "ti", SOM: "so", IND: "en", PAK: "ur", BAN: "bn", HKG: "zh", ZIM: "en", PHI: "en", JAM: "en", LTU: "lt", BUL: "bg", KEN: "en", IRL: "en", WAL: "en" };
const langOf = n => LANG[n] || n;
const hsNow = p => !!(p.hs && p.hs.left > 0 && p.club === G.club && !p.loan);
function homesickCheck(p, c) {
  if (!isMine(c) || c.abroad || p.club === c.id || p.acad || p.hs || langOf(p.nat) === "en") return;
  const mates = c.squad.map(P).filter(q => q && q !== p && !q.acad && langOf(q.nat) === langOf(p.nat));
  if (mates.length) return;
  if (R() > (p.age <= 21 ? .45 : p.age >= 29 ? .22 : .33)) return;
  p.hs = { y: G.year, left: ri(14, 32), asked: false };
}
function homesickWeek() {
  const c = my();
  for (const p of c.squad.map(P)) { if (!p || !p.hs || p.hs.left <= 0) continue;
    if (c.squad.map(P).some(q => q && q !== p && !q.acad && langOf(q.nat) === langOf(p.nat))) { p.hs.left = 0; news(`${p.name} is settling at last: having a team-mate who speaks his language has made all the difference.`); continue; }
    p.hs.left--; p.hs.wk = (p.hs.wk || 0) + 1;
    if (!p.hs.asked && p.hs.wk >= 3) { p.hs.asked = true; const cost = Math.max(3000, Math.round(p.wage * .12 / 1000) * 1000);
      addChoice("homesick", `${p.name} is struggling to settle`, `${p.name} (${NAT_NAME[p.nat] || p.nat}) hasn't settled since he arrived: nobody in the squad speaks his language, he's living in a hotel and the manager says his mind isn't on his football. It's showing on the pitch.`,
        [`Fly his family over and help them find a home (${money(cost)})`, "Ask a senior player to take him under his wing", "Give him time"], { pid: p.id, cost }, 0); }
    if (p.hs.left <= 0) news(`${p.name} finally feels at home: the homesickness that held him back is behind him.`);
  }
}
DECIDE.homesick = (m, i) => { const p = G.players[m.data.pid]; if (!p || !p.hs) return;
  if (i === 0) { spend("staff", m.data.cost); p.hs.left = Math.min(p.hs.left, ri(1, 4)); news(`${p.name}'s family arrive and the club helps them settle into a new home. He's a different man already.`); }
  else if (i === 1) { if (R() < .55) { p.hs.left = Math.min(p.hs.left, ri(3, 7)); news(`The senior pros look after ${p.name}, and he starts to come out of his shell.`); } else news(`The senior players try with ${p.name}, but it doesn't really help: he's still homesick.`); }
  else news(`You decide to give ${p.name} time to settle.`); };

/* ---------- rumours and leaks ---------- */
function rumourWeek() {
  const c = my(); if (!windowOpen() || G.rumW === `${G.year}.${G.phase}.${G.week}` || R() > .1) return; G.rumW = `${G.year}.${G.phase}.${G.week}`;
  const sq = c.squad.map(P).filter(p => p && !p.acad && !p.loan && p.age <= 31 && !(G.rumY || {})[p.id] && !G.inbox.some(m => !m.done && m.pid === p.id && m.type === "bid"));
  const p = sq.sort((a, b) => b.ovr - a.ovr).slice(0, 5)[ri(0, Math.min(4, sq.length - 1))]; if (!p) return;
  const big = bidders().filter(x => x.lvl >= p.ovr - 2 && x.lvl >= TIER_LVL[c.tier] + 3 && canAfford(x, valueOf(p))); if (!big.length) return;
  const b = pick(big.slice().sort((x, y) => y.rep - x.rep).slice(0, 8)), paper = pick(["the Sunday papers", "a tabloid", "a transfer gossip column", "a local reporter", "a national paper"]);
  (G.rumY ||= {})[p.id] = G.year;
  if (R() < .35) addChoice("agentRum", `Rumour: ${p.name} to ${b.name}?`, `${paper[0].toUpperCase() + paper.slice(1)} link ${p.name} with ${b.name}. Word is the story came from his agent: he wants a better contract, and this is how agents apply pressure.`,
    ["Offer him a new deal (a 15% rise, a year longer)", "Call the agent's bluff", "Ignore it"], { pid: p.id, club: b.id }, 2);
  else addChoice("rumour", `Rumour: ${b.name} want ${p.name}`, `${paper[0].toUpperCase() + paper.slice(1)} say ${b.name} are watching ${p.name}. ${wantsMove(p, b, c) ? "He'd be tempted: it's a step up." : "He seems happy here, but stories like this can turn a head."}`,
    ["Deny it: he's not for sale", "Say nothing", "Let it be known he'd cost a fortune"], { pid: p.id, club: b.id }, 1);
}
function rumourBid(p, b, k) { if (p.inj > 0 || (firstSummer() && !p.list)) return false; const c = my(), amt = feeRound(valueOf(p) * k); if (!canAfford(b, amt)) return false;
  addMsg({ type: "bid", keen: wantsMove(p, b, c), pid: p.id, club: b.id, amt, rec: headAdvice(p, amt), title: `${clubLabel(b)} bid ${money(amt)} for ${p.name} (the rumours were true)` }); return true; }
DECIDE.rumour = (m, i) => { const p = G.players[m.data.pid], b = CL(m.data.club); if (!p || !b || p.club !== G.club) return;
  if (i === 0) { p.nfs = true; moodHit(my(), 1); if (wantsMove(p, b, my())) { p.unsettled = Math.max(p.unsettled || 0, 3); p.unsW = `you said he isn't for sale, and he'd like the move to ${b.name}`; news(`You tell the press ${p.name} isn't for sale. The fans love it; he's less sure.`); } else news(`You tell the press ${p.name} isn't for sale, and he's happy to hear it.`); }
  else if (i === 1) { p.unsettled = Math.max(p.unsettled || 0, 2); p.unsW = "you said nothing about the transfer rumours"; if (R() < .45 && rumourBid(p, b, rf(.95, 1.3))) news(`The rumours were true: ${b.name} make a bid for ${p.name}.`); else news(`The ${p.name} story fades away, though it's been a distraction for him.`); }
  else { if (R() < .3 && rumourBid(p, b, rf(1.2, 1.6))) news(`${b.name} take the hint and bid big for ${p.name}.`); else news(`Your price for ${p.name} puts ${b.name} off: the story dies.`); } };
DECIDE.agentRum = (m, i) => { const p = G.players[m.data.pid]; if (!p || p.club !== G.club) return;
  if (i === 0) { p.wage = Math.round(p.wage * 1.15); p.yrs = (p.yrs || 1) + 1; p.unsettled = 0; news(`${p.name} signs an improved deal: ${pw(p.wage)} until ${G.year + p.yrs}. The agent got what he wanted.`); }
  else if (i === 1) { if (R() < .5) { p.unsettled = Math.max(p.unsettled || 0, 6); p.unsW = "you called his agent's bluff"; news(`You call the agent's bluff, and ${p.name} isn't happy about it: he's unsettled for a while.`); } else news(`You call the agent's bluff and it works: ${p.name} gets on with his football.`); }
  else { p.unsettled = Math.max(p.unsettled || 0, 2); p.unsW = "you ignored the stories about his contract"; news(`You ignore the ${p.name} story. It rumbles on for a couple of weeks.`); } };

/* ---------- (1.2.444) a new manager's first weeks ----------
   Why the last one went decides how the players take to the next:
   - sacked while results were poor (below where the squad should be, or a bad run): the usual lift;
   - sacked while the team was doing as expected: a small lift, or a dip if the players liked him (popular or adored);
   - walked out over the way the club is run (your interference): a dip;
   - left on his own (poached, retired): a small lift.
   (1.2.445) AI clubs the same: their sackings, walk-outs under hands-on owners, and managers poached. */
function mgrPoor(c) {
  const L = G.leagues[c.lg], t = L && L.tab && L.tab[c.id], rows = L && L.tab ? Object.values(L.tab) : [];
  const pos = t ? rows.filter(r => r.pts > t.pts || (r.pts === t.pts && r.gf - r.ga > t.gf - t.ga)).length + 1 : 0;
  if (!t) return false;
  const exp = (isMine(c) && G.obj && G.obj.y === G.year && G.obj.exp) || expectedPos(c);
  const lr = (t.form || []).slice(-6), ppg = lr.length >= 4 ? (lr.filter(r => r === "W").length * 3 + lr.filter(r => r === "D").length) / lr.length : 1.5;
  return (t && t.p >= 5 && pos >= exp + 3) || ppg < 1;
}
function mgrGone(how) { const c = my(); if (!c) return; G.mgrGone = { how, y: G.year, pop: G.mgrWas ? G.mgrWas.pop || 0 : 0, poor: G.phase === "season" ? mgrPoor(c) : false }; }
// The new manager's start: [size (times 1.5 on attack and defence), why].
function mgrStart(c) {
  const g = G.mgrGone && G.mgrGone.y === G.year ? G.mgrGone : null;
  return g ? startFx(g.how, g.poor, g.pop, true) : startFx(null, mgrPoor(c), 0, true);
}
function startFx(how, poor, pop, mine) {
  const lift = () => Math.round(rf(.7, 1.3) * 100) / 100, small = () => Math.round(rf(.3, .55) * 100) / 100, dip = p => -Math.round(rf(.5, .8) * (1 + p * .4) * 100) / 100;
  if (!how) return poor ? [lift(), "results had been poor: a fresh start"] : [small(), "a fresh face"];
  if (how === "walked") return [dip(pop), "the last manager walked out over how the club is run, and the players know it"];
  if (how === "sacked") return poor ? [lift(), "results had been poor: a fresh start"] : pop >= .4 ? [dip(pop), `the players liked the manager ${mine ? "you" : "the owner"} sacked while results were fine`] : [small(), "a change nobody was crying out for"];
  return [small(), how === "retired" ? "the last manager retired" : "the last manager left for another job"];
}
/* An AI club's manager: how popular he is with the players. Builds over his first few years, more for some than others. */
const coachPop = co => { if (!co) return 0; co.since ??= G.year - ri(0, 4); co.popR ??= Math.round(rf(-.25, .35) * 100) / 100; return clamp(.2 + co.popR + Math.min(4, G.year - co.since) * .1, 0, 1); };
// An AI club changes manager: the new one's start is decided just as yours is. Returns the old manager.
function aiMgrChange(c, how, co, afterGames) {
  const old = c.coach, poor = G.phase === "season" && how !== "retired" ? mgrPoor(c) : false, pop = coachPop(old);
  c.coach = co || coachFor(c); c.coach.since = G.year;
  if (G.phase === "season") { newBounce(c, afterGames); [c.bounceS, c.bounceWhy] = startFx(how, poor, pop, false); }
  return old;
}
// Hands-on owners drive some managers out mid-season (checked at weeks 10, 20 and 30).
function aiWalkouts() {
  for (const c of G.clubs) { if (c.gone || c.abroad || isMine(c) || !c.own || !c.coach) continue; const h = handsOn(c.own);
    if (h < 60 || R() > (h - 55) / 1000) continue;
    const old = aiMgrChange(c, "walked", null, true);
    if (c.lg === (my() || {}).lg) news(`${old.name} walks out on ${c.name}, fed up with ${c.own.name}'s interference. ${c.coach.name} takes over.`, true); }
}

/* ---------- rival managers with history ---------- */
function exMgrAdd(s, how) { if (!s) return; (G.exMgr ||= []).push({ name: s.name, g: sexOf(s), age: s.age, style: s.phil, form: s.form, tac: s.at.tac, dev: s.at.dev, y: G.year, how }); if (G.exMgr.length > 12) G.exMgr.shift(); }
// A club hiring may take a manager you sacked (he wants to prove you wrong) or one of your old players (who knows you well).
function rivalCoach(c, co) {
  if (G.club == null || isMine(c) || c.abroad) return co; const me = my(), near = Math.abs(c.tier - me.tier) <= 1;
  const busy = new Set(G.clubs.filter(x => x.coach && x.coach.ex).map(x => x.coach.name));
  const sacked = (G.exMgr || []).filter(e => e.how !== "left" && !busy.has(e.name) && G.year - e.y <= 6 && e.age + (G.year - e.y) < 66 && Math.abs(e.tac - co.tac) < 22);
  if (sacked.length && near && R() < .35) { const e = pick(sacked); G.exMgr = G.exMgr.filter(x => x !== e); for (const U of Object.values(G.pools || {})) if (U && U.list) U.list = U.list.filter(x => x.name !== e.name);
    news(`${e.name}, the manager ${e.how === "walked" ? "who walked out on you" : "you sacked"} in ${e.y}, takes charge at ${c.name}. ${pr(e, "He")}'ll want to prove you wrong.`, true);
    return { ...co, name: e.name, g: sexOf(e), age: e.age + (G.year - e.y), style: e.style || co.style, form: e.form || co.form, tac: e.tac, dev: e.dev, ex: { k: e.how === "walked" ? "walked" : "sacked", y: e.y } }; }
  const ps = ((G.alum || {})[me.id] || []).filter(r => r.apps >= 120 && G.year - r.y >= 2 && G.year - r.y <= 20 && !busy.has(r.name));
  if (ps.length && near && R() < .12) { const r = pick(ps);
    news(`Your former player ${r.name} (${r.apps} games for the club) is the new manager of ${c.name}. He knows the place inside out.`, true);
    return { ...co, name: r.name, g: "m", age: ri(36, 50), ex: { k: "player", apps: r.apps } }; }
  return co;
}
// (1.2.444) A manager who left you for another job: your players are fired up to beat him (the edge is yours).
const mgrEdge = (c, o) => { if (!c || !o) return 0; if (isMine(c)) return o.coach && o.coach.ex && o.coach.ex.k === "left" ? 1 : 0;
  const x = c.coach && c.coach.ex; return !x || !isMine(o) ? 0 : x.k === "sacked" || x.k === "walked" ? 1.5 : x.k === "left" ? 0 : .6; };
function rivalMgrAfter(opp, res, gf, ga) {
  const x = opp.coach && opp.coach.ex; if (!x) return; const n = opp.coach.name, s = `${gf}–${ga}`, P_ = k => pr(opp.coach, k);
  if (x.k === "left") { news(res === "W" ? `Your players were fired up to face ${n}, who left you for ${opp.name}, and they beat ${P_("his")} side ${s}.` : res === "L" ? `${n} gets one over on ${P_("his")} old club: ${opp.name} win ${ga}–${gf}, despite your fired-up side.` : `Your fired-up side can't beat ${n}, who left you for ${opp.name}: ${s}.`, true); return; }
  if (x.k === "sacked" || x.k === "walked") news(res === "L" ? `Revenge for ${n}: the manager you sacked beats you ${ga}–${gf} with ${opp.name}, and ${P_("he")} enjoys every second of it.` : res === "W" ? `${n}'s return ends in defeat: you beat ${P_("his")} ${opp.name} side ${s}. ${P_("He")} refuses to shake hands.` : `${n} and ${P_("his")} ${opp.name} side hold you ${s}. ${P_("He")} tells the press ${P_("he")}'s proved a point.`, true);
  else news(res === "L" ? `Your old player ${n} gets one over on his former club: ${opp.name} win ${ga}–${gf}. He doesn't celebrate.` : `${n} gets a warm welcome back, but ${pr(opp.coach, "his")} ${opp.name} side lose ${ga}–${gf}.`);
}

/* ---------- club traditions ---------- */
const TRAD_N = 4;
function tradSeason() {
  const c = my(), T = (G.trad ||= { youth: { n: 0, on: false, bad: 0 }, style: { k: null, n: 0, on: false, bad: 0 } }), y = seasonLabel(G.year);
  const sq = c.squad.map(P).filter(p => p && !p.acad), mins = sum(sq, p => (p.s && p.s.min) || 0); if (!mins) return;
  const share = sum(sq.filter(p => p.yAcad === c.id), p => (p.s && p.s.min) || 0) / mins; T.youth.last = Math.round(share * 100);
  const Y = T.youth;
  if (!Y.on) { Y.n = share >= .35 ? Y.n + 1 : 0; if (Y.n >= TRAD_N) { Y.on = true; Y.bad = 0; moodHit(c, 4); news(`It's become the club's way: ${TRAD_N} seasons running with academy graduates playing a big part (${Y.last}% of the minutes in ${y}). The supporters are proud of it, and they'll expect it to go on.`, true); } }
  else if (share >= .3) { Y.bad = 0; moodHit(c, 2); news(`The club's way: academy graduates played ${Y.last}% of the minutes in ${y}. The supporters love it.`); }
  else if (share < .2) { Y.bad++; moodHit(c, -5);
    if (Y.bad >= 2) { Y.on = false; Y.n = 0; news(`A tradition lost: two seasons with hardly any academy graduates in the side (${Y.last}% of the minutes). Supporters say the club has lost its soul.`, true); }
    else news(`The supporters are unhappy: academy graduates played only ${Y.last}% of the minutes in ${y}. Bringing through our own is the club's way, they say.`, true); }
  const m = staffOf("manager"), k = m && m.phil, S = T.style; if (!k) return;
  if (!S.on) { if (k === S.k) S.n++; else { S.k = k; S.n = 1; } if (S.n >= TRAD_N) { S.on = true; S.bad = 0; moodHit(c, 3); news(`${STYLES[k] ? STYLES[k].l : k} football has become the club's way after ${TRAD_N} seasons. The supporters expect it now.`, true); } }
  else if (k === S.k) { S.bad = 0; moodHit(c, 1); }
  else { S.bad++; moodHit(c, -3); if (S.bad >= 2) { news(`The club's ${STYLES[S.k] ? STYLES[S.k].l.toLowerCase() : S.k} tradition is gone after two seasons of something else.`, true); S.on = false; S.k = k; S.n = 1; } }
}
function tradHire(s) {
  const S = G.trad && G.trad.style; if (!S || !S.on || !s.phil) return;
  if (s.phil !== S.k) { moodHit(my(), -3); news(`Some supporters are uneasy: ${s.name} plays ${STYLES[s.phil] ? STYLES[s.phil].l.toLowerCase() : s.phil} football, and ${STYLES[S.k] ? STYLES[S.k].l.toLowerCase() : S.k} is the club's way.`, true); }
  else { moodHit(my(), 1); news(`${s.name} will keep the ${STYLES[S.k] ? STYLES[S.k].l.toLowerCase() : S.k} football the supporters have come to expect.`); }
}
function tradCard() {
  const T = G.trad, n = TRAD_N; if (!T) return `<section class="card" style="margin-bottom:12px"><div class="card-h"><h3>The club's way</h3></div><p class="small muted">Traditions form after ${n} seasons of the same thing: academy graduates playing a big part (35% of the minutes or more), or the same style of football. Once they're the club's way, the supporters reward you for keeping them and punish you for breaking them.</p></section>`;
  const Y = T.youth, S = T.style, st = k => STYLES[k] ? STYLES[k].l : k;
  const yl = Y.on ? `<b class="good">The club's way</b>: academy graduates played ${Y.last ?? "?"}% of the minutes last season. Keep it above 30%; below 20% the supporters turn.` : `${Y.n} of ${n} seasons with graduates playing 35%+ of the minutes${Y.last != null ? ` (last season ${Y.last}%)` : ""}.`;
  const sl = S.k ? (S.on ? `<b class="good">The club's way</b>: ${esc(st(S.k).toLowerCase())} football. A manager with another style upsets the supporters.` : `${S.n} of ${n} seasons of ${esc(st(S.k).toLowerCase())} football.`) : "No seasons yet.";
  return `<section class="card" style="margin-bottom:12px"><div class="card-h"><h3>The club's way</h3></div><p class="small"><b>Our own:</b> ${yl}</p><p class="small" style="margin-top:4px"><b>Style:</b> ${sl}</p>
    <p class="small muted" style="margin-top:6px">Traditions form after ${n} seasons running. Kept, the supporters reward you each season; broken, they let you know.</p></section>`;
}

/* ---------- the player card ---------- */
function storyTags(p) {
  const out = [];
  if (p.dad) out.push(`Son of ${esc(p.dad.k)} ${esc(p.dad.name)}${p.dad.club != null && CL(p.dad.club) ? ` (${p.dad.apps} games${p.dad.g ? `, ${p.dad.g} goals` : ""} for ${esc(CL(p.dad.club).name)}${p.dad.old ? `, ${p.dad.old}` : ""})` : ""}`);
  if (p.big) out.push(p.big.back ? `Out ${Math.round(p.big.wks / 4.3)} months with ${esc(p.big.k)} (${p.big.y}): ${({ more: "came back stronger", same: "came back as good as ever", less: "never quite the same since", never: "a shadow of his old self since" })[p.big.out]}` : `Out with ${esc(p.big.k)} since ${p.big.y}`);
  if (hsNow(p)) out.push(`<span class="warn">Homesick: not settled yet, and it's affecting his game</span>`);
  return out.length ? `<p class="small" style="margin-top:4px">${out.join("<br>")}</p>` : "";
}

/* ---------- each week ---------- */
function storiesWeek() {
  if (G.club == null) return;
  try { if (G.phase === "season") { if (G.week === 0 && !(G.ycup && G.ycup.y === G.year)) ycupStart(); ycupWeek(G.week - 1); } } catch (e) { console.error("youth cup", e); }
  try { sonsWeek(); } catch (e) { console.error("sons", e); }
  try { bigInjWeek(); } catch (e) { console.error("big injuries", e); }
  try { homesickWeek(); } catch (e) { console.error("homesick", e); }
  try { rumourWeek(); } catch (e) { console.error("rumours", e); }
}
