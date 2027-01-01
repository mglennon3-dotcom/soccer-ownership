/* Pages for the boardroom, the network, cups and rival owners, and the pieces they add to other pages. */
"use strict";
/* A player's season in a line: in pre-season, last season's games, goals and assists (and the club and division, if he
   was out on loan); otherwise this season's games. */
function seasonBit(p) {
  if (G.phase === "summer" && p.last) { const l = p.last, lo = p.loanedAt && p.loanedAt.y === G.year - 1 ? p.loanedAt : null, pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    let where = ""; if (lo) { const c = lo.name ? null : G.clubs.find(x => x.short === lo.short), name = lo.name || (c ? c.name : lo.short), tier = lo.name ? lo.tier : c && !c.abroad ? c.tier : null, ctry = lo.name ? lo.country : c && c.abroad ? c.country : null;
      where = ` on loan at ${esc(name)}${tier ? ` (${TIER_NAME[tier]})` : ctry && COUNTRY[ctry] ? ` (${COUNTRY[ctry].name})` : ""}`; }
    return `last season: ${pl(l.app || 0, "game")}, ${pl(l.g || 0, "goal")}, ${pl(l.a || 0, "assist")}${where}`; }
  return `${p.s.app || 0} game${(p.s.app || 0) === 1 ? "" : "s"} this season`;
}

const pctTxt = v => `${Math.round(v)}%`;
const moodBar = v => `<span class="fbar" style="display:inline-block;width:80px;vertical-align:middle"><i style="width:${v}%;background:${v >= 60 ? "var(--win)" : v >= 35 ? "var(--accent)" : "var(--loss)"}"></i></span>`;

/* ---------- Board ---------- */
function pgBoard() {
  const c = my(), B = G.board, T = G.sTrust, v = valuation(c);
  const offers = B.offers || [];
  const own = `<section class="card"><div class="card-h"><h2>Ownership</h2><span class="num">Club valued at ${money(v)}</span></div>
    <dl class="ledger"><dt>${esc(G.owner.name)} (you)</dt><dd>${B.own}%</dd>${B.inv.map(i => `<dt>${esc(i.name)} <span class="small">· ${INVESTOR[i.type].l}${i.rival ? ` (${OWNER_STYLES[i.rival].l.toLowerCase()})` : ""}</span></dt><dd>${i.pct}%</dd>`).join("")}</dl>
    <p class="small muted" style="margin:10px 0">You keep control while you hold more than half. Investors judge you every summer. If unhappy investors hold a quarter of the club between them, they can block big building projects and loans.</p>
    ${B.inv.length ? `<div class="stack" style="gap:8px">${B.inv.map((i, idx) => `<div class="row between offer"><span><b>${esc(i.name)}</b> · ${i.pct}% · paid ${money(i.amt)}<br><span class="small muted">${INVESTOR[i.type].d}</span></span><span class="row">${moodBar(i.mood)}<button class="btn sm" data-act="buyback" data-i="${idx}" ${G.owner.wealth < buyBackPrice(i) ? "disabled" : ""}>Buy back (${money(buyBackPrice(i))})</button></span></div>`).join("")}</div>` : ""}
    <div class="row" style="margin-top:10px"><button class="btn" data-act="seekinv" ${B.own <= 56 ? "disabled" : ""}>Look for investors</button></div>
    ${offers.length ? `<div class="stack" style="margin-top:10px;gap:8px">${offers.map((o, i) => `<div class="row between offer"><span><b>${esc(o.name)}</b> · ${INVESTOR[o.type].l}<br><span class="small muted">${INVESTOR[o.type].d}</span></span><span class="row"><b class="num">${money(o.amt)} for ${o.pct}%</b><button class="btn sm primary" data-act="sellstake" data-i="${i}">Accept</button></span></div>${(() => { const imp = o.amt / (o.pct / 100), d = imp / v - 1;
      return `<p class="small" style="margin:-2px 0 4px 2px">Values the club at <b>${money(imp)}</b> <span class="${d >= .02 ? "good" : d <= -.02 ? "bad" : "muted"}">(${Math.abs(d) < .02 ? "about our own valuation" : `${Math.round(Math.abs(d) * 100)}% ${d > 0 ? "above" : "below"} our ${money(v)}`})</span>. You'd keep ${B.own - o.pct}%, worth about ${money(imp * (B.own - o.pct) / 100)} at that price.</p>`; })()}`).join("")}</div>` : ""}</section>`;
  const trustC = `<section class="card"><div class="card-h"><h2>Supporters' trust</h2><span>${moodBar(T.rel)} <span class="small muted">relations ${Math.round(T.rel)}</span></span></div>
    <dl class="ledger"><dt>Members</dt><dd>${T.members.toLocaleString("en-GB")}</dd><dt>Seat on the board</dt><dd>${T.seat ? "Yes" : "No"}</dd>${T.freeze ? `<dt>Ticket price freeze</dt><dd>${seasonLabel(T.freeze)}</dd>` : ""}<dt>Under-18 tickets</dt><dd>${T.u18 ? "Half price" : "Full price"}</dd></dl>
    <p class="small muted" style="margin:10px 0">The organised fans. They make demands through the season. When supporters are angry and relations are poor, they protest at home games: smaller crowds and bad headlines.</p>
    <div class="row"><button class="btn sm" data-act="meettrust" ${T.met === G.year ? "disabled" : ""}>Meet the trust${T.met === G.year ? " (done this year)" : ""}</button>${!T.seat ? `<button class="btn sm" data-act="trustseat">Offer them a board seat</button>` : ""}<button class="btn sm" data-act="u18" ${T.u18Y === G.year ? "disabled" : ""}>${T.u18 ? "End half-price under-18s" : "Half-price under-18s"}${T.u18Y === G.year ? " (changed this year)" : ""}</button></div>
    <p class="small muted" style="margin:6px 0 0">${T.u18 ? `Under-18s pay half for match tickets: a little less at the gate, more young fans for the future. Ending it upsets the supporters${T.u18Ask ? ", and the trust most of all: they asked for it" : ""}.` : "Let under-18s in at half price: a little less at the gate, but the fans like it and more young supporters come."} You can change it once a season.</p></section>`;
  const so = G.saleOffers || [];
  const sale = `<section class="card"><div class="card-h"><h2>Sell the club</h2></div><p class="small muted" style="margin-bottom:8px">Sell your ${B.own}% and buy another club with the money. The investors, loans and debts stay with this club.</p>
    ${so.length ? `<div class="stack" style="gap:8px">${so.map((o, i) => `<div class="row between offer"><span><b>${esc(o.name)}</b><br><span class="small muted">${OWNER_STYLES[o.style].l}: ${OWNER_STYLES[o.style].d}</span></span><span class="row"><b class="num">${money(o.amt)}</b><button class="btn sm danger" data-act="acceptsale" data-i="${i}">Sell</button></span></div>`).join("")}</div>` : `<button class="btn" data-act="putsale">Put the club up for sale</button>`}
    ${(G.career || []).length ? `<h3 style="margin:12px 0 6px">Clubs you've owned</h3>${G.career.map(x => x.lost ? `<p class="small">${esc(x.club)}, ${x.from}–${x.to}: <span class="bad">lost in administration</span>, sold by the administrators to ${esc(x.by)}.</p>` : `<p class="small">${esc(x.club)}, ${x.from}–${x.to}: sold to ${esc(x.by)} for ${money(x.sold)}</p>`).join("")}` : ""}</section>`;
  return `<div class="grid2"><div class="stack">${visionCard()}${objectivesCard()}<p class="small muted" style="margin:-4px 0 4px">Staff targets are set on the <button class="lnk small" data-act="page" data-p="staff">Staff</button> page, one tab for each member of staff.</p>${own}</div><div class="stack">${trustC}${sale}</div></div>`;
}
function objectivesCard() {
  const o = G.obj && G.obj.y === G.year ? G.obj : null, canSet = G.phase === "summer";
  if (!canSet || o) {
    const c = my();
    return `<section class="card"><div class="card-h"><h2>This season's targets</h2>${o && G.phase === "summer" ? `<button class="btn sm" data-act="objreset">Change</button>` : ""}</div>
      ${o ? `<dl class="ledger">${Object.keys(OBJ).filter(k => o[k] && o[k] !== "none").map(k => `<dt>${objLabel(k)}</dt><dd>${objText(k, o[k])}${typeof o[k] === "number" ? ` <span class="small muted">· ${LVL_NAME[o[k]].toLowerCase()}</span>` : ""}</dd>`).join("")}<dt>Squad suggests</dt><dd>${ord(o.exp)} place</dd>${G.phase === "season" ? `<dt>Now</dt><dd>${ord(posOf(c.lg, c.id))}</dd>` : ""}</dl>` : `<p class="muted">No targets were set this season. Set them in pre-season.</p>`}</section>`;
  }
  const L = clubTargetLevels();
  return `<section class="card summary"><div class="card-h"><h2>Set this season's targets</h2></div>
    <p class="small muted" style="margin-bottom:10px">They're announced to the fans. Pick a level for each, or no target. The squad currently looks like a ${ord(expectedPos())}-place side; the manager will say if ${pr(mgr(), "he")} thinks a league target is unrealistic.</p>
    <div class="price-grid">${Object.entries(L).map(([k, v]) => `<label class="small"><b>${objLabel(k)}</b><select id="obj-${k}">${LVL_NAME.map((n, i) => `<option value="${i}">${i ? `${n}: ${OBJ[k].txt(v[i - 1])}` : n}</option>`).join("")}</select></label>`).join("")}</div>
    <p class="small muted" style="margin-top:8px">Meeting a harder target raises the club's standing and (for football and youth targets) wins more new supporters, the hardest most of all. Financial targets matter to the board, not the supporters (only real ruin, administration, turns the supporters against you); falling short costs more the further short you finish. Finishing where the squad suggested (or better) is never a failure in the league, and beating it counts in your favour.</p>
    <div class="row" style="margin-top:10px"><button class="btn primary" data-act="setobj">Announce targets</button></div></section>`;
}


/* ---------- Network ---------- */
// A club's team average: its manager's first-choice eleven, on the 1-20 scale.
const teamAvg = x => { const xi = pickXI(x); return xi.length ? r20(avg(xi.map(o => roleRating(o.p, o.slot)))) : "—"; };
// The average of the team averages in a club's division (abroad: its country's league), worked out once a week.
let DIVAVG = { k: null, m: {} };
const divAvg = x => { const key = `${G.year}.${G.phase}.${G.week}`; if (DIVAVG.k !== key) DIVAVG = { k: key, m: {} };
  const g = x.abroad ? "c:" + x.country : "l:" + x.lg, ids = x.abroad ? G.foreign.filter(id => CL(id).country === x.country) : G.leagues[x.lg].clubs;
  return DIVAVG.m[g] ??= r20(avg(ids.map(CL).map(c => { const xi = pickXI(c); return xi.length ? avg(xi.map(o => roleRating(o.p, o.slot))) : 0; }).filter(Boolean))); };
const avgPair = x => `team average <b>${teamAvg(x)}</b> <span class="muted">(${x.abroad ? "league" : "division"} ${divAvg(x)})</span>`;
// The young players a partner club would lend you (outside its first team, at your level), best now first (1.2.129).
// A club's youth set-up at a glance: academy level, its youth manager's scouting (staff 1-20 scale) and reputation.
// A feeder's academy: its record with youth decides how good the youngsters it offers you on first refusal tend to be
// (it doesn't change how your players develop on loan there: that's its coaching and training ground).
const FEEDER_YOUTH = { good: "the youngsters it offers you on first refusal tend to be better", poor: "the youngsters it offers you on first refusal tend to be a little weaker" };
const youthLine = x => { const w = pedigreeWord(x); return `Academy level <b>${x.acadLvl || 0}</b>/10 · youth scouting ${rb(sr20(aiYouthScout(x)))}${w ? ` · <span class="${w[1]}">${w[0].toLowerCase()}</span> <span class="small muted">(${w[1] === "good" ? FEEDER_YOUTH.good : FEEDER_YOUTH.poor})</span>` : ""}`; };
function partnerLendable(x, c = my()) { const xi = new Set(pickXI(x).map(o => o.p.id)); return x.squad.map(P).filter(q => !q.acad && !q.loan && !xi.has(q.id) && lendsTo(q, c)).sort((a, b) => ovrEstimate(b)[1] + ovrEstimate(b)[0] - ovrEstimate(a)[1] - ovrEstimate(a)[0]); }
// A parent club's young players you could borrow: name and position on one line with what he'd cost you, his age,
// rating and potential (plain, so nothing wraps awkwardly on a phone) underneath.
function partnerLoanRows(x, avail, max) {
  const cost = (q, t) => !loansOpen() ? `<span class="muted">${pw(q.wage)}</span>` : t.no ? `<span class="muted">not this window</span>` : t.min <= 0 ? `<b class="good">Free</b>` : `<b>${Math.round(t.min * 100)}%</b> <span class="muted">· ${pw(q.wage * t.min)}</span>`;
  return `<div class="loanlist">${avail.slice(0, max).map(q => { const t = playerLoanTerms(q, x);
    return `<div class="loanrow"><div class="row between" style="gap:8px;flex-wrap:nowrap"><span style="min-width:0"><span class="pos">${q.pos}</span> <button class="lnk" data-act="player" data-id="${q.id}">${esc(q.name)}</button></span><span class="small" style="white-space:nowrap">${cost(q, t)}</span></div>
      <div class="small muted">${q.age} · rated ${range(ovrEstimate(q))} · wage ${pw(q.wage)}</div></div>`; }).join("")}${avail.length > max ? `<p class="small muted">…and ${avail.length - max} more.</p>` : ""}</div>`;
}
// Sorting the clubs you could take on as feeders.
/* Youth recruitment: who they bring in (academy level, youth scouting, their record with youngsters). Youth development:
   how fast young players grow there (training ground and the coach's skill at developing players, as growth reads them). */
const youthRecScore = x => (x.acadLvl || 0) * 6 + aiYouthScout(x) * .4 + youthPedigree(x) * 3;
const youthDevF = x => { const e = envOf(x); return .62 + e.train * .045 + e.dev * .004; };
const youthDev20 = x => clamp(Math.round((youthDevF(x) - .7) / .65 * 19 + 1), 1, 20);
const FEED_SORT = { div: (a, b) => a.tier - b.tier || b.rep - a.rep, cheap: (a, b) => feederAsk(a) - feederAsk(b), dear: (a, b) => feederAsk(b) - feederAsk(a), rec: (a, b) => youthRecScore(b) - youthRecScore(a), dev: (a, b) => youthDevF(b) - youthDevF(a), team: (a, b) => teamAvgN(b) - teamAvgN(a) };
const teamAvgN = x => avg(pickXI(x).map(o => o.p.ovr));
// Your prospects (23 or under, still growing, not in your first team) for whom a club's division is a real test: good
// enough to get games (no more than a point below its average starter), not so easy that growth slows.
function rightLevel(x) { const c = my(), xi = new Set(pickXI(c).map(o => o.p.id)), L = divLevel20(x);
  return c.squad.map(P).filter(q => q && q.age <= 23 && q.pot > q.ovr && !xi.has(q.id) && !q.loan && (!q.acad || q.age >= 16) && to20(q.ovr) >= L - 1 && challengeF(q, x) >= 1).sort((a, b) => b.pot - a.pot); }
function pgNet() {
  const c = my(), N = net(), PT = partners();
  const fsrt = FEED_SORT[SUB.fsort] ? SUB.fsort : "div", fees = sum(PT, p => CL(p.id) ? affilFee(CL(p.id)) : 0), cost = feederFunding();
  const money3 = `<p class="small" style="margin-bottom:10px">Partners pay you <b class="good">${money(fees)}</b> a year · feeders cost you <b class="bad">${money(cost)}</b> a year · net <b class="${fees - cost >= 0 ? "good" : "bad"}">${fees - cost >= 0 ? "+" : "−"}${money(Math.abs(fees - cost))}</b></p>`;
  // Finding a partner: filter by country, and for England by division.
  const cty = SUB.pcty || "", lg = SUB.plg || "", all = partnerCands();
  const srt = SUB.psort || "rep", list = all.filter(x => (!cty || (cty === "ENG" ? !x.abroad : x.country === cty)) && (!lg || x.lg === lg) && (!SUB.pcover || partnerCover(x) * 100 >= SUB.pcover - 1e-9))
    .sort(srt === "fee" ? (a, b) => affilFee(b) - affilFee(a) || b.rep - a.rep : srt === "yes" ? (a, b) => partnerChance(b) - partnerChance(a) || affilFee(b) - affilFee(a) : srt === "cover" ? (a, b) => partnerCover(b) - partnerCover(a) || affilFee(b) - affilFee(a) : (a, b) => b.rep - a.rep);
  const ctys = [...new Set(all.filter(x => x.abroad).map(x => x.country))];
  const lgs = [...new Set(all.filter(x => !x.abroad).map(x => x.lg))];
  const partner = `<section class="card"><div class="card-h"><h2>Partner clubs</h2><span class="small muted">${PT.length} of ${MAX_PARTNERS}</span></div>${money3}
    <p class="small muted" style="margin-bottom:10px">Bigger clubs you're a feeder to: any English club in a division above you, or a club abroad. Each pays you a yearly affiliation fee (more from a club abroad or in the Premier Division), and each window offers players on loan, usually covering a set share of their wages (shown for each club; not guaranteed for every player). In return they can approach your best academy prospects (16–18) with a professional contract: you're warned in your inbox and can offer him a better deal, pay him to stay, or let him go for compensation.</p>
    ${PT.length ? `<div class="filters" style="margin-bottom:8px"><label class="f">Players on loan at<select data-act="plshare">${[[0, "Any wage share"], [20, "20% or less"], [10, "10% or less"], [0.001, "Free (they pay it all)"]].map(([v, l]) => `<option value="${v}" ${String(SUB.plshare || 0) === String(v) ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>` : ""}
    ${PT.map(p => { const x = CL(p.id), xi = new Set(pickXI(x).map(o => o.p.id)), avail = x.squad.map(P).filter(q => !q.acad && !q.loan && !xi.has(q.id) && lendsTo(q, c) && (!SUB.plshare || playerLoanTerms(q, x).min * 100 <= SUB.plshare + 1e-9)).sort((a, b) => ovrEstimate(b)[1] + ovrEstimate(b)[0] - ovrEstimate(a)[1] - ovrEstimate(a)[0]), n = avail.length;
      // The young players they'd lend you: outside their first team and at your level. Tap one to ask for him.
      const list = n && !G.acadOnly ? `<details style="margin-top:6px"><summary class="small">Players they'd lend you (${n})</summary>${partnerLoanRows(x, avail, 8)}<p class="small muted" style="margin-top:4px">Tap a player to ask to borrow him${loansOpen() ? "" : " when the window opens"}. They also offer one or two each window.</p></details>` : "";
      return `<div class="offer"><div class="row between"><span>${crest(x, 22)} ${clubLink(x)}<br><span class="small muted">${esc(clubWhere(x))} · ${avgPair(x)} · since ${p.since} · pays you ${money(affilFee(x))} a year · usually covers ${Math.round(partnerCover(x) * 100)}% of loan wages${n ? "" : SUB.plshare ? " · none on loan at that wage share" : " · no players at your level yet"}</span></span><span class="row">${moodBar(p.rel)}<button class="btn sm danger" data-act="endpartner" data-id="${x.id}">End</button></span></div>${list}</div>`; }).join("")}
    ${PT.length >= MAX_PARTNERS ? "" : !all.length ? `<p class="muted">There's no club above you to partner with.</p>` : `<h3 style="margin:12px 0 6px">Find a partner</h3>
      <button class="btn primary" data-act="autopartners" style="margin-bottom:8px">Find the best-paying partners (${MAX_PARTNERS - PT.length} place${MAX_PARTNERS - PT.length === 1 ? "" : "s"} free)</button>
      <div class="filters"><label class="f">Country<select data-act="pcty"><option value="">Anywhere</option><option value="ENG" ${cty === "ENG" ? "selected" : ""}>England</option>${ctys.map(k => `<option value="${k}" ${cty === k ? "selected" : ""}>${esc(COUNTRY[k].name)}</option>`).join("")}</select></label>
        <label class="f">Loan wages they usually cover<select data-act="pcover">${[[0, "Any"], [80, "80% or more"], [100, "All of it"]].map(([v, l]) => `<option value="${v}" ${(SUB.pcover || 0) === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="f">Sort by<select data-act="psort">${[["rep", "Best known"], ["fee", "Most money for you"], ["cover", "Covers most loan wages"], ["yes", "Likeliest to say yes"]].map(([k, l]) => `<option value="${k}" ${srt === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        ${cty === "ENG" ? `<label class="f">Division<select data-act="plg"><option value="">Any</option>${lgs.sort().map(k => `<option value="${k}" ${lg === k ? "selected" : ""}>${esc(LEAGUES[k].name)}</option>`).join("")}</select></label>` : ""}</div>
      <p class="small muted" style="margin:6px 0">${list.length} club${list.length === 1 ? "" : "s"}${list.length > 12 ? `: showing the top 12 (${{ rep: "best known", fee: "most money", cover: "covers most loan wages", yes: "likeliest to say yes" }[srt]})` : ""}. You can approach each club once a year.</p>
      <div class="stack" style="gap:6px">${list.slice(0, 12).map(x => `<div class="row between offer" style="gap:8px"><span>${crest(x, 18)} ${clubLink(x)} <span class="small muted">${esc(clubWhere(x))} · ${avgPair(x)}${x.own ? " · " + OWNER_STYLES[x.own.style].l.toLowerCase() : ""} · ${money(affilFee(x))}/yr · usually covers ${Math.round(partnerCover(x) * 100)}% of loan wages</span></span><span class="row" style="flex-wrap:nowrap"><span class="small muted">${pctTxt(partnerChance(x) * 100)}</span>${askedPartner(x) ? `<span class="small muted">asked</span>` : `<button class="btn sm" data-act="approach" data-id="${x.id}">Approach</button>`}</span></div>`).join("") || `<p class="muted small">No clubs match.</p>`}</div>`}</section>`;
  const feeders = `<section class="card"><div class="card-h"><h2>Feeder clubs</h2><span class="small muted">${N.feeders.length} of ${MAX_FEEDERS}</span></div>${money3}
    <p class="small muted" style="margin-bottom:10px">Clubs in lower divisions that you fund: each asks a set amount a year. The money raises their standard and facilities each summer. They take your young players on loan first (they pay half the wages), and they give you first refusal on their best youngsters at a discount that grows with the relationship.</p>
    ${N.feeders.map(f => { const x = CL(f.id), out = (G.loanList || []).map(id => G.players[id]).filter(p => p && p.loan && p.loan.to === x.id && p.loan.from === c.id);
      return `<div class="offer"><div class="row between"><span>${crest(x, 18)} ${clubLink(x)} <span class="small muted">${LEAGUES[x.lg].name} · ${avgPair(x)} (yours ${teamAvg(c)})<br>${youthLine(x)}</span></span><span class="row">${moodBar(f.rel)}<button class="btn sm danger" data-act="dropfeeder" data-id="${x.id}">End</button></span></div>
        <div class="row small" style="margin-top:6px"><span>Funding <b>${money(feederAsk(x))}</b>/yr <span class="muted">(what they ask)</span></span><span class="muted">${out.length ? "On loan there: " + out.map(p => esc(p.name)).join(", ") : "None of your players there."}</span></div></div>`; }).join("")}
    ${N.feeders.length < MAX_FEEDERS ? (feederCands().length ? `<h3 style="margin:12px 0 6px">Add a feeder</h3>
      <div class="filters"><label class="f">Sort by<select data-act="fsort">${[["div", "Highest division"], ["cheap", "Cheapest for you"], ["dear", "Most expensive"], ["rec", "Best youth recruitment"], ["dev", "Best youth development"], ["team", "Strongest team"]].map(([k, l]) => `<option value="${k}" ${fsrt === k ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
      <div class="stack" style="gap:6px">${feederCands().sort(FEED_SORT[fsrt]).slice(0, 8).map(x => `<div class="row between offer"><span>${crest(x, 18)} ${clubLink(x)} <span class="small muted">${LEAGUES[x.lg].name} · ${avgPair(x)}<br>${youthLine(x)} · youth development <b>${youthDev20(x)}</b>/20 · asks <b>${money(feederAsk(x))}</b>/yr${(() => { const f = rightLevel(x); return f.length ? `<br><span class="good">The right level for ${f.slice(0, 3).map(q => esc(q.name)).join(", ")}${f.length > 3 ? ` and ${f.length - 3} more` : ""}</span>` : ""; })()}</span></span><button class="btn sm" data-act="addfeeder" data-id="${x.id}">Make a feeder</button></div>`).join("")}</div>` : `<p class="muted">No division below you to recruit feeders from yet.</p>`) : ""}
    <p class="small muted" style="margin-top:8px">Loan a player out from his page in the Squad tab.</p></section>`;
  return `<div class="grid2"><div class="stack">${feeders}</div><div class="stack">${partner}</div></div>`;
}

/* ---------- Competitions: league and cups ---------- */
/* (1.2.389) The Table page: your league first, then every English league, the leagues abroad by country, and the cups
   (domestic and European), each with tabs of its own. Links that name a cup or competition open it under Cups. */
function pgComps() {
  let top = SUB.comp || (G.phase === "summer" ? "pre" : "mine");
  if (top === "league") top = "mine"; else if (top === "abroad") top = "eur"; else if (CUP_DEF[top] || CONT[top]) { SUB.cup = top; top = "cups"; }
  if (top === "pre" && G.phase !== "summer") top = "mine";
  if (G.club == null && (top === "mine" || top === "pre")) top = "eng"; SUB.comp = top;  // (1.2.632) between clubs
  const seg = (k, v, l, on) => `<button data-act="sub" data-k="${k}" data-v="${v}" aria-pressed="${on}">${l}</button>`;
  const tabs = `<div class="seg" style="margin-bottom:12px">${G.phase === "summer" && G.club != null ? seg("comp", "pre", "Pre-season", top === "pre") : ""}${G.club != null ? seg("comp", "mine", esc(LEAGUES[my().lg].name), top === "mine") : ""}${seg("comp", "eng", "English leagues", top === "eng")}${seg("comp", "eur", "European leagues", top === "eur")}${seg("comp", "cups", "Cups", top === "cups")}</div>`;
  const chips = (k, list, on) => `<div class="chips" style="margin-bottom:12px">${list.map(([v, l]) => seg(k, v, l, v === on)).join("")}</div>`;
  if (top === "pre") return tabs + preseasonHTML();
  if (top === "mine") return tabs + pgLeagueInner(my().lg);
  if (top === "eng") { const k = LEAGUES[SUB.league] ? SUB.league : G.club != null ? my().lg : (((G.career || []).slice(-1)[0] || {}).id != null && CL(G.career.slice(-1)[0].id) || {}).lg || LG_KEYS[0]; return tabs + chips("league", LG_KEYS.map(x => [x, esc(LEAGUES[x].name)]), k) + pgLeagueInner(k); }
  if (top === "eur") return tabs + abroadHTML(chips);
  const mineCups = Object.keys(CUP_DEF).filter(k => CUP_DEF[k].tiers.includes((my() || {}).tier)), all = [...Object.keys(CUP_DEF), ...Object.keys(CONT)];
  const tab = all.includes(SUB.cup) ? SUB.cup : mineCups[0] || all[0];
  const ctabs = tabs + chips("cup", all.map(k => [k, esc((CUP_DEF[k] || CONT[k]).name) + (CUP_DEF[k] && !mineCups.includes(k) ? " ·" : "")]), tab);
  if (CONT[tab]) return ctabs + contHTML(tab);
  return cupHTML(tab, ctabs);
}
function cupHTML(tab, tabs) {
  const K = (G.cups || {})[tab], D = CUP_DEF[tab]; if (!K) return tabs + `<p class="muted">Not started.</p>`;
  const rounds = [...new Set(K.log.map(x => x.r))];
  // The winner of a played tie is in bold (the loser greyed); a shootout names who won it.
  const side = (t, id, done) => { const x = CL(id), won = done && t.w === id, lost = done && t.w != null && t.w !== id; return `<span class="${lost ? "muted" : ""}">${won ? "<b>" : ""}${esc(x.name)}${won ? "</b>" : ""} <span class="muted">(${x.tier})</span></span>`; };
  const tieRow = (t, done) => { const mine = t.h === G.club || t.a === G.club; return `<div class="${mine ? "me-row" : ""}"><div class="row between small">${side(t, t.h, done)}<b class="num">${done ? `${t.pens && t.w === t.h ? "p " : ""}${t.hg}–${t.ag}${t.pens && t.w === t.a ? " p" : ""}` : "v"}</b><span style="text-align:right">${side(t, t.a, done).replace("<span class=\"", "<span style=\"text-align:right\" class=\"")}</span></div>${done && t.pens && t.w != null ? `<p class="small muted" style="text-align:center;margin:0">${esc(CL(t.w).name)} win on penalties</p>` : ""}</div>`; };
  return tabs + `<div class="grid2"><div class="stack">
    ${K.ties && K.win == null ? `<section class="card"><div class="card-h"><h2>${K.name}</h2><span class="small muted">week ${D.weeks[K.round] + 1}</span></div>${K.ties.filter(t => t.h === G.club || t.a === G.club).map(t => tieRow(t)).join("")}<details><summary class="small">All ${K.ties.length} ties</summary>${K.ties.map(t => tieRow(t)).join("")}</details></section>` : ""}
    ${K.win != null ? `<section class="card summary"><h2>🏆 ${esc(CL(K.win).name)}</h2></section>` : ""}
    ${rounds.reverse().map(r => { const ts = K.log.filter(x => x.r === r), mine = ts.filter(t => t.h === G.club || t.a === G.club); return `<section class="card"><div class="card-h"><h3>${r}</h3></div>${mine.map(t => tieRow(t, true)).join("")}${ts.length > 4 ? `<details><summary class="small">All results</summary>${ts.map(t => tieRow(t, true)).join("")}</details>` : ts.filter(t => !mine.includes(t)).map(t => tieRow(t, true)).join("")}</section>`; }).join("")}
  </div><div class="stack"><section class="card"><div class="card-h"><h3>${D.name}</h3></div><p class="small">${D.tiers.length === 7 ? "Every club in the pyramid" : "Tiers " + D.tiers[0] + "–" + D.tiers[D.tiers.length - 1]}. One-off ties, penalties if level.</p>
    <dl class="ledger" style="margin-top:8px">${D.prize.map((p, i) => `<dt>Win in round ${i + 1}</dt><dd>${money(p)}</dd>`).join("")}<dt>Winners</dt><dd>${money(D.win)}</dd></dl>
    ${G.cupsLast && G.cupsLast[tab] && G.cupsLast[tab].win != null ? `<p class="small muted" style="margin-top:8px">Last season: ${esc(CL(G.cupsLast[tab].win).name)}</p>` : ""}</section></div></div>`;
}

/* ---------- Rival owners ---------- */
/* ---------- you against your division ----------
   Your own figures are your books; other clubs' are estimates from their division, standing, support, ground and
   owner (how they price tickets, how hard they push the brand). */
function clubNumbers(x) {
  if (isMine(x)) { const att = (x.att || []).length ? Math.round(avg(x.att)) : matchdayForecast(x).crowd;
    return { rep: x.rep, budget: x.budget.wages, tbud: Math.max(0, (x.budget.transfer || 0) - (x.spentT || 0)), wages: wageBill(x), ticket: x.prices.ticket, att, staff: staffBill(x), comm: commercialValue(x), merch: Math.max(0, merchFor(x)) * 52, cap: capacity(x), fans: x.fans }; }
  const { ticket, att, staff, comm, merch } = aiEstimate(x);
  return { rep: x.rep, budget: x.abroad ? 0 : aiBudget(x), tbud: x.abroad ? 0 : Math.max(0, tbOf(x)), wages: sum(x.squad, id => G.players[id] ? G.players[id].wage : 0), ticket, att, staff, comm, merch, cap: x.cap || 0, fans: x.fans };
}
function compareCard(c) {
  const clubs = G.leagues[c.lg].clubs.map(CL), rows = clubs.map(x => ({ x, ...clubNumbers(x) })), others = rows.filter(r => !isMine(r.x));
  const av = k => avg(others.map(r => r[k])), me = rows.find(r => isMine(r.x));
  const rank = k => rows.filter(r => r[k] > me[k]).length + 1;
  const vs = (k, f, lowGood) => { const a = av(k), d = a ? (me[k] - a) / a : 0; return `<tr><td style="text-align:left">${f[0]}</td><td class="num">${f[1](me[k])}</td><td class="num muted">${f[1](a)}</td><td class="num small ${Math.abs(d) < .05 || lowGood === null ? "muted" : (d > 0) !== !!lowGood ? "good" : "warn"}">${d > 0 ? "+" : ""}${Math.round(d * 100)}%</td><td class="num small">${ord(rank(k))}</td></tr>`; };
  const F = { rep: ["Prestige", v => Math.round(v)], budget: ["Wage budget (a year)", v => money(v)], tbud: ["Transfer budget left", v => money(v)], wages: ["Squad wages (total)", v => pw(v)], ticket: ["Match ticket", v => money(v)], att: ["Average crowd", v => Math.round(v).toLocaleString("en-GB")],
    staff: ["Staff wages (a year)", v => money(v)], comm: ["Commercial value (a year)", v => money(v)], merch: ["Merchandise (a year)", v => money(v)], cap: ["Stadium", v => Math.round(v).toLocaleString("en-GB")], fans: ["Supporters", v => Math.round(v).toLocaleString("en-GB")] };
  return `<section class="card"><div class="card-h"><h2>You against your division</h2><span class="small muted">${esc(LEAGUES[c.lg].name)}</span></div>
    <div class="tbl-wrap"><table class="sq"><thead><tr><th style="text-align:left"></th><th>You</th><th>Division avg</th><th>Diff</th><th>Rank</th></tr></thead><tbody>
    ${["rep", "budget", "tbud", "wages", "ticket", "att", "staff", "comm", "merch", "cap", "fans"].map(k => vs(k, F[k], k === "ticket" ? null : k === "wages" || k === "staff" || k === "budget" || k === "tbud" ? null : false)).join("")}</tbody></table></div>
    <h3 style="margin:14px 0 6px">Club by club</h3>
    ${sortTable("cmp-div", [
      { k: "name", l: "Club", left: true, v: r => r.x.name, f: r => `${crest(r.x, 14)} <button class="lnk" data-act="club" data-id="${r.x.id}">${isMine(r.x) ? `<b>${esc(r.x.name)}</b>` : esc(r.x.name)}</button>` },
      { k: "rep", l: "Prestige", r: true, v: r => r.rep, f: r => Math.round(r.rep) },
      { k: "budget", l: "Wage budget", r: true, v: r => r.budget, f: r => money(r.budget) },
      { k: "tbud", l: "To spend", r: true, v: r => r.tbud, f: r => money(r.tbud) },
      { k: "wages", l: "Wages", r: true, v: r => r.wages, f: r => pw(r.wages) },
      { k: "ticket", l: "Ticket", r: true, v: r => r.ticket, f: r => money(r.ticket) },
      { k: "att", l: "Crowd", r: true, v: r => r.att, f: r => r.att.toLocaleString("en-GB") },
      { k: "staff", l: "Staff", r: true, v: r => r.staff, f: r => money(r.staff) },
      { k: "comm", l: "Commercial", r: true, v: r => r.comm, f: r => money(r.comm) },
      { k: "merch", l: "Merch", r: true, v: r => r.merch, f: r => money(r.merch) },
      { k: "cap", l: "Stadium", r: true, v: r => r.cap, f: r => r.cap.toLocaleString("en-GB") },
      { k: "fan", l: "Support", left: true, v: r => topFan(r.x), f: r => `<span class="small" style="white-space:nowrap"><span class="dot" style="background:${FAN_COL[topFan(r.x)]}"></span> ${FAN_KINDS[topFan(r.x)][0]} ${fanMix(r.x)[topFan(r.x)]}%</span>` },
    ], rows, { sort: { k: "rep", d: -1 }, quiet: true })}
    <p class="small muted" style="margin-top:6px">Your figures are your own books (crowd: this season's average, or the forecast before your first home game). Other clubs' are estimates from their division, standing, support, ground and owner. Wages are a week; staff and commercial are a year.</p></section>`;
}
/* Your derbies: on the Office's Club tab (compact) and the Rivals page (full). */
function derbiesCard(full) {
  const L = myDerbies(), rec = r => r[0] + r[1] + r[2] ? `${r[0]}W ${r[1]}D ${r[2]}L` : "—";
  const chip = d => `<span class="chip rival${d.lvl === 2 ? " r3" : ""}">${d.lvl === 2 ? "FIERCE" : "LOCAL"}</span>`;
  const body = !L.length ? `<p class="muted small">No derbies yet. Neighbours, years of title fights or a grudge make one.</p>` : full
    ? `<div class="tbl-wrap"><table class="sq"><thead><tr><th style="text-align:left">Club</th><th style="text-align:left">Derby</th><th style="text-align:left">Why</th><th>Distance</th><th>Division</th><th>Record</th></tr></thead><tbody>${L.map(d => `<tr class="click" data-act="club" data-id="${d.x.id}"><td style="text-align:left">${crest(d.x, 14)} ${esc(d.x.name)}</td><td style="text-align:left">${chip(d)}</td><td style="text-align:left" class="small">${d.why}</td><td class="num">${d.km != null ? d.km + " km" : "—"}</td><td class="small">${esc(LEAGUES[d.x.lg].name)}</td><td class="num">${rec(d.rec)}</td></tr>`).join("")}</tbody></table></div>
      <p class="small muted" style="margin-top:8px">Derbies are for good, whichever divisions the clubs end up in. They bring bigger crowds and bigger swings in supporter mood, and rival clubs charge more to sell to each other. Records count competitive games since record-keeping began.</p>`
    : L.map(d => `<div class="row between small" style="padding:4px 0"><span>${crest(d.x, 14)} ${clubLink(d.x)} ${chip(d)}</span><span class="muted">${d.why}${d.km != null ? " · " + d.km + " km" : ""} · ${d.rec[0] + d.rec[1] + d.rec[2] ? rec(d.rec) : "no games yet"}</span></div>`).join("");
  return `<section class="card"><div class="card-h"><${full ? "h2" : "h3"}>Derbies</${full ? "h2" : "h3"}>${full ? "" : `<button class="lnk small" data-act="sub" data-k="riv" data-v="derby" data-p="rivals">Rivals</button>`}</div>${body}</section>`;
}
function pgRivals() {
  const c = my(), mine = G.leagues[c.lg].clubs.map(CL).filter(x => !isMine(x));
  const rich = G.clubs.filter(x => !x.gone && x.own && !isMine(x)).sort((a, b) => b.own.wealth - a.own.wealth).slice(0, 10);
  const row = x => `<tr class="click" data-act="club" data-id="${x.id}"><td style="text-align:left">${crest(x, 14)} ${esc(x.name)}${isDerby(c, x) ? ' <span class="chip rival">' + (derbyLevel(c, x) === 2 ? 'FIERCE DERBY' : 'DERBY') + '</span>' : ""}${x.own.target === c.id ? ' <span class="chip rival r3">HOSTILE</span>' : ""}</td><td style="text-align:left" class="small">${esc(x.own.name)}</td><td style="text-align:left"><span class="chip list">${OWNER_STYLES[x.own.style].l}</span></td><td class="num">${x.own.wealth ? money(x.own.wealth) : "—"}</td><td class="num">${x.own.since}</td><td class="small">${LEAGUES[x.lg].name}</td><td class="num">${Math.round(x.rep)} <span class="small muted">${esc(prestigeWord(x.rep))}</span></td><td class="num">${rb(s20(handsOn(x.own)))}</td></tr>`;
  const head = `<thead><tr><th style="text-align:left">Club</th><th style="text-align:left">Owner</th><th style="text-align:left">Style</th><th>Fortune</th><th>Since</th><th>Division</th><th>Prestige</th><th>Hands-on</th></tr></thead>`;
  const h = hostileOf(c), tab = SUB.riv || "cmp";
  const TABS = [["cmp", "Compare"], ["derby", "Derbies"], ["div", "Division"], ["rich", "Richest"], ["styles", "Owner styles"]];
  const banner = h ? `<section class="card summary" style="margin-bottom:16px"><div class="card-h"><h2>Hostile neighbour: ${esc(h.name)}</h2></div><p>${esc(h.own.name)} bought ${esc(h.name)} in ${h.own.since} to beat you. Expect approaches for your staff and bids for your players, fewer local sponsors and a fight for supporters.</p></section>` : "";
  const body = {
    cmp: () => compareCard(c),
    derby: () => derbiesCard(true),
    div: () => `<section class="card"><div class="card-h"><h2>Your division's owners</h2><span class="small muted">${esc(LEAGUES[c.lg].name)}</span></div><div class="tbl-wrap"><table class="sq">${head}<tbody>${mine.slice().sort((a, b) => b.rep - a.rep).map(row).join("")}</tbody></table></div></section>`,
    rich: () => `<section class="card"><div class="card-h"><h2>The richest owners</h2></div><div class="tbl-wrap"><table class="sq">${head}<tbody>${rich.map(row).join("")}</tbody></table></div></section>`,
    styles: () => `<section class="card"><div class="card-h"><h2>Owner styles</h2></div>${Object.values(OWNER_STYLES).map(s => `<p class="small" style="margin-bottom:6px"><b>${s.l}.</b> ${s.d}</p>`).join("")}
      <p class="small muted">Owners with deep pockets and big profiles near you take local sponsorship from you. Ambitious owners above you come for your staff and pay over the odds for your players. Clubs change hands in takeovers every summer.</p></section>`,
  }[tab] || (() => compareCard(c));
  return `${banner}<div class="chips" style="margin-bottom:14px">${TABS.map(([k, l]) => `<button data-act="sub" data-k="riv" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join("")}</div>${body()}`;
}

/* ---------- pieces for other pages ---------- */
function weatherLine() {
  const c = my(), now = G.wx && WX[G.wx[c.half]], nx = G.wxNext && WX[G.wxNext[c.half]];
  return `<p class="small muted">${now ? `Weather: ${now.ico} ${now.l}` : ""}${nx ? ` · next week ${nx.ico} ${nx.l.toLowerCase()}${nx.off && !hasHeating(c) ? ' <span class="warn">(home games at risk)</span>' : ""}` : ""}</p>`;
}
// The last time a player of yours had his pay raised (or, failing that, when and on what he joined).
function payHistoryLine(p) {
  const L = p.payLog || [], rise = L.find(x => x.why !== "signed" && x.to > x.from), signed = L.find(x => x.why === "signed");
  const join = signed || (G.tlog || []).find(m => m.kind === "in" && m.id === p.id), ago = y => G.year - y === 0 ? "this season" : G.year - y === 1 ? "last season" : `${G.year - y} seasons ago`;
  if (rise) return `<p class="small">Last pay rise: <b>${ago(rise.y)}</b> (${seasonLabel(rise.y)}, ${rise.why}), from ${pw(rise.from)} to ${pw(rise.to)}.</p>`;
  if (join) { const w0 = join.to || join.wage; return `<p class="small">No pay rise on record since he joined ${ago(join.y)} (${seasonLabel(join.y)})${w0 ? ` on ${pw(w0)}${w0 < p.wage ? `; he's on ${pw(p.wage)} now, so he has had rises since, from before records were kept` : ""}` : ""}.</p>`; }
  if (p.yAcad === G.club) return `<p class="small">No pay rise on record since he came through the academy.</p>`;
  return `<p class="small muted">No pay rise on record.</p>`;
}
// For one of your players someone wants: his rating, potential, and whether he's in your starting side.
function myPlayerLine(p) {
  const o = pickXI(my()).find(o => o.p === p), [a, b] = potEstimate(p).map(r20), pot = a === b ? `${a}` : `${a}–${b}`;
  const role = o ? (o.slot === p.pos ? `<span class="good">a starter</span> (${POS_NAME[o.slot].toLowerCase()})` : `<span class="good">a starter</span>, playing out of position at ${POS_NAME[o.slot].toLowerCase()}`)
    : p.acad ? "in the academy" : p.inj ? `not starting (injured, ${p.inj} wk${p.inj > 1 ? "s" : ""})` : `<span class="muted">not in the starting side</span>`;
  const agreed = p.agreed && CL(p.agreed.club) ? ` · <span class="warn">agreed to join ${esc(CL(p.agreed.club).name)} when the window opens</span>` : "";
  return `<p class="small"><button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>${acaChip(p)}: age <b>${p.age}</b>, rated ${rb(r20(p.ovr))}, potential ${range(potEstimate(p))} · ${role}${agreed} · ${seasonBit(p)}</p>${myPlayerStatus(p)}`;
}
/* The best-fitting XI (1.2.33): the eleven fit, registered players whose ratings in the formation's positions add up
   highest (greedy, then swaps until no swap improves it). Ratings only: not the manager's youth focus, minutes targets
   or rotation. */
/* (1.2.307) The manager's free reshuffle: he redoes the whole depth chart with no regard to anyone's usual position. The
   best eleven he can make (each player where he rates highest, keepers in goal), then for every position the best of
   everyone else as cover, up to seven deep; players from other positions are added to that position's chart. */
function freeDepth(c = my()) {
  const form = clubForm(c), slots = FORMS[form], keys = slots.map((s, i) => depthKey(slots, i)), roles = [...new Set(keys)];
  const ok = p => p && !(p.loan && p.loan.from === c.id) && (!p.acad || p.age >= minPlayAge(c)), squad = c.squad.map(P).filter(ok), pool = squad.filter(p => avail(p) && isReg(p, c));
  /* (1.2.645) as the depth chart orders: shown rating first, then potential (your staff's estimate) */
  const pm = new Map(), pot = p => { if (!pm.has(p.id)) pm.set(p.id, potMid(p)); return pm.get(p.id); };
  const val = (p, i) => { if ((slots[i] === "GK") !== (p.pos === "GK")) return -999; const r = depthRating(p, keys[i]); return r20(r) * 1000 + pot(p) * 5; };  // no finer tiebreak: two line-ups equal on what you can see stay as first picked
  const pick = new Array(slots.length).fill(null), used = new Set(), pairs = [];
  slots.forEach((s, i) => pool.forEach(p => pairs.push([val(p, i), i, p]))); pairs.sort((a, b) => b[0] - a[0]);
  for (const [v, i, p] of pairs) if (!pick[i] && !used.has(p.id) && v > -999) { pick[i] = p; used.add(p.id); }
  for (let pass = 0, better = true; better && pass < 20; pass++) { better = false;
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) { const a = pick[i], b = pick[j]; if (!a || !b) continue;
      if (val(b, i) + val(a, j) > val(a, i) + val(b, j) + 1e-9) { pick[i] = b; pick[j] = a; better = true; } }
    /* (1.2.645) and anyone left out who'd be better there takes the place */
    for (let i = 0; i < slots.length; i++) { const a = pick[i]; for (const b of pool) if (!used.has(b.id) && val(b, i) > (a ? val(a, i) : -999) + 1e-9 && val(b, i) > -999) { if (a) used.delete(a.id); pick[i] = b; used.add(b.id); better = true; break; } } }
  const depth = {}, X = {};
  for (const role of roles) { const n = keys.filter(k => k === role).length, top = pick.map((p, i) => keys[i] === role ? p : null).filter(Boolean).sort(depthCmp(role));
    const rest = squad.filter(p => !top.includes(p) && (role === "GK") === (p.pos === "GK")).sort(depthCmp(role)).slice(0, Math.max(0, (role === "GK" ? 3 : 7) - n));  // (1.2.645) starters elsewhere are cover here too, in order
    /* (1.2.645) the rest of this position's players follow, so none is slotted back in above the starters */
    const L = [...top, ...rest], tail = squad.filter(p => p.pos === baseRole(role) && !L.includes(p) && (role === "GK") === (p.pos === "GK")).sort(depthCmp(role));
    depth[role] = [...L, ...tail].map(p => p.id); X[role] = L.filter(p => p.pos !== baseRole(role)).map(p => p.id); }
  return { pick, keys, depth, X };
}
function bestXI(c = my(), form) {
  const slots = FORMS[form || clubForm(c)], pool = c.squad.map(P).filter(p => avail(p) && isReg(p, c) && !(p.loan && p.loan.from === c.id) && (!p.acad || p.age >= minPlayAge(c)));
  // (1.2.192) Only players in that position's depth chart (his own position, or where you've added him): anyone else only to fill a gap.
  const fits = (p, s) => (s === "GK") === (p.pos === "GK"), val = (p, s, i) => fits(p, s) ? roleRating(p, s) - sidePen(p, slotSideAt(slots, i)) + (depthOK(p, c, depthKey(slots, i)) ? 0 : -500) : -999;  // (1.2.178) his wrong side costs a little
  const pick = new Array(slots.length).fill(null), used = new Set();
  const pairs = []; slots.forEach((s, i) => pool.forEach(p => pairs.push([val(p, s, i), i, p]))); pairs.sort((a, b) => b[0] - a[0]);
  for (const [v, i, p] of pairs) if (!pick[i] && !used.has(p.id) && v > -999) { pick[i] = p; used.add(p.id); }
  for (let pass = 0, better = true; better && pass < 20; pass++) { better = false;
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) { const a = pick[i], b = pick[j]; if (!a || !b) continue;  // swap two starters' positions
        if (val(b, slots[i], i) + val(a, slots[j], j) > val(a, slots[i], i) + val(b, slots[j], j) + 1e-9) { pick[i] = b; pick[j] = a; better = true; } }
      for (const q of pool) { if (used.has(q.id)) continue; const a = pick[i];  // bring in someone from the bench
        if (val(q, slots[i], i) > (a ? val(a, slots[i], i) : -999) + 1e-9) { if (a) used.delete(a.id); pick[i] = q; used.add(q.id); better = true; } }
    }
  }
  return slots.map((s, i) => ({ slot: s, p: pick[i], i })).filter(x => x.p);
}
/* The best-chemistry XI (1.2.34): starting from the best XI, swaps and changes that raise the side's chemistry (player
   pairings, the playing style, the side's balance), using only players within three points (shown scale) of the best
   rating available for that position, so it never fields someone far weaker. */
const chemScore = (xi, c = my()) => { const ch = archChem(xi.map((o, i) => ({ ...o, i })), clubStyle(c)); return ch.atk + ch.def; };
function chemXI(c = my()) {
  const base = bestXI(c); if (base.length < 11) return base;
  const slots = FORMS[clubForm(c)], pool = c.squad.map(P).filter(p => avail(p) && isReg(p, c) && !(p.loan && p.loan.from === c.id) && (!p.acad || p.age >= minPlayAge(c)));
  // (1.2.192) Only players in that position's depth chart (unless the best XI had to fill a gap there).
  const kOf = o => depthKey(slots, o.i), gap = new Set(base.filter(o => !depthOK(o.p, c, kOf(o))).map(kOf));
  const fits = (p, o) => (o.slot === "GK") === (p.pos === "GK") && (gap.has(kOf(o)) || depthOK(p, c, kOf(o))), top = {}; for (const o of base) top[kOf(o)] = Math.max(top[kOf(o)] || 0, ...pool.filter(p => fits(p, o)).map(p => roleRating(p, o.slot)));
  const ok = (p, o) => fits(p, o) && r20(roleRating(p, o.slot)) >= r20(top[kOf(o)]) - 3;
  // (1.2.178) A full-back or winger on his wrong side costs what it costs in a game (about .06 of team strength a point)
  const score = xi => { const sd = xiSides(xi); return chemScore(xi, c) - xi.reduce((t, o) => t + sidePen(o.p, sd.get(o)), 0) * .06 + xi.reduce((t, o) => t + roleRating(o.p, o.slot), 0) * .002; };  // rating only breaks ties
  let cur = base.slice(), best = score(cur);
  for (let pass = 0, better = true; better && pass < 12; pass++) { better = false;
    for (let i = 0; i < cur.length; i++) {
      for (let j = i + 1; j < cur.length; j++) { const a = cur[i], b = cur[j]; if (!ok(b.p, { ...a, i: a.i ?? i }) || !ok(a.p, { ...b, i: b.i ?? j })) continue;
        const t = cur.slice(); t[i] = { slot: a.slot, p: b.p, i: a.i ?? i }; t[j] = { slot: b.slot, p: a.p, i: b.i ?? j }; const v = score(t); if (v > best + 1e-9) { cur = t; best = v; better = true; } }
      for (const q of pool) { if (cur.some(o => o.p === q) || !ok(q, { ...cur[i], i: cur[i].i ?? i })) continue;
        const t = cur.slice(); t[i] = { slot: cur[i].slot, p: q, i: cur[i].i ?? i }; const v = score(t); if (v > best + 1e-9) { cur = t; best = v; better = true; } }
    }
  }
  return cur;
}
// A position's depth chart as the Depth chart page shows it: your order if you've set one, otherwise the manager's
// (starters there, then everyone else in that area of the team by rating, then those starting elsewhere).
function depthOrder(c, role) {
  const F = FORMS[clubForm(c)], xi = pickXI(c), startsAt = new Map(xi.map(o => [o.p.id, depthKey(F, o.i)]));
  const all = c.squad.map(P).filter(p => p && (!p.acad || acadOK(p, c) || acadIn(p, c, role)) && !(p.loan && p.loan.from === c.id) && (role === "GK") === (p.pos === "GK") && (depthLine(p, role) || startsAt.get(p.id) === role))
    .sort(depthCmp(role)).map(p => p.id);
  const mine = depthSync(c, role);
  if (mine) return [...mine.filter(id => all.includes(id)), ...all.filter(id => !mine.includes(id))];
  return [...all.filter(id => startsAt.get(id) === role), ...all.filter(id => !startsAt.has(id)), ...all.filter(id => startsAt.has(id) && startsAt.get(id) !== role)];
}
// For inbox cards about your player (loan requests, bids): is he on a list, and where does he sit in the depth chart?
function myPlayerStatus(p) {
  const c = my(), lists = [p.list ? `<span class="chip req">TRANSFER LISTED · ${LIST_WHO[listWho(p)][0]}</span>` : "", p.loanList ? '<span class="chip acad">LOAN LISTED</span>' : "", p.nfs ? '<span class="chip hg">NOT FOR SALE</span>' : "", p.keep ? '<span class="chip hg">PROTECTED</span>' : ""].filter(Boolean).join(" ");
  const L = depthOrder(c, depthRoleOf(p)), i = L.indexOf(p.id), ahead = L.slice(0, Math.max(0, i)).map(id => G.players[id]).filter(Boolean);
  const nStart = (FORMS[clubForm(c)] || []).filter(s => s === p.pos).length;
  const depth = i < 0 ? `not in the depth chart at ${POS_NAME[p.pos].toLowerCase()}` : `<b>${ordinal(i + 1)}</b> in the depth chart at ${POS_NAME[p.pos].toLowerCase()}${nStart ? ` (${nStart} start${nStart > 1 ? "" : "s"} there)` : " (the formation doesn't use one)"}${ahead.length ? `, behind ${ahead.slice(0, 3).map(q => `${esc(q.name)} (${rb(r20(roleRating(q, p.pos)))})`).join(", ")}${ahead.length > 3 ? ` and ${ahead.length - 3} more` : ""}` : ""}`;
  return `<p class="small" style="margin-top:2px">${lists ? lists + " · " : ""}${depth}</p>`;
}
// For another club's player you're looking at: your scouts' view of his rating and potential, and his place at his club.
function theirPlayerLine(p) {
  const e = v => { const [a, b] = v.map(r20); return a === b ? `${a}` : `${a}–${b}`; }, x = p.club >= 0 ? CL(p.club) : null;
  const role = !x ? (p.club === -1 ? "a free agent" : "abroad") : x.squad && pickXI(x).some(o => o.p === p) ? `<span class="good">a starter</span> at ${esc(x.name)}` : `<span class="muted">not starting</span> at ${esc(x.name)}`;
  return `<p class="small"><b>${esc(p.name)}</b>, ${POS_NAME[p.pos].toLowerCase()}, ${p.age}: rated <b>${e(ovrEstimate(p))}</b>, potential ${range(potEstimate(p))} · ${role} · ${seasonBit(p)}</p>`;
}
// For a player offered to you: your weakest current starter in his position, to compare against.
function weakestStarterLine(pid) {
  const p = G.players[pid]; if (!p) return "";
  const form = mgr().form || "4-4-2", n = (FORMS[form] || []).filter(x => x === p.pos).length, pos = POS_NAME[p.pos].toLowerCase();
  // Does the manager's formation use this player's position at all?
  const uses = n ? `Your ${form} uses ${n === 1 ? "one" : n === 2 ? "two" : n === 3 ? "three" : n} ${pos}${n > 1 ? "s" : ""}.` : `<span class="warn">Your ${form} doesn't use a ${pos}</span>: he'd have to play out of position or sit out.`;
  if (!n) return `<p class="small">${uses}</p>`;
  const at = o => o.p.pos === o.slot ? o.p.ovr : Math.min(o.p.ovr, roleRating(o.p, o.slot));  // his rating, or less out of position
  const xi = pickXI(my()).filter(o => o.slot === p.pos), w = xi.sort((a, b) => at(a) - at(b))[0];
  if (!w) return `<p class="small">${uses} Nobody starts there at the moment.</p>`;
  const mid = p.club === G.club ? p.ovr : avg(ovrEstimate(p)), there = r20(at(w)), d = r20(mid) - there, out = w.p.pos !== w.slot ? ` (a ${POS_NAME[w.p.pos].toLowerCase()} playing out of position)` : "";
  const [a, b] = potEstimate(w.p).map(r20), pot = a === b ? `${a}` : `${a}–${b}`;
  return `<p class="small">${uses}</p><p class="small ${d > 0 ? "good" : d < 0 ? "muted" : ""}">Your weakest starter there: <button class="lnk" data-act="player" data-id="${w.p.id}">${esc(w.p.name)}</button>${out}, ${w.p.age}, rated ${there} there, potential ${range(potEstimate(w.p))}${d > 0 ? ` (this player is ${d} better now)` : d < 0 ? ` (${-d} better than this player now)` : " (the same as this player now)"}.</p>`;
}
// A parent club's approach: you set the wage of your professional contract and see the chance he stays at it.
function apChanceText(x, weekly) { const p = G.players[x.data.pid]; if (!p) return ""; const c = Math.round(poachChance(p, weekly * 52, x.data.theirs) * 100); return `<b class="${c >= 75 ? "good" : c >= 50 ? "" : "warn"}">${c}% chance he stays</b> at ${pw(weekly * 52)} (their offer: ${pw(x.data.theirs)})`; }
// (1.2.254) Academy only: the former academy players whose agents called, in one card.
function acadBacksHTML(x) {
  const rows = (x.data.list || []).map((o, k) => { const p = G.players[o.pid]; if (!p) return "";
    const res = o.res === "signed" ? '<span class="good small">Signed</span>' : o.res === "loaned" ? '<span class="good small">On loan</span>' : o.res === "passed" ? '<span class="muted small">Passed</span>' : o.res === "gone" || !acadBack(p) || p.club !== o.from ? '<span class="muted small">Moved on</span>'
      : `<button class="btn sm primary" data-act="acadback" data-id="${x.id}" data-k="${k}" data-v="1">Sign</button>${acadLoanShare(p) != null ? `<button class="btn sm" data-act="acadback" data-id="${x.id}" data-k="${k}" data-v="2" title="Borrow him to the end of the season, paying ${Math.round(acadLoanShare(p) * 100)}% of his wages (${pw(p.wage * acadLoanShare(p))})">Loan ${Math.round(acadLoanShare(p) * 100)}%</button>` : ""}<button class="btn sm" data-act="acadback" data-id="${x.id}" data-k="${k}" data-v="0">Pass</button>`;
    return `<div class="row between" style="padding:6px 0;border-bottom:1px solid var(--line);gap:8px;flex-wrap:nowrap"><span class="small"><span class="pos">${p.pos}</span> <button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button> ${p.age} ${rb(r20(p.ovr))}<br><span class="muted">${esc(o.from >= 0 && CL(o.from) ? CL(o.from).name : "Free agent")} · ${o.why}</span><br>${o.fee ? money(o.fee) : "Free"} · ${pw(o.wage)}${o.from >= 0 && res.startsWith("<button") ? `<br><select class="small" style="margin-top:4px" id="ab-sub-${x.id}-${k}" title="Ask ${esc(CL(o.from).name)} to keep paying part of his wages for his whole contract with you">${[0, 10, 20, 30, 40, 50].map(v => `<option value="${v}">${v ? `They pay ${v}%` : "No help"}</option>`).join("")}</select>` : ""}</span><span class="row" style="gap:4px;flex-wrap:nowrap">${res}</span></div>`; }).join("");
  return `<div class="decision"><div><b>${escR(x.title)}</b></div><p class="small">${escR(x.body)}</p>${rows}
    ${x.done ? "" : `<div class="row" style="margin-top:6px"><button class="btn sm" data-act="choose" data-id="${x.id}" data-i="0">Done</button></div>`}</div>`;
}
function apOfferHTML(x) {
  const p = G.players[x.data.pid]; if (!p || x.done) return "";
  const w0 = Math.round(x.data.ours / 52 / 50) * 50, steps = [1, 1.25, 1.5, 2].map(f => Math.round(x.data.theirs * f / 52 / 50) * 50);
  return `<div class="sugg" style="margin-top:6px"><b class="small">Offer him a professional contract (3 years)</b>
    <div class="row" style="margin-top:6px;gap:8px"><label class="small">Wage £/week <input type="text" inputmode="decimal" class="num-in" id="ap-w-${x.id}" data-act="apw" data-id="${x.id}" value="${fmtNum(w0)}"></label><button class="btn sm" data-act="apoffer" data-id="${x.id}">Offer it</button></div>
    <p class="small" id="ap-p-${x.id}" style="margin-top:4px">${apChanceText(x, w0)}</p>
    <p class="small muted">${steps.map((w, i) => `${["Matching", "25% more", "50% more", "Double"][i]} (${pw(w * 52)}): ${Math.round(poachChance(p, w * 52, x.data.theirs) * 100)}%`).join(" · ")}</p></div>`;
}
// (1.2.419) For one of your players: straight to his position in the depth chart.
const depthCardOf = p => { if (p.club !== G.club) return depthRoleOf(p); const slots = FORMS[mgr().form || "4-4-2"] || FORMS["4-4-2"], o = pickXI(my()).find(o => o.p === p); return o ? depthKey(slots, o.i) : depthRoleOf(p); };
const depthBtn = (p, any) => p && (any || p.club === G.club) ? `<button class="btn sm" data-act="depthgo" data-role="${depthCardOf(p)}" data-id="${p.id}">View depth chart</button>` : "";
function choiceHTML(x) {
  if (x.key === "acadBacks") return acadBacksHTML(x);
  const h = `<div class="decision"><div><b>${posHead(x.data && x.data.pid != null && G.players[x.data.pid])}${escR(x.title)}</b></div>${x.body ? `<p class="small">${escR(x.key === "turn18" && !x.done ? x.body.replace(/ (You have no youth manager to advise you\.|[^.]+: (rates him[^.]*|wouldn't keep him)\.( a contract keeps him\.)?)$/, "") : x.body)}</p>` : ""}${x.key === "turn18" && !x.done && G.players[x.data.pid] ? `<p class="small">${esc(youthAdvice(G.players[x.data.pid]))}</p>` : ""}${x.key === "raise" && x.data && G.players[x.data.pid] ? (q => `<p class="small">Contract: <b>${q.yrs} year${q.yrs === 1 ? "" : "s"} left</b> on ${pw(q.wage)}. ${x.done ? "" : "A rise in full gives him a new deal to 4 years (3 if you meet him halfway)."}</p>`)(G.players[x.data.pid]) + payHistoryLine(G.players[x.data.pid]) : ""}${x.data && x.data.pid != null && G.players[x.data.pid] ? (G.players[x.data.pid].club === G.club || x.key === "acadLeave" || my().squad.includes(x.data.pid) ? myPlayerLine(G.players[x.data.pid]) : x.key !== "ySign" ? weakestStarterLine(x.data.pid) : "") : ""}${x.key === "acadPoach" ? apOfferHTML(x) : ""}<div class="row" style="margin-top:6px">${x.opts.map((o, i) => x.key === "acadPoach" && i === 0 && !x.done ? "" : `<button class="btn sm ${i === x.dflt ? "" : ""}" data-act="choose" data-id="${x.id}" data-i="${i}">${esc(o)}</button>`).join("")}<span class="small muted">If you don't answer: “${esc(x.opts[x.dflt])}”</span></div></div>`;
  // (1.2.403) A slump: what each fix does and its odds.
  /* (1.2.548) the run-in cards: the timeline under the question, then what each option does */
  if ((["rally", "runin"].includes(x.key) && runinOn() || x.key === "bigGame") && !x.done) { const T = x.key === "bigGame" ? bigTimeline(x.data || {}) : runinTimeline(), i = h.indexOf("</p>"); if (T && i > 0) {
    const tips = x.data && x.data.tips && x.data.tips.length ? `<ul class="small" style="margin:6px 0 0;padding-left:18px">${x.data.tips.map(([a, b]) => `<li><b>${esc(a)}:</b> ${esc(b)}</li>`).join("")}</ul>` : "";
    return h.slice(0, i + 4) + T + tips + h.slice(i + 4); } }
  if (["crisis", "rally", "parade", "watch", "bigGame"].includes(x.key) && !x.done && x.data && x.data.tips) { const L = `<ul class="small" style="margin:6px 0 0;padding-left:18px">${x.data.tips.map(([a, b]) => `<li><b>${esc(a)}:</b> ${esc(b)}</li>`).join("")}</ul>`; const i = h.indexOf("</p>"); if (i > 0) return h.slice(0, i + 4) + L + h.slice(i + 4); }
  // A decision about a player (a loan offer, a pay rise, a request...): his card is a tap away.
  const p = x.data && x.data.pid != null && G.players[x.data.pid];
  return p && !x.done ? h.replace(/<\/div>$/, `<div class="row" style="margin-top:6px"><button class="btn sm" data-act="player" data-id="${p.id}">View player</button>${depthBtn(p, ["pLoan", "fLoanIn"].includes(x.key))}</div></div>`) : h;
}
function loansCard() {
  const c = my(), t = loanTerms(100000, 5);
  return `<section class="card"><div class="card-h"><h2>Borrowing</h2><span class="small muted">Debt ${money(debtOf())}</span></div>
    ${(G.loans || []).length ? `<div class="stack" style="gap:6px">${G.loans.map(l => `<div class="row between offer"><span><b>${esc(l.lender)}</b>: ${money(l.amt)} at ${(l.rate * 100).toFixed(1)}% from ${l.y}<br><span class="small muted">${money(l.left)} left · ${money(l.weekly)} a week</span></span><button class="btn sm" data-act="repayloan" data-id="${l.id}">Pay off (${money(l.left * 1.02)})</button></div>`).join("")}</div>` : `<p class="muted small">No bank loans.</p>`}
    <p class="small muted" style="margin:10px 0">The bank will lend up to ${money(t.max)} more, against what the club is worth${c.fac.stadium.own ? " (more with your own ground)" : ""}. Rates rise with your debt. An overdraft beyond the bank's limit for eight weeks means administration: ten points docked and your best players sold.</p>
    <div class="row"><label class="small">Borrow £ <input type="text" inputmode="decimal" class="num-in" id="ln-amt" value="${fmtNum(Math.min(t.max, 100000))}"></label><label class="small">over <select id="ln-yrs">${[3, 5, 10, 20].map(y => `<option ${y === 5 ? "selected" : ""}>${y}</option>`).join("")}</select> years</label><button class="btn sm" data-act="loanq">See terms</button></div>
    <h3 style="margin:14px 0 6px">Your own loans to the club</h3><p class="small">Lent so far: ${money(G.owner.lent || 0)} (interest-free; take it back when the club can afford it).</p>
    <div class="row" style="margin-top:6px"><input type="text" inputmode="decimal" class="num-in" id="ol-amt" placeholder="Amount"><button class="btn sm" data-act="olend">Lend</button><button class="btn sm" data-act="orecall">Take back</button></div></section>`;
}
function endScreen() {
  const e = G.ended, c = my();
  if (e.kind === "out") return `<div class="wrap gut"><div class="hero"><p class="eyebrow">${seasonLabel(e.y)}</p><h1><span>${esc(c.name)}</span> drop out of the league</h1>
    <p>${ord(e.pos)} of ${e.n} in the ${esc(LEAGUES[e.lg].name)}: in the relegation places at the very bottom of the pyramid. The club drops out of the league system, and your time as its owner is over. You founded it in ${c.founded}; it leaves with ${c.fans.toLocaleString("en-GB")} supporters and ${c.trophies.length} troph${c.trophies.length === 1 ? "y" : "ies"}. You put in ${money(G.owner.invested)}; your fortune is now ${money(G.owner.wealth)}.</p></div>
    <div class="row"><button class="btn primary" data-act="quit">Back to the start</button></div></div>`;
  return `<div class="wrap gut"><div class="hero"><p class="eyebrow">${seasonLabel(e.y)}</p><h1>You sold <span>${esc(c.name)}</span></h1>
    <p>For ${money(e.amt)} to a ${OWNER_STYLES[e.style].l.toLowerCase()}. You founded the club in ${c.founded} with nothing; you leave it in the ${LEAGUES[c.lg].name}, with ${c.fans.toLocaleString("en-GB")} supporters and ${c.trophies.length} trophies. You put in ${money(G.owner.invested)}; your fortune is now ${money(G.owner.wealth)}.</p></div>
    <div class="row"><button class="btn primary" data-act="quit">Back to the start</button></div></div>`;
}

/* ---------- between clubs: buy one ---------- */
// (1.2.627) owners and supporters' groups who've come to you with a club
function apprCard() {
  const A = G.appr || { list: [], n: 3 }, L = A.list.filter(a => CL(a.id) && !CL(a.id).gone);
  return `<section class="card"><div class="card-h"><h2>Approaches</h2><span class="small muted">clubs offered to you</span></div>
    ${L.length ? L.map(a => { const c = CL(a.id); return `<div class="offer" style="padding:10px 0;border-bottom:1px solid var(--line)"><p><b>${crest(c, 14)} ${esc(a.t)}</b> <span class="chip">${a.k === "fans" ? "Supporters" : "Owner"}</span></p>
      <p class="small muted" style="margin:4px 0 8px"><button class="lnk" data-act="club" data-id="${c.id}">${esc(c.name)}</button>, ${LEAGUES[c.lg].name}${(() => { try { const p = posOf(c.lg, c.id); return p ? ` (${ord(p)})` : ""; } catch (e) { return ""; } })()}. ${esc(a.b)}</p>
      <div class="row" style="gap:8px"><button class="btn sm primary" data-act="apprbuy" data-id="${c.id}" ${a.amt > G.owner.wealth ? "disabled" : ""}>Buy for ${money(a.amt)}</button><button class="btn sm" data-act="apprno" data-id="${c.id}">Turn it down</button></div></div>`; }).join("") : `<p class="small muted">${A.n >= 3 ? "No one else is coming forward." : "Nobody has come to you yet."}</p>`}
    ${A.n < 3 ? `<button class="btn sm" data-act="apprwait" style="margin-top:10px">Wait for more approaches</button>` : ""}</section>`;
}
let BUYF = { tier: 0, afford: true };
function buyScreen(inTab) {
  const w = G.owner.wealth, acadOf = c => c.acadLvl || 0, trainOf = c => c.train || 0;  // (1.2.635) facilities: sortable columns
  const list = G.clubs.filter(c => !c.gone && c.own && (!BUYF.tier || c.tier === BUYF.tier)).map(c => ({ c, p: askPrice(c) })).filter(x => x.p && (!BUYF.afford || x.p <= w)).sort((a, b) => a.c.tier - b.c.tier || b.p - a.p);
  const last = (G.career || []).slice(-1)[0];
  return `<div${inTab ? "" : ' class="wrap gut page"'}><div class="hero"><p class="eyebrow">${seasonLabel(G.year)} · between clubs</p><h1>Buy <span>a club</span></h1>
    <p>${last ? `You sold ${esc(last.club)} for ${money(last.sold)}. ` : ""}Your fortune: <b>${money(w)}</b>. You get the club as it stands: squad, manager, ground, facilities and sponsors. Supporter-owned clubs and hostile owners won't sell.</p></div>
    ${apprCard()}<section class="card"><div class="row filters" style="margin-bottom:10px"><select data-act="buyf" data-k="tier"><option value="0">All divisions</option>${[1, 2, 3, 4, 5, 6, 7].map(t => `<option value="${t}" ${BUYF.tier === t ? "selected" : ""}>${TIER_NAME[t]}</option>`).join("")}</select>
      <label class="small"><input type="checkbox" data-act="buyf" data-k="afford" ${BUYF.afford ? "checked" : ""}> Only clubs I can afford</label></div>
    ${sortTable("buy", [
      { k: "name", l: "Club", left: true, v: x => x.c.name, f: x => `${crest(x.c, 14)} <button class="lnk" data-act="club" data-id="${x.c.id}">${esc(x.c.name)}</button>` },
      { k: "div", l: "Division", left: true, v: x => x.c.tier, f: x => `<span class="small">${LEAGUES[x.c.lg].name}</span>` },
      { k: "place", l: "Place", r: true, v: x => x.pl || 99, f: x => x.pl ? ord(x.pl) : "—" },
      { k: "rep", l: "Prestige", r: true, v: x => x.c.rep, f: x => Math.round(x.c.rep) },
      { k: "cap", l: "Ground", r: true, v: x => x.c.cap, f: x => x.c.cap.toLocaleString("en-GB") },
      { k: "fans", l: "Fans", r: true, v: x => x.c.fans, f: x => x.c.fans.toLocaleString("en-GB") },
      { k: "team", l: "Team", v: x => x.t, f: x => rating(x.t) },
      { k: "acad", l: "Academy", r: true, v: x => acadOf(x.c), f: x => `${acadOf(x.c)}/10` },
      { k: "train", l: "Training", r: true, v: x => trainOf(x.c), f: x => `${trainOf(x.c)}/10` },
      { k: "owner", l: "Owner", left: true, v: x => OWNER_STYLES[x.c.own.style].l, f: x => `<span class="small">${OWNER_STYLES[x.c.own.style].l}</span>` },
      { k: "price", l: "Price", r: true, v: x => x.p, f: x => money(x.p) },
      { k: "buy", l: "", f: x => `<button class="btn sm primary" data-act="buyclub" data-id="${x.c.id}" ${x.p > w ? "disabled" : ""}>Buy</button>` },
    ], list.map(x => Object.assign(x, { pl: (() => { try { return posOf(x.c.lg, x.c.id); } catch (e) { return 0; } })(), t: avg(pickXI(x.c).map(o => o.p.ovr)) })), { limit: 80, empty: "No clubs for sale at this price." })}</section></div>`;
}

/* ---------- your vision ---------- */
/* The vision controls: on the Board page for your club, and on the start screen before the club is founded
   (start = true: they edit START_V and redraw only themselves, so the rest of the form keeps what you typed). */
let START_V = { style: "any", recruit: "any", pri: { results: 2, youth: 2, finance: 2, fans: 2, commercial: 1, facilities: 1 } };
function visionCard(v = vision(), start = false) {
  const used = sum(Object.values(v.pri)), left = VISION_POINTS - used;
  const head = `<div class="card-h"><${start ? "h3" : "h2"}>Your vision</${start ? "h3" : "h2"}><span class="small ${left ? "warn" : "muted"}">${left} of ${VISION_POINTS} points left</span></div>`;
  const body = `<p class="small muted" style="margin-bottom:10px">What matters to you as owner. Staff who share your ideas are keener to join and grow happier working for you; staff who don't slowly sour. Each priority point also brings a small benefit in that area.${start ? " You can change all of this later on the Board page." : ""}</p>
    <div class="price-grid" style="margin-bottom:12px">
      <label class="small"><b>How the team should play</b><select data-act="vset" data-k="style"><option value="any">Whatever wins</option>${Object.entries(STYLES).map(([k, s]) => `<option value="${k}" ${v.style === k ? "selected" : ""}>${s.l}</option>`).join("")}</select></label>
      <label class="small"><b>How to recruit</b><select data-act="vset" data-k="recruit"><option value="any">Leave it to the experts</option>${Object.entries(ROLES_STAFF.recruit.phil).map(([k, s]) => `<option value="${k}" ${v.recruit === k ? "selected" : ""}>${s.l}</option>`).join("")}</select></label></div>
    <div class="stack" style="gap:8px">${Object.entries(PRIORITIES).map(([k, P]) => `<div class="row between offer"><span><b>${P.l}</b><br><span class="small muted">${P.d}</span></span>
      <span class="row" style="flex-wrap:nowrap"><button class="btn sm" data-act="vpri" data-k="${k}" data-d="-1" ${v.pri[k] ? "" : "disabled"} aria-label="Less">−</button><b class="num" style="min-width:3ch;text-align:center">${"●".repeat(v.pri[k])}${"○".repeat(4 - v.pri[k])}</b><button class="btn sm" data-act="vpri" data-k="${k}" data-d="1" ${left && v.pri[k] < 4 ? "" : "disabled"} aria-label="More">+</button></span></div>`).join("")}</div>`;
  return start ? `<div id="f-vision" style="margin-top:16px">${head}${body}</div>` : `<section class="card">${head}${body}</section>`;
}

/* ---------- pre-season friendlies ---------- */
/* The leagues abroad: last season's final table for each country (who went into Europe marked), and its recent champions. */
function abroadHTML(chips) {
  const F = G.ftab; if (!F) return `<p class="muted">The leagues abroad finish their first season next summer.</p>`;
  const cc = new Set((((G.cont || {}).CC || {}).teams) || []), cs = new Set((((G.cont || {}).CS || {}).teams) || []), sel = SUB.fctry && F.t[SUB.fctry] ? SUB.fctry : Object.keys(F.t)[0];
  const T = F.t[sel], champs = ((G.fchamps || {})[sel] || []).slice().reverse();
  const counts = {}; for (const [, id] of (G.fchamps || {})[sel] || []) counts[id] = (counts[id] || 0) + 1;
  return `${chips ? chips("fctry", Object.keys(F.t).map(k => [k, esc(COUNTRY[k].name)]), sel) : ""}<section class="card"><div class="card-h"><h3>${esc(COUNTRY[sel].name)}: ${seasonLabel(F.y)}</h3><span class="small muted">final table</span></div>
    <div class="tbl-wrap"><table class="lg"><thead><tr><th></th><th style="text-align:left">Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>
    ${T.map((r, i) => { const x = CL(r.id); return `<tr class="${cc.has(r.id) ? "z-cc" : cs.has(r.id) ? "z-cs" : ""}"><td class="num">${i + 1}</td><td style="text-align:left">${crest(x, 14)} ${clubLink(x)}</td><td class="num">${r.p}</td><td class="num">${r.w}</td><td class="num">${r.d}</td><td class="num">${r.l}</td><td class="num">${r.gf - r.ga > 0 ? "+" : ""}${r.gf - r.ga}</td><td class="num"><b>${r.pts}</b>${r.ded ? `<span class="small bad" title="Points deducted"> −${r.ded}</span>` : ""}</td></tr>`; }).join("")}
    </tbody></table></div>
    <p class="small muted" style="margin-top:6px"><span style="box-shadow:inset 3px 0 var(--zone-cc);padding-left:8px">${esc(CONT.CC.name)}</span> · <span style="box-shadow:inset 3px 0 var(--zone-cs);padding-left:8px">${esc(CONT.CS.name)}</span> this season</p>
    ${(F.ev && F.ev[sel] || []).length ? `<div style="margin-top:8px">${F.ev[sel].map(([id, k, t]) => `<p class="small"><span class="${["money", "fix", "ban", "exodus"].includes(k) ? "bad" : "good"}">${{ money: "£", ban: "✕", rich: "★", fix: "⚠", exodus: "↓", gold: "↑", coach: "↑" }[k]}</span> <b>${esc(CL(id).name)}</b>: ${esc(t)}</p>`).join("")}</div>` : ""}
    <p class="small muted" style="margin-top:4px"><b>Champions:</b> ${champs.slice(0, 8).map(([y, id]) => `${seasonLabel(y)} ${esc(CL(id).name)}`).join(" · ")}${Object.keys(counts).length ? ` · <b>most titles:</b> ${Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => `${esc(CL(+id).name)} ${n}`).join(", ")}` : ""}</p></section>`;
}
function preseasonHTML() {
  if (G.phase !== "summer") return `<p class="muted">Friendlies are arranged in pre-season.</p>`;
  try { oldFeesUp(); } catch (e) {}  // (1.2.642)
  const c = my(), F = G.friendlies || [], asked = new Set(G.fAsked || []), free = freeWeeks(), full = !free.length;
  if (!free.includes(SUB.fw)) SUB.fw = free[0];
  // Sorted by the most you'd make from each club (the better of home and away), or by keenness or division.
  const best = x => Math.max(awayFee(x), homeFriendly(x).gate - homeFriendly(x).fee), fs = SUB.fsort || "money";
  // Which clubs to show: the suggested shortlist, or any club in the game by filter (local, a division, abroad) and name.
  const ff = SUB.ffilt || "sugg", q = (SUB.fq || "").trim().toLowerCase();
  let pool = ff === "sugg" ? friendlyOptions() : friendlyAll().filter(x => ff === "all" ? true : ff === "local" ? !x.abroad && x.region === c.region : ff === "abroad" ? x.abroad : !x.abroad && x.tier === +ff.slice(1));
  if (q) pool = (ff === "sugg" ? friendlyAll() : pool).filter(x => x.name.toLowerCase().includes(q) || (x.town || "").toLowerCase().includes(q));
  const shown = SUB.fmore || 40;
  const opp = pool.slice().sort(fs === "keen" ? (a, b) => friendlyInterest(b) - friendlyInterest(a) : fs === "div" ? (a, b) => (a.abroad ? 0 : a.tier) - (b.abroad ? 0 : b.tier) || b.rep - a.rep : (a, b) => best(b) - best(a)).slice(0, shown), like = i => i >= .8 ? ["Keen", "good"] : i >= .5 ? ["Might say yes", ""] : ["Unlikely", "warn"];
  return `<div class="grid2"><div class="stack"><section class="card"><div class="card-h"><h3>Your pre-season</h3><span class="small muted">${F.length} of ${SUMMER_WEEKS} weeks arranged</span></div>
      <div class="stack" style="gap:4px">${Array.from({ length: SUMMER_WEEKS }, (_, w) => { const f = F.find(f => f.w === w), x = f ? CL(f.opp) : null, r = f ? (G.myRes || []).find(r => r.comp === "F" && r.opp === f.opp && r.w === f.w) : null, now = G.phase === "summer" && w === G.week, past = G.phase !== "summer" || w < G.week;
        return `<div class="row between small" style="padding:3px 0;border-bottom:1px solid var(--line)"><span><b>Week ${w + 1}</b>${now ? ' <span class="muted">(this week)</span>' : ""}</span><span>${f ? `${f.home ? "v" : "at"} ${esc(x.name)}${r ? ` · <b>${r.gf}–${r.ga}</b>` : f.home ? ` · home, about ${money(friendlyNet(x))}` : ` · fee ${money(f.fee)}`}${f.old && !r ? ' <span class="muted">(old club)</span>' : ""}` : past ? '<span class="muted">No friendly</span>' : `<span class="warn">Free</span>${SUB.fw === w ? ` <span class="muted">· picking below</span>` : ` <button class="lnk" data-act="fweek2" data-v="${w}">pick a club</button>`}`}</span></div>`; }).join("")}</div>
      ${G.phase === "summer" && free.length ? `<p class="small ${F.length < 2 ? "warn" : "muted"}" style="margin-top:6px">${free.length} week${free.length > 1 ? "s" : ""} still free${F.length < 2 ? ": with fewer than two friendlies the side starts the season rusty" : ""}.</p>` : ""}</section><section class="card"><div class="card-h"><h2>Arrange friendlies</h2><span class="small muted">${F.length} of ${MAX_FRIENDLIES} weeks</span></div>
    <p class="small muted" style="margin-bottom:10px">Away, the host pays you: bigger clubs pay more, and every club pays more the keener it is to face a side of your ability. Home, you keep a reduced gate; a bigger visitor draws a bigger crowd but takes a third as an appearance fee. You can play one in every pre-season week. Fewer than two and the team starts the season rusty; three or more sharpens it.</p>
    ${full ? `<p class="small">Every pre-season week has a friendly.</p>` : `<button class="btn primary" data-act="autofriendlies" style="margin-bottom:10px">Fill free weeks with the best-paying friendlies</button><label class="small" style="display:block;margin-bottom:10px"><b>For week</b> <select data-act="fweek">${free.map(w => `<option value="${w}" ${SUB.fw === w ? "selected" : ""}>Pre-season week ${w + 1}${w === G.week ? " (this week)" : ""}</option>`).join("")}</select></label>`}
    <div class="chips" style="margin-bottom:6px">${[["sugg", "Suggested"], ["all", "Every club"], ["local", "Local"], ...[1, 2, 3, 4, 5, 6, 7].map(t => ["t" + t, TIER_NAME[t].replace("National North/South", "National N/S")]), ["abroad", "Abroad"]].map(([k, l]) => `<button data-act="sub" data-k="ffilt" data-v="${k}" aria-pressed="${ff === k}">${l}</button>`).join("")}</div>
    <div class="row" style="margin-bottom:8px;gap:8px;flex-wrap:wrap"><input type="search" data-act="fq" placeholder="Search for a club" value="${esc(SUB.fq || "")}" style="flex:1;min-width:10em"><span class="small muted">${pool.length} club${pool.length === 1 ? "" : "s"}</span></div>
    <div class="chips" style="margin-bottom:8px">${[["money", "Most money"], ["keen", "Keenest"], ["div", "Division"]].map(([k, l]) => `<button data-act="sub" data-k="fsort" data-v="${k}" aria-pressed="${fs === k}">${l}</button>`).join("")}</div>
    <div class="stack" style="gap:6px">${opp.map(x => { const i = friendlyInterest(x), h = homeFriendly(x), done = asked.has(x.id);
      return `<div class="offer"><div class="row between"><span>${crest(x, 16)} ${clubLink(x)} <span class="small muted">${esc(clubWhere(x))}${x.abroad ? " · tour" : x.region === c.region ? " · local" : ""}</span></span>${formerClub(x) ? `<span class="small good">Your old club: always says yes, and pays extra</span>` : word(like(i))}</div>
        <div class="row small" style="margin-top:4px"><span class="muted">${awayFee(x) >= h.gate - h.fee ? `<b>Away fee ${money(awayFee(x))}</b>` : `Away fee ${money(awayFee(x))}`} · at home about ${h.crowd.toLocaleString("en-GB")} fans, ${h.gate - h.fee > awayFee(x) ? `<b>${money(h.gate - h.fee)} to you</b>` : `${money(h.gate - h.fee)} to you`}</span>
        ${done ? `<span class="muted">Asked</span>` : `<button class="btn sm" data-act="friendly" data-id="${x.id}" data-h="0" ${full ? "disabled" : ""}>Away</button><button class="btn sm" data-act="friendly" data-id="${x.id}" data-h="1" ${full ? "disabled" : ""}>Home</button>`}</div></div>`; }).join("")}
    ${opp.length < pool.length ? `<button class="btn sm" data-act="fmore">Show more (${(pool.length - opp.length).toLocaleString("en-GB")} more)</button>` : ""}</div></section></div>
</div></div>`;
}

/* ---------- continental competitions ---------- */
function contHTML(k) {
  const K = (G.cont || {})[k], D = CONT[k], c = my(), q = G.qual && G.qual.y === G.year + 1 ? G.qual[k] : null;
  const teamCell = id => { const x = CL(id); return `${crest(x, 14)} <button class="lnk" data-act="club" data-id="${id}">${esc(x.name)}</button> <span class="muted small">${x.abroad ? COUNTRY[x.country].name : "Eng"}</span>`; };
  const info = `<section class="card"><div class="card-h"><h3>${D.name}</h3></div><p class="small">${k === "CC" ? "The top four in the Premier Division and 28 clubs from Spain, Germany, Italy, France, Portugal, the Netherlands and Belgium." : "5th and 6th in the Premier Division, the National Cup winners whatever their division, and 29 clubs from abroad."} Eight groups of four, home and away; the top two go through to two-legged knockout rounds and a final at a neutral ground.</p>
    <dl class="ledger" style="margin-top:8px"><dt>Taking part</dt><dd>${money(D.join)}</dd><dt>Group win / draw</dt><dd>${money(D.win)} / ${money(D.draw)}</dd>${CONT_KO.map((r, i) => `<dt>Reaching the ${r.n.toLowerCase()}</dt><dd>${money(D.rounds[i])}</dd>`).join("")}<dt>Winners</dt><dd>${money(D.champ)}</dd></dl>
    ${q ? `<p class="small" style="margin-top:8px"><b>Qualified for next season:</b> ${q.map(id => esc(CL(id).name)).join(", ")}</p>` : ""}
    ${G.contLast && G.contLast[k] && G.contLast[k].win != null ? `<p class="small muted" style="margin-top:6px">Last season's winners: ${esc(CL(G.contLast[k].win).name)}</p>` : ""}</section>`;
  if (!K) return `<div class="grid2"><div class="stack"><section class="card"><p class="muted">The continental competitions start next season.</p></section></div><div class="stack">${awardsHTML(k)}${info}</div></div>`;
  const tcell = (t, id) => t.w == null ? teamCell(id) : t.w === id ? `<b>${teamCell(id)}</b>` : `<span class="muted" style="opacity:.6">${teamCell(id)}</span>`;
  const tie = (t, final) => `<div class="${t.h === G.club || t.a === G.club ? "me-row" : ""}"><div class="row between small" style="padding:3px 0"><span>${tcell(t, t.h)}</span><b class="num">${t.g1 ? `${t.pens && t.w === t.h ? "p " : ""}${final ? `${t.g1[0]}–${t.g1[1]}` : `${t.g1[0]}–${t.g1[1]}${t.g2 ? ` · ${t.g2[0]}–${t.g2[1]}` : ""}`}${t.pens && t.w === t.a ? " p" : ""}` : "v"}</b><span style="text-align:right">${tcell(t, t.a)}</span></div>${t.w != null && t.pens ? `<p class="small muted" style="text-align:center;margin:0 0 4px">${esc(CL(t.w).name)} win on penalties</p>` : t.w != null && !final ? `<p class="small muted" style="text-align:center;margin:0 0 4px">${esc(CL(t.w).name)} go through</p>` : ""}</div>`;
  const ko = K.ko.slice().reverse().map((R, i) => `<section class="card"><div class="card-h"><h3>${R.n}</h3><span class="small muted">week${R.n === "Final" ? "" : "s"} ${CONT_KO.find(x => x.n === R.n).w.map(w => w + 1).join(" & ")}</span></div>${R.ties.map(t => tie(t, R.n === "Final")).join("")}</section>`).join("");
  const groups = K.groups.map((g, gi) => { const t = groupTable(K, gi), mine = g.includes(G.club);
    return `<section class="card"${mine ? ' style="border-color:var(--accent)"' : ""}><div class="card-h"><h3>Group ${"ABCDEFGH"[gi]}</h3></div><div class="tbl-wrap"><table class="lg"><thead><tr><th style="text-align:left">Club</th><th>P</th><th>GD</th><th>Pts</th></tr></thead><tbody>${t.map((r, i) => `<tr class="${i < 2 && K.md === 6 ? "z-up" : ""} ${r.id === G.club ? "me" : ""}"><td style="text-align:left">${teamCell(r.id)}</td><td class="num">${r.p}</td><td class="num">${r.gf - r.ga}</td><td class="num"><b>${r.pts}</b></td></tr>`).join("")}</tbody></table></div></section>`; });
  const myGroup = K.groups.findIndex(g => g.includes(G.club));
  return `<div class="grid2"><div class="stack">${K.win != null ? `<section class="card summary"><h2>🏆 ${esc(CL(K.win).name)}</h2></section>` : ""}${ko}
    <p class="small muted">Group games in weeks ${CONT_GROUP_WEEKS.map(w => w + 1).join(", ")}.</p>${myGroup >= 0 ? groups[myGroup] : ""}${groups.filter((_, i) => i !== myGroup).join("")}</div><div class="stack">${awardsHTML(k)}${info}</div></div>`;
}

/* ---------- Tactics: how your manager sets the team up (you watch; he decides) ---------- */
// Where each slot sits on the pitch, per formation: [x 0-100 left to right, y 0-100 attacking end to own goal].
const FORM_XY = {"4-4-2": [[50, 92], [9, 70], [36, 75], [64, 75], [91, 70], [11, 47], [38, 53], [62, 53], [89, 47], [34, 15], [66, 15]], "4-3-3": [[50, 92], [9, 70], [36, 75], [64, 75], [91, 70], [50, 58], [26, 41], [74, 41], [13, 22], [50, 12], [87, 22]], "4-2-3-1": [[50, 92], [9, 68], [36, 75], [64, 75], [91, 68], [33, 57], [67, 57], [12, 36], [50, 30], [88, 36], [50, 11]], "4-1-2-1-2": [[50, 92], [9, 68], [36, 75], [64, 75], [91, 68], [50, 58], [24, 46], [76, 46], [50, 36], [32, 14], [68, 14]], "4-1-2-1-2 wide": [[50, 92], [9, 68], [36, 75], [64, 75], [91, 68], [50, 58], [11, 44], [89, 44], [50, 29], [32, 12], [68, 12]], "3-5-2": [[50, 92], [25, 73], [50, 75], [75, 73], [7, 52], [50, 58], [33, 40], [67, 40], [93, 52], [34, 15], [66, 15]], "3-4-3": [[50, 92], [25, 73], [50, 75], [75, 73], [7, 49], [38, 53], [62, 53], [93, 49], [13, 24], [50, 13], [87, 24]], "5-3-2": [[50, 92], [7, 55], [24, 72], [50, 75], [76, 72], [93, 55], [29, 37], [50, 57], [71, 37], [34, 15], [66, 15]]};
const PITCH_LINES = `<svg class="lines" viewBox="0 0 68 96" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke="var(--chalk)" stroke-width=".4"><rect x="2" y="2" width="64" height="92"/><line x1="2" y1="48" x2="66" y2="48"/><circle cx="34" cy="48" r="7"/><rect x="16" y="2" width="36" height="14"/><rect x="26" y="2" width="16" height="5"/><rect x="16" y="80" width="36" height="14"/><rect x="26" y="89" width="16" height="5"/></svg>`;
// Attack, midfield and defence of a side as the match engine weighs them (before morale and tactics).
function lineStrength(xi) {
  let a = 0, m = 0, d = 0, wa = 0, wm = 0, wd = 0;
  const form = clubForm(my());
  for (const { p, slot } of xi) { const r = roleRating(p, slot), w = slotW(slot, form); a += r * w[0]; m += r * w[1]; d += r * w[2]; wa += w[0]; wm += w[1]; wd += w[2]; }
  return { a: a / (wa || 1), m: m / (wm || 1), d: d / (wd || 1) };
}
// Fitness (sharpness): a small bar on the pitch and a percentage elsewhere; amber below 85%, red below 70%.
const fitCol = f => f < 70 ? "var(--loss)" : f < 85 ? "var(--accent)" : "var(--win)";
const fitBar = p => { const f = Math.round(p.fit ?? 100); return `<span class="fitbar" title="Fitness ${f}%"><i style="width:${f}%;background:${fitCol(f)}"></i></span><span class="fitpc">${f}%</span>`; };
const fitTxt = p => { const f = Math.round(p.fit ?? 100); return `<span class="small ${f < 70 ? "bad" : f < 85 ? "warn" : "muted"}">${f}%</span>`; };
function pgTactics() {
  const tab = SUB.tactics || "shape";
  const tabs = `<div class="chips" style="margin-bottom:14px">${[["shape", "Team"], ["depth", "Depth chart"], ["capt", "Captains"], ["youth", "Youth minutes"], ["retrain", "Retrains"]].map(([k, l]) => `<button data-act="sub" data-k="tactics" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join("")}</div>`;
  return tabs + (tab === "depth" ? depthChart() : tab === "capt" ? captainsPage() : tab === "retrain" ? (SUB.rtview === "type" ? restyleList() : retrainList()) : tab === "youth" ? youthMinutes() : tacticsShape());
}
/* Suggested youth to give minutes: players under 20 who aren't in the first eleven, with a potential (your staff's
   estimate) at or above the average of your squad's. Playing time speeds their development. */
function youthMinutes() {
  const c = my(), xi = new Set(pickXI(c).map(o => o.p.id)), mid = p => { const [a, b] = potEstimate(p); return (a + b) / 2; };
  const squad = c.squad.map(P).filter(p => p && !p.acad && !(p.loan && p.loan.to === c.id)), avg = squad.length ? squad.reduce((s, p) => s + mid(p), 0) / squad.length : 0;
  // (1.2.625) not someone who tops a depth chart already (a first-choice spot in your formation): he's getting his minutes
  const slots = FORMS[clubForm(c)] || [], keys = slots.map((s, i) => depthKey(slots, i)), top = new Set();
  for (const r of new Set(keys)) for (const id of depthOrder(c, r).slice(0, keys.filter(k => k === r).length)) top.add(id);
  const ps = c.squad.map(P).filter(p => p && p.age < 20 && ((!xi.has(p.id) && !top.has(p.id)) || p.force || p.minT) && !(p.loan && p.loan.to === c.id) && mid(p) >= avg).sort((a, b) => mid(b) - mid(a) || b.ovr - a.ovr);
  const forced = c.squad.filter(id => P(id).force).length, rng = ([a, b]) => r20(a) === r20(b) ? `${r20(a)}` : `${r20(a)}–${r20(b)}`;
  const row = p => `<div class="row between" style="gap:8px;padding:8px 0;border-bottom:1px solid var(--line);flex-wrap:wrap">
      <span class="small"><span class="pos">${p.pos}</span> <button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>, ${p.age}${p.acad ? ` <span class="chip">Academy</span>` : ""} · rated ${rb(r20(p.ovr))} · potential ${range(potEstimate(p))} · ${seasonBit(p)}</span>
      ${p.acad ? `<span class="small muted">${p.age >= minPlayAge(c) ? "Stays in the academy: a minutes target gets him games" : `Too young to play yet (${minPlayAge(c)} and over)`}</span>` : `<button class="btn sm" data-act="forcey" data-id="${p.id}" ${!p.force && forced >= MAX_FORCED ? "disabled" : ""}>${p.force ? "Let the manager decide" : "Insist he plays"}</button>`}
      ${p.acad && p.age < minPlayAge(c) ? "" : `<div style="flex-basis:100%">${minTargetRow(p, true)}</div>`}
      ${p.age >= minPlayAge(c) ? `<div class="row" style="flex-basis:100%;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn sm" data-act="cupstart" data-id="${p.id}" data-stay="1">${p.cupStart ? "Let the manager pick the cup side" : "Start him in the cups"}</button>${p.cupStart ? '<span class="small good">starts the cup games</span>' : p.minT && ((p.s && p.s.min) || 0) < p.minT ? '<span class="small muted">Suggested: cup minutes count towards his target, so he needs fewer league starts.</span>' : ""}</div>` : ""}</div>`;
  return `<section class="card"><div class="card-h"><h2>Youth to give minutes</h2><span class="small muted">under 20 · not first choice on the depth chart · potential at or above your squad's average (${rb(r20(avg))})</span></div>
    ${ps.length ? ps.map(row).join("") : `<p class="muted small">No one fits right now: no player under 20 outside the side has a potential at or above your squad's average.</p>`}
    <p class="small muted" style="margin-top:8px">Young players develop faster when they play. You can insist on up to ${MAX_FORCED} players starting${forced ? ` (${forced} now)` : ""}, or set a minutes target: the manager brings him off the bench, and starts him when he falls behind and the bench can't get him there. Cup games count. A loan is the other way to get them games.</p></section>`;
}
/* Suggested retrains: every move the manager rates a good one, best first; then neutral moves that would give a
   player a place in the formation (his position isn't used, the new one is). Same estimates as on the player card. */
// The Retrains tab's two lists: a new position, or a new type in his own position. One or the other per player.
const rtNow = () => { const L = my().squad.map(P).filter(p => p && p.rt); return L.length ? `<div class="sugg" style="margin-bottom:10px"><b class="small">Retraining now</b>${L.map(p => { const n = rtNote(p), lab = p.rt.kind === "type" ? ((ARCHETYPES[p.pos] || []).find(a => a[3] === p.rt.to) || [""])[0].toLowerCase() : POS_NAME[p.rt.to].toLowerCase(); return `<p class="small" style="margin:4px 0"><button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button> → ${esc(lab)} · week ${p.rt.weeks - p.rt.left} of ${p.rt.weeks} · ${p.rt.weeks - p.rt.left >= 2 ? `<span class="${n[1]}">${n[0]}</span>` : "just started"}</p>`; }).join("")}</div>` : ""; };
const rtSwitch = () => rtNow() + `<div class="chips" style="margin-bottom:10px">${[["pos", "Position"], ["type", "Type"]].map(([k, l]) => `<button data-act="sub" data-k="rtview" data-v="${k}" aria-pressed="${(SUB.rtview || "pos") === k}">${l}</button>`).join("")}</div>`;
/* Type changes open to each player (the types his attributes are already close to; his attributes and rating don't
   change): the ones that would make the eleven fit together better first, then the rest. */
function restyleList() {
  const c = my(), m = mgr(), xi = pickXI(c), at = new Map(xi.map((o, i) => [o.p.id, i])), base = chemScore(xi, c);
  const rows = c.squad.map(P).filter(p => p && restyleOK(p)).flatMap(p => { const cur = archetypeOf(p); if (!cur) return [];
    return (ARCHETYPES[p.pos] || []).filter(a => a[3] !== cur[3]).map(a => { const O = restyleOutcome(p, a[3]); if (!O) return null;
      const i = at.get(p.id), ch = i == null ? 0 : chemScore(xi.map((o, j) => j === i ? { ...o, p: { ...p, style: a[3] } } : o), c) - base;
      return { p, cur, a, ch, xi: i != null, d: r20(O.ovr) - r20(p.ovr) }; }).filter(Boolean); })
    .sort((x, y) => y.d - x.d || y.ch - x.ch || ({ fit: 0, stretch: 1, big: 2 }[typeFit(x.p, x.a[3]).k] - { fit: 0, stretch: 1, big: 2 }[typeFit(y.p, y.a[3]).k]) || y.xi - x.xi);
  const row = r => `<div class="row between" style="gap:8px;padding:8px 0;border-bottom:1px solid var(--line)"><span class="small"><span class="pos">${r.p.pos}</span> <button class="lnk" data-act="player" data-id="${r.p.id}">${esc(r.p.name)}</button>, ${r.p.age} · ${esc(r.cur[0].toLowerCase())} <span class="muted">(${r.cur[3]})</span> → <b>${esc(r.a[0].toLowerCase())}</b> <span class="muted">(${r.a[3]})</span><br>${(f => `<span class="${f.cls}">${f.w[0].toUpperCase() + f.w.slice(1)}</span> · `)(typeFit(r.p, r.a[3]))}${ovrLine(r.p, restyleOutcome(r.p, r.a[3]).ovr)} · ${r.ch > .05 ? '<span class="good">the side fits together better</span>' : r.ch < -.05 ? '<span class="warn">the side fits together worse</span>' : `<span class="muted">${r.xi ? "no change to how the side fits together" : "not in the side now"}</span>`}</span><button class="btn sm" data-act="restyle" data-id="${r.p.id}" data-to="${r.a[3]}">Retrain</button></div>`;
  return `<section class="card"><div class="card-h"><h2>Suggested type changes</h2><span class="small muted">${esc(m.name || "The manager")} · player development ${rb(sr20(m.at.dev))}</span></div>${rtSwitch()}
    <p class="small muted" style="margin-bottom:8px">New types in a player's own position, each marked by how well his attributes suit it. His attributes and rating don't change, only how he's asked to play. The ones that raise his rating come first, then those that help the eleven fit together. Each player can change his type or his position once, not both, and it takes effect now.</p>
    ${(() => { const good = r => r.d > 0 || (r.d === 0 && r.ch > .05), top = rows.filter(good), rest = rows.filter(r => !good(r));
      return !rows.length ? `<p class="muted">No player is close enough to another type right now.</p>` : (top.length ? top.map(row).join("") : `<p class="small muted">None would raise a rating or help the eleven fit together right now.</p>`)
        + (rest.length ? `<details class="sugg" style="margin-top:8px"><summary class="small"><b>Other type changes open</b> <span class="muted">(${rest.length})</span></summary>${rest.map(row).join("")}</details>` : ""); })()}</section>`;
}
// (1.2.182) Retraining to full-back or winger: the side his foot suits (both, if he's two-footed).
const sideRoleName = (to, p) => !WIDE_SLOT(to) ? POS_NAME[to] : footOf(p) === "B" ? (to === "FB" ? "Left or right back" : "Left or right wing") : roleName(to === "FB" ? (footOf(p) === "L" ? "LB" : "RB") : (footOf(p) === "L" ? "LW" : "RW"));
function retrainList() {
  const c = my(), m = mgr(), used = new Set(FORMS[m.form || "4-4-2"] || FORMS["4-4-2"]);
  const rows = c.squad.map(P).filter(p => p && retrainOK(p) && !p.acad).flatMap(p => retrainTargets(p).map(to => {
    const V = retrainView(p, to), gain = (V.ovr[0] + V.ovr[1]) / 2 - to20(p.ovr) + ((V.pot[0] + V.pot[1]) / 2 - (to20(potEstimate(p)[0]) + to20(potEstimate(p)[1])) / 2) * (p.age <= 25 ? .7 : .2);
    return { p, to, V, gain, fits: !used.has(p.pos) && used.has(to) };
  })).filter(r => r.V.verdict === "good" || (r.V.verdict === "neutral" && r.fits)).sort((a, b) => (b.V.verdict === "good") - (a.V.verdict === "good") || b.gain - a.gain);
  const rng = ([a, b]) => a === b ? `${a}` : `${a}–${b}`;
  const row = r => `<div class="row between" style="gap:8px;padding:8px 0;border-bottom:1px solid var(--line)"><span class="small"><span class="pos">${r.p.pos}</span> <button class="lnk" data-act="player" data-id="${r.p.id}">${esc(r.p.name)}</button>, ${r.p.age} · rated ${rb(r20(r.p.ovr))} → <b>${esc(sideRoleName(r.to, r.p))}</b>${(ty => ty ? ` as ${/^[AEIOU]/.test(ty[0]) ? "an" : "a"} ${esc(ty[0].toLowerCase())} <span class="muted">(${ty[3]})</span>` : "")(retrainType(r.p, r.to))}${naturalTo(r.p, r.to) ? ' <span class="chip xi">EASY TO LEARN</span>' : ""} · <span class="${r.V.verdict === "good" ? "good" : ""}">${r.V.verdict === "good" ? "Rates higher" : "About the same"}</span><br><span class="muted">About ${range20(r.V.ovr)} there, potential ${range20(r.V.pot)}${r.fits ? ` · ${/^[AEIOU]/.test(POS_NAME[r.p.pos]) ? "an" : "a"} ${esc(POS_NAME[r.p.pos].toLowerCase())} has no place in the ${esc(m.form || "4-4-2")}` : ""}</span></span><button class="btn sm" data-act="retrain" data-id="${r.p.id}" data-to="${r.to}">Retrain</button></div>`;
  return `<section class="card"><div class="card-h"><h2>Suggested retrains</h2><span class="small muted">${esc(m.name || "The manager")} · player development ${rb(sr20(m.at.dev))}</span></div>${rtSwitch()}
    <p class="small muted" style="margin-bottom:8px">Moves the manager thinks would make a player better, best first, and neutral ones that would give a player a place in the formation. Each player can retrain once; how well he takes to it can surprise anyone.</p>
    ${rows.length ? rows.map(row).join("") : `<p class="muted">No retrains the manager would recommend right now.</p>`}</section>`;
}
/* The depth chart: each position the formation uses, with the whole squad ranked by how good they are there (the same
   position ratings the manager picks on). Starters first; then who would come in, injured or unregistered players
   marked, and players who'd be playing out of position flagged. */
const DEPTH_VIEW = {};
/* (1.2.551) Saved depth charts: keep the order you've set (every position, the extra players you added and who you
   insist starts) under a name, and load it back later. Players who've left drop out; new ones slot in where the manager
   would put them. Up to eight. */
const DEPTH_SAVES_MAX = 8;
function depthSavesHTML(form) {
  const L = G.depthSaves || [], open = !!G.depthSavesOpen || !L.length;
  const row = (s, i) => { const n = Object.keys(s.depth || {}).length, f = (s.force || []).map(id => G.players[id]).filter(p => p && p.club === G.club);
    return `<div class="row between offer" style="gap:8px"><span><b>${esc(s.n)}</b><br><span class="small muted">${esc(s.form)}${s.form !== form ? ` <span class="warn">(you play ${esc(form)} now)</span>` : ""} · ${n} position${n === 1 ? "" : "s"} in your order${f.length ? ` · insisting on ${f.map(p => esc(p.name.split(" ").slice(-1)[0])).join(", ")}` : ""} · saved ${esc(seasonLabel(s.y))}${s.wl ? `, ${esc(s.wl)}` : ""}</span></span>
      <span class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn sm primary" data-act="dload" data-i="${i}">Load</button><button class="btn sm" data-act="ddel" data-i="${i}">Delete</button></span></div>`; };
  return `<details class="card" style="margin-bottom:10px" data-dsaves="1"${open ? " open" : ""}><summary class="card-h" style="cursor:pointer"><h3>Saved depth charts</h3><span class="small muted">${L.length ? `${L.length} saved` : "none yet"}</span></summary>
    <p class="small muted" style="margin:0 0 8px">Save the order you've set now under a name, and load it back any time: a cup side, a side for when the stars are injured. Players who've left drop out of it; new ones go where the manager would put them.</p>
    <div class="row" style="gap:8px;flex-wrap:nowrap"><input type="text" id="ds-name" maxlength="30" placeholder="Name, e.g. Cup side" style="flex:1;min-width:0"><button class="btn sm primary" data-act="dsave">Save</button></div>
    ${L.length ? `<div class="stack" style="gap:6px;margin-top:10px">${L.map(row).join("")}</div>` : ""}</details>`;
}
function depthChart() {
  const c = my(), form = mgr().form || "4-4-2", slots = FORMS[form] || FORMS["4-4-2"], xi = pickXI(c), startsAt = new Map(xi.map(o => [o.p.id, depthKey(slots, o.i)])), keys = slots.map((s, i) => depthKey(slots, i));
  const roles = [...new Set(keys)], psAll = c.squad.map(P).filter(p => p && !(p.loan && p.loan.from === c.id)), ps = psAll.filter(p => !p.acad || p.age >= minPlayAge(c));
  // (1.2.145) Your first choices being rested (tired), wherever they're listed: one of the top places in your order for a
  // position, not starting, fit and registered, but below the manager's resting line.
  const restedAt = new Map();
  for (const r of roles) { const L = depthSync(c, r); if (!L) continue; const n = keys.filter(s => s === r).length;
    for (const id of L.slice(0, n)) { const q = P(id); if (q && !startsAt.has(id) && !q.inj && isReg(q, c) && (q.fit ?? 100) < restAt(c) && !restedAt.has(id)) restedAt.set(id, r); } }  // how deep each list goes: seven for outfield positions
  const cards = roles.map(role => {
    const n = keys.filter(s => s === role).length, base = baseRole(role);
    const elig = ps.filter(p => (role === "GK") === (p.pos === "GK") && (!p.acad || acadOK(p, c) || acadIn(p, c, role))).map(p => ({ p, r: depthRating(p, role) })).sort((a, b) => depthCmp(role)(a.p, b.p));  /* (1.2.502) by what you can see: shown rating, then shown potential */
    const all = elig.filter(x => depthLine(x.p, role) || startsAt.get(x.p.id) === role);
    // Players from other lines who could do a job here: not in the list unless you add them.
    const added = (G.depthX || {})[role] || [], others = ps.filter(p => (role === "GK") === (p.pos === "GK") && !all.some(x => x.p === p)).map(p => ({ p, r: depthRating(p, role) })).sort((a, b) => depthCmp(role)(a.p, b.p));  // (1.2.191) anyone in the squad can be added
    // Your order if you've set one (everyone eligible, as you ranked them); otherwise the manager's: starters here, then
    // the best of everyone not starting anywhere (players starting in other positions aren't cover).
    const mineL = depthSync(c, role), byId = new Map(all.map(x => [x.p.id, x]));
    const ranked = mineL ? mineL.map(id => byId.get(id)).filter(Boolean)
      : [...all.filter(x => !startsAt.has(x.p.id) || startsAt.get(x.p.id) === role), ...all.filter(x => startsAt.has(x.p.id) && startsAt.get(x.p.id) !== role)];  // (1.2.611) as you'd rank them: shown rating, then potential, starting or not (a tired first choice stays on top, marked rested)  // (1.2.611) best first, starting or not: a tired first choice stays on top, marked rested
    for (const x of all) if (!ranked.includes(x)) ranked.push(x);  // anyone your order doesn't have yet goes at the foot
    DEPTH_VIEW[role] = mineL ? mineL.slice() : [...ranked.map(x => x.p.id), ...all.filter(x => !ranked.includes(x)).map(x => x.p.id)];
    const coverR = (ranked.find(x => !startsAt.has(x.p.id) && !x.p.inj) || { r: 0 }).r;
    const alsoHere = all.filter(x => POS_LINE[x.p.pos] === POS_LINE[base] && startsAt.has(x.p.id) && startsAt.get(x.p.id) !== role && x.r > coverR).slice(0, 3);
    let backup = 0;
    // (1.2.131) A player starting because he's behind on his minutes target says so; one in your top places who's left out for him does too.
    const mtStart = ranked.filter(x => startsAt.get(x.p.id) === role && minStart(x.p)), top = new Set(ranked.slice(0, n).map(x => x.p.id));
    const shouldUp = new Map(mineL ? depthMoves(role, mineL).filter(m => !dSnoozed(role, m.p.id, m.q.id)).map(m => [m.p.id, m.q]) : []);
    const rows = ranked.map(({ p, r }) => {
      const here = startsAt.get(p.id) === role, elsewhere = startsAt.has(p.id) && !here, oop = p.pos !== base;
      const tag = here ? `<span class="chip xi">STARTS</span>${minStart(p) ? ' <span class="chip acad">MINUTES TARGET</span>' : ""}`
        : restedAt.has(p.id) ? `<span class="small warn">rested: tired${restedAt.get(p.id) !== role ? ` (first choice at ${restedAt.get(p.id)})` : ""}</span>`
        : top.has(p.id) && !p.inj && isReg(p, c) && !elsewhere && (p.fit ?? 100) < restAt(c) ? `<span class="small warn">rested: tired</span>`
        : mtStart.length && top.has(p.id) && !p.inj && isReg(p, c) && !elsewhere ? `<span class="small warn">left out for ${esc(mtStart[0].p.name.split(" ").slice(-1)[0])}'s minutes target</span>` : p.inj ? `<span class="small bad">injured ${p.inj}w</span>` : p.ban > 0 ? `<span class="small bad">suspended: ${p.ban} game${p.ban > 1 ? "s" : ""}</span>` : !isReg(p, c) ? `<span class="small warn">not registered</span>`
        : elsewhere ? `<span class="small muted">starts at ${startsAt.get(p.id)}</span>` : `<span class="small muted">${["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"][backup++] || "Later"} choice cover</span>`;
      const k = DEPTH_VIEW[role].indexOf(p.id), mv = `<span class="depth-mv"><button class="btn sm" data-act="depth" data-role="${role}" data-id="${p.id}" data-d="-1" ${k <= 0 ? "disabled" : ""} aria-label="Move ${esc(p.name)} up">▲</button><button class="btn sm" data-act="depth" data-role="${role}" data-id="${p.id}" data-d="1" ${k >= DEPTH_VIEW[role].length - 1 ? "disabled" : ""} aria-label="Move ${esc(p.name)} down">▼</button></span>`;
      // (1.2.169) Laid out in lines for a phone: name and badges; listing flags on their own row; role; age, sharpness, potential; status.
      const flags = [p.list ? `<span class="chip req">TRANSFER LISTED · ${LIST_WHO[listWho(p)][0]}</span>` : "", p.loanList ? '<span class="chip acad">LOAN LISTED</span>' : "", p.loan && p.loan.to === c.id ? `<span class="chip list" title="On loan from ${esc(CL(p.loan.from).name)}">LOAN</span>` : ""].filter(Boolean);
      const arch = archetypeAt(p, base), sh = p.fit ?? 100;
      const facts = [`${p.age}`, ...(WIDE_SLOT(base) ? [FOOT_NAME[footOf(p)].toLowerCase()] : []), `<span class="${sh < restAt(c) ? "warn" : sh >= 95 ? "good" : ""}" title="Sharpness: below ${Math.round(restAt(c))}% the manager may rest him">${Math.round(sh)}% sharp</span>`, `potential ${range(potEstimate(p))}`, ...(avgRt(p) != null ? [`avg rating ${rtCell(p)}`] : []),
        p.loan && p.loan.to === c.id ? `on loan from ${esc(CL(p.loan.from).name)}` : ""].filter(Boolean).map(x => `<span class="nw">${x}</span>`).join(" · ");
      return `<tr class="${p.inj || elsewhere ? "muted" : ""}"><td class="num">${mv}${rating(r)}</td><td style="text-align:left"><div class="dname"><button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>${acaChip(p)}${p.acad ? ` <span class="chip acad" title="${acadOK(p, c) ? "Ready for the first team" : "Not ready for the first team yet"}">ACADEMY</span>` : ""}${oop ? ` <span class="pos" title="Normally ${esc(POS_NAME[p.pos].toLowerCase())}">${p.pos}</span>` : ""}</div>${flags.length ? `<div class="dflags">${flags.join("")}</div>` : ""}${arch ? `<div class="small muted">${esc(arch[0])}${oop ? " here" : ""}</div>` : ""}<div class="small muted">${facts}</div><div class="dtag">${tag}${shouldUp.has(p.id) ? ` <span class="small warn">▲ should be above ${esc(shouldUp.get(p.id).name.split(" ").slice(-1)[0])}</span>` : ""}</div></td></tr>`;
    });
    const cover = ranked.filter(x => startsAt.get(x.p.id) !== role && !startsAt.has(x.p.id) && !x.p.inj && isReg(x.p, c));
    const thin = !cover.length ? `<p class="small bad">No cover: an injury here means someone plays out of position.</p>` : !cover.some(x => x.p.pos === base && !sidePen(x.p, roleSide(role))) ? `<p class="small warn">No natural ${esc(roleName(role).toLowerCase())} as cover.</p>` : "";
    const lentOut = (G.loanList || []).map(id => G.players[id]).filter(q => q && q.loan && q.loan.from === c.id && q.pos === base);
    const away = lentOut.length ? `<p class="small muted">Out on loan: ${lentOut.map(q => `<button class="lnk" data-act="player" data-id="${q.id}">${esc(q.name)}</button> (${rb(r20(q.ovr))}, at ${esc(CL(q.club).name)})`).join(", ")}.</p>` : "";
    const also = alsoHere.length ? `<p class="small muted">Better here than the cover, but starting elsewhere: ${alsoHere.map(x => `${esc(x.p.name)} (${rb(r20(x.r))}, starts at ${startsAt.get(x.p.id)})`).join(", ")}.</p>` : "";
    const oRow = (x, inList) => `<div class="row between small" style="padding:3px 0;gap:8px"><span>${rating(x.r)} <button class="lnk" data-act="player" data-id="${x.p.id}">${esc(x.p.name)}</button> <span class="pos">${x.p.pos}</span> <span class="muted">${x.p.inj ? `injured ${x.p.inj}w` : startsAt.has(x.p.id) ? `starts at ${startsAt.get(x.p.id)}` : x.r > coverR ? "better than your cover" : ""}</span></span><button class="btn sm" data-act="${inList ? "depthdrop" : "depthadd"}" data-role="${role}" data-id="${x.p.id}">${inList ? "Remove" : "Add"}</button></div>`;
        const addedX = all.filter(x => added.includes(x.p.id) && x.p.pos !== base);
    const opts = others.length || addedX.length ? `<details class="small" style="margin-top:8px" open><summary class="muted">Best of the other positions${others.some(x => x.r > coverR && !x.p.inj) ? ` <span class="warn">· ${others.filter(x => x.r > coverR && !x.p.inj).length} rated above your cover</span>` : ""}</summary>
      <p class="muted" style="margin:4px 0">Your best players at ${esc(roleName(role).toLowerCase())} who normally play somewhere else. They're left out of the list above unless you add them.</p>${addedX.map(x => oRow(x, true)).join("")}${others.slice(0, 8).map(x => oRow(x, false)).join("")}${others.length > 8 ? `<details><summary class="muted">Everyone else (${others.length - 8})</summary>${others.slice(8).map(x => oRow(x, false)).join("")}</details>` : ""}</details>` : "";
    // Each position folds away: the heading shows who starts there and whether there's cover, so a closed card still says enough.
    const starters = ranked.filter(x => startsAt.get(x.p.id) === role).map(x => esc(x.p.name.split(" ").slice(-1)[0])), open = (G.depthCards || {})[role] ?? false;
    return `<details class="card depth-card" data-dcard="${role}"${open ? " open" : ""}><summary class="card-h" style="cursor:pointer"><h3>${esc(roleName(role))}</h3><span class="small muted">${starters.length ? `<b>${starters.join(", ")}</b> · ` : ""}${ranked.length} in the list${thin ? ' · <span class="warn">thin</span>' : ""}${mineL ? " · your order" : ""}</span></summary>
      <p class="small muted" style="margin:0 0 6px">${n} in the ${form}${mineL ? ` · <b>your order</b> · <button class="lnk" data-act="depthreset" data-role="${role}">let the manager pick</button>` : ""}</p><table class="tbl depth"><tbody>${rows.join("")}</tbody></table>${thin}${also}${away}${opts}</details>`;
  }).join("");
  return `<p class="small muted" style="margin-bottom:10px">Every position in the ${form}, with your squad ranked by their rating there (out of 20, as the manager picks). A position badge means he'd be playing out of position. Injured players are greyed. Use ▲ ▼ to set your own order: the top players start there (when fit and registered), the next come in first. \"Insist he starts\" on a player's card still comes first.</p><div class="row" style="gap:8px;margin-bottom:10px;flex-wrap:wrap">${G.depth && Object.keys(G.depth).length ? `<button class="btn sm primary" data-act="depthresetall">Manager's order everywhere</button>` : `<span class="small muted" style="align-self:center">Every position is in the manager's order.</span>`}<button class="btn sm primary" data-act="depthfree" title="The manager redoes every position, moving players to wherever they'd play best">Manager's reshuffle (any position)</button><button class="btn sm" data-act="bestxi">Best XI as starters</button><button class="btn sm" data-act="bestxi" data-chem="1">Best chemistry XI</button><button class="btn sm" data-act="dcardall" data-v="1">Open all</button><button class="btn sm" data-act="dcardall" data-v="0">Close all</button></div>${depthSavesHTML(form)}<div class="grid2 depth-grid">${cards}</div>`;
}
/* The ring round a player on the tactics board: top left, how he fits with the attackers (his own line for a defender
   or keeper); top right, with the midfielders; bottom, with the playing style. Green clicks, amber is fine, red clashes. */
const CHEM_COL = v => v > 0 ? "#2fa35b" : v < 0 ? "#d9473f" : "#e3b23c";
function chemRing(s) {
  if (!s) return "";
  const arc = (a0, a1) => { const r = 22, p = a => [Math.cos(a * Math.PI / 180) * r, Math.sin(a * Math.PI / 180) * r].map(v => v.toFixed(2)).join(" ");
    return `M ${p(a0)} A ${r} ${r} 0 0 1 ${p(a1)}`; };
  const P = s.mid ? [[185, 265, s.tl], [275, 355, s.tr], [5, 85, s.br], [95, 175, s.st]] : [[155, 265, s.tl], [275, 385, s.tr], [35, 145, s.st]];
  return `<svg class="ring" viewBox="-26 -26 52 52" aria-hidden="true">${P.map(([a, b, v]) => `<path d="${arc(a, b)}" stroke="${CHEM_COL(v)}"/>`).join("")}</svg>`;
}
// The key to the type codes on the tactics pitch, one short section per position.
const typeKey = () => `<div style="margin-top:10px"><p class="small"><b>Type codes</b></p><div>${["GK", "CB", "FB", "DM", "CM", "AM", "W", "ST"].filter(k => ARCHETYPES[k]).map(k => `<p class="small" style="margin:6px 0 2px"><b>${esc(POS_NAME[k])}</b></p><p class="small muted" style="margin:0">${ARCHETYPES[k].map(a => `<b>${a[3]}</b> ${esc(a[0].toLowerCase())}`).join(" · ")}</p>`).join("")}</div></div>`;
// Short names for the types, to fit under a player on the tactics pitch.
const ARCH_SHORT = { SS: "Shot-stop", BPK: "Sweeper GK", CMD: "Command", STP: "Stopper", AER: "Aerial", BPD: "Ball-player", COV: "Covering", OFB: "Overlapping", DFB: "Defensive", IFB: "Inverted",
  BW: "Ball-winner", DLP: "Deep PM", ANC: "Anchor", B2B: "Box-to-box", PM: "Playmaker", BC: "Ball carrier", DES: "Destroyer", CRE: "Creator", SHS: "Shadow", DRB: "Dribbler",
  DW: "Direct", IF: "Inside fwd", WPM: "Wide PM", TW: "Tricky", WW: "Workhorse", POA: "Poacher", TM: "Target man", RIB: "Runner", DLF: "Deep fwd" };
// (1.2.251) The players on a tactics pitch (also the probable XI on a manager's card).
function pitchSlots(xi, pos, SD, CH) {
  return xi.map(o => { const { p, slot, i } = o, [x, y] = pos[i], side = SD.get(o), wrong = sidePen(p, side) > 0, r = r20(roleRating(p, slot) - sidePen(p, side)), oop = p.pos !== slot || wrong, sg = CH.seg[p.id];
    return `<button class="slot${oop ? " oop" : ""}" style="left:clamp(39px, ${x}%, calc(100% - 39px));top:clamp(32px, ${y}%, calc(100% - 40px))" data-act="player" data-id="${p.id}" title="${esc(p.name)}: ${POS_NAME[slot]}${p.pos !== slot ? ` (normally ${POS_NAME[p.pos].toLowerCase()})` : ""}${wrong ? ` on his wrong side (${FOOT_NAME[footOf(p)].toLowerCase()})` : ""}"><span class="disc rb${RBAND[clamp(r, 1, 20)]}">${chemRing(sg)}${r}</span><span class="nm">${esc(p.name.split(" ").slice(1).join(" ") || p.name)}</span><span class="rl" title="${(a => a ? esc(a[0]) : "")(archetypeAt(p, slot))}${avgRt(p) != null ? ` · average rating ${avgRt(p).toFixed(2)}` : ""}">${(a => a ? a[3] : slot)(archetypeAt(p, slot))}${avgRt(p) != null ? ` · ${avgRt(p).toFixed(1)}` : ""}</span></button>`; }).join("");  // (1.2.62) his type for this slot; condition left off (rotation is the manager's call)
}
function tacticsShape() {
  const c = my(), M = mgr(), hired = !!staffOf("manager"), form = M.form || "4-4-2", xi = pickXI(c), st = STYLES[M.phil], fit = styleFit(xi, M.phil);
  const pos = FORM_XY[form] || FORM_XY["4-4-2"];
  const CH = archChem(xi, M.phil);  // the usual style
  const SD = xiSides(xi);
  const slots = pitchSlots(xi, pos, SD, CH);
  const missing = 11 - xi.length;
  // The style's four attributes across the outfield XI, against their own average.
  const outf = xi.filter(o => o.p.pos !== "GK").map(o => o.p), allAvg = avg(outf.map(p => avg(OUT_KEYS.map(k => p.at[k]))));
  const keyRows = st.keys.map(k => { const v = avg(outf.map(p => p.at[k])), d = v - allAvg; return `<div><div class="attr-r"><span>${ATTR[k]}</span>${attr20(v)}</div><p class="small ${d > 1.5 ? "good" : d < -1.5 ? "bad" : "muted"}">${d > 1.5 ? "A strength of this side" : d < -1.5 ? "A weakness of this side" : "About average for this side"}</p></div>`; }).join("");
  // (1.2.248) The first-team squad as a whole (not just this XI): academy and loaned-out players aside.
  const sq = c.squad.map(P).filter(p => p && !p.acad && !(p.loan && p.loan.from === c.id)).map(p => ({ p }));
  const styles = Object.entries(STYLES).map(([k, S]) => [k, S, styleFit(sq, k)]).sort((a, b) => b[2] - a[2]);
  // Against the rest of the division
  const L = lineStrength(xi), div = G.leagues[c.lg].clubs.filter(id => id !== c.id).map(id => lineStrength(pickXI(CL(id))));
  const dv = k => avg(div.map(x => x[k])), line = (l, k) => { const me = L[k], them = dv(k), diff = r20(me) - r20(them);
    return `<div class="row between" style="padding:3px 0"><span>${l}</span><span>${rating(me)} <span class="small ${diff > 0 ? "good" : diff < 0 ? "bad" : "muted"}">${diff > 0 ? "+" + diff : diff < 0 ? diff : "level"} on the division average (${rb(r20(them))})</span></span></div>`; };
  const inXI = new Set(xi.map(o => o.p.id)), avail = c.squad.map(P).filter(p => !inXI.has(p.id) && !p.inj && (!p.acad || p.age >= 17));
  const bench = benchFor(c, xi), out2 = c.squad.map(P).filter(p => p.inj || unsettledNow(p));
  const nf = nextFixture(), opp = nf ? CL(nf.h === c.id ? nf.a : nf.h) : null, oxi = opp ? pickXI(opp) : null;
  const focusTxt = { youth: `Gives young players a chance: ${pr(M, "he")} picks promising youngsters over slightly better senior players.`, results: "Picks the strongest side every week.", balanced: "Balances results and bringing players through." }[M.focus];
  return `<div class="grid2"><div class="stack">
    <section class="card"><div class="card-h"><h2>${formHTML(form, M.phil)}</h2><span class="small muted">${hired ? esc(M.name) + "'s side" : "Picked by the club captain: there's no manager"}</span></div>
      <div class="pitch" style="--club:${c.color};max-width:420px;margin:0 auto;aspect-ratio:68/112">${PITCH_LINES}${slots}</div>
      ${missing > 0 ? `<p class="small bad" style="margin-top:8px">${missing} place${missing > 1 ? "s" : ""} empty: not enough fit players.</p>` : ""}
      <p class="small muted" style="margin-top:8px">The number is each player's rating in that position (out of 20); under his name, the type of player he is in that position (the codes are below) and his average match rating this season. A dashed ring means he's playing out of position. Tap a player for his card.</p>${typeKey()}
      <p class="small muted" style="margin-top:4px"><b>The coloured ring</b> shows how each player fits: top left with the attackers (a defender's with the other defenders), top right with the midfielders, bottom with the playing style. A central or defensive midfielder's has four parts: attackers top left, midfielders top right, defenders bottom right, the playing style bottom left. <span style="color:${CHEM_COL(1)}">●</span> clicks · <span style="color:${CHEM_COL(0)}">●</span> fine · <span style="color:${CHEM_COL(-1)}">●</span> clashes.</p></section>
    <section class="card"><div class="card-h"><h3>Substitutes</h3><span class="small muted">the bench of ${BENCH}, from your depth chart</span></div>${bench.length ? bench.map(p => `<div class="row between small" style="padding:2px 0"><span><span class="pos">${p.pos}</span> <button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button></span><span>${avgRt(p) != null ? `${rtCell(p, 1)} · ` : ""}${fitTxt(p)} ${rating(p.ovr)}</span></div>`).join("") : "<p class='small muted'>Nobody else is fit.</p>"}
      ${out2.length ? `<h3 style="margin:20px 0 8px">Unavailable or unsettled</h3><div class="outlist">${out2.map(p => `<div class="outrow"><div><span class="pos">${p.pos}</span> <button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button> <span class="small ${p.inj ? "bad" : "warn"}">${p.inj ? `injured, ${p.inj} week${p.inj > 1 ? "s" : ""}` : "unsettled"}</span></div>${p.inj ? "" : `<div class="small muted">Playing below his best${unsWhy(p) ? `: ${esc(unsWhy(p))}` : ""}.</div>`}</div>`).join("")}</div>` : ""}${meetBox(c)}</section>
  </div><div class="stack">
    <section class="card"><div class="card-h"><h2>How we play</h2></div>
      <p class="lead"><b>${st.l}.</b> ${esc(st.d)}</p>
      <p class="small" style="margin:6px 0">${esc(focusTxt || "")}</p>
      <dl class="ledger"><dt>Formation</dt><dd>${formHTML(form, M.phil)} ${formStyle(form, M.phil) > 0 ? '<span class="good small">suits the style</span>' : formStyle(form, M.phil) < 0 ? '<span class="bad small">doesn\'t suit the style</span>' : ""}</dd><dt>This XI suits the style</dt><dd>${fitText(fit)}</dd><dt>Whole squad</dt><dd>${fitText(styleFit(sq, M.phil))}</dd>${hired ? `<dt>Tactics</dt><dd>${rb(sr20(M.at.tac))}</dd><dt>Motivation</dt><dd>${rb(sr20(M.at.mot))}</dd>` : ""}<dt>Team morale</dt><dd>${Math.round(c.morale)}</dd></dl>
      <h3 style="margin:14px 0 6px">What the style needs <span class="small muted" style="font-weight:400;text-transform:none">(this XI)</span></h3><div class="stack" style="gap:6px">${keyRows}</div></section>
    ${(() => { const ch = CH, sg = v => v > 0 ? `<span class="good">+${v.toFixed(1)}</span>` : v < 0 ? `<span class="bad">${v.toFixed(1)}</span>` : "level";
      return `<section class="card"><div class="card-h"><h3>How the side fits together</h3><span class="small muted">attack ${sg(ch.atk)} · defence ${sg(ch.def)}</span></div>
      ${ch.good.map(t => `<p class="small"><span class="good">✓</span> ${esc(t)}</p>`).join("")}${ch.bad.map(t => `<p class="small"><span class="bad">✕</span> ${esc(t)}</p>`).join("")}
      ${!ch.good.length && !ch.bad.length ? `<p class="small muted">No partnerships that stand out either way.</p>` : ""}
      <p class="small muted" style="margin-top:6px">From each player's type (shown on his card). Partnerships that click are worth a little in every game; ones that don't cost a little. Together, worth up to a little under half a rating point in attack and in defence.</p></section>`; })()}
    ${opp ? (() => { const os = baseStyle(opp), e = styleEdge(M.phil, os, fit, styleFit(oxi, os)), k = e > 0 ? M.phil + "|" + os : os + "|" + M.phil;
      return `<section class="card"><div class="card-h"><h3>Next: ${esc(opp.name)}</h3><span class="small muted">they play ${esc(STYLES[os].l.toLowerCase())}</span></div>
      <p class="small">${e > 0 ? `<span class="good">The matchup favours us</span>: ${esc(MATCHUP_WHY[k] || "")}.` : e < 0 ? `<span class="bad">The matchup favours them</span>: ${esc(MATCHUP_WHY[k] || "")}. ${hired ? `${esc(M.name)} may change the plan for the game; the better his tactics, the likelier he is to see it and get it right.` : ""}` : "An even matchup of styles."}</p></section>`; })() : ""}
    <section class="card"><div class="card-h"><h3>Strength against the division</h3></div>${line("Attack", "a")}${line("Midfield", "m")}${line("Defence", "d")}
      <p class="small muted" style="margin-top:6px">This eleven's ratings in their positions, as the match engine weighs them, against the average side in the ${LEAGUES[c.lg].name}. Morale, the manager's tactics and how well the squad suits ${pr(mgr(), "his")} style come on top.</p></section>
    <section class="card"><div class="card-h"><h3>Your instructions</h3></div>
      <label class="small" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-act="youthcups" ${G.youthCups ? "checked" : ""}><span><b>Young players in the lesser cup games</b><br><span class="muted">In the League Cup, the National Trophy and the National Cup up to the quarter-finals, ${esc(M.name || "the manager")} plays your high-potential youngsters (21 or under, academy lads included) ahead of more experienced players.</span></span></label></section>
    <section class="card"><div class="card-h"><h3>Styles this squad would suit</h3></div>${styles.map(([k, S, f]) => `<div class="row between small" style="padding:3px 0"><span>${S.l}${k === M.phil ? ' <span class="chip xi">CURRENT</span>' : ""}</span><span>${fitText(f)}</span></div>`).join("")}
      <p class="small muted" style="margin-top:6px">Judged on your whole first-team squad (not the academy). Worth knowing when you choose a manager: their style works best with a squad built for it.</p></section>
    ${opp ? `<section class="card"><div class="card-h"><h3>Next opponent</h3></div><p>${clubLink(opp)} <span class="muted small">${nf.h === c.id ? "home" : "away"} · week ${nf.w + 1}</span></p>
      <dl class="ledger" style="margin-top:6px"><dt>They play</dt><dd>${STYLES[opp.coach.style].l}, ${opp.coach.form}</dd><dt>Their side</dt><dd>${rating(avg(oxi.map(o => roleRating(o.p, o.slot))))}</dd><dt>Ours</dt><dd>${rating(avg(xi.map(o => roleRating(o.p, o.slot))))}</dd></dl></section>` : ""}
  </div></div>`;
}

/* ---------- Office: league position, top performers, areas of need ---------- */
/* Office: each domestic cup you're still in: the next tie (or a bye), and your run so far. Winners get a trophy card. */
function cupsOfficeCard() {
  const cell = id => { const x = CL(id); return `${crest(x, 14)} <button class="lnk" data-act="club" data-id="${id}">${esc(x.name)}</button> <span class="muted small">${esc(TIER_NAME[x.tier] || "")}</span>`; };
  return Object.entries(G.cups || {}).filter(([, K]) => K.win === G.club || (K.alive || []).includes(G.club)).map(([k, K]) => {
    const D = CUP_DEF[k], link = `<button class="lnk small" data-act="sub" data-k="comp" data-v="${k}" data-p="league">Full draw</button>`;
    const run = (G.myRes || []).filter(r => r.comp === k).map(r => `<div class="row between small" style="padding:2px 0"><span class="muted">${esc(r.label || "")}</span><span>${r.neutral ? "" : r.home ? "home to " : "away to "}${esc(CL(r.opp).name)}</span><b class="${r.res === "W" ? "good" : "bad"}">${r.gf}–${r.ga}${r.pens ? " p" : ""}</b></div>`).join("");
    if (K.win === G.club) return `<section class="card summary"><h3>🏆 ${esc(D.name)} winners</h3>${run}</section>`;
    const t = (K.ties || []).find(t => t.h === G.club || t.a === G.club), wk = D.weeks[K.round];
    const next = t ? `<p style="margin:2px 0">${K.name === "Final" ? "v" : t.h === G.club ? "Home to" : "Away to"} ${cell(t.h === G.club ? t.a : t.h)}</p><p class="small muted">${K.name === "Final" ? "At a neutral ground · " : ""}Week ${wk + 1}</p>`
      : `<p class="small">A bye in the ${esc((K.name || "").toLowerCase())}: you're through to the next round.</p>`;
    return `<section class="card"><div class="card-h"><h3>${esc(D.name)} · ${esc(K.name || "")}</h3>${link}</div>${next}${run ? `<div style="margin-top:6px;border-top:1px solid var(--line);padding-top:6px">${run}</div>` : ""}</section>`;
  }).join("");
}
/* Office: your European group while you're in it (or your knockout tie while you're still alive). */
function euroOfficeCard() {
  return Object.values(G.cont || {}).filter(K => K.teams && K.teams.includes(G.club)).map(K => {
    const D = CONT[K.key], gi = K.groups.findIndex(g => g.includes(G.club)), link = `<button class="lnk small" data-act="sub" data-k="comp" data-v="${K.key}" data-p="league">All groups</button>`;
    const cell = id => { const x = CL(id); return `${crest(x, 14)} <button class="lnk" data-act="club" data-id="${id}">${esc(x.name)}</button>${x.abroad ? ` <span class="muted small">${esc(COUNTRY[x.country].name)}</span>` : ""}`; };
    if (K.md < 6) {
      const t = groupTable(K, gi), nx = CONT_GROUP_WEEKS[K.md];
      return `<section class="card"><div class="card-h"><h3>${esc(D.name)} · Group ${"ABCDEFGH"[gi]}</h3>${link}</div><div class="tbl-wrap"><table class="lg"><thead><tr><th style="text-align:left">Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>
        ${t.map((r, i) => `<tr class="${i < 2 ? "z-up" : ""} ${r.id === G.club ? "me" : ""}"><td style="text-align:left">${cell(r.id)}</td><td class="num">${r.p}</td><td class="num">${r.w}</td><td class="num">${r.d}</td><td class="num">${r.l}</td><td class="num">${r.gf - r.ga}</td><td class="num"><b>${r.pts}</b></td></tr>`).join("")}</tbody></table></div>
        <p class="small muted" style="margin-top:6px">Matchday ${K.md + 1} of 6${nx != null ? ` in week ${nx + 1}` : ""}. The top two go through to the round of 16.</p></section>`;
    }
    // Knockouts: your tie in the current round, if you're still in it (or the trophy, if you've won it).
    if (K.win === G.club) return `<section class="card summary"><h3>🏆 ${esc(D.name)} winners</h3></section>`;
    const R = K.ko[K.ko.length - 1], t = R && R.ties.find(t => t.h === G.club || t.a === G.club);
    if (!t || t.w != null) return "";
    const score = t.g1 ? `${t.g1[0]}–${t.g1[1]}${t.g2 ? `, ${t.g2[0]}–${t.g2[1]}` : ""}` : "v";
    return `<section class="card"><div class="card-h"><h3>${esc(D.name)} · ${R.n}</h3>${link}</div><div class="row between small" style="padding:3px 0"><span>${cell(t.h)}</span><b class="num">${score}</b><span style="text-align:right">${cell(t.a)}</span></div>
      <p class="small muted" style="margin-top:6px">Week${R.n === "Final" ? "" : "s"} ${CONT_KO.find(x => x.n === R.n).w.map(w => w + 1).join(" & ")}.</p></section>`;
  }).join("");
}
function positionCard(c) {
  const L = LEAGUES[c.lg], t = table(c.lg), i = t.findIndex(r => r.id === c.id), me = t[i], n = t.length;
  if (G.phase === "summer" || !me || !me.p) return `<section class="card"><div class="card-h"><h2>${L.name}</h2></div><p>${L.auto} promoted automatically${L.po ? `, ${ord(L.po[0])}–${ord(L.po[1])} to the play-offs` : ""}, bottom ${L.down} ${L.tier === 7 ? "drop out of the pyramid" : "relegated"}.</p>${G.phase === "summer" ? "" : miniTable(c.lg)}</section>`;
  const gap = pos => { const r = t[pos - 1]; return r ? r.pts - me.pts : 0; };
  const lines = [];
  if (L.auto && i + 1 > L.auto) lines.push(`${gap(L.auto)} point${gap(L.auto) === 1 ? "" : "s"} off automatic promotion`);
  else if (L.auto) lines.push(`In an automatic promotion place${i + 1 < n ? `, ${me.pts - t[L.auto].pts} clear` : ""}`);
  if (L.po && i + 1 > L.po[1]) lines.push(`${gap(L.po[1])} off the play-offs`);
  else if (L.po && i + 1 >= L.po[0]) lines.push("In the play-off places");
  if (L.down) { const safe = n - L.down; if (i + 1 > safe) lines.push(`<span class="bad">${gap(safe)} point${gap(safe) === 1 ? "" : "s"} from safety</span>`); else lines.push(`${me.pts - t[safe].pts} clear of the drop`); }
  return `<section class="card"><div class="card-h"><h2>${ord(i + 1)} <span class="muted" style="font-size:.6em">of ${n}</span></h2><span class="small muted">${me.pts} pts · ${me.w}W ${me.d}D ${me.l}L · GD ${me.gf - me.ga >= 0 ? "+" : ""}${me.gf - me.ga}</span></div>
    <p class="small" style="margin-bottom:8px">${lines.join(" · ")}</p>${miniTable(c.lg)}
    <div class="row" style="margin-top:6px"><button class="lnk small" data-act="page" data-p="league">Full table</button></div></section>`;
}
/* The Office's Team tab: a card for each competition you're in this season (friendlies left out). The league: the
   full table. Europe: your group table, then every result by stage, two-legged ties with the aggregate. Each cup: your
   results round by round, and whether you're still in, out, or the winners. Each card carries your record in it. */
const recOf = rs => { const o = { p: rs.length, w: 0, d: 0, l: 0, f: 0, a: 0 }; for (const r of rs) { o.f += r.gf; o.a += r.ga; r.gf > r.ga ? o.w++ : r.gf < r.ga ? o.l++ : o.d++; } return o; };
const recLine = o => o.p ? `P${o.p} · ${o.w}W ${o.d}D ${o.l}L · ${o.f}–${o.a}` : "No games yet";
// Your shootout score in a cup game (stored from your side).
const myPens = r => Array.isArray(r.pens) ? `${r.pens[0]}–${r.pens[1]} ` : "";
const resRow = r => `<div class="row between small" style="padding:3px 0;gap:8px"><span class="muted" style="flex:0 0 auto">${esc(r.label || "")}</span><span style="text-align:right;flex:1">${r.neutral ? "v" : r.home ? "home to" : "away to"} ${clubLink(CL(r.opp))}</span><b class="num ${r.gf > r.ga || (r.pens && r.res === "W") ? "good" : r.gf < r.ga || (r.pens && r.res === "L") ? "bad" : ""}" style="flex:0 0 auto">${r.gf}–${r.ga}${r.aet ? " aet" : ""}${r.pens ? (r.res === "W" ? ` · won ${myPens(r)}on pens` : ` · lost ${myPens(r)}on pens`) : ""}</b></div>`;
function compCards(c, today) {  // today: every cup and European competition this season, without the league card (Today has the table)
  const R = (G.myRes || []).filter(r => r.comp && r.comp !== "F"), out = [];
  // The league (and the play-offs, if you're in them)
  const L = LEAGUES[c.lg], lr = R.filter(r => r.comp === c.lg), po = R.filter(r => r.comp === "PO");
  if (!today) out.push(`<section class="card"><div class="card-h"><h2>${esc(L.name)}</h2><span class="small muted">${recLine(recOf(lr))}</span></div>${G.phase === "summer" ? `<p class="small muted">The season starts soon.</p>` : tableHTML(c.lg, table(c.lg), 0, true)}
    ${po.length ? `<div style="margin-top:8px;border-top:1px solid var(--line);padding-top:6px"><b class="small">Play-offs</b>${po.map(resRow).join("")}</div>` : ""}</section>`);
  // Europe
  for (const K of Object.values(G.cont || {}).filter(K => K.teams && K.teams.includes(c.id))) {
    const D = CONT[K.key], gi = K.groups.findIndex(g => g.includes(c.id)), rs = R.filter(r => r.comp === K.key), t = groupTable(K, gi);
    const grp = `<div class="tbl-wrap"><table class="lg"><thead><tr><th style="text-align:left">Group ${"ABCDEFGH"[gi]}</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>${t.map((r, i) => `<tr class="${i < 2 && K.md === 6 ? "z-up" : ""} ${r.id === c.id ? "me" : ""}"><td style="text-align:left">${crest(CL(r.id), 14)} ${clubLink(CL(r.id))}</td><td class="num">${r.p}</td><td class="num">${r.w}</td><td class="num">${r.d}</td><td class="num">${r.l}</td><td class="num">${r.gf - r.ga}</td><td class="num"><b>${r.pts}</b></td></tr>`).join("")}</tbody></table></div>`;
    const ko = K.ko.map(RD => { const tie = RD.ties.find(t => t.h === c.id || t.a === c.id); if (!tie) return ""; const lbl = r => (r.label || "").toLowerCase(), games = rs.filter(r => RD.n === "Final" ? / final$/.test(lbl(r)) : lbl(r).includes(RD.n.toLowerCase() + ","));
      const agg = tie.g1 ? (() => { const me = tie.h === c.id; const f = (me ? tie.g1[0] : tie.g1[1]) + (tie.g2 ? (me ? tie.g2[0] : tie.g2[1]) : 0), a = (me ? tie.g1[1] : tie.g1[0]) + (tie.g2 ? (me ? tie.g2[1] : tie.g2[0]) : 0); /* g2 is kept from the first leg's home side's view */ return `${f}–${a}`; })() : "";
      const wks = CONT_KO.find(x => x.n === RD.n).w, me1 = tie.h === c.id;
      const st = tie.w == null ? (RD.n === "Final" ? `<span class="muted">week ${wks[0] + 1}</span>` : !tie.g1 ? `<span class="muted">first leg in week ${wks[0] + 1} (${me1 ? "home" : "away"}), second leg in week ${wks[1] + 1}</span>` : `<span class="muted">first leg ${me1 ? tie.g1[0] : tie.g1[1]}–${me1 ? tie.g1[1] : tie.g1[0]} · second leg in week ${wks[1] + 1} (${me1 ? "away" : "home"})</span>`) : tie.w === c.id ? `<span class="good">through${RD.n === "Final" ? ": winners" : ""}</span>` : `<span class="bad">out</span>`;
      const opp = CL(tie.h === c.id ? tie.a : tie.h), vs = `<div class="small" style="padding:2px 0">v ${crest(opp, 14)} ${clubLink(opp)}${opp.abroad ? ` <span class="muted">${esc(COUNTRY[opp.country].name)}</span>` : ""}${opp.lvl ? ` <span class="muted">· team rated about ${Math.round(to20(opp.lvl))}</span>` : ""}</div>`;
      return `<div style="margin-top:6px"><div class="row between small"><b>${RD.n}</b><span>${agg && RD.n !== "Final" && tie.w != null ? `${agg} on aggregate${tie.et ? " after extra time" : ""}${tie.pens ? `, ${tie.w === c.id ? "won" : "lost"} ${penStr(tie, c.id) ? penStr(tie, c.id) + " " : ""}on penalties` : ""} · ` : ""}${st}</span></div>${tie.w == null ? vs : ""}${games.map(resRow).join("")}</div>`; }).join("");
    const lastKO = K.ko.map(RD => [RD, RD.ties.find(t => t.h === c.id || t.a === c.id)]).filter(x => x[1]).pop();
    const status = K.win === c.id ? `🏆 Winners` : K.md < 6 ? `Group stage · matchday ${K.md + 1} of 6` : t.findIndex(r => r.id === c.id) >= 2 ? `<span class="bad">Out in the group stage</span>`
      : !lastKO ? `<span class="good">Through to the knockouts</span>` : lastKO[1].w == null ? `In the ${lastKO[0].n.toLowerCase()}` : lastKO[1].w === c.id ? `<span class="good">Through to the next round</span>` : `<span class="bad">Out in the ${lastKO[0].n.toLowerCase()}</span>`;
    out.push(`<section class="card"><div class="card-h"><h2>${esc(D.name)}</h2><span class="small muted">${recLine(recOf(rs))}</span></div>${status ? `<p class="small" style="margin-bottom:6px">${status}</p>` : ""}${grp}
      <div style="margin-top:8px">${rs.filter(r => /group/i.test(r.label || "") || !K.ko.length).map(resRow).join("") || ""}</div>${ko}</section>`);
  }
  // Domestic cups you've entered this season
  for (const [k, K] of Object.entries(G.cups || {})) {
    const D = CUP_DEF[k], rs = R.filter(r => r.comp === k), alive = (K.alive || []).includes(c.id) && K.win == null; if (!rs.length && !alive && K.win !== c.id) continue;
    const t = (K.ties || []).find(t => t.h === c.id || t.a === c.id), last = rs[rs.length - 1];
    const status = K.win === c.id ? `🏆 Winners` : alive ? (t ? `Still in · ${esc(K.name || "")}: ${t.h === c.id ? "home to" : "away to"} ${clubLink(CL(t.h === c.id ? t.a : t.h))}, week ${D.weeks[K.round] + 1}` : `Still in · a bye in the ${esc((K.name || "").toLowerCase())}`) : last ? `<span class="bad">Out in the ${esc((last.label || "").toLowerCase())}</span> to ${clubLink(CL(last.opp))}` : "";
    out.push(`<section class="card"><div class="card-h"><h2>${esc(D.name)}</h2><span class="small muted">${recLine(recOf(rs))}</span></div><p class="small" style="margin-bottom:6px">${status}</p>${rs.map(resRow).join("")}</section>`);
  }
  return out.join("");
}
function performersCard(c) {
  const ps = c.squad.map(P).filter(p => !p.acad || myS(p).app), any = ps.some(p => myS(p).app);  // for your club only
  // (1.2.238) Goals and assists count everyone who played for you this season, those since sold or released too.
  const gone = goneFrom(c), S = p => clubS(p, c.id);
  const top = (f, k, unit) => { const l = [...ps, ...gone].filter(p => f(p) > 0).sort((a, b) => f(b) - f(a) || b.ovr - a.ovr).slice(0, 3);
    return l.length ? l.map(p => `<div class="row between small" style="padding:2px 0"><span><span class="pos">${p.pos}</span> <button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>${p.club !== c.id ? ' <span class="muted">(left)</span>' : ""}</span><b class="num">${f(p)}${unit ? " " + unit : ""}</b></div>`).join("") : `<p class="small muted">None yet.</p>`; };
  const best = ps.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 3);
  return `<section class="card"><div class="card-h"><h2>Top performers</h2><span class="small muted">this season</span></div>
    <div class="perf">
      <div><h3>Goals</h3>${any ? top(p => S(p).g, "g") : `<p class="small muted">No games yet.</p>`}</div>
      <div><h3>Assists</h3>${any ? top(p => S(p).a, "a") : `<p class="small muted">No games yet.</p>`}</div>
      <div><h3>Best rated</h3>${(() => { const mx = Math.max(0, ...ps.map(p => (avgRt(p) != null ? p.s.x[12] : 0))), need = Math.max(3, Math.ceil(mx * .4)), l = ps.filter(p => avgRt(p) != null && p.s.x[12] >= need).sort((a, b) => avgRt(b) - avgRt(a)).slice(0, 3);
        return l.length ? l.map(p => `<div class="row between small" style="padding:2px 0"><span><span class="pos">${p.pos}</span> <button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button></span><b class="num">${rtCell(p)}</b></div>`).join("") : `<p class="small muted">${any ? "Too few games yet." : "No games yet."}</p>`; })()}</div>
      <div><h3>Best players</h3>${best.map(p => `<div class="row between small" style="padding:2px 0"><span><span class="pos">${p.pos}</span> <button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button></span>${rating(p.ovr)}</div>`).join("")}</div>
    </div></section>`;
}
function needsCard(c) {
  const needs = squadNeeds(c), xi = pickXI(c), L = lineStrength(xi), div = G.leagues[c.lg].clubs.filter(id => id !== c.id).map(id => lineStrength(pickXI(CL(id))));
  const lines = [["Attack", "a"], ["Midfield", "m"], ["Defence", "d"]].map(([l, k]) => [l, r20(L[k]) - r20(avg(div.map(x => x[k])))]).sort((a, b) => a[1] - b[1]);
  const weak = lines[0], s = staffOf("recruit");
  return `<section class="card"><div class="card-h"><h2>Areas of need</h2><button class="lnk small" data-act="page" data-p="tactics">Tactics</button></div>
    ${needs.length ? needs.slice(0, 5).map(n => `<div class="row between" style="padding:4px 0;border-top:1px solid var(--line)"><span><span class="pos">${n.pos}</span> ${n.kind === "depth" ? `<b>${n.short} more needed</b>` : `<b>needs an upgrade</b>`} <span class="small muted">best now ${n.weakest ? rb(r20(n.weakest)) : "—"}, typical ${rb(r20(TIER_LVL[c.tier]))}</span></span><button class="btn sm" data-act="mfind" data-k="${n.pos}">Find</button></div>`).join("")
      : `<p class="small">Every position is covered at your division's standard.</p>`}
    <p class="small" style="margin-top:8px">Weakest area: <b>${weak[0].toLowerCase()}</b> ${weak[1] < 0 ? `<span class="bad">${weak[1]} on the division average</span>` : weak[1] > 0 ? `<span class="good">still +${weak[1]} on the division average</span>` : "level with the division average"}.</p>
    <p class="small muted" style="margin-top:4px">${s ? `${esc(s.name)} is working through these in the transfer windows.` : "You have no head of recruitment to fill them."}</p></section>`;
}

/* (1.2.269) Academy only: how quickly you reach the top with home-grown players alone. Season 1 is your first season in charge. */
function acadChallenge() {
  const c = my(), from = ownFrom(c), H = (G.history || []).filter(h => !h.club || h.club === c.name);
  const tr = name => { const t = c.trophies.filter(t => t[0] >= from && t[1] === name).sort((a, b) => a[0] - b[0]); return t[0] ? t[0][0] : null; };
  const reach = H.filter(h => h.tier === 1).map(h => h.y).sort((a, b) => a - b)[0] ?? (c.tier === 1 ? G.year : null);
  const pd = tr(TIER_NAME[1]), cc = tr("Champions Cup");
  return { from, now: G.year - from + 1, reach, pd, cc, both: pd != null && cc != null ? Math.max(pd, cc) : null };
}
function acadChallengeCard() {
  if (!G.acadOnly || G.club == null) return "";
  const A = acadChallenge(), n = y => y - A.from + 1;
  const row = (l, y) => `<dt>${l}</dt><dd>${y != null ? `<b>${n(y)} season${n(y) === 1 ? "" : "s"}</b> <span class="muted small">(${seasonLabel(y)})</span>` : `<span class="muted">not yet</span>`}</dd>`;
  return `<section class="card"><div class="card-h"><h3>Academy challenge</h3><span class="small muted">season ${A.now} since ${seasonLabel(A.from)}</span></div>
    <p class="small muted" style="margin-bottom:6px">How long it took with only players from your own academy.</p>
    <dl class="ledger">${row("Reached the Premier Division", A.reach)}${row("Won the Premier Division", A.pd)}${row("Won the Champions Cup", A.cc)}${row("Won both", A.both)}</dl></section>`;
}
/* ---------- the owner's profile ---------- */
function ownerRecord() {
  const H = G.history.slice().reverse(), c = my(), clubs = [...(G.career || []).map(x => x.club), ...(c ? [c.name] : [])];  // (1.2.632) between clubs: no current club
  const trophies = c ? [...c.trophies.filter(t => t[0] >= (ownFrom(c))).map(t => [t[0], t[1], c.name])] : [];
  for (const h of H) for (const cup of h.cups || []) if (/winners/.test(cup) && !trophies.some(t => t[0] === h.y && cup.startsWith(t[1]))) trophies.push([h.y, cup.replace(": winners", ""), h.club || (c || {}).name]);
  for (const h of H) if (h.pos === 1 && !trophies.some(t => t[0] === h.y && t[1] === LEAGUES[h.lg].name)) trophies.push([h.y, LEAGUES[h.lg].name, h.club || (c || {}).name]);
  /* Milestones: the first time each thing happened, (1.2.571) counted for each club you've owned, grouped by club (latest first) */
  const msBy = [], mine = c ? c.name : null;
  for (const x of [...(G.career || []), ...(c ? [{ club: mine, from: ownFrom(c), cur: true }] : [])]) {
    const ms = [], Hc = H.filter(h => (h.club || mine) === x.club), first = (test, text) => { const h = Hc.find(test); if (h) ms.push([h.y, text(h)]); };
    ms.push([x.from, `${x.cur ? (c.ownedFrom != null ? "Bought" : (c.founded || 0) < ownFrom(c) ? "Took over" : "Founded") : x.how || "Took charge of"} ${x.club}`]);
    first(h => h.up, h => `First promotion, into the ${LEAGUES[ABOVE[h.lg] || h.lg].name}`);
    first(h => h.pos === 1, h => `First title: the ${LEAGUES[h.lg].name}`);
    first(h => (h.cups || []).some(x => /winners/.test(x)), h => `First cup: ${(h.cups.find(x => /winners/.test(x)) || "").replace(": winners", "")}`);
    first(h => (h.cups || []).some(x => /Champions Cup|Continental Shield/.test(x)), h => "First season in Europe");
    for (const t of [5, 3, 1]) if (!Hc.length || Hc[0].tier > t) first(h => h.tier <= t, h => t === 1 ? "Reached the Premier Division" : `Reached the ${TIER_NAME[t]}`);
    if (x.cur) { const legends = (c.legends || []).slice().sort((a, b) => a.to - b.to); if (legends[0]) ms.push([legends[0].to, `First club legend retired: ${legends[0].name}`]); }
    else ms.push([x.to, x.lost ? `Lost ${x.club} in administration` : `Sold ${x.club} for ${money(x.sold)}`]);
    ms.sort((a, b) => a[0] - b[0]); msBy.push({ club: x.club, ms, last: x.cur ? 1e9 : x.to }); }
  msBy.sort((a, b) => b.last - a.last); const ms = msBy.flatMap(g => g.ms);
  return { H, clubs, trophies: trophies.sort((a, b) => a[0] - b[0]), ms, msBy,
    ups: H.filter(h => h.up).length, downs: H.filter(h => h.down).length, best: H.length ? H.slice().sort((a, b) => a.tier - b.tier || a.pos - b.pos)[0] : null };
}
function pgOwner() {
  if (G.club == null) return pgOwnerIdle();  // (1.2.632)
  const c = my(), O = G.owner, R = ownerRecord(), v = valuation(c), stake = Math.round(v * ownPct() / 100), lent = O.lent || 0, worth = O.wealth + stake + lent;
  const since = (G.career && G.career[0] ? G.career[0].from : ownFrom(c)), years = G.year - since + 1;
  const staffT = Object.values(c.staff).filter(Boolean).map(s => s.trust), med = G.meddle || 0;
  const style = med >= 3 ? ["Very hands-on: you overrule your staff a lot", "bad"] : med >= 1 ? ["Hands-on: you step in now and then", "warn"] : ["Hands-off: you let your staff work", "good"];
  const inv = (G.board || {}).inv || [], invMood = inv.length ? avg(inv.map(i => i.mood)) : null;
  const V = vision(), topPri = Object.entries(V.pri).sort((a, b) => b[1] - a[1]).filter(x => x[1] > 0).slice(0, 3).map(([k, n]) => `${PRIORITIES[k].l} ${"●".repeat(n)}`).join(" · ");
  return `<div class="grid2"><div class="stack">
    <section class="card summary"><div class="card-h"><h2>${esc(O.name)}</h2><span class="small muted">${WEALTH[O.kind] ? WEALTH[O.kind].l : "Owner"} · ${ord(years)} season as an owner</span></div>
      <label class="small">Your name <input type="text" data-act="oname" value="${esc(O.name)}" maxlength="30"></label>
      <dl class="ledger" style="margin-top:12px"><dt>Your fortune</dt><dd>${money(O.wealth)}</dd><dt>Your ${ownPct()}% of ${esc(c.name)}</dt><dd>${money(stake)}</dd>${lent ? `<dt>Lent to the club</dt><dd>${money(lent)}</dd>` : ""}
        <dt class="tot">Net worth</dt><dd class="tot">${money(worth)}</dd><dt>Put in so far</dt><dd>${money(O.invested)}</dd>
        <dt>Started with</dt><dd>${WEALTH[O.kind] ? money(WEALTH[O.kind].amt) : "—"}</dd></dl></section>
    <section class="card"><div class="card-h"><h3>How you're seen</h3></div><dl class="ledger">
      <dt>Supporters</dt><dd>${word(moodWord(c.mood))}</dd>
      <dt>Supporters' trust</dt><dd>${G.sTrust ? `${Math.round(G.sTrust.rel)}/100` : "—"}</dd>
      <dt>Your staff</dt><dd>${staffT.length ? word(trustWord(avg(staffT))) : "No staff yet"}</dd>
      ${invMood != null ? `<dt>Investors</dt><dd>${invMood >= 60 ? '<span class="good">Happy</span>' : invMood >= 35 ? "Watchful" : '<span class="bad">Unhappy</span>'}</dd>` : ""}
      <dt>Media profile</dt><dd>${Math.round(c.media || 10)}/100</dd>
      <dt>How hands-on you are</dt><dd>${rb(s20(myHandsOn()))}</dd></dl>
      <p class="small ${style[1]}" style="margin-top:8px">${style[0]}.</p></section>
    <section class="card"><div class="card-h"><h3>Your vision</h3><button class="lnk small" data-act="page" data-p="board">Change</button></div>
      <p class="small"><b>Football:</b> ${V.style === "any" ? "whatever wins" : STYLES[V.style].l} · <b>Recruitment:</b> ${V.recruit === "any" ? "left to the experts" : ROLES_STAFF.recruit.phil[V.recruit].l}</p>
      <p class="small" style="margin-top:4px"><b>Priorities:</b> ${topPri || "none set"}</p></section>
  </div><div class="stack">
    ${acadChallengeCard()}${prestigeCard()}
    <section class="card"><div class="card-h"><h2>Record</h2></div><dl class="ledger">
      <dt>Seasons</dt><dd>${R.H.length}</dd><dt>Promotions</dt><dd>${R.ups}</dd><dt>Relegations</dt><dd>${R.downs}</dd><dt>Trophies</dt><dd>${R.trophies.length}</dd>
      <dt>Best finish</dt><dd style="font-family:inherit">${R.best ? `${ord(R.best.pos)}, ${LEAGUES[R.best.lg].name} (${seasonLabel(R.best.y)})` : "—"}</dd>
      <dt>Clubs owned</dt><dd style="font-family:inherit">${R.clubs.map(esc).join(", ")}</dd></dl>
      ${R.trophies.length ? `<h3 style="margin:12px 0 6px">Honours</h3>${honoursByClub(R.trophies)}` : ""}</section>
    <section class="card"><div class="card-h"><h3>Milestones</h3></div>${R.msBy.map(g => `${R.msBy.length > 1 ? `<p class="small" style="margin:10px 0 4px"><b>${esc(g.club)}</b></p>` : ""}${g.ms.map(([y, t]) => `<div class="row small" style="padding:3px 0;gap:10px;flex-wrap:nowrap"><span class="num muted" style="min-width:4ch">${y}</span><span>${esc(t)}</span></div>`).join("")}`).join("")}
      ${R.H.length < 2 ? `<p class="small muted" style="margin-top:6px">Promotions, titles, cups, European football and club legends will appear here as they happen.</p>` : ""}</section>
  </div></div>`;
}

/* (1.2.632) Between clubs: your profile and record, with no club of your own. */
function pgOwnerIdle() {
  const O = G.owner, R = ownerRecord(), since = G.career && G.career[0] ? G.career[0].from : G.year, years = G.year - since + 1;
  return `<div class="grid2"><div class="stack">
    <section class="card summary"><div class="card-h"><h2>${esc(O.name)}</h2><span class="small muted">${WEALTH[O.kind] ? WEALTH[O.kind].l : "Owner"} · between clubs</span></div>
      <label class="small">Your name <input type="text" data-act="oname" value="${esc(O.name)}" maxlength="30"></label>
      <dl class="ledger" style="margin-top:12px"><dt class="tot">Your fortune</dt><dd class="tot">${money(O.wealth)}</dd><dt>Put in so far</dt><dd>${money(O.invested || 0)}</dd>
        <dt>Started with</dt><dd>${WEALTH[O.kind] ? money(WEALTH[O.kind].amt) : "—"}</dd><dt>Years as an owner</dt><dd>${years}</dd></dl></section>
    <section class="card"><div class="card-h"><h3>Clubs you've owned</h3></div>${(G.career || []).slice().reverse().map(x => { const k = x.id != null ? CL(x.id) : null;
      return `<div class="row between small" style="padding:4px 0;border-bottom:1px solid var(--line)"><span>${k ? clubLink(k) : esc(x.club)} <span class="muted">${x.from}–${x.to}</span></span><span>${x.lost ? "lost in administration" : `sold for ${money(x.sold)}`}</span></div>`; }).join("") || `<p class="muted">None yet.</p>`}</section>
  </div><div class="stack">
    <section class="card"><div class="card-h"><h2>Record</h2></div><dl class="ledger">
      <dt>Seasons</dt><dd>${R.H.length}</dd><dt>Promotions</dt><dd>${R.ups}</dd><dt>Relegations</dt><dd>${R.downs}</dd><dt>Trophies</dt><dd>${R.trophies.length}</dd>
      <dt>Best finish</dt><dd style="font-family:inherit">${R.best ? `${ord(R.best.pos)}, ${LEAGUES[R.best.lg].name} (${seasonLabel(R.best.y)})` : "—"}</dd></dl>
      ${R.trophies.length ? `<h3 style="margin:12px 0 6px">Honours</h3>${honoursByClub(R.trophies)}` : ""}</section>
    <section class="card"><div class="card-h"><h3>Milestones</h3></div>${R.msBy.map(g => `${R.msBy.length > 1 ? `<p class="small" style="margin:10px 0 4px"><b>${esc(g.club)}</b></p>` : ""}${g.ms.map(([y, t]) => `<div class="row small" style="padding:3px 0;gap:10px"><span class="muted num">${y}</span><span>${esc(t)}</span></div>`).join("")}`).join("")}</section>
  </div></div>`;
}

/* ---------- transfer activity: your club's moves ---------- */
const MOVE_KIND = { in: ["Signed", "good"], out: ["Sold", "warn"], release: ["Released", "bad"], expired: ["Contract ended", "muted"], loanin: ["Loan in", "good"], loanout: ["Loan out", "warn"], loanback: ["Back from loan", "muted"], loanend: ["Loan ended", "muted"], youth: ["Academy signing", "good"] };
const MOVE_BY = { you: "You", recruit: "Head of recruitment", suggestion: "Your suggestion", "first refusal": "First refusal (feeder)", partner: "Partner club offer", emergency: "Emergency signing", administrators: "Administrators" };
const moveWhen = m => m.ph === "summer" ? `Pre-season wk ${m.w + 1}` : m.ph === "playoffs" ? "End of season" : `${JAN.includes(m.w) ? "January" : "Week"} ${JAN.includes(m.w) ? "" : m.w + 1}`.trim();
function pgMoves() {
  const L = G.tlog || [], SL = G.slog || [], ys = [...new Set([...L, ...SL].map(m => m.y))].sort((a, b) => b - a), y = SUB.my ?? (ys[0] ?? G.year), t = SUB.mt || "all";
  const inY = L.filter(m => y === "all" || m.y === +y);
  const groups = { all: () => true, in: m => m.kind === "in" || m.kind === "youth", out: m => m.kind === "out", loans: m => m.kind.startsWith("loan"), left: m => m.kind === "release" || m.kind === "expired" };
  const rows = t === "staff" ? [] : inY.filter(groups[t]), sRows = SL.filter(m => y === "all" || m.y === +y);
  const spent = sum(inY.filter(m => m.kind === "in" || m.kind === "youth"), m => m.fee || 0), got = sum(inY.filter(m => m.kind === "out"), m => m.fee || 0), payoffs = sum(inY.filter(m => m.kind === "release"), m => m.fee || 0);
  const nIn = inY.filter(m => m.kind === "in" || m.kind === "youth" || m.kind === "loanin").length, nOut = inY.filter(m => ["out", "release", "expired", "loanout"].includes(m.kind)).length;
  const ag = incoming();
  const agreed = ag.length ? `<section class="card"><div class="card-h"><h2>Agreed: joining when the window opens</h2><span class="small muted">${ag.length}</span></div>
    ${sortTable("agreed", [
      { k: "name", l: "Player", left: true, v: p => p.name, f: p => `<button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button><br><span class="small muted">${p.pos} · ${p.age} · rated ${rb(r20(p.ovr))}</span>` },
      { k: "club", l: "From", left: true, v: p => fromName(p), f: p => `<span class="small">${fromLink(p)}</span>` },
      { k: "when", l: "Joins", left: true, v: p => toMeWhen(p) === "jan" ? 0 : 1, f: p => `<span class="small">${toMeWhen(p) === "jan" ? "January window<br><span class='muted'>this season's accounts</span>" : "Summer window<br><span class='muted'>next season's accounts</span>"}</span>` },
      { k: "fee", l: "Fee", r: true, v: p => p.toMe.fee, f: p => p.toMe.fee ? money(p.toMe.fee) : "Free" },
      { k: "wage", l: "Wage", r: true, v: p => p.toMe.wage, f: p => pw(p.toMe.wage) },
      { k: "by", l: "Deal by", left: true, v: p => p.toMe.rec ? 1 : 0, f: p => `<span class="small muted">${p.toMe.rec ? "Head of recruitment (your suggestion)" : "You (club cash, outside the budgets)"}</span>` },
    ], ag, { sort: { k: "when", d: 1 }, freeze: ["name"], quiet: true })}
    <p class="small muted" style="margin-top:6px">Nothing is paid until he joins: the fee comes out then and his wages start. Deals your head of recruitment agrees for January are held back from this season's transfer budget; summer ones come out of next season's.</p></section>` : "";
  return `<div class="stack">${agreed}<section class="card"><div class="card-h"><h2>Transfer activity</h2>
      <select data-act="msel">${["all", ...ys].map(v => `<option value="${v}" ${String(v) === String(y) ? "selected" : ""}>${v === "all" ? "All seasons" : seasonLabel(+v)}</option>`).join("")}</select></div>
    <dl class="ledger"><dt>In / out</dt><dd>${nIn} / ${nOut}</dd><dt>Spent on fees</dt><dd>${money(spent)}</dd><dt>Received</dt><dd>${money(got)}</dd>${payoffs ? `<dt>Paid to release players</dt><dd>${money(payoffs)}</dd>` : ""}
      <dt class="tot">Net</dt><dd class="tot ${got - spent - payoffs < 0 ? "bad" : "good"}">${money(got - spent - payoffs)}</dd></dl>
    <div class="chips" style="margin:12px 0">${[["all", "All"], ["in", "Signings"], ["out", "Sales"], ["loans", "Loans"], ["left", "Released & expired"], ["staff", `Staff${sRows.length ? ` (${sRows.length})` : ""}`]].map(([k, l]) => `<button data-act="sub" data-k="mt" data-v="${k}" aria-pressed="${t === k}">${l}</button>`).join("")}</div>
    ${t === "staff" ? (sRows.length ? sortTable("smoves", [
      { k: "when", l: "When", left: true, v: m => m.y * 1000 + (m.ph === "summer" ? 0 : m.ph === "playoffs" ? 900 : 100 + m.w), f: m => `<span class="small">${y === "all" ? seasonLabel(m.y) + "<br>" : ""}${moveWhen(m)}</span>` },
      { k: "name", l: "Name", left: true, v: m => m.name, f: m => `${esc(m.name)}<br><span class="small muted">${ROLES_STAFF[m.role] ? ROLES_STAFF[m.role].l : ""} · ${m.age} · rated ${m.r}</span>` },
      { k: "kind", l: "Move", left: true, v: m => (STAFF_MOVE[m.how] || [""])[0], f: m => `<span class="small ${(STAFF_MOVE[m.how] || ["", ""])[1]}">${(STAFF_MOVE[m.how] || [m.how])[0]}</span>${m.how !== "hired" && m.seasons != null ? `<br><span class="small muted">${m.seasons} season${m.seasons === 1 ? "" : "s"}${m.tr && m.tr.length ? `, ${m.tr.length} troph${m.tr.length === 1 ? "y" : "ies"}` : ""}</span>` : ""}` },
      { k: "club", l: "From / to", left: true, v: m => m.to || "", f: m => `<span class="small">${esc(m.to || "—")}</span>` },
      { k: "fee", l: "Fee", r: true, v: m => m.fee || 0, f: m => m.fee ? money(m.fee) : "—" },
      { k: "wage", l: "Wage", r: true, v: m => m.wage || 0, f: m => m.wage ? `${money(m.wage)}/yr` : "—" },
    ], sRows, { sort: { k: "when", d: -1 }, freeze: ["name"], quiet: true }) : `<p class="muted">Appointments and departures of your staff will be listed here from now on.</p>`) : rows.length ? sortTable("moves", [
      { k: "when", l: "When", left: true, v: m => m.y * 1000 + (m.ph === "summer" ? 0 : m.ph === "playoffs" ? 900 : 100 + m.w), f: m => `<span class="small">${y === "all" ? seasonLabel(m.y) + "<br>" : ""}${moveWhen(m)}</span>` },
      { k: "name", l: "Player", left: true, v: m => m.name, f: m => `${G.players[m.id] ? `<button class="lnk" data-act="player" data-id="${m.id}">${esc(m.name)}</button>` : esc(m.name)}<br><span class="small muted">${m.pos} · ${m.age} · rated ${m.r}</span>` },
      { k: "kind", l: "Move", left: true, v: m => MOVE_KIND[m.kind][0], f: m => `<span class="small ${MOVE_KIND[m.kind][1]}">${MOVE_KIND[m.kind][0]}</span>${m.share != null ? `<br><span class="small muted">you pay ${Math.round((m.kind === "loanout" ? 1 - m.share : m.share) * 100)}% of his wages</span>` : ""}` },
      { k: "club", l: "From / to", left: true, v: m => m.club || "", f: m => `<span class="small">${esc(m.club || "—")}</span>` },
      { k: "fee", l: "Fee", r: true, v: m => m.fee || 0, f: m => m.fee ? `<span class="${m.kind === "out" ? "good" : ""}">${m.kind === "release" ? "−" : ""}${money(m.fee)}</span>` : m.kind === "in" ? "Free" : "—" },
      { k: "wage", l: "Wage", r: true, v: m => m.wage || 0, f: m => m.wage ? pw(m.wage) : "—" },
      { k: "by", l: "Deal by", left: true, v: m => m.by || "", f: m => `<span class="small muted">${esc(MOVE_BY[m.by] || "")}</span>` },
    ], rows, { sort: { k: "when", d: -1 }, freeze: ["name"], quiet: true }) : `<p class="muted">${L.length ? "No moves of this kind." : "Your club's signings, sales, loans and releases will be listed here from now on."}</p>`}</section></div>`;
}

/* ---------- club prestige ----------
   Prestige is the club's reputation (0-100): it decides who will join you (players and staff), what sponsors pay, how
   fast the support grows and how many come through the gate. It moves at the end of each season, 30% of the way to
   your division's standing plus or minus your finish (about four points either way), with a bump for European nights. */
const PRESTIGE_WORDS = [[88, "Elite"], [75, "A big club"], [60, "Established"], [45, "Respected"], [30, "Regional name"], [15, "Local club"], [0, "Unknown"]];
const prestigeWord = r => PRESTIGE_WORDS.find(([t]) => r >= t)[1];
function prestigeProjection(c) {
  const L = G.leagues[c.lg], n = L.clubs.length, pos = G.phase === "season" || G.phase === "playoffs" ? table2(c.lg, c.id, n) : 0;
  return { pos, target: TIER_REP[c.tier] + pos, next: clamp(Math.round(c.rep + (TIER_REP[c.tier] + pos - c.rep) * .3), 1, 99) };
}
function prestigeCard() {
  const c = my(), pr = prestigeProjection(c), eng = G.clubs.filter(x => !x.gone && !x.abroad), rankE = eng.filter(x => x.rep > c.rep).length + 1;
  const div = G.leagues[c.lg].clubs.map(CL), rankD = div.filter(x => x.rep > c.rep).length + 1;
  const log = [...(G.repLog || []).filter(r => r[0] < G.year), [G.year, c.rep]], pts = [...log.map(r => r[1]), pr.next];
  const w = 240, h = 60, lo = Math.max(0, Math.min(...pts) - 5), hi = Math.min(100, Math.max(...pts) + 5), X = i => 8 + i * (w - 16) / Math.max(1, pts.length - 1), Y = v => h - 8 - (v - lo) / Math.max(1, hi - lo) * (h - 16);
  const line = pts.length > 1 ? `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="Prestige by season"><polyline fill="none" stroke="var(--accent)" stroke-width="2" points="${pts.slice(0, -1).map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ")}"/><line x1="${X(pts.length - 2).toFixed(1)}" y1="${Y(pts[pts.length - 2]).toFixed(1)}" x2="${X(pts.length - 1).toFixed(1)}" y2="${Y(pr.next).toFixed(1)}" stroke="var(--accent)" stroke-width="2" stroke-dasharray="4 3"/>${pts.map((v, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${i === pts.length - 1 ? 3 : 2.5}" fill="${i === pts.length - 1 ? "none" : "var(--accent)"}" stroke="var(--accent)"/>`).join("")}</svg>` : "";
  const d = pr.next - c.rep, nextTier = PRESTIGE_WORDS.slice().reverse().find(([t]) => t > c.rep);
  return `<section class="card"><div class="card-h"><h3>Club prestige</h3><span class="small muted">${esc(prestigeWord(c.rep))}</span></div>
    <div class="row between"><b style="font-size:28px" class="num">${Math.round(c.rep)}</b><span class="small ${d > 0 ? "good" : d < 0 ? "bad" : "muted"}">${G.phase === "summer" ? "Moves at the end of the season" : `End of season, if the table stays as it is: <b>${pr.next}</b> (${d > 0 ? "+" : ""}${d})`}</span></div>
    ${line}
    <dl class="ledger" style="margin-top:6px"><dt>In your division</dt><dd>${ord(rankD)} of ${div.length}</dd><dt>In England</dt><dd>${ord(rankE)} of ${eng.length}</dd>
      <dt>Your division's standing</dt><dd>${TIER_REP[c.tier]}</dd>${G.phase !== "summer" ? `<dt>Your league position is worth</dt><dd class="${pr.pos > 0 ? "good" : pr.pos < 0 ? "bad" : ""}">${pr.pos > 0 ? "+" : ""}${pr.pos}</dd>` : ""}
      ${nextTier ? `<dt>Next: ${esc(nextTier[1])}</dt><dd>${nextTier[0]}</dd>` : ""}</dl>
    <details style="margin-top:6px"><summary class="small">What moves it</summary><p class="small muted" style="margin-top:4px">Prestige drifts each summer toward your division's standing, plus up to four for finishing near the top (or minus for near the bottom). Promotion lifts the standing it drifts toward; European football adds a point, a European trophy four. It decides who'll join you, what sponsors pay, how fast your support grows and how many come through the gate.</p></details></section>`;
}

/* Your supporters: the mix of kinds, what each does, and what shifts it. */
function supportersCard(c) {
  const m = fanMix(c), top = Object.keys(m).sort((a, b) => m[b] - m[a])[0], col = FAN_COL;
  return `<section class="card"><div class="card-h"><h3>Your supporters</h3><span class="small muted">${c.fans.toLocaleString("en-GB")} · ${word(moodWord(c.mood))}</span></div>
    <div class="fanbar">${Object.keys(FAN_KINDS).map(k => `<i style="width:${m[k]}%;background:${col[k]}" title="${FAN_KINDS[k][0]} ${m[k]}%"></i>`).join("")}</div>
    ${Object.entries(FAN_KINDS).map(([k, [l, d]]) => `<div class="row between small" style="padding:3px 0;gap:8px;flex-wrap:nowrap"><span><span class="dot" style="background:${col[k]}"></span> <b>${l}</b> <span class="muted">${d}</span></span><b class="num">${m[k]}%</b></div>`).join("")}
    <details style="margin-top:6px"><summary class="small">Mostly ${FAN_KINDS[top][0].toLowerCase()}. What shifts it</summary><p class="small muted" style="margin-top:4px">The mix shifts each summer: promotions bring fair-weather fans (relegation sends them away and leaves the loyal), steady seasons and a happy crowd build loyalty, terraces build a hardcore, and cheap tickets and a family stand bring in the community.</p></details></section>`;
}

/* One member of staff's targets on his Staff tab: chosen in week 1 of pre-season, then progress through the season. */
function staffTargetsCard(role) {
  const c = my(), S = G.sobj && G.sobj.y === G.year ? G.sobj : null, open = staffTargetsOpen(), mine = S && S[role] && Object.values(S[role]).some(t => t && t.lv);
  const edit = open && (!mine || STO_EDIT === role), who = staffOf(role);
  if (!who) return `<section class="card"><div class="card-h"><h2>Targets</h2></div><p class="muted small">Appoint a ${ROLES_STAFF[role].l.toLowerCase()} to set targets.</p></section>`;
  if (!edit) {
    const list = staffTargets(c).filter(t => t.role === role);
    return `<section class="card"><div class="card-h"><h2>Targets this season</h2>${mine && open ? `<button class="btn sm" data-act="sobjedit" data-role="${role}">Change</button>` : ""}</div>
      ${list.length ? `<div class="tbl-wrap"><table class="proj"><tbody>${list.map(t => `<tr><td style="text-align:left"><span class="small muted">${LVL_NAME[t.lv].toLowerCase()}</span><br>${t.label} ${fmtT(t.k, t.v[t.lv - 1])}</td><td class="num ${t.met ? "good" : ""}">${fmtT(t.k, t.now)}${t.met ? " ✓" : ""}${t.got ? `<br><span class="small muted">${LVL_NAME[t.got].toLowerCase()} level reached</span>` : ""}</td></tr>`).join("")}</tbody></table></div>
      <p class="small muted" style="margin-top:6px">Where each stands now. At the end of the season a met target is rewarded by its level (the hardest most); a missed one costs more the further short it falls. ${esc(who.name)}'s ratings, potential and trust move with it.</p>`
      : `<p class="muted small">${open ? "No targets set yet." : "No targets this season. They're set in week 1 of pre-season."}</p>${open ? `<button class="btn sm" data-act="sobjedit" data-role="${role}">Set targets</button>` : ""}`}</section>`;
  }
  const L = staffTargetLevels(c)[role], cur = k => S && S[role] && S[role][k] ? S[role][k].lv : 0;
  const sel = k => { const [l, v] = L[k]; return `<label class="small"><b>${l}</b><select id="so-${role}-${k}">${LVL_NAME.map((n, i) => `<option value="${i}" ${cur(k) === i ? "selected" : ""}>${i ? `${n}: ${fmtT(k, v[i - 1])}` : n}</option>`).join("")}</select></label>`; };
  return `<section class="card"><div class="card-h"><h2>Set targets for ${esc(who.name)}</h2><span class="small muted">${G.week === 0 ? "week 1 of pre-season" : "this summer only: any week"}</span></div>
    <p class="small muted" style="margin-bottom:10px">Pick a level for each, or no target. Meeting a harder target is rewarded more, the hardest most of all; falling short costs more the further short you finish. Ratings and potential are shown ratings out of 20, scaled to your division; growth is rating points gained this season.</p>
    <div class="price-grid">${role === "recruit" ? `<label class="small"><b>Position</b><select id="so-recruit-posK">${POS.map(p => `<option value="${p}" ${S && S.recruit && S.recruit.posK === p ? "selected" : ""}>${POS_NAME[p]}</option>`).join("")}</select></label>` : ""}${Object.keys(L).map(sel).join("")}</div>
    <div class="row" style="margin-top:10px"><button class="btn primary" data-act="setsobj" data-role="${role}">Set targets</button></div></section>`;
}
let STO_EDIT = null;  // the role whose targets are being changed

/* ---------- match report (1.2.330) ----------
   Tap a score in your results: the game in full. The verdict (how the result compares with the chances each side made),
   the goals, cards, substitutions and injuries minute by minute, the player of the match, how each side set up (style,
   formation, the matchup), the chances (expected goals), the crowd and the weather, and both line-ups with each player's
   rating in the position he played. Games before this version have only the scorers and the crowd. */
// (1.2.331) The player of the match: goals, assists, a clean sheet at the back, how he rates in the position, being on the winning side.
function matchPotm(r) {
  const R = r.rep; if (!R) return null; const me = R.me;
  // (1.2.341) With match stats, the best match rating.
  if (R.ms && R.ms.pm != null && G.players[R.ms.pm]) { const id = R.ms.pm, s = [0, 1].find(s => R.xi[s].some(x => x[0] === id) || R.sub[s].some(x => x[2] === id)) ?? me; return { id, q: G.players[id], s, rt: R.ms.pl[id] && R.ms.pl[id][0] }; }
  const goals = n => r.ev.filter(e => e.g === n).length, assists = n => r.ev.filter(e => e.a === n).length;
  const gA = s => s === me ? r.ga : r.gf, won = s => (s === me ? r.gf - r.ga : r.ga - r.gf) > 0;
  return [0, 1].flatMap(s => [...R.xi[s].map(([id, slot, rr]) => ({ id, slot, rr, s })), ...R.sub[s].map(([, , id]) => ({ id, slot: (G.players[id] || {}).pos, rr: 0, s }))])
    .map(x => { const q = G.players[x.id]; if (!q) return null; const red = R.cards.some(k => k[2] === x.id && k[3] !== "Y");
      return { ...x, q, v: goals(q.name) * 3 + assists(q.name) * 2 + (x.rr ? (r20(x.rr) - 10) * .25 : 0) + (!gA(x.s) && ["GK", "CB", "FB", "DM"].includes(x.slot) ? 2 : 0) + (won(x.s) ? 1.5 : 0) - (red ? 5 : 0) }; })
    .filter(Boolean).sort((a, b) => b.v - a.v)[0] || null;
}
// The verdict: the result against the chances each side made.
function matchVerdict(r) {
  const R = r.rep; if (!R) return ""; const xd = R.xg[R.me] - R.xg[1 - R.me], d = r.gf - r.ga;
  return d > 0 ? (xd < -.4 ? "A smash and grab: they made the better chances, we took ours." : xd > 1 ? "A dominant win: we made far the better chances." : "A deserved win.")
    : d < 0 ? (xd > .4 ? "Hard to take: we made the better chances and lost." : xd < -1 ? "Well beaten: they made far the better chances." : "A fair defeat.")
        // (1.2.345) Points only in the league: a drawn cup tie is no 'points dropped'.
    : (Math.abs(xd) < .4 ? "Honours even." : !LEAGUES[r.comp] ? (xd > 0 ? "We made the better chances but couldn't find a winner." : "They had the better of it: we did well to hold on.")
      : xd > 0 ? "Two points dropped: we made the better chances." : "A point earned: they had the better of it.");
}
const matchComp = r => { const cupN = CUP_DEF[r.comp] ? CUP_DEF[r.comp].name : "";
  return r.label ? (cupN && !r.label.includes(cupN) ? `${cupN}, ${r.label}` : r.label) : r.comp === "F" ? "Friendly" : r.comp === "PO" ? "Play-off" : `${LEAGUES[r.comp] ? LEAGUES[r.comp].name : "League"}, week ${r.w + 1}`; };
/* (1.2.331) After each of your competitive games, a short write-up in the inbox, with a button to the full report. */
function matchRecapWeek() {
  const L = G.myRes || [];
  L.forEach((r, i) => { if (r.sent || r.comp === "F") return; r.sent = true; if (!r.rep) return;
    const c = my(), o = CL(r.opp), R = r.rep, me = R.me, last = n => n.split(" ").slice(-1)[0];
    const venue = r.neutral ? `against ${o.name}` : r.home ? `at home to ${o.name}` : `away at ${o.name}`;
    const head = `${r.gf > r.ga ? "Won" : r.gf < r.ga ? "Lost" : "Drew"} ${r.gf}–${r.ga} ${venue}${r.pens ? ` (${r.res === "W" ? "won" : "lost"} on penalties)` : ""}.`;
    const mineG = r.ev.filter(e => e.side === me), theirG = r.ev.filter(e => e.side !== me), cnt = {};
    for (const e of mineG) cnt[e.g] = (cnt[e.g] || 0) + 1;
    const scorers = Object.entries(cnt).map(([n, k]) => k >= 3 ? `a hat-trick from ${last(n)}` : k === 2 ? `${last(n)} (2)` : last(n));
    const bits = [];
    if (scorers.length) bits.push(`${scorers.length === 1 && cnt[Object.keys(cnt)[0]] >= 3 ? "We had" : mineG.length === 1 ? "Goal from" : "Goals from"} ${scorers.join(", ").replace(/, ([^,]*)$/, " and $1")}.`);
    // the story of the game: a late decider, a comeback, a lead thrown away
    let run = 0, behind = false, ahead = false; for (const e of r.ev) { run += e.side === me ? 1 : -1; if (run < 0) behind = true; if (run > 0) ahead = true; }
    const lastG = r.ev[r.ev.length - 1], d = r.gf - r.ga;
    if (lastG && lastG.m >= 85 && (d === 0 || (d === 1 && lastG.side === me) || (d === -1 && lastG.side !== me))) bits.push(lastG.side === me ? `${last(lastG.g)} struck in the ${lastG.m}th minute${d > 0 ? " to win it" : " to rescue a point"}.` : `${o.name} ${d < 0 ? "won it" : "levelled"} in the ${lastG.m}th minute.`);
    else if (behind && d > 0) bits.push("We came from behind to win.");
    else if (ahead && d < 0) bits.push("We let a lead slip.");
    const reds = R.cards.filter(k => k[3] !== "Y");
    for (const k of reds) { const q = G.players[k[2]]; if (q) bits.push(k[1] === me ? `${q.name} was sent off on ${k[0]} minutes.` : `${o.name} had ${q.name} sent off on ${k[0]} minutes.`); }
    bits.push(matchVerdict(r));
    const potm = matchPotm(r); if (potm) bits.push(`Player of the match: ${potm.q.name}${potm.s === me ? "" : ` (${o.name})`}.`);
    for (const [s, id, w] of R.inj) { const q = G.players[id]; if (q && s === me) bits.push(`${q.name} was injured and is out for ${w} week${w > 1 ? "s" : ""}.`); }
    for (const m of G.inbox) if (m.recap && !m.seen && (m.age || 0) >= 1) m.seen = m.done = true;  // only this week's stay in the inbox (the rest are in your results)
    addMsg({ type: "info", recap: true, mrep: i, my: G.year, title: `${r.res === "W" ? "Won" : r.res === "L" ? "Lost" : "Drew"}: ${c.name} ${r.gf}–${r.ga} ${o.name}`, body: `${matchComp(r)}. ${head} ${bits.join(" ")}` });
  });
}
let MREP_TAB = "sum";  // (1.2.339) the match report's tab: summary, stats, line-ups
function matchReport(i) {
  const r = (G.myRes || [])[i]; if (!r) return;
  const o = CL(r.opp), c = my(), R = r.rep, me = R ? R.me : (r.home ? 0 : 1), them = 1 - me;
  const nm = id => { const q = G.players[id]; return q ? `<button class="lnk" data-act="player" data-id="${id}">${esc(q.name)}</button>` : "a former player"; };
  const short = id => { const q = G.players[id]; return q ? esc(q.name.split(" ").slice(-1)[0]) : "—"; };
  const sideName = s => s === me ? esc(c.name) : esc(o.name);
  const comp = esc(matchComp(r));
  const hdr = `<div class="modal-h" style="--mc:${c.color}"><div style="flex:1"><p class="small muted" style="margin:0">${comp}${r.derby ? " · derby" : ""}</p>
    <h2 style="margin:4px 0">${r.home || r.neutral ? `${esc(c.name)} ${r.gf}–${r.ga} ${esc(o.name)}` : `${esc(o.name)} ${r.ga}–${r.gf} ${esc(c.name)}`}</h2>
    <p class="small muted" style="margin:0">${r.neutral ? "Neutral ground" : r.home ? "Home" : "Away"}${r.crowd ? ` · crowd ${r.crowd.toLocaleString("en-GB")}` : ""}${R && R.wx ? ` · ${esc(R.wx.toLowerCase())}` : ""}${r.pens ? ` · ${r.res === "W" ? "won" : "lost"} on penalties` : ""}</p></div>
    <button class="btn modal-x" data-act="close" aria-label="Close">✕</button></div>`;
  if (!R) {
    const sc = s => r.ev.filter(e => e.side === s).map(e => `${esc(e.g)} ${e.m}'`).join(", ") || "none";
    return modal(hdr + `<div class="modal-b"><p class="small"><b>${esc(c.name)}:</b> ${sc(me)}</p><p class="small"><b>${esc(o.name)}:</b> ${sc(them)}</p>
      <p class="small muted">A full report is kept for games played from version 1.2.330.</p></div>`);
  }
  // Minute by minute
  const lines = [...r.ev.map(e => [e.m, e.side, `⚽ <b>${esc(e.g)}</b>${e.a ? ` <span class="muted">(assist: ${esc(e.a)})</span>` : ""}`]),
    ...R.cards.map(([m, s, id, k]) => [m, s, `${k === "Y" ? "🟨" : "🟥"} ${nm(id)}${k === "2Y" ? ' <span class="muted">(second yellow)</span>' : k === "R" ? ' <span class="muted">(straight red)</span>' : ""}`]),
    ...[0, 1].flatMap(s => R.sub[s].map(([m, off, on]) => [m, s, `⇄ ${nm(on)} <span class="muted">for ${short(off)}</span>`]))].sort((a, b) => a[0] - b[0]);
  const tl = lines.map(([m, s, t]) => `<div class="row small" style="gap:8px;padding:3px 0;${s === me ? "" : "flex-direction:row-reverse;text-align:right"}"><span class="muted num" style="min-width:2.2em">${m}'</span><span style="flex:1">${t}</span></div>`).join("");
  const cand = matchPotm(r), verdict = matchVerdict(r), [xm, xt] = [R.xg[me], R.xg[them]];
  const goals = n => r.ev.filter(e => e.g === n).length;
  const edge = r.edge == null ? "" : r.edge > 0 ? '<span class="good">the matchup favoured us</span>' : r.edge < 0 ? '<span class="bad">the matchup favoured them</span>' : "an even matchup";
  const setup = s => `${esc(STYLES[R.st[s]] ? STYLES[R.st[s]].l : R.st[s])}, ${esc(R.form[s])}`;
  const injuries = R.inj.length ? `<p class="small"><b>Injuries:</b> ${R.inj.map(([s, id, w]) => `${nm(id)} (${sideName(s)}, out ${w} week${w > 1 ? "s" : ""})`).join(", ")}</p>` : "";
  // (1.2.338) Match ratings (out of 10) and each player's stats, from the match stats.
  const MS = R.ms, rtC = v => v >= 8 ? "good" : v < 5.8 ? "bad" : v >= 7 ? "" : "muted";
  const mrt = id => MS && MS.pl[id] ? `<b class="num ${rtC(MS.pl[id][0])}">${MS.pl[id][0].toFixed(1)}</b>` : "";
  const sline = id => { const v = MS && MS.pl[id]; if (!v) return ""; const [, sh, sot, kp, tk, int, clr, bk, sv] = v, b = [];
    if (sh) b.push(`${sh} shot${sh > 1 ? "s" : ""}${sot ? ` (${sot} on target)` : ""}`); if (kp) b.push(`${kp} key pass${kp > 1 ? "es" : ""}`); if (sv) b.push(`${sv} save${sv > 1 ? "s" : ""}`);
    if (tk) b.push(`${tk} tackle${tk > 1 ? "s" : ""}`); if (int) b.push(`${int} interception${int > 1 ? "s" : ""}`); if (clr) b.push(`${clr} clearance${clr > 1 ? "s" : ""}`); if (bk) b.push(`${bk} block${bk > 1 ? "s" : ""}`);
    return b.length ? `<div class="small muted" style="padding:0 0 3px 2.6em;line-height:1.3">${b.join(" · ")}</div>` : ""; };
  const prow = (s, id, slot, rr, extra) => `<div class="row between small" style="padding:2px 0;gap:6px"><span><span class="pos">${slot}</span> ${nm(id)}${r.ev.some(e => e.side === s && G.players[id] && e.g === G.players[id].name) ? " ⚽".repeat(goals(G.players[id].name)) : ""}${R.cards.some(k => k[2] === id && k[3] !== "Y") ? " 🟥" : R.cards.some(k => k[2] === id) ? " 🟨" : ""}${extra}</span>${MS ? mrt(id) : rating(rr)}</div>${sline(id)}`;
  const lineup = s => `<div><h3 style="margin:0 0 6px">${sideName(s)}</h3>${R.xi[s].map(([id, slot, rr]) => prow(s, id, slot, rr, R.sub[s].some(x => x[1] === id) ? ` <span class="muted">off ${R.sub[s].find(x => x[1] === id)[0]}'</span>` : "")).join("")}
    ${MS ? R.sub[s].map(([m, off, on]) => prow(s, on, (R.xi[s].find(x => x[0] === off) || [, "SUB"])[1], 0, ` <span class="muted">on ${m}'</span>`)).join("") : R.sub[s].length ? `<p class="small muted" style="margin-top:4px">Subs used: ${R.sub[s].map(([m, , on]) => `${short(on)} ${m}'`).join(", ")}</p>` : ""}${R.bn && R.bn[s] ? `<p class="small muted" style="margin-top:2px">Unused: ${R.bn[s].filter(id => !R.sub[s].some(x => x[2] === id)).map(short).join(", ") || "none"}</p>` : ""}</div>`;
  const yc = s => R.cards.filter(k => k[1] === s && k[3] === "Y").length, rc = s => R.cards.filter(k => k[1] === s && k[3] !== "Y").length;
  const srow = (l, a, b, hi = 1) => `<div class="row small" style="padding:3px 0;gap:8px"><b class="num ${hi && a > b ? "good" : ""}" style="min-width:3.2em">${a}</b><span class="muted" style="flex:1;text-align:center">${l}</span><b class="num ${hi && b > a ? "good" : ""}" style="min-width:3.2em;text-align:right">${b}</b></div>`;
  const stats = MS ? `<section><h3 style="margin:0 0 6px">Match stats</h3>
    <div class="row small" style="gap:8px;padding:0 0 4px"><b style="min-width:3.2em">${esc(c.short)}</b><span style="flex:1"></span><b style="min-width:3.2em;text-align:right">${esc(o.short)}</b></div>
    <div style="display:flex;height:6px;border-radius:3px;overflow:hidden;margin-bottom:4px"><span style="width:${MS.poss[me]}%;background:${c.color}"></span><span style="flex:1;background:var(--line, #555)"></span></div>
    ${srow("Possession", MS.poss[me] + "%", MS.poss[them] + "%", 0)}${srow("Shots", MS.t[me][0], MS.t[them][0])}${srow("On target", MS.t[me][1], MS.t[them][1])}
    ${srow("Expected goals", MS.t[me][2].toFixed(1), MS.t[them][2].toFixed(1))}${srow("Big chances", MS.t[me][3], MS.t[them][3])}${srow("Saves", MS.t[me][4], MS.t[them][4])}
    ${srow("Tackles", MS.t[me][5], MS.t[them][5])}${srow("Interceptions", MS.t[me][6], MS.t[them][6])}${srow("Clearances", MS.t[me][7], MS.t[them][7])}${srow("Blocks", MS.t[me][8], MS.t[them][8])}
    ${srow("Yellow cards", yc(me), yc(them), 0)}${rc(me) || rc(them) ? srow("Red cards", rc(me), rc(them), 0) : ""}</section>` : "";
  const tab = ["sum", "stats", "xi"].includes(MREP_TAB) ? MREP_TAB : "sum";
  const tabs = `<div class="chips" style="margin:0 0 4px">${[["sum", "Summary"], ["stats", "Stats"], ["xi", "Line-ups"]].map(([k, l]) => `<button data-act="mreptab" data-k="${k}" data-i="${i}" aria-pressed="${tab === k}">${l}</button>`).join("")}</div>`;
  const howPlayed = `<section><h3 style="margin:0 0 6px">How it was played</h3><dl class="ledger">
      ${MS ? "" : `<dt>Chances (expected goals)</dt><dd>${xm.toFixed(1)} – ${xt.toFixed(1)}</dd>`}
      <dt>${esc(c.name)}</dt><dd>${setup(me)}${r.plan ? ' <span class="good small">(changed plan for this game)</span>' : ""}</dd>
      <dt>${esc(o.name)}</dt><dd>${setup(them)}</dd>
      ${edge ? `<dt>Matchup</dt><dd>${edge}</dd>` : ""}
      ${r.fit != null ? `<dt>Squad suits our style</dt><dd>${fitText(r.fit)}</dd>` : ""}</dl></section>`;
  const body = tab === "stats" ? `${stats || '<p class="small muted">Match stats are kept for games from version 1.2.338.</p>'}${howPlayed}`
    : tab === "xi" ? `<section class="grid2" style="gap:16px">${lineup(me)}${lineup(them)}</section>
    <p class="small muted">${MS ? "Match ratings are out of 10: 6 is an ordinary game, 7 a good one, 8 and up outstanding." : "Ratings are each player's rating in the position he played (out of 20)."}</p>`
    : `<p class="lead" style="margin:0">${verdict}</p>
    ${cand ? `<p class="small"><b>Player of the match:</b> ${nm(cand.q.id)} <span class="muted">(${sideName(cand.s)}${cand.rt ? `, rated ${cand.rt.toFixed(1)}` : ""})</span></p>` : ""}
    <section><h3 style="margin:0 0 6px">The game</h3>${tl || '<p class="small muted">Nothing of note.</p>'}${injuries}</section>`;
  modal(hdr + `<div class="modal-b">${tabs}${body}</div>`);
}

/* ---------- (1.2.334) Storylines: the game world's long-running stories ----------
   Each club keeps its league season by season (c.tl: [year, league key, position]), added as each season ends. Older
   seasons are pieced together once from players' season rows, your own season history and league titles. From that
   and the trophy cabinets come the History tab's storylines: fallen giants, climbs from nowhere, dynasties, first
   trophies, free falls and yo-yo clubs, plus the biggest shocks and the turmoil recorded in the season stories. */
function tlAdd(c, y, k, pos) {
  if (!c || c.abroad || !LEAGUES[k]) return; const L = (c.tl ||= []), i = L.findIndex(r => r[0] === y);
  if (i >= 0) { if (pos != null || L[i][2] == null) L[i] = [y, k, pos ?? L[i][2]]; } else { L.push([y, k, pos ?? null]); L.sort((a, b) => a[0] - b[0]); }
}
function tlBackfill() {
  const byShort = {}; for (const c of G.clubs) if (!c.abroad) (byShort[c.short] ||= []).push(c);
  const vote = {};
  for (const p of Object.values(G.players)) for (const r of p.prog || []) {
    if (!r || typeof r[3] !== "string" || r[3].includes("(") || typeof r[10] !== "string" || !LEAGUES[r[10]]) continue;
    let cs = byShort[r[3]]; if (!cs) continue;
    if (cs.length > 1) cs = cs.filter(c => p.cs && p.cs[c.id]); if (cs.length !== 1) continue;
    const v = ((vote[cs[0].id] ||= {})[r[0]] ||= {}); v[r[10]] = (v[r[10]] || 0) + 1;
  }
  for (const [id, ys] of Object.entries(vote)) for (const [y, v] of Object.entries(ys)) {
    const [k, n] = Object.entries(v).sort((a, b) => b[1] - a[1])[0]; if (n >= 3) tlAdd(CL(+id), +y, k, null);
  }
  const byName = {}; for (const k of LG_KEYS) byName[LEAGUES[k].name] = k;
  for (const c of G.clubs) if (!c.abroad) {
    for (const [y, t] of c.trophies || []) if (byName[t]) tlAdd(c, y, byName[t], 1);
    if (c.lastF && c.lastF.y && LEAGUES[c.lg]) { const k = LG_KEYS.find(x => LEAGUES[x].tier === c.lastF.tier && (c.tl || []).some(r => r[1] === x)) || null; if (k) tlAdd(c, c.lastF.y, k, c.lastF.pos); }
  }
  const me = my(); if (me) for (const h of G.history || []) if ((!h.club || h.club === me.name) && LEAGUES[h.lg]) tlAdd(me, h.y, h.lg, h.pos);
}
const MAJOR = () => [TIER_NAME[1], "National Cup", "League Cup", "Champions Cup", "Continental Shield"];
function storylines() {
  const out = { giants: [], scandals: [], climbs: [], dyn: [], firsts: [], falls: [], yoyo: [], shocks: [], turmoil: [] };
  // (1.2.619) former players and staff on the club, newest first
  out.talk = Object.entries(G.stories || {}).flatMap(([y, L]) => L.filter(s => s.k === "talk").map(s => ({ y: +y, t: s.t }))).reverse();
  /* (1.2.410) Clubs thrown down for cheating (an owner caught cooking the books): their own story, Scandals, not Fallen
     giants or From nowhere. Read from the season stories. */
  const scan = {};
  for (const [y, list] of Object.entries(G.stories || {})) for (const s of list) if (s.k === "scandal") {
    const m = s.t.match(/^Scandal: (.+?)'s owner is caught cooking the books\. The club is thrown out of the (.+?) into the (.+?)\.$/); if (!m) continue;
    const c = G.clubs.find(k => k && k.name === m[1] && !k.abroad); if (c) (scan[c.id] ||= []).push({ y: +y, from: m[2], to: m[3] }); }
  const tierOf = k => LEAGUES[k].tier, lname = k => LEAGUES[k].name, Y = G.year;
  const clubs = G.clubs.filter(c => !c.abroad && !c.gone);
  const Y0 = Math.min(Y, ...clubs.flatMap(c => (c.trophies || []).map(t => t[0])));  // the game world's first season: "first ever" means little before five seasons
  for (const c of clubs) {
    const L = (c.tl || []).filter(r => LEAGUES[r[1]]), maj = (c.trophies || []).filter(t => MAJOR().includes(t[1]));
    const nowT = c.tier;
    // Fallen giants: once in the top two (or a winner of a major trophy), now three or more divisions lower.
    if (L.length) {
      const best = Math.min(...L.map(r => tierOf(r[1]))), bestY = Math.max(...L.filter(r => tierOf(r[1]) === best).map(r => r[0]));
      const after = L.filter(r => r[0] > bestY), low = after.length ? Math.max(...after.map(r => tierOf(r[1]))) : nowT, lowR = after.find(r => tierOf(r[1]) === low);
      const big = best <= 2 || maj.length;
      if (scan[c.id] && scan[c.id].some(x => x.y >= bestY)) {
        const x = scan[c.id][scan[c.id].length - 1], glory = maj.filter(t => t[0] <= x.y).slice(-2).map(t => `${t[1]} winners in ${seasonLabel(t[0])}`);
        out.scandals.push({ c, d: 0, y: x.y, t: `${glory.length ? glory.join(", ") + ". " : ""}Caught cooking the books in ${seasonLabel(x.y)}: the owner was forced out and the club thrown out of the ${x.from} into the ${x.to}. ${nowT < 7 ? `Now climbing back: ${LEAGUES[c.lg].name}.` : `Still in the ${LEAGUES[c.lg].name}.`}` });
      } else if (big && nowT - best >= 3 || big && low - best >= 4) {
        const glory = maj.slice(-2).map(t => `${t[1]} winners in ${seasonLabel(t[0])}`);
        out.giants.push({ c, d: low - best + (nowT - best), y: bestY, t: `${glory.length ? glory.join(", ") + ". " : ""}In the ${TIER_NAME[best]} as late as ${seasonLabel(bestY)}${lowR && tierOf(lowR[1]) > nowT ? `${lowR[0] === bestY + 1 && tierOf(lowR[1]) - best >= 2 ? `, then thrown down to the ${lname(lowR[1])} the next season when the owner was caught cooking the books` : lowR[0] === bestY + 1 ? `, then straight down to the ${lname(lowR[1])} the very next season` : `, down to the ${lname(lowR[1])} by ${seasonLabel(lowR[0])}`}. Now climbing back: ${LEAGUES[c.lg].name}.` : `. Now in the ${LEAGUES[c.lg].name}.`}` });
      }
      // Climbs from nowhere: up three or more divisions from their low point.
      const worst = Math.max(...L.map(r => tierOf(r[1]))), wY = Math.max(...L.filter(r => tierOf(r[1]) === worst).map(r => r[0]));
      const since = L.filter(r => r[0] > wY), hi = Math.min(nowT, ...since.map(r => tierOf(r[1]))), hiR = since.find(r => tierOf(r[1]) === hi);
      // (1.2.408) Not a club that was already up there before its fall: that's a giant climbing back (Fallen giants), not
      // a climb from nowhere.
      if (worst - hi >= 3 && !scan[c.id] && !L.some(r => r[0] < wY && tierOf(r[1]) <= hi)) {
        const won = (c.trophies || []).filter(t => t[0] > wY).map(t => t[1]), ups = since.reduce((n, r, i) => n + (tierOf(r[1]) < tierOf((i ? since[i - 1] : L.find(x => x[0] === wY))[1]) ? 1 : 0), 0) + (since.length && nowT < tierOf(since[since.length - 1][1]) ? 1 : 0);
        out.climbs.push({ c, d: worst - hi, y: wY, t: `In the ${TIER_NAME[worst]} in ${seasonLabel(wY)}, up to the ${TIER_NAME[hi]}${hiR ? ` by ${seasonLabel(hiR[0])}` : ""}${ups >= 2 ? `: ${ups} promotions` : ""}${won.length ? `, with ${won.length} title${won.length > 1 ? "s" : ""} on the way (latest: ${won[won.length - 1]})` : ""}.${hi < nowT ? ` Now in the ${LEAGUES[c.lg].name}.` : ""}` });
      }
      // Free falls: three or more relegations in a row.
      let run = 0, from = null, best3 = null;
      for (let i = 1; i < L.length; i++) { if (L[i][0] === L[i - 1][0] + 1 && tierOf(L[i][1]) > tierOf(L[i - 1][1])) { if (!run) from = L[i - 1]; run++; if (run >= 3) best3 = { from, to: L[i], n: run }; } else run = 0; }
      if (best3) out.falls.push({ c, d: best3.n, y: best3.to[0], t: `${best3.n} relegations in a row: from the ${lname(best3.from[1])} in ${seasonLabel(best3.from[0])} to the ${lname(best3.to[1])} by ${seasonLabel(best3.to[0])}.` });
      // Yo-yo clubs: up and down again and again in the last ten seasons.
      const rec = L.filter(r => r[0] >= Y - 10); let sw = 0; for (let i = 1; i < rec.length; i++) if (rec[i][0] === rec[i - 1][0] + 1 && tierOf(rec[i][1]) !== tierOf(rec[i - 1][1])) sw++;
      if (sw >= 5) out.yoyo.push({ c, d: sw, y: Y, t: `${sw} promotions and relegations in the last ten seasons, between the ${[...new Set(rec.map(r => TIER_NAME[tierOf(r[1])]))].sort().join(", ").replace(/, ([^,]*)$/, " and $1")}.` });
    }
    // Dynasties: three or more league titles or Champions Cups within seven seasons, and seasons with three or more majors.
    const titles = maj.filter(t => t[1] === TIER_NAME[1] || t[1] === "Champions Cup"), years = [...new Set(maj.map(t => t[0]))];
    for (let i = 0; i < titles.length; i++) {
      const win = titles.filter(t => t[0] >= titles[i][0] && t[0] < titles[i][0] + 7);
      const lg = win.filter(t => t[1] === TIER_NAME[1]).length, cc = win.length - lg;
      if (win.length >= 3) {
        const sweeps = years.filter(y => y >= titles[i][0] && y < titles[i][0] + 7).map(y => [y, maj.filter(t => t[0] === y).length]).filter(v => v[1] >= 3);
        const last = win[win.length - 1][0];
        out.dyn.push({ c, d: win.length + sweeps.length, y: last, t: `${lg ? `${lg} league title${lg > 1 ? "s" : ""}` : ""}${lg && cc ? " and " : ""}${cc ? `${cc} Champions Cup${cc > 1 ? "s" : ""}` : ""} between ${seasonLabel(win[0][0])} and ${seasonLabel(last)}${sweeps.length ? `, with ${[[4, "a clean sweep", "clean sweeps"], [3, "a treble", "trebles"]].map(([n, one, many]) => { const ys = sweeps.filter(v => v[1] === n).map(v => seasonLabel(v[0])); return ys.length ? `${ys.length > 1 ? many : one} in ${ys.join(", ").replace(/, ([^,]*)$/, " and $1")}` : ""; }).filter(Boolean).join(" and ")}` : ""}.` });
        break;
      }
    }
    if (!out.dyn.some(o => o.c === c)) for (const y of years) { const n = maj.filter(t => t[0] === y).length; if (n >= 3 && y >= Y - 15) out.dyn.push({ c, d: n, y, t: `${n === 4 ? "A clean sweep" : n === 3 ? "A treble" : `${n} trophies`} in ${seasonLabel(y)}: ${maj.filter(t => t[0] === y).map(t => t[1]).join(", ")}.` }); }
    // First-ever major trophies in the last ten seasons.
    maj.forEach((t, i) => { if (t[0] >= Y - 10 && t[0] >= Y0 + 5 && !maj.slice(0, i).some(x => x[1] === t[1])) {
      const tierThen = ((c.tl || []).find(r => r[0] === t[0]) || [])[1];
      out.firsts.push({ c, d: 0, y: t[0], t: `Their first ${t[1]}${t[1] === TIER_NAME[1] ? " title" : ""}, in ${seasonLabel(t[0])}${tierThen && t[1] !== TIER_NAME[1] && tierOf(tierThen) > 1 ? `, as a ${lname(tierThen)} side` : ""}.` }); } });
  }
  // From the season stories: shock champions and the favourites who went down, administrations, UEFA bans, sackings.
  const S = G.stories || {}, sacks = {};
  for (const [y, list] of Object.entries(S)) for (const s of list) {
    if (s.k === "shock" && s.i >= 3) out.shocks.push({ y: +y, t: s.t });
    if (s.k === "admin" || s.k === "scandal" && !/^Scandal: .+ cooking the books/.test(s.t) || s.k === "uefa" && /ban/.test(s.t)) out.turmoil.push({ y: +y, t: s.t });
    if (s.k === "sack" && +y >= Y - 3) { const n = s.t.split(" sack ")[0]; sacks[n] = (sacks[n] || 0) + 1; }
  }
  for (const n of Object.keys(sacks)) if (sacks[n] >= 3) out.turmoil.push({ y: Y, t: `${n} have sacked ${sacks[n]} managers in the last few seasons.`, d: sacks[n] });
  const by = (a, b) => b.d - a.d || b.y - a.y;
  out.giants.sort(by); out.scandals.sort((a, b) => b.y - a.y); out.climbs.sort(by); out.dyn.sort(by); out.falls.sort(by); out.yoyo.sort(by);
  out.firsts.sort((a, b) => b.y - a.y); out.shocks.sort((a, b) => b.y - a.y); out.turmoil.sort((a, b) => b.y - a.y || (b.d || 0) - (a.d || 0));
  return out;
}
function storylinesHTML() {
  const S = storylines(), nm = c => `${isMine(c) ? "<b>" : ""}${clubLink(c)}${isMine(c) ? "</b>" : ""}`;
  const sec = (title, sub, list, n = 6) => list.length ? `<section class="card"><div class="card-h"><h3>${title}</h3><span class="small muted">${sub}</span></div>
    ${list.slice(0, n).map(o => `<p class="small" style="margin:6px 0">${o.c ? `${nm(o.c)}: ` : `<span class="muted">${seasonLabel(o.y)}</span> `}${esc(o.t)}</p>`).join("")}</section>` : "";
  const body = sec("Fallen giants", "once at the top, now far below", S.giants)
    + sec("Scandals", "caught cheating", S.scandals)
    + sec("From nowhere", "the biggest climbs", S.climbs)
    + sec("Dynasties", "eras of dominance", S.dyn)
    + sec("First-time winners", "the last ten seasons", S.firsts, 8)
    + sec("Free falls", "relegation after relegation", S.falls)
    + sec("Yo-yo clubs", "never staying put", S.yoyo, 4)
    + sec("The biggest shocks", "from the season stories", S.shocks, 8)
    + sec("Turmoil", "administrations, bans and sackings", S.turmoil, 8)
    + sec("Old faces speak", "former players and staff on the club", S.talk || [], 10);
  return body || `<section class="card"><p class="muted">No storylines yet: give it a few seasons.</p></section>`;
}

/* (1.2.555) Fireworks over the page for a trophy or promotion: tap to close, or they fade by themselves. */
function fireworksNext() {
  if (document.querySelector(".fw") || !G || !(G.fwQ || []).length) return;
  const x = G.fwQ.shift(); if (!G.fwQ.length) delete G.fwQ;
  const el = document.createElement("div"); el.className = "fw"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", x.t);
  el.innerHTML = `<canvas></canvas><div class="fw-b"><div class="fw-i">🏆</div><div class="fw-t">${esc(x.t)}</div><div class="fw-s">${esc(x.s || "")}</div><div class="fw-h">Tap to carry on</div></div>`;
  document.body.appendChild(el);
  const cv = el.querySelector("canvas"), g = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
  const size = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }; size();
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, COLS = ["#f1b52e", "#ff5a5a", "#5ad1ff", "#7dff8a", "#ffffff", "#c77dff", "#ff9f40"];
  const rockets = [], sparks = []; let t0 = performance.now(), last = t0, next = 0, raf = 0, shut = false;
  const close = () => { if (shut) return; shut = true; cancelAnimationFrame(raf); el.classList.add("out"); setTimeout(() => { el.remove(); fireworksNext(); }, 350); };
  el.addEventListener("click", close); addEventListener("resize", size, { once: true });
  const launch = () => rockets.push({ x: cv.width * (.15 + Math.random() * .7), y: cv.height, vx: (Math.random() - .5) * 1.5 * dpr, vy: -(9 + Math.random() * 4) * dpr * Math.sqrt(cv.height / (800 * dpr)), c: COLS[Math.floor(Math.random() * COLS.length)], fuse: .6 + Math.random() * .5 });
  const burst = r => { const n = 60 + Math.floor(Math.random() * 40), c2 = Math.random() < .4 ? COLS[Math.floor(Math.random() * COLS.length)] : r.c;
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (1.5 + Math.random() * 4) * dpr; sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, c: i % 3 ? r.c : c2 }); } };
  const frame = now => { const dt = Math.min(.05, (now - last) / 1000), el2 = (now - t0) / 1000; last = now;
    g.globalCompositeOperation = "destination-out"; g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = "lighter";
    if (el2 < 5.5 && now >= next) { launch(); if (Math.random() < .4) launch(); next = now + 250 + Math.random() * 450; }
    for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i]; r.x += r.vx; r.y += r.vy; r.vy += .12 * dpr; r.fuse -= dt;
      g.fillStyle = r.c; g.fillRect(r.x - dpr, r.y - dpr, 2.5 * dpr, 2.5 * dpr); if (r.fuse <= 0 || r.vy >= 0) { burst(r); rockets.splice(i, 1); } }
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.x += s.vx; s.y += s.vy; s.vx *= .985; s.vy = s.vy * .985 + .06 * dpr; s.life -= dt * .7;
      if (s.life <= 0) { sparks.splice(i, 1); continue; } g.globalAlpha = Math.max(0, s.life); g.fillStyle = s.c; g.beginPath(); g.arc(s.x, s.y, 1.6 * dpr, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    if (el2 > 8 && !sparks.length) return close();
    raf = requestAnimationFrame(frame); };
  if (still) setTimeout(close, 6000); else raf = requestAnimationFrame(frame);
}
/* (1.2.555) the fan forum's pre-season thread */
function forumHTML(x) {
  if (x.qa) { const fx = v => v >= 1.5 ? ["The fans love that", "good"] : v > 0 ? ["The fans like that", "good"] : v <= -1.5 ? ["The fans hate that", "bad"] : v < 0 ? ["That doesn't go down well", "bad"] : ["The fans shrug", "muted"];
    return `<div class="decision"><div><b>${escR(x.title)}</b></div><p class="small">${escR(x.body || "")}</p><div class="forum">${(x.qs || []).map((q, qi) => { const a = q.a != null ? q.ans[q.a] : null, f = a && fx(a[1]);
      return `<div class="fpost"><div class="row between" style="gap:8px;flex-wrap:nowrap"><b class="small fpu">${esc(q.u)}</b><span class="small muted" style="white-space:nowrap">👍 ${q.l.toLocaleString("en-GB")}</span></div><div class="small">${esc(q.q)}</div>
        ${a ? `<div class="small" style="margin-top:4px"><b>You:</b> “${esc(a[0])}”${a[3] ? ' <span class="muted">(a promise: the fans will remember)</span>' : ""} <span class="${f[1]}">${f[0]}.</span></div>`
          : `<div class="row" style="gap:6px;margin-top:6px">${q.ans.map((o, ai) => `<button class="btn sm" data-act="forumq" data-id="${x.id}" data-q="${qi}" data-a="${ai}">${esc(o[0])}</button>`).join("")}</div>`}</div>`; }).join("")}</div>
      <div class="row" style="margin-top:6px"><button class="btn sm" data-act="msgseen" data-id="${x.id}">${(x.qs || []).every(q => q.a != null) ? "Dismiss" : "Leave the rest unanswered"}</button></div></div>`; }
  return `<div class="decision"><div><b>${escR(x.title)}</b></div><p class="small ${x.cls || ""}">${escR(x.body || "")}</p><div class="forum">${(x.posts || []).map(p => `<div class="fpost"><div class="row between" style="gap:8px;flex-wrap:nowrap"><b class="small fpu">${esc(p.u)}</b><span class="small muted" style="white-space:nowrap">👍 ${p.l.toLocaleString("en-GB")}</span></div><div class="small">${esc(p.t)}</div></div>`).join("")}</div>
    <div class="row" style="margin-top:6px"><button class="btn sm" data-act="msgseen" data-id="${x.id}">Dismiss</button></div></div>`;
}
/* (1.2.557) picking the captain and vice-captain */
function captainsPage() {
  const c = my(), { cap, vice, autoC, autoV } = captains(c), M = staffOf("manager"), F = formState(), xi = pickXI(c), L = captOnPitch(c, xi);
  const read = p => { const [w, cls] = leadWord(leadRead(p)); return `<span class="small ${cls}">${w}</span>`; };
  const who = (p, role, auto) => p ? `<div class="row between" style="gap:8px;padding:8px 0;border-bottom:1px solid var(--line);flex-wrap:nowrap"><span class="small"><b>${role}</b><br><span class="pos">${p.pos}</span> <button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>, ${p.age} · ${read(p)}${auto ? ' <span class="muted">(the manager\'s choice)</span>' : ""}</span>${auto ? "" : `<button class="btn sm" data-act="captset" data-id="${p.id}" data-r="${role === "Captain" ? "autoc" : "autov"}">Let the manager pick</button>`}</div>` : `<p class="small muted">${role}: nobody yet.</p>`;
  const st = F.k === "slump" ? `<p class="small warn">The side is in a bad run. ${L ? `${esc(L.p.name)} leads them on the pitch${L.vice ? " (as vice-captain)" : ""}: a good captain rallies the players now, and a poor one makes it worse.` : "Neither captain is playing: nobody's there to rally them."}</p>`
    : F.k === "run" ? `<p class="small good">${F.n} wins in a row. ${L ? `${esc(L.p.name)} leads them on the pitch: a good captain keeps it going, and a poor one lets it go to their heads.` : "Neither captain is playing."}</p>` : `<p class="small muted">Captains matter most in a bad run, or on a winning run.</p>`;
  const rows = captPool(c).sort((a, b) => leadRead(b) - leadRead(a) || b.ovr - a.ovr).map(p => `<div class="row between" style="gap:8px;padding:8px 0;border-bottom:1px solid var(--line);flex-wrap:nowrap">
      <span class="small"><span class="pos">${p.pos}</span> <button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>, ${p.age} ${rb(r20(p.ovr))}${cap && cap.id === p.id ? ' <span class="chip">C</span>' : vice && vice.id === p.id ? ' <span class="chip">VC</span>' : ""}<br>${read(p)}</span>
      <span class="row" style="gap:6px;flex-wrap:nowrap">${cap && cap.id === p.id && !autoC ? "" : `<button class="btn sm" data-act="captset" data-id="${p.id}" data-r="c">Captain</button>`}${vice && vice.id === p.id && !autoV ? "" : `<button class="btn sm" data-act="captset" data-id="${p.id}" data-r="v">Vice</button>`}</span></div>`).join("");
  return `<section class="card"><div class="card-h"><h2>Captains</h2></div>
    <p class="small">The captain leads the side when he plays, and the vice-captain when he doesn't. Leadership is hidden: this is ${M ? esc(M.name) + "'s" : "the caretaker's"} read of each player${M ? "" : ", and it's only a guess"}. A manager who's better with people reads them better.</p>
    ${who(cap, "Captain", autoC)}${who(vice, "Vice-captain", autoV)}${st}</section>
    <section class="card" style="margin-top:14px"><div class="card-h"><h2>The squad</h2><span class="small muted">best leaders first, as the manager sees them</span></div>${rows}</section>`;
}

/* (1.2.570) the owner's honours grouped by club (latest first), each trophy once with how many and the seasons:
   cups and European trophies first, then the leagues from the top division down */
/* (1.2.592) A club's honours on its page: each trophy once, with how many and the seasons; cups first, then leagues
   from the top division down. */
/* (1.2.633) A club's seasons: its division and finishing place each year (c.tl), as a chart down the pyramid and a list. */
function clubProgHTML(c) {
  const L = (c.tl || []).filter(r => LEAGUES[r[1]]).map(r => ({ y: r[0], k: r[1], pos: r[2] }));
  for (const r of c.tlx || []) if (!L.some(x => x.y === r[0])) L.push({ y: r[0], k: null, nm: r[1], pos: r[2], sub: /Division Two$/.test(r[1]) ? 2 : /Division One$/.test(r[1]) ? 1 : 0 });  // (1.2.634) county seasons before joining
  if (!c.abroad && LEAGUES[c.lg] && !L.some(r => r.y === G.year)) { const t = G.leagues[c.lg] && G.leagues[c.lg].tab[c.id]; if (t && t.p > 0 && G.phase !== "summer") L.push({ y: G.year, k: c.lg, pos: posOf(c.lg, c.id), now: true }); }
  L.sort((a, b) => a.y - b.y);
  const story = c.back ? `<p class="small" style="margin:12px 0 0">${esc(c.back.t)}</p>` : "";
  if (!L.length) return story + `<p class="small muted" style="margin-top:10px">No completed seasons recorded yet.</p>`;
  const tierOf = k => k ? LEAGUES[k].tier : 8, sizeOf = k => !k ? 16 : (G.leagues[k] && G.leagues[k].clubs.length) || LEAGUES[k].size || 20, nameOf = r => r.k ? LEAGUES[r.k].name : r.nm;
  const tiers = L.map(r => tierOf(r.k)), t0 = Math.max(1, Math.min(...tiers)), t1 = Math.min(8, Math.max(...tiers)), nT = t1 - t0 + 1;
  const W = 320, H = Math.max(100, nT * 52), padL = 62, padR = 18, padT = 6, padB = 18, bh = (H - padT - padB) / nT;
  const rank = r => r.k ? tierOf(r.k) : 8 + r.sub / 3;  // county divisions sit one under another inside the County band
  const yOf = r => !r.k ? padT + (8 - t0) * bh + ((r.sub * 16 + (r.pos || 8) - 1) / 47) * (bh - 6) + 3 : r.pos == null ? padT + (tierOf(r.k) - t0 + .5) * bh : padT + (tierOf(r.k) - t0) * bh + ((r.pos - 1) / Math.max(1, sizeOf(r.k) - 1)) * (bh - 6) + 3;
  const xs = L.length === 1 ? [padL + (W - padL - padR) / 2] : L.map((r, i) => padL + i * (W - padL - padR) / (L.length - 1));
  const bands = Array.from({ length: nT }, (_, i) => `<rect x="${padL - 4}" y="${padT + i * bh}" width="${W - padL + 4 - padR + 4}" height="${bh}" fill="${i % 2 ? "rgba(127,127,127,.06)" : "rgba(127,127,127,.13)"}"/><text x="${padL - 8}" y="${padT + i * bh + bh / 2 + 4}" text-anchor="end" font-size="10.5" fill="currentColor" opacity=".75">${["", "Premier", "First", "Second", "Third", "National", "Nat. N/S", "Regional", "County"][t0 + i]}</text>`).join("");
  const pts = L.map((r, i) => [xs[i], yOf(r)]);
  const path = pts.map(([x, y], i) => `${i && L[i].y === L[i - 1].y + 1 ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const won = new Set(L.filter(r => r.pos === 1 && !r.now).map(r => r.y));
  const dots = L.map((r, i) => `<circle cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="${won.has(r.y) ? 4.5 : 3}" fill="${won.has(r.y) ? "#c9a24a" : c.color || "currentColor"}" stroke="#fff" stroke-width="1"${r.now ? ' opacity=".55"' : ""}/>`).join("");
  const step = Math.max(1, Math.ceil(L.length / 6)), labels = L.map((r, i) => i % step && i !== L.length - 1 ? "" : `<text x="${xs[i].toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="9.5" fill="currentColor" opacity=".7">${String(r.y).slice(2)}–${String(r.y + 1).slice(2)}</text>`).join("");
  const chart = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;margin:6px 0 10px" role="img" aria-label="League position by season">${bands}<path d="${path}" fill="none" stroke="${c.color || "currentColor"}" stroke-width="2" stroke-linejoin="round"/>${dots}${labels}</svg>`;
  const cups = y => (c.trophies || []).filter(t => t[0] === y).map(t => t[1]);
  const rows = L.slice().reverse().map((r, i, A) => { const nx = A[i - 1], nT = nx ? tierOf(nx.k) : !r.now && !c.abroad && LEAGUES[c.lg] && r.y === G.year - 1 ? c.tier : null, mv = r.now ? 0 : nx ? rank(r) - rank(nx) : nT == null ? 0 : tierOf(r.k) - nT, tr = cups(r.y);
    return `<tr><td>${seasonLabel(r.y)}</td><td style="text-align:left;white-space:normal">${esc(nameOf(r))}${tr.length ? `<br><span class="small">🏆 ${tr.map(esc).join(", ")}</span>` : ""}</td><td class="num" style="white-space:nowrap">${r.pos != null ? (r.now ? `${ord(r.pos)}<span class="muted small"> now</span>` : ord(r.pos)) : "—"}${mv > 0 ? ' <span class="good">▲</span>' : mv < 0 ? ' <span class="bad">▼</span>' : ""}</td></tr>`; }).join("");
  const best = L.filter(r => r.pos != null && !r.now).sort((a, b) => tierOf(a.k) - tierOf(b.k) || a.pos - b.pos)[0], gaps = L.some((r, i) => i && r.y !== L[i - 1].y + 1);
  return `<h3 style="margin:14px 0 2px">Seasons <span class="small muted">${L.filter(r => !r.now).length} recorded${best ? ` · best: ${ord(best.pos)} in the ${esc(nameOf(best))}, ${seasonLabel(best.y)}` : ""}</span></h3>${story}
    <p class="small muted">Higher is better: each band is a division, and the dot's height its place in it. Gold dots: league titles. ▲ promoted, ▼ relegated.${gaps ? " A break in the line: seasons not on record." : ""}</p>${chart}
    <div class="tbl-wrap"><table><thead><tr><th>Season</th><th style="text-align:left">Division</th><th>Pos</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function clubHonoursHTML(c) {
  const T = c.trophies || []; if (!T.length) return `<p class="small muted" style="margin-top:10px"><b>Honours</b>: none yet</p>`;
  const LT = Object.fromEntries(Object.values(LEAGUES).map(L => [L.name, L.tier])), w = {};
  for (const [y, n] of T) (w[n] ||= []).push(y);
  const rows = Object.entries(w).sort(([a, x], [b, y]) => (LT[a] || 0) - (LT[b] || 0) || y.length - x.length || Math.max(...y) - Math.max(...x));
  return `<h3 style="margin:14px 0 6px">Honours <span class="small muted">${T.length} ${T.length === 1 ? "trophy" : "trophies"}</span></h3>`
    + rows.map(([n, ys]) => `<div class="row between small" style="margin:3px 0;gap:10px;flex-wrap:nowrap;align-items:flex-start"><span style="flex:none">🏆 ${esc(n)}${ys.length > 1 ? ` <b>×${ys.length}</b>` : ""}</span><span class="muted" style="text-align:right">${ys.sort((a, b) => a - b).map(seasonLabel).join(", ")}</span></div>`).join("");
}
function honoursByClub(T) {
  const LT = Object.fromEntries(Object.values(LEAGUES).map(L => [L.name, L.tier])), clubs = [];
  for (const t of T) { let g = clubs.find(x => x.n === t[2]); if (!g) clubs.push(g = { n: t[2], last: 0, w: {} }); g.last = Math.max(g.last, t[0]); (g.w[t[1]] ||= []).push(t[0]); }
  clubs.sort((a, b) => b.last - a.last);
  return clubs.map(g => { const rows = Object.entries(g.w).sort(([a, x], [b, y]) => (LT[a] || 0) - (LT[b] || 0) || Math.max(...y) - Math.max(...x));
    return `<p class="small" style="margin:10px 0 4px"><b>${esc(g.n)}</b> <span class="muted">${sum(rows, r => r[1].length)} ${sum(rows, r => r[1].length) === 1 ? "trophy" : "trophies"}</span></p>`
      + rows.map(([n, ys]) => `<div class="row between small" style="margin:3px 0;gap:10px;flex-wrap:nowrap"><span>🏆 ${esc(n)}${ys.length > 1 ? ` <b>×${ys.length}</b>` : ""}</span><span class="muted" style="text-align:right">${ys.sort((a, b) => a - b).map(seasonLabel).join(", ")}</span></div>`).join(""); }).join("");
}
