/* Matches. You don't pick the team or watch the game: the manager picks his side in his formation and plays his
   style, and you read the result. Strength comes from the XI's ratings in their slots, the manager's tactics, how well
   the squad suits his style, morale and home advantage; goals are Poisson draws from expected goals. */
"use strict";

// What each slot contributes to [attack, midfield, defence].
const SLOT_W = { GK: [0, 0, 1.6], CB: [.05, .2, 1], FB: [.25, .3, .8], DM: [.1, .9, .65], CM: [.35, 1, .3], AM: [.75, .8, .1], W: [1, .45, .1], ST: [1, .2, .03] };
const avail = p => p && !p.inj && !(p.ban > 0);  // (1.2.154) a suspended player can't play
// An academy player good enough for the first team (your youth manager's 'ready' bar): he's in your depth charts and can be picked.
// (1.2.148) Your academy lads can play from 15 (it happens, more so lower down); AI clubs' from 16.
const minPlayAge = c => c && isMine(c) ? 15 : 16;
const acadOK = (p, c) => !!p && p.acad && p.age >= minPlayAge(c) && typeof youthReady === "function" && youthReady(p, c);
// ...and, for each position, your best academy player (any age) even if he isn't there yet: in the depth chart, marked academy.
const acadDepth = (p, c) => !!p && p.acad && (acadOK(p, c) || c.squad.map(P).filter(q => q && q.acad && q.pos === p.pos && !(q.loan && q.loan.from === c.id)).sort((a, b) => b.ovr - a.ovr || a.id - b.id)[0] === p);
// (1.2.188) Academy players you've added to a depth chart yourself, ready or not.
const acadAdded = (p, c, role) => !!p && p.acad && isMine(c) && p.age >= minPlayAge(c) && (role ? ((G.depthX || {})[role] || []).includes(p.id) : Object.values(G.depthX || {}).some(L => L.includes(p.id)));
// (1.2.189) Your academy players are in the depth chart for their own position, ready or not (and wherever you add them).
const acadIn = (p, c, role) => !!p && p.acad && isMine(c) && p.age >= minPlayAge(c) && (p.pos === baseRole(role) || acadAdded(p, c, role));
const clubForm = c => isMine(c) ? (mgr().form || "4-4-2") : c.coach.form;
const baseStyle = c => isMine(c) ? mgr().phil : c.coach.style;
const clubStyle = c => (MATCH_ST && MATCH_ST[c.id]) || baseStyle(c);  // the style for this game (the manager's plan), else his usual one
const clubTac = c => isMine(c) ? mgr().at.tac : c.coach.tac;

/* The manager's pick: the best player for each slot, hardest slots first. A manager who trusts youth gives
   young players with room to grow the benefit of the doubt. */
/* Your depth chart order (Tactics → Depth chart): G.depth[role] lists your players for that position in the order you
   set. Players who join later, or come up from the academy, slot in by their rating there; players who leave drop out. */
/* Only players from that line of the team (defence, midfield, attack) go in a position's depth chart, unless you've
   added one from another line yourself (G.depthX[role]): no strikers at centre-back by default. */
/* (1.2.181) The flanks have their own depth charts: left back, right back, left wing, right wing (one place each in a
   back four or a front three). A player's rating there allows for his foot. */
const SIDE_ROLE = { LB: ["FB", "L"], RB: ["FB", "R"], LW: ["W", "L"], RW: ["W", "R"] };
const baseRole = r => SIDE_ROLE[r] ? SIDE_ROLE[r][0] : r;
const roleSide = r => SIDE_ROLE[r] ? SIDE_ROLE[r][1] : null;
const ROLE_NAME = { LB: "Left back", RB: "Right back", LW: "Left wing", RW: "Right wing" };
const roleName = r => ROLE_NAME[r] || POS_NAME[r];
const depthKey = (slots, i) => { const s = slotSideAt(slots, i); return !s ? slots[i] : slots[i] === "FB" ? (s === "L" ? "LB" : "RB") : (s === "L" ? "LW" : "RW"); };
const depthRating = (p, r) => roleRating(p, baseRole(r)) - sidePen(p, roleSide(r));
const depthRoleOf = p => p.pos === "FB" ? (footOf(p) === "R" ? "RB" : "LB") : p.pos === "W" ? (footOf(p) === "R" ? "RW" : "LW") : p.pos;
// (1.2.190) A position's depth chart holds players of that position, and anyone you've added to it yourself.
const depthLine = (p, role) => p.pos === baseRole(role) || ((G.depthX || {})[role] || []).includes(p.id);
// (1.2.192) Available for a position: in its depth chart (his own position, or you added him), academy lads included.
const depthOK = (p, c, role) => !!p && (role === "GK") === (p.pos === "GK") && depthLine(p, role) && (!p.acad || acadOK(p, c) || acadIn(p, c, role));
/* (1.2.485) Depth chart order: by shown rating there, and between two on the same rating the one with more potential
   (your staff's estimate) goes first. Negative when a goes above b. */
const potMid = p => { const e = potEstimate(p); return (e[0] + e[1]) / 2; };
const depthCmp = role => (a, b) => r20(depthRating(b, role)) - r20(depthRating(a, role)) || potMid(b) - potMid(a) || depthRating(b, role) - depthRating(a, role);
/* (1.2.515) Your own order (arrows, best XI, the manager's redo) is never re-sorted for you. Where someone in it
   should be higher on what you can see (shown rating there, then potential), the depth chart says so and you get an
   inbox note: each entry is a player and the top-most one above him he should go above. */
const potSeen = p => { const e = potEstimate(p); return r20(e[0]) + r20(e[1]); };
const seenCmp = role => (a, b) => r20(depthRating(b, role)) - r20(depthRating(a, role)) || potSeen(b) - potSeen(a);
/* (1.2.521) A move you've hidden from the alert stays quiet (and off the depth chart) for 4 weeks. */
const dsKey = (role, pid, qid) => role + ":" + pid + ">" + qid;
/* (1.2.522) or until either player's shown rating there or potential estimate changes */
const dSig = (role, pid, qid) => [pid, qid].map(id => { const p = G.players[id]; if (!p) return "x"; const v = potEstimate(p); return r20(depthRating(p, role)) + "/" + r20(v[0]) + "-" + r20(v[1]); }).join("|");
const dSnoozed = (role, pid, qid) => { const k = dsKey(role, pid, qid); return ((G.dsz || {})[k] || 0) > 0 || (!!(G.dszU || {})[k] && G.dszU[k] === dSig(role, pid, qid)); };
function depthMoves(role, L) { const cmp = seenCmp(role), Q = L.map(id => G.players[id]).filter(Boolean), out = [];
  Q.forEach((p, j) => { const i = Q.findIndex((q, k) => k < j && cmp(p, q) < 0); if (i >= 0) out.push({ p, q: Q[i] }); }); return out; }
function depthSync(c, role) {
  const L = (G.depth || {})[role]; if (!L) return null;
  const ok = p => p && p.club === c.id && (role === "GK") === (p.pos === "GK") && depthLine(p, role) && !(p.loan && p.loan.from === c.id) && (!p.acad || acadOK(p, c) || acadIn(p, c, role));
  const keep = L.filter(id => ok(G.players[id]));
  const cmp = depthCmp(role);
  for (const p of c.squad.map(P).filter(p => ok(p) && !keep.includes(p.id)).sort(cmp)) {
    const at = keep.findIndex(id => cmp(p, G.players[id]) < 0); keep.splice(at < 0 ? keep.length : at, 0, p.id);
  }
  return (G.depth[role] = keep);
}
/* Academy players: the manager picks one he thinks is ready (close to the standard in his position). He's readier to
   do it in a domestic cup tie or against a clearly weaker side, where an academy player gets a real chance (more so
   for a youth-minded manager); in big games (Europe, play-offs) and against equals he sticks with the seniors. */
function easyGame(c, ctx) {
  if (!ctx || !ctx.opp) return false; if (ctx.kind === "cup") return true; if (ctx.kind === "big") return false;
  const xi = q => avg(q.squad.map(P).filter(p => p && !p.acad && !p.inj).sort((a, b) => b.ovr - a.ovr).slice(0, 11).map(p => p.ovr));
  return xi(ctx.opp) <= xi(c) - 3;
}
/* Minutes targets: from his player card you tell the manager how many minutes a player should get this season (for
   his development). The manager keeps him on pace through the season: behind and he comes off the bench first; he
   starts only when the bench can't get him there (minStart, 1.2.132). Starts and sub appearances both count. */
const MIN_TARGETS = [0, 450, 900, 1350, 1800, 2250, 2700, 3150];
const seasonFrac = () => G.phase === "season" ? clamp(G.week / (SEASON_WEEKS - 2), 0, 1) : G.phase === "playoffs" ? 1 : 0;
const minBehind = p => p.minT && p.club === G.club ? p.minT * seasonFrac() - ((p.s && p.s.min) || 0) : 0;
/* (1.2.132-133) He starts only when he's behind pace and coming off the bench can't get him there: what he still needs is more than about 20
   minutes a game for the league games left. (A keeper can't come off the bench: he starts a game or more behind pace.) */
const SUB_MIN = 20;
const minStart = p => { if (!p.minT || p.club !== G.club) return false; const got = (p.s && p.s.min) || 0; if (got >= p.minT) return false;
  if (p.pos === "GK") return minBehind(p) >= 90;
  const left = G.phase === "season" ? Math.max(0, SEASON_WEEKS - 2 - G.week) : G.phase === "playoffs" ? 0 : SEASON_WEEKS - 2;
  return minBehind(p) > 0 && p.minT - got > left * SUB_MIN; };  // ...and only while he's behind pace (ahead of it, he waits)
// (1.2.144) The sharpness below which a manager starts resting players: about 80% for a creature of habit, 94% for a big rotator.
const restAt = c => 80 + clamp((isMine(c) ? rotOf(staffOf("manager")) : (c.coach && c.coach.rot) || 50) / 100, 0, 1) * 14;
function pickXI(c, noForce, ctx) {
  const slots = FORMS[clubForm(c)], youth = isMine(c) ? mgr().focus === "youth" : false, easy = easyGame(c, ctx);
  const acadMin = TIER_LVL[c.tier] - (easy ? 10 : 6) - (youth ? 2 : 0) - (embargoed(c) ? 4 : 0), acadB = !easy ? 0 : (ctx.kind === "cup" ? 8 : 5) + (youth ? 2 : 0);
  // Your instruction: in the lesser cup games, give your high-potential youngsters (21 or under, potential well above
  // their rating) the games: academy lads included.
  const yc = isMine(c) && ctx && !ctx.noYc && ((G.youthCups && ctx.lesser) || (G.ytie && ctx.opp && G.ytie.opp === ctx.opp.id && G.ytie.w === G.week && G.ytie.y === G.year));
  // (1.2.216) Only while still short there: once your depth chart has enough fit players, the cover no longer applies.
  const cov = isMine(c) && !(ctx && ctx.coverOff) && G.cover ? Object.fromEntries(Object.entries(G.cover).filter(([pos]) => naturalFit(c, pos).length < slots.filter(s => s === pos).length)) : {};
  /* (1.2.613) the academy cover is whoever is best there now (rating, then potential), not the lad named when it was asked */
  for (const [pos, v] of Object.entries(cov)) if (v.ans === "acad") { const k = (v.pids || [v.pid]).length, best = c.squad.map(P).filter(p => p && p.acad && p.pos === pos && p.age >= minPlayAge(c) && avail(p) && !(p.loan && p.loan.from === c.id)).sort(depthCmp(pos)).slice(0, k).map(p => p.id); if (best.length) { v.pids = best; v.pid = best[0]; } }
  const covId = new Set(Object.values(cov).filter(v => v.ans === "acad").flatMap(v => v.pids || [v.pid]));  // injury cover: your academy pick
  // (1.2.198) At an AI club, a player on strike for a move is left out.
  const pool = c.squad.map(P).filter(p => avail(p) && (isMine(c) || !p.strike) && (!p.acad || p.emerg === absWeek() || (p.age >= minPlayAge(c) && (p.ovr >= acadMin || (yc && p.age <= 21) || covId.has(p.id) || (isMine(c) && p.minT))) || (isMine(c) && (acadDepth(p, c) || p.age >= minPlayAge(c)))) && (!isMine(c) || isReg(p, c)));
  // In an easy game the nudge for academy players goes to the two best of them only (the ones he thinks are nearly ready),
  // and it's worth a point or two on the shown scale: enough to choose a lad over a senior of about his level, never over
  // a clearly better one.
  const acadPick = new Set(acadB ? pool.filter(p => p.acad).sort((a, b) => b.ovr - a.ovr).slice(0, 2).map(p => p.id) : []);
  // Your minutes target: a game or more behind pace and he starts (in his own position, or the same area of the team).
  const minB = isMine(c) && !noForce ? (p, s) => { const b = minBehind(p); return !minStart(p) ? 0 : (s === "GK") !== (p.pos === "GK") ? 0 : !(p.pos === s || POS_LINE[p.pos] === POS_LINE[s]) ? 0 : (p.pos === s ? 350 : POS_LINE[p.pos] === POS_LINE[s] ? 320 : 0) + Math.min(20, Math.max(0, b) / 90 * 5); } : () => 0;  // (1.2.132) once he must start, he starts, like "insist he starts" (a weak lad used to lose out to your depth chart)
  /* Managers know their own players: they pick on ability in each position, prefer a player in his own position (worth
     one point on the 100 scale, about a tenth of a shown point at the top). */
  // A youth-minded manager reads his side on the shown 20-point ratings: a youngster (21 or under) in his own position
  // gets the place over an older player rated the same, and a high-potential one (potential 4+ points above his
  // rating) gets it even a point below. Within the same shown rating the better player still comes first.
  // How much he backs a youngster grows with the potential your staff see in him (their estimate, as on the Squad page):
  // between two lads of the same rating, the one with more to come plays.
  const potGap = new Map(), gapOf = p => { if (!potGap.has(p.id)) { const [a, b] = potEstimate(p); potGap.set(p.id, r20((a + b) / 2) - r20(p.ovr)); } return potGap.get(p.id); };
  const youngFav = p => p.age <= 21 ? (gapOf(p) >= 4 ? 10 + Math.min(gapOf(p), 14) : 6) : 0;
  // ...the five with the most potential (your staff's estimate) who aren't regulars already start, in their own positions where they can.
  const regs = yc ? new Set(pickXI(c, noForce, { ...ctx, lesser: false, noYc: true }).map(o => o.p.id)) : null;
  const ycSet = yc ? new Set(pool.filter(p => p.age <= 21 && gapOf(p) >= 3 && !regs.has(p.id)).sort((a, b) => (potEstimate(b)[0] + potEstimate(b)[1]) - (potEstimate(a)[0] + potEstimate(a)[1])).slice(0, 5).map(p => p.id)) : null;
  const ycB = p => ycSet && ycSet.has(p.id) ? 260 : 0;  // above your depth chart, below "insist he starts"
  // A club that borrows a player agreed to give him games: yours start in their own position nearly every week.
  // Your pick: a player you insist on starts (in his own position if there's a place, otherwise in the same area).
  const forced = isMine(c) && !noForce ? (p, s) => p.force ? (p.pos === s ? 300 : (s === "GK") === (p.pos === "GK") ? (POS_LINE[p.pos] === POS_LINE[s] ? 250 : 0) : 0) : 0 : () => 0;
  // Your depth chart: the higher you've put a player for a position, the stronger his claim to it (below "insist he starts").
  /* (1.2.614) ...and where you haven't set one, the depth chart's own order (shown rating, then potential) counts the
     same: the top of the list starts. */
  const autoL = r => c.squad.map(P).filter(p => p && depthOK(p, c, r) && !(p.loan && p.loan.from === c.id)).sort(depthCmp(r)).map(p => p.id);
  const dl = isMine(c) && !noForce ? Object.fromEntries([...new Set(slots.map((s, i) => depthKey(slots, i)))].map(r => [r, G.depth && G.depth[r] ? depthSync(c, r) : autoL(r)])) : {};
  // (1.2.144) The top places in your order (as many as the formation has there) start when fit and registered: a clear
  // margin over everyone below, so a slightly better-rated or fresher player further down doesn't jump in. Still below
  // "insist he starts", a minutes target, a cup-start instruction and the youngsters in the lesser cups. A tired one
  // (below the manager's resting line, restAt) loses the margin, so he can be rested.
  const nAt = {}; slots.forEach((s, i) => { const k = depthKey(slots, i); nAt[k] = (nAt[k] || 0) + 1; });
  const depthB = (p, s) => { const L = dl[s]; if (!L) return 0; const i = L.indexOf(p.id); return i < 0 ? 0 : Math.max(20, 200 - i * 6) + (i < (nAt[s] || 1) && tired(p) <= 0 ? 50 : 0); };  // ...unless he's tired: the manager may rest him
  const lent = isMine(c) ? forced : (p, s) => p.loan && p.loan.to === c.id ? (p.loan.from === G.club ? (p.pos === s ? 300 : (s === "GK") === (p.pos === "GK") ? (POS_LINE[p.pos] === POS_LINE[s] ? 250 : 200) : 0) : p.pos === s ? 4 : 0) : 0;
  // Tired players get rested: below 85% sharpness a player starts losing his place to a fresh deputy.
  // How readily his manager rotates: a big rotator rests players from about 94% sharpness, a creature of habit not until
  // about 80% (an AI club's coach is middling unless he has his own setting).
  const rot = clamp((isMine(c) ? rotOf(staffOf("manager")) : (c.coach && c.coach.rot) || 50) / 100, 0, 1);  // his own habit, whatever the style
  const tired = p => Math.max(0, 80 + rot * 14 - (p.fit ?? 100)) * (.1 + rot * .5);
  // Your instruction from his player card: he starts the domestic cup games (or the European games) (when fit and registered), ahead of any
  // youth rotation or other pick: in his own position, or failing that in the same area of the team.
  const cupB = isMine(c) && !noForce && (MATCH_CT === "C" || MATCH_CT === "E") ? (p, s) => (MATCH_CT === "C" ? p.cupStart : p.euroStart) ? (p.pos === s ? 5000 : (s === "GK") === (p.pos === "GK") && POS_LINE[p.pos] === POS_LINE[s] ? 4000 : 0) : 0 : () => 0;
  /* (1.2.485) Yours: two on the same shown rating, the one with more potential (your staff's estimate) plays. */
  const pm = new Map(), pot = p => { if (!pm.has(p.id)) pm.set(p.id, potMid(p)); return pm.get(p.id); };
  const rr = isMine(c) ? (p, s, pen = 0) => { const r = roleRating(p, s) - pen; return from20(r20(r)) + pot(p) * .08 + r / 1000; } : roleRating;  /* (1.2.502) what you can see decides: shown rating, then shown potential (enough to outweigh a few points of sharpness) */
  const score = youth
    ? (p, s, pen = 0) => r20((roleRating(p, s) - pen)) * 10 + (isMine(c) ? pot(p) * .08 + (roleRating(p, s) - pen) / 5000 : (roleRating(p, s) - pen) / 50) + (p.pos === s ? 2 + youngFav(p) : 0) - tired(p) * 2.5 + forced(p, s) * 10 + cupB(p, s) * 10  + minB(p, s) * 10 + (acadPick.has(p.id) && p.pos === s ? acadB * 2 : 0) + (p.pos === s ? ycB(p) * 10 : 0) + (covId.has(p.id) && cov[s] && (cov[s].pids || [cov[s].pid]).includes(p.id) ? 2600 : 0) + (p.id % 7) * .0001
    : (p, s, pen = 0) => rr(p, s, pen) + (p.pos === s && !isMine(c) ? 1 : 0) + lent(p, s) + cupB(p, s)  + minB(p, s) - tired(p) + (acadPick.has(p.id) && p.pos === s ? acadB : 0) + (p.pos === s ? ycB(p) * 5 : 0) + (covId.has(p.id) && cov[s] && (cov[s].pids || [cov[s].pid]).includes(p.id) ? 1300 : 0) + (p.id % 7) * .0001;
  // (1.2.178) ...less a little for a full-back or winger on his wrong side
  // (1.2.190) Yours play in their own positions (or where you've added them to the depth chart): someone else only when
  // there's no one of that position to play.
  // (1.2.192) Yours are picked for a position only from its depth chart (his own position, or where you've added him):
  // anyone else only if no one in it can play.
  const ownB = isMine(c) ? (p, i) => depthOK(p, c, depthKey(slots, i)) ? 0 : -1e6 : () => 0;
  /* (1.2.613) yours: the wrong-side penalty comes off before the rating is rounded, as the depth chart shows it */
  const sc = isMine(c) ? (p, i) => { const pen = sidePen(p, slotSideAt(slots, i)); return score(p, slots[i], pen) + ownB(p, i) + depthB(p, depthKey(slots, i)) * (youth ? 10 : 1) - pen * .001; }
    : (p, i) => score(p, slots[i]) + ownB(p, i) + depthB(p, depthKey(slots, i)) - sidePen(p, slotSideAt(slots, i));  // (1.2.181) your depth chart for this side
  // The strongest player-position pairs first, across the whole formation (not slot by slot)...
  const pairs = [];
  for (let i = 0; i < slots.length; i++) for (const p of pool) pairs.push([sc(p, i), i, p]);
  pairs.sort((a, b) => b[0] - a[0]);
  const out = Array(11).fill(null), used = new Set();
  for (const [, i, p] of pairs) { if (out[i] || used.has(p.id)) continue; out[i] = p; used.add(p.id); }
  // ...then swap players between positions, and with the bench, while it makes the side better.
  for (let pass = 0, better = true; better && pass < 8; pass++) {
    better = false;
    for (let a = 0; a < 11; a++) for (let b = a + 1; b < 11; b++) {
      const pa = out[a], pb = out[b]; if (!pa || !pb) continue;
      if (sc(pa, b) + sc(pb, a) > sc(pa, a) + sc(pb, b) + 1e-9) { out[a] = pb; out[b] = pa; better = true; }
    }
    for (let a = 0; a < 11; a++) for (const q of pool) {
      if (used.has(q.id)) continue;
      if (!out[a] || sc(q, a) > sc(out[a], a) + 1e-9) { if (out[a]) used.delete(out[a].id); out[a] = q; used.add(q.id); better = true; }
    }
  }
  // (1.2.313) Your order is kept down the list too: a player never starts ahead of a fit, fresh, registered player you've
  // listed above him for that position who's left on the bench (unless something you've set, such as insisting he
  // starts, a minutes target or a cup start, picked him). Matters when the top place starts somewhere else.
  if (isMine(c) && !noForce) for (let a = 0; a < 11; a++) {
    const cur = out[a], k = depthKey(slots, a), L = dl[k], s = slots[a]; if (!cur || !L) continue;
    if (forced(cur, s) || minB(cur, s) || cupB(cur, s) || ycB(cur) || covId.has(cur.id) || (acadPick.has(cur.id) && acadB)) continue;
    const ci = L.indexOf(cur.id); if (ci <= 0) continue;
    const q = L.slice(0, ci).map(P).find(q => q && !used.has(q.id) && pool.includes(q) && depthOK(q, c, k) && tired(q) <= 0);
    if (q) { used.delete(cur.id); out[a] = q; used.add(q.id); }
  }
  return out.map((p, i) => p ? { p, slot: slots[i], i } : null).filter(Boolean);
}
/* Style fit: how far the XI's style attributes sit above their own average. +1 is a squad built for the style,
   -1 one that can't play it. */
function styleFit(xi, style) {
  const keys = STYLES[style].keys, f = [];
  for (const { p } of xi) { if (p.pos === "GK") continue; const all = avg(OUT_KEYS.map(k => p.at[k])); f.push(avg(keys.map(k => p.at[k])) - all); }
  return clamp(avg(f) / 6, -1, 1);
}
/* How the eleven's types fit together: partnerships that click (a stopper with a covering defender, a big man with a
   little man, a playmaker with a ball-winner to mind him) and ones that don't (two ball-playing centre-backs with nobody
   to win a header, a midfield of passers with nobody to win it back, nobody to score the goals). Each is worth a little
   in attack or defence; together at most a little over half as much as morale. Returns { atk, def, good: [...], bad: [...] }. */
/* ---------- how the types fit together ----------
   For each type: the styles it suits (+) or doesn't (-), the teammates it clicks with (w) and clashes with (x). Pairings
   run both ways (one side listing it is enough). Attackers pair with attackers and midfielders; defenders and keepers with
   defenders and midfielders; midfielders with everyone. */
const CHEM_T = {
  POA: ["+possession +wing -press -counter -defensive", "TM DLF CRE DRB DW WPM PM BC", "POA SHS WW IF DES DLP"],
  TM: ["+direct +wing -possession -press -counter", "POA RIB SHS DW B2B", "TM DLF DRB IF PM DLP DES"],
  RIB: ["+press +counter +direct -possession -defensive", "TM DLF CRE WPM DW PM BC DLP", "RIB DRB WW"],
  DLF: ["+possession +counter +press -direct -wing", "RIB POA SHS IF B2B BC DES", "TM DLF CRE DW"],
  CRE: ["+possession +counter -direct -defensive", "POA RIB SHS IF DW WW BW B2B ANC DES", "DLF WPM PM"],
  SHS: ["+counter +direct +wing +press -defensive", "TM DLF CRE DW WPM PM DLP", "POA IF B2B"],
  DRB: ["+possession +counter -press -direct", "POA WW B2B BW DES", "TM RIB DW BC WPM"],
  DW: ["+counter +wing +press -possession", "TM POA RIB CRE SHS PM", "DLF DRB"],
  IF: ["+possession +counter -wing", "DLF CRE BC PM", "TM SHS POA"],
  WPM: ["+possession +wing -press -direct", "POA RIB SHS B2B BW DES", "CRE DRB"],
  TW: ["+possession +wing -press -direct", "POA TM SHS RIB B2B BW DES", "DRB WPM TW"],
  WW: ["+press +defensive -wing", "DRB CRE PM DLP B2B", "POA RIB"],
  B2B: ["+press +direct -possession -defensive", "TM DLF CRE DRB WPM WW PM DLP ANC COV", "SHS BC B2B"],
  PM: ["+possession +counter -direct -defensive", "POA RIB SHS DW IF WW B2B BW ANC BPD IFB DES", "TM CRE PM"],
  BC: ["+counter +press -defensive", "POA RIB DLF IF BW DLP ANC DES", "DRB B2B BC IFB"],
  DLP: ["+possession +counter -press -direct", "RIB SHS WW B2B BC BW DES ANC BPD IFB BPK", "POA TM DLP"],
  DES: ["+press +counter -direct -defensive", "DLF CRE DRB WPM PM DLP BC OFB", "POA TM DES BW ANC"],
  BW: ["+press +counter", "CRE DRB WPM PM DLP BC OFB BPD", "BW DES"],
  ANC: ["+direct +defensive -press", "CRE PM DLP B2B BC OFB SS CMD", "ANC DES"],
  OFB: ["+press +wing -defensive", "BW ANC DES DFB COV SS", ""],
  DFB: ["+counter +defensive -wing", "OFB", "DFB"],
  IFB: ["+possession -direct -wing", "PM DLP BPD BPK", "SS BC IFB"],
  STP: ["+press +defensive", "COV BPD", ""],
  AER: ["+direct +defensive -possession -press", "BPD COV", "BPK CMD"],
  BPD: ["+possession +wing -direct", "AER STP PM DLP BW IFB BPK CMD", "SS"],
  COV: ["+press +counter -defensive -direct", "STP AER OFB B2B CMD", ""],
  SS: ["+counter +defensive -press", "OFB ANC", "BPD IFB"],
  BPK: ["+possession +press -direct", "BPD IFB DLP", "AER"],
  CMD: ["+direct +defensive -possession", "BPD COV ANC", "AER"],
};
const CHEM_STYLE = {}, CHEM_PAIR = {};
for (const [k, [st, w, x]] of Object.entries(CHEM_T)) {
  CHEM_STYLE[k] = Object.fromEntries(st.split(" ").filter(Boolean).map(t => [t.slice(1), t[0] === "+" ? 1 : -1]));
  for (const [list, v] of [[w, 1], [x, -1]]) for (const o of list.split(" ").filter(Boolean)) { CHEM_PAIR[k + "|" + o] = v; CHEM_PAIR[o + "|" + k] = v; }
}
const ARCH_NAME = Object.fromEntries(Object.values(ARCHETYPES).flat().map(a => [a[3], a[0]]));
const CREATORS = ["PM", "DLP", "CRE", "WPM", "TW", "DLF", "IFB"], WINNERS = ["BW", "ANC", "B2B", "DES"], SCORERS = ["POA", "RIB", "SHS", "IF", "TM"];
const SLOT_LINE = { GK: 0, CB: 1, FB: 1, DM: 2, CM: 2, AM: 3, W: 3, ST: 3 }, ATK_SHARE = [0, 0, .5, 1];
const ringLine = slot => SLOT_LINE[slot] === 3 ? "att" : SLOT_LINE[slot] === 2 ? "mid" : "def";
// how close two players are: the same position counts most, the same line next, then the line next to it
const pairW = (a, b) => a === b ? .5 : SLOT_LINE[a] === SLOT_LINE[b] ? .35 : Math.abs(SLOT_LINE[a] - SLOT_LINE[b]) === 1 ? .25 : .15;
/* How the eleven fit together, playing a given style. Team effect: { atk, def, good, bad } (at most +-2.5 each); per
   player, the ring on the tactics board: seg[pid] = { tl, tr, br, st }: an attacker's top left is the other attackers, a
   defender's (or the keeper's) the other defenders, top right the midfielders; a midfielder's top left the attackers, top
   right the midfielders, bottom right the defence; st the style. */
/* (1.2.178) Sides. Every player has a stronger side: most are right-sided, about two in five full-backs and wingers
   left-sided, and a few are happy on either. In a formation the first full-back (and the first winger) plays on the left.
   On the wrong flank a full-back or winger plays a little below his rating (4 on the 100 scale, under a shown point). */
// (1.2.182) Kept once worked out, so a retrained player keeps his foot.
const footOf = p => { if (p.foot) return p.foot; const h = ((p.id + 7) * 2654435761 >>> 0) % 100, wide = p.pos === "FB" || p.pos === "W"; return (p.foot = h < (wide ? 40 : 22) ? "L" : h < (wide ? 88 : 92) ? "R" : "B"); };
const FOOT_NAME = { L: "Left-footed", R: "Right-footed", B: "Two-footed" };
const WIDE_SLOT = s => s === "FB" || s === "W";
const slotSideAt = (slots, i) => WIDE_SLOT(slots[i]) ? (slots.slice(0, i).includes(slots[i]) ? "R" : "L") : null;
function xiSides(xi) { const m = new Map(), seen = {};
  xi.map((o, k) => [o, o.i ?? k]).sort((a, b) => a[1] - b[1]).forEach(([o]) => { if (WIDE_SLOT(o.slot)) { m.set(o, seen[o.slot] ? "R" : "L"); seen[o.slot] = 1; } }); return m; }
/* (1.2.354) Which lane each of the eleven plays in (L, C or R): full-backs and wingers by flank; two of a central
   position split left and right, three go left, middle and right. */
function xiLanes(xi) { const m = new Map(), sd = xiSides(xi), by = {};
  xi.map((o, k) => [o, o.i ?? k]).sort((a, b) => a[1] - b[1]).forEach(([o]) => (by[o.slot] ||= []).push(o));
  for (const o of xi) { if (sd.get(o)) { m.set(o, sd.get(o)); continue; } const g = by[o.slot], x = (g.indexOf(o) + .5) / g.length; m.set(o, x < .4 ? "L" : x > .6 ? "R" : "C"); }
  return m; }
const sidePen = (p, side) => side && footOf(p) !== "B" && footOf(p) !== side ? 4 : 0;
/* Flank partnerships: a full-back and the winger on his side. Clicks: an overlapping full-back outside an inside forward
   (or behind a winger who covers or passes), a defensive or inverted full-back behind a winger who holds the width.
   Clashes: two attack-minded players on one flank leave it exposed; two who both come inside leave it empty. */
const FLANK = {}; for (const [a, b, v] of [["OFB", "IF", 1], ["OFB", "WW", 1], ["OFB", "WPM", 1], ["DFB", "DW", 1], ["DFB", "TW", 1], ["IFB", "DW", 1], ["IFB", "TW", 1],
  ["OFB", "DW", -1], ["OFB", "TW", -1], ["IFB", "IF", -1], ["DFB", "WW", -1]]) { FLANK[a + "|" + b] = v; FLANK[b + "|" + a] = v; }
function archChem(xi, style) {
  const sd = xiSides(xi), n = {}, A = xi.map(o => ({ ...o, a: archetypeAt(o.p, o.slot), side: sd.get(o) })), seg = {}; for (const o of A) if (o.a) n[o.a[3]] = (n[o.a[3]] || 0) + 1;
  const has = (...k) => k.reduce((s, x) => s + (n[x] || 0), 0), lab = o => `${o.p.name.split(" ").slice(-1)[0]} (${o.a[0].toLowerCase()})`;
  let atk = 0, def = 0; const good = [], bad = [], seen = new Set();
  for (const o of A) seg[o.p.id] = { tl: 0, tr: 0, br: 0, st: 0, mid: ringLine(o.slot) === "mid", why: [] };
  const split = (v, ...slots) => { const s = avg(slots.map(x => ATK_SHARE[SLOT_LINE[x]])); atk += v * s; def += v * (1 - s) * .67; };  // the back line has more pairings: each counts a little less
  const mark = (o, q, v, t) => { const L = ringLine(o.slot), OL = ringLine(q.slot), s = seg[o.p.id];
    const k = L === "mid" ? { att: "tl", mid: "tr", def: "br" }[OL] : OL === "mid" ? "tr" : OL === L ? "tl" : null; if (k) s[k] += v; s.why.push([v > 0, t]); };
  // pairs
  for (let x = 0; x < A.length; x++) for (let y = x + 1; y < A.length; y++) { const p = A[x], q = A[y]; if (!p.a || !q.a) continue;
    const kp = p.a[3], kq = q.a[3];
    // (1.2.178) A full-back and a winger only pair up on the same flank
    if (WIDE_SLOT(p.slot) && WIDE_SLOT(q.slot) && p.slot !== q.slot) { const fv = FLANK[kp + "|" + kq]; if (!fv || p.side !== q.side) continue;
      const side = p.side === "L" ? "left" : "right", t = `${lab(p)} and ${lab(q)}${fv > 0 ? " click" : " clash"} on the ${side}`;
      // on the ring with his own line
      for (const o of [p, q]) { seg[o.p.id].tl += fv; seg[o.p.id].why.push([fv > 0, t]); } split(fv * .35, p.slot, q.slot); (fv > 0 ? good : bad).push(t); continue; }
    const v = CHEM_PAIR[kp + "|" + kq]; if (!v) continue;
    // A pairing is open to the lines that work together: attackers don't pair with defenders or the keeper.
    if (Math.abs(SLOT_LINE[p.slot] - SLOT_LINE[q.slot]) > 1 && !(Math.min(SLOT_LINE[p.slot], SLOT_LINE[q.slot]) === 0 && Math.max(SLOT_LINE[p.slot], SLOT_LINE[q.slot]) === 2)) continue;
    const t = `${lab(p)} and ${lab(q)}${v > 0 ? " click" : " clash"}`, key = [kp, kq].sort().join("|");
    mark(p, q, v, t); mark(q, p, v, t); if (seen.has(key)) continue; seen.add(key); split(v * pairW(p.slot, q.slot), p.slot, q.slot); (v > 0 ? good : bad).push(t); }
  // pairings that only clash when something's missing
  const mids = A.filter(o => ringLine(o.slot) === "mid" && o.a).map(o => o.a[3]), pms = mids.filter(m => m === "PM" || m === "DLP").length;
  const cond = (o, k, t, w) => { const s = seg[o.p.id]; s[k]--; s.why.push([false, t]); if (seen.has(t)) return; seen.add(t); split(-w, o.slot); bad.push(t); };
  const twin = k => A.filter(o => o.a && o.a[3] === k);
  for (const o of A) { if (!o.a) continue; const k = o.a[3];
    if ((k === "POA" || k === "RIB") && !mids.some(m => ["PM", "DLP", "BC"].includes(m))) cond(o, "tr", "No passer in midfield to supply the strikers", .25);
    if ((k === "DLF" || k === "WPM") && pms >= 2) cond(o, "tr", `Two playmakers in midfield crowd the ${o.a[0].toLowerCase()}`, .25);
    const sv = style && (CHEM_STYLE[k] || {})[style]; if (sv) { seg[o.p.id].st = sv; split(sv * .15, o.slot); seg[o.p.id].why.push([sv > 0, `${sv > 0 ? "Suits" : "Doesn't suit"} ${STYLES[style].l.toLowerCase()}`]); } }
  const pairRule = (k, ok, t) => { const tw = twin(k); if (tw.length >= 2 && !ok) for (const o of tw) cond(o, "tl", t, .35); };
  pairRule("OFB", has("BW", "ANC", "DFB"), "Both full-backs bomb on with nobody holding: exposed on the break");
  pairRule("STP", has("COV"), "Two stoppers: both step out, nobody covering");
  pairRule("AER", has("COV"), "Two aerial centre-backs with no cover: beaten for pace");
  pairRule("BPD", has("STP", "AER"), "Two ball-playing centre-backs: nobody to win a header or a duel");
  pairRule("COV", has("AER"), "Two covering defenders: nobody good in the air");
  for (const o of twin("BPK")) if (!has("BPD", "IFB")) cond(o, "tl", "A ball-playing keeper with nobody to pass to", .25);
  // the side as a whole
  const add = (a, d, t) => { atk += a; def += d; bad.push(t); }, cr = has(...CREATORS), win = has(...WINNERS);
  if (!has("AER", "CMD", "TM", "ANC")) add(0, -.4, "Weak in the air: nobody to deal with crosses and set pieces");
  if (cr >= 2 && !win) add(0, -1, "A side of passers: nobody to win the ball back");
  if (!cr) add(-1, 0, "Nobody to make the pass: no playmaker anywhere in the side");
  if (cr >= 4) add(0, -.4, "Too many playmakers: everyone wants the ball, nobody wants to chase it");
  if (!has(...SCORERS)) add(-.8, 0, "No natural goalscorer in the side");
  return { atk: clamp(atk, -1.1, 1.1), def: clamp(def, -1.1, 1.1), good, bad, seg };
}
/* Formations suit some styles and not others: +1 suits, -1 doesn't. A side in a formation that suits its style scores a
   little more and concedes a little less. */
const FORM_STYLE = {
  "4-4-2": { possession: -1, press: 0, counter: 1, direct: 1, defensive: 1, wing: 1 },
  "4-3-3": { possession: 1, press: 1, counter: 0, direct: -1, defensive: -1, wing: 1 },
  "4-2-3-1": { possession: 1, press: 1, counter: 1, direct: -1, defensive: 0, wing: 0 },
  "3-5-2": { possession: 1, press: 0, counter: 0, direct: 1, defensive: 0, wing: -1 },
  "3-4-3": { possession: 0, press: 1, counter: -1, direct: 0, defensive: -1, wing: 1 },
  "5-3-2": { possession: -1, press: -1, counter: 1, direct: 1, defensive: 1, wing: -1 },
  "4-1-2-1-2 wide": { possession: -1, press: -1, counter: 0, direct: 1, defensive: 0, wing: 1 },  // (1.2.395) wide, but light in the middle
};
const formStyle = (f, s) => (FORM_STYLE[f] || {})[s] || 0;
// How hard each style runs its players: pressing wears them out over a season, sitting deep spares them.
const STYLE_TIRE = { press: 1.25, wing: 1.05, direct: 1, possession: .95, counter: .95, defensive: .9 };
/* How well a player would fit into a side: his type's pairings with the eleven (the lines he'd work with) and with the
   style. Roughly -4 to +4. Used by AI clubs and your head of recruitment when choosing between signings. */
const TF_XI = new Map();
function typeFit(c, p, style) { const t = typeParts(c, p, style); return t ? clamp(t.st * .8 + t.mates, -4, 4) : 0; }
// The two halves of it: his type against the style (-1, 0 or +1), and his pairings with the eleven (roughly -3 to +3).
function typeParts(c, p, style) {
  const a = archetypeOf(p); if (!a) return null; const k = a[3], key = `${G.year}:${G.phase}:${G.week}`;
  let e = TF_XI.get(c.id); if (!e || e.k !== key) { e = { k: key, xi: pickXI(c, true).map(o => ({ slot: o.slot, id: o.p.id, a: archetypeOf(o.p) })) }; TF_XI.set(c.id, e); if (TF_XI.size > 400) TF_XI.clear(); }
  const st = (CHEM_STYLE[k] || {})[style] || 0; let s = 0; const L = SLOT_LINE[p.pos];
  for (const q of e.xi) { if (q.id === p.id || !q.a || q.slot === p.pos && e.xi.filter(x => x.slot === p.pos).length < 2) continue; const v = CHEM_PAIR[k + "|" + q.a[3]]; if (!v) continue;
    const QL = SLOT_LINE[q.slot]; if (Math.abs(L - QL) > 1 && !(Math.min(L, QL) === 0 && Math.max(L, QL) === 2)) continue; s += v * pairW(p.pos, q.slot) * 2; }
  return { st, mates: s };
}
/* An AI manager each summer: if his squad suits another style clearly better than his own, a good tactician is likely to
   change to it (a poor one sticks with what he knows), and he picks a formation that suits the style. */
function aiStyleCheck(c) {
  if (isMine(c) || !c.coach || !c.squad || c.squad.length < 14) return;
  const xi = pickXI(c, true), t = clamp(to20(c.coach.tac || 50), 1, 20);
  const sc = s => styleFit(xi, s) + .12 * xi.reduce((a, o) => { const k = archetypeOf(o.p); return a + (k ? (CHEM_STYLE[k[3]] || {})[s] || 0 : 0); }, 0);
  const cur = c.coach.style, best = Object.keys(STYLES).sort((a, b) => sc(b) - sc(a))[0];
  if (best !== cur && sc(best) - sc(cur) > .35 && R() < t / 20) { c.coach.style = best; G._styleSw = (G._styleSw || 0) + 1;
    if (c.lg === (my() || {}).lg) news(`${c.coach.name} changes ${c.name}'s style to ${STYLES[best].l.toLowerCase()}: it suits ${pr(c.coach, "his")} squad better.`); }
  if (formStyle(c.coach.form, c.coach.style) < 0 || (formStyle(c.coach.form, c.coach.style) === 0 && R() < t / 40)) {
    const fs = Object.keys(FORM_STYLE).filter(f => formStyle(f, c.coach.style) > 0); if (fs.length && R() < .3 + t / 30) c.coach.form = pick(fs); }
}
/* ---------- styles against each other ----------
   +1: the first style has the edge over the second; -1 the second does; "q": the players decide it (whichever side suits
   its own style better). The side with the edge scores more and concedes less; a squad built for its style makes more of
   it. Some matchups make for open games, some for tight ones. */
const MATCHUP = {
  possession: { possession: "q", press: "q", counter: -1, direct: 1, defensive: -1, wing: 1 },
  press: { possession: "q", press: "q", counter: -1, direct: -1, defensive: 1, wing: 1 },
  counter: { possession: 1, press: 1, counter: 0, direct: -1, defensive: -1, wing: 0 },
  direct: { possession: -1, press: 1, counter: 1, direct: 0, defensive: -1, wing: 0 },
  defensive: { possession: 1, press: -1, counter: 1, direct: 1, defensive: 0, wing: -1 },
  wing: { possession: -1, press: -1, counter: 0, direct: 0, defensive: 1, wing: 0 },
};
const MATCHUP_WHY = { "possession|direct": "the long balls never come back", "possession|wing": "the wingers never see the ball", "counter|possession": "caught on the break",
  "defensive|possession": "can't break down the low block", "press|defensive": "pinned in their own half", "press|wing": "the wingers are closed down before they can cross",
  "counter|press": "space in behind the high line", "direct|press": "straight over the press", "defensive|counter": "nothing to counter", "direct|counter": "pinned back fighting for second balls",
  "defensive|direct": "big defenders win every long ball", "wing|defensive": "round the back of the low block", "wing|direct": "the flanks are open against a narrow side",
  "possession|press": "the better footballers", "press|possession": "the better pressers", "possession|possession": "the better footballers", "press|press": "the better pressers" };
const TEMPO = { "press|press": 1.06, "counter|possession": 1.06, "defensive|defensive": .92, "defensive|possession": .92 };
// The edge of style s (fit f) over style o (fit g): +1, 0 or -1.
function styleEdge(s, o, f, g) { const m = MATCHUP[s][o]; if (m !== "q") return m; if (f == null || g == null) return 0; return f - g > .1 ? 1 : g - f > .1 ? -1 : 0; }
/* The manager's plan for a game: his usual style, unless the matchup is against him and he sees it. His tactics (out of
   20) decide how often he spots it, whether he picks the right answer, and how well the side plays a style it isn't
   built for. Returns { st, cost, switched }. */
/* (1.2.355) ...and how the two sides compare (d: our eleven's average rating minus theirs, on the shown 20-point scale).
   A side clearly the better (1.5 or more) backs itself and plays its own game; a little better, it's wary of sitting deep or
   playing on the break against a weaker side (and even a poor tactician won't pick those by mistake); the underdog
   leans towards them.
   (1.2.356) Any better side (half a point or more) now plays its own game, whatever style the change would have been
   to: a change of plan is for a side that's level or the underdog. */
const SIT_BACK = new Set(["defensive", "counter"]);
function matchPlan(c, opp, xi, oxi) {
  const base = baseStyle(c), ob = baseStyle(opp), t = clamp(to20(clubTac(c) || 50), 1, 20), cost = .08 - .07 * (t - 1) / 19;
  const keep = { st: base, cost: 0, switched: false };
  const d = oxi && oxi.length ? to20(avg(xi.map(o => o.p.ovr))) - to20(avg(oxi.map(o => o.p.ovr))) : 0;
  if (d >= .5 || styleEdge(base, ob) >= 0 || R() > .95 * (t - 1) / 19) return keep;
  const val = s => styleEdge(s, ob) + styleFit(xi, s) * .5 - (s === base ? 0 : cost * 6) - (SIT_BACK.has(s) ? .25 * d : 0);
  const others = Object.keys(STYLES).filter(s => s !== base);
  let pickS = others.sort((a, b) => val(b) - val(a))[0];
  const wrong = Math.max(0, (16 - t) / 11 * .4), pool = d > .5 ? others.filter(s => !SIT_BACK.has(s)) : others;
  if (R() < wrong && pool.length) pickS = pick(pool); else if (val(pickS) <= val(base)) return keep;
  return { st: pickS, cost, switched: true };
}
/* (1.2.342) The shape of a formation. Team strength is an average over the eleven, so on its own a side with four
   forwards attacked no harder than one with two (and, needing its second-best winger and striker, came out weaker:
   the 4-4-2 was the worst formation in the game). Now the more of the side's weight is up front, the more it attacks
   and the less it defends, and the other way round. Wing-backs (the outside men in a back three with no full-backs
   behind them: 3-5-2, 3-4-3) attack more than full-backs. */
const WB_FORMS = new Set(["3-5-2", "3-4-3"]), WB_W = [.55, .45, .5];
const slotW = (slot, form) => slot === "FB" && WB_FORMS.has(form) ? WB_W : SLOT_W[slot];
const SHAPE_K = .6, SHAPE = (() => { const t = {}; for (const [f, sl] of Object.entries(FORMS)) t[f] = [0, 2].map(k => sl.reduce((s, x) => s + slotW(x, f)[k], 0));
  const ma = avg(Object.values(t).map(v => v[0])), md = avg(Object.values(t).map(v => v[1]));
  for (const f in t) t[f] = [SHAPE_K * (t[f][0] - ma), SHAPE_K * (t[f][1] - md)]; return t; })();
function teamPower(c, xi) {
  let a = 0, m = 0, d = 0, wa = 0, wm = 0, wd = 0;
  const sd = xiSides(xi), form = clubForm(c);
  for (const o of xi) { const { p, slot } = o, r = roleRating(p, slot) - sidePen(p, sd.get(o)) - (unsettledNow(p) ? 3 : 0) - (hsNow(p) ? 2.5 : 0) - (p.low > 0 ? 2 : 0) - Math.max(0, 85 - (p.fit ?? 100)) * .08, w = slotW(slot, form); a += r * w[0]; m += r * w[1]; d += r * w[2]; wa += w[0]; wm += w[1]; wd += w[2]; }
  const missing = 11 - xi.length;  // a side short of players is badly weakened
  const A = a / (wa || 1), M = m / (wm || 1), D = d / (wd || 1);
  const morale = ((isMine(c) ? c.morale : 55) - 55) / 15;  // about +-3
  const tac = (clubTac(c) - 50) / 20 + prepBonus(c);  // about +-2.5, plus pre-season sharpness or rust
  const ch = archChem(xi, clubStyle(c));
  const sh = SHAPE[form] || [0, 0];
  return { atk: .65 * A + .35 * M + morale + tac + ch.atk + sh[0] - missing * 4, def: .7 * D + .3 * M + morale + tac + ch.def + sh[1] - missing * 4 };
}
function poisson(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= R(); } while (p > L); return k - 1; }
/* (1.2.342) Who gets the chances, by style and formation. Each style shares out the shots (and goals) and the final
   balls (and assists) its own way: possession through the middle, wing play down the flanks and onto heads, direct
   balls from the back to the striker, the counter through the wingers and the forwards. q: how good the chances are
   (possession and the counter make fewer, better ones; pressing and direct play more, scrappier ones: about the same
   expected goals either way). head: the share of the other shots that are headers. */
const STYLE_CH = {
  possession: { sh: { CM: 1.3, AM: 1.3, DM: 1.2, ST: .85 }, kp: { CM: 1.35, DM: 1.4, AM: 1.2, FB: .9, W: .85, ST: .8 }, head: .13, q: 1.15 },
  press: { sh: { AM: 1.2, W: 1.15, CM: 1.15, DM: 1.1 }, kp: { AM: 1.15, W: 1.15, CM: 1.1, ST: 1.2, CB: .8 }, head: .17, q: .92 },
  counter: { sh: { ST: 1.15, W: 1.3, AM: 1.1, CM: .75, DM: .7, CB: .8, FB: .8 }, kp: { W: 1.35, AM: 1.2, ST: 1.3, CM: .85, FB: .85, DM: .8 }, head: .13, q: 1.15 },
  direct: { sh: { ST: 1.3, CB: 1.05, CM: .8, AM: .85, W: .85 }, kp: { CB: 1.8, DM: 1.2, FB: 1.2, ST: 1.6, AM: .75, W: .85, CM: .9, GK: 3 }, head: .32, q: .9 },
  defensive: { sh: { ST: 1.2, CB: 1, CM: .85, AM: .9, FB: .7 }, kp: { W: 1.15, ST: 1.25, FB: .8, CM: .9 }, head: .26, q: 1.03 },
  wing: { sh: { ST: 1.15, W: 1.2, CM: .8, AM: .8, DM: .8 }, kp: { FB: 1.7, W: 1.45, CM: .75, AM: .8, DM: .8 }, head: .34, q: 1 },
};
// ...and the formation's own lean: wing-backs get forward, two strikers feed off each other, a lone striker is fed.
// (1.2.343) Two strikers share the goals (no pair should take 70-80% of a side's goals, as they did), and with no
// wingers the midfielders get forward to score more: a strike pair now takes about 55-60%.
const FORM_CH = {
  "4-4-2": { sh: { ST: .85, CM: 1.2 }, kp: { ST: 1.25, W: 1.1 }, head: .04 },
  "4-3-3": { sh: { W: 1.1 }, kp: { W: 1.05 } },
  "4-2-3-1": { sh: { AM: 1.15 }, kp: { AM: 1.1 } },
  "4-1-2-1-2": { sh: { ST: .7, CM: 1.5, AM: 1.3, DM: 1.3 }, kp: { ST: 1.2, AM: 1.1, FB: 1.15 } },
  "4-1-2-1-2 wide": { sh: { ST: .75, AM: 1.3, W: 1.1, DM: 1.2 }, kp: { W: 1.15, ST: 1.2, AM: 1.1 } },
  "3-5-2": { sh: { ST: .6, CM: 1.7, DM: 1.5, FB: 2.2 }, kp: { FB: 1.35, ST: 1.15 }, head: .02 },
  "3-4-3": { sh: { FB: 1.5 }, kp: { FB: 1.3 } },
  "5-3-2": { sh: { ST: .6, CM: 1.8, DM: 1.5, FB: 1.3 }, kp: { FB: .9, ST: 1.15, CM: 1.1 } },
};
const CH_MODS = {}, chMod = (st, f) => CH_MODS[st + "|" + f] ||= (() => { const S = STYLE_CH[st] || {}, F = FORM_CH[f] || {}, m = (k, sl) => ((S[k] || {})[sl] ?? 1) * ((F[k] || {})[sl] ?? 1);
  const o = { sh: {}, kp: {}, head: clamp((S.head ?? .2) + (F.head || 0), .08, .45), q: S.q || 1 }; for (const sl of Object.keys(SLOT_W)) { o.sh[sl] = m("sh", sl); o.kp[sl] = m("kp", sl); } return o; })();
const chModOf = c => chMod(clubStyle(c), clubForm(c));
function scorer(xi, kind, md) {
  const w0 = kind === "g" ? { ST: 5, W: 3, AM: 3, CM: 1.3, DM: .5, FB: .5, CB: .7, GK: 0 } : { ST: 1.5, W: 3, AM: 3.5, CM: 2.5, DM: 1, FB: 1.5, CB: .4, GK: .05 };
  const w = md ? Object.fromEntries(Object.entries(w0).map(([k, v]) => [k, v * md[kind === "g" ? "sh" : "kp"][k]])) : w0;
  const k = kind === "g" ? "fin" : "pas";
  if (!xi.length) return null;
  // (1.2.340) Finishing counts less steeply (to the power 1.5, was 2), and no one player takes more than about 35% of
  // his side's goals or assists: a star in a weak team was scoring 60-70 a season, over 40% of his side's goals.
  // The real record share is around 40%; most top scorers get a quarter to a third.
  const ws = xi.map(o => w[o.slot] * Math.pow((o.p.at[k] || 30) / 50, 1.5)), tot = ws.reduce((a, b) => a + b, 0);
  const capped = ws.map(v => Math.min(v, .35 / .65 * (tot - v)));
  let r = R() * capped.reduce((a, b) => a + b, 0); for (let i = 0; i < xi.length; i++) if ((r -= capped[i]) < 0) return xi[i].p;
  return xi[xi.length - 1].p;
}
/* A side that can't field eleven (everyone sold, injured or suspended) signs trialists from the free agents to make up
   the numbers, so a match is never played a man short by accident. Only your club can end up here. */
// An emergency short contract: part of his rate at this club, never more than about the division's typical wage.
const emergencyWage = (p, c, k) => Math.max(1000, Math.round(Math.min(marketWage(p.ovr, c.tier) * k, marketWage(TIER_LVL[c.tier], c.tier) * 1.2) / 100) * 100);
function emergencyXI(c) {
  // (1.2.136) Academy only: no trialists. Academy lads (15 and over) make up the numbers, and an outfield player goes in goal if he must.
  if (G.acadOnly && isMine(c)) { const need = 11 - pickXI(c).length; if (need <= 0) return;
    const kids = c.squad.map(P).filter(p => p && p.acad && avail(p) && p.age >= 15 && p.emerg !== absWeek()).sort((a, b) => b.ovr - a.ovr).slice(0, need);
    for (const p of kids) p.emerg = absWeek();
    if (kids.length) news(`${c.name} couldn't field eleven: ${kids.map(p => p.name).join(", ")} step up from the academy for the game.`, true); return; }
  // No fit keeper: the club signs one from the free agents for the match (and beyond, on a short contract).
  if (!c.squad.some(id => P(id).pos === "GK" && avail(P(id)) && (!P(id).acad || P(id).age >= 17) && isReg(P(id), c))) {
    // The free-agent keeper nearest the club's own level (not the best one going), on an emergency wage.
    const gk = G.fa.map(P).filter(p => p && p.pos === "GK" && p.age <= 36).sort((a, b) => Math.abs(a.ovr - TIER_LVL[c.tier]) - Math.abs(b.ovr - TIER_LVL[c.tier]))[0];
    if (gk) { logMove("in", gk, { club: "Free agent", fee: 0, wage: 0, by: "emergency" }); moveTo(gk, c); registerNew(gk, c, true); gk.wage = emergencyWage(gk, c, .6); gk.yrs = 1; news(`With no fit goalkeeper, ${c.name} sign ${gk.name} from the free agents on a short contract.`, true); }
  }
  const need = 11 - pickXI(c).length; if (need <= 0) return;
  const fa = G.fa.map(P).filter(p => p && p.age <= 34).sort((a, b) => a.wage - b.wage);
  for (const p of fa.slice(0, need)) { logMove("in", p, { club: "Free agent", fee: 0, wage: 0, by: "emergency" }); moveTo(p, c); registerNew(p, c, true); p.wage = emergencyWage(p, c, .5); p.yrs = 1; if (isMine(c)) (G.newSign ||= []).unshift({ pid: p.id, by: "emergency", fee: 0, wage: p.wage, from: "free agency", fromId: null, lastApp: (p.s || {}).app || 0, lastG: (p.s || {}).g || 0, lastA: (p.s || {}).a || 0, statL: "This season", y: G.year, w: whenLabel() }); }
  news(`${c.name} couldn't field eleven players: ${Math.min(need, fa.length)} trialist${need > 1 ? "s" : ""} from the free agents sign short contracts to make up the side.`, true);
}
/* ---------- cards and suspensions (1.2.154) ----------
   A booking: about one in eight starters a game (a centre-back or holding midfielder more, a keeper rarely); five
   yellows in a season is a one-game ban, ten two games, fifteen three. A red: a straight one about once in 250 starts
   (three games), or a second yellow (one game). A player's aggression scales all of it. Bans are served in the club's next competitive games. */
// (1.2.346) About a quarter more bookings (about 3.4 a game, as in English football), fewer reds (about 0.12 a game).
const YC_P = { GK: .04, CB: .19, FB: .165, DM: .215, CM: .15, AM: .1, W: .1, ST: .125 };
/* Aggression (1-100, about 50 on average; shown 1-20): a hard tackler or a physical player more, a defender or holding
   midfielder more again. It scales his chance of a booking or a red: from about half the usual for the calmest to
   about one and a half times for the most aggressive. Fixed for life once drawn. */
const aggOf = p => p.agg ??= clamp(Math.round(42 + ((p.at.tac ?? 50) - 50) * .25 + ((p.at.str ?? 50) - 50) * .15 + (["CB", "DM"].includes(p.pos) ? 8 : p.pos === "GK" ? -10 : 0) + normal() * 16), 5, 95);
const aggK = p => .5 + aggOf(p) / 100;
function cardsFor(sides) {
  const out = [];
  for (const [xi, side] of sides) for (const { p, slot } of xi) {
    const k = aggK(p);
    if (R() < .0025 * k) { out.push({ p, side, red: "straight", m: ri(1, 90) }); continue; }  // (1.2.348) any time in the game
    if (R() < (YC_P[slot] || .1) * k) { const m = 5 + Math.floor(83 * Math.pow(R(), .8)); /* (1.2.348) bookings a little likelier as the game goes on (so second yellows mostly come after the break) */ out.push({ p, side, yellow: true, m }); if (R() < .018 * k) out.push({ p, side, red: "second", m: ri(m + 1, 90) }); }
  }
  return out;
}
function applyCards(cards, clubs) {
  // Bans already running are served by this game (for every player of these clubs who has one).
  for (const c of clubs) for (const id of c.squad) { const q = G.players[id]; if (q && q.ban > 0 && !cards.some(k => k.p === q)) q.ban--; }
  for (const k of cards) { const p = k.p, c = clubs[k.side], mine = isMine(c);
    if (k.yellow) { p.s.yc = (p.s.yc || 0) + 1; if (p.s.yc % 5 === 0 && !cards.some(x => x.p === p && x.red)) { p.ban = (p.ban || 0) + p.s.yc / 5; if (mine) news(`${p.name} picks up his ${p.s.yc}th booking of the season: suspended for ${p.s.yc / 5} game${p.s.yc > 5 ? "s" : ""}.`, true); } }
    if (k.red) { p.s.rc = (p.s.rc || 0) + 1; const n = k.red === "straight" ? 3 : 1; p.ban = (p.ban || 0) + n; if (mine) news(`${p.name} is sent off${k.red === "second" ? " (a second yellow)" : ""}: suspended for ${n} game${n > 1 ? "s" : ""}.`, true); }
  }
}
function playMatch(h, a, neutral, fr, kind) {
  for (const id of [h, a]) if (isMine(CL(id))) emergencyXI(CL(id));  // fr: a friendly, kept out of players' records
  MATCH_ST = null;
  const H = CL(h), A = CL(a), xh = pickXI(H, false, { opp: A, kind, lesser: MATCH_LESSER }), xa = pickXI(A, false, { opp: H, kind, lesser: MATCH_LESSER });
  // Each manager's plan for the game (he may change his style for a bad matchup), then each side's strength playing it.
  const plH = matchPlan(H, A, xh, xa), plA = matchPlan(A, H, xa, xh); MATCH_ST = { [h]: plH.st, [a]: plA.st };
  const ph = teamPower(H, xh), pa = teamPower(A, xa);
  const sh = STYLES[clubStyle(H)], sa = STYLES[clubStyle(A)], fh = styleFit(xh, clubStyle(H)), fa = styleFit(xa, clubStyle(A));
  const adv = (neutral ? 0 : 2 + fanShare(H, "hard") * 2 + LOC(H).adv + (isMine(H) ? terraceShare(H) * 1.2 + fzK(H) * .3 - hospShare(H) * 3 + archAtmos(H) : 0)) + runinEdge(h, a), wx = G.wx && !(isMine(H) && hasFeat(H, "retroof")) ? wxAt(H) : WX.clear;
  const bh = clubBoost(CL(h)) + mgrEdge(H, A) + (fr ? 0 : captEdge(H, xh)), ba = clubBoost(CL(a)) + mgrEdge(A, H) + (fr ? 0 : captEdge(A, xa));  /* (1.2.557) the captain */  // (1.2.439) a manager with a point to prove against you
  let lh = 1.3 * Math.exp(.065 * (ph.atk - pa.def + adv + bh - ba)), la = 1.3 * Math.exp(.065 * (pa.atk - ph.def - adv + ba - bh));
  lh *= sh.for * (1 + .04 * fh) * sa.against * (1 - .03 * fa);
  { // the matchup: the side with the edge scores more and concedes less (more so with a squad built for its style),
    // and some matchups make for an open game or a tight one; a style the side isn't built for costs a little
    const e = styleEdge(plH.st, plA.st, fh, fa), amp = f => clamp(1 + .5 * f, .5, 1.5);
    if (e > 0) { la *= 1 - .05 * amp(fh); } else if (e < 0) { lh *= 1 - .05 * amp(fa); }
    const tp = TEMPO[[plH.st, plA.st].sort().join("|")] || 1;
    MATCH_EDGE = { e, tp, plH, plA };
    const fH = formStyle(clubForm(H), plH.st), fA = formStyle(clubForm(A), plA.st);
    lh *= (1 + .04 * fH) * (1 - .03 * fA); la *= (1 + .04 * fA) * (1 - .03 * fH);
    lh *= tp * (1 - plH.cost) * (e > 0 ? 1 + .08 * amp(fh) : 1); la *= tp * (1 - plA.cost) * (e < 0 ? 1 + .08 * amp(fa) : 1); }
  la *= sa.for * (1 + .04 * fa) * sh.against * (1 - .03 * fh);
  // Bad weather: fewer goals, and passing football suffers most.
  const wf = st => wx.play * (wx.play < 1 && (st === "possession" || st === "wing") ? .96 : 1); lh *= wf(clubStyle(H)); la *= wf(clubStyle(A));
  // A worn home pitch (both sides play on it): passing football suffers most, a pressing or counter-attacking side a
  // little, a defensive one not at all, and a direct side gains (long balls over the bumps; the passers can't settle).
  const pq = isMine(H) && !neutral ? pitchOf(H) : null;
  if (pq != null && pq < 70) { const PK = { possession: -.005, wing: -.004, counter: -.003, press: -.002, defensive: 0, direct: .002 }, k = st => 1 + (PK[st] ?? -.002) * (70 - pq);
    lh *= k(clubStyle(H)); la *= k(clubStyle(A)); }
  // Pitch size (your ground only): each side's style for or against it; a tight pitch helps a compact side keep the
  // other out; you know your own pitch.
  const pz = neutral ? null : PSIZE[psizeOf(H)];
  if (pz && pz !== PSIZE.std) { const sH = clubStyle(H), sA = clubStyle(A);
    lh *= (1 + (pz.m[sH] || 0)) * (1 - (pz.shut[sA] || 0)) * 1.02; la *= (1 + (pz.m[sA] || 0)) * (1 - (pz.shut[sH] || 0)); }
  /* (1.2.154) Cards. Each starter may be booked (defenders and holding midfielders most, keepers least); now and then one
     is sent off, straight or for a second yellow. A red card hurts his side for the rest of the game. */
  const CARDS = fr ? [] : cardsFor([[xh, 0], [xa, 1]]);
  // (1.2.250) Diminishing returns at the top end: a side far better than its opponent (a club that has outgrown its
  // division, a cup mismatch) wins comfortably, but its expected goals level off towards about 3.2 instead of running
  // to 6 (which gave 7-0s and 12-0s). Ordinary games, nearly all under 2.2, are untouched.
  const soft = l => l <= 2.2 ? l : 2.2 + (1 - Math.exp(-(l - 2.2)));
  /* (1.2.347) The game is played in spells between sendings-off: before a red both sides play at full strength; after
     it the side down to ten scores about a third less and the other side half as much again. (A red used to trim each
     side's goals for the whole game, then the goals were scattered over the 90 minutes, so a side down to ten didn't
     suffer for it after the red: one ahead at the time won 90%, one level lost only 20%.) A player sent off can't
     score or set one up after he's gone. */
  const base = [clamp(soft(lh), .1, 3.2), clamp(soft(la), .1, 3.2)], reds = CARDS.filter(k => k.red).sort((x, y) => x.m - y.m);
  // (1.2.349) ...and ten men tire: the longer a side has been down to ten, the more it tells (an early red hurts far more
  // than a late one). (1.2.350) Over the first 45 minutes a man down, the side's scoring falls from about two thirds to
  // under half of normal and the other side's rises from half as much again to nearly double. Played in five-minute spells.
  const cuts = [...new Set([...Array.from({ length: 19 }, (_, i) => i * 5), ...reds.map(k => k.m)])].sort((x, y) => x - y), ev = [], GL = [], MD = [chModOf(H), chModOf(A)], XI = [xh, xa];
  const offBy = (side, m) => new Set(reds.filter(k => k.side === side && k.m < m).map(k => k.p));
  const manDown = (side, f, t) => reds.filter(k => k.side === side && k.m <= f).reduce((x, k) => x + Math.min(1, ((f + t) / 2 - k.m) / 45), 0);  // each red, by how tired his side is now
  const nDown = (side, f) => reds.filter(k => k.side === side && k.m <= f).length;
  const rateOf = (side, f, t) => base[side] * (t - f) / 90 * Math.pow(.65, nDown(side, f)) * Math.pow(.68, manDown(side, f, t)) * Math.pow(1.5, nDown(1 - side, f)) * Math.pow(1.3, manDown(1 - side, f, t));
  lh = 0; la = 0;
  for (let si = 0; si < cuts.length - 1; si++) { const f = cuts[si], t = cuts[si + 1]; if (t <= f) continue;
    for (const side of [0, 1]) { const rate = rateOf(side, f, t); if (side) la += rate; else lh += rate;
      for (let i = poisson(rate); i > 0; i--) { const m = ri(f + 1, t), off = offBy(side, m), xi = XI[side].filter(o => !off.has(o.p));
        const g = scorer(xi, "g", MD[side]); if (!g) continue; if (!fr) addStat(g, 1); if (!fr && !kind) lsOf(g).g++; let as = null;
        if (R() < .7) { as = scorer(xi.filter(o => o.p !== g), "a", MD[side]); if (as && !fr) { addStat(as, 2); if (!kind) lsOf(as).a++; } }
        const e = { m, side, g: g.name, a: as ? as.name : null }; ev.push(e); GL.push({ e, side, g, a: as, sp: [f, t] }); } } }
  const hg = GL.filter(x => x.side === 0).length, ag = GL.filter(x => x.side === 1).length;
  /* Substitutions: up to three (five in a friendly). The most tired outfield starters come off, each replaced by a
     bench player from the same part of the pitch; the manager spreads the minutes, favouring those who've played least.
     Your own side in competitive games goes by your depth chart instead: the first-choice cover comes on. */
  const subsFor = (c, xi) => {
    const n = fr || xi.length >= 11 ? 5 : 0;  // (1.2.336) five substitutes in every game
    if (!n) return { off: new Set(), on: [] };
    // (1.2.337) Only the named bench of nine can come on (in a friendly, anyone). Keepers stay on the bench.
    const bench = (fr ? benchPool(c, xi) : benchFor(c, xi)).filter(p => p.pos !== "GK");
    const off = new Set(), on = [];
    const byFit = xi.filter(o => o.slot !== "GK").sort((a, b) => (a.p.fit ?? 100) - (b.p.fit ?? 100));
    // (1.2.132) Your players behind on a minutes target come on first: for the most tired starter in their own area of the team.
    if (isMine(c) && !fr) for (const q of bench.filter(q => q.pos !== "GK" && minBehind(q) > 0).sort((a, b) => minBehind(b) - minBehind(a))) {
      if (on.length >= n) break; const o = byFit.find(o => !off.has(o.p.id) && (o.slot === q.pos || POS_LINE[o.slot] === POS_LINE[q.pos])); if (o) { off.add(o.p.id); on.push(q); } }
    for (const o of byFit) {
      if (on.length >= n) break; if (off.has(o.p.id)) continue;
      // Your side in a competitive game follows the depth chart: the first-choice cover for that position comes on.
      const dep = isMine(c) && !fr ? (depthSync(c, o.i != null ? depthKey(FORMS[clubForm(c)], o.i) : o.slot) || bench.slice().sort((a, b) => roleRating(b, o.slot) - roleRating(a, o.slot)).map(q => q.id)) : null;
      const behind = isMine(c) && !fr ? bench.filter(q => !on.includes(q) && minBehind(q) > 0 && (o.slot === "GK") === (q.pos === "GK") && POS_LINE[q.pos] === POS_LINE[o.slot]).sort((a, b) => minBehind(b) - minBehind(a))[0] : null;
      const pick = behind || (dep && bench.filter(q => !on.includes(q) && (o.slot === "GK") === (q.pos === "GK")).sort((a, b) => (dep.indexOf(a.id) + 1 || 999) - (dep.indexOf(b.id) + 1 || 999))[0])
        || bench.filter(q => !on.includes(q) && POS_LINE[q.pos] === POS_LINE[o.slot]).sort((a, b) => (b.ovr - b.s.app * .5) - (a.ovr - a.s.app * .5))[0]
        || bench.filter(q => !on.includes(q)).sort((a, b) => (b.ovr - b.s.app * .5) - (a.ovr - a.s.app * .5))[0];
      if (!pick) break; off.add(o.p.id); on.push(pick);
    }
    return { off, on };
  };
  // (1.2.330) A match report for your own games: line-ups, substitutions, cards, injuries, the plans and the weather.
  const REP = isMine(H) || isMine(A) ? { me: isMine(H) ? 0 : 1, xi: [xh, xa].map(x => x.map(o => [o.p.id, o.slot, Math.round(roleRating(o.p, o.slot))])), sub: [[], []],
    cards: CARDS.map(k => [k.m, k.side, k.p.id, k.red ? (k.red === "straight" ? "R" : "2Y") : "Y"]), inj: [], st: [plH.st, plA.st], form: [clubForm(H), clubForm(A)], wx: wx && wx.l, xg: null } : null;
  const inj0 = REP ? new Map([...xh, ...xa].map(o => [o.p.id, o.p.inj || 0])) : null;
  const WIN = [new Map(), new Map()];  // (1.2.338) who was on the pitch when, for the match stats
  for (const [c, xi] of [[H, xh], [A, xa]]) {
    const { off, on: subs } = subsFor(c, xi);
    const offAt = [...off].map(() => ri(55, 80)).sort((a, b) => a - b), offMin = new Map([...off].map((id, i) => [id, offAt[i]]));
    /* (1.2.560) cards follow the substitutions: a player sent off before his substitution isn't replaced (the sub stays on
       the bench), and a booking or red after a player came off goes to the player who replaced him (a second yellow for
       a player who'd been booked before he came off is dropped) */
    if (!fr) { const side = c === H ? 0 : 1, offs0 = [...off];
      for (let i = offs0.length - 1; i >= 0; i--) { const id = offs0[i], rc = CARDS.find(k => k.side === side && k.red && k.p.id === id); if (rc && rc.m < offAt[i]) { off.delete(id); subs.splice(i, 1); offAt.splice(i, 1); offMin.delete(id); } }
      [...off].forEach((id, i) => { const q = subs[i], t = offAt[i];
        for (let j = CARDS.length - 1; j >= 0; j--) { const k = CARDS[j]; if (k.side !== side || k.p.id !== id || k.m <= t) continue;
          if (k.red === "second" && !CARDS.some(y => y.p.id === id && y.yellow && y.m > t)) { CARDS.splice(j, 1); continue; }
          if (q) k.p = q; else CARDS.splice(j, 1); } }); }
    { const W = WIN[c === H ? 0 : 1], offs = [...off], LN = xiLanes(xi); for (const o of xi) W.set(o.p.id, { p: o.p, slot: o.slot, ln: LN.get(o), f: 0, t: offMin.get(o.p.id) || 90 });
      subs.forEach((q, i) => { const o = xi.find(x => x.p.id === offs[i]); W.set(q.id, { p: q, slot: o ? o.slot : q.pos, ln: o ? LN.get(o) : "C", f: offAt[i], t: 90, for: offs[i] }); }); }
    if (REP && !fr) (REP.bn ||= [[], []])[c === H ? 0 : 1] = benchFor(c, xi).map(p => p.id);
    if (REP) { const side = c === H ? 0 : 1; [...off].forEach((id, i) => { if (subs[i]) REP.sub[side].push([offAt[i], id, subs[i].id]); }); for (const q of subs) if (!inj0.has(q.id)) inj0.set(q.id, q.inj || 0); }
    const ragged = (pz === PSIZE.wide && clubStyle(c) === "press" ? 1.25 : 1) * (STYLE_TIRE[clubStyle(c)] || 1);
    if (!fr && isMine(c)) { const oo = (p, slot, m) => { if (slot !== p.pos && slot !== "GK" && p.pos !== "GK") oopMins(p, slot, m); }, offs = [...off];
      for (const o of xi) oo(o.p, o.slot, offMin.get(o.p.id) || 90);
      subs.forEach((q, i) => { const o = xi.find(x => x.p.id === offs[i]); if (o) oo(q, o.slot, 90 - (offAt[i] || 70)); }); }
    for (const { p } of xi) { tire(p, (off.has(p.id) ? .7 : 1) * ragged, fr); if (fr) { if (R() < .5) injuryCheck(p, pq); continue; } if (!p.tot[0] && !p.s.app) p.debut = G.year; addStat(p, 0); p.s.min = (p.s.min || 0) + (offMin.get(p.id) || 90); injuryCheck(p, pq); }
    for (const [i, p] of subs.entries()) { tire(p, .35, fr); if (fr) continue; p.s.min = (p.s.min || 0) + 90 - (offAt[i] || 70); if (!p.tot[0] && !p.s.app) p.debut = G.year; addStat(p, 0); p.s.sub = (p.s.sub || 0) + 1; subTrack(p); if (p.club >= 0) { const b = scOf(p).by[p.club]; b[3] = (b[3] || 0) + 1; } if (R() < .4) injuryCheck(p, pq); }
  }
  if (!fr && !kind) for (const [xi, conceded] of [[xh, ag], [xa, hg]]) { const gk = xi.find(o => o.slot === "GK"); if (gk && !conceded) lsOf(gk.p).cs++; }  // a league clean sheet for the keeper
  if (REP) REP.cards = CARDS.map(k => [k.m, k.side, k.p.id, k.red ? (k.red === "straight" ? "R" : "2Y") : "Y"]);  /* (1.2.560) after the substitutions */
  if (!fr) applyCards(CARDS, [H, A]);
  let MS = null; if (!fr) try { MS = matchStats(WIN, GL, [lh, la], [hg, ag], CARDS, [clubStyle(H), clubStyle(A)], !!REP, MD); } catch (e) { console.error("matchStats", e); }
  if (REP && MS) REP.ms = MS;
  ev.sort((x, y) => x.m - y.m);
  MATCH_ST = null;
  if (REP) { REP.xg = [r1(lh), r1(la)];
    for (const [id, i0] of inj0) { const q = G.players[id]; if (q && (q.inj || 0) > i0) REP.inj.push([xh.some(o => o.p === q) || (REP.sub[0].some(x => x[2] === id)) ? 0 : 1, id, q.inj]); } }
  /* (1.2.558) who's on the pitch at the final whistle (not substituted, not sent off): the only ones who can take a penalty in a shootout */
  const redAt = new Map(CARDS.filter(k => k.red).map(k => [k.p.id, k.m])), end = WIN.map(W => [...W.values()].filter(o => o.t >= 90 && !redAt.has(o.p.id) && !(o.for != null && redAt.has(o.for) && redAt.get(o.for) < o.f)).map(o => [o.p.id, o.slot === "GK"]));  /* a player sent off can't be replaced */
  return { h, a, hg, ag, ev, end, fit: [fh, fa], xg: [r1(lh), r1(la)], plan: [plH.switched ? plH.st : null, plA.switched ? plA.st : null], edge: MATCH_EDGE.e, rep: REP };
}
/* ---------- (1.2.338) Match stats and ratings, after Touchline Manager's engine ----------
   The score is decided above; this plays out the chances behind it. Each side's shots come from its expected goals
   (about one shot per 0.11 xG, a dozen a game), each with its own quality (most are half-chances, a few tap-ins), and
   the goals are among them, the better chances likelier. Shooters, creators, keepers and defenders are picked by role
   and attributes from the players on the pitch at that minute: strikers and wingers shoot, the best in the air get the
   headers, playmakers make the key passes; a missed shot is sometimes blocked, an attack that comes to nothing is
   broken up by a tackle or interception (and often cleared), and a goal leaves one defender beaten. Each player then
   gets a rating out of 10, by Touchline's formula: 6 for turning up, plus what he did, the result, and a little luck. */
const MSX = { sh: 0, sot: 1, xg: 2, kp: 3, xa: 4, tk: 5, int: 6, clr: 7, bk: 8, sv: 9, bt: 10, rt: 11, rn: 12, pm: 13 };
const POTM_WIN = .2;
/* (1.2.351) Ratings: an ordinary game a little higher (about 6.5), a little less for defending (defenders were topping
   the season charts), and the top end squeezed (above 7.5 each extra point counts 60%): a 10 now takes something
   special, about one in 2,500 player-games, where it was nearly one in a hundred. */
const RTW = { base: 6.15, off: .5, res: .4, g: 1.15, a: .85, xg: .25, miss: .4, kp: .4, xa: .75, sot: .12, tk: .19, int: .17, clr: .07, bk: .27, bt: .45, sv: .4, cs: .55, ga: .25, noise: .45, top: 7.5, sq: .5 };
const POSS_STYLE = { possession: 6, press: 2, wing: 1, direct: -3, counter: -5, defensive: -6 };
const CHANCE_SPREAD = () => -Math.log((1 - R()) * (1 - R())) / 2;  // mean 1: mostly half-chances, the odd sitter
// (1.2.352) Straight in proportion to the attribute (it was squared): in the lower leagues, where a side's defenders
// differ a lot, the best of them was making most of his side's tackles, interceptions and clearances and racking up
// player of the match awards without a goal or an assist.
const atq = (p, k) => Math.max(.2, (p.at[k] ?? 50) / 50);
function matchStats(WIN, GL, xg, goals, CARDS, styles, full, MD) {
  MD ||= styles.map(st => chMod(st, ""));
  const ps = new Map(), st = id => { let x = ps.get(id); if (!x) ps.set(id, x = { sh: 0, sot: 0, xg: 0, kp: 0, xa: 0, tk: 0, int: 0, clr: 0, bk: 0, sv: 0, bt: 0 }); return x; };
  for (const k of CARDS) if (k.red) { const w = WIN[k.side].get(k.p.id); if (w) w.t = Math.min(w.t, k.m); }
  const onAt = (side, m) => [...WIN[side].values()].filter(w => w.f < m && w.t >= m);
  // A goal can't come while the scorer (or the man who set it up) is off the pitch.
  for (const G0 of GL) { const a = WIN[G0.side].get(G0.g.id), b = G0.a && WIN[G0.side].get(G0.a.id); if (!a) continue;
    const lo = Math.max(a.f, b ? b.f : 0) + 1, hi = Math.min(a.t, b ? b.t : 90); if (hi >= lo && (G0.e.m < lo || G0.e.m > hi)) {
    // (1.2.347) ...kept within its spell (before or after a sending-off) where it can be
    const sp = G0.sp, l2 = sp ? Math.max(lo, sp[0] + 1) : lo, h2 = sp ? Math.min(hi, sp[1]) : hi; G0.e.m = h2 >= l2 ? ri(l2, h2) : ri(lo, hi); } }
  const T = [0, 1].map(() => ({ sh: 0, sot: 0, xg: 0, sv: 0, tk: 0, int: 0, clr: 0, bk: 0, big: 0 }));
  const DEF_ROLE = { GK: 0, CB: 3, FB: 2, DM: 3, CM: 1.5, AM: .5, W: .4, ST: .2 }, CLR_ROLE = { GK: 0, CB: 4, FB: 1.5, DM: 1, CM: .4, AM: .1, W: .1, ST: .2 };
  /* (1.2.354) Where the attack came from: the lane of the man on the ball (wingers and full-backs down their flank,
     a central player mostly through the middle, sometimes drifting wide). The defenders on that side (the attacker's
     left is their right) make most of the tackles, interceptions and blocks; the far flank hardly any. Clearances
     stay mostly with the centre-backs, a cross from that flank still nearer the full-back there. */
  const laneOf = w => { const l = w && w.ln || "C"; if (WIDE_SLOT(w && w.slot)) { const a = w.p && archetypeAt(w.p, w.slot); return R() < (a && (a[3] === "IF" || a[3] === "IFB") ? .5 : .8) ? l : "C"; } const r = R(); return r < .6 ? (l === "C" ? "C" : R() < .5 ? l : "C") : r < .8 ? "L" : "R"; };
  const MIR = { L: "R", R: "L", C: "C" };
  const laneW = (w, ch) => { const f = MIR[ch], l = w.ln || "C", wide = WIDE_SLOT(w.slot);
    if (f === "C") return wide ? .55 : l === "C" ? 1.3 : 1;
    return wide ? (l === f ? 2.4 : .3) : l === f ? 1.3 : l === "C" ? 1 : .7; };
  const attackLane = (side, m, md) => { const on = onAt(side, m).filter(w => w.slot !== "GK"); if (!on.length) return "C";
    return laneOf(wpick(on, w => ({ CB: .3, FB: 1.4, DM: 1, CM: 2, AM: 2.5, W: 3.2, ST: 2.2 })[w.slot] * (md.kp[w.slot] || 1) * (((w.p.at.dri ?? 50) + (w.p.at.pas ?? 50) + (w.p.at.pac ?? 50)) / 150) ** 2)); };  // the better men on the ball see more of it
  const defAct = (side, m, kind, ch = "C") => { const on = onAt(side, m).filter(w => w.slot !== "GK"); if (!on.length) return; const x = T[side];
    if (kind === "bk") { st(wpick(on, w => DEF_ROLE[w.slot] * laneW(w, ch) * atq(w.p, "mar")).p.id).bk++; x.bk++; return; }
    if (R() < .55) { st(wpick(on, w => DEF_ROLE[w.slot] * laneW(w, ch) * atq(w.p, "tac")).p.id).tk++; x.tk++; } else { st(wpick(on, w => DEF_ROLE[w.slot] * laneW(w, ch) * atq(w.p, "mar")).p.id).int++; x.int++; }
    if (R() < .75) { st(wpick(on, w => CLR_ROLE[w.slot] * Math.sqrt(laneW(w, ch)) * atq(w.p, "hea")).p.id).clr++; x.clr++; } };
  const lean = 25 * (xg[0] - xg[1]) / Math.max(.2, xg[0] + xg[1]) + (POSS_STYLE[styles[0]] || 0) - (POSS_STYLE[styles[1]] || 0);
  const poss0 = Math.round(clamp(50 + lean + normal() * 3, 25, 75)), poss = [poss0, 100 - poss0];
  for (const side of [0, 1]) {
    const D = 1 - side, mine = GL.filter(x => x.side === side), md = MD[side], n = Math.max(mine.length, poisson(Math.max(.3, xg[side]) / (.11 * md.q)));
    const qs = Array.from({ length: n }, () => Math.min(.85, .11 * md.q * CHANCE_SPREAD()));
    // Which of the chances went in: the better ones likelier.
    const idx = qs.map((q, i) => i), gq = [];
    for (let g = 0; g < mine.length; g++) { const i = wpick(idx.filter(i => !gq.includes(i)), i => qs[i] + .02); gq.push(i); }
    const x = T[side];
    qs.forEach((q, i) => {
      const gi = gq.indexOf(i), goal = gi >= 0 ? mine[gi] : null, m = goal ? goal.e.m : ri(1, 90);
      const on = onAt(side, m), opp = onAt(D, m); if (!on.length) return;
      let sh;
      if (goal) sh = WIN[side].get(goal.g.id) || { p: goal.g, slot: goal.g.pos };
      else if (R() < md.head) sh = wpick(on, w => ({ GK: 0, CB: 1.3, FB: .4, DM: .8, CM: .8, AM: .8, W: 1.2, ST: 5 })[w.slot] * (w.slot === "CB" ? md.sh.CB : 1) * atq(w.p, "hea"));
      else sh = wpick(on, w => ({ GK: 0, CB: .5, FB: .5, DM: .8, CM: 1.6, AM: 3, W: 4, ST: 6 })[w.slot] * md.sh[w.slot] * (.5 + (w.p.at.fin ?? 50) / 100));
      const s = st(sh.p.id); s.sh++; s.xg += q; x.sh++; x.xg += q; if (q >= .25) x.big++;
      const others = on.filter(w => w !== sh && w.p !== sh.p);
      const as = goal ? (goal.a ? { p: goal.a } : null) : others.length && R() < .72 ? wpick(others, w => ({ GK: .1, CB: .6, FB: 1.6, DM: 1.2, CM: 2.4, AM: 4, W: 3.4, ST: 2 })[w.slot] * md.kp[w.slot] * (.5 + ((w.p.at.pas ?? 50) + (w.p.at.vis ?? 50)) / 200)) : null;
      if (as) { const c = st(as.p.id); c.kp++; c.xa += q; }
      const ch = laneOf(as ? (WIN[side].get(as.p.id) || as) : sh);
      if (goal) { s.sot++; x.sot++; const dd = opp.filter(w => w.slot !== "GK");
        if (dd.length) st(wpick(dd, w => ({ CB: 3, FB: 2.5, DM: 1.5, CM: .6, AM: .2, W: .3, ST: .1 })[w.slot] * laneW(w, ch) * Math.max(1, 105 - ((w.p.at.tac ?? 50) + (w.p.at.mar ?? 50)) / 2)).p.id).bt++; }
      else if (R() < .2 + .12 * (sh.p.at.fin ?? 50) / 100) { s.sot++; x.sot++; const gk = opp.find(w => w.slot === "GK"); if (gk) { st(gk.p.id).sv++; T[D].sv++; } }
      else if (R() < .35) defAct(D, m, "bk", ch);
    });
    // The attacks that came to nothing: most are broken up by a tackle or an interception (a centre-back makes about
    // three clearances, a tackle and a half and an interception a game, as in Touchline).
    for (let k = poisson(Math.max(0, 90 * poss[side] / 100 - n) * .68); k > 0; k--) { const m = ri(1, 90); defAct(D, m, "tk", attackLane(side, m, md)); }
  }
  // Ratings.
  const rate = {}, yel = new Set(CARDS.filter(k => k.yellow).map(k => k.p.id)), red = new Set(CARDS.filter(k => k.red).map(k => k.p.id));
  for (const side of [0, 1]) for (const w of WIN[side].values()) {
    const p = w.p, x = ps.get(p.id) || {}, m = clamp((w.t - w.f) / 90, 0, 1), us = goals[side], them = goals[1 - side];
    const g = GL.filter(e => e.side === side && e.g === p).length, a = GL.filter(e => e.side === side && e.a === p).length, W = RTW;
    const did = g * W.g + a * W.a + W.xg * (x.xg || 0) - W.miss * Math.max(0, (x.xg || 0) - g) + W.kp * (x.kp || 0) + W.xa * Math.max(0, (x.xa || 0) - a) + W.sot * (x.sot || 0)
      + W.tk * (x.tk || 0) + W.int * (x.int || 0) + W.clr * (x.clr || 0) + W.bk * (x.bk || 0) - W.bt * (x.bt || 0) + (p.pos === "GK" ? W.sv * (x.sv || 0) : 0);
    let ctx = (us > them ? W.res : us < them ? -W.res : 0) + normal() * W.noise - W.off;
    if (POS_LINE[p.pos] === "DEF" || p.pos === "GK") { ctx -= them * W.ga; if (!them && w.t - w.f >= 60) ctx += W.cs; }
    let rt = W.base + m * ctx + did; if (yel.has(p.id)) rt -= .2; if (red.has(p.id)) rt -= 2;
    if (rt > W.top) rt = W.top + (rt - W.top) * W.sq; rate[p.id] = Math.round(clamp(rt, 3, 10) * 10) / 10;
  }
  // (1.2.341) Player of the match: (1.2.346) the winning side's players are favoured, as with a real panel's pick.
  // (1.2.341) Player of the match: the best rating (on the winning side if it's a tie), counted in his season.
  let pm = null, pmv = -1; for (const side of [0, 1]) for (const w of WIN[side].values()) { const v = rate[w.p.id] + (goals[side] > goals[1 - side] ? POTM_WIN : 0); if (v > pmv) { pmv = v; pm = w.p.id; } }
  // Into each player's season.
  for (const side of [0, 1]) for (const w of WIN[side].values()) {
    const p = w.p, x = ps.get(p.id), v = (p.s.x ||= Array(14).fill(0));
    if (x) for (const k in x) if (x[k]) v[MSX[k]] = k === "xg" || k === "xa" ? Math.round((v[MSX[k]] + x[k]) * 100) / 100 : v[MSX[k]] + x[k];
    v[MSX.rt] = Math.round((v[MSX.rt] + rate[p.id]) * 10) / 10; v[MSX.rn]++; if (p.club === G.club) { const f = (p.rf ||= []); f.push(rate[p.id]); if (f.length > 5) f.shift(); }  /* (1.2.547) his last five ratings, for his form */ if (p.id === pm) v[MSX.pm] = (v[MSX.pm] || 0) + 1;
    if (MATCH_CT === "E") { const e = p.eur && p.eur.y === G.year ? p.eur : (p.eur = { y: G.year, rt: 0, n: 0 }); e.rt = Math.round((e.rt + rate[p.id]) * 10) / 10; e.n++; }  // (1.2.429) European ratings, for the tournament awards
  }
  if (!full) return null;
  // For the match report: the team totals and each player's line [rating, shots, on target, key passes, tackles, interceptions, clearances, blocks, saves].
  const pl = {}; for (const side of [0, 1]) for (const w of WIN[side].values()) { const x = ps.get(w.p.id) || {}; pl[w.p.id] = [rate[w.p.id], x.sh || 0, x.sot || 0, x.kp || 0, x.tk || 0, x.int || 0, x.clr || 0, x.bk || 0, x.sv || 0]; }
  return { poss, t: T.map(x => [x.sh, x.sot, Math.round(x.xg * 10) / 10, x.big, x.sv, x.tk, x.int, x.clr, x.bk]), pl, pm };
}
/* Sharpness (fitness, 0-100): a full game costs 6-16 points (less with stamina), a friendly half that; it comes back
   each week, faster with better training. Managers rest players who drop below about 85. */
function tire(p, part, fr) { p.fit = clamp((p.fit ?? 100) - (15 - (p.at.sta || 50) / 10) * part * (fr ? .5 : 1) * (p.pos === "GK" ? .3 : 1), 30, 100); }
/* Each week your picks start that the manager wouldn't have picked himself cost his trust (scaled by his tolerance), and
   count as meddling. */
const MAX_FORCED = 3;
function forcedWeek() {
  const c = my(), m = staffOf("manager"); if (!m || G.phase !== "season") return;
  const picks = c.squad.map(P).filter(p => p.force); if (!picks.length) return;
  const own = new Set(pickXI(c, true).map(o => o.p.id)), xi = new Set(pickXI(c).map(o => o.p.id));
  for (const p of picks) {
    if (!xi.has(p.id) || own.has(p.id)) continue;  // he'd have picked him anyway, or he isn't playing
    G.meddle = (G.meddle || 0) + .05; meddled("manager", -.7, null, "Your team picks over the manager's");
    if (!p.forceNoted) { p.forceNoted = true; news(`${m.name} isn't happy being told to start ${p.name}: ${pr(m, "he")} wouldn't pick him.`, tolOf(m) < 40); }
  }
}
function recoverWeek() {
  for (const c of G.clubs) { if (c.gone && !c.abroad) continue; const back = (8 + (isMine(c) ? c.fac.train.lvl : c.train || 3) * .4 - (G.phase === "season" && inEurope(c) ? 2.5 : 0)) * medK("fit", c);
    for (const id of c.squad) { const p = P(id); if (p && p.fit != null && p.fit < 100) p.fit = Math.min(p.unfit > 0 ? 72 : 100, p.fit + back); } }
}
/* A game, goal or assist counts for the season and for the club he's playing for (a loan club included), so the
   card can show his career club by club. */
/* League goals, assists and clean sheets this season (p.ls), for the Golden Boot, most assists and Golden Glove. */
const lsOf = p => p.ls && p.ls.y === G.year ? p.ls : (p.ls = { y: G.year, g: 0, a: 0, cs: 0 });
/* Stats by type of game: league (play-offs included; foreign clubs' leagues too), domestic cups, Europe. This season
   (p.ss) and career since they've been kept (p.ct): [apps, goals, assists]. MATCH_CT is set by whoever plays the game. */
let MATCH_CT = "L", MATCH_LESSER = false, MATCH_ST = null, MATCH_EDGE = null;  // MATCH_LESSER: a lesser cup game (see playKO)
const ssOf = p => p.ss && p.ss.y === G.year ? p.ss : (p.ss = { y: G.year, L: [0, 0, 0], C: [0, 0, 0], E: [0, 0, 0] });
// This season, club by club (p.sc.by[club] = [apps, goals, assists]): a player who moves mid-season keeps each club's share.
// Started part-way through a season (an old save), his games so far go to the club he's at.
const scOf = p => p.sc && p.sc.y === G.year ? p.sc : (p.sc = { y: G.year, by: p.club >= 0 && p.s && p.s.app ? { [p.club]: [p.s.app, p.s.g, p.s.a, p.s.sub || 0] } : {} });
const seasonAt = (p, cid) => { const S = p.sc && p.sc.y === G.year && p.sc.by[cid]; return S || (p.sc && p.sc.y === G.year ? [0, 0, 0] : p.club === cid ? [p.s.app, p.s.g, p.s.a, p.s.sub || 0] : [0, 0, 0]); };
// His season for his current club only (apps, goals, assists, sub appearances): what your squad screens count.
const myS = p => { const v = p.club >= 0 ? seasonAt(p, p.club) : [p.s.app, p.s.g, p.s.a], split = p.sc && p.sc.y === G.year && p.sc.by[p.club];
  return { app: v[0], g: v[1], a: v[2], sub: split ? split[3] || 0 : p.s.sub || 0 }; };
// (1.2.239) Everyone who's played for a club this season, those since sold or released too, and what he did for it.
const goneFrom = c => Object.values(G.players).filter(p => p.club !== c.id && p.sc && p.sc.y === G.year && p.sc.by[c.id]);
const seasonPlayers = c => [...c.squad.map(P).filter(Boolean), ...goneFrom(c)];
const clubS = (p, cid) => { if (p.club === cid) return myS(p); const v = seasonAt(p, cid); return { app: v[0] || 0, g: v[1] || 0, a: v[2] || 0, sub: v[3] || 0 }; };
function addStat(p, k) { if (p.club >= 0) (scOf(p).by[p.club] ||= [0, 0, 0])[k]++; const t = MATCH_CT; ssOf(p)[t][k]++; ((p.ct ||= { L: [0, 0, 0], C: [0, 0, 0], E: [0, 0, 0] })[t])[k]++; p.s[["app", "g", "a"][k]]++; if (p.club >= 0) ((p.cs ||= {})[p.club] ||= [0, 0, 0])[k]++; }
// (1.2.333) Appearances off the bench, by competition and by club, so they show as starts (subs).
/* (1.2.337) The bench: nine named substitutes, from those fit, registered and allowed to play, outside the XI. */
function benchPool(c, xi) {
  const used = new Set(xi.map(o => o.p.id));
  return c.squad.map(P).filter(p => p && avail(p) && !used.has(p.id) && (!p.acad || p.age >= 17 || (isMine(c) && p.minT && p.age >= minPlayAge(c))) && (!isMine(c) || isReg(p, c)) && !(p.loan && p.loan.from === c.id));
}
const BENCH = 9;
/* Your bench comes from the depth chart: a reserve keeper, then anyone behind on a minutes target (they need the
   games), then the first backup for each position in the side, then the second, and so on. Other clubs name a keeper
   and their best eight outfield players, at least two from each part of the pitch where they can. */
function benchFor(c, xi) {
  const pool = benchPool(c, xi), ids = new Set(pool.map(p => p.id)), out = [], add = p => { if (p && ids.has(p.id) && !out.includes(p) && out.length < BENCH) out.push(p); };
  const gks = pool.filter(p => p.pos === "GK").sort((a, b) => b.ovr - a.ovr), outf = pool.filter(p => p.pos !== "GK").sort((a, b) => b.ovr - a.ovr);
  if (isMine(c)) {
    add(((depthSync(c, "GK") || []).map(P).find(p => p && ids.has(p.id))) || gks[0]);
    for (const q of outf.filter(q => minBehind(q) > 0).sort((a, b) => minBehind(b) - minBehind(a))) add(q);
    const slots = FORMS[clubForm(c)], lists = xi.filter(o => o.slot !== "GK").map(o => (depthSync(c, o.i != null ? depthKey(slots, o.i) : o.slot) || []).map(P).filter(p => p && ids.has(p.id) && p.pos !== "GK"));
    for (let r = 0; out.length < BENCH && lists.some(L => L.length > r); r++) for (const L of lists) add(L[r]);
  } else {
    add(gks[0]);
    for (const ln of ["DEF", "MID", "ATT"]) outf.filter(p => POS_LINE[p.pos] === ln).slice(0, 2).forEach(add);
  }
  outf.forEach(add);
  // (1.2.384) Places still empty: your best academy lads old enough to play (15 and up) make up the numbers.
  if (isMine(c) && out.length < BENCH) { const used = new Set([...xi.map(o => o.p.id), ...out.map(p => p.id)]);
    const kids = c.squad.map(P).filter(p => p && p.acad && avail(p) && !used.has(p.id) && p.age >= minPlayAge(c) && isReg(p, c) && !(p.loan && p.loan.from === c.id)).sort((a, b) => b.ovr - a.ovr);
    if (!out.some(p => p.pos === "GK")) { const g = kids.find(p => p.pos === "GK"); if (g) out.push(g); }
    for (const p of kids) if (out.length < BENCH && !out.includes(p) && p.pos !== "GK") out.push(p);
    for (const p of kids) if (out.length < BENCH && !out.includes(p)) out.push(p); }  // more keepers only if nobody else is left
  return out;
}
function subTrack(p) { const t = MATCH_CT, x = ssOf(p)[t]; x[3] = (x[3] || 0) + 1; const y = (p.ct ||= { L: [0, 0, 0], C: [0, 0, 0], E: [0, 0, 0] })[t]; y[3] = (y[3] || 0) + 1;
  if (p.club >= 0 && p.cs && p.cs[p.club]) p.cs[p.club][3] = (p.cs[p.club][3] || 0) + 1; }
const LONG_INJ = 6;  // weeks out that make an injury long-term (the insurance pays out on these too)
function injuryCheck(p, pq) {
  const c = CL(p.club), tl = isMine(c) ? c.fac.train.lvl : c.train, surf = pq != null && pq < 60 ? 1 + (60 - pq) / 50 : 1;
  if (R() < .011 * (1.3 - tl * .05) * surf * (G.phase === "season" && inEurope(c) ? 1.25 : 1) * medK("inj", c)) {
    let wks = Math.max(1, Math.round((R() < .8 ? ri(1, 4) : R() < .8 ? ri(5, 12) : ri(13, 30)) * medK("wks", c))); const wasXI = isMine(c) && pickXI(c).some(o => o.p === p); wks = bigInjury(p, c, wks); p.inj = wks; p.injT = wks; if (isMine(c)) try { lapseBids(p, "he's injured"); } catch (e) {} injSet(p, p.big && p.big.y === G.year && p.big.wks === wks && !p.big.back ? p.big.k : null); const ik = p.injK[0];
    if (isMine(c)) { const bill = wks >= 5 ? medBill(c, wks) : 0; if (bill) spend("medical", bill); news(`${p.name} is injured (${ik}) and out for ${wks} week${wks > 1 ? "s" : ""}${bill ? `: treatment costs ${money(bill)}` : ""}.`, wks >= 8);
      // (1.2.92) A long-term injury (six weeks or more): an inbox alert.
      if (wks >= LONG_INJ) { const starter = wasXI, left = G.phase === "season" ? SEASON_WEEKS - G.week : null;
        addMsg({ type: "info", pid: p.id, title: `Long-term injury: ${p.name} out for ${wks} weeks`, body: `${p.name} (${POS_NAME[p.pos].toLowerCase()}, ${p.age}, rated ${r20(p.ovr)}${starter ? ", a first-choice starter" : ""}) has ${ik} and is out for about ${wks} weeks${left != null && wks >= left ? ", which is the rest of the season" : ""}.${bill ? ` Treatment costs ${money(bill)}.` : ""} The insurance pays 70% of his wages from the fifth week out.` }); } }
  }
}
