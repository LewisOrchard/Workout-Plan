// Menu > Exercises: every exercise you've logged or planned, with a
// "Free weight" tick (free weights compare across gyms, machines only within
// one gym) and a way to merge names that mean the same exercise.
// Uses globals from app.js: entries, plan, planDays, challenges,
// exerciseEquipment, isMachineExercise, entriesCollection, planDoc,
// challengesCollection, equipmentDoc, el, showToast, closeMenu.

const exercisesSheet = document.getElementById("exercisesSheet");
const exList = document.getElementById("exList");
const exDupes = document.getElementById("exDupes");
const exFilter = document.getElementById("exFilter");
let exMergeOpen = null; // name whose "merge into" row is open

function exerciseSummary() {
  const byName = new Map();
  const get = (name) => {
    if (!byName.has(name)) byName.set(name, { name, sets: 0, last: "", days: new Set() });
    return byName.get(name);
  };
  entries.forEach((e) => {
    const x = get(e.exercise);
    x.sets += 1;
    if (e.date > x.last) x.last = e.date;
  });
  planDays.forEach((d) => (plan[d] || []).forEach((ex) => get(ex.name).days.add(d)));
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

// "Cable Lateral Raises" and "cable lateral raise" share a key.
function looseKey(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .sort()
    .join(" ");
}

function duplicateGroups(list) {
  const groups = new Map();
  list.forEach((x) => {
    const k = looseKey(x.name);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(x);
  });
  return [...groups.values()].filter((g) => g.length > 1).map((g) => g.sort((a, b) => b.sets - a.sets));
}

async function saveEquipment(next) {
  exerciseEquipment = next;
  await equipmentDoc().set({ exercises: next, updatedAt: Date.now() });
}

async function setFreeWeight(name, free) {
  const next = { ...exerciseEquipment, [name.toLowerCase()]: free ? "free" : "machine" };
  try {
    await saveEquipment(next);
    showToast(`${name}: ${free ? "free weight, compares across gyms" : "machine, compares within one gym"}`);
  } catch (err) {
    alert("Could not save: " + err.message);
  }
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
      await batch.commit();
    }

    let planChanged = false;
    const days = {};
    planDays.forEach((d) => {
      const list = plan[d] || [];
      const hasTo = list.some((ex) => ex.name === to);
      days[d] = list
        .filter((ex) => !(ex.name === from && hasTo))
        .map((ex) => (ex.name === from ? { ...ex, name: to } : ex));
      if (list.some((ex) => ex.name === from)) planChanged = true;
    });
    if (planChanged) await planDoc().set({ days, updatedAt: Date.now() });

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
      if (changed) await challengesCollection().doc(c.id).update({ slots, picks });
    }

    const fromKey = from.toLowerCase();
    const toKey = to.toLowerCase();
    if (exerciseEquipment[fromKey] && fromKey !== toKey) {
      const next = { ...exerciseEquipment };
      if (!next[toKey]) next[toKey] = next[fromKey];
      delete next[fromKey];
      await saveEquipment(next);
    }
    exMergeOpen = null;
    showToast(`Merged "${from}" into "${to}"`);
  } catch (err) {
    alert("Could not merge: " + err.message);
  }
}

function exerciseMeta(x) {
  const bits = [x.sets ? `${x.sets} set${x.sets === 1 ? "" : "s"}` : "not logged yet"];
  if (x.last) bits.push(`last ${formatShortDate(x.last)}`);
  if (x.days.size) bits.push([...x.days].join(", "));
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

function mergeRow(x, all) {
  const box = el("div", "ex-merge");
  box.appendChild(el("label", "ex-merge-label", "Merge into"));
  const select = document.createElement("select");
  select.className = "ex-merge-select";
  const blank = document.createElement("option");
  blank.value = "";
  blank.textContent = "Choose an exercise…";
  select.appendChild(blank);
  const key = looseKey(x.name);
  const others = all.filter((o) => o.name !== x.name);
  // Likely matches first.
  others
    .sort((a, b) => (looseKey(b.name) === key) - (looseKey(a.name) === key))
    .forEach((o) => {
      const opt = document.createElement("option");
      opt.value = o.name;
      opt.textContent = `${o.name} (${o.sets})`;
      select.appendChild(opt);
    });
  const go = el("button", "primary-btn ex-merge-go", "Merge");
  go.type = "button";
  go.addEventListener("click", () => select.value && mergeExercise(x.name, select.value));
  const cancel = el("button", "icon-btn", "Cancel");
  cancel.type = "button";
  cancel.addEventListener("click", () => {
    exMergeOpen = null;
    renderExercisesPage();
  });
  const actions = el("div", "ex-merge-actions");
  actions.append(go, cancel);
  box.append(select, actions);
  return box;
}

function renderExercisesPage() {
  if (!exercisesSheet || exercisesSheet.hidden) return;
  const all = exerciseSummary();

  exDupes.innerHTML = "";
  const groups = duplicateGroups(all);
  if (groups.length) {
    exDupes.appendChild(el("div", "ex-dupes-title", "Possibly the same exercise"));
    groups.forEach((g) => {
      const box = el("div", "ex-dupe");
      const keep = g[0];
      g.forEach((x) => box.appendChild(el("div", "ex-dupe-name", `${x.name} · ${x.sets} set${x.sets === 1 ? "" : "s"}`)));
      g.slice(1).forEach((x) => {
        const b = el("button", "icon-btn ex-dupe-btn", `Merge "${x.name}" into "${keep.name}"`);
        b.type = "button";
        b.addEventListener("click", () => mergeExercise(x.name, keep.name));
        box.appendChild(b);
      });
      exDupes.appendChild(box);
    });
  }
  exDupes.hidden = !groups.length;

  const q = exFilter.value.trim().toLowerCase();
  exList.innerHTML = "";
  const shown = all.filter((x) => !q || x.name.toLowerCase().includes(q));
  exList.appendChild(el("div", "ex-count", `${shown.length} exercise${shown.length === 1 ? "" : "s"}`));
  shown.forEach((x) => {
    const row = el("div", "ex-row");
    const info = el("div", "ex-info");
    info.appendChild(el("div", "ex-name", x.name));
    info.appendChild(el("div", "ex-meta", exerciseMeta(x)));
    row.appendChild(info);
    const controls = el("div", "ex-controls");
    controls.appendChild(freeWeightToggle(x.name));
    const merge = el("button", "link-btn ex-merge-btn", "Merge…");
    merge.type = "button";
    merge.addEventListener("click", () => {
      exMergeOpen = exMergeOpen === x.name ? null : x.name;
      renderExercisesPage();
    });
    controls.appendChild(merge);
    row.appendChild(controls);
    if (exMergeOpen === x.name) row.appendChild(mergeRow(x, all));
    exList.appendChild(row);
  });
}

function openExercisesPage() {
  exMergeOpen = null;
  exFilter.value = "";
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
