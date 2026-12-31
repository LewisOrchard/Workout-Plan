// Menu > Exercises: every exercise you've logged or planned. Suggested
// duplicates sit at the top; the list can be sorted and grouped by muscle or
// plan day. Each exercise has a "Free weight" tick (free weights compare across
// gyms, machines only within one gym), a category, and a merge.
// Uses globals from app.js: entries, plan, planDays, challenges,
// exerciseEquipment, exerciseCategories, notDuplicatePairs, exerciseInfoPayload,
// isMachineExercise, entriesCollection, plans, planDocFor, challengesCollection,
// equipmentDoc, el, showToast, closeMenu, formatShortDate, readStorage, writeStorage.

const exercisesSheet = document.getElementById("exercisesSheet");
const exList = document.getElementById("exList");
const exDupes = document.getElementById("exDupes");
const exFilter = document.getElementById("exFilter");
const exSort = document.getElementById("exSort");
const exGroup = document.getElementById("exGroup");
const exPart = document.getElementById("exPart");
const EX_VIEW_KEY = "workout-log-exercise-view";
const CATEGORIES = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Forearms", "Legs", "Core", "Other"];
let exEditOpen = null; // name whose options panel is open
let exShowAllDupes = false;

{
  const view = readStorage(EX_VIEW_KEY, {});
  if (view.sort) exSort.value = view.sort;
  if (view.group) exGroup.value = view.group;
}

function exerciseSummary() {
  const byName = new Map();
  const get = (name) => {
    if (!byName.has(name)) byName.set(name, { name, sets: 0, last: "", days: [] });
    return byName.get(name);
  };
  entries.forEach((e) => {
    const x = get(e.exercise);
    x.sets += 1;
    if (e.date > x.last) x.last = e.date;
  });
  planDays.forEach((d) =>
    (plan[d] || []).forEach((ex) => {
      const x = get(ex.name);
      if (!x.days.includes(d)) x.days.push(d);
    })
  );
  // Exercises only in your other plans are listed too.
  plans.forEach((p) => p.dayOrder.forEach((d) => (p.days[d] || []).forEach((ex) => get(ex.name))));
  return [...byName.values()];
}

// --- Categories: guessed from the name until you pick one ---

function guessCategory(name) {
  const n = name.toLowerCase();
  const has = (re) => re.test(n);
  if (has(/crunch|plank|\bab\b|abs\b|hanging leg|leg raise|side swing|spinal|oblique|twist|sit ?up|woodchop/)) return "Core";
  if (has(/forearm|wrist|grip strength|farmer/)) return "Forearms";
  if (has(/squat|lunge|leg (press|ext|curl)|leg$|\brdl\b|romanian|hip thrust|glute|hamstring|calf|calves|quad|adduct|abduct|step ?up/)) return "Legs";
  if (has(/tricep|push ?down|skull|\bdips?\b|kickback|close grip|reverse grip ext|overhead ext|french press/)) return "Triceps";
  if (has(/lateral|shoulder|overhead press|\bohp\b|military|arnold|rear (delt|cable|fly)|face pull|upright row|front raise|delt/)) return "Shoulders";
  if (has(/chest|bench|incline|decline|\bfly|flye|pec|push ?up|dumbbell press|chest press/)) return "Chest";
  if (has(/row|pull ?down|pulldown|pull ?up|chin|\blat\b|lats\b|deadlift|shrug|v bar|back ext|pullover/)) return "Back";
  if (has(/curl|bicep|preacher|bayesian/)) return "Biceps";
  return "Other";
}

function categoryOf(name) {
  return exerciseCategories[name.toLowerCase()] || guessCategory(name);
}

// --- Duplicate suggestions ---

const SYNONYMS = {
  triceps: "tricep", biceps: "bicep", db: "dumbbell", dumbell: "dumbbell", dumbells: "dumbbell",
  ext: "extension", extentions: "extension", extention: "extension", flys: "fly", flyes: "fly", flies: "fly",
  pulldown: "pull down", pulldowns: "pull down", pushdown: "push down", pushdowns: "push down",
  lat: "lat", lats: "lat", bb: "barbell", ohp: "overhead press",
};
const FILLER = new Set(["the", "a", "of", "to", "and", "with", "on", "exercise"]);

function exTokens(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .flatMap((w) => (SYNONYMS[w] || w).split(" "))
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .filter((w) => w && !FILLER.has(w));
}

function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

// Why two names look like the same exercise, or null.
function duplicateReason(a, b) {
  const ta = exTokens(a);
  const tb = exTokens(b);
  const ca = [...ta].sort().join("");
  const cb = [...tb].sort().join("");
  if (ca === cb) return "Same words, written differently";
  const fa = ta.join("");
  const fb = tb.join("");
  if (fa.length >= 6 && editDistance(fa, fb) <= 2) return "Looks like a typo";
  const sa = new Set(ta);
  const sb = new Set(tb);
  const shared = [...sa].filter((w) => sb.has(w)).length;
  const union = new Set([...sa, ...sb]).size;
  if (union >= 3 && shared / union >= 0.75) return "Nearly the same words";
  // "Bayesian Curls / Seated Dumbbell Curl" also goes by each of its parts.
  const parts = (n) => (n.includes("/") ? n.split("/").map((p) => p.trim()).filter(Boolean) : []);
  for (const p of parts(a)) if (exTokens(p).sort().join("") === cb) return `"${b}" is one of its names`;
  for (const p of parts(b)) if (exTokens(p).sort().join("") === ca) return `"${a}" is one of its names`;
  return null;
}

const pairKey = (a, b) => [a.toLowerCase(), b.toLowerCase()].sort().join("|");

function duplicateSuggestions(list) {
  const dismissed = new Set(notDuplicatePairs);
  const out = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (dismissed.has(pairKey(a.name, b.name))) continue;
      const reason = duplicateReason(a.name, b.name);
      if (reason) out.push({ a: a.sets >= b.sets ? a : b, b: a.sets >= b.sets ? b : a, reason });
    }
  }
  // Surest matches first, then the ones with the most sets.
  const rank = (r) => (r.startsWith("Same") ? 0 : r.startsWith("Looks") ? 1 : r.startsWith("Nearly") ? 3 : 2);
  return out.sort((x, y) => rank(x.reason) - rank(y.reason) || y.a.sets + y.b.sets - (x.a.sets + x.b.sets));
}

// --- Saving ---

async function saveExerciseInfo(errorLabel) {
  try {
    await settle(equipmentDoc().set(exerciseInfoPayload()));
    return true;
  } catch (err) {
    alert(`Could not save ${errorLabel}: ${err.message}`);
    return false;
  }
}

async function setFreeWeight(name, free) {
  exerciseEquipment = { ...exerciseEquipment, [name.toLowerCase()]: free ? "free" : "machine" };
  if (await saveExerciseInfo("that"))
    showToast(`${name}: ${free ? "free weight, compares across gyms" : "machine, compares within one gym"}`);
}

async function setCategory(name, category) {
  exerciseCategories = { ...exerciseCategories, [name.toLowerCase()]: category };
  if (await saveExerciseInfo("the category")) showToast(`${name} moved to ${category}`);
  renderExercisesPage();
}

async function markNotDuplicate(a, b) {
  notDuplicatePairs = [...new Set([...notDuplicatePairs, pairKey(a, b)])];
  renderExercisesPage();
  await saveExerciseInfo("that");
}

// Renames every set, plan entry and challenge reference from one name to another.
async function mergeExercise(from, to) {
  const sets = entries.filter((e) => e.exercise === from);
  if (
    !confirm(
      `Rename ${sets.length} set${sets.length === 1 ? "" : "s"} of "${from}" to "${to}"?\n\nYour plan and challenges are updated too. This can't be undone.`
    )
  )
    return;
  try {
    const col = entriesCollection();
    for (let i = 0; i < sets.length; i += 400) {
      const batch = firebase.firestore().batch();
      sets.slice(i, i + 400).forEach((e) => batch.update(col.doc(e.id), { exercise: to }));
      await settle(batch.commit());
    }

    for (const p of plans) {
      let planChanged = false;
      const days = {};
      p.dayOrder.forEach((d) => {
        const list = p.days[d] || [];
        const hasTo = list.some((ex) => ex.name === to);
        days[d] = list
          .filter((ex) => !(ex.name === from && hasTo))
          .map((ex) => (ex.name === from ? { ...ex, name: to } : ex));
        if (list.some((ex) => ex.name === from)) planChanged = true;
      });
      if (planChanged) await settle(planDocFor(p.id).set({ name: p.name, dayOrder: p.dayOrder, days, updatedAt: Date.now() }));
    }

    for (const c of challenges) {
      let changed = false;
      const slots = (c.slots || []).map((s) => {
        if (!(s.exercises || []).includes(from)) return s;
        changed = true;
        return { ...s, exercises: [...new Set(s.exercises.map((n) => (n === from ? to : n)))] };
      });
      const picks = {};
      Object.entries(c.picks || {}).forEach(([date, list]) => {
        picks[date] = (list || []).map((n) => {
          if (n !== from) return n;
          changed = true;
          return to;
        });
      });
      if (changed) await settle(challengesCollection().doc(c.id).update({ slots, picks }));
    }

    const fromKey = from.toLowerCase();
    const toKey = to.toLowerCase();
    // Named machines follow the exercise to its new name.
    let machinesMoved = false;
    Object.keys(gymMachines).forEach((k) => {
      const [gym, ex] = k.split("|");
      if (ex !== fromKey || fromKey === toKey) return;
      const target = `${gym}|${toKey}`;
      gymMachines = { ...gymMachines, [target]: [...new Set([...(gymMachines[target] || []), ...gymMachines[k]])] };
      delete gymMachines[k];
      machinesMoved = true;
    });
    if (machinesMoved && !exerciseEquipment[fromKey] && !exerciseCategories[fromKey]) await settle(equipmentDoc().set(exerciseInfoPayload()));
    if (fromKey !== toKey && (exerciseEquipment[fromKey] || exerciseCategories[fromKey])) {
      const move = (map) => {
        const next = { ...map };
        if (next[fromKey] && !next[toKey]) next[toKey] = next[fromKey];
        delete next[fromKey];
        return next;
      };
      exerciseEquipment = move(exerciseEquipment);
      exerciseCategories = move(exerciseCategories);
      await settle(equipmentDoc().set(exerciseInfoPayload()));
    }
    exEditOpen = null;
    showToast(`Merged "${from}" into "${to}"`);
  } catch (err) {
    alert("Could not merge: " + err.message);
  }
}

// --- Rendering ---

function exerciseMeta(x) {
  const bits = [x.sets ? `${x.sets} set${x.sets === 1 ? "" : "s"}` : "not logged yet"];
  if (x.last) bits.push(`last ${formatShortDate(x.last)}`);
  if (x.days.length) bits.push(x.days.join(", "));
  return bits.join(" · ");
}

function freeWeightToggle(name) {
  const label = el("label", "ex-free");
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = !isMachineExercise(name);
  cb.addEventListener("change", () => setFreeWeight(name, cb.checked));
  label.append(cb, document.createTextNode("Free weight"));
  return label;
}

function selectOf(options, value, className) {
  const select = document.createElement("select");
  select.className = className;
  options.forEach(([v, text]) => {
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = text;
    select.appendChild(opt);
  });
  select.value = value;
  return select;
}

function optionsPanel(x, all) {
  const box = el("div", "ex-merge");

  box.appendChild(el("label", "ex-merge-label", "Category"));
  const cat = selectOf(CATEGORIES.map((c) => [c, c]), categoryOf(x.name), "ex-merge-select");
  cat.addEventListener("change", () => setCategory(x.name, cat.value));
  box.appendChild(cat);

  box.appendChild(el("label", "ex-merge-label", "Merge into another exercise"));
  const others = all
    .filter((o) => o.name !== x.name)
    .sort((a, b) => (duplicateReason(x.name, b.name) ? 1 : 0) - (duplicateReason(x.name, a.name) ? 1 : 0) || a.name.localeCompare(b.name));
  const select = selectOf([["", "Choose an exercise…"], ...others.map((o) => [o.name, `${o.name} (${o.sets})`])], "", "ex-merge-select");
  const go = el("button", "primary-btn ex-merge-go", "Merge");
  go.type = "button";
  go.addEventListener("click", () => select.value && mergeExercise(x.name, select.value));
  const done = el("button", "icon-btn", "Done");
  done.type = "button";
  done.addEventListener("click", () => {
    exEditOpen = null;
    renderExercisesPage();
  });
  const actions = el("div", "ex-merge-actions");
  actions.append(go, done);
  box.append(select, actions);
  return box;
}

function exerciseRow(x, all) {
  const row = el("div", "ex-row");
  const info = el("div", "ex-info");
  info.appendChild(el("div", "ex-name", x.name));
  info.appendChild(el("div", "ex-meta", exerciseMeta(x)));
  row.appendChild(info);
  const controls = el("div", "ex-controls");
  controls.appendChild(freeWeightToggle(x.name));
  const edit = el("button", "link-btn ex-merge-btn", exEditOpen === x.name ? "Close" : "Category / merge");
  edit.type = "button";
  edit.addEventListener("click", () => {
    exEditOpen = exEditOpen === x.name ? null : x.name;
    renderExercisesPage();
  });
  controls.appendChild(edit);
  row.appendChild(controls);
  if (exEditOpen === x.name) row.appendChild(optionsPanel(x, all));
  return row;
}

function renderSuggestions(all) {
  exDupes.innerHTML = "";
  const list = duplicateSuggestions(all);
  exDupes.hidden = !list.length;
  if (!list.length) return;
  const head = el("div", "ex-dupes-head");
  head.appendChild(el("div", "ex-dupes-title", `Suggested duplicates (${list.length})`));
  head.appendChild(el("div", "ex-dupes-sub", "Tap Keep on the name you want. The other one's sets move to it."));
  exDupes.appendChild(head);
  const shown = exShowAllDupes ? list : list.slice(0, 5);
  shown.forEach(({ a, b, reason }) => {
    const card = el("div", "ex-dupe");
    card.appendChild(el("div", "ex-dupe-reason", reason));
    [
      [a, b],
      [b, a],
    ].forEach(([keep, drop]) => {
      const line = el("div", "ex-dupe-line");
      const text = el("div", "ex-dupe-name");
      text.appendChild(el("span", "", keep.name));
      text.appendChild(el("span", "ex-dupe-count", ` · ${keep.sets} set${keep.sets === 1 ? "" : "s"}`));
      const btn = el("button", "icon-btn ex-keep-btn", "Keep");
      btn.type = "button";
      btn.setAttribute("aria-label", `Keep ${keep.name} and merge ${drop.name} into it`);
      btn.addEventListener("click", () => mergeExercise(drop.name, keep.name));
      line.append(text, btn);
      card.appendChild(line);
    });
    const no = el("button", "link-btn ex-notsame", "Not the same, hide this");
    no.type = "button";
    no.addEventListener("click", () => markNotDuplicate(a.name, b.name));
    card.appendChild(no);
    exDupes.appendChild(card);
  });
  if (list.length > 5) {
    const more = el("button", "link-btn ex-more", exShowAllDupes ? "Show fewer" : `Show all ${list.length}`);
    more.type = "button";
    more.addEventListener("click", () => {
      exShowAllDupes = !exShowAllDupes;
      renderExercisesPage();
    });
    exDupes.appendChild(more);
  }
}

function sortExercises(list) {
  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  const sorters = {
    az: byName,
    za: (a, b) => byName(b, a),
    sets: (a, b) => b.sets - a.sets || byName(a, b),
    recent: (a, b) => (b.last || "").localeCompare(a.last || "") || byName(a, b),
  };
  return list.slice().sort(sorters[exSort.value] || byName);
}

function renderExercisesPage() {
  if (!exercisesSheet || exercisesSheet.hidden) return;
  const all = exerciseSummary();
  renderSuggestions(all);

  const q = exFilter.value.trim().toLowerCase();
  const part = exPart.value;
  const shown = sortExercises(
    all.filter((x) => (!q || x.name.toLowerCase().includes(q)) && (!part || categoryOf(x.name) === part))
  );
  exList.innerHTML = "";
  exList.appendChild(el("div", "ex-count", `${shown.length} exercise${shown.length === 1 ? "" : "s"}`));

  const mode = exGroup.value;
  if (mode === "none") {
    shown.forEach((x) => exList.appendChild(exerciseRow(x, all)));
    return;
  }
  const groupOf = mode === "day" ? (x) => x.days[0] || "Not in your plan" : (x) => categoryOf(x.name);
  const order = mode === "day" ? [...planDays, "Not in your plan"] : CATEGORIES;
  order.forEach((g) => {
    const members = shown.filter((x) => groupOf(x) === g);
    if (!members.length) return;
    const head = el("div", "ex-group-head");
    head.appendChild(el("span", "", g));
    head.appendChild(el("span", "ex-group-count", String(members.length)));
    exList.appendChild(head);
    members.forEach((x) => exList.appendChild(exerciseRow(x, all)));
  });
}

function openExercisesPage() {
  exEditOpen = null;
  exShowAllDupes = false;
  exFilter.value = "";
  exPart.value = "";
  exercisesSheet.hidden = false;
  document.body.classList.add("sheet-open");
  renderExercisesPage();
}

function closeExercisesPage() {
  exercisesSheet.hidden = true;
  document.body.classList.remove("sheet-open");
}

document.getElementById("menuExercisesBtn").addEventListener("click", () => {
  closeMenu();
  openExercisesPage();
});
document.getElementById("exercisesCloseBtn").addEventListener("click", closeExercisesPage);
exercisesSheet.addEventListener("click", (ev) => {
  if (ev.target === exercisesSheet) closeExercisesPage();
});
exFilter.addEventListener("input", renderExercisesPage);
exPart.addEventListener("change", renderExercisesPage);
[exSort, exGroup].forEach((s) =>
  s.addEventListener("change", () => {
    writeStorage(EX_VIEW_KEY, { sort: exSort.value, group: exGroup.value });
    renderExercisesPage();
  })
);
