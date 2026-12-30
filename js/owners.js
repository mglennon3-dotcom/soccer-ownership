/* Rival owners. Every other club has an owner with a style, a fortune and a temper, and the style drives the club:
   how much it spends over its means, how much it builds, how long its managers last, whether it ends up in
   administration, whether it comes after your staff, your players or your sponsors. Clubs change hands in takeovers. */
"use strict";

/* spend: recruiting standard above or below the club's means (rating points out of 100); build: chance a season of
   improving the ground and facilities; patience: how long a manager survives a bad run (0-1); debt: chance a season
   of administration when overstretched; poach: appetite for other clubs' staff and players; media: profile;
   prices: ticket pricing, which moves their supporters; sells: willingness to cash in on stars; loss: how much he'll lose
   in a season out of his own pocket, as a share of the club's income (below zero: he wants a profit). */
const OWNER_STYLES = {
  local:     { l: "Lifelong fan",        d: "Grew up on the terraces. Modest money, cheap tickets, loyal to his managers.", spend: 0, loss: 0.15, build: .25, patience: .9, debt: .01, poach: .1, media: 0, prices: .85, sells: .3, w: 4 },
  sugar:     { l: "Billionaire benefactor", d: "Money no object. Overpays for players and staff, and wants it now.", spend: 6, loss: 1.5, build: .6, patience: .35, debt: .02, poach: .9, media: 6, prices: 1, sells: .1, w: 1 },
  stripper:  { l: "Asset stripper",      d: "Loads the club with debt, sells the best players, squeezes the fans. Clubs he owns often collapse.", spend: -4, loss: -0.25, build: 0, patience: .6, debt: .25, poach: .2, media: -2, prices: 1.3, sells: 1, w: 1 },
  moneyball: { l: "Data-driven investor", d: "Buys undervalued players young and sells at the peak. Steady, clever, rarely overspends.", spend: 2, loss: 0, build: .3, patience: .7, debt: .01, poach: .4, media: 0, prices: 1, sells: .8, w: 2 },
  developer: { l: "Property developer",  d: "More interested in the land than the team: new stands, hotels, retail. The squad comes second.", spend: -1, loss: 0.05, build: .9, patience: .6, debt: .06, poach: .2, media: 1, prices: 1.15, sells: .6, w: 1.5 },
  celebrity: { l: "Celebrity owner",     d: "A famous face. Huge media profile and sponsors flock to him; fans arrive from everywhere.", spend: 3, loss: 0.5, build: .4, patience: .6, debt: .03, poach: .6, media: 12, prices: 1.05, sells: .4, w: .8 },
  multiclub: { l: "Multi-club group",    d: "One of a network of clubs. Moves players around the group, strong scouting, cold-blooded.", spend: 2, loss: 0.15, build: .4, patience: .5, debt: .02, poach: .7, media: 2, prices: 1.05, sells: .7, w: 1.2 },
  absentee:  { l: "Absent owner",        d: "Bought the club and lost interest. No investment, nobody answers the phone, slow decline.", spend: -3, loss: -0.1, build: .02, patience: .8, debt: .05, poach: 0, media: -3, prices: 1.1, sells: .7, w: 2 },
  gambler:   { l: "Reckless gambler",    d: "Spends what he hasn't got. Boom, then bust.", spend: 5, loss: 1, build: .3, patience: .3, debt: .2, poach: .6, media: 3, prices: 1.1, sells: .2, w: 1 },
  fanowned:  { l: "Supporter-owned",     d: "Run by its fans. Cheap tickets, no debt, slow growth, never sold.", spend: -1, loss: 0, build: .2, patience: .85, debt: 0, poach: .05, media: 1, prices: .8, sells: .5, w: 1.5 },
  meddler:   { l: "Very hands-on",             d: "Picks the team from the directors' box. Sacks managers after three defeats; good staff won't work for him.", spend: 2, loss: 0.3, build: .25, patience: .1, debt: .05, poach: .5, media: 4, prices: 1.05, sells: .4, w: 1.5 },
  dynasty:   { l: "Old-money dynasty",   d: "The same family for a century. Steady and proud, until the old man dies and the heir takes over: he sells up or runs it into the ground.", spend: 1, loss: 0.2, build: .3, patience: .75, debt: .03, poach: .3, media: 2, prices: 1, sells: .4, w: 1.2 },
  hostile:   { l: "Hostile neighbour",   d: "Bought the club next door to beat yours. Goes after your staff, your players, your sponsors and your supporters.", spend: 4, loss: 0.8, build: .5, patience: .4, debt: .04, poach: 1, media: 7, prices: .9, sells: .2, w: 0 },
  crypto:    { l: "Crypto or betting money", d: "Fast money from a crypto exchange or a betting firm. Spends big, and can vanish overnight.", spend: 5, loss: 1, build: .3, patience: .4, debt: .03, poach: .7, media: 4, prices: 1.05, sells: .3, w: .8 },
  explayer:  { l: "Former player",       d: "A club legend who came back as owner. The fans adore him; he hires his old teammates as managers, whether they're any good or not.", spend: 0, loss: 0.2, build: .25, patience: .75, debt: .02, poach: .2, media: 4, prices: .9, sells: .4, w: 1 },
  academy:   { l: "Youth evangelist",    d: "Believes in the academy above all. Brings players through and sells them on.", spend: -1, loss: 0, build: .3, patience: .8, debt: .01, poach: .3, media: 1, prices: .95, sells: .9, w: 1.5 },
};
const OWNER_CORP = ["Holdings", "Capital", "Group", "Partners", "Sports", "Investments", "Global"];
/* A company that owns or invests in a club: lower down the pyramid it's usually a local firm (the town's builder, a
   family business, a regional group), at the top a national or international one. */
function companyName(c) {
  if (c && !c.abroad && R() < (LOCAL_SPONS[c.tier] || 0)) { const town = c.town || c.name.split(" ")[0], sur = pick(NAMES.ENG[1]), r = R();
    return r < .35 ? `${town} ${pick(["Holdings", "Group", "Developments", "Properties", "Enterprises"])}` : r < .7 ? `${sur} ${pick(["Group", "Holdings", "& Sons", "Family Holdings"])}` : `${sur} ${pick(LOCAL_TRADE)}`; }
  return pick(BRANDS) + " " + pick(OWNER_CORP);
}
/* (1.2.405) Crypto and betting money: a much wider choice of names (it used to be 36, so the same few came round
   again), in a few shapes, and never one another club's owner already has. */
const CR_A = ["Coin", "Chain", "Bet", "Block", "Punt", "Token", "Hash", "Satoshi", "Lumen", "Nova", "Apex", "Quant", "Orbit", "Flux", "Pixel", "Byte", "Nebula", "Zenith", "Vortex", "Griffin", "Odds", "Spin", "Jackpot", "Lucky", "Ace", "Turbo", "Mint", "Tally", "Crypt", "Vega", "Hyper", "Solar", "Polar", "Bit", "Stack", "Wager", "Arc", "Volt", "Prism", "Echo"];
const CR_B = ["Vault", "Stake", "Hub", "X", "Max", "Rush", "Swap", "Pay", "Fi", "Dex", "Bet", "Bit", "Pool", "Nest", "Port", "Wave", "Spark", "Forge", "Gate", "Line", "Spin", "Win", "Play", "Flow", "Grid", "Mint", "Link", "Deck", "Zone", "One"];
const CR_C = ["Capital", "Labs", "Exchange", "Gaming", "Sports", "Ventures", "Digital", "Global", "Markets", "Group", "Holdings", "Network", "Protocol", "Foundation", "Entertainment", "Interactive"];
const CR_SOLO = ["BetNova", "Coinvault", "Stakewell", "Puntastic", "Oddsflow", "Hashtag Capital", "Blockbet", "Spinmint", "Tallyline", "Jackpot Galaxy", "Lucky Lumen", "Turbobet", "Zenbet", "Moonstake", "Goldchain", "Redline Gaming", "Bluechip Bet", "Northstar Digital", "Sevens Sports", "Highroller Holdings"];
function cryptoName() {
  const taken = new Set((G.clubs || []).filter(k => k && k.own && k.own.name).map(k => k.own.name));
  for (let i = 0; i < 20; i++) { const r = R(), n = r < .45 ? pick(CR_A) + pick(CR_B) : r < .8 ? `${pick(CR_A)}${R() < .5 ? pick(CR_B) : ""} ${pick(CR_C)}` : r < .9 ? pick(CR_SOLO) : `${pick(CR_A)}${pick(CR_B)}.io`;
    if (!taken.has(n) && !/^(\w+)\1/i.test(n)) return n; }
  return `${pick(CR_A)}${pick(CR_B)} ${pick(CR_C)}`;
}
function newOwner(c, style) {
  style = style || wpick(Object.keys(OWNER_STYLES), k => OWNER_STYLES[k].w * (k === "sugar" || k === "celebrity" ? (c.tier <= 3 ? 2 : .7) : 1));
  const corp = ["multiclub", "stripper", "moneyball", "developer"].includes(style) && R() < .6;
  let wealth = style === "fanowned" ? 0 : Math.round(Math.pow(10, rf(5.5, 7.5) + (8 - c.tier) * .22 + (style === "sugar" ? 1.6 : style === "celebrity" ? .7 : 0)));
  // (1.2.208) Real billionaires (£2-15bn) buy clubs near the top: most benefactors there, and some celebrities and groups.
  if (c.tier <= 2 && R() < ({ sugar: .6, celebrity: .25, multiclub: .3 }[style] || 0)) wealth = Math.max(wealth, Math.round(Math.pow(10, rf(9.3, 10.2))));
  const name = corp ? companyName(c) : style === "fanowned" ? `${c.town} Supporters' Society` : style === "dynasty" ? `The ${pick(NAMES.ENG[1])} family`
    : style === "crypto" ? cryptoName() : nameFor("ENG");
  return { name, style, wealth, since: G.year, flash: R() };
}
// AI grounds have sites too: room to grow, then no further (never past 90,000).
const aiSite = c => c.site ??= Math.max(c.cap || 0, newSite(c.cap || 1000));
/* AI clubs move too: when the ground is nearly as big as its site allows and the support has outgrown it. Owners who
   like building move more often; a property developer looks out of town, a lifelong fan, a former player or the
   supporters themselves stay close. A long move costs them supporters, as it would you. The owner pays the bill, less
   what the old ground sells for. */
/* Whether an AI club moves is a weighing of reasons. Pressures: a hemmed-in site (little or no room left), demand (a
   full ground, fans turned away), a ground too small for the division, an old ground. The owner: builders and
   developers move readily, absent owners rarely, supporter-owned clubs cautiously. Money: a club cutting costs, losing
   money or already in debt holds back. The fans: strong demand pushes it on; a loyal and hardcore support pulls a move
   closer to home. */
function moveOdds(c) {
  const S = ownStyle(c), st = c.own.style, age = groundAge(c), room = (aiSite(c) - c.cap) / Math.max(1, c.cap);
  const att = aiEstimate(c).att, full = att / Math.max(1, c.cap), small = c.cap < STADIUM_T[c.tier] * .65;
  const hemmed = room < .1, cramped = room < .25, demand = full >= .95 || c.fans * 1.25 > c.cap, dated = age >= 70;
  if (!(hemmed || cramped || small || dated) || !(demand || small || dated)) return 0;  // it has to need the room and the fans
  let p = .008 + (hemmed ? .03 : cramped ? .012 : 0) + (full >= .95 ? .03 : full >= .85 ? .012 : 0) + (c.fans * 1.25 > c.cap ? .01 : 0) + (small ? .02 : 0) + Math.max(0, age - 60) * .0006;
  p *= (.3 + S.build * 1.4) * (st === "fanowned" ? .8 : 1);                                        // the owner's appetite for building
  const inc = (c.aiFin || {}).inc || aiIncome(c);
  if (c.cut) p *= .3; if (c.aiFin && c.aiFin.net < -inc * .2) p *= .6; if ((c.debt || 0) > inc) p *= .4;  // money worries
  if (st !== "fanowned" && c.own.wealth > (1.5e6 + c.cap * 1.5 * perSeat(c.cap * 1.5)) * 2) p *= 1.4;  // a rich owner
  return p;
}
/* A new ground is rare: about one every two years across the whole pyramid (one to three years apart), as in England
   since the all-seater rebuilds. When one is
   due, the club with the strongest case (the odds above) gets it. */
function aiMoveCheck(c) {
  if (G.groundNext == null) G.groundNext = G.year + ri(1, 3);
  if (G.year < G.groundNext || G.groundY === G.year) return;
  // A club that has built a new ground won't build another for at least 20 years.
  if (c.abroad || c.build || (c.moved && G.year - c.moved.y < 20) || G.year - aiOpened(c) < 20 || R() > moveOdds(c)) return;
  const S = ownStyle(c), st = c.own.style, roots = fanShare(c, "loyal") + fanShare(c, "hard");  // a loyal, hardcore support wants to stay close
  // The owner's own leaning (a developer likes cheap land far out, a local owner stays close), then what the supporters
  // want: a fan-owned club follows them, most owners listen, a stripper or a fund barely does.
  const lean = st === "developer" ? { near: .5, edge: 2, far: 2.5 } : ["local", "explayer", "fanowned", "dynasty"].includes(st) ? { near: 3, edge: 1.5, far: .3 } : { near: 2, edge: 2, far: 1 };
  const listen = { fanowned: 1.5, local: 1.1, explayer: 1.1, dynasty: 1, developer: .35, stripper: .1, absentee: .3, gambler: .6 }[st] ?? .8;
  const cap = clamp(Math.round(Math.max(c.cap * rf(1.3, 1.8), c.fans * 1.2) / 500) * 500, c.cap + 1000, SITE_MAX);
  const opts = Object.entries(SITE_KINDS).map(([k, K]) => { const km = ri(...K.km), site = clamp(Math.round(cap * rf(1.3, 2) * (k === "near" ? rf(.6, 1) : 1) / 500) * 500, c.cap + 500, SITE_MAX); return { k, km, site, pref: sitePref(c, { k, km, site }) }; });
  const ch = wpick(opts, o => lean[o.k] * Math.exp(clamp(o.pref.mood, -20, 12) / 8 * listen)), kind = ch.k, K = SITE_KINDS[kind], km = ch.km, site = ch.site;
  const cost = 1.5e6 + cap * perSeat(cap) + site * K.land * landK(c) - aiSite(c) * 150 * landK(c);
  // Paid partly by the owner, the rest borrowed against the new ground (supporters' trusts borrow most of it), or
  // all of it borrowed.
  if (!aiFund(c, S, Math.max(0, cost), Infinity, 6)) return;
  // Work starts: a season to build (two for a big ground). They keep playing at the old ground meanwhile.
  // The same building time as yours (construction weeks for that size, plus a few for a move), counted week by week.
  G.groundY = G.year; G.groundNext = G.year + ri(1, 3);
  const wks = groundWeeks(cap) + 4; c.build = { cap, site, km, kind, mood: ch.pref.mood, left: wks, total: wks, open: G.year + Math.floor((wks + G.week) / 54) };
  if (nearMe(c)) news(`${c.name} start building a new ${cap.toLocaleString("en-GB")}-capacity ground ${km <= 3 ? "just down the road" : `${km} km away`}: about ${wks} weeks of work.${squeeze(c) < .95 ? " They'll be spending less on the team while it goes up." : ""}`, c.lg === (my() || {}).lg);
}
const nearMe = c => c.lg === (my() || {}).lg || (c.half === (my() || {}).half && Math.abs(c.tier - (my() || {}).tier) <= 1) || isDerby(my(), c);
/* While a new ground goes up, the club tightens its belt, depending on who owns it: a billionaire doesn't notice, the
   showmen and gamblers barely, most owners cut back a little, supporters' trusts and developers more, and absent
   owners and asset strippers most. */
const BUILD_SQUEEZE = { sugar: 1, celebrity: .95, gambler: .95, crypto: .95, hostile: .95, multiclub: .9, meddler: .9, explayer: .88, dynasty: .88, moneyball: .85, local: .85, academy: .85, fanowned: .8, developer: .8, absentee: .75, stripper: .7 };
const squeeze = c => c.build ? BUILD_SQUEEZE[(c.own || {}).style] ?? .85 : 1;
// Every week, AI building work moves on, the same as yours.
function boostWeek() { if (G.phase !== "season") return; for (const c of G.clubs) { if (c.bounceW) delete c.bounceW; else if (c.bounce > 0 && !--c.bounce) delete c.bounceWhy; if (c.compl) delete c.compl; } }
function aiBuildWeek() { boostWeek(); for (const c of G.clubs) if (c.build && c.build.left != null && !c.gone && --c.build.left <= 0) aiMoveIn(c); }
function aiMoveIn(c) {
  const b = c.build, old = c.cap; c.build = null; setHoney(c); if (b.kind) c.loc = locForMove(c, b.kind);
  (c.grounds ||= []).push({ from: aiOpened(c), to: G.year, cap: old }); c.cap = b.cap; c.site = b.site; c.moved = { y: G.year, km: b.km, from: old }; c.opened = G.year;
  // What the supporters thought of the site decides how many follow (a move they backed costs very few).
  const mood = b.mood ?? moveMood(c, b.km);
  let lost = siteLoss(c, { km: b.km }, mood); if (lost > 0) { c.fans = Math.round(c.fans * (1 - lost)); const m = fanMix(c); m.comm = Math.max(5, m.comm - 4); m.fair += 3; normMix(m); }
  if (mood > 0) c.mood = clamp((c.mood || 60) + Math.min(5, mood), 0, 100);
  if (nearMe(c)) news(`${c.name} move into their new ${b.cap.toLocaleString("en-GB")}-capacity ground${b.km > 3 ? `, ${b.km} km from the old one` : ""}${lost ? `; about ${Math.round(lost * 100)}% of their support won't follow` : ""}.`, c.lg === (my() || {}).lg);
}
const ownStyle = c => OWNER_STYLES[(c.own || {}).style || "local"];
// What an AI club recruits to: its division and standing, plus what its owner will spend.
function clubStandard(c) { const S = ownStyle(c), rich = clamp(Math.log10(Math.max(1, c.own.wealth) / 1e6) / 3, 0, 1.3); return TIER_LVL[c.tier] + ((G.lvlAdj || [])[c.tier] || 0) + (c.rep - TIER_REP[c.tier]) * (c.tier === 1 ? .45 : .7) + S.spend * (S.spend > 0 ? rich : 1) - (c.ded ? 2 : 0) - (c.cut ? 2.5 : 0) + (c.push && lossTol(c) > .3 ? 1 : 0) - (1 - squeeze(c)) * 8 + (c.chase ? 2 : 0) + clamp((c.feeAvg || 0) / Math.max(1, aiIncome(c)) * 10, 0, 2) - (c.abroad || !c.own ? 0 : clamp((aiBill(c) / Math.max(1, aiBudget(c)) - 1.05) * 12, 0, 6)); }  // a wage bill beyond the budget: he aims lower until it's back in line  // transfer profit is reinvested in the squad

/* Each summer: owners build, spend, sometimes go bust, sometimes sell up. */
// A former player's managers are his old teammates: picked for loyalty, not ability.
// Owners who spend hire better staff and pay above the going rate; tight owners hire cheaper and pay below it.
// What an AI club pays: the going rate scaled by its pay level (set each summer from what it can afford). Clubs abroad
// pay by their owner's spending.
/* How much a league abroad pays and charges against the Premier Division's levels for the same player: the big three
   about 60%, France half, the next tier down a little over a third, the rest a fifth to a quarter. */
const FSTR = { ESP: .62, GER: .6, ITA: .58, FRA: .5, POR: .38, NED: .38, TUR: .38, BEL: .35, GRE: .25, DEN: .25, AUT: .25, SCO: .25, SUI: .28, CZE: .22, SCA: .22, POL: .2, CYP: .2, CRO: .2, SWE: .2, UKR: .2, HUN: .18, ROU: .18 };
const fStr = c => (c && c.abroad && FSTR[c.country]) || 1;
/* The most an AI club pays any player a week, by division: what the real top earners make there (a reckless owner's
   one statement signing a season is the exception). Non-league is held by the owner's own limit. */
const DIV_WAGE_TOP = [0, 300e3, 75e3, 40e3, 15e3, 10e3, 4e3, 1.5e3];
// Each division's typical (median) weekly wage at an AI club.
const DIV_WAGE_MED = [0, 72e3, 19e3, 4e3, 2e3, 1e3, 400, 65];
/* Setting every AI club's contracts at its division's standard: each player paid the going rate for his rating there
   (aiWage), then the whole division scaled so its median matches the division's typical wage, then capped at its top
   wage. Used when a world is made, and once on older saves whose starting contracts were on a single scale. */
function standardWages() {
  for (let t = 1; t <= 7; t++) {
    const ps = []; for (const c of G.clubs) { if (c.gone || c.abroad || isMine(c) || c.tier !== t) continue; for (const id of c.squad) { const p = P(id); if (p && !p.acad && !p.loan) { p.wage = aiWage(p, c); ps.push([p, c]); } } }
    if (!ps.length) continue; const w = ps.map(([p]) => p.wage).sort((a, b) => a - b), k = DIV_WAGE_MED[t] * 52 / Math.max(1, w[w.length >> 1]);
    for (const [p, c] of ps) p.wage = Math.min(wageCap(c), Math.max(500, Math.round(p.wage * k / 100) * 100));
  }
  // The leagues abroad, the same way: rated pay at the league's level, scaled to its typical wage, capped.
  for (const code of Object.keys(FWAGE_MED)) {
    const ps = []; for (const id of G.foreign || []) { const c = CL(id); if (!c || c.country !== code) continue; for (const pid of c.squad) { const p = P(pid); if (p && !p.acad && !p.loan) { p.wage = aiWage(p, c); ps.push([p, c]); } } }
    if (!ps.length) continue; const w = ps.map(([p]) => p.wage).sort((a, b) => a - b), k = FWAGE_MED[code] * 52 / Math.max(1, w[w.length >> 1]);
    for (const [p, c] of ps) p.wage = Math.min(wageCap(c), Math.max(500, Math.round(p.wage * k / 100) * 100));
  }
}
// And the most an AI club pays in a transfer fee, by division (about the real record fees there).
const DIV_FEE_TOP = [0, Infinity, 35e6, 6e6, 2e6, 5e5, 2e5, 5e4];
// Abroad: £500k a week scaled by the league's strength (Spain about £310k, the smaller leagues about £100k).
const wageCap = c => !c || isMine(c) ? 500e3 * 52 : c.abroad ? Math.round(500e3 * 52 * fStr(c)) : DIV_WAGE_TOP[c.tier] * 52;
// Each league abroad's typical (median) weekly wage.
const FWAGE_MED = { ESP: 44e3, GER: 42e3, ITA: 40e3, FRA: 30e3, POR: 19e3, NED: 19e3, TUR: 18e3, BEL: 17e3, GRE: 6e3, DEN: 5e3, CZE: 4e3, POL: 4e3, SCA: 4e3, CYP: 4e3, SUI: 2.5e3, AUT: 2.5e3, SCO: 2.5e3, CRO: 2e3, HUN: 1.5e3, SWE: 1.5e3, ROU: 1.5e3, UKR: 1.5e3 };
const feeCap = c => !c || c.abroad || isMine(c) || reckless(c) ? Infinity : DIV_FEE_TOP[c.tier];  // a reckless owner's splash is the exception
const aiWage = (p, c) => Math.min(wageCap(c), Math.round(wageAt(p.ovr, c.abroad ? 1 : c.tier) * (c.abroad ? clamp(1 + ownStyle(c).spend * .05, .78, 1.3) * fStr(c) : (c.pay ?? 1) * ((G.wInf || [])[c.tier] || 1)) / 100) * 100);  // nobody earns more than £500k a week
/* ---------- AI club money ----------
   Every AI club has a wage budget: on average what a club like yours spends in that division, less under a tight owner,
   more under a spender, and more again while promotion is in reach. The owner covers any loss from his own fortune, up to
   what he'll stand: some won't lose a cent, some will lose a lot. Lose more than that and he orders cuts; run out of money
   and he has to sell, or the club goes into administration. */
// The going wage budget in each division: what its clubs actually pay, worked out afresh each summer.
function calcTierW() { const w = [0]; for (let t = 1; t <= 7; t++) { const cs = G.clubs.filter(c => !c.gone && !c.abroad && c.tier === t && !isMine(c)); w[t] = cs.length ? Math.round(avg(cs.map(aiBill)) / 1e4) * 1e4 : Math.round(24 * wageFor(TIER_LVL[t]) / 1e4) * 1e4; } return w; }
const tierWages = t => (G.tierW ||= calcTierW())[t];
// (1.2.214) The going rate in an English division: the standard wage for his rating there, times the division's pay level
// (G.wInf: set at the start so wage bills fit income, then drifting with what clubs can afford). What players ask of you,
// and what they think they're worth, follow it, as AI clubs' offers do.
const marketWage = (ovr, tier) => Math.round(wageAt(ovr, tier) * ((G.wInf || [])[tier] || 1) / 100) * 100;
// AI staff pay by skill: each coach against what's normal for an AI coach of his club's standing (same 25%-per-10 rule).
const r200s = v => to20(staffEq(v)) * 10;
const aiCoachPayF = x => x.coach ? clamp(Math.pow(1.25, (r200s((x.coach.tac + x.coach.dev) / 2) - r200s(aiStaffLvl(x.rep))) / 10), .5, 2) : 1;
const aiYouthPayF = x => clamp(Math.pow(1.25, (r200s(aiYouthScout(x)) - r200s(YSCOUT_T[x.tier] + youthPedigree(x) * 3)) / 10), .5, 2);
function aiEstimate(x) {
  const S = x.own ? OWNER_STYLES[x.own.style] : {}, ticket = Math.max(3, Math.round(ticketRef(x) * (S.prices || 1)));
  const pf = priceFactor(ticket, ticketRef(x), 1.3 + fanShare(x, "comm") * .8), sw = 1 + fanShare(x, "loyal") * .15 + fanShare(x, "fair") * (x.push ? .3 : -.15);
  const att = Math.round(Math.min(x.cap || 1e9, (x.fans * .8 * pf + x.fans * .35 * pf * .9) * sw * (1 + .1 * honey(x)) * LOC(x).att));
  const staff = staffWage("manager", x.rep) * aiCoachPayF(x) + staffWage("youth", x.rep) * aiYouthPayF(x) + staffWage("recruit", x.rep);
  // (1.2.198) The biggest Premier clubs are global brands: commercial income climbs steeply with standing at the top.
  const comm = COMM_T[x.tier] * (.6 + x.rep / 60) * Math.sqrt(Math.max(.15, x.fans / FAN_T[x.tier])) * (1 + (S.media || 0) * .02) * (x.tier === 1 ? 1 + Math.max(0, x.rep - 75) / 5 : 1);
  const merch = x.fans * .007 * 52 * REF_SHIRT[x.tier] * .55 * clubPop(x);  // a year's shirt profit: supporters times popularity
  return { ticket, att, staff, comm, merch };
}
// A season's income: TV, the gate (plus bar and shop), sponsors.
// (plus a little for cup runs, merit money and selling players).
// (1.2.41) The gate counts children's cheaper tickets at semi-professional clubs (ticketYield); the bar and food are what's left after stock and
// staff, about a quarter of ticket money (was 35% before costs).
function aiIncome(c) { const e = aiEstimate(c); return (TV[c.tier] + paraOf(c) / 1.08 + e.att * e.ticket * 23 * (ticketYield(c) + .25) + e.comm + e.merch) * 1.08; }
// The wage bill: a loanee in costs his share; a player loaned out still costs the rest (loanOutW).
const aiBill = c => sum(c.squad, id => { const p = G.players[id]; return p && !p.acad ? p.wage * (p.loan && p.loan.ai && p.loan.to === c.id ? p.loan.share : 1) : 0; }) + (c.loanOutW || 0);
const aiOps = c => aiEstimate(c).att * REF_TICKET[c.tier] * 23 * MD_OPS;  // match-day operations
// Travel, utilities, insurance and medical bills, and grading works on arriving in a new division.
const aiExtra = c => TRAVEL[c.tier] * 23 + 6000 + (c.cap || 0) * 6 + (c.cap || 0) * 40 * (ageUpF(G.year - aiOpened(c)) - 1) + 4000 * (c.train || 0) + aiBill(c) * INSURE * .7 + MED[c.tier] * 4 + (c.upNow ? gradingCost(c, c.tier) : 0);
// Debt: interest and repayments of about a tenth of what's owed a year (a 25-year stadium loan, roughly).
const aiDebtService = c => (c.debt || 0) * .1;
// Transfer fees, spread over contracts (amortisation): about a tenth of the squad's value a year in the Premier, less further down. At the top this is
// where much of the money goes, so clubs pay players close to the going rate rather than inflating wages.
const AMORT = [0, .07, .04, .02, .01, 0, 0, 0];  // (older saves: a club's squad with no recorded fees is charged a share of its value)
// Each fee the club actually paid, spread over four years from the season he joined.
const aiAmort = c => sum(c.squad, id => { const p = G.players[id]; if (!p || p.acad || p.loan) return 0;
  const t = (p.tx || []).filter(x => x[3] === c.id).pop(); return t && t[4] > 0 && G.year - t[0] < 4 ? t[4] / 4 : 0; });
const aiCosts = c => aiBill(c) + aiEstimate(c).staff + tierWages(c.tier) * .12 + aiOps(c) + aiExtra(c) + aiDebtService(c) + aiAmort(c);  // wages, staff, ground and running costs
const lossTol = c => { const o = c.own || {}; if (o.tol == null) o.tol = Math.round(((OWNER_STYLES[o.style || "local"].loss || 0) + normal() * .1) * 100) / 100; return o.tol; };
/* Every club budgets to break even: its wage budget is what its income leaves after staff, running and match-day costs.
   The owner then bends it: a profit-seeker budgets for a surplus, a spender for a loss (his tolerance), more again while
   chasing promotion, less while cutting back. A big following, a good ground or a strong commercial pull all show up
   as income, so they show up here. */
// Transfer profit helps, but only so far: wages are a commitment for years, and a big sale isn't repeated every season.
/* (1.2.39) Selling clubs live on it: money from player sales goes back into the squad (up to 60% of income below the
   Premier Division, 25% in it), and the spending rules count it as income, as the real ones count profit on player sales. */
const feeReinvest = c => c.abroad ? .12 : c.tier === 1 ? .4 : .6;
// (1.2.214) How much of a sale goes straight back into the transfer budget (was half: clubs banked the rest, so nearly
// all of them made a profit and their owners grew steadily richer).
const SALE_SPEND = .9;
const aiAfford = c => Math.max(tierWages(c.tier) * .5, aiIncome(c) + Math.min(Math.max(0, c.feeAvg || 0), aiIncome(c) * feeReinvest(c)) - aiEstimate(c).staff - tierWages(c.tier) * .12 - aiOps(c) - aiExtra(c) - aiDebtService(c) - aiAmort(c));
/* What he aims for. Like real football, most clubs spend beyond their means and the owner covers the gap: the planned
   loss (a share of income) is deepest in the First Division, where everyone gambles on promotion, and smallest at the
   top. Careful owners (supporters' trusts, data-driven investors, youth evangelists) plan a small loss; profit-seekers
   plan a surplus; big spenders lose far more. (His tolerance is separate: how far beyond the plan he'll stand before
   ordering cuts.) */
const TIER_LOSS = [0, .2, .52, .42, .37, .42, .32, .27];  // (1.2.47: Premier .12 to .2: its clubs were banking money they could spend)
const spendTarget = c => { const l = lossTol(c), st = (c.own || {}).style; if (l < 0) return l;
  let t = TIER_LOSS[c.tier] * (["fanowned", "moneyball", "academy"].includes(st) ? .4 : 1) + (l >= .5 ? l * .3 : 0);
  // (1.2.221) He only plans losses he can keep up for about six years: a small fortune means a small planned loss.
  // Reckless owners plan past it (boom and bust); a supporters' trust doesn't pay out of a fortune.
  if (!reckless(c) && st !== "fanowned" && !c.abroad) t = Math.min(t, Math.max(0, c.own.wealth) / 6 / Math.max(1, aiIncome(c)));
  // In the four professional divisions the spending rule caps losses; reckless owners plan past it anyway.
  return c.tier <= 4 && !reckless(c) ? Math.min(t, SPEND_LIMIT - .05) : t; };
function aiBudget(c) { const b = aiAfford(c) * squeeze(c) * (c.chase ? 1.2 : 1) * clamp(1 + spendTarget(c), .7, 2) * (c.cut ? .85 : 1) * (c.push ? 1 + Math.max(0, lossTol(c)) * .2 : 1);
  // The spending rule: in the professional divisions only reckless owners plan to lose more than it allows.
  if (c.cook) { const cap = salaryCap(c.tier); return Math.max(b, isFinite(cap) ? cap : b) * 2; }  // cooking the books: money no object (players still have to want to come)
  let w = Math.min(c.tier <= 4 && !reckless(c) ? Math.min(b, aiAfford(c) + aiIncome(c) * (SPEND_LIMIT - .12)) : b, salaryCap(c.tier));
  // The squad cost rule (and UEFA's, in Europe): a sensible owner keeps wages plus fees inside it, with a little room.
  if (c.tier <= 4 && !reckless(c)) { let lim = SCR_LIMIT[c.tier] * scrRevenue(c); if (europeBound(c)) lim = Math.min(lim, UEFA_SCR * aiIncome(c)); w = Math.min(w, Math.max(tierWages(c.tier) * .5, lim * .88 - aiAmort(c))); }
  else if (c.tier >= 5 && !c.abroad) w = Math.min(w, nlWageCap(c) * .85);  // leaving the owner room for the odd statement signing
  return c.abroad ? w : Math.max(w, wageFloor(c)); }
/* The wage floor (1.2.48): every English AI club spends at least 55% of its income on player wages, counting a rolling
   average of its player sales as income, so money from selling goes to the players rather than the bank. It stays
   inside the spending rule (the squad cost limit, with a little room) for owners who keep to it. */
const WAGE_FLOOR = .55;
function wageFloor(c) {
  if (c.abroad || isMine(c)) return 0;
  // (1.2.214) At least the division's wage level (WAGE_SHARE) of normal income, so budgets match what players are paid there.
  const f = Math.max(WAGE_FLOOR * (aiIncome(c) + Math.max(0, c.feeAvg || 0)), WAGE_SHARE[c.tier] * aiIncome(c));
  if (c.tier <= 4 && !reckless(c)) { let lim = SCR_LIMIT[c.tier] * scrRevenue(c); if (europeBound(c)) lim = Math.min(lim, UEFA_SCR * aiIncome(c)); return Math.min(f, lim * .95 - aiAmort(c)); }
  return f;
}
// Each summer a club under its floor brings its players' pay up to it (up to half as much again in a year, within the
// division's top wage): the better players' new deals, bonuses, a club that pays its way.
/* (1.2.104) Each summer an AI manager retrains players into the type their attributes suit best: the better his player
   development, the more of the squad he gets to (a fifth to nine-tenths). It uses up the player's one retrain. */
function aiTypeFix(c) {
  if (!c.coach || isMine(c)) return; const share = clamp((c.coach.dev || 40) / 100, .2, .9);  // (they take time and can fail, as yours do)
  for (const id of c.squad) { const p = G.players[id]; if (!p || !typeFixable(p) || p.loan || R() > share) continue;
    const best = archetypeOf({ ...p, style: null }); if (!best || best[3] === p.style) continue;
    if (!p.rt) startRetrain(p, "type", best[3], c); }
}
function aiWageFloor(c) {
  // (1.2.262) In a division at the pay ceiling the floor can't lift a squad's pay past its going rate there (Premier clubs'
  // income would otherwise drag pay straight back up).
  const atCap = !c.abroad && ((G.wInf || [])[c.tier] || 1) >= winfMax(c.tier) - 1e-9;
  const target = atCap ? Math.min(wageFloor(c), aiGoRate(c) * (c.tier === 1 ? 1.2 : 1.45)) : wageFloor(c), bill = aiBill(c); if (!(target > bill) || bill <= 0) return;
  const k = Math.min(1.5, target / bill), cap = wageCap(c);
  for (const p of c.squad.map(P)) if (p && !p.acad && !(p.loan && p.loan.to === c.id) && p.wage) p.wage = Math.min(cap, Math.round(p.wage * k / 100) * 100);
}
/* The salary cap, in the Premier Division only: no AI club's wage bill there may go past twice the division's average (set again each summer
   as wages move). Up to it, how much they spend is the owner's call; only an owner cooking the books goes beyond it. */
const CAP_MULT = 2;
const salaryCap = t => t === 1 ? Math.round((tierWages(t) || 1) * CAP_MULT / 1e4) * 1e4 : Infinity;  // the Premier Division only: below it owners spend what they like
// Pay level: the budget against what its squad would cost at the going rate. Wages drift toward it each year.
// (1.2.215) At the division's going rate (its pay level included), so a club's own pay level sits around the market.
const aiGoRate = (c, base) => sum(c.squad, id => { const p = G.players[id]; return p && !p.acad && !p.loan ? (base ? wageAt(p.ovr, c.tier) : marketWage(p.ovr, c.tier)) : 0; });
const payLevel = c => clamp(aiBudget(c) / Math.max(1, aiGoRate(c)), .5, c.tier === 1 ? 1.2 : 1.45);  // Premier pay is held nearer the going rate
// The most he'll lose in a season: more while chasing promotion.
const lossCap = c => aiIncome(c) * lossTol(c) * (c.push ? 1.6 : 1);
/* A new stand or an extension, paid for at the same prices as yours: the owner puts in part, the rest is borrowed.
   An owner who can't find his share, or a club whose borrowing would pass a year's income, doesn't build. */
function aiExpand(c, S = ownStyle(c)) {
  const to = Math.min(aiSite(c), Math.round(c.cap * rf(1.08, 1.25) / 100) * 100), add = to - c.cap; if (add <= 0) return;
  if (aiFund(c, S, Math.round(add * perSeat(to) * 1.1 / 1e4) * 1e4, 1)) c.cap = to;
}
/* Paying for building work. Usually the owner puts in part and the club borrows the rest, keeping its borrowing under
   `lim` years of income. Some owners borrow the whole lot instead (reckless ones often, a careful one rarely, and
   more often when they can't find their share), and then the limit is three years' income (six for a new ground): the debt can drag the
   club down for years and, with a bad run, into administration. Supporters' trusts borrow most of it, never all. */
/* (1.2.214) A club that can't afford it doesn't build: not while cutting back, under an embargo, or losing more than its
   owner plans to; and its total borrowing stays within a year's income for an expansion, two for a new ground (a loan
   is repaid over years out of income). Only an asset stripper loads a club with debt regardless. */
function aiFund(c, S, cost, lim, allLim = 3) {
  const fan = c.own.style === "fanowned", strip = c.own.style === "stripper", inc = (c.aiFin && c.aiFin.inc) || aiIncome(c), debt = c.debt || 0;
  const fin = c.aiFin && c.aiFin.y >= G.year - 1 ? c.aiFin : null, losing = fin && fin.net < -inc * (Math.max(0, spendTarget(c)) + .05);
  if (!strip && (c.cut || c.emb || losing)) return false;
  const cap = strip ? allLim : lim === Infinity ? 2 : Math.min(lim, 1);
  const share = fan ? .8 : clamp(.5 + Math.max(0, lossTol(c)) * -.2 + (S.debt || 0) * 1.2, .3, .8), can = fan || c.own.wealth >= cost * (1 - share);
  if (!fan && R() < clamp((S.debt || 0) * 3 + (can ? .05 : .15), 0, .7) && debt + cost <= inc * cap) { c.debt = Math.round(debt + cost); c.allLoan = (c.allLoan || 0) + 1; return true; }
  if (!can || debt + cost * share > inc * cap) return false;
  if (!fan) c.own.wealth = Math.round(c.own.wealth - cost * (1 - share));
  c.debt = Math.round(debt + cost * share); return true;
}
const OWNER_TAKE = .15;
function aiAccounts(c) {
  // (1.2.209) Fees paid are charged through aiAmort (each spread over four years) and nowhere else: charging the year's net
  // spending as well counted every signing twice. Sales count in full in the year they're made.
  const o = c.own, fees = c.tnet || 0, sold = c.tsold ?? Math.max(0, fees), inc = aiIncome(c) + sold, cost0 = aiCosts(c), pre = inc - cost0, cost = cost0 + (pre > 0 ? pre * TAX : 0), net = inc - cost, fan = o.style === "fanowned";
  c.aiFin = { y: G.year, inc: Math.round(inc), cost: Math.round(cost), net: Math.round(net), fees: Math.round(fees) }; c.tnet = 0; c.tsold = 0;
  c.fee3 = (c.fee3 || []).concat([Math.round(fees)]).slice(-3);  // the last three seasons' net transfer money (wage controller)
  c.feeAvg = Math.round((c.feeAvg || 0) * .5 + fees * .5);  // selling clubs reinvest: recent transfer profit feeds the wage budget (aiAfford)
  if (c.debt) c.debt = Math.max(0, Math.round(c.debt * .955));
  // Under an embargo every spare penny goes to the creditors; it lifts once the debt is down to half a year's income
  // (after a season at least, three at most).
  if (c.emb) { if (net > 0 && c.debt) c.debt = Math.max(0, Math.round(c.debt - net * .8));
    if (G.year > c.emb.y && ((c.debt || 0) <= inc * .5 || G.year >= c.emb.y + 3)) { delete c.emb; if (c.lg === (my() || {}).lg) news(`${c.name}'s transfer embargo is lifted.`); } }
  // Cooking the books: losses are hidden (false income, deals off the books), so no spending-rule trouble, no cuts, and the
  // owner doesn't seem to be paying. It all goes on the hidden pile that gets him caught.
  if (c.cook) { c.cook.hid += Math.max(0, -net) + Math.max(0, aiBill(c) - salaryCap(c.tier)); c.psr = []; return; }
  scrJudge(c); ssrTest(c);
  // Below the leagues: contracts the owner won't carry are sold, or the players released.
  if (c.tier >= 5) for (let k = 0; k < 4 && aiBill(c) > nlWageCap(c) * 1.05; k++) ruleSales(c);
  { const r = spendRule(c, net, inc); if (r.pen) { c.ded = Math.max(c.ded || 0, r.pen); charge(c, r.pen, "breaking the spending rule"); if (c.lg === (my() || {}).lg || c.tier === 1) news(`${c.name} are docked ${r.pen} points for breaking the spending rule (losses of ${Math.round(r.ratio * 100)}% of income over three seasons).`, c.lg === (my() || {}).lg); }
    // (1.2.45) A club drifting past its budget cuts back first (no new signings, wages come down as contracts end); it only
    // has to sell when it's actually close to breaking the spending rule, or its wages are far past what it can afford.
    else if (c.tier <= 4 && !reckless(c) && (r.ratio > SPEND_LIMIT - .05 || aiBill(c) > aiBudget(c) * 1.35)) { c.cut = Math.max(c.cut || 0, 1); ruleSales(c); }
    else if (c.tier <= 4 && !reckless(c) && (r.ratio > SPEND_LIMIT - .15 || aiBill(c) > aiBudget(c) * (c.tier === 1 ? 1.2 : 1.1))) c.cut = Math.max(c.cut || 0, 1); }  // (1.2.214) a Premier club with stars on big contracts gets more leeway  // near the limit, or wages well past what the club can afford  // the principal comes down a little each year
  // Heavy debt: two years' income or more puts the club at risk of administration.
  if (c.debt > inc * 2 && R() < Math.min(.25, (c.debt / inc - 2) * .05)) { if (failGate("adm")) { administration(c); return; } if (rescue(c)) return; }
  // (1.2.214) Losses come out of his pocket; of a profit he takes OWNER_TAKE (an asset stripper all of it), the rest stays in the club.
  if (!fan) o.wealth = Math.round(o.wealth + (net < 0 ? net : net * (o.style === "stripper" ? 1 : OWNER_TAKE)));
  o.lost = (o.lost || 0) + Math.max(0, -net);
  const here = c.lg === (my() || {}).lg || (c.half === (my() || {}).half && Math.abs(c.tier - (my() || {}).tier) <= 1);
  if (!fan && o.wealth <= 0) {
    // Out of money: a reckless owner takes the club down with him; anyone else finds a buyer.
    if (["gambler", "crypto", "stripper"].includes(o.style) || -net > inc * .5) { if (failGate("adm")) { administration(c); return; } rescue(c); return; }
    if (!failGate("sale")) { rescue(c); return; }
    const old = o.name; takeover(c); c.cut = 0;
    if (here) news(`${old} have run out of money and are forced to sell ${c.name}. ${c.own.name} take over.`, c.lg === (my() || {}).lg);
    return;
  }
  if (net < 0 && !c.splash && -net > inc * Math.max(0, spendTarget(c)) + Math.max(0, lossCap(c)) + inc * .1) {
    c.cut = 2;
    const p = c.squad.map(P).filter(p => !p.acad && !p.loan).sort((a, b) => b.wage - a.wage)[0], b = p && buyerFor(p, 8);
    if (b && b !== c) { aiTransfer(p, b); p.wage = aiWage(p, b); p.yrs = aiYears(p, b); }
    if (c.lg === (my() || {}).lg) news(`${o.name} order cuts at ${c.name} after losing ${money(-net)} last season${b && b !== c ? `: ${p.name} is sold to ${b.name}` : ""}.`);
  } else if (c.cut) c.cut--;
}
const lossWord = c => { const t = spendTarget(c); return t < 0 ? "Wants a profit" : t < .08 ? "Keeps losses small" : t < .2 ? "Covers the usual losses" : t < .5 ? "Will lose a lot" : "Money no object"; };
function coachFor(c) { const co = aiCoach(clamp(c.rep + ownStyle(c).spend * 3, 1, 99)); if (c.own && c.own.style === "explayer") { co.tac = Math.max(5, co.tac - ri(8, 18)); co.mate = true; } return rivalCoach(c, co); }
const hostileOf = c => G.clubs.find(x => !x.gone && x.own && x.own.style === "hostile" && x.own.target === c.id);
/* Keeping the divisions where they belong. Clubs top up their squads towards their standard and keep the better players,
   so left alone every division slowly creeps upward. Each summer the standard each division's clubs aim for is nudged
   so the average starter stays on target (shown: Premier 13, First 10, Second 7, Third 6, National 5, North/South 4,
   Regional 2). */
const TIER_XI = [0, 82.5, 73, 66.8, 61.8, 50, 40, 30];
function levelCheck() { G.lvlAdj ||= [0, 0, 0, 0, 0, 0, 0, 0];
  for (let t = 1; t <= 7; t++) { const cs = G.clubs.filter(c => !c.gone && !c.abroad && !isMine(c) && c.tier === t); if (!cs.length) continue;
    // Judged on the season just played (sampled in midwinter, after the summer's comings and goings), not on squads
    // the morning after the season, before the bigger clubs have taken their pick.
    const now = avg(cs.map(c => avg(pickXI(c).map(o => o.p.ovr)))), mid = (G.xiMid || [])[t], xi = mid ? (now + mid * 2) / 3 : now;
    G.lvlAdj[t] = clamp(G.lvlAdj[t] + (TIER_XI[t] - xi) * .35, -14, 12); }
  G.xiMid = null; wageCheck(); }
function levelSample() { G.xiMid = [0]; for (let t = 1; t <= 7; t++) { const cs = G.clubs.filter(c => !c.gone && !c.abroad && !isMine(c) && c.tier === t); G.xiMid[t] = cs.length ? avg(cs.map(c => avg(pickXI(c).map(o => o.p.ovr)))) : 0; } }
/* Wage inflation, division by division (1.2.214): each summer AI pay in a division moves towards what its clubs can
   carry: the typical club's wage bill as a share of its normal income (TV, parachute, gate, sponsors and shirts, not
   player sales, which come and go) is steered to the division's level, about what its clubs budget for. It moves
   gently, at most 3% a year, within 0.7 to 1.6 times the going rate. (It used to aim for three clubs in ten making a
   profit; transfer sales kept far more than that in the black, so pay rose every year while income stood still.) */
const WAGE_SHARE = [0, .65, .75, .7, .7, .7, .65, .55];
// (1.2.262-263) A ceiling on each division's pay level against the pay scale: a typical Premier Division starter earns
// about £60-70,000 a week and a First Division one about £20-25,000, however rich the clubs get (the Premier had
// drifted to 4.5 times the scale, nearly £190,000 a week).
const WINF_MAX_T = [1, .65, .7, 1.3, 1.3, 1.3, 1.3, 1.3], winfMax = t => WINF_MAX_T[t] ?? 1.3;
/* (1.2.214) A new game starts balanced: each division's AI pay is set so the typical club's wage bill is the division's
   level (WAGE_SHARE) of its normal income. The starting squads' contracts otherwise ran from a quarter of income in the
   Premier Division to well over all of it in the First. Your club is left as you found it. */
function wageStart() { G.wInf = [1, 1, 1, 1, 1, 1, 1, 1]; G.wBase = [1, 1, 1, 1, 1, 1, 1, 1];
  for (let t = 1; t <= 7; t++) { const cs = G.clubs.filter(c => !c.gone && !c.abroad && !isMine(c) && c.tier === t); if (cs.length < 6) continue;
    // The going rate: what the division's clubs can pay for their squads at its wage level (the starting contracts can be
    // far off it, so they're scaled on their own to bring each club's bill to the level).
    const g = cs.map(c => WAGE_SHARE[t] * aiIncome(c) / Math.max(1, aiGoRate(c, true))).sort((a, b) => a - b);
    const g0 = clamp(g[g.length >> 1], .3, 4), gw = Math.min(g0, winfMax(t));
    G.wInf[t] = G.wBase[t] = Math.round(gw * 1000) / 1000;
    const r = cs.map(c => aiBill(c) / Math.max(1, aiIncome(c))).sort((a, b) => a - b), f = clamp(WAGE_SHARE[t] / Math.max(.05, r[r.length >> 1]), .3, 4) * (gw / g0);
    for (const c of cs) { c.pay = 1; for (const id of c.squad) { const p = G.players[id]; if (p && !p.acad && !p.loan) p.wage = Math.min(500e3 * 52, Math.round(p.wage * f / 100) * 100); } } }
  G.tierW = null; }  // the division wage levels (and the Premier salary cap) follow
function wageCheck() { G.wInf ||= [1, 1, 1, 1, 1, 1, 1, 1];
  for (let t = 1; t <= 7; t++) { const cs = G.clubs.filter(c => !c.gone && !c.abroad && !isMine(c) && c.tier === t); if (cs.length < 6) continue;
    const r = cs.map(c => aiBill(c) / Math.max(1, aiIncome(c))).sort((a, b) => a - b), share = r[r.length >> 1];
    const b = (G.wBase || [])[t] || 1, w0 = G.wInf[t], w = Math.min(winfMax(t), clamp(w0 + clamp((WAGE_SHARE[t] - share) * .3, -.03, .03) * b, .7 * b, 1.6 * b)); if (Math.abs(w - w0) < .005 * b) continue;
    G.wInf[t] = Math.round(w * 1000) / 1000;
    for (const c of cs) for (const id of c.squad) { const p = G.players[id]; if (p && !p.acad && !p.loan) p.wage = Math.min(500e3 * 52, Math.round(p.wage * G.wInf[t] / w0 / 100) * 100); } } }
function ownersSummer() {
  levelCheck();
  G.tierW = calcTierW();
  for (const c of G.clubs) if (c.abroad) aiTypeFix(c);  // (1.2.104) clubs abroad sort their players' types too
  for (const c of G.clubs) {
    if (c.gone || isMine(c)) continue;
    c.own ||= newOwner(c); const S = ownStyle(c);
    // Building: ground, training ground, academy.
    if (c.build && c.build.left == null && G.year >= c.build.open) aiMoveIn(c);
    // An academy player good enough for the first team gets a professional contract.
    if (!c.abroad) for (const id of c.squad) { const p = G.players[id]; if (p && p.acad && p.age >= 16 && p.ovr >= TIER_LVL[c.tier] - 4) { p.acad = false; p.wage = aiWage(p, c); p.yrs = aiYears(p, c); } }  // builds started before weekly timing
    aiMoveCheck(c);
    // A new stand or an extension: when the ground is mostly full, there's room on the site, and the owner has the
    // appetite (around ten clubs a season across the whole pyramid). Training facilities improve more often.
    if (R() < S.build * .3 && c.cap < aiSite(c) && aiEstimate(c).att >= c.cap * .85 && !c.build && !c.cut && !c.emb) aiExpand(c, S);
    if (R() < S.build) c.train = Math.min(10, c.train + (R() < .5 ? 1 : 0));
    if (c.own.style === "academy" && R() < .5) c.acadLvl = Math.min(10, c.acadLvl + 1);
    if (S.build < .05 && R() < .3) c.train = Math.max(0, c.train - 1);
    // Supporters follow the owner's pricing: cheap tickets keep a few more coming, dear ones lose a few (1.2.42: no longer
    // compounding growth every year; the owner's own following arrives once, with him: ownerFans).
    if (S.prices < .9 && c.fans < natFans(c)) c.fans = Math.round(c.fans * 1.005); else if (S.prices > 1.2) c.fans = Math.round(c.fans * .995);
    // Administration: overstretched clubs with reckless owners collapse.
    c.ded = 0;
    const over = c.lvl > TIER_LVL[c.tier] + 3 || c.own.style === "stripper";
    if (over && R() < S.debt && failGate("adm")) administration(c);
    // Takeovers: a few clubs change hands each summer; supporter-owned clubs never do.
    if (c.own.style === "dynasty" && G.year - c.own.since >= 12 && R() < .1) succession(c);
    else if (c.own.style === "crypto" && R() < .15 && failGate("adm")) cryptoCrash(c);
    else if (c.own.style !== "fanowned" && c.own.style !== "hostile" && R() < .035) takeover(c);
    { const was = c.crisis && c.crisis.y < G.year, cr = clubSeasonForm(c); aiStyleCheck(c); if (cr && cr.y === G.year && (c.lg === (my() || {}).lg || c.tier === 1)) news(`${c.name} head into the season in crisis: ${cr.why}.`); }
    if (!c.abroad && !c.gone) { aiFansSummer(c); aiAccounts(c); if (!c.gone) { c.pay = Math.round(payLevel(c) * 100) / 100; c.tb = aiTransferBudget(c); aiPayReviews(c); aiWageFloor(c); aiOutgrown(c); aiTypeFix(c); } }
    c.lvl = clubStandard(c);
  }
  cookSummer();
  hostileCheck();
  aiListings();
}
/* The old man dies: the heir sells, or takes over and wrecks it. */
function succession(c) {
  const fam = c.own.name, where = c.lg === (my() || {}).lg || c.half === (my() || {}).half;
  if (R() < .5) { takeover(c); if (where) news(`The death of its patriarch ends ${fam}'s century at ${c.name}: the heir sells to ${c.own.name}.`, true); }
  else { c.own = { ...c.own, style: pick(["gambler", "absentee", "meddler"]), since: G.year, heir: true }; if (where) news(`${fam}'s heir takes charge at ${c.name}, and he isn't his father: ${OWNER_STYLES[c.own.style].l.toLowerCase()}.`, true); }
}
/* Crypto and betting money: there one day, gone the next. */
function cryptoCrash(c) {
  news(`${c.own.name}, the money behind ${c.name}, has collapsed overnight. The club is left with wages it can't pay.`, c.lg === (my() || {}).lg || c.half === (my() || {}).half);
  administration(c);
}
/* A hostile neighbour: once you're noticed, a rich owner may buy a nearby club to take you on. One at a time. */
function hostileCheck() { if (G.club == null) return;  /* (1.2.632) not between clubs */
  const c = my(); if (hostileOf(c) || G.history.length < 2 || c.rep < 8 || R() > .12) return;
  const near = G.clubs.filter(x => !x.gone && !isMine(x) && x.region === c.region && Math.abs(x.tier - c.tier) <= 1 && x.own.style !== "fanowned");
  const x = near.length ? pick(near) : G.clubs.filter(x => !x.gone && !isMine(x) && x.half === c.half && Math.abs(x.tier - c.tier) <= 1 && x.own.style !== "fanowned")[0];
  if (!x) return;
  x.own = newOwner(x, "hostile"); x.own.wealth = Math.max(x.own.wealth, G.owner.wealth * rf(.8, 2)); x.own.target = c.id; x.rep = Math.min(99, x.rep + 3);
  news(`${x.own.name} buys ${x.name} and tells reporters he'll "put ${c.name} in their place". You have a hostile neighbour.`, true); bumpMedia(5);
}
/* ---------- this season's stories ----------
   The year's notable events, kept season by season (the last fifteen): points deductions and appeals, administrations
   and takeovers, record and statement signings, release clauses triggered, sackings, UEFA sanctions, and the season's
   shocks (a big club in a relegation fight, an unfancied side challenging). Shown on the League page. */
function story(t, kind, imp = 1) { if (G.club == null) return; const y = G.year, S = (G.stories ||= {}); (S[y] ||= []).push({ w: whenLabel(), t, k: kind, i: imp });
  if (S[y].length > 60) { S[y].sort((a, b) => b.i - a.i); S[y].length = 60; } for (const k of Object.keys(S)) if (+k < y - 15) delete S[k]; }
const storyWorthy = c => G.club != null && !!c && !c.abroad && (isMine(c) || c.tier <= 2 || c.lg === (my() || {}).lg);
/* A points deduction is a charge: announced, applied at once, then appealed. About three appeals in ten get it reduced
   (Everton's 10 became 6), now and then one is overturned, most fail. Decided six to ten weeks later. You choose
   whether to appeal yours (it costs legal fees); AI clubs always do. Administration brings no appeal. */
const appealCost = c => Math.round(Math.max(50e3, aiIncome(c) * .005) / 1e4) * 1e4;
function charge(c, pen, why) {
  if (!pen || !c || c.abroad) return;
  (G.charges ||= []).push({ id: c.id, pen, why, y: G.year, at: absWeek() + ri(6, 10), appealed: !isMine(c), done: false });
  if (storyWorthy(c)) story(`${c.name} are docked ${pen} points for ${why}. ${isMine(c) ? "You can appeal." : "They appeal."}`, "deduction", isMine(c) || c.tier <= 2 ? 3 : 2);
  if (isMine(c)) { moodHit(c, -Math.min(12, pen)); addChoice("appeal", `Appeal the ${pen}-point deduction?`, `The league has docked you ${pen} points for ${why}. An appeal costs about ${money(appealCost(c))} in legal fees and is decided in six to ten weeks: about three in ten get the penalty reduced, a few overturned, most fail.`, ["Appeal", "Accept it"], { cid: c.id, y: G.year }, 0); }
}
DECIDE.appeal = (m, i) => { const ch = (G.charges || []).find(x => x.id === m.data.cid && x.y === m.data.y && !x.done); if (!ch) return;
  if (i === 0) { ch.appealed = true; spend("tax", appealCost(my())); news(`You lodge an appeal against the ${ch.pen}-point deduction.`); } else ch.done = true; };
function chargesWeek() {
  for (const ch of G.charges || []) { if (ch.done || absWeek() < ch.at) continue; ch.done = true; const c = CL(ch.id); if (!c || !ch.appealed) continue;
    const r = R(), back = r < .28 ? Math.ceil(ch.pen * .4) : r < .34 ? ch.pen : 0;
    if (back) { const row = c.lg && G.leagues[c.lg] && G.leagues[c.lg].tab ? G.leagues[c.lg].tab[c.id] : null; if (row && G.phase !== "summer") row.pts += back; else c.ded = Math.max(0, (c.ded || 0) - back); }
    const t = back === ch.pen ? `${c.name} win their appeal: the ${ch.pen}-point deduction is overturned.` : back ? `${c.name}'s appeal partly succeeds: the deduction is cut from ${ch.pen} to ${ch.pen - back} points.` : `${c.name} lose their appeal: the ${ch.pen}-point deduction stands.`;
    if (storyWorthy(c)) story(t, "appeal", 2); if (isMine(c) || c.lg === (my() || {}).lg) news(t, isMine(c)); }
  G.charges = (G.charges || []).filter(ch => !ch.done || ch.y >= G.year - 1);
}
function administration(c) {
  // The club is sold out of administration to a new owner who clears the debts: the embargo lasts about a season.
  c.ded = 10; c.rep = Math.max(1, c.rep - 4); c.emb = { y: G.year }; c.tb = 0; c.debt = 0;
  const best = c.squad.map(P).filter(p => !p.acad && !p.loan).sort((a, b) => b.ovr - a.ovr).slice(0, 3);
  for (const p of best) { const b = buyerFor(p, 8, .6); if (b && b !== c) { aiTransfer(p, b, Math.round(aiFee(p) * .6 / 1e4) * 1e4); p.wage = aiWage(p, b); p.yrs = boughtYears(p, b); } }  // a fire sale
  const where = c.lg === (my() || {}).lg || c.half === (my() || {}).half;
  news(`${c.name} have gone into administration under ${c.own.name}. They start next season on minus ten points and have sold their best players.`, where);
  if (c.tier <= 4 || storyWorthy(c)) story(`${c.name} go into administration: minus ten points next season, and their best players sold.`, "admin", 3);
  c.own = newOwner(c, pick(["local", "fanowned", "moneyball", "absentee"])); delete c.splash;
}
function takeover(c) {
  const old = c.own; c.own = newOwner(c); delete c.splash; addHoney(c, "owner");
  if (c.own.style === "sugar" || c.own.style === "celebrity") c.rep = Math.min(99, c.rep + 3);
  if (storyWorthy(c) || c.own.style === "sugar") story(`Takeover: ${c.own.name} buy ${c.name}.`, "takeover", c.own.style === "sugar" ? 2 : 1);
  if (c.lg === (my() || {}).lg || (c.half === (my() || {}).half && Math.abs(c.tier - (my() || {}).tier) <= 1) || c.own.style === "sugar")
    news(`Takeover: ${c.own.name} buy ${c.name} from ${old.name}. ${OWNER_STYLES[c.own.style].l}: ${OWNER_STYLES[c.own.style].d.split(".")[0].toLowerCase()}.`, c.lg === (my() || {}).lg);
}
/* Impatient owners sack managers mid-season when the team is in the bottom third. */
function ownersCheck(w) {
  if (![10, 20, 30].includes(w)) return;
  if (G.club != null) { const c = my(), f = c.fin, inc = ledgerIncome(f), net = inc - (ledgerCosts(f) - f.build - (f.pitch || 0) - f.acad);
    const r = spendRolling(c, net, inc);
    if (w >= 20 && c.tier <= 4 && inc > 0 && r.ratio > SPEND_LIMIT) news(`Spending rule warning: counting this season so far, you've lost ${Math.round(r.ratio * 100)}% of your income over three seasons. Above 35% at the season's end, the club will be docked points (stadium, training ground and academy spending don't count).`, true); }
  if (G.phase === "season") aiWalkouts();  // (1.2.445)
  for (const k of LG_KEYS) {
    const t = table(k), n = t.length;
    t.forEach((r, i) => { const c = CL(r.id); if (!isMine(c)) c.push = i < Math.max(2, Math.round(n * .25)); if (isMine(c) || i < n * .66 || !c.own) return;
      if (R() > ownStyle(c).patience * (1.25 - handsOn(c.own) / 200)) { const old = aiMgrChange(c, "sacked", null, true).name; if (k === (my() || {}).lg) news(`${c.name} sack ${old}. ${c.coach.name} takes over.`); if (c.tier === 1 || k === (my() || {}).lg) story(`${c.name} sack ${old}; ${c.coach.name} takes over.`, "sack", 1); } });
  }
}
/* Sponsors: a celebrity or billionaire owner nearby hoovers up local sponsorship. */
function sponsorSqueeze(c) {
  const near = G.clubs.filter(x => !x.gone && !isMine(x) && x.own && x.half === c.half && Math.abs(x.tier - c.tier) <= 1 && OWNER_STYLES[x.own.style].media >= 6);
  return Math.max(.6, (near.length ? Math.max(.7, 1 - near.length * .1) : 1) * (hostileOf(c) ? .88 : 1));
}
/* Poaching: ambitious owners above you come for your staff. */
/* Other clubs coming for your staff: rare (about one approach a season across all your staff), aimed at people who are
   good for your level or doing well, and never the same person twice within a year. */
/* How hands-on an owner is (0-100, shown 1-20): from his style, with some personality. A hands-on owner runs through
   managers faster. Yours is how often you've stepped in. */
const HANDS = { meddler: 90, explayer: 70, sugar: 65, hostile: 65, gambler: 60, celebrity: 55, crypto: 55, multiclub: 50, dynasty: 45, academy: 45, local: 40, moneyball: 35, stripper: 30, fanowned: 30, developer: 25, absentee: 5 };
const handsOn = o => o ? (o.hands ??= clamp(Math.round((HANDS[o.style] ?? 40) + normal() * 8), 1, 100)) : 0;
const myHandsOn = () => clamp(Math.round(10 + (G.meddle || 0) * 15), 1, 100);
function poachWeek() {
  const c = my();
  if (G.buyCover && absWeek() - G.buyCover.w > 26) coverSettle(G.buyCover.role, null);
  if (G.phase !== "season" || R() > (Object.values(my().staff).some(s => s && s.praised && G.year * 100 + G.week - s.praised < 20) ? .03 : .02)) return;
  const role = pick(["manager", ...staffRoles().filter(r => r !== "med")]), s = staffOf(role); if (!s) return;  // AI clubs have no head of medical to poach for (1.2.142)
  if (G.inbox.some(m => m.key === "poach" && !m.done)) return;
  const now = G.year * 100 + G.week; if (s.poached && now - s.poached < 100) return;  // a year's peace after an approach
  const pos = table(c.lg).findIndex(r => r.id === c.id), doingWell = pos >= 0 && pos < G.leagues[c.lg].clubs.length / 4;
  if (staffAvg(s) < attraction() + 5 && !doingWell && R() > .3) return;  // ordinary staff at an ordinary club rarely draw interest
  s.poached = now;
  // A hostile neighbour can tempt your staff from your division or one below; from below, only with a much bigger wage.
  const h0 = hostileOf(c), h = h0 && h0.tier <= c.tier + 1 ? h0 : null, q = staffAvg(s), suitors = h && R() < .5 ? [h] : G.clubs.filter(x => !x.gone && !isMine(x) && x.own && x.tier < c.tier && OWNER_STYLES[x.own.style].poach > R() && Math.abs(TIER_REP[x.tier] + 15 - q) < 25);
  if (!suitors.length) return;
  // Compensation: what's left of his contract, and a premium on top that rises with how badly they want him.
  const x = pick(suitors), down = x.tier > c.tier, offer = Math.round(s.wage * rf(1.4, 1.8) / 1000) * 1000, comp = Math.round(s.wage * Math.max(1, s.yrs) * (1.1 + OWNER_STYLES[x.own.style].poach * .5 + R() * .3) / 1000) * 1000;
  addChoice("poach", `${x.name} want to talk to ${s.name}`, `${x.own.name} (${OWNER_STYLES[x.own.style].l.toLowerCase()}) want your ${ROLES_STAFF[role].l.toLowerCase()} and offer ${money(comp)} in compensation (${pr(s, "his")} contract has ${Math.max(1, s.yrs)} year${Math.max(1, s.yrs) > 1 ? "s" : ""} left at ${money(s.wage)}). ${x.name} play in the ${LEAGUES[x.lg].name}. ${down ? `It's a step down, so they're offering ${pr(s, "him")} ${money(offer)} a year, ${Math.round((offer / s.wage - 1) * 100)}% more than you pay: for that ${pr(s, "he")}'d go. Refuse and ${pr(s, "he")}'ll be a little put out.` : `${pr(s, "He")}'d like to go; refuse and ${pr(s, "he")}'ll resent it.`}`,
    [`Let ${pr(s, "him")} go for ${money(comp)}`, `Ask for ${money(Math.round(comp * 1.5 / 1000) * 1000)}`, "Refuse", `Offer a new deal: ${money(poachDeal(s, offer))} a year for 3 years`, `Let ${pr(s, "him")} go if they pay your new ${ROLES_STAFF[role].l.toLowerCase()}'s buyout (up to ${money(coverCap(comp))})`], { role, club: x.id, comp, offer, max: Math.round(comp * rf(1.1, 1.7) / 1000) * 1000 }, 2);
}
/* (1.2.328) A new contract to keep someone another club is after: at least what they'd pay, and a fair rise on what you
   pay now. A bigger club is harder to turn down (about half say yes; otherwise about four in five). Say no and the
   approach stands: let them go, or refuse. */
/* (1.2.327) Letting someone go on condition the poaching club pays your replacement's buyout: up to twice the compensation
   they offered. Hire someone free (or nobody within about six months) and they pay the compensation they first offered. */
const coverCap = comp => Math.round(comp * 2 / 1000) * 1000;
function coverSettle(role, fee) {  // fee: the buyout you've just paid (0 for a free appointment); null when time runs out
  const B = G.buyCover; if (!B || B.role !== role) return; const x = CL(B.club); delete G.buyCover;
  const amt = fee ? Math.min(fee, B.max) : B.comp; if (amt <= 0) return; earn("sales", amt);
  news(fee ? `${x ? x.name : "The club that took " + B.was} cover${x ? "" : "s"} ${money(amt)} of the buyout, as agreed when ${B.was} left.` : `${x ? x.name : "The club that took " + B.was} pay ${money(amt)} in compensation for ${B.was}${fee === null ? ": you didn't bring anyone in from another club" : ""}.`, true);
}
// (1.2.376) A member of staff leaving after an offer: an inbox item, so the empty post isn't missed.
function staffGoneMsg(s, role, x, comp) {
  addMsg({ type: "info", title: `${s.name} has left for ${x.name}`, body: `Your ${ROLES_STAFF[role].l.toLowerCase()} has joined ${x.name}. ${comp} The job is vacant: hire a replacement from the Staff page.`, go: "staff", goL: "Go to Staff" });
}
// (1.2.444) Your manager leaves for another club: he becomes their manager, and your players will want to beat him.
function mgrLeft(s, role, x) { staffLeft(s, "poached", x && x.name); if (role !== "manager" || !x) return; mgrGone("left"); aiMgrChange(x, "left", { ...x.coach, popR: undefined, name: s.name, g: sexOf(s), age: s.age, style: s.phil || x.coach.style, form: s.form || x.coach.form, tac: Math.max(x.coach.tac, s.at.tac || 50), dev: s.at.dev || x.coach.dev, ex: { k: "left", y: G.year } }, false); }
const poachDeal = (s, offer) => Math.round(Math.max(offer || 0, s.wage * 1.3) / 1000) * 1000;
DECIDE.poach = (m, i) => {
  const s = staffOf(m.data.role), x = CL(m.data.club); if (!s) return;
  if (i === 3) {
    const w = poachDeal(s, m.data.offer), up = x.tier < (my() || {}).tier, ch = (up ? .5 : .8) + (s.trust - 50) / 250;
    if (R() < ch) { const was = s.wage; s.wage = w; s.yrs = 3; trust(m.data.role, 3, null, "A new contract");
      news(`${s.name} signs a new three-year deal at ${money(w)} a year (was ${money(was)}) and turns ${x.name} down.`, true);
      m.answer = `${m.opts[3]}: ${pr(s, "he")} stays`; return; }
    m.answer = `${m.opts[3]}: turned down`;
    addChoice("poach", `${s.name} turns down your new deal`, `${s.name} would rather talk to ${x.name}${up ? `: a bigger club` : ""}. They still offer ${money(m.data.comp)} in compensation. You can let ${pr(s, "him")} go, or refuse and keep ${pr(s, "him")} on ${pr(s, "his")} current deal.`,
      [`Let ${pr(s, "him")} go for ${money(m.data.comp)}`, "Refuse"], { ...m.data, again: true }, 1);
    return;
  }
  if (i === 4) {  // (1.2.327) they pay the compensation for your replacement, if you hire one from another club
    if (m.data.role === "manager" && G.mgrWas) G.mgrWas.to = x.id; my().staff[m.data.role] = null; x.coach.tac = Math.max(x.coach.tac, s.at.tac || s.at.judge || 50); mgrLeft(s, m.data.role, x);
    G.buyCover = { role: m.data.role, club: x.id, max: coverCap(m.data.comp), comp: m.data.comp, w: absWeek(), was: s.name };
    news(`${s.name} leaves for ${x.name}. They'll pay the compensation (up to ${money(G.buyCover.max)}) if you bring in a ${ROLES_STAFF[m.data.role].l.toLowerCase()} from another club; hire someone free and they pay ${money(m.data.comp)} instead.`, true);
    staffGoneMsg(s, m.data.role, x, `They'll pay the compensation (up to ${money(G.buyCover.max)}) if you bring in a replacement from another club, or ${money(m.data.comp)} if you hire someone free.`);
    return;
  }
  if (m.data.again && i === 1) i = 2;
  if (i === 1) {  // you ask for half as much again: they pay it if it's within what they'd go to, otherwise they walk away
    const ask = Math.round(m.data.comp * 1.5 / 1000) * 1000;
    if (ask <= m.data.max) { m.data.comp = ask; i = 0; } else { news(`${x.name} won't pay ${money(ask)} for ${s.name} and pull out. ${s.name} stays, a little disappointed.`); trust(m.data.role, -2, null, "A move elsewhere falling through"); return; }
  }
  if (i === 2) i = 1;
  if (i === 0) { if (m.data.role === "manager" && G.mgrWas) G.mgrWas.to = x.id; my().staff[m.data.role] = null; earn("sales", m.data.comp); x.coach.tac = Math.max(x.coach.tac, s.at.tac || s.at.judge || 50); mgrLeft(s, m.data.role, x); news(`${s.name} leaves for ${x.name}. The club receives ${money(m.data.comp)}.`, true); staffGoneMsg(s, m.data.role, x, `The club receives ${money(m.data.comp)} in compensation.`); }
  else trust(m.data.role, x.tier < (my() || {}).tier ? -6 : -2, x.tier < (my() || {}).tier ? `is unhappy you blocked ${pr(s, "his")} move to ${x.name}.` : null, "You blocking a move elsewhere");
};

/* AI clubs transfer-list players they can do without: well below the club's standard and out of the side, ageing
   reserves, and (for owners who like to sell) the odd regular. Listed players go cheaper. Refreshed each summer and
   again in January. */
// Every other club, at home and abroad, lists its spare players (and now and then a starter) each summer and January.
function aiListings() {
  for (const c of G.clubs) {
    if ((c.gone && !c.abroad) || isMine(c)) continue;
    const S = ownStyle(c), xi = new Set(pickXI(c).map(o => o.p.id));
    for (const id of c.squad) { const p = P(id); if (p.acad || p.loan) continue;
      // (1.2.198) A player who has asked to go stays listed; unsold by the next window, he refuses to play until he's sold.
      // (1.2.213) Unsold by the next window, a player who asked to go agitates for his move (unsettled, off his game). Very
      // rarely (a handful a year, the money-minded and the disloyal) he goes on strike, for one window at most, and only
      // once over the same request. Each window he goes unsold, his club asks less for him (askingFee).
      if (p.req) { if (p.reqK !== p.req) { p.reqK = p.req; p.reqN = 0; } else p.reqN = (p.reqN || 0) + 1;
        if (p.strike) delete p.strike;
        else if (p.list && G.phase === "season" && p.struck !== p.req) { p.struck = p.req; p.unsettled = Math.max(p.unsettled || 0, 8); p.unsW = "he asked to leave and is still here";
          const ch = .025 * (prefsOf(p, P_FACTORS).top.includes("money") ? 2 : 1) * (1.5 - loyaltyOf(p)) * (r20(p.ovr) >= 13 ? 1.5 : 1);
          if (R() < ch) { p.strike = true; if (c.lg === (my() || {}).lg || c.tier === 1) news(`${p.name} refuses to play for ${c.name} until he gets his move.`); } }
        p.list = true; continue; }
      if (freshBuy(p)) { p.list = false; continue; }  // (1.2.312) just bought: not listed within a year
      const spare = !xi.has(p.id) && (p.ovr < c.lvl - 5 || p.age >= 31);
      p.list = spare ? R() < .5 : xi.has(p.id) ? R() < S.sells * .03 : false; }
  }
}

/* ---------- keeping the top flight open ----------
   Each summer:
   - Stars at a dominant club (two of the last three titles) start wanting a new challenge: some move to a rival or
     abroad. Yours ask for a transfer.
   - Rivals of a dominant club spend to catch up: ambitious owners in the top half of the Premier push for two seasons.
   - Foreign players in their late twenties and thirties sometimes want to go home. AI clubs sell them to a club in
     their country; yours ask you.
   - Breakouts and slumps: a few players suddenly get much better (and their ceiling rises); a few fall off a cliff. */
const titlesRecent = (c, n = 3) => (c.trophies || []).filter(t => t[1] === "Premier Division" && t[0] >= G.year - n).length;
function diversitySummer() {
  // An ageing core: a team whose starters average 30+ is warned about (yours) or reported (rivals in your league).
  for (const c of G.clubs) { if (c.gone || c.abroad || !(c.lg === (my() || {}).lg || isMine(c))) continue; const a = xiAge(c);
    if (a >= 30) news(isMine(c) ? `Your manager warns that the starting side is ageing (average ${a.toFixed(1)}): the core will decline together unless it's refreshed.` : `${c.name}'s starting side is ageing (average ${a.toFixed(1)}).`, isMine(c)); }
  const top = G.clubs.filter(c => !c.gone && !c.abroad && c.tier === 1), dyn = top.filter(c => titlesRecent(c) >= 2);
  // Stars want a new challenge.
  for (const c of dyn) {
    const stars = c.squad.map(P).filter(p => p && !p.acad && !p.loan && p.age >= 23 && p.age <= 31 && rating200(p.ovr) >= 150).sort((a, b) => b.ovr - a.ovr).slice(0, 5);
    for (const p of stars) {
      if (R() > .3) continue;
      if (isMine(c)) { if (!G.inbox.some(m => m.key === "treq" && !m.done)) addChoice("treq", `${p.name} wants a new challenge`, `${POS_NAME[p.pos]}, ${p.age}, rated ${r20(p.ovr)}. He's won it all here and wants to prove himself somewhere new.`, ["Accept: put him on the transfer list", `Offer a new deal (${pw(newDealWage(p))})`], { pid: p.id, why: ["a new challenge"] }, 0); continue; }
      const to = pick(G.clubs.filter(x => (!x.gone || x.abroad) && x !== c && !isMine(x) && (x.abroad ? x.lvl >= p.ovr - 8 && !homeBound(p) && acceptsMove(p, x) : x.tier === 1 && titlesRecent(x) < 2 && canAfford(x, aiFee(p, x)))));
      if (!to) continue;
      aiTransfer(p, to); p.wage = aiWage(p, to); p.yrs = aiYears(p, to);
      if (c.lg === (my() || {}).lg || to.lg === (my() || {}).lg || p.ovr >= 85) news(`${p.name} leaves champions ${c.name} for ${to.name}${to.abroad ? ` in ${COUNTRY[to.country].name}` : ""}, looking for a new challenge.`);
    }
  }
  // Rivals spend to catch up.
  if (dyn.length) { const t = table("L1"); t.slice(0, 10).forEach(r => { const x = CL(r.id); if (isMine(x) || dyn.includes(x) || ownStyle(x).spend < 0) return; if (R() < .5) { x.chase = 2; if (x.lg === (my() || {}).lg) news(`${x.name}'s owner promises to spend whatever it takes to end ${dyn[0].name}'s run.`); } }); }
  for (const c of G.clubs) if (c.chase) c.chase--;
  // Rich owners' statement signings: now and then a billionaire, celebrity or big-spending owner below the Premier lures
  // a star down (or over from a club abroad) on a huge wage. Only money-motivated players, or ones with an affinity for
  // the club, are tempted.
  for (const c of G.clubs) {
    if (c.gone || c.abroad || isMine(c) || c.tier < 2 || !c.own || !["sugar", "celebrity", "crypto", "gambler"].includes(c.own.style) || c.own.wealth < 100e6 * (c.tier <= 3 ? 1 : .3) || R() > .12) continue;
    let pool = Object.values(G.players).filter(p => p.club >= 0 && p.club !== G.club && !p.acad && !p.loan && p.age <= 32 && !(p.stunY > G.year - 4) && p.ovr >= c.lvl + 6 && hugeAsk(p, c) && willJoin(p, c) && CL(p.club) && (!CL(p.club).gone || CL(p.club).abroad));  // stars abroad can be lured too
    if (!pool.length) continue;
    // There are far more stars abroad than at home: draw from England 60% of the time when both have one.
    { const home = pool.filter(p => !CL(p.club).abroad), away = pool.filter(p => CL(p.club).abroad); if (home.length && away.length) pool = R() < .6 ? home : away; }
    const p = pool.sort((a, b) => b.ovr - a.ovr)[ri(0, Math.min(4, pool.length - 1))], from = CL(p.club), wage = Math.min(reckless(c) ? 500e3 * 52 : wageCap(c), Math.round(hugeWage(p, c) / 100) * 100)  /* statement wages: a reckless owner's top out at £500k a week, anyone else's at the division's top wage */, why = affinity(p, c);
    if (!c.cook && aiBill(c) + wage > salaryCap(c.tier) && !startCooking(c, true)) continue;  // past the cap only by cooking the books
    if (!fitsRules(c, wage, aiFee(p, c), 3)) continue;  // the squad cost rule (or, below the leagues, what the owner will carry)
    aiTransfer(p, c); p.wage = wage; p.yrs = aiYears(p, c); p.stunY = G.year; p.stunC = c.id; c.splash = true; if (from.abroad) { if (!foreignSign(from, p.pos)) foreignSquad(from); } else aiSquadCheck(from, true);  // the seller replaces him with whoever it can afford at its own level: bought (with the fee in hand) or free  // the fee comes out of the budget, however far below zero
    story(`${c.name} stun football: ${p.name} (rated ${r20(p.ovr)}) ${from.abroad ? "arrives from abroad" : `drops down from ${from.name}`} on ${money(wage / 52)} a week.`, "statement", 2);
    if (c.lg === (my() || {}).lg || from.lg === (my() || {}).lg || c.tier <= 2) news(`${c.name} stun football: ${p.name} (${p.pos}, ${p.age}, rated ${r20(p.ovr)}) ${from.abroad ? `joins from ${from.name} (${COUNTRY[from.country].name})` : `drops down from ${from.name}`} on ${money(wage / 52)} a week${why ? `. He ${why}` : ""}.`, c.lg === (my() || {}).lg);
  }
  // Going home.
  for (const c of G.clubs) {
    if (c.gone || c.abroad) continue;
    for (const p of c.squad.map(P)) {
      if (!p || p.acad || p.loan || p.nat === "ENG" || p.age < 28 || R() > .05) continue;
      const home = G.clubs.filter(x => x.abroad && x.country === p.nat && Math.abs(x.lvl - p.ovr) < 12);
      if (isMine(c)) { if (home.length && !G.inbox.some(m => m.key === "homeGo" && !m.done)) addChoice("homeGo", `${p.name} wants to go home`, `${POS_NAME[p.pos]}, ${p.age}, rated ${r20(p.ovr)}. He misses ${NAT_NAME[p.nat] || "home"} and ${pick(home).name} want him. They'd pay about ${money(valueOf(p) * .8)}.`, ["Let him go", "Persuade him to stay"], { pid: p.id, to: pick(home).id }, 0); continue; }
      if (!home.length) continue;
      const to = pick(home); moveTo(p, to); p.wage = aiWage(p, to); p.yrs = aiYears(p, to);
      if (c.lg === (my() || {}).lg && p.ovr >= TIER_LVL[c.tier]) news(`${p.name} leaves ${c.name} to go home to ${to.name} in ${COUNTRY[to.country].name}.`);
    }
  }
  // Breakouts and slumps.
  for (const p of Object.values(G.players)) breakSlump(p);
}

/* ---------- the spending rule ----------
   In the four professional divisions a club may lose at most 35% of its income over three seasons, however rich its owner
   (stadium, training ground and academy spending don't count). Breaking it costs points next season: 4 for losses up to
   half of income, 8 up to three-quarters, 12 beyond. */
const SPEND_LIMIT = .35;
const spendPenalty = (tier, net, inc) => { if (tier > 4 || tier === 1 || net >= 0 || inc <= 0) return 0; /* the Premier Division has SCR instead */ const r = -net / inc; return r <= SPEND_LIMIT ? 0 : r <= .5 ? 4 : r <= .75 ? 8 : 12; };
// Judged over the last three seasons together (as real rules are), so one bad year after relegation isn't fatal.
const spendRolling = (c, net, inc) => { const h = (c.psr || []).slice(-2).concat([[net, inc]]), N = h.reduce((s, x) => s + x[0], 0), I = h.reduce((s, x) => s + x[1], 0); return { N, I, ratio: I > 0 ? Math.max(0, -N / I) : 0 }; };
function spendRule(c, net, inc) { const r = spendRolling(c, net, inc), pen = (c.psr || []).length >= 2 ? spendPenalty(c.tier, r.N, r.I) : 0;  // judged once three seasons are on record
  c.psr = pen ? [] : (c.psr || []).concat([[Math.round(net), Math.round(inc)]]).slice(-3);  // a punished club starts afresh
  return { pen, ratio: r.ratio }; }
/* ---------- squad cost rules ----------
   Alongside the three-season loss rule, every professional club's spending on players (wages plus transfer fees spread
   over contracts) may not pass a share of its revenue: 85% in the Premier Division, 100% in the First (where the
   three-season loss rule does most of the work, as in the real Championship), 60% in the Second and 55% in the Third, where the owner's own money counts as revenue too (as in the real lower leagues). Break it and
   the club may not pay a fee next season; break it by more than 8 points and it's docked points too (3, or 6 past 20). Clubs in Europe answer to UEFA as
   well: 70% of revenue, no owner money; a breach is a fine; a second big one (more than 15 points over) within three years a settlement (a much bigger fine); a third a ban.
   Non-league has no such rule: there it's down to the owner, who'll put in only so much a year, by his nature. */
const SCR_LIMIT = [0, .85, 1, .6, .65, 0, 0, 0], UEFA_SCR = .7;  // (1.2.48: Third Division .55 to .65, so its clubs can spend their money on the squad)
// In Europe now, or qualified for next season.
const europeBound = c => inEurope(c) || !!(G.qual && [...(G.qual.CC || []), ...(G.qual.CS || [])].includes(c.id));
const aiSquadCost = c => aiBill(c) + aiAmort(c);
const ownerMoney = c => aiIncome(c) * clamp(spendTarget(c), 0, 1.5);  // what the owner plans to put in a year
const scrRevenue = c => aiIncome(c) + Math.max(0, c.feeAvg || 0) + (c.tier >= 3 && c.tier <= 4 ? ownerMoney(c) : 0);
// Non-league: the wage bill an owner will carry, his nature times the club's size (a benefactor about two and a half times income).
const nlWageCap = c => aiIncome(c) * (.75 + clamp(lossTol(c), 0, 1.5));
/* Room left for a new player's wage plus a year's share of his fee. Reckless owners (gamblers, book-cookers) ignore it
   and take their chances with the punishment. */
function squadRoom(c, k = 1) {
  if (c.abroad || isMine(c)) return Infinity;
  if (c.tier >= 5) return nlWageCap(c) * k - aiBill(c);
  let lim = c.tier === 1 ? (PL_GREEN + (reckless(c) ? plAllow(c) * .9 : ownStyle(c).spend >= 3 ? plAllow(c) * .4 : 0)) * (plRevOf(c) + plSales(c)) : SCR_LIMIT[c.tier] * scrRevenue(c);
  if (europeBound(c)) lim = Math.min(lim, UEFA_SCR * aiIncome(c)); if (c.tier !== 1) lim *= k;
  return lim - aiSquadCost(c);
}
// A small breach costs the right to pay fees next season; a bigger one points as well.
// A breach costs the right to pay fees next season; points only for a big one (more than 15 points over), or a second in a row.
const scrPen = (over, c) => over > .25 ? 6 : over > .15 || (c && c.scrBan === G.year && over > .08) ? 3 : 0;
// In non-league it's the owner's own limit, so even a gambler is held to it; in the leagues a reckless owner may break the rules.
// A reckless owner may push past the rules, but only a little (a fee ban, rarely points): boom and bust, not limitless.
const fitsRules = (c, wage, fee = 0, yrs = 3) => c.abroad || isMine(c) ? true : fee > feeCap(c) ? false : c.tier >= 5 ? wage <= squadRoom(c) : ssrBound(c) && fee > Math.max(0, c.tnet || 0) ? false : reckless(c) ? wage + fee / Math.max(1, yrs) <= squadRoom(c, 1.05) : !(c.scrBan === G.year && fee > 0) && wage + fee / Math.max(1, yrs) <= squadRoom(c);
// The yearly check for an AI club (from aiAccounts): domestic squad cost rule, then UEFA's.
// The rules come in with a season's notice: nobody is judged until the season after they're introduced.
const scrLive = () => { if (G.scrFrom == null) { G.scrFrom = G.year + 1; news("The leagues bring in a squad cost rule from next season: spending on players (wages and transfer fees spread over contracts) capped at 85% of revenue in the Premier Division, 100% in the First, 60% in the Second and 55% in the Third, where owners' money counts. UEFA's own rule (70%) applies to clubs in Europe.", true); } return G.year >= G.scrFrom; };
function scrJudge(c) {
  if (c.abroad || !scrLive()) return;
  // Judged on the division the season was played in; a club in its first season in a division has a season's grace.
  const T = c.lastF && c.lastF.y >= G.year - 1 ? c.lastF.tier : c.tier;
  if (T === 1) { if (europeBound(c)) { if (!reckless(c) && aiSquadCost(c) > UEFA_SCR * aiIncome(c)) ruleSales(c); uefaJudge(c, aiSquadCost(c) / Math.max(1, aiIncome(c)), aiIncome(c)); } return; }  // domestic: plMarch and plAccounts
  if (T > 4) return;
  if (c.tierSince != null && c.lastF && c.tierSince === c.lastF.y) return;
  // Over the line, a sensible owner sells his dearest players first to get back under it.
  if (!reckless(c) && (aiSquadCost(c) > SCR_LIMIT[T] * scrRevenue(c) || europeBound(c) && aiSquadCost(c) > UEFA_SCR * aiIncome(c))) { ruleSales(c); ruleSales(c); }
  const cost = aiSquadCost(c), r = cost / Math.max(1, scrRevenue(c)), over = r - SCR_LIMIT[T];
  if (over > .02) { const pen = scrPen(over, c); if (pen) { c.ded = (c.ded || 0) + pen; charge(c, pen, "breaking the squad cost rule"); } c.scrBan = G.year + 1; G._scr = (G._scr || 0) + 1; if (pen) G._scrPts = (G._scrPts || 0) + 1;
    if (c.lg === (my() || {}).lg || c.tier === 1) news(`${c.name} broke the squad cost rule (${Math.round(r * 100)}% of revenue spent on players, limit ${Math.round(SCR_LIMIT[T] * 100)}%): ${pen ? `docked ${pen} points, and ` : ""}no transfer fees next season.`, c.lg === (my() || {}).lg); }
  if (inEurope(c) || (G.qual && [...(G.qual.CC || []), ...(G.qual.CS || [])].includes(c.id))) uefaJudge(c, cost / Math.max(1, aiIncome(c)), aiIncome(c));
}
function uefaJudge(c, r, inc) {
  if (r <= UEFA_SCR + .02) return; c.uefa = (c.uefa || []).filter(y => (y.y ?? y) >= G.year - 3);
  const mine = isMine(c), big = r > UEFA_SCR + .15;
  // A fine for any breach; a second big one (more than 15 points over) in three years a settlement: a much bigger fine,
  // on a warning; only a third brings a ban.
  const bigs = c.uefa.filter(x => x.big).length;
  if (big && bigs === 1) { const fine = Math.round(inc * (r - UEFA_SCR) * 1.2 / 1e4) * 1e4; if (mine) spend("tax", fine); else if (c.own) c.own.wealth = Math.max(0, c.own.wealth - fine);
    G._uefaFine = (G._uefaFine || 0) + 1; story(`${c.name} agree a settlement with UEFA: a ${money(fine)} fine, on a warning.`, "uefa", 2);
    news(`${mine ? "You agree" : c.name + " agree"} a settlement with UEFA over a second big squad cost breach: a ${money(fine)} fine. A third within three years means a ban.`, mine || c.lg === (my() || {}).lg);
    c.uefa.push({ y: G.year, big }); return; }
  if (big && bigs >= 2) { story(`UEFA ban ${c.name} from Europe for a third big breach of their squad cost rule.`, "uefa", 3); c.euroBan = G.year + 1; G._uefaBan = (G._uefaBan || 0) + 1; if (G.qual) for (const k of ["CC", "CS"]) G.qual[k] = (G.qual[k] || []).filter(id => id !== c.id);
    news(`UEFA ban ${mine ? "you" : c.name} from Europe next season: a third big breach of its squad cost rule in three years (${Math.round(r * 100)}% of revenue on players, limit 70%).`, mine || c.lg === (my() || {}).lg); }
  else { const fine = Math.round(inc * (r - UEFA_SCR) * .5 / 1e4) * 1e4; G._uefaFine = (G._uefaFine || 0) + 1; story(`UEFA fine ${c.name} ${money(fine)} over their squad cost.`, "uefa", 1);
    if (mine) spend("tax", fine); else if (c.own) c.own.wealth = Math.max(0, c.own.wealth - fine);
    news(`UEFA fine ${mine ? "you" : c.name} ${money(fine)} for breaking its squad cost rule (${Math.round(r * 100)}% of revenue on players, limit 70%). A second big breach within three years means a ban from Europe.`, mine || c.lg === (my() || {}).lg || c.tier === 1); }
  c.uefa.push({ y: G.year, big });
}
// Your club, judged at the season's end on your own accounts.
function scrJudgeMine(c, f) {
  if (c.tier === 1 && scrLive() && inEurope(c)) { const inc = ledgerIncome(f); uefaJudge(c, ((f.wages || 0) + (f.amort || 0)) / Math.max(1, inc), inc); }
  if (c.tier > 4 || c.tier === 1 || !scrLive()) return;  // the Premier Division: plMarch and plAccounts
  if (c.tierSince === G.year) return;  // a season's grace in a new division
  const inc = ledgerIncome(f), cost = (f.wages || 0) + (f.amort || 0), rev = inc + (c.tier >= 3 ? (f.equity || 0) + Math.max(0, f.invest || 0) : 0), r = cost / Math.max(1, rev), over = r - SCR_LIMIT[c.tier];
  if (over > .02) { const pen = scrPen(over, c); if (pen) { c.ded = (c.ded || 0) + pen; charge(c, pen, "breaking the squad cost rule"); } c.scrBan = G.year + 1;
    news(`You broke the squad cost rule: ${Math.round(r * 100)}% of revenue went on players (wages and transfer fees spread over contracts), past the ${Math.round(SCR_LIMIT[c.tier] * 100)}% allowed. ${pen ? `The league docks you ${pen} points for next season, and you` : "You"} may not pay a transfer fee next season.`, true); }
  if (inEurope(c)) uefaJudge(c, cost / Math.max(1, inc), inc);
}
/* ---------- the Premier Division's rules: Squad Cost Ratio (SCR) and Sustainability and Systemic Resilience (SSR) ----------
   They replace the three-season loss rule at the top (it still applies below). SCR: spending on players (wages plus
   transfer fees spread over contracts) against football revenue (agreed in the summer, so a bad run doesn't move the
   line) plus net income from player sales.
   - Green threshold 85%. Red threshold 85% plus the club's allowance, which starts at 30% (so 115%).
   - Tested in March, after the January window. Above Red: 6 points off at once, and one more for every £7.5M over.
   - Between Green and Red: checked again on the season's accounts; still above 85% and the club pays a levy (the
     overspend times the percentage over 85%), less any relief earned by two seasons under 85% (once every three
     seasons), and its allowance shrinks by the size of the breach. A compliant season wins back 10%, up to 30%.
   SSR, each July: enough cash to see a season through (about £14.5M), enough liquidity to absorb a relegation-sized
   shock (about £100M, counting 40% of the squad's value), and debts no more than 80% of assets (squad and ground). A
   club that fails is put on a spending limit: no fee it can't cover from sales until it passes again.
   A relegated club is judged on its Premier Division season under these rules, then moves to the First Division's. */
const PL_GREEN = .85, PL_ALLOW = .30;
const plAllow = c => c.scrA ?? PL_ALLOW, plRed = c => PL_GREEN + plAllow(c);
// The agreed revenue: what the club made last season, or (promoted) what the Premier Division brings, whichever is more.
function plAgree(c) { c.scrRev = Math.round(Math.max(aiIncome(c), isMine(c) && c.finLast ? ledgerIncome(c.finLast) - (c.finLast.sales || 0) : 0)); c.scrY = G.year; }
const plRevOf = c => (c.scrY === G.year && c.scrRev) || aiIncome(c);
const plSales = c => isMine(c) ? Math.max(0, (c.fin.sales || 0) - (c.fin.writeoff || 0)) : Math.max(0, c.tnet || 0);
const plCost = c => isMine(c) ? wageBill(c) + sum(c.squad, id => { const p = P(id); return p && p.am ? p.am.book / Math.max(1, p.yrs || 1) : 0; }) : aiSquadCost(c);
const plRatio = (c, rev) => plCost(c) / Math.max(1, (rev ?? plRevOf(c)) + plSales(c));
// March: the in-season test. Above Red, points off now.
function plMarch() {
  for (const c of G.clubs) { if (c.gone || c.abroad || c.tier !== 1) continue;
    const r = plRatio(c); c.scrM = { y: G.year, r };
    if (r > plRed(c)) { const over = plCost(c) - plRed(c) * (plRevOf(c) + plSales(c)), pen = Math.min(15, 6 + Math.floor(Math.max(0, over) / 7.5e6));
      const row = G.leagues[c.lg].tab[c.id]; if (row) row.pts -= pen; charge(c, pen, "spending on players past the Red threshold"); G._scrPts = (G._scrPts || 0) + 1; (G._plRed ||= []).push(c.name + " " + seasonLabel(G.year));
      news(`${isMine(c) ? "You are" : c.name + " are"} docked ${pen} points: spending on players is ${Math.round(r * 100)}% of revenue, past the Red threshold of ${Math.round(plRed(c) * 100)}%.`, isMine(c) || c.lg === (my() || {}).lg); } }
}
// The season's end: the accounts test, levies and the allowance.
// Your club is judged on the season just played: by now its books have rolled over to a fresh ledger, so it's judged
// on last season's (finLast), income and sales alike (1.2.74: it read the empty new one, an income of nothing).
function plAccounts() {
  for (const c of G.clubs) { if (c.gone || c.abroad || c.tier !== 1) continue;
    if (isMine(c) && c.finLast) { const cur = c.fin; c.fin = c.finLast; try { plJudge(c); } finally { c.fin = cur; } } else plJudge(c); }
}
function plJudge(c) {
  { const act = isMine(c) ? ledgerIncome(c.fin) - (c.fin.sales || 0) : aiIncome(c), r = plRatio(c, act), m = c.scrM && c.scrM.y === G.year ? c.scrM.r : r;
    c.scrH = (c.scrH || []).concat([Math.round(r * 1000) / 1000]).slice(-3);
    if (m > PL_GREEN && r > PL_GREEN) {
      let pct = r - PL_GREEN; const prev = c.scrH.slice(-3, -1);
      if (prev.length === 2 && prev.every(x => x <= PL_GREEN) && !(c.scrRelief >= G.year - 2)) { pct = Math.max(0, pct - Math.min(.1, prev.reduce((s, x) => s + PL_GREEN - x, 0))); c.scrRelief = G.year; }
      const over = Math.max(0, plCost(c) - PL_GREEN * (act + plSales(c))), levy = Math.round(over * pct / 1e4) * 1e4;
      if (levy > 0) { if (isMine(c)) spend("tax", levy); else if (c.own) c.own.wealth = Math.max(0, c.own.wealth - levy); G._levy = (G._levy || 0) + 1;
        news(`${isMine(c) ? "You pay" : c.name + " pay"} a ${money(levy)} squad cost levy: ${Math.round(r * 100)}% of revenue went on players (above 85%).`, isMine(c) || c.lg === (my() || {}).lg); }
      c.scrA = Math.max(0, plAllow(c) - (r - PL_GREEN));
    } else if (r <= PL_GREEN && plAllow(c) < PL_ALLOW) c.scrA = Math.min(PL_ALLOW, plAllow(c) + .1);
  }
}
// SSR, each July (the start of the summer).
const ssrSquadValue = c => sum(c.squad, id => { const p = P(id); return p && !p.acad && !p.loan ? valueOf(p) : 0; });
function ssrTest(c) {
  if (c.abroad || c.gone || c.tier !== 1) return;
  const debt = isMine(c) ? debtOf() + Math.max(0, -c.cash) : (c.debt || 0), sv = ssrSquadValue(c), ground = (isMine(c) ? capacity(c) : c.cap || 0) * 2500;
  // Cash plus what qualifies as working capital: money due in (television and prize instalments, about an eighth of a
  // season's income) and, for an owner who stands behind the club, his facility.
  const cash = (isMine(c) ? c.cash : Math.max(0, tbOf(c))) + aiIncome(c) * .12 + (isMine(c) ? 0 : c.own && lossTol(c) > 0 ? Math.min(c.own.wealth * .02, 60e6) : 0);
  const fails = [];
  if (cash < 14.5e6) fails.push("not enough cash to see the season through");
  if (cash + sv * .4 - debt * .25 - 100e6 < 0) fails.push("not enough to absorb a relegation-sized shock");
  if (debt / Math.max(1, sv + ground) > .8) fails.push("debts above 80% of the club's assets");
  for (const x of fails) (G._ssrWhy ||= {})[x] = ((G._ssrWhy || {})[x] || 0) + 1;
  if (!fails.length) { c.ssrF = 0; return; }
  c.ssrF = (c.ssrF || 0) + 1; c.ssrLim = G.year + (isMine(c) ? 0 : 1); G._ssr = (G._ssr || 0) + 1;
  if (isMine(c) || c.lg === (my() || {}).lg) news(`${isMine(c) ? "You fail" : c.name + " fail"} the league's sustainability tests (${fails.join("; ")}): a spending limit until ${isMine(c) ? "you pass" : "they pass"} again, with no transfer fee that sales don't cover.`, isMine(c));
}
const ssrBound = c => c.ssrLim != null && c.ssrLim >= G.year;
// A new manager's first four weeks: a lift for AI clubs; for yours, mgrStart (stories.js) decides from why the last one went (1.2.444).
const newBounce = (c, afterGames) => { c.bounce = 4; if (afterGames) c.bounceW = true;  // appointed after this week's games: the count starts next week
  c.bounceS = Math.round(rf(.6, 1.3) * 100) / 100; };
/* A season's form for clubs other than yours: most years a little up or down, carrying a bit over from the last; now
   and then a crisis (a dressing-room revolt, a failed rebuild, chaos in the boardroom, a manager who's lost the
   players) that drags even a giant down the table for one to three seasons, or a surprise season when everything
   clicks. In rating points on the match model: a crisis of 3-5 points takes a title side to mid-table. Your club too:
   however good the squad, a season can go wrong (a new manager ends a crisis that came from the last one losing the
   players, and takes the edge off the others). */
const CRISES = ["a dressing-room revolt", "a rebuild that isn't working", "chaos in the boardroom", "a manager who has lost the players", "an injury-ravaged squad", "a cursed season: nothing goes right"];
// Won the top-flight title, a national cup or a continental trophy last season (not a lower-league title or the National Trophy).
const majorWinsIn = (c, y) => (c.trophies || []).filter(t => t[0] === y && t[1] !== "National Trophy" && !Object.values(LEAGUES).some(L => L.name === t[1] && L.tier > 1)).length;
const majorWins = c => majorWinsIn(c, G.year - 1);
/* (1.2.487) Seasons in a row with a major trophy, up to last season: the longer the run, the likelier a hangover
   (+7 points a season after the first, up to 45%). */
const winStreak = c => { let n = 0; while (n < 20 && majorWinsIn(c, G.year - 1 - n)) n++; return n; };
const hangOdds = (c, base) => Math.min(.45, base + .07 * Math.max(0, winStreak(c) - 1));
const majorWin = c => majorWins(c) > 0;
/* (1.2.486) Your club, the season after a major trophy: the winning feeling. Form starts at 0 or better, plus about +1
   (+1.5 for a double or more); a trophy hangover is rarer (8%). */
const winFeel = c => majorWins(c) >= 2 ? 1.5 : 1;
function clubSeasonForm(c) {
  let sf = (c.sf || 0) * .35 + normal() * 1.5;
  // (1.2.402) The reason is kept on the club (sfWhy) for as long as it's in this season's form, even once the crisis has run its course.
  delete c.sfWhy;
  if (c.crisis && c.crisis.left > 0) { sf += c.crisis.v; c.sfWhy = c.crisis.why; c.crisis.left--; if (!c.crisis.left) delete c.crisis; }
  // (1.2.422) The season after a major trophy: no random slump; now and then a mild trophy hangover instead.
  else if (majorWin(c) && isMine(c)) { if (R() < hangOdds(c, .08)) { c.crisis = { v: -rf(1.5, 2.5), left: 0, why: "a trophy hangover", y: G.year, last: true }; sf += c.crisis.v; c.sfWhy = c.crisis.why; }
    else { sf = Math.max(sf, 0) + winFeel(c); c.sfWhy = "the winning feeling"; } }
  else if (majorWin(c)) { if (R() < hangOdds(c, .15)) { c.crisis = { v: -rf(1.5, 2.5), left: 0, why: "a trophy hangover", y: G.year, last: true }; sf += c.crisis.v; c.sfWhy = c.crisis.why; } }
  else if (R() < .06) { c.crisis = { v: -rf(5, 8), left: ri(0, 2), why: pick(CRISES), y: G.year }; sf += c.crisis.v; c.sfWhy = c.crisis.why; if (!c.crisis.left) c.crisis.last = true; }
  else if (R() < .04) { sf += rf(2, 3); c.surge = G.year; }
  c.sf = Math.round(clamp(sf, -9, 4) * 10) / 10; return c.crisis || null;
}
const clubBoost = c => (c.bounce > 0 ? 1.5 * (c.bounceS || 1) : 0) + (c.sf || 0) + (c.rally && c.rally.y === G.year && G.phase !== "summer" ? c.rally.v : 0);  // (1.2.409) + a run-in rally
const inEurope = c => Object.values(G.cont || {}).some(K => (K.teams || []).includes(c.id));
// The starting XI's average age, and whether it's an ageing core.
const xiAge = c => avg(pickXI(c).map(o => o.p.age));
// Near the limit, a club sells its dearest players until the wage bill is close to what it can afford (three at most).
/* Selling to cut the wage bill: the dearest players go, but only to a club that wants him and can pay. A seller who has
   to sell takes what he can get: well under his value, down to whatever the buyer has left, and if nobody will pay
   anything he's released (the wages are saved, nothing comes in). */
/* Selling to get back within a spending rule (1.2.26): the biggest earners go first, to a club of his level (its own
   level, so the top clubs can take a world-class player). A valuable player nobody can take isn't thrown away: the club
   keeps him and sells the next earner instead. Only a player with no real value (rated below 12) is released. */
function ruleSales(c) { const bud = aiBudget(c) * 1.15, sold = [], kept = new Set();
  for (let i = 0, n = 0; i < 8 && n < 3; i++) { if (aiBill(c) <= bud) break;
    const p = c.squad.map(P).filter(p => p && !p.acad && !p.loan && !kept.has(p.id)).sort((a, b) => b.wage - a.wage)[0]; if (!p) break;
    const ask = Math.round(aiFee(p) * rf(.5, .8) / 1e4) * 1e4;
    const fits = G.clubs.filter(x => x !== c && !isMine(x) && (x.abroad || !x.gone) && !(R() < [0, .7, .9][derbyLevel(c, x)]) && (L => p.ovr - L < 10 && L - p.ovr < 8)(x.lvl || TIER_XI[x.tier] || 0) && tbOf(x) > ask * .3 && (x.abroad || aiBill(x) + aiWage(p, x) <= salaryCap(x.tier)) && fitsRules(x, aiWage(p, x), ask, 3) && !(x.abroad && homeBound(p)) && acceptsMove(p, x));  // he has to want to go there
    const b = fits.length ? pick(fits) : null;
    if (!b) { if (r20(p.ovr) >= 12) { kept.add(p.id); continue; } leaveClub(p); toFreeAgent(p); n++; sold.push(p.name + " (released: nobody would pay for him)"); continue; }
    const fee = Math.min(ask, Math.max(0, Math.round(tbOf(b) / 1e4) * 1e4)); n++;
    aiTransfer(p, b, fee); p.wage = aiWage(p, b); p.yrs = aiYears(p, b); sold.push(`${p.name} to ${b.name}${b.abroad ? ` (${COUNTRY[b.country].name})` : ""}${fee ? ` for ${money(fee)}` : " for nothing"}`); }
  if (sold.length && (c.lg === (my() || {}).lg || c.tier === 1)) news(`${c.name} sell to stay within the spending rule: ${sold.join(", ")}.`); }
const ruleRoom = c => c.abroad || c.tier > 4 || reckless(c) || aiBill(c) <= aiBudget(c) * 1.2;
// Owners who play by their own rules: reckless styles, and any owner who has made a statement signing. They ignore the
// spending rule when planning, never sell to balance the books, and live with what follows: points deductions, debt,
// administration, or running out of money and having to sell the club.
const reckless = c => !!c.cook || ["gambler", "crypto", "hostile"].includes((c.own || {}).style) || !!c.splash;

/* Outgrowing the club (1.2.45): a player who has become clearly too good for his club (three points or more above its
   standard, 29 or under) usually asks to move up as soon as it happens, so he's sold on while still rising rather than
   staying until he's worth a fortune at that level. A loyal one, or one at a club going up, may stay a while. Not in the
   Premier Division (there's nowhere higher at home). */
// Would he be an upgrade on one of club x's regulars in his position (the weakest of its first-choice players there)?
function upgradeFor(x, p) { const ps = x.squad.map(P).filter(q => q && !q.acad && !q.loan && q.pos === p.pos).sort((a, b) => b.ovr - a.ovr), weak = ps[Math.ceil(SQUAD_MIX[p.pos] / 2) - 1];
  return !weak || p.ovr > weak.ovr + 1; }
function aiOutgrown(c) {
  if (c.abroad || c.gone || isMine(c) || c.tier === 1) return;
  for (const p of c.squad.map(P)) { if (!p || p.acad || p.loan || p.age > 29 || p.list || p.keep || p.nfs) continue;
    const gap = r20(p.ovr) - r20(c.lvl || p.ovr); if (gap < 3) continue;
    // (1.2.213) Only if a club in a higher division would have him: he'd be an upgrade on one of its regulars in his
    // position, and it can pay the fee.
    if (!G.clubs.some(x => !x.gone && !x.abroad && !isMine(x) && !x.emb && x.tier < c.tier && upgradeFor(x, p) && canAfford(x, aiFee(p, x)))) continue;
    if (R() < clamp(.55 + (gap - 3) * .15 - loyaltyOf(p) * .3 - (c.chase ? .2 : 0), .15, .9)) { p.req = G.year; p.outg = G.year; p.list = true; if (gap >= 6 && (c.lg === (my() || {}).lg || c.tier <= 2)) news(`${p.name} (${c.name}) has outgrown the club and is pushing for a move.`); }
  }
}
/* Pay reviews at AI clubs (1.2.39), as at yours, each summer: a player coming off a big season wants paying like it (up
   to about a quarter over the going rate at his club), and one paid well under the going rate for his rating asks to be
   brought up to it. The club agrees if its wage budget has room (or meets him halfway); if not, a breakout player who
   was refused may hand in a transfer request, and the rest are unsettled. At most three a club. */
function aiPayReviews(c) {
  if (c.abroad || c.gone || isMine(c)) return; let n = 0;
  for (const p of c.squad.map(P)) { if (n >= 3) break;
    if (!p || p.acad || p.loan || p.age > 35 || p.payY === G.year || (p.dealY || 0) >= G.year - 1 || (p.tx || []).some(t => t[3] === c.id && t[0] >= G.year - 1)) continue;
    const std = aiWage(p, c), form = Math.max(0, seasonForm(p)), star = form >= .9 && (p.last || p.s || {}).app >= 10;
    const ask = Math.round(Math.min(wageCap(c), star ? Math.min(Math.max(p.wage * 1.15, std * (1.1 + form * .1)), Math.max(p.wage * 1.15, std * 1.25)) : std) / 100) * 100;
    if (star ? !(p.wage < ask / 1.15 && R() < .5) : !(p.wage < std * .8 && R() < .35)) continue;
    p.payY = G.year; n++;
    const room = aiBudget(c) * .95 - aiBill(c), half = Math.round((p.wage + ask) / 2 / 100) * 100;  // a rise has to fit the budget, with room to spare
    if (room >= ask - p.wage) { p.wage = ask; p.dealY = G.year; p.yrs = Math.max(p.yrs, star ? 4 : 3); }
    else if (room >= half - p.wage && !(star && R() < .4)) { p.wage = half; p.dealY = G.year; p.yrs = Math.max(p.yrs, 3); }
    else if (star && R() < .5) { p.req = G.year; p.list = true; p.unsettled = Math.max(p.unsettled || 0, 10); p.unsW = "his club wouldn't meet his wage demands"; }
    else { p.unsettled = Math.max(p.unsettled || 0, 6); p.unsW = "his club wouldn't meet his wage demands"; }
  }
}
/* A player's yearly chance of a sudden breakout or slump (see diversitySummer). */
function breakSlump(p) {
  if (p.club === -2) return;
  // (1.2.273) Breakouts are rarer (about a third as often) and mostly small: a big jump is now a real rarity.
  const r = R(), up = (p.age <= 27 ? .005 : p.age <= 31 ? .002 : .0005) * (p.ovr >= 80 ? .5 : 1), down = p.age >= 29 ? .03 + (p.age - 29) * .01 : .012;
  if (r < up || r < up + down) {
    // The swing is measured on the shown scale: up to three points either way (a 10 can become a 13 or a 7), and the
    // player's potential moves by the same amount.
    // Smaller for low-rated players: a full swing from about 10 up, half at 6, a quarter at 4 and below.
    const s = to20(p.ovr), sp = to20(Math.max(p.pot, p.ovr)), d = (r < up ? 1 + 2 * R() ** 3 : -rf(1, 3)) * clamp((s - 2) / 8, .25, 1);  // up: usually about 1, rarely near 3
    const ovr = clamp(Math.round(from20(clamp(s + d, 1, 20))), 1, 100), pot = d > 0 ? Math.max(ovr, potBump(p, from20(clamp(sp + d, 1, 20)))) : clamp(Math.round(from20(clamp(sp + d, 1, 20))), ovr, 100);
    shiftPlayer(p, ovr - p.ovr); p.pot = Math.max(pot, p.ovr);
    if (p.club === G.club) news(r < up ? `${p.name} has had a breakthrough year: he's suddenly much better (now rated ${r20(p.ovr)}), and the coaches think there's more to come.` : `${p.name} has fallen off a cliff: he's lost a lot of his ability (now rated ${r20(p.ovr)}).`, true);
  }
}
/* An AI club's transfer budget for the season (an estimate from its books): a share of income set by how much its owner
   will lose, squeezed while it builds and cut back when ordered to; rich spenders add some of their own fortune, and an
   owner who has made a statement signing doubles it. */
const TB_SHARE = c => c.tier === 1 ? .2 : .12;
function aiTransferBudget(c) {
  if (c.abroad || !c.own) return 0;
  const S = ownStyle(c), inc = aiIncome(c), lt = Math.max(0, spendTarget(c));
  // (1.2.208) A big spender puts in real money: up to 8% of his fortune a year at the top of the scale (a £2bn owner who
  // says money is no object, about £160M), never more than twice the club's income.
  const own = S.spend > 0 ? Math.min(c.own.wealth * .08 * S.spend / 6, inc * 2) : 0;
  // (1.2.206) A Premier club puts a fifth of its income into transfers (others an eighth). Standing isn't counted again:
  // it already swells a big club's commercial income, so the biggest spend £150M or so a summer before any owner money.
  return Math.round((inc * (TB_SHARE(c) + lt * .6) + own) * squeeze(c) * (c.cut ? .5 : 1) * (c.splash ? 2 : 1) / 1e4) * 1e4;
}
/* ---------- real transfer budgets ----------
   Each AI club gets its transfer budget (aiTransferBudget) every summer, to last the season. Fees between clubs are paid
   from it: the seller banks the fee in its accounts and adds half of it to its own budget. A club can't bid, buy from
   another club or sign from outside the game beyond what it has left (clubs abroad are not limited). Fees count in the
   year's accounts. */
const tbOf = c => isMine(c) ? Infinity : c.emb ? 0 : c.abroad ? (c.tb ?? (c.tb = foreignBudget(c))) : (c.tb ?? (c.tb = aiTransferBudget(c)));
const canAfford = (c, fee) => tbOf(c) >= fee;
// Fees between clubs shrink down the pyramid: most non-league moves are free or a token payment.
// The fee an AI club pays another: the same asking price you'd be quoted (askingFee), with the buyer's rivalry if any.
const FEE_TIER = [0, 1, .85, .6, .4, .2, .1, .05];  // (still used for imports from outside the game)
const aiFee = (p, buyer = null) => p.club >= 0 ? askingFee(p, null, buyer) : 0;
function payFee(buyer, seller, fee) {
  NEXT_FEE = fee || 0;  // the move that follows records it
  if (!fee) return;
  if (buyer && !buyer.abroad && !isMine(buyer)) { buyer.tb = tbOf(buyer) - fee; buyer.tnet = (buyer.tnet || 0) - fee; }
  if (seller && !seller.abroad && !isMine(seller)) { seller.tnet = (seller.tnet || 0) + fee; seller.tsold = (seller.tsold || 0) + fee; seller.tb = tbOf(seller) + fee * SALE_SPEND; }
  // Clubs abroad keep a transfer budget too: spent on buying, half of any sale added (and counted toward next summer's).
  if (buyer && buyer.abroad) buyer.tb = tbOf(buyer) - fee;
  if (seller && seller.abroad) { seller.tb = tbOf(seller) + fee * .5; seller.fsold = (seller.fsold || 0) + fee; }
}
// An AI-to-AI move with its fee (the seller is wherever he plays now).
function aiTransfer(p, to, fee = aiFee(p, to)) { const from = p.club >= 0 ? CL(p.club) : null;
  if (from && !isMine(from)) favSoldFans(p, from, to); signingFans(p, to);  // (1.2.42) the supporters notice
  if (!to.abroad && fee > (G.recFee || 0) && fee > 50e6) { G.recFee = fee; story(`A record fee: ${to.name} pay ${money(fee)} for ${p.name}${from ? ` (${from.name})` : ""}.`, "record", 3); }
  if (from && !from.abroad && p.clause && fee <= p.clause.fee && storyWorthy(from)) story(`${to.name} trigger ${p.name}'s ${money(p.clause.fee)} release clause at ${from.name}.`, "clause", 2);
  // (1.2.438) one of your academy's old boys moves on: news when it's a step up (a fee of a million or more, abroad, the top two divisions when above yours, or a good player)
  if (oldBoy(p) && from && !isMine(from) && !(from.abroad && to.abroad) && (fee >= 1e6 || to.abroad || to.tier < Math.min((my() || {}).tier, 3) || r20(p.ovr) >= 13)) news(`🎓 Academy old boy ${p.name} moves from ${from.name} to ${to.name}${to.abroad ? ` (${COUNTRY[to.country].name})` : ""}${fee ? ` for ${money(fee)}` : ""}.`, true);
  payFee(to, from, fee); moveTo(p, to); if (!to.abroad && !isMine(to) && p.ovr >= (to.lvl || 0) + 8) addHoney(to, "star", clamp((p.ovr - to.lvl) / 25, .2, .6)); }

/* Clubs going under is rare: about one administration and one forced sale (an owner out of money having to sell) every
   five years across the whole game, each drawn three to seven years after the last. A club in trouble before one is
   due is rescued the hard way instead: the owner cuts back and sells his dearest players, scrapes together enough to
   carry on, and any debt is partly restructured. */
function failGate(kind) {
  const F = (G.failNext ||= {}); if (F[kind] == null) F[kind] = G.year + ri(1, 6);
  if (G.year < F[kind]) return false;
  F[kind] = G.year + ri(3, 7); return true;
}
function rescue(c) {
  // (1.2.217) A second rescue within three years: the owner can't keep it going and has to sell (returns true).
  if (c.own && c.own.style !== "fanowned" && c.resc && G.year - c.resc <= 3) { const old = c.own.name; takeover(c); c.cut = 2; delete c.resc; if (c.debt) c.debt = Math.round(c.debt * .7);
    if (c.lg === (my() || {}).lg || (c.half === (my() || {}).half && Math.abs(c.tier - (my() || {}).tier) <= 1)) news(`${old} have run out of money again and are forced to sell ${c.name}. ${c.own.name} take over.`, c.lg === (my() || {}).lg); return true; }
  // A rescue that sticks: two seasons of cuts, and the wage bill brought back to what the club can afford.
  c.resc = G.year; c.cut = Math.max(c.cut || 0, 2); if (c.own) c.own.wealth = Math.max(c.own.wealth, Math.round(aiIncome(c) * .25)); if (c.debt) c.debt = Math.round(c.debt * .7);
  ruleSales(c); ruleSales(c); if (c.lg === (my() || {}).lg) news(`${c.name}'s owner ${c.own ? c.own.name : ""} is in financial trouble: cuts are ordered and the best-paid players are up for sale.`);
  return false;
}

/* Cooking the books. Now and then an owner keeps spending past the cap and the spending rule and hides it: false
   income, deals off the books. It holds for a while (the bigger the hole, the sooner it's found, but there's luck in
   it), then it comes out: the club is thrown down to the bottom division, the owner is forced to sell, and the players'
   contracts are torn up. About once every fifteen years across the game; one club at a time. */
function startCooking(c, splash) {
  if (G.cook || G.year < (G.cookNext ??= G.year + ri(3, 9))) return false;
  if (!c || c.gone || c.abroad || isMine(c) || c.tier > 4 || !c.own || c.own.style === "fanowned") return false;
  c.cook = { since: G.year, hid: 0 }; G.cook = c.id; if (splash) c.splash = true; return true;
}
function cookSummer() {
  if (!G.cook) {  // a new one? the reckless and the big spenders are the likeliest
    if (G.year < (G.cookNext ??= G.year + ri(3, 9)) || R() > .35) return;
    const cand = G.clubs.filter(c => !c.gone && !c.abroad && !isMine(c) && c.tier <= 4 && c.own && c.own.style !== "fanowned" && (reckless(c) || lossTol(c) > .3 || ownStyle(c).spend > 2));
    if (cand.length) startCooking(pick(cand)); return;
  }
  const c = CL(G.cook); if (!c || c.gone || !c.cook) { G.cook = null; return; }
  const yrs = G.year - c.cook.since, hole = c.cook.hid / Math.max(1, aiIncome(c));
  if (R() < clamp(.04 + hole * .25 + yrs * .04, .04, .7)) caughtCooking(c);
}
function caughtCooking(c) {
  const from = LEAGUES[c.lg].name, hole = c.cook.hid, old = c.own.name, dest = leagueFor(7, c.half || pick(["N", "S"]));
  // Down to the bottom. The vacancy is filled from the division below by its biggest club, whose place is filled from
  // the one below that, and so on down, where the disgraced club takes the last place.
  const lgFrom = c.lg; let vac = lgFrom, swap = null; G.leagues[lgFrom].clubs = G.leagues[lgFrom].clubs.filter(x => x !== c.id);
  for (let t = c.tier + 1; t <= 7; t++) {
    const half = LEAGUES[vac].half || c.half || pick(["N", "S"]), src = leagueFor(t, half);
    const up = G.leagues[src].clubs.map(CL).filter(x => !isMine(x)).sort((a, b) => b.rep - a.rep)[0]; if (!up) break;
    G.leagues[src].clubs = G.leagues[src].clubs.filter(x => x !== up.id); up.lg = vac; up.tier = LEAGUES[vac].tier; up.half = LEAGUES[vac].half || up.half; G.leagues[vac].clubs.push(up.id);
    if (!swap) swap = up; vac = src;
  }
  const dest2 = LEAGUES[vac].tier === 7 ? vac : dest;
  c.lg = dest2; c.tier = 7; c.half = LEAGUES[dest2].half || c.half; G.leagues[dest2].clubs.push(c.id); delete c.para;
  if (G.qual) for (const k of ["CC", "CS"]) G.qual[k] = (G.qual[k] || []).filter(x => x !== c.id);
  // Contracts torn up: everyone good enough to play higher leaves for nothing; the rest stay on bottom-division terms.
  const gone = []; for (const p of c.squad.map(P).filter(p => p && !p.acad && !p.loan)) { if (p.ovr > TIER_LVL[6] && !(p.loan)) { leaveClub(p); toFreeAgent(p); gone.push(p); } else p.wage = aiWage(p, c); }
  c.rep = Math.max(5, Math.min(c.rep, TIER_REP[5])); c.debt = 0; c.ded = 0; delete c.splash; delete c.cook; c.chase = 0;
  c.own = newOwner(c, pick(["local", "fanowned", "moneyball"])); aiSquadCheck(c, false); c.lvl = clubStandard(c);
  G.cook = null; G.cookNext = G.year + ri(10, 18);
  story(`Scandal: ${c.name}'s owner is caught cooking the books. The club is thrown out of the ${from} into the ${LEAGUES[c.lg].name}.`, "scandal", 3);
  news(`SCANDAL: ${c.name}'s owner ${old} has been caught cooking the books, hiding about ${money(hole)} of losses. The club is thrown out of the ${from} into the ${LEAGUES[c.lg].name} and ${old} is forced to sell to ${c.own.name}. ${gone.length} players' contracts are torn up and they're free agents${swap ? `; ${swap.name} move up to take the vacant place in the ${from}, and a club from each division below moves up behind them` : ""}.`, true);
}