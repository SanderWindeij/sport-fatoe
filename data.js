'use strict';
/* Sport Fatoe – data, overzetting tussen versies en berekeningen. Alle data blijft op dit toestel. */

const KEY = 'sportfatoe.v1'; // vaste opslagsleutel: nooit wijzigen, anders lijkt je data weg
const DATA_VERSION = 2;
const GROUPS = ['Borst', 'Rug', 'Schouders', 'Benen', 'Biceps', 'Triceps', 'Core', 'Cardio', 'Overig'];
const PPL_OF = { Borst: 'Push', Schouders: 'Push', Triceps: 'Push', Rug: 'Pull', Biceps: 'Pull', Benen: 'Legs' };
const PPL = ['Push', 'Pull', 'Legs', 'Overig'];
const FIVE_TYPE = 't5x5';
const FIVE_GROUPS = { Squat: 'Benen', Deadlift: 'Rug', 'Bench Press': 'Borst', 'Barbell Row': 'Rug', 'Overhead Press': 'Schouders' };
const RM_REPS = [3, 5, 8, 10, 12];

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pplOf = (group) => PPL_OF[group] || 'Overig';

function initialFiveDone() {
  const done = {};
  for (const w of PROGRAM_5X5.weeks) for (const d of w.days) if (d.done) done[w.week + d.id] = true;
  return done;
}
function defaultSettings() {
  return { backupReminder: true, lastBackup: null, reminderSnooze: null, keepAwake: true, show5x5: true };
}
function defaultTypes() {
  return [
    { id: 'tgym', name: 'Gym' }, { id: 'tcf', name: 'Crossfit' }, { id: 'trun', name: 'Hardlopen' },
    { id: FIVE_TYPE, name: '5x5 Ultra', program: true },
  ];
}
function emptyDb() {
  return { v: DATA_VERSION, settings: defaultSettings(), types: defaultTypes(), exercises: [], templates: [],
    workouts: [], five: { done: initialFiveDone() }, activeId: null };
}

/** Zet oudere data om naar de huidige versie. Gooit nooit iets weg. */
function migrate(d) {
  if (!d.v || d.v < 2) {
    d.settings = Object.assign(defaultSettings(), d.settings || {});
    d.types = d.types || defaultTypes();
    d.templates = d.templates || [];
    d.five = d.five || { done: initialFiveDone() };
    for (const e of d.exercises) {
      if (e.group === 'Buik') e.group = 'Core';
      if (e.dumbbell == null) e.dumbbell = /\b(db|dumbbells?)\b/i.test(e.name);
    }
    for (const w of d.workouts) {
      if (!w.typeId) w.typeId = 'tgym';
      if (w.live == null) w.live = true;
      if (w.feel === undefined) w.feel = null;
      if (w.note == null) w.note = '';
      if (!w.rest) w.rest = { acc: 0, since: null };
      if (!w.timer) w.timer = { acc: w.durationMs || 0, since: null };
      for (const it of w.items) for (const s of it.sets) if (s.done == null) s.done = true;
    }
    d.v = 2;
  }
  // Toekomstige versies: hier een nieuw blok toevoegen (if d.v < 3 …).
  return d;
}

function loadDb() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return emptyDb();
  try {
    const d = JSON.parse(raw);
    if (!d || !Array.isArray(d.exercises) || !Array.isArray(d.workouts)) throw new Error('vorm');
    if ((d.v || 1) < DATA_VERSION) {
      // Veiligheidskopie van de oude data vóór het overzetten.
      localStorage.setItem(KEY + '.voor-v' + DATA_VERSION, raw);
      return migrate(d);
    }
    return migrate(d);
  } catch (e) {
    // Onleesbare data nooit overschrijven: bewaar apart en begin leeg.
    localStorage.setItem(KEY + '.onleesbaar-' + Date.now(), raw);
    return emptyDb();
  }
}

let db = loadDb();
function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
save();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

// ---------- Opzoeken ----------
const exById = (id) => db.exercises.find((e) => e.id === id);
const exName = (id) => (exById(id) || { name: 'Onbekende oefening' }).name;
const wById = (id) => db.workouts.find((w) => w.id === id);
const typeById = (id) => db.types.find((t) => t.id === id);
const typeName = (id) => (typeById(id) || { name: 'Training' }).name;
const isCardio = (ex) => !!ex && ex.group === 'Cardio';
const finished = () => db.workouts.filter((w) => w.finished).sort((a, b) => b.date.localeCompare(a.date));
const doneSets = (it) => it.sets.filter((s) => s.done);
function groupsInUse() {
  const extra = [...new Set(db.exercises.map((e) => e.group).filter((g) => g && !GROUPS.includes(g)))];
  return GROUPS.concat(extra);
}

function workoutTitle(w) {
  if (w.program) return `5x5 · W${w.program.week} ${w.program.day}`;
  return typeName(w.typeId);
}

// ---------- Tijd ----------
function elapsed(t) { return t.acc + (t.since ? Date.now() - t.since : 0); }
function durationOf(w) { return w.finished || !w.live ? (w.durationMs || 0) : elapsed(w.timer); }

// ---------- Statistiek ----------
function setVolume(ex, s) {
  if (isCardio(ex) || s.kg == null || !s.reps) return 0;
  return s.kg * s.reps * (ex && ex.dumbbell ? 2 : 1);
}
function workoutStats(w, onlyDone = true) {
  let sets = 0, reps = 0, volume = 0, km = 0;
  for (const it of w.items) {
    const ex = exById(it.exId);
    for (const s of it.sets) {
      if (onlyDone && !s.done) continue;
      sets++;
      if (isCardio(ex)) { km += s.km || 0; continue; }
      reps += s.reps || 0;
      volume += setVolume(ex, s);
    }
  }
  return { sets, reps, volume, km, minutes: Math.round(durationOf(w) / 60000) };
}

/** Laatste keer dat deze oefening gedane sets had, buiten de opgegeven training. */
function lastFor(exId, excludeId) {
  for (const w of finished()) {
    if (w.id === excludeId) continue;
    const it = w.items.find((i) => i.exId === exId && doneSets(i).length);
    if (it) return { date: w.date, sets: doneSets(it), w };
  }
  return null;
}

const est1RM = (kg, reps) => (reps === 1 ? kg : kg * (1 + reps / 30));

/** Persoonlijke records van één oefening (alleen afgeronde trainingen). */
function recordsFor(exId, excludeId) {
  const ex = exById(exId);
  const r = { est: null, rm: {}, maxReps: null, maxKm: null, maxMin: null };
  for (const w of finished()) {
    if (w.id === excludeId) continue;
    for (const it of w.items) {
      if (it.exId !== exId) continue;
      for (const s of doneSets(it)) addToRecords(r, ex, s, w.date);
    }
  }
  return r;
}
function addToRecords(r, ex, s, date) {
  const better = (cur, val) => !cur || val > cur.val;
  if (isCardio(ex)) {
    if (s.km && better(r.maxKm, s.km)) r.maxKm = { val: s.km, date };
    if (s.min && better(r.maxMin, s.min)) r.maxMin = { val: s.min, date };
    return;
  }
  if (!s.reps) return;
  if (s.kg == null || s.kg === 0) {
    if (better(r.maxReps, s.reps)) r.maxReps = { val: s.reps, date };
    return;
  }
  if (s.reps <= 12 && better(r.est, est1RM(s.kg, s.reps))) r.est = { val: est1RM(s.kg, s.reps), date, from: s };
  for (const n of [1].concat(RM_REPS)) {
    if (s.reps >= n && better(r.rm[n], s.kg)) r.rm[n] = { val: s.kg, date };
  }
}
/** Nieuwe records die deze training oplevert ten opzichte van alles ervoor. */
function newRecords(w) {
  const out = [];
  for (const it of w.items) {
    const ex = exById(it.exId);
    if (!ex) continue;
    const before = recordsFor(it.exId, w.id);
    const hadAny = finished().some((o) => o.id !== w.id && o.items.some((i) => i.exId === it.exId && doneSets(i).length));
    if (!hadAny) continue; // eerste keer is geen record
    const after = JSON.parse(JSON.stringify(before));
    for (const s of doneSets(it)) addToRecords(after, ex, s, w.date);
    const nm = ex.name;
    if (isCardio(ex)) {
      if (after.maxKm && (!before.maxKm || after.maxKm.val > before.maxKm.val)) out.push(`${nm}: langste afstand ${fmtNum(after.maxKm.val)} km`);
      if (after.maxMin && (!before.maxMin || after.maxMin.val > before.maxMin.val)) out.push(`${nm}: langste duur ${fmtNum(after.maxMin.val)} min`);
      continue;
    }
    if (after.maxReps && (!before.maxReps || after.maxReps.val > before.maxReps.val)) out.push(`${nm}: meeste reps ${after.maxReps.val}`);
    const byVal = {};
    for (const n of [1].concat(RM_REPS)) {
      if (after.rm[n] && (!before.rm[n] || after.rm[n].val > before.rm[n].val)) (byVal[after.rm[n].val] = byVal[after.rm[n].val] || []).push(n);
    }
    for (const v of Object.keys(byVal).sort((a, b) => b - a)) out.push(`${nm}: ${byVal[v].join('/')}RM ${fmtNum(+v)} kg`);
    if (after.est && (!before.est || after.est.val > before.est.val + 0.01)) out.push(`${nm}: geschat 1RM ${fmtNum(round1(after.est.val))} kg`);
  }
  return out;
}

// ---------- Trainingsscore ----------
// Elke training geeft punten (minuten, max 150). De score is een glijdend gemiddelde waarin recente
// dagen zwaarder tellen (halfwaardetijd ~2 weken). Train je niet, dan zakt hij geleidelijk.
const SCORE_TAU = 21;   // dagen
const SCORE_K = 20;     // schaal: ~4-5× per week een uur ≈ 85
const dayKey = (d) => { const x = new Date(d); return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
function workoutLoad(w) {
  const min = Math.round(durationOf(w) / 60000);
  if (min > 0) return Math.min(min, 150);
  return Math.min(workoutStats(w).sets * 2.5, 150);
}
function scoreSeries(days) {
  const list = finished();
  const today = dayKey(Date.now());
  const loads = {};
  for (const w of list) { const k = dayKey(w.date); loads[k] = (loads[k] || 0) + workoutLoad(w); }
  const first = list.length ? dayKey(list[list.length - 1].date) : today;
  let ctl = 0; const out = [];
  for (let t = first; t <= today; t += 86400000) {
    // tolerant voor zomertijd: rond af op dag
    const k = dayKey(t + 3600000 * 3);
    ctl += ((loads[k] || 0) - ctl) / SCORE_TAU;
    out.push({ t: k, score: Math.round(100 * (1 - Math.exp(-ctl / SCORE_K))) });
    t = k;
  }
  return days ? out.slice(-days) : out;
}
function scoreNow() {
  const s = scoreSeries(8);
  if (!s.length) return { score: 0, delta: 0 };
  return { score: s[s.length - 1].score, delta: s[s.length - 1].score - s[0].score };
}

// ---------- 5x5 ----------
const fiveKey = (week, day) => week + day;
function fiveDoneCount() { return Object.keys(db.five.done).filter((k) => db.five.done[k]).length; }
const FIVE_TOTAL = PROGRAM_5X5.weeks.reduce((n, w) => n + w.days.length, 0);
function fiveCurrentWeek() {
  for (const w of PROGRAM_5X5.weeks) if (w.days.some((d) => !db.five.done[fiveKey(w.week, d.id)])) return w.week;
  return null; // programma af
}
function fiveDay(week, day) {
  const w = PROGRAM_5X5.weeks.find((x) => x.week === week);
  return w && w.days.find((d) => d.id === day);
}
/** Zorgt dat de 5x5-oefeningen in je lijst staan en geeft hun id's terug. */
function ensureExercise(name, group) {
  let e = db.exercises.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!e) { e = { id: uid(), name, group: group || 'Overig', note: '', step: 2.5, dumbbell: false }; db.exercises.push(e); }
  if (e.archived) e.archived = false;
  return e;
}

// ---------- Opmaak ----------
function round1(n) { return Math.round(n * 10) / 10; }
function fmtNum(n) { return n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ','); }
function fmtThousands(n) { return Math.round(n).toLocaleString('nl-NL'); }
function fmtVolume(kg) { return kg >= 10000 ? `${fmtNum(round1(kg / 1000))} t` : `${fmtThousands(kg)} kg`; }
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
function fmtMin(ms) {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}u ${String(m % 60).padStart(2, '0')}m`;
}
function fmtSet(ex, s) {
  if (isCardio(ex)) {
    return [s.min ? `${fmtNum(s.min)} min` : '', s.km ? `${fmtNum(s.km)} km` : '', s.note || ''].filter(Boolean).join(' · ') || '–';
  }
  return `${s.kg == null ? 'eigen gew.' : fmtNum(s.kg) + ' kg'} × ${s.reps ?? '?'}`;
}
function fmtSets(exId, sets) {
  const ex = exById(exId);
  if (!sets || !sets.length) return '';
  if (isCardio(ex)) return sets.map((s) => fmtSet(ex, s)).join(' | ');
  const kgs = sets.map((s) => s.kg);
  if (kgs.every((k) => k === kgs[0])) {
    const reps = sets.map((s) => s.reps).join(', ');
    return kgs[0] == null ? `eigen gewicht × ${reps}` : `${fmtNum(kgs[0])} kg × ${reps}`;
  }
  return sets.map((s) => (s.kg == null ? `${s.reps}` : `${fmtNum(s.kg)}×${s.reps}`)).join(', ');
}
const pad2 = (n) => String(n).padStart(2, '0');
function toDateInput(iso) { const d = new Date(iso); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function toTimeInput(iso) { const d = new Date(iso); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
function fromInputs(dateStr, timeStr, fallbackIso) {
  const [y, m, d] = (dateStr || '').split('-').map(Number);
  const [hh, mm] = (timeStr || '00:00').split(':').map(Number);
  if (!y || !m || !d) return fallbackIso;
  return new Date(y, m - 1, d, hh || 0, mm || 0).toISOString();
}

// ---------- Workout-tekst herkennen (bv. crossfit) ----------
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const singular = (s) => s.split(' ').map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)).join(' ');
const SKIP_WORDS = /^(amrap|emom|for time|rounds?|rondes?|tabata|rest|rust|min|minutes?|minuten|sec|seconden|x|cap|time cap|buy in|cash out|then|daarna|wod|warm ?up|warming ?up)$/;

/** Geeft {found:[{exId, reps}], unknown:[naam]} voor een stuk tekst. */
function parseWorkoutText(text) {
  const found = [], unknown = [], seen = new Set();
  const lib = db.exercises.filter((e) => !e.archived).map((e) => ({ e, key: singular(norm(e.name)) }))
    .sort((a, b) => b.key.length - a.key.length);
  const parts = String(text || '').split(/[\n,;•·+|]+|\s-\s|\bthen\b|\bdaarna\b/i);
  for (let part of parts) {
    part = part.trim();
    if (part.includes(':')) part = part.slice(part.lastIndexOf(':') + 1).trim(); // kopje zoals "AMRAP 20 min:"
    if (!part) continue;
    if (/^(amrap|emom|for time|tabata|\d+\s*(rounds?|rondes?)\b)/i.test(part)) continue;
    const repsMatch = part.match(/^\s*(\d+)\s*(x\s*)?(?![\d.,]*\s*(m|km|cal|kcal|sec|s|min)\b)/i);
    const reps = repsMatch ? Number(repsMatch[1]) : null;
    let name = part.replace(/^[\s\d.,x×/-]*(m|km|cal|kcal|sec|s|min|meter|reps?|rounds?|rondes?)?\b/i, '').trim();
    const key = singular(norm(name));
    if (!key || SKIP_WORDS.test(key) || key.length < 3 || /^\d/.test(key)) continue;
    const hit = lib.find((x) => key === x.key || key.includes(x.key) || (x.key.length > 4 && x.key.includes(key)));
    if (hit) {
      if (!seen.has(hit.e.id)) { seen.add(hit.e.id); found.push({ exId: hit.e.id, reps }); }
    } else {
      const label = name.replace(/\s+/g, ' ').trim();
      if (label.length <= 40 && !unknown.some((u) => norm(u) === norm(label))) unknown.push(label.charAt(0).toUpperCase() + label.slice(1));
    }
  }
  return { found, unknown };
}
