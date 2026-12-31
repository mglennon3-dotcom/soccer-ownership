/* The owner's office: every page and dialog. Actions are buttons with data-act; main.js routes them. */
"use strict";

const $ = s => document.querySelector(s);
let NAV_X = 0, MAST_COMPACT = false, PAGE = "home", SUB = {}, MARKET_F = { tab: "all", pos: "", arch: "", age: 40, fee: 0, wage: 0, min: 0, pmin: 0, lshare: 0, yrs: 0, int: "", lg: "", off: [] };
const eur = v => (v < 0 ? "−" : "") + "£" + (Math.abs(v) < 100 ? Math.abs(v).toFixed(2).replace(/\.00$/, "") : Math.round(Math.abs(v)).toLocaleString("en-GB"));
// Figures in boxes read with thousands commas ("300,000"); num() reads them back however they were typed.
const fmtNum = v => v === "" || v == null ? "" : Number(v).toLocaleString("en-GB", { maximumFractionDigits: 2 });
const num = el => Math.max(0, +String(el && el.value || "").replace(/[^0-9.]/g, "") || 0);
// A sensible step for a budget of this size: about a tenth of it, rounded.
const stepFor = v => { const t = Math.max(1000, v / 10), m = Math.pow(10, Math.floor(Math.log10(t))); return Math.round(t / m) * m; };
const big = v => Math.abs(v) < 1000 ? eur(v) : money(v);
const crest = (c, s = 22) => `<svg class="crest" width="${s}" height="${Math.round(s * 1.15)}" viewBox="0 0 20 23" aria-hidden="true"><path d="M1 1h18v9c0 6-4 10-9 12C5 20 1 16 1 10z" fill="${c.color}" stroke="${c.color2 || "var(--crest-edge)"}" stroke-width="${c.color2 ? 1.6 : 1}"/><text x="10" y="13" text-anchor="middle" font-size="6" font-weight="700" fill="#fff" font-family="sans-serif">${esc(c.short)}</text></svg>`;
const clubLink = c => `<button class="lnk" data-act="club" data-id="${c.id}">${esc(c.name)}</button>`;
// (1.2.598) where a player is, as a link to that club's card when he has one
const fromLink = p => p.club >= 0 && CL(p.club) ? `<button class="lnk" data-act="club" data-id="${p.club}">${esc(fromName(p))}</button>` : esc(fromName(p));
const bar = (v, max = 100) => `<span class="bar"><i style="width:${clamp(v / max * 100, 0, 100)}%"></i></span>`;
// (1.2.95) The colour goes by the number shown (out of 20), so the same number is always the same colour.
// (1.2.116) Twelve steps by the number shown (out of 20): reds and ambers at the bottom, greens through the middle, then
// teal, blue, purple and gold for world class.
const RBAND = [0, 1, 1, 2, 3, 4, 5, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 12];
const rcls = v => "rb" + RBAND[clamp(r20(v), 1, 20)];
// (1.2.118) Ratings and potentials written into inbox text ("rated 7", "potential 15–19", "rating now 11") get the same
// coloured badges. Runs on already-escaped text.
const rateWords = t => String(t).replace(/\b(rated|Rated|rating|Rating|potential|Potential)(\s+(?:now\s+|of\s+|about\s+)?)(\d{1,2})(?:[–-](\d{1,2}))?(?![\d%£k]|[.,]\d)/g,
  (m, w, sp, a, b) => +a > 20 || (b && +b > 20) ? m : `${w}${sp}${range20([+a, b ? +b : +a])}`);
// After a rating: "(was 6)", "up from 9", "down from 11"; and loan signings, "Name (W, 10) joins on loan" (the 10 is his rating).
const rateMore = t => t.replace(/(<\/span>\)?\s*\()was (\d{1,2})\)/g, (m, pre, n) => +n > 20 ? m : `${pre}was ${range20([+n, +n])})`)
  .replace(/\b(up|down) from (\d{1,2})(?![\d%£k]|[.,]\d)/g, (m, w, n) => +n > 20 ? m : `${w} from ${range20([+n, +n])}`)
  .replace(/\((GK|CB|FB|DM|CM|AM|W|ST), (\d{1,2})\)( joins on loan)/g, (m, pos, n, rest) => +n > 20 ? m : `(${pos}, ${range20([+n, +n])})${rest}`);
/* (1.2.480) Clubs and players named in inbox and news text become links (club or player card). The longest run of
   capitalised words that is a known name wins; your own players come first when two share a name, then the better one. */
let NAME_IX = null, NAME_KEY = "";
function nameIndex() {
  const key = `${G.year}:${G.phase}:${G.week}:${G.nextMsg}:${G.club}`; if (NAME_IX && NAME_KEY === key) return NAME_IX;
  const m = new Map(), score = p => (p.club === G.club ? 1e6 : 0) + (p.retired ? -1e6 : 0) + (p.ovr || 0);
  for (const p of Object.values(G.players)) { if (!p || !p.name) continue; const o = m.get(p.name); if (!o || (o.p && score(p) > score(o.p))) m.set(p.name, { p }); }
  for (const c of G.clubs) if (c && c.name && (!c.gone || c.abroad)) m.set(c.name, { c });
  NAME_KEY = key; return (NAME_IX = m);
}
const NAME_RUN = /[A-ZÀ-Þ][\p{L}'’\-]*(?: (?:[A-ZÀ-Þ][\p{L}'’\-]*|de|da|di|du|van|der|von|le|la|of|the|and|&amp;))*/gu;
function linkNames(h) {
  if (!G || !G.players) return h; const ix = nameIndex(); let inLink = 0;
  return h.split(/(<[^>]+>)/).map(seg => {
    if (seg[0] === "<") { if (/^<(button|a)\b/i.test(seg)) inLink++; else if (/^<\/(button|a)>/i.test(seg)) inLink = Math.max(0, inLink - 1); return seg; }
    if (inLink || !seg) return seg;
    return seg.replace(NAME_RUN, run => {
      const w = run.split(" "), out = []; let i = 0;
      while (i < w.length) { let hit = null, j = w.length;
        for (; j > i; j--) { let nm = w.slice(i, j).join(" ").replace(/&amp;/g, "&"), tail = "";
          const poss = nm.match(/(['’]s?)$/); if (!ix.has(nm) && poss) { tail = poss[1]; nm = nm.slice(0, -tail.length); }
          const e = ix.get(nm); if (e && (j - i > 1 || e.c)) { hit = { e, nm, tail }; break; } }
        if (!hit) { out.push(w[i]); i++; continue; }
        const { e, nm, tail } = hit;
        out.push(`<button class="lnk" data-act="${e.c ? "club" : "player"}" data-id="${e.c ? e.c.id : e.p.id}">${esc(nm)}</button>${tail}`); i = j; }
      return out.join(" "); });
  }).join("");
}
const escR = t => linkNames(rateMore(rateWords(esc(t))));
const rb = n => range20([n, n]);  // a single number out of 20, as a coloured badge
// A range already out of 20 (a retrain's estimate, say), coloured the same way.
const range20 = ([a, b]) => `<span class="ovr rb${RBAND[clamp(Math.round((a + b) / 2), 1, 20)]}">${a === b ? a : `${a}–${b}`}</span>`;
// Everything is shown out of 20 (see r20 in core.js).
// (1.2.333) Appearances as starts (subs).
const apS = (n, sb) => sb ? `${n - sb} (${sb})` : `${n}`;
const rating = v => `<span class="ovr ${rcls(v)}">${r20(v)}</span>`;
// A wonderkid is obvious to everyone: tagged wherever he appears.
const wkChip = p => isWonderkid(p) ? ' <span class="chip" style="background:var(--win, #2f9e5b);color:#fff" title="A wonderkid: a very high ceiling, already close to it, and growing fast">WONDERKID</span>' : "";
// Movement since the end of last season: an arrow beside the rating.
const ratingMove = p => { if (p.r0 == null) return ""; const d = r20(p.ovr) - p.r0; return d ? ` <span class="${d > 0 ? "good" : "bad"}" style="font-size:.8em" title="${d > 0 ? "Up" : "Down"} ${Math.abs(d)} since the end of last season (was ${p.r0})">${d > 0 ? "▲" : "▼"}</span>` : ""; };
const range = ([a, b]) => r20(a) === r20(b) ? rating(a) : `<span class="ovr ${rcls((a + b) / 2)}">${r20(a)}–${r20(b)}</span>`;
const favChip = (p, cid, short) => ({ 2: `<span class="chip rival r3" title="Club legend">${short ? "LEG" : "LEGEND"}</span>`, 1: `<span class="chip acad" title="Fan favourite">${short ? "FAV" : "FAN FAVOURITE"}</span>` })[favLevel(p, cid)] || "";
const exLine = s => s.ex ? `<p class="small">${isLegendOf(s, G.club) ? '<span class="chip rival r3">YOUR CLUB LEGEND</span> ' : s.ex.favOf.includes(G.club) ? '<span class="chip acad">YOUR FORMER FAVOURITE</span> ' : ""}Former ${POS_NAME[s.ex.pos].toLowerCase()}: best rating ${rb(r20(s.ex.peak))}, ${s.ex.apps} games, ${s.ex.goals} goals (${s.ex.clubs.map(esc).join(", ")})</p>` : "";
/* Sortable tables, as in Touchline Manager: tap a column heading to sort by it, tap again to reverse. Text columns start
   A-Z, numbers start highest first. cols: { k, l, v: row => sort value, f: row => cell html, r: right-aligned, left }. */
let SORTS = {};
function sortTable(id, cols, rows, opt = {}) {
  const st = SORTS[id] || opt.sort || null;
  if (st) { const col = cols.find(c => c.k === st.k); if (col && col.v) rows = rows.map(r => [col.v(r), r]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0) * st.d).map(x => x[1]); }
  const total = rows.length; if (opt.limit) rows = rows.slice(0, opt.limit);
  const fz = c => opt.freeze && opt.freeze.includes(c.k) ? ' class="frz"' : "";
  return `<div class="tbl-wrap"><table class="sq${opt.cls ? " " + opt.cls : ""}"><thead><tr>${cols.map(c => `<th${fz(c)}${c.left ? ' style="text-align:left"' : ""} ${st && st.k === c.k ? `aria-sort="${st.d > 0 ? "ascending" : "descending"}"` : ""}>${c.v ? `<button data-act="sort" data-v="${id}|${c.k}">${c.l}${st && st.k === c.k ? (st.d > 0 ? " ▲" : " ▼") : ""}</button>` : c.l}</th>`).join("")}</tr></thead><tbody>
    ${rows.map(r => `<tr${opt.row ? " " + opt.row(r) : ""}>${cols.map(c => `<td class="${c.r ? "num" : ""}${opt.freeze && opt.freeze.includes(c.k) ? " frz" : ""}"${c.left ? ' style="text-align:left"' : ""}>${c.f(r)}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${cols.length}" class="muted">${opt.empty || "Nothing to show."}</td></tr>`}</tbody></table></div>${opt.limit && total > opt.limit && !opt.quiet ? `<p class="small muted" style="margin-top:6px">Showing ${opt.limit} of ${total.toLocaleString("en-GB")}. Narrow the filters or sort to see others.</p>` : ""}`;
}
addEventListener("resize", () => { if (typeof freezeCols === "function") freezeCols(); });
const SORT_UP = ["name", "pos", "club", "nat", "ask", "div", "place", "owner"];  // columns that start A-Z (or by position)
const archChip = p => { const a = archRead(p); return a ? `<span class="chip hg" title="${esc(a[0] + ": " + a[2])}">${a[3]}</span>` : ""; };
const staff20 = v => `${bar(v)}${rb(s20(v))}`;  // directors and preferences: straight 1-20
const staffR20 = v => `${bar(staffEq(v))}${rb(sr20(v))}`;  // staff abilities: on the players' scale
const sumMovesHTML = S => (S.m || []).length ? `<br>${S.m.map(([l, a, b, arrowOnly]) => `<span style="white-space:nowrap">${esc(l)} ${arrowOnly ? "" : a + " "}<span class="${b > a ? "good" : "bad"}">${b > a ? "▲" : "▼"}</span>${arrowOnly ? "" : " " + b}</span>`).join(" · ")}` : "";
// (1.2.232) A summer story's move next to the number it moved: the rating, potential or an attribute.
const sumArrow = (p, l) => { const m = p.sum && p.sum.y === G.year && (p.sum.m || []).find(x => x[0] === l); if (!m) return "";
  const up = m[2] > m[1], d = m[3] ? "" : Math.abs(m[2] - m[1]); return ` <span class="${up ? "good" : "bad"} small" title="This summer">${up ? "▲" : "▼"}${d}</span>`; };
// (1.2.251) A manager's formation, green if it suits his style, red if it doesn't (plain if neutral).
const formHTML = (form, phil) => { const f = formStyle(form, phil); return f > 0 ? `<span class="good" title="Suits his style">${form}</span>` : f < 0 ? `<span class="bad" title="Doesn't suit his style">${form}</span>` : form; };
/* (1.2.251) A manager's likely side from your squad: the best-fitting XI in his formation, how the squad suits his style,
   and how the eleven fit together (chemistry) playing his way. */
function mgrXIHTML(s, flat) {
  const form = s.form || "4-4-2", xi = bestXI(my(), form), ch = archChem(xi.map((o, i) => ({ ...o, i })), s.phil);
  const sq = my().squad.map(P).filter(p => p && !p.acad && !(p.loan && p.loan.from === my().id)).map(p => ({ p }));
  const sg = v => v > .05 ? `<span class="good">+${v.toFixed(1)}</span>` : v < -.05 ? `<span class="bad">${v.toFixed(1)}</span>` : "level";
  const pos = FORM_XY[form] || FORM_XY["4-4-2"], pitch = `<div class="pitch" style="--club:${my().color};max-width:420px;margin:8px auto;aspect-ratio:68/112">${PITCH_LINES}${pitchSlots(xi, pos, xiSides(xi), ch)}</div>`;
  const head = `<b>Probable XI</b> in ${pr(s, "his")} ${formHTML(form, s.phil)} · chemistry: attack ${sg(ch.atk)}, defence ${sg(ch.def)}`;
  return `${flat ? `<div><p class="small">${head}</p>` : `<details style="margin:8px 0"><summary class="small">${head}</summary>`}
    <p class="small" style="margin:6px 0">Squad suits ${pr(s, "his")} style: ${fitText(styleFit(sq, s.phil))} · this XI: ${fitText(styleFit(xi, s.phil))} · formation ${formStyle(form, s.phil) > 0 ? '<span class="good">suits the style</span>' : formStyle(form, s.phil) < 0 ? '<span class="bad">doesn\'t suit the style</span>' : "neutral for the style"}</p>
    ${pitch}${xi.length < 11 ? `<p class="small bad">${11 - xi.length} place${xi.length < 10 ? "s" : ""} empty: not enough fit players for this shape.</p>` : ""}
    ${ch.good.slice(0, 4).map(t => `<p class="small"><span class="good">✓</span> ${esc(t)}</p>`).join("")}${ch.bad.slice(0, 4).map(t => `<p class="small"><span class="bad">✕</span> ${esc(t)}</p>`).join("")}
    <p class="small muted" style="margin-top:4px">${pr(s, "His")} best-fitting eleven from your fit players today, in their positions (out of 20). The ring round each shows how he'd fit: with the attackers, the midfielders and ${pr(s, "his")} style.</p>${flat ? "</div>" : "</details>"}`;
}
const attr20 = v => `${bar(v)}${rb(r20(v))}`;
const word = ([w, cls]) => `<span class="${cls}">${w}</span>`;
function toast(t) { const el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2600); }

/* ---------- start screen: the club you start with ---------- */
// The catchment line under region and setting.
// (1.2.167) Each place option names the catchment it would give, with the other two choices as they stand.
const sizeW = c => catchWord(c).replace(/^an? /, "").replace(" catchment", "") + " (" + Math.round(catchment(c) * 100) + "%)";
const areaOpts = (region, cur, loc = "sub") => `<option value="">Anywhere in the region · ${sizeW({ region, loc, area: "" })}</option>` + (AREAS[region] || []).map(a => `<option value="${esc(a[0])}" ${a[0] === cur ? "selected" : ""}>${esc(a[0])} · ${sizeW({ region, loc, area: a[0] })}</option>`).join("");
function placeSizes() {
  const r = $("#f-region"), a = $("#f-area"), l = $("#f-loc"); if (!r || !a || !l) return;
  for (const o of r.options) o.textContent = o.dataset.l + " · " + sizeW({ region: o.value, loc: l.value, area: "" });
  a.innerHTML = areaOpts(r.value, a.value, l.value);
  for (const o of l.options) o.textContent = LOCS[o.value].l + " · " + sizeW({ region: r.value, loc: o.value, area: a.value });
}
function startHint(region, loc, area) { const c = { region, loc, area }; return `<b>${esc(area || region)}, ${esc(LOCS[loc].l.toLowerCase())}: ${catchWord(c)}</b> <span class="muted">(${Math.round(catchment(c) * 100)}% of average). ${esc(LOCS[loc].d)}</span>`; }
const START_TIERS = [[7, "Regional League", "the bottom of the pyramid (the classic start)"], [6, "National Division North/South", "semi-professional, a step up"], [5, "National Division", "one step below the Football League"]];
const START_REP = { unknown: ["Unknown", "Nobody's heard of you yet."], local: ["A local name", "Known around town."], proud: ["Proud history", "Decades of tradition and a respected name."], giant: ["Fallen giant", "Once a big club: low down now, but a huge, loyal support waiting to come back."] };
const START_FANS = { small: "Small for the division", normal: "Normal", big: "Big for the division" };
const START_MIX = { bal: "Balanced", hard: "Hardcore", loyal: "Loyal", fair: "Fair-weather", comm: "Community" };
const START_AGE = { 0: "Brand new", 20: "20 years old", 50: "50 years old", 100: "A century old, crumbling" };
const START_LAYOUT = { seat: "All seated", mix: "Seats and terraces", terr: "Mostly terraces" };
const START_ROOM = { tight: "Tight (little room to grow)", some: "Some room", lots: "Plenty of room" };
const ROOM_K = { tight: 1.1, some: 1.6, lots: 3 };  // the site, as a multiple of the ground's capacity (newWorld)
/* (1.2.79) Room on the site, as places to grow beyond the capacity typed in: from none up to the biggest site there is.
   The choice is the extra places; a preset's tight/some/lots is a multiple of the capacity (ROOM_K). */
const ROOM_EXTRA = [0, 500, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 25000, 30000, 40000, 50000, 60000];
const roomExtra = (cap, v) => ROOM_K[v] ? Math.round(cap * (ROOM_K[v] - 1) / 500) * 500 : Math.max(0, +v || 0);
function roomSel(cap, want) { cap = clamp(cap, 300, 30000); const ex = ROOM_EXTRA.filter(e => cap + e <= SITE_MAX), near = ex.reduce((b, e) => Math.abs(e - want) < Math.abs(b - want) ? e : b, ex[0]);
  return ex.map(e => `<option value="${e}" ${e === near ? "selected" : ""}>${e ? `+${e.toLocaleString("en-GB")} places` : "No room to grow"} · a site for up to ${(cap + e).toLocaleString("en-GB")}</option>`).join(""); }
const START_PRESETS = {
  village: { l: "Village fairy tale", d: "A South West village club at the bottom, a tiny old ground and a small, loyal following.",
    v: { "f-region": "South West", "f-loc": "village", "f-tier": "7", "f-rep": "local", "f-fans": "small", "f-mix": "loyal", "f-own": "own", "f-gcap": "800", "f-gage": "100", "f-glay": "terr", "f-groom": "lots", "f-psize": "tight", "f-ptype": "grass", "f-founded": "1898" }, wealth: "local" },
  giant: { l: "Fallen giant", d: "An inner-city club in the National Division: a big, crumbling ground and a huge support waiting to come back.",
    v: { "f-region": "North West", "f-loc": "inner", "f-tier": "5", "f-rep": "giant", "f-fans": "big", "f-mix": "loyal", "f-own": "own", "f-gcap": "25000", "f-gage": "100", "f-glay": "mix", "f-groom": "some", "f-psize": "std", "f-ptype": "grass", "f-founded": "1885" }, wealth: "billion" },
  upstart: { l: "City upstart", d: "A brand-new London club at a retail park: a small modern ground, a huge catchment and no history at all.",
    v: { "f-region": "London", "f-loc": "retail", "f-tier": "7", "f-rep": "unknown", "f-fans": "normal", "f-mix": "fair", "f-own": "own", "f-gcap": "2000", "f-gage": "0", "f-glay": "seat", "f-groom": "lots", "f-psize": "wide", "f-ptype": "hybrid", "f-founded": "" }, wealth: "celebrity" },
  rescue: { l: "Fan-owned rescue", d: "The supporters' trust takes over its market-town club: an old ground, a proud name and very little money.",
    v: { "f-region": "East Midlands", "f-loc": "market", "f-tier": "6", "f-rep": "proud", "f-fans": "normal", "f-mix": "comm", "f-own": "own", "f-gcap": "4000", "f-gage": "50", "f-glay": "mix", "f-groom": "some", "f-psize": "std", "f-ptype": "grass", "f-founded": "1911" }, wealth: "trust" },
  // (1.2.228) Your own club, as you founded it (from your Lundy FC career): identity, ground, facilities, rules and vision.
  lundy: { l: "Lundy FC", d: "The Islanders, as you founded them: a South West island village club at the bottom, The Wharf, a new 1,500-seat ground, a local businessperson's money, academy only.",
    v: { "f-name": "Lundy FC", "f-town": "Lundy", "f-short": "LFC", "f-owner": "MG", "f-region": "South West", "f-area": "Lundy (island)", "f-loc": "village", "f-tier": "7", "f-founded": "1878", "f-nick": "The Islanders",
      "f-rep": "local", "f-fans": "small", "f-mix": "loyal", "f-own": "own", "f-gname": "The Wharf", "f-gcap": "1500", "f-gage": "0", "f-glay": "seat", "f-gstyle": "wall", "f-gshape": "box", "f-groom": "60000", "f-psize": "tight", "f-ptype": "grass",
      "f-ftrain": "0", "f-facad": "1", "f-famen": "1", "f-fsuites": "2", "f-fheat": "" },
    wealth: "local", color: "#1f2937", color2: "#c2410c", chk: { "f-acadonly": true, "f-nodrop": true, "f-acadfree": false, "f-cheappro": false }, feat: ["landmark", "safe"], vent: ["fanzone"],
    vision: { style: "press", recruit: "potential", pri: { results: 0, youth: 4, finance: 3, fans: 1, commercial: 1, facilities: 1 } } },
  // (1.2.357) Porthgwarra FC, as you set it up: Land's End, a brand-new 800-seat wall of a ground, a lifelong fan's money, academy only.
  porth: { l: "Porthgwarra FC", d: "The Seafarers: a Land's End village club at the bottom, World's End, a brand-new 800-seat ground on a huge site, a lifelong fan's savings, academy only.",
    v: { "f-name": "Porthgwarra FC", "f-town": "Porthgwarra", "f-short": "PFC", "f-owner": "MG", "f-region": "South West", "f-area": "Porthgwarra (Land's End)", "f-loc": "village", "f-tier": "7", "f-founded": "1898", "f-nick": "The Seafarers",
      "f-rep": "local", "f-fans": "small", "f-mix": "loyal", "f-own": "own", "f-gname": "World's End", "f-gcap": "800", "f-gage": "0", "f-glay": "seat", "f-gstyle": "wall", "f-gshape": "box", "f-groom": "60000", "f-psize": "tight", "f-ptype": "grass",
      "f-ftrain": "0", "f-facad": "1", "f-yrep": "", "f-famen": "", "f-fsuites": "2", "f-fheat": "" },
    wealth: "fan", color: "#1f4fc4", color2: "#ffffff", chk: { "f-acadonly": true, "f-nodrop": true, "f-acadfree": false, "f-cheappro": false }, feat: ["landmark", "safe"], vent: [],
    vision: { style: "any", recruit: "potential", pri: { results: 0, youth: 4, finance: 2, fans: 2, commercial: 1, facilities: 1 } } },
  custom: { l: "Custom", d: "Start from the classic blank club and set everything yourself.",
    v: { "f-region": "London", "f-loc": "sub", "f-tier": "7", "f-rep": "unknown", "f-fans": "normal", "f-mix": "bal", "f-own": "rent", "f-gcap": "", "f-gage": "20", "f-glay": "mix", "f-groom": "some", "f-psize": "std", "f-ptype": "grass", "f-founded": "" }, wealth: "wealthy" },
};
function startPanes() {
  const opt = (o, sel) => Object.entries(o).map(([k, v]) => `<option value="${k}" ${String(k) === String(sel) ? "selected" : ""}>${esc(Array.isArray(v) ? v[0] : v)}</option>`).join("");
  const S = {
    club: `<div class="form-grid">      <label>Club name<input id="f-name" maxlength="32" placeholder="e.g. Harwick Athletic"></label>
      <label>Town<input id="f-town" maxlength="20" placeholder="e.g. Harwick"></label>
      <label>Short name (up to 4 letters)<input id="f-short" maxlength="4" placeholder="HAR"></label>
      <label>Your name<input id="f-owner" maxlength="30" placeholder="Chair"></label>
    </div>
    <h3 style="margin:16px 0 8px">Colours</h3>
    <div class="swatches start-row" id="f-color">${CLUB_COLORS.map((c, i) => `<button style="background:${c}" data-v="${c}" aria-pressed="${i === 1}" aria-label="Colour ${i + 1}"></button>`).join("")}</div>
    <p class="small" style="margin:8px 0 4px">Second colour</p>
    <div class="swatches start-row" id="f-color2">${["#ffffff", "#111111", ...CLUB_COLORS].map((c, i) => `<button style="background:${c}" data-v="${c}" aria-pressed="${i === 0}" aria-label="Second colour ${i + 1}"></button>`).join("")}</div>
    <h3 style="margin:16px 0 8px">Club history</h3>
    <div class="form-grid"><label>Founded (year)<input id="f-founded" inputmode="numeric" maxlength="4" placeholder="${G ? G.year : 2025} (new)"></label>
      <label>Nickname<input id="f-nick" maxlength="24" placeholder="e.g. The Robins"></label></div>`,
    where: `    
    <div class="form-grid"><label>Where the club is<select id="f-region" data-act="fhint">${COUNTRY.ENG.regions.map(r => `<option value="${esc(r[0])}" data-l="${esc(r[0])} (${r[3] === "N" ? "North" : "South"})" ${r[0] === "London" ? "selected" : ""}>${esc(r[0])} (${r[3] === "N" ? "North" : "South"}) · ${sizeW({ region: r[0], loc: "sub", area: "" })}</option>`).join("")}</select></label>
      <label>Area<select id="f-area" data-act="fhint">${areaOpts("London", "")}</select></label>
      <label>Setting<select id="f-loc" data-act="fhint">${Object.entries(LOCS).map(([k, L]) => `<option value="${k}" ${k === "sub" ? "selected" : ""}>${esc(L.l)} · ${sizeW({ region: "London", loc: k, area: "" })}</option>`).join("")}</select></label></div>
    <p class="small" id="f-hint" style="margin-top:6px">${startHint("London", "sub")}</p>
    <details class="small muted" style="margin-top:4px"><summary>What these mean</summary><p>The region sets your local derbies, away trips and which players count as local lads; the area, if you pick one, how far away the rest of the country is, and the land prices and catchment there. The two together set your catchment: how big a support the club can grow, and how fast, as well as land prices, crowds and atmosphere.</p></details>`,
    owner: `    <h3 style="margin:0 0 8px">Who owns the club</h3>
    <div class="pick-cards start-presets" id="f-wealth">${Object.entries(WEALTH).map(([k, w]) => `<button class="pick-card" data-v="${k}" aria-pressed="${k === "wealthy"}"><b>${w.l}</b><span class="num">${money(w.amt)}</span><small>${w.d}</small></button>`).join("")}</div>`,
    vision: `${visionCard(START_V, true)}`,
    squad: `    <h3 style="margin:0 0 8px">Starting division</h3>
    <label><select id="f-tier">${START_TIERS.map(([t, l, d]) => `<option value="${t}">${esc(l)}: ${esc(d)}</option>`).join("")}</select></label>
    <p class="small muted" style="margin-top:4px">Higher up, the squad you inherit is better and wages, crowds and prices are bigger: you'll want a bigger fortune.</p>
    <h3 style="margin:16px 0 8px">The squad</h3>
    <label>Squad built for<select id="f-build"><option value="">Any style (a mix of players)</option>${Object.entries(STYLES).map(([k, S]) => `<option value="${k}">${esc(S.l)}: ${esc((S.d.split(". ")[1] || "").replace(/\.$/, "").toLowerCase())}</option>`).join("")}</select></label>
    <p class="small muted" style="margin-top:4px" >Every player you start with suits that style. Hire a manager who plays it.</p>`,
    rules: `
    <label class="small" style="display:block;margin-bottom:6px"><input type="checkbox" id="f-acadonly"> <b>Academy only</b>: no signings, loans or free agents. You play with the squad you start with and the players your own academy brings through. There's no head of recruitment; you hire a head of medical instead, and the manager handles bids and contracts. Your club starts with an academy: 12 boys come through each summer, and 6 more halfway through your first season.</label>
    <label class="small" style="display:block;margin:0 0 6px 22px"><input type="checkbox" id="f-acadfree"> <b>Free academy</b> (academy only): no academy upkeep for the whole career. Without it, you pay the academy's upkeep like any club.</label>
    <label class="small" style="display:block;margin:0 0 6px 22px"><input type="checkbox" id="f-cheappro"> <b>Cheap first contracts</b> (academy only): your academy graduates sign their first pro deal for £20 a week for 3 years, and that pay holds even once the club goes full-time. Without it, they sign for the going rate.</label>
    <label class="small" style="display:block"><input type="checkbox" id="f-nodrop"> <b>No relegation from the bottom division</b>: finish last in the lowest division and you stay up.</label>`,
    fans: `    <label>Starting reputation<select id="f-rep">${opt(START_REP, "unknown")}</select></label>
    <details class="small muted" style="margin-top:4px"><summary>What these mean</summary><p>${Object.values(START_REP).map(([l, d]) => `<b>${esc(l)}:</b> ${esc(d)}`).join(" ")}</p></details>
    <h3 style="margin:14px 0 8px">Supporters</h3>
    <div class="form-grid"><label>Starting fan base<select id="f-fans">${opt(START_FANS, "normal")}</select></label>
      <label>The kind of support<select id="f-mix">${opt(START_MIX, "bal")}</select></label></div>`,
    ground: `    <h3 style="margin:0 0 8px">The ground</h3>
    <label>Own a ground, or rent one<select id="f-own"><option value="rent">Rent (no ground of your own yet: the classic start)</option><option value="own">Own a ground</option></select></label>
    <div class="form-grid" style="margin-top:8px"><label>Ground name<input id="f-gname" maxlength="30" placeholder="e.g. Harwick Park"></label>
      <label>Capacity<input id="f-gcap" data-act="froom" inputmode="numeric" maxlength="6" placeholder="1,500"></label>
      <label>Age<select id="f-gage">${opt(START_AGE, 20)}</select></label>
      <label>Stands<select id="f-glay">${opt(START_LAYOUT, "mix")}</select></label>
      <label>Stand style<select id="f-gstyle">${opt(Object.fromEntries(Object.entries(STAND_STYLES).map(([k, St]) => [k, St.l])), "std")}</select></label>
      <label>Shape<select id="f-gshape">${opt(Object.fromEntries(Object.entries(GROUND_SHAPES).map(([k, Sh]) => [k, Sh.l])), "classic")}</select></label>
      <label>Room on the site<select id="f-groom">${roomSel(1500, 1000)}</select></label>
      <label>Pitch size<select id="f-psize">${opt(Object.fromEntries(Object.entries(PSIZE).map(([k, P]) => [k, `${P.l} (${P.dim})`])), "std")}</select></label>
      <label>Surface<select id="f-ptype">${opt({ grass: "Natural grass", hybrid: "Hybrid grass" }, "grass")}</select></label></div>
    <p class="small" style="margin:8px 0 4px">Signature features</p>
    <div class="row" style="flex-wrap:wrap;gap:4px 14px">${Object.entries(FEATURES).map(([k, F]) => `<label class="small" style="display:flex;gap:6px;align-items:center" title="${esc(F.d)}"><input type="checkbox" class="f-gfeat" value="${k}">${esc(F.l)}</label>`).join("")}</div>
    <details class="small muted" style="margin-top:4px"><summary>What these mean</summary><p>${Object.values(STAND_STYLES).map(St => `<b>${esc(St.s)}:</b> ${esc(St.d)}`).join(" ")} ${Object.values(GROUND_SHAPES).map(Sh => `<b>${esc(Sh.l.split(":")[0])}:</b> ${esc(Sh.d)}`).join(" ")} ${Object.values(FEATURES).map(F => `<b>${esc(F.l)}:</b> ${esc(F.d)}`).join(" ")}</p>
    <p>Only used if you own a ground. Terraces are closed in the top two divisions. An old ground has character but costs more to keep up and wants rebuilding sooner.</p></details>`,
    facil: `
    <div class="form-grid"><label>Training ground<select id="f-ftrain">${TRAIN_DESC.map((d, i) => `<option value="${i}" ${i === 0 ? "selected" : ""}>Level ${i}: ${esc(d)}</option>`).join("")}</select></label>
      <label>Academy<select id="f-facad">${ACAD_DESC.map((d, i) => `<option value="${i}" ${i === 0 ? "selected" : ""}>Level ${i}: ${esc(d)}</option>`).join("")}</select></label>
      <label>Academy reputation<select id="f-yrep">${YREP_OPTS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join("")}</select></label>
      <label>Ground facilities<select id="f-famen"><option value="">As the ground's age suggests</option>${[1, 2, 3, 4, 5].map(i => `<option value="${i}">Level ${i} of 5</option>`).join("")}</select></label>
      <label>Executive suites<input id="f-fsuites" inputmode="numeric" maxlength="4" placeholder="0"></label>
      <label>Undersoil heating<select id="f-fheat"><option value="">No</option><option value="1">Yes</option></select></label></div>
    <p class="small" style="margin:8px 0 4px">Beyond match days</p>
    <div class="row" style="flex-wrap:wrap;gap:4px 14px">${Object.entries(VENTURES).map(([k, V]) => `<label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" class="f-fvent" value="${k}">${esc(V.l)}</label>`).join("")}</div>
    <details class="small muted" style="margin-top:4px"><summary>What these mean</summary><p>The training ground and academy apply either way. Ground facilities, suites (one per 250 places), heating and the extras need a ground of your own, and each extra its usual requirements (a megastore needs the club shop and 10,000 places, a hotel 15,000, tours 5,000, a conference centre ground facilities of level 2 or more). Better facilities cost more to run.</p></details>`,
    presets: `    <div class="pick-cards start-presets">${Object.entries(START_PRESETS).map(([k, P]) => `<button class="pick-card" data-act="preset" data-k="${k}"><b>${esc(P.l)}</b><small>${esc(P.d)}</small></button>`).join("")}</div>
    <p class="small muted" style="margin-top:4px">Swipe for more. A preset fills in every tab; change anything you like afterwards. Or skip this and set it up yourself.</p>`,
  };
  return S;
}
// (1.2.425) The start form in tabs. Every pane is in the page (only one shown), so Found reads them all.
const START_TABS = [["presets", "Quick start"], ["club", "Club"], ["where", "Where"], ["owner", "Owner"], ["vision", "Vision"], ["squad", "Squad"], ["rules", "Rules"], ["fans", "Fans"], ["ground", "Ground"], ["facil", "Facilities"]];
function renderStart(saves) {
  $("#app").innerHTML = `<div class="wrap gut"><div class="hero"><p class="eyebrow">The Owner's Box <span style="opacity:.7">· version ${VERSION}</span></p><h1>Build a club <span>from nothing</span></h1>
    <p>You own a brand-new football club at the bottom of the pyramid. Hire the people who run it, set the prices and budgets, find sponsors,
    build a ground, and grow it — season by season — toward the Premier Division. You don't pick the team. You pick who picks the team.</p></div>
    ${saves.length ? `<section class="card" style="margin-bottom:16px"><div class="card-h"><h2>Continue</h2></div><div class="stack">${saves.map(s => `<div class="row between"><div><b>${esc(s.name)}</b> <span class="muted small">${esc(s.info)}</span>${s.wins ? s.wins.split("\n").map((l, i) => `<br><span class="small ${l.startsWith("🏆") ? "save-wins" : "muted"}">${esc(l)}</span>`).join("") : ""}</div><div class="row"><button class="btn primary" data-act="load" data-id="${s.id}">Continue</button><button class="btn sm danger" data-act="delsave" data-id="${s.id}">Delete</button></div></div>`).join("")}</div></section>` : ""}
    <section class="card"><div class="card-h"><h2>Found a new club</h2></div>
    ${(S => `    <div class="chips start-tabs" style="margin:0 0 12px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none">${START_TABS.map(([k, l], i) => `<button data-act="fstab" data-k="${k}" aria-pressed="${i === 0}">${l}</button>`).join("")}</div>
    ${START_TABS.map(([k], i) => `<div class="start-pane" data-pane="${k}"${i ? " hidden" : ""}>${S[k]}</div>`).join("")}`)(startPanes())}

    <div class="row" style="margin-top:18px"><button class="btn primary" data-act="found">Found the club</button><span class="muted small">Building the leagues takes a few seconds.</span></div>
    </section><p class="muted small" style="margin:18px 0">All clubs, players and staff are fictional.</p></div>`;
}

/* ---------- masthead ---------- */
const PAGES = [["home", "Office"], ["owner", "Owner"], ["squad", "Squad"], ["tactics", "Tactics"], ["staff", "Staff"], ["fin", "Finances"], ["comm", "Commercial"], ["fac", "Facilities"], ["board", "Board"], ["net", "Network"], ["league", "Table"], ["market", "Market"], ["moves", "Activity"], ["rivals", "Rivals"], ["hist", "History"]];
/* (1.2.632) Between clubs: the season goes on, with fewer tabs (nothing of a club of your own). */
const IDLE_PAGES = [["home", "Office"], ["buy", "Clubs for sale"], ["league", "Table"], ["moves", "Activity"], ["hist", "History"], ["owner", "Owner"]];
function mastIdle() {
  const n = ((G.appr || {}).list || []).filter(a => CL(a.id) && !CL(a.id).gone).length;
  return `<header class="mast${MAST_COMPACT ? " compact" : ""}" style="--club:#3a4250"><div class="wrap gut"><div class="mast-in">
    <div class="ident row"><div><p class="eyebrow" style="color:var(--board-muted)">${phaseText()}</p><h1 style="font-size:24px">Between clubs</h1></div></div>
    <div class="mast-r"><dl class="kpis">
      <div><dt>Your fortune</dt><dd>${money(G.owner.wealth)}</dd></div>
      <div><dt>Clubs owned</dt><dd>${(G.career || []).length}</dd></div>
      <div><dt>Approaches</dt><dd>${n}</dd></div></dl>
      <div class="playbtn"><button data-act="adv" data-n="1">Continue</button><button data-act="advmenu" aria-label="More">▾</button></div></div></div>
    <nav class="tabs">${IDLE_PAGES.map(([k, l]) => `<button data-act="page" data-p="${k}" ${PAGE === k ? 'aria-current="page"' : ""}>${l}${k === "buy" && n ? `<span class="dot">${n}</span>` : ""}</button>`).join("")}</nav>
  </div></header>`;
}
function pgIdleHome() {
  const last = (G.career || []).slice(-1)[0], c = last && CL(last.id);
  return `<div class="grid2"><div class="stack">
    <section class="card"><div class="card-h"><h2>Between clubs</h2></div>
      <p class="lead">${last ? `You sold ${c ? clubLink(c) : esc(last.club)} to ${esc(last.by || "new owners")} for ${money(last.sold)}.` : "You don't own a club at the moment."}</p>
      <p class="small muted">The season carries on without you: follow the tables, the transfers and the news, and buy a club whenever you're ready. Owners who want out and supporters' groups looking for a rescuer come to you now and then; their offers last about two months.</p>
      <div class="row" style="margin-top:10px"><button class="btn primary" data-act="page" data-p="buy">See the clubs for sale</button></div></section>
    ${apprCard()}
  </div><div class="stack">
    ${inboxCard()}
    <section class="card"><div class="card-h"><h2>News</h2></div><ul class="news">${G.news.slice(0, 25).map(n => `<li class="${n.hi ? "hi" : ""}">${escR(n.t)}<small>${n.y} · ${n.w}</small></li>`).join("")}</ul></section>
  </div></div>`;
}
function renderIdle() {
  if (!IDLE_PAGES.some(([k]) => k === PAGE)) PAGE = "home";
  const f = { home: pgIdleHome, buy: () => buyScreen(true), league: pgComps, moves: pgMoves, hist: pgHist, owner: pgOwner }[PAGE];
  let body; try { body = f(); } catch (e) { console.error("idle page", PAGE, e); body = `<section class="card"><p class="muted">This page isn't available between clubs.</p></section>`; }
  const y = scrollY, nav = document.querySelector("nav.tabs"); if (nav && nav.offsetParent) NAV_X = nav.scrollLeft;
  $("#app").innerHTML = mastIdle() + `<main class="wrap gut page">${body}</main>`;
  const nav2 = document.querySelector("nav.tabs"); if (nav2) nav2.scrollLeft = NAV_X;
  try { autoLink($("#app")); } catch (e) { console.error("autoLink", e); } autoSort(); freezeCols();
  if (typeof floatHead === "function") floatHead(true);
  const max = Math.max(0, document.documentElement.scrollHeight - innerHeight); scrollTo(0, Math.min(y, max));
}
function phaseText() {
  if (G.phase === "summer") return `${seasonLabel(G.year)} pre-season · week ${G.week + 1} of ${SUMMER_WEEKS} · transfer window open${SUMMER_WEEKS - G.week <= 2 ? ` (closes ${SUMMER_WEEKS - G.week === 1 ? "this week" : "next week"})` : ""}`;
  if (G.phase === "playoffs") return `${seasonLabel(G.year)} · play-offs`;
  const jl = JAN[JAN.length - 1] - G.week;
  return `${seasonLabel(G.year)} · week ${G.week + 1} of ${SEASON_WEEKS}${windowOpen() ? ` · January window open (${jl === 0 ? "closes this week" : jl === 1 ? "closes next week" : `${jl + 1} weeks left`})` : G.week < JAN[0] && JAN[0] - G.week <= 2 ? ` · January window opens ${JAN[0] - G.week === 1 ? "next week" : "in 2 weeks"}` : ""}`;
}
function mast() {
  const c = my(), pos = G.phase === "summer" ? null : posOf(c.lg, c.id), dec = openDecisions().length;
  return `<header class="mast${MAST_COMPACT ? " compact" : ""}" style="--club:${c.color}"><div class="wrap gut"><div class="mast-in">
    <div class="ident row">${crest(c, 30)}<div><p class="eyebrow" style="color:var(--board-muted)">${phaseText()}</p><h1 style="font-size:24px">${esc(c.name)}</h1></div></div>
    <div class="mast-r"><dl class="kpis">
      <div><dt>Club cash</dt><dd class="${c.cash < 0 ? "bad" : ""}">${money(c.cash)}</dd></div>
      <div><dt>Your fortune</dt><dd>${money(G.owner.wealth)}</dd></div>
      <div><dt>${LEAGUES[c.lg].name}</dt><dd>${pos ? ord(pos) : "—"}</dd></div>
      <div><dt>Fans</dt><dd>${c.fans.toLocaleString("en-GB")}</dd></div></dl>
      <div class="playbtn"><button data-act="adv" data-n="1">Continue</button><button data-act="advmenu" aria-label="More">▾</button></div></div></div>
    <nav class="tabs">${PAGES.map(([k, l]) => `<button data-act="page" data-p="${k}" ${PAGE === k || (PAGE === "hire" && k === "staff") ? 'aria-current="page"' : ""}>${l}${k === "home" && dec ? `<span class="dot">${dec}</span>` : ""}</button>`).join("")}</nav></div></header>`;
}
function render() {
  if (!G) return;
  if (G.club == null) return renderIdle();
  const body = { home: pgHome, squad: pgSquadPage, stats: pgSquadPage, staff: pgStaff, fin: pgFin, comm: pgComm, fac: pgFac, league: pgComps, market: pgMarket, hist: pgHist, board: pgBoard, net: pgNet, rivals: pgRivals, tactics: pgTactics, owner: pgOwner, hire: pgHire, moves: pgMoves }[PAGE]();
  if (G.ended) { $("#app").innerHTML = endScreen(); return; }
  // The section tabs keep their sideways scroll across redraws, so tapping a tab doesn't snap the bar back to the start.
  // (Only a visible bar records it: iOS reports 0 while the compact masthead hides it.)
  const y = scrollY, nav = document.querySelector("nav.tabs"); if (nav && nav.offsetParent) NAV_X = nav.scrollLeft;
  $("#app").innerHTML = mast() + `<main class="wrap gut page">${body}</main>`;
  /* (1.2.548) a run-in timeline opens at this week's game */
  for (const t of document.querySelectorAll(".runin")) { const n = t.querySelector(".now") || t.lastElementChild; if (n) t.scrollLeft = Math.max(0, n.offsetLeft - t.offsetLeft - 8); }
  const nav2 = document.querySelector("nav.tabs"); if (nav2) nav2.scrollLeft = NAV_X;
  if ((G.fwQ || []).length) setTimeout(fireworksNext, 300);  /* (1.2.555) */
  try { autoLink($("#app")); } catch (e) { console.error("autoLink", e); } autoSort(); freezeCols();
  if (typeof floatHead === "function") floatHead(true);
  // (1.2.113) If the page got shorter (building work hides the stands list, say), land on a real position: iPhones
  // otherwise misplace taps until you scroll. A nudge on the next frame makes Safari line its taps up again.
  const max = Math.max(0, document.documentElement.scrollHeight - innerHeight), to = Math.min(y, max); scrollTo(0, to);
  if (y > max) requestAnimationFrame(() => { scrollTo(0, to + 1); scrollTo(0, to); });
}
// Frozen table columns (class frz) stay put when the table scrolls sideways: each sits just right of the ones before it.
function freezeCols() {
  for (const t of document.querySelectorAll("table.sq")) {
    const hs = [...t.querySelectorAll("thead th")]; let x = 0;
    hs.forEach((th, i) => { if (!th.classList.contains("frz")) return; const left = x + "px"; th.style.left = left; for (const r of t.tBodies[0] ? t.tBodies[0].rows : []) if (r.cells[i]) r.cells[i].style.left = left; x += th.offsetWidth;
      if (!hs[i + 1] || !hs[i + 1].classList.contains("frz")) { th.classList.add("frz-end"); for (const r of t.tBodies[0] ? t.tBodies[0].rows : []) if (r.cells[i]) r.cells[i].classList.add("frz-end"); } });
  }
}

/* ---------- Office (home) ---------- */
function checklist() {
  const c = my(), out = [];
  if (c.emb) out.push([`Transfer embargo: free agents and your academy only, no fees or loans, until the debts are cleared (${money(embDebt(c))} to go${G.year > c.emb.y && G.phase !== "summer" ? "" : ", and not before next summer's window has closed"}).`, "fin"]);
  if (!staffOf("manager")) out.push(["Hire a manager. Until you do, the club captain picks the team.", "staff"]);
  if (G.acadOnly) { if (!staffOf("med")) out.push(["Hire a head of medical. Without one, injuries come more often and last longer.", "staff"]); }
  else if (!staffOf("recruit")) out.push(["Hire a head of recruitment. Nobody is signing players for you.", "staff"]);
  if (c.fac.acad.lvl && !staffOf("youth")) out.push(["Hire a youth manager to run the academy.", "staff"]);
  if (!c.fac.acad.lvl && !c.fac.acad.build) out.push(["There's no academy: no youth players will come through.", "fac"]);
  if (c.offers.length) out.push([`${new Set(c.offers.map(o => o.slot)).size} sponsorship slot${new Set(c.offers.map(o => o.slot)).size > 1 ? "s have" : " has"} offers waiting.`, "comm"]);
  { const d = G.tierPxDue; if (G.phase === "summer" && d && d.y === G.year && !d.done) out.push([`${d.up ? "Promoted" : "Relegated"} to the ${TIER_NAME[c.tier]}: reset your ticket prices for the new division (you charge ${eur(c.prices.ticket)}, the going rate is about ${eur(ticketRef(c))}).`, "fin"]); }  /* (1.2.538) */
  for (const s of Object.values(c.staff).filter(s => s && s.expiring)) out.push([`${s.name}'s contract has run out: renew or replace.`, "staff"]);
  { const n = unsetList(c).length; if (n >= MEET_MIN && !meetWait()) out.push([`${n} players are unsettled: you could hold a team meeting (Tactics, under the substitutes).`, "tactics"]); }
  if (wageBill(c) > c.budget.wages) out.push([`The wage bill (${money(wageBill(c))}) is over the wage budget (${money(c.budget.wages)}).`, "fin"]);
  // A small ground is a financial handicap: when it keeps selling out, fans (and their money) are being turned away.
  const recent = (c.att || []).slice(-5), full = recent.filter(a => a >= capacity(c)).length;
  if (recent.length >= 3 && full >= 3) out.push([`${full} of your last ${recent.length} home games sold out. A bigger ground would earn more at the gate and the bar.`, "fac"]);
  if (c.fac.stadium.own && c.fac.stadium.pitch < 50 && !c.fac.stadium.relay) out.push(["The pitch is in poor condition.", "fac"]);
  if (c.cash < 0) out.push([`The club is overdrawn (${money(c.cash)}).`, "fin"]);
  // Pre-season: weeks still without a friendly (fewer than two in all and the side starts the season rusty).
  if (G.phase === "summer") { const free = freeWeeks().length, have = (G.friendlies || []).length;
    if (free) out.push([`${free} pre-season week${free > 1 ? "s have" : " has"} no friendly yet${have < 2 ? `: with fewer than two, the side starts the season rusty` : ""}. Arrange them on Table → Pre-season.`, "league"]); }
  return out;
}
/* (1.2.353) A player's average match rating this season (all his games), shaded: good from 7, poor below 6.2. */
const avgRt = p => p && p.s && p.s.x && p.s.x[12] ? p.s.x[11] / p.s.x[12] : null;
const rtCell = (p, d = 2) => { const v = avgRt(p); return v == null ? `<span class="muted">—</span>` : `<span class="${v >= 7 ? "good" : v < 6.2 ? "bad" : ""}" title="Average match rating this season, ${p.s.x[12]} game${p.s.x[12] > 1 ? "s" : ""}">${v.toFixed(d)}</span>`; };
/* (1.2.353) Special seasons: two or more trophies in one season (a domestic double, a treble and so on), from the
   club's whole history; those before you took over are marked.
   (1.2.454) Also: a promotion nobody tipped (the squad looked like a side well outside the promotion places, or, for
   seasons before that was recorded, one that finished in the bottom half the year before), and a cup won as a massive
   underdog (two divisions or more below the competition's top sides). Your seasons only for these two.
   (1.2.455) And the season a new ground opened. */
const promoSpots = lg => { const L = LEAGUES[lg]; return L ? Math.max(L.auto || 0, L.po ? L.po[1] : 0, 1) : 1; };
function specialSeasons(c) {
  const LN = new Set(Object.values(LEAGUES).map(L => L.name)), CN = new Set(Object.values(CUP_DEF).map(D => D.name)), EN = new Set(Object.values(CONT).map(D => D.name)), by = {};
  for (const [y, n] of c.trophies || []) (by[y] ||= []).push(n);
  const out = Object.entries(by).filter(([, T]) => T.length >= 2).map(([y, T]) => { const L = T.some(n => LN.has(n)), C = T.filter(n => CN.has(n)).length, E = T.filter(n => EN.has(n)).length;
    const name = L && C >= 2 && E ? (C >= 3 ? "The quintuple" : "The quadruple") : L && C && E ? "The treble" : L && C >= 3 ? "Domestic clean sweep" : L && C === 2 ? "Domestic treble" : L && C ? "Domestic double"
      : L && E ? "League and European double" : C >= 2 && E ? "Cup treble" : C && E ? "Cup and European double" : C >= 3 ? "Cup treble" : C === 2 ? "Domestic cup double" : `${T.length} trophies`;
    return { y: +y, name, T, ic: "🏆" }; });
  // (1.2.472) A European trophy is special on its own (a season with two or more trophies is already listed above).
  for (const [y, T] of Object.entries(by)) if (T.length === 1 && EN.has(T[0])) out.push({ y: +y, name: T[0] === CONT.CC.name ? "Champions of Europe" : "European glory", T: [`${T[0]} winners`], ic: "🌍" });
  if (isMine(c)) {
    const H = (G.history || []).filter(h => h.club === c.name), at = y => H.find(h => h.y === y);
    // A promotion nobody saw coming.
    for (const h of H) { if (!h.up) continue; const spots = promoSpots(h.lg), prev = at(h.y - 1);
      const why = h.exp ? (h.exp >= spots + 4 ? `tipped to finish ${ORD(h.exp)}` : null) : prev && prev.tier === h.tier && prev.size && prev.pos > prev.size / 2 ? `${ORD(prev.pos)} the season before` : null;
      if (why) out.push({ y: h.y, name: h.pos === 1 ? "Champions from nowhere" : "Promotion against the odds", T: [`${LEAGUES[h.lg] ? LEAGUES[h.lg].name : "League"}: ${ORD(h.pos)}${h.pos > (LEAGUES[h.lg] || {}).auto ? " (via the play-offs)" : ""}`, why], ic: "📈" }); }
    // (1.2.455) A new home: each ground the club opened (a new build, a move, or a rebuild in place).
    { const S = c.fac.stadium, G0 = [...(S.hist || []).map(h => ({ y: h.from, name: h.name, cap: h.cap })), ...(S.own && S.opened != null ? [{ y: S.opened, name: S.name, cap: S.cap }] : [])];
      for (const g of G0) if (g.y != null && g.y >= (c.founded || 0) && !(g.y === c.founded && !(S.hist || []).length && g.y < ownFrom(c)))
        out.push({ y: g.y, name: "A new home", T: [`${g.name} opens`, `${(g.cap || 0).toLocaleString("en-GB")} capacity`], ic: "🏟️" }); }
    // A cup won as a massive underdog.
    for (const [y, n] of c.trophies || []) { const D = Object.values(CUP_DEF).find(D => D.name === n), h = at(y); if (!D || !h) continue;
      const gap = h.tier - Math.min(...D.tiers); if (gap < 2) continue; const b = (c.cupBeat || []).find(x => x.y === y && x.cup === n);
      out.push({ y, name: gap >= 4 ? "The greatest cup shock" : gap >= 3 ? "A famous cup shock" : "Cup giant-killers", T: [`${n} winners from the ${TIER_NAME[h.tier] || `tier ${h.tier}`}`, ...(b && b.bt < h.tier ? [`beat ${b.name} (${TIER_NAME[b.bt] || `tier ${b.bt}`}) on the way`] : [])], ic: "⚔️" }); }
  }
  return out.sort((a, b) => b.y - a.y);
}
function specialSeasonsCard(c) {
  const S = specialSeasons(c), from = ownFrom(c);
  return `<section class="card"><div class="card-h"><h3>Special seasons</h3><span class="small muted">${S.length ? `${S.length} in the club's history` : ""}</span></div>
    ${S.length ? S.map(x => `<div style="padding:4px 0"><div class="row between"><b>${x.ic} ${x.name}</b><span class="small muted">${seasonLabel(x.y)}${x.y < from ? " · before you" : ""}</span></div><p class="small muted">${x.T.map(esc).join(" · ")}</p></div>`).join("")
      : `<p class="small muted">None yet: win a European trophy, or two trophies in the same season, go up when nobody tipped you, win a cup as a massive underdog, or open a new ground.</p>`}</section>`;
}
/* (1.2.402) This season's club form: the hidden good or bad year every club has (a crisis at worst), plus a new
   manager's first weeks. Points on the match model, on both attack and defence. */
function clubFormLine(c) {
  const sf = c.sf || 0, b = c.bounce > 0 ? Math.round(15 * (c.bounceS || 1)) / 10 : 0, ra = c.rally && c.rally.y === G.year && G.phase !== "summer" ? c.rally.v : 0, v = Math.round((sf + b + ra) * 10) / 10;
  const [l, k] = v <= -5 ? ["in crisis", "bad"] : v <= -2 ? ["poor", "warn"] : v < 2 ? ["normal", ""] : ["flying", "good"];
  const why = c.sfWhy || (c.crisis && c.crisis.why);
  return `<p class="small" style="margin-top:6px">Club form this season: <b class="${k}">${l}</b> <span class="muted">(${v > 0 ? "+" : ""}${v} on attack and defence${why && (sf <= -4 || why === "the winning feeling" || why === "a trophy hangover") ? `: ${esc(why)}` : ""}${b ? `; the new manager's first weeks: ${b > 0 ? "+" : ""}${b}${c.bounceWhy ? `, ${esc(c.bounceWhy)}` : ""}` : ""}${ra ? `; the run-in rally: +${ra}` : ""}. Most seasons it's within ±2.)</span>${campOK(c) ? ` <button class="btn sm" data-act="camp" style="margin-left:4px">Training camp (${money(campCost(c))})</button>` : c.camp === G.year ? ` <span class="muted">· Training camp done this season.</span>` : ""}</p>`;
}
function pgHome() {
  const c = my(), nf = nextFixture(), last = (G.myRes || []).slice(-6).reverse(), todo = checklist();
  const fx = nf ? `<p class="lead">${nf.h === c.id ? "Home" : "Away"} to ${clubLink(CL(nf.h === c.id ? nf.a : nf.h))} <span class="muted">· week ${nf.w + 1}</span></p>` : G.phase === "summer" ? `<p class="lead">Pre-season. The first league game is in ${SUMMER_WEEKS - G.week} week${SUMMER_WEEKS - G.week > 1 ? "s" : ""}.</p>` : G.phase === "playoffs" ? (() => { const m = myPlayoff(); if (!m) return `<p class="lead">The regular season is over: the play-offs are being played.</p>`;
      const opp = id => clubLink(CL(id === G.club ? (m.h === G.club ? m.a : m.h) : id));
      return m.stage === "semi" ? `<p class="lead">${LEAGUES[m.k].name} play-off semi-final: ${m.h === G.club ? "home to" : "away to"} ${opp(G.club)}</p><p class="small muted">One game; extra time and penalties if level. The winners go to the final at a neutral ground.</p>`
        : m.stage === "final" ? `<p class="lead">${LEAGUES[m.k].name} play-off final v ${opp(G.club)}</p><p class="small muted">At a neutral ground. The winners are promoted.</p>`
        : `<p class="lead">Out of the play-offs: beaten in the semi-final by ${clubLink(CL(m.opp))}.</p>`; })() : `<p class="lead">No more league games this season.</p>`;
  const xi = pickXI(c), fit = styleFit(xi, mgr().phil);
  // Anything waiting on your decision (a bid, a choice) puts the inbox first; otherwise it sits further down.
  sweepBids(); const act = G.inbox.some(x => !x.done && (x.type === "bid" || x.type === "war" || x.type === "race" || x.type === "choice") && (x.type === "choice" || G.players[x.pid]))
    || G.inbox.some(x => !x.done && !x.seen && x.age < 2);  // anything new in the inbox (a signing, a trophy, a record...) brings it to the top of the page too
  // Tabs keep the page short: today (what's next, the table, what needs you), the team, the club, and the news.
  // Anything waiting on your decision sits above the tabs whichever is open.
  /* (1.2.578) In the off-season, what needs your attention goes at the top of the page, above the inbox. */
  const todoCard = todo.length ? `<section class="card"><div class="card-h"><h2>Needs your attention</h2></div><ul class="todo">${todo.map(([t, p]) => `<li><button class="lnk" data-act="page" data-p="${p}">${esc(t)}</button></li>`).join("")}</ul></section>` : "";
  const tab = SUB.office || "today", TABS = [["today", "Today"], ["team", "Team"], ["club", "Club"], ["news", "News"]];
  const tabs = `<div class="chips" style="margin-bottom:14px">${TABS.map(([k, l]) => `<button data-act="sub" data-k="office" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join("")}</div>`;
  const panes = {
    today: () => `<div class="grid2"><div class="stack">
    <section class="card"><div class="card-h"><h2>Next up</h2><span class="muted small">${esc(mgr().name)} · ${STYLES[mgr().phil].l} · ${mgr().form}</span></div>${fx}
      ${myCupTie().map(({ k, K, t }) => `<p>${CUP_DEF[k].name} ${K.name.toLowerCase()}: ${t.h === G.club ? "home to" : "away to"} ${clubLink(CL(t.h === G.club ? t.a : t.h))} <span class="muted small">· week ${CUP_DEF[k].weeks[K.round] + 1}</span></p>`).join("")}
      ${Object.values(G.cont || {}).filter(K => K.teams.includes(G.club) && K.win == null).map(K => { const D = CONT[K.key], md = CONT_GROUP_WEEKS.findIndex(w => w >= G.week);
        if (K.md < 6 && md >= 0) { const g = K.groups.findIndex(x => x.includes(G.club)), pair = GROUP_MD[md].map(([i, j]) => [K.groups[g][i], K.groups[g][j]]).find(p => p.includes(G.club)); return `<p>${D.name}, Group ${"ABCDEFGH"[g]}: ${pair[0] === G.club ? "home to" : "away to"} ${clubLink(CL(pair[0] === G.club ? pair[1] : pair[0]))} <span class="muted small">· week ${CONT_GROUP_WEEKS[md] + 1}</span></p>`; }
        const R = K.ko[K.round], t = R && R.ties.find(t => (t.h === G.club || t.a === G.club) && t.w == null); return t ? `<p>${D.name} ${R.n.toLowerCase()}: v ${clubLink(CL(t.h === G.club ? t.a : t.h))} <span class="muted small">· week${R.n === "Final" ? "" : "s"} ${CONT_KO[K.round].w.map(w => w + 1).join(" & ")}</span></p>` : ""; }).join("")}
      ${weatherLine()}
      <p class="small muted" style="margin-top:6px">This XI suits the manager's style: ${fitText(fit)} · Team rating ${rb(r20(avg(xi.map(o => roleRating(o.p, o.slot)))))} (division typical ${rb(r20(TIER_LVL[c.tier]))}) · Morale ${Math.round(c.morale)}</p>${clubFormLine(c)}</section>
    ${positionCard(c)}
    ${compCards(c, true)}
  </div><div class="stack">
    ${G.phase === "summer" ? "" : todoCard}
    ${act ? "" : inboxCard()}
    ${G.phase === "summer" && !(G.obj && G.obj.y === G.year) ? objectivesCard() : ""}
  </div></div>`,
    team: () => `<div class="grid2"><div class="stack">
    ${performersCard(c)}
    ${compCards(c)}
    <section class="card"><div class="card-h"><h2>Results</h2><button class="lnk small" data-act="page" data-p="league">All results</button></div>${last.length ? resultsList(last) : `<p class="muted">No games yet.</p>`}</section>
  </div><div class="stack">
    ${needsCard(c)}
  </div></div>`,
    club: () => `<div class="grid2"><div class="stack">
    ${specialSeasonsCard(c)}
    <section class="card"><div class="card-h"><h3>The club</h3></div><dl class="ledger">
      <dt>Supporters</dt><dd>${c.fans.toLocaleString("en-GB")} · ${word(moodWord(c.mood))}</dd>
      <dt>Ground</dt><dd>${capacity(c).toLocaleString("en-GB")}${atHome(c) ? "" : " (rented)"}</dd>
      <dt>Season tickets</dt><dd>${stHolders(c) ? `${stHolders(c).toLocaleString("en-GB")} sold` : G.phase === "summer" ? `on sale (~${stDemand(c).toLocaleString("en-GB")})` : "none"}</dd>
      <dt>Training ground</dt><dd>Level ${c.fac.train.lvl}</dd><dt>Academy</dt><dd>Level ${c.fac.acad.lvl}</dd>
      <dt>Academy reputation</dt><dd>${(w => w ? `<span class="${w[1]}">${esc(w[0])}</span>` : `<span class="muted">None yet</span>`)(pedigreeWord(c))}${(v => Math.abs(v) >= .05 ? ` · ${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(1)} potential` : "")(youthPedigree(c))} <button class="lnk small" data-act="page" data-p="fac" data-sk="fac" data-sv="acad">more</button></dd>
      <dt>Wage bill</dt><dd>${money(wageBill(c))} / ${money(c.budget.wages)}</dd>
      <dt>Season so far</dt><dd class="${ledgerIncome(c.fin) - ledgerCosts(c.fin) < 0 ? "bad" : "good"}">${money(ledgerIncome(c.fin) - ledgerCosts(c.fin))}</dd>
      ${c.tier <= 4 ? (() => { const f = c.fin, inc = ledgerIncome(f), r = spendRolling(c, inc - (ledgerCosts(f) - f.build - (f.pitch || 0) - f.acad), inc); return `<dt>Spending rule</dt><dd class="${r.ratio > SPEND_LIMIT ? "bad" : r.ratio > SPEND_LIMIT - .1 ? "warn" : "good"}" title="Losses over three seasons may not pass 35% of income. Stadium, training ground and academy spending don't count.">${Math.round(r.ratio * 100)}% of income lost so far (limit 35%)</dd>`; })() : ""}
      ${c.tier === 1 ? (() => { const r = plRatio(c), red = plRed(c); return `<dt>Squad cost ratio</dt><dd class="${r > red ? "bad" : r > PL_GREEN ? "warn" : "good"}" title="Wages plus transfer fees spread over contracts, against this season's agreed revenue (${money(plRevOf(c))}) plus net income from sales. Over 85% (Green): a levy at the season's end and a smaller allowance next season. Over the Red threshold in March: points off.">${Math.round(r * 100)}% (Green 85%, Red ${Math.round(red * 100)}%)</dd>${ssrBound(c) ? `<dt>Spending limit</dt><dd class="bad">No fee your sales don't cover (sustainability tests)</dd>` : ""}`; })() : ""}
      ${c.tier >= 2 && c.tier <= 4 ? (() => { const f = c.fin, inc = ledgerIncome(f), rev = inc + (c.tier >= 3 ? (f.equity || 0) + Math.max(0, f.invest || 0) : 0), r = ((f.wages || 0) + (f.amort || 0)) / Math.max(1, rev), L = SCR_LIMIT[c.tier], u = inEurope(c) ? ((f.wages || 0) + (f.amort || 0)) / Math.max(1, inc) : null;
        return `<dt>Squad cost rule</dt><dd class="${r > L ? "bad" : r > L - .08 ? "warn" : "good"}" title="Wages plus transfer fees spread over contracts, against revenue${c.tier >= 3 ? " (your own money counts)" : ""}. Break it and you're docked points and can't pay a fee next season.">${Math.round(r * 100)}% of revenue on players so far (limit ${Math.round(L * 100)}%)</dd>${u != null ? `<dt>UEFA squad cost rule</dt><dd class="${u > UEFA_SCR ? "bad" : u > UEFA_SCR - .08 ? "warn" : "good"}" title="UEFA's own rule for clubs in Europe: no owner money counts. A fine the first time, a ban from Europe the second within three years.">${Math.round(u * 100)}% (limit 70%)</dd>` : ""}`; })() : ""}${c.scrBan === G.year ? `<dt>Transfer fees</dt><dd class="bad">Barred this season (squad cost rule)</dd>` : ""}</dl></section>
    ${supportersCard(c)}
    ${derbiesCard(false)}
    ${G.obj && G.obj.y === G.year ? `<section class="card"><div class="card-h"><h3>Targets</h3><button class="lnk small" data-act="page" data-p="board">Board</button></div>${Object.keys(OBJ).filter(k => G.obj[k] && G.obj[k] !== "none").map(k => `<p class="small">${objLabel(k)}: ${objText(k, G.obj[k])}</p>`).join("") || "<p class='small muted'>None set.</p>"}</section>` : ""}
    <section class="card"><div class="card-h"><h3>Your staff</h3><button class="lnk small" data-act="page" data-p="staff">Staff</button></div>${staffRoles().map(r => { const s = staffOf(r); return `<div class="row between small" style="padding:4px 0"><span>${ROLES_STAFF[r].l}</span><span>${s ? `${esc(s.name)} · ${word(trustWord(s.trust))}` : `<span class="warn">Vacant</span>`}</span></div>`; }).join("")}</section>
  </div></div>`,
    news: () => `<div class="stack">
    <section class="card"><div class="card-h"><h2>News</h2></div><ul class="news">${G.news.slice(0, 25).map(n => `<li class="${n.hi ? "hi" : ""}">${escR(n.t)}<small>${n.y} · ${n.w}</small></li>`).join("")}</ul></section>
  </div>`,
  };
  return `${newSignCard()}${G.phase === "summer" && todoCard ? `<div style="margin-bottom:14px">${todoCard}</div>` : ""}${act ? `<div style="margin-bottom:14px">${inboxCard(true)}</div>` : ""}${tabs}${(panes[tab] || panes.today)()}`;
}
/* New signings made for you, at the top of the Office page until you've seen them: the deal and the player. */
function newSignCard() {
  const L = (G.newSign || []).filter(x => G.players[x.pid]); if (!L.length) return "";
  const c = my(), xi = new Set(pickXI(c).map(o => o.p.id)), BY = { recruit: "your head of recruitment", suggestion: "your head of recruitment, on your suggestion", "first refusal": "first refusal from a feeder", partner: "a partner club deal", emergency: "an emergency signing", you: "you" };
  return `<section class="card" style="margin-bottom:14px;border-left:4px solid var(--accent)"><div class="card-h"><h2>New signing${L.length > 1 ? "s" : ""}${L.every(x => x.loan) ? (L.length > 1 ? " (loans)" : " (loan)") : ""}</h2><button class="btn sm" data-act="signseen">Got it</button></div><div class="stack">${L.map(x => { const p = G.players[x.pid], est = ovrEstimate(p), arch = archetypeOf(p), starts = xi.has(p.id), pos = c.squad.map(P).filter(q => q.pos === p.pos && !q.acad && q.id !== p.id).sort((a, b) => b.ovr - a.ovr)[0];
    const fromLg = x.fromId != null && CL(x.fromId) ? (CL(x.fromId).abroad ? COUNTRY[CL(x.fromId).country].name : LEAGUES[CL(x.fromId).lg].name) : "";
    const by = x.rec && (x.by === "recruit" || x.by === "suggestion") ? `${esc(x.rec)}${x.by === "suggestion" ? ", on your suggestion" : ""}` : esc(BY[x.by] || x.by);
    return `<div class="signcard"><div class="row between" style="align-items:baseline"><span><span class="pos">${p.pos}</span> <button class="lnk" data-act="player" data-id="${p.id}"><b>${esc(p.name)}</b></button>${wkChip(p)}</span><span class="small muted">${esc(x.w)}</span></div>
      <p class="small muted" style="margin:2px 0 8px">${POS_NAME[p.pos]}${arch ? ` · ${esc(arch[0])}` : ""} · ${p.age} · ${esc(NAT_NAME[p.nat] || p.nat)}</p>
      <div class="signtiles"><div><span>Rating</span>${range(est)}</div><div><span>Potential</span>${range(potEstimate(p))}</div><div><span>Value</span><b>${money(valueOf(p))}</b></div></div>
      ${x.loan ? `<p class="small" style="margin-top:8px"><b>On loan</b> from ${esc(x.from)}${fromLg ? ` <span class="muted">(${esc(fromLg)})</span>` : ""} until the end of the season</p>
      <p class="small">You pay <b>${Math.round(x.loan.share * 100)}%</b> of his wages: <b>${pw(x.wage)}</b></p>` : `<p class="small" style="margin-top:8px"><b>${x.fee ? money(x.fee) : "Free transfer"}</b> from ${esc(x.from)}${fromLg ? ` <span class="muted">(${esc(fromLg)})</span>` : ""}</p>
      <p class="small"><b>${pw(x.wage)}</b> · ${p.yrs}-year contract</p>`}${x.keen ? `<p class="small good">${esc(keenLine(x.keen))}</p>` : ""}${x.lift && LIFT[x.lift] ? `<p class="small good">${LIFT[x.lift][1]}</p>` : x.home ? `<p class="small good">${x.home === 3 ? LIFT.legend[1] : x.home === 2 ? LIFT.fav[1] : LIFT.old[1]}</p>` : ""}
      <p class="small">${x.statL || "Last season"}: ${x.lastApp} games, ${x.lastG} goal${x.lastG === 1 ? "" : "s"}, ${x.lastA} assist${x.lastA === 1 ? "" : "s"}</p>
      <p class="small muted">${x.loan ? "Loan arranged" : "Signed"} by ${by}</p>
      <p class="small" style="margin-top:4px">${starts ? `<span class="good">Straight into the first team</span>` : pos ? `Behind ${esc(pos.name)} (${rb(r20(pos.ovr))}) for now` : "Squad player"}</p></div>`; }).join("")}</div></section>`;
}
const fitWord = f => f >= .35 ? "great fit" : f >= .1 ? "good fit" : f > -.1 ? "average" : f > -.35 ? "poor fit" : "very poor";
const fitText = f => f >= .35 ? `<span class="good">great</span>` : f >= .1 ? `<span class="good">good</span>` : f > -.1 ? "average" : f > -.35 ? `<span class="warn">poor</span>` : `<span class="bad">very poor</span>`;
// The player's position at the head of an inbox card about him (bids, loan offers, requests).
const posHead = p => p ? `<span class="pos">${p.pos}</span> ` : "";
/* (1.2.490) The big reports (season review, development report, season preview) stay near the top of the inbox, after
   anything to decide, until dismissed or about ten weeks old: the summer's flood of news used to push them out of sight. */
const REPORT_T = new Set(["review", "devReport", "preview", "lgReview", "forum"]);
function inboxCard(urgent) {
  sweepBids();
  // Decisions first, then recent news items.
  const m = G.inbox.filter(x => !x.done && !x.seen && (x.type === "bid" || x.type === "war" || x.type === "race" || x.type === "choice" || x.age < 4 || (REPORT_T.has(x.type) && x.age < 10))).sort((a, b) => (b.type === "war" ? 2 : b.type === "bid" || b.type === "choice" ? 1 : REPORT_T.has(b.type) ? .5 : 0) - (a.type === "war" ? 2 : a.type === "bid" || a.type === "choice" ? 1 : REPORT_T.has(a.type) ? .5 : 0)).slice(0, 8);
  if (!m.length) return "";
  const n = m.filter(x => x.type === "bid" || x.type === "war" || x.type === "race" || x.type === "choice").length;
  return `<section class="card summary"><div class="card-h"><h2>Inbox</h2><span class="row" style="gap:6px;align-items:center">${m.length > n + 1 ? `<button class="lnk small" data-act="msgseen" data-id="all">Dismiss all</button>` : ""}${urgent ? n ? `<span class="chip req">${n} to decide</span>` : `<span class="chip xi">New</span>` : ""}</span></div><div class="stack">${m.map(x => {
    if (x.type === "race") return raceHTML(x);
    if (x.type === "choice") return choiceHTML(x);
    if (x.type === "bid") { const p = G.players[x.pid]; if (!p || bidGone(x)) return ""; const s = staffOf(G.acadOnly ? "manager" : "recruit");
      return `<div class="decision"><div><b>${posHead(p)}${escR(x.title)}</b></div>${myPlayerLine(p)}${x.pre ? `<p class="small warn">The window is shut: accept and he stays with you until it opens, then joins them.</p>` : ""}<p class="small">${POS_NAME[p.pos]}, ${p.age}. Valued at about ${money(valueOf(p))}. ${s ? esc(s.name) : "Your staff"} advise${s ? "s" : ""} you to <b>${x.rec}</b>. ${x.deadline ? "<b>Deadline day:</b> answer it before you continue." : x.reminded ? "Answer it this week, or it's turned down." : "If you don't answer it within two weeks, it's turned down."}${x.keen && !staysPut(p) ? ` <b>${esc(p.name.split(" ")[0])} wants the move:</b> ${p.dealY !== G.year && !x.dealTried && !noTalk(x, p, CL(x.club)) ? "offer him a better contract and he may sign it; turn it down without one" : "turn it down"} and he'll be unsettled for a while, and may hand in a transfer request.` : ` <span class="muted">${esc(p.name.split(" ")[0])} is happy where he is: turning it down won't bother him.</span>`}</p>
        ${s && !x.final ? `<p class="small muted" style="margin-top:4px">${esc(s.name)} reckons they'd go to about ${money(feeRound(negGuess(bidMax(x), x.rd ??= normal(), .2)))} (${negWord()}).</p>` : ""}
        <div class="row" style="margin-top:6px;flex-wrap:nowrap"><span class="money-in"><span>£</span><input type="text" inputmode="decimal" class="num-in" id="ctr${x.id}" value="${fmtNum(Math.round(Math.max(x.amt * 1.25, valueOf(p)) / 1000) * 1000)}" aria-label="Counter-offer"></span><button class="btn sm" data-act="bidctr" data-id="${x.id}" ${x.final ? "disabled" : ""}>Counter</button></div><div class="row" style="margin-top:6px"><button class="btn sm" data-act="bidctr" data-so="1" data-id="${x.id}" ${x.final ? "disabled" : ""} title="They weigh a sell-on as about ${Math.round(SELL_ON.cut * 100)}% off the fee">Counter with a ${Math.round(SELL_ON.pct * 100)}% sell-on</button></div>
        ${BID_SAY && BID_SAY.id === x.id ? `<p class="small warn" style="margin-top:4px">${esc(BID_SAY.t)}</p>` : x.final ? `<p class="small muted" style="margin-top:4px">They say this is their final offer.</p>` : ""}
        <div class="row" style="margin-top:6px"><button class="btn sm" data-act="bid" data-id="${x.id}" data-v="1">Accept</button><button class="btn sm" data-act="bid" data-id="${x.id}" data-v="3" title="${Math.round(SELL_ON.cut * 100)}% less now, ${Math.round(SELL_ON.pct * 100)}% of his next transfer fee">Accept with a ${Math.round(SELL_ON.pct * 100)}% sell-on (${money(Math.max(1000, feeRound(x.amt * (1 - SELL_ON.cut))))} now)</button><button class="btn sm" data-act="bid" data-id="${x.id}" data-v="0">Reject</button>${x.keen && !staysPut(p) && p.dealY !== G.year && !x.dealTried && noTalk(x, p, CL(x.club)) ? `<span class="small muted">He won't discuss a new contract: he wants the move.</span>` : x.keen && !staysPut(p) && p.dealY !== G.year && !x.dealTried ? `<button class="btn sm" data-act="bid" data-id="${x.id}" data-v="2">Reject and offer a new deal (${pw(newDealWage(p))}, about ${Math.round(dealChance(p, CL(x.club)) * 100)}% he signs)</button>` : x.dealTried ? `<span class="small muted">He turned down your new deal.</span>` : ""}<button class="btn sm" data-act="player" data-id="${p.id}">View player</button>${depthBtn(p)}</div></div>`; }
    if (x.type === "war") { const p = G.players[x.pid]; if (!p || bidGone(x)) return ""; const T = warTop(x);
      return `<div class="decision"><div><b>${posHead(p)}${escR(x.title)}</b></div>${myPlayerLine(p)}<p class="small">${POS_NAME[p.pos]}, ${p.age}, valued at about ${money(valueOf(p))}. You accepted an offer, and now others want him too. ${x.deadline ? "<b>Deadline day:</b> decide before you continue." : "If you don't decide within two weeks, the bids are turned down and he stays."}</p>
        ${x.bids.map(b => `<div class="row between small" style="padding:2px 0"><span>${esc(clubLabel(CL(b.id)))}</span><b class="num ${b === T ? "good" : ""}">${b.out ? '<span class="muted">dropped out</span>' : money(b.amt)}</b></div>`).join("")}
        <div class="row" style="margin-top:6px"><button class="btn sm primary" data-act="war" data-id="${x.id}" data-v="sell">Sell to ${esc(CL(T.id).name)} for ${money(T.amt)}</button>${x.final ? "" : `<button class="btn sm" data-act="war" data-id="${x.id}" data-v="raise">Ask for best and final offers</button>`}<button class="btn sm" data-act="war" data-id="${x.id}" data-v="keep">Keep him</button></div></div>`; }
    if (x.type === "ach") { const T = praiseTargets(x), done = x.praised || {};
      const rows = T.map(o => done[o.t] ? `<p class="small muted">${esc(o.l)}: congratulated ${PRAISE_HOW[done[o.t]]}.</p>` : `<div class="row" style="gap:6px;align-items:center;margin-top:4px;flex-wrap:wrap"><span class="small" style="min-width:90px">Congratulate ${esc(o.l)}</span><button class="btn sm" data-act="praise" data-id="${x.id}" data-t="${o.t}" data-how="private">Privately</button><button class="btn sm" data-act="praise" data-id="${x.id}" data-t="${o.t}" data-how="press">In the press</button></div>`).join("");
      return `<div class="decision"><div><b>${posHead(x.who && x.who.pid != null && G.players[x.who.pid])}${escR(x.title)}</b></div><p class="small">${escR(x.body || "")}</p>${rows}${(x.praiseSay || []).map(t => `<p class="small good">${esc(t)}</p>`).join("")}<div class="row" style="margin-top:6px">${x.who && x.who.pid != null && G.players[x.who.pid] ? `<button class="btn sm" data-act="player" data-id="${x.who.pid}">View</button>` : ""}<button class="btn sm" data-act="msgseen" data-id="${x.id}">Dismiss</button></div></div>`; }
    if (x.type === "devReport") return devReportHTML(x);
    if (x.type === "preview") return previewHTML(x);
    if (x.type === "forum") return forumHTML(x);
    if (x.type === "lgReview") return lgReviewHTML(x);
    if (x.type === "objectives" && !x.rows) oldObjRows(x);  // a report written before reports were laid out
    return `<div class="decision"><div><b>${posHead(x.pid && G.players[x.pid])}${escR(x.dm ? dmTitle(x) : x.title)}</b></div>${x.dm ? dmHTML(x) : x.rows ? msgRows(x) : `<p class="small">${escR(x.body || "")}</p>`}${x.acadNew && G.players[x.pid] && G.players[x.pid].club === G.club ? myPlayerLine(G.players[x.pid]) : ""}<div class="row" style="margin-top:6px">${x.recap && x.my === G.year && (G.myRes || [])[x.mrep] ? `<button class="btn sm" data-act="matchrep" data-i="${x.mrep}">Match report</button>` : ""}${x.go ? `<button class="btn sm" data-act="page" data-p="${x.go}"${x.goSk ? ` data-sk="${x.goSk}" data-sv="${x.goSv}"` : ""}>${esc(x.goL || "Go")}</button>` : ""}${/should move up your depth chart/.test(x.title || "") && !x.dm ? /* (1.2.517) a button to each position it names */ Object.keys(G.depth || {}).filter(r => (x.body || "").includes(roleName(r) + ":")).map(r => `<button class="btn sm" data-act="depthgo" data-role="${r}">${esc(roleName(r))} depth chart</button>`).join("") : ""}${/^Long-term injury/.test(x.title || "") ? `<button class="btn sm" data-act="page" data-p="tactics" data-sk="tactics" data-sv="depth">Depth chart</button>` : ""}${x.pid && G.players[x.pid] ? `<button class="btn sm" data-act="player" data-id="${x.pid}">View</button>` : ""}<button class="btn sm" data-act="msgseen" data-id="${x.id}">Dismiss</button></div></div>`;
  }).join("")}</div></section>`;
}
// Competing for a player (1.2.60): everyone's bid, what the player thinks of each, and a week to improve yours.
function raceHTML(x) {
  const p = G.players[x.pid]; if (!p) return ""; const from = p.club >= 0 ? CL(p.club) : null, mine = playerAppeal(p, x.wage), pr = prefsOf(p, P_FACTORS);
  const lean = s => s > .08 ? ["keen", "good"] : s > 0 ? ["interested", ""] : ["unconvinced", "warn"];
  const rows = [`<div class="row between small" style="padding:3px 0"><span><b>${esc(my().name)}</b> (you)</span><span class="num">${from ? money(x.fee) + " · " : ""}${pw(x.wage)} · ${word(lean(mine.score - mine.pr.thr))}</span></div>`]
    .concat(x.rivals.map(r => { const cl = CL(r.club); return `<div class="row between small" style="padding:3px 0"><span>${crest(cl, 14)} ${esc(clubLabel(cl))}</span><span class="num">${from ? money(r.fee) + " · " : ""}${pw(r.wage)} · ${word(lean(aiAppeal(p, cl, r.wage)))}</span></div>`; }));
  return `<div class="decision"><div><b>${posHead(p)}${escR(x.title)}</b></div>${theirPlayerLine ? theirPlayerLine(p) : ""}
    <p class="small">${from ? `${esc(from.name)} will look at every bid close to the best fee; then ${esc(p.name.split(" ")[0])} chooses.` : `He's a free agent: he'll choose.`} He cares most about ${pr.top.map(k => (P_FACTORS.find(f => f[0] === k) || [k, k])[1].toLowerCase()).join(" and ")}. It's decided at the end of next week.</p>${rows.join("")}
    <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">${from ? `<label class="small">Fee £ <input type="text" inputmode="decimal" class="num-in" id="rf${x.id}" value="${fmtNum(x.fee)}" style="width:7em"></label>` : `<input type="hidden" id="rf${x.id}" value="0">`}<label class="small">Wage £/wk <input type="text" inputmode="decimal" class="num-in" id="rw${x.id}" value="${fmtNum(Math.round(x.wage / 52))}" style="width:5.5em"></label>
      <button class="btn sm" data-act="race" data-id="${x.id}" data-v="raise">Improve offer</button><button class="btn sm" data-act="race" data-id="${x.id}" data-v="now">Let them decide now</button><button class="btn sm danger" data-act="race" data-id="${x.id}" data-v="out">Pull out</button><button class="btn sm" data-act="player" data-id="${p.id}">View player</button></div></div>`;
}
function resultsList(rs) {
  return `<ul class="results">${rs.map(r => { const o = CL(r.opp), mine = r.ev.filter(e => (e.side === 0) === (r.home || (r.comp === "PO" && !r.home && false)));
    const sc = r.ev.filter(e => r.home ? e.side === 0 : e.side === 1).map(e => esc(e.g.split(" ").slice(1).join(" ") || e.g) + " " + e.m + "'").join(", ");
    return `<li><span class="res ${r.res}">${r.res}</span> <button class="lnk num" data-act="matchrep" data-i="${G.myRes.indexOf(r)}" title="Match report"><b>${r.gf}–${r.ga}</b></button>${r.pens ? " (pens)" : ""} ${r.home ? "v" : "at"} ${clubLink(o)} <span class="muted small">${r.label ? esc(r.label) : r.comp === "F" ? "Friendly" : r.comp === "PO" ? "Play-off" : "Wk " + (r.w + 1)}${r.crowd ? " · crowd " + r.crowd.toLocaleString("en-GB") : ""}${sc ? " · " + sc : ""}${r.plan ? ` · <span class="good">set up to play ${esc(STYLES[r.plan].l.toLowerCase())}</span>` : ""}</span></li>`; }).join("")}</ul>`;
}
function miniTable(k) {
  const t = table(k), i = t.findIndex(r => r.id === G.club), from = clamp(i - 3, 0, Math.max(0, t.length - 8));
  return tableHTML(k, t.slice(from, from + 8), from, true);
}
function tableHTML(k, rows, off = 0, compact) {
  const L = LEAGUES[k], n = G.leagues[k].clubs.length;
  // Zones: promotion, play-offs and relegation; in the Premier Division the European places instead of promotion (top
  // four the Champions Cup, 5th and 6th the Continental Shield, 7th too unless the National Cup winners are outside the top six).
  const top = L.tier === 1 && G.foreign && G.foreign.length, nc = G.cups && G.cups.NC && G.cups.NC.win, t6 = top ? table(k).slice(0, 6).map(r => r.id) : [];
  const cs7 = top && !(nc != null && !t6.includes(nc));
  const zone = i => top && i < 4 ? "z-cc" : top && (i < 6 || (i === 6 && cs7)) ? "z-cs" : i < L.auto ? "z-up" : L.po && i + 1 >= L.po[0] && i + 1 <= L.po[1] ? "z-po" : i >= n - L.down ? "z-down" : "";
  const key = [top ? ["cc", "Champions Cup"] : null, top ? ["cs", cs7 ? "Continental Shield (7th unless the National Cup winners finish outside the top six)" : "Continental Shield"] : null, L.auto ? ["up", "Promoted"] : null, L.po ? ["po", "Play-offs"] : null, L.down ? ["down", L.tier === 7 ? "Drop out of the pyramid" : "Relegated"] : null].filter(Boolean);
  const legend = `<div class="zone-key small">${key.map(([z, l]) => `<span><i class="zk-${z}"></i>${l}</span>`).join("")}</div>`;
  return `<div class="tbl-wrap"><table class="lg"><thead><tr><th>#</th><th style="text-align:left">Club</th><th>P</th>${compact ? "" : "<th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th>"}<th>GD</th><th>Pts</th>${compact ? "" : "<th>Form</th>"}</tr></thead><tbody>
    ${rows.map((r, j) => { const i = j + off, c = CL(r.id); return `<tr class="${zone(i)} ${r.id === G.club ? "me" : ""}"><td class="num">${i + 1}</td><td style="text-align:left">${crest(c, 14)} ${clubLink(c)}</td><td class="num">${r.p}</td>${compact ? "" : `<td class="num">${r.w}</td><td class="num">${r.d}</td><td class="num">${r.l}</td><td class="num">${r.gf}</td><td class="num">${r.ga}</td>`}<td class="num">${r.gf - r.ga}</td><td class="num"><b>${r.pts}</b>${c.ded && G.phase === "season" ? `<span class="bad" title="Points deducted" style="font-size:.75em"> −${c.ded}</span>` : ""}</td>${compact ? "" : `<td>${r.form.map(f => `<span class="res ${f}">${f}</span>`).join("")}</td>`}</tr>`; }).join("")}</tbody></table></div>${legend}`;
}

/* ---------- Squad ---------- */
function pgStats() {  // the squad's season (your club's games only): its own page in the top bar
  const c = my(), xi = new Set(pickXI(c).map(o => o.p.id)), ps = c.squad.map(P).filter(p => p && (!p.acad || myS(p).app > 0));
  // (1.2.607) a chip for each past season: this club's games that year, from the players' season-by-season rows
  const yrs = sqYears(c), live = G.phase !== "summer" || ps.some(p => myS(p).app > 0), cur = live ? "now" : null;
  let y = SUB.sqyear; if (y !== "now" && !yrs.includes(+y)) y = cur || (yrs[0] != null ? String(yrs[0]) : "now");
  const chips = yrs.length ? `<div class="chips" style="margin:0 0 10px;flex-wrap:wrap">${[...(live ? [["now", `${seasonLabel(G.year)} (now)`]] : []), ...yrs.map(v => [String(v), seasonLabel(v)])].map(([k, l]) => `<button data-act="sub" data-k="sqyear" data-v="${k}" aria-pressed="${String(y) === k}">${l}</button>`).join("")}</div>` : "";
  const body = y === "now" ? (ps.length ? squadStats(c, ps, xi) : `<p class="muted">No games yet.</p>`) : pastStats(c, +y);
  return `<section class="card"><div class="card-h"><h2>Season stats</h2><span class="small muted">${esc(c.name)} games only</span></div>${chips}${body}</section>`;
}
// (1.2.607) Past seasons for a club: the full table saved at each season's end (from 1.2.607), else rebuilt from the
// players' season rows (appearances, goals and assists; the card's Progression tab), retired players' included.
function sqRowsPast(c, y) {
  const S = G.sqH && G.sqH[c.id] && G.sqH[c.id][y]; if (S) return S.map(([id, n, pos, age, app, sub, g, a, rt]) => ({ id, n, pos, age, app, sub, g, a, rt, full: 1 }));
  const out = new Map(), mine = sh => sh === c.short || sh === `${c.short} (loan)`;
  for (const p of Object.values(G.players)) { if (!p || !p.prog) continue; for (const r of p.prog) if (r[0] === y && mine(r[3]) && r[4] > 0) {
    const o = out.get(p.id); if (o) { o.app += r[4]; o.g += r[5]; o.a += r[6]; } else out.set(p.id, { id: p.id, n: p.name, pos: p.pos, age: r[1], app: r[4], g: r[5], a: r[6], loan: /loan/.test(r[3]) }); } }
  for (const x of Object.values(G.arch || {})) { if (!x || !x.prog || out.has(x.id)) continue; for (const r of x.prog) if (r[0] === y && mine(r[1]) && r[2] > 0) {
    const o = out.get(x.id); if (o) { o.app += r[2]; o.g += r[3]; o.a += r[4]; } else out.set(x.id, { id: x.id, n: x.n, pos: x.pos, age: x.age - (x.y - y), app: r[2], g: r[3], a: r[4], ret: 1, loan: /loan/.test(r[1]) }); } }
  return [...out.values()];
}
function sqYears(c) {
  const ys = new Set(Object.keys((G.sqH && G.sqH[c.id]) || {}).map(Number)), mine = sh => sh === c.short || sh === `${c.short} (loan)`;
  for (const p of Object.values(G.players)) for (const r of (p && p.prog) || []) if (mine(r[3]) && r[4] > 0) ys.add(r[0]);
  for (const x of Object.values(G.arch || {})) for (const r of (x && x.prog) || []) if (mine(r[1]) && r[2] > 0) ys.add(r[0]);
  const from = c.id === G.club ? ownFrom(c) : -1e4;  // only the seasons you have owned the club
  return [...ys].filter(v => v < G.year && v >= from).sort((a, b) => b - a);
}
function sqStatsSave(c) {
  if (!c) return; const ps = [...c.squad.map(P).filter(Boolean), ...goneFrom(c)], rows = [];
  for (const p of ps) { const s = clubS(p, c.id); if (!s.app) continue; const rt = avgRt(p); rows.push([p.id, p.name, p.pos, p.age, s.app, s.sub || 0, s.g || 0, s.a || 0, rt == null ? null : Math.round(rt * 100) / 100]); }
  ((G.sqH ||= {})[c.id] ||= {})[G.year] = rows;
}
function pastStats(c, y) {
  const rows = sqRowsPast(c, y); if (!rows.length) return `<p class="muted">No games recorded for ${seasonLabel(y)}.</p>`;
  const full = rows.some(r => r.full), ga = r => r.g + r.a, st = r => r.app - (r.sub || 0), mn = r => st(r) * 90 + (r.sub || 0) * 25, p90 = r => full && mn(r) >= 270 ? ga(r) / mn(r) * 90 : null;
  const tg = Math.max(0, ...rows.map(r => r.g)), ta = Math.max(0, ...rows.map(r => r.a)), dash = `<span class="muted">—</span>`;
  const nm = r => { const p = G.players[r.id], here = p && !p.retired && p.club === c.id;
    return `<button class="lnk" data-act="${p && !p.retired ? "player" : "retired"}" data-id="${r.id}">${esc(r.n)}</button>${r.loan ? ' <span class="small muted">(loan)</span>' : ""}${!here ? ` <span class="small muted">(${r.ret || (p && p.retired) ? "retired" : p ? (p.club >= 0 && CL(p.club) ? `now ${esc(CL(p.club).short)}` : "left") : "left"})</span>` : ""}`; };
  return `<p class="small" style="margin-bottom:8px">${seasonLabel(y)}: <b>${sum(rows, r => r.g)}</b> goals and <b>${sum(rows, r => r.a)}</b> assists${tg ? ` · top scorer ${esc(rows.find(r => r.g === tg).n)} (${tg})` : ""}${ta ? ` · most assists ${esc(rows.find(r => r.a === ta).n)} (${ta})` : ""}.</p>
  ${sortTable("squad-stats-past", [
    { k: "name", l: "Player", left: true, v: r => r.n, f: nm },
    { k: "pos", l: "Pos", v: r => POS.indexOf(r.pos), f: r => `<span class="pos">${r.pos}</span>` },
    { k: "age", l: "Age", r: true, v: r => r.age, f: r => r.age },
    { k: "app", l: "Apps", r: true, v: r => r.app, f: r => r.app },
    ...(full ? [{ k: "st", l: "Starts", r: true, v: st, f: st }, { k: "sub", l: "Sub", r: true, v: r => r.sub || 0, f: r => r.sub || 0 }, { k: "min", l: "Mins", r: true, v: mn, f: r => mn(r).toLocaleString("en-GB") }] : []),
    { k: "g", l: "Gls", r: true, v: r => r.g, f: r => r.g ? `<b>${r.g}</b>` : 0 },
    { k: "a", l: "Ast", r: true, v: r => r.a, f: r => r.a },
    { k: "ga", l: "G+A", r: true, v: ga, f: ga },
    ...(full ? [{ k: "avr", l: "Avg rtg", r: true, v: r => r.rt ?? -1, f: r => r.rt == null ? dash : r.rt.toFixed(2) }, { k: "p90", l: "G+A /90", r: true, v: r => p90(r) ?? -1, f: r => p90(r) == null ? dash : p90(r).toFixed(2) }] : []),
  ], rows, { freeze: ["name", "pos"], sort: { k: "app", d: -1 } })}
  <p class="small muted" style="margin-top:8px">${full ? "All competitions that season, games for your club only. Minutes: 90 a start, about 25 off the bench." : "All competitions that season, games for this club only, from each player's season-by-season record. Starts, minutes and ratings are kept for every season from this one on."}</p>`;
}
// The Squad page: two views, like the Office's tabs: the players (with their lists) and the season's stats.
// The youth coach's promotion picks (Squad > Academy): what he said when you asked.
let YPICK_SAY = "";
function pgSquadPage() {
  if (PAGE === "stats") { PAGE = "squad"; SUB.sqview = "stats"; }
  const v = SUB.sqview || "players", T = [["players", "Players"], ["positions", "Positions"], ["stats", "Stats"], ["loans", "Loans"]];
  return `<div class="chips" style="margin-bottom:14px">${T.map(([k, l]) => `<button data-act="sub" data-k="sqview" data-v="${k}" aria-pressed="${v === k}">${l}</button>`).join("")}</div>${v === "stats" ? pgStats() : v === "loans" ? pgSquad(true) : v === "positions" ? pgSquad(false, true) : pgSquad()}`;
}
const LOAN_TABS = ["sugloan", "ll", "out", "inl"];
// The minutes target on a player card: set it, and see how he's doing against the pace so far.
// (1.2.135) The likely interest at an asking price (askOdds): the chance a club pays it within a month, and the bids he usually draws.
// Round asking prices around his value for the dropdown (from half to two and a half times it).
function askSteps(p) { const v = valueOf(p), out = [];
  for (let e = 3; e <= 9; e++) for (const m of [1, 1.25, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 7.5, 9]) { const x = m * 10 ** e; if (x >= v * .5 && x <= v * 2.5) out.push(x); }
  return out; }
function askOddsLine(p, X) {
  const o = askOdds(p, X || 0), month = 1 - Math.pow(1 - o.pw, 4), pc = Math.round(month * 100);
  const bids = o.lo ? `Bids usually come in at ${money(o.lo)}–${money(o.hi)}.` : "Few clubs are interested in him.";
  if (!X) return `<span class="muted">${bids} Type a price to see the interest at it.</span>`;
  const word = pc >= 70 ? ["good", "likely to sell quickly"] : pc >= 40 ? ["", "a fair chance"] : pc >= 15 ? ["warn", "a long shot"] : ["bad", "very unlikely"];
  return `At <b>${money(X)}</b>: <span class="${word[0]}">${word[1]}</span>, about a ${pc}% chance a club pays it within a month. ${bids}`;
}
function minTargetRow(p, stay) {
  if (p.acad && p.age < minPlayAge(my())) return "";
  const got = (p.s && p.s.min) || 0, b = minBehind(p), pace = Math.round(p.minT * seasonFrac());
  const st = !p.minT ? (stay ? "" : "Tell the manager how many minutes he should get this season, starts and sub appearances together.") : got >= p.minT ? '<span class="good">target reached</span>'
    : minStart(p) ? `<span class="warn">${Math.round(Math.max(0, b))} minutes behind pace (${pace.toLocaleString("en-GB")} by now): the bench can't get him there now, so he starts</span>` : b > 0 ? `<span class="muted">${p.pos === "GK" ? "a little behind pace: he starts once he's a game behind" : "behind pace: first off the bench"}</span>` : '<span class="good">on pace</span>';
  return `<div class="row" style="margin-bottom:6px"><label class="small"><b>Minutes target</b> <select data-act="mintgt" data-id="${p.id}"${stay ? ' data-stay="1"' : ""}>${MIN_TARGETS.map(n => `<option value="${n}" ${n === (p.minT || 0) ? "selected" : ""}>${n ? `${n.toLocaleString("en-GB")} (about ${Math.round(n / 90)} full games)` : "None"}</option>`).join("")}</select></label><span class="small muted">${p.minT ? `${got.toLocaleString("en-GB")} of ${p.minT.toLocaleString("en-GB")} minutes · ` : ""}${st}</span></div>`;
}
/* (1.2.180) The Positions view splits full-backs and wingers by foot: left-footed on the left, right-footed on the right,
   two-footed in both. */
const POS_TABS = POS.flatMap(r => r === "FB" ? [["LB", "Left back"], ["RB", "Right back"]] : r === "W" ? [["LW", "Left wing"], ["RW", "Right wing"]] : [[r, POS_NAME[r]]]);
const posTabKey = k => k === "FB" ? "LB" : k === "W" ? "LW" : POS_TABS.some(t => t[0] === k) ? k : "GK";
const posTabHas = (k, p) => { k = posTabKey(k); const side = { LB: ["FB", "L"], RB: ["FB", "R"], LW: ["W", "L"], RW: ["W", "R"] }[k];
  return side ? p.pos === side[0] && (footOf(p) === side[1] || footOf(p) === "B") : p.pos === k; };
function pgSquad(loans, byPos) {  // loans: the Loans view (suggested, loan-listed, lent out, borrowed); byPos: the Positions view (1.2.103); otherwise the players' lists
  const c = my(), tab = byPos ? "pos" : loans ? (LOAN_TABS.includes(SUB.loans) ? SUB.loans : "sugloan") : (SUB.squad && SUB.squad !== "stats" && SUB.squad !== "pos" && !LOAN_TABS.includes(SUB.squad) ? SUB.squad : "first"), xi = new Set(pickXI(c).map(o => o.p.id));
  // Tabs: the first team, the academy, and three lists: protected (kept or not for sale), transfer-listed, loan-listed.
  const SQT = { first: ["First team", p => !p.acad], acad: ["Academy", p => p.acad], prot: ["Protected", p => p.keep], nfs: ["Not for sale", p => p.nfs], tl: ["Transfer listed", p => p.list], ll: ["Loan listed", p => p.loanList], exp: ["Final year", p => !p.acad && !(p.loan && p.loan.to === c.id) && p.yrs <= 1], inj: ["Injured", p => p.inj > 0], pos: ["By position", p => posTabHas(SUB.sqpos, p)] };
  // Players you've lent out live at their loan clubs: listed separately.
  const outList = (G.loanList || []).map(id => G.players[id]).filter(p => p && p.loan && p.loan.from === c.id);
  SQT.out = ["Loaned out", () => false];
  const LS = loanSuggestions(c); SQT.sugloan = ["Suggested loans", p => LS.has(p.id)]; SQT.inl = ["Borrowed", p => !!(p.loan && p.loan.to === c.id)];
  const all = c.squad.map(P), ps = (tab === "out" ? outList : all.filter((SQT[tab] || SQT.first)[1])).sort((a, b) => POS.indexOf(a.pos) - POS.indexOf(b.pos) || b.ovr - a.ovr);
  const potJudge = tab === "acad" ? (staffOf("youth") ? `${staffOf("youth").name}'s estimates` : "rough guesses: no youth manager") : (staffOf("manager") ? `${staffOf("manager").name}'s estimates` : "rough guesses: no manager");
  return `<section class="card"><div class="card-h"><h2>${loans ? "Loans" : byPos ? "Positions" : "Squad"}</h2></div>
    <div class="chips" style="margin-bottom:12px${byPos ? ";display:none" : ""}">${Object.entries(SQT).filter(([k]) => LOAN_TABS.includes(k) === !!loans && k !== "pos").sort((a, b) => loans ? LOAN_TABS.indexOf(a[0]) - LOAN_TABS.indexOf(b[0]) : 0).map(([k, [l, f]]) => `<button data-act="sub" data-k="${loans ? "loans" : "squad"}" data-v="${k}" aria-pressed="${tab === k}">${l} (${k === "out" ? outList.length : all.filter(f).length})</button>`).join("")}</div>
    ${byPos ? `<div class="chips" style="margin-bottom:12px">${POS_TABS.map(([r, l]) => `<button data-act="sub" data-k="sqpos" data-v="${r}" aria-pressed="${posTabKey(SUB.sqpos) === r}">${l} <span class="muted">${all.filter(p => posTabHas(r, p)).length}</span></button>`).join("")}</div>${["LB", "RB", "LW", "RW"].includes(posTabKey(SUB.sqpos)) ? `<p class="small muted" style="margin:-4px 0 10px">By their stronger foot: two-footed players are in both lists.</p>` : ""}` : ""}
    ${loans ? "" : `<p class="small muted" style="margin-bottom:10px">The manager picks the side; players marked XI are his current first choices. Ratings are out of 20: about ${rb(r20(TIER_LVL[c.tier]))} is a typical starter in your division. The Regional League and National North/South are mostly 1–5, the National Division 3–7, the Third Division 5–9, the Second 6–10, the First 9–13 and the Premier Division 12–20; 18–19 is world class and 20 a once-in-a-generation player. Potential shows ${potJudge}. Tap a player to sell, release or protect him.</p>`}
    ${tab === "exp" ? `<p class="small" style="margin-bottom:10px">Their contracts end this summer. Your head of recruitment renews the ones ${pr(staffOf("recruit"), "he")} wants (the best 18 seniors, if the wage budget allows) and lets the rest go. <b>Tick Renew</b> to keep a player and make sure he's offered a new deal (it also protects him, KP); he can still turn it down if he's unhappy. <b>Tick Let go</b> and he won't be offered one: he leaves on a free when it ends.</p>` : ""}
    ${tab === "first" ? (() => { const n = regList(c).length, out = ps.filter(p => !isReg(p, c)).length; return `<p class="small" style="margin-bottom:10px"><b>Registered: ${n} of ${REG_MAX}</b>${out ? ` · <span class="bad">${out} not registered (can't play)</span>` : ""} · under-21s don't need registering. ${windowOpen() ? "Tick or untick in the Reg. column while the window is open." : "The list can change in the next transfer window."}</p>
      <label class="small" style="display:block;margin:-4px 0 10px"><input type="checkbox" data-act="autoreg" ${autoRegOn() ? "checked" : ""}> Automatically register the best 25 (by rating) while a window is open</label>`; })() : ""}
    ${tab === "first" && ps.length ? (() => { for (const id of [...FSEL]) if (!ps.some(p => p.id === id)) FSEL.delete(id); const n = FSEL.size, own = ps.filter(p => !(p.loan && p.loan.to === c.id));
      return `<div class="bulk"><button class="btn sm" data-act="fselall">${n && n === own.length ? "Clear all" : "Select all"}</button><span class="small muted">${n ? `${n} selected` : "Tick players to protect or list several at once."}</span>
        ${n ? `<span class="row" style="flex-wrap:wrap;gap:6px"><button class="btn sm" data-act="fbulk" data-v="keep">Protect</button><button class="btn sm" data-act="fbulk" data-v="unkeep">Unprotect</button><button class="btn sm" data-act="fbulk" data-v="ll">Loan list</button><button class="btn sm" data-act="fbulk" data-v="unll">Off loan list</button><button class="btn sm" data-act="fbulk" data-v="tl">Transfer list</button><button class="btn sm" data-act="fbulk" data-v="untl">Off transfer list</button><button class="btn sm" data-act="fbulk" data-v="nfs">Not for sale</button><button class="btn sm" data-act="fbulk" data-v="unnfs">Available</button></span>` : ""}</div>`; })() : ""}
    ${tab === "acad" ? ycupCard(c) : ""}
    ${tab === "acad" && ps.length ? (() => { for (const id of [...ASEL]) if (!ps.some(p => p.id === id)) ASEL.delete(id); const n = ASEL.size;
      const yc = staffOf("youth"), picks = ps.filter(p => p.acad && p.age >= minPlayAge(c) && youthReady(p, c));
      return `<div class="bulk"><button class="btn sm" data-act="aselall">${n === ps.length ? "Clear all" : "Select all"}</button>${yc ? `<button class="btn sm" data-act="ypick">${esc(yc.name.split(" ").slice(-1)[0])}'s picks (${picks.length})</button>` : ""}<span class="small muted">${n ? `${n} selected` : "Tick players to act on several at once."}</span>
        ${YPICK_SAY ? `<p class="small" style="flex-basis:100%;margin:4px 0">${YPICK_SAY}</p>` : ""}
        ${n ? `<span class="row" style="flex-wrap:wrap;gap:6px"><button class="btn sm" data-act="abulk" data-v="keep">Keep</button><button class="btn sm" data-act="abulk" data-v="unkeep">Don't keep</button><button class="btn sm" data-act="abulk" data-v="promote">Pro contract</button><button class="btn sm" data-act="abulk" data-v="promoteLoan">Pro contract + loan list</button><button class="btn sm" data-act="abulk" data-v="promoteList">Pro contract + transfer list</button><button class="btn sm danger" data-act="abulk" data-v="release">Release</button></span>` : ""}</div>`; })() : ""}
    ${ps.length && tab === "sugloan" ? loanSuggestTable(c, ps, LS) : tab === "sugloan" ? `<p class="muted">No young player with that kind of potential is short of games right now.</p>` : ps.length && tab === "stats" ? squadStats(c, ps, xi) : ps.length ? `${sortTable("squad-" + tab, [
      // Final year: tick to keep him and offer a new deal when his contract ends.
      ...(tab === "exp" ? [{ k: "renew", l: "Renew", v: p => p.keep ? 1 : 0, f: p => `<input type="checkbox" data-act="renewtick" data-id="${p.id}" ${p.keep ? "checked" : ""} aria-label="Keep and renew ${esc(p.name)}">` },
        { k: "letgo", l: "Let go", v: p => p.noRenew ? 1 : 0, f: p => p.acad ? "" : `<input type="checkbox" data-act="letgotick" data-id="${p.id}" ${p.noRenew ? "checked" : ""} aria-label="Let ${esc(p.name)} go">` }] : []),
      ...(tab === "first" ? [{ k: "sel", l: "✓", f: p => p.loan && p.loan.to === c.id ? "" : `<input type="checkbox" data-act="fsel" data-id="${p.id}" ${FSEL.has(p.id) ? "checked" : ""} aria-label="Select ${esc(p.name)}">` }] : []),
      ...(tab === "acad" ? [{ k: "sel", l: "✓", f: p => `<input type="checkbox" data-act="asel" data-id="${p.id}" ${ASEL.has(p.id) ? "checked" : ""} aria-label="Select ${esc(p.name)}">` }] : []),
      { k: "name", l: "Player", left: true, v: p => p.name, f: p => `<button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>${wkChip(p)}${acaChip(p)} ${xi.has(p.id) ? '<span class="chip xi" title="First-choice XI">XI</span>' : ""}${p.inj ? `<span class="chip inj">${p.inj}w</span>` : ""}${p.ban > 0 ? `<span class="chip inj" title="Suspended for ${p.ban} game${p.ban > 1 ? "s" : ""}">BAN ${p.ban}</span>` : ""}${unsettledNow(p) ? `<span class="chip sus" title="Unsettled: ${esc(unsWhy(p) || "reason not recorded")}">UNS</span>` : ""}${p.req && !p.list ? '<span class="chip req" title="Has asked to leave">OUT</span>' : ""}${p.agreed && CL(p.agreed.club) ? `<span class="chip req" title="Sold: joins ${esc(CL(p.agreed.club).name)} when the window opens">SOLD</span>` : ""}${!p.acad && !isReg(p, c) && !(p.loan && p.loan.from === c.id) ? '<span class="chip inj" title="Not registered: cannot play">NR</span>' : ""}${p.force ? '<span class="chip sus" title="Your pick: the manager must start him">OP</span>' : ""}${p.keep ? '<span class="chip list" title="Protected: kept and renewed">KP</span>' : ""}${p.nfs ? '<span class="chip xi" title="Not for sale">NFS</span>' : ""}${p.list ? `<span class="chip req" title="${LIST_WHO[listWho(p)][2]}">${LIST_WHO[listWho(p)][1]}</span>` : ""}${p.loanList ? '<span class="chip hg" title="Available for loan">LL</span>' : ""}${favChip(p, c.id, true)}${p.loan ? '<span class="chip hg" title="On loan here">LN</span>' : ""}${p.nat !== "ENG" ? ` <span class="muted small">${esc(NAT_NAME[p.nat] || p.nat)}</span>` : ""}<br><span class="small muted">${esc((archetypeOf(p) || [""])[0])}</span>` },
      { k: "pos", l: "Pos", v: p => POS.indexOf(p.pos) * 1000 - p.ovr, f: p => `<span class="pos">${p.pos}</span>` },
      { k: "age", l: "Age", r: true, v: p => p.age, f: p => p.age },
      { k: "ovr", l: "Rating", v: p => p.ovr, f: p => rating(p.ovr) + ratingMove(p) },
      ...(tab === "inj" ? [{ k: "injk", l: "Injury", left: true, v: p => injLabel(p), f: p => `<span class="small bad">${esc(injLabel(p).replace(/^(a|an) /, "").replace(/^./, x => x.toUpperCase()))}</span>${p.big && !p.big.back && p.big.wks >= p.inj ? '<br><span class="small muted">career-threatening</span>' : ""}` },
        { k: "out", l: "Out", r: true, v: p => p.inj, f: p => `${p.inj} wk${p.inj === 1 ? "" : "s"}` }] : []),  /* (1.2.496) the Injured tab */
      ...(tab === "out" ? [{ k: "at", l: "On loan at", left: true, v: p => CL(p.club).name, f: p => `<span class="small">${esc(CL(p.club).name)}</span><br><span class="small muted">you pay ${Math.round((1 - p.loan.share) * 100)}%</span>` },
        { k: "recall", l: "", f: p => `<button class="btn sm" data-act="recall" data-id="${p.id}">Recall</button>` }] : []),
      ...(tab !== "acad" && tab !== "out" ? [{ k: "reg", l: "Reg.", v: p => regExempt(p) ? 1 : isReg(p, c) ? 2 : 0, f: p => regExempt(p) ? `<span class="small muted">U21</span>` : `<input type="checkbox" data-act="reg" data-id="${p.id}" ${isReg(p, c) ? "checked" : ""} ${windowOpen() ? "" : "disabled"} aria-label="Registered">` }] : []),
      { k: "pot", l: "Potential", v: p => potEstimate(p)[1], f: p => range(potEstimate(p)) },
      { k: "app", l: "Apps", r: true, v: p => myS(p).app, f: p => { const s = myS(p); return s.sub ? `${s.app - s.sub}<span class="small muted"> (${s.sub})</span>` : s.app; } },
      { k: "fit", l: "Fit", r: true, v: p => p.fit ?? 100, f: p => { const f = Math.round(p.fit ?? 100); return `<span class="small ${f < 70 ? "bad" : f < 85 ? "warn" : ""}">${f}%</span>`; } },
      { k: "g", l: "Gls", r: true, v: p => myS(p).g, f: p => myS(p).g },
      { k: "avr", l: "Avg rtg", r: true, v: p => avgRt(p) ?? -1, f: p => rtCell(p) },
      // A loanee: what you pay (your share), with his full wage and the share underneath.
      { k: "wage", l: "Wage", r: true, v: p => myWage(p), f: p => p.loan && p.loan.to === c.id ? `${pw(myWage(p))}<br><span class="small muted">${Math.round(p.loan.share * 100)}% of ${pw(p.wage)}</span>` : pw(p.wage) },
      { k: "yrs", l: "Contract", r: true, v: p => p.acad ? 99 : p.yrs, f: p => p.acad ? "Youth" : p.yrs + "y" },
      { k: "val", l: "Value", r: true, v: p => valueOf(p), f: p => money(valueOf(p)) },
    ], ps, { sort: { k: "pos", d: 1 }, freeze: ["renew", "letgo", "sel", "name", "pos"], cls: loans ? "tight" : "" })}  ${"" /* the loan lists use the compact style */}
    ${tab !== "acad" ? `<p class="small muted" style="margin-top:8px">XI first choice · OP your pick (he must start) · apps (sub apps) · Fit: sharpness, below about 85% the manager rests him · KP protected · NFS not for sale · TL transfer-listed · LL available for loan · LN on loan here · OUT wants to leave · UNS unsettled · NR not registered · FAV fan favourite · LEG legend · 3w injured for 3 weeks</p>` : ""}
    ${tab === "out" && (G.loanList || []).some(id => G.players[id] && G.players[id].loan && G.players[id].loan.from === c.id) ? `<h3 style="margin:14px 0 6px">Out on loan</h3>${(G.loanList || []).map(id => G.players[id]).filter(p => p && p.loan && p.loan.from === c.id).map(p => `<p class="small"><button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button> (${p.pos}, ${rb(r20(p.ovr))}) at ${esc(CL(p.club).name)}: ${p.s.app} games · you still pay ${pw(p.wage * (1 - p.loan.share))}${p.loan.share >= 1 ? "" : ` (${Math.round((1 - p.loan.share) * 100)}%)`}</p>`).join("")}` : ""}`
    : `<p class="muted">${tab === "acad" ? (c.fac.acad.lvl ? "The academy's first intake arrives in the summer." : "No academy yet. Build one on the Facilities page.") : tab === "prot" ? "Nobody is protected. Do it from a player's card or by ticking players on the First team tab." : tab === "nfs" ? "Nobody is marked not for sale. Do it from a player's card or by ticking players on the First team tab." : tab === "tl" ? "Nobody is on the transfer list." : tab === "ll" ? "Nobody is available for loan. Make a player available from his card." : tab === "exp" ? "Nobody is in the last year of his contract." : tab === "out" ? "Nobody is out on loan." : "No players."}</p>`}</section>`;
}
/* Progression on a player's card: a row a season (newest first, this season so far on top) and a small line of his
   rating. Potential is shown only for your own players, as your staff estimate it now. */
/* Career by club: games, goals and assists for each club he's played for since records began (earlier career, before
   this was kept, shows as one line), career totals, and his best season from the progression rows. */
// His honours, most recent first, grouped with a count when he's won the same thing more than once.
const ACC_ICON = { boot: "👟", assist: "🎯", glove: "🧤", title: "🏆", promo: "⬆️", cup: "🏆", euro: "🌍", pots: "⭐", ypots: "🌟", tots: "📋", eupots: "⭐", euypots: "🌟", euboot: "👟", euassist: "🎯", eutots: "📋", ycup: "🏅" };
// His games by type: this season and his career (since they've been kept), with league clean sheets for a keeper.
function compStatsHTML(p, only) {  // only: "season" (the Ratings tab) or "career" (the Stats tab)
  const S = only === "career" ? null : p.ss && p.ss.y === G.year ? p.ss : null, C = only === "season" ? null : p.ct; if (!S && !C) return only === "season" ? `<p class="small muted" style="margin-bottom:10px">No games yet this season.</p>` : "";
  const rows = [["L", "League"], ["C", "Cups"], ["E", "Europe"]], tot = X => [0, 1, 2, 3].map(i => rows.reduce((s, [k]) => s + (((X && X[k]) || [0, 0, 0])[i] || 0), 0));
  const cells = (v, b) => v.slice(0, 3).map((x, i) => i === 0 ? apS(x, v[3]) : x).map(x => `<td class="num">${b ? `<b>${x}</b>` : x}</td>`).join("");
  // (1.2.161) This season's league row names the league he's playing in (his club's, or the country's league abroad).
  const cl = p.club >= 0 ? CL(p.club) : null, lgName = cl ? (cl.abroad ? `League (${COUNTRY[cl.country] ? COUNTRY[cl.country].name : cl.country})` : LEAGUES[cl.lg] ? LEAGUES[cl.lg].name : "League") : "League";
  const block = (X, title) => X ? `${only ? "" : `<tr class="sec"><td colspan="4">${title}</td></tr>`}${rows.filter(([k]) => X[k] && X[k][0]).map(([k, l]) => `<tr><td style="text-align:left" class="small">${k === "L" && X === S ? esc(lgName) : l}</td>${cells(X[k])}</tr>`).join("")}<tr class="tot"><td style="text-align:left" class="small"><b>All games</b></td>${cells(tot(X), 1)}</tr>` : "";
  const cs = p.pos === "GK" && p.ls && p.ls.y === G.year ? `<p class="small muted" style="margin-top:4px">${p.ls.cs} league clean sheet${p.ls.cs === 1 ? "" : "s"} this season.</p>` : "";
  return `<details class="prog" open><summary class="small"><b>${only === "season" ? "This season" : only === "career" ? "Career by competition" : "By competition"}</b></summary><div class="tbl-wrap"><table class="sq"><thead><tr><th style="text-align:left"></th><th>Apps</th><th>Gls</th><th>Ast</th></tr></thead><tbody>
    ${block(S, "This season")}${block(C, "Career (since records by competition began)")}</tbody></table></div>${cs}</details>`;
}
/* (1.2.338) Match stats: his average match rating and what he did, this season (and over his career on the Stats tab).
   Kept from version 1.2.338: earlier games have no stats. */
function matchStatsHTML(p, only) {
  const S = p.s && p.s.x, C = only === "career" && (p.cx || S) ? Array.from({ length: 14 }, (_, i) => ((p.cx || [])[i] || 0) + ((S || [])[i] || 0)) : null;
  if (!(S && S[12]) && !(C && C[12])) return "";
  const cols = [S && S[12] ? ["This season", S] : null, C && C[12] ? ["Career", C] : null].filter(Boolean);
  const avg = v => v[12] ? (v[11] / v[12]).toFixed(2) : "—", f2 = x => (Math.round(x * 10) / 10).toFixed(1);
  const rows = [["Average rating", v => `<b>${avg(v)}</b>`, () => true], ["Games rated", v => v[12], () => true],
    ["Shots", v => `${v[0]}${v[0] ? ` <span class="muted">(${v[1]} on target)</span>` : ""}`, v => v[0]], ["Expected goals", v => f2(v[2]), v => v[2] >= .05],
    ["Key passes", v => v[3], v => v[3]], ["Expected assists", v => f2(v[4]), v => v[4] >= .05], ["Saves", v => v[9], v => v[9]],
    ["Tackles", v => v[5], v => v[5]], ["Interceptions", v => v[6], v => v[6]], ["Clearances", v => v[7], v => v[7]], ["Blocks", v => v[8], v => v[8]],
    ["Beaten for a goal", v => v[10], v => v[10]], ["Player of the match", v => v[13] || 0, v => v[13]]].filter(([, , show]) => cols.some(([, v]) => show(v)));
  return `<details class="prog" open><summary class="small"><b>Match stats</b></summary><div class="tbl-wrap"><table class="sq"><thead><tr><th style="text-align:left"></th>${cols.map(([l]) => `<th>${l}</th>`).join("")}</tr></thead><tbody>
    ${rows.map(([l, f]) => `<tr><td style="text-align:left" class="small">${l}</td>${cols.map(([, v]) => `<td class="num">${f(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <p class="small muted" style="margin-top:4px">Ratings are out of 10 (6 an ordinary game, 7 a good one).${(() => { const all = ((p.tot || [])[0] || 0) + ((p.s || {}).app || 0), r = C ? C[12] : 0;  // (1.2.641) why games rated is short of his appearances
      return C && all > r ? ` ${r.toLocaleString("en-GB")} of his ${all.toLocaleString("en-GB")} games have stats: league games abroad, and games before the stats were kept (from version 1.2.338, and never for the years before your game began), aren't rated.` : ""; })()}</p></details>`;
}
/* (1.2.498) Honours split into team and personal, each award type a row you open to see the seasons he won it. */
const HON_T = [["title", "League titles", "League title"], ["promo", "Promotions", "Promotion"], ["cup", "Cups", "Cup"], ["euro", "European trophies", "European trophy"], ["ycup", "Youth Cups", "Youth Cup"]];
const HON_P = [["pots", "Player of the Season", "Player of the Season"], ["ypots", "Young Player of the Season", "Young Player of the Season"], ["boot", "Golden Boots", "Golden Boot"], ["assist", "Most assists awards", "Most assists award"], ["glove", "Golden Gloves", "Golden Glove"], ["tots", "Team of the Season places", "Team of the Season place"],
  ["eupots", "Player of the Tournament", "Player of the Tournament"], ["euypots", "Young Player of the Tournament", "Young Player of the Tournament"], ["euboot", "European top scorer awards", "European top scorer award"], ["euassist", "European assists awards", "European assists award"], ["eutots", "Team of the Tournament places", "Team of the Tournament place"]];
// (1.2.601) What kind of honour a line is, for retired cards kept before the kind was saved with it.
function accKindOf(t) { t = String(t || "");
  for (const [re, k] of [[/^Promoted from/, "promo"], [/^Youth Cup winner/, "ycup"], [/^(National Cup|League Cup) winner/, "cup"], [/ winner \d{4}/, "euro"], [/ champions \d{4}/, "title"],
    [/^Team of the Tournament/, "eutots"], [/^Team of the Season/, "tots"], [/^Young Player of the Tournament/, "euypots"], [/^Player of the Tournament/, "eupots"], [/^Young Player of the Season/, "ypots"], [/^Player of the Season/, "pots"],
    [/^Golden Boot/, "boot"], [/^Golden Glove/, "glove"], [/^Top scorer,/, "euboot"], [/^Most assists,/, "assist"]]) if (re.test(t)) return k;
  return "other"; }
function honoursHTML(p) {
  const A = (p.acc || []).slice().reverse(); if (!A.length) return "";
  const known = new Set([...HON_T, ...HON_P].map(x => x[0])), other = A.filter(x => !known.has(x[1]));
  const group = L => L.map(([k, many, one]) => { const X = A.filter(x => x[1] === k); if (!X.length) return "";
    return `<details class="hon"><summary class="small">${ACC_ICON[k] || "★"} <b>${X.length}</b> ${X.length > 1 ? many : one}</summary><div class="stack" style="gap:3px;margin:4px 0 6px 24px">${X.map(([, , t]) => `<div class="small muted">${esc(t)}</div>`).join("")}</div></details>`; }).join("");
  const team = group(HON_T), mine = group(HON_P) + (other.length ? `<details class="hon"><summary class="small">★ <b>${other.length}</b> other</summary><div class="stack" style="gap:3px;margin:4px 0 6px 24px">${other.map(([, , t]) => `<div class="small muted">${esc(t)}</div>`).join("")}</div></details>` : "");
  return `<details class="prog" open><summary class="small"><b>Honours</b> <span class="muted">${A.length} in all</span></summary>
    ${team ? `<h4 class="small" style="margin:8px 0 4px">Team honours</h4>${team}` : ""}${mine ? `<h4 class="small" style="margin:10px 0 4px">Personal awards</h4>${mine}` : ""}
    <p class="small muted" style="margin-top:6px">Tap an award to see the seasons.</p></details>`;
}
function careerHTML(p) {
  const cs = p.cs || {}, ids = Object.keys(cs).map(Number).sort((a, b) => cs[b][0] - cs[a][0]);
  const tracked = ids.reduce((t, id) => [t[0] + cs[id][0], t[1] + cs[id][1], t[2] + cs[id][2]], [0, 0, 0]);
  const totApps = p.tot[0] + p.s.app, totG = p.tot[1] + p.s.g, early = [Math.max(0, totApps - tracked[0]), Math.max(0, totG - tracked[1])];
  if (!ids.length && !totApps) return "";
  const best = [...(p.prog || []), [G.year, p.age, p.ovr, "", p.s.app, p.s.g, p.s.a]].filter(r => r[4] >= 5).sort((a, b) => (b[5] + b[6] * .5) - (a[5] + a[6] * .5) || b[4] - a[4])[0];
  const nm = id => { const x = CL(id); return x ? `${esc(x.name)}${x.abroad ? ` <span class="muted">(${esc(COUNTRY[x.country].name)})</span>` : ""}` : "A former club"; };
  return `<details class="prog" open><summary class="small"><b>Career</b></summary>
    <div class="tbl-wrap"><table class="sq"><thead><tr><th style="text-align:left">Club</th><th>Apps</th><th>Gls</th><th>Ast</th></tr></thead><tbody>
    ${ids.map(id => `<tr><td style="text-align:left" class="small">${nm(id)}${id === p.club ? ' <span class="muted">· now</span>' : ""}</td><td>${apS(cs[id][0], cs[id][3])}</td><td>${cs[id][1]}</td><td>${cs[id][2]}</td></tr>`).join("")}
    ${early[0] ? `<tr><td style="text-align:left" class="small muted">Earlier career${p.hist && p.hist.length ? ` (${[...new Set(p.hist.map(h => h[1]))].slice(0, 4).map(esc).join(", ")})` : ""}</td><td>${early[0]}</td><td>${early[1]}</td><td>—</td></tr>` : ""}
    <tr class="tot"><td style="text-align:left"><b>Career</b></td><td><b>${apS(totApps, (p.tsub || 0) + (p.s.sub || 0))}</b></td><td><b>${totG}</b></td><td><b>${tracked[2]}</b></td></tr>
    </tbody></table></div>
    ${best ? `<p class="small" style="margin-top:4px"><b>Best season:</b> ${best[0] === G.year && best[4] === p.s.app ? "this season" : seasonLabel(best[0])}, ${best[5]} goal${best[5] === 1 ? "" : "s"} and ${best[6]} assist${best[6] === 1 ? "" : "s"} in ${best[4]} games${best[3] ? ` for ${esc(best[3])}` : ""}.</p>` : ""}</details>`;
}
/* Transfer history: each move since 0.74 with its fee (earlier moves are listed from his clubs, fees not kept). */
function transfersHTML(p) {
  const T = (p.tx || []).slice().reverse(), nm = id => id === -1 ? "Free agency" : id === -2 ? "Abroad" : CL(id) ? `${esc(CL(id).name)}${CL(id).abroad ? ` <span class="muted">(${esc(COUNTRY[CL(id).country].name)})</span>` : ""}` : "A former club";
  const t0 = T.length ? Math.min(...T.map(t => t[0])) : Infinity;  // (1.2.636) only clubs from before the moves on record
  const earlier = (p.hist || []).filter(h => h[0] < t0).filter((h, i, A) => !i || h[1] !== A[i - 1][1]).map(h => `${h[0]} ${esc(h[1])}`);
  if (!T.length && (p.hist || []).length < 2) return "";
  return `<details class="prog" open><summary class="small"><b>Transfer history</b></summary>
    ${T.length ? `<div class="tbl-wrap"><table class="sq"><thead><tr><th style="text-align:left">When</th><th style="text-align:left">From</th><th style="text-align:left">To</th><th>Fee</th></tr></thead><tbody>
    ${T.map(t => `<tr><td style="text-align:left" class="small">${seasonLabel(t[0])}<br><span class="muted">${t[1] ? "season" : "summer"}</span></td><td style="text-align:left" class="small">${nm(t[2])}</td><td style="text-align:left" class="small">${nm(t[3])}</td><td class="small">${t[4] ? money(t[4]) : "Free"}</td></tr>`).join("")}
    </tbody></table></div>` : ""}${earlier.length > (T.length ? 0 : 1) ? `<p class="small muted" style="margin-top:4px">Earlier clubs (fees not recorded): ${earlier.join(" · ")}</p>` : ""}</details>`;
}
// A season before wages were kept: at your club, read it from his pay history (the last change up to that season).
const pastPay = (p, r) => { const L = p.payLog || []; if (!L.length || r[3] !== my().short) return 0; const e = L.find(x => x.y <= r[0]); return e ? e.to : L[L.length - 1].from || 0; };
function progressionHTML(p, mine, exact) {
  const by = p.sc && p.sc.y === G.year ? Object.entries(p.sc.by).filter(([cid]) => +cid !== p.club) : [], here = p.club >= 0 && by.length ? seasonAt(p, p.club) : [p.s.app, p.s.g, p.s.a];
  const now = [G.year, p.age, p.ovr, p.club >= 0 ? CL(p.club).short : p.club === -2 ? "ABR" : "FA", here[0], here[1], here[2], p.pot, true, p.club === -1 ? 0 : p.wage, lgKey(p.club >= 0 ? CL(p.club) : null)];
  const earlier = by.slice().reverse().map(([cid, v]) => [G.year, p.age, p.ovr, CL(+cid) ? CL(+cid).short : "—", v[0], v[1], v[2], p.pot, "early", null, lgKey(CL(+cid))]);
  // (1.2.162) The league each season: kept from 1.2.162 on; before that, known for seasons at your club (its season history).
  const lgOf = r => r[10] !== undefined ? lgName(r[10]) : (G.club != null && String(r[3]).replace(" (loan)", "") === my().short ? lgName(((G.history || []).find(h => h.y === r[0] && (!h.club || h.club === my().name)) || {}).lg) : "");
  const rows = [now, ...earlier, ...(p.prog || []).slice().reverse()];
  if (rows.length < 2 && !p.s.app) return "";
  const pts = rows.slice().reverse().map(r => to20(r[2])), w = 220, h = 46, lo = Math.max(1, Math.floor(Math.min(...pts)) - 1), hi = Math.min(20, Math.ceil(Math.max(...pts)) + 1);
  const xy = pts.map((v, i) => [pts.length === 1 ? w / 2 : 6 + i * (w - 12) / (pts.length - 1), h - 6 - (v - lo) / Math.max(1, hi - lo) * (h - 12)]);
  const spark = exact && pts.length > 1 ? `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="Rating by season"><polyline fill="none" stroke="var(--accent)" stroke-width="2" points="${xy.map(q => q.map(n => n.toFixed(1)).join(",")).join(" ")}"/>${xy.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.5" fill="var(--accent)"/>`).join("")}<text x="2" y="10" font-size="9" fill="var(--muted)">${hi}</text><text x="2" y="${h - 2}" font-size="9" fill="var(--muted)">${lo}</text></svg>` : "";
  return `<details class="prog" ${mine ? "open" : ""}><summary class="small"><b>Progression</b></summary>${spark}
    <div class="tbl-wrap"><table class="sq"><thead><tr><th style="text-align:left">Season</th><th>Age</th><th style="text-align:left">Club</th><th style="text-align:left">League</th>${exact ? "<th>Rating</th>" : ""}<th>Apps</th><th>Gls</th><th>Ast</th><th>Wage</th></tr></thead><tbody>
    ${rows.map((r, i) => { const prev = rows[i + 1], d = prev ? r20(r[2]) - r20(prev[2]) : 0;
      return `<tr><td style="text-align:left" class="small">${r[8] === "early" ? "This season" : r[8] ? "Now" : seasonLabel(r[0])}</td><td>${r[1]}</td><td style="text-align:left" class="small">${esc(r[3])}</td><td style="text-align:left" class="small muted">${esc(lgOf(r) || "—")}</td>${exact ? `<td>${rb(r20(r[2]))}${d ? ` <span class="small ${d > 0 ? "good" : "bad"}">${d > 0 ? "▲" : "▼"}${Math.abs(d)}</span>` : ""}</td>` : ""}<td>${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td><td class="small" style="white-space:nowrap">${r[9] ? pw(r[9]) : pastPay(p, r) ? pw(pastPay(p, r)) : "—"}</td></tr>`; }).join("")}
    </tbody></table></div>${exact ? "" : `<p class="small muted">Ratings aren't known for players outside your league.</p>`}</details>`;
}
let PCARD = { id: null, tab: "ratings" };  // the player card's open tab (kept while you act on the same player)
// One of our own: came through your academy (now in the first-team squad, at your club).
/* (1.2.561) the captain and vice-captain */
const capChip = p => { if (!p || p.club !== G.club || typeof captains !== "function") return ""; const K = captains(); return K.cap && K.cap.id === p.id ? ' <span class="chip cap" title="Club captain">CAPTAIN</span>' : K.vice && K.vice.id === p.id ? ' <span class="chip cap" title="Vice-captain">VICE-CAPTAIN</span>' : ""; };
const acaChip = p => p && p.yAcad === G.club && p.club === G.club && !p.acad ? ' <span class="chip aca" title="Came through your academy">ACA</span>' : "";
/* (1.2.308) On your player's card (the Ratings tab, under his attributes): every depth chart he's in (his own position, and any you or the manager added him to),
   where he sits in it and his rating there. */
function depthSpotsHTML(p) {
  const c = my(), slots = FORMS[clubForm(c)] || [], keys = slots.map((s, i) => depthKey(slots, i)), roles = [...new Set(keys)];
  if (!c || (p.loan && p.loan.from === c.id)) return "";
  const xi = pickXI(c), at = xi.find(o => o.p.id === p.id), startsAt = at ? depthKey(slots, at.i) : null;
  const spots = roles.map(role => { const L = depthOrder(c, role), i = L.indexOf(p.id); return i < 0 ? null : { role, i, n: keys.filter(k => k === role).length, r: depthRating(p, role) }; }).filter(Boolean).sort((a, b) => a.i - b.i || b.r - a.r);
  const ord = i => ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"][i] || `${i + 1}th`;
  const line = x => `<span class="nw">${esc(roleName(x.role))}: <b>${ord(x.i)}</b>${startsAt === x.role ? ' <span class="chip xi">STARTS</span>' : ""} · rated ${rating(x.r)}</span>`;
  const body = spots.length ? spots.map(line).join("<br>") : `<span class="muted">Not in the depth chart for the ${esc(clubForm(c))}${p.acad ? " (academy)" : ""}</span><br><span class="small">Rated ${rating(roleRating(p, p.pos))} as ${esc(POS_NAME[p.pos].toLowerCase())}</span>`;
  return `<div style="margin:12px 0"><p class="small" style="margin-bottom:4px"><b>Depth chart</b></p><p class="small" style="margin:0">${body}<br><button class="lnk small" data-act="page" data-p="tactics" data-sk="tactics" data-sv="depth">Open the depth chart</button></p></div>`;
}
function playerModal(id) {
  const p = G.players[id]; if (!p) return;
  const mine = p.club === G.club, lentOut = !!(p.loan && p.loan.from === G.club), c = p.club >= 0 ? CL(p.club) : null, est = lentOut ? [p.ovr, p.ovr] : ovrEstimate(p);
  const keys = keysOf(p.pos).slice().sort((a, b) => (POS_W[p.pos][b] || 0) - (POS_W[p.pos][a] || 0));
  const exact = mine || lentOut;
  const stars = keyAttrs(p), attrRow = k => `<div class="attr-r"><span>${ATTR[k]}${stars.has(k) ? " ★" : ""}${sumArrow(p, ATTR[k])}</span>${exact ? attr20(p.at[k]) : (r => r ? range20(r) : `<span class="muted small">not scouted</span>`)(attrRead(p, k))}</div>`;
  // (1.2.125) Side by side: attacking on the left; defensive and physical on the right (a keeper: goalkeeping, then on the ball).
  const AG = p.pos === "GK" ? [["Goalkeeping", ["ss", "han", "aer"]], ["On the ball", ["dis", "cmp"]]] : [["Attacking", ["fin", "dri", "tec", "pas", "cro", "vis", "cmp"]], ["Defensive", ["tac", "mar"]], ["Physical", ["pac", "str", "sta", "hea"]]];
  const grp = ([t, ks]) => `<div class="attr-g"><h4>${t}</h4>${ks.filter(k => k in p.at).map(attrRow).join("")}</div>`;
  // (1.2.154) Temperament: his aggression (1-20), which sets how often he's booked or sent off.
  const ag20 = clamp(Math.round(aggOf(p) / 5), 1, 20), agW = ag20 >= 15 ? ["hot-headed", "bad", "booked often, and a red-card risk"] : ag20 >= 11 ? ["combative", "warn", "picks up his share of bookings"] : ag20 >= 6 ? ["level-headed", "", "an average number of bookings"] : ["calm", "good", "rarely booked"];
  // Aggression sits with the defensive ratings, in a plain badge (high isn't better: it's how often he's booked).
  const aggRow = `<div class="attr-r" title="Aggression: ${agW[0]}, ${agW[2]}"><span>Aggression</span><span class="ovr agg-${agW[1] || "mid"}">${ag20}</span></div>`;
  const grpA = ([t, ks]) => `<div class="attr-g"><h4>${t}</h4>${ks.filter(k => k in p.at).map(attrRow).join("")}${t === "Defensive" || (p.pos === "GK" && t === "On the ball") ? aggRow : ""}</div>`;
  const attrs = `<div class="attr-groups"><div>${grpA(AG[0])}</div><div>${AG.slice(1).map(grpA).join("")}</div></div><p class="small muted" style="margin-top:6px">Aggression: <span class="${agW[1]}">${agW[0]}</span>, ${agW[2]}.</p>`;
  let acts = "", tacts = "", pacts = "";
  if (p.loan && p.loan.ai && !mine) acts = `<div class="sugg"><b class="small">On loan at ${esc(c.name)} from ${esc(CL(p.loan.from).name)} until the end of the season</b></div>`;
  else if (lentOut) acts = `<div class="sugg"><b class="small">On loan at ${esc(c.name)} until the end of the season</b><p class="small muted">${p.s.app} games there this season. You pay ${Math.round((1 - p.loan.share) * 100)}% of his wages (${pw(p.wage * (1 - p.loan.share))}).</p><div class="row" style="margin-top:6px"><button class="btn sm" data-act="recall" data-id="${p.id}">Recall him${recallFee(p) ? ` (${money(recallFee(p))})` : ""}</button></div></div>`;
  else if (G.club == null) acts = "";  // (1.2.632) between clubs: nothing to buy or loan
  else if (mine) {
    // (1.2.314) Starting picks and his minutes target: on their own Playing time tab.
    pacts = `${!p.acad && !(p.loan && p.loan.from === G.club) ? `<div class="row" style="margin-bottom:6px"><button class="btn" data-act="force" data-id="${p.id}">${p.force ? "Let the manager decide" : "Insist he starts"}</button><span class="small muted">${p.force ? "Your pick: he starts whenever he's fit and registered." : staffOf("manager") ? `${esc(staffOf("manager").name)} and a hands-on owner: ${word(tolWord(staffOf("manager")))}.` : ""}</span></div><div class="row" style="margin-bottom:6px"><button class="btn" data-act="cupstart" data-id="${p.id}">${p.cupStart ? "Cup games: let the manager decide" : "Start him in cup games"}</button><span class="small muted">${p.cupStart ? "Your pick: he starts every domestic cup game when fit and registered." : "Domestic cup games only."}</span></div><div class="row" style="margin-bottom:6px"><button class="btn" data-act="eurostart" data-id="${p.id}">${p.euroStart ? "European games: let the manager decide" : "Start him in European games"}</button><span class="small muted">${p.euroStart ? "Your pick: he starts every European game when fit and registered." : "European games only."}</span></div>` : ""}${minTargetRow(p)}`;
    acts = `<div class="row"><button class="btn" data-act="keep" data-id="${p.id}">${p.keep ? "Remove protection" : "Protect (keep and renew)"}</button>
      ${p.acad && staffOf("youth") ? `<p class="small" style="flex-basis:100%"><b>${esc(staffOf("youth").name)}:</b> ${youthRates(p) ? (youthReady(p) ? '<span class="good">rates him and thinks he\'s ready for a pro contract</span>' : '<span class="good">rates him: keep him, but he isn\'t ready yet</span>') : '<span class="muted">would let him go when he comes of age</span>'}.</p>` : ""}
      ${p.acad ? `<button class="btn" data-act="promote" data-id="${p.id}">Offer a professional contract</button><button class="btn danger" data-act="release" data-id="${p.id}">Release from academy</button>` :
      `${p.loan ? "" : `<button class="btn danger" data-act="release" data-id="${p.id}">Release (${money(releaseCost(p))})</button>`}`}</div>`;
    // (1.2.290) Selling, loans and his future: on the Transfers tab.
    if (!p.acad) tacts = `${futureBox(p)}<div class="row" style="margin:6px 0;flex-wrap:wrap;gap:6px">${p.loan ? "" : `${promisedSale(p) ? "" : `<button class="btn" data-act="nfs" data-id="${p.id}">${p.nfs ? "Make available" : "Not for sale"}</button>`}`}${net().feeders.length && !p.loan ? `<select data-act="loanout" data-id="${p.id}"><option value="">Loan to a feeder (he's rated ${r20(p.ovr)})…</option>${net().feeders.map(f => `<option value="${f.id}">${esc(CL(f.id).name)} · team average ${teamAvg(CL(f.id))} (division ${divAvg(CL(f.id))})${p.age <= 27 && p.pot > p.ovr ? (challengeF(p, CL(f.id)) < 1 ? ` · too easy: grows ${Math.round((1 - challengeF(p, CL(f.id))) * 100)}% slower` : " · a good test") : ""}</option>`).join("")}</select>` : ""}${p.loan ? `<span class="small muted">On loan from ${esc(CL(p.loan.from).name)}</span><button class="btn sm" data-act="sendback" data-id="${p.id}">Send him back</button>` : `${promisedSale(p) ? "" : `<button class="btn" data-act="loanlist" data-id="${p.id}">${p.loanList ? "Take off the loan list" : "Make available for loan"}</button>`}${canSell(p) ? promisedSale(p) ? `<button class="btn" disabled>On the list: you promised to sell him</button>` : p.list && p.req ? `<button class="btn" disabled title="He's asked to leave">On the list at his request</button>` : `<button class="btn" data-act="list" data-id="${p.id}">${p.list ? "Take off the transfer list" : "Put on the transfer list"}</button>${p.list ? `<span class="small ${listWho(p) === "you" ? "muted" : "warn"}" style="align-self:center">${({ you: "You listed him", req: "Listed at his own request", rec: "Listed by your head of recruitment", target: "Listed to meet your summer sales target" })[listWho(p)]}</span>` : ""}` : `<span class="small muted">Signed in this window: he can't be sold until it closes.</span>`}`}</div>
      ${p.list && !p.acad ? `<div class="sugg"><b class="small">Asking price</b><p class="small muted">A club that will pay it buys him straight away${windowOpen() ? "" : " (with the window shut, he joins when it opens)"}. Lower bids still come to your inbox. He's valued at about ${money(valueOf(p))}; an ordinary listed player draws bids of about 0.6 to 1.1 times that; one in demand after a big season more.</p>
        <label class="small" style="display:block;margin-top:6px">Pick a price <select id="askpick${p.id}" style="min-width:110px"><option value="">—</option>${askSteps(p).map(v => `<option value="${v}" ${v === p.askP ? "selected" : ""}>${money(v)}</option>`).join("")}</select></label><div class="row" style="margin-top:6px"><input id="askp${p.id}" inputmode="numeric" placeholder="Or type one" value="${p.askP ? Math.round(p.askP).toLocaleString("en-GB") : ""}" style="max-width:140px"><button class="btn sm" data-act="askp" data-id="${p.id}">${p.askP ? "Change" : "Set"}</button>${p.askP ? `<button class="btn sm" data-act="askp" data-id="${p.id}" data-clear="1">Remove</button>` : ""}</div>
        <p class="small" id="askodds${p.id}">${askOddsLine(p, p.askP)}</p></div>` : ""}
      ${p.loan && p.loan.to === G.club && p.loan.redo && playerLoanTerms(p, CL(p.loan.from)).min >= p.loan.share ? `<div class="sugg"><b class="small">His loan terms</b><p class="small good">${esc(CL(p.loan.from).name)} would want at least ${Math.round(playerLoanTerms(p, CL(p.loan.from)).min * 100)}% of his wages for a new loan: your ${Math.round(p.loan.share * 100)}% is already a better deal, so there's nothing to renegotiate.</p></div>` : ""}
      ${p.loan && p.loan.to === G.club && p.loan.redo && playerLoanTerms(p, CL(p.loan.from)).min < p.loan.share ? `<div class="sugg"><b class="small">Renegotiate his loan</b><p class="small muted">This loan was agreed before wage shares could be negotiated: you pay ${Math.round(p.loan.share * 100)}% of his wages. You have one chance to ask ${esc(CL(p.loan.from).name)} for a better split.</p>
        <div class="row" style="margin-top:6px"><label class="small">You pay <select id="rshare">${[0, 10, 20, 30, 40].filter(v => v < p.loan.share * 100).map(v => `<option value="${v}" ${v === (p.lt && p.lt.tries ? Math.round(p.lt.min * 100) : 30) ? "selected" : ""}>${v}% · ${pw(p.wage * v / 100)}</option>`).join("")}</select></label><button class="btn sm" data-act="loanredo" data-id="${p.id}">Ask</button></div>
        ${LOAN_SAY && LOAN_SAY.id === p.id ? `<p class="small warn">${esc(LOAN_SAY.t)}</p>` : ""}</div>` : ""}
      <p class="small muted">Players are only sold when a club makes an offer. Transfer-listed players attract offers while a window is open, usually below their value; they arrive in your inbox with your head of recruitment's advice. Listing a player yourself goes over ${pr(staffOf("recruit"), "his")} head, and the manager won't like losing a first-choice player. Protected players are never sold by your staff and are offered new contracts. Players on the loan list draw loan offers from clubs at their level while a window is open. Players marked not for sale only draw huge bids (two to five times their value); anything up to three times his value is turned down automatically, and only bigger ones reach you. One who's outgrown the club or is underpaid may resent it.</p>`;
  } else {
    const fee = askingFee(p), wage = playerAsk(p), ok = willJoin(p, my()) && wage != null;
    const pre = preLoanOK(), lendable = loanable(p) && lendsTo(p) && (loansOpen() || pre) && !inTheirXI(p) && !p.loanToMe, T = lendable ? playerLoanTerms(p) : null;
    const said = LOAN_SAY && LOAN_SAY.id === p.id ? LOAN_SAY.t : "", pick0 = T ? Math.round(T.min * 10) * 10 : 50;
    acts = p.toMe ? `<div class="sugg"><b class="small good">Agreed: he joins you when the window opens</b><p class="small muted">${p.toMe.fee ? `${money(p.toMe.fee)} to ${esc(fromName(p))}, paid then` : "On a free"}; he'll earn ${pw(p.toMe.wage)}.</p><div class="row" style="margin-top:6px"><button class="btn sm danger" data-act="unagree" data-id="${p.id}">Pull out of the deal</button></div></div>` : `${p.club !== G.club ? weakestStarterLine(p.id) : ""}${p.club >= 0 && p.yrs <= 1 && !CL(p.club).gone || (p.club >= 0 && CL(p.club).abroad && p.yrs <= 1) ? `<p class="small ${renewsAI(p) ? "muted" : "good"}" style="margin-bottom:6px">Last year of his contract: ${renewsAI(p) ? "he's expected to sign a new one there." : `<b>he isn't expected to re-sign</b>, so ${esc(CL(p.club).name)} would rather take a lower fee now than lose him for nothing.`}</p>` : ""}${preContractOK(p) ? `<div class="sugg"><b class="small">Pre-contract</b><p class="small muted">His contract runs out in the summer, so he can agree now to join you on a free then. His club has no say.</p><div class="row" style="margin-top:6px"><button class="btn sm" data-act="pre" data-id="${p.id}" ${ok ? "" : "disabled"}>Offer a pre-contract</button></div></div>` : ""}<div class="row"><button class="btn primary" data-act="buy" data-id="${p.id}" ${ok ? "" : "disabled"}>Make an offer</button><span class="small muted">${ok ? `Asking fee about ${fee ? money(fee) : "nothing (free agent)"}; he'd want about ${pw(wage)}.${keenToJoin(p) && wage < demandWage(p, my()) * .95 ? ` <span class="good">He really wants to come: he'd take less than his going rate (${pw(demandWage(p, my()))}).</span>` : keenToJoin(p) ? ` <span class="muted">He's keen, but won't take much less than he earns now.</span>` : ""}` : "He isn't interested in joining, whatever the money."}</span></div>
      ${!lendable && !p.loanToMe && loanable(p) && (inTheirXI(p) || !lendsTo(p)) ? `<p class="small muted">${esc(CL(p.club).name)} won't lend him: ${inTheirXI(p) ? "he's in their starting eleven" : "he's too good for your division"}.</p>` : ""}
      ${!lendable && !p.loanToMe && !pre && loanable(p) && lendsTo(p) && !loansOpen() && !inTheirXI(p) ? `<p class="small muted">${esc(CL(p.club).name)} would lend him, but loans can only be agreed while a transfer window is open.</p>` : ""}
      ${p.loanToMe ? `<div class="sugg"><b class="small good">Loan agreed: he joins you when the January window opens</b><p class="small muted">From ${esc((CL(p.loanToMe.from) || {}).name || "his club")} in week ${JAN[0]}, until the end of the season. You'll pay ${Math.round(p.loanToMe.share * 100)}% of his wages (${pw(p.wage * p.loanToMe.share)}).</p><div class="row" style="margin-top:6px"><button class="btn sm danger" data-act="unloan" data-id="${p.id}">Pull out of the loan</button></div></div>` : ""}
      ${lendable ? `<div class="sugg"><b class="small">${pre ? `Agree a loan now: he joins in January (week ${JAN[0]}) until the end of the season` : "Borrow him to the end of the season"}</b>${T && T.no ? `<p class="small muted">${esc(said || `${CL(p.club).name} won't lend him to you this window.`)}</p>` : `
        <div class="row" style="margin-top:6px"><label class="small">You pay <select id="lshare" data-act="lshare" data-id="${p.id}">${[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(v => `<option value="${v}" ${v === pick0 ? "selected" : ""}>${v}% · ${pw(p.wage * v / 100)}</option>`).join("")}</select></label><button class="btn sm" data-act="loanask" data-id="${p.id}">Ask</button></div><div id="lfit">${wageFitLine(p, p.wage * pick0 / 100, "card")}</div>
        <p class="small ${said ? "warn" : "muted"}">${esc(said || `${CL(p.club).name} want you to pay ${pw(loanPay(p) ?? 0)}.`)}</p>`}</div>` : ""}
      ${declBox(p)}
      ${(() => { const s = staffOf("recruit"); if (G.acadOnly) return ""; if (!s) return `<p class="small muted">Hire a head of recruitment and you can suggest players to them.</p>`; const on = suggested(p), canLoan = loanable(p), v = suggView(p, my(), false), vl = canLoan ? suggView(p, my(), true) : null;
        const cls = x => x.ok ? "good" : x.money ? "warn" : x.wait ? "" : "muted";
        return `<div class="sugg"><b class="small">${on ? `You've suggested ${on.loan ? "borrowing" : "signing"} him` : "Suggest him to your head of recruitment"}</b>
          <div class="row" style="margin-top:6px"><button class="btn sm" data-act="suggest" data-id="${p.id}">${on && !on.loan ? "Withdraw" : "Suggest signing"}</button>${canLoan ? `<button class="btn sm" data-act="suggest" data-id="${p.id}" data-loan="1">${on && on.loan ? "Withdraw" : "Suggest a loan"}</button>` : ""}</div>
          <p class="small ${cls(v)}"><b>${esc(s.name)}${canLoan ? " on signing" : ""}:</b> ${esc(v.w)}</p>${fitBtn(p, false)}${vl ? `<p class="small ${cls(vl)}"><b>On a loan:</b> ${esc(vl.w)}</p>${fitBtn(p, true)}` : ""}</div>`; })()}
      <details><summary class="small">What he's weighing up</summary>${factorBars(playerAppeal(p, wage || demandWage(p, my())), P_FACTORS)}</details>`;
  }
  // (1.2.253) Academy only: only your own academy graduates can be signed back.
  if (G.acadOnly && !mine && !lentOut && !acadBack(p)) acts = `<p class="small muted">Academy only: you can only sign players who came through your academy.</p>`;
  // Tabs: ratings (and what drives him), contract (yours) or transfer (another club's), stats, honours.
  const same = PCARD.id === p.id && !!$("#modal").innerHTML; if (PCARD.id !== p.id) PCARD = { id: p.id, tab: "ratings" };
  const deal = mine || lentOut ? "contract" : "offer", tab = PCARD.tab === "contract" || PCARD.tab === "offer" ? deal : PCARD.tab === "playing" && !pacts ? "ratings" : PCARD.tab;
  // (1.2.196) Transfers: how he joined, every move and his clubs (off the Contract and Stats tabs).
  const PT = [["ratings", "Ratings"], ...(G.club == null ? [] : [[deal, deal === "contract" ? "Contract" : "Offer"]]), ["transfers", "Transfers"], ["stats", "Stats"], ["honours", "Honours"]];  // (1.2.632) between clubs: no offer to make
  if (pacts) PT.splice(2, 0, ["playing", "Playing time"]);
  const PT_BAR = `<div class="chips ptabs" style="margin:12px 0">${PT.map(([k, l]) => `<button data-act="ptab" data-id="${p.id}" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join("")}</div>`;
  const RATINGS = `${compStatsHTML(p, "season")}${attrs}${mine ? depthSpotsHTML(p) : ""}${mine ? formTalkBox(p) : ""}
    ${(a => a ? `<p><b>${esc(a[0])}.</b> <span class="muted">${esc(a[2])}</span>${knownPlayer(p) ? "" : ` <span class="small muted">(scouting report)</span>`}</p>` : knownPlayer(p) ? "" : `<p class="small muted">Type of player: not known (your scouting isn't good enough to say).</p>`)(archRead(p))}
    ${knownPlayer(p) ? "" : `<p class="small muted">Scouting level ${Math.round(scoutLvl(p))}/20: ${scoutLvl(p) >= 16 ? "a detailed, reliable report" : scoutLvl(p) >= 10 ? "a decent report, with gaps" : scoutLvl(p) >= 5 ? "a thin report: treat it with care" : "barely a report at all"}.</p>`}
    ${(() => { const pr = prefsOf(p, P_FACTORS), wm = G.club == null ? 1 : wageMult(p, my()), h = homeOf(p), fit = G.club == null ? {} : systemFit(p);
      return `<p class="small"><b>What drives him:</b> ${[...personaOf(p), loyalWord(p)].filter(Boolean).map(esc).join(" · ")}${h ? ` · from ${p.near ? `near ${esc(p.near.replace(/ \(.*\)$/, ""))}, ` : ""}${esc(h)}${h === (my() || {}).region ? ' <span class="good">(your area)</span>' : ""}` : ""}.${abroadWord(p) ? ` ${esc(abroadWord(p))}` : ""}
        ${wm > 1.05 ? ` <span class="warn">He wants about ${Math.round((wm - 1) * 100)}% over the going rate${mine && (pr.top.includes("money") || wm > 1.1) ? ", and won't take a relegation pay cut quietly" : ""}.</span>` : wm < .95 ? ` <span class="good">He'd take about ${Math.round((1 - wm) * 100)}% less to play near home.</span>` : ""}
        ${mine && !p.acad ? (fit.slots === 0 ? ` <span class="bad">The manager's ${esc(mgr().form || "")} has no place for a ${POS_NAME[p.pos].toLowerCase()}.</span>` : fit.style < -.4 ? ` <span class="warn">The ${esc(STYLES[mgr().phil].l.toLowerCase())} style doesn't suit his game.</span>` : fit.style > .4 ? ` <span class="good">The ${esc(STYLES[mgr().phil].l.toLowerCase())} style suits him.</span>` : "")
          + (fit.mates >= .4 ? ` <span class="good">He clicks with the players around him.</span>` : fit.mates <= -.4 ? ` <span class="warn">He doesn't click with the players around him.</span>` : "") : ""}</p>`; })()}
    ${p.origin ? `<p class="small"><b>${p.origin.grad ? "How he came to the club" : "How he was found"}</b> <span class="muted">(${esc(seasonLabel(p.origin.y))})</span>: ${esc(p.origin.t)}</p>` : ""}
    ${p.sum && p.sum.y === G.year ? `<p class="small"><b>This summer:</b> ${esc(p.sum.t)}${sumMovesHTML(p.sum)}</p>` : ""}
    ${(h => h.length ? `<details class="small"><summary><b>Earlier summers</b> (${h.length})</summary>${h.map(S => `<p class="small" style="margin:6px 0"><b>Summer ${S.y}:</b> ${esc(S.t)}${sumMovesHTML(S)}</p>`).join("")}</details>` : "")([...(p.sums || []), p.sum].filter(S => S && S.y < G.year).sort((a, b) => b.y - a.y))}
    ${p.club >= 0 && p.age <= 27 && p.pot > p.ovr && challengeF(p) < 1 ? `<p class="small warn">Playing below his level (${CL(p.club).abroad ? `${esc(COUNTRY[CL(p.club).country].name)}'s league` : `the ${esc(LEAGUES[CL(p.club).lg].name)}`}, where the average starter is about ${Math.round(divLevel20(CL(p.club)))}): he's growing about ${Math.round((1 - challengeF(p)) * 100)}% slower than he would somewhere that tests him.</p>` : ""}
    ${p.clause && p.club >= 0 && !mine ? `<p class="small">Release clause: ${money(p.clause.fee)}, open to a bigger club${G.club == null ? "" : ` (${my().rep >= p.clause.rep ? "you qualify: that's his price to you" : "you're not big enough to trigger it yet"})`}.</p>` : ""}
    ${formWord(seasonForm(p)) ? `<p class="small good">Coming off ${formWord(seasonForm(p))}: clubs are taking notice.</p>` : ""}
    ${mine ? (p.rt ? rtBox(p) : p.loan && p.loan.to === G.club ? `<p class="small muted">He's on loan, so he can't retrain here. If you sign him permanently he gets a retrain with you, whatever his old club did.</p>` : retrainBox(p) + restyleBox(p)) : ""}`;
  const HONOURS = (honoursHTML(p) || `<p class="small muted">No honours yet.</p>`) + `
    ${(() => { const L = Object.entries(p.love || {}).filter(([, l]) => l >= FAV).map(([cid, l]) => `${legendAt(p, +cid) ? "a legend" : "a fan favourite"} at ${esc(G.clubs[+cid] ? G.clubs[+cid].name : "a former club")}`); return L.length ? `<p class="small"><b>Supporters' view:</b> ${L.join("; ")}.</p>` : ""; })()}
  `;
  if (p.acad && c && !mine && !isMine(c)) { const ok = yAppOK(p), ch = ok ? yAppChance(p) : 0;
    acts = `<div class="sugg"><b class="small">Approach him for your academy</b>${my().fac.acad.lvl ? p.age > 18 ? `<p class="small muted">Too old for an academy move.</p>` : p.yAsk === G.year ? `<p class="small muted">He turned you down this season. You can try again next season.</p>`
      : `<p class="small muted">${esc(c.name)} receive ${money(yAppFee(p))} in youth compensation, and he decides. A better academy and a bigger club pull him; being settled where he is, especially as a local lad, holds him. One approach a season.</p>
      <p class="small">${ch >= .6 ? 'He\'s <span class="good">likely to come</span>' : ch >= .35 ? "He could go either way" : ch >= .15 ? 'He\'s <span class="warn">unlikely to come</span>' : 'He\'s <span class="bad">very unlikely to come</span>'}.</p>
      <div class="row" style="margin-top:6px"><button class="btn sm" data-act="yapproach" data-id="${p.id}">Approach (${money(yAppFee(p))})</button></div>` : `<p class="small muted">You need an academy of your own first.</p>`}</div>`; }
  const STATS = `${compStatsHTML(p, "career")}${matchStatsHTML(p, "career")}${careerHTML(p)}${progressionHTML(p, mine, mine || (c && c.lg === (my() || {}).lg))}`;
  const TRANSFERS = `${mine ? `${tacts}<div style="margin:8px 0">${joinedLine(p)}</div>` : ""}${transfersHTML(p) || `<p class="small muted">No transfers on record.</p>`}
    ${p.hist.length ? `<p class="small muted" style="margin-top:6px">Clubs: ${p.hist.map(h => `${h[0]} ${esc(h[1])}`).join(" · ")}</p>` : ""}`;
  const PT_BODY = { ratings: RATINGS, contract: `${mine && !p.acad && !(p.loan && p.loan.to === G.club) && p.yrs <= 1 ? letGoBox(p) : ""}${mine && !p.acad && !(p.loan && p.loan.to === G.club) && !p.noRenew ? renewBox(p) : ""}${acts}${mine || (p.payLog || []).length ? contractHistoryHTML(p) : ""}`, offer: acts, playing: pacts, transfers: TRANSFERS, stats: STATS, honours: HONOURS }[tab] || RATINGS;
  MODAL_KEEP = same;
  modal(`<div class="modal-h" style="--mc:${c ? c.color : "var(--muted)"}"><div><p class="eyebrow">${POS_NAME[p.pos]}${p.pos !== "GK" ? ` · ${FOOT_NAME[footOf(p)].toLowerCase()}` : ""} · ${p.age} · ${esc(NAT_NAME[p.nat] || p.nat)}</p><h2>${esc(p.name)}${wkChip(p)}${acaChip(p)}${capChip(p)}${mine ? "" : ` <button class="fav-btn ${isFav(p.id) ? "on" : ""}" data-act="fav" data-id="${p.id}" aria-pressed="${isFav(p.id)}" title="${isFav(p.id) ? "Remove from favourites" : "Add to favourites"}">${isFav(p.id) ? "★" : "☆"}</button>`}</h2><p class="small muted">${archetypeOf(p) ? `<b class="arch">${esc(archetypeOf(p)[0])}</b> · ` : ""}${c ? esc(c.name) : p.club === -2 ? "Plays abroad" : "Free agent"}${p.acad ? " · academy" : ""}</p>${storyTags(p)}</div><button class="btn modal-x" data-act="close">✕</button></div>
    <div class="modal-b"><dl class="facts"><div><dt>Rating</dt><dd>${range(est)}${sumArrow(p, "Rating")}</dd></div><div><dt>Potential (est.)</dt><dd>${range(potEstimate(p))}${sumArrow(p, "Potential")}</dd></div><div><dt>Value</dt><dd>${money(valueOf(p))}</dd></div><div><dt>Wage</dt><dd>${pw(p.wage)}${p.loan && p.loan.to === G.club ? `<br><span class="small">you pay ${pw(myWage(p))} (${Math.round(p.loan.share * 100)}%)</span>` : p.loan && p.loan.from === G.club ? `<br><span class="small">you pay ${pw(p.wage * (1 - p.loan.share))} (${Math.round((1 - p.loan.share) * 100)}%)</span>` : ""}</dd></div>${homeTown(p) ? `<div><dt>From</dt><dd>${esc(homeTown(p))}</dd></div>` : ""}${dayJob(p) ? `<div><dt>Day job</dt><dd>${esc(dayJob(p))}</dd></div>` : ""}${p.sellOn && CL(p.sellOn.club) && !CL(p.sellOn.club).gone ? `<div><dt>Sell-on</dt><dd>${Math.round(p.sellOn.pct * 100)}% of his next fee to ${isMine(CL(p.sellOn.club)) ? "you" : esc(CL(p.sellOn.club).name)}</dd></div>` : ""}<div><dt>Contract</dt><dd>${p.acad ? "Youth terms" : contractLeft(p)}${!p.acad && contractType(p) ? `, ${contractType(p)}` : ""}${mine && !p.acad && !(p.loan && p.loan.to === G.club) ? `<br><span class="small">+25% if promoted, −25% if relegated</span>` : ""}</dd></div><div><dt>Season</dt><dd>${p.ban > 0 ? `<span class="bad">Suspended: ${p.ban} game${p.ban > 1 ? "s" : ""}</span><br>` : ""}${p.s.yc || p.s.rc ? `<span class="small muted">${p.s.yc || 0} booking${p.s.yc === 1 ? "" : "s"}${p.s.rc ? ` · ${p.s.rc} red` : ""}${(p.s.yc || 0) % 5 === 4 ? " · one more and he's banned" : ""}</span><br>` : ""}${(() => { const by = p.sc && p.sc.y === G.year ? Object.entries(p.sc.by) : []; if (by.length < 2 || p.club < 0) return `${apS(p.s.app, p.s.sub)} apps${p.club === G.club && (p.s.min || p.minT) ? ` (${(p.s.min || 0).toLocaleString("en-GB")} min${p.minT ? ` of ${p.minT.toLocaleString("en-GB")}` : ""})` : ""}, ${p.s.g} goal${p.s.g === 1 ? "" : "s"}, ${p.s.a} assist${p.s.a === 1 ? "" : "s"}`; const h = seasonAt(p, p.club); return `${apS(h[0], h[3])} app${h[0] === 1 ? "" : "s"}, ${h[1]} goal${h[1] === 1 ? "" : "s"}, ${h[2]} assist${h[2] === 1 ? "" : "s"} for ${esc(CL(p.club).short)}<br><span class="small muted">${by.filter(([cid]) => +cid !== p.club).map(([cid, v]) => `${apS(v[0], v[3])} apps, ${v[1]} goals for ${esc(CL(+cid) ? CL(+cid).short : "another club")}`).join("; ")}</span>`; })()}</dd></div><div><dt>Career</dt><dd>${apS(p.tot[0] + p.s.app, (p.tsub || 0) + (p.s.sub || 0))} apps, ${p.tot[1] + p.s.g} goals</dd></div>${p.inj ? `<div><dt>Injured</dt><dd class="bad">${p.inj} week${p.inj === 1 ? "" : "s"}<br><span class="small">${esc(injLabel(p).replace(/^(a|an) /, "").replace(/^./, x => x.toUpperCase()))}</span></dd></div>` : ""}</dl>
    ${unsBox(p)}${wsubLine(p)}${PT_BAR}${PT_BODY}</div>`);
}

/* ---------- Staff ---------- */
// A staff member's rating (his average, 1-20) beside his name, with his potential when he still has room to grow.
const staffBadge = s => { const a = staffAvg20(s), hi = sr20(staffPotRange(s)[1]), pt = staffPot20(s); return `<span class="srate rb${RBAND[clamp(a, 1, 20)]}" title="Rating ${a}${hi > a ? `, potential ${pt}` : ""}">${a}</span>${hi > a ? ` <span class="small muted">→</span> ${range20(String(pt).split("–").map(Number).length > 1 ? String(pt).split("–").map(Number) : [+pt, +pt])}` : ""}`; };
/* How a member of staff feels and why: the causes behind the trust figure, this season and last, and ways to put it
   right when the mood has soured. */
function staffMoodHTML(role, s) {
  const L = (s.tlog || []).filter(x => Math.abs(x.d) >= .05), M = s.mend || {}, low = s.trust < 55, B = s.tbase;
  const num = v => `<b class="num ${v < 0 ? "bad" : v > 0 ? "good" : "muted"}">${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v))}</b>`;
  const ys = [...new Set(L.map(x => x.y))].sort((a, b) => b - a);
  // From where he started to where he is now: the starting point, then every cause season by season (newest first).
  const season = y => { const R = L.filter(x => x.y === y).sort((a, b) => a.d - b.d), tot = sum(R, x => x.d);
    return `<div style="margin-top:6px"><div class="row between small"><span class="muted">${seasonLabel(y)}</span>${num(tot)}</div>${R.map(x => `<div class="row between small" style="padding:1px 0 1px 10px"><span>${esc(x.k)}${x.n > 1 ? ` <span class="muted">×${x.n}</span>` : ""}</span>${num(x.d)}</div>`).join("")}</div>`; };
  const btn = (how, l) => M[how] === G.year ? `<span class="small muted">${l}: done this season</span>` : `<button class="btn sm" data-act="mend" data-r="${role}" data-k="${how}">${l}</button>`;
  const forced = role === "manager" && (my().squad.some(id => P(id).force) || (G.depth && Object.keys(G.depth).length));
  const fix = `<div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">${btn("talk", "Clear the air")}${s.expiring ? "" : btn("pay", `Pay rise (to ${pw(Math.round(s.wage * 1.1 / 100) * 100)})`)}${btn("promise", "Promise not to interfere this season")}${forced ? btn("hands", "Leave team selection to " + pr(s, "him")) : ""}</div>
    <p class="small muted" style="margin-top:4px">A talk helps most once the cause has stopped. Break a promise and it costs twice as much. Grudges also fade on their own: trust drifts back up toward 60 week by week.</p>`;
  if (!B && !L.length) return "";
  return `<details ${low ? "open" : ""} style="margin-top:8px"><summary class="small"><b>How ${pr(s, "he")} got to ${Math.round(s.trust)}</b>${low ? ` <span class="${s.trust < 40 ? "bad" : "warn"}">· ${s.trust < 40 ? "at risk of resigning below 20" : "uneasy"}</span>` : ""}</summary>
    ${B ? `<div class="row between small" style="margin-top:6px"><span>${esc(B.k)}</span><b class="num">${Math.round(B.t)}</b></div>` : ""}
    ${ys.map(season).join("")}
    <div class="row between small" style="margin-top:6px;border-top:1px solid var(--line);padding-top:4px"><b>Now</b><b class="num">${Math.round(s.trust)}</b></div>
    ${low ? fix : `<p class="small muted" style="margin-top:6px">${pr(s, "He")}'s settled: nothing needs putting right.</p>`}</details>`;
}
/* (1.2.125) A staff member's numbers, side by side like a player's: what he's good at on the left, how he works (and
   how good he could become) on the right. Short labels, so nothing wraps; what the dials mean is spelled out underneath. */
const STAFF_SHORT = { tac: "Tactics", mot: "Motivation", dev: "Development", judge: "Judging", reach: "Scouting", neg: "Negotiation", net: "Contacts", prev: "Prevention", treat: "Treatment", cond: "Conditioning" };
function staffGrid(s, deltas) {
  const R0 = ROLES_STAFF[s.role], row = (l, v, t) => `<div class="attr-r"${t ? ` title="${esc(t)}"` : ""}><span>${l}</span>${v}</div>`;
  const ab = Object.entries(R0.attrs).map(([k, l]) => { const d = deltas && s.prev ? sr20(s.at[k]) - sr20(s.prev[k]) : 0;
    return row(`${STAFF_SHORT[k] || l}${d ? ` <span class="${d > 0 ? "good" : "bad"} small">${d > 0 ? "▲" : "▼"}${Math.abs(d)}</span>` : ""}`, rb(sr20(s.at[k])), l); }).join("");
  const ap = row("Hands-on", rb(s20(tolOf(s))), "With a hands-on owner: " + tolWord(s)[0]) + (s.role === "manager" ? row("Rotation", rb(s20(rotOf(s))), rotWord(s)) : "") + row("Potential", range20(staffPot20r(s)), `The average ${pr(s, "he")} could reach (an estimate)`);
  return `<div class="attr-groups"><div class="attr-g"><h4>Ability</h4>${ab}</div><div class="attr-g"><h4>Approach</h4>${ap}</div></div>
    <p class="small muted" style="margin-top:2px">Hands-on owner: <span class="${tolWord(s)[1]}">${tolWord(s)[0].toLowerCase()}</span>${s.role === "manager" ? ` · rotation: ${rotWord(s).toLowerCase()}` : ""} · potential is ${pr(s, "his")} likely best, estimated.</p>`;
}
function staffCard(role) {
  const s = staffOf(role), R0 = ROLES_STAFF[role];
  if (!s) return `<section class="card"><div class="card-h"><h2>${R0.l}</h2><span class="warn">Vacant</span></div><p class="muted" style="margin-bottom:10px">${role === "manager" ? "Picks the team, sets the tactics, develops the players. Without one, the club captain does it badly." : role === "recruit" ? "Signs and sells players within your budgets, renews contracts, and advises you on bids." : role === "med" ? "Keeps the squad fit: fewer injuries, quicker recoveries, sharper players. With no signings, every fit player counts." : "Runs the academy: the size and quality of each year's intake, and how the youngsters develop."}</p><button class="btn primary" data-act="cands" data-r="${role}">Find candidates</button></section>`;
  const ph = R0.phil[s.phil], pop = role === "manager" ? mgrPop(my()) : 0;
  return `<section class="card"><div class="card-h"><h2>${R0.l}</h2><span>${word(trustWord(s.trust))} <span class="muted small">trust ${Math.round(s.trust)}</span></span></div>
    <p class="lead"><b>${esc(s.name)}</b> ${staffStar(s)} ${staffBadge(s)}<span class="muted">, ${s.age}${partTimeClub(my()) ? " · part-time" : ""}</span></p>
    <p style="margin:6px 0"><span class="chip list">${esc(ph.l)}</span> ${esc(ph.d)}</p>${role === "manager" ? `<p class="small"><b>With the players:</b> ${pop >= .6 ? '<span class="good">adored</span>' : pop >= .4 ? '<span class="good">popular</span>' : pop >= .2 ? "getting to know them" : '<span class="muted">new to them</span>'} <span class="muted">(${Math.round(pop * 100)}%)${pop >= .4 ? `: losing ${pr(s, "him")} would upset the dressing room` : ""}</span></p>` : ""}<p class="small">${word(matchWord(visionMatch(s)))}</p>${exLine(s)}<p class="small"><b>Focus:</b> ${esc(R0.focus[s.focus])}${s.form ? ` · <b>Formation:</b> ${formHTML(s.form, s.phil)}` : ""}${role === "manager" ? ` · <b>Rotation:</b> ${rotWord(s)} ${rb(s20(rotOf(s)))}` : ""}</p>
    <div style="margin:10px 0">${staffGrid(s, true)}</div>
    ${role === "manager" ? `<p class="small">${pr(s, "His")} style with this squad: ${fitText(styleFit(pickXI(my()), s.phil))}.</p>${mgrXIHTML(s)}` : ""}
    ${s.retireY != null ? `<p class="small warn">Retiring at the end of the ${s.retireY > G.year ? "next " : ""}season.</p>` : ""}
    <p class="small muted">${pw(s.wage)} · ${s.expiring ? `<span class="warn">contract expired</span>` : `${s.yrs} year${s.yrs > 1 ? "s" : ""} left`} · releasing ${pr(s, "him")} costs ${money(payoff(s))}</p>
    ${staffMoodHTML(role, s)}
    <div class="row" style="margin-top:10px">${s.expiring ? `<button class="btn primary" data-act="renewstaff" data-r="${role}">Renew 3 years${staffAsk(s) != null ? ` (${pw(Math.max(s.wage, staffAsk(s)))})` : ""}</button>` : ""}<button class="btn" data-act="cands" data-r="${role}">Look for a replacement</button><button class="btn danger" data-act="dismiss" data-r="${role}">Dismiss</button></div></section>`;
}
function pgStaff() {
  // Tabs: everyone at a glance, then one per member of staff with his card and his targets for the season.
  const tab = SUB.staff || "all", TABS = [["all", "Overview"], ...staffRoles().map(r => [r, ROLES_STAFF[r].l])];
  const tabs = `<div class="chips" style="margin-bottom:14px">${TABS.map(([k, l]) => `<button data-act="sub" data-k="staff" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join("")}</div>`;
  if (tab !== "all") return `${tabs}<div class="grid2"><div class="stack">${staffCard(tab)}</div><div class="stack">${staffTargetsCard(tab)}</div></div>`;
  return `${tabs}<p class="small muted" style="margin-bottom:12px">The job attracts staff of about reputation ${Math.round(attraction())} (division, facilities, and your fortune). Better people will come for more money; the very best won't drop this far at all. Trust falls when you overrule them or a season goes badly; below 20 they resign.</p>
    <div class="grid3">${staffRoles().map(staffCard).join("")}</div>${favStaffCard()}`;
}
/* (1.2.573) Staff you've starred, and where they are now. */
function favStaffCard() {
  const F = G.favStaff || []; if (!F.length) return `<p class="small muted" style="margin-top:12px">Tap ☆ by a name (here or on the hiring list) to follow a member of staff.</p>`;
  return `<section class="card" style="margin-top:14px"><div class="card-h"><h2>Favourite staff</h2><span class="small muted">${F.length}</span></div>${F.map(n => { const w = staffWhere(n), i = w.s ? candidates(w.r).indexOf(w.s) : -1;
    return `<div class="row between small" style="padding:5px 0;gap:10px;flex-wrap:nowrap"><span>${i >= 0 ? `<button class="lnk" data-act="cand" data-r="${w.r}" data-n="${i}">${esc(n)}</button>` : `<b>${esc(n)}</b>`}<br><span class="${w.k}">${esc(w.t)}</span></span><button class="lnk" data-act="sfav" data-n="${esc(n)}" style="text-decoration:none">★</button></div>`; }).join("")}</section>`;
}
/* What a player or coach is weighing up: each factor's weight to him (his top two starred) and how you score on it. */
function factorBars(a, factors, who) {
  return `<div class="factors">${factors.filter(([k]) => a.pr.pri[k] != null).map(([k, l]) => { const v = a.f[k], top = a.pr.top.includes(k);
    return `<div class="factor ${top ? "top" : ""}" title="${esc(FACTOR_HELP[k] || "")}"><span>${top ? "★ " : ""}${l}</span><span class="fbar"><i style="width:${Math.round(v * 100)}%;background:${v >= .6 ? "var(--win)" : v >= .4 ? "var(--accent)" : "var(--loss)"}"></i></span><span class="muted small num">${Math.round(a.pr.pri[k] * 100)}%</span></div>`; }).join("")}</div>
    <p class="small muted">★ what ${who ? pr(who, "he") : "he"} cares about most. The bar is how well your club does on it; the figure is how much it weighs with ${who ? pr(who, "him") : "him"}.</p>`;
}
let CANDS = null, LOAN_SAY = null, BID_SAY = null;
const FSEL = new Set();  // first-team players ticked for a bulk protect / loan list / transfer list
const ASEL = new Set();  // academy players ticked for a bulk keep / contract / release
/* ---------- the staff search: a page like the transfer market ---------- */
const HIRE_F = { role: "manager", who: "yes", phil: "", focus: "", form: "", min: 0, wage: 0, age: 99, vis: "", st: "" };
/* Typical staff at each level: a sample of the kind of people working in each division (their reputation in that
   division's range), their average rating and the best of them, with the going rate for the job. Worked out once. */
let STAFF_LV = null;
function staffLevels() {
  if (STAFF_LV) return STAFF_LV;
  STAFF_LV = [];
  for (let t = 1; t <= 7; t++) {
    const lo = TIER_REP[t] - 4, hi = t > 1 ? TIER_REP[t - 1] - 4 : 99, row = { t };
    for (const r of Object.keys(ROLES_STAFF)) { const l = Array.from({ length: 400 }, () => staffAvg(genStaff(r, rf(lo, hi)))).sort((a, b) => a - b); row[r] = [sr20(avg(l)), sr20(l[Math.floor(l.length * .9)])]; }
    STAFF_LV.push(row);
  }
  return STAFF_LV;
}
function staffLevelsCard(role) {
  const t = (my() || {}).tier, rows = staffLevels(), roles = staffRoles();
  return `<details style="margin-bottom:10px"><summary class="small">Typical staff ratings by division</summary>
    <div class="tbl-wrap" style="margin-top:6px"><table class="sq"><thead><tr><th style="text-align:left">Division</th>${roles.map(r => `<th>${ROLES_STAFF[r].l}</th>`).join("")}<th>Going rate (${ROLES_STAFF[role].l.toLowerCase()})</th></tr></thead><tbody>
    ${rows.map(x => `<tr${x.t === t ? ' style="font-weight:700"' : ""}><td style="text-align:left">${TIER_NAME[x.t]}${x.t === t ? " (you)" : ""}</td>${roles.map(r => `<td class="num">${x[r][0]} <span class="muted small">best ${x[r][1]}</span></td>`).join("")}<td class="num">${pw(staffWage(role, TIER_REP[x.t]))}</td></tr>`).join("")}</tbody></table></div>
    <p class="small muted" style="margin-top:4px">Average rating of staff working at each level, and roughly the best one in ten. Going rate: what a typical club in that division pays for the job.</p></details>`;
}
function pgHire() {
  const F = HIRE_F, role = F.role, R0 = ROLES_STAFF[role], all = candidates(role), cur = staffOf(role);
  const rows = all.map(s => ({ s, ask: staffAsk(s), vm: visionMatch(s), avg: staffAvg(s) }));
  const yes = rows.filter(x => x.ask != null).length;
  let pool = F.who === "yes" ? rows.filter(x => x.ask != null) : rows;
  pool = pool.filter(x => (!F.phil || x.s.phil === F.phil) && (!F.focus || x.s.focus === F.focus) && (!F.form || x.s.form === F.form) && staffAvg20(x.s) >= F.min && x.s.age <= F.age
    && (!F.wage || (x.ask != null && x.ask <= F.wage)) && (!F.vis || (F.vis === "full" ? x.vm >= .75 : x.vm >= .5))
    && (!F.st || (F.st === "free" ? x.s.emp == null : x.s.emp != null)));
  // (1.2.306) For a manager: how well your squad suits each style, shown in the Style list and above the filters.
  const SF = role === "manager" ? (() => { const c = my(), sq = c.squad.map(P).filter(p => p && !p.acad && !(p.loan && p.loan.to !== c.id && p.loan.from === c.id)).map(p => ({ p })), xi = pickXI(c), o = {};
    for (const k of Object.keys(STYLES)) o[k] = sq.length ? (styleFit(sq, k) + (xi.length ? styleFit(xi, k) : styleFit(sq, k))) / 2 : 0;
    o.best = Object.keys(STYLES).sort((a, b) => o[b] - o[a])[0]; return o; })() : null;
  const sel = (k, opts) => `<select data-act="hf" data-k="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(F[k]) === String(v) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const WAGES = [0, 5e3, 10e3, 15e3, 25e3, 50e3, 100e3, 250e3, 500e3, 1e6, 2.5e6, 5e6];
  const attrCols = Object.entries(R0.attrs).map(([k, l]) => ({ k: "a_" + k, l: { tac: "Tactics", mot: "Motiv.", dev: "Develop", judge: "Judge", reach: "Scouting", neg: "Negot.", net: "Contacts" }[k] || l, r: true, v: x => x.s.at[k], f: x => `<b class="num">${rb(sr20(x.s.at[k]))}</b>` }));
  return `<div class="stack"><section class="card"><div class="card-h"><h2>Find staff</h2><button class="lnk small" data-act="page" data-p="staff">← Staff</button></div>
    <div class="chips" style="margin-bottom:12px">${staffRoles().map(k => [k, ROLES_STAFF[k]]).map(([k, r]) => `<button data-act="hrole" data-k="${k}" aria-pressed="${role === k}">${r.l}</button>`).join("")}</div>
    <p class="small muted" style="margin:-4px 0 10px">Going rate for a ${R0.l.toLowerCase()} at your club: <b>${pw(jobRate(role))}</b>. Better candidates ask up to about 2.5× that; anyone working at a higher-division club wants at least what they earn now.</p>
    <p class="small" style="margin-bottom:10px">${cur ? `Now: <b>${esc(cur.name)}</b>, ${esc(R0.phil[cur.phil].l)} · average ${rb(staffAvg20(cur))} · ${pw(cur.wage)}` : `<span class="warn">Vacant</span>`}</p>
    ${staffLevelsCard(role)}
    <div class="chips" style="margin-bottom:12px">${[["yes", `Would come (${yes})`], ["all", `Everyone (${all.length})`]].map(([k, l]) => `<button data-act="hf" data-k="who" data-v="${k}" aria-pressed="${F.who === k}">${l}</button>`).join("")}</div>
    ${SF ? `<p class="small" style="margin-bottom:10px">How your squad suits each style: ${Object.keys(STYLES).sort((a, b) => SF[b] - SF[a]).map(k => `${esc(STYLES[k].l)} ${fitText(SF[k])}`).join(" · ")}. <span class="muted">From your players' attributes (the squad and the current first XI); ★ marks the best fit in the list.</span></p>` : ""}
    <div class="filters">
      <label class="f">${role === "manager" ? "Style" : "Approach"}${sel("phil", [["", "Any"], ...Object.entries(R0.phil).map(([k, v]) => [k, SF ? `${v.l} · ${fitWord(SF[k])}${k === SF.best ? " ★" : ""}` : v.l])])}</label>
      <label class="f">Focus${sel("focus", [["", "Any"], ...Object.entries(R0.focus).map(([k, v]) => [k, v.split(":")[0]])])}</label>
      ${role === "manager" ? `<label class="f">Formation${sel("form", [["", "Any"], ...FORM_KEYS.map(k => [k, k])])}</label>` : ""}
      <label class="f">Min average${sel("min", [[0, "Any"], [5, "5+"], [8, "8+"], [10, "10+"], [12, "12+"], [14, "14+"], [16, "16+"]])}</label>
      <label class="f">Max wage${sel("wage", WAGES.map(v => [v, v ? pw(v) : "Any"]))}</label>
      <label class="f">Max age${sel("age", [[99, "Any"], [60, 60], [50, 50], [45, 45], [40, 40]])}</label>
      <label class="f">Vision${sel("vis", [["", "Any"], ["part", "At least partly shares it"], ["full", "Shares your vision"]])}</label>
      <label class="f">Status${sel("st", [["", "Anyone"], ["free", "Out of work"], ["emp", "At another club (poach)"]])}</label></div>
    <p class="small muted" style="margin-bottom:8px">${pool.length} match${pool.length === 1 ? "es" : ""}. Tap a column to sort; tap a name to see the card and offer the job. "Wants" is the least they'd accept.</p>
    ${sortTable("hire-" + role, [
      { k: "name", l: "Name", left: true, v: x => x.s.name, f: x => `<button class="lnk" data-act="cand" data-r="${role}" data-n="${all.indexOf(x.s)}">${esc(x.s.name)}</button>${x.s.ex ? ' <span class="chip acad">EX-PRO</span>' : ""}<br><span class="small muted">${esc(R0.phil[x.s.phil].l)}${x.s.form ? " · " + formHTML(x.s.form, x.s.phil) : ""}</span>` },
      { k: "age", l: "Age", r: true, v: x => x.s.age, f: x => x.s.age },
      { k: "rep", l: "Rep", r: true, v: x => x.s.rep, f: x => x.s.rep },
      { k: "avg", l: "Avg", r: true, v: x => staffAvg20(x.s) * 1000 + x.avg, f: x => `${rb(staffAvg20(x.s))}` },
      { k: "pot", l: "Pot.", r: true, v: x => { const [a, b] = staffPotRange(x.s); return a + b; }, f: x => `${range20(staffPot20r(x.s))}` },
      ...attrCols,
      { k: "tol", l: "Hands-on", r: true, v: x => tolOf(x.s), f: x => `<span title="${esc(tolWord(x.s)[0])}">${rb(s20(tolOf(x.s)))}</span>` },
      ...(role === "manager" ? [{ k: "rot", l: "Rotation", r: true, v: x => rotOf(x.s), f: x => `<span title="${rotWord(x.s)}">${rb(s20(rotOf(x.s)))}</span>` },
        { k: "foc", l: "Picks", left: true, v: x => x.s.focus, f: x => `<span class="small">${{ youth: "Youth", results: "Strongest side", balanced: "Balanced" }[x.s.focus] || ""}</span>` }] : []),
      { k: "vis", l: "Vision", v: x => x.vm, f: x => `<span class="small ${matchWord(x.vm)[1]}">${x.vm >= .75 ? "Shares" : x.vm >= .5 ? "Partly" : "Differs"}</span>` },
      { k: "ask", l: "Wants", r: true, v: x => x.ask ?? 1e12, f: x => x.ask != null ? pw(x.ask) : `<span class="small muted">${staffDropOK(x.s) ? "No" : "Won't drop"}</span>` },
      { k: "club", l: "Now at", left: true, v: x => x.s.emp != null ? CL(x.s.emp).name : "", f: x => x.s.emp != null ? `<span class="small">${esc(CL(x.s.emp).name)}<br><span class="muted">comp. ${money(poachFee(x.s))}</span></span>` : `<span class="small muted">Out of work</span>` },
    ], pool, { sort: { k: "avg", d: -1 }, limit: 200, quiet: true, empty: "Nobody matches these filters." })}
    <p class="small muted" style="margin-top:10px">Like players, coaches weigh up the whole job: the money, your club's standing, facilities, budgets, the squad, your ambition, and whether you let staff do their jobs. They won't drop more than two divisions below their standing.</p></section></div>`;
}
/* One candidate's card, with the job offer. */
function candModal(role, n) {
  const s = candidates(role)[n]; if (!s) return;
  const R0 = ROLES_STAFF[role], ph = R0.phil[s.phil], ask = staffAsk(s), no = ask == null;
  CANDS = { role, list: [s] };
  modal(`<div class="modal-h"><div><p class="eyebrow">${R0.l} · ${s.age} · reputation ${s.rep}${partTime(s.rep) ? " · part-time" : ""}</p><h2>${esc(s.name)} ${staffStar(s)} ${staffBadge(s)}</h2><p class="small">${no ? `<span class="muted">${staffDropOK(s) ? "Not interested at any price" : `Won't drop to the ${TIER_NAME[(my() || {}).tier]}`}</span>` : "Wants about " + pw(ask)}</p></div><button class="btn modal-x" data-act="close">✕</button></div>
    <div class="modal-b">${role === "manager" ? `<div class="chips" style="margin-bottom:12px"><button data-act="ctab" data-v="offer" aria-pressed="true">Job offer</button><button data-act="ctab" data-v="xi" aria-pressed="false">Probable XI</button></div><div id="ctab-xi" hidden>${mgrXIHTML(s, true)}</div>` : ""}<div id="ctab-offer"><p class="small"><span class="chip list">${esc(ph.l)}</span> ${esc(R0.focus[s.focus])}${s.form ? ` · ${formHTML(s.form, s.phil)}` : ""} · ${word(matchWord(visionMatch(s)))}</p>
      <p class="small muted">${esc(ph.d || "")}</p>
      ${exLine(s)}
      ${s.emp != null && !no ? `<p class="small warn" style="margin-top:6px">${s.coachOf != null ? "Manager" : "Working"} at ${esc(clubLabel(CL(s.emp)))}. They ask ${money(poachFee(s))} in compensation to let ${pr(s, "him")} go: offer what you like below, but too little and they'll say no (three goes, then they stop talking). ${pr(s, "He")} also wants a little more to leave a job${empDrop(s) >= 2 ? `, and ${empDrop(s)} divisions down from where ${pr(s, "he")} works now, a lot more (×${dropPremium(s).toFixed(1)})` : ""}.</p>` : ""}
      ${staffGrid(s)}
      ${role === "manager" ? `<p class="small muted">${pr(s, "His")} style with your current squad: ${fitText(styleFit(pickXI(my()), s.phil))}</p>` : ""}
      <details><summary class="small">What ${pr(s, "he")}'s weighing up</summary>${factorBars(staffAppeal(s, ask || effDemand(s)), S_FACTORS, s)}</details>
      ${s.compBlocked === G.year ? `<p class="small bad" style="margin-top:8px">${esc(CL(s.emp).name)} won't talk to you about ${pr(s, "him")} again this season.</p>` : no ? "" : `<div class="row" style="margin-top:10px"><label class="small">Offer £/wk <input type="text" inputmode="decimal" class="num-in" id="cw0" value="${fmtNum(Math.ceil(ask / 52 / 10) * 10)}"></label>${s.emp != null ? `<label class="small">Compensation £ <input type="text" inputmode="decimal" class="num-in" id="cc0" value="${fmtNum(poachFee(s))}"></label>` : ""}<label class="small">Years <select id="cy0">${[1, 2, 3, 4].map(y => `<option ${y === 3 ? "selected" : ""}>${y}</option>`).join("")}</select></label><button class="btn primary sm" data-act="hire" data-i="0">${s.emp != null ? `Poach him (${money(poachFee(s))})` : "Offer the job"}</button></div>`}</div></div>`);
}

/* Loan wages: who you've borrowed and lent, and the share of each wage you actually pay. */
function loanWagesCard(c) {
  const L = (G.loanList || []).map(id => G.players[id]).filter(p => p && p.loan && (p.loan.to === c.id || p.loan.from === c.id));
  if (!L.length) return "";
  const inn = L.filter(p => p.loan.to === c.id), out = L.filter(p => p.loan.from === c.id);
  const row = (p, pay, pct, where) => `<div class="row between small" style="padding:4px 0;gap:10px;flex-wrap:nowrap"><span><button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button><br><span class="muted">${esc(where)} · ${pct}% of ${pw(p.wage)}</span></span><b class="num">${pw(pay)}</b></div>`;
  const tIn = sum(inn, p => p.wage * p.loan.share), tOut = sum(out, p => p.wage * (1 - p.loan.share));
  return `<section class="card"><div class="card-h"><h3>Loan wages</h3><span class="small muted">what you pay</span></div>
    ${inn.length ? `<p class="small muted" style="margin-bottom:2px">Borrowed</p>${inn.map(p => row(p, p.wage * p.loan.share, Math.round(p.loan.share * 100), `from ${CL(p.loan.from).name}`)).join("")}` : ""}
    ${out.length ? `<p class="small muted" style="margin:8px 0 2px">Lent out (you still pay the rest)</p>${out.map(p => row(p, p.wage * (1 - p.loan.share), Math.round((1 - p.loan.share) * 100), `at ${CL(p.club).name}`)).join("")}` : ""}
    <dl class="ledger" style="margin-top:8px"><dt class="tot">Loan wages a year</dt><dd class="tot">${money(tIn + tOut)}</dd></dl>
    <p class="small muted" style="margin-top:6px">Already counted in player wages: you pay only your share of a borrowed player's wage.${inn.some(p => p.loan.redo && playerLoanTerms(p, CL(p.loan.from)).min < p.loan.share) ? ' <b class="warn">A loan can be renegotiated: open the player\'s card.</b>' : ""}</p></section>`;
}

/* ---------- Finances ---------- */
function pgFin() {
  const c = my(); c.prices.st ??= stRef(c); const f = matchdayForecast(c), T = c.tier, L = c.finLast;
  const row = (k, l) => `<tr><td style="text-align:left">${l}</td><td class="num">${money(c.fin[k] || 0)}</td><td class="num muted">${L ? money(L[k] || 0) : "—"}</td></tr>`;
  /* A setting: name and key figure on top, a compact £ box with − / + steps, an optional bar, a line of help. */
  const frozenIn = (l, note) => `<div class="setting"><div class="setting-h"><b>${l}</b><span class="small">frozen</span></div><div class="setting-c"><span class="money-in"><span>£</span><input type="text" class="num-in" value="${fmtNum(c.prices.ticket)}" disabled aria-label="${esc(l)}"></span></div><p class="small muted">Frozen at ${eur(c.prices.ticket)} until the end of ${seasonLabel(G.sTrust.freeze)}: you promised the supporters' trust. ${note}</p></div>`;
  const setting = ({ act, k, l, val, step, fig, bar, help, ref }) => `<div class="setting"><div class="setting-h"><b>${l}</b>${fig ? `<span class="small">${fig}</span>` : ""}</div>
    <div class="setting-c"><button class="btn sm" data-act="nudge" data-a="${act}" data-k="${k}" data-d="${-step}" aria-label="Less">−</button><span class="money-in"><span>£</span><input type="text" inputmode="decimal" class="num-in" data-act="${act}" data-k="${k}" value="${fmtNum(val)}" aria-label="${esc(l)}"></span><button class="btn sm" data-act="nudge" data-a="${act}" data-k="${k}" data-d="${step}" aria-label="More">+</button>${ref != null && Math.abs(val - ref) > step / 2 ? `<button class="lnk small" data-act="nudge" data-a="${act}" data-k="${k}" data-set="${ref}">Set to ${eur(ref)}</button>` : ""}</div>
    ${bar != null ? `<div class="use"><i style="width:${clamp(bar * 100, 0, 100)}%;background:${bar > 1 ? "var(--loss)" : bar > .9 ? "var(--accent)" : "var(--win)"}"></i></div>` : ""}
    <p class="small muted">${help}</p></div>`;
  const priceIn = (k, l, ref, step, note) => k === "ticket" && priceFrozen() ? frozenIn(l, note) : setting({ act: "price", k, l, val: c.prices[k], step, ref, fig: `typical ${eur(ref)}`, help: note });
  const budgetIn = (k, l, note, o = {}) => setting({ act: "budget", k, l, val: c.budget[k], step: o.step || stepFor(c.budget[k]), ref: o.ref, fig: o.fig, bar: o.bar, help: note });
  const tab = SUB.fin || "over", TABS = [["over", "Overview"], ["game", "Per game"], ["prices", "Prices"], ["budgets", "Budgets"], ["accounts", "Accounts"], ["loans", "Borrowing"]];
  const tabs = `<div class="chips" style="margin-bottom:14px">${TABS.map(([k, l]) => `<button data-act="sub" data-k="fin" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join("")}</div>`;
  const body = {
    over: () => `<div class="grid2"><div class="stack"><section class="card"><div class="card-h"><h2>Your money</h2></div><dl class="ledger"><dt>Club cash</dt><dd class="${c.cash < 0 ? "bad" : ""}">${money(c.cash)}</dd><dt>Your fortune</dt><dd>${money(G.owner.wealth)}</dd><dt>Put in so far</dt><dd>${money(G.owner.invested)}</dd></dl>
      <p class="small muted" style="margin:10px 0">An overdrawn club pays 10% a year interest.</p>
      <div class="row">${[1e5, 1e6, 1e7].map(v => `<button class="btn sm" data-act="invest" data-v="${v}" ${G.owner.wealth < v ? "disabled" : ""}>Put in ${money(v)}</button>`).join("")}</div>
      <div class="row" style="margin-top:8px"><input type="text" inputmode="decimal" class="num-in" id="inv-amt" placeholder="Amount"><button class="btn sm" data-act="investx">Put in</button><button class="btn sm" data-act="withdraw">Take out</button></div></section></div><div class="stack"><section class="card"><div class="card-h"><h3>A year at a glance</h3></div><dl class="ledger">
      <dt>Player wages</dt><dd>${money(wageBill(c))}</dd><dt>Staff wages</dt><dd>${money(staffBill(c))}</dd><dt>Upkeep</dt><dd>${money(upkeep(c))}</dd><dt>Academy + scouting</dt><dd>${money(c.budget.acad + c.budget.scout)}</dd>
      <dt>Sponsors</dt><dd>${money(sponsorTotal(c))}</dd><dt>Central money</dt><dd>${money(TV[T] * TV_EQUAL)} + merit ${money(tvMerit(T, 20, 20))}–${money(tvMerit(T, 1, 20))}</dd><dt>Matchday (est.)</dt><dd>${money((f.gate + f.conc - f.rent - f.ops) * G.leagues[c.lg].clubs.length - 1)}</dd></dl></section>${loanWagesCard(c)}</div></div>`,
    game: () => perGameHTML(c),
    prices: () => `<section class="card"><div class="card-h"><h2>Prices</h2></div><div class="settings">
      ${priceIn("ticket", "Match ticket", ticketRef(c), 1, `Forecast crowd ${f.crowd.toLocaleString("en-GB")} of ${capacity(c).toLocaleString("en-GB")}${f.hold ? `, ${f.hold.toLocaleString("en-GB")} of them season-ticket holders` : ""}: ${money(f.gate)} a game on the day.`)}
      ${priceIn("st", `Season ticket (${homeGames(c)} league home games)`, stRef(c), 5, G.phase === "summer"
        && !(c.st && c.st.y === G.year) ? `On sale now: the money comes in at the end of pre-season week 1. Forecast: ${stDemand(c).toLocaleString("en-GB")} sold (${Math.round(stDemand(c) / capacity(c) * 100)}% of the ground), ${money(stDemand(c) * c.prices.st)} up front. Holders don't pay on the day.`
        : `${stHolders(c) ? `${stHolders(c).toLocaleString("en-GB")} sold this season at ${money(c.st.price)}: ${money(c.st.n * c.st.price)}.` : "None sold this season."} A new price applies from next pre-season (forecast ${stDemand(c).toLocaleString("en-GB")}).`)}
      ${priceIn("conc", "Food & drink (average item)", REF_CONC[T], .5, `About ${money(f.conc)} profit a game${atHome(c) ? "" : " after your landlord's half"}.`)}
      ${priceIn("shirt", "Replica shirt", REF_SHIRT[T], 1, `About ${money(merchFor(c) * YEAR_TICKS())} profit a year.`)}
      ${c.fac.stadium.own && corpSeats(c) ? (c.prices.corp ??= corpRef(c), priceIn("corp", "Corporate seat (per season)", corpRef(c), 50, `${corpLet(c).toLocaleString("en-GB")} of ${corpSeats(c).toLocaleString("en-GB")} corporate seats sold: ${money(corpLet(c) * c.prices.corp)} a season.`)) : c.fac.stadium.own && atHome(c) ? `<div style="margin:14px 0"><b>Corporate seat (per season)</b><p class="small muted" style="margin-top:6px">No corporate seats exist at the ground.</p></div>` : ""}
      ${c.fac.stadium.own && c.fac.stadium.suites ? priceIn("suite", "Executive suite (per season)", suiteRef(c), 500, `${suitesLet(c)} of ${c.fac.stadium.suites} suites let: ${money(suitesLet(c) * c.prices.suite)} a season.`) : ""}
    </div><div class="row" style="margin-top:10px;gap:6px;flex-wrap:wrap"><b class="small" style="width:100%">Set to the most profitable price</b>${[["ticket", "Match ticket"], ["st", "Season ticket"], ["conc", "Food & drink"], ["shirt", "Shirt"], ...(c.fac.stadium.own && corpSeats(c) ? [["corp", "Corporate seats"]] : []), ...(c.fac.stadium.own && c.fac.stadium.suites ? [["suite", "Suites"]] : []), ["all", "All of them"]].map(([k, l]) => `<button class="btn sm${k === "all" ? " primary" : ""}" data-act="optprice" data-k="${k}">${l}</button>`).join("")}</div>
    <p class="small muted" style="margin-top:8px">Supporters notice prices well above the going rate and their mood suffers; cheap tickets win a little goodwill. The most profitable match and season ticket prices stop where they'd start to mind (20% and 30% over the going rate).</p></section>`,
    budgets: () => `${forecastCard(c)}<section class="card"><div class="card-h"><h2>Budgets</h2></div><div class="settings">
      ${budgetIn("wages", "Player wages (per year)", G.acadOnly ? "The manager won't renew contracts beyond it." : "Your head of recruitment won't sign players or renew contracts beyond it.", { fig: `${money(c.budget.wages)} a year = ${pw(c.budget.wages)} · ${money(wageBill(c))} used (${pw(wageBill(c))}) · <b>${money(Math.max(0, c.budget.wages - wageBill(c)))} left = ${pw(Math.max(0, c.budget.wages - wageBill(c)))} you can offer</b>`, bar: c.budget.wages ? wageBill(c) / c.budget.wages : 1 })}
      <div class="setting"><div class="setting-h"><b>Summer sales target</b><span class="num">${c.saleT && c.saleT.y === G.year && c.saleT.amt ? money(c.saleT.amt) : "none"}</span></div>
        <div class="row" style="gap:8px;margin-top:6px"><input type="text" inputmode="numeric" class="num-in" id="saletgt" placeholder="e.g. 100,000" value="${c.saleT && c.saleT.y === G.year && c.saleT.amt ? Math.round(c.saleT.amt).toLocaleString("en-GB") : ""}" style="max-width:150px"><button class="btn sm" data-act="saletgt">Set</button>${c.saleT && c.saleT.y === G.year && c.saleT.amt ? `<button class="btn sm" data-act="saletgt" data-clear="1">Remove</button>` : ""}</div>
        <p class="small muted">${c.saleT && c.saleT.y === G.year && c.saleT.amt ? `Raised ${money(saleRaised(c))} of ${money(c.saleT.amt)} this summer. ${c.squad.map(P).filter(p => p && p.list && p.listBy === "target").length} player(s) listed for it. ` : ""}While the summer window's open, spare players (not starting, not top of your depth chart, not protected, not academy) go on the transfer list until the target's covered; bids come in as usual. Once it's met, the rest come off.</p></div>
      ${G.acadOnly ? `<div class="setting"><div class="setting-h"><b>Transfer fees and scouting</b><span class="num">£0</span></div><p class="small muted">Academy only: no signings, so no transfer or scouting budget. They stay at zero.</p></div>` : budgetIn("transfer", "Transfer fees (this season)", "Fees for the players your head of recruitment signs come out of this.", { fig: `${money(c.spentT)} spent · ${money(Math.max(0, c.budget.transfer - c.spentT))} left`, bar: c.budget.transfer ? c.spentT / c.budget.transfer : (c.spentT ? 1.01 : 0) })}
      ${c.fac.acad.lvl ? budgetIn("acad", "Academy (per year)", "More means bigger, better intakes; less, smaller and weaker ones.", { ref: Math.round(acadRef(c.fac.acad.lvl)), fig: `normal ${money(acadRef(c.fac.acad.lvl))}` }) : `<div class="setting"><div class="setting-h"><b>Academy</b></div><p class="small muted">No academy yet. Build one on the Facilities page.</p></div>`}
      ${G.acadOnly ? "" : budgetIn("scout", "Scouting (per year)", "More lets your recruitment team see further and judge players better.", { ref: scoutRef(T), fig: `normal ${money(scoutRef(T))}` })}
      ${budgetIn("comm", "Community foundation (per year)", "School visits, coaching and charity work. It grows your support (more families), lifts supporters' mood and makes the club more attractive to sponsors. Nothing happens without it.", { ref: COMM_REF[T], fig: `usual ${money(COMM_REF[T])}` })}
    </div></section>`,
    accounts: () => `<section class="card"><div class="card-h"><h2>Accounts</h2><span class="muted small">this season · last season</span></div><div class="tbl-wrap"><table class="proj"><tbody>
      <tr class="sec"><td colspan="3">Income</td></tr>${row("gate", "Gate receipts")}${row("friendly", "Friendlies")}${row("stix", "Season tickets")}${row("conc", "Food & drink")}${row("suites", "Executive suites")}${row("events", "Stadium ventures & events")}${row("merch", "Merchandise")}${row("insclaim", "Insurance claims")}${row("oldground", "Sale of the old ground")}${row("spons", "Sponsorship")}${row("network", "Partner club fees")}${row("tv", "Central (TV) money")}${row("media", "Media deals")}${c.fin.para || (c.finLast || {}).para ? row("para", "Parachute payments") : ""}${row("prize", "Prize money")}${row("sales", "Player sales")}${row("sellon", "Sell-on clauses")}
      <tr class="tot"><td style="text-align:left">Total income</td><td class="num">${money(ledgerIncome(c.fin))}</td><td class="num muted">${L ? money(ledgerIncome(L)) : "—"}</td></tr>
      <tr class="sec"><td colspan="3">Costs</td></tr>${row("wages", "Player wages")}${row("staff", "Staff wages")}${row("amort", "Transfer fees (amortised)")}${row("writeoff", "Book value of players who left")}${row("rent", "Ground rent")}${row("mdops", "Match-day operations")}${row("travel", "Team and supporter travel")}${row("refunds", "Refunds to supporters")}${row("medical", "Medical treatment")}${row("insure", "Insurance premiums")}${row("util", "Utilities")}${row("grading", "Ground-grading works")}${row("comm", "Community foundation")}${row("tax", "Corporation tax")}${row("fac", "Facility upkeep")}${row("build", "Construction")}${row("pitch", "Pitch re-laying and resizing")}${row("acad", "Academy")}${row("scout", "Scouting")}${row("interest", "Interest")}${c.fin.directors || (c.finLast || {}).directors ? row("directors", "Directors") : ""}${row("feeders", "Feeder funding")}${row("breaks", "Breaking sponsor deals")}${row("dividend", "Dividends")}
      <tr class="tot"><td style="text-align:left">Total costs</td><td class="num">${money(ledgerCosts(c.fin))}</td><td class="num muted">${L ? money(ledgerCosts(L)) : "—"}</td></tr>
      <tr class="sec"><td colspan="3">Not counted above</td></tr>${row("buys", "Transfer fees paid (cash)")}${row("equity", "Shares sold")}${row("borrow", "Borrowed")}${row("repay", "Loan repayments")}${row("invest", "Your investment")}
      <tr class="tot"><td style="text-align:left">Result</td><td class="num ${ledgerIncome(c.fin) - ledgerCosts(c.fin) < 0 ? "bad" : "good"}">${money(ledgerIncome(c.fin) - ledgerCosts(c.fin))}</td><td class="num muted">${L ? money(ledgerIncome(L) - ledgerCosts(L)) : "—"}</td></tr>
    </tbody></table></div></section>`,
    loans: () => loansCard(),
  }[tab]();
  return tabs + body;
}

/* ---------- Commercial ---------- */
function pgComm() {
  const c = my();
  return `${commOpen() ? `<p class="small good" style="margin-bottom:8px"><b>The commercial window is open</b> (${G.phase === "summer" ? "pre-season" : "a one-off, for the rest of this season"}): ask for offers, sign deals or replace a sponsor now.</p>` : `<p class="small warn" style="margin-bottom:8px"><b>The commercial window is closed</b> until pre-season: you can't ask the agency for offers or replace a sponsor. A slot with no sponsor can still be filled from the offers brands make; the deal runs to the end of the season like any other (the part-season counts as its first year), and pays for the rest of this one.</p>`}<p class="small muted" style="margin-bottom:12px">Brands pay according to your division, your standing and the size and mood of your support. Offers last a few weeks. Longer deals pay a little less a year but lock it in, which is good while you're small and bad once you've grown. Each deal pays a bonus if you're promoted. Deals get better as the club grows (promotion, a bigger and happier support, a higher standing, a good league position, full crowds): once you've outgrown a deal by a quarter you can ask for new terms, and brands come to you when you've outgrown it by half.</p>
  ${brandGood() >= .05 && brandWary() < .05 ? `<p class="small good" style="margin-bottom:8px"><b>Brands think well of you:</b> you honour your deals, so offers are about ${Math.round((brandMult() - 1) * 100)}% higher${brandGood() >= .25 ? ", a fourth brand joins in" : ""}, and more brands come to you unprompted.</p>` : ""}
  ${brandWary() >= .05 ? `<p class="small warn" style="margin-bottom:8px"><b>Brands are wary of you</b> after ${(G.broken || []).length === 1 ? "a broken deal" : "broken deals"} (${(G.broken || []).slice(0, 3).map(b => `${esc(b.brand)}, ${b.y}`).join("; ")}): ${Math.max(1, 3 - Math.round(brandWary() * 3))} offer${Math.max(1, 3 - Math.round(brandWary() * 3)) > 1 ? "s" : ""} per deal instead of three, about ${Math.round(brandWary() * 35)}% lower, and few come to you unprompted. It fades each summer.</p>` : ""}
  <div class="grid2 needs">${Object.entries(SLOTS).map(([k, S]) => {
    const avail = !S.need || S.need(c), d = c.deals.find(x => x.slot === k), offers = c.offers.filter(o => o.slot === k);
    return `<section class="card"><div class="card-h"><h3>${S.l}</h3>${d ? `<span class="good small">${d.yrs} yr left</span>` : ""}</div>
      ${!avail ? `<p class="muted small">${k === "stadium" ? "You need a stadium of your own." : "You need a training ground of level 2 or better."}</p>` :
      `${d ? `<p><b>${esc(d.brand)}</b> · ${money(d.amt)}/yr · promotion bonus ${money(d.bonus)}</p>` : `<p class="muted">No sponsor.</p>`}
      ${offers.length && canSign(c, k) ? `<div class="stack" style="margin-top:10px;gap:8px">${offers.map((o, i) => `<div class="row between offer"><span><b>${esc(o.brand)}</b>${o.renew ? ' <span class="chip acad">renewal</span>' : ""}<br><span class="small muted">${o.yrs} yr · bonus ${money(o.bonus)} · expires in ${o.exp} wk</span></span><span class="row"><b class="num">${money(o.amt)}/yr</b><button class="btn sm primary" data-act="sponsor" data-k="${k}" data-i="${i}">Sign</button></span></div>`).join("")}</div>
        ${d && breakFee(d) && offers.some(o => o.brand !== d.brand) ? `<p class="small warn" style="margin-top:6px">Signing a new brand breaks ${esc(d.brand)}'s deal: ${money(breakFee(d))} compensation (half of what it still had to pay), and other brands will be warier of you for a few seasons.${offers.some(o => o.brand === d.brand) ? ` Renewing early with ${esc(d.brand)} breaks nothing: it costs you nothing and counts in your favour.` : ""}</p>` : ""}` : ""}
      ${d && d.yrs > 0 && dealGrowth(c, d) >= 1.1 ? `<p class="small good">The club has grown: this slot would fetch about ${money(commercialValue(c) * S.share)} a year now (${Math.round((dealGrowth(c, d) - 1) * 100)}% more)${commOpen() ? "" : "; you can renegotiate next pre-season"}.</p>` : ""}
      ${commOpen() && (!d || d.yrs <= 1 || dealGrowth(c, d) >= 1.25 || commExtraOn()) ? `<button class="btn sm" style="margin-top:10px" data-act="askoffers" data-k="${k}" ${(c.ask || {})[k] > G.week + G.year * 100 - 4 && (c.ask || {})[k] ? "disabled" : ""}>Ask the agency for new offers</button>` : ""}`}
    </section>`; }).join("")}</div>`;
}

/* ---------- Facilities ---------- */
function psizeHTML(c) {
  const S = c.fac.stadium, cur = S.psize || "std", top = c.tier <= PSIZE_STD_TIER, m = staffOf("manager");
  const fit = k => { if (!m) return ""; const f = PSIZE[k].m[m.phil] || 0; return f > 0 ? ` · <span class="good">suits ${esc(m.name)}'s ${STYLES[m.phil].l.toLowerCase()}</span>` : f < 0 ? ` · <span class="warn">works against ${esc(m.name)}'s ${STYLES[m.phil].l.toLowerCase()}</span>` : ""; };
  return `<p class="small" style="margin-bottom:6px"><b>Size:</b> ${PSIZE[psizeOf(c)].l} (${PSIZE[psizeOf(c)].dim})${top ? ` <span class="muted">· the ${TIER_NAME[c.tier]} insists on the standard size</span>` : ""}</p>
    ${top ? "" : Object.entries(PSIZE).map(([k, P]) => `<div class="row between offer"><span><b>${P.l}</b> · ${P.dim}${k === cur ? ' <span class="good small">current</span>' : ""}<br><span class="small muted">${P.d}${fit(k)}${P.room && siteRoom(S) < P.room ? ` <span class="warn">Needs room for ${P.room} places on the site.</span>` : ""}</span></span>${k === cur ? "" : psizeOK(c, k) ? `<button class="btn sm" data-act="psize" data-k="${k}">${money(psizeCost(c))}</button>` : `<span class="small muted">${G.phase === "summer" ? "No room" : "Summer only"}</span>`}</div>`).join("")}`;
}
/* How much interest businesses have in hospitality at the new ground (the same demand as now: it follows the
   division, the club's standing and the supporters' mood, not the size of the ground), what each would earn, and the
   cost of building it in. */
function hospInterest(d, c, tot) {
  const bx = d.suites || 0, cs = d.corp || 0, bMax = Math.floor(tot / 250), cMax = Math.floor((d.stands.W.cap || 0) * .15);
  const bWant = Math.floor(suiteDemand(c) * priceFactor(suiteRef(c), suiteRef(c), 1.5)), cWant = Math.floor(suiteDemand(c) * 15);
  const lvl = (want, n) => want <= 0 ? ['<span class="bad">no interest</span>', "bad"] : n > want * 1.1 ? [`<span class="warn">more than businesses want</span>`, "warn"] : n >= want * .8 ? ['<span class="good">about right</span>', "good"] : ['<span class="good">strong: room for more</span>', "good"];
  const word = w => w >= 40 ? "very strong" : w >= 15 ? "strong" : w >= 5 ? "moderate" : w > 0 ? "weak" : "none";
  return `<div class="sugg" style="margin-top:8px"><b class="small">Interest from businesses</b>
    <p class="small"><b>Executive boxes</b> (up to ${bMax} here): interest is ${word(bWant)}, about <b>${bWant}</b> would be taken at the going rate (${money(suiteRef(c))} a season). ${bx ? `Your ${bx}: ${lvl(bWant, bx)[0]}; they'd earn about ${money(Math.min(bx, bWant) * suiteRef(c))} a season and cost ${money(bx * boxCost(c, tot) * .85)} to build in (${money(boxCost(c, tot) * .85)} each).` : "None planned."}</p>
    <p class="small"><b>Corporate seats</b> (up to ${cMax.toLocaleString("en-GB")} in the Main stand): interest is ${word(cWant / 15)}, about <b>${cWant.toLocaleString("en-GB")}</b> would sell at ${money(corpPx(c))} a season. ${cs ? `Your ${cs.toLocaleString("en-GB")}: ${lvl(cWant, cs)[0]}; they'd earn about ${money(Math.min(cs, cWant) * corpPx(c))} a season and cost ${money(cs * corpCost(c) * .85)} to fit (${money(corpCost(c) * .85)} a seat, ${money(corpUpkeep(c))} a season to run).` : "None planned."}</p>
    <p class="small muted">Interest grows with success, a higher division and happier supporters. Hospitality is quieter than the rest of the ground: ${(() => { const h = Math.min(.5, (cs + bx * 12) / Math.max(1, tot)); return h ? `these would make up ${Math.round(h * 1000) / 10}% of the crowd and take a little off your home advantage (about ${Math.round(h * 3 / 2.6 * 100)}% of it)` : "none planned, so no effect on the atmosphere"; })()}.</p></div>`;
}
/* The stand-by-stand designer for a new ground: capacity, seats or terrace, roof, for each stand; a family stand;
   corporate seats. Each change re-quotes. */
function standDesigner(d, c) {
  const tot = sum(Object.values(d.stands), x => x.cap || 0);
  const extras = `<h3 style="margin:12px 0 6px">Extras built with the ground</h3><p class="small muted">Built at the same time for 15% less, and ready on opening day. Each takes room on the plot.</p>
    ${Object.entries(VENTURES).map(([k, V]) => { const on = (d.vent || []).includes(k), ok = designVentOK(d, tot, k);
      return `<label class="row between offer" style="gap:8px"><span><b>${V.l}</b><br><span class="small muted">${ok ? `${money(VENTURES[k].cost(designShell(d, tot)) * .85)} · room for ${ventSpace(k, tot).toLocaleString("en-GB")} places` : "Needs a bigger ground (or the club shop first)"}</span></span><input type="checkbox" data-act="sd" data-k="vent.${k}" ${on ? "checked" : ""} ${ok || on ? "" : "disabled"}></label>`; }).join("")}`;
  return `<div class="tbl-wrap"><table class="sq designer"><thead><tr><th style="text-align:left">Stand</th><th>Places</th><th>Type</th><th>Style</th></tr></thead><tbody>
    ${Object.entries(SIDES).map(([k, l]) => { const x = d.stands[k]; return `<tr><td style="text-align:left">${l}<br><label class="small muted" style="white-space:nowrap"><input type="checkbox" data-act="sd" data-k="${k}.roof" ${x.roof ? "checked" : ""}> roof</label></td>
      <td><input type="text" inputmode="numeric" class="num-in" style="width:4.2em" data-act="sd" data-k="${k}.cap" value="${fmtNum(x.cap)}" aria-label="${l} places"></td>
      <td><select data-act="sd" data-k="${k}.type" style="max-width:5.4em;padding-left:6px;padding-right:2px"><option value="seat" ${x.type === "seat" ? "selected" : ""}>Seats</option><option value="terrace" ${x.type === "terrace" ? "selected" : ""}>Terrace</option></select></td>
      <td><select data-act="sd" data-k="${k}.style" aria-label="Style" style="max-width:5.6em;padding-left:6px;padding-right:2px">${Object.entries(STAND_STYLES).map(([sk, St]) => `<option value="${sk}" ${(x.style || "std") === sk ? "selected" : ""}>${St.s}</option>`).join("")}</select></td></tr>`; }).join("")}
    </tbody></table></div>
    <details class="small" style="margin-top:6px"><summary>What the stand styles do</summary>${Object.values(STAND_STYLES).map(St => `<p class="small" style="margin:4px 0"><b>${St.l}</b> (${St.cost === 1 ? "standard cost" : St.cost < 1 ? `${Math.round((1 - St.cost) * 100)}% cheaper` : `${Math.round((St.cost - 1) * 100)}% more expensive`}${St.land < 1 ? `, ${Math.round((1 - St.land) * 100)}% less land a place` : ""}): ${St.d}</p>`).join("")}</details>
    <div class="filters" style="margin-top:8px"><label class="f">Shape of the ground<select data-act="sd" data-k="shape">${Object.entries(GROUND_SHAPES).map(([k, Sh]) => `<option value="${k}" ${(d.shape || "classic") === k ? "selected" : ""}>${Sh.l}${Sh.cost !== 1 ? ` (${Sh.cost < 1 ? "−" : "+"}${Math.round(Math.abs(Sh.cost - 1) * 100)}%)` : ""}</option>`).join("")}</select></label></div>
    <p class="small muted" style="margin:4px 0">${esc((GROUND_SHAPES[d.shape] || GROUND_SHAPES.classic).d)}${(GROUND_SHAPES[d.shape] || {}).max && Math.round(tot * GROUND_SHAPES[d.shape].cap) > GROUND_SHAPES[d.shape].max ? ` <span class="bad">Too big for this shape: at most ${GROUND_SHAPES[d.shape].max.toLocaleString("en-GB")}.</span>` : ""}</p>
    <h3 style="margin:12px 0 6px">Signature features</h3>${Object.entries(FEATURES).map(([k, F]) => `<label class="row between offer" style="gap:8px"><span><b>${F.l}</b> <span class="small muted">+${money(Math.round(F.cost(Math.round(tot * (GROUND_SHAPES[d.shape] || GROUND_SHAPES.classic).cap)) * .85 / 1e4) * 1e4)}</span><br><span class="small muted">${esc(F.d)}</span></span><input type="checkbox" data-act="sd" data-k="feat.${k}" ${(d.feat || {})[k] ? "checked" : ""}></label>`).join("")}
    <div class="filters" style="margin-top:8px"><label class="f">Family stand<select data-act="sd" data-k="family"><option value="">None</option>${Object.entries(SIDES).map(([k, l]) => `<option value="${k}" ${d.family === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      <label class="f">Corporate seats (Main stand)<input type="text" inputmode="numeric" class="num-in" data-act="sd" data-k="corp" value="${d.corp || 0}"></label>
      <label class="f">Executive boxes<input type="text" inputmode="numeric" class="num-in" data-act="sd" data-k="suites" value="${d.suites || 0}"></label>
      <label class="f">Facilities<select data-act="sd" data-k="amen">${(() => { const base = amenBase(d); return [1, 2, 3, 4, 5].map(l => `<option value="${l}" ${(d.amen || base) === l ? "selected" : ""}>Level ${l}${l > base ? ` (+${money(designAmenCost(tot, l, base))})` : l === base ? (base === 2 ? " (standard)" : " (as now)") : ""}</option>`).join(""); })()}</select></label>
      <label class="f">Undersoil heating<span class="row" style="gap:6px;align-items:center"><input type="checkbox" data-act="sd" data-k="heat" ${d.heat || (rebuildDraft(d) && c.fac.stadium.heat) ? "checked" : ""}> <span class="small">${rebuildDraft(d) && c.fac.stadium.heat ? "already installed" : `+${money(designHeatCost(tot))}`}</span></span></label></div>${hospInterest(d, c, tot)}${extras}
    <p class="small muted" style="margin-top:6px">Terraces cost about half as much a place, are louder (a bigger home advantage, happier supporters), while corporate seats and boxes are quieter (a slightly smaller one) and sell a fifth cheaper; the Premier and First Divisions are all-seater. A roof keeps the crowd coming in bad weather (+20% to build). A family stand grows the support faster and sells more shirts. Corporate seats (up to 15% of the Main stand) and executive boxes (one per 250 places) are sold to businesses by the season; boxes built with the ground cost 15% less than fitting them later.</p>`;
}
const closedNote = (d, c) => { const t = sum(Object.values(d.stands), x => x.type === "terrace" ? x.cap || 0 : 0); return t ? ` <span class="small muted">(${t.toLocaleString("en-GB")} on terraces${c.tier <= ALL_SEATER ? ": closed in this division" : ""})</span>` : ""; };
function progress(b) { const done = b.total - b.left, plan = b.plan || 0;
  return done < plan ? `<p class="small">Planning and approvals: ${done} of ${plan} weeks ${bar(done, plan)}<br><span class="muted">Then about ${b.total - plan} weeks of construction.</span></p>` : `<p class="small">Under construction: ${done - plan} of ${b.total - plan} weeks ${bar(done - plan, b.total - plan)}</p>`; }
// Ground ages and history: your grounds (opened, closed, capacity) and each stand's build year.
const ageWord = a => a >= 80 ? ["historic, badly dated", "bad"] : a >= 60 ? ["old and dated", "warn"] : a >= 30 ? ["mature", ""] : a >= 10 ? ["modern", "good"] : ["brand new", "good"];
// Your academy's name: earned by graduates who become first-team regulars.
// (1.2.299) How the reputation is worked out, with the club's own numbers.
function pedigreeHow(c) {
  const eng = G.clubs.filter(x => (!x.gone || x.abroad) && !x.abroad).sort((a, b) => (b.ysc || 0) - (a.ysc || 0)), rank = eng.indexOf(c) + 1, sc = c.ysc || 0;
  const at = i => eng[i] ? (eng[i].ysc || 0) : 0, renLine = Math.max(6, at(PED_N.eng[0] - 1)), goodLine = Math.max(2, at(PED_N.eng[0] + PED_N.eng[1] - 1));
  const now = Object.values(G.players).filter(q => q && !q.acad && q.yAcad === c.id && (q.s && q.s.app || 0) >= 20 && r20(q.ovr) >= 13), pts = sum(now, q => r20(q.ovr) >= 18 ? 3 : r20(q.ovr) >= 16 ? 2 : 1);
  const f = n => (Math.round(n * 10) / 10).toLocaleString("en-GB");
  return `<details style="margin-top:8px"><summary class="small"><b>How it's worked out</b></summary>
    <p class="small" style="margin:6px 0"><b>1. Production points.</b> Every summer, each player who came through your academy and played 20 or more games that season, for you or any other club, earns points by his rating: <b>1</b> if rated 13 to 15, <b>2</b> if 16 or 17, <b>3</b> if 18 or more. Below 13 he doesn't count.</p>
    <p class="small" style="margin:6px 0"><b>2. A running score.</b> Your score keeps 80% of last year's each summer, then that season's points are added. One good generation lifts it for years; without new graduates it fades.</p>
    <p class="small" style="margin:6px 0"><b>3. Ranked against everyone.</b> England's clubs are ranked by score. The top ${PED_N.eng[0]} (with a score of at least 6) are <span class="good">renowned</span>: +8 potential for the best, down to +4. The next ${PED_N.eng[1]} (at least 2) have <span class="good">a good record</span>: +3.8 down to +2.2. Everyone else gets a little from their own score, up to +1.5, and a few clubs have a poor record that costs potential. Clubs abroad are ranked separately (top ${PED_N.abroad[0]} renowned, next ${PED_N.abroad[1]} good, with no more than ${PED_BIG_MAX} renowned in Germany, Spain, Italy and France together).</p>
    <p class="small" style="margin:6px 0"><b>4. What it does.</b> The bonus is added to the potential of every player in each new intake, and a better name finds more gems (exceptional prospects).</p>
    <p class="small" style="margin:6px 0"><b>Your numbers:</b> score ${f(sc)}, ${ORD(rank)} in England. Renowned needs about ${f(renLine)}; a good record about ${f(goodLine)}. This season so far, ${now.length ? `${now.length} graduate${now.length > 1 ? "s" : ""} would count (${pts} point${pts > 1 ? "s" : ""}): ${now.slice(0, 6).map(q => esc(q.name)).join(", ")}${now.length > 6 ? "…" : ""}` : "none of your graduates have played 20 games at 13 or more"}. Points are added in the summer.</p></details>`;
}
function pedigreeCard(c) {
  const v = youthPedigree(c), w = pedigreeWord(c), top = G.clubs.filter(x => !x.gone && !x.abroad && !isMine(x) && youthPedigree(x) >= 4).sort((a, b) => youthPedigree(b) - youthPedigree(a)).slice(0, 5);
  return `<section class="card"><div class="card-h"><h2>Academy reputation</h2><span class="small ${w ? w[1] : "muted"}">${w ? w[0] : "No reputation yet"}</span></div>
    <p class="small muted">Young players choose academies with a name for bringing players through. Yours grows each season your graduates play regularly at a good level, wherever they play, and fades slowly without them. A better reputation lifts every intake and finds more gems.${v ? ` Right now it adds about ${v > 0 ? "+" : ""}${v.toFixed(1)} to each player's potential.` : ""}</p>
    ${pedigreeHow(c)}
    ${top.length ? `<p class="small" style="margin-top:8px">Clubs renowned for youth: ${top.map(x => `<button class="lnk" data-act="club" data-id="${x.id}">${esc(x.name)}</button> <span class="muted">(${TIER_NAME[x.tier]})</span>`).join(", ")}.</p>` : ""}</section>`;
}
// What the setting does, in a line: crowds, noise, spending, land next door, vacant land, the support it draws.
function locEffects(c) {
  const L = LOC(c), pc = x => `${x > 1 ? "+" : ""}${Math.round((x - 1) * 100)}%`, out = [];
  if (L.att !== 1) out.push(`crowds ${pc(L.att)}${locOf(c) === "rural" ? " (a car park makes up for it)" : ""}`);
  if (L.adv) out.push(L.adv > 0 ? "a louder home crowd" : "a quieter home crowd");
  if (L.conc !== 1) out.push(`match-day spending ${pc(L.conc)}`);
  out.push(L.resi > 1 ? `houses next door cost ${L.resi}× local land${L.anger > 1 ? " and clearing them is bitterly resented" : ""}` : "land next door at about the local price, and nobody minds");
  out.push(L.vac >= .6 ? "vacant land next door comes up often" : L.vac >= .3 ? "vacant land next door comes up now and then" : "vacant land next door is rare");
  const mx = Object.entries(L.mix).filter(([, v]) => v > 0).map(([k]) => FAN_KINDS[k][0].toLowerCase()); if (mx.length) out.push(`it draws more ${mx.join(" and ")} supporters over time`);
  return out.join(" · ").replace(/^./, x => x.toUpperCase()) + ".";
}
function groundHistory(c) {
  const S = c.fac.stadium, h = S.hist || [];
  if (!S.own && !h.length) return `<section class="card"><div class="card-h"><h2>Ground history</h2></div><p class="small muted">No ground of your own yet: the club rents ${esc(ground(c).name)}.</p></section>`;
  const a = groundAge(c), w = ageWord(a);
  return `<section class="card"><div class="card-h"><h2>Ground history</h2></div>
    ${S.own ? `<p><b>${esc(S.name)}</b>, opened ${S.opened} (${a ? `${a} year${a > 1 ? "s" : ""} old` : "this year"}) · <span class="small ${w[1]}">${w[0]}</span></p>
    <p class="small ${standUpkeepF(S) > 1.25 ? "warn" : "muted"}">Stadium upkeep ${money(stadiumUpkeep(c))}/yr${standUpkeepF(S) > 1.005 ? ` (${Math.round((standUpkeepF(S) - 1) * 100)}% more because of its age; rebuilding the oldest stands brings it down)` : ""}.</p>
    <dl class="ledger" style="margin-top:6px">${Object.entries(SIDES).map(([k, l]) => { const x = standsOf(S)[k]; const f = ageUpF(G.year - standYr(S, k)); return `<dt>${l}</dt><dd class="small">built ${standYr(S, k)}${x.ext ? `, extended ${x.ext}` : ""}${f > 1.005 ? ` · <span class="${f > 1.5 ? "bad" : "warn"}">upkeep +${Math.round((f - 1) * 100)}%</span>` : ""}</dd>`; }).join("")}</dl>` : ""}
    ${h.length ? `<h3 style="margin:12px 0 6px">Former grounds</h3>${h.slice().reverse().map(g => `<div class="row between offer"><span>${esc(g.name)}<br><span class="small muted">${g.from}–${g.to} · ${g.cap.toLocaleString("en-GB")} capacity</span></span></div>`).join("")}` : ""}</section>`;
}
function pgFac() {
  const c = my(), S = c.fac.stadium;
  let st = `<section class="card"><div class="card-h"><h2>Stadium</h2><span class="small muted">${S.own ? `${esc(S.name)} <button class="lnk small" data-act="stadname">Rename</button>` : "Rented"}</span></div>
    <dl class="ledger"><dt>Capacity</dt><dd>${capacity(c).toLocaleString("en-GB")}</dd><dt>Season tickets</dt><dd>${stHolders(c) ? `${stHolders(c).toLocaleString("en-GB")} (${Math.round(stHolders(c) / capacity(c) * 100)}%)` : G.phase === "summer" ? `on sale: about ${stDemand(c).toLocaleString("en-GB")}` : "none this season"}</dd>
    <dt>Facilities</dt><dd>Level ${ground(c).amen} of 5</dd>${S.own ? `<dt>Executive suites</dt><dd>${S.suites || 0} (room for ${suiteMax(c)})</dd><dt>Pitch</dt><dd>${word(pitchWord(S.pitch))} ${Math.round(S.pitch)}/100 · ${PITCH[S.ptype || "grass"].l}</dd><dt>Upkeep</dt><dd>${money(stadiumUpkeep(c))}/yr</dd>` : `<dt>Rent</dt><dd>${money(ground(c).rent)} a home game</dd>`}</dl>`;
  if (S.build) st += `<p style="margin-top:10px"><b>${esc(S.build.label)}</b></p>` + progress(S.build) + (closedSide(S) ? `<p class="small warn">The ${SIDES[closedSide(S)]} (${standsOf(S)[closedSide(S)].cap.toLocaleString("en-GB")} places) is closed until the work is finished.</p>` : S.rebuilding ? `<p class="small warn">${S.soldOld ? `Your old ground has been sold: home games are at ${esc(HOSTS[S.away ?? 0].name)} until the new one opens.` : `The ground is a building site: home games are at ${esc(HOSTS[S.away ?? 0].name)} until it reopens.`}</p>` : "");
  const here = i => S.own ? S.away === i : S.host === i;
  st += `<h3 style="margin:14px 0 6px">Where you play</h3>
    <p class="small muted">A bigger ground means bigger crowds when demand is there. Renting costs a fee every home game and the landlord keeps half the bar takings.</p>
    ${S.own ? `<div class="row between offer"><span><b>${esc(S.name)}</b> (your own ground)<br><span class="small muted">${S.cap.toLocaleString("en-GB")} capacity · no rent · all the bar takings</span></span>${atHome(c) ? `<span class="good small">Current</span>` : S.rebuilding ? `<span class="warn small">${S.soldOld ? "Sold" : "Being rebuilt"}</span>` : `<button class="btn sm" data-act="host" data-i="home">Move back home</button>`}</div>` : ""}
    ${HOSTS.map((h, i) => `<div class="row between offer"><span>${esc(h.name[0].toUpperCase() + h.name.slice(1))}<br><span class="small muted">${h.cap.toLocaleString("en-GB")} capacity · ${money(h.rent)} a game · facilities ${h.amen}</span></span>${here(i) ? `<span class="good small">Current</span>` : `<button class="btn sm" data-act="host" data-i="${i}">Move here</button>`}</div>`).join("")}`;
  st += `</section>`;
  let bd = `<section class="card"><div class="card-h"><h2>Building work</h2></div>${S.build ? `<p><b>${esc(S.build.label)}</b></p>` + progress(S.build) : ""}
    ${S.build ? "" : (() => { const f = G.stFin || {}, ex = 5e6, amt = ex * (f.share || .5), rt = stadiumRate(ex, amt), n = (f.years || 25) * 52, wk = amt * (rt / 52) / (1 - Math.pow(1 + rt / 52, -n)), t = { rate: rt + .005 }; return `<div class="row between offer"><span><b>Paying for stadium work</b><br><span class="small muted">${f.share ? `${Math.round(f.share * 100)}% of each project over £100k financed by a stadium loan over ${f.years || 25} years (about ${(Math.max(.02, t.rate - .005) * 100).toFixed(1)}% now). Example: a ${money(ex)} project means ${money(ex * f.share)} of debt and about ${money(wk)} a week in repayments. Debt lowers the club's value and makes borrowing more expensive; heavy debt worries investors. The lender will go up to about ${money(stadiumFinMax(ex))} on a project that size.` : "Paid in full from the club's cash. You can finance big projects with a stadium loan instead."}</span></span>
      <span class="row" style="flex-wrap:nowrap"><select data-act="stfin" data-k="share">${[[0, "Cash"], [.5, "Finance 50%"], [.8, "Finance 80%"]].map(([v, l]) => `<option value="${v}" ${(f.share || 0) === v ? "selected" : ""}>${l}</option>`).join("")}</select>${f.share ? `<select data-act="stfin" data-k="years">${[15, 25].map(y => `<option value="${y}" ${(f.years || 25) === y ? "selected" : ""}>${y} yrs</option>`).join("")}</select>` : ""}</span></div>`; })()}`;
  if (!S.own) {
    if (!S.build) { const d = (G.stDraft ||= standPlan(1500)), q = groundQuote(d);
      bd += `<h3 style="margin:14px 0 6px">Build your own ground</h3><p class="small muted">Your own ground keeps all the bar takings, unlocks executive suites and naming rights, and has no rent; it has upkeep instead. You'll keep renting while it's built. Design it stand by stand, or start from a size.</p>
      <label class="small">Name <input id="st-name" value="${esc(G.stName || c.town + " Park")}" maxlength="30" data-act="stname"></label>
      <div class="chips" style="margin:8px 0">${BUILD_SIZES.map(n => `<button data-act="stplan" data-n="${n}">${n.toLocaleString("en-GB")}</button>`).join("")}</div>
      ${standDesigner(d, c)}
      <div class="row between offer" style="margin-top:8px"><span><b>${q.cap.toLocaleString("en-GB")}</b> capacity${closedNote(d, c)}<br><span class="small muted">${money(q.cost)} · about ${q.weeks} weeks</span></span><button class="btn sm primary" data-act="buildst" ${q.cap < 500 || q.cap > SITE_MAX ? "disabled" : ""}>Build</button></div>${q.cap > SITE_MAX ? `<p class="small warn">No site in the country takes more than ${SITE_MAX.toLocaleString("en-GB")}.</p>` : `<p class="small muted">The site you buy will have room to grow beyond what you build (how much varies), up to ${SITE_MAX.toLocaleString("en-GB")}.</p>`}`; }
  } else if (!S.build) {
    bd += `<h3 style="margin:14px 0 6px">The stands</h3><p class="small muted">Extend a stand by any number of places, put a roof on it, switch between seats and terracing, or make it the family stand. One job at a time.</p>
      <p class="small ${siteRoom(S) ? "" : "warn"}" style="margin:4px 0 8px">The site takes a ground of up to <b>${siteCap(S).toLocaleString("en-GB")}</b>${usedSpace(S) ? ` (extras like the car park take up room for ${usedSpace(S).toLocaleString("en-GB")})` : ""}${siteRoom(S) ? `: room for ${siteRoom(S).toLocaleString("en-GB")} more places` : ": it's full, so a stand can only be rebuilt within the same total"}.</p>
      ${Object.entries(SIDES).map(([k, l]) => { const x = standsOf(S)[k], conv = convertQuote(c, k);
        return `<div class="offer stand"><div class="row between"><b>${l}</b><span class="small">${x.cap.toLocaleString("en-GB")} · ${x.type === "terrace" ? "terrace" : "seated"} · ${x.roof ? "covered" : "open"}${x.style && x.style !== "std" ? ` · ${stStyle(x).l.toLowerCase()}` : ""}${x.family ? ' · <span class="good">family stand</span>' : ""}${k === "W" && x.corp ? ` · ${x.corp} corporate` : ""}</span></div>
          ${x.type === "terrace" && c.tier <= ALL_SEATER ? `<p class="small bad">Closed: this division is all-seater.</p>` : ""}
          ${(() => { const n = (G.extN || {})[k] || 1000, q = standQuote(c, k, n), lf = stStyle(x).land; return n * lf > siteRoom(S) ? `<p class="small warn" style="margin-top:6px">Only room for ${Math.floor(siteRoom(S) / lf).toLocaleString("en-GB")} more places on this site.</p>` : `<p class="small muted" style="margin-top:6px">Add ${n.toLocaleString("en-GB")} places: <b>${money(q.cost)}</b> · about ${q.weeks} weeks · the stand closes while it's built</p>`; })()}
          <div class="row" style="margin-top:6px;flex-wrap:wrap"><span class="money-in"><input type="text" inputmode="numeric" class="num-in" id="ext-${k}" data-act="extn" data-k="${k}" value="${fmtNum((G.extN || {})[k] || 1000)}" aria-label="Places to add"></span><button class="btn sm" data-act="extend" data-k="${k}">Extend</button>
            ${x.roof ? "" : `<button class="btn sm" data-act="roof" data-k="${k}">Roof (${money(roofQuote(c, k).cost)})</button>`}
            <button class="btn sm" data-act="convert" data-k="${k}">${conv.to === "seat" ? "Seat it" : "Terrace it"} (${money(conv.cost)})</button>
            <button class="btn sm" data-act="family" data-k="${k}">${x.family ? "End family stand" : `Family stand (${money(familyCost(c, k))})`}</button></div>
          ${(() => { const r = ((G.rb ||= {})[k] ||= { cap: x.cap, type: x.type, roof: x.roof, style: x.style || "std" }), q = rebuildQuote(c, k, r.cap, r.type, r.roof, r.style), big = rebuildFoot(S, k, r) > siteCap(S);
            return `<details data-rb="${k}" style="margin-top:6px" ${G.rbOpen === k ? "open" : ""}><summary class="small">Demolish and rebuild</summary><div class="row" style="margin-top:6px;flex-wrap:wrap;gap:8px">
              <label class="small">Places <input type="text" inputmode="numeric" class="num-in" style="width:5em" data-act="rb" data-k="${k}.cap" value="${fmtNum(r.cap)}"></label>
              <label class="small"><select data-act="rb" data-k="${k}.type"><option value="seat" ${r.type === "seat" ? "selected" : ""}>Seats</option><option value="terrace" ${r.type === "terrace" ? "selected" : ""}>Terrace</option></select></label>
              <label class="small"><select data-act="rb" data-k="${k}.style" aria-label="Style">${Object.entries(STAND_STYLES).map(([sk, St]) => `<option value="${sk}" ${(r.style || "std") === sk ? "selected" : ""}>${St.s}</option>`).join("")}</select></label>
              <label class="small"><input type="checkbox" data-act="rb" data-k="${k}.roof" ${r.roof ? "checked" : ""}> Roof</label></div>
              <p class="small muted" style="margin-top:6px">Knock down the ${l} (${x.cap.toLocaleString("en-GB")} places) and build ${r.cap.toLocaleString("en-GB")} ${r.type === "terrace" ? "on a terrace" : "seats"}${r.roof ? ", covered" : ", open"}: <b>${money(q.cost)}</b> (${money(q.demo)} of it demolition) · about ${q.weeks} weeks with the stand closed.</p>
              ${big ? `<p class="small warn">Too big for the site in that style: at most about ${Math.floor((siteCap(S) - rebuildFoot(S, k, { cap: 0, style: r.style })) / stStyle(r).land).toLocaleString("en-GB")} places here.</p>` : ""}
              <button class="btn sm" data-act="rebuild" data-k="${k}" ${r.cap < 50 || big ? "disabled" : ""}>Demolish and rebuild</button></details>`; })()}</div>`; }).join("")}
      ${archFixOK(c) ? (() => { const D = (G.archDraft ||= { styles: Object.fromEntries(Object.entries(standsOf(S)).map(([k, x]) => [k, x.style || "std"])), shape: S.shape || "classic", feat: { ...(S.feat || {}) } });
        const caps = Object.fromEntries(Object.entries(standsOf(S)).map(([k, x]) => [k, x.cap])), foot = footprint(Object.fromEntries(Object.entries(caps).map(([k, n]) => [k, { cap: n, style: D.styles[k] }])), D.shape), sh = GROUND_SHAPES[D.shape] || GROUND_SHAPES.classic, newCap = Math.round(sum(Object.values(caps), n => n) * sh.cap);
        return `<div class="sugg" style="margin:12px 0"><b>Your new ground's design: a one-off</b><p class="small muted" style="margin:4px 0">${esc(S.name)} was built before you could choose its architecture. Set it now, once: each stand's style, the shape and any signature features, at what they would have cost in the build, with no building work. It can't be changed afterwards except by rebuilding.</p>
          ${Object.entries(SIDES).map(([k, l]) => `<div class="row between" style="margin:4px 0"><span class="small">${l} (${caps[k].toLocaleString("en-GB")})</span><select data-act="archfx" data-k="style.${k}" style="max-width:11em">${Object.entries(STAND_STYLES).map(([sk, St]) => `<option value="${sk}" ${D.styles[k] === sk ? "selected" : ""}>${St.l}</option>`).join("")}</select></div>`).join("")}
          <label class="small" style="display:block;margin-top:6px">Shape <select data-act="archfx" data-k="shape">${Object.entries(GROUND_SHAPES).map(([k, Sh]) => `<option value="${k}" ${D.shape === k ? "selected" : ""}>${Sh.l}</option>`).join("")}</select></label>
          ${Object.entries(FEATURES).map(([k, F]) => `<label class="small" style="display:block;margin-top:4px"><input type="checkbox" data-act="archfx" data-k="feat.${k}" ${D.feat[k] ? "checked" : ""}> ${F.l}</label>`).join("")}
          <p class="small" style="margin-top:6px">${newCap !== S.cap ? `Capacity ${S.cap.toLocaleString("en-GB")} → <b>${newCap.toLocaleString("en-GB")}</b>. ` : ""}${sh.max && newCap > sh.max ? `<span class="bad">Too big for a compact box (at most ${sh.max.toLocaleString("en-GB")}).</span> ` : ""}${foot > Math.max(siteCap(S) - usedSpace(S), footprint(standsOf(S), S.shape)) ? `<span class="bad">Too big for the site in that shape.</span> ` : ""}Home advantage from the design: ${archAtmosOf(D, caps) >= 0 ? "+" : ""}${archAtmosOf(D, caps).toFixed(1)}. ${(f => f > 0 ? `Cost: <b>${money(f)}</b>, what these choices would have added to the build.` : f < 0 ? `You get back <b>${money(-f)}</b>: these choices would have made the build cheaper.` : "No cost.")(archFixCost(c, D))} It takes effect at once.</p>
          <button class="btn sm primary" data-act="archfxgo" ${(sh.max && newCap > sh.max) || foot > Math.max(siteCap(S) - usedSpace(S), footprint(standsOf(S), S.shape)) ? "disabled" : ""}>Set the design</button></div>`; })() : ""}
      <h3 style="margin:14px 0 6px">Signature features</h3>${Object.entries(FEATURES).map(([k, F]) => { const on = (S.feat || {})[k], q = featQuote(c, k), going = S.build && S.build.type === "feat" && S.build.k === k;
        return `<div class="row between offer"><span><b>${F.l}</b>${on ? ' <span class="good small">built</span>' : ""}<br><span class="small muted">${esc(F.d)}${on ? "" : ` ${money(q.cost)}, about ${q.weeks} weeks.`}</span></span>${on || going ? "" : `<button class="btn sm" data-act="feat" data-k="${k}" ${S.build ? "disabled" : ""}>Add</button>`}</div>`; }).join("")}
      <div class="row between offer"><span>Corporate seats in the Main stand<br><span class="small muted">${corpSeats(c)} of up to ${corpMax(c)} · ${corpLet(c)} sold at ${money(corpPx(c))} a season each · ${money(corpQuote(c, 1).cost)} a seat to fit</span></span>${corpSeats(c) < corpMax(c) ? `<span class="row" style="flex-wrap:nowrap"><input type="text" inputmode="numeric" class="num-in" id="corp-n" value="${Math.min(20, corpMax(c) - corpSeats(c))}" style="width:5em" aria-label="Corporate seats to add"><button class="btn sm" data-act="corp">Add</button></span>` : ""}</div>`;
    { const d = (G.stDraft ||= Object.assign(standPlan(S.cap), { vent: Object.keys(S.vent || {}), suites: S.suites || 0, corp: corpSeats(c) })); if (d.suites == null) { d.suites = S.suites || 0; d.corp = d.corp || corpSeats(c); } const q = regroundQuote(c, d), h = HOSTS[tempHost(c)];
      bd += `<details data-rg="1" style="margin-top:12px" ${G.rgOpen ? "open" : ""}><summary><b>Demolish and rebuild the whole ground</b></summary><p class="small muted" style="margin:6px 0">Start again on the same site, stand by stand. Home games move to ${esc(h.name)} (${h.cap.toLocaleString("en-GB")}, ${money(h.rent)} a game) until it reopens; you can pick another rented ground meanwhile.</p>
        <div class="chips" style="margin:8px 0">${BUILD_SIZES.map(n => `<button data-act="stplan" data-n="${n}">${n.toLocaleString("en-GB")}</button>`).join("")}</div>
        ${standDesigner(d, c)}
        ${q.space > siteCap(S) ? `<p class="small warn" style="margin-top:6px">Too big: the stands and extras need room for ${q.space.toLocaleString("en-GB")}; the site takes ${siteCap(S).toLocaleString("en-GB")}.</p>` : ""}
        <div class="row between offer" style="margin-top:8px"><span><b>${q.cap.toLocaleString("en-GB")}</b> capacity${closedNote(d, c)}<br><span class="small muted">${money(q.cost)} (${money(q.demo)} of it demolition) · about ${q.weeks} weeks</span></span><button class="btn sm primary" data-act="reground" ${q.cap < 500 || q.space > siteCap(S) ? "disabled" : ""}>Rebuild</button></div></details>`; }
    { const sites = newSites(c), { pick, plots, plot } = mvChoice(c), P0 = ownPlot(c),
        d = (G.mvDraft ||= Object.assign(standPlan(Math.min(plot, Math.round(S.cap * 1.8 / 500) * 500)), { vent: Object.keys(S.vent || {}), suites: S.suites || 0, corp: corpSeats(c) })); if (d.suites == null) { d.suites = S.suites || 0; d.corp = d.corp || corpSeats(c); } const q = moveQuote(c, d, pick, plot);
      bd += `<details data-mv="1" style="margin-top:12px" ${G.mvOpen ? "open" : ""}><summary><b>Build a new ground elsewhere</b></summary><p class="small muted" style="margin:6px 0">Buy land and build a new home. While it's built you can stay here and sell this ground on moving day, or sell it now (about ${money(oldGroundValue(c))}) and play at a rented ground meanwhile. The further you go, the more supporters object. Land in ${esc(c.region || "your area")} is ${landWord(c)}. A move into town keeps a ${esc(LOC(c).l.toLowerCase())} setting; the edge of town is usually industrial, a retail park or suburbs; out of town, a retail park or open country.</p>
        ${P0 ? `<div class="sugg"><b class="small">Your land: ${esc(P0.l.toLowerCase())}, ${P0.km} km away</b><p class="small muted">Room for a ground of up to ${P0.site.toLocaleString("en-GB")}. Bought ${seasonLabel(P0.y)} for ${money(P0.paid)}. Planning: ${P0.plan > 0 ? `<span class="warn">about ${P0.plan} week${P0.plan > 1 ? "s" : ""} to go</span> (you can start building now; construction waits for it)` : '<span class="good">approved</span>'}. Build a smaller ground first if you like and extend it later, up to what the plot takes.</p><div class="row" style="margin-top:6px"><button class="btn sm danger" data-act="sellplot">Sell the land (${money(Math.round(P0.paid * .85 / 1e4) * 1e4)})</button></div></div>` : ""}
        ${P0 ? "" : (() => { const pf = new Map(sites.map(x => [x, sitePref(c, x.k === pick.k ? { ...x, site: plot } : x)]))  /* the selected site is judged on the plot you've picked */, rank = sites.slice().sort((a, b) => pf.get(b).mood - pf.get(a).mood || a.km - b.km), lostPct = x => Math.round(siteLoss(c, x, pf.get(x).mood) * 100);
          return `<p class="small" style="margin:8px 0 4px"><b>What the supporters want:</b> ${rank.map((x, i) => `${i + 1}. ${esc(x.l.split(",")[0].toLowerCase())}`).join(" · ")}</p>` + sites.map(x => { const r = rank.indexOf(x), mood = Math.round(pf.get(x).mood), lost = lostPct(x), sel = x.k === pick.k, why = pf.get(x).why.slice(0, 2);
            const badge = r === 0 ? `<span class="chip fav" style="margin-left:6px">★ Supporters' choice</span>` : r === 1 ? `<span class="chip hg" style="margin-left:6px">2nd choice</span>` : `<span class="chip req" style="margin-left:6px">Least wanted</span>`;
            const how = mood >= 2 ? `<span class="good">${mood >= 5 ? "keen" : "happy"}: mood +${mood}</span>` : mood > -6 ? `<span class="warn">${mood >= 0 ? "lukewarm" : "uneasy"}: mood ${mood >= 0 ? "+" : ""}${mood}</span>` : `<span class="bad">${mood <= -12 ? "angry" : "unhappy"}: mood ${mood}${lost ? `, about ${lost}% of the support stop coming` : ""}</span>`;
            return `<div class="row between offer" style="${sel ? "border-left:3px solid var(--accent);padding-left:8px" : ""}"><span><b>${x.l}</b> · ${x.km} km away${badge}<br><span class="small muted">Land about ${money(landCost(c, x, 10000) / 10000)} a place · from ${money(landCost(c, x, plotSizes(c, x)[0]))}</span><br><span class="small">Supporters: ${how}</span>${why.length ? `<br><span class="small muted">${esc(why.join("; ").replace(/^./, z => z.toUpperCase()))}.</span>` : ""}</span>${sel ? `<span class="good small">Selected</span>` : `<button class="btn sm" data-act="mvsite" data-k="${x.k}">Select</button>`}</div>`; }).join(""); })()}
        ${P0 ? "" : `<p class="small" style="margin:10px 0 4px"><b>Plot size</b> <span class="muted">(the biggest ground it will ever take)</span></p>
        <div class="chips" style="margin-bottom:8px">${plots.map(n => `<button data-act="mvplot" data-n="${n}" aria-pressed="${n === plot}">${n.toLocaleString("en-GB")} · ${money(landCost(c, pick, n))}</button>`).join("")}</div>
        <div class="row" style="margin-bottom:8px;gap:8px;flex-wrap:wrap"><label class="small">Other size <input type="text" inputmode="numeric" class="num-in" style="width:6em" data-act="mvplotin" value="${fmtNum(plot)}"></label><span class="small muted">Any size up to ${SITE_MAX.toLocaleString("en-GB")}: about ${money(landCost(c, pick, 10000) / 10000)} a place here.</span></div>
        <div class="row between offer"><span><b>Buy the land now, build later</b><br><span class="small muted">${money(landCost(c, pick, plot))} for room for ${plot.toLocaleString("en-GB")}, ${pick.km} km away. ${planExtra(c, plot) ? `The planning application (about ${planExtra(c, plot)} weeks) runs while you wait, so it's done by the time you build.` : "Planning should be a formality."} The supporters hear about the move now.</span></span><button class="btn sm" data-act="buyplot">Buy</button></div>
        <p class="small muted" style="margin:6px 0">Or design the ground below and buy the land and build in one go.</p>`}
        ${(() => { const h = HOSTS[tempHost(c)], stay = (G.mvStay || "stay") === "stay"; return `<p class="small" style="margin:10px 0 4px"><b>While it's built</b></p>
        <div class="chips" style="margin-bottom:6px"><button data-act="mvstay" data-v="stay" aria-pressed="${stay}">Stay here</button><button data-act="mvstay" data-v="rent" aria-pressed="${!stay}">Sell now and rent</button></div>
        <p class="small muted" style="margin-bottom:8px">${stay ? `Keep playing at ${esc(S.name)} until the new ground opens; it's sold on moving day for about ${money(oldGroundValue(c))}. No money up front.` : `Sell ${esc(S.name)} now for about ${money(oldGroundValue(c))} and play at ${esc(h.name)} (${h.cap.toLocaleString("en-GB")}, ${money(h.rent)} a game) until the new ground opens. No upkeep or extras income from the old ground meanwhile.`}</p>`; })()}
        <label class="small">Name <input id="mv-name" value="${esc(G.mvName || c.town + " Stadium")}" maxlength="30" data-act="mvname"></label>
        <div class="chips" style="margin:8px 0">${BUILD_SIZES.filter(n => n <= plot).map(n => `<button data-act="mvplan" data-n="${n}">${n.toLocaleString("en-GB")}</button>`).join("")}</div>
        ${standDesigner(d, c).replace(/data-act="sd"/g, 'data-act="mvsd"')}
        ${q.space > plot ? `<p class="small warn" style="margin-top:6px">Too big for this plot: the stands and extras need room for ${q.space.toLocaleString("en-GB")}; it takes ${plot.toLocaleString("en-GB")}.</p>` : ""}
        <div class="row between offer" style="margin-top:8px"><span><b>${q.cap.toLocaleString("en-GB")}</b> capacity${closedNote(d, c)}<br><span class="small muted">${money(q.cost)} (${pick.owned ? "the land is already yours" : `land ${money(q.land)}`}) · about ${q.weeks} weeks${q.px ? ` <span class="warn">(${q.px} of them ${pick.owned ? "waiting for planning permission" : `for planning: the plot is far bigger than your support of about ${supportSize(c).toLocaleString("en-GB")} needs`})</span>` : ""} · ${(G.mvStay || "stay") === "stay" ? `this ground sells on moving day for about ${money(q.sell)}` : `this ground sells now for about ${money(q.sell)}`}</span></span><button class="btn sm primary" data-act="movebuild" ${q.cap < 500 || q.space > plot ? "disabled" : ""}>Build</button></div></details>`; }
    const aq = amenQuote(c); if (aq) bd += `<div class="row between offer"><span>Upgrade facilities to level ${aq.lvl}<br><span class="small muted">Concourses, bars, toilets: more spent per fan. ${money(aq.cost)} · ${aq.weeks} weeks</span></span><button class="btn sm" data-act="amen">Upgrade</button></div>`;
    if (!S.heat) { const hq = heatQuote(c); bd += `<div class="row between offer"><span>Undersoil heating<br><span class="small muted">Frost and snow won't postpone your home games. ${money(hq.cost)} · ${hq.weeks} weeks · upkeep ${money(hq.upkeep)}/yr</span></span><button class="btn sm" data-act="heat">Install</button></div>`; }
    // (1.2.163) Build as many as there's room for, in one go (they don't take any seats away: capacity stays as it is).
    const room = suiteMax(c) - (S.suites || 0), steps = [...new Set([4, 8, 12, 20, room].filter(n => n > 0 && n <= room))];
    if (room > 0) bd += `<div class="offer"><span>Add executive suites <span class="small muted">(room for ${room} more)</span><br><span class="small muted">Let to businesses by the season (demand about ${Math.round(suiteDemand(c))} at the going rate of ${money(suiteRef(c))} a season; each costs ${money(boxUpkeep(c))} a season to run). They're built as boxes on top of the seating: no seats are lost.</span></span>
      <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">${steps.map(n => { const q = suiteQuote(c, n); return `<button class="btn sm" data-act="suites" data-n="${n}">${n}${n === room && n > 4 ? " (all)" : ""} · ${money(q.cost)} · ${q.weeks} wk</button>`; }).join("")}</div></div>`;
  }
  bd += `</section>`;
  if (S.own) st += `<section class="card">` + (S.relay ? `<h3 style="margin:14px 0 6px">Pitch</h3>${psizeHTML(c)}<p class="small" style="margin-top:10px">The pitch is being re-laid (${S.relay.left} week${S.relay.left > 1 ? "s" : ""} left).</p>` :
    `<h3 style="margin:14px 0 6px">Pitch</h3>${psizeHTML(c)}<p class="small muted">Wears with every home game. A worn pitch blunts passing football at home (possession and wing play suffer most, a direct side actually gains), causes more injuries and annoys supporters. It recovers over the summer, and if it's still below 60 at the end of the season it's re-laid automatically with the same surface. Re-laying costs the same at any ground: it depends only on the pitch's size.</p>${Object.entries(PITCH).map(([k, t]) => `<div class="row between offer"><span>Re-lay with ${t.l.toLowerCase()}<br><span class="small muted">${money(t.cost(c))}${k === "hybrid" ? " · wears about half as fast" : ""}</span></span><button class="btn sm" data-act="relay" data-k="${k}">Re-lay</button></div>`).join("")}`);
  if (S.own) st += `</section>`;
  let vt = "";
  if (!S.own && S.popup) vt += `<section class="card"><div class="card-h"><h2>Pop-up fan zone</h2><span class="good small">running</span></div><p class="small muted">Hired for every home game while you rent your ground: half the effect of a permanent fan zone (atmosphere, turnout, mood), and about ${money(Math.abs(fzGame(c, matchdayForecast(c).crowd, .5)))} a game ${fzGame(c, matchdayForecast(c).crowd, .5) < 0 ? "net cost" : "net profit"} at a typical crowd. Build a permanent one once you have your own ground.</p><div class="row" style="margin-top:8px"><button class="btn sm" data-act="popupoff">End the pop-up</button></div></section>`;
  if (S.own) {
    vt += `<section class="card"><div class="card-h"><h2>Beyond match days</h2></div><p class="small muted" style="margin-bottom:8px">Other ways to make the ground pay. This season so far: ${money(c.fin.events || 0)}.</p>
      ${Object.entries(VENTURES).map(([k, V]) => { const on = has(c, k), ok = ventureOK(c, k), bld = (S.ventB || {})[k];
        if (bld) return `<div class="row between offer"><span><b>${V.l}</b> <span class="warn small">being built</span><br><span class="small muted">${V.d} Opens in about ${bld.left} week${bld.left > 1 ? "s" : ""}; no income or upkeep until then.</span></span><span class="small muted">${bld.left} wk${bld.left > 1 ? "s" : ""}</span></div>`;
        const sp = ventSpace(k, S.cap), roomless = !on && sp > siteRoom(S);
        return `<div class="row between offer"><span><b>${V.l}</b>${on ? ' <span class="good small">open</span>' : ""}<br><span class="small muted">${V.d} ${on ? "" : `Costs ${money(V.cost(c))}`}${sp && !on ? ` · needs room for ${sp.toLocaleString("en-GB")} places${roomless ? ` <span class="warn">(only ${siteRoom(S).toLocaleString("en-GB")} free on the site)</span>` : ""}` : ""}${ventUp(c, k) ? ` · upkeep ${money(ventUp(c, k))}/yr` : ""}${V.week && ok ? ` · earns about ${money(V.week(c) * 52)}/yr` : ""}${on ? "" : ` · takes about ${VENT_WEEKS[k] || 8} week${(VENT_WEEKS[k] || 8) > 1 ? "s" : ""} to build`}</span></span>${on ? `<button class="btn sm" data-act="unvent" data-k="${k}">Close</button>` : ok ? `<button class="btn sm" data-act="vent" data-k="${k}">Build</button>` : `<span class="small muted">Not yet</span>`}</div>`; }).join("")}
      </section><section class="card"><div class="card-h"><h2>Hire out the ground</h2></div><p class="small muted" style="margin-bottom:8px">Other events at the ground. Choose how many of each you want this year: they're booked in as dates come up. Every one wears the pitch.</p>
      ${Object.entries(HIRE).map(([k, V]) => { const ok = hireOK(c, k), want = (S.hire || {})[k] ?? (k === "concert" ? S.concerts || 0 : 0), done = (S.hd || {})[k] || 0;
        const when = { summer: "in pre-season", season: "during the season", autumn: "in the autumn", any: "any time of year" }[V.when];
        return `<div class="row between offer"><span><b>${V.l}</b>${done ? ` <span class="good small">${done} held this year</span>` : ""}<br><span class="small muted">${V.d} ${ok ? `${k === "charity" ? "No fee" : `About ${money(hireFee(c, k))} each`}, held ${when}; each costs the pitch about ${Math.round((V.wear[0] + V.wear[1]) / 2)} points.` : `Needs a ground of ${V.min.toLocaleString("en-GB")}${V.tier ? ` and a club in the top ${V.tier === 1 ? "division" : "two divisions"}` : ""}.`}</span></span>${ok ? `<select data-act="hirev" data-k="${k}">${Array.from({ length: V.max + 1 }, (_, n) => `<option ${n === want ? "selected" : ""}>${n}</option>`).join("")}</select>` : ""}</div>`; }).join("")}</section>`;
  }
  const fac = k => { const F = c.fac[k], D = k === "train" ? TRAIN_DESC : ACAD_DESC, nx = F.lvl + 1;
    return `<section class="card"><div class="card-h"><h2>${FAC_NAME[k]}</h2><span class="num">Level ${F.lvl}/10</span></div><p class="lead">${D[F.lvl]}.</p>
      <p class="small muted" style="margin:6px 0">${k === "train" ? "Better training speeds up development, cuts injuries, and helps attract staff." : "No academy means no youth intake. Each level brings bigger, better intakes and faster development for academy players, and slightly better odds of an exceptional talent."} Upkeep ${money(facUpkeep(k, F.lvl))}/yr.</p>
      ${k === "acad" && acadFree(c) && !acadFunded(c) ? `<p class="small good" style="margin:6px 0">No upkeep (${money(facUpkeep("acad", F.lvl))} a year): the free academy rule.</p>` : ""}${k === "acad" && acadFunded(c) ? `<p class="small good" style="margin:6px 0">Upkeep (${money(facUpkeep("acad", F.lvl))} a year) paid by ${esc(G.acadPatronName || "the academy's patron")} until the club reaches full-time football.</p>` : ""}
      ${F.build ? progress(F.build) : nx <= 10 ? `<div class="row between offer"><span>Upgrade to level ${nx}: ${D[nx].toLowerCase()}<br><span class="small muted">${money(facCost(k, nx))} · ${facWeeks(nx)} weeks · upkeep then ${money(facUpkeep(k, nx))}/yr</span></span><button class="btn sm" data-act="upfac" data-k="${k}">Build</button></div>` : ""}</section>`; };
  if (S.own) st += `<section class="card"><div class="card-h"><h2>Where the ground stands</h2><span class="num">${esc(LOC(c).l)}</span></div><p class="small">${esc(LOC(c).d)}</p><p class="small" style="margin-top:6px"><b>${esc(c.region)}, ${esc(LOC(c).l.toLowerCase())}: ${catchWord(c)}</b> <span class="muted">(${Math.round(catchment(c) * 100)}% of average). It sets how big a support the club can grow, and how fast.</span></p><p class="small muted" style="margin-top:6px">${locEffects(c)}</p></section>`;
  st += groundHistory(c);
  const tab = SUB.fac || "ground", TABS = [["ground", "Ground"], ["build", "Building"], ["land", "Land"], ["vent", "Ventures"], ["train", "Training"], ["acad", "Academy"]];
  const tabs = `<div class="chips" style="margin-bottom:14px">${TABS.map(([k, l]) => `<button data-act="sub" data-k="fac" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join("")}</div>`;
  /* (1.2.640) the land next door on a tab of its own; it can be bought while building work goes on (1.2.75) */
  const lb = S.own && !(S.build && S.build.type === "move") ? landBox(c) : "";
  const ld = `<section class="card"><div class="card-h"><h2>Land</h2>${S.own ? `<span class="small muted">${esc(LOC(c).l)}</span>` : ""}</div>${S.own && !S.rebuilding ? `<p class="small ${siteRoom(S) ? "" : "warn"}" style="margin:4px 0 10px">The site takes a ground of up to <b>${siteCap(S).toLocaleString("en-GB")}</b>${usedSpace(S) ? ` (extras like the car park take up room for ${usedSpace(S).toLocaleString("en-GB")})` : ""}${siteRoom(S) ? `: room for ${siteRoom(S).toLocaleString("en-GB")} more places.` : ": it's full."} Your ground holds ${S.cap.toLocaleString("en-GB")}.</p>` : ""}
    ${lb || `<p class="muted small">${!S.own ? "Land next door can only be bought for a ground of your own." : S.build && S.build.type === "move" ? "You're moving to a new ground: no land to buy here." : S.rebuilding ? "Land can be bought once the rebuild is under way on a ground of your own." : "There's no more land to buy around the ground."}</p>`}</section>`;
  const pane = { ground: st, build: bd, land: ld, vent: vt || `<section class="card"><p class="muted">Stadium ventures need a ground of your own.</p></section>`, train: fac("train"), acad: fac("acad") + pedigreeCard(c) }[tab];
  return `${tabs}<div class="stack">${pane}</div>`;
}

/* ---------- League ---------- */
/* The play-offs: each tie as a fixture until it's played, then the score. */
function poHTML(po, last) {
  if (!po) return "";
  const nm = id => id === G.club ? `<b>${esc(CL(id).name)}</b>` : esc(CL(id).name);
  const tie = (h, a, label) => { const r = po.res.find(x => x.h === h && x.a === a);
    return `<div class="row between small" style="padding:4px 0;gap:8px"><span class="muted" style="min-width:5.5em">${label}</span><span style="flex:1">${nm(h)} ${r ? `<b class="num">${r.hg}–${r.ag}</b>${r.pens ? " (pens)" : ""}` : "v"} ${nm(a)}</span>${r ? `<span class="small">${r.w === G.club ? '<span class="good">Won</span>' : [h, a].includes(G.club) ? '<span class="bad">Lost</span>' : ""}</span>` : `<span class="small muted">to play</span>`}</div>`; };
  return `<section class="card"><div class="card-h"><h3>${last ? "Last season's play-offs" : "Play-offs"}</h3>${po.win != null ? `<span class="small">Winners: ${nm(po.win)}</span>` : ""}</div>
    ${po.semis.map(([h, a], i) => tie(h, a, `Semi-final ${i + 1}`)).join("")}
    ${po.final ? tie(po.final[0], po.final[1], "Final") : `<div class="row small muted" style="padding:4px 0">Final: winners of the semi-finals, at a neutral ground</div>`}</section>`;
}
const STORY_ICON = { deduction: "−", appeal: "⚖", admin: "!", takeover: "£", sack: "✕", uefa: "★", record: "£", clause: "⇄", statement: "£", shock: "⚡", find: "✦", scandal: "!" };
let STORY_Y = null;
function storiesHTML() {
  const S = G.stories || {}, ys = Object.keys(S).map(Number).sort((a, b) => b - a); if (!ys.length) return "";
  const y = ys.includes(STORY_Y) ? STORY_Y : (S[ys[0]] || []).length < 3 && ys[1] ? ys[1] : ys[0], list = (S[y] || []).slice().reverse();
  return `<section class="card"><div class="card-h"><h3>${y === G.year ? "This season's stories" : `Stories of ${seasonLabel(y)}`}</h3>${ys.length > 1 ? `<select data-act="storyy">${ys.map(v => `<option value="${v}" ${v === y ? "selected" : ""}>${seasonLabel(v)}</option>`).join("")}</select>` : ""}</div>
    ${list.length ? list.map(s => `<p class="small" style="margin:4px 0"><span class="muted" style="display:inline-block;width:1.2em">${STORY_ICON[s.k] || "·"}</span>${esc(s.t)} <span class="muted">${esc(s.w || "")}</span></p>`).join("") : `<p class="small muted">Nothing yet.</p>`}</section>`;
}
/* (1.2.341) Stats leaders: this season, every competition, for players at the division's clubs. The average rating
   needs at least half the games his club has played. */
const LEAD_OPTS = [["rt", "Average rating"], ["pm", "Player of the match awards"], ["g", "Goals"], ["a", "Assists"], ["sh", "Shots"], ["sot", "Shots on target"], ["xg", "Expected goals"],
  ["kp", "Key passes"], ["xa", "Expected assists"], ["tk", "Tackles"], ["int", "Interceptions"], ["clr", "Clearances"], ["bk", "Blocks"], ["sv", "Saves"], ["cs", "League clean sheets"]];
function leadersHTML(k) {
  const key = LEAD_OPTS.some(o => o[0] === SUB.lead) ? SUB.lead : "rt", clubs = G.leagues[k].clubs.map(CL);
  const played = Math.max(0, ...(table(k) || []).map(r => r.p || 0)), need = Math.max(3, Math.ceil(played * .5));
  const ps = clubs.flatMap(c => c.squad.map(P)).filter(p => p && p.s && !(p.loan && p.loan.from === p.club));
  const X = (p, i) => (p.s.x || [])[i] || 0;
  const val = { rt: p => X(p, 12) >= need ? AVG_RT(p) : null, pm: p => X(p, 13), g: p => p.s.g, a: p => p.s.a, sh: p => X(p, 0), sot: p => X(p, 1), xg: p => X(p, 2), kp: p => X(p, 3), xa: p => X(p, 4),
    tk: p => X(p, 5), int: p => X(p, 6), clr: p => X(p, 7), bk: p => X(p, 8), sv: p => X(p, 9), cs: p => p.ls && p.ls.y === G.year ? p.ls.cs : 0 }[key];
  const fmt = v => key === "rt" ? v.toFixed(2) : key === "xg" || key === "xa" ? v.toFixed(1) : v;
  const top = ps.map(p => [p, val(p)]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 10);
  return `<section class="card"><div class="card-h"><h3>Stats leaders</h3><select data-act="lead">${LEAD_OPTS.map(([v, l]) => `<option value="${v}" ${v === key ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    ${top.length ? top.map(([p, v], i) => `<div class="row between small${p.club === G.club ? " rec-me" : ""}" style="padding:2px 0;gap:8px"><span>${i + 1}. <button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button> <span class="pos">${p.pos}</span> <span class="muted">${esc(CL(p.club).short)}</span></span><b class="num">${fmt(v)}${key === "rt" ? ` <span class="small muted">(${X(p, 12)})</span>` : ""}</b></div>`).join("") : `<p class="small muted">Nothing yet this season.</p>`}
    <p class="small muted" style="margin-top:6px">This season, all competitions${key === "rt" ? `; at least ${need} games rated` : ""}. Match stats are kept from version 1.2.338.</p></section>`;
}
// Last season's awards for this division (Player and Young Player of the Season, Team of the Season).
function awardsHTML(k) {
  const H = G.awardsH || {}, years = Object.keys(H).map(Number).filter(y => H[y][k] && Object.keys(H[y][k]).length).sort((a, b) => b - a); if (!years.length) return "";
  const y = years.includes(+SUB.awy) ? +SUB.awy : years[0], A = H[y][k], cup = !!CONT[k], T = cup ? "Tournament" : "Season";
  const who = (id, cid, n, short) => { const p = G.players[id], sh = `<span class="muted">${esc((cid != null && CL(cid) || {}).short || short || "")}</span>`;
    return p ? `<button class="lnk" data-act="player" data-id="${id}">${esc(p.name)}</button> ${sh}` : G.arch && G.arch[id] ? `<button class="lnk" data-act="retired" data-id="${id}">${esc(G.arch[id].n)}</button> ${sh} <span class="small muted">retired</span>` : `${esc(n || "—")} ${sh}`; };
  const num = v => v == null ? "" : `<span class="muted">${typeof v === "number" && v % 1 ? v.toFixed(2) : v}</span>`;
  const line = (ic, l, r, unit) => r ? `<p class="small" style="margin:2px 0">${ic} <b>${l}:</b> ${r.map(([id, v, cid, n, sh]) => `${who(id, cid, n, sh)} ${v != null ? `<span class="muted">${v}${unit}</span>` : ""}`).join(", ")}</p>` : "";
  const pick = years.length > 1 ? `<select data-act="awy">${years.map(x => `<option value="${x}" ${x === y ? "selected" : ""}>${seasonLabel(x)}</option>`).join("")}</select>` : `<span class="small muted">${seasonLabel(y)}</span>`;
  return `<section class="card"><div class="card-h"><h3>Awards</h3>${pick}</div>
    ${A.pots ? `<p class="small" style="margin:2px 0">⭐ <b>Player of the ${T}:</b> ${who(A.pots[0], A.pots[2], A.pots[3], A.pots[4])} ${num(A.pots[1])}</p>` : ""}
    ${A.young ? `<p class="small" style="margin:2px 0">🌟 <b>Young Player of the ${T}:</b> ${who(A.young[0], A.young[2], A.young[3], A.young[4])} ${num(A.young[1])}</p>` : ""}
    ${line("👟", cup ? "Top scorer" : "Golden Boot", A.boot, " goals")}${line("🎯", "Most assists", A.assist, " assists")}${line("🧤", "Golden Glove", A.glove, " clean sheets")}
    ${A.tots && A.tots.length ? `<p class="small" style="margin:8px 0 2px"><b>Team of the ${T}</b>${A.tots.some(x => x[2] != null) ? ` <span class="muted">· average rating</span>` : ""}</p>${A.tots.map(([id, slot, v, cid, n, sh]) => `<div class="row between small${cid === G.club ? " rec-me rec-ink" : ""}" style="padding:1px 0"><span><span class="pos">${slot}</span> ${who(id, cid, n, sh)}</span><span class="num">${v != null ? v.toFixed(2) : ""}</span></div>`).join("")}` : ""}
    ${A.pots ? "" : `<p class="small muted" style="margin-top:4px">Player of the ${T} wasn't recorded that season.</p>`}</section>`;
}
function pgLeagueInner(k = my().lg) {
  const lg = p => p.ls && p.ls.y === G.year ? p.ls.g : 0;  // league goals: the Golden Boot race
  const scorers = Object.values(G.players).filter(p => p.club >= 0 && CL(p.club).lg === k && lg(p) > 0).sort((a, b) => lg(b) - lg(a)).slice(0, 8);
  const po = (G.po && G.po[k]) || (G.phase === "summer" && G.poLast && G.poLast[k]) || null;
  return `<div class="grid2"><div class="stack"><section class="card"><div class="card-h"><h2>${LEAGUES[k].name}</h2></div>
    ${tableHTML(k, table(k))}<p class="small muted" style="margin-top:8px">${LEAGUES[k].auto ? `Top ${LEAGUES[k].auto} promoted` : "Champions"}${LEAGUES[k].po ? `, ${ord(LEAGUES[k].po[0])}–${ord(LEAGUES[k].po[1])} play-offs` : ""}, bottom ${LEAGUES[k].down} ${LEAGUES[k].tier === 7 ? "drop out of the pyramid" : "relegated"}.</p></section>
    ${poHTML(po, !G.po && G.poLast && G.poLast[k] === po)}${divisionMapHTML(k)}
    ${k === (my() || {}).lg ? `<section class="card"><div class="card-h"><h3>Your results</h3></div>${(G.myRes || []).length ? resultsList((G.myRes || []).slice().reverse()) : "<p class='muted'>None yet.</p>"}</section>` : ""}</div>
    <div class="stack">${storiesHTML()}${leadersHTML(k)}${awardsHTML(k)}<section class="card"><div class="card-h"><h3>Top scorers</h3></div>${scorers.length ? scorers.map(p => `<div class="row between small"><button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button><span class="muted">${esc(CL(p.club).short)}</span><b class="num">${lg(p)}</b></div>`).join("") : "<p class='muted'>None yet.</p>"}</section></div></div>`;
}
const FAN_COL = { hard: "var(--loss)", loyal: "var(--win)", fair: "var(--accent)", comm: "#5b8def" };
const fanBar = c => { const m = fanMix(c); return `<div class="fanbar">${Object.keys(FAN_KINDS).map(k => `<i style="width:${m[k]}%;background:${FAN_COL[k]}" title="${FAN_KINDS[k][0]} ${m[k]}%"></i>`).join("")}</div>`; };
const fanSummary = c => { const m = fanMix(c); return Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 2).map(k => `${FAN_KINDS[k][0]} ${m[k]}%`).join(", "); };
/* (1.2.597) A team card's tabs: the squad, its honours, its legends and its records. */
let CCARD = null;
// Club legends: fan legends, hall-of-famers with 100+ games for the club, and its great servants (400+ games or 150+ goals there).
function clubLegendsHTML(c) {
  const R = clubRecords(c), fan = new Set((c.legends || []).map(l => l.name)), hof = new Set((G.hof || []).filter(h => (h.cs || []).some(r => r[3] === c.id && r[1] >= 100)).map(h => h.name));
  const isFan = o => fan.has(o.name) || (o.id != null && G.players[o.id] && typeof favLevel === "function" && favLevel(G.players[o.id], c.id) === 2);
  const L = R.filter(o => isFan(o) || hof.has(o.name) || o.apps >= 400 || o.g >= 150).sort((a, b) => b.apps - a.apps).slice(0, 20);
  if (!L.length) return `<p class="small muted">No legends yet: a player becomes one with 400 games or 150 goals here, by making the hall of fame, or by becoming a fans' legend.</p>`;
  return `<p class="small muted" style="margin-bottom:8px">Fans' legends, hall-of-famers and the club's great servants (400+ games or 150+ goals here), the top 20 by games for ${esc(c.name)}.</p>`
    + L.map(o => { const p = o.id != null ? G.players[o.id] : null, where = p && !p.retired ? (p.club === c.id ? ' <span class="chip acad">HERE</span>' : ` <span class="chip">${p.club >= 0 && CL(p.club) ? `NOW AT ${esc(CL(p.club).short)}` : "FREE AGENT"}</span>`) : ' <span class="small muted">retired</span>';
      return `<div class="hof"><div class="row between" style="gap:10px;align-items:flex-start;flex-wrap:nowrap"><div style="min-width:0">${p ? `<button class="lnk" data-act="player" data-id="${p.id}"><b>${esc(o.name)}</b></button>` : `<b>${esc(o.name)}</b>`} <span class="pos">${o.pos}</span>${where}${hof.has(o.name) ? ' <span class="chip rival r3">HALL OF FAME</span>' : ""}${isFan(o) ? ' <span class="chip">FANS\' LEGEND</span>' : ""}
        <div class="small muted"><b>${o.apps.toLocaleString("en-GB")}</b> games · <b>${o.g.toLocaleString("en-GB")}</b> goals${o.a != null ? ` · <b>${o.a.toLocaleString("en-GB")}</b> assists` : ""} for ${esc(c.short)}</div></div>${o.peak != null ? `<div style="text-align:right;flex:none">${rating(o.peak)}<div class="small muted">peak</div></div>` : ""}</div></div>`; }).join("");
}
// Record fees: the most the club has been paid for a player, and the most it has paid (moves the game has kept).
function clubTransferRecordsHTML(c) {
  const sold = [], bought = [];
  for (const p of Object.values(G.players)) for (const t of p && p.tx || []) { if (!t[4]) continue; if (t[2] === c.id) sold.push([t[4], p.name, t[0], t[3] >= 0 && CL(t[3]) ? CL(t[3]).name : "abroad"]); if (t[3] === c.id) bought.push([t[4], p.name, t[0], t[2] >= 0 && CL(t[2]) ? CL(t[2]).name : "abroad"]); }
  for (const a of Object.values(G.arch || {})) { if (G.players[a.id]) continue; for (const t of a.tx || []) { if (!t[4]) continue; if (t[2] === c.name) sold.push([t[4], a.n, t[0], t[3]]); if (t[3] === c.name) bought.push([t[4], a.n, t[0], t[2]]); } }
  const list = (L, word) => L.sort((a, b) => b[0] - a[0]).slice(0, 5).map(([f, n, y, o], i) => `<div class="row between small" style="gap:8px;padding:1px 0"><span>${i + 1}. ${esc(n)} <span class="muted">${word} ${esc(o)}, ${seasonLabel(y)}</span></span><span class="num">${money(f)}</span></div>`).join("") || '<p class="small muted">None yet.</p>';
  return `<section class="card" style="margin-top:12px"><div class="card-h"><h3>Record fees</h3></div><div class="grid2" style="gap:12px"><div><p class="small" style="margin:0 0 4px"><b>Sold for</b></p>${list(sold, "to")}</div><div><p class="small" style="margin:0 0 4px"><b>Bought for</b></p>${list(bought, "from")}</div></div></section>`;
}
function clubModal(id) {
  const tab = CCARD && CCARD.id === id ? CCARD.tab : "squad", nT = (CL(id).trophies || []).length;
  const c = CL(id), ps = c.squad.map(P).filter(p => !p.acad).sort((a, b) => POS.indexOf(a.pos) - POS.indexOf(b.pos) || b.ovr - a.ovr);
  modal(`<div class="modal-h" style="--mc:${c.color}">${crest(c, 36)}<div><p class="eyebrow">${divisionOf(c)}${(() => { const t = !c.abroad && G.leagues[c.lg] && G.leagues[c.lg].tab[c.id]; return t && t.p > 0 ? ` · ${ord(posOf(c.lg, c.id))}` : ""; })()} · founded ${c.founded}${c.nick ? ` · “${esc(c.nick)}”` : ""}</p><h2>${esc(c.name)}</h2></div><button class="btn modal-x" data-act="close">✕</button></div>
    <div class="modal-b">${isMine(c) ? "" : `<dl class="facts"><div><dt>Manager</dt><dd>${esc(c.coach.name)}</dd></div><div><dt>Style</dt><dd>${STYLES[c.coach.style].l}, ${formHTML(c.coach.form, c.coach.style)}</dd></div><div><dt>Ground</dt><dd>${c.cap.toLocaleString("en-GB")}<br><span class="small muted">${esc(LOC(c).l)}</span><br><span class="small ${ageWord(groundAge(c))[1]}">opened ${aiOpened(c)} · ${ageWord(groundAge(c))[0]}</span>${c.build ? `<br><span class="small warn">building a new ${c.build.cap.toLocaleString("en-GB")} ground, ${c.build.left != null ? `${c.build.left} weeks to go` : `opens ${c.build.open}`}${squeeze(c) < 1 ? ` (spending ${Math.round((1 - squeeze(c)) * 100)}% less meanwhile)` : ""}</span>` : ""}${c.moved ? `<br><span class="small muted">new ground ${c.moved.y}${c.moved.km > 3 ? `, ${c.moved.km} km from the old one` : ""}</span>` : ""}</dd></div><div><dt>Owner</dt><dd>${esc(c.own.name)}<br><span class="small muted">${OWNER_STYLES[c.own.style].l}</span></dd></div><div><dt>Owner's money</dt><dd>${lossWord(c)}${c.push && lossTol(c) > 0 ? " (more chasing promotion)" : ""}${c.aiFin ? `<br><span class="small ${c.aiFin.net < 0 ? "bad" : "good"}">${c.aiFin.net < 0 ? "Lost" : "Made"} ${money(Math.abs(c.aiFin.net))} last season</span>` : ""}${c.cut ? `<br><span class="small warn">Cutting costs</span>` : ""}${c.debt ? `<br><span class="small ${c.debt > c.aiFin?.inc * 1.5 ? "bad" : "muted"}">Debt ${money(c.debt)}</span>` : ""}</dd></div><div><dt>Wage budget</dt><dd>${money(aiBudget(c))}/yr</dd></div><div><dt>Academy</dt><dd class="small">Level ${c.acadLvl || 0}/10 · youth scouting ${rb(sr20(aiYouthScout(c)))}${pedigreeWord(c) ? `<br><span class="${pedigreeWord(c)[1]}">${pedigreeWord(c)[0]}</span>` : ""}</dd></div><div><dt>Supporters</dt><dd>${c.fans.toLocaleString("en-GB")}${drawWord(c) ? ` <span class="small ${drawWord(c)[1]}">· ${drawWord(c)[0]}</span>` : ""}<br><span class="small muted">${fanSummary(c)}</span>${fanBar(c)}</dd></div></dl>`}
    <div class="chips" style="margin:14px 0 10px">${[["squad", "Squad"], ["prog", "Seasons"], ["hon", `Honours${nT ? ` (${nT})` : ""}`], ["leg", "Legends"], ["rec", "Records"]].map(([k, l]) => `<button data-act="clubtab" data-id="${c.id}" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join("")}</div>
    ${tab === "prog" ? clubProgHTML(c) : tab === "hon" ? clubHonoursHTML(c) : tab === "leg" ? clubLegendsHTML(c) : tab === "rec" ? (clubRecordsHTML(c) || '<p class="small muted">No records yet.</p>') + clubTransferRecordsHTML(c) : `
<div class="tbl-wrap"><table><tbody>${ps.map(p => `<tr class="click" data-act="player" data-id="${p.id}"><td><span class="pos">${p.pos}</span></td><td style="text-align:left">${esc(p.name)}</td><td class="num">${p.age}</td><td>${range(ovrEstimate(p))}</td></tr>`).join("")}</tbody></table></div>
    ${(() => { const A = isMine(c) ? [] : c.squad.map(P).filter(p => p && p.acad).sort((a, b) => b.pot - a.pot); return A.length ? `<h3 style="margin:14px 0 6px">Academy <span class="small muted">(${A.length})</span></h3>
      <p class="small muted" style="margin-bottom:6px">Rating and potential as your scouts see them.</p>
      <div class="tbl-wrap"><table><tbody>${A.map(p => `<tr class="click" data-act="player" data-id="${p.id}"><td><span class="pos">${p.pos}</span></td><td style="text-align:left">${esc(p.name)}</td><td class="num">${p.age}</td><td>${range(ovrEstimate(p))}</td><td><span class="small muted">pot.</span> ${range(potEstimate(p))}</td></tr>`).join("")}</tbody></table></div>` : ""; })()}`}</div>`);
}

/* ---------- Market ---------- */
/* How open a player is to joining you, from the same factors he weighs when you make an offer (appeal.js). */
function interestOf(p) {
  // (1.2.98) Another club's academy player: how likely he is to come if you approach him for your academy.
  if (p.acad && p.club >= 0 && !isMine(CL(p.club))) { if (!yAppOK(p)) return { w: p.yAsk === G.year ? "Turned you down" : p.age > 18 ? "Too old" : "No academy to offer", k: "no", cls: "bad", ask: null };
    const ch = yAppChance(p); return ch >= .6 ? { w: "Likely to come", k: "keen", cls: "good", ask: null } : ch >= .35 ? { w: "Could go either way", k: "open", cls: "", ask: null } : ch >= .15 ? { w: "Unlikely to come", k: "sign", cls: "warn", ask: null } : { w: "Very unlikely to come", k: "no", cls: "bad", ask: null }; }
  const ask = playerAsk(p); if (ask == null || !willJoin(p, my())) return { w: "Not interested", k: "no", cls: "bad", ask: null };
  const sc = playerAppeal(p, demandWage(p, my())), m = sc.score - sc.pr.thr, down = (my() || {}).tier > naturalTier(p);  // stepping down: never "keen"
  if (hugeAsk(p)) { const a = affinity(p, my()); return { w: "Huge wage only", why: a ? { "grew up supporting the club": "boyhood fan", "came through the club's academy": "our graduate", "was a favourite here": "old favourite" }[a] || "" : "", k: "sign", cls: "warn", ask }; }  // (1.2.603) short, so the column stays narrow
  return m >= .08 && !down ? { w: "Keen", k: "keen", cls: "good", ask } : m >= 0 ? { w: "Open", k: "open", cls: "", ask } : { w: "For more money", k: "sign", cls: "warn", ask };
}
// Where a player plays (or, for a free agent, where he's from): the country chips on the market filter.
const MKT_COUNTRIES = ["ENG", "ITA", "ESP", "GER", "FRA", "POR", "BEL", "NED", "EUR", "ROW"];  // EUR: the smaller European leagues
const playerCountry = p => { const k = p.club >= 0 ? (CL(p.club).abroad ? CL(p.club).country : "ENG") : p.nat; return MKT_COUNTRIES.includes(k) ? k : COUNTRY[k] ? "EUR" : "ROW"; };
// Favourites: players you're keeping an eye on (the market's Favourites tab). Players who've left the game drop off.
const isFav = id => (G.favs || []).includes(id);
// Players you've suggested to your head of recruitment, and those agreed to join (the market's Suggested tab).
const suggPlayers = () => { const ids = new Set([...sugg().map(x => x.id), ...incoming().map(p => p.id)]); return [...ids].map(id => G.players[id]).filter(p => p && p.club !== G.club); };
const favPlayers = () => (G.favs || []).map(id => G.players[id]).filter(p => p && p.club !== G.club);
function pgMarket() {
  // (1.2.255) Academy only: the same search, over the players who came through your academy and have left.
  const ACO = !!G.acadOnly;
  if (ACO && !["all", "fa", "listed", "loans", "favs"].includes(MARKET_F.tab)) MARKET_F.tab = "all";
  const ACO_CARD = ACO ? `<section class="card" style="margin-bottom:14px"><div class="card-h"><h2>Academy only</h2></div><p class="small">No signings from outside, no loans in. The one exception: players who came through your academy and have left can be signed back (fees from club cash) or borrowed on loan. They're the players listed below. In a window, agents call when some of them want to come home.</p>
    <div class="row" style="margin-top:8px;gap:8px"><button class="btn sm" data-act="page" data-p="squad" data-sk="squad" data-sv="acad">Your academy</button></div></section>` : "";
  const EMB = embargoed(my()) ? `<p class="small bad" style="margin-bottom:10px">Transfer embargo: free agents only (and pre-contracts), no fees and no loans, until the club's debts are cleared (${money(embDebt(my()))} to go).</p>` : "";
  const c = my(), F = MARKET_F, s = staffOf("recruit"), needs = squadNeeds(c), xiCache = {}, off = new Set(F.off || []);
  const TABS = ACO ? [["all", "Our graduates"], ["fa", "Free agents"], ["listed", "Transfer listed"], ["loans", "Loan targets"], ["favs", `Favourites${favPlayers().length ? ` (${favPlayers().length})` : ""}`]] : [["all", "All players"], ["fa", "Free agents"], ["pt", "Part-timers"], ["acad", "Academy"], ["listed", "Transfer listed"], ["loans", "Loan targets"], ["favs", `Favourites${favPlayers().length ? ` (${favPlayers().length})` : ""}`], ["sugg", `Suggested${suggPlayers().length ? ` (${suggPlayers().length})` : ""}`]];
  let base = F.tab === "sugg" ? suggPlayers() : F.tab === "favs" ? favPlayers() : F.tab === "fa" ? G.fa.map(P).filter(Boolean) : Object.values(G.players).filter(p => p.club >= 0 && p.club !== c.id && !p.acad && !p.loan && (!CL(p.club).gone || CL(p.club).abroad));
  // Part-timers: under contract at a part-time club (National North/South, Regional League). Not free agents: their club is owed a fee.
  if (F.tab === "pt") base = base.filter(p => partTimeClub(CL(p.club)));
  // (1.2.96) Academy: other clubs' academy players (not in the other tabs).
  else if (F.tab === "acad") base = Object.values(G.players).filter(p => p && p.acad && p.club >= 0 && p.club !== c.id && CL(p.club) && (!CL(p.club).gone || CL(p.club).abroad));
  // All players is everyone outside your club: contracted (full- and part-time), out on loan, and free agents. The other tabs narrow it.
  else if (F.tab === "all") base = base.concat(G.fa.map(P).filter(Boolean), Object.values(G.players).filter(p => p && p.loan && p.club >= 0 && p.club !== c.id && p.loan.from !== c.id && !p.acad && CL(p.club) && (!CL(p.club).gone || CL(p.club).abroad)));
  if (F.tab === "listed") base = base.filter(p => p.list || p.req);
  if (ACO) base = base.filter(acadBack);
  if (F.tab === "loans") base = base.filter(p => loanable(p) && lendsTo(p) && !(xiCache[p.club] ||= new Set(pickXI(CL(p.club)).map(o => o.p.id))).has(p.id));
  if (off.size) base = base.filter(p => !off.has(playerCountry(p)));
  if (F.lg) base = base.filter(p => p.club >= 0 && (F.lg === "ABROAD" ? CL(p.club).abroad : CL(p.club).lg === F.lg));
  if (F.yrs) base = base.filter(p => p.club >= 0 && p.yrs <= F.yrs && (F.yrs > 1 || !p.loan));  // contract running down
  // Cheap filters first; then each club's first team is worked out once for the asking prices.
  // "Fits my budget": what's left of the transfer budget, and the spare room in the wage budget (a week).
  const feeLeft = ACO ? Math.max(0, c.cash - pendFees()) : Math.max(0, c.budget.transfer - c.spentT - pendFees()), wageLeft = Math.max(0, c.budget.wages - wageBill(c) - pendWages()) / 52;  // after deals already agreed
  const feeCap = F.fee === -1 ? feeLeft : F.fee, wageCap = F.wage === -1 ? wageLeft : F.wage;
  let pool = base.filter(p => (!F.pos || p.pos === F.pos) && p.age <= F.age && (!F.arch || (archRead(p) || [])[0] === F.arch))
    .map(p => ({ p, e: ovrEstimate(p) })).filter(x => r20((x.e[0] + x.e[1]) / 2) >= F.min)
    .map(x => ({ ...x, pe: potEstimate(x.p) })).filter(x => !F.pmin || r20((x.pe[0] + x.pe[1]) / 2) >= F.pmin)  // potential as your staff estimate it
    .map(x => ({ ...x, fee: F.tab === "acad" ? yAppFee(x.p) : askingFee(x.p, xiCache) })).filter(x => F.tab === "loans" || !F.fee || x.fee <= feeCap);
  for (const x of pool) x.i = interestOf(x.p);
  // Max wage (a week): what he'd want to join you, or for a loan the half of his wages you'd pay.
  if (F.wage) pool = pool.filter(x => (F.tab === "loans" ? x.p.wage / 2 : x.i.ask ?? Infinity) / 52 <= wageCap);
  // Cheap loans: his club wants you to pay no more than this share of his wages this window.
  if (F.tab === "loans" && F.lshare) pool = pool.filter(x => { const T = playerLoanTerms(x.p); return !T.no && T.min * 100 <= F.lshare + 1e-9; });
  if (F.int) pool = pool.filter(x => F.int === "sign" ? x.i.k !== "no" : F.int === "open" ? x.i.k === "open" || x.i.k === "keen" : x.i.k === F.int);
  const archOpts = (F.pos ? [F.pos] : POS).map(r => `<optgroup label="${POS_NAME[r]}">${ARCHETYPES[r].map(a => `<option value="${esc(a[0])}" ${F.arch === a[0] ? "selected" : ""}>${a[0]}</option>`).join("")}</optgroup>`).join("");
  const sel = (k, opts) => `<select data-act="mf" data-k="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(F[k]) === String(v) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  const FEES = [0, 5e3, 10e3, 25e3, 50e3, 100e3, 250e3, 500e3, 1e6, 2.5e6, 5e6, 10e6, 25e6, 50e6, 100e6];
  const wageUse = c.budget.wages ? Math.round(wageBill(c) / c.budget.wages * 100) : 0;
  return `${EMB}${ACO_CARD}<div class="grid2"><div class="stack"><section class="card"><div class="card-h"><h2>${ACO ? "Our academy graduates" : "Search the market"}</h2></div>
    <p style="margin-bottom:12px">${windowOpen() ? `<b class="good">Window open</b>` : `<b class="muted">Window closed</b>: free agents sign now; anyone else can agree to join when it opens${incoming().length ? ` (${incoming().length} agreed)` : ""}`} · ${ACO ? "" : `Transfer budget left <b class="num ${feeLeft <= 0 ? "bad" : ""}">${money(feeLeft)}</b> of ${money(c.budget.transfer)} · `}Wages left <b class="num">${pw(wageLeft * 52)}</b> (${wageUse}% used)${incoming().length ? ` <span class="small muted">after ${incoming().length} agreed signing${incoming().length > 1 ? "s" : ""} (${pw(pendWages())}${pendFees() ? `, ${money(pendFees())} in fees` : ""})</span>` : ""} · Cash <b class="num">${money(c.cash)}</b></p>
    <div class="chips" style="margin-bottom:12px">${TABS.map(([k, l]) => `<button data-act="mtab" data-k="${k}" aria-pressed="${F.tab === k}">${l}</button>`).join("")}</div>
    <div class="filters">
      <label class="f">Position${sel("pos", [["", "Any"], ...POS.map(r => [r, POS_NAME[r]])])}</label>
      <label class="f">Type<select data-act="mf" data-k="arch"><option value="">Any</option>${archOpts}</select></label>
      <label class="f">Max age${sel("age", [[40, "Any"], [30, 30], [27, 27], [24, 24], [21, 21], [18, 18], [16, 16]])}</label>
      <label class="f">Min rating${sel("min", [[0, "Any"], [2, "2+"], [4, "4+"], [6, "6+"], [8, "8+"], [10, "10+"], [12, "12+"], [14, "14+"], [16, "16+"]])}</label>
      <label class="f">Contract${sel("yrs", [[0, "Any"], [1, "Final year"], [2, "Two years or less"]])}</label>
      <label class="f">Min potential${sel("pmin", [[0, "Any"], [6, "6+"], [8, "8+"], [10, "10+"], [12, "12+"], [14, "14+"], [16, "16+"], [18, "18+"]])}</label>
      <label class="f">${F.tab === "acad" ? "Would he come" : "Interest"}${sel("int", F.tab === "acad" ? [["", "Any"], ["keen", "Likely to come"], ["open", "Likely, or could go either way"], ["sign", "Any real chance"], ["no", "Very unlikely, or can't approach"]] : [["", "Any"], ["keen", "Keen"], ["open", "Open or keen"], ["sign", "Would sign (not Not interested)"], ["no", "Not interested"]])}</label>
      <label class="f">Max wage${sel("wage", [[0, "Any"], [-1, `Fits my budget (${pw(wageLeft * 52)})`], ...[50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 2000, 5000, 10000, 25000, 50000, 100000, 250000].map(v => [v, "£" + v.toLocaleString("en-GB") + "/wk"])])}</label>
      ${F.tab === "loans" ? `<label class="f">Wage share you pay${sel("lshare", [[0, "Any"], [20, "Cheap: 20% or less"], [10, "10% or less"], [0.001, "Free (they pay it all)"]])}</label>` : ""}
      ${F.tab === "loans" ? "" : `<label class="f">Max fee${sel("fee", [[0, "Any"], [-1, `Fits my budget (${money(feeLeft)})`], ...FEES.slice(1).map(v => [v, money(v)])])}</label>`}
      <label class="f">League${sel("lg", [["", "All leagues"], ...LG_KEYS.map(k => [k, LEAGUES[k].name]), ["ABROAD", "Clubs abroad"]])}</label></div>
    ${ACO ? "" : `<label class="small" style="display:block;margin:0 0 10px"><input type="checkbox" data-act="starhunt" ${G.starHunt ? "checked" : ""}> Let ${staffOf("recruit") ? esc(staffOf("recruit").name) : "your head of recruitment"} chase stars who'd only drop down for a huge wage</label>`}
    ${F.tab === "loans" && !ACO && partners().length ? `<div class="offer" style="display:block;margin-bottom:12px"><b>From your partner clubs</b>${partners().map(pt => { const x = CL(pt.id); if (!x) return ""; const av = partnerLendable(x, c).filter(q => !F.lshare || playerLoanTerms(q, x).min * 100 <= F.lshare + 1e-9);
      return `<div style="margin-top:8px"><span class="small">${crest(x, 14)} <b>${esc(x.name)}</b> <span class="muted">${esc(clubWhere(x))} · ${av.length} player${av.length === 1 ? "" : "s"}</span></span>${av.length ? partnerLoanRows(x, av, 6) : `<p class="small muted">No young players at your level yet.</p>`}</div>`; }).join("")}
      <p class="small muted" style="margin-top:6px">Partner clubs always lend to you and usually cover most of the wages. Tap a player to ask.</p></div>` : ""}
    <div class="cty-tog" role="group" aria-label="Countries to search"><span class="small muted">Countries</span>${MKT_COUNTRIES.map(k => { const on = !off.has(k); return `<button class="cty ${on ? "on" : ""}" data-act="mcty" data-k="${k}" aria-pressed="${on}">${k === "ROW" ? "Rest of world" : k === "EUR" ? "Rest of Europe" : esc(COUNTRY[k].name)}</button>`; }).join("")}
      <span class="cty-all small"><button class="lnk" data-act="mctyall" data-v="1" ${off.size ? "" : "disabled"}>Select all</button> · <button class="lnk" data-act="mctyall" data-v="0" ${off.size === MKT_COUNTRIES.length ? "disabled" : ""}>Unselect all</button></span></div>
    ${F.tab === "loans" ? `<p class="small ${loanFull(c) ? "warn" : "muted"}" style="margin-bottom:8px">${loansIn(c)} of ${LOAN_MAX} loan places used${loanFull(c) ? ": you can't take anyone else on loan until one goes back" : ""}.</p>` : ""}
    ${F.tab === "pt" ? `<p class="small" style="margin-bottom:8px">Players under contract at part-time clubs (National North/South and the Regional League). They aren't free agents: ${partTimeClub(c) ? "as a part-time club you pay their club a fee (his value: his rating, potential and age), and only in a window" : "you're offering a professional contract, so you can sign them any time, window or not, and their club gets compensation (his value: his rating, potential and age)"}.</p>` : ""}
    <p class="small muted" style="margin-bottom:8px">${pool.length.toLocaleString("en-GB")} player${pool.length === 1 ? "" : "s"} match${pool.length === 1 ? "es" : ""}${pool.length > 200 ? ": showing the first 200 in the order you sort by" : ""}.${F.tab === "loans" ? " Young players out of their club's first team: ask to borrow one from his card, and you pay half his wages to the end of the season." : ""}</p>
    ${sortTable("market-" + F.tab, [
      { k: "name", l: "Player", left: true, v: x => x.p.name, f: x => `<button class="fav-btn sm ${isFav(x.p.id) ? "on" : ""}" data-act="fav" data-id="${x.p.id}" aria-pressed="${isFav(x.p.id)}" title="${isFav(x.p.id) ? "Remove from favourites" : "Add to favourites"}">${isFav(x.p.id) ? "★" : "☆"}</button><button class="lnk" data-act="player" data-id="${x.p.id}">${esc(x.p.name)}</button>${wkChip(x.p)}${x.p.list ? ' <span class="chip req">LISTED</span>' : ""}${x.p.toMe ? ' <span class="chip xi">AGREED</span>' : sugg().some(y => y.id === x.p.id) ? ` <span class="chip list">SUGGESTED${sugg().find(y => y.id === x.p.id).loan ? " LOAN" : ""}</span>` : ""}<br><span class="small muted">${esc((archetypeOf(x.p) || [""])[0])}</span>` },
      { k: "pos", l: "Pos", v: x => POS.indexOf(x.p.pos), f: x => `<span class="pos">${x.p.pos}</span>` },
      { k: "age", l: "Age", r: true, v: x => x.p.age, f: x => x.p.age },
      { k: "ovr", l: "Rating", v: x => x.e[0] + x.e[1], f: x => range(x.e) },
      { k: "pot", l: "Potential", v: x => x.pe[0] + x.pe[1], f: x => range(x.pe) },
      { k: "int", l: "Interest", v: x => ({ keen: 3, open: 2, sign: 1, no: 0 })[x.i.k], f: x => `<span class="small ${x.i.cls}" style="white-space:nowrap">${x.i.w}</span>${x.i.why ? `<br><span class="small muted" style="white-space:nowrap">${x.i.why}</span>` : ""}` },
      { k: "club", l: "Club", left: true, v: x => fromName(x.p), f: x => `<span class="small">${fromLink(x.p)}</span>` },  // (1.2.598) tap for the club's card
      { k: "yrs", l: "Contract", r: true, v: x => x.p.club >= 0 ? x.p.yrs : -1, f: x => x.p.club < 0 ? `<span class="small muted">Free</span>` : `<span class="${x.p.yrs <= 1 ? "warn" : ""}">${contractLeft(x.p)}</span>${preContractOK(x.p) ? `<br><span class="small good">pre-contract</span>` : ""}` },
      { k: "fee", l: F.tab === "loans" ? "Value" : "Fee", r: true, v: x => x.fee, f: x => F.tab === "loans" ? money(valueOf(x.p)) : x.fee ? money(x.fee) : "Free" },
      ...(F.tab === "loans" ? [] : [{ k: "wage", l: "Wage", r: true, v: x => x.p.wage, f: x => pw(x.p.wage) }]),
      // On loan: the wage his club wants you to pay this window (or that he isn't available to you).
      F.tab === "loans" ? { k: "ask", l: "You'd pay", r: true, v: x => loanPay(x.p) ?? 1e12, f: x => loanPay(x.p) != null ? pw(loanPay(x.p)) : `<span class="small muted">Not available</span>` }
        : { k: "ask", l: "Wants", r: true, v: x => x.i.ask ?? 1e12, f: x => x.i.ask != null ? pw(x.i.ask) : "—" },
    ], pool, { sort: { k: "ovr", d: -1 }, freeze: ["name", "pos"], limit: 200, quiet: true, empty: F.tab === "sugg" ? (suggPlayers().length ? "None of your suggestions match these filters." : "No suggestions yet: open a player's card and tap Suggest signing or Suggest a loan.") : F.tab === "favs" ? (favPlayers().length ? "None of your favourites match these filters." : "No favourites yet: tap the ☆ next to a player, here or on his card, to keep an eye on him.") : "Nobody matches these filters." })}</section></div>
    <div class="stack"><section class="card"><div class="card-h"><h3>Recruitment priorities</h3></div>${s ? `<p class="small muted" style="margin-bottom:8px">${esc(s.name)} · ${ROLES_STAFF.recruit.phil[s.phil].l} · ${ROLES_STAFF.recruit.focus[s.focus]}</p>` : `<p class="warn small">No head of recruitment: nobody is signing players.</p>`}
      ${needs.length ? needs.map(n => `<div class="row between small"><span><span class="pos">${n.pos}</span> ${n.kind === "depth" ? `needs ${n.short} more` : "needs an upgrade"}</span><span class="muted">best now ${n.weakest ? r20(n.weakest) : "—"}</span></div>`).join("") : "<p class='small'>The squad is covered.</p>"}
      <p class="small muted" style="margin-top:8px">Budget left: ${money(c.budget.transfer - c.spentT)} in fees, ${money(Math.max(0, c.budget.wages - wageBill(c)))} a year in wages.</p></section>
    ${s ? `<section class="card"><div class="card-h"><h3>Your suggestions</h3><span class="small muted">${sugg().length}</span></div>
      ${sugg().length ? sugg().filter(x => G.players[x.id]).map(x => { const p = G.players[x.id], v = suggView(p, my(), x.loan); return `<div class="sugg-row"><div class="row between"><span><span class="pos">${p.pos}</span> <button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>${x.loan ? ' <span class="chip acad">LOAN</span>' : ""} <span class="small muted">${p.age} · ${esc(fromName(p))}</span></span><button class="lnk small" data-act="suggest" data-id="${p.id}"${x.loan ? ' data-loan="1"' : ""}>Withdraw</button></div><p class="small ${v.ok ? "good" : v.money ? "warn" : v.wait ? "" : "muted"}">${esc(v.w)}</p></div>`; }).join("")
        : `<p class="small muted">Open a player's card and tap <b>Suggest signing</b> or <b>Suggest a loan</b> to point ${esc(s.name)} at him. ${pr(s, "He")} goes after the ones ${pr(s, "he")} agrees with while a window is open, before ${pr(s, "his")} own targets, and tells you why if ${pr(s, "he")} won't.</p>`}</section>` : ""}</div></div>`;
}
// Under a "can't afford him" verdict: an offer to raise the budgets just enough.
function fitBtn(p, loan) { const f = budgetFit(p, loan); return f ? `<div class="row" style="margin:4px 0 6px"><button class="btn sm" style="white-space:nowrap" data-act="fitbudget" data-id="${p.id}"${loan ? ' data-loan="1"' : ""}>Raise the budget to fit him</button><span class="small muted">${budgetFitText(f).replace(/^t/, "T")}</span></div>` : ""; }
// On your own player's card: retrain his type within his position, once (1.2.64).
// (1.2.104) Starting a retrain: how long, how likely it is to work, and the manager's read of how adaptable he is.
function rtAsk(p, kind, to) { const f = rtFit(p, kind, to), ch = rtChance(p, f), rd = adaptRead(p), m = mgr();
  return `It will take about ${rtWeeks(p, f, my())} weeks (he plays as he is meanwhile). ${m ? m.name : "The manager"} says he ${rd[0]}; it's ${kind === "pos" ? (f === "fit" ? (naturalTo(p, to) ? "a natural move" : "not a big change for him") : f === "stretch" ? "a stretch" : "a big stretch") : f === "fit" ? "a natural fit" : f === "stretch" ? "a stretch" : "a big stretch"}, so the change itself ${ch >= .75 ? "should work" : ch >= .5 ? "will probably work" : ch >= .3 ? "might not work" : "probably won't work"}.`; }
// A retrain under way, on his card.
function rtBox(p) { if (!p.rt) return ""; const R0 = p.rt, n = rtNote(p), done = R0.weeks - R0.left;
  const label = R0.kind === "type" ? ((ARCHETYPES[p.pos] || []).find(a => a[3] === R0.to) || ["a new type"])[0].toLowerCase() : POS_NAME[R0.to].toLowerCase();
  return `<div class="sugg"><b class="small">Retraining as ${/^[aeiou]/.test(label) ? "an" : "a"} ${esc(label)}</b><p class="small" style="margin:4px 0">Week ${done} of ${R0.weeks}${done >= 2 ? ` · the coaches say he's <span class="${n[1]}">${n[0]}</span>` : " · just started"}. He plays as he is until it's done.</p><div class="row"><button class="btn sm" data-act="rtstop" data-id="${p.id}">Call it off</button></div></div>`; }
// His rating after a type change, against now.
const ovrLine = (p, o) => { const a = r20(o), b = r20(p.ovr); return `<span class="${a > b ? "good" : a < b ? "warn" : "muted"}">Rated ${rb(a)} afterwards${a > b ? ` (up from ${rb(b)})` : a < b ? ` (down from ${rb(b)})` : " (no change)"}</span>`; };
// (1.2.290) A player above your level: talk to him about his future before he asks to go.
/* (1.2.520) Why he's unsettled, and for how long: on his card (and the squad list's UNS chip). */
function unsWhy(p) { return p.unsW || (p.req ? "he's asked to leave" : p.payGrudge ? "a grievance over his pay" : p.blocked ? "you turned down a move he wanted" : ""); }
function wsubLine(p) { if (!wsubLive(p) || p.club !== G.club) return ""; const b = CL(p.wsub.club);
  return `<p class="small good" style="margin:10px 0 0">${esc(b ? b.name : "His old club")} pay ${pw(p.wsub.amt)} of his wages until his contract ends (${seasonLabel(p.wsub.until - 1)}): you pay ${pw(Math.max(0, p.wage - p.wsub.amt))}.</p>`; }
function unsBox(p) { if (p.club !== G.club || !unsettledNow(p)) return ""; const w = unsWhy(p);
  return `<p class="small warn" style="margin:10px 0 0"><b>Unsettled</b> for ${p.unsettled} more week${p.unsettled > 1 ? "s" : ""}${w ? `: ${esc(w)}` : " (the reason wasn't recorded: it happened before the game kept track)"}. He plays below his best until it passes.</p>`; }
/* (1.2.523) Declare interest in another club's player, to sign or to borrow: his club replies next week with their
   terms, and he hears about it (if he wants the move, he's unsettled and pushes for it). Academy only: your graduates. */
function declBox(p) {
  if (p.club < 0 || p.club === G.club || p.toMe || p.loanToMe || (G.acadOnly && !acadBack(p))) return "";
  const c = CL(p.club); if (!c) return ""; const d = p.decl && p.decl.y === G.year ? p.decl : null, what = x => x.loan ? "borrowing" : "signing";
  if (d && !d.done) return `<div class="sugg"><b class="small">You've declared interest in ${what(d)} him</b><p class="small muted">${esc(c.name)} reply next week, and he'll hear about it.</p><div class="row" style="margin-top:6px"><button class="btn sm" data-act="decl" data-id="${p.id}" data-v="off">Withdraw</button></div></div>`;
  const other = d ? !d.loan ? (loanable(p) ? "loan" : null) : "buy" : null;
  return `<div class="sugg"><b class="small">${d ? `You declared interest in ${what(d)} him this season` : "Declare your interest"}</b>${d ? `<p class="small muted">${esc(d.reply || "")}</p>` : `<p class="small muted">${esc(c.name)} reply next week with their terms. He'll hear about it: if he wants the move, he'll get unsettled and push for it.</p>`}
    ${!d || other ? `<div class="row" style="margin-top:6px">${!d || other === "buy" ? `<button class="btn sm" data-act="decl" data-id="${p.id}">Interest in signing him</button>` : ""}${(!d && loanable(p)) || other === "loan" ? `<button class="btn sm" data-act="decl" data-id="${p.id}" data-v="loan">Interest in borrowing him</button>` : ""}</div>` : ""}</div>`;
}
function futureBox(p) {
  const c = my();
  if (sellNextLive(p)) return `<p class="small"><b>His future:</b> you've promised to sell him ${G.year < p.sellNext ? "next summer" : "this summer"} to a club at his level. ${G.year < p.sellNext ? "He goes on the transfer list then, and you can't take him off." : "He stays on the transfer list until he's sold."} If he's still here when the summer window shuts, or you turn down a bid from a club at a higher level, he'll be furious.</p>`;
  if (p.ambPromise && p.ambPromise.y === G.year && p.ambPromise.go) return `<p class="small"><b>His future:</b> he's staying to help get the club promoted. If you don't go up, he goes on the transfer list next summer.</p>`;
  if (!futureOK(p)) return "";
  const lvl = Math.round(divLevel20(c)), ch = upChance(p), no = p.promNo === G.year;
  return `<details class="sugg"><summary class="small"><b>Talk about his future</b> <span class="muted">(he's above your level)</span></summary>
    <p class="small" style="margin:6px 0">He's rated ${rb(r20(p.ovr))}; the average starter in the ${esc(TIER_NAME[c.tier])} is about ${lvl}. Players this far above the division start wanting to play higher. Get ahead of it:</p>
    <div class="row between" style="gap:8px;padding:4px 0"><span class="small"><b>Sell him next summer</b><br><span class="muted">He settles for the rest of the season, then goes on the transfer list next summer and stays there. If he isn't sold by the time the window shuts, he'll be furious. He'll agree.</span></span><button class="btn sm" data-act="future" data-id="${p.id}" data-k="sell">Offer</button></div>
    <div class="row between" style="gap:8px;padding:4px 0"><span class="small"><b>Promotion first</b><br><span class="muted">He stays to help you go up this season. If you go up, he's glad he stayed; if not, he goes on the transfer list next summer.</span> ${no ? `<span class="warn">He's said no this season.</span>` : `<span class="${ch >= .7 ? "good" : ch >= .45 ? "" : "warn"}">${ch >= .7 ? "He'll probably agree." : ch >= .45 ? "He might agree." : "He probably won't wait."}</span>`}</span>${no ? "" : `<button class="btn sm" data-act="future" data-id="${p.id}" data-k="up">Offer</button>`}</div></details>`;
}
function restyleBox(p) {
  if (mineRestyle(p) && p.restyled.failed) return `<p class="small muted">His retraining to a new type in ${seasonLabel(p.restyled.y)} didn't work: he can't retrain again.</p>`;
  if (mineRestyle(p)) return `<p class="small muted">Retrained from ${/^[AEIOU]/i.test(p.restyled.from) ? "an" : "a"} ${esc(p.restyled.from.toLowerCase())} in ${seasonLabel(p.restyled.y)}: his type can't be changed again, and he can't retrain to a new position.</p>`;
  if (p.retrained) return "";  // he's retrained to a new position: no type change as well
  if (!restyleOK(p)) return ""; const cur = archetypeOf(p); if (!cur) return "";
  const opts = (ARCHETYPES[p.pos] || []).filter(a => a[3] !== cur[3] && restyleOutcome(p, a[3]));
  return `<details class="sugg"><summary class="small"><b>Retrain his type</b> <span class="muted">(once only, and then no position change)</span></summary><p class="small" style="margin:6px 0">${(r => `${esc(rtCoach(p) && rtCoach(p).name ? rtCoach(p).name : "The manager")}: he <span class="${r[1]}">${r[0]}</span>.`)(adaptRead(p))} A retrain takes weeks and can fail; either way it's his one retrain.</p>
    <p class="small muted" style="margin:6px 0">Now ${/^[AEIOU]/.test(cur[0]) ? "an" : "a"} ${esc(cur[0].toLowerCase())}. A new type changes how he's asked to play, not his attributes or his rating. Any type in his position is open; each shows how well his attributes suit it.</p>
    ${opts.length ? opts.map(a => `<div class="row between" style="gap:8px;padding:4px 0"><span class="small"><b>${esc(a[0])}</b> <span class="muted">(${a[3]})</span>: ${esc(a[2])}<br>${(f => `<span class="${f.cls}">${f.w[0].toUpperCase() + f.w.slice(1)}</span> · `)(typeFit(p, a[3]))}${ovrLine(p, restyleOutcome(p, a[3]).ovr)}</span><button class="btn sm" data-act="restyle" data-id="${p.id}" data-to="${a[3]}">Retrain</button></div>`).join("") : `<p class="small muted">None: his attributes don't come close to any other type.</p>`}
    <p class="small muted">The retraining starts straight away.</p></details>`;
}
// On your own player's card: retrain him to a neighbouring position, once, with the manager's estimate.
// Buying land next to the ground: the homes next door, and any vacant plot on the market.
function landBox(c) { const S = c.fac.stadium; return S.own && !S.rebuilding ? (() => { const o = adjOpts(c); if (adjMax(c) < 500) return ""; return `<div class="sugg" style="margin-bottom:10px"><b class="small">Buy the land next door</b><p class="small muted">${esc(LOC(c).l)}: ${LOC(c).resi > 1 ? `the ground is surrounded by homes. A little land costs about ${LOC(c).resi}× ordinary land here (${esc(c.region || "the area")}: ${landWord(c)});` : `there's little housing around the ground, so land next door goes at about the ordinary price here (${esc(c.region || "the area")}: ${landWord(c)});`} the more of the neighbourhood you buy up, the more expensive each piece, and the more it upsets the supporters and the town: they'd much rather the club moved a short way than displaced its neighbours.${S.site0 && siteCap(S) > S.site0 ? ` You've already grown the site from ${S.site0.toLocaleString("en-GB")}.` : ""}</p>${(() => { const v = vacantNow(c); return v ? `<div class="row between offer" style="margin-top:6px"><span><b class="good">For sale: ${esc(v.l)}</b> right next to the ground<br><span class="small muted">Room for ${v.size.toLocaleString("en-GB")} more places, ${money(vacantCost(c, v))}${v.clear ? " including clearing it" : ""} (${money(vacantCost(c, v) / v.size)} a place). No homes involved, so nobody minds. <b>${vacWeeks(v) === 1 ? "Last week" : `${vacWeeks(v)} weeks left`}</b> before it goes to someone else.</span></span><button class="btn sm" data-act="vacbuy">Buy</button></div>` : ""; })()}
        <div class="chips" style="margin-top:6px">${o.map(n => `<button data-act="adjbuy" data-n="${n}">+${n.toLocaleString("en-GB")} · ${money(adjCost(c, n))}${adjAnger(c, n) ? ` · <span class="${adjAnger(c, n) >= 10 ? "bad" : "warn"}">${adjAnger(c, n) >= 10 ? "fury" : "grumbles"}</span>` : ""}</button>`).join("")}</div>
        <div class="row" style="margin-top:6px;gap:8px;flex-wrap:wrap"><label class="small">Other amount <input type="text" inputmode="numeric" class="num-in" style="width:6em" data-act="adjn" value="${fmtNum(G.adjN || adjEasy(c) * 2)}"></label>${(() => { const n = clamp(Math.round((G.adjN || adjEasy(c) * 2) / 500) * 500, 500, adjMax(c)); return `<button class="btn sm" data-act="adjbuy" data-n="${n}">Buy +${n.toLocaleString("en-GB")} for ${money(adjCost(c, n))}</button>${adjAnger(c, n) ? `<span class="small ${adjAnger(c, n) >= 10 ? "bad" : "warn"}">supporters: ${adjAnger(c, n) >= 10 ? "furious, and the trust turns against you" : "unhappy"}</span>` : ""}`; })()}</div></div>`; })() : ""; }
// (1.2.217) On a retrain option: your best player there now, and your best prospect there, to measure him against.
function squadBestAt(p, to) {
  const xs = my().squad.map(P).filter(x => x && x !== p && x.pos === to && !(x.loan && x.loan.from === G.club)); if (!xs.length) return `<br><span class="muted">Nobody in your squad plays there.</span>`;
  const nm = x => `${esc(x.name.split(" ").slice(-1)[0])}${x.acad ? ", academy" : ""}`, pm = x => { const [a, b] = potEstimate(x); return a + b; };
  const bo = xs.reduce((b, x) => x.ovr > b.ovr ? x : b), bp = xs.reduce((b, x) => pm(x) > pm(b) ? x : b);
  return `<br><span class="muted">Best there now: ${rb(r20(bo.ovr))} (${nm(bo)})<br>Best potential there: ${range(potEstimate(bp))} (${nm(bp)})</span>`;
}
function retrainBox(p) {
  if (p.retrained && p.retrained.failed) return `<p class="small muted">His retraining to a new position in ${seasonLabel(p.retrained.y)} didn't work: he can't retrain again.</p>`;
  if (p.retrained) return `<p class="small muted">Retrained from ${esc(POS_NAME[p.retrained.from].toLowerCase())} in ${seasonLabel(p.retrained.y)}: he can't retrain again, or change his type.</p>`;
  if (mineRestyle(p)) return "";  // he's retrained his type: no position change as well
  if (!retrainOK(p)) return "";
  const m = mgr(), cls = { good: "good", bad: "bad", neutral: "" }, word = { good: "Rates higher", bad: "Rates lower", neutral: "About the same" };
  const rng = ([a, b]) => a === b ? `${a}` : `${a}–${b}`;
  return `<details class="sugg"><summary class="small"><b>Retrain to a new position</b> <span class="muted">(once only, and then no type change)</span></summary><p class="small" style="margin:6px 0">${(r => `${esc(rtCoach(p) && rtCoach(p).name ? rtCoach(p).name : "The manager")}: he <span class="${r[1]}">${r[0]}</span>.`)(adaptRead(p))} A retrain takes weeks and can fail; either way it's his one retrain.</p>
    <p class="small muted" style="margin:6px 0">Now: ${esc(POS_NAME[p.pos])}, ${FOOT_NAME[footOf(p)].toLowerCase()}, rated ${rb(r20(p.ovr))}, potential ${range(potEstimate(p))}. ${m && m.name ? `${esc(m.name)}'s estimate (player development ${rb(sr20(m.at.dev))}: ${retrainView(p, RETRAIN[p.pos][0]).sure}):` : "The caretaker's guess:"}</p>
    ${retrainTargets(p).map(to => { const V = retrainView(p, to), ty = retrainType(p, to), nat = naturalTo(p, to); return `<div class="row between" style="gap:8px;padding:4px 0"><span class="small"><b>${esc(sideRoleName(to, p))}</b>${ty ? ` as ${/^[AEIOU]/.test(ty[0]) ? "an" : "a"} ${esc(ty[0].toLowerCase())} <span class="muted">(${ty[3]})</span>` : ""}${nat ? ' <span class="chip xi">EASY TO LEARN</span>' : ""}${(p.rtOpen || []).includes(to) ? ` <span class="good">(he's played about ${Math.round(((p.oop || {})[to] || OOP_MIN) / 90)} games there)</span>` : ""} · <span class="${cls[V.verdict]}">${word[V.verdict]}</span><br><span class="muted">About ${range20(V.ovr)} now, potential ${range20(V.pot)}</span>${squadBestAt(p, to)}</span><button class="btn sm" data-act="retrain" data-id="${p.id}" data-to="${to}">Retrain</button></div>`; }).join("")}
    <p class="small muted">"Easy to learn" means it suits the type of player he is, so the retrain is far more likely to work. "Rates higher" or "lower" is where his rating should end up.</p></details>`;
}
// On your own player's card: offer him a new contract, with your head of recruitment's advice on the wage.
let RENEW_SAY = null;
/* How he came to the club: when, from where, for what fee and wage, and (if he did) that he took less to come. */
// (1.2.196) Every contract he's had with you: when, what for, the wage and how long it ran for.
function contractHistoryHTML(p) {
  const L = p.payLog || [], WHY = { signed: "Signed", "new deal": "New contract", "contract renewal": "Contract renewed", "first professional contract": "First professional contract", "pay rise": "Pay rise",
    "contract reset": "Contract reset", "full-time contract": "Moved to a full-time contract", "part-time contract": "Moved to a part-time contract", "promotion clause": "Promotion clause (+25%)", "relegation clause": "Relegation clause (−25%)", "contract at the start": "Already under contract at the start" };
  const when = x => `${seasonLabel(x.y)}${x.ph ? `<br><span class="muted">${x.ph === "summer" ? "summer" : x.ph === "season" ? `week ${x.w}` : esc(x.ph)}</span>` : ""}`;
  // Lengths weren't kept before 1.2.196: his latest deal's is known from the contract he's on now.
  const last = L.find(x => DEAL_WHY.includes(x.why)), len = x => x.yrs || (x === last && p.club === G.club ? (p.yrs || 0) + (G.year - x.y) : 0);
  const rows = L.map(x => `<tr><td style="text-align:left" class="small">${when(x)}</td><td style="text-align:left" class="small">${esc(WHY[x.why] || x.why)}</td><td class="small num">${x.from && x.from !== x.to ? `<span class="muted">${pw(x.from)} →</span><br>` : ""}${pw(x.to)}</td><td class="small num">${len(x) && DEAL_WHY.includes(x.why) ? `${len(x)} yr${len(x) === 1 ? "" : "s"}` : "—"}</td></tr>`).join("");
  const start = p.yAcad === G.club && !L.some(x => x.why === "signed") ? `<p class="small muted" style="margin-top:4px">Came through the academy.</p>` : "";
  return `<details class="prog" open style="margin-top:10px"><summary class="small"><b>Contract history</b></summary>${L.length ? `<div class="tbl-wrap"><table class="sq"><thead><tr><th style="text-align:left">When</th><th style="text-align:left">What</th><th>Wage</th><th>Length</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="small muted">No contract changes on record yet.</p>`}${start}</details>`;
}
function joinedLine(p) {
  if (p.yAcad === G.club && !p.joinR) return `<p class="small">Came through the academy.</p>`;
  const lg = [...(G.tlog || [])].find(m => m.kind === "in" && m.id === p.id), j = p.joinR || (lg && { y: lg.y, from: lg.club, fee: lg.fee, wage: lg.wage, by: lg.by });
  if (!j) return `<p class="small muted">${my() && my().ownedFrom != null ? "Joined before you took over the club." : "Joined before the club kept records."}</p>`;  // (1.2.636)
  const k = p.keen && p.keen.club === G.club ? p.keen : null;
  return `<p class="small">Joined in <b>${seasonLabel(j.y)}</b>${j.from ? ` from ${esc(j.from)}` : ""}, ${j.fee ? `for ${money(j.fee)}` : "on a free"}${j.wage ? `, on ${pw(j.wage)}` : ""}.${k ? ` <span class="good">${esc(keenLine(k).replace(/ to join: he wanted to play for you/, ": he wanted to play for you"))}</span>` : ""}</p>`;
}
let RENEW_CL = null;
// (1.2.318) Last year of his contract: let him go when it ends, or leave it to your staff.
function letGoBox(p) {
  const s = staffOf(G.acadOnly ? "manager" : "recruit"), staff = staffRenews(p);
  return `<div class="sugg"><b class="small">${p.noRenew ? '<span class="bad">You\'re letting him go</span>' : "His contract ends this summer"}</b><p class="small muted">${p.noRenew ? "He won't be offered a new contract and leaves on a free when it runs out. You can still sell him before then." : p.keep ? "Protected: he'll be offered a new deal." : `${s ? esc(s.name) : "Your staff"} ${staff ? "plan to offer him a new deal" : "plan to let him go"} as things stand.`}</p>
    <div class="row" style="margin-top:6px"><button class="btn sm ${p.noRenew ? "" : "danger"}" data-act="letgo" data-id="${p.id}">${p.noRenew ? "Leave it to your staff" : "Let him go when it ends"}</button></div></div>`;
}
function renewBox(p) {
  const cm = RENEW_CL && RENEW_CL.id === p.id ? RENEW_CL.m : 0, T = renewTerms(p, cm), say = RENEW_SAY && RENEW_SAY.id === p.id ? RENEW_SAY.t : "";
  const head = `<b class="small">Offer a new contract</b><p class="small muted">Now: ${pw(p.wage)}, ${p.yrs} year${p.yrs === 1 ? "" : "s"} left.</p>${T.pend ? `<p class="small warn">He's asked for ${pw(T.pend.data.worth)} (in your inbox). A new contract here has to meet him at least halfway (${pw(T.pend.data.half)}), and settles his demand.</p>` : ""}`;
  if (T.off) return `<div class="sugg">${head}<p class="small warn">His agent has ended talks until next season.</p></div>`;
  const read = T.notes.length ? `<p class="small">${T.notes.map(([k, t]) => `<span class="${k}">${esc(t[0].toUpperCase() + t.slice(1))}</span>`).join(". ")}.</p>` : "";
  const pick = T.advice || Math.round(Math.max(p.wage, demandWage(p, my())) * 1.1 / 100) * 100;
  const yDef = Math.min(T.maxY, p.age < 27 ? 4 : 3), extra = Math.max(0, pick - p.wage), short = extra ? wageShort(extra) : 0;
  const adv = T.s ? `<p class="small"><b>${esc(T.s.name)}:</b> "${T.guessNo ? "I don't think he wants to stay, whatever we offer." : (() => { const go = demandWage(p, my()), pct = Math.round((1 - T.advice / p.wage) * 100);
      if (T.advice < p.wage && pct >= 2) return p.wage > go ? `He's in his last year and we pay him over the going rate (${pw(go)}), so I think he'd take a cut: about <b>${pw(T.advice)}</b>, ${pct}% less than now.` : `He wants to stay, so I think he'd take a little less than he's on: about <b>${pw(T.advice)}</b> (his going rate is ${pw(go)}).`;
      if (T.advice <= p.wage) return `I think he'd sign for about what he's on now, <b>${pw(T.advice)}</b>${go > p.wage * 1.05 ? `, below his going rate of ${pw(go)}: he's happy here` : ""}.`;
      return null; })() || (T.advice === p.wage ? `I think he'd sign for what he's on now, <b>${pw(T.advice)}</b>: no rise needed.` : `I think it would take about <b>${pw(T.advice)}</b> to keep him.`)}${T.maxY < 5 ? ` At ${p.age} he'll want ${T.maxY} years at most.` : ""}"</p>`
    : `<p class="small muted">Hire a ${G.acadOnly ? "manager" : "head of recruitment"} for advice on what it would take to keep him.</p>`;
  return `<div class="sugg">${head}${read}${adv}
    <div class="row" style="margin-top:6px;gap:8px;flex-wrap:wrap;align-items:flex-end"><label class="small">Wage £/week <input type="text" inputmode="decimal" class="num-in" id="rn-wage" value="${fmtNum(Math.ceil(pick / 52 / 50) * 50)}"></label>
    <label class="small">Release clause <select id="rn-clause" data-act="rnclause" data-id="${p.id}">${[[0, "None"], [2, "2× his value"], [1.5, "1.5×"], [1.25, "1.25×"], [1, "1× his value"]].map(([m, l]) => `<option value="${m}" ${m === cm ? "selected" : ""}>${l}${m ? ` (${money(Math.round(fullValue(p) * m / 1e5) * 1e5)})` : ""}</option>`).join("")}</select></label>
    <label class="small">Years <select id="rn-yrs">${Array.from({ length: T.maxY }, (_, i) => i + 1).map(y => `<option value="${y}" ${y === yDef ? "selected" : ""}>${y}</option>`).join("")}</select></label>
    <button class="btn sm" data-act="renewgo" data-id="${p.id}">Offer</button></div>
    ${short ? `<div style="margin:6px 0"><p class="small warn" style="margin-bottom:4px">At ${pw(pick)} the rise (${pw(extra)}) takes the wage budget over by ${pw(short)}.</p><button class="btn sm" data-act="fitwage" data-id="${p.id}" data-amt="${short}" data-re="card">Raise the wage budget to fit him</button></div>` : ""}
    <p class="small muted">A release clause lets a bigger club (standing well above yours) buy him for that fee. It can tip a player who'd otherwise leave into signing, more so an ambitious one, but only at a level he'll accept: a little too high and it does nothing for him, well too high and he's offended and turns the offer down.${T.s ? (() => { const read = clamp((T.s.at.neg ?? T.s.at.mot) / 100, 0, 1), est = clamp(clauseCeil(p) + clamp(p.rn ? p.rn.n : 0, -2, 2) * .12 * (1 - read), .8, 1.6);
      return ` ${esc(T.s.name.split(" ")[0])} thinks he'd accept up to about ${(Math.round(est * 20) / 20).toFixed(2)}× his value${read >= .75 ? ` (${pr(T.s, "he")} reads agents well: trust it)` : read >= .5 ? " (a fair read, give or take)" : ` (only a rough guess: ${pr(T.s, "he")}'s no negotiator)`}.`; })() : ` Hire a ${G.acadOnly ? "manager" : "head of recruitment"} to get a read on what he'd accept.`}</p>
    ${say ? `<p class="small warn">${esc(say)}</p>` : T.tries ? `<p class="small muted">He's turned down ${T.tries} offer${T.tries > 1 ? "s" : ""} this season: ${3 - T.tries} left.</p>` : ""}</div>`;
}
function preModal(id) {
  const p = G.players[id], wage = preAsk(p), stay = renewsAI(p);
  modal(`<div class="modal-h"><div><p class="eyebrow">Pre-contract</p><h2>${esc(p.name)}</h2><p class="small muted">${esc(fromName(p))} · contract ends in the summer (${contractLeft(p)} left)</p></div><button class="btn modal-x" data-act="close">✕</button></div>
    <div class="modal-b">${theirPlayerLine(p)}${weakestStarterLine(p.id)}${stay ? `<p class="small warn">He intends to sign a new contract with ${esc(CL(p.club).name)}. It would take a big offer to change his mind: at least about ${pw(wage)}.</p>` : `<p class="small good">He isn't expected to re-sign with ${esc(CL(p.club).name)}.</p>`}<p>He'd join you on a <b>free</b> when his contract ends, on a <b>four-year</b> contract. He wants about <b>${pw(wage)}</b>.</p>
    <div class="row"><label class="small">Wage £/week <input type="text" inputmode="decimal" class="num-in" id="pre-wage" value="${fmtNum(Math.round(wage / 52))}"></label></div>${wageFitLine(p, wage, "pre")}
    ${factorBars(playerAppeal(p, wage), P_FACTORS)}
    <p class="small muted">Nothing is paid until he arrives; his wages start then (next season's accounts).</p>
    <div class="row"><button class="btn primary" data-act="prego" data-id="${p.id}">Offer the pre-contract</button></div></div>`);
}
/* (1.2.529) How far through the window we are (0 at the start, 1 in its last week): a final offer lands better near the deadline. */
const windowLate = () => !windowOpen() ? 0 : clamp(G.phase === "summer" ? G.week / (SUMMER_WEEKS - 1) : JAN.indexOf(G.week) / (JAN.length - 1), 0, 1);
const tiolFee = () => .9 - .08 * windowLate(), tiolPull = () => .03 + .03 * windowLate(), tiolSub = () => Math.round((.1 + .1 * windowLate()) * 10) / 10;
const tiolShut = p => !!(p && p.tiol && p.tiol.w === windowId() && (p.tiol.o || !windowOpen()));  /* (1.2.528) a final offer turned down this window */
function buyModal(id) {
  const p = G.players[id], s = staffOf("recruit");
  if (tiolShut(p)) return toast(`You made ${p.name} a final offer this window and it was turned down: try again when the next window opens.`);
  if (!p.ng || p.ng.w !== windowId()) p.ng = { w: windowId(), n: normal(), m: normal() }; p.ng.m2 ??= normal();
  // Your head of recruitment's read of their price and his wage: close for a good negotiator, a guess otherwise.
  const fee = Math.round(negGuess(askingFee(p), p.ng.m, .15) / 1000) * 1000, wage = Math.round(negGuess(playerAsk(p) || demandWage(p, my()), p.ng.m2, .12) / 100) * 100;
  modal(`<div class="modal-h"><div><p class="eyebrow">Your offer</p><h2>${esc(p.name)}</h2><p class="small muted">${esc(fromName(p))}</p></div><button class="btn modal-x" data-act="close">✕</button></div>
    <div class="modal-b">${theirPlayerLine(p)}${weakestStarterLine(p.id)}${p.club >= 0 && isDerby(my(), CL(p.club)) ? `<p class="small warn">${esc(CL(p.club).name)} are your ${derbyLevel(my(), CL(p.club)) === 2 ? "fierce" : "local"} rivals: they don't like selling to you, and the price reflects it (about ${derbyLevel(my(), CL(p.club)) === 2 ? 50 : 25}% more).</p>` : ""}<p>The selling club wants about <b>${fee ? money(fee) : "nothing"}</b>. He wants about <b>${pw(wage)}</b>.</p>
    <div class="row"><label class="small">Fee £ <input type="text" inputmode="decimal" class="num-in" id="b-fee" value="${fmtNum(fee)}"></label><label class="small">Wage £/week <input type="text" inputmode="decimal" class="num-in" id="b-wage" value="${fmtNum(Math.round(wage / 52))}"></label></div>
    ${p.club >= 0 && (!CL(p.club).gone || CL(p.club).abroad) ? `<div class="row" style="margin-top:6px"><label class="small">Ask ${esc(CL(p.club).name)} to pay <select id="b-sub">${[0, 10, 20, 30, 40, 50].map(v => `<option value="${v}">${v}% of his wages</option>`).join("")}</select></label></div><p class="small muted">Until his contract with you ends, that share of the wage you agree with him, though never more than they pay him now (${pw(p.wage)}). They'll cover more if they want him off their books: listed, out of their side, or paid more than they'd like.</p>` : ""}
    <p class="small muted">The figures filled in are ${s ? `${esc(s.name)}'s read of their price and his wage: ${negWord()}` : "a guess (you have no head of recruitment to read the other side)"}.</p>
    ${factorBars(playerAppeal(p, wage), P_FACTORS)}
    <p class="small muted">Paid from club cash (${money(my().cash)}), outside the budgets you've set. ${s ? `${esc(s.name)} won't like being bypassed.` : ""}</p>
    ${p.club >= 0 && partTimeClub(CL(p.club)) ? `<p class="small">${proSigning(p) ? `He's part-time at ${esc(CL(p.club).name)}: you're offering him a professional contract, so he can join now, window or not, and they get compensation (part of the fee).` : `He's under contract at ${esc(CL(p.club).name)}: a part-time club has to pay a fee for him.`}</p>` : ""}
    ${!windowOpen() && p.club >= 0 && !proSigning(p) ? `<p class="small">The window is closed: if they accept, the deal is agreed now and he joins when it next opens (the fee is paid then).</p>` : ""}
    <div class="row" style="gap:8px"><button class="btn primary" data-act="buygo" data-id="${p.id}">${!windowOpen() && p.club >= 0 && !proSigning(p) ? "Agree the deal" : "Make the offer"}</button><button class="btn" data-act="buygo" data-final="1" data-id="${p.id}">Take it or leave it</button></div>
    <p class="small muted" style="margin-top:6px">Take it or leave it: a final offer they must answer now, with no rival bids. They're a little more likely to say yes${p.club >= 0 ? ` (right now his club takes about ${Math.round((.95 - tiolFee()) * 100)}% less than usual and pays ${Math.round(tiolSub() * 100)}% more of his wages, up to 50%)` : ""}, more so the nearer the deadline${windowOpen() ? "" : " once the window opens"}, but if it's turned down, talks are over until the next window.</p></div>`);
}

/* ---------- History ---------- */
function pgHist() {
  const c = my(), tab0 = SUB.hist || "seasons";
  const TABS = [["seasons", "Seasons"], ["honours", "Honours"], ["stories", "Storylines"], ["clubhof", "Club hall of fame"], ["hof", "Hall of fame"], ["records", "All-time records"], ["grads", "Our graduates"], ["save", "Save"]].filter(([k]) => c || !["honours", "clubhof", "grads"].includes(k));  // (1.2.632) between clubs: no club of your own
  const tab = TABS.some(([k]) => k === tab0) ? tab0 : "seasons";
  const panes = {
    seasons: () => `<section class="card"><div class="card-h"><h2>Seasons</h2></div>${G.history.length ? `<div class="tbl-wrap"><table class="histtbl"><thead><tr><th>Season</th><th style="text-align:left">Division</th><th>Pos</th><th>Pts</th><th>Crowd</th><th>Season tickets</th><th>Income</th><th>Costs</th><th style="text-align:left">Manager</th></tr></thead><tbody>
    ${G.history.map(h => `<tr><td>${seasonLabel(h.y)}</td><td style="text-align:left">${G.career && G.career.length ? `<b>${esc(h.club || "")}</b> · ` : ""}${LEAGUES[h.lg].name}</td><td class="num">${ord(h.pos)}${h.up ? ' <span class="good">▲</span>' : h.down ? ' <span class="bad">▼</span>' : ""}</td><td class="num">${h.pts}</td><td class="num">${h.att.toLocaleString("en-GB")}</td><td class="num">${h.st != null ? `${h.st.toLocaleString("en-GB")}${h.stp ? `<br><span class="small muted">at ${money(h.stp)}</span>` : ""}` : "—"}</td><td class="num">${money(h.inc)}</td><td class="num">${money(h.cost)}</td><td style="text-align:left" class="small">${esc(h.mgr)}</td></tr>${(h.cups || []).length || (h.obj || []).length ? `<tr class="hist-sub"><td colspan="9"><div class="small">${(h.cups || []).length ? `<span class="muted">Cups:</span> ${h.cups.map(esc).join(" · ")}` : ""}${(h.cups || []).length && (h.obj || []).length ? "<br>" : ""}${(h.obj || []).length ? `<span class="muted">Targets:</span> ${h.obj.map(esc).join(" · ")}` : ""}</div></td></tr>` : ""}`).join("")}</tbody></table></div>` : "<p class='muted'>Your first season is under way.</p>"}</section>`,
    honours: () => `${tradCard()}<section class="card"><div class="card-h"><h3>Honours</h3></div>${c.trophies.length ? c.trophies.map(t => `<p>🏆 ${t[0]} ${esc(t[1])}</p>`).join("") : "<p class='muted'>None yet.</p>"}${(G.ycupW || []).filter(x => x[1] === c.id).map(x => `<p>🏅 ${x[0]} Youth Cup</p>`).join("")}</section>`,
    stories: () => storylinesHTML(),
    clubhof: () => clubRecordsHTML(c) + clubHofCard(c) + staffHofCard(c) + villainsCard(c),
    records: () => worldRecordsHTML(),
    grads: () => gradsHTML(c),
    hof: () => hofCard(),
    save: () => `<section class="card"><div class="card-h"><h3>Save</h3></div><div class="row"><button class="btn sm" data-act="export">Export save file</button><label class="btn sm">Import<input type="file" id="imp" accept=".json" hidden></label><button class="btn sm" data-act="quit">Back to start</button></div></section>`,
  };
  return `<div class="chips" style="margin-bottom:14px">${TABS.map(([k, l]) => `<button data-act="sub" data-k="hist" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join("")}</div>${(panes[tab] || panes.seasons)()}`;
}

/* The club hall of fame: your legends, those still playing first (with their affection), then those gone, with what
   they did for you, their peak, when and how they went, and whether they made the hall of fame proper too. */
/* The club's records: everyone who has played for the club (today's players, those who've moved on, and those who've
   retired, from the club's own record book, the hall of fame and the legends list), ranked by what they did HERE. */
function clubRecords(c) {
  const byName = new Map(), add = o => { const k = o.name; const was = byName.get(k); if (!was || o.apps > was.apps) byName.set(k, { ...was, ...o }); };
  for (const p of Object.values(G.players)) { const v = p.cs && p.cs[c.id]; if (!v || !v[0]) continue; add({ name: p.name, pos: p.pos, apps: v[0], g: v[1], a: v[2] || 0, peak: p.peak, now: p.club === c.id, id: p.id }); }
  for (const r of (G.alum || {})[c.id] || []) add({ name: r.name, pos: r.pos, apps: r.apps, g: r.g, a: r.a, peak: r.peak, gone: true });
  for (const l of c.legends || []) if (l.here) add({ name: l.name, pos: l.pos, apps: l.here[0], g: l.here[1], a: l.here[2] || 0, peak: l.peak, gone: true });
  for (const h of G.hof || []) for (const [, a, g, id] of h.cs || []) if (id === c.id && a) add({ name: h.name, pos: h.pos, apps: a, g, a: byName.get(h.name)?.a ?? null, peak: h.peak, gone: true });
  return [...byName.values()];
}
// (1.2.159) All-time records across the whole game: careers (the retired and everyone still playing) and single seasons.
// (1.2.160) A retired record-holder's slim card.
function retiredModal(id) {
  const r = G.arch && G.arch[id]; if (!r) return;
  const tbl = (head, rows) => rows.length ? `<div class="tbl-wrap" style="margin-top:6px"><table class="sq"><thead><tr>${head.map((h, i) => `<th${i ? "" : ' style="text-align:left"'}>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(row => `<tr>${row.map((v, i) => `<td${i ? ' class="num"' : ' style="text-align:left"'}>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : "";
  modal(`<div class="modal-h"><div><p class="small muted">${esc(POS_NAME[r.pos] || r.pos)} · ${esc(NAT_NAME[r.nat] || r.nat)} · retired ${seasonLabel(r.y)} at ${r.age}${r.hof ? ' · <span class="good">Hall of Fame</span>' : ""}</p><h2>${esc(r.n)}</h2></div><button class="btn sm" data-act="close" aria-label="Close">✕</button></div>
    <div class="modal-b"><dl class="facts"><div><dt>Peak rating</dt><dd>${r.peak != null ? rating(r.peak) : "—"}</dd></div><div><dt>Career</dt><dd>${r.app.toLocaleString("en-GB")} games, ${r.g.toLocaleString("en-GB")} goals, ${r.a.toLocaleString("en-GB")} assists${r.cs ? `, ${r.cs} clean sheets` : ""}</dd></div></dl>
      <h4 style="margin-top:10px">Clubs</h4>${tbl(["Club", "Games", "Goals", "Assists"], r.clubs.map(c => [esc(c[0]), c[1], c[2], c[3]]))}
      ${r.tx.length ? `<h4 style="margin-top:10px">Transfers</h4>${tbl(["Season", "From", "To", "Fee"], r.tx.map(t => [`${seasonLabel(t[0])}${t[1] ? " (Jan)" : ""}`, esc(t[2]), esc(t[3]), t[4] ? money(t[4]) : "free"]))}` : ""}
      ${r.prog.length ? `<h4 style="margin-top:10px">Season by season</h4>${tbl(["Season", "Club", "Games", "Goals", "Assists"], r.prog.map(s => [seasonLabel(s[0]), esc(s[1] || ""), s[2] || 0, s[3] || 0, s[4] || 0]))}` : ""}
      ${r.acc.length ? `<div style="margin-top:10px">${honoursHTML({ acc: r.acc.map(a => [a[0], a[2] || accKindOf(a[1]), a[1]]) })}</div>` : ""}</div>`);
}
function worldRecordsHTML() {
  const W = wrec(), flag = e => e.nat && e.nat !== "ENG" ? ` <span class="small muted">${esc(e.nat)}</span>` : "";
  const who = e => `${e.id != null && G.players[e.id] ? `<button class="lnk" data-act="player" data-id="${e.id}">${esc(e.n)}</button>` : e.id != null && G.arch && G.arch[e.id] ? `<button class="lnk" data-act="retired" data-id="${e.id}">${esc(e.n)}</button>` : esc(e.n)} <span class="pos">${e.pos}</span>${flag(e)}${e.now ? ' <span class="small good">active</span>' : ""}`;
  // (1.2.267) Your club's players stand out in yellow: still with you, or (for a retired player or a past season) played for you.
  // (1.2.595) a player still going who was at one of your clubs while you owned it (his club history: when he joined each one)
  const playedUnderYou = (p, sp) => { const h = p.hist || []; return h.some((x, i) => { const end = i + 1 < h.length ? h[i + 1][0] : G.year; return sp.some(([sh, f, t]) => x[1] === sh && x[0] < t && end > f); }); };
  // (1.2.594) highlighted: playing for you now, or a record set at one of your clubs (this one or one you owned before) while you owned it
  const spans = [...(my() ? [[my().short, ownFrom(my()), 1e4, my().name]] : []), ...(G.career || []).map(x => { const c = x.id != null ? CL(x.id) : G.clubs.find(k => k && k.name === x.club); return c ? [c.short, x.from, x.to, c.name] : null; }).filter(Boolean)];
  // (1.2.595) a retired player with a kept card: his time at each club from his transfers (joined, left), against when you owned it
  const archUnderYou = (A, sp) => { const tx = A.tx || [], end = A.y || G.year;
    return sp.some(([, f, t, nm]) => { const ins = tx.filter(x => x[3] === nm).map(x => x[0]), outs = tx.filter(x => x[2] === nm).map(x => x[0]);
      if (!ins.length && !outs.length) { if (!(A.clubs || []).some(c => c[0] === nm)) return false; const first = tx.length ? tx[0][0] : end; return first > f; }  // there before his recorded moves
      const stints = ins.map(y => [y, Math.min(...outs.filter(o => o >= y).concat(end))]); if (outs.length && (!ins.length || Math.min(...outs) < Math.min(...ins))) stints.push([-1e4, Math.min(...outs)]);
      return stints.some(([a, b]) => a < t && b > f); }); };
  const ours = (e, season) => { const p = e.now && e.id != null && G.players[e.id]; if (p) return p.club === G.club || playedUnderYou(p, spans); if (!season && e.id != null && G.arch && G.arch[e.id]) return archUnderYou(G.arch[e.id], spans); if (!e.club || !e.y) return false; const cs = String(e.club).split(", "); return spans.some(([sh, f, t]) => cs.includes(sh) && e.y >= f && (!season || e.y < t)); };
  const board = (title, list, k, sub) => `<div><p class="small" style="margin:0 0 4px"><b>${title}</b></p>${list.length ? list.slice(0, 10).map((e, i) => `<div class="row between small${ours(e, sub === sea) ? " rec-me" : ""}" style="gap:8px;padding:2px 0"><span>${i + 1}. ${who(e)}<br><span class="muted">${sub(e)}</span></span><span class="num"><b>${e[k].toLocaleString("en-GB")}</b></span></div>`).join("") : `<p class="small muted">None yet.</p>`}</div>`;
  const car = e => `${e.club ? esc(e.club) : ""}${e.now ? "" : e.y ? ` · retired ${seasonLabel(e.y)}` : ""}`, sea = e => `${seasonLabel(e.y)}${e.club ? ` · ${esc(e.club)}` : ""}`;
  return `<section class="card"><div class="card-h"><h3>All-time records</h3><span class="small muted">every player in the game</span></div>
    <p class="small muted" style="margin-bottom:8px">All competitions. Careers count the players still playing (this season included) and every retirement recorded; seasons are finished seasons. Players who retired before these records began are only here if they're in the Hall of Fame.</p>
    <h4 style="margin:6px 0">Career</h4><div class="grid2" style="gap:12px">${board("Most goals", wrecCareer("g"), "g", car)}${board("Most appearances", wrecCareer("app"), "app", car)}${board("Most assists", wrecCareer("a"), "a", car)}${board("Best goals per game <span class=\"muted\">(100+ games)</span>", wrecCareer("gpg"), "gpg", car)}${board("Most clean sheets <span class=\"muted\">(league, counted from this update)</span>", wrecCareer("cs"), "cs", car)}</div>
    <h4 style="margin:12px 0 6px">Best seasons</h4><div class="grid2" style="gap:12px">${board("Most goals", W.sea.g, "g", sea)}${board("Most assists", W.sea.a, "a", sea)}${board("Most appearances", W.sea.app || [], "app", sea)}${board("Most clean sheets <span class=\"muted\">(league)</span>", W.sea.cs || [], "cs", sea)}</div></section>`;
}
// (1.2.438) Every player who came through your academy: those in your squad, those out in the game, and the retired.
function gradsHTML(c0) {
  // (1.2.601) a tab for each academy you've run
  const SP = myAcadSpans(), sel = SP.find(sp => String(sp.id) === String(SUB.grads)) || SP[0], c = CL(sel.id), cur = isMine(c);
  const tabs = SP.length > 1 ? `<div class="chips" style="margin-bottom:12px">${SP.map(sp => `<button data-act="sub" data-k="grads" data-v="${sp.id}" aria-pressed="${sp === sel}">${esc(CL(sp.id).name)}</button>`).join("")}</div>` : "";
  const all = Object.values(G.players).filter(p => p && !p.acad && gradOfSpan(p, sel)), here = all.filter(p => p.club === c.id);
  const out = all.filter(p => p.club !== c.id).sort((a, b) => b.ovr - a.ovr || b.pot - a.pot), gone = (G.oldBoys || []).filter(o => o.ac === c.id).sort((a, b) => b.apps - a.apps);
  const clubOf = p => p.club >= 0 ? CL(p.club) : null, abroad = out.filter(p => clubOf(p) && clubOf(p).abroad).length, higher = out.filter(p => clubOf(p) && !clubOf(p).abroad && clubOf(p).tier < c.tier).length;
  const hon = sum(out, obHon) + sum(gone.filter(o => !o.here), o => o.hon || 0);
  const where = p => { const k = clubOf(p); return !k ? (p.club === -1 ? "Free agent" : "Without a club") : `${esc(k.name)}, ${esc(k.abroad ? COUNTRY[k.country].name : lgName(k.lg))}`; };
  const line = (name, sub, badge) => `<div class="row between" style="gap:10px;padding:7px 0;border-bottom:1px solid var(--line,rgba(127,127,127,.2));align-items:center"><div style="min-width:0">${name}<div class="small muted">${sub}</div></div><div style="flex:0 0 auto">${badge}</div></div>`;
  const gg = (a, g, h) => `${a} game${a === 1 ? "" : "s"}, ${g} goal${g === 1 ? "" : "s"}${h ? ` · 🏆 ${h}` : ""}`;
  const N = 60, rows = out.slice(0, N).map(p => line(`<button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button> <span class="pos">${p.pos}</span> <span class="small muted">${p.age}</span>`,
    `${where(p)}<br>${gg((p.tot || [0])[0], (p.tot || [0, 0])[1], obHon(p))}`, rb(r20(p.ovr)))).join("");
  const grows = gone.slice(0, N).map(o => line(`<b>${esc(o.name)}</b> <span class="pos">${o.pos}</span>`,
    `Retired ${o.y} at ${o.age}${o.last ? `, last at ${esc(o.last)}` : ""}<br>${gg(o.apps, o.g, o.hon)}${o.here ? ` · ${o.here} for us` : ""}`, `<span class="small muted">peak</span> ${rb(r20(o.peak))}`)).join("");
  return `${tabs}<section class="card"><div class="card-h"><h3>${cur ? "Our graduates" : `${esc(c.name)} graduates`}</h3><span class="small muted">${all.length + gone.length} in all${cur ? "" : `, ${sel.from}–${sel.to}`}</span></div>
    <p class="small">${here.length} ${cur ? "in your squad" : `at ${esc(c.name)}`} · ${out.length} playing elsewhere${out.length ? ` (${abroad} abroad, ${higher} in a higher division than ${cur ? "yours" : esc(c.short) + "'s"})` : ""} · ${gone.length} retired${hon ? ` · <b>${hon}</b> big honours won away from us` : ""}.</p>
    <p class="small muted" style="margin-top:4px">The big moments of the ones who've left (titles, major cups, top awards, moves up and retirements) come up in your news with 🎓. Games and goals are for the whole career.</p></section>
    ${out.length ? `<section class="card"><div class="card-h"><h3>Out in the game</h3><span class="small muted">best first${out.length > N ? `, top ${N}` : ""}</span></div>${rows}</section>` : ""}
    <section class="card"><div class="card-h"><h3>Retired</h3></div>${gone.length ? grows : `<p class="small muted">None yet. Graduates who retire from now on are kept here.</p>`}</section>`;
}
function clubRecordsHTML(c) {
  const R = clubRecords(c); if (!R.length) return "";
  const top = (f, n = 5, ok = () => true) => R.filter(ok).slice().sort((a, b) => f(b) - f(a)).slice(0, n);
  const who = o => `${o.id != null ? `<button class="lnk" data-act="player" data-id="${o.id}">${esc(o.name)}</button>` : esc(o.name)} <span class="pos">${o.pos}</span>${o.now ? ' <span class="small good">now</span>' : ""}`;
  const board = (title, list, val) => list.length ? `<div><p class="small" style="margin:0 0 4px"><b>${title}</b></p>${list.map((o, i) => `<div class="row between small" style="gap:8px;padding:1px 0"><span>${i + 1}. ${who(o)}</span><span class="num">${val(o)}</span></div>`).join("")}</div>` : "";
  const gpg = o => o.g / Math.max(1, o.apps);
  return `<section class="card"><div class="card-h"><h3>Club records</h3><span class="small muted">${R.length} players for ${esc(c.short)}</span></div>
    <p class="small muted" style="margin-bottom:8px">What players did for ${esc(c.name)} (all competitions), the top five in each. "now" means he's still in the squad.</p>
    <div class="grid2" style="gap:12px">
      ${board("Most games", top(o => o.apps), o => o.apps.toLocaleString("en-GB"))}
      ${board("Most goals", top(o => o.g), o => o.g.toLocaleString("en-GB"))}
      ${board("Most assists", top(o => o.a || 0, 5, o => o.a != null), o => (o.a || 0).toLocaleString("en-GB"))}
      ${board("Goals per game <span class=\"muted\">(50+ games)</span>", top(gpg, 5, o => o.apps >= 50), o => gpg(o).toFixed(2))}
      ${board("Highest peak <span class=\"muted\">(20+ games)</span>", top(o => (o.peak || 0) * 1000 + o.apps, 5, o => o.apps >= 20 && o.peak != null), o => r20(o.peak))}
    </div></section>`;
}
// (1.2.618) The ones the fans never forgave: managers who walked out mid-season or for a rival, players who left for a
// rival or forced a move mid-season. Games against their clubs give the team an edge.
function villainsCard(c) {
  const S = (G.grudges || []).filter(g => g.from === c.id), P0 = (G.villains || []).filter(v => v.from === c.id); if (!S.length && !P0.length) return "";
  const now = n => { const x = G.clubs.find(k => k && !k.gone && k.coach && k.coach.name === n); return x ? `now manages <button class="lnk" data-act="club" data-id="${x.id}">${esc(x.name)}</button>` : "out of the game"; };
  const pNow = v => { const p = G.players[v.id]; return !p || p.retired ? "retired" : p.club >= 0 && CL(p.club) ? `now at <button class="lnk" data-act="club" data-id="${p.club}">${esc(CL(p.club).name)}</button>` : "without a club"; };
  return `<section class="card"><div class="card-h"><h3>Villains</h3><span class="small muted">never forgiven</span></div>
    ${S.map(g => `<div class="hof"><b>${esc(g.n)}</b> <span class="small muted">${g.role && ROLES_STAFF[g.role] ? ROLES_STAFF[g.role].l : "Manager"}, ${g.y}</span><div class="small muted">${g.why || (g.rival ? "Left for a rival" : "Walked out mid-season")} · ${now(g.n)}</div></div>`).join("")}
    ${P0.map(v => `<div class="hof"><button class="lnk" data-act="${G.players[v.id] && !G.players[v.id].retired ? "player" : "retired"}" data-id="${v.id}"><b>${esc(v.n)}</b></button> <span class="small muted">Player, ${v.y}</span><div class="small muted">${esc(v.why[0].toUpperCase() + v.why.slice(1))} · ${pNow(v)}</div></div>`).join("")}
    <p class="small muted" style="margin-top:6px">Playing a club with one of them makes the team hungrier: a bigger edge the more of them there are.</p></section>`;
}
function staffHofCard(c) {
  const cur = Object.values(c.staff).filter(Boolean).map(s => ({ ...staffRec(s, "current"), cur: true })).filter(staffHofOK), L = [...cur, ...(c.staffHof || []).map(e => ({ cid: c.id, ...e })).filter(staffHofOK).slice().reverse()];
  if (!L.length) return "";
  return `<section class="card"><div class="card-h"><h3>Staff hall of fame</h3><span class="small muted">a long, successful spell</span></div>${L.map(e => { const T = {}; for (const t of e.tr) T[t[1]] = (T[t[1]] || 0) + 1;
    return `<div class="hof ours"><b>${esc(e.name)}</b> <span class="small muted">${ROLES_STAFF[e.role] ? ROLES_STAFF[e.role].l : ""}, ${e.from}–${e.cur ? "now" : e.y}</span>${e.cur ? ' <span class="chip acad">HERE</span>' : ""}
      <div class="small muted">${e.seasons} season${e.seasons === 1 ? "" : "s"}${e.role === "youth" ? (() => { const Y = youthHofInfo(e); return ` · brought through ${Y.n} real prospect${Y.n === 1 ? "" : "s"}${Y.yc ? ` · 🏅 Youth Cup${Y.yc > 1 ? ` ×${Y.yc}` : ""}` : ""}`; })() : ""}${e.role !== "youth" && e.ups ? ` · ${e.ups} promotion${e.ups > 1 ? "s" : ""}` : ""}${e.role !== "youth" && e.tr.length ? ` · ${Object.entries(T).map(([n, k]) => `🏆 ${esc(n)}${k > 1 ? ` ×${k}` : ""}`).join(", ")}` : ""}${e.cur ? "" : ` · ${STAFF_MOVE[e.how] ? STAFF_MOVE[e.how][0].toLowerCase() : "left"}${e.to ? ` (${esc(e.to)})` : ""}`}</div></div>`; }).join("")}</section>`;
}
function clubHofCard(c) {
  // (1.2.631) one who left and has since retired says so, as the club card's Legends tab does
  const LIVE = new Set(Object.values(G.players).filter(p => p && !p.retired && (p.hist || []).some(h => h[1] === c.short)).map(p => p.name)), liveAt = n => LIVE.has(n);
  const listed = new Set((c.legends || []).map(l => l.name));
  // (1.2.130) Every legend you've had: those in the squad, out on loan, or who moved on (any that left without being written down too).
  const now = [...c.squad.map(P), ...Object.values(G.players).filter(p => p && p.club !== c.id && !listed.has(p.name) && (p.love || {})[c.id] >= LEG_BAR)].filter(p => p && favLevel(p, c.id) === 2), past = (c.legends || []).slice().reverse(), inHof = n => (G.hof || []).some(h => h.name === n);
  const card = (o) => `<div class="hof ours"><div class="row between" style="gap:10px;align-items:flex-start">
      <div style="min-width:0"><b>${o.name}</b> <span class="pos">${o.pos}</span>${o.chip}<div class="small muted">${o.sub}</div></div>
      ${o.peak != null ? `<div style="text-align:right;flex:none">${rating(o.peak)}<div class="small muted">${o.peakL}</div></div>` : ""}</div>
    <div class="hof-stats small">${o.stats}</div></div>`;
  const live = now.map(p => { const h = (p.cs || {})[c.id] || [0, 0, 0];
    return card({ name: `<button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>`, pos: p.pos, chip: p.club === c.id ? ' <span class="chip acad">STILL PLAYING</span>' : p.loan && p.loan.from === c.id ? ' <span class="chip acad">ON LOAN</span>' : ` <span class="chip">${p.club >= 0 ? `NOW AT ${esc(CL(p.club).short)}` : "FREE AGENT"}</span>`, sub: `${esc(NAT_NAME[p.nat] || p.nat)} · ${Math.round(loveOf(p, c.id))} affection`, peak: p.peak, peakL: "peak", stats: `<span><b>${h[0] + p.s.app}</b> games</span><span><b>${h[1] + p.s.g}</b> goals</span><span><b>${(h[2] || 0) + p.s.a}</b> assists</span>` }); });
  const gone = past.map(l => card({ name: esc(l.name), pos: l.pos, chip: inHof(l.name) ? ' <span class="chip rival r3">HALL OF FAME</span>' : "", sub: `${l.nat ? esc(NAT_NAME[l.nat] || l.nat) + " · " : ""}${l.from}–${l.to}${l.how ? ` · ${l.how === "left" && !liveAt(l.name) ? "left, since retired" : l.how}` : ""}`, peak: l.peak, peakL: "peak",
    stats: l.here ? `<span><b>${l.here[0]}</b> games</span><span><b>${l.here[1]}</b> goals</span><span><b>${l.here[2]}</b> assists</span>` : `<span><b>${l.apps}</b> games</span><span><b>${l.goals}</b> goals</span><span class="muted">(whole career)</span>` }));
  return `<section class="card"><div class="card-h"><h3>Club hall of fame</h3><span class="small muted">${now.length + past.length} legend${now.length + past.length === 1 ? "" : "s"}</span></div>
    ${now.length || past.length ? live.join("") + gone.join("") : "<p class='small muted'>Players become fan favourites, then legends, through games, goals and loyalty. Your legends are remembered here.</p>"}</section>`;
}
/* The hall of fame: great players who've retired (see hofWorthy), with every club they played
   for and what they did there. Yours (and your legends) stand out; sort by most recent, the best, or just your own. */
// The hall's records: the top five in each, with your players marked.
function hofRecords(H, mineOf) {
  const top = (f, n = 5, ok = () => true) => H.filter(ok).slice().sort((a, b) => f(b) - f(a)).slice(0, n);
  const who = h => `<span class="${mineOf(h) ? "good" : ""}">${esc(h.name)}</span> <span class="pos">${h.pos}</span>`;
  const board = (title, list, val) => `<div><p class="small" style="margin:0 0 4px"><b>${title}</b></p>${list.map((h, i) => `<div class="row between small" style="gap:8px;padding:1px 0"><span>${i + 1}. ${who(h)}</span><span class="num">${val(h)}</span></div>`).join("")}</div>`;
  const gpg = h => h.goals / Math.max(1, h.apps);
  return `<details open style="margin-bottom:12px"><summary class="small"><b>Records</b> <span class="muted">(the top five in the hall${H.some(mineOf) ? "; yours in green" : ""})</span></summary>
    <div class="grid2" style="gap:12px;margin-top:8px">
      ${board("Most goals", top(h => h.goals), h => h.goals.toLocaleString("en-GB"))}
      ${board("Most games", top(h => h.apps), h => h.apps.toLocaleString("en-GB"))}
      ${board("Most assists", top(h => h.ast || 0, 5, h => h.ast != null), h => (h.ast || 0).toLocaleString("en-GB"))}
      ${board("Highest peak", top(h => h.peak * 1000 + h.apps), h => r20(h.peak))}
      ${board("Goals per game <span class=\"muted\">(100+ games)</span>", top(gpg, 5, h => h.apps >= 100), h => gpg(h).toFixed(2))}
      ${board("Most clubs", top(h => (h.cs || h.clubs || []).length), h => (h.cs || h.clubs || []).length)}
    </div></details>`;
}
let HOF_SORT = "recent";
function hofCard() {
  const H = G.hof || [], me = my() || {};
  const clubsOf = h => h.cs ? h.cs.map(([n, a, g, id]) => `<span class="${id === G.club ? "good" : ""}">${esc(n)}</span> <span class="muted">${a}${a ? ` · ${g} gl` : ""}</span>`)
    : (h.clubs || []).map(s => { const x = G.clubs.find(x => x.short === s && !x.abroad) || G.clubs.find(x => x.short === s); return `<span class="${x && x.id === G.club ? "good" : ""}">${esc(x ? x.name : s)}</span>`; });
  const mineOf = h => h.mine ?? (h.clubs || []).includes(me.short);
  /* (1.2.591) a button for each club you've owned, too */
  const olds = (G.career || []).map(e => G.clubs.find(x => x && !x.abroad && (e.id != null ? x.id === e.id : x.name === e.club))).filter((x, i, a) => x && x.id !== G.club && a.indexOf(x) === i);
  const playedFor = (h, x) => h.cs ? h.cs.some(r => r[3] === x.id) : (h.clubs || []).includes(x.short);
  const oldSel = HOF_SORT.startsWith("c:") ? olds.find(x => x.id === +HOF_SORT.slice(2)) : null;
  const L = H.map((h, i) => ({ h, i })).filter(({ h }) => (HOF_SORT !== "ours" || mineOf(h)) && (!HOF_SORT.startsWith("c:") || (oldSel && playedFor(h, oldSel)))).sort((a, b) => HOF_SORT === "best" ? b.h.peak - a.h.peak || b.h.apps - a.h.apps : HOF_SORT === "goals" ? b.h.goals - a.h.goals : HOF_SORT === "apps" ? b.h.apps - a.h.apps : HOF_SORT === "ast" ? (b.h.ast || 0) - (a.h.ast || 0) : b.i - a.i).map(x => x.h);
  const tabs = [["recent", "Most recent"], ["best", "Best"], ["goals", "Most goals"], ["apps", "Most games"], ["ast", "Most assists"], ...(me.short ? [["ours", `Played for ${esc(me.short)}`]] : []), ...olds.map(x => [`c:${x.id}`, `Played for ${esc(x.short)}`])].map(([k, l]) => `<button data-act="hofsort" data-v="${k}" aria-pressed="${HOF_SORT === k}">${l}</button>`).join("");
  const row = h => `<div class="hof${mineOf(h) ? " ours" : ""}"><div class="row between" style="gap:10px;align-items:flex-start">
      <div style="min-width:0"><b>${esc(h.name)}</b> <span class="pos">${h.pos}</span>${h.leg ? ' <span class="chip rival r3">LEGEND</span>' : mineOf(h) ? ' <span class="chip acad">ONE OF OURS</span>' : ""}
        <div class="small muted">${esc(NAT_NAME[h.nat] || h.nat || "")} · retired ${seasonLabel(h.y)}${h.age ? ` at ${h.age}` : ""}</div></div>
      <div style="text-align:right;flex:none">${rating(h.peak)}<div class="small muted">peak</div></div></div>
    <div class="hof-stats small"><span><b>${h.apps}</b> games</span><span><b>${h.goals}</b> goals</span>${h.ast != null ? `<span><b>${h.ast}</b> assists</span>` : ""}</div>
    <div class="small hof-clubs">${clubsOf(h).join('<span class="muted"> → </span>')}</div></div>`;
  return `<section class="card"><div class="card-h"><h3>Hall of fame</h3><span class="small muted">${H.length} player${H.length === 1 ? "" : "s"}</span></div>
    <p class="small muted" style="margin-bottom:8px">Retired greats, judged on the whole career: their peak (15 or more), games, individual awards, trophies and records. Talent alone isn't enough. Premier Division and Champions Cup honours count most. Your own legends are in the club hall of fame.</p>
    ${H.length ? hofRecords(H, mineOf) : ""}
    ${H.length ? `<div class="chips" style="margin-bottom:10px">${tabs}</div>${L.length ? L.slice(0, 25).map(row).join("") + (L.length > 25 ? `<details><summary class="small">${Math.min(75, L.length - 25)} more${L.length > 100 ? ` (of ${L.length - 25})` : ""}</summary>${L.slice(25, 100).map(row).join("")}</details>` : "") : `<p class="muted small">None of them played for you.</p>`}`
      : "<p class='muted small'>Great players who retire are remembered here.</p>"}</section>`;
}

/* ---------- modal ---------- */
const repaint = s => { const t = s.scrollTop; s.scrollTop = t + 1; s.scrollTop = t; s.style.transform = "translateZ(0) scale(1.0001)"; void s.offsetHeight; s.style.transform = ""; };
let MODAL_KEEP = false;  // (1.2.379) the next modal() redraws the same card: keep its scroll
function modal(html) { const m = $("#modal"), fresh = m.innerHTML === "", keep = MODAL_KEEP, top = keep && m.firstElementChild ? m.firstElementChild.scrollTop : 0; MODAL_KEEP = false; m.innerHTML = `<div class="scrim" data-act="closebg"><div class="modal" role="dialog">${html}</div></div>`;
  // (1.2.628) and each time you stop scrolling it: a long card scrolled on an iPhone could be left half drawn, the page
  // showing through below and taps going nowhere, until something moved
  { const s = m.firstElementChild; if (s && !s._rp) { s._rp = true; let tm = 0, busy = false;
    const go = () => { clearTimeout(tm); tm = setTimeout(() => { if (!s.isConnected) return; busy = true; repaint(s); requestAnimationFrame(() => { busy = false; }); }, 120); };
    s.addEventListener("scroll", () => { if (!busy) go(); }, { passive: true }); s.addEventListener("touchend", go, { passive: true }); } }
  document.documentElement.classList.add("modal-open"); try { autoLink(m); } catch (e) { console.error("autoLink", e); } autoSort(m);
  // (1.2.328) iPhone: a pop-up opened from far down a long page could be painted only in part, over the wrong spot,
  // until the page moved. Start it at its top and nudge the page so it's drawn where it should be.
  // (1.2.385) The page can't move while a pop-up is open, so the nudge alone didn't always take: the pop-up's own layer is
  // nudged too (scrolled a pixel and back, and its layer rebuilt) over the next two frames, which makes the iPhone repaint all of it.
  if (fresh) { const s = m.firstElementChild; if (s) s.scrollTop = 0; requestAnimationFrame(() => { const y = scrollY; scrollTo(0, y + 1); scrollTo(0, y); if (s) repaint(s); requestAnimationFrame(() => s && s.isConnected && repaint(s)); }); }
  // (1.2.379) Redrawn in place (a tab on a player's card, an action in it): it stays where you'd scrolled to, rather
  // than jumping back to its top, and is nudged so the iPhone paints all of it.
  else { const s = m.firstElementChild; if (s) { s.scrollTop = keep ? top : 0; requestAnimationFrame(() => { s.scrollTop = top; repaint(s); }); } } }
function closeModal() { const had = $("#modal").innerHTML !== ""; $("#modal").innerHTML = ""; document.documentElement.classList.remove("modal-open");
  if (had) requestAnimationFrame(() => { const y = scrollY; scrollTo(0, y + 1); scrollTo(0, y); });  // (1.2.113) taps line up again once the pop-up's gone (iPhone)
}

/* Per game: what a home game brings in and costs, what runs every week whatever happens, and the net of a home week
   and an away week. Forecast for a typical home game at today's prices, and this season's actual averages. */
function perGameHTML(c) {
  const f = matchdayForecast(c), vg = ventureGame(c, f.crowd) + (fzK(c) === .5 ? fzGame(c, f.crowd, .5) : 0), H = c.hgs || { n: 0 }, n = H.n, inSeason = G.phase !== "summer";
  const ventWeek = atHome(c) ? sum(Object.keys(c.fac.stadium.vent || {}), k => VENTURES[k].week ? VENTURES[k].week(c) : 0) : 0;
  const weekIn = [["Sponsors", (sponsorTotal(c) - prePaid(c, "sp")) / YEAR_TICKS()], ["Merchandise", merchFor(c)], ["Central (TV) money", TV[c.tier] * TV_EQUAL / 46], ["Executive suites", suitesLet(c) * c.prices.suite / 46], ["Stadium ventures", ventWeek]].filter(x => x[1] > 0);
  const weekOut = [["Player wages", wageBill(c) / YEAR_TICKS()], ["Staff wages", staffBill(c) / YEAR_TICKS()], ["Facility upkeep", (upkeep(c) - prePaid(c, "up")) / YEAR_TICKS()],
    ["Academy", c.budget.acad / YEAR_TICKS()], ["Scouting", c.budget.scout / YEAR_TICKS()], ["Utilities", utilities(c) / YEAR_TICKS()], ["Insurance", wageBill(c) * INSURE / YEAR_TICKS()], ["Community foundation", (c.budget.comm || 0) / YEAR_TICKS()], ["Feeder funding", feederFunding() / YEAR_TICKS()], ["Loan repayments", sum(G.loans || [], l => l.weekly)], ["Overdraft interest", c.cash < 0 ? -c.cash * .1 / YEAR_TICKS() : 0]].filter(x => x[1] > 0);
  const stPer = f.hold ? (stHolders(c) || stDemand(c)) * stPrice(c) / homeGames(c) : 0;
  const tin = sum(weekIn, x => x[1]), tout = sum(weekOut, x => x[1]), match = f.gate + stPer + f.conc + vg - f.rent - f.ops, eur0 = v => money(v).replace(/^£0$/, "—");
  const rows = (list, sign) => list.map(([l, v]) => `<tr><td style="text-align:left">${l}</td><td class="num">${sign}${money(v)}</td></tr>`).join("");
  const per = k => n ? (H[k] || 0) / n : 0;
  return `<div class="grid2"><div class="stack">
    <section class="card"><div class="card-h"><h2>A home game</h2><span class="small muted">forecast at today's prices</span></div><div class="tbl-wrap"><table class="proj"><tbody>
      <tr class="sec"><td colspan="2">Crowd ${f.crowd.toLocaleString("en-GB")} of ${capacity(c).toLocaleString("en-GB")}</td></tr>
      ${f.hold ? `<tr><td style="text-align:left">Season-ticket holders: ${f.hold.toLocaleString("en-GB")}<br><span class="small muted">expected at the game, of ${stHolders(c) ? `${stHolders(c).toLocaleString("en-GB")} sold at ${money(c.st.price)}` : `about ${stDemand(c).toLocaleString("en-GB")} forecast to sell at ${money(stPrice(c))}`}; paid up front, about ${money((stHolders(c) || stDemand(c)) * stPrice(c) / homeGames(c))} a league game</span></td><td class="num">+${money((stHolders(c) || stDemand(c)) * stPrice(c) / homeGames(c))}</td></tr>` : ""}
      <tr><td style="text-align:left">Tickets on the day${f.hold ? ` (${Math.max(0, f.crowd - f.hold).toLocaleString("en-GB")} paying)` : ""}</td><td class="num">+${money(f.gate)}</td></tr>
      <tr><td style="text-align:left">Food & drink${atHome(c) ? "" : " (after the landlord's half)"}</td><td class="num">+${money(f.conc)}</td></tr>
      ${vg ? `<tr><td style="text-align:left">Fan zone, car park and match-day ventures</td><td class="num">${vg < 0 ? "−" : "+"}${money(Math.abs(vg))}</td></tr>` : ""}
      ${f.rent ? `<tr><td style="text-align:left">Ground rent</td><td class="num">−${money(f.rent)}</td></tr>` : ""}
      <tr><td style="text-align:left">Stewards, policing and ground staff</td><td class="num">−${money(f.ops)}</td></tr>
      <tr class="tot"><td style="text-align:left">Match-day result</td><td class="num ${match < 0 ? "bad" : "good"}">${money(match)}</td></tr></tbody></table></div>
      <p class="small muted" style="margin-top:6px">A typical opponent in your division. Big clubs, local derbies and good weather bring more; cup ties away pay a share of the gate.</p></section>
    <section class="card"><div class="card-h"><h3>This season so far, per home game</h3><span class="small muted">${n} home game${n === 1 ? "" : "s"}</span></div>${n ? `<dl class="ledger">
      <dt>Average crowd</dt><dd>${Math.round(per("crowd")).toLocaleString("en-GB")}</dd>${per("hold") ? `<dt>Season-ticket holders</dt><dd>${Math.round(per("hold")).toLocaleString("en-GB")} a game</dd><dt>Season tickets (share)</dt><dd>+${money(per("stg"))}</dd>` : ""}<dt>Tickets on the day</dt><dd>+${money(per("gate"))}</dd><dt>Food & drink</dt><dd>+${money(per("conc"))}</dd>${per("vent") ? `<dt>Match-day ventures</dt><dd>+${money(per("vent"))}</dd>` : ""}<dt>Ground rent</dt><dd>−${money(per("rent"))}</dd>
      <dt><b>Match-day result</b></dt><dd class="${per("gate") + per("stg") + per("conc") + per("vent") - per("rent") - per("ops") < 0 ? "bad" : "good"}"><b>${money(per("gate") + per("stg") + per("conc") + per("vent") - per("rent") - per("ops"))}</b></dd></dl>
      <p class="small muted" style="margin-top:6px">League and cup games at home. European nights, friendlies and away cup shares aren't included.</p>` : `<p class="small muted">No home games played yet${inSeason ? "" : " this season"}.</p>`}</section>
  </div><div class="stack">
    <section class="card"><div class="card-h"><h2>Every week</h2><span class="small muted">home or away</span></div><div class="tbl-wrap"><table class="proj"><tbody>
      <tr class="sec"><td colspan="2">Coming in</td></tr>${rows(weekIn, "+")}
      <tr class="sec"><td colspan="2">Going out</td></tr>${rows(weekOut, "−")}
      <tr class="tot"><td style="text-align:left">Every week</td><td class="num ${tin - tout < 0 ? "bad" : "good"}">${money(tin - tout)}</td></tr></tbody></table></div>
      ${!inSeason ? `<p class="small muted" style="margin-top:6px">TV money and executive suites are paid during the season.</p>` : ""}</section>
    <section class="card summary"><div class="card-h"><h3>Net, week by week</h3></div><dl class="ledger">
      <dt>A home-game week</dt><dd class="${match + tin - tout < 0 ? "bad" : "good"}">${money(match + tin - tout)}</dd>
      <dt>An away-game week</dt><dd class="${tin - tout < 0 ? "bad" : "good"}">${money(tin - tout)}</dd>
      <dt>Over a season (about ${Math.round(homeGames0(c))} home games, ${SEASON_WEEKS} weeks)</dt><dd class="${match * homeGames0(c) + (tin - tout) * SEASON_WEEKS < 0 ? "bad" : "good"}">${money(match * homeGames0(c) + (tin - tout) * SEASON_WEEKS)}</dd></dl>
      <p class="small muted" style="margin-top:6px">Before transfer fees, building work, prize money and player sales.</p></section>
  </div></div>`;
}
const avg0 = a => a && a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const homeGames0 = c => (G.leagues[c.lg].clubs.length - 1);

/* The season forecast on the Budgets tab. Change a budget and it updates; the change shown is against where the forecast
   stood when you first looked this week. */
let FC_BASE = null;
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
function forecastCard(c) {
  const F = seasonForecast(c), key = `${G.year}.${G.phase}.${G.week}`;
  if (!FC_BASE || FC_BASE.key !== key) FC_BASE = { key, net: F.net };
  const d = F.net - FC_BASE.net, sign = v => (v < 0 ? "−" : "+") + money(Math.abs(v));
  const rows = (o, s) => Object.entries(o).filter(([, v]) => Math.round(v)).map(([l, v]) => `<tr><td style="text-align:left">${l}</td><td class="num">${s}${money(v)}</td></tr>`).join("");
  return `<section class="card"><div class="card-h"><h2>Season forecast</h2><span class="small muted">${F.W} week${F.W === 1 ? "" : "s"} to go · ${F.home} home game${F.home === 1 ? "" : "s"} left</span></div>
    <dl class="ledger"><dt><b>Projected result for the season</b></dt><dd class="${F.net < 0 ? "bad" : "good"}"><b>${sign(F.net)}</b></dd>
      ${Math.abs(d) >= 1000 ? `<dt>Change from your earlier budgets</dt><dd class="${d < 0 ? "bad" : "good"}">${sign(d)}</dd>` : ""}
      ${c.tier <= 4 ? `<dt>Spending rule (three seasons)</dt><dd class="${F.ratio > SPEND_LIMIT ? "bad" : F.ratio > SPEND_LIMIT - .1 ? "warn" : "good"}">${Math.round(F.ratio * 100)}% of income lost (limit 35%)${F.ratio > SPEND_LIMIT ? ": points deduction" : ""}</dd>` : ""}</dl>
    <div style="margin-top:8px">${G.phase === "summer" ? `<span class="small"><b>Budgeting for:</b></span><div class="chips" style="margin-top:6px">${BUDGET_AIMS.map(([k, l]) => `<button data-act="aim" data-v="${k}" aria-pressed="${budgetAim(c) === k}">${l}</button>`).join("")}</div><p class="small muted" style="margin-top:4px">Sets the league and TV merit money in the forecast until mid-season. From mid-season you can change it again.</p>`
      : secondHalf() ? `<span class="small"><b>Budgeting for (second half):</b></span><div class="chips" style="margin-top:6px">${[["now", `Where we are now (${ordinal(table(c.lg).findIndex(r => r.id === c.id) + 1)})`], ...BUDGET_AIMS].map(([k, l]) => `<button data-act="aim2" data-v="${k}" aria-pressed="${budgetAim2(c) === k}">${l}</button>`).join("")}</div>`
      : `<span class="small"><b>Budgeting for:</b> ${BUDGET_AIMS.find(a => a[0] === budgetAim(c))[1]} <span class="muted">(until mid-season, week ${Math.ceil(SEASON_WEEKS / 2) + 1})</span></span>`}</div>
    <details style="margin-top:8px"><summary class="small">How it adds up</summary><div class="tbl-wrap"><table class="proj"><tbody>
      <tr class="sec"><td colspan="2">So far this season</td></tr>
      ${c.fin.sales ? `<tr><td style="text-align:left">Player sales</td><td class="num">+${money(c.fin.sales)}</td></tr>` : ""}
      ${c.fin.amort || c.fin.writeoff ? `<tr><td style="text-align:left">Transfer fees (amortised and written off)</td><td class="num">−${money((c.fin.amort || 0) + (c.fin.writeoff || 0))}</td></tr>` : ""}
      <tr><td style="text-align:left">${c.fin.sales || c.fin.amort || c.fin.writeoff ? "Everything else" : "Result so far"}</td><td class="num">${sign(F.sofar - (c.fin.sales || 0) + (c.fin.amort || 0) + (c.fin.writeoff || 0))}</td></tr>
      <tr class="sec"><td colspan="2">Still to come in</td></tr>${rows(F.rest, "+")}
      <tr class="sec"><td colspan="2">Still to go out</td></tr>${rows(F.out, "−")}
      <tr class="tot"><td style="text-align:left">Projected result</td><td class="num ${F.net < 0 ? "bad" : "good"}">${sign(F.net)}</td></tr></tbody></table></div></details>
    ${(() => { const nx = incoming().filter(p => toMeWhen(p) === "summer"), jr = incoming().filter(p => toMeWhen(p) === "jan" && p.toMe.rec);
      return (jr.length ? `<p class="small" style="margin-top:6px">January deals agreed by your head of recruitment (${jr.map(p => esc(p.name)).join(", ")}) are inside the transfer and wage budgets above.</p>` : "") + (nx.length ? `<p class="small" style="margin-top:6px">Agreed for the summer, so in <b>next</b> season's accounts: ${nx.map(p => `${esc(p.name)} (${p.toMe.fee ? money(p.toMe.fee) : "free"}, ${pw(p.toMe.wage)})`).join(", ")}.</p>` : ""); })()}
    <p class="small muted" style="margin-top:6px">This season's books so far plus the rest at today's rates. ${F.windowAhead ? `Assumes ${G.acadOnly ? "the manager" : "your head of recruitment"} uses the wage and transfer budgets in the coming window. ` : ""}Transfer fees are spread over the length of each contract (the cash goes when you pay). Merit money (league and TV) is budgeted on the finish you plan for in pre-season, then from mid-season on your choice for the second half (where you are now, unless you change it). European group games are counted; knockout rounds count once you're through. Player sales count as they happen; future sales, cup runs, building work and one-off bills aren't forecast.</p></section>`;
}

/* The Stats tab: this season's numbers for everyone who's played (or could), with totals for the club and his career.
   Minutes are counted as 90 for a start and about 25 off the bench. */
function squadStats(c, ps, xi) {
  // (1.2.239) Players who've left this season stay in the table (marked), with what they did for you.
  ps = [...ps, ...goneFrom(c)]; const myS = p => clubS(p, c.id);
  // For your club only: a player who joined mid-season counts what he's done for you.
  const st = p => myS(p).app - myS(p).sub, mn = p => st(p) * 90 + myS(p).sub * 25, ga = p => myS(p).g + myS(p).a;
  const per90 = p => mn(p) >= 270 ? ga(p) / mn(p) * 90 : null, atClub = p => (p.cs || {})[c.id] || [0, 0, 0];
  const top = k => Math.max(0, ...ps.map(p => myS(p)[k] || 0));
  const tg = top("g"), ta = top("a"), tot = { app: sum(ps, p => myS(p).app), g: sum(ps, p => myS(p).g), a: sum(ps, p => myS(p).a) };
  return `<p class="small" style="margin-bottom:8px">This season: <b>${tot.g}</b> goals and <b>${tot.a}</b> assists from the squad${tg ? ` · top scorer ${esc(ps.find(p => myS(p).g === tg).name)} (${tg})` : ""}${ta ? ` · most assists ${esc(ps.find(p => myS(p).a === ta).name)} (${ta})` : ""}.</p>
  ${sortTable("squad-stats", [
    { k: "name", l: "Player", left: true, v: p => p.name, f: p => `<button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>${wkChip(p)} ${xi.has(p.id) ? '<span class="chip xi" title="First-choice XI">XI</span>' : ""}${p.acad ? '<span class="chip acad">ACAD</span>' : ""}${acaChip(p)}${p.club !== c.id ? ' <span class="small muted">(left)</span>' : ""}` },
    { k: "pos", l: "Pos", v: p => POS.indexOf(p.pos) * 1000 - p.ovr, f: p => `<span class="pos">${p.pos}</span>` },
    { k: "age", l: "Age", r: true, v: p => p.age, f: p => p.age },
    { k: "st", l: "Starts", r: true, v: st, f: st },
    { k: "sub", l: "Sub", r: true, v: p => myS(p).sub, f: p => myS(p).sub },
    { k: "min", l: "Mins", r: true, v: mn, f: p => mn(p).toLocaleString("en-GB") },
    { k: "g", l: "Gls", r: true, v: p => myS(p).g, f: p => myS(p).g ? `<b>${myS(p).g}</b>` : 0 },
    { k: "a", l: "Ast", r: true, v: p => myS(p).a, f: p => myS(p).a },
    { k: "ga", l: "G+A", r: true, v: ga, f: ga },
    { k: "avr", l: "Avg rtg", r: true, v: p => avgRt(p) ?? -1, f: p => rtCell(p) },
    { k: "p90", l: "G+A /90", r: true, v: p => per90(p) ?? -1, f: p => per90(p) == null ? `<span class="muted">—</span>` : per90(p).toFixed(2) },
    { k: "form", l: "Form", left: true, v: p => p.s.app >= 10 ? seasonForm(p) : -9, f: p => { if ((p.s.app || 0) < 10) return `<span class="small muted">too few games</span>`; const f = seasonForm(p), w = f >= 1.2 ? "exceptional" : f >= .5 ? "very good" : f >= .15 ? "good" : f <= -.5 ? "poor" : f <= -.15 ? "below par" : "steady"; return `<span class="small ${f >= .15 ? "good" : f <= -.15 ? "bad" : "muted"}">${w}</span>`; } },
    { k: "club", l: "For us", r: true, v: p => atClub(p)[0], f: p => `<span class="small">${atClub(p)[0]} · ${atClub(p)[1]}g · ${atClub(p)[2]}a</span>` },
    { k: "car", l: "Career", r: true, v: p => (p.tot || [0])[0] + (p.s.app || 0), f: p => `<span class="small">${(p.tot || [0, 0])[0] + (p.s.app || 0)} · ${(p.tot || [0, 0])[1] + (p.s.g || 0)}g</span>` },  // past seasons plus this one
  ], ps, { freeze: ["name", "pos"], sort: { k: "min", d: -1 } })}
  <p class="small muted" style="margin-top:8px">All competitions this season, games for your club only (a player who joined mid-season counts what he has done for you). Minutes: 90 a start, about 25 off the bench. G+A /90 needs three games' worth of minutes; form needs ten games (judged on goal threat for his position, and on playing every week for keepers and centre-backs). "For us": games, goals and assists for the club in all seasons; "Career": games and goals everywhere.</p>`;
}

// A report laid out as a table (targets): each row [what, level, result, met?], then a summary line.
// (1.2.301) The end-of-season development report: one line a player, tap the name for his card. (1.2.302) With his
// potential: an arrow if it moved, and your staff's estimate now.
/* (1.2.473) The season preview: each list the clubs (or players) most likely, with the chance in the 2,000 runs. */
function previewHTML(x) {
  const L = x.lg, pct = v => v >= .995 ? ">99%" : v < .005 ? (v > 0 ? "<1%" : "0%") : `${Math.round(v * 100)}%`;
  const nm = id => { const c = CL(id); return c ? `${id === G.club ? "<b>" : ""}<button class="lnk" data-act="club" data-id="${c.id}">${esc(c.name)}</button>${c.abroad ? ` <span class="muted">(${esc(countryOf(c))})</span>` : ""}${id === G.club ? "</b>" : ""}` : "?"; };
  const line = (l, r, me) => `<div class="row between small" style="padding:3px 0;border-top:1px solid var(--line, rgba(127,127,127,.2));gap:8px;flex-wrap:nowrap${me ? ";background:rgba(212,175,55,.12)" : ""}"><span style="flex:1;min-width:0">${l}</span><span class="num" style="white-space:nowrap">${r}</span></div>`;
  const sec = (h, rows) => rows.length ? `<div class="small" style="font-weight:600;margin-top:10px">${h}</div>${rows.join("")}` : "";
  const list = (k, n, extra) => { const S = L.clubs.filter(c => c[k] > 0).sort((a, b) => b[k] - a[k]), top = S.slice(0, n), me = L.clubs.find(c => c.id === G.club);
    return [...top.map(c => line(nm(c.id), pct(c[k]), c.id === G.club)), ...(extra && me && !top.includes(me) ? [line(`${nm(me.id)} <span class="muted">(expected ${ord(Math.max(1, Math.round(me.pos)))})</span>`, pct(me[k]), true)] : [])]; };
  const up = L.auto || L.po ? sec(`Promotion${L.po ? ` (top ${L.auto}${L.auto ? " automatically, " : ""}${ord(L.po[0])}–${ord(L.po[1])} in the play-offs)` : ` (top ${L.auto})`}`, list("up", 6, true)) : "";
  const dn = L.dn ? sec(`Relegation (bottom ${L.dn}${L.tier === 7 ? (G.noDrop ? "; this career has no relegation for you from here" : ", out of the pyramid") : ""})`, list("down", 5, true)) : "";
  const boot = sec("Golden boot", L.boot.map(b => { const p = G.players[b.pid]; return line(`${p ? `<button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>` : "?"} <span class="muted">${p ? p.pos : ""} · ${CL(b.club) ? `<button class="lnk" data-act="club" data-id="${b.club}">${esc(CL(b.club).short)}</button>` : ""} · about ${Math.round(b.g)} goals</span>`, pct(b.win), b.club === G.club); }));
  const eu = (x.eu || []).map(E => { const top = E.clubs.slice(0, 6), me = E.clubs.find(c => c.id === G.club);
    return sec(`${esc(E.name)}: favourites`, [...top.map(c => line(nm(c.id), pct(c.win), c.id === G.club)), ...(me && !top.includes(me) ? [line(`${nm(me.id)} <span class="muted">(${ord(E.clubs.indexOf(me) + 1)} favourites)</span>`, pct(me.win), true)] : [])]); }).join("");
  return `<div class="decision"><div><b>${escR(x.title)}</b></div><p class="small">${escR(x.body || "")}</p>
    ${sec(`${esc(L.name)}: title`, list("champ", 5, true))}${up}${dn}${boot}${eu}
    <p class="small muted" style="margin-top:8px">Each season played out 2,000 times on the clubs' current strength: chances, not certainties.</p>
    <div class="row" style="margin-top:6px"><button class="btn sm" data-act="msgseen" data-id="${x.id}">Dismiss</button></div></div>`;
}
function devReportHTML(x) {
  const chg = (a, b) => a === b ? `${b} <span class="muted">=</span>` : `${a} → <b>${b}</b> <span class="${b > a ? "good" : "bad"}">${b > a ? "+" : "−"}${Math.abs(b - a)}</span>`;
  const line = ([id, a, b, nm, pos, age, dp]) => { const p = G.players[id], gone = !p || p.retired;
    const tag = gone ? " · retired" : p.acad ? " · academy" : p.loan && p.loan.from === G.club ? ` · on loan at ${esc((CL(p.loan.to) || {}).short || "")}` : p.club !== G.club ? ` · now at ${esc((CL(p.club) || {}).short || "elsewhere")}` : "";
    const potL = dp || (!gone && p.age <= 23) ? `<div class="small muted" style="text-align:right">Potential${dp ? ` <span class="${dp > 0 ? "good" : "bad"}">${dp > 0 ? "▲" : "▼"}</span>` : ""}${gone ? "" : ` (${range(potEstimate(p))})`}</div>` : "";
    return `<div style="padding:3px 0;border-top:1px solid var(--line, rgba(127,127,127,.2))"><div class="row between small" style="gap:8px;flex-wrap:nowrap"><span style="flex:1;min-width:0">${gone ? esc(nm || "") : `<button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>`} <span class="muted">${gone ? pos || "" : p.pos}, ${gone ? age || "" : p.age}${tag}</span></span><span class="num" style="white-space:nowrap">${chg(a, b)}</span></div>${potL}</div>`; };
  const sec = (h, L) => L.length ? `<div class="small" style="font-weight:600;margin-top:8px">${h}</div>${L.map(line).join("")}` : "";
  return `<div class="decision"><div><b>${escR(x.title)}</b></div><p class="small">${escR(x.body || "")}</p>${sec("Improved", x.up || [])}${sec("Got worse", x.down || [])}${sec("Rating unchanged, potential moved", x.pot || [])}${x.same ? `<p class="small muted" style="margin-top:6px">${x.same} other${x.same > 1 ? "s" : ""} the same as ${x.mid ? "at the start of the season" : "a year ago"}.</p>` : ""}<div class="row" style="margin-top:6px"><button class="btn sm" data-act="page" data-p="squad">Squad</button><button class="btn sm" data-act="msgseen" data-id="${x.id}">Dismiss</button></div></div>`;
}
/* (1.2.519) The depth chart alert, a block for each position: who should move up (one a line), who they should go
   above, and a button to that position. Shown rating there, then your staff's potential estimate. */
function dmTitle(x) { const n = x.dm.reduce((t, g) => t + g.up.filter(id => !dSnoozed(g.r, id, g.over)).length, 0);
  return n === 0 ? "Depth chart suggestions hidden" : n === 1 ? "Someone should move up your depth chart" : `${n} players should move up your depth chart`; }
function dmHTML(x) {
  const see = (id, r) => { const p = G.players[id]; if (!p) return ""; const v = potEstimate(p); return `<button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button> <span class="muted">${r20(depthRating(p, r))} · pot ${r20(v[0])}–${r20(v[1])}</span>`; };
  const live = x.dm.map(g => ({ ...g, up: g.up.filter(id => !dSnoozed(g.r, id, g.over)) })).filter(g => g.up.length);
  if (!live.length) return `<p class="small muted">All hidden for now: each comes back when its time is up or a player changes, if it still applies.</p>`;
  const roles = [...new Set(live.map(g => g.r))], hide = (r, id, q) => `<div style="margin:2px 0 4px 18px"><button class="btn sm primary" style="padding:2px 8px" data-act="dmove" data-id="${x.id}" data-r="${r}" data-p="${id}" data-q="${q}">Make the change</button> <button class="btn sm" style="padding:2px 8px" data-act="dsnooze" data-r="${r}" data-p="${id}" data-q="${q}">Hide 4 wks</button> <button class="btn sm" style="padding:2px 8px" data-act="dsnooze" data-u="1" data-r="${r}" data-p="${id}" data-q="${q}">Hide until either changes</button></div>`;
  return roles.map(r => `<div style="border-top:1px solid var(--line, rgba(127,127,127,.25));padding-top:6px;margin-top:6px"><p class="small" style="margin:0 0 2px"><b>${esc(roleName(r))}</b></p>${live.filter(g => g.r === r).map(g =>
    `${g.up.map(id => `<div class="small" style="margin:2px 0">▲ ${see(id, r)}</div>${hide(r, id, g.over)}`).join("")}<div class="small" style="margin:0 0 4px 18px">above ${see(g.over, r)}</div>`).join("")}<button class="btn sm" data-act="depthgo" data-role="${r}">${esc(roleName(r))} depth chart</button></div>`).join("")
    + `<p class="small muted" style="margin-top:8px">${escR((x.body || "").replace("move them on the depth chart if you agree.", "tap Make the change, or move them yourself on the depth chart."))}</p><div class="row" style="gap:6px;flex-wrap:wrap">${live.reduce((n, g) => n + g.up.length, 0) > 1 ? `<button class="btn sm primary" data-act="dmove" data-id="${x.id}">Make all the changes</button>` : ""}<button class="btn sm" data-act="dsnoozeall" data-id="${x.id}">Hide all for 4 weeks</button><button class="btn sm" data-act="dsnoozeall" data-u="1" data-id="${x.id}">Hide all until they change</button></div><p class="small muted" style="margin-top:4px">"Until they change": back when either player's rating or potential changes.</p>`;
}
function msgRows(x) {
  // Stacked, one block a target: readable on a phone. Status on the first line, level and result underneath.
  return `<div class="stack" style="gap:6px;margin-top:6px">${x.rows.map(([what, lvl, res, ok, eff]) => `<div style="border-top:1px solid var(--line, rgba(127,127,127,.25));padding-top:6px">
    <div class="row between" style="gap:8px;align-items:flex-start;flex-wrap:nowrap"><span class="small" style="font-weight:600;flex:1;min-width:0">${esc(what)}</span><span class="small ${ok === "ok" ? "muted" : ok ? "good" : "bad"}" style="white-space:nowrap">${ok === "ok" ? "≈ fine" : ok ? "✓ met" : "✗ missed"}</span></div>
    <div class="small muted">${esc(lvl || "")}${res ? `${lvl ? " · " : ""}result: <b style="color:var(--ink, inherit)">${esc(res)}</b>` : ""}</div>${eff ? `<div class="small ${/^[−]|: −/.test(eff) || /^−/.test(eff) ? "bad" : /^\+/.test(eff) ? "good" : "muted"}">Effect: ${esc(eff)}</div>` : ""}</div>`).join("")}</div>${x.foot ? [].concat(x.foot).map(f => `<p class="small" style="margin-top:8px">${esc(f)}</p>`).join("") : ""}`;
}

/* Target reports saved before the new layout were plain sentences: split them back into rows. Staff lines read
   "Role: target value (level): result, met|missed[, beating the X level]"; club lines "target (level): met|missed[, reaching
   the X level]". Anything that doesn't match stays as text. */
function oldObjRows(x) {
  const parts = String(x.body || "").split(/\.\s+(?=[A-Z0-9£])/).map(t => t.replace(/\.$/, "").trim()).filter(Boolean), rows = [], rest = [];
  const cap = w => w ? w[0].toUpperCase() + w.slice(1) : "";
  for (const t of parts) {
    let m = t.match(/^(.*) \((modest|fair|ambitious|hardest)\): (.*?), (met|missed)(?:, (?:beating|reaching) the (\w+) level)?$/i);
    if (m) { rows.push([m[1], cap(m[2]) + (m[5] ? ` · reached ${m[5]}` : ""), m[3], m[4].toLowerCase() === "met"]); continue; }
    m = t.match(/^(.*) \((modest|fair|ambitious|hardest)\): (met|missed)(?:, (?:beating|reaching) the (\w+) level)?$/i);
    if (m) { rows.push([m[1], cap(m[2]) + (m[4] ? ` · reached ${m[4]}` : ""), "", m[3].toLowerCase() === "met"]); continue; }
    rest.push(t);
  }
  if (rows.length) { x.rows = rows; if (rest.length) x.foot = rest.join(". ") + "."; }
}

/* Suggested loans: players 23 or under with potential at least a typical starter's in your division (your manager's
   estimate) who neither start nor are first backup in their position. Games elsewhere will do them more good. */
function loanSuggestions(c) {
  const out = new Map(), form = FORMS[mgr().form || "4-4-2"] || [], xi = pickXI(c), inXI = new Set(xi.map(o => o.p.id));
  const bar = TIER_XI[c.tier] + ((G.lvlAdj || [])[c.tier] || 0) - 2;  // about a typical starter here
  for (const pos of POS) {
    const slots = form.filter(x => x === pos).length;
    const depth = c.squad.map(P).filter(p => p && p.pos === pos && !p.acad && !(p.loan && p.loan.to === c.id)).sort((a, b) => b.ovr - a.ovr);
    const bench = depth.filter(p => !inXI.has(p.id));  // the first of these is first backup (if the formation uses the position)
    bench.forEach((p, i) => {
      if (p.age > 23 || p.loan || p.agreed || p.list || (slots && i === 0)) return;  // transfer-listed: you're selling him, not lending him
      const [lo, hi] = potEstimate(p); if ((lo + hi) / 2 < bar) return;
      out.set(p.id, { order: slots ? i + slots + 1 : null, why: slots ? `${ORD(i + slots + 1)} choice ${POS_NAME[pos].toLowerCase()}` : `your ${mgr().form || "4-4-2"} has no ${POS_NAME[pos].toLowerCase()}` });
    });
  }
  return out;
}
/* The feeder that suits a young player best: one where he's tested (no slower growth) at the highest standard, so he
   plays and grows; failing that, the one that slows him least. */
function bestFeederFor(p) {
  const F = net().feeders.map(f => CL(f.id)).filter(Boolean); if (!F.length) return null;
  const ok = F.filter(x => challengeF(p, x) >= .99).sort((a, b) => (b.lvl || 0) - (a.lvl || 0));
  return ok[0] || F.sort((a, b) => challengeF(p, b) - challengeF(p, a))[0];
}
function loanSuggestTable(c, ps, LS) {
  return `<p class="small" style="margin-bottom:8px">Young players with the potential to start at this level who aren't starting or first backup: a season of games on loan will do them more good. Put them on the loan list and clubs at their level will make offers${c.tier >= 5 ? " (non-league loans run all season)" : " while a window is open"}.</p>
  ${sortTable("squad-sugloan", [
    { k: "ll", l: "List", v: p => p.loanList ? 1 : 0, f: p => `<input type="checkbox" data-act="sugll" data-id="${p.id}" ${p.loanList ? "checked" : ""} aria-label="Loan list: ${esc(p.name)}">` },
    { k: "fd", l: "Feeder", left: true, f: p => { const x = bestFeederFor(p); if (!x) return `<span class="small muted">no feeders</span>`; const g = challengeF(p, x);
      return `<label class="small" style="display:flex;gap:6px;align-items:center" title="${esc(x.name)}, ${esc(TIER_NAME[x.tier] || "")}"><input type="checkbox" data-act="sugfd" data-id="${p.id}" data-to="${x.id}" aria-label="Loan ${esc(p.name)} to ${esc(x.name)}"><span>${esc(x.short)} <span class="${g < 1 ? "warn" : "good"}">${g < 1 ? `−${Math.round((1 - g) * 100)}%` : "✓"}</span></span></label>`; } },
    { k: "name", l: "Player", left: true, v: p => p.name, f: p => `<button class="lnk" data-act="player" data-id="${p.id}">${esc(p.name)}</button>${wkChip(p)}${acaChip(p)}${p.loanList ? ' <span class="chip acad">LOAN LIST</span>' : ""}` },
    { k: "pos", l: "Pos", v: p => POS.indexOf(p.pos), f: p => `<span class="pos">${p.pos}</span>` },
    { k: "age", l: "Age", r: true, v: p => p.age, f: p => p.age },
    { k: "ovr", l: "Rating", v: p => p.ovr, f: p => rating(p.ovr) },
    { k: "pot", l: "Potential", v: p => potEstimate(p)[1], f: p => range(potEstimate(p)) },
    { k: "depth", l: "Place in the side", left: true, v: p => LS.get(p.id).order ?? 99, f: p => `<span class="small">${esc(LS.get(p.id).why)}</span>` },
    { k: "app", l: "Apps", r: true, v: p => p.s.app || 0, f: p => p.s.app || 0 },
  ], ps, { sort: { k: "pot", d: -1 }, freeze: ["ll", "fd", "name", "pos"], cls: "tight" })}`;
}

/* ---------- (1.2.388) Map of a division ----------
   England and Wales in outline, every club in the division as a dot numbered by its place in the table (yours ringed).
   Your club sits where it is; the others, whose towns are made up, are spread around the middle of their region. */
const EW_COAST = [[55.77,-2],[55.6,-1.7],[55.02,-1.42],[54.9,-1.36],[54.69,-1.2],[54.62,-1.05],[54.49,-.61],[54.28,-.4],[54.12,-.08],[53.91,-.17],[53.62,.12],[53.57,-.07],[53.14,.34],[52.97,.02],[52.75,.4],[52.94,.49],[52.93,1.3],[52.6,1.73],[52.48,1.76],[51.96,1.35],[51.79,1.15],[51.54,.71],[51.44,.76],[51.39,1.38],[51.13,1.31],[50.91,.98],[50.85,.57],[50.73,.24],[50.82,-.14],[50.73,-.79],[50.79,-1.1],[50.72,-1.88],[50.61,-1.96],[50.6,-2.45],[50.72,-2.94],[50.62,-3.41],[50.46,-3.53],[50.22,-3.64],[50.36,-4.14],[49.96,-5.2],[50.12,-5.54],[50.07,-5.71],[50.21,-5.48],[50.42,-5.08],[50.54,-4.94],[51.02,-4.53],[51.21,-4.12],[51.2,-3.47],[51.35,-2.98],[51.5,-2.7],[51.64,-2.67],[51.55,-2.98],[51.46,-3.17],[51.39,-3.27],[51.48,-3.7],[51.6,-3.95],[51.56,-4.33],[51.67,-4.16],[51.67,-4.7],[51.69,-5.17],[51.88,-5.3],[52,-4.98],[52.1,-4.7],[52.41,-4.08],[52.54,-4.05],[52.72,-4.05],[52.89,-4.4],[52.78,-4.75],[52.94,-4.53],[53.14,-4.27],[53.31,-4.63],[53.41,-4.34],[53.23,-4.13],[53.33,-3.83],[53.32,-3.49],[53.35,-3.32],[53.2,-2.95],[53.37,-3.18],[53.45,-3.03],[53.65,-3],[53.82,-3.05],[53.92,-3.01],[54.07,-2.86],[54.11,-3.23],[54.2,-3.27],[54.49,-3.6],[54.64,-3.56],[54.72,-3.5],[54.87,-3.39],[54.95,-3.1],[54.98,-3.26],[54.87,-3.6],[54.78,-4.05],[54.68,-4.4],[54.63,-4.86],[54.84,-5.12],[55,-5.15],[55.24,-4.86],[55.46,-4.63],[55.8,-4.87],[55.95,-4.75],[55.86,-5.41],[55.3,-5.8],[55.7,-5.7],[56.41,-5.47],[56.73,-6.22],[57,-5.83],[57.28,-5.71],[57.73,-5.7],[57.9,-5.16],[58.15,-5.24],[58.62,-5],[58.57,-4.75],[58.6,-3.52],[58.67,-3.37],[58.64,-3.07],[58.44,-3.09],[58.12,-3.65],[57.88,-4.03],[57.86,-3.77],[57.48,-4.22],[57.59,-3.87],[57.72,-3.28],[57.69,-2],[57.5,-1.78],[57.15,-2.08],[56.96,-2.2],[56.71,-2.46],[56.56,-2.58],[56.46,-2.85],[56.28,-2.58],[56.11,-3.16],[56,-3.4],[56.06,-2.72],[56,-2.52],[55.9,-2.13]];
// (1.2.390) The islands, drawn but not used for placing clubs.
const GB_ISLES = [[[58.52,-6.26],[58.3,-6.17],[58,-6.4],[57.75,-6.95],[57.9,-7.1],[58.2,-6.85],[58.4,-6.55]], [[57.7,-6.3],[57.5,-6.1],[57.15,-5.75],[57.05,-6],[57.3,-6.5],[57.5,-6.75]], [[56.62,-6],[56.45,-5.7],[56.3,-6.15],[56.35,-6.4],[56.55,-6.3]], [[55.9,-6.1],[55.6,-6.15],[55.65,-6.5],[55.88,-6.45]], [[54.41,-4.37],[54.25,-4.35],[54.06,-4.66],[54.2,-4.8]], [[50.76,-1.3],[50.7,-1.08],[50.58,-1.3],[50.67,-1.58]], [[59.1,-3.3],[58.95,-2.75],[58.8,-3.05],[58.9,-3.35]]];
const inEW = (la, lo) => { let ins = false; for (let i = 0, j = EW_COAST.length - 1; i < EW_COAST.length; j = i++) { const [ya, xa] = EW_COAST[i], [yb, xb] = EW_COAST[j]; if ((ya > la) !== (yb > la) && lo < (xb - xa) * (la - ya) / (yb - ya) + xa) ins = !ins; } return ins; };
function mapLL(c, all) {
  const A = areaOf(c); if (A) return [A[1], A[2]];
  const base = regionLL(c); if (!base) return null; const same = all.filter(o => o.region === c.region && !areaOf(o)).sort((a, b) => a.id - b.id), i = same.indexOf(c);
  const k = Math.cos(53.5 * Math.PI / 180), lon = c.region === "London" ? .05 : .13;
  for (let s = 1; s > .1; s -= .15) { const r = (c.region === "London" ? .04 : .1) + lon * Math.sqrt(i) * s, a = i * 2.39996 + (c.region.length % 7);
    const la = base[0] + r * Math.sin(a), lo = base[1] + r * Math.cos(a) / k; if (inEW(la, lo)) return [la, lo]; }
  return base;
}
function divisionMapHTML(k) {
  const rows = table(k), cs = rows.map(r => CL(r.id)).filter(c => c && !c.abroad), all = cs, pts = cs.map(c => [c, mapLL(c, all)]).filter(x => x[1]);
  if (pts.length < 2) return "";
  const kx = Math.cos(53.5 * Math.PI / 180), X = lo => lo * kx, Y = la => -la;
  // (1.2.390) The whole of Great Britain, always.
  const x0 = X(-7.7), x1 = X(2.1), y0 = Y(59.3), y1 = Y(49.55);
  const w = x1 - x0, h = y1 - y0, u = w / 52;  // u: one unit of dot size, relative to the area shown
  // Dots too close together are eased apart so each can be read and tapped (yours stays put).
  { const P2 = pts.map(([c, [la, lo]]) => ({ c, x: X(lo), y: Y(la) })), gap = 3.3 * u;
    for (let it = 0; it < 60; it++) { let moved = false; for (let i = 0; i < P2.length; i++) for (let j = i + 1; j < P2.length; j++) { const a = P2[i], b = P2[j]; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= gap) continue; if (d < 1e-6) { dx = Math.cos(i + j); dy = Math.sin(i + j); d = 1; } const push = (gap - d) / 2, ux = dx / d * push, uy = dy / d * push, am = a.c.id === G.club, bm = b.c.id === G.club;
      if (!am) { a.x -= bm ? ux * 2 : ux; a.y -= bm ? uy * 2 : uy; } if (!bm) { b.x += am ? ux * 2 : ux; b.y += am ? uy * 2 : uy; } moved = true; } if (!moved) break; }
    P2.forEach((q, i) => { pts[i][1] = [-q.y, q.x / kx]; }); }
  const poly = L => L.map(([la, lo]) => `${(X(lo)).toFixed(3)},${(Y(la)).toFixed(3)}`).join(" "), coast = poly(EW_COAST);
  const me = G.club, pos = id => rows.findIndex(r => r.id === id) + 1;
  const dots = pts.sort((a, b) => (a[0].id === me) - (b[0].id === me)).map(([c, [la, lo]]) => { const mine = c.id === me, r = (mine ? 1.9 : 1.5) * u;
    return `<g data-act="club" data-id="${c.id}" style="cursor:pointer"><circle cx="${X(lo).toFixed(3)}" cy="${Y(la).toFixed(3)}" r="${r.toFixed(3)}" fill="${c.color}" stroke="${mine ? "var(--accent)" : "var(--surface)"}" stroke-width="${(mine ? .55 : .25) * u}"/><text x="${X(lo).toFixed(3)}" y="${Y(la).toFixed(3)}" dy=".35em" text-anchor="middle" font-size="${(1.5 * u).toFixed(3)}" font-weight="700" fill="#fff" style="paint-order:stroke" stroke="rgba(0,0,0,.45)" stroke-width="${(.25 * u).toFixed(3)}">${pos(c.id)}</text></g>`; }).join("");
  const mineC = CL(me), list = pts.slice().sort((a, b) => pos(a[0].id) - pos(b[0].id)).map(([c]) => `<div class="row between small" style="padding:2px 0"><span><b class="num">${pos(c.id)}</b> <button class="lnk" data-act="club" data-id="${c.id}">${c.id === me ? "<b>" : ""}${esc(c.name)}${c.id === me ? "</b>" : ""}</button> <span class="muted">${esc(c.area && c.id === me ? c.area : c.region)}</span></span>${mineC && mineC.lg === k && c.id !== me ? `<span class="muted num">${Math.round(roadKm(mineC, c))} km</span>` : ""}</div>`).join("");
  return `<section class="card"><div class="card-h"><h3>Map of the division</h3><span class="small muted">numbered by place in the table</span></div>
    <svg viewBox="${x0.toFixed(3)} ${y0.toFixed(3)} ${w.toFixed(3)} ${h.toFixed(3)}" width="100%" style="display:block;max-height:80vh;background:color-mix(in srgb,#5b8def 14%,var(--surface));border-radius:8px" role="img" aria-label="Map of the clubs in ${esc(LEAGUES[k].name)}">
      <polygon points="${coast}" fill="color-mix(in srgb,var(--win) 12%,var(--surface))" stroke="var(--muted)" stroke-width="${(.2 * u).toFixed(3)}" stroke-linejoin="round"/>${GB_ISLES.map(L => `<polygon points="${poly(L)}" fill="color-mix(in srgb,var(--win) 12%,var(--surface))" stroke="var(--muted)" stroke-width="${(.2 * u).toFixed(3)}" stroke-linejoin="round"/>`).join("")}${dots}</svg>
    <details class="small" style="margin-top:8px"><summary>The clubs${mineC && mineC.lg === k ? " and how far each is by road" : ""}</summary>${list}</details>
    <p class="small muted" style="margin-top:6px">Your club is ringed. Tap a club to see it. Other clubs' towns aren't real places: they're shown around the middle of their region.</p></section>`;
}

/* (1.2.491) The league review card: every club and player a link. */
function lgReviewHTML(x) {
  const d = x.d || {}, cl = id => { const c = CL(id); return c ? `${id === G.club ? "<b>" : ""}<button class="lnk" data-act="club" data-id="${c.id}">${esc(c.name)}</button>${id === G.club ? "</b>" : ""}` : "?"; };
  const pl = r => { if (!r) return ""; const [pid, v, club, name] = r, p = G.players[pid]; return `${p ? `<button class="lnk" data-act="player" data-id="${pid}">${esc(name)}</button>` : esc(name)}${CL(club) ? ` <span class="muted">${esc(CL(club).short)}</span>` : ""}`; };
  const line = (l, r, me) => `<div class="row between small" style="padding:3px 0;border-top:1px solid var(--line, rgba(127,127,127,.2));gap:8px;flex-wrap:nowrap${me ? ";background:rgba(212,175,55,.12)" : ""}"><span style="flex:1;min-width:0">${l}</span><span class="${/^[\d>]/.test(r) ? "num" : ""}" style="white-space:nowrap">${r}</span></div>`;
  const sec = (h, rows) => rows.length ? `<div class="small" style="font-weight:600;margin-top:10px">${h}</div>${rows.join("")}` : "";
  const tab = d.tab || [], meI = tab.findIndex(r => r[0] === G.club);
  const top = sec("Final table", [...tab.slice(0, 4).map((r, i) => line(`${i + 1}. ${cl(r[0])}`, r[1] == null ? "" : `${r[1]} pts`, r[0] === G.club)), ...(meI >= 4 ? [line(`${meI + 1}. ${cl(G.club)}`, tab[meI][1] == null ? "" : `${tab[meI][1]} pts`, true)] : [])]);
  const ud = sec("Up and down", [...(d.up || []).map(id => line(`⬆️ ${cl(id)}`, "promoted", id === G.club)), ...(d.down || []).map(id => line(`⬇️ ${cl(id)}`, "relegated", id === G.club))]);
  const A = d.A || {}, many = (rows, unit) => rows.map(r => line(pl(r), `${r[1]} ${unit}`, r[2] === G.club));
  const aw = sec("Awards", [...(A.pots ? [line(`Player of the Season: ${pl(A.pots)}`, `avg ${(+A.pots[1]).toFixed(2)}`, A.pots[2] === G.club)] : []), ...(A.young ? [line(`Young Player of the Season: ${pl(A.young)}`, `avg ${(+A.young[1]).toFixed(2)}`, A.young[2] === G.club)] : []),
    ...many(A.boot || [], "goals").map(h => h.replace('<span style="flex:1;min-width:0">', '<span style="flex:1;min-width:0">Golden Boot: ')), ...many(A.assist || [], "assists").map(h => h.replace('<span style="flex:1;min-width:0">', '<span style="flex:1;min-width:0">Most assists: ')),
    ...many(A.glove || [], "clean sheets").map(h => h.replace('<span style="flex:1;min-width:0">', '<span style="flex:1;min-width:0">Golden Glove: '))]);
  const tots = sec("Team of the Season", (A.tots || []).map(r => line(`<span class="pos">${r[1]}</span> ${pl([r[0], r[2], r[3], r[4]])}`, r[2] != null ? `${(+r[2]).toFixed(2)}` : "", false).replace('class="row between small"', `class="row between small${r[3] === G.club ? " rec-me rec-ink" : ""}"`)));  /* (1.2.540) one a line, yours highlighted */
  const sv = (r, good) => line(`${cl(r.id)} <span class="muted">tipped ${ord(Math.max(1, Math.round(r.exp)))}</span>`, `<span class="${good ? "good" : "bad"}">${ord(r.act)}</span>`, r.id === G.club);
  const su = sec(`Surprises${d.fromPrev ? " (against the season preview)" : " (against the clubs' strength)"}`, [...(d.over || []).map(r => sv(r, true)), ...(d.under || []).map(r => sv(r, false))]);
  const cups = sec("Cup winners", (d.cups || []).map(([n, id]) => line(esc(n), cl(id), id === G.club)));
  const pr = d.top ? sec(d.top.name, [line(`Champions: ${cl(d.top.champ)}`, "", d.top.champ === G.club), ...(d.top.pots ? [line(`Player of the Season: ${pl(d.top.pots)}`, "", d.top.pots[2] === G.club)] : [])]) : "";
  return `<div class="decision"><div><b>${escR(x.title)}</b></div><p class="small">${escR(x.body || "")}</p>${top}${ud}${aw}${tots}${su}${cups}${pr}
    <div class="row" style="margin-top:6px"><button class="btn sm" data-act="msgseen" data-id="${x.id}">Dismiss</button></div></div>`;
}

/* (1.2.580) Semi-pro players (at a part-time club: the National Division North/South and below) have a job outside
   football, fixed for each player. The youngest are mostly studying or on an apprenticeship. */
const DAY_JOBS = ["Plumber", "Electrician", "PE teacher", "Postman", "Firefighter", "Delivery driver", "Warehouse supervisor", "Plasterer", "Estate agent", "Personal trainer", "Carpenter", "Trainee accountant", "Bricklayer", "Nurse", "Paramedic", "Landscape gardener", "Car mechanic", "Barber", "IT support", "Roofer", "Shop manager", "Scaffolder", "Chef", "Primary school teacher", "Police officer", "Site labourer", "Sales rep", "Painter and decorator", "Groundsman", "Coach at a kids' football school", "Bus driver", "Joiner", "Tiler", "Civil servant", "Kitchen fitter", "Bar manager", "Physiotherapy assistant", "Gym instructor", "Window cleaner", "Removals man", "Forklift driver", "Bank cashier", "Recruitment consultant", "Builder in the family firm", "Works on his dad's farm", "Lifeguard at the leisure centre", "Fitness instructor", "Graphic designer"];
const YOUNG_JOBS = ["Studying at college", "Studying sports science at university", "Apprentice electrician", "Apprentice plumber", "Apprentice joiner", "Works in a supermarket", "Studying at university", "Apprentice mechanic", "Coaching kids' teams part-time", "Doing A-levels at sixth form", "Apprentice bricklayer", "Part-time at a café", "Apprentice plasterer", "Doing a BTEC in sport at college", "Part-time at a garden centre"];
function dayJob(p) {
  const c = p && p.club >= 0 ? CL(p.club) : null; if (!c || !partTimeClub(c) || p.acad) return "";
  let h = 7; for (const ch of String(p.id) + (p.name || "")) h = (h * 31 + ch.charCodeAt(0)) | 0; h = h >>> 0;
  if (p.age <= 17) { const J = YOUNG_JOBS.filter(j => !/university/.test(j)); return J[h % J.length]; }
  return p.age <= 20 && h % 3 ? YOUNG_JOBS[h % YOUNG_JOBS.length] : DAY_JOBS[h % DAY_JOBS.length];
}

/* (1.2.581) Where a player is from: a town in the game's world, fixed for each player. An English player is from one
   of the English clubs' towns (an academy graduate usually from near his academy: its town or one in its region); a
   player from a country with clubs in the game is from one of its clubs' towns. Others show their country only. */
let HT_CACHE = null;
function homeTown(p) {
  if (!p || !p.nat) return ""; let h = 11; for (const ch of String(p.id) + (p.name || "")) h = (h * 33 + ch.charCodeAt(0)) | 0; h = h >>> 0;
  if (!HT_CACHE || HT_CACHE.n !== G.clubs.length) { const by = {}; for (const c of G.clubs) if (c && c.town) { const k = c.abroad ? c.country : "ENG"; (by[k] ||= []).push(c); } HT_CACHE = { n: G.clubs.length, by }; }
  const L = HT_CACHE.by[p.nat]; if (!L || !L.length) return "";
  const where = c => `${c.town}${c.region ? `, ${c.region}` : ""}`;
  if (p.nat === "ENG" && p.yAcad != null && CL(p.yAcad) && CL(p.yAcad).town) { const a = CL(p.yAcad);
    if (h % 2 === 0) return where(a); const near = L.filter(c => c.region === a.region); if (near.length) return where(near[(h >>> 3) % near.length]); }
  return where(L[h % L.length]);
}

/* (1.2.585) Every table sorts with a click on its heading, not only the ones built with sortTable: tap once to sort,
   again to turn it round. Numbers (money, ratings, "12th", "1,200") sort as numbers, highest first (places lowest first);
   words A-Z. A table stays sorted the way you left it when the page redraws. Tables with group rows aren't touched. */
const AUTOSORT = {};
function asVal(t) {
  t = (t || "").replace(/\s+/g, " ").trim(); if (!t || t === "—" || t === "-") return null;
  let m = t.match(/^(\d+)(st|nd|rd|th)\b/); if (m) return { n: +m[1], ord: true };
  m = t.replace(/,/g, "").match(/^[^\d−-]{0,3}([−-]?\d+(?:\.\d+)?)\s*(bn|m|k)?/i);
  if (m) { const k = { bn: 1e9, m: 1e6, k: 1e3 }[(m[2] || "").toLowerCase()] || 1; return { n: parseFloat(m[1].replace("−", "-")) * k }; }
  return { s: t.toLowerCase() };
}
function asKey(t, i) { return `${t.closest("#modal") ? "modal" : typeof PAGE !== "undefined" ? PAGE : ""}|${i}|${[...t.tHead.rows[0].cells].map(c => c.textContent.replace(/[▲▼]/g, "").trim()).join("/")}`; }
function asApply(t, col, d) {
  const b = t.tBodies[0], rows = [...b.rows], vals = rows.map(r => asVal(r.cells[col] ? r.cells[col].textContent : ""));
  const idx = rows.map((r, i) => i).sort((x, y) => { const a = vals[x], c = vals[y]; if (!a && !c) return x - y; if (!a) return 1; if (!c) return -1;
    if (a.n != null && c.n != null) return (a.n - c.n) * d || x - y; if (a.s != null && c.s != null) return a.s.localeCompare(c.s) * d || x - y; return a.n != null ? -1 : 1; });
  for (const i of idx) b.appendChild(rows[i]);
  [...t.tHead.rows[0].cells].forEach((th, i) => { const ar = th.querySelector(".as-ar"); if (ar) ar.textContent = i === col ? (d > 0 ? " ▲" : " ▼") : ""; th.setAttribute("aria-sort", i === col ? (d > 0 ? "ascending" : "descending") : "none"); });
}
/* (1.2.599) Every club and player named anywhere opens its card: after a page or a pop-up is drawn, names in its text
   (news, tables, stories, cards) become links. Only names that point to one club or one player are linked (two
   players with the same name stay plain), and never inside a button, a link, a form control or a heading. */
let AL_IDX = null;
/* (1.2.600) Staff cards: anyone who works (or worked) in the game, by name: yours, at other clubs, out of work, or gone. */
function staffNames() { const out = new Set(), c = my();
  for (const s of Object.values(c.staff || {})) if (s && s.name) out.add(s.name);
  for (const U of Object.values(G.pools || {})) for (const s of U.list || []) if (s && s.name) out.add(s.name);
  for (const x of G.clubs) if (x && !x.gone && x.coach && x.coach.name) out.add(x.coach.name);
  for (const e of G.slog || []) if (e && e.name) out.add(e.name);
  return out; }
function findStaff(name) { const c = my();
  for (const s of Object.values(c.staff || {})) if (s && s.name === name) return { s, c };
  for (const U of Object.values(G.pools || {})) { const s = (U.list || []).find(x => x && x.name === name); if (s) return { s, c: s.emp != null ? CL(s.emp) : null }; }
  const x = G.clubs.find(x => x && !x.gone && x.coach && x.coach.name === name); if (x) return { coach: x.coach, c: x };
  return null; }
function staffModal(name) {
  const f = findStaff(name), s = f && f.s, w = staffWhere(name), log = (G.slog || []).filter(e => e.name === name), last = log[log.length - 1] || {};
  const role = s ? s.role : f && f.coach ? "manager" : last.role, R0 = role && ROLES_STAFF[role], mine = s && f.c && isMine(f.c);
  const hof = [my(), ...(G.career || []).map(x => x.id != null ? CL(x.id) : null)].filter(Boolean).flatMap(c => (c.staffHof || []).filter(e => e.name === name && staffHofOK({ cid: c.id, ...e })).map(e => [c, e]));
  modal(`<div class="modal-h"><div><p class="eyebrow">${R0 ? esc(R0.l) : "Staff"}${s && s.age ? ` · ${s.age}` : last.age ? ` · ${last.age}` : ""}</p><h2>${esc(name)} ${s ? staffStar(s) : ""}</h2><p class="small ${w.k}">${esc(w.t)}</p></div><button class="btn modal-x" data-act="close">✕</button></div>
    <div class="modal-b">
      ${s && R0 && R0.phil && R0.phil[s.phil] ? `<p style="margin:0 0 8px"><span class="chip list">${esc(R0.phil[s.phil].l)}</span> <span class="small">${esc(R0.phil[s.phil].d)}</span></p>` : ""}
      ${f && f.coach ? `<p class="small" style="margin:0 0 8px"><b>Style:</b> ${STYLES[f.coach.style] ? STYLES[f.coach.style].l : ""}${f.coach.form != null ? `, ${formHTML(f.coach.form, f.coach.style)}` : ""}</p>` : ""}
      ${s && s.at ? `<div style="margin:6px 0 10px">${staffGrid(s, false)}</div>` : ""}
      ${mine ? `<p class="small muted">${pw(s.wage)} · ${s.yrs} year${s.yrs === 1 ? "" : "s"} left</p>` : ""}
      ${hof.length ? `<h3 style="margin:12px 0 6px">Your staff hall of fame</h3>${hof.map(([c, e]) => `<p class="small">${esc(c.name)}: ${e.from}–${e.cur ? "now" : e.y} · ${e.seasons} season${e.seasons === 1 ? "" : "s"}${e.ups ? ` · ${e.ups} promotion${e.ups > 1 ? "s" : ""}` : ""}${e.tr && e.tr.length ? ` · ${e.tr.length} troph${e.tr.length > 1 ? "ies" : "y"}` : ""}</p>`).join("")}` : ""}
      ${log.length ? `<h3 style="margin:12px 0 6px">With you</h3>${log.map(e => `<div class="row between small" style="gap:8px;padding:2px 0;flex-wrap:nowrap"><span>${seasonLabel(e.y)} · ${e.how === "hired" ? `Appointed${e.to ? ` at ${esc(e.to)}` : ""}` : `${STAFF_MOVE[e.how] ? STAFF_MOVE[e.how][0] : esc(e.how)}${e.to ? ` (${esc(e.to)})` : ""}`}</span><span class="muted">${e.r != null ? `rated ${e.r}` : ""}</span></div>`).join("")}` : ""}
      ${!s && !(f && f.coach) && !log.length ? `<p class="small muted">Nothing more is known about ${esc(name)}.</p>` : ""}
    </div>`);
}
function alIndex() {
  const k = `${G.year}:${G.phase}:${G.week}:${Object.keys(G.players).length}:${G.clubs.length}:${Object.keys(G.arch || {}).length}`;
  if (AL_IDX && AL_IDX.k === k) return AL_IDX.m;
  const m = new Map(), put = (n, v) => { if (!n || n.length < 3) return; if (!m.has(n)) m.set(n, v); else { const w = m.get(n); if (w && (w[0] !== v[0] || w[1] !== v[1])) m.set(n, null); } };
  for (const c of G.clubs) if (c && c.name && (!c.gone || c.abroad)) put(c.name, ["club", c.id]);
  for (const p of Object.values(G.players)) if (p && p.name) put(p.name, ["player", p.id]);
  for (const a of Object.values(G.arch || {})) if (a && a.n && !G.players[a.id]) put(a.n, ["retired", a.id]);
  // (1.2.600) three-letter club codes (not ones that are also a nationality or a position), and staff
  const NATS = new Set(Object.keys(NAT_NAME || {})), POSS = new Set(POS || []);
  for (const c of G.clubs) if (c && c.short && /^[A-Z]{3}$/.test(c.short) && !NATS.has(c.short) && !POSS.has(c.short) && (!c.gone || c.abroad)) put(c.short, ["club", c.id]);
  for (const n of staffNames()) put(n, ["staff", n]);
  AL_IDX = { k, m }; return m;
}
const AL_SKIP = /^(BUTTON|A|SELECT|OPTION|TEXTAREA|INPUT|SCRIPT|STYLE|H1|H2|LABEL|SVG|CANVAS|TH)$/i, AL_TOK = /[\p{L}\p{M}][\p{L}\p{M}'’.\-]*/gu;
function autoLink(root) {
  if (!root || !G || !G.players || G.club == null) return; const m = alIndex(); if (!m.size) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => { if (!/[A-ZÀ-Þ]/.test(n.data)) return NodeFilter.FILTER_REJECT;
    for (let e = n.parentElement; e && e !== root; e = e.parentElement) if (AL_SKIP.test(e.tagName) || e.hasAttribute("data-nolink") || e.classList.contains("lnk") || e.classList.contains("mast")) return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_ACCEPT; } });
  const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
  for (const n of nodes) { const s = n.data, T = [...s.matchAll(AL_TOK)].map(x => [x.index, x.index + x[0].length]); if (!T.length) continue;
    const hits = [];
    for (let i = 0; i < T.length; i++) { const c0 = s[T[i][0]]; if (c0 === c0.toLowerCase()) continue;
      let last = i; while (last + 1 < T.length && last < i + 4 && s.slice(T[last][1], T[last + 1][0]) === " ") last++;
      for (let j = last; j >= i; j--) { const ph = s.slice(T[i][0], T[j][1]); let v = m.get(ph), end = T[j][1];
        for (const st of [ph.replace(/['’]s$/, ""), ph.replace(/[.\-'’]+$/, "")]) if (!v && st !== ph) { v = m.get(st); end = T[i][0] + st.length; }
        if (v) { hits.push([T[i][0], end, v]); i = j; break; } } }
    if (!hits.length) continue;
    const f = document.createDocumentFragment(); let at = 0;
    for (const [a, b, [act, id]] of hits) { if (a > at) f.append(s.slice(at, a)); const btn = document.createElement("button"); btn.className = "lnk"; btn.dataset.act = act; if (act === "staff") btn.dataset.n = id; else btn.dataset.id = id; btn.textContent = s.slice(a, b); f.append(btn); at = b; }
    if (at < s.length) f.append(s.slice(at)); n.replaceWith(f); }
}
function autoSort(root = document) {
  [...root.querySelectorAll("table")].forEach((t, i) => {
    if (!t.tHead || !t.tHead.rows.length || t.tBodies.length !== 1 || t.dataset.asort || t.tHead.querySelector('[data-act="sort"]')) return;
    const hs = [...t.tHead.rows[0].cells], rows = [...t.tBodies[0].rows]; if (rows.length < 2 || t.tHead.rows.length > 1) return;
    if (rows.some(r => r.cells.length !== hs.length || [...r.cells].some(c => c.colSpan > 1))) return;
    t.dataset.asort = "1";
    hs.forEach((th, col) => { if (!th.textContent.trim() || th.querySelector("button, input, select")) return; th.classList.add("asort"); th.dataset.col = col; th.insertAdjacentHTML("beforeend", '<span class="as-ar"></span>'); });
    const st = AUTOSORT[asKey(t, i)]; if (st) asApply(t, st.col, st.d);
  });
}
document.addEventListener("click", e => {
  const th = e.target.closest("th.asort"); if (!th || e.target.closest("a, button")) return; const t = th.closest("table"), col = +th.dataset.col;
  const i = [...(t.closest("#modal") || document).querySelectorAll("table")].indexOf(t), key = asKey(t, i), cur = AUTOSORT[key];
  const v = [...t.tBodies[0].rows].map(r => asVal(r.cells[col] ? r.cells[col].textContent : "")).find(x => x);
  const up = /^(#|pos|rank|place|no\.?)$/i.test(th.textContent.replace(/[▲▼]/g, "").trim());  // positions start at the top
  const d = cur && cur.col === col ? -cur.d : v && v.n != null && !v.ord && !up ? -1 : 1;
  AUTOSORT[key] = { col, d }; asApply(t, col, d); if (typeof freezeCols === "function") freezeCols();
});
