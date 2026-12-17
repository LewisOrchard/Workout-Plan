// Week and month in review: a tap-through story (like Spotify Wrapped)
// built from your logged sets. A banner offers it at the top of the app
// when a week or month has just finished; Menu > Reviews reopens any of them.
// Uses globals from app.js: entries, plan, planDays, EXERCISE_DAY_INDEX,
// isMachineExercise, todayISO, el, readStorage, writeStorage, closeMenu.

const REVIEW_SEEN_KEY = "workout-log-reviews-seen";
const ELEPHANT_KG = 6000; // an adult African elephant
const DAY_COLOURS = { Push: "#e0c07d", Pull: "#8fd19c", Legs: "#8fb3d9", Accessories: "#e08a80" };
const SPARE_COLOURS = ["#c3a6e0", "#e0b38f", "#8fd1cf"];

const reviewBanner = document.getElementById("reviewBanner");
const reviewSheet = document.getElementById("reviewSheet");
const reviewCards = document.getElementById("reviewCards");
const reviewBars = document.getElementById("reviewBars");
const menuReviewList = document.getElementById("menuReviewList");

function escHTML(v) {
  return String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function isoAddDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

function isoFormat(iso, opts = { day: "numeric", month: "short" }) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", opts);
}

function mondayOf(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7; // Monday = 0
  return isoAddDays(iso, -dow);
}

function monthStart(iso) {
  return iso.slice(0, 8) + "01";
}

function monthEnd(iso) {
  const [y, m] = iso.split("-").map(Number);
  return iso.slice(0, 8) + String(new Date(y, m, 0).getDate()).padStart(2, "0");
}

function prevMonthStart(iso) {
  return monthStart(isoAddDays(monthStart(iso), -1));
}

function periodFor(mode, start) {
  return mode === "week"
    ? { mode, start, end: isoAddDays(start, 6), id: `w:${start}` }
    : { mode, start, end: monthEnd(start), id: `m:${start}` };
}

function periodLabel(p) {
  if (p.mode === "month") return isoFormat(p.start, { month: "long", year: "numeric" });
  return `${isoFormat(p.start)} – ${isoFormat(p.end)}`;
}

const kgOf = (s) => (Number(s.weight) || 0) * (s.unit === "lb" ? 0.4536 : 1);
const repsOf = (s) => Number(s.reps) || 0;
const showWeight = (s) => (Number(s.weight) ? `${+Number(s.weight).toFixed(2)}${s.unit || "kg"}` : "BW");

function bestSet(list) {
  return list.reduce((b, s) => (kgOf(s) > kgOf(b) || (kgOf(s) === kgOf(b) && repsOf(s) > repsOf(b)) ? s : b), list[0]);
}

function byDay(list) {
  const m = new Map();
  list.forEach((s) => {
    if (!m.has(s.date)) m.set(s.date, []);
    m.get(s.date).push(s);
  });
  return m;
}

// The plan day a session was: majority vote of exercises that belong to one day.
function sessionType(list) {
  const votes = {};
  list.forEach((s) => {
    const days = EXERCISE_DAY_INDEX.get(s.exercise.toLowerCase());
    if (days && days.size === 1) {
      const d = [...days][0];
      votes[d] = (votes[d] || 0) + 1;
    }
  });
  const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : "Workout";
}

function dayColour(type) {
  if (DAY_COLOURS[type]) return DAY_COLOURS[type];
  const i = planDays.indexOf(type);
  return i >= 0 ? SPARE_COLOURS[i % SPARE_COLOURS.length] : "#cfcfcf";
}

function volumeOf(list) {
  return list.reduce((t, s) => t + kgOf(s) * repsOf(s), 0);
}

function computeReview(p) {
  const inRange = entries.filter((s) => s.date >= p.start && s.date <= p.end);
  const days = byDay(inRange);
  const volume = volumeOf(inRange);
  const prevStart = p.mode === "week" ? isoAddDays(p.start, -7) : prevMonthStart(p.start);
  const prevVolume = volumeOf(entries.filter((s) => s.date >= prevStart && s.date < p.start));

  // Progress. Week: best set this week vs your last session before it.
  // Month: first vs last session of the month (or the session before the
  // month if you only did it once). Machines only compare within one gym.
  const names = new Map();
  inRange.forEach((s) => {
    const k = s.exercise.toLowerCase();
    if (!names.has(k)) names.set(k, s.exercise);
  });
  const lifts = [...names.values()].map((name) => {
    const mine = inRange.filter((s) => s.exercise.toLowerCase() === name.toLowerCase());
    const machine = isMachineExercise(name);
    const gym = mine.find((s) => s.gym)?.gym || "";
    const same = (s) =>
      s.exercise.toLowerCase() === name.toLowerCase() && (!machine || !gym || !s.gym || s.gym === gym);
    const lastSessionBefore = (date) => {
      const prior = byDay(entries.filter((s) => same(s) && s.date < date));
      const last = [...prior.keys()].sort().pop();
      return last ? bestSet(prior.get(last)) : null;
    };
    let now;
    let before;
    if (p.mode === "week") {
      now = bestSet(mine);
      before = lastSessionBefore(p.start);
    } else {
      const sessions = byDay(mine.filter(same));
      const dates = [...sessions.keys()].sort();
      now = bestSet(sessions.get(dates[dates.length - 1]) || mine);
      before = dates.length > 1 ? bestSet(sessions.get(dates[0])) : lastSessionBefore(p.start);
    }
    const priorWeights = entries.filter((s) => same(s) && s.date < (p.mode === "week" ? p.start : now.date)).map(kgOf);
    const isBest = kgOf(now) > 0 && priorWeights.length > 0 && kgOf(now) > Math.max(...priorWeights);
    const dw = before ? kgOf(now) - kgOf(before) : 0;
    const dr = before ? repsOf(now) - repsOf(before) : 0;
    const dir = !before ? "new" : Math.abs(dw) > 0.01 ? (dw > 0 ? "up" : "down") : dr > 0 ? "up" : dr < 0 ? "down" : "same";
    return { name, now, before, dw, dr, dir, isBest };
  });
  const compared = lifts.filter((l) => l.before);
  const ups = compared
    .filter((l) => l.dir === "up")
    .sort((a, b) => b.dw / (kgOf(b.before) || 1) - a.dw / (kgOf(a.before) || 1) || b.dr - a.dr);

  const freeWeights = inRange.filter((s) => kgOf(s) > 0 && !isMachineExercise(s.exercise));
  const heaviest = bestSet(freeWeights.length ? freeWeights : inRange);
  const volumeBy = {};
  const setsBy = {};
  inRange.forEach((s) => {
    volumeBy[s.exercise] = (volumeBy[s.exercise] || 0) + kgOf(s) * repsOf(s);
    setsBy[s.exercise] = (setsBy[s.exercise] || 0) + 1;
  });
  const types = {};
  days.forEach((list, d) => (types[d] = sessionType(list)));
  return {
    ...p,
    sets: inRange,
    days,
    types,
    volume,
    prevVolume,
    lifts,
    compared,
    ups,
    heaviest,
    workhorse: Object.entries(volumeBy).sort((a, b) => b[1] - a[1])[0],
    favourite: Object.entries(setsBy).sort((a, b) => b[1] - a[1])[0],
    reps: inRange.reduce((t, s) => t + repsOf(s), 0),
    bests: lifts.filter((l) => l.isBest).length,
    gyms: [...new Set(inRange.map((s) => s.gym).filter(Boolean))],
  };
}

// --- Cards ---

let elephantId = 0;
function elephantSVG(fill) {
  const id = `eleph${++elephantId}`;
  return `<svg viewBox="0 0 120 84" aria-hidden="true"><defs><clipPath id="${id}c"><rect x="0" y="0" width="${120 * fill}" height="84"/></clipPath>
  <g id="${id}"><ellipse cx="62" cy="40" rx="38" ry="25"/><circle cx="26" cy="34" r="17"/><path d="M14 38 C6 50 8 66 14 74 L20 72 C16 62 16 52 22 44 Z"/>
  <rect x="34" y="52" width="11" height="26" rx="4"/><rect x="50" y="54" width="11" height="24" rx="4"/><rect x="70" y="54" width="11" height="24" rx="4"/><rect x="85" y="50" width="11" height="28" rx="4"/>
  <path d="M99 36 q12 4 10 18" fill="none" stroke-width="3" stroke-linecap="round"/></g></defs>
  <use href="#${id}" fill="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.12)"/>
  <g clip-path="url(#${id}c)"><use href="#${id}" fill="#c9a557" stroke="#c9a557"/><ellipse cx="34" cy="30" rx="9" ry="12" fill="#a8873f"/><circle cx="22" cy="30" r="2.2" fill="#141416"/></g></svg>`;
}

function liftRowHTML(l) {
  const a0 = kgOf(l.before);
  const b0 = kgOf(l.now);
  const lo = Math.min(a0, b0) * 0.8;
  const hi = Math.max(a0, b0);
  const pos = (w) => 6 + (hi === lo ? 88 : ((w - lo) / (hi - lo)) * 88);
  const a = pos(a0);
  const b = pos(b0);
  const delta =
    Math.abs(l.dw) > 0.01
      ? `${l.dw > 0 ? "+" : ""}${+l.dw.toFixed(2)}kg`
      : `${l.dr > 0 ? "+" : ""}${l.dr} rep${Math.abs(l.dr) === 1 ? "" : "s"}`;
  return `<div class="rv-lift rv-rise"><span class="rv-lift-name">${escHTML(l.name)}</span><span class="rv-lift-delta ${l.dir}">${delta}</span>
    <span class="rv-track"><span style="left:${Math.min(a, b)}%;width:${Math.abs(b - a)}%"></span><em style="left:${a}%;background:rgba(255,255,255,.45)"></em><em style="left:${b}%;background:${l.dir === "down" ? "var(--rv-down)" : "var(--rv-up)"}"></em></span>
    <span class="rv-lift-sets">${escHTML(showWeight(l.before))}×${repsOf(l.before)} → ${escHTML(showWeight(l.now))}×${repsOf(l.now)}${l.isBest ? " · new best" : ""}</span></div>`;
}

const fmtNum = (n) => Math.round(n).toLocaleString("en-GB");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function reviewCardsHTML(r) {
  const W = r.mode === "week";
  const label = periodLabel(r);
  const sessions = r.days.size;
  const out = [];

  out.push(`<section class="rv-card rv-cover"><span class="rv-kick">${W ? "Week in review" : "Month in review"}</span>
    <p class="rv-h rv-rise">${escHTML(label)}</p><div class="rv-grow"></div>
    <p class="rv-big rv-rise">${plural(sessions, "session")}</p>
    <p class="rv-p rv-rise">${plural(r.sets.length, "set")}${r.gyms.length ? ` at ${escHTML(r.gyms.join(" & "))}` : ""}. Tap to see how it went.</p></section>`);

  const head = r.compared.length
    ? `Up on ${r.ups.length} of ${r.compared.length} lift${r.compared.length === 1 ? "" : "s"}`
    : "All new lifts";
  out.push(`<section class="rv-card rv-prog"><span class="rv-kick">Your progress</span>
    <p class="rv-h rv-rise">${head}</p>
    <p class="rv-small rv-rise">${W ? "Best set this week vs your last session before it" : "First vs last session of the month"}${r.bests ? ` · ${plural(r.bests, "new best")}` : ""}</p>
    <div class="rv-lifts">${r.ups.slice(0, 5).map(liftRowHTML).join("") || `<p class="rv-p">Nothing to compare yet. Next time these lifts will show your progress.</p>`}</div>
    <div class="rv-grow"></div>
    ${r.ups[0] ? `<p class="rv-p rv-rise">Most improved: <b>${escHTML(r.ups[0].name)}</b>${r.ups[0].dw > 0 && kgOf(r.ups[0].before) ? `, up ${Math.round((r.ups[0].dw / kgOf(r.ups[0].before)) * 100)}%` : ""}.</p>` : ""}</section>`);

  const herd = Math.min(12, Math.max(1, Math.ceil(r.volume / ELEPHANT_KG)));
  const change = r.prevVolume ? Math.round(((r.volume - r.prevVolume) / r.prevVolume) * 100) : null;
  out.push(`<section class="rv-card rv-ton"><span class="rv-kick">Total lifted</span>
    <p class="rv-big rv-rise">${fmtNum(r.volume)} kg</p>
    <p class="rv-p rv-rise">Every set, weight × reps, added up. That's <b>${(r.volume / ELEPHANT_KG).toFixed(1)} African elephants</b>.</p>
    <div class="rv-grow"></div>
    <div class="rv-herd rv-rise">${Array.from({ length: herd }, (_, i) => elephantSVG(Math.max(0, Math.min(1, r.volume / ELEPHANT_KG - i)))).join("")}</div>
    ${change !== null ? `<p class="rv-p rv-rise"><span class="rv-pill">${change >= 0 ? "+" : ""}${change}% vs last ${W ? "week" : "month"}</span> (${fmtNum(r.prevVolume)} kg)</p>` : ""}
    <p class="rv-small">Machines count the number on the stack. Bodyweight sets count as 0.</p></section>`);

  const typeCount = {};
  Object.values(r.types).forEach((t) => (typeCount[t] = (typeCount[t] || 0) + 1));
  let grid;
  if (W) {
    grid = `<div class="rv-week rv-rise">${Array.from({ length: 7 }, (_, i) => {
      const d = isoAddDays(r.start, i);
      const t = r.types[d];
      return `<div class="rv-day${t ? " on" : ""}" style="${t ? `background:${dayColour(t)}` : ""}"><span>${isoFormat(d, { weekday: "short" })}</span><b>${t ? escHTML(t === "Accessories" ? "Acc" : t) : ""}</b></div>`;
    }).join("")}</div>`;
  } else {
    const [y, m] = r.start.split("-").map(Number);
    const first = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const n = Number(r.end.slice(8));
    grid = `<div class="rv-cal rv-rise">${["M", "T", "W", "T", "F", "S", "S"].map((d) => `<span class="hd">${d}</span>`).join("")}${"<span class='blank'></span>".repeat(first)}${Array.from({ length: n }, (_, i) => {
      const d = isoAddDays(r.start, i);
      const t = r.types[d];
      return `<span class="${t ? "on" : ""}" style="${t ? `background:${dayColour(t)}` : ""}">${i + 1}</span>`;
    }).join("")}</div>`;
  }
  out.push(`<section class="rv-card rv-days"><span class="rv-kick">What you trained</span>
    <p class="rv-h rv-rise">${sessions} of ${W ? 7 : Number(r.end.slice(8))} days in the gym</p>${grid}
    <div class="rv-key rv-rise">${Object.entries(typeCount).map(([t, c]) => `<span><i style="background:${dayColour(t)}"></i>${escHTML(t)} ×${c}</span>`).join("")}</div>
    <div class="rv-grow"></div>
    <div class="rv-stats rv-rise"><div class="rv-stat"><b>${r.sets.length}</b><span>sets</span></div><div class="rv-stat"><b>${fmtNum(r.reps)}</b><span>reps</span></div></div></section>`);

  const h = r.heaviest;
  out.push(`<section class="rv-card rv-best"><span class="rv-kick">Your standouts</span>
    <div class="rv-stats one rv-rise">
      <div class="rv-stat"><span>Heaviest set</span><b>${escHTML(showWeight(h))} × ${repsOf(h)}</b><span>${escHTML(h.exercise)} · ${isoFormat(h.date, { weekday: "short", day: "numeric", month: "short" })}</span></div>
      <div class="rv-stat"><span>Most weight moved</span><b>${fmtNum(r.workhorse[1])} kg</b><span>${escHTML(r.workhorse[0])}</span></div>
      <div class="rv-stat"><span>Most sets</span><b>${plural(r.favourite[1], "set")}</b><span>${escHTML(r.favourite[0])}</span></div>
    </div></section>`);

  const stronger = r.compared.length && r.ups.length >= r.compared.length / 2;
  out.push(`<section class="rv-card rv-sum"><span class="rv-kick">${W ? "Your week" : "Your month"} · ${escHTML(label)}</span>
    <p class="rv-h rv-rise">${stronger ? "Stronger than you started" : "Solid work"}</p>
    <div class="rv-stats rv-rise"><div class="rv-stat"><b>${sessions}</b><span>sessions</span></div><div class="rv-stat"><b>${(r.volume / 1000).toFixed(1)} t</b><span>lifted</span></div>
      <div class="rv-stat"><b>${r.ups.length}/${r.compared.length}</b><span>lifts up</span></div><div class="rv-stat"><b>${r.bests}</b><span>new bests</span></div></div>
    <div class="rv-grow"></div><p class="rv-p rv-rise">${r.ups[0] ? `Next ${W ? "week" : "month"}: keep ${escHTML(r.ups[0].name)} climbing.` : "Keep logging and the comparisons fill in."}</p></section>`);
  return out;
}

// --- Story player ---

let reviewIndex = 0;

function showReviewCard(i) {
  const cards = reviewCards.children;
  reviewIndex = Math.max(0, Math.min(cards.length - 1, i));
  [...cards].forEach((c, j) => (c.hidden = j !== reviewIndex));
  [...reviewBars.children].forEach((b, j) => b.classList.toggle("on", j <= reviewIndex));
}

function seenReviews() {
  return readStorage(REVIEW_SEEN_KEY, []);
}

function openReview(p) {
  const r = computeReview(p);
  if (!r.sets.length) return;
  const cards = reviewCardsHTML(r);
  reviewCards.innerHTML = cards.join("");
  reviewBars.innerHTML = cards.map(() => "<i></i>").join("");
  showReviewCard(0);
  reviewSheet.hidden = false;
  document.body.classList.add("sheet-open");
  const seen = seenReviews();
  if (!seen.includes(p.id)) writeStorage(REVIEW_SEEN_KEY, [...seen, p.id].slice(-60));
  renderReviewBanner();
}

function closeReview() {
  reviewSheet.hidden = true;
  document.body.classList.remove("sheet-open");
}

document.getElementById("reviewPrev").addEventListener("click", () => showReviewCard(reviewIndex - 1));
document.getElementById("reviewNext").addEventListener("click", () => {
  if (reviewIndex >= reviewCards.children.length - 1) closeReview();
  else showReviewCard(reviewIndex + 1);
});
document.getElementById("reviewCloseBtn").addEventListener("click", closeReview);
document.addEventListener("keydown", (ev) => {
  if (reviewSheet.hidden) return;
  if (ev.key === "Escape") closeReview();
  if (ev.key === "ArrowRight") showReviewCard(reviewIndex + 1);
  if (ev.key === "ArrowLeft") showReviewCard(reviewIndex - 1);
});

// --- When reviews are offered ---
// Week: on Sunday for the week ending today, Monday to Saturday for last week.
// Month: on the last day of the month for this month, then for the first
// week of the next month. Each banner goes once you open or dismiss it.
function hasSets(p) {
  return entries.some((s) => s.date >= p.start && s.date <= p.end);
}

function readyReviews() {
  const today = todayISO();
  const isSunday = isoAddDays(mondayOf(today), 6) === today;
  const week = periodFor("week", isSunday ? mondayOf(today) : isoAddDays(mondayOf(today), -7));
  let month = null;
  if (today === monthEnd(today)) month = periodFor("month", monthStart(today));
  else if (Number(today.slice(8)) <= 7) month = periodFor("month", prevMonthStart(today));
  return [week, month].filter((p) => p && hasSets(p));
}

function renderReviewBanner() {
  if (!reviewBanner) return;
  const seen = seenReviews();
  reviewBanner.innerHTML = "";
  readyReviews()
    .filter((p) => !seen.includes(p.id))
    .forEach((p) => {
      const row = el("div", "review-banner-row");
      const open = el("button", "review-banner-open");
      open.type = "button";
      open.appendChild(el("span", "review-banner-kick", p.mode === "week" ? "Your week in review is ready" : "Your month in review is ready"));
      open.appendChild(el("span", "review-banner-title", periodLabel(p)));
      open.addEventListener("click", () => openReview(p));
      const dismiss = el("button", "review-banner-x", "×");
      dismiss.type = "button";
      dismiss.setAttribute("aria-label", "Dismiss");
      dismiss.addEventListener("click", () => {
        writeStorage(REVIEW_SEEN_KEY, [...seenReviews(), p.id].slice(-60));
        renderReviewBanner();
      });
      row.append(open, dismiss);
      reviewBanner.appendChild(row);
    });
  reviewBanner.hidden = !reviewBanner.children.length;
  renderMenuReviews();
}

// Menu > Reviews: the last 6 weeks and 4 months you trained in.
function renderMenuReviews() {
  if (!menuReviewList) return;
  menuReviewList.innerHTML = "";
  const today = todayISO();
  const weeks = [];
  for (let i = 0, start = mondayOf(today); i < 26 && weeks.length < 6; i++, start = isoAddDays(start, -7)) {
    const p = periodFor("week", start);
    if (hasSets(p)) weeks.push(p);
  }
  const months = [];
  for (let i = 0, start = monthStart(today); i < 12 && months.length < 4; i++, start = prevMonthStart(start)) {
    const p = periodFor("month", start);
    if (hasSets(p)) months.push(p);
  }
  if (!weeks.length && !months.length) {
    menuReviewList.appendChild(el("p", "menu-empty", "Log some sets and your reviews show up here."));
    return;
  }
  [...weeks, ...months].forEach((p) => {
    const b = el("button", "review-menu-btn");
    b.type = "button";
    const inProgress = today >= p.start && today < p.end;
    b.appendChild(el("span", "review-menu-kind", p.mode === "week" ? "Week" : "Month"));
    b.appendChild(el("span", "review-menu-label", periodLabel(p) + (inProgress ? " (so far)" : "")));
    b.addEventListener("click", () => {
      closeReviewsList();
      openReview(p);
    });
    menuReviewList.appendChild(b);
  });
}

const reviewsListSheet = document.getElementById("reviewsListSheet");

function openReviewsList() {
  renderMenuReviews();
  reviewsListSheet.hidden = false;
  document.body.classList.add("sheet-open");
}

function closeReviewsList() {
  reviewsListSheet.hidden = true;
  document.body.classList.remove("sheet-open");
}

document.getElementById("menuReviewsBtn").addEventListener("click", () => {
  closeMenu();
  openReviewsList();
});
document.getElementById("reviewsListCloseBtn").addEventListener("click", closeReviewsList);
reviewsListSheet.addEventListener("click", (ev) => {
  if (ev.target === reviewsListSheet) closeReviewsList();
});

renderReviewBanner();
