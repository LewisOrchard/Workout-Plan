// Bump APP_VERSION here, in version.json and in the ?v= on every file in
// index.html with each deploy. A home screen app can keep running an old
// copy for days, so it checks version.json and offers a one-tap update.
const APP_VERSION = "2026-12-14.2";

function todayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
}

// Auto-suggests the day tab from workout history rather than the calendar,
// since rest days/irregular training make a fixed weekday rotation wrong.
// The suggestion is remembered per-date, so switching tabs manually during
// the day sticks until the next calendar day recomputes it.
const PLAN_DAY_KEY = "workout-log-selected-day";
const planDays = Object.keys(WORKOUT_PLAN);

// The plan starts as WORKOUT_PLAN (plan.js); once you edit it in the app,
// your version is saved at users/{uid}/plan/current and used everywhere.
let plan = JSON.parse(JSON.stringify(WORKOUT_PLAN));

function buildDayIndex() {
  const index = new Map();
  planDays.forEach((day) => {
    (plan[day] || []).forEach((ex) => {
      const key = ex.name.toLowerCase();
      if (!index.has(key)) index.set(key, new Set());
      index.get(key).add(day);
    });
  });
  return index;
}

let EXERCISE_DAY_INDEX = buildDayIndex();

function loadDayChoice() {
  try {
    const raw = localStorage.getItem(PLAN_DAY_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveDayChoice(day) {
  try {
    localStorage.setItem(PLAN_DAY_KEY, JSON.stringify({ date: todayISO(), day }));
  } catch {
    // ignore (e.g. private browsing with storage disabled)
  }
}

const storedDayChoice = loadDayChoice();
let needsAutoDaySuggestion = !(
  storedDayChoice &&
  storedDayChoice.date === todayISO() &&
  planDays.includes(storedDayChoice.day)
);
let selectedDay = needsAutoDaySuggestion ? planDays[0] : storedDayChoice.day;

function suggestNextDay() {
  if (entries.length === 0) return null;
  const lastDate = entries.reduce((max, e) => (e.date > max ? e.date : max), entries[0].date);
  const lastDayEntries = entries.filter((e) => e.date === lastDate);

  const counts = {};
  planDays.forEach((day) => {
    counts[day] = 0;
  });

  lastDayEntries.forEach((e) => {
    const days = EXERCISE_DAY_INDEX.get(e.exercise.toLowerCase());
    if (days && days.size === 1) {
      const [onlyDay] = days;
      counts[onlyDay]++;
    }
  });

  let bestDay = null;
  let bestCount = 0;
  planDays.forEach((day) => {
    if (counts[day] > bestCount) {
      bestCount = counts[day];
      bestDay = day;
    }
  });

  if (!bestDay) return null;
  const idx = planDays.indexOf(bestDay);
  return planDays[(idx + 1) % planDays.length];
}

let entries = [];
let filterText = "";
let currentUser = null;
let unsubscribeEntries = null;

const setupNotice = document.getElementById("setupNotice");
const authOverlay = document.getElementById("authOverlay");
const appRoot = document.getElementById("appRoot");
const authForm = document.getElementById("authForm");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authError = document.getElementById("authError");
const signUpBtn = document.getElementById("signUpBtn");
const forgotBtn = document.getElementById("forgotBtn");
const signOutBtn = document.getElementById("signOutBtn");

const gymSelect = document.getElementById("gymSelect");
const otherExerciseBtn = document.getElementById("otherExerciseBtn");
const exerciseList = document.getElementById("exerciseList");
const setSheet = document.getElementById("setSheet");
const setForm = document.getElementById("setForm");
const sheetTitle = document.getElementById("sheetTitle");
const sheetSub = document.getElementById("sheetSub");
const sheetExerciseField = document.getElementById("sheetExerciseField");
const sheetExercise = document.getElementById("sheetExercise");
const sheetWeight = document.getElementById("sheetWeight");
const sheetReps = document.getElementById("sheetReps");
const sheetDropSet = document.getElementById("sheetDropSet");
const sheetSuperset = document.getElementById("sheetSuperset");
const sheetLast = document.getElementById("sheetLast");
const sheetSaveBtn = document.getElementById("sheetSaveBtn");
const sheetDeleteBtn = document.getElementById("sheetDeleteBtn");
const toastEl = document.getElementById("toast");
const challengeArea = document.getElementById("challengeArea");
const challengeSheet = document.getElementById("challengeSheet");
const challengeForm = document.getElementById("challengeForm");
const challengeSheetTitle = document.getElementById("challengeSheetTitle");
const challengeName = document.getElementById("challengeName");
const challengeDays = document.getElementById("challengeDays");
const challengeStart = document.getElementById("challengeStart");
const slotList = document.getElementById("slotList");
const addSlotBtn = document.getElementById("addSlotBtn");
const challengeError = document.getElementById("challengeError");
const challengeSaveBtn = document.getElementById("challengeSaveBtn");
const challengeDeleteBtn = document.getElementById("challengeDeleteBtn");
const menuSheet = document.getElementById("menuSheet");
const planSheet = document.getElementById("planSheet");
const planEditTabs = document.getElementById("planEditTabs");
const planEditList = document.getElementById("planEditList");
const menuChallengeList = document.getElementById("menuChallengeList");
const historyList = document.getElementById("historyList");
const emptyState = document.getElementById("emptyState");
const historyMoreBtn = document.getElementById("historyMoreBtn");
const filterInput = document.getElementById("filterInput");
const dayTabs = document.getElementById("dayTabs");
const planList = document.getElementById("planList");

const stopwatchEl = document.querySelector(".stopwatch");
const stopwatchDisplay = document.getElementById("stopwatchDisplay");
const stopwatchToggle = document.getElementById("stopwatchToggle");
const stopwatchResetBtn = document.getElementById("stopwatchReset");

const progressSelect = document.getElementById("progressSelect");
const progressContent = document.getElementById("progressContent");
const progressEmpty = document.getElementById("progressEmpty");
const progressBestValue = document.getElementById("progressBestValue");
const progressBestSub = document.getElementById("progressBestSub");
const progressLastValue = document.getElementById("progressLastValue");
const progressLastSub = document.getElementById("progressLastSub");
const progressChartWrap = document.getElementById("progressChartWrap");
const progressChart = document.getElementById("progressChart");
const progressTooltip = document.getElementById("progressTooltip");
const progressTable = document.getElementById("progressTable");
const progressGymSelect = document.getElementById("progressGymSelect");
const progressDataWrap = document.getElementById("progressDataWrap");
const progressGymEmpty = document.getElementById("progressGymEmpty");
const progressViewHistoryBtn = document.getElementById("progressViewHistoryBtn");

function formatDateLabel(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today - date) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

// --- Stopwatch ---
// Tracks a start timestamp rather than just incrementing a counter, so the
// elapsed time stays correct across page reloads/backgrounding (common on a
// phone mid-workout), and persists per-device in localStorage.

const STOPWATCH_KEY = "workout-log-stopwatch";
let stopwatchIntervalId = null;

function loadStopwatchState() {
  try {
    const raw = localStorage.getItem(STOPWATCH_KEY);
    if (!raw) return { startedAt: null, elapsedMs: 0 };
    const parsed = JSON.parse(raw);
    return {
      startedAt: typeof parsed.startedAt === "number" ? parsed.startedAt : null,
      elapsedMs: typeof parsed.elapsedMs === "number" ? parsed.elapsedMs : 0,
    };
  } catch {
    return { startedAt: null, elapsedMs: 0 };
  }
}

function saveStopwatchState() {
  try {
    localStorage.setItem(STOPWATCH_KEY, JSON.stringify(stopwatchState));
  } catch {
    // ignore (e.g. private browsing with storage disabled)
  }
}

let stopwatchState = loadStopwatchState();

function formatElapsed(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

function currentStopwatchElapsedMs() {
  if (stopwatchState.startedAt) {
    return stopwatchState.elapsedMs + (Date.now() - stopwatchState.startedAt);
  }
  return stopwatchState.elapsedMs;
}

function renderStopwatch() {
  stopwatchDisplay.textContent = formatElapsed(currentStopwatchElapsedMs());
  const running = !!stopwatchState.startedAt;
  stopwatchEl.classList.toggle("running", running);
  stopwatchToggle.textContent = running ? "Pause" : "Start";
}

function startStopwatchTicking() {
  if (stopwatchIntervalId) return;
  stopwatchIntervalId = setInterval(renderStopwatch, 250);
}

function stopStopwatchTicking() {
  if (stopwatchIntervalId) {
    clearInterval(stopwatchIntervalId);
    stopwatchIntervalId = null;
  }
}

stopwatchToggle.addEventListener("click", () => {
  if (stopwatchState.startedAt) {
    stopwatchState.elapsedMs = currentStopwatchElapsedMs();
    stopwatchState.startedAt = null;
    stopStopwatchTicking();
  } else {
    stopwatchState.startedAt = Date.now();
    startStopwatchTicking();
  }
  saveStopwatchState();
  renderStopwatch();
});

stopwatchResetBtn.addEventListener("click", () => {
  stopwatchState = { startedAt: null, elapsedMs: 0 };
  stopStopwatchTicking();
  saveStopwatchState();
  renderStopwatch();
});

function uniqueExerciseNames() {
  const names = new Set();
  entries.forEach((e) => names.add(e.exercise));
  return [...names].sort((a, b) => a.localeCompare(b));
}

function renderExerciseDatalist() {
  exerciseList.innerHTML = "";
  uniqueExerciseNames().forEach((name) => {
    const opt = document.createElement("option");
    opt.value = name;
    exerciseList.appendChild(opt);
  });
}

function uniqueGymNames() {
  const names = new Set();
  entries.forEach((e) => {
    if (e.gym) names.add(e.gym);
  });
  return [...names].sort((a, b) => a.localeCompare(b));
}

// --- Gym picker ---
// The gym you pick in Today's Plan is stamped on every set you log, and
// decides which history machine exercises compare against. A gym added by
// hand is kept on this device until its first set makes it part of the log.
const LAST_GYM_KEY = "workout-log-last-gym";
const CUSTOM_GYMS_KEY = "workout-log-custom-gyms";
const NEW_GYM_VALUE = "__new_gym__";

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore (e.g. private browsing with storage disabled)
  }
}

function loadLastGym() {
  try {
    const raw = localStorage.getItem(LAST_GYM_KEY) || "";
    // Older versions stored the plain name; newer ones store JSON.
    return raw.startsWith('"') ? JSON.parse(raw) : raw;
  } catch {
    return "";
  }
}

let currentGym = loadLastGym();
let customGyms = readStorage(CUSTOM_GYMS_KEY, []);

function setCurrentGym(gym) {
  currentGym = gym;
  writeStorage(LAST_GYM_KEY, gym);
}

function mostRecentGym() {
  let best = null;
  entries.forEach((e) => {
    if (e.gym && (!best || e.date > best.date || (e.date === best.date && e.createdAt > best.createdAt))) best = e;
  });
  return best ? best.gym : "";
}

function renderGymSelect() {
  if (!currentGym && entries.length) setCurrentGym(mostRecentGym());
  const gyms = new Set([...uniqueGymNames(), ...customGyms]);
  if (currentGym) gyms.add(currentGym);
  gymSelect.innerHTML = "";
  const sorted = [...gyms].sort((a, b) => a.localeCompare(b));
  if (!sorted.length) gymSelect.appendChild(new Option("Pick a gym", ""));
  sorted.forEach((g) => gymSelect.appendChild(new Option(g, g)));
  gymSelect.appendChild(new Option("+ Add new gym…", NEW_GYM_VALUE));
  gymSelect.value = currentGym;
}

gymSelect.addEventListener("change", () => {
  if (gymSelect.value === NEW_GYM_VALUE) {
    const name = (prompt("Name of the new gym:") || "").trim();
    if (name) {
      const existing = [...uniqueGymNames(), ...customGyms].find((g) => g.toLowerCase() === name.toLowerCase());
      if (!existing) {
        customGyms.push(name);
        writeStorage(CUSTOM_GYMS_KEY, customGyms);
      }
      setCurrentGym(existing || name);
      showToast(existing ? `Switched to ${existing}` : `Added ${name} — machine weights start fresh here`);
    }
  } else {
    setCurrentGym(gymSelect.value);
  }
  renderGymSelect();
  renderPlanList();
  if (progressSelect.value) {
    lastGymFilterExercise = null;
    renderProgress();
  }
});

// --- Exercise progress chart ---
// Session-indexed (one point per day you logged the exercise, evenly
// spaced) rather than true calendar time, so rest days/gaps between
// sessions don't stretch the trend line out of proportion.

function formatWeightValue(weight, unit) {
  return weight ? `${weight}${unit}` : "bodyweight";
}

function dailyBestSeriesFor(exerciseName, gymFilter) {
  const matches = entries.filter(
    (e) => e.exercise.toLowerCase() === exerciseName.toLowerCase() && (!gymFilter || e.gym === gymFilter)
  );
  const byDate = new Map();
  matches.forEach((e) => {
    const existing = byDate.get(e.date);
    if (!existing || e.weight > existing.weight) {
      byDate.set(e.date, e);
    }
  });
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// One row per session (date), one column per set -- same shape as a typical
// workout spreadsheet, so weight across sessions is easy to compare at a glance.
function sessionsGroupedByDateFor(exerciseName, gymFilter) {
  const matches = entries.filter(
    (e) => e.exercise.toLowerCase() === exerciseName.toLowerCase() && (!gymFilter || e.gym === gymFilter)
  );
  const byDate = new Map();
  matches.forEach((e) => {
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date).push(e);
  });
  return [...byDate.entries()]
    .map(([date, sets]) => ({ date, sets: sets.slice().sort((a, b) => a.createdAt - b.createdAt) }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

function renderProgressSelect() {
  const current = progressSelect.value;
  progressSelect.innerHTML = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Select an exercise…";
  progressSelect.appendChild(placeholder);

  uniqueExerciseNames().forEach((name) => {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    progressSelect.appendChild(opt);
  });

  if (current && uniqueExerciseNames().includes(current)) {
    progressSelect.value = current;
  }
}

// Keeps Exercise Progress in sync with whatever exercise is in the log
// form, so switching exercises there shows that exercise's history
// immediately without a separate pick from the Progress dropdown.
function syncProgressToExercise(name) {
  if (!name) return;
  const exact = uniqueExerciseNames().find((n) => n.toLowerCase() === name.trim().toLowerCase());
  if (exact && progressSelect.value !== exact) {
    progressSelect.value = exact;
    renderProgress();
  }
}

// Machine/cable exercises aren't comparable between gyms (different
// equipment, pulley ratios, etc.); free weights are. Looked up from the
// plan's `machine` flag -- custom exercises outside the plan default to
// comparable-everywhere ("All gyms"), same as free weights.
// Set by you on Menu > Exercises; wins over the plan flag and the guess.
// { "lowercase name": "free" | "machine" }, saved at users/{uid}/plan/equipment.
let exerciseEquipment = {};
// Also on that doc: categories you've picked ({ "lowercase name": "Biceps" })
// and suggested duplicates you've marked "not the same" (["a|b", ...]).
let exerciseCategories = {};
let notDuplicatePairs = [];

function exerciseInfoPayload() {
  return {
    exercises: exerciseEquipment,
    categories: exerciseCategories,
    notDuplicates: notDuplicatePairs,
    updatedAt: Date.now(),
  };
}

function isMachineExercise(name) {
  const lower = name.toLowerCase();
  if (exerciseEquipment[lower]) return exerciseEquipment[lower] === "machine";
  for (const day of planDays) {
    const match = (plan[day] || []).find((ex) => ex.name.toLowerCase() === lower);
    if (match) return !!match.machine;
  }
  // Not in the plan (e.g. added for a challenge): guess from the name.
  return /cable|machine|rope|push ?down|pull[ -]?down|smith|pec deck|leg press/i.test(name);
}

function gymsUsedForExercise(name) {
  const gyms = new Set();
  entries.forEach((e) => {
    if (e.exercise.toLowerCase() === name.toLowerCase() && e.gym) gyms.add(e.gym);
  });
  return [...gyms].sort((a, b) => a.localeCompare(b));
}

function mostRecentGymForExercise(name) {
  const matches = entries
    .filter((e) => e.exercise.toLowerCase() === name.toLowerCase() && e.gym)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  return matches.length ? matches[0].gym : "";
}

let lastGymFilterExercise = null;

// Rebuilds the gym filter's options for the selected exercise. Only resets
// the selected value when the exercise itself changed (not on every data
// refresh), and only then applies the smart default: machine exercises
// default to the current/most-recent gym, everything else to "All gyms".
function renderProgressGymFilter(name) {
  const exerciseChanged = name !== lastGymFilterExercise;
  const previousValue = progressGymSelect.value;
  const gyms = gymsUsedForExercise(name);

  progressGymSelect.innerHTML = "";
  const allOpt = document.createElement("option");
  allOpt.value = "";
  allOpt.textContent = "All gyms";
  progressGymSelect.appendChild(allOpt);
  gyms.forEach((gym) => {
    const opt = document.createElement("option");
    opt.value = gym;
    opt.textContent = gym;
    progressGymSelect.appendChild(opt);
  });

  if (exerciseChanged) {
    let defaultGym = "";
    if (isMachineExercise(name)) {
      defaultGym = currentGym && gyms.includes(currentGym) ? currentGym : mostRecentGymForExercise(name);
    }
    progressGymSelect.value = gyms.includes(defaultGym) ? defaultGym : "";
    lastGymFilterExercise = name;
  } else {
    progressGymSelect.value = gyms.includes(previousValue) ? previousValue : "";
  }
}

function renderProgress() {
  const name = progressSelect.value;
  if (!name) {
    progressContent.hidden = true;
    progressEmpty.hidden = false;
    progressEmpty.textContent = "Select an exercise to see your progress.";
    return;
  }

  const allSeries = dailyBestSeriesFor(name, "");
  if (allSeries.length === 0) {
    progressContent.hidden = true;
    progressEmpty.hidden = false;
    progressEmpty.textContent = "No sets logged yet for this exercise.";
    return;
  }

  progressEmpty.hidden = true;
  progressContent.hidden = false;

  renderProgressGymFilter(name);
  const gymFilter = progressGymSelect.value;
  const series = dailyBestSeriesFor(name, gymFilter);

  if (series.length === 0) {
    progressDataWrap.hidden = true;
    progressGymEmpty.hidden = false;
    progressGymEmpty.textContent = `No sets logged for this exercise at ${gymFilter}.`;
    return;
  }

  progressDataWrap.hidden = false;
  progressGymEmpty.hidden = true;

  const best = series.reduce((max, s) => (s.weight > max.weight ? s : max), series[0]);
  progressBestValue.textContent = formatWeightValue(best.weight, best.unit);
  progressBestSub.textContent = `${best.reps} reps · ${formatDateLabel(best.date)}`;

  const last = series[series.length - 1];
  progressLastValue.textContent = formatWeightValue(last.weight, last.unit);
  progressLastSub.textContent = `${last.reps} reps · ${formatDateLabel(last.date)}`;

  drawProgressChart(series);
  renderProgressTable(sessionsGroupedByDateFor(name, gymFilter), best.id, !gymFilter);
}

function renderProgressTable(sessions, bestEntryId, showGym) {
  const maxSets = sessions.reduce((max, s) => Math.max(max, s.sets.length), 0);

  progressTable.innerHTML = "";

  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  const dateHeader = document.createElement("th");
  dateHeader.textContent = "Date";
  headRow.appendChild(dateHeader);
  if (showGym) {
    const gymHeader = document.createElement("th");
    gymHeader.textContent = "Gym";
    headRow.appendChild(gymHeader);
  }
  for (let i = 0; i < maxSets; i++) {
    const th = document.createElement("th");
    th.textContent = `Set ${i + 1}`;
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  progressTable.appendChild(thead);

  const tbody = document.createElement("tbody");
  sessions.forEach((session) => {
    const row = document.createElement("tr");

    const dateCell = document.createElement("td");
    dateCell.className = "progress-table-date";
    dateCell.textContent = formatDateLabel(session.date);
    row.appendChild(dateCell);

    if (showGym) {
      const gymCell = document.createElement("td");
      const gym = session.sets.find((s) => s.gym)?.gym;
      gymCell.className = gym ? "" : "cell-empty";
      gymCell.textContent = gym || "–";
      row.appendChild(gymCell);
    }

    for (let i = 0; i < maxSets; i++) {
      const cell = document.createElement("td");
      const set = session.sets[i];
      if (!set) {
        cell.className = "cell-empty";
        cell.textContent = "–";
      } else {
        const weightStr = set.weight ? `${set.weight}${set.unit}` : "bw";
        cell.textContent = `${weightStr}×${set.reps}${set.dropSet ? " DS" : ""}`;
        if (set.id === bestEntryId) {
          cell.classList.add("cell-best");
        } else if (set.dropSet) {
          cell.classList.add("cell-dropset");
        }
      }
      row.appendChild(cell);
    }

    tbody.appendChild(row);
  });
  progressTable.appendChild(tbody);
}

function drawProgressChart(series) {
  const width = progressChartWrap.clientWidth || 300;
  const height = 180;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 24;
  const innerWidth = Math.max(width - padLeft - padRight, 10);
  const innerHeight = height - padTop - padBottom;

  const weights = series.map((s) => s.weight);
  let minW = Math.min(...weights);
  let maxW = Math.max(...weights);
  if (minW === maxW) {
    minW -= 1;
    maxW += 1;
  } else {
    const pad = (maxW - minW) * 0.15;
    minW -= pad;
    maxW += pad;
  }
  minW = Math.max(minW, 0);

  const xFor = (i) => (series.length === 1 ? padLeft + innerWidth / 2 : padLeft + (i / (series.length - 1)) * innerWidth);
  const yFor = (w) => padTop + innerHeight - ((w - minW) / (maxW - minW)) * innerHeight;

  const points = series.map((s, i) => ({ x: xFor(i), y: yFor(s.weight), data: s }));

  const svgNs = "http://www.w3.org/2000/svg";
  progressChart.setAttribute("viewBox", `0 0 ${width} ${height}`);
  progressChart.innerHTML = "";

  function makeEl(tag, attrs) {
    const el = document.createElementNS(svgNs, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  }

  // Gridlines + y-axis labels (min/max only — recessive, not every tick)
  [minW, maxW].forEach((w) => {
    const y = yFor(w);
    progressChart.appendChild(
      makeEl("line", { class: "progress-chart-grid", x1: padLeft, x2: width - padRight, y1: y, y2: y })
    );
    const label = makeEl("text", { class: "progress-chart-axis-label", x: 4, y: y + 3 });
    label.textContent = Math.round(w * 10) / 10;
    progressChart.appendChild(label);
  });

  // X-axis: first/last date only (selective labels, not every point)
  const firstLabel = makeEl("text", {
    class: "progress-chart-axis-label",
    x: padLeft,
    y: height - 6,
    "text-anchor": "start",
  });
  firstLabel.textContent = formatDateLabel(series[0].date);
  progressChart.appendChild(firstLabel);

  if (series.length > 1) {
    const lastLabel = makeEl("text", {
      class: "progress-chart-axis-label",
      x: width - padRight,
      y: height - 6,
      "text-anchor": "end",
    });
    lastLabel.textContent = formatDateLabel(series[series.length - 1].date);
    progressChart.appendChild(lastLabel);
  }

  if (points.length > 1) {
    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
    const areaPath = `${linePath} L${points[points.length - 1].x},${padTop + innerHeight} L${points[0].x},${padTop + innerHeight} Z`;
    progressChart.appendChild(makeEl("path", { class: "progress-chart-area", d: areaPath }));
    progressChart.appendChild(makeEl("path", { class: "progress-chart-line", d: linePath }));
  }

  const dots = points.map((p) =>
    makeEl("circle", { class: "progress-chart-dot", cx: p.x, cy: p.y, r: 4, "data-index": points.indexOf(p) })
  );
  dots.forEach((dot) => progressChart.appendChild(dot));

  const endPoint = points[points.length - 1];
  const endLabel = makeEl("text", {
    class: "progress-chart-endlabel",
    x: Math.min(endPoint.x + 8, width - 4),
    y: Math.max(endPoint.y - 10, 12),
    "text-anchor": endPoint.x + 8 > width - 40 ? "end" : "start",
  });
  endLabel.textContent = formatWeightValue(endPoint.data.weight, endPoint.data.unit);
  progressChart.appendChild(endLabel);

  const crosshair = makeEl("line", {
    class: "progress-chart-crosshair",
    x1: 0,
    x2: 0,
    y1: padTop,
    y2: padTop + innerHeight,
  });
  crosshair.style.display = "none";
  progressChart.appendChild(crosshair);

  const hitArea = makeEl("rect", {
    x: padLeft,
    y: 0,
    width: innerWidth,
    height,
    fill: "transparent",
  });
  progressChart.appendChild(hitArea);

  function showTooltipAt(index) {
    const p = points[index];
    dots.forEach((dot, i) => dot.classList.toggle("hovered", i === index));
    crosshair.setAttribute("x1", p.x);
    crosshair.setAttribute("x2", p.x);
    crosshair.style.display = "";

    progressTooltip.innerHTML = "";
    const strong = document.createElement("strong");
    strong.textContent = formatWeightValue(p.data.weight, p.data.unit);
    const sub = document.createElement("div");
    sub.className = "progress-tooltip-sub";
    sub.textContent = `${p.data.reps} reps · ${formatDateLabel(p.data.date)}`;
    progressTooltip.appendChild(strong);
    progressTooltip.appendChild(sub);

    const wrapRect = progressChartWrap.getBoundingClientRect();
    progressTooltip.style.left = `${(p.x / width) * wrapRect.width}px`;
    progressTooltip.style.top = `${(p.y / height) * wrapRect.height - 8}px`;
    progressTooltip.hidden = false;
  }

  function hideTooltip() {
    dots.forEach((dot) => dot.classList.remove("hovered"));
    crosshair.style.display = "none";
    progressTooltip.hidden = true;
  }

  function nearestIndexFor(clientX) {
    const rect = progressChart.getBoundingClientRect();
    const localX = ((clientX - rect.left) / rect.width) * width;
    let nearest = 0;
    let nearestDist = Infinity;
    points.forEach((p, i) => {
      const dist = Math.abs(p.x - localX);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = i;
      }
    });
    return nearest;
  }

  hitArea.addEventListener("pointermove", (ev) => showTooltipAt(nearestIndexFor(ev.clientX)));
  hitArea.addEventListener("pointerdown", (ev) => showTooltipAt(nearestIndexFor(ev.clientX)));
  hitArea.addEventListener("pointerleave", hideTooltip);
  dots.forEach((dot, i) => {
    dot.addEventListener("pointerenter", () => showTooltipAt(i));
  });
}

let progressResizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(progressResizeTimer);
  progressResizeTimer = setTimeout(() => {
    if (progressSelect.value) renderProgress();
  }, 200);
});

progressSelect.addEventListener("change", renderProgress);
progressGymSelect.addEventListener("change", renderProgress);

progressViewHistoryBtn.addEventListener("click", () => {
  filterInput.value = progressSelect.value;
  filterText = progressSelect.value;
  renderHistory();
  document.getElementById("historySection").scrollIntoView({ behavior: "smooth" });
});

function groupByDate(list) {
  const groups = new Map();
  list.forEach((e) => {
    if (!groups.has(e.date)) groups.set(e.date, []);
    groups.get(e.date).push(e);
  });
  return [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}

// --- History: one row per workout day, opening into a set-by-set table ---

const HISTORY_PAGE = 10;
let historyShown = HISTORY_PAGE;
const historyOpened = new Set();
const historyClosed = new Set();

function historyDayTypes(dayEntries) {
  const votes = new Set();
  dayEntries.forEach((e) => {
    const days = EXERCISE_DAY_INDEX.get(e.exercise.toLowerCase());
    if (days && days.size === 1) votes.add([...days][0]);
  });
  return planDays.filter((d) => votes.has(d));
}

function topSet(sets) {
  return sets.reduce(
    (best, s) => (s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps) ? s : best),
    sets[0]
  );
}

// Each exercise's sessions (one per date), oldest first, for comparing a
// session with the one before it.
function buildSessionIndex() {
  const byExercise = new Map();
  entries.forEach((e) => {
    const key = e.exercise.toLowerCase();
    if (!byExercise.has(key)) byExercise.set(key, new Map());
    const dates = byExercise.get(key);
    if (!dates.has(e.date)) dates.set(e.date, []);
    dates.get(e.date).push(e);
  });
  const index = new Map();
  byExercise.forEach((dates, key) => {
    index.set(
      key,
      [...dates.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, sets]) => ({ date, top: topSet(sets), gym: sets.find((s) => s.gym)?.gym || "" }))
    );
  });
  return index;
}

// Machine exercises only compare against the same gym (weight stacks differ
// between gyms); free weights compare against any gym.
function previousSession(index, exercise, date, gym) {
  const sessions = index.get(exercise.toLowerCase()) || [];
  const machine = isMachineExercise(exercise);
  for (let i = sessions.length - 1; i >= 0; i--) {
    const s = sessions[i];
    if (s.date >= date) continue;
    if (machine && gym && s.gym && s.gym !== gym) continue;
    return s;
  }
  return null;
}

function compareSets(top, prev) {
  if (!prev) return "new";
  if (top.weight !== prev.weight) return top.weight > prev.weight ? "up" : "down";
  if (top.reps !== prev.reps) return top.reps > prev.reps ? "up" : "down";
  return "same";
}

function formatShortDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const opts = { day: "numeric", month: "short" };
  if (y !== new Date().getFullYear()) opts.year = "2-digit";
  return new Date(y, m - 1, d).toLocaleDateString(undefined, opts);
}

function formatSet(set) {
  return `${set.weight ? `${set.weight}${set.unit}` : "BW"}×${set.reps}`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function renderHistory() {
  const q = filterText.toLowerCase();
  const filtered = q ? entries.filter((e) => e.exercise.toLowerCase().includes(q)) : entries;

  historyList.innerHTML = "";
  emptyState.hidden = entries.length !== 0;

  if (filtered.length === 0) {
    historyList.hidden = true;
    historyMoreBtn.hidden = true;
    if (entries.length > 0) {
      emptyState.hidden = false;
      emptyState.textContent = "No entries match your filter.";
    }
    return;
  }

  historyList.hidden = false;
  const days = groupByDate(filtered);
  const index = buildSessionIndex();
  days.slice(0, historyShown).forEach(([date, dayEntries], i) => {
    historyList.appendChild(renderHistoryDay(date, dayEntries, index, i === 0));
  });
  historyMoreBtn.hidden = days.length <= historyShown;
}

function renderHistoryDay(date, dayEntries, index, isNewest) {
  const byExercise = new Map();
  dayEntries
    .slice()
    .sort((a, b) => a.createdAt - b.createdAt)
    .forEach((e) => {
      if (!byExercise.has(e.exercise)) byExercise.set(e.exercise, []);
      byExercise.get(e.exercise).push(e);
    });

  const rows = [...byExercise.entries()].map(([name, sets]) => {
    const gym = sets.find((s) => s.gym)?.gym || "";
    const top = topSet(sets);
    const prev = previousSession(index, name, date, gym);
    return { name, sets, prev, cmp: compareSets(top, prev && prev.top) };
  });

  const details = el("details", "history-day");
  details.open = historyOpened.has(date) || (isNewest && !historyClosed.has(date));
  const summary = el("summary");
  // Remember only the user's own taps ("toggle" also fires when the page
  // sets `open` while rendering, which would pin every default-open day).
  summary.addEventListener("click", () => {
    if (details.open) {
      historyClosed.add(date);
      historyOpened.delete(date);
    } else {
      historyOpened.add(date);
      historyClosed.delete(date);
    }
  });
  summary.appendChild(el("span", "history-date", formatDateLabel(date)));

  const tally = el("span", "history-tally");
  [["up", "▲"], ["down", "▼"], ["same", "="]].forEach(([kind, symbol]) => {
    const n = rows.filter((r) => r.cmp === kind).length;
    if (n) tally.appendChild(el("span", kind, `${symbol}${n}`));
  });
  tally.appendChild(el("span", "history-chev", "›"));
  summary.appendChild(tally);

  const meta = el("span", "history-meta");
  const types = historyDayTypes(dayEntries);
  meta.appendChild(el("span", "history-types", types.length ? types.join(" + ") : "Workout"));
  const gyms = [...new Set(dayEntries.map((e) => e.gym).filter(Boolean))];
  meta.appendChild(
    document.createTextNode(` · ${gyms.join(", ") || "No gym"} · ${rows.length} exercise${rows.length === 1 ? "" : "s"}`)
  );
  summary.appendChild(meta);
  details.appendChild(summary);

  const maxSets = Math.max(...rows.map((r) => r.sets.length));
  const table = el("table", "history-table");
  const head = el("tr");
  head.appendChild(el("th", "ex", "Exercise"));
  head.appendChild(el("th", null, "vs last"));
  for (let i = 1; i <= maxSets; i++) head.appendChild(el("th", null, `Set ${i}`));
  const thead = el("thead");
  thead.appendChild(head);
  table.appendChild(thead);

  const tbody = el("tbody");
  rows.forEach((row) => {
    const tr = el("tr");
    const exCell = el("td", "ex", row.name);
    const notes = [...new Set(row.sets.map((s) => s.notes).filter(Boolean))];
    if (notes.length) exCell.appendChild(el("span", "history-ex-notes", notes.join(" · ")));
    tr.appendChild(exCell);

    const cmpCell = el("td", "cmp-cell");
    cmpCell.appendChild(el("span", `cmp ${row.cmp}`, { up: "▲", down: "▼", same: "=", new: "NEW" }[row.cmp]));
    if (row.prev) {
      cmpCell.appendChild(el("span", "cmp-prev", formatSet(row.prev.top)));
      cmpCell.appendChild(el("span", "cmp-prev", formatShortDate(row.prev.date)));
    }
    tr.appendChild(cmpCell);

    for (let i = 0; i < maxSets; i++) {
      const set = row.sets[i];
      if (!set) {
        tr.appendChild(el("td", "empty", "–"));
        continue;
      }
      const td = el("td");
      const btn = el("button", "set-cell", formatSet(set));
      btn.type = "button";
      btn.title = "Edit this set";
      if (set.dropSet) btn.appendChild(el("span", "ds", "DS"));
      if (set.superset) btn.appendChild(el("span", "ds ss", "SS"));
      btn.addEventListener("click", () => startEdit(set.id));
      td.appendChild(btn);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);

  const wrap = el("div", "history-table-wrap");
  wrap.appendChild(table);
  details.appendChild(wrap);
  return details;
}

function parseRepsLow(repsStr) {
  const match = String(repsStr).match(/\d+/);
  return match ? Number(match[0]) : 10;
}

function setsOn(exerciseName, date) {
  return entries
    .filter((e) => e.date === date && e.exercise.toLowerCase() === exerciseName.toLowerCase())
    .sort((a, b) => a.createdAt - b.createdAt);
}

function todaysSetsFor(exerciseName) {
  return setsOn(exerciseName, todayISO());
}

function renderDayTabs() {
  dayTabs.innerHTML = "";
  planDays.forEach((day) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "day-tab" + (day === selectedDay ? " active" : "");
    btn.textContent = day;
    btn.addEventListener("click", () => {
      selectedDay = day;
      saveDayChoice(day);
      renderDayTabs();
      renderPlanList();
    });
    dayTabs.appendChild(btn);
  });
}

// --- Today's Plan ---
// Tap an exercise to see your last 5 sessions of it; tap "Log set" to open
// the set sheet. Machine exercises only use history from the gym you're in
// (weight stacks differ between gyms); free weights use every gym.
let expandedExercise = null;

function sessionsForExercise(name, { excludeDate } = {}) {
  const machine = isMachineExercise(name);
  const lower = name.toLowerCase();
  const byDate = new Map();
  entries.forEach((e) => {
    if (e.exercise.toLowerCase() !== lower || e.date === excludeDate) return;
    if (machine && currentGym && e.gym !== currentGym) return;
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date).push(e);
  });
  return [...byDate.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, sets]) => ({
      date,
      gym: sets.find((s) => s.gym)?.gym || "",
      sets: sets.sort((a, b) => a.createdAt - b.createdAt),
    }));
}

function setLabel(set) {
  return formatSet(set) + (set.dropSet ? " DS" : "") + (set.superset ? " SS" : "");
}

function renderPreviousSessions(planEx, date = todayISO()) { // planEx: anything with a .name
  const box = el("div", "plan-history");
  const machine = isMachineExercise(planEx.name);
  const sessions = sessionsForExercise(planEx.name, { excludeDate: date })
    .filter((s) => s.date < date)
    .slice(0, 5);
  const heading = el("div", "plan-history-title", "Your previous 5 sessions");
  if (machine && currentGym) heading.appendChild(el("span", "plan-history-scope", ` · ${currentGym} only`));
  box.appendChild(heading);
  if (!sessions.length) {
    box.appendChild(
      el(
        "p",
        "plan-history-empty",
        machine && currentGym
          ? `Nothing logged at ${currentGym} yet. This machine starts fresh here.`
          : "Nothing logged for this exercise yet."
      )
    );
    return box;
  }
  const table = el("table", "plan-history-table");
  sessions.forEach((session) => {
    const tr = el("tr");
    const dateCell = el("td", "ph-date", formatShortDate(session.date));
    if (!machine && session.gym && session.gym !== currentGym) dateCell.appendChild(el("span", "ph-gym", session.gym));
    tr.appendChild(dateCell);
    const setsCell = el("td", "ph-sets");
    session.sets.forEach((set) => {
      const chip = el("span", "ph-set", formatSet(set));
      if (set.dropSet) chip.appendChild(el("span", "ds", "DS"));
      if (set.superset) chip.appendChild(el("span", "ds ss", "SS"));
      setsCell.appendChild(chip);
    });
    tr.appendChild(setsCell);
    table.appendChild(tr);
  });
  box.appendChild(table);
  return box;
}

// One exercise row, shared by Today's Plan and challenges. `key` identifies
// the row for expand/collapse; with `select`, the row lets you pick which
// exercise to do (challenge groups) and a "last time" line opens history.
function exerciseItem({ key, name, sub, cue, select, label, reps = "10", date = todayISO() }) {
  const todaysSets = setsOn(name, date);
  const expanded = expandedExercise === key;
  const item = el("div", "plan-item" + (todaysSets.length ? " done" : "") + (expanded ? " expanded" : ""));
  const toggle = () => {
    expandedExercise = expanded ? null : key;
    renderPlanList();
    if (!expanded) syncProgressToExercise(name);
  };

  const row = el("div", "plan-item-row");
  let main;
  if (select) {
    main = el("div", "plan-item-main slot-main");
    if (label) main.appendChild(el("div", "slot-label", label));
    main.appendChild(select);
    const more = el("button", "slot-more", sub);
    more.type = "button";
    more.setAttribute("aria-expanded", String(expanded));
    more.addEventListener("click", toggle);
    main.appendChild(more);
  } else {
    main = el("button", "plan-item-main");
    main.type = "button";
    main.setAttribute("aria-expanded", String(expanded));
    main.appendChild(el("div", "plan-item-name", name));
    main.appendChild(el("div", "plan-item-target", sub));
    main.addEventListener("click", toggle);
  }
  row.appendChild(main);

  const logBtn = el("button", "plan-log-btn", `Log set ${todaysSets.length + 1}`);
  logBtn.type = "button";
  logBtn.addEventListener("click", () => openSheet({ exercise: name, planEx: { reps }, rowKey: key, date }));
  row.appendChild(logBtn);
  item.appendChild(row);

  if (todaysSets.length) {
    const today = el("div", "plan-today");
    todaysSets.forEach((set, i) => {
      const chip = el("button", "today-set", `${i + 1}. ${formatSet(set)}`);
      chip.type = "button";
      chip.title = "Edit this set";
      if (set.dropSet) chip.appendChild(el("span", "ds", "DS"));
      if (set.superset) chip.appendChild(el("span", "ds ss", "SS"));
      chip.addEventListener("click", () => startEdit(set.id));
      today.appendChild(chip);
    });
    item.appendChild(today);
  }

  if (expanded) {
    if (cue) item.appendChild(el("div", "plan-item-cue", cue));
    item.appendChild(renderPreviousSessions({ name }, date));
  }
  return item;
}

function renderPlanList() {
  renderChallenges();
  if (typeof renderReviewBanner === "function") renderReviewBanner();
  if (typeof renderExercisesPage === "function") renderExercisesPage();
  planList.innerHTML = "";
  (plan[selectedDay] || []).forEach((planEx) => {
    planList.appendChild(
      exerciseItem({
        key: planEx.name,
        name: planEx.name,
        sub: `${planEx.sets} sets × ${planEx.reps} reps`,
        cue: planEx.cue,
        reps: planEx.reps,
      })
    );
  });
}

// --- Challenges ---
// A challenge runs for a set number of days from its start date. Each day
// you do one exercise from every group (e.g. one bicep, one tricep); a day
// counts as done once every group has at least one set logged that day.
// Stored at users/{uid}/challenges so they sync across devices.
let challenges = [];
let challengesError = "";
const challengeViewDate = new Map(); // challengeId -> date being looked at (default today)

function isoFromDate(d) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function addDaysISO(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  return isoFromDate(new Date(y, m - 1, d + n));
}

function daysBetweenISO(a, b) {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000);
}

function exercisesByDate() {
  const map = new Map();
  entries.forEach((e) => {
    if (!map.has(e.date)) map.set(e.date, new Set());
    map.get(e.date).add(e.exercise.toLowerCase());
  });
  return map;
}

function challengeDayDone(challenge, date, byDate) {
  const done = byDate.get(date);
  return !!done && challenge.slots.every((slot) => slot.exercises.some((x) => done.has(x.toLowerCase())));
}

function challengeStatus(challenge, byDate) {
  const today = todayISO();
  const total = challenge.days;
  const end = addDaysISO(challenge.startDate, total - 1);
  const dots = [];
  let doneDays = 0;
  for (let i = 0; i < total; i++) {
    const date = addDaysISO(challenge.startDate, i);
    const done = challengeDayDone(challenge, date, byDate);
    if (done) doneDays++;
    let state = "future";
    if (done) state = "done";
    else if (date === today) state = "today";
    else if (date < today) state = "missed";
    dots.push({ date, state, today: date === today });
  }
  // Streak: consecutive done days up to today (today still counts as open).
  let streak = 0;
  let cursor = challengeDayDone(challenge, today, byDate) ? today : addDaysISO(today, -1);
  while (cursor >= challenge.startDate && cursor <= end && challengeDayDone(challenge, cursor, byDate)) {
    streak++;
    cursor = addDaysISO(cursor, -1);
  }
  return {
    dots,
    doneDays,
    streak,
    dayNo: daysBetweenISO(challenge.startDate, today) + 1,
    notStarted: today < challenge.startDate,
    finished: today > end,
    todayDone: challengeDayDone(challenge, today, byDate),
  };
}

// Which exercise a group shows on a given day: the one you picked for that
// day, else whatever you logged that day, else rotate through the group by
// challenge day (day 1 = first exercise, day 2 = second, ...).
function slotExerciseFor(challenge, slotIndex, date) {
  const slot = challenge.slots[slotIndex];
  const picked = challenge.picks && challenge.picks[date] && challenge.picks[date][slotIndex];
  if (picked && slot.exercises.includes(picked)) return picked;
  const logged = slot.exercises.find((x) => setsOn(x, date).length);
  if (logged) return logged;
  const dayIndex = Math.max(0, daysBetweenISO(challenge.startDate, date));
  return slot.exercises[dayIndex % slot.exercises.length];
}

async function saveSlotPick(challenge, slotIndex, date, exercise) {
  const picks = { ...(challenge.picks || {}) };
  const day = challenge.slots.map((_, i) => slotExerciseFor(challenge, i, date));
  day[slotIndex] = exercise;
  picks[date] = day;
  challenge.picks = picks; // show it straight away; the snapshot confirms
  renderPlanList();
  try {
    await challengesCollection().doc(challenge.id).update({ picks });
  } catch (err) {
    alert("Could not save your pick: " + err.message);
  }
}

function challengeSwitch(challenge) {
  const label = el("label", "switch");
  label.title = challenge.active ? "Hide from Today's Plan" : "Show on Today's Plan";
  const input = el("input");
  input.type = "checkbox";
  input.checked = !!challenge.active;
  input.setAttribute("aria-label", `Show ${challenge.name} on Today's Plan`);
  input.addEventListener("change", async () => {
    try {
      await challengesCollection().doc(challenge.id).update({ active: input.checked });
    } catch (err) {
      input.checked = !input.checked;
      alert("Could not update challenge: " + err.message);
    }
  });
  label.appendChild(input);
  label.appendChild(el("span", "switch-track"));
  return label;
}

function renderChallengeCard(challenge, byDate) {
  const status = challengeStatus(challenge, byDate);
  const card = el("div", "challenge-card");

  const head = el("div", "challenge-head");
  const titleWrap = el("div", "challenge-title");
  titleWrap.appendChild(el("span", "challenge-kicker", "Challenge"));
  titleWrap.appendChild(el("span", "challenge-name", challenge.name));
  titleWrap.appendChild(el("span", "challenge-meta", challengeMeta(challenge, status)));
  head.appendChild(titleWrap);
  card.appendChild(head);

  const today = todayISO();
  const end = addDaysISO(challenge.startDate, challenge.days - 1);
  let viewDate = challengeViewDate.get(challenge.id) || today;
  if (viewDate < challenge.startDate || viewDate > end || viewDate > today) viewDate = today;

  const dots = el("div", "challenge-dots");
  dots.setAttribute("aria-label", `${status.doneDays} of ${challenge.days} days done`);
  status.dots.forEach((d, i) => {
    const dot = el("button", `cdot ${d.state}` + (d.today ? " is-today" : "") + (d.date === viewDate ? " is-selected" : ""));
    dot.type = "button";
    const label = `Day ${i + 1}, ${formatShortDate(d.date)}${d.state === "done" ? ", done" : d.state === "missed" ? ", missed" : ""}`;
    dot.title = label;
    dot.setAttribute("aria-label", label);
    if (d.state === "future") dot.disabled = true;
    else
      dot.addEventListener("click", () => {
        challengeViewDate.set(challenge.id, d.date);
        expandedExercise = null;
        renderPlanList();
      });
    dots.appendChild(dot);
  });
  card.appendChild(dots);

  const inRange = viewDate >= challenge.startDate && viewDate <= end;
  if (!inRange) return card;

  const viewDayNo = daysBetweenISO(challenge.startDate, viewDate) + 1;
  if (viewDate !== today) {
    const bar = el("div", "challenge-viewing");
    bar.appendChild(el("span", null, `Day ${viewDayNo} · ${formatDateLabel(viewDate)}`));
    const back = el("button", "link-btn", "Back to today");
    back.type = "button";
    back.addEventListener("click", () => {
      challengeViewDate.delete(challenge.id);
      expandedExercise = null;
      renderPlanList();
    });
    bar.appendChild(back);
    card.appendChild(bar);
  }

  const list = el("div", "plan-list");
  challenge.slots.forEach((slot, i) => {
    const name = slotExerciseFor(challenge, i, viewDate);
    const select = el("select", "slot-select");
    select.setAttribute("aria-label", `${slot.label} exercise`);
    slot.exercises.forEach((x) => select.appendChild(new Option(x, x)));
    select.value = name;
    select.addEventListener("change", () => saveSlotPick(challenge, i, viewDate, select.value));
    const [last] = sessionsForExercise(name).filter((s) => s.date < viewDate);
    const sub = last
      ? `Last: ${setLabel(last.sets.reduce((b, s) => (s.weight > b.weight ? s : b), last.sets[0]))} · ${formatShortDate(last.date)} ›`
      : "No sets yet ›";
    list.appendChild(
      exerciseItem({ key: `challenge:${challenge.id}:${i}:${viewDate}:${name}`, name, sub, select, label: slot.label, date: viewDate })
    );
  });
  card.appendChild(list);
  if (challengeDayDone(challenge, viewDate, byDate)) card.appendChild(el("div", "challenge-done", `✓ Day ${viewDayNo} done`));
  return card;
}

function challengeMeta(challenge, status) {
  if (status.notStarted) return `Starts ${formatDateLabel(challenge.startDate)}`;
  if (status.finished) return `Finished · ${status.doneDays}/${challenge.days} days`;
  return `Day ${status.dayNo} of ${challenge.days}` + (status.streak > 1 ? ` · ${status.streak}-day streak` : "");
}

function sortedChallenges() {
  return challenges.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

function renderChallenges() {
  challengeArea.innerHTML = "";
  if (challengesError) {
    challengeArea.appendChild(el("p", "challenge-error", challengesError));
    challengeArea.hidden = false;
    return;
  }
  const byDate = exercisesByDate();
  sortedChallenges()
    .filter((c) => c.active)
    .forEach((c) => challengeArea.appendChild(renderChallengeCard(c, byDate)));
  challengeArea.hidden = !challengeArea.children.length;
  if (!menuSheet.hidden) renderMenuChallenges();
}

// --- Menu: challenges live here so they can't be switched off or edited
// by an accidental tap mid-workout. ---
function renderMenuChallenges() {
  menuChallengeList.innerHTML = "";
  if (challengesError) {
    menuChallengeList.appendChild(el("p", "challenge-error", challengesError));
    return;
  }
  if (!challenges.length) {
    menuChallengeList.appendChild(el("p", "menu-empty", "No challenges yet."));
    return;
  }
  const byDate = exercisesByDate();
  sortedChallenges().forEach((c) => {
    const row = el("div", "menu-row");
    const info = el("div", "menu-row-info");
    info.appendChild(el("div", "menu-row-name", c.name));
    info.appendChild(
      el("div", "menu-row-meta", challengeMeta(c, challengeStatus(c, byDate)) + (c.active ? "" : " · hidden"))
    );
    row.appendChild(info);
    const edit = el("button", "icon-btn", "Edit");
    edit.type = "button";
    edit.addEventListener("click", () => {
      closeMenu();
      openChallengeSheet(c);
    });
    row.appendChild(edit);
    row.appendChild(challengeSwitch(c));
    menuChallengeList.appendChild(row);
  });
}

function openMenu() {
  renderMenuChallenges();
  if (typeof renderMenuReviews === "function") renderMenuReviews();
  menuSheet.hidden = false;
  document.body.classList.add("sheet-open");
}

function closeMenu() {
  menuSheet.hidden = true;
  document.body.classList.remove("sheet-open");
}

document.getElementById("menuBtn").addEventListener("click", openMenu);
document.getElementById("menuCloseBtn").addEventListener("click", closeMenu);
menuSheet.addEventListener("click", (ev) => {
  if (ev.target === menuSheet) closeMenu();
});
document.getElementById("menuNewChallengeBtn").addEventListener("click", () => {
  closeMenu();
  openChallengeSheet(null);
});

// --- Challenge editor ---
let editingChallenge = null;
let draftSlots = [];

const ARMS_TEMPLATE = [
  { label: "Bicep", exercises: ["Bayesian Curls / Seated Dumbbell Curl", "Hammer Curls"] },
  { label: "Tricep", exercises: ["Overhead Tricep Extension", "Tricep Extension"] },
];

function openChallengeSheet(challenge) {
  editingChallenge = challenge;
  challengeSheetTitle.textContent = challenge ? "Edit challenge" : "New challenge";
  challengeName.value = challenge ? challenge.name : "30-Day Arms";
  challengeDays.value = challenge ? challenge.days : 30;
  challengeStart.value = challenge ? challenge.startDate : todayISO();
  draftSlots = JSON.parse(JSON.stringify(challenge ? challenge.slots : ARMS_TEMPLATE));
  challengeSaveBtn.textContent = challenge ? "Save changes" : "Start challenge";
  challengeDeleteBtn.hidden = !challenge;
  challengeError.hidden = true;
  renderSlotEditor();
  challengeSheet.hidden = false;
  document.body.classList.add("sheet-open");
}

function closeChallengeSheet() {
  challengeSheet.hidden = true;
  document.body.classList.remove("sheet-open");
  editingChallenge = null;
}

function renderSlotEditor() {
  challengeError.hidden = true;
  slotList.innerHTML = "";
  draftSlots.forEach((slot, i) => {
    const box = el("div", "slot-edit");
    const top = el("div", "slot-edit-top");
    const labelInput = el("input", "slot-edit-label");
    labelInput.value = slot.label;
    labelInput.placeholder = "Group name, e.g. Bicep";
    labelInput.setAttribute("aria-label", "Group name");
    labelInput.addEventListener("input", () => {
      slot.label = labelInput.value;
    });
    top.appendChild(labelInput);
    if (draftSlots.length > 1) {
      const remove = el("button", "slot-edit-remove", "Remove");
      remove.type = "button";
      remove.addEventListener("click", () => {
        draftSlots.splice(i, 1);
        renderSlotEditor();
      });
      top.appendChild(remove);
    }
    box.appendChild(top);

    const chips = el("div", "slot-chips");
    slot.exercises.forEach((x, j) => {
      const chip = el("span", "slot-chip", x);
      const del = el("button", "slot-chip-x", "×");
      del.type = "button";
      del.setAttribute("aria-label", `Remove ${x}`);
      del.addEventListener("click", () => {
        slot.exercises.splice(j, 1);
        renderSlotEditor();
      });
      chip.appendChild(del);
      chips.appendChild(chip);
    });
    box.appendChild(chips);

    const addRow = el("div", "slot-add");
    const input = el("input");
    input.setAttribute("list", "exerciseList");
    input.placeholder = "Add an exercise you've logged…";
    input.setAttribute("aria-label", `Add exercise to ${slot.label || "group"}`);
    const addBtn = el("button", "icon-btn", "Add");
    addBtn.type = "button";
    const add = () => {
      const raw = input.value.trim();
      if (!raw) return;
      const exact = uniqueExerciseNames().find((n) => n.toLowerCase() === raw.toLowerCase()) || raw;
      if (!slot.exercises.some((x) => x.toLowerCase() === exact.toLowerCase())) slot.exercises.push(exact);
      renderSlotEditor();
    };
    addBtn.addEventListener("click", add);
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        add();
      }
    });
    addRow.appendChild(input);
    addRow.appendChild(addBtn);
    box.appendChild(addRow);
    slotList.appendChild(box);
  });
}

addSlotBtn.addEventListener("click", () => {
  draftSlots.push({ label: "", exercises: [] });
  renderSlotEditor();
  const inputs = slotList.querySelectorAll(".slot-edit-label");
  inputs[inputs.length - 1].focus();
});

challengeForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const slots = draftSlots
    .map((s) => ({ label: s.label.trim(), exercises: s.exercises.slice() }))
    .filter((s) => s.label || s.exercises.length);
  const problem = !challengeName.value.trim()
    ? "Give the challenge a name."
    : !(Number(challengeDays.value) >= 1)
      ? "Set how many days it runs."
      : !slots.length
        ? "Add at least one group of exercises."
        : slots.some((s) => !s.label)
          ? "Give every group a name."
          : slots.some((s) => !s.exercises.length)
            ? `Add at least one exercise to ${slots.find((s) => !s.exercises.length).label}.`
            : "";
  if (problem) {
    challengeError.textContent = problem;
    challengeError.hidden = false;
    return;
  }
  const data = {
    name: challengeName.value.trim(),
    days: Math.round(Number(challengeDays.value)),
    startDate: challengeStart.value || todayISO(),
    slots,
  };
  challengeSaveBtn.disabled = true;
  try {
    if (editingChallenge) {
      await challengesCollection().doc(editingChallenge.id).update(data);
      showToast("Challenge updated");
    } else {
      await challengesCollection().add({ ...data, active: true, createdAt: Date.now() });
      showToast(`${data.name} started`);
    }
    closeChallengeSheet();
  } catch (err) {
    challengeError.textContent = "Could not save: " + err.message;
    challengeError.hidden = false;
  } finally {
    challengeSaveBtn.disabled = false;
  }
});

challengeDeleteBtn.addEventListener("click", async () => {
  if (!editingChallenge) return;
  if (!confirm(`Delete "${editingChallenge.name}"? Your logged sets stay in your history.`)) return;
  try {
    await challengesCollection().doc(editingChallenge.id).delete();
    closeChallengeSheet();
    showToast("Challenge deleted");
  } catch (err) {
    alert("Could not delete challenge: " + err.message);
  }
});
document.getElementById("challengeCloseBtn").addEventListener("click", closeChallengeSheet);
challengeSheet.addEventListener("click", (ev) => {
  if (ev.target === challengeSheet) closeChallengeSheet();
});

// --- Set sheet (log or edit one set) ---
let sheetState = null; // { exercise, planEx, entry, rowKey, date }

function lastSetFor(name, date = todayISO()) {
  const sameDay = setsOn(name, date);
  if (sameDay.length) return sameDay[sameDay.length - 1];
  const [last] = sessionsForExercise(name).filter((s) => s.date < date);
  const [any] = sessionsForExercise(name);
  const session = last || any;
  return session ? session.sets[session.sets.length - 1] : null;
}

function openSheet({ exercise = "", planEx = null, entry = null, rowKey = null, date = todayISO() }) {
  sheetState = { exercise, planEx, entry, rowKey, date };
  const askName = !entry && !exercise;
  sheetExerciseField.hidden = !askName && !entry;
  sheetExercise.value = entry ? entry.exercise : "";
  sheetDeleteBtn.hidden = !entry;
  sheetSaveBtn.textContent = entry ? "Save changes" : "Save set";

  if (entry) {
    sheetTitle.textContent = entry.exercise;
    sheetSub.textContent = `Editing a set · ${formatDateLabel(entry.date)}${entry.gym ? ` · ${entry.gym}` : ""}`;
    sheetWeight.value = entry.weight || "";
    sheetReps.value = entry.reps;
    sheetDropSet.checked = !!entry.dropSet;
    sheetSuperset.checked = !!entry.superset;
    sheetLast.textContent = "";
  } else {
    fillSheetForExercise(exercise, planEx, date);
  }
  setSheet.hidden = false;
  document.body.classList.add("sheet-open");
  if (askName) sheetExercise.focus();
}

function fillSheetForExercise(exercise, planEx, date = todayISO()) {
  const setNo = exercise ? setsOn(exercise, date).length + 1 : 1;
  sheetTitle.textContent = exercise || "Log a different exercise";
  sheetSub.textContent =
    `Set ${setNo}` + (date !== todayISO() ? ` · ${formatDateLabel(date)}` : "") + (currentGym ? ` · ${currentGym}` : "");
  const last = exercise ? lastSetFor(exercise, date) : null;
  sheetWeight.value = last && last.weight ? last.weight : "";
  sheetReps.value = last ? last.reps : planEx ? parseRepsLow(planEx.reps) : 10;
  sheetDropSet.checked = false;
  sheetSuperset.checked = false;
  sheetLast.textContent = last
    ? `Last time: ${setLabel(last)} · ${formatDateLabel(last.date)}${last.gym && last.gym !== currentGym ? ` · ${last.gym}` : ""}`
    : exercise
      ? "First time logging this here."
      : "";
}

function closeSheet() {
  setSheet.hidden = true;
  document.body.classList.remove("sheet-open");
  sheetState = null;
}

function startEdit(id) {
  const entry = entries.find((e) => e.id === id);
  if (entry) openSheet({ entry });
}

let toastTimer = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2200);
}

// --- Firestore-backed entry storage ---
// Entries live at users/{uid}/entries/{entryId}. A real-time listener keeps
// the in-memory `entries` array (and the whole UI) in sync across devices.

function entriesCollection() {
  return firebase.firestore().collection("users").doc(currentUser.uid).collection("entries");
}

function challengesCollection() {
  return firebase.firestore().collection("users").doc(currentUser.uid).collection("challenges");
}

let unsubscribeChallenges = null;
let unsubscribePlan = null;
let unsubscribeEquipment = null;

function equipmentDoc() {
  return firebase.firestore().collection("users").doc(currentUser.uid).collection("plan").doc("equipment");
}

function subscribeToEquipment() {
  unsubscribeEquipment = equipmentDoc().onSnapshot(
    (snap) => {
      const data = (snap.exists && snap.data()) || {};
      exerciseEquipment = data.exercises || {};
      exerciseCategories = data.categories || {};
      notDuplicatePairs = data.notDuplicates || [];
      renderPlanList();
      if (progressSelect.value) renderProgress();
      renderHistory();
      if (typeof renderExercisesPage === "function") renderExercisesPage();
    },
    (err) => console.error("Failed to sync exercise types:", err)
  );
}

function planDoc() {
  return firebase.firestore().collection("users").doc(currentUser.uid).collection("plan").doc("current");
}

function applyPlan(days) {
  const next = JSON.parse(JSON.stringify(WORKOUT_PLAN));
  if (days) planDays.forEach((d) => Array.isArray(days[d]) && (next[d] = days[d]));
  plan = next;
  EXERCISE_DAY_INDEX = buildDayIndex();
  renderPlanList();
  if (progressSelect.value) renderProgress();
}

function subscribeToPlan() {
  unsubscribePlan = planDoc().onSnapshot(
    (snap) => applyPlan(snap.exists ? snap.data().days : null),
    (err) => console.error("Failed to sync plan:", err)
  );
}

function subscribeToChallenges() {
  unsubscribeChallenges = challengesCollection().onSnapshot(
    (snapshot) => {
      challenges = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      challengesError = "";
      renderPlanList();
    },
    (err) => {
      console.error("Failed to sync challenges:", err);
      challengesError =
        err.code === "permission-denied"
          ? "Challenges need a one-time update to your Firebase rules (see README, step 3)."
          : "Could not load challenges: " + err.message;
      renderPlanList();
    }
  );
}

function subscribeToEntries() {
  unsubscribeEntries = entriesCollection().onSnapshot(
    (snapshot) => {
      entries = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      if (needsAutoDaySuggestion) {
        needsAutoDaySuggestion = false;
        const suggested = suggestNextDay();
        if (suggested) {
          selectedDay = suggested;
          saveDayChoice(selectedDay);
          renderDayTabs();
        }
      }
      renderExerciseDatalist();
      renderGymSelect();
      renderHistory();
      renderPlanList();
      renderProgressSelect();
      renderProgress();
    },
    (err) => {
      console.error("Failed to sync entries:", err);
    }
  );
}

async function addEntry(data) {
  await entriesCollection().add({ ...data, createdAt: Date.now() });
}

async function updateEntry(id, data) {
  await entriesCollection().doc(id).update(data);
}

async function deleteEntry(id) {
  if (!confirm("Delete this set?")) return;
  closeSheet();
  try {
    await entriesCollection().doc(id).delete();
  } catch (err) {
    alert("Could not delete entry: " + err.message);
  }
}

setForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  if (!sheetState) return;
  const { entry, rowKey } = sheetState;
  const exercise = entry ? sheetExercise.value.trim() || entry.exercise : sheetState.exercise || sheetExercise.value.trim();
  if (!exercise) {
    sheetExercise.focus();
    return;
  }
  const reps = Number(sheetReps.value);
  if (!reps || reps < 1) {
    sheetReps.focus();
    return;
  }
  const data = {
    weight: sheetWeight.value ? Number(sheetWeight.value) : 0,
    reps,
    dropSet: sheetDropSet.checked,
    superset: sheetSuperset.checked,
  };
  sheetSaveBtn.disabled = true;
  try {
    if (entry) {
      const exact = uniqueExerciseNames().find((n) => n.toLowerCase() === exercise.toLowerCase()) || exercise;
      await updateEntry(entry.id, { ...data, exercise: exact });
      showToast("Set updated");
    } else {
      const date = sheetState.date || todayISO();
      const setNo = setsOn(exercise, date).length + 1;
      await addEntry({ ...data, exercise, gym: currentGym, unit: "kg", date, notes: "" });
      showToast(`Set ${setNo} saved · ${exercise}`);
      if (rowKey) expandedExercise = rowKey;
    }
    closeSheet();
  } catch (err) {
    alert("Could not save set: " + err.message);
  } finally {
    sheetSaveBtn.disabled = false;
  }
});

document.querySelectorAll(".step-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.target);
    const step = Number(btn.dataset.step);
    const min = Number(input.min) || 0;
    const next = Math.max(min, Math.round(((Number(input.value) || 0) + step) * 100) / 100);
    input.value = next;
  });
});

sheetExercise.addEventListener("change", () => {
  const name = sheetExercise.value.trim();
  const exact = uniqueExerciseNames().find((n) => n.toLowerCase() === name.toLowerCase());
  if (exact) {
    sheetExercise.value = exact;
    if (sheetState && sheetState.entry) return; // editing: just rename the set
    fillSheetForExercise(exact, null, sheetState ? sheetState.date : todayISO());
    sheetTitle.textContent = "Log a different exercise";
  }
});

sheetDeleteBtn.addEventListener("click", () => {
  if (sheetState && sheetState.entry) deleteEntry(sheetState.entry.id);
});
document.getElementById("sheetCloseBtn").addEventListener("click", closeSheet);
setSheet.addEventListener("click", (ev) => {
  if (ev.target === setSheet) closeSheet();
});
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && !setSheet.hidden) closeSheet();
  else if (ev.key === "Escape" && !challengeSheet.hidden) closeChallengeSheet();
  else if (ev.key === "Escape" && !menuSheet.hidden) closeMenu();
  else if (ev.key === "Escape" && !planSheet.hidden) closePlanSheet();
});
otherExerciseBtn.addEventListener("click", () => openSheet({}));

historyMoreBtn.addEventListener("click", () => {
  historyShown += HISTORY_PAGE;
  renderHistory();
});

filterInput.addEventListener("input", () => {
  historyShown = HISTORY_PAGE;
  filterText = filterInput.value.trim();
  renderHistory();
});

document.getElementById("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(entries, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `workout-log-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("importInput").addEventListener("change", async (ev) => {
  const file = ev.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const imported = JSON.parse(text);
    if (!Array.isArray(imported)) throw new Error("Invalid format");

    const items = imported.filter((item) => item && item.exercise && item.date);
    const collection = entriesCollection();
    // Firestore rejects batches over 500 writes, so commit in chunks.
    const CHUNK = 400;
    let added = 0;
    try {
      for (let i = 0; i < items.length; i += CHUNK) {
        const batch = firebase.firestore().batch();
        items.slice(i, i + CHUNK).forEach((item) => {
          batch.set(collection.doc(), {
            exercise: item.exercise,
            gym: item.gym || "",
            reps: Number(item.reps) || 1,
            weight: Number(item.weight) || 0,
            unit: item.unit === "lb" ? "lb" : "kg",
            date: item.date,
            notes: item.notes || "",
            dropSet: !!item.dropSet,
            createdAt: item.createdAt || Date.now(),
            importId: item.importId || "",
          });
        });
        await batch.commit();
        added += Math.min(CHUNK, items.length - i);
      }
    } catch (err) {
      throw new Error(`${err.message} (${added} of ${items.length} entries were saved before this failed)`);
    }
    alert(`Imported ${added} entr${added === 1 ? "y" : "ies"}.`);
  } catch (err) {
    alert("Could not import file: " + err.message);
  } finally {
    ev.target.value = "";
  }
});

// Removes exactly the entries a previous import created, by matching each
// line of the same file -- so sets logged by hand are never touched.
function importKey(item) {
  return [item.importId || "", item.createdAt, item.exercise, item.date, Number(item.weight) || 0, Number(item.reps) || 1].join("|");
}

document.getElementById("removeImportInput").addEventListener("change", async (ev) => {
  const file = ev.target.files[0];
  if (!file) return;
  try {
    const imported = JSON.parse(await file.text());
    if (!Array.isArray(imported)) throw new Error("Invalid format");
    const keys = new Set(imported.filter((i) => i && i.exercise && i.date && i.createdAt).map(importKey));
    const matches = entries.filter((e) => keys.has(importKey(e)));
    if (matches.length === 0) {
      alert("No entries from this file were found, so nothing was removed.");
      return;
    }
    if (!confirm(`Remove ${matches.length} entries that came from "${file.name}"? This can't be undone.`)) return;
    const collection = entriesCollection();
    const CHUNK = 400;
    let removed = 0;
    try {
      for (let i = 0; i < matches.length; i += CHUNK) {
        const batch = firebase.firestore().batch();
        matches.slice(i, i + CHUNK).forEach((e) => batch.delete(collection.doc(e.id)));
        await batch.commit();
        removed += Math.min(CHUNK, matches.length - i);
      }
    } catch (err) {
      throw new Error(`${err.message} (${removed} of ${matches.length} entries were removed before this failed)`);
    }
    alert(`Removed ${removed} entr${removed === 1 ? "y" : "ies"}.`);
  } catch (err) {
    alert("Could not remove import: " + err.message);
  } finally {
    ev.target.value = "";
  }
});

// --- Plan editor (Menu -> Edit plan) ---
// Works on a draft copy; nothing changes until you tap Save plan.
let planDraft = null;
let planEditDay = planDays[0];
let planEditOpen = -1; // index of the exercise whose fields are open

function openPlanSheet() {
  planDraft = JSON.parse(JSON.stringify(plan));
  planDays.forEach((d) => (planDraft[d] || []).forEach((ex) => (ex.machine = isMachineExercise(ex.name))));
  planEditDay = selectedDay;
  planEditOpen = -1;
  renderPlanEditor();
  planSheet.hidden = false;
  document.body.classList.add("sheet-open");
}

function closePlanSheet() {
  planSheet.hidden = true;
  document.body.classList.remove("sheet-open");
  planDraft = null;
}

function planFieldsFor(ex) {
  const box = el("div", "plan-edit-fields");
  const field = (labelText, input) => {
    const wrap = el("label", "field");
    wrap.appendChild(el("span", "plan-edit-label", labelText));
    wrap.appendChild(input);
    return wrap;
  };
  const name = el("input");
  name.value = ex.name;
  name.setAttribute("list", "exerciseList");
  name.placeholder = "Exercise name";
  name.addEventListener("input", () => {
    ex.name = name.value;
  });
  name.addEventListener("change", () => {
    const exact = uniqueExerciseNames().find((n) => n.toLowerCase() === name.value.trim().toLowerCase());
    ex.name = exact || name.value.trim();
    name.value = ex.name;
    if (exact && name.dataset.auto !== "done") {
      // Picking a logged machine/cable exercise sets the toggle for you.
      ex.machine = isMachineExercise(exact);
      name.dataset.auto = "done";
      renderPlanEditor();
    }
  });
  box.appendChild(field("Exercise", name));

  const row = el("div", "field-row two");
  const sets = el("input");
  sets.type = "number";
  sets.min = "1";
  sets.inputMode = "numeric";
  sets.value = ex.sets;
  sets.addEventListener("input", () => {
    ex.sets = Number(sets.value) || 1;
  });
  row.appendChild(field("Sets", sets));
  const reps = el("input");
  reps.value = ex.reps;
  reps.placeholder = "e.g. 8-12";
  reps.addEventListener("input", () => {
    ex.reps = reps.value.trim();
  });
  row.appendChild(field("Reps", reps));
  box.appendChild(row);

  const cue = el("input");
  cue.value = ex.cue || "";
  cue.placeholder = "Form cue (optional)";
  cue.addEventListener("input", () => {
    ex.cue = cue.value;
  });
  box.appendChild(field("Cue", cue));

  const machine = el("label", "checkbox-field");
  const cb = el("input");
  cb.type = "checkbox";
  cb.checked = !!ex.machine;
  cb.addEventListener("change", () => {
    ex.machine = cb.checked;
  });
  machine.appendChild(cb);
  machine.appendChild(document.createTextNode("Machine or cable (history only from the same gym)"));
  box.appendChild(machine);
  return box;
}

function renderPlanEditor() {
  planEditTabs.innerHTML = "";
  planDays.forEach((day) => {
    const tab = el("button", "day-tab" + (day === planEditDay ? " active" : ""), day);
    tab.type = "button";
    tab.addEventListener("click", () => {
      planEditDay = day;
      planEditOpen = -1;
      renderPlanEditor();
    });
    planEditTabs.appendChild(tab);
  });

  planEditList.innerHTML = "";
  const list = planDraft[planEditDay];
  if (!list.length) planEditList.appendChild(el("p", "menu-empty", "No exercises on this day yet."));
  list.forEach((ex, i) => {
    const row = el("div", "plan-edit-row" + (i === planEditOpen ? " open" : ""));
    const top = el("div", "plan-edit-top");
    const info = el("button", "plan-edit-info");
    info.type = "button";
    info.appendChild(el("span", "plan-edit-name", ex.name || "New exercise"));
    info.appendChild(el("span", "plan-edit-sub", `${ex.sets} × ${ex.reps || "?"}${ex.machine ? " · machine" : ""}`));
    info.addEventListener("click", () => {
      planEditOpen = planEditOpen === i ? -1 : i;
      renderPlanEditor();
    });
    top.appendChild(info);
    const move = (to) => {
      const [item] = list.splice(i, 1);
      list.splice(to, 0, item);
      planEditOpen = planEditOpen === i ? to : -1;
      renderPlanEditor();
    };
    [
      ["↑", "Move up", i > 0, () => move(i - 1)],
      ["↓", "Move down", i < list.length - 1, () => move(i + 1)],
      ["×", "Remove", true, () => {
        if (!confirm(`Remove ${ex.name || "this exercise"} from ${planEditDay}? Your logged sets stay in your history.`)) return;
        list.splice(i, 1);
        planEditOpen = -1;
        renderPlanEditor();
      }],
    ].forEach(([text, label, enabled, fn]) => {
      const b = el("button", "plan-edit-btn", text);
      b.type = "button";
      b.setAttribute("aria-label", `${label} ${ex.name}`);
      b.disabled = !enabled;
      b.addEventListener("click", fn);
      top.appendChild(b);
    });
    row.appendChild(top);
    if (i === planEditOpen) row.appendChild(planFieldsFor(ex));
    planEditList.appendChild(row);
  });
}

document.getElementById("planAddExBtn").addEventListener("click", () => {
  planDraft[planEditDay].push({ name: "", sets: 3, reps: "8-12", cue: "" });
  planEditOpen = planDraft[planEditDay].length - 1;
  renderPlanEditor();
  const inputs = planEditList.querySelectorAll(".plan-edit-row.open input");
  if (inputs[0]) inputs[0].focus();
});

document.getElementById("planForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const days = {};
  for (const day of planDays) {
    days[day] = planDraft[day]
      .map((ex) => ({
        name: ex.name.trim(),
        sets: Math.max(1, Math.round(Number(ex.sets) || 1)),
        reps: String(ex.reps || "").trim() || "10",
        cue: (ex.cue || "").trim(),
        machine: !!ex.machine,
      }))
      .filter((ex) => ex.name);
  }
  const saveBtn = document.getElementById("planSaveBtn");
  saveBtn.disabled = true;
  try {
    await planDoc().set({ days, updatedAt: Date.now() });
    // Keep any choice made on Menu > Exercises in step with the plan's toggle.
    const equipment = { ...exerciseEquipment };
    let changed = false;
    planDays.forEach((d) =>
      days[d].forEach((ex) => {
        const key = ex.name.toLowerCase();
        const want = ex.machine ? "machine" : "free";
        if (equipment[key] && equipment[key] !== want) {
          equipment[key] = want;
          changed = true;
        }
      })
    );
    if (changed) {
      exerciseEquipment = equipment;
      await equipmentDoc().set(exerciseInfoPayload());
    }
    applyPlan(days);
    closePlanSheet();
    showToast("Plan saved");
  } catch (err) {
    alert("Could not save plan: " + err.message);
  } finally {
    saveBtn.disabled = false;
  }
});

document.getElementById("planResetBtn").addEventListener("click", () => {
  if (!confirm(`Put ${planEditDay} back to the original plan? (Not saved until you tap Save plan.)`)) return;
  planDraft[planEditDay] = JSON.parse(JSON.stringify(WORKOUT_PLAN[planEditDay]));
  planEditOpen = -1;
  renderPlanEditor();
});
document.getElementById("planCloseBtn").addEventListener("click", closePlanSheet);
planSheet.addEventListener("click", (ev) => {
  if (ev.target === planSheet) closePlanSheet();
});
document.getElementById("menuEditPlanBtn").addEventListener("click", () => {
  closeMenu();
  openPlanSheet();
});

// --- Updates ---
const updateBar = document.getElementById("updateBar");

function reloadApp() {
  // A fresh query string skips any cached copy of the page.
  location.replace(location.pathname + "?v=" + Date.now());
}

async function checkForUpdate() {
  try {
    const res = await fetch("version.json?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) return;
    const { version } = await res.json();
    updateBar.hidden = !version || version === APP_VERSION;
  } catch {
    // offline or not served over http: nothing to compare against
  }
}

updateBar.addEventListener("click", reloadApp);
document.getElementById("reloadAppBtn").addEventListener("click", reloadApp);
document.getElementById("appVersionText").textContent = `Version ${APP_VERSION}`;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") checkForUpdate();
});
checkForUpdate();

// --- Auth ---

function showAuthError(message) {
  authError.textContent = message;
  authError.hidden = !message;
}

authForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  showAuthError("");
  try {
    await firebase.auth().signInWithEmailAndPassword(authEmail.value.trim(), authPassword.value);
  } catch (err) {
    showAuthError(err.message);
  }
});

signUpBtn.addEventListener("click", async () => {
  showAuthError("");
  try {
    await firebase.auth().createUserWithEmailAndPassword(authEmail.value.trim(), authPassword.value);
  } catch (err) {
    showAuthError(err.message);
  }
});

forgotBtn.addEventListener("click", async () => {
  showAuthError("");
  const email = authEmail.value.trim();
  if (!email) {
    showAuthError("Enter your email above first.");
    return;
  }
  try {
    await firebase.auth().sendPasswordResetEmail(email);
    showAuthError("Password reset email sent.");
  } catch (err) {
    showAuthError(err.message);
  }
});

signOutBtn.addEventListener("click", () => {
  firebase.auth().signOut();
});

renderDayTabs();
renderGymSelect();
renderPlanList();

renderStopwatch();
if (stopwatchState.startedAt) startStopwatchTicking();

const isConfigured =
  typeof firebaseConfig !== "undefined" &&
  firebaseConfig.apiKey &&
  firebaseConfig.apiKey !== "YOUR_API_KEY";

if (isConfigured) {
  setupNotice.hidden = true;
  firebase.auth().onAuthStateChanged((user) => {
    currentUser = user;

    if (unsubscribeEntries) {
      unsubscribeEntries();
      unsubscribeEntries = null;
    }
    if (unsubscribeChallenges) {
      unsubscribeChallenges();
      unsubscribeChallenges = null;
    }
    if (unsubscribePlan) {
      unsubscribePlan();
      unsubscribePlan = null;
    }
    if (unsubscribeEquipment) {
      unsubscribeEquipment();
      unsubscribeEquipment = null;
    }
    challenges = [];
    exerciseEquipment = {};
    exerciseCategories = {};
    notDuplicatePairs = [];

    if (user) {
      authOverlay.hidden = true;
      appRoot.hidden = false;
      authForm.reset();
      entries = [];
      subscribeToEntries();
      subscribeToChallenges();
      subscribeToPlan();
      subscribeToEquipment();
    } else {
      appRoot.hidden = true;
      authOverlay.hidden = false;
    }
  });
} else {
  setupNotice.hidden = false;
  authOverlay.hidden = true;
  appRoot.hidden = true;
}
