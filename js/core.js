/* Core: the pyramid, players rated 1-100, talent generation and development.
   Everything here is plain data and logic (no DOM), so tools/sim.js can run whole careers in Node. */
"use strict";

const VERSION = "1.2.647";
let G = null;  // the saved game

const P = id => G.players[id];
const CL = id => G.clubs[id];
const my = () => G.clubs[G.club];
const isMine = c => c && c.id === G.club;
const normal = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const r1 = v => Math.round(v * 10) / 10;
/* The scale. Attributes, ratings and potential are held in half-points on a 100 scale: 200 steps. Everything shown
   is out of 20 (r20), and that's also all anyone in the game sees: your manager, your scouts and AI clubs pick and
   judge players on the 20-point figures. Only matches and development use the exact values. */
const rh = v => Math.round(v * 2) / 2;
/* The displayed scale, division by division: Regional League and National North/South mostly 1-5, National Division
   3-7, Third Division 5-9, Second 6-10, First 9-13, Premier Division 12-20 (stars 18-19, 20 generational). Foreign
   clubs are their countries' top flights and read like the Premier Division.
   Points: [internal (0-100), shown (1-20)], straight lines between them. */
// Anchored on each division's average starter: Premier 13, First 10, Second 7, Third 6, National 5, North/South 4, Regional 2.
// (Pinned to mid-career values: a new world reads a fraction lower, a long career a fraction higher.)
const R20_PTS = [[0, 1], [22, 1], [30, 2], [40, 4], [50, 5], [62.7, 6], [67.3, 7], [73.5, 10], [83, 13], [90, 16.5], [97.5, 20], [100, 20]];
/* (1.2.201) The target spread of senior players by shown rating (index 1-20, in % of players), which intakes, reach and
   development are tuned to hold over a long career. England is the whole pyramid (about 4,900 players): roughly one 20,
   three 19s, six 18s and a dozen 17s, with each division's average starter on its anchor. Abroad is the top flights only
   (about 3,300 players), strong and weak leagues together, so there are no players below 4. */
const TARGET_DIST = {
  ENG: [0, 12.1, 12.0, 11.5, 13.0, 12.5, 13.5, 6.0, 4.0, 3.5, 3.4, 2.5, 2.0, 1.5, 1.0, .65, .4, .25, .12, .05, .02],
  ABR: [0, 0, 0, 0, .11, 5.5, 17.5, 14.0, 11.5, 11.5, 13.0, 10.5, 7.0, 4.0, 2.4, 1.4, .8, .45, .2, .1, .04] };
/* (1.2.285) Academy reputations to start with: where your academy stands in England (rank among its clubs), or a flat
   score for a small record, or a poor name. It fades like anyone's unless your graduates keep it up. */
const YREP = { poor: { poor: -2 }, some: { v: 1.5 }, good: { rank: 12, min: 2 }, strong: { rank: 6, min: 2 },
  renowned: { rank: 4, min: 6 }, elite: { rank: 1, min: 6 } };
const YREP_OPTS = [["", "None yet: earn it"], ["poor", "Poor: known for letting youngsters down"], ["some", "A little: the odd decent player"],
  ["good", "Good: a solid record of producing players"], ["strong", "Strong: just below the very best"],
  ["renowned", "Renowned: one of the country's best five"], ["elite", "Elite: the best academy in the country"]];
function to20(v) { for (let i = 1; i < R20_PTS.length; i++) { const [a, x] = R20_PTS[i - 1], [b, y] = R20_PTS[i]; if (v <= b) return x + (y - x) * (v - a) / (b - a || 1); } return 20; }
function from20(d) { for (let i = 1; i < R20_PTS.length; i++) { const [a, x] = R20_PTS[i - 1], [b, y] = R20_PTS[i]; if (d <= y && y > x) return a + (b - a) * (d - x) / (y - x); } return 100; }
const r20 = v => clamp(Math.round(to20(v)), 1, 20);
/* Staff ratings are shown on the players' 1-20 scale, matched division by division: the typical staff member at each
   level shows the same rating as that division's typical starting player. (Underneath, staff abilities keep their own
   0-100 range; only the number you see is translated.) Points: [staff value, player-equivalent value]. */
const STAFF_EQ = [[0, 0], [24.3, 30], [29.9, 40], [35.8, 50], [42.3, 62.7], [50.5, 67.3], [62.9, 73.5], [79.4, 83], [100, 100]];
function staffEq(v) { for (let i = 1; i < STAFF_EQ.length; i++) { const [a, x] = STAFF_EQ[i - 1], [b, y] = STAFF_EQ[i]; if (v <= b) return x + (y - x) * (v - a) / (b - a); } return 100; }
const sr20 = v => r20(staffEq(v));
const snap20 = v => clamp(from20(r20(v)), 1, 100);  // the internal value at the middle of a shown point
const s20 = v => clamp(Math.round(v / 5), 1, 20);  // staff and directors keep a straight 1-20 scale: about 10 is average
/* Player wages are shown by the week. */
function pw(annual) { const w = annual / 52; return (w >= 1e6 ? money(w) : "£" + (w < 1000 ? Math.round(w / 10) * 10 : Math.round(w / 50) * 50).toLocaleString("en-GB")) + "/wk"; }
const est20 = ([a, b]) => r20(a) === r20(b) ? `${r20(a)}` : `${r20(a)}–${r20(b)}`;

/* ---------- the pyramid: six English tiers, plus a regional seventh tier where new clubs start ---------- */
const LEAGUES = {
  L1:  { name: "Premier Division",        tier: 1, size: 20, auto: 0, po: null,   down: 3 },
  L2:  { name: "First Division",          tier: 2, size: 24, auto: 2, po: [3, 6], down: 3 },
  L3:  { name: "Second Division",         tier: 3, size: 24, auto: 2, po: [3, 6], down: 4 },
  L4:  { name: "Third Division",          tier: 4, size: 24, auto: 3, po: [4, 7], down: 2 },
  L5:  { name: "National Division",       tier: 5, size: 24, auto: 1, po: [2, 5], down: 4 },
  L6N: { name: "National Division North", tier: 6, size: 24, auto: 1, po: [2, 5], down: 3, half: "N" },
  L6S: { name: "National Division South", tier: 6, size: 24, auto: 1, po: [2, 5], down: 3, half: "S" },
  L7N: { name: "Regional League North",   tier: 7, size: 20, auto: 2, po: [3, 6], down: 3, half: "N" },
  L7S: { name: "Regional League South",   tier: 7, size: 20, auto: 2, po: [3, 6], down: 3, half: "S" },
};
const LG_KEYS = Object.keys(LEAGUES);
const ABOVE = { L2: "L1", L3: "L2", L4: "L3", L5: "L4", L6N: "L5", L6S: "L5", L7N: "L6N", L7S: "L6S" };
const leagueFor = (tier, half) => LG_KEYS.find(k => LEAGUES[k].tier === tier && (!LEAGUES[k].half || LEAGUES[k].half === half));
const TIER_NAME = ["", "Premier Division", "First Division", "Second Division", "Third Division", "National Division", "National North/South", "Regional League"];

/* Typical starter's rating (out of 100) at a mid-table club in each tier. A top-flight starter is about 79;
   the regional seventh tier sits in the mid-40s. */
const TIER_LVL = [0, 79, 71, 65, 60, 48, 38, 28];
/* The lower leagues sit lower on the scale (on the 200 scale: Regional average starter about 60, North/South 80,
   National 100). Pay, values and youth were tuned on the old scale, so those still work from the old-scale
   equivalent: oldEq turns a rating into it, oldToNew goes back. Identical from 60 (120 on the 200 scale) up. */
const LOW_MAP = [[28, 44], [38, 50], [48, 55], [60, 60]];
function oldEq(n) { if (n >= 60) return n; if (n <= 28) return n + 16; for (let i = 1; i < LOW_MAP.length; i++) { const [a, x] = LOW_MAP[i - 1], [b, y] = LOW_MAP[i]; if (n <= a + (b - a)) return x + (y - x) * (n - a) / (b - a); } return n; }
function oldToNew(o) { if (o >= 60) return o; if (o <= 44) return o - 16; for (let i = 1; i < LOW_MAP.length; i++) { const [a, x] = LOW_MAP[i - 1], [b, y] = LOW_MAP[i]; if (o <= y) return a + (b - a) * (o - x) / (y - x); } return o; }

/* ---------- attributes (1-100) ---------- */
const OUT_KEYS = ["pac", "str", "sta", "tac", "mar", "hea", "pas", "vis", "tec", "dri", "fin", "cmp", "cro"];  // cro: crossing (1.2.126)
const GK_KEYS = ["ss", "han", "aer", "dis", "cmp"];
const ATTR = { pac: "Pace", str: "Strength", sta: "Stamina", tac: "Tackling", mar: "Marking", hea: "Heading", pas: "Passing", vis: "Vision",
  tec: "Technique", dri: "Dribbling", fin: "Finishing", cmp: "Composure", cro: "Crossing", ss: "Shot-stopping", han: "Handling", aer: "Aerial command", dis: "Distribution" };
const POS = ["GK", "CB", "FB", "DM", "CM", "AM", "W", "ST"];
const POS_NAME = { GK: "Goalkeeper", CB: "Centre-back", FB: "Full-back", DM: "Defensive midfielder", CM: "Central midfielder", AM: "Attacking midfielder", W: "Winger", ST: "Striker" };
const POS_LINE = { GK: "GK", CB: "DEF", FB: "DEF", DM: "MID", CM: "MID", AM: "MID", W: "ATT", ST: "ATT" };
// How each position's rating is built from attributes (weights sum to 1).
const POS_W = {
  GK: { ss: .4, han: .2, aer: .15, dis: .1, cmp: .15 },
  CB: { tac: .25, mar: .25, hea: .15, str: .15, pac: .1, cmp: .05, pas: .05 },
  FB: { pac: .2, tac: .2, mar: .15, sta: .15, pas: .1, dri: .1, cro: .1 },
  DM: { tac: .25, pas: .2, mar: .15, sta: .15, str: .1, vis: .1, cmp: .05 },
  CM: { pas: .25, vis: .18, tec: .15, sta: .15, tac: .12, cmp: .15 },
  AM: { vis: .22, pas: .18, tec: .2, dri: .18, fin: .12, cmp: .1 },
  W:  { pac: .22, dri: .22, tec: .13, pas: .1, fin: .1, sta: .13, cro: .1 },
  ST: { fin: .3, cmp: .18, pac: .14, hea: .12, dri: .12, str: .14 },
};
const keysOf = pos => pos === "GK" ? GK_KEYS : OUT_KEYS;
const SQUAD_MIX = { GK: 3, CB: 4, FB: 4, DM: 2, CM: 3, AM: 2, W: 3, ST: 3 };  // 24

const FORMS = {
  "4-4-2":   ["GK", "FB", "CB", "CB", "FB", "W", "CM", "CM", "W", "ST", "ST"],
  "4-3-3":   ["GK", "FB", "CB", "CB", "FB", "DM", "CM", "CM", "W", "ST", "W"],
  "4-2-3-1": ["GK", "FB", "CB", "CB", "FB", "DM", "DM", "W", "AM", "W", "ST"],
  "4-1-2-1-2": ["GK", "FB", "CB", "CB", "FB", "DM", "CM", "CM", "AM", "ST", "ST"],
  "4-1-2-1-2 wide": ["GK", "FB", "CB", "CB", "FB", "DM", "W", "W", "AM", "ST", "ST"],  // (1.2.395) the diamond with wingers
  "3-5-2":   ["GK", "CB", "CB", "CB", "FB", "DM", "CM", "CM", "FB", "ST", "ST"],
  "3-4-3":   ["GK", "CB", "CB", "CB", "FB", "CM", "CM", "FB", "W", "ST", "W"],
  "5-3-2":   ["GK", "FB", "CB", "CB", "CB", "FB", "CM", "DM", "CM", "ST", "ST"],
};
const FORM_KEYS = Object.keys(FORMS);

/* ---------- player ratings ---------- */
function rawRole(p, role) {
  if ((role === "GK") !== (p.pos === "GK")) return 15;
  const T = roleType(p, role), W = (T && TYPE_BASE[role + ":" + T.code]) || POS_W[role];
  let r = 0; for (const k in W) r += (p.at[k] ?? 30) * W[k];
  if (T) r = (r + T.t) / 2 - (TYPE_C[role] || 0);
  if (p.rtPen && role === p.pos && typeof absWeek === "function") r -= p.rtPen.v * clamp((p.rtPen.end - absWeek()) / 52, 0, 1);
  return p.pos === role ? r : r * (POS_LINE[p.pos] === POS_LINE[role] ? .96 : .9);
}
/* (1.2.126) A rating is half the position's base weights and half his type's key attributes (each counted equally, on the
   same measure his type is picked by). Nothing outside the two counts, and nothing counts against him. TYPE_C keeps a
   player in his best type where ratings were (measured on a new game). Some types weigh the position differently
   (TYPE_BASE): a deep-lying forward is a link player, so strength and heading count less for him and passing, vision
   and technique more. */
const TYPE_C = { GK: .11, CB: .46, FB: .13, DM: -.09, CM: .23, AM: .29, W: .42, ST: .32 };  // measured on a new game (1.2.126)
const TYPE_BASE = { "ST:DLF": { fin: .3, cmp: .18, pac: .14, dri: .12, str: .05, hea: .04, pas: .057, vis: .057, tec: .056 } };
// His type in a role (the one he's been retrained to in his own position, otherwise the one his attributes suit best) and its score.
function roleType(p, role) {
  const list = ARCHETYPES[role]; if (!list || list.length < 2 || !p.at) return null;
  const W = POS_W[role], at = p.at, own = p.style && role === p.pos ? p.style : null; let best = null, bt = -1e9, mine = null;
  for (const x of list) { const ks = x[1]; let t = 0; for (let i = 0; i < ks.length; i++) { const k = ks[i]; t += (at[k] ?? 0) - (W[k] ? 3 : -11); } t /= ks.length;
    if (t > bt) { bt = t; best = x[3]; } if (own && x[3] === own) mine = { code: own, t }; }
  return mine || { code: best, t: bt };
}
/* What really counts in his rating: each attribute's share for his position and type. The ★ on his card marks those
   worth 15% or more, and always at least the top two. */
function attrShares(pos, code) {
  const L = ARCHETYPES[pos] || [], me = L.find(t => t[3] === code), W = (me && TYPE_BASE[pos + ":" + code]) || POS_W[pos] || {}, o = {};
  for (const k of keysOf(pos)) o[k] = L.length > 1 && me ? (W[k] || 0) / 2 + (me[1].includes(k) ? 1 / (2 * me[1].length) : 0) : (W[k] || 0);
  return o;
}
function keyAttrs(p) { const a = archetypeOf(p), sh = Object.entries(attrShares(p.pos, a ? a[3] : null)).sort((x, y) => y[1] - x[1]);
  return new Set(sh.filter(([, v], i) => i < 2 || v >= .15).map(([k]) => k)); }
// In his own position a player is exactly his rating (the figure on his card), so every screen and the match agree.
const roleRating = (p, role) => p.pos === role && p.ovr != null ? p.ovr : rawRole(p, role);
function setOvr(p) { p.ovr = clamp(rh(rawRole(p, p.pos)), 1, 100); if (p.ovr > (p.peak || 0)) p.peak = p.ovr; }
/* Attributes for a target rating: the position's key attributes sit above the player's other ones, each player has
   his own shape (noise), and the whole set is shifted so the position rating lands on the target. */
function genAttrs(pos, target, lean) {
  const at = {}, W = POS_W[pos];
  for (const k of keysOf(pos)) at[k] = target + (W[k] ? 3 : -11) + normal() * 6 + ((lean && lean[k]) || 0);
  for (let i = 0; i < 5; i++) {
    let r = 0; for (const [k, w] of Object.entries(W)) r += at[k] * w;
    const d = target - r; for (const k of keysOf(pos)) at[k] = clamp(at[k] + d, 1, 100);
  }
  for (const k of keysOf(pos)) at[k] = rh(at[k]);
  return at;
}
/* Growth and decline move every attribute by about the same amount, so a player keeps his shape. Pace and stamina
   go first with age. */
function shiftPlayer(p, pts) {
  if (!pts) return;
  for (const k of keysOf(p.pos)) {
    let d = pts * (1 + normal() * .25);
    if (pts < 0 && (k === "pac" || k === "sta")) d *= 1.6;
    if (pts < 0 && (k === "vis" || k === "cmp" || k === "pas")) d *= .5;
    p.at[k] = clamp(rh(p.at[k] + d), 1, 100);
  }
  setOvr(p);
}

/* ---------- talent ----------
   Potential is the ceiling a player can reach with good coaching and regular football; most never reach it.
   Two sources:
   - the ordinary draw: a bell curve whose centre an academy can move (facilities, staff, budget), with a 10.5 spread.
     Even the best academy in the game centres around 57, so a potential of 85+ is about one graduate in 250 there,
     and far rarer at an ordinary club.
   - exceptional talents: about one youngster in 2,000 (a bit more at elite academies). Their potential is 90-100,
     skewed hard toward the bottom of that range, so across the whole game a 95+ talent appears every eight years or
     so and a potential 100, a generational player, once in a few decades. tools/sim.js measures this.
   The ordinary draw is capped at 94. A gem isn't (1.2.201): his lift above the academy's centre tails off steadily, so
   even the poorest academy can turn up a 20, just very rarely (about one boy in 30,000 there, one in 2,000 at the best). */
const EXC_RATE = .0005;
/* A gem: now and then any academy, however humble, turns up a player far above the rest (more often at a club known for
   developing youth). */
const GEM_RATE = .012;
const gemPot = mean => clamp(rh(mean + 18 + GEM_TAIL * -Math.log(1 - R())), 8, 100);
let GEM_TAIL = 7;
function drawPotential(mean, excMult = 1, gemMult = 1) {
  if (R() < EXC_RATE * excMult) return Math.min(100, rh(90 + 10.5 * Math.pow(R(), 3)));
  if (R() < GEM_RATE * gemMult) return gemPot(mean);
  return clamp(rh(mean + normal() * 10.5), 8, 94);
}

/* ---------- money ----------
   Real-world pounds. A regional-league player earns a few thousand a year; a Premier Division star several million. */
/* Full-time pay for a player of a given standard (a year). Up to Second Division level it rises 12% a point; above that
   pay climbs steeply: an average First Division starter about £75k a week, an average Premier starter about £160k,
   the Premier's best £250-300k, and a generational talent £500k a week. */
const WAGE_TOP = [[68, 222e3], [70.5, 1.3e6], [73.5, 3.9e6], [78, 6e6], [83, 8.3e6], [88, 11.5e6], [91, 14.3e6], [95, 19e6], [100, 26e6]];
// Transfer values follow their own curve (the pay scale from before First Division wages rose), so higher wages in the
// First Division don't make its players worth five times more.
// (1.2.202) The top of the scale flattened: a 25-year-old 15 is worth about £50M, a 17 £67M, a 19 £90M and a 20 £110M
// (it was £68M, £118M, £173M and £225M), so even with a selling club's full mark-up a 20 costs about £200M.
const VALUE_TOP = [[72, 350e3], [78, 2.2e6], [83, 5.2e6], [87, 6.7e6], [91, 8.1e6], [95, 9.9e6], [97.5, 11.3e6], [100, 11.6e6]];
function valueBase(ovr) {
  if (ovr <= 72) return 3000 * Math.pow(1.12, ovr - 30);
  for (let i = 1; i < VALUE_TOP.length; i++) { const [a, x] = VALUE_TOP[i - 1], [b, y] = VALUE_TOP[i]; if (ovr <= b) return x * Math.pow(y / x, (ovr - a) / (b - a)); }
  return 26e6;
}
function wageBase(ovr) {
  if (ovr <= 68) return 3000 * Math.pow(1.12, ovr - 30);
  for (let i = 1; i < WAGE_TOP.length; i++) { const [a, x] = WAGE_TOP[i - 1], [b, y] = WAGE_TOP[i]; if (ovr <= b) return x * Math.pow(y / x, (ovr - a) / (b - a)); }
  return 26e6;
}
/* Below about the fifth tier players are part-time: they have day jobs, and clubs pay them a fraction of a full-time
   wage (about a third at a Regional League level, rising to the full rate by the National Division). */
const partTimeF = ovr => clamp(.15 + (ovr - 40) * .05, .15, 1);
// (The pay scale before 0.49.1, kept only to move existing contracts across.)
function wageForV1(ovr) { const o = oldEq(ovr); return Math.max(1000, Math.round(wageBase(o) * partTimeF(o) / 100) * 100); }
/* Pay by rating, on the 200-point scale (shown rating x 10), per week: part-time money in the lower leagues, an even
   climb from 50 (a National Division average starter, about £1,000) to 100 (a First Division average starter, about
   £40,000) and 130 (a Premier average starter, about £75,000), then the Premier's best (170-180) on £250-300,000 and
   £500,000 for a 200. */
const PAY200 = [[0, 19], [10, 19], [20, 133], [30, 254], [40, 437], [50, 1015], [60, 2110], [70, 4390], [80, 9130], [90, 19000], [100, 40000], [110, 49300], [120, 60800], [130, 75000], [140, 101000], [150, 137000], [160, 185000], [170, 250000], [180, 300000], [190, 380000], [200, 500000]];
// (The pay scale from 0.49.1-0.49.4, kept to move contracts across.)
const PAY200_V2 = [[0, 19], [10, 19], [20, 133], [30, 254], [40, 437], [50, 1015], [60, 2395], [70, 5650], [80, 13330], [90, 31450], [100, 74200], [120, 131377], [140, 181854], [170, 255733], [190, 365385], [200, 500000]];
const rating200 = ovr => to20(ovr) * 10;
/* The same player costs more in a bigger division. The table is the rate at his natural level (the division whose
   average starter he matches: Premier 130, First 100, Second 70, Third 60, National 50, North/South 40, Regional 20);
   each division above that adds about a quarter, each one below takes about a fifth off. On top of that, each club's
   owner and finances set how far above or below the rate it pays. */
const DIV_AVG200 = [0, 130, 100, 70, 60, 50, 40, 20];
function payTier(ovr) { const r = rating200(ovr); if (r >= 130) return 1; if (r <= 20) return 7;
  for (let t = 1; t < 7; t++) if (r >= DIV_AVG200[t + 1]) return t + (DIV_AVG200[t] - r) / (DIV_AVG200[t] - DIV_AVG200[t + 1]); return 7; }
const divPremium = (ovr, tier) => clamp(Math.pow(1.25, payTier(ovr) - tier), .6, 1.8);
const wageAt = (ovr, tier) => Math.round(wageFor(ovr) * divPremium(ovr, tier) / 100) * 100;
function payOn(T, ovr) {
  const r = clamp(rating200(ovr), 0, 200); let wk = 500000;
  for (let i = 1; i < T.length; i++) { const [a, x] = T[i - 1], [b, y] = T[i]; if (r <= b) { wk = x * Math.pow(y / x, (r - a) / (b - a)); break; } }
  return Math.max(1000, Math.round(wk * 52 / 100) * 100);
}
const wageFor = ovr => payOn(PAY200, ovr);
/* Will he sign a new deal? Settled once a season for a player at an AI club in the last year of his contract (the same
   answer all season). Better than his club's regulars, in his prime, or unsettled, and he's likelier to run his deal
   down and leave; a squad player his club doesn't need may not be offered one; older players value the security. His
   club knows, and sells him for less rather than lose him for nothing. */
// In the last months of a contract (from the January window's close) it's counted in months, not years.
const contractLeft = p => p.club >= 0 && p.yrs <= 1 && !p.acad && G.phase === "season" && G.week > JAN[JAN.length - 1] ? `${Math.max(1, Math.round((SEASON_WEEKS - G.week) / 4.3))} months` : p.yrs ? `${p.yrs} yr${p.yrs === 1 ? "" : "s"}` : "—";
function renewsAI(p) {
  if (p.toMe && p.toMe.pre) return false;  // he's signed a pre-contract with you
  if (p.club < 0 || p.yrs > 1 || p.acad) return true; const c = CL(p.club); if (!c || isMine(c) || c.gone && !c.abroad) return true;
  if (p.renew && p.renew.y === G.year) return p.renew.ok;
  const top = c.squad.map(id => G.players[id]).filter(q => q && !q.acad).map(q => q.ovr).sort((a, b) => b - a), ref = avg(top.slice(0, 11)) || p.ovr, rank = top.indexOf(p.ovr);
  let ch = .75;
  if (p.ovr > ref + 2) ch -= Math.min(.45, (p.ovr - ref - 2) * .06);  // too good for them: wants a bigger move
  if (p.age >= 23 && p.age <= 29 && p.ovr >= ref) ch -= .1;
  if (p.age >= 28 && p.age <= 31) ch -= .15;  // the late-20s free transfer: one last big contract elsewhere
  if (p.age >= 31) ch += .12;
  if (p.unsettled > 0 || p.req) ch -= .3;
  if (rank > 18) ch -= .25;  // not needed: may not be offered a deal
  // How he rates the club, on his own priorities (playing time, the system, standing, how it's doing, home), and a
  // little more for form itself: a club that's winning keeps its players; a struggling one loses them.
  ch += clamp((aiAppeal(p, c) - .05) * 1.5, -.25, .2) + clubSit(c).m * .12;  // (a typical player rates his club about +.05)
  // A world-class player at a club of his standard: it does whatever it takes to keep him (a free transfer is a
  // once-a-year story). At a club far below him he wants out, and the club sells him or he runs his deal down.
  if (r20(p.ovr) >= 17 && p.ovr <= ref + 6) ch = Math.max(ch, p.age < 31 ? .97 : .9);
  const h = ((p.id * 2654435761 + G.year * 40503) >>> 0) % 1000 / 1000;  // the same answer all season
  let ok = h < clamp(ch, .1, .95);
  /* The new deal is at his division's standard (the going rate for his rating there, capped at its top wage). A real pay
     cut may be too much for him: the bigger it is, the likelier he says no (a money-motivated player most of all, a loyal
     one least); then he either asks to leave (listed and sold) or runs his contract down. */
  const offer = aiWage(p, c), cut = p.wage > 0 ? 1 - offer / p.wage : 0;
  if (ok && cut > .1) { const pr = prefsOf(p, P_FACTORS), L = loyaltyOf(p), no = clamp(cut * 1.6 + (pr.top.includes("money") ? .25 : 0) - (L - .5) * .5, 0, .95);
    if (((p.id * 40503 + G.year * 2654435761) >>> 0) % 1000 / 1000 < no) { ok = false;
      if ((pr.top.includes("money") ? .7 : .5) - (p.age >= 31 ? .25 : 0) > R()) { p.list = true; p.req = G.year; } } }
  if (ok) p.renewW = offer;
  // A young player who'd otherwise run his deal down often signs if his club puts in a release clause: a bigger club can
  // take him for a set fee (about one and a half times what he's worth), and his club gets a fee rather than nothing.
  if (!ok && p.age <= 24 && p.ovr >= ref - 1 && h < clamp(ch, .1, .95) + .45) { ok = true; giveClause(p, c); }
  p.renew = { y: G.year, ok }; return ok;
}
/* The going rate for players around the First Division (rated about 8 to 12) sits a little above what the curve alone
   gives: up to half as much again for a 9-10, easing off either side (nothing extra at 7 and below or 12 and up).
   (1.2.45: was up to four and a half times, which made a Second or Third Division club's better players worth millions
   and their sales income several times what real clubs there take; and rated an 11 above a 12.) */
function bandBump(t) {
  if (t <= 7.2) return 1; if (t <= 8.8) return 1 + .5 * (t - 7.2) / 1.6; if (t <= 10.3) return 1.5;
  if (t <= 12) return 1.5 - .5 * (t - 10.3) / 1.7; return 1;
}
/* A release clause, as a multiple of his value: the most he'll accept depends on him. An ambitious player (one who
   cares about the club's standing or the project) wants a low one, about his value; others will take up to about 1.3. */
const fullValue = p => { const y = p.yrs; p.yrs = 3; const v = valueOf(p); p.yrs = y; return v; };
const clauseCeil = p => { const pr = prefsOf(p, P_FACTORS).pri; return clamp(1.4 - ((pr.prest || 0) + (pr.proj || 0)) * 1.2, 1, 1.3); };
function giveClause(p, c, m = clauseCeil(p)) { p.clause = { fee: Math.round(fullValue(p) * m / 1e5) * 1e5, rep: (c.rep || 0) + 5, y: G.year }; }
// How much a clause at this multiple helps him sign: the full lift at or under his ceiling, fading to nothing a little
// above it; well above it he takes offence (clauseInsult) and won't sign it.
const clauseInsult = (p, m) => !!m && m > clauseCeil(p) + .15;
const clauseLift = (p, m) => !m ? 0 : clauseInsult(p, m) ? -.15 : .12 * (1 + ((prefsOf(p, P_FACTORS).pri.prest || 0) + (prefsOf(p, P_FACTORS).pri.proj || 0)) * 2) * clamp(1 - Math.max(0, m - clauseCeil(p)) / .15, 0, 1);
// His rating in the type his attributes suit best.
const bestOvr = p => clamp(rh(rawRole({ ...p, style: null }, p.pos)), 1, 100);
// (1.2.104) A buyer pays for what he could be: his best-fit rating, while his type can still be changed (no retrain used).
const typeFixable = p => !!p.style && !p.restyled && !p.retrained && !p.rt;
function valueOf(p) {
  if (typeFixable(p) && !p._vb) { const b = bestOvr(p); if (b > p.ovr) { const e = Math.round(p.ovr + (b - p.ovr) * .7); p._vb = true; try { return valueOf({ ...p, ovr: e, pot: Math.max(p.pot, e) }); } finally { delete p._vb; } } }  // about seven in ten such retrains work
  const o = oldEq(p.ovr); let v = valueBase(o) * 3 * Math.pow(1.025, o - 50) * clamp((o - 35) / 25, .2, 1) * bandBump(to20(p.ovr));
  if (p.age < 24) v *= 1 + Math.max(0, p.pot - p.ovr) * .04;
  if (p.age > 28) v *= Math.max(.12, 1 - (p.age - 28) * .13);
  /* (1.2.524) a strong season (or last season) adds to his price: up to 30% for an exceptional one */
  if (p.s && typeof seasonForm === "function") v *= 1 + Math.min(2, Math.max(0, seasonForm(p))) * .15;
  // Contract length: a player whose deal is running down is worth less, as his club can lose him for nothing. Two years
  // left knocks off a tenth; in his final year he's worth about two-thirds in the summer, falling to about a third by
  // the end of the season. (Free agents and academy players don't have fees.)
  if (p.club >= 0 && !p.acad) { if (p.yrs === 2) v *= .9; else if (p.yrs <= 1) v *= .65 - .3 * (G.phase === "season" ? clamp(G.week / SEASON_WEEKS, 0, 1) : G.phase === "playoffs" ? 1 : 0); }
  return Math.max(0, Math.round(v / 1000) * 1000);
}

/* ---------- players ---------- */
function nameFor(nat) { return notReal(() => { if (!nat || nat === "ENG" || !NAMES[nat]) return engName(); const N = NAMES[nat]; return pick(N[0]) + " " + pick(N[1]); }); }  // (1.2.450) English names by heritage
// (1.2.157) A new player at a club doesn't share a surname with anyone already there (a few tries, then anything goes).
function freshName(nat, club) { const c = club >= 0 && G.clubs ? G.clubs[club] : null; let n = nameFor(nat); if (!c) return n;
  const taken = new Set(c.squad.map(id => G.players[id] && G.players[id].name.split(" ").slice(1).join(" ")));
  for (let i = 0; i < 8 && taken.has(n.split(" ").slice(1).join(" ")); i++) n = nameFor(nat); return n; }
function makePlayer(o) {
  const p = { id: G.nextPid++, name: freshName(o.nat || "ENG", o.club ?? -1), nat: o.nat || "ENG", pos: o.pos, age: o.age, club: o.club ?? -1,
    at: genAttrs(o.pos, o.ovr, o.lean), ovr: 0, pot: 0, peak: 0, gs: clamp(Math.round(50 + normal() * 15), 10, 95),  // gs: professionalism, how well he uses his chances to develop
    wage: 0, yrs: ri(1, 3), inj: 0, acad: !!o.acad, s: { app: 0, g: 0, a: 0 }, tot: [0, 0], hist: [], pn: normal(), list: false, keep: false };
  // (1.2.104) A player's type is random, not necessarily what his attributes suit best: getting it right is the coach's job.
  if (ARCHETYPES[o.pos] && ARCHETYPES[o.pos].length > 1) p.style = pick(ARCHETYPES[o.pos])[3];
  setOvr(p);
  p.pot = Math.max(p.ovr, o.pot ?? p.ovr);
  p.wage = o.wage ?? wageFor(p.ovr);
  G.players[p.id] = p;
  return p;
}
/* Potential for a senior player made at world creation or as an import: a little room to grow while young.
   Never exceptional: those come only through youth intakes. */
function seniorPot(ovr, age) { return age >= 27 ? ovr : clamp(ovr + rh(Math.abs(normal()) * (27 - age) * 1.3), ovr, Math.max(ovr, 94)); }

/* ---------- staff knowledge of a player ----------
   Ratings of your own players are exact. Potential is never known: your staff estimate it, as a range whose width
   comes from their judgement (youth manager for academy players, manager for the rest of your squad, recruitment head
   for everyone else). Each player's error is fixed (p.pn), so the estimate doesn't jump around week to week. */
function potEstimate(p) {
  let judge = 35;
  if (p.club === G.club) judge = p.acad ? staffAttr("youth", "judge", 35) : staffAttr("manager", "dev", 35);
  else judge = staffAttr("recruit", "judge", 25) + scoutBoost();
  // Worked on the shown 1-20 scale, centred on the truth: the better the judge, the closer and tighter the range.
  const sd = clamp((100 - judge) / 22, .4, 4), now = to20(p.ovr), est = clamp(to20(p.pot) + p.pn * sd * .6, now, 20), w = Math.max(.5, sd * 1.1);
  return [snap20(from20(Math.max(now, est - w))), snap20(from20(Math.min(20, est + w)))];
}
/* ---------- scouting knowledge ----------
   What you know about a player who isn't yours depends on your scouting, 1-20: your head of recruitment's judging,
   lifted by the scouting budget and his contacts (players in your own division are seen every week: a little more).
   - Attributes: at 20 you get a range for every one; the lower it goes, the fewer are scouted (the ones that matter most
     for his position first) and the wider and less reliable the ranges: a poor scout's report can simply be wrong.
   - His type (archetype): not known below 5; below 10 the report sometimes has it wrong. */
const knownPlayer = p => p.club === G.club || !!(p.loan && p.loan.from === G.club);
const scoutLvl = p => { const b = staffAttr("recruit", "judge", 25) + scoutBoost(); return clamp(b / 5 + (p && p.club >= 0 && G.club != null && !CL(p.club).abroad && CL(p.club).lg === (my() || {}).lg ? 4 : 0), 1, 20); };
const hsh = (a, b) => (((a * 2654435761) ^ (b * 40503)) >>> 0) % 10000 / 10000;  // a stable 0-1 draw (the same report each time)
function attrRead(p, k) {
  const s = scoutLvl(p), keys = keysOf(p.pos).slice().sort((a, b) => (POS_W[p.pos][b] || 0) - (POS_W[p.pos][a] || 0)), n = Math.ceil(keys.length * clamp((s - 2) / 18, 0, 1));
  if (keys.indexOf(k) < 0 || keys.indexOf(k) >= n) return null;
  const t = to20(p.at[k]), seed = [...k].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7), bias = (hsh(p.id, seed) * 2 - 1) * (20 - s) * .22, w = .6 + (20 - s) * .2;
  return [clamp(Math.round(t + bias - w), 1, 20), clamp(Math.round(t + bias + w), 1, 20)];
}
function archRead(p) {
  const a = archetypeOf(p); if (!a || knownPlayer(p)) return a;
  const s = scoutLvl(p); if (s < 5) return null;
  if (s < 10 && hsh(p.id, 7) < (10 - s) / 10 * .5) { const alt = (ARCHETYPES[p.pos] || []).filter(x => x[0] !== a[0]); if (alt.length) return alt[Math.floor(hsh(p.id, 9) * alt.length)]; }
  return a;
}
function ovrEstimate(p) {
  if (knownPlayer(p)) return [snap20(p.ovr), snap20(p.ovr)];
  const own = p.club >= 0 && G.club != null && !CL(p.club).abroad && CL(p.club).lg === (my() || {}).lg;  // seen every week
  const sd = clamp((100 - staffAttr("recruit", "judge", 25) - scoutBoost() - (own ? 20 : 0)) / 18, .5, 5), w = Math.max(1, sd);
  const est = p.ovr + p.pn * sd * .5;
  return [snap20(est - w), snap20(est + w)];
}

/* ---------- development ----------
   Yearly growth is a share of the gap to potential, larger when young, scaled by conditions: playing time, training
   facilities, the coach's development rating and the player's own professionalism. Young players who don't play lose
   some potential. Called 16 times a season (dt = 1/16 of a year). */
// (1.2.646) fastest from 18 to 22; the same growth over a career as before, just later (it was fastest at 15 to 17)
const GROW_AGE = { 15: .15, 16: .19, 17: .24, 18: .29, 19: .31, 20: .31, 21: .30, 22: .28, 23: .19, 24: .12, 25: .07, 26: .04, 27: .02 };
function envOf(c) {
  if (!c) return { train: 0, dev: 35, acad: 0, ydev: 30 };
  if (isMine(c)) return { train: c.fac.train.lvl, dev: staffAttr("manager", "dev", 30), acad: c.fac.acad.lvl, ydev: staffAttr("youth", "dev", 25) };
  // Player development reads a coach's skill against what's usual at his level, so better clubs don't simply develop
  // everyone faster (their better coaching already shows in their standard).
  const rel = c.coach.dev - aiStaffLvl(c.rep || 40) + 40; return { train: c.train, dev: rel, acad: c.acadLvl, ydev: rel };
}
/* Growth profiles: everyone develops differently, and you don't see it (except a wonderkid, who is obvious).
   - Wonderkid (generational, a Lamine Yamal): one of the best in the world as a teenager, with a 19-20 ceiling.
   - Fast developer (about 1 in 5): grows quickly to 20, then mostly plateaus.
   - Normal (most).
   - Late bloomer (about 1 in 5): slow to 20, then grows strongly and keeps growing to 29.
   On average the three end up in the same place; only when they get there differs.
   - Flop (about 1 in 15 of those with a ceiling of 12+): hardly develops at all, but his ceiling stays high, so he keeps
     looking like a top prospect. Only a rare breakout rescues him. */
// A wonderkid is a generational talent: one of the best players in the world while still a teenager (a ceiling of
// 18.5+ on the shown scale, and 14+ already). Maybe one a year or two across the whole game.
const wonderOK = p => to20(p.pot) >= 18.5 && to20(p.ovr) >= 14 - Math.max(0, 19 - p.age) * .5;
function growthType(p) {
  if (p.gt === "wonder" && !p.wk2) { p.wk2 = true; if (!wonderOK(p)) p.gt = "fast"; }  // the earlier, looser wonderkids are just fast developers
  if (p.gt) return p.gt;
  if (p.age <= 19 && wonderOK(p)) return (p.gt = "wonder", p.wk2 = true, "wonder");
  // A flop: about one in fifteen youngsters with a high ceiling (12+) just won't develop, though he keeps looking the part.
  if (p.age <= 20 && to20(p.pot) >= 12 && R() < 1 / 15) return (p.gt = "flop");
  const r = R(); return (p.gt = r < .2 ? "fast" : r < .8 ? "normal" : "late");
}
// Balanced so fast developers, normal players and late bloomers end up in the same place on average (the sum of each
// one's growth rates over a career is the same); only the timing differs. A wonderkid outgrows them all.
const GT_MULT = (t, age) => t === "flop" ? .12 : t === "wonder" ? 1.45 : t === "fast" ? (age <= 20 ? 1.3 : .42) : t === "late" ? (age <= 20 ? .55 : 1.75) : 1;
// Calibrated so about 40% reach their ceiling on average (more with regular football and good coaching, fewer without),
// the same at every level of potential and for every growth profile.
let GROW_K = .97, GROW_M = .1, GROW_B = .32;  // tuned for the coaching most players get (AI clubs)
const isWonderkid = p => p.age <= 21 && growthType(p) === "wonder" && to20(p.pot) >= 17;  // a slump that drops his ceiling ends it
/* The level of challenge: young players grow best when tested. One much better than the division he plays in grows
   more slowly: about 9% slower for every shown point beyond two above its average starter, never below 60%. At or
   around his level there's no penalty. (Academy football doesn't count: that's youth level.) Nor does the top level:
   the Premier Division, or a league abroad as strong, is as tested as a player can be. Nor your club (1.2.51): playing
   for you at the level you're at never holds a player back. */
const divLevel20 = c => !c ? 0 : c.abroad ? to20(c.lvl + ((G.fOffC || {})[c.country] ?? G.fOff ?? 1.5)) : to20(TIER_XI[c.tier]);
function challengeF(p, c = p.club >= 0 ? CL(p.club) : null) {
  if (!c || p.acad || isMine(c) || (!c.abroad && c.tier === 1) || (c.abroad && divLevel20(c) >= to20(TIER_XI[1]) - .5)) return 1; const gap = to20(p.ovr) - divLevel20(c) - 2;
  return gap > 0 ? Math.max(.6, 1 - gap * .09) : 1;
}
/* (1.2.200) Reach: a hidden chance (0, 25, 50, 75 or 100%) that a boy ever gets to his potential, given to each one
   18 or younger (older players are already who they are). It's rolled at 17: if it fails he tops out somewhere between
   half and nine tenths of the way from where he began to his ceiling, though his ceiling still looks the same to
   everyone. Tested over 15-year sims: each division's average starter holds without any offset (clubs sort players by
   level), so there are just fewer stars and more who fall short. */
const REACH = [0, .25, .5, .75, 1];
function reachCap(p) {
  if (p.rc == null) p.rc = p.age <= 18 ? pick(REACH) : 1;
  if (p.tcF == null && p.age >= 17) p.tcF = p.rc >= 1 || R() < p.rc ? 1 : rf(.5, .9);
  return p.tcF ?? 1;
}
/* (1.2.273) A lift to a player's potential (a breakout, a mentor, a summer's hard work) counts for less near the top:
   full size below 15, 40% from 15, 20% from 17, and it can't take him past 18 on its own. His potential still follows
   his rating if he actually plays better than that. Without this, young players' ceilings kept rising past the world's
   intake limits and top players multiplied. */
function potBump(p, target) {
  const was = p.pot; if (target <= was) return Math.round(target); const s = to20(was);
  let gain = target - was; gain *= s >= 17 ? .2 : s >= 15 ? .4 : 1;
  let out = was + gain; if (s < 18) out = Math.min(out, Math.max(was, from20(18) - .5));
  return Math.min(100, Math.round(Math.max(out, was)));
}
function develop(p, dt, teamGames) {
  const c = p.club >= 0 ? CL(p.club) : null, e = envOf(c), gt = growthType(p), tf = reachCap(p);
  if ((p.age <= 27 || (gt === "late" && p.age <= 29)) && p.pot > p.ovr) {
    let play;
    if (p.acad) play = .55 + e.acad * .03;  // academy football: better at a better academy
    else play = teamGames > 3 ? clamp(p.s.app / teamGames, 0, 1) : .5;
    const cond = (.35 + .65 * play) * (.62 + e.train * .045 + (p.acad ? e.ydev : e.dev) * .004) * (.7 + p.gs / 167) * challengeF(p, c);
    // Growth is progress along his own journey, from where he started (p.dvb, shown 1-20 scale) to his ceiling, so a
    // youngster heading from 4 to 8 and one heading from 6 to 17 have the same chance of getting there. It aims a little
    // past the ceiling so a player who plays and is well coached can actually reach it; he never grows past it this way.
    const rate = (GROW_AGE[p.age] || (gt === "late" ? (p.age === 28 ? .02 : .01) : 0)) * GT_MULT(gt, p.age) * cond * dt * GROW_K;
    const s0 = to20(p.ovr + (p.frac || 0)), cap = to20(p.pot), base = Math.min(p.dvb ??= s0, s0), span = Math.max(.5, cap - base);
    // A longer journey is travelled a little faster, so getting the last half-point is as likely for a 6-to-17 prospect
    // as for a 4-to-8 one.
    const f = (s0 - base) / span, rr = rate * Math.pow(span / 6, GROW_B), s1 = Math.min(cap, base + tf * span, base + Math.min(1, f + Math.max(0, 1 + GROW_M - f) * rr) * span);
    const gain = Math.max(0, from20(s1) - (p.ovr + (p.frac || 0)));
    p.frac = (p.frac || 0) + gain;
    const whole = Math.trunc(p.frac);
    if (whole) { const before = p.ovr; shiftPlayer(p, whole); p.frac -= (p.ovr - before) || whole; }
    // Unused talent fades: a 19-23-year-old outside the side loses some ceiling.
    if (!p.acad && gt !== "flop" && p.age >= 19 && p.age <= 23 && teamGames > 8 && play < .2) { p.pfade = (p.pfade || 0) + 2 * dt * (1 - play * 5); if (p.pfade >= 1) { p.pfade--; p.pot = Math.max(p.ovr, p.pot - 1); } }
  }
  if (p.age >= 30) {
    const loss = (p.age - 29) * .55 * dt * (1.25 - p.gs / 200) * (1 + normal() * .3);
    p.dfrac = (p.dfrac || 0) + loss;
    if (p.dfrac >= 1) { const w = Math.floor(p.dfrac); p.dfrac -= w; shiftPlayer(p, -w); p.pot = Math.min(p.pot, p.ovr); }
  }
}

/* ---------- AI clubs ---------- */
const COACH_FIRST = ["Steve", "Gary", "Paul", "Mark", "Neil", "Darren", "Ian", "Graham", "Tony", "Kevin", "Lee", "Martin", "Simon", "Rob", "Chris"];
/* An AI club's manager: both his tactics and his player development come from the club's standing (like the staff
   you can hire), with a spread around it, so the best managers are at the biggest clubs. */
const aiStaffLvl = rep => rep * .75 + 18;
function aiCoach(rep) { return { age: ri(34, 60), name: notReal(() => pick(COACH_FIRST) + " " + pick(NAMES.ENG[1])), style: pick(Object.keys(STYLES)), form: pick(FORM_KEYS), tac: clamp(Math.round(aiStaffLvl(rep) + normal() * 9), 5, 97), dev: clamp(Math.round(aiStaffLvl(rep) + normal() * 9), 5, 97) }; }
function townName() {
  const K = COUNTRY.ENG;
  for (let g = 0; g < 500; g++) { let t = pick(K.pre) + pick(K.suf); t = t[0].toUpperCase() + t.slice(1); if (!TOWN_BLOCK.has(t) && !G.towns[t]) { G.towns[t] = 1; return t; } }
  return pick(K.pre) + pick(K.suf) + " " + ri(2, 9);
}
function shortFor(t) {
  const shorts = new Set(G.clubs.filter(c => !c.gone).map(c => c.short));
  const base = stripAcc(t).replace(/[^A-Za-z]/g, "").toUpperCase(); let s = base.slice(0, 3), k = 3;
  while (shorts.has(s) && k < base.length) { s = base.slice(0, 2) + base[k]; k++; }
  return s;
}
// Reputation 1-100, mostly from tier: a Premier Division giant is 90+, a regional club 5-15.
const TIER_REP = [0, 78, 58, 45, 36, 28, 20, 11];
/* (1.2.634) A club that joins the pyramid from below gets a past of its own, at random: most come up from their county
   league (seasons in its divisions, perhaps a league title or a county cup), some are old Regional League clubs coming
   back, and some are re-formed clubs whose original side once played higher before going bust. Seasons in the pyramid's
   own divisions are only made up from before this game began, so they never clash with real tables. County seasons
   are kept apart (c.tlx: [year, division, position]). joinY: the last season before joining. */
function clubBackstory(c, joinY = G.year) {
  if (!c || c.back || c.abroad) return; const reg = c.region || "County", lgN = `${reg} League`, cup = `${reg} Senior Cup`, half = c.half === "S" ? "S" : "N";
  const T = (c.trophies ||= []), Y0 = Math.min(G.y0 ?? joinY, joinY), roll = R(), kind = roll < .6 ? "county" : roll < .85 ? "back" : "reformed";
  const DIV = ["Premier Division", "Division One", "Division Two"], tlx = [], add = (y, k, pos) => { if (y < Y0 && LEAGUES[k]) { const L = (c.tl ||= []); if (!L.some(r => r[0] === y)) { L.push([y, k, pos]); L.sort((a, b) => a[0] - b[0]); } } };
  let founded = joinY - ri(25, 135), line = "";
  // the county seasons, oldest first, ending in promotion from its top division
  let nC = ri(4, 11), from = joinY - nC + 1;
  if (kind === "reformed") { // the original club: a spell in the National North/South (sometimes the National Division), then bust
    const end = Math.min(Y0, from) - ri(3, 25), span = ri(5, 14), peak = R() < .35 ? 5 : 6; let tier = 6;
    for (let y = end - span + 1; y <= end; y++) { const k = tier === 5 ? "L5" : `L6${half}`, sz = LEAGUES[k].size, pos = y === end ? ri(sz - 1, sz) : ri(3, sz - 3); add(y, k, pos);
      if (peak === 5 && tier === 6 && y < end - 2 && R() < .35) tier = 5; else if (tier === 5 && R() < .3) tier = 6; }
    founded = Math.min(founded, end - span - ri(10, 60)); const bust = end + 1, reY = bust + ri(0, 2); c.reformed = reY;
    nC = Math.max(3, joinY - reY + 1); from = joinY - nC + 1;
    const hi = (c.tl || []).some(r => r[1] === "L5");
    line = `Founded in ${founded}, the original club played in the ${hi ? LEAGUES.L5.name : LEAGUES[`L6${half}`].name} as recently as ${seasonLabel(end)}, then went bust. Re-formed in ${reY}, they climbed back through the ${lgN}.`;
  } else if (kind === "back") { // an old Regional League club, back after a spell in the county game
    const end = Math.min(Y0, from) - ri(1, 20), span = ri(2, 9), k = `L7${half}`, sz = LEAGUES[k].size;
    for (let y = end - span + 1; y <= end; y++) add(y, k, y === end ? ri(sz - 1, sz) : ri(4, sz - 2));
    founded = Math.min(founded, end - span - ri(5, 50));
    line = `Founded in ${founded}. They spent ${span} season${span > 1 ? "s" : ""} in the ${LEAGUES[k].name} up to ${seasonLabel(end)} before dropping into the ${lgN}; now they're back.`;
  }
  // worked out backwards from the promotion season (top division, 1st or 2nd), so every move up or down is earned
  const ds = [0]; for (let y = joinY - 1; y >= from; y--) { const n = ds[0], r = R(); ds.unshift(r < (kind === "reformed" ? .45 : .25) && n < 2 ? n + 1 : r > .9 && n > 0 ? n - 1 : n); }
  ds.forEach((d, i) => { const y = from + i, nx = ds[i + 1], pos = nx == null ? ri(1, 2) : nx < d ? ri(1, 2) : nx > d ? ri(15, 16) : ri(3, 14);
    tlx.push([y, `${lgN} ${DIV[d]}`, pos]); if (pos === 1) T.push([y, d === 0 ? lgN : `${lgN} ${DIV[d]}`]);
    if (R() < .1) T.push([y, cup]); });
  // older honours, from before the seasons kept here
  for (let i = ri(0, 3); i > 0; i--) { const y = ri(founded + 3, Math.min(from, Y0) - 1); if (y > founded && !T.some(t => t[0] === y)) T.push([y, R() < .6 ? cup : lgN]); }
  T.sort((a, b) => a[0] - b[0]); c.tlx = tlx; c.founded = founded;
  const titles = T.filter(t => t[1] === lgN).length, cups = T.filter(t => t[1] === cup).length;
  const times = n => n === 1 ? "once" : n === 2 ? "twice" : `${n} times`;
  if (kind === "county") line = `Founded in ${founded}, they spent their first ${joinY - founded + 1} years in the ${lgN}.${titles || cups ? ` ${[titles ? `League champions ${times(titles)}` : "", cups ? `${cup} winners ${times(cups)}` : ""].filter(Boolean).join("; ")}.` : ""}`;
  const fin = tlx[tlx.length - 1];
  c.back = { kind, t: `${line} ${fin[2] === 1 ? "Champions" : "Runners-up"} of the ${lgN} in ${seasonLabel(joinY)}, they were promoted into the ${(k => LEAGUES[k] ? LEAGUES[k].name : "Regional League")(((c.tl || []).find(r => r[0] > joinY) || [])[1] || c.lg)}.` };
}
function newClub(lg, rank) {
  const L = LEAGUES[lg], half = L.half || pick(["N", "S"]), regions = COUNTRY.ENG.regions.filter(r => r[3] === half);
  const t = townName(), n = L.size, spread = (n / 2 - rank) / (n / 2);  // +1 top of the division, -1 bottom
  const rep = clamp(Math.round(TIER_REP[L.tier] + spread * (L.tier === 1 ? 14 : 5) + normal() * 2), 3, 99);
  const c = { id: G.clubs.length, name: pick(COUNTRY.ENG.fmt).replace("{t}", t), town: t, short: shortFor(t), half, region: pick(regions)[0],
    lg, tier: L.tier, rep, color: CLUB_COLORS[G.clubs.length % CLUB_COLORS.length], coach: aiCoach(rep), squad: [],
    lvl: TIER_LVL[L.tier] + spread * (L.tier === 1 ? 6 : 3.5),  // the standard the club recruits to
    train: clamp(Math.round(9 - L.tier * 1.2 + spread * 1.5 + normal()), 0, 10), acadLvl: clamp(Math.round(8.5 - L.tier * 1.1 + normal() * 1.5), 0, 10),
    cap: Math.round(STADIUM_T[L.tier] * (1 + spread * .4) * rf(.8, 1.2) / 100) * 100,
    fans: Math.round(FAN_T[L.tier] * (1 + spread * .45) * rf(.8, 1.2)), gone: false, founded: G.year - ri(30, 140), trophies: [] };
  c.draw = seedDraw(); c.fans = Math.round(c.fans * c.draw); if (c.draw > 1.5) c.cap = Math.min(80000, Math.round(c.cap * Math.min(c.draw, 2) / 100) * 100);
  c.own = newOwner(c);
  G.clubs.push(c);
  return c;
}
const STADIUM_T = [0, 42000, 22000, 11000, 7000, 4500, 3000, 1200];
const FAN_T = [0, 38000, 18000, 8500, 5200, 2600, 1300, 450];
/* How far a player sits from his club's standard: a wide spread, so divisions overlap and every rating is filled,
   with the odd standout well above his team-mates and the odd one well below. */
const spreadN = () => normal() * 4.2 + (R() < .05 ? rf(5, 10) : 0) - (R() < .05 ? rf(4, 8) : 0);
function genSquad(c) {
  for (const [pos, n] of Object.entries(SQUAD_MIX)) for (let i = 0; i < n; i++) {
    const age = i === n - 1 && R() < .4 ? ri(17, 21) : ri(19, 34);
    let ovr = Math.round(c.lvl + 2 - i * 3 + spreadN() - (age < 21 ? 5 : 0));
    ovr = clamp(ovr, 5, 93);
    const nat = R() < (c.tier <= 2 ? .55 : c.tier <= 4 ? .8 : .95) ? "ENG" : pickNat("ENG");
    const p = makePlayer({ pos, ovr, age, nat, club: c.id, pot: seniorPot(ovr, age) });
    p.yrs = ri(1, 4);
    c.squad.push(p.id);
  }
}

/* ---------- the world ---------- */
/* (1.2.138) Academy only: the founding squad is local lads aged 16-18, the club's first academy products (the trialists
   who'd otherwise make it up go back to the free agents). */
/* (1.2.423) A squad built for a style: not every player is a perfect fit, but the squad as a whole rates "great" for it.
   Most players get a type that suits the style (the rest any type it doesn't clash with), and attributes lean just far
   enough towards what it needs, keeping each player's rating. */
function moldSquad(c, st) {
  const ps = c.squad.map(P).filter(Boolean), base = new Map(ps.map(p => [p.id, p.ovr]));
  for (const p of ps) { const A = ARCHETYPES[p.pos] || [], fit = A.filter(a => (CHEM_STYLE[a[3]] || {})[st] === 1), ok = A.filter(a => (CHEM_STYLE[a[3]] || {})[st] !== -1);
    const a = A.length ? pick(fit.length && R() < .6 ? fit : ok.length ? ok : A) : null; if (a) p.style = a[3]; }
  for (let L = 2; L <= 14; L++) {
    for (const p of ps) { if (p.pos === "GK") continue; const lean = {}; for (const k of STYLES[st].keys) lean[k] = L * rf(.4, 1.4);
      p.at = genAttrs(p.pos, base.get(p.id), lean); setOvr(p); p.pot = Math.max(p.pot, p.ovr); }
    if (styleFit(ps.map(p => ({ p })), st) >= .4 && styleFit(pickXI(c), st) >= .4) break; }  // (1.2.435) the likely XI too
}
function acadFounders(c) {
  for (const id of c.squad.slice()) { const p = P(id); if (p) { p.hist = (p.hist || []).filter(h => h[1] !== c.short); toFreeAgent(p); } }
  c.squad = [];
  const mean = youthBase(c, c.fac.acad.lvl) - 2;
  for (const [pos, n] of Object.entries({ GK: 2, CB: 3, FB: 3, DM: 1, CM: 3, AM: 1, W: 2, ST: 3 })) for (let i = 0; i < n; i++) {
    const age = ri(16, 18), pot = Math.round(oldToNew(drawPotential(mean, 1, 1))), ovr = clamp(Math.round(pot * rf(.48, .6) + (age - 15) * 2 + normal() * 3), 12, pot);
    const p = makePlayer({ pos, ovr, age, nat: "ENG", club: c.id, pot, wage: G.cheapPro === false ? Math.max(1000, Math.round(wageAt(ovr, c.tier) / 100) * 100) : 1000 });
    // dealY: a new contract, so no pay rise asked for two years (1.2.140). Founders all sign four-year deals (1.2.168).
    p.yrs = 4; p.dealY = G.year; if (G.cheapPro !== false) p.payFreeze = G.year + p.yrs; p.yAcad = c.id; acadLocal(p, c); growthType(p); c.squad.push(p.id); p.hist.push([G.year, c.short]);
  }
}
// (1.2.162) A club's league, as kept in a player's season row: the league key at home, "@" and the country abroad.
const lgKey = c => !c ? null : c.abroad ? "@" + c.country : c.lg || null;
// The league a club played the season just ended in (before promotions and relegations moved it).
const lgKeyWas = c => !c ? null : c.abroad ? "@" + c.country : (G.lgWas && G.lgWas.y === G.year && G.lgWas.m[c.id]) || c.lg || null;
const lgName = k => !k ? "" : k[0] === "@" ? (COUNTRY[k.slice(1)] ? COUNTRY[k.slice(1)].name : k.slice(1)) : LEAGUES[k] ? LEAGUES[k].name : "";
// (1.2.141) Academy only: a first professional contract pays £20 a week (w is what it would otherwise be).
// (1.2.166) Cheap first contracts are a new-game toggle for academy-only careers (older saves keep them).
const cheapPro = c => !!G.acadOnly && isMine(c) && G.cheapPro !== false;
// (1.2.260) Otherwise a first professional deal out of the academy is half his going rate: a lad who's never had a pro
// contract has little leverage (and it keeps him below what established players of his rating earn).
const FIRST_PRO = .5;
const firstProWage = (c, w) => cheapPro(c) ? 20 * 52 : Math.max(1000, Math.round(w * FIRST_PRO / 100) * 100);
/* (1.2.141) Academy only: a first professional contract runs three years, and his pay stays as it is until it ends (no rise
   asked for, no grievance about it, not even when the club goes full-time). Renewing it is at the going rate. */
const proYrs = (p, c) => { if (cheapPro(c)) p.payFreeze = G.year + ACAD_PRO_YRS; return ACAD_PRO_YRS; };  // (1.2.222) always four years
// (1.2.138) Academy only: every academy player is a local lad (from the club's own region and area).
function acadLocal(p, c) { if (!G.acadOnly || !isMine(c)) return; p.nat = "ENG"; p.reg = c.region; if (c.area) p.near = c.area; }
function newWorld(o) {
  G = { mgrSaleBack: true, sumRr: true, sumMin1: true, sumGood: true, sumRan: true, fixAcadYrs: true, pro4: true, payStart: true, t18a: true, tk1: true, csfix2: true, csfix1: true, sc2: true, sc1: true, back1: true, acc1: true, chof1: true, hof4: true, hof3: true, hof2: true, am1: true, rtd1: true, treq2: true, raise2: true, lon2: true, ilk1: true, reg1: true, fix1: true, fix2: true, ask2: true, fd2: true, fdrop1: true, fa4: true, foreign4: true, stunCap: true, sgrace1: true, brk1: true, list2: true, pay13: true, foreign2: true, intake2: true, fa2: true, pay2: true, pay3: true, pay4: true, pay5: true, pay6: true, pay7: true, fans2: true, foreign3: true, pay8: true, retro40: true, site2: true, reroll1: true, pay9: true, pay10: true, low1: true, pay11: true, pay12: true, spay2: true, spay3: true, aistaff2: true, emerg1: true, v: 1, year: 2026, phase: "summer", week: 0, club: null, nextPid: 1, players: {}, clubs: [], towns: {}, leagues: {}, fa: [],
    news: [], inbox: [], nextMsg: 1, history: [], hof: [], wonders: [], cand: null, owner: null, seed: R() };
  for (const k of LG_KEYS) { const ids = []; for (let i = 0; i < LEAGUES[k].size; i++) ids.push(newClub(k, i).id); G.leagues[k] = { key: k, clubs: ids }; }
  for (const c of G.clubs) genSquad(c);
  makeForeign();
  standardWages();  // contracts at each division's (and each league abroad's) standard
  for (const c of G.clubs) if (!c.gone) c.own ||= newOwner(c);
  buildDerbies();
  // A pool of unattached players: the trialists and journeymen a new club can sign.
  for (let i = 0; i < 160; i++) { const ovr = ri(30, 62), age = ri(19, 34); const p = makePlayer({ pos: pick(POS), ovr, age, nat: R() < .75 ? "ENG" : pickNat("ENG"), pot: seniorPot(ovr, age) }); toFreeAgent(p); }
  wageStart();  // (1.2.214) each division's pay set to fit its income, before your club is founded on those rates
  if (o) { foundClub(o); logStart(); }
  return G;
}
// Released or out of contract: for his first three weeks on the market he weighs up offers, and AI clubs can't sign him
// (you can). After that the clubs at his level move in.
// (1.2.320) Unsettled at his own club: it doesn't follow him to a club he's on loan at.
const unsettledNow = p => p.unsettled > 0 && !p.loan;
const absWeek = () => G.year * 100 + (G.phase === "summer" ? G.week : SUMMER_WEEKS + G.week);
// (1.2.312) Bought for a fee by an AI club within the last year: it doesn't list, loan out or release him.
const freshBuy = p => p && p.buyW != null && absWeek() - p.buyW < 100;
const faFresh = q => q && q.faAt != null && absWeek() - q.faAt < 3;
// (1.2.134) Who put him on the transfer list: he asked (req), your head of recruitment (rec), or you.
const listWho = p => p.req ? "req" : p.listBy === "rec" ? "rec" : p.listBy === "target" ? "target" : "you";
const LIST_WHO = { target: ["SALES TARGET", "TL·TGT", "Transfer-listed to meet your summer sales target"], you: ["BY YOU", "TL·YOU", "Transfer-listed by you"], req: ["HIS REQUEST", "TL·REQ", "Transfer-listed at his own request"], rec: ["RECRUITMENT", "TL·REC", "Transfer-listed by your head of recruitment"] };
function toFreeAgent(p) { if (p.club >= 0) p.faAt = absWeek(); leaveClub(p); p.club = -1; p.acad = false; p.yrs = 0; p.list = false; p.keep = false; p.nfs = false; p.force = false; p.faY = G.year; if (!G.fa.includes(p.id)) G.fa.push(p.id); }
/* A transfer embargo (after administration): no fees, no loans in. Free agents (and pre-contracts, which cost no
   fee) and the club's own academy only, until the debts are cleared. */
const embargoed = c => !!(c && c.emb);
function leaveClub(p) { p.cupStart = p.euroStart = false; if (p.club >= 0 && p.club === G.club && p.am && typeof amortLeave === "function") amortLeave(p); if (p.club >= 0 && typeof favLeaves === "function" && CL(p.club).squad.includes(p.id)) favLeaves(p);  /* (1.2.391) once: a sale calls this twice */ if (p.club >= 0) { const c = CL(p.club); c.squad = c.squad.filter(id => id !== p.id); } }
/* Transfer windows: a player who joins a club in a window can't be sold on in the same window. */
const windowId = () => (G.phase === "summer" ? "S" : "J") + G.year;
const canSell = p => !(p.inW && p.inW === windowId() && windowOpen());
/* AI clubs, English and foreign, hold at most 28 senior players (loanees included; academy players don't count). Over
   that, the least valuable of their own players are released, never one who has just arrived or a loanee. */
const AI_MAX = 28;
/* (1.2.647) How much an AI club wants to keep a player: what he gives it now (his rating), with its recruitment outlook on
   top. A youth-minded club ("potential") also counts what a young player could become and lets veterans go first; a
   win-now club ("proven") wants finished players and lets raw youngsters go; the rest count a little of a young
   player's potential. Used for who goes when the squad is full, and whether a free agent is worth a place. */
function keepScore(c, q) {
  const room = Math.max(0, (q.pot || q.ovr) - q.ovr), ph = typeof recPhilOf === "function" && c && !isMine(c) ? recPhilOf(c) : null;
  if (ph === "potential") return q.ovr + (q.age <= 23 ? room * .5 : 0) - (q.age >= 30 ? 3 : 0);
  if (ph === "proven") return q.ovr - (q.age <= 22 ? 4 : 0) + (q.age >= 24 && q.age <= 32 ? 3 : 0);
  return q.ovr + (q.age <= 23 ? room * .2 : 0) + (q.age >= 24 && q.age <= 31 ? 1 : 0) - (q.age >= 33 ? 2 : 0);
}
// (1.2.647) The oldest player an AI club will buy from another club (and sign as a free agent), by its outlook.
const aiAgeCap = (c, free) => { const ph = typeof recPhilOf === "function" ? recPhilOf(c) : null; return (ph === "potential" ? 27 : ph === "proven" ? 33 : 32) + (free ? 1 : 0); };
function capSquad(c, keep) {
  if (!c || isMine(c)) return;
  const seniors = () => c.squad.map(P).filter(p => p && !p.acad);
  while (seniors().length > AI_MAX) {
    const p = seniors().filter(q => q !== keep && !q.loan && !freshBuy(q)).sort((a, b) => keepScore(c, a) - keepScore(c, b))[0]; if (!p) break;  // (1.2.647) the one the club needs least, not the one worth least
    leaveClub(p); toFreeAgent(p); p.cutBy = { id: c.id, y: G.year };  // (1.2.636) so the same club doesn't pick him up again this season
  }
}
let NEXT_FEE = null;
function moveTo(p, c) { try { villainMove(p, c); } catch (e) { console.error("villain", e); } try { homesickCheck(p, c); } catch (e) { console.error("homesick", e); } if (p.rt) delete p.rt; if (isMine(c) && (p.club !== c.id || (p.loan && p.loan.to === c.id))) { delete p.restyled; delete p.retrained; }  // (1.2.111) you get your own retrain with a player you sign (AI clubs don't: 1.2.112) if ((G.favs || []).includes(p.id) && c.id !== G.club && p.club !== c.id) { const fr = p.club >= 0 ? CL(p.club) : null; news(`★ ${p.name} (one of your favourites) joins ${c.name}${c.abroad ? ` in ${COUNTRY[c.country].name}` : ""}${fr ? ` from ${fr.name}` : " as a free agent"}.`, true); }
  if (p.toMe && c.id !== G.club) { news(`${p.name}'s agreed move to you falls through: he joins ${c.name} instead.`, true); delete p.toMe; }
  // (1.2.154) A sell-on clause: you sold him with one, and now he's sold on for a fee: your share comes in.
  // (1.2.593) Any club's clause, paid out of the fee by whoever sells him; it ends if he goes back to that club.
  if (p.sellOn && p.club !== c.id) { const so = p.sellOn, owed = CL(so.club), seller = p.club >= 0 ? CL(p.club) : null;
    if (c.id === so.club || !owed || owed.gone) delete p.sellOn;
    else if ((NEXT_FEE || 0) > 0 && p.club !== so.club) { const cut = Math.round(NEXT_FEE * so.pct / 1000) * 1000; delete p.sellOn;
      if (cut > 0) { if (isMine(owed)) { earn("sellon", cut); news(`Sell-on clause: ${p.name} moves to ${c.name} for ${money(NEXT_FEE)}, and your ${Math.round(cut / NEXT_FEE * 100)}% share is ${money(cut)}.`, true);
          addMsg({ type: "info", pid: p.id, title: `Sell-on: ${money(cut)} from ${p.name}'s move`, body: `${p.name} has moved to ${c.name} for ${money(NEXT_FEE)}. The sell-on clause ${so.auto ? `from when he left you for a professional contract` : "you put in when you sold him"} pays you ${money(cut)}.` }); }
        else { if (owed.abroad) owed.tb = tbOf(owed) + cut * .5; else { owed.tb = tbOf(owed) + cut * SALE_SPEND; owed.tnet = (owed.tnet || 0) + cut; } }
        if (seller && isMine(seller)) { earn("sales", -cut); news(`${owed.name} take ${Math.round(so.pct * 100)}% of ${p.name}'s fee (${money(cut)}): the sell-on clause from when he joined a professional club.`, true); }
        else if (seller && seller.abroad) seller.tb = tbOf(seller) - cut * .5;
        else if (seller) { seller.tb = tbOf(seller) - cut * SALE_SPEND; seller.tnet = (seller.tnet || 0) - cut; } } } }
  // (1.2.593) A semi-pro or academy player who signs a professional contract elsewhere: the club he leaves gets 20% of his next fee.
  { const from = p.club >= 0 ? CL(p.club) : null;
    if (from && !from.gone && from.id !== c.id && !p.sellOn && (partTimeClub(from) || p.acad) && !partTimeClub(c)) { p.sellOn = { club: from.id, pct: SELL_ON.pct, y: G.year, auto: true };
      if (isMine(from)) news(`${p.name} turns professional at ${c.name}: you'll get ${Math.round(SELL_ON.pct * 100)}% of whatever they sell him for.`, true);
      else if (isMine(c)) news(`${from.name} will get ${Math.round(SELL_ON.pct * 100)}% of ${p.name}'s next transfer fee: he came to you from ${p.acad ? "their academy" : "the semi-professional game"}.`, true); } }
  // Transfer history (player card): season, window, from, to and fee. NEXT_FEE is set by whoever just paid for him.
  if (p.club !== c.id) { (p.tx ||= []).push([G.phase === "playoffs" ? G.year + 1 : G.year, G.phase === "summer" || G.phase === "playoffs" ? 0 : 1, p.club, c.id, NEXT_FEE ?? 0]); if (p.tx.length > 12) p.tx.shift(); }
  if (p.club !== c.id) { if (!isMine(c) && (NEXT_FEE || 0) > 0) p.buyW = absWeek(); else delete p.buyW; }
  NEXT_FEE = null;
  p.inW = windowId(); p.req = 0; delete p.strike; delete p.struck; delete p.reqK; delete p.reqN; p.blocked = 0; p.unsettled = 0; delete p.clause; leaveClub(p); G.fa = G.fa.filter(id => id !== p.id); p.club = c.id; p.list = false; delete p.askP; p.keep = false; p.nfs = false; p.force = false; p.acad = false; c.squad.push(p.id); p.hist.push([G.year, c.short]);  if (!isMine(c)) capSquad(c, p); }
/* A retirement makes room for a newcomer: one young player (17-20) joins the free agents for each who retires, a little
   below the level the veteran played at. Clearing out the pool (cull) brings nobody in. */
function newcomerFor(p) { return;  // no invented players: academies replace retirements
  const c = p.club >= 0 ? CL(p.club) : null, base = c && !c.abroad ? TIER_LVL[c.tier] : c ? c.lvl : Math.min(p.ovr, 58);
  const age = ri(17, 20), ovr = clamp(Math.round(base - rf(4, 12) - (20 - age) * 1.5 + normal() * 3), 22, 80);
  toFreeAgent(makePlayer({ pos: pick(POS), ovr, age, nat: c && c.abroad ? c.country : R() < .8 ? "ENG" : pickNat("ENG"), pot: seniorPot(ovr, age) }));
}
/* (1.2.432) The hall of fame is a career honour, like a vote: talent alone isn't enough. Points for his peak rating
   (from 15), his games, his individual awards and trophies (the Premier Division and the Champions Cup count most) and
   his records (career goals and assists). He needs 100 points, a peak of 15 or more, and at least 10 points from awards,
   trophies or records. Your club's own legends have their own club hall of fame (History page). */
function hofAccPts(k, t) {
  t = String(t); const PD = t.includes("Premier Division"), CC = t.includes("Champions Cup"), CS = t.includes("Continental Shield");
  if (((k === "pots" || k === "boot") && PD) || ((k === "eupots" || k === "euboot") && CC)) return 15;
  if (PD) return { tots: 4, ypots: 4, assist: 5, glove: 6, title: 8 }[k] || 0;
  if (CC) return { eutots: 4, euypots: 3, euassist: 4, euro: 12 }[k] || 0;
  if (CS) return { eupots: 6, euboot: 5, eutots: 2, euassist: 2, euypots: 1, euro: 5 }[k] || 0;
  if (k === "ycup") return 0;  // (1.2.439) the Youth Cup is the academy's
  if (k === "cup") return t.startsWith("National Cup") ? 5 : t.startsWith("League Cup") ? 3 : .5;
  if (k === "title" && / champions /.test(t) && !Object.values(LEAGUES).some(L => t.startsWith(L.name))) return 6;  // a title abroad
  return { pots: 2, boot: 2, title: 1.5, promo: 1 }[k] || .5;
}
function hofScore(peak, apps, acc, goals = 0, ast = 0) {
  let honours = 0; for (const [, k, t] of acc || []) honours += hofAccPts(k, t);
  const rec = (goals >= 350 ? 20 : goals >= 250 ? 10 : 0) + (ast >= 150 ? 8 : 0);
  return { total: Math.round(Math.max(0, r20(peak) - 14) * 12 + Math.min(40, (apps || 0) / 20) + honours + rec), extra: honours + rec };
}
const hofWorthy = (peak, apps, acc, goals, ast) => { if (r20(peak) < 15) return false; const s = hofScore(peak, apps, acc, goals, ast); return s.total >= 100 && s.extra >= 10; };
/* A club's record book of retired players. Kept short: only those who could still appear in one of the club's records
   (the top dozen in each), so it never grows without limit. */
function alumAdd(cid, o) {
  const L = ((G.alum ||= {})[cid] ||= []); L.push(o);
  if (L.length > 60) { const keep = new Set(), top = f => L.slice().sort((a, b) => f(b) - f(a)).slice(0, 12).forEach(x => keep.add(x));
    top(x => x.apps); top(x => x.g); top(x => x.a); top(x => x.apps >= 50 ? x.g / x.apps : -1); top(x => x.apps >= 20 ? x.peak : -1);
    G.alum[cid] = L.filter(x => keep.has(x)); }
}
/* (1.2.601) The academies you've run: this club and the ones you owned before, each with when you had it. A graduate
   counts as one of yours if he joined that academy while you owned the club (or up to three years before, so the boys
   already there when you arrived count too). */
function myAcadSpans() { if (G.club == null) return [];
  return [{ id: G.club, from: ownFrom(my()), to: 1e4 }, ...(G.career || []).map(x => { const c = x.id != null ? CL(x.id) : G.clubs.find(k => k && k.name === x.club); return c ? { id: c.id, from: x.from, to: x.to } : null; }).filter(Boolean)].filter((s, i, a) => a.findIndex(t => t.id === s.id) === i); }
function gradOfSpan(p, sp) { if (!p || p.yAcad !== sp.id) return false; const c = CL(sp.id), h = c && (p.hist || []).find(h => h[1] === c.short); const y = h ? h[0] : null; return y == null || (y < sp.to && y >= sp.from - 3); }
function retire(p, cull) {
  if (p.toMe && p.age < 40) return;  // he's agreed to join you: he isn't hanging up his boots yet
  if (!cull) newcomerFor(p);
  p._retiring = true; onRetire(p); wrecRetire(p);
  if (hofWorthy(p.peak, p.tot[0], p.acc, p.tot[1], sum(Object.values(p.cs || {}), v => v[2] || 0))) { const cs = p.cs || {};
    G.hof.push({ name: p.name, pos: p.pos, nat: p.nat, peak: p.peak, age: p.age, apps: p.tot[0], goals: p.tot[1], ast: sum(Object.values(cs), v => v[2] || 0), y: G.year,
      clubs: [...new Set(p.hist.map(h => h[1]))],
      cs: Object.keys(cs).map(Number).filter(id => G.clubs[id]).sort((a, b) => cs[b][0] - cs[a][0]).map(id => [G.clubs[id].name, cs[id][0], cs[id][1], id]),
      mine: !!cs[G.club] || (G.club != null && p.hist.some(h => h[1] === my().short)), leg: G.club != null && typeof favLevel === "function" && favLevel(p, G.club) === 2 });
    if (G.club != null && typeof lapOfHonour === "function") lapOfHonour(p); }
  // Every club keeps its record book: what each retiring player did there.
  if (p.cs) for (const [cid, v] of Object.entries(p.cs)) if (v && v[0] > 0) alumAdd(+cid, { name: p.name, pos: p.pos, apps: v[0], g: v[1], a: v[2] || 0, peak: p.peak, y: G.year });
  if (typeof wrecArchive === "function") wrecArchive(p);  // (1.2.160) record-holders keep a slim card
  // (1.2.438) your academy's graduates are remembered when they retire, wherever they finished
  const gsp = G.club != null && !p.acad && (p.tot || [])[0] && typeof myAcadSpans === "function" ? myAcadSpans().find(sp => gradOfSpan(p, sp)) : null;  // (1.2.601) any of your clubs, from your time there
  if (gsp) { const last = (p.hist || []).slice(-1)[0], here = ((p.cs || {})[gsp.id] || [0])[0];
    const lastN = p.club >= 0 && CL(p.club) ? CL(p.club).name : last ? last[1] : "";
    (G.oldBoys ||= []).push({ name: p.name, pos: p.pos, peak: p.peak, apps: p.tot[0], g: p.tot[1], y: G.year, age: p.age, here, last: lastN, hon: obHon(p), ac: gsp.id });
    if (gsp.id === G.club && p.club !== G.club && (p.tot[0] >= 150 || r20(p.peak) >= 12)) news(`🎓 Academy old boy ${p.name} retires at ${p.age}${lastN ? `, last at ${lastN}` : ""}: ${p.tot[0]} games and ${p.tot[1]} goals in his career${here ? `, ${here} of them for us` : ""}.`, true); }
  leaveClub(p); G.fa = G.fa.filter(id => id !== p.id); delete G.players[p.id];
}

/* ---------- your club ---------- */
/* Who owns the club. Each type has its money and its character: how the supporters' trust and the fans take to you at
   the start (trust, mood), the media profile (media), sponsors (comm: commercial deals multiplier, for the whole
   ownership), the kind of supporters drawn in (mix), how many come to look at first (fans), and players' view of the
   project (appeal). A supporters' trust also collects members' subscriptions every summer. */
const WEALTH = {
  fan:      { l: "Lifelong fan",            amt: 4e5,   d: "Your savings and your heart. The supporters adore you; sponsors barely notice.", trust: 80, mood: 10, comm: .95, mix: { loyal: 8, comm: 6 } },
  trust:    { l: "Supporters' trust",       amt: 1.5e6, d: "Owned by the fans. Members' subscriptions every summer, a fiercely loyal support, but no deep pockets.", trust: 100, mood: 15, comm: .9, mix: { comm: 10, loyal: 6 }, subs: 15 },
  local:    { l: "Local businessperson",    amt: 2.5e6, d: "A few million behind you. Every euro has to earn its keep." },
  explayer: { l: "Former player",           amt: 12e6,  d: "A famous name from the game: players listen when you call, and the media follow you.", trust: 60, mood: 5, media: 10, appeal: .1 },
  wealthy:  { l: "Wealthy investor",        amt: 30e6,  d: "Enough to build a proper ground and push through the non-league." },
  celebrity:{ l: "Celebrity owner",         amt: 80e6,  d: "A household name. Sponsors and cameras arrive with you, and so do curious new fans.", trust: 45, media: 30, comm: 1.2, fans: 1.4, mix: { fair: 10 } },
  pe:       { l: "Private equity fund",     amt: 250e6, d: "Serious money, run for a return. Commercially sharp; the supporters don't trust you.", trust: 25, mood: -8, comm: 1.1, mix: { fair: 4 } },
  billion:  { l: "Billionaire consortium",  amt: 600e6, d: "Money is no object. Patience and good hires still are." },
  state:    { l: "State-backed group",      amt: 5e9,   d: "Effectively unlimited money and lavish sponsors from friendly companies. The fan base is divided about where it comes from.", trust: 30, mood: -5, media: 25, comm: 1.25, fans: 1.2, appeal: .15, mix: { fair: 8 } },
};
// When you took over the club: bought (ownedFrom), or the start of the game (ownStart); old saves, its founding year.
const ownFrom = c => c.ownedFrom ?? c.ownStart ?? c.founded;
const ownType = () => (G && G.owner && WEALTH[G.owner.kind]) || {};
function foundClub(o) {
  const tier = [5, 6, 7].includes(o.tier) ? o.tier : 7, lg = tier === 5 ? "L5" : (o.half === "N" ? "L" + tier + "N" : "L" + tier + "S"), L = G.leagues[lg];
  // The newest club replaces the weakest one in its regional league, which folds.
  const outId = L.clubs[L.clubs.length - 1], out = CL(outId);
  for (const id of out.squad.slice()) toFreeAgent(P(id));
  out.squad = []; out.gone = true; L.clubs = L.clubs.filter(id => id !== outId);
  const regions = COUNTRY.ENG.regions.filter(r => r[3] === o.half);
  G.board = { own: 100, inv: [], offers: [] }; G.sTrust = { rel: 50, members: 0, seat: false }; G.net = { partner: null, feeders: [] }; G.loans = [];
  const c = { id: G.clubs.length, name: o.name, town: o.town || o.name.split(" ")[0], short: shortFor(o.short || o.name), half: o.half, region: o.region || pick(regions)[0], area: o.area || undefined,
    lg, tier, rep: 4, media: 8, color: o.color || "#b42323", color2: o.color2 || null, nick: o.nick || null, coach: null, squad: [], lvl: TIER_LVL[tier] - 3, train: 0, acadLvl: 0, cap: 0, fans: 120, gone: false, founded: G.year, trophies: [],
    cash: 0, mood: 60, morale: 55, loc: LOCS[o.loc] ? o.loc : "sub",
    prices: { ticket: REF_TICKET[tier], conc: REF_CONC[tier] + .5, shirt: REF_SHIRT[tier], suite: REF_SUITE[tier] },
    budget: { wages: tierWages(tier), transfer: 60000 * { 7: 1, 6: 2, 5: 4 }[tier], acad: 0, scout: 10000, comm: 0 },
    fac: { stadium: { own: false, cap: 0, amen: 1, host: 0, build: null, suites: 0, pitch: 100, ptype: "grass", relay: null }, train: { lvl: 0, build: null }, acad: { lvl: 0, build: null } },
    deals: [], offers: [], staff: { manager: null, youth: null, recruit: null }, fin: newLedger(), finLast: null, spentT: 0 };
  // Your short name, up to four letters, as you typed it (unless another club already has it).
  { const want = stripAcc(o.short || "").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 4); c.short = o.shortSet && want.length >= 2 && !G.clubs.some(x => !x.gone && x.short === want) ? want : shortFor(o.short || o.name); }
  // History, reputation and supporters.
  if (o.founded && o.founded <= G.year && o.founded >= 1850) c.founded = o.founded;
  const repOff = { unknown: -7, local: -2, proud: 4, giant: 8 }[o.rep] ?? -7; c.rep = clamp(TIER_REP[tier] + repOff, 2, 60);
  if (o.rep === "giant" || o.rep === "proud") { if (c.founded === G.year) c.founded = G.year - (o.rep === "giant" ? ri(100, 140) : ri(60, 110)); c.media = o.rep === "giant" ? 20 : 12; }
  const fanK = { small: .5, normal: 1, big: 2 }[o.fans] ?? 1, giantK = o.rep === "giant" ? 3 : o.rep === "proud" ? 1.4 : 1;
  c.fans = Math.max(80, Math.round((tier === 7 && o.rep === "unknown" ? 120 : FAN_T[tier]) * fanK * giantK * catchment(c)));  // the classic start: about 120 who turn up to see a brand-new club
  if (o.rep === "giant") c.draw = 2.2;
  const m = { hard: 20, loyal: 25, fair: 20, comm: 35 }; if (o.mix && m[o.mix] != null) m[o.mix] += 20; if (o.rep === "giant") { m.loyal += 12; m.hard += 5; } if (o.rep === "proud") m.loyal += 6; c.fanMix = normMix(m);
  G.clubs.push(c); L.clubs.push(c.id); G.club = c.id; buildDerbies();  // your club has its neighbours too
  G.owner = { name: o.owner || "The owner", wealth: WEALTH[o.wealth].amt, kind: o.wealth, invested: 0, vision: o.vision };
  invest(Math.min(G.owner.wealth, Math.round(WEALTH[o.wealth].amt * .08)), true);
  // The ownership's character, from day one.
  { const W = WEALTH[o.wealth]; if (W.trust != null) G.sTrust.rel = W.trust; if (W.mood) c.mood = clamp(c.mood + W.mood, 0, 100); if (W.media) c.media = (c.media || 0) + W.media;
    if (W.fans) c.fans = Math.round(c.fans * W.fans); if (W.mix) { const m = c.fanMix || (c.fanMix = { hard: 20, loyal: 25, fair: 20, comm: 35 }); for (const k in W.mix) m[k] += W.mix[k]; normMix(m); }
    if (o.wealth === "trust") { G.sTrust.seat = true; G.sTrust.members = Math.round(c.fans * .4); } }
  if (tier === 7) {
    // An open trial day: the founding squad is whoever turned up.
    for (const [pos, n] of Object.entries({ GK: 2, CB: 3, FB: 3, DM: 1, CM: 3, AM: 1, W: 2, ST: 3 })) for (let i = 0; i < n; i++) {
      const age = ri(17, 31), ovr = Math.round(oldToNew(clamp(33 + normal() * 4 - (age < 20 ? 3 : 0), 22, 44)));
      const p = makePlayer({ pos, ovr, age, nat: R() < .9 ? "ENG" : pickNat("ENG"), club: c.id, pot: seniorPot(ovr, age), wage: 1500 });
      p.yrs = ri(1, 2); c.squad.push(p.id); p.hist.push([G.year, c.short]);
    }
  } else {
    // A club further up: the squad you inherit, a little below the division's standard, on its going wages.
    genSquad(c); for (const id of c.squad) { const p = P(id); p.wage = Math.round(demandWage(p, c) / 100) * 100; p.hist.push([G.year, c.short]); }
  }
  // Your own ground, if you chose one: its size, age, stands, room to grow, pitch.
  c.ownStart = G.year;  // (1.2.244) your first season as owner (a club "founded" long ago wasn't yours all that time)
  if (o.own) {
    const S = c.fac.stadium, cap = clamp(Math.round((o.gcap || STADIUM_T[tier] * .5) / 50) * 50, 300, 30000), age = clamp(o.gage || 0, 0, 120);
    const d = standPlan(cap); for (const k in d.stands) { const x = d.stands[k]; x.type = o.glay === "seat" ? "seat" : o.glay === "terr" ? (k === "W" ? "seat" : "terrace") : (k === "N" || k === "S" ? "terrace" : "seat"); x.roof = !(age >= 50 && k !== "W" && R() < .5); x.yr = G.year - age; x.style = STAND_STYLES[o.gstyle] ? o.gstyle : "std"; }
    Object.assign(S, { own: true, cap, stands: d.stands, name: o.gname || `${c.town} Park`, amen: age >= 50 ? 1 : 2, pitch: 100, ptype: o.ptype === "hybrid" ? "hybrid" : "grass", psize: PSIZE[o.psize] ? o.psize : "std", opened: G.year - age,
      site: Math.min(SITE_MAX, cap + roomExtra(cap, o.groom || "some")) });
    // (1.2.77) Its architecture, chosen at the start: the stands' style, the shape and any signature features.
    S.shape = GROUND_SHAPES[o.gshape] ? o.gshape : "classic"; S.feat = Object.fromEntries((o.gfeat || []).filter(k => FEATURES[k]).map(k => [k, true])); S.archSet = true;
    if (S.feat.retroof) for (const k in S.stands) S.stands[k].roof = true;
    if (GROUND_SHAPES[S.shape].cap !== 1) for (const k in S.stands) S.stands[k].cap = Math.round(S.stands[k].cap / GROUND_SHAPES[S.shape].cap / 10) * 10;  // the capacity you asked for, corners and all
    syncCap(S); c.cap = capacity(c);
    news(`${c.name} are founded${c.founded < G.year ? ` (est. ${c.founded})` : ""}, and play at ${S.name} (${S.cap.toLocaleString("en-GB")}${age ? `, ${age} years old` : ", brand new"}).`, true);
  } else {
    setGround(c, 0);
    news(`${c.name} are founded${c.founded < G.year ? ` (est. ${c.founded})` : ""}. ${tier === 7 ? `${c.squad.length} players from an open trial day make up the first squad, and the club` : "The club"} will play at ${HOSTS[0].name} while it has no ground of its own.`, true);
  }
  // Facilities chosen at the start (1.2.35): training ground and academy levels, and for your own ground its facilities,
  // executive suites, undersoil heating and the extras (each with its usual requirement).
  c.fac.train.lvl = clamp(Math.round(o.ftrain || 0), 0, TRAIN_DESC.length - 1); c.fac.acad.lvl = clamp(Math.round(o.facad || 0), 0, ACAD_DESC.length - 1);
  // (1.2.136) Game rules chosen at the start. Academy only: no players from outside, so the club starts with an academy (and a head of medical's job in place of recruitment).
  if (o.acadOnly) G.cheapPro = !!o.cheapPro;
  if (o.acadOnly) { G.acadOnly = true; c.budget.transfer = 0; c.budget.scout = 0; c.fac.acad.lvl = Math.max(1, c.fac.acad.lvl); delete c.staff.recruit; c.staff.med = null; acadFounders(c); }
  if (o.noDrop) G.noDrop = true;
  G.midInt1 = true;  // (1.2.360) the one-off catch-up of the mid-season intake is for saves from before it
  G.fixPatron = true;  // (1.2.357) the old Porthgwarra FC save fix (an academy patron) is for that one career, not a new club of the name
  // (1.2.278) An academy reputation chosen at the start: a record built before you took over. It fades like anyone's
  // unless your graduates keep it up (good is about 12 points, renowned about 35, as the world's own seeds).
  if (YREP[o.yrep]) { if (!G.ped2) pedigreeInit(); const R0 = YREP[o.yrep];
    if (R0.poor) { c.ysc = 0; c.ypoor = R0.poor; }
    else if (R0.v != null) c.ysc = R0.v;
    else { const others = G.clubs.filter(x => !x.gone && !x.abroad && !isMine(x)).map(x => x.ysc || 0).sort((a, b) => b - a);
      c.ysc = Math.round(Math.max(R0.min, (others[R0.rank - 1] || 0) + .5) * 10) / 10; }  // just above the club now at that place in England
    pedigreeRank(); }
  if (o.acadOnly && o.acadFreeAll) G.acadFreeAll = true;
  if (o.build && STYLES[o.build]) { G.build = o.build; moldSquad(c, o.build); }  // (1.2.423) a squad built for one style
  if (o.own) { const S = c.fac.stadium;
    if (o.famen) S.amen = clamp(Math.round(o.famen), 1, 5);
    if (o.fsuites) S.suites = clamp(Math.round(o.fsuites), 0, suiteMax(c));
    if (o.fheat) S.heat = true;
    S.vent ||= {}; const want = new Set(o.fvent || []);
    for (const k of ["shop", "park", "tenant", "fanzone", "conf", "tours", "mega", "hotel"]) if (want.has(k) && VENTURES[k] && (!VENTURES[k].need || VENTURES[k].need(c))) S.vent[k] = { y: G.year }; }
  return c;
}
function newLedger() { return { para: 0, equity: 0, borrow: 0, repay: 0, dividend: 0, feeders: 0, network: 0, breaks: 0, stix: 0, directors: 0, events: 0, suites: 0, gate: 0, conc: 0, merch: 0, spons: 0, tv: 0, prize: 0, sales: 0, wages: 0, staff: 0, fac: 0, rent: 0, mdops: 0, travel: 0, refunds: 0, medical: 0, insure: 0, insclaim: 0, oldground: 0, util: 0, grading: 0, comm: 0, tax: 0, acad: 0, scout: 0, buys: 0, amort: 0, writeoff: 0, build: 0, interest: 0, invest: 0 }; }

/* ---------- archetypes ----------
   What kind of player he is in his position, read from which attributes stand out against his own overall (allowing
   for the attributes every player in that position is built around). [name, keys, description, short] */
const ARCHETYPES = {
  GK: [["Shot-stopper", ["ss", "han"], "Keeps the ball out: reflexes and handling first.", "SS"], ["Ball-playing keeper", ["dis", "cmp"], "Starts attacks with his feet.", "BPK"], ["Commanding keeper", ["aer", "han"], "Rules his box and claims every cross.", "CMD"]],
  CB: [["Stopper", ["tac", "str"], "Steps in, wins the ball and the duel.", "STP"], ["Aerial presence", ["hea", "str"], "Dominant in the air at both ends.", "AER"],
    ["Ball-playing defender", ["pas", "cmp", "vis"], "Calm on the ball, breaks lines with his passing.", "BPD"], ["Covering defender", ["pac", "mar"], "Reads danger and has the pace to cover.", "COV"]],
  FB: [["Overlapping full-back", ["pac", "sta", "cro"], "Gets up and down the flank all game.", "OFB"], ["Defensive full-back", ["tac", "mar"], "Defends first, rarely beaten one on one.", "DFB"],
    ["Inverted full-back", ["pas", "tec", "cmp"], "Steps inside to help build play.", "IFB"]],
  DM: [["Ball-winner", ["tac", "sta"], "Hunts the ball and breaks up play.", "BW"], ["Deep-lying playmaker", ["pas", "vis", "cmp", "tac"], "Dictates from deep, and wins it back.", "DLP"],
    ["Anchor", ["mar", "str", "hea"], "Holds the position in front of the defence.", "ANC"]],
  CM: [["Box-to-box", ["sta", "tac", "fin"], "Covers every blade of grass, tackles and scores.", "B2B"], ["Playmaker", ["pas", "vis", "tec"], "Sets the tempo and finds the pass.", "PM"],
    ["Ball carrier", ["dri", "pac", "tec"], "Drives forward with the ball at his feet.", "BC"], ["Deep-lying playmaker", ["pas", "vis", "cmp", "tac"], "Dictates from deep, and wins it back.", "DLP"],
    ["Destroyer", ["tac", "sta"], "Presses hard, wins it back fast and gives it to the playmakers.", "DES"]],
  AM: [["Creator", ["vis", "pas"], "Unlocks defences with the final ball.", "CRE"], ["Shadow striker", ["fin", "cmp", "pac"], "Arrives late in the box to score.", "SHS"],
    ["Dribbler", ["dri", "tec"], "Beats players in tight spaces.", "DRB"]],
  W: [["Direct winger", ["pac", "dri", "cro"], "Takes on the full-back with speed, and gets the cross in.", "DW"], ["Inside forward", ["fin", "cmp", "dri"], "Cuts inside to shoot.", "IF"],
    ["Wide playmaker", ["pas", "vis", "cro"], "Creates from the flank: passes and crosses.", "WPM"], ["Workhorse winger", ["sta", "tac", "pac"], "Up and down the flank all game: tracks back, presses and gets forward quickly.", "WW"],
    ["Tricky winger", ["dri", "tec", "vis"], "Beats his man with skill, then picks out the chance.", "TW"]],
  ST: [["Poacher", ["fin", "cmp"], "Lives in the box and finishes chances.", "POA"], ["Target man", ["hea", "str"], "Holds the ball up and wins it in the air.", "TM"],
    ["Runner in behind", ["pac", "fin"], "Stretches the defence with his pace.", "RIB"], ["Deep-lying forward", ["pas", "vis", "tec"], "Drops in to link the play.", "DLF"]],
};
/* (1.2.61) Played out of position he plays as that position's type his attributes suit best: a strong, aerial
   centre-back at defensive midfield is an Anchor, not a Stopper. In his own position, his own type. */
function archetypeAt(p, pos) { return !pos || pos === p.pos || (pos === "GK") !== (p.pos === "GK") ? archetypeOf(p) : archetypeOf(p, pos); }
// How well his attributes fit a type in a position (the same measure his type is picked by).
const typeScore = (p, code, pos = p.pos) => { const a = (ARCHETYPES[pos] || []).find(x => x[3] === code), W = POS_W[pos] || {}; return a ? avg(a[1].map(k => (p.at[k] ?? 0) - (W[k] ? 3 : -11))) : -1e9; };
function archetypeOf(p, pos = p.pos) {
  const list = ARCHETYPES[pos]; if (!list || !p.at) return null;
  if (p.style && pos === p.pos) { const s = list.find(a => a[3] === p.style); if (s) return s; }  // a type he's retrained to (1.2.72): it's how he plays, whatever the numbers say
  const W = POS_W[pos], off = k => W[k] ? 3 : -11;  // the shape every player in this position is generated with
  let best = null, bs = -1e9;
  for (const a of list) { const s = avg(a[1].map(k => (p.at[k] ?? 0) - off(k))); if (s > bs) { bs = s; best = a; } }
  return best;
}

// Your players' pay history: each change (signing, rise, new deal, renewal, clause), newest first, the last eight kept.
// (1.2.196) Every contract change for your players is kept (it was the last 8), with its length; a renewal on the same
// money counts too. The length is read once the deal is done (it's often set just after).
const DEAL_WHY = ["signed", "new deal", "contract renewal", "first professional contract", "contract at the start"];
// (1.2.210) The deals your players were already on when the game began go into their contract history too.
function logStart(c = my(), y = G.year) {
  for (const id of c.squad) { const p = G.players[id]; if (!p || p.acad || !(p.wage > 0) || (p.payLog || []).length || (p.loan && p.loan.to === c.id)) continue;
    p.payLog = [{ y: p.dealY ?? y, w: 0, ph: "summer", from: 0, to: p.wage, why: "contract at the start", yrs: p.yrs }]; }
}
// (1.2.258) He's signed a new contract with you: any transfer request goes (and the listing it put him on, and the inbox message).
function dropRequest(p) {
  if (!p || p.club !== G.club || !p.req) return;
  const byReq = listWho(p) === "req"; p.req = 0; if (byReq) p.list = false;
  delete p.strike; delete p.struck; delete p.reqK; delete p.reqN; p.blocked = 0; p.unsettled = 0;
  for (const m of G.inbox || []) if (!m.done && m.key === "treq" && m.data && m.data.pid === p.id) { m.done = true; m.answer = "settled: he signed a new contract"; }
  if (typeof news === "function") news(`${p.name} withdraws his transfer request: he's signed a new contract.`);
}
function logPay(p, from, why) { if (!p || p.club !== G.club || (p.wage === from && !DEAL_WHY.includes(why))) return;
  if (["new deal", "contract renewal", "first professional contract", "pay rise"].includes(why)) { dropRequest(p); closeProOffers(p); }  // (1.2.258) a new contract settles a transfer request
  const e = { y: G.year, w: G.week, ph: G.phase, from: Math.round(from || 0), to: p.wage, why, yrs: p.yrs }; (p.payLog ||= []).unshift(e);
  if (typeof setTimeout === "function") setTimeout(() => { e.yrs = p.yrs; }, 0); }
