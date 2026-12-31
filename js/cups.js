/* Cups. One-off knockout ties, penalties if level, semi-finals and finals at a neutral ground.
   - National Cup: every club in the pyramid. Lower clubs play the early rounds; the biggest get byes.
   - League Cup: tiers 1-4.
   - National Trophy: tiers 5-7, the non-league clubs' own cup.
   Prize money for every round won; a home tie keeps the gate, an away tie pays a share of it. Beating a club from
   a higher division delights your supporters. */
"use strict";

const CUP_DEF = {
  NC: { name: "National Cup", tiers: [1, 2, 3, 4, 5, 6, 7], weeks: [3, 7, 11, 15, 19, 25, 31, 38], neutral: 2,
        prize: [3e3, 6e3, 15e3, 40e3, 100e3, 400e3, 1e6, 2.5e6], win: 4e6 },
  LC: { name: "League Cup", tiers: [1, 2, 3, 4], weeks: [2, 6, 10, 14, 22, 29, 36], neutral: 1,
        prize: [20e3, 30e3, 50e3, 100e3, 200e3, 400e3, 800e3], win: 1.5e6 },
  TR: { name: "National Trophy", tiers: [5, 6, 7], weeks: [5, 9, 13, 17, 23, 30, 37], neutral: 1,
        prize: [3e3, 5e3, 8e3, 15e3, 25e3, 50e3, 100e3], win: 250e3 },
};
const roundName = n => n === 2 ? "Final" : n === 4 ? "Semi-finals" : n === 8 ? "Quarter-finals" : n === 16 ? "Fifth round" : n === 32 ? "Fourth round" : n === 64 ? "Third round" : n === 128 ? "Second round" : "First round";
function startCups() {
  G.cups = {};
  for (const [k, D] of Object.entries(CUP_DEF)) {
    const ids = G.clubs.filter(c => !c.gone && D.tiers.includes(c.tier)).map(c => c.id);
    G.cups[k] = { key: k, alive: ids, round: 0, ties: null, log: [], win: null };
    drawCup(k);
  }
}
function drawCup(k) {
  const K = G.cups[k], n = K.alive.length; if (n < 2) return;
  let pow = 1; while (pow * 2 <= n) pow *= 2;
  let players;
  if (pow === n) players = shuffle(K.alive.slice());
  else {
    // Only enough ties to get down to a power of two: the lowest-ranked clubs play, the rest go through.
    const need = (n - pow) * 2, order = K.alive.slice().sort((a, b) => CL(b).tier - CL(a).tier || CL(a).rep - CL(b).rep);
    players = shuffle(order.slice(0, need));
  }
  K.ties = []; for (let i = 0; i + 1 < players.length; i += 2) K.ties.push({ h: players[i], a: players[i + 1] });
  K.name = roundName(pow === n ? n : pow * 2);
  const mine = K.ties.find(t => t.h === G.club || t.a === G.club);
  if (mine) news(`${CUP_DEF[k].name} ${K.name.toLowerCase()} draw: ${CL(mine.h).name} v ${CL(mine.a).name}.`, true);
}
const myCupTie = () => Object.entries(G.cups || {}).map(([k, K]) => K.ties && K.ties.find(t => t.h === G.club || t.a === G.club) ? { k, K, t: K.ties.find(t => t.h === G.club || t.a === G.club) } : null).filter(Boolean);
function cupWeek(w) {
  for (const [k, D] of Object.entries(CUP_DEF)) {
    const K = G.cups && G.cups[k]; if (!K || K.win != null || D.weeks[K.round] !== w || !K.ties) continue;
    const neutral = K.alive.length <= Math.pow(2, D.neutral);  // the final (and the National Cup semi-finals) at a neutral ground
    const out = new Set();
    for (const t of K.ties) {
      const { w: win, r } = playKO(t.h, t.a, neutral, k, K.name);
      out.add(win === t.h ? t.a : t.h);
      K.log.push({ r: K.name, h: t.h, a: t.a, hg: r.hg, ag: r.ag, pens: r.pens, w: win });
      if (win === G.club) {
        const prize = Math.round(D.prize[Math.min(K.round, D.prize.length - 1)] * (K.alive.length === 2 ? 0 : 1));
        if (prize) earn("prize", prize);
        const opp = CL(win === t.h ? t.a : t.h), gap = (my() || {}).tier - opp.tier;
        // (1.2.637) a giant-killing: a Premier Division side knocked out by a club two or more divisions below; any other
        // win over a higher division is a cup upset
        const gw = gap > 0 && `${gap} division${gap > 1 ? "s" : ""} above`;
        if (gap >= 2 && opp.tier === 1) { moodHit(my(), 3 * gap); bumpMedia(3 * gap); news(`GIANT-KILLING! ${my().name} knock Premier Division ${opp.name}, ${gw}, out of the ${D.name}.`, true); }
        else if (gap > 0) { moodHit(my(), 2 * gap); bumpMedia(2 * gap); news(`CUP UPSET! ${my().name} knock ${opp.name}, ${gap > 1 ? gw : "a division above"}, out of the ${D.name}.`, true); }
      }
    }
    K.alive = K.alive.filter(id => !out.has(id)); K.round++;
    if (K.alive.length === 1) {
      K.win = K.alive[0]; K.ties = null; const c = CL(K.win); c.trophies.push([G.year, D.name]); if (K.win === G.club) fwAdd(`${D.name} winners!`, `${c.name} win the ${D.name}`);
      // (1.2.454) The biggest side they beat on the way, for the Special seasons card.
      { const beat = K.log.filter(x => x.w === c.id).map(x => CL(x.h === c.id ? x.a : x.h)).filter(Boolean).sort((a, b) => a.tier - b.tier)[0];
        if (beat) (c.cupBeat ||= []).push({ y: G.year, cup: D.name, tier: c.tier, name: beat.name, bt: beat.tier }); if (c.cupBeat && c.cupBeat.length > 30) c.cupBeat.shift(); } for (const p of accSquad(c, 5)) accAdd(p, "cup", `${D.name} winner ${seasonLabel(G.year)}`);
      if (isMine(c)) { earn("prize", D.win); moodHit(c, 15); bumpMedia(15); news(`CUP WINNERS! ${c.name} win the ${D.name} and ${money(D.win)}.`, true); }
      else news(`${c.name} win the ${D.name}.`);
    } else drawCup(k);
  }
}
/* A knockout tie (cups and play-offs). Logs your result and handles your gate. */
// A shootout's score from one club's side ("4–3"), or "" for an old tie that only recorded that it went to penalties.
const penStr = (t, id) => Array.isArray(t.pens) ? (t.h === id ? `${t.pens[0]}–${t.pens[1]}` : `${t.pens[1]}–${t.pens[0]}`) : "";
/* A penalty shootout: five kicks each, then sudden death. Each kick goes in about three times in four, a little more
   for a side whose best five takers finish and keep their nerve well, a little less against a good keeper. Returns the
   winner and the score [home side's kicks scored, away side's]. */
function shootout(h, a, end) {
  /* (1.2.558) only the players on the pitch at the final whistle take them (from the match, when it's known); the
     side's leader on the pitch (your captain, or the vice-captain) steadies the takers' nerves, or doesn't */
  const side = (id, E) => { const c = CL(id); let sq, gk;
    if (E && E.length) { sq = E.filter(([, g]) => !g).map(([q]) => P(q)).filter(Boolean); gk = E.filter(([, g]) => g).map(([q]) => P(q)).filter(Boolean)[0]; }
    else { const all = c.squad.map(P).filter(p => p && avail(p) && !p.acad); sq = all.filter(p => p.pos !== "GK"); gk = all.filter(p => p.pos === "GK").sort((x, y) => y.ovr - x.ovr)[0]; }
    const takers = sq.sort((x, y) => ((y.at.fin || 50) + (y.at.cmp || 50)) - ((x.at.fin || 50) + (x.at.cmp || 50))).slice(0, 5);
    let lead = 0; if (E && E.length && typeof leadOf === "function") { const on = [...sq, gk].filter(Boolean), ids = new Set(on.map(p => p.id));
      const L = isMine(c) ? (() => { const K = captains(c); return K.cap && ids.has(K.cap.id) ? K.cap : K.vice && ids.has(K.vice.id) ? K.vice : null; })() : on.sort((x, y) => leadOf(y) - leadOf(x))[0];
      if (L) lead = (leadOf(L) - 10) * 1.2; }
    return { kick: (takers.length ? avg(takers.map(p => ((p.at.fin || 50) + (p.at.cmp || 50)) / 2)) : 50) + lead, keep: gk ? ((gk.at.ss || 50) + (gk.at.cmp || 50)) / 2 : 40 }; };
  const H = side(h, end && end[0]), A = side(a, end && end[1]), pr = (k, g) => clamp(.75 + (k - 60) * .0012 - (g - 60) * .0012, .65, .85);
  const ph = pr(H.kick, A.keep), pa = pr(A.kick, H.keep); let sh = 0, sa = 0;
  for (let i = 0; i < 5; i++) { if (R() < ph) sh++; if (sh > sa + (5 - i)) break; if (R() < pa) sa++; if (sa > sh + (4 - i)) break; }
  for (let i = 0; sh === sa && i < 30; i++) { const x = R() < ph, y = R() < pa; sh += x; sa += y; }
  if (sh === sa) { if (R() < .5) sh++; else sa++; }
  return { w: sh > sa ? h : a, ps: [sh, sa] };
}
function playKO(h, a, neutral, comp, label) {
  MATCH_CT = CUP_DEF[comp] ? "C" : typeof CONT !== "undefined" && CONT[comp] ? "E" : "L";
  // The lesser cup games: the League Cup and National Trophy, and the National Cup before the quarter-finals.
  MATCH_LESSER = !!CUP_DEF[comp] && (comp !== "NC" || !/quarter|semi|final/i.test(label || "")); const r = playMatch(h, a, neutral, false, CUP_DEF[comp] && !/final/i.test(label || "") ? "cup" : "big"); MATCH_CT = "L"; MATCH_LESSER = false; let w = r.hg > r.ag ? h : r.ag > r.hg ? a : null; r.pens = false;
  if (w == null) { const s = shootout(h, a, r.end); w = s.w; r.pens = s.ps; }
  if (h === G.club || a === G.club) {
    const c = my(), home = h === G.club, gf = home ? r.hg : r.ag, ga = home ? r.ag : r.hg, opp = CL(home ? a : h);
    let crowd = null;
    if (home && !neutral) { crowd = homeGameMoney(c, opp); c._home = true; }
    else if (!neutral) { const share = Math.round(Math.min(opp.cap, opp.fans * 1.2) * ticketRef(opp) * .45); earn("gate", share); awayTrip(c, opp); awayRefundCheck(c, opp, gf, ga); }
    else { earn("gate", Math.round(Math.min(40000, (c.fans + opp.fans) * .8) * REF_TICKET[Math.min(c.tier, opp.tier)] * .4)); awayTrip(c, opp); }
    c.morale = clamp(c.morale + (w === G.club ? 4 : -3), 20, 95);
    h2hAdd(opp.id, gf === ga ? "D" : w === G.club ? "W" : "L"); G.myRes.push({ rep: r && r.rep, w: G.phase === "playoffs" ? SEASON_WEEKS + G.week : G.week, comp, label, home: home && !neutral, neutral, opp: opp.id, gf, ga, res: w === G.club ? "W" : "L", pens: Array.isArray(r.pens) ? (home ? r.pens : [r.pens[1], r.pens[0]]) : r.pens, crowd, ev: r.ev, fit: r.fit[home ? 0 : 1], plan: r.plan && r.plan[home ? 0 : 1], edge: r.edge == null ? null : r.edge * (home ? 1 : -1) });
  }
  return { w, r };
}
