'use strict';
/* Sport Fatoe – persoonlijk gym-logboek. Alle data blijft lokaal op dit toestel (localStorage). */

const KEY = 'sportfatoe.v1';
const GROUPS = ['Borst', 'Rug', 'Schouders', 'Benen', 'Armen', 'Buik', 'Overig'];
const STEPS = [1, 2.5, 5];

// ---------- Opslag ----------
function emptyDb() { return { v: 1, exercises: [], workouts: [], activeId: null }; }
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.exercises) && Array.isArray(d.workouts)) return d;
  } catch (e) { /* kapotte data: begin leeg */ }
  return emptyDb();
}
let db = load();
function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

// ---------- UI-status (niet opgeslagen) ----------
const ui = {
  tab: 'train', pick: [], search: '', histMode: 'workouts', histWorkout: null, histExercise: null, sheet: null,
};

// ---------- Hulpjes ----------
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const exById = (id) => db.exercises.find((e) => e.id === id);
const exName = (id) => (exById(id) || { name: 'Onbekende oefening' }).name;
const wById = (id) => db.workouts.find((w) => w.id === id);
function fmtNum(n) { return n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ','); }
function parseNum(s) {
  if (s == null) return null;
  const t = String(s).trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}
function fmtDate(iso, long) {
  const d = new Date(iso);
  const opts = long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  const s = d.toLocaleDateString('nl-NL', opts);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function fmtClock(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const p = (x) => String(x).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}
const fmtMin = (ms) => `${Math.max(1, Math.round(ms / 60000))} min`;
function fmtSets(sets) {
  if (!sets || !sets.length) return '';
  const kgs = sets.map((s) => s.kg);
  const same = kgs.every((k) => k === kgs[0]);
  if (same) {
    const reps = sets.map((s) => s.reps).join(', ');
    return kgs[0] == null ? `eigen gewicht × ${reps}` : `${fmtNum(kgs[0])} kg × ${reps}`;
  }
  return sets.map((s) => (s.kg == null ? `${s.reps}` : `${fmtNum(s.kg)}×${s.reps}`)).join(', ') + ' (kg×reps)';
}
function elapsed(w) { return w.timer.acc + (w.timer.since ? Date.now() - w.timer.since : 0); }
const setCount = (w) => w.items.reduce((n, it) => n + it.sets.length, 0);
const sortedWorkouts = () => db.workouts.filter((w) => w.finished).sort((a, b) => b.date.localeCompare(a.date));

/** Laatste keer dat deze oefening sets had, buiten de opgegeven training. */
function lastFor(exId, excludeId) {
  const list = db.workouts.filter((w) => w.id !== excludeId).sort((a, b) => b.date.localeCompare(a.date));
  for (const w of list) {
    const it = w.items.find((i) => i.exId === exId && i.sets.length);
    if (it) return { date: w.date, sets: it.sets };
  }
  return null;
}
function lastLine(exId, excludeId) {
  const l = lastFor(exId, excludeId);
  return l ? { text: fmtSets(l.sets), date: fmtDate(l.date) } : null;
}

let toastTimer;
function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 2200);
}

// ---------- Iconen ----------
const I = {
  train: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.5" stroke-linecap="round"><path d="m5 12 5 5 9-10"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 15 6-6 6 6"/></svg>',
  search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#A8A8B0" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  redo: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FF9D4D" stroke-width="2" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"/></svg>',
  back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 6-6 6 6 6"/></svg>',
};

// ---------- Schermen ----------
function render() {
  const app = document.getElementById('app');
  const active = db.activeId && wById(db.activeId);
  let html = '';
  if (ui.tab === 'train') html = active ? viewWorkout(active, true) : viewCompose();
  else if (ui.tab === 'ex') html = viewExercises();
  else html = viewHistory();
  const showTabs = !(ui.tab === 'train' && active);
  app.innerHTML = html + (showTabs ? tabsHtml() : '');
  renderSheet();
  updateWakeLock();
}

function tabsHtml() {
  const b = (id, icon, label) => `<button class="${ui.tab === id ? 'on' : ''}" data-a="tab" data-v="${id}">${icon}${label}</button>`;
  return `<nav class="tabs">${b('train', I.train, 'Training')}${b('ex', I.list, 'Oefeningen')}${b('hist', I.cal, 'Geschiedenis')}</nav>`;
}

function viewCompose() {
  const last = sortedWorkouts()[0];
  let h = `<main class="page">
    <div><div class="sub">${esc(fmtDate(new Date().toISOString(), true))}</div><h1>Nieuwe training</h1></div>`;
  if (last) {
    h += `<button class="repeat" data-a="repeat" data-v="${last.id}">
      <div><div class="t">Herhaal vorige training</div>
      <div class="s">${esc(fmtDate(last.date))} · ${last.items.length} oefening${last.items.length === 1 ? '' : 'en'} · ${fmtMin(last.durationMs || 0)}</div></div>${I.redo}</button>`;
  }
  if (!db.exercises.some((e) => !e.archived)) {
    h += `<div class="empty">Je hebt nog geen oefeningen.<br>Voeg je eerste oefening toe, bijvoorbeeld "Supinated press".</div>
      <button class="btn primary block" data-a="newEx" data-v="compose">+ Nieuwe oefening</button>`;
  } else {
    h += `<label class="search">${I.search}<input id="search" type="search" placeholder="Zoek oefening…" value="${esc(ui.search)}" autocomplete="off"></label>
      <div class="label">Kies oefeningen${ui.pick.length ? ` · ${ui.pick.length} gekozen` : ''}</div>
      <div id="pick-list" style="display:flex;flex-direction:column;gap:8px">${pickList()}</div>
      <button class="btn dashed" data-a="newEx" data-v="compose">+ Nieuwe oefening</button>
      <div class="sticky-bottom"><button class="btn primary block" data-a="start" ${ui.pick.length ? '' : 'disabled'}>Start training${ui.pick.length ? ` (${ui.pick.length})` : ''}</button></div>`;
  }
  return h + '</main>';
}

function pickList() {
  const q = ui.search.trim().toLowerCase();
  const items = db.exercises.filter((e) => !e.archived && (!q || e.name.toLowerCase().includes(q)));
  // Gekozen bovenaan in volgorde, daarna recent gedaan, daarna alfabetisch.
  const lastDate = (id) => (lastFor(id) || { date: '' }).date;
  items.sort((a, b) => {
    const pa = ui.pick.indexOf(a.id), pb = ui.pick.indexOf(b.id);
    if (pa !== -1 || pb !== -1) return (pa === -1 ? 999 : pa) - (pb === -1 ? 999 : pb);
    return lastDate(b.id).localeCompare(lastDate(a.id)) || a.name.localeCompare(b.name);
  });
  if (!items.length) return '<div class="empty">Geen oefening gevonden.</div>';
  return items.map((e) => {
    const nr = ui.pick.indexOf(e.id) + 1;
    const l = lastLine(e.id);
    return `<button class="pick ${nr ? 'on' : ''}" data-a="toggle" data-v="${e.id}">
      <div class="box">${nr || ''}</div>
      <div class="grow"><div class="n">${esc(e.name)}</div>
      <div class="l">${l ? `Vorige: <span class="strong">${esc(l.text)}</span> · ${esc(l.date)}` : 'Nog niet gedaan'}</div></div></button>`;
  }).join('');
}

function viewWorkout(w, live) {
  let h = '';
  if (live) {
    const running = !!w.timer.since;
    h += `<header class="timer"><div class="timer-in">
      <div class="grow"><div class="cap">Trainingstijd${running ? '' : ' · gepauzeerd'}</div>
      <div class="time ${running ? '' : 'paused'}" id="clock">${fmtClock(elapsed(w))}</div></div>
      <button class="round" data-a="timer" aria-label="${running ? 'Pauzeer' : 'Start'} stopwatch">${running ? I.pause : I.play}</button>
      <button class="btn primary" style="height:52px" data-a="finish">Klaar</button></div></header>`;
  }
  h += `<main class="page ${live ? 'with-timer' : ''}">`;
  if (!live) {
    h += `<button class="back" data-a="histBack">${I.back} Geschiedenis</button>
      <div><h1>${esc(fmtDate(w.date, true))}</h1>
      <div class="sub">${fmtMin(w.durationMs || 0)} · ${setCount(w)} set${setCount(w) === 1 ? '' : 's'} · tik op een set om te wijzigen</div></div>`;
  }
  if (!w.items.length) h += '<div class="empty">Nog geen oefeningen in deze training.</div>';
  w.items.forEach((it, idx) => {
    const ex = exById(it.exId);
    const prev = lastFor(it.exId, w.id);
    h += `<section class="card ${live && idx === firstOpen(w) ? 'hl' : ''}">
      <div class="ex-head"><div class="grow"><h2>${esc(exName(it.exId))}</h2>
        <div class="sub">${it.sets.length} set${it.sets.length === 1 ? '' : 's'}</div></div>
        ${idx > 0 ? `<button class="iconbtn" data-a="moveUp" data-w="${w.id}" data-i="${idx}" aria-label="Omhoog">${I.up}</button>` : ''}
        <button class="iconbtn" data-a="removeItem" data-w="${w.id}" data-i="${idx}" aria-label="Verwijder oefening">${I.x}</button></div>`;
    if (live || prev || (ex && ex.note)) {
      const parts = [];
      if (prev) parts.push(`Vorige keer (${esc(fmtDate(prev.date))}): <span class="strong">${esc(fmtSets(prev.sets))}</span>`);
      else if (live) parts.push('Vorige keer: nog niet gedaan');
      if (ex && ex.note) parts.push(`Notitie: ${esc(ex.note)}`);
      if (parts.length) h += `<div class="prev">${parts.join('<br>')}</div>`;
    }
    if (it.sets.length) {
      h += '<div class="sets">' + it.sets.map((s, si) => `<button class="set" data-a="editSet" data-w="${w.id}" data-i="${idx}" data-s="${si}">
        <span class="nr">${si + 1}</span><span>${s.kg == null ? 'eigen gew.' : fmtNum(s.kg) + ' kg'}</span><span>× ${s.reps}</span>${I.check}</button>`).join('') + '</div>';
    }
    h += `<button class="btn ${live ? 'soft' : 'dashed'} small" data-a="addSet" data-w="${w.id}" data-i="${idx}">+ Set ${it.sets.length + 1}</button></section>`;
  });
  h += `<button class="btn dashed" data-a="addItem" data-w="${w.id}">+ Oefening toevoegen</button>`;
  if (live) h += `<button class="btn danger small" style="margin-top:24px" data-a="cancelWorkout">Training annuleren</button>`;
  else h += `<div class="row" style="margin-top:12px"><button class="btn soft grow" data-a="repeat" data-v="${w.id}">Opnieuw doen</button>
    <button class="btn danger" data-a="deleteWorkout" data-v="${w.id}">Verwijderen</button></div>`;
  return h + '</main>';
}
function firstOpen(w) { const i = w.items.findIndex((it) => it.sets.length === 0); return i === -1 ? -1 : i; }

function viewExercises() {
  const list = db.exercises.filter((e) => !e.archived);
  let h = `<main class="page"><div class="spread"><h1>Oefeningen</h1></div>
    <button class="btn primary block" data-a="newEx" data-v="ex">+ Nieuwe oefening</button>`;
  if (!list.length) h += '<div class="empty">Nog geen oefeningen. Voeg je eerste toe.</div>';
  for (const g of GROUPS) {
    const items = list.filter((e) => (e.group || 'Overig') === g).sort((a, b) => a.name.localeCompare(b.name));
    if (!items.length) continue;
    h += `<div class="label">${g}</div>` + items.map((e) => {
      const l = lastFor(e.id);
      const best = l ? l.sets[l.sets.length - 1] : null;
      return `<button class="list-item" data-a="editEx" data-v="${e.id}"><span class="strong">${esc(e.name)}</span>
        <span class="b">${best ? (best.kg == null ? '' : fmtNum(best.kg) + ' kg × ') + best.reps : ''}</span></button>`;
    }).join('');
  }
  return h + '</main>';
}

function viewHistory() {
  if (ui.histWorkout && wById(ui.histWorkout)) return viewWorkout(wById(ui.histWorkout), false);
  let h = `<main class="page"><div class="spread"><h1>Geschiedenis</h1>
    <button class="btn grey small" data-a="backup">Backup</button></div>
    <div class="seg"><button class="${ui.histMode === 'workouts' ? 'on' : ''}" data-a="histMode" data-v="workouts">Trainingen</button>
    <button class="${ui.histMode === 'exercise' ? 'on' : ''}" data-a="histMode" data-v="exercise">Per oefening</button></div>`;
  if (ui.histMode === 'workouts') {
    const list = sortedWorkouts();
    if (!list.length) h += '<div class="empty">Nog geen afgeronde trainingen.</div>';
    for (const w of list) {
      h += `<section class="card"><div class="spread"><div class="strong" style="font-size:16px">${esc(fmtDate(w.date))}</div>
        <div class="sub">${fmtMin(w.durationMs || 0)} · ${setCount(w)} set${setCount(w) === 1 ? '' : 's'}</div></div>` +
        w.items.map((it) => `<div class="hist-row"><span class="a">${esc(exName(it.exId))}</span><span class="b">${esc(fmtSets(it.sets) || '–')}</span></div>`).join('') +
        `<div class="row" style="padding-top:4px"><button class="btn soft small grow" data-a="repeat" data-v="${w.id}">Opnieuw doen</button>
        <button class="btn grey small grow" data-a="openWorkout" data-v="${w.id}">Bekijk / wijzig</button></div></section>`;
    }
  } else if (ui.histExercise && exById(ui.histExercise)) {
    const id = ui.histExercise;
    const rows = sortedWorkouts().map((w) => ({ w, it: w.items.find((i) => i.exId === id && i.sets.length) })).filter((r) => r.it);
    h += `<button class="back" data-a="histExBack">${I.back} Alle oefeningen</button><h2>${esc(exName(id))}</h2>`;
    if (!rows.length) h += '<div class="empty">Nog niet gedaan in een afgeronde training.</div>';
    h += rows.map((r) => `<div class="list-item" style="flex-direction:column;align-items:stretch;gap:4px">
      <span class="strong">${esc(fmtDate(r.w.date))}</span><span class="sub">${esc(fmtSets(r.it.sets))}</span></div>`).join('');
  } else {
    const list = db.exercises.filter((e) => !e.archived || sortedWorkouts().some((w) => w.items.some((i) => i.exId === e.id)))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (!list.length) h += '<div class="empty">Nog geen oefeningen.</div>';
    h += list.map((e) => {
      const n = sortedWorkouts().filter((w) => w.items.some((i) => i.exId === e.id && i.sets.length)).length;
      return `<button class="list-item" data-a="histEx" data-v="${e.id}"><span class="strong">${esc(e.name)}</span><span class="b">${n}×</span></button>`;
    }).join('');
  }
  return h + '</main>';
}

// ---------- Sheets (onderin uitschuivende panelen) ----------
function renderSheet() {
  const root = document.getElementById('sheet-root');
  const s = ui.sheet;
  if (!s) { root.innerHTML = ''; return; }
  let body = '';
  if (s.type === 'set') body = sheetSet(s);
  else if (s.type === 'ex') body = sheetEx(s);
  else if (s.type === 'addItem') body = sheetAddItem(s);
  else if (s.type === 'backup') body = sheetBackup();
  root.innerHTML = `<div class="backdrop" data-a="closeSheet" data-self="1"><div class="sheet" role="dialog"><div class="grab"></div>${body}</div></div>`;
  const f = root.querySelector('[data-autofocus]');
  if (f) setTimeout(() => f.focus(), 50);
}

function sheetSet(s) {
  const w = wById(s.w), it = w.items[s.i], ex = exById(it.exId);
  const prev = lastFor(it.exId, w.id);
  const prevSet = prev ? (prev.sets[s.s ?? it.sets.length] || null) : null;
  const step = (ex && ex.step) || 2.5;
  return `<div><h2>${esc(exName(it.exId))} · set ${(s.s ?? it.sets.length) + 1}</h2>
    <div class="sub">${prevSet ? `Vorige keer deze set: <span class="strong">${prevSet.kg == null ? 'eigen gewicht' : fmtNum(prevSet.kg) + ' kg'} × ${prevSet.reps}</span>` : 'Typ je gewicht of gebruik − en +'}</div></div>
    <div class="label">Gewicht (kg) · leeg = eigen gewicht</div>
    <div class="stepper"><button data-a="bump" data-f="kg" data-d="-1" aria-label="Gewicht omlaag">−</button>
      <input id="in-kg" type="text" inputmode="decimal" autocomplete="off" value="${esc(fmtNum(s.kg))}" placeholder="–">
      <button data-a="bump" data-f="kg" data-d="1" aria-label="Gewicht omhoog">+</button></div>
    <div class="chips" style="justify-content:center">${STEPS.map((v) => `<button class="chip ${v === step ? 'on' : ''}" data-a="step" data-v="${v}">stap ${fmtNum(v)}</button>`).join('')}</div>
    <div class="label">Herhalingen</div>
    <div class="stepper"><button data-a="bump" data-f="reps" data-d="-1" aria-label="Reps omlaag">−</button>
      <input id="in-reps" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" value="${s.reps ?? ''}" placeholder="0">
      <button data-a="bump" data-f="reps" data-d="1" aria-label="Reps omhoog">+</button></div>
    <button class="btn primary block" data-a="saveSet">Set opslaan</button>
    ${s.s != null ? '<button class="btn danger small" data-a="deleteSet">Set verwijderen</button>' : ''}`;
}

function sheetEx(s) {
  const e = s.id ? exById(s.id) : null;
  const group = s.group || (e && e.group) || 'Overig';
  return `<h2>${e ? 'Oefening wijzigen' : 'Nieuwe oefening'}</h2>
    <label class="field">Naam<input id="ex-name" value="${esc(s.name ?? (e ? e.name : ''))}" placeholder="bv. Supinated press" autocomplete="off" ${e ? '' : 'data-autofocus'}></label>
    <div class="field">Spiergroep<div class="chips">${GROUPS.map((g) => `<button class="chip ${g === group ? 'on' : ''}" data-a="exGroup" data-v="${g}">${g}</button>`).join('')}</div></div>
    <label class="field">Notitie (optioneel)<input id="ex-note" value="${esc(s.note ?? (e ? e.note || '' : ''))}" placeholder="bv. stoel op stand 4" autocomplete="off"></label>
    <button class="btn primary block" data-a="saveEx">Opslaan</button>
    ${e ? '<button class="btn danger small" data-a="deleteEx">Oefening verwijderen</button>' : ''}`;
}

function sheetAddItem(s) {
  const w = wById(s.w);
  const used = new Set(w.items.map((i) => i.exId));
  const list = db.exercises.filter((e) => !e.archived && !used.has(e.id)).sort((a, b) => a.name.localeCompare(b.name));
  return `<h2>Oefening toevoegen</h2>
    <button class="btn soft block" data-a="newEx" data-v="addItem">+ Nieuwe oefening</button>
    ${list.length ? list.map((e) => {
      const l = lastLine(e.id);
      return `<button class="list-item" data-a="pickItem" data-v="${e.id}"><span class="strong">${esc(e.name)}</span><span class="b">${l ? esc(l.text) : ''}</span></button>`;
    }).join('') : '<div class="empty">Alle oefeningen zitten al in deze training.</div>'}`;
}

function sheetBackup() {
  return `<h2>Backup</h2>
    <div class="sub" style="line-height:1.5">Je gegevens staan alleen op deze telefoon. Maak af en toe een backup en bewaar die bijvoorbeeld in iCloud Drive of Google Drive. Met "Terugzetten" vervang je alles in de app door de backup.</div>
    <button class="btn primary block" data-a="exportData">Backup maken</button>
    <label class="btn grey block">Backup terugzetten<input id="import-file" type="file" accept="application/json,.json" style="display:none"></label>
    <div class="sub center">${db.exercises.length} oefeningen · ${sortedWorkouts().length} trainingen</div>`;
}

// ---------- Acties ----------
function newWorkout(exIds) {
  const w = { id: uid(), date: new Date().toISOString(), finished: false, durationMs: 0,
    timer: { acc: 0, since: Date.now() }, items: exIds.map((exId) => ({ exId, sets: [] })) };
  db.workouts.push(w);
  db.activeId = w.id;
  save();
}
function readSetInputs() {
  const s = ui.sheet;
  s.kg = parseNum(document.getElementById('in-kg').value);
  const r = parseNum(document.getElementById('in-reps').value);
  s.reps = r;
}
function readExInputs() {
  const s = ui.sheet;
  s.name = document.getElementById('ex-name').value;
  s.note = document.getElementById('ex-note').value;
}

const actions = {
  tab(d) { ui.tab = d.v; ui.histWorkout = null; render(); window.scrollTo(0, 0); },
  toggle(d) {
    const i = ui.pick.indexOf(d.v);
    if (i === -1) ui.pick.push(d.v); else ui.pick.splice(i, 1);
    render();
  },
  start() {
    if (!ui.pick.length) return;
    newWorkout(ui.pick.slice());
    ui.pick = []; ui.search = '';
    render(); window.scrollTo(0, 0);
  },
  repeat(d) {
    const src = wById(d.v);
    if (!src) return;
    if (db.activeId) { toast('Rond eerst je huidige training af'); ui.tab = 'train'; ui.histWorkout = null; render(); return; }
    newWorkout(src.items.map((i) => i.exId).filter((id) => exById(id)));
    ui.tab = 'train'; ui.histWorkout = null;
    render(); window.scrollTo(0, 0);
  },
  timer() {
    const w = wById(db.activeId);
    if (w.timer.since) { w.timer.acc += Date.now() - w.timer.since; w.timer.since = null; }
    else w.timer.since = Date.now();
    save(); render();
  },
  finish() {
    const w = wById(db.activeId);
    if (!setCount(w)) {
      if (confirm('Je hebt nog geen sets ingevoerd. Training weggooien?')) { actions.cancelWorkout(null, true); }
      return;
    }
    if (!confirm('Training afronden en opslaan?')) return;
    w.durationMs = elapsed(w);
    w.timer = { acc: w.durationMs, since: null };
    w.items = w.items.filter((it) => it.sets.length);
    w.finished = true;
    db.activeId = null;
    save(); render(); window.scrollTo(0, 0);
    toast(`Opgeslagen · ${fmtMin(w.durationMs)}`);
  },
  cancelWorkout(d, skipConfirm) {
    if (!skipConfirm && !confirm('Training annuleren? Alles van deze training wordt gewist.')) return;
    db.workouts = db.workouts.filter((w) => w.id !== db.activeId);
    db.activeId = null;
    save(); render();
  },
  addSet(d) {
    const w = wById(d.w), it = w.items[+d.i];
    const prev = lastFor(it.exId, w.id);
    const base = it.sets[it.sets.length - 1] || (prev && (prev.sets[it.sets.length] || prev.sets[prev.sets.length - 1])) || { kg: null, reps: null };
    ui.sheet = { type: 'set', w: d.w, i: +d.i, s: null, kg: base.kg, reps: base.reps };
    renderSheet();
  },
  editSet(d) {
    const s = wById(d.w).items[+d.i].sets[+d.s];
    ui.sheet = { type: 'set', w: d.w, i: +d.i, s: +d.s, kg: s.kg, reps: s.reps };
    renderSheet();
  },
  bump(d) {
    const input = document.getElementById(d.f === 'kg' ? 'in-kg' : 'in-reps');
    const s = ui.sheet;
    const it = wById(s.w).items[s.i];
    const ex = exById(it.exId);
    const step = d.f === 'kg' ? ((ex && ex.step) || 2.5) : 1;
    let v = parseNum(input.value);
    if (v == null || Number.isNaN(v)) v = 0;
    v = Math.max(0, Math.round((v + step * +d.d) * 100) / 100);
    input.value = d.f === 'kg' ? fmtNum(v) : String(Math.round(v));
  },
  step(d) {
    readSetInputs();
    const ex = exById(wById(ui.sheet.w).items[ui.sheet.i].exId);
    if (ex) { ex.step = +d.v; save(); }
    renderSheet();
  },
  saveSet() {
    readSetInputs();
    const s = ui.sheet;
    if (Number.isNaN(s.kg)) { toast('Gewicht is geen geldig getal'); return; }
    if (s.reps == null || Number.isNaN(s.reps) || s.reps < 1) { toast('Vul het aantal herhalingen in'); return; }
    const it = wById(s.w).items[s.i];
    const set = { kg: s.kg, reps: Math.round(s.reps) };
    if (s.s == null) it.sets.push(set); else it.sets[s.s] = set;
    ui.sheet = null; save(); render();
  },
  deleteSet() {
    const s = ui.sheet;
    wById(s.w).items[s.i].sets.splice(s.s, 1);
    ui.sheet = null; save(); render();
  },
  removeItem(d) {
    const w = wById(d.w), it = w.items[+d.i];
    if (it.sets.length && !confirm(`${exName(it.exId)} en de ingevoerde sets uit deze training halen?`)) return;
    w.items.splice(+d.i, 1); save(); render();
  },
  moveUp(d) {
    const w = wById(d.w), i = +d.i;
    [w.items[i - 1], w.items[i]] = [w.items[i], w.items[i - 1]];
    save(); render();
  },
  addItem(d) { ui.sheet = { type: 'addItem', w: d.w }; renderSheet(); },
  pickItem(d) {
    wById(ui.sheet.w).items.push({ exId: d.v, sets: [] });
    ui.sheet = null; save(); render();
  },
  newEx(d) {
    ui.sheet = { type: 'ex', id: null, from: d.v, w: ui.sheet && ui.sheet.w };
    renderSheet();
  },
  editEx(d) { ui.sheet = { type: 'ex', id: d.v }; renderSheet(); },
  exGroup(d) { readExInputs(); ui.sheet.group = d.v; renderSheet(); },
  saveEx() {
    readExInputs();
    const s = ui.sheet;
    const name = s.name.trim();
    if (!name) { toast('Geef de oefening een naam'); return; }
    const dup = db.exercises.find((e) => !e.archived && e.id !== s.id && e.name.toLowerCase() === name.toLowerCase());
    if (dup) { toast('Die oefening bestaat al'); return; }
    if (s.id) {
      const e = exById(s.id);
      e.name = name; e.note = s.note.trim(); e.group = s.group || e.group || 'Overig';
      ui.sheet = null;
    } else {
      const e = { id: uid(), name, group: s.group || 'Overig', note: s.note.trim(), step: 2.5 };
      db.exercises.push(e);
      if (s.from === 'compose') ui.pick.push(e.id);
      if (s.from === 'addItem' && s.w) wById(s.w).items.push({ exId: e.id, sets: [] });
      ui.sheet = null;
      toast('Oefening toegevoegd');
    }
    save(); render();
  },
  deleteEx() {
    const e = exById(ui.sheet.id);
    if (!confirm(`${e.name} verwijderen? Je oude trainingen met deze oefening blijven bewaard.`)) return;
    e.archived = true;
    ui.pick = ui.pick.filter((id) => id !== e.id);
    ui.sheet = null; save(); render();
  },
  closeSheet() { ui.sheet = null; renderSheet(); },
  histMode(d) { ui.histMode = d.v; ui.histExercise = null; render(); },
  histEx(d) { ui.histExercise = d.v; render(); window.scrollTo(0, 0); },
  histExBack() { ui.histExercise = null; render(); },
  openWorkout(d) { ui.histWorkout = d.v; render(); window.scrollTo(0, 0); },
  histBack() { ui.histWorkout = null; render(); },
  deleteWorkout(d) {
    if (!confirm('Deze training definitief verwijderen?')) return;
    db.workouts = db.workouts.filter((w) => w.id !== d.v);
    ui.histWorkout = null; save(); render();
  },
  backup() { ui.sheet = { type: 'backup' }; renderSheet(); },
  async exportData() {
    const name = `sport-fatoe-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Sport Fatoe backup' }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
};

async function importFile(file) {
  try {
    const d = JSON.parse(await file.text());
    if (!d || !Array.isArray(d.exercises) || !Array.isArray(d.workouts)) throw new Error('vorm');
    if (!confirm(`Backup met ${d.exercises.length} oefeningen en ${d.workouts.length} trainingen terugzetten? Alles wat nu in de app staat wordt vervangen.`)) return;
    db = { v: 1, exercises: d.exercises, workouts: d.workouts, activeId: d.activeId || null };
    save(); ui.sheet = null; ui.pick = []; render(); toast('Backup teruggezet');
  } catch (e) { toast('Dit is geen geldige Sport Fatoe-backup'); }
}

// ---------- Events ----------
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]');
  if (!el) return;
  if (el.dataset.self && ev.target !== el) return; // klik in de sheet zelf sluit hem niet
  const fn = actions[el.dataset.a];
  if (fn) { ev.preventDefault(); fn(el.dataset); }
});
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'search') {
    ui.search = ev.target.value;
    const box = document.getElementById('pick-list');
    if (box) box.innerHTML = pickList();
  }
});
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'import-file' && ev.target.files[0]) importFile(ev.target.files[0]);
});
document.addEventListener('focusin', (ev) => {
  if (ev.target.id === 'in-kg' || ev.target.id === 'in-reps') setTimeout(() => ev.target.select(), 0);
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ui.sheet && ui.sheet.type === 'set') { ev.preventDefault(); actions.saveSet(); }
  if (ev.key === 'Enter' && ui.sheet && ui.sheet.type === 'ex') { ev.preventDefault(); actions.saveEx(); }
});

// Stopwatch: tijd wordt berekend uit het starttijdstip, dus hij "loopt door" met scherm uit of app dicht.
setInterval(() => {
  const el = document.getElementById('clock');
  const w = db.activeId && wById(db.activeId);
  if (el && w) el.textContent = fmtClock(elapsed(w));
}, 500);

// Scherm aan houden tijdens een training.
let wakeLock = null;
async function updateWakeLock() {
  const want = !!db.activeId && document.visibilityState === 'visible';
  try {
    if (want && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!want && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { wakeLock = null; }
}
document.addEventListener('visibilitychange', updateWakeLock);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

render();
