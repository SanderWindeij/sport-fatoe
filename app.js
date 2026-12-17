'use strict';
/* Sport Fatoe – schermen en bediening. Data en berekeningen staan in data.js. */

const STEPS = [1, 2.5, 5];
const ui = {
  tab: 'home', overlay: null, sheet: null,
  c: null,                 // samenstellen: {typeId, five, pick, search, ppl, text, showText}
  exId: null, wId: null,   // detailschermen
  histType: 'all', chart: 'count', showChart: false,
  month: null,             // inzichten {y, m}
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, one, more) => `${n} ${n === 1 ? one : more}`;

// ---------- Meldingen met ongedaan maken ----------
let toastTimer, undoFn = null;
function toast(msg, undo) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
  undoFn = undo || null;
  el.innerHTML = esc(msg) + (undo ? ' <button data-a="undo">Ongedaan maken</button>' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.remove(); undoFn = null; }, undo ? 5000 : 2400);
}
function withUndo(msg, fn) {
  const snap = JSON.stringify(db);
  fn(); save(); render();
  toast(msg, () => { db = JSON.parse(snap); save(); render(); });
}

// ---------- Iconen ----------
const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const I = {
  home: svg('<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>'),
  cal: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
  chart: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  list: svg('<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  back: svg('<path d="m15 6-6 6 6 6"/>'),
  next: svg('<path d="m9 6 6 6-6 6"/>'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  up: svg('<path d="m6 15 6-6 6 6"/>'),
  down: svg('<path d="m6 9 6 6 6-6"/>'),
  check: svg('<path d="m5 12 5 5 9-10"/>', 'stroke-width="3"'),
  redo: svg('<path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"/>', 'stroke-width="2.5"'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  swap: svg('<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>'),
  trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6"/>'),
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
};

// ---------- Hoofdweergave ----------
function render() {
  const app = document.getElementById('app');
  const active = db.activeId && wById(db.activeId);
  if (ui.overlay === 'workout' && !active) ui.overlay = null;
  let html;
  switch (ui.overlay) {
    case 'compose': html = viewCompose(); break;
    case 'workout': html = viewWorkout(active, active.live ? 'live' : 'later'); break;
    case 'wdetail': html = wById(ui.wId) ? viewWorkout(wById(ui.wId), 'edit') : viewTab(); break;
    case 'exdetail': html = exById(ui.exId) ? viewExDetail() : viewTab(); break;
    case 'settings': html = viewSettings(); break;
    case 'programs': html = viewPrograms(); break;
    case 'progedit': html = ui.pe && progById(ui.pe.pid) ? viewProgEdit() : viewPrograms(); break;
    default: html = viewTab();
  }
  app.innerHTML = html;
  renderSheet();
  updateWakeLock();
  tick();
}
function viewTab() {
  ui.overlay = null;
  const body = ui.tab === 'hist' ? viewHistory() : ui.tab === 'ins' ? viewInsights() : ui.tab === 'ex' ? viewExercises() : viewHome();
  const b = (id, icon, label) => `<button class="${ui.tab === id ? 'on' : ''}" data-a="tab" data-v="${id}">${icon}${label}</button>`;
  return body + `<nav class="tabs">${b('home', I.home, 'Vandaag')}${b('hist', I.cal, 'Geschiedenis')}${b('ins', I.chart, 'Inzichten')}${b('ex', I.list, 'Oefeningen')}</nav>`;
}
function go(overlay, extra = {}) { Object.assign(ui, extra); ui.overlay = overlay; ui.sheet = null; render(); window.scrollTo(0, 0); }

// ---------- Vandaag ----------
function backupDue() {
  const s = db.settings;
  if (!s.backupReminder || finished().length < 2) return false;
  const month = 30 * 86400000;
  if (s.reminderSnooze && Date.now() - s.reminderSnooze < month) return false;
  return !s.lastBackup || Date.now() - s.lastBackup > month;
}
function viewHome() {
  const active = db.activeId && wById(db.activeId);
  const { score, delta } = scoreNow();
  const list = finished();
  let msg;
  if (!list.length) msg = 'Je score groeit mee met elke training die je doet.';
  else if (delta > 2) msg = 'Lekker ritme. Blijf zo doorgaan, dan blijft hij stijgen.';
  else if (delta < -2) msg = 'Je score zakt een beetje. Eén training en hij klimt weer.';
  else msg = 'Stabiel. Train regelmatig om hem verder omhoog te krijgen.';
  const deltaTxt = delta > 0 ? `+${delta} deze week` : delta < 0 ? `${delta} deze week` : 'gelijk deze week';
  const ring = 2 * Math.PI * 40;
  let h = `<main class="page ${active ? '' : 'with-dock'}">
    <div class="spread center-y"><div><div class="sub">${esc(fmtDate(new Date().toISOString(), true))}</div><h1>Vandaag</h1></div>
    <button class="iconbtn round-bg" data-a="settings" aria-label="Instellingen">${I.gear}</button></div>`;
  if (active) {
    h += `<button class="card hl resume" data-a="resume"><div class="grow"><div class="strong">Verder met training</div>
      <div class="sub">${esc(workoutTitle(active))}${active.live ? ' · <span class="clock-total">' + fmtClock(elapsed(active.timer)) + '</span>' : ' · achteraf invullen'}</div></div>${I.next}</button>`;
  }
  if (backupDue()) {
    h += `<div class="card warn"><div class="strong">Tijd voor een backup</div>
      <div class="sub">Je gegevens staan alleen op deze telefoon. Bewaar af en toe een kopie.</div>
      <div class="row"><button class="btn primary small grow" data-a="exportData">Backup maken</button>
      <button class="btn grey small" data-a="snoozeBackup">Later</button></div></div>`;
  }
  h += `<section class="card score-card"><svg class="ring" viewBox="0 0 100 100" role="img" aria-label="Trainingsscore ${score} van 100">
      <circle cx="50" cy="50" r="40" stroke="#2E2E33" stroke-width="10" fill="none"/>
      <circle cx="50" cy="50" r="40" stroke="#FF9D4D" stroke-width="10" fill="none" stroke-linecap="round"
        stroke-dasharray="${(ring * score) / 100} ${ring}" transform="rotate(-90 50 50)"/>
      <text x="50" y="58" text-anchor="middle" font-size="26" font-weight="800" fill="#F2F2F2">${score}</text></svg>
    <div class="grow"><div class="strong">Trainingsscore</div>
    <div class="sub ${delta > 0 ? 'good' : delta < 0 ? 'bad' : ''}" style="font-weight:600">${deltaTxt}</div>
    <div class="sub">${msg}</div></div></section>`;
  h += programCard('home');
  const now = new Date();
  const monthList = list.filter((w) => { const d = new Date(w.date); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
  const counts = {};
  monthList.forEach((w) => { counts[w.typeId] = (counts[w.typeId] || 0) + 1; });
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const mins = monthList.reduce((n, w) => n + (w.durationMs || 0), 0);
  const monthName = now.toLocaleDateString('nl-NL', { month: 'long' });
  h += `<section class="card"><div class="spread"><div class="strong" style="font-size:16px">${monthName.charAt(0).toUpperCase() + monthName.slice(1)}</div>
    <div class="sub">${plural(monthList.length, 'training', 'trainingen')} · ${fmtMin(mins)}</div></div>`;
  if (top.length) {
    h += `<div class="stat-grid" style="grid-template-columns:repeat(${top.length},1fr)">` + top.map(([t, n]) => `<div><div class="big">${n}×</div><div class="sub">${esc(typeName(t))}</div></div>`).join('') + '</div>';
  } else h += '<div class="sub">Nog geen trainingen deze maand.</div>';
  if (list[0]) h += `<div class="sub">Laatste: ${esc(fmtDate(list[0].date))} · ${esc(workoutTitle(list[0]))} · ${fmtMin(list[0].durationMs || 0)}${list[0].feel ? ` · gevoel ${list[0].feel}/5` : ''}</div>`;
  h += '</section>';
  h += `<section class="card"><div class="spread center-y"><div class="strong" style="font-size:16px">Afgelopen maanden</div>
    <div class="seg mini"><button class="${ui.chart === 'count' ? 'on' : ''}" data-a="chart" data-v="count">Trainingen</button>
    <button class="${ui.chart === 'score' ? 'on' : ''}" data-a="chart" data-v="score">Score</button></div></div>
    ${ui.chart === 'count' ? chartMonths() : chartScore()}</section>`;
  h += '</main>';
  if (!active) h += `<div class="dock"><div><button class="btn primary block xl" data-a="compose">Nieuwe training</button></div></div>`;
  return h;
}

function chartMonths() {
  const now = new Date(); const months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push({ y: d.getFullYear(), m: d.getMonth(), n: 0 }); }
  for (const w of finished()) { const d = new Date(w.date); const mm = months.find((x) => x.y === d.getFullYear() && x.m === d.getMonth()); if (mm) mm.n++; }
  const max = Math.max(4, ...months.map((x) => x.n));
  const W = 320, H = 130, bw = 34, gap = (W - bw * 6) / 6;
  const bars = months.map((x, i) => {
    const bh = Math.round((x.n / max) * 80); const X = gap / 2 + i * (bw + gap);
    const lbl = new Date(x.y, x.m, 1).toLocaleDateString('nl-NL', { month: 'short' }).replace('.', '');
    return `<rect x="${X}" y="${100 - bh}" width="${bw}" height="${Math.max(bh, 2)}" rx="5" fill="${i === 5 ? '#FF9D4D' : '#A45A1E'}"/>
      <text x="${X + bw / 2}" y="${94 - bh}" text-anchor="middle" font-size="12" font-weight="700" fill="#F2F2F2">${x.n || ''}</text>
      <text x="${X + bw / 2}" y="120" text-anchor="middle" font-size="11" fill="#A8A8B0">${lbl}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trainingen per maand">${bars}</svg>`;
}
function chartScore() {
  const s = scoreSeries(84);
  if (s.length < 2) return '<div class="sub">Na een paar trainingen zie je hier je score door de tijd.</div>';
  const pts = s.filter((_, i) => (s.length - 1 - i) % 7 === 0);
  if (pts.length < 2) pts.unshift(s[0]);
  const W = 320, H = 130, n = pts.length;
  const xy = pts.map((p, i) => [10 + (i * (W - 20)) / (n - 1), 100 - p.score * 0.9]);
  const first = new Date(pts[0].t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trainingsscore laatste weken">
    <path d="M0 10H${W}M0 55H${W}M0 100H${W}" stroke="#2E2E33"/>
    <polyline points="${xy.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#FF9D4D" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${xy[n - 1][0]}" cy="${xy[n - 1][1]}" r="4" fill="#FF9D4D"/>
    <text x="0" y="120" font-size="11" fill="#A8A8B0">${first}</text><text x="${W}" y="120" text-anchor="end" font-size="11" fill="#A8A8B0">nu</text></svg>`;
}

// ---------- Programmakaart ----------
function programCard(where) { return db.settings.activeProgram === FIVE_TYPE ? fiveCard(where) : progCard(where); }
function progCard(where) {
  const p = activeProg();
  if (!p) return '';
  const c = where === 'compose' ? ui.c : null;
  if (!p.days.some((d) => d.items.length)) {
    return `<section class="card hl"><div class="strong" style="font-size:16px">${esc(p.name)}</div>
      <div class="sub">Dit programma is nog leeg. Voeg dagen en oefeningen toe.</div>
      <button class="btn soft small" data-a="editProg" data-v="${p.id}">Programma bewerken</button></section>`;
  }
  const st = progStatus(p);
  const selId = c && c.prog ? c.prog.day : null;
  let h = `<section class="card hl"><div class="spread center-y"><div class="strong" style="font-size:16px">${esc(p.name)}</div>
    <div class="sub">ronde ${st.round}</div></div><div class="five-days">` + st.days.map((x) => {
      const sel = selId === x.d.id, nxt = !selId && st.next === x.d.id;
      const ago = x.last ? daysAgo(x.last) : null;
      const sub = sel ? 'gekozen' : nxt ? 'volgende' : x.last ? (ago ? `${ago} ${ago === 1 ? 'dag' : 'dgn'}` : 'vandaag') : 'nieuw';
      return `<button class="five-day ${sel ? 'sel' : nxt ? 'next' : ''}" data-a="pickProg" data-v="${x.d.id}">
        <span class="s">Dag</span><span class="l">${p.days.indexOf(x.d) + 1}</span><span class="s">${sub}</span></button>`;
    }).join('') + '</div>';
  const d = p.days.find((x) => x.id === (selId || st.next));
  if (d) {
    h += `<div><div class="strong">${esc(dayLabel(p, d))}${d.name ? ' · ' + esc(d.name) : ''}</div>${d.focus ? `<div class="sub">${esc(d.focus)}</div>` : ''}</div>`;
    if (c) {
      h += '<div class="plan-list">' + d.items.map((pi) => {
        const e = exById(pi.exId);
        const sub = [e && e.pattern, e && e.perSide ? 'per kant' : ''].filter(Boolean).join(' · ');
        return `<div class="plan-row"><div class="grow"><div class="strong">${esc(exName(pi.exId))}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>
          <b>${pi.sets} × ${rangeTxt(pi.min, pi.max)}${e ? UNIT[unitOf(e)].short : ''}</b></div>`;
      }).join('') + '</div>';
    } else h += `<div class="sub">${d.items.map((pi) => esc(exName(pi.exId))).join(' · ')}</div>`;
  }
  return h + '</section>';
}

// ---------- 5x5-kaart ----------
function fiveCard(where) {
  if (db.settings.activeProgram !== FIVE_TYPE) return '';
  const cur = fiveCurrentWeek();
  if (!cur) return where === 'home' ? '' : '<div class="card"><div class="strong">5x5 Ultra afgerond</div><div class="sub">Alle 12 weken gedaan. Knap!</div></div>';
  const c = where === 'compose' ? ui.c : null;
  const week = c && c.fiveWeek ? c.fiveWeek : cur;
  const wk = PROGRAM_5X5.weeks.find((w) => w.week === week);
  const done = fiveDoneCount();
  let h = `<section class="card hl"><div class="spread center-y">
    ${c ? `<button class="iconbtn" data-a="fiveWeek" data-v="-1" aria-label="Vorige week" ${week <= 1 ? 'disabled' : ''}>${I.back}</button>` : ''}
    <div class="grow"><div class="strong" style="font-size:16px">5x5 Ultra · week ${week}</div><div class="sub">${done} van ${FIVE_TOTAL} gedaan</div></div>
    ${c ? `<button class="iconbtn" data-a="fiveWeek" data-v="1" aria-label="Volgende week" ${week >= PROGRAM_5X5.weeks.length ? 'disabled' : ''}>${I.next}</button>` : ''}</div>
    <div class="bar"><div style="width:${Math.round((done / FIVE_TOTAL) * 100)}%"></div></div>
    <div class="five-days">` + wk.days.map((d) => {
      const isDone = !!db.five.done[fiveKey(week, d.id)];
      const sel = c && c.five && c.five.week === week && c.five.day === d.id;
      return `<button class="five-day ${sel ? 'sel' : isDone ? 'done' : ''}" data-a="pickFive" data-w="${week}" data-v="${d.id}">
        <span class="l">${d.id}</span><span class="s">${sel ? 'gekozen' : isDone ? 'klaar' : 'open'}</span></button>`;
    }).join('') + '</div>';
  const show = c && c.five && c.five.week === week ? fiveDay(week, c.five.day) : wk.days.find((d) => !db.five.done[fiveKey(week, d.id)]);
  if (show) h += `<div class="sub">${c && c.five ? '' : 'Nog te doen: '}<span class="strong">${show.id} · ${esc(show.name)}</span> · ` +
    show.ex.map((e) => `${esc(e.n.toLowerCase())} ${e.s.map((s) => fmtNum(s[2])).filter((v, i, a) => a.indexOf(v) === i).join(' / ')}`).join(' · ') + '</div>';
  return h + '</section>';
}

// ---------- Nieuwe training ----------
function typeUsage() {
  const n = {};
  finished().forEach((w) => { n[w.typeId] = (n[w.typeId] || 0) + 1; });
  return db.types.filter((t) => !t.program && !t.archived).sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0));
}
function viewCompose() {
  const c = ui.c;
  let h = `<main class="page with-dock compose"><div class="spread center-y"><h1>Nieuwe training</h1>
    <button class="iconbtn" data-a="closeOverlay" aria-label="Sluiten">${I.x}</button></div>`;
  h += programCard('compose');
  if ((db.settings.activeProgram === FIVE_TYPE && fiveCurrentWeek()) || activeProg()) h += '<div class="divider"><span>of eigen training</span></div>';
  if (c.five) {
    h += `<div class="sub center">Je doet 5x5 · week ${c.five.week} ${c.five.day}. Extra oefeningen kun je tijdens de training toevoegen.<br>
      <button class="linkbtn" data-a="pickFive" data-w="${c.five.week}" data-v="${c.five.day}">Toch een eigen training</button></div>`;
  } else if (c.prog) {
    h += `<div class="sub center">Wisselen of extra oefeningen toevoegen kan tijdens de training.<br>
      <button class="linkbtn" data-a="pickProg" data-v="${c.prog.day}">Toch een eigen training</button></div>`;
  } else {
    h += '<div class="chips">' + typeUsage().map((t) => `<button class="chip ${c.typeId === t.id ? 'on' : ''}" data-a="pickType" data-v="${t.id}">${esc(t.name)}</button>`).join('') +
      '<button class="chip outline" data-a="newType">+ Nieuwe soort</button></div>';
    const tpls = db.templates.filter((t) => !c.typeId || t.typeId === c.typeId);
    if (tpls.length) {
      h += '<div class="label">Opgeslagen trainingen</div>' + tpls.map((t) => `<div class="tpl ${c.templateId === t.id ? 'on' : ''}">
        <button class="grow" data-a="useTemplate" data-v="${t.id}"><div class="strong">${esc(t.name)}</div>
        <div class="sub">${esc(t.exIds.map(exName).join(', '))}</div></button>
        <button class="iconbtn" data-a="delTemplate" data-v="${t.id}" aria-label="Verwijder ${esc(t.name)}">${I.x}</button></div>`).join('');
    }
    h += `<button class="btn dashed" data-a="toggleText">${c.showText ? 'Tekst verbergen' : 'Workout-tekst plakken (bv. crossfit)'}</button>`;
    if (c.showText) {
      h += `<textarea id="wod-text" class="textarea" rows="4" placeholder="bv. AMRAP 20 min: 10 push-ups, 200m ski erg, 15 box jumps">${esc(c.text)}</textarea>
        <div id="wod-result" class="stack">${wodResult(parseWorkoutText(c.text))}</div>`;
    }
    h += `<label class="search">${I.search}<input id="search" type="search" placeholder="Zoek oefening…" value="${esc(c.search)}" autocomplete="off"></label>
      <div class="chips">${['Alles'].concat(PPL).map((p) => `<button class="chip ${c.ppl === p ? 'on' : ''}" data-a="ppl" data-v="${p}">${p}</button>`).join('')}</div>
      <div id="pick-list" class="stack">${pickList()}</div>
      <button class="btn dashed" data-a="newEx" data-v="compose">+ Nieuwe oefening</button>`;
  }
  const n = c.five || c.prog ? 0 : c.pick.length;
  const progDay = c.prog && progById(c.prog.pid) && progById(c.prog.pid).days.find((x) => x.id === c.prog.day);
  h += `</main><div class="dock no-tabs"><div><div class="label center" style="margin:0 0 6px">${c.five || c.prog ? '' : n ? plural(n, 'oefening', 'oefeningen') + ' gekozen' : 'Zonder oefeningen kan ook (bv. hardlopen)'}</div>
    <div class="two"><button class="btn soft" data-a="startLater">Achteraf invullen</button>
    <button class="btn primary" data-a="startLive">${c.five ? `Start 5x5 · ${c.five.day}` : progDay ? `Start ${dayLabel(progById(c.prog.pid), progDay)}` : 'Nu starten'}</button></div></div></div>`;
  return h;
}
function wodResult(p) {
  let h = '';
  if (p.found.length) h += '<div class="sub">Herkend en aangevinkt: <span class="strong">' + p.found.map((f) => esc(exName(f.exId))).join(', ') + '</span></div>';
  h += p.unknown.map((u) => `<div class="unknown"><span>"${esc(u)}" ken ik nog niet</span>
    <button class="linkbtn" data-a="newEx" data-v="compose" data-name="${esc(u)}">+ Toevoegen</button></div>`).join('');
  return h;
}
function applyWodText() {
  const c = ui.c;
  const p = parseWorkoutText(c.text);
  c.textReps = {};
  for (const f of p.found) { if (!c.pick.includes(f.exId)) c.pick.push(f.exId); if (f.reps) c.textReps[f.exId] = f.reps; }
  return p;
}
function pickList() {
  const c = ui.c;
  const q = c.search.trim().toLowerCase();
  const items = db.exercises.filter((e) => !e.archived && (!q || e.name.toLowerCase().includes(q)) &&
    (c.ppl === 'Alles' || pplOf(e.group) === c.ppl || c.pick.includes(e.id)));
  if (!items.length) return db.exercises.some((e) => !e.archived) ? '<div class="empty">Geen oefening gevonden.</div>' : '<div class="empty">Nog geen oefeningen. Voeg je eerste toe.</div>';
  let h = '';
  const chosen = c.pick.map(exById).filter(Boolean);
  if (chosen.length) h += '<div class="label">Gekozen</div>' + chosen.map(pickRow).join('');
  for (const g of groupsInUse()) {
    const list = items.filter((e) => (e.group || 'Overig') === g && !c.pick.includes(e.id)).sort((a, b) => a.name.localeCompare(b.name));
    if (list.length) h += `<div class="label">${esc(g)}</div>` + list.map(pickRow).join('');
  }
  return h;
}
function pickRow(e) {
  const nr = ui.c.pick.indexOf(e.id) + 1;
  const l = lastFor(e.id);
  return `<button class="pick ${nr ? 'on' : ''}" data-a="togglePick" data-v="${e.id}"><div class="box">${nr || ''}</div>
    <div class="grow"><div class="n">${esc(e.name)}</div>
    <div class="l">${l ? `Vorige: <span class="strong">${esc(fmtSets(e.id, l.sets))}</span> · ${esc(fmtDate(l.date))}` : 'Nog niet gedaan'}</div></div></button>`;
}

function plannedFromLast(exId, repsHint) {
  const l = lastFor(exId);
  if (l) return l.sets.map((s) => ({ kg: s.kg ?? null, reps: s.reps ?? null, min: s.min ?? null, km: s.km ?? null, note: s.note || '', done: false }));
  if (repsHint) return [{ kg: null, reps: repsHint, done: false }];
  return [];
}
function startWorkout(live) {
  const c = ui.c;
  let items = [], typeId = c.typeId, program = null;
  if (c.five) {
    const day = fiveDay(c.five.week, c.five.day);
    typeId = FIVE_TYPE;
    program = { week: c.five.week, day: c.five.day };
    items = day.ex.map((e) => {
      const ex = ensureExercise(e.n, FIVE_GROUPS[e.n]);
      let b = 0;
      return { exId: ex.id, sets: e.s.map(([type, reps, kg]) => ({ kg, reps, done: false, label: type === 'top' ? 'Top' : `Back ${++b}` })) };
    });
  } else if (c.prog) {
    const p = progById(c.prog.pid), d = p.days.find((x) => x.id === c.prog.day);
    typeId = p.typeId;
    program = { pid: p.id, day: d.id, label: dayLabel(p, d), name: d.name || '' };
    items = d.items.filter((pi) => exById(pi.exId)).map((pi) => {
      const plan = { sets: pi.sets, min: pi.min, max: pi.max };
      return { exId: pi.exId, plan, sets: plannedSets(pi.exId, plan) };
    });
  } else {
    if (!typeId) { toast('Kies eerst een soort training'); return; }
    items = c.pick.map((exId) => ({ exId, sets: plannedFromLast(exId, c.textReps && c.textReps[exId]) }));
  }
  const now = Date.now();
  const w = { id: uid(), date: new Date(now).toISOString(), finished: false, live, typeId, program,
    text: c.five || c.prog ? '' : (c.text || '').trim(), durationMs: live ? 0 : 60 * 60000,
    timer: { acc: 0, since: live ? now : null }, rest: { acc: 0, since: null }, feel: null, note: '', items };
  db.workouts.push(w);
  db.activeId = w.id;
  save();
  go('workout');
}

// ---------- Training (live, achteraf en wijzigen) ----------
function viewWorkout(w, mode) {
  const live = mode === 'live';
  let h = `<header class="wbar"><div class="wbar-in">
    <button class="iconbtn" data-a="${mode === 'edit' ? 'closeOverlay' : 'toHome'}" aria-label="Terug">${I.back}</button>
    <div class="grow"><div class="strong" style="font-size:17px">${esc(workoutTitle(w))}</div>
    <div class="sub">${w.program ? esc(w.program.pid ? w.program.name || typeName(w.typeId) : fiveDay(w.program.week, w.program.day).name) : mode === 'later' ? 'Achteraf invullen' : mode === 'edit' ? esc(fmtDate(w.date)) : esc(typeName(w.typeId))}</div></div>
    ${live ? `<div style="text-align:right"><div class="sub">Totaal</div><div class="strong clock-total" style="font-size:17px">${fmtClock(elapsed(w.timer))}</div></div>` : ''}
    </div></header><main class="page ${live || mode === 'later' ? 'with-bottombar' : 'no-tabs-page'}">`;
  if (mode !== 'live') {
    h += `<section class="card"><div class="three">
      <label class="field">Datum<input type="date" data-f="wdate" value="${toDateInput(w.date)}"></label>
      <label class="field">Begintijd<input type="time" data-f="wtime" value="${toTimeInput(w.date)}"></label>
      <label class="field">Duur (min)<input type="text" inputmode="numeric" data-f="wdur" value="${Math.round((w.durationMs || 0) / 60000)}"></label></div>`;
    if (mode === 'edit') {
      const st = workoutStats(w);
      h += `<div class="sub">${plural(st.sets, 'set', 'sets')} · ${fmtThousands(st.reps)} reps · ${fmtVolume(st.volume)}${st.km ? ` · ${fmtNum(round1(st.km))} km` : ''}</div>
        <div class="label">Gevoel</div>${feelPicker(w.feel, 'wfeel')}
        <label class="field">Notitie<textarea class="textarea" data-f="wnote" rows="2" placeholder="Hoe ging het?">${esc(w.note)}</textarea></label>`;
    }
    h += '</section>';
  }
  if (w.text) h += `<div class="prev" style="white-space:pre-wrap">${esc(w.text)}</div>`;
  if (!w.items.length) h += `<div class="empty">${mode === 'edit' ? 'Geen oefeningen in deze training.' : 'Nog geen oefeningen. Voeg ze toe, of rond direct af (bv. bij hardlopen of een les).'}</div>`;
  const firstOpen = live ? w.items.findIndex((it) => it.sets.some((s) => !s.done)) : -1;
  w.items.forEach((it, idx) => {
    const ex = exById(it.exId);
    const prev = lastFor(it.exId, w.id);
    const nDone = it.sets.filter((s) => s.done).length;
    h += `<section class="card ${idx === firstOpen ? 'hl' : ''}" id="ex-${idx}">
      <div class="ex-head"><div class="grow"><h2>${esc(exName(it.exId))}</h2>
      <div class="sub">${it.plan ? `<span class="plan">${it.plan.sets} × ${rangeTxt(it.plan.min, it.plan.max)}${esc(unitSuffix(ex))}</span> · ${nDone}/${it.sets.length}` : `${nDone} van ${it.sets.length} gedaan`}</div></div>
      ${mode !== 'edit' && ex && ex.pattern ? `<button class="btn grey small swapbtn" data-a="swapEx" data-i="${idx}">${I.swap}Wissel</button>` : ''}
      ${idx > 0 ? `<button class="iconbtn" data-a="moveUp" data-i="${idx}" aria-label="Omhoog">${I.up}</button>` : ''}
      <button class="iconbtn" data-a="removeItem" data-i="${idx}" aria-label="Verwijder oefening">${I.x}</button></div>`;
    const parts = [];
    if (prev) parts.push(`Vorige keer (${esc(fmtDate(prev.date))}): <span class="strong">${esc(fmtSets(it.exId, prev.sets))}</span>`);
    else if (mode !== 'edit') parts.push('Vorige keer: nog niet gedaan');
    if (ex && ex.note) parts.push(`Notitie: ${esc(ex.note)}`);
    if (parts.length) h += `<div class="prev">${parts.join('<br>')}</div>`;
    const tip = mode !== 'edit' && it.sets.some((s) => !s.done) ? progressTip(it, w.id) : null;
    if (tip) {
      const u = UNIT[unitOf(ex)].short;
      const txt = tip.dir === 'up'
        ? (tip.kg != null ? `Vorige keer overal ${it.plan.max}${u} gehaald: probeer ${fmtNum(tip.kg)} kg` : `Vorige keer overal ${it.plan.max}${u} gehaald: tijd voor een zwaardere variant`)
        : `Twee keer onder de ${it.plan.min}${u}: probeer ${fmtNum(tip.kg)} kg`;
      h += tip.kg != null ? `<button class="tip ${tip.dir}" data-a="applyTip" data-i="${idx}">${tip.dir === 'up' ? '↑' : '↓'} ${esc(txt)}<span>Toepassen</span></button>`
        : `<div class="tip up">↑ ${esc(txt)}</div>`;
    }
    h += '<div class="sets">' + it.sets.map((s, si) => `<div class="set ${s.done ? 'done' : ''}" id="set-${idx}-${si}">
      <button class="set-main" data-a="editSet" data-i="${idx}" data-s="${si}"><span class="nr">${esc(s.label || si + 1)}</span>
      <span class="val">${esc(fmtSet(ex, s))}</span></button>
      <button class="tick" data-a="tickSet" data-i="${idx}" data-s="${si}" aria-label="${s.done ? 'Niet gedaan' : 'Gedaan'}"><span>${I.check}</span></button></div>`).join('') + '</div>';
    h += `<div class="row"><button class="btn dashed small grow" data-a="addSet" data-i="${idx}">+ extra set</button>
      ${it.sets.some((s) => !s.done) ? `<button class="btn grey small" data-a="tickAll" data-i="${idx}">Alles gedaan</button>` : ''}</div></section>`;
  });
  h += `<button class="btn dashed" data-a="addItem">+ Oefening toevoegen</button>`;
  if (mode === 'edit') {
    h += `<div class="two" style="margin-top:8px"><button class="btn soft" data-a="repeat" data-v="${w.id}">Opnieuw doen</button>
      <button class="btn grey" data-a="saveTemplate" data-v="${w.id}">Bewaar als vaste training</button></div>
      <button class="btn danger small" data-a="deleteWorkout" data-v="${w.id}">Training verwijderen</button>`;
  } else {
    h += `<button class="btn danger small" style="margin-top:20px" data-a="cancelWorkout">Training annuleren</button>`;
  }
  h += '</main>';
  if (live) {
    const running = !!w.rest.since;
    h += `<div class="bottombar"><div class="bottombar-in">
      <div class="grow"><div class="sub">${w.rest.since || w.rest.acc ? 'Sinds laatste set' : 'Start vanzelf bij afvinken'}</div>
      <div class="bigclock clock-rest ${running ? '' : 'paused'}">${fmtClock(elapsed(w.rest))}</div></div>
      <button class="circle go" data-a="restRestart" aria-label="Stopwatch opnieuw starten">${I.redo}</button>
      <button class="circle" data-a="restToggle" aria-label="${running ? 'Pauzeer' : 'Start'} stopwatch">${running ? I.pause : I.play}</button>
      <button class="btn soft" style="height:52px" data-a="finish">Klaar</button></div></div>`;
  } else if (mode === 'later') {
    h += `<div class="bottombar"><div class="bottombar-in"><button class="btn primary grow" data-a="finish">Opslaan</button></div></div>`;
  }
  return h;
}
function feelPicker(val, field) {
  return `<div class="feel">${[1, 2, 3, 4, 5].map((n) => `<button class="${val === n ? 'on' : ''}" data-a="feel" data-f="${field}" data-v="${n}">${n}</button>`).join('')}</div>
    <div class="spread sub" style="font-size:12px"><span>Zwaar, niet fit</span><span>Top, fit!</span></div>`;
}
function currentW() { return ui.overlay === 'wdetail' ? wById(ui.wId) : wById(db.activeId); }

// ---------- Geschiedenis ----------
function viewHistory() {
  const all = finished();
  const usedTypes = [...new Set(all.map((w) => w.typeId))];
  const list = ui.histType === 'all' ? all : all.filter((w) => w.typeId === ui.histType);
  let h = `<main class="page"><h1>Geschiedenis</h1>`;
  if (usedTypes.length > 1) h += '<div class="chips">' + [['all', 'Alles']].concat(usedTypes.map((t) => [t, typeName(t)]))
    .map(([id, n]) => `<button class="chip ${ui.histType === id ? 'on' : ''}" data-a="histType" data-v="${id}">${esc(n)}</button>`).join('') + '</div>';
  if (!list.length) h += '<div class="empty">Nog geen afgeronde trainingen.</div>';
  for (const w of list) {
    const st = workoutStats(w);
    h += `<button class="card hist" data-a="openWorkout" data-v="${w.id}">
      <div class="spread"><div class="strong" style="font-size:16px">${esc(fmtDate(w.date))} · ${esc(workoutTitle(w))}</div>${w.feel ? `<span class="feelbadge">${w.feel}/5</span>` : ''}</div>
      <div class="sub">${fmtMin(w.durationMs || 0)}${st.sets ? ` · ${plural(st.sets, 'set', 'sets')} · ${fmtThousands(st.reps)} reps · ${fmtVolume(st.volume)}` : ''}</div>` +
      w.items.map((it) => `<div class="hist-row"><span class="a">${esc(exName(it.exId))}</span><span class="b">${esc(fmtSets(it.exId, doneSets(it)) || '–')}</span></div>`).join('') +
      (w.note ? `<div class="sub note">${esc(w.note)}</div>` : '') + '</button>';
  }
  return h + '</main>';
}

// ---------- Inzichten ----------
function viewInsights() {
  const now = new Date();
  if (!ui.month) ui.month = { y: now.getFullYear(), m: now.getMonth() };
  const { y, m } = ui.month;
  const list = finished().filter((w) => { const d = new Date(w.date); return d.getFullYear() === y && d.getMonth() === m; });
  const isNow = y === now.getFullYear() && m === now.getMonth();
  const title = new Date(y, m, 1).toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' });
  let sets = 0, reps = 0, vol = 0, mins = 0;
  const feel = list.filter((w) => w.feel).map((w) => w.feel);
  const split = {}, ppl = { Push: 0, Pull: 0, Legs: 0, Overig: 0 }, types = {}, pats = {};
  for (const w of list) {
    const st = workoutStats(w); sets += st.sets; reps += st.reps; vol += st.volume; mins += w.durationMs || 0;
    types[w.typeId] = (types[w.typeId] || 0) + 1;
    for (const it of w.items) {
      const ex = exById(it.exId); const n = doneSets(it).length;
      if (!n) continue;
      for (const g of exGroups(ex)) split[g] = (split[g] || 0) + n;
      ppl[pplOf(exGroups(ex)[0])] += n;
      if (ex && ex.pattern) pats[ex.pattern] = (pats[ex.pattern] || 0) + n;
    }
  }
  let h = `<main class="page"><div class="spread center-y">
    <button class="iconbtn" data-a="month" data-v="-1" aria-label="Vorige maand">${I.back}</button>
    <h1 style="font-size:24px">${title.charAt(0).toUpperCase() + title.slice(1)}</h1>
    <button class="iconbtn" data-a="month" data-v="1" aria-label="Volgende maand" ${isNow ? 'disabled' : ''}>${I.next}</button></div>
    <div class="tiles">
      <div><span>Trainingen</span><b>${list.length}</b></div><div><span>Tijd</span><b>${fmtMin(mins)}</b></div>
      <div><span>Gevoel</span><b>${feel.length ? fmtNum(round1(feel.reduce((a, b) => a + b, 0) / feel.length)) + '/5' : '–'}</b></div>
      <div><span>Sets</span><b>${sets}</b></div><div><span>Reps</span><b>${fmtThousands(reps)}</b></div><div><span>Volume</span><b>${fmtVolume(vol)}</b></div></div>`;
  if (!list.length) return h + '<div class="empty">Geen trainingen in deze maand.</div></main>';
  h += '<section class="card"><div class="strong" style="font-size:15px">Soort training</div>' +
    Object.entries(types).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<div class="hist-row"><span class="a">${esc(typeName(t))}</span><span class="b strong">${n}×</span></div>`).join('') + '</section>';
  const splitArr = Object.entries(split).sort((a, b) => b[1] - a[1]);
  if (splitArr.length) {
    const max = splitArr[0][1];
    h += '<section class="card"><div class="strong" style="font-size:15px">Muscle split <span class="sub">· sets per spiergroep</span></div>' +
      splitArr.map(([g, n]) => `<div class="splitrow"><span>${esc(g)}</span><div class="track"><div style="width:${Math.round((n / max) * 100)}%"></div></div><b>${n}</b></div>`).join('') + '</section>';
    const tot = PPL.reduce((a, p) => a + ppl[p], 0) || 1;
    const cols = { Push: '#FF9D4D', Pull: '#FFC999', Legs: '#A45A1E', Overig: '#5A5A62' };
    h += `<section class="card"><div class="strong" style="font-size:15px">Push · Pull · Legs <span class="sub">· in sets</span></div>
      <div class="stackbar">${PPL.filter((p) => ppl[p]).map((p) => `<div style="width:${(ppl[p] / tot) * 100}%;background:${cols[p]}"></div>`).join('')}</div>
      <div class="legend">${PPL.map((p) => `<span><i style="background:${cols[p]}"></i>${p} <b>${ppl[p]}</b></span>`).join('')}</div></section>`;
  }
  if (Object.keys(pats).length) {
    const max = Math.max(...Object.values(pats));
    h += '<section class="card"><div class="strong" style="font-size:15px">Bewegingspatronen <span class="sub">· sets</span></div>' +
      PATTERNS.map((pt) => `<div class="splitrow wide ${pats[pt] ? '' : 'zero'}"><span>${esc(pt)}</span><div class="track"><div style="width:${Math.round(((pats[pt] || 0) / max) * 100)}%"></div></div><b>${pats[pt] || 0}</b></div>`).join('') +
      (PATTERNS.some((pt) => !pats[pt]) ? `<div class="sub" style="font-size:12px">Weinig gedaan deze maand: ${esc(PATTERNS.filter((pt) => !pats[pt]).join(', ').toLowerCase())}</div>` : '') + '</section>';
  }
  return h + '</main>';
}

// ---------- Oefeningen ----------
function viewExercises() {
  const list = db.exercises.filter((e) => !e.archived);
  let h = `<main class="page"><h1>Oefeningen</h1><button class="btn primary block" data-a="newEx" data-v="ex">+ Nieuwe oefening</button>`;
  if (!list.length) h += '<div class="empty">Nog geen oefeningen. Voeg je eerste toe.</div>';
  for (const g of groupsInUse()) {
    const items = list.filter((e) => (e.group || 'Overig') === g).sort((a, b) => a.name.localeCompare(b.name));
    if (!items.length) continue;
    h += `<div class="label">${esc(g)} <span style="opacity:.6">· ${pplOf(g)}</span></div>` + items.map((e) => {
      const l = lastFor(e.id); const s = l ? l.sets[l.sets.length - 1] : null;
      return `<button class="list-item" data-a="openEx" data-v="${e.id}"><span class="strong">${esc(e.name)}</span><span class="b">${s ? esc(fmtSet(e, s)) : ''}</span></button>`;
    }).join('');
  }
  return h + '</main>';
}
function viewExDetail() {
  const e = exById(ui.exId);
  const r = recordsFor(e.id);
  const sessions = finished().map((w) => ({ w, it: w.items.find((i) => i.exId === e.id && doneSets(i).length) })).filter((x) => x.it);
  let h = `<main class="page no-tabs-page"><button class="back" data-a="closeOverlay">${I.back} Terug</button>
    <div class="spread center-y"><div><h1>${esc(e.name)}</h1><div class="sub">${esc(exGroups(e).join(', '))} · ${pplOf(e.group)}${e.pattern ? ' · ' + esc(e.pattern) : ''} · ${sessions.length}× gedaan${e.dumbbell ? ' · dumbbells' : ''}${e.perSide ? ' · per kant' : ''}</div></div>
    <button class="btn grey small" data-a="editEx" data-v="${e.id}">Wijzig</button></div>`;
  if (e.note) h += `<div class="prev">Notitie: ${esc(e.note)}</div>`;
  const row = (label, rec, unit) => `<div class="rec"><span>${label}</span><b>${rec ? fmtNum(round1(rec.val)) + unit : '–'}</b><i>${rec ? esc(fmtDate(rec.date)) : ''}</i></div>`;
  h += '<section class="card"><div class="strong" style="font-size:15px">Persoonlijke records</div>';
  if (isCardio(e)) h += row('Langste afstand', r.maxKm, ' km') + row('Langste duur', r.maxMin, ' min');
  else if (unitOf(e) !== 'reps') h += row(unitOf(e) === 'm' ? 'Verste afstand' : 'Langste tijd', r.maxAmt, UNIT[unitOf(e)].short) + row('Zwaarste gewicht', r.maxKg, ' kg');
  else {
    h += row('Geschat 1RM', r.est, ' kg') + row('1RM', r.rm[1], ' kg') + RM_REPS.map((n) => row(`${n}RM`, r.rm[n], ' kg')).join('');
    if (r.maxReps) h += row('Meeste reps', r.maxReps, '');
    h += '<div class="sub" style="font-size:12px">Geschat 1RM = beste set omgerekend: gewicht × (1 + reps/30). nRM = zwaarste gewicht waarmee je minstens n reps deed.</div>';
  }
  h += '</section>';
  h += `<section class="card"><button class="spread center-y plain" data-a="toggleChart"><span class="strong" style="font-size:15px">Grafiek</span>${ui.showChart ? I.up : I.down}</button>`;
  if (ui.showChart) h += exChart(e, sessions.slice().reverse());
  h += '</section><div class="label">Geschiedenis</div>';
  if (!sessions.length) h += '<div class="empty">Nog niet gedaan in een afgeronde training.</div>';
  h += sessions.map((x) => `<button class="list-item col" data-a="openWorkout" data-v="${x.w.id}"><span class="strong">${esc(fmtDate(x.w.date))} · ${esc(workoutTitle(x.w))}</span>
    <span class="sub">${esc(fmtSets(e.id, doneSets(x.it)))}</span></button>`).join('');
  return h + '</main>';
}
function exChart(e, sessions) {
  const cardio = isCardio(e);
  const mode = unitOf(e) !== 'reps' ? 'max' : ui.exChart || 'est';
  const pts = sessions.map((x) => {
    const s = doneSets(x.it); let v = null;
    if (cardio) v = Math.max(0, ...s.map((z) => z.km || 0)) || null;
    else if (mode === 'est') v = Math.max(0, ...s.filter((z) => z.kg && z.reps && z.reps <= 12).map((z) => est1RM(z.kg, z.reps))) || null;
    else v = Math.max(0, ...s.map((z) => z.kg || 0)) || null;
    return { t: x.w.date, v };
  }).filter((p) => p.v);
  const h = cardio || unitOf(e) !== 'reps' ? '' : `<div class="chips"><button class="chip ${mode === 'est' ? 'on' : ''}" data-a="exChart" data-v="est">Geschat 1RM</button>
    <button class="chip ${mode === 'max' ? 'on' : ''}" data-a="exChart" data-v="max">Zwaarste gewicht</button></div>`;
  if (pts.length < 2) return h + '<div class="sub">Na twee trainingen met deze oefening zie je hier je lijn.</div>';
  const W = 320, H = 140, lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v));
  const span = hi - lo || 1, n = pts.length;
  const xy = pts.map((p, i) => [12 + (i * (W - 24)) / (n - 1), 105 - ((p.v - lo) / span) * 85]);
  const unit = cardio ? ' km' : ' kg';
  return h + `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Verloop van ${fmtNum(round1(lo))} tot ${fmtNum(round1(hi))}${unit}">
    <path d="M0 20H${W}M0 105H${W}" stroke="#2E2E33"/>
    <text x="0" y="15" font-size="10" fill="#77777F">${fmtNum(round1(hi))}${unit}</text><text x="0" y="100" font-size="10" fill="#77777F">${fmtNum(round1(lo))}${unit}</text>
    <polyline points="${xy.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#FF9D4D" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${xy.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#FF9D4D"/>`).join('')}
    <text x="0" y="132" font-size="11" fill="#A8A8B0">${esc(fmtDate(pts[0].t))}</text><text x="${W}" y="132" text-anchor="end" font-size="11" fill="#A8A8B0">${esc(fmtDate(pts[n - 1].t))}</text></svg>`;
}

// ---------- Instellingen ----------
function viewSettings() {
  const s = db.settings;
  const toggle = (key, label, sub) => `<button class="setrow" data-a="toggleSetting" data-v="${key}"><div class="grow"><div class="strong">${label}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
    <span class="switch ${s[key] ? 'on' : ''}"><i></i></span></button>`;
  return `<main class="page no-tabs-page"><button class="back" data-a="closeOverlay">${I.back} Vandaag</button><h1>Instellingen</h1>
    <div class="label">Backup</div><div class="group">
      <button class="setrow" data-a="exportData"><div class="grow"><div class="strong accent">Backup maken</div>
        <div class="sub">Laatste: ${s.lastBackup ? esc(fmtDate(new Date(s.lastBackup).toISOString())) : 'nog nooit'} · bewaar het bestand in iCloud Drive of Google Drive</div></div></button>
      <button class="setrow" data-a="downloadData"><div class="grow"><div class="strong">Download als bestand</div><div class="sub">Komt in je Downloads-map</div></div></button>
      <label class="setrow"><div class="grow"><div class="strong">Backup terugzetten</div><div class="sub">Kies een eerder gemaakt .json-bestand</div></div>
        <input id="import-file" type="file" accept=".json,application/json,text/plain" hidden></label>
      ${toggle('backupReminder', 'Herinnering', '1× per maand een seintje op Vandaag')}</div>
    <div class="label">Training</div><div class="group">
      <button class="setrow" data-a="manageTypes"><div class="grow"><div class="strong">Soorten training</div>
        <div class="sub">${esc(db.types.filter((t) => !t.program && !t.archived).map((t) => t.name).join(', '))}</div></div>${I.next}</button>
      ${toggle('keepAwake', 'Scherm aan tijdens training', '')}</div>
    <div class="label">Programma</div><div class="group">
      <button class="setrow" data-a="programs"><div class="grow"><div class="strong">Programma</div>
        <div class="sub">${esc(activeProgName())}</div></div>${I.next}</button></div>
    <div class="sub center" style="margin-top:16px">Sport Fatoe · versie 3 · data alleen op dit toestel</div></main>`;
}
function activeProgName() {
  if (db.settings.activeProgram === FIVE_TYPE) return '5x5 Ultra';
  const p = activeProg();
  return p ? p.name : 'Geen programma';
}

// ---------- Programma kiezen en bewerken ----------
function viewPrograms() {
  const s = db.settings, cur = s.activeProgram || '';
  const opt = (id, name, sub) => `<button class="setrow" data-a="setProgram" data-v="${id}"><span class="radio ${cur === id ? 'on' : ''}"><i></i></span>
    <div class="grow"><div class="strong">${esc(name)}</div><div class="sub">${esc(sub)}</div></div></button>`;
  const mine = db.programs.filter((p) => !p.archived);
  let h = `<main class="page no-tabs-page"><button class="back" data-a="settings">${I.back} Instellingen</button><h1>Programma</h1>
    <div class="sub">Er is steeds één programma actief. Wissel je, dan blijft de voortgang van het andere bewaard.</div>
    <div class="group">${opt('', 'Geen programma', 'Alleen eigen trainingen')}
    ${s.has5x5 ? opt(FIVE_TYPE, '5x5 Ultra', `12 weken · A/B/C/D · ${fiveDoneCount()} van ${FIVE_TOTAL} gedaan`) : ''}
    ${mine.map((p) => opt(p.id, p.name, `${plural(p.days.length, 'dag', 'dagen')} · ${p.src ? 'herhalen' : 'eigen programma'}`)).join('')}
    ${PROGRAM_CATALOG.filter((c) => !mine.some((p) => p.src === c.key)).map((c) => opt('cat:' + c.key, c.name, c.sub)).join('')}</div>`;
  const ap = activeProg();
  if (ap || cur === FIVE_TYPE) {
    h += '<div class="label">Actief programma</div><div class="group">';
    if (ap) {
      h += `<button class="setrow" data-a="editProg" data-v="${ap.id}"><div class="grow"><div class="strong">Bewerken</div><div class="sub">Dagen, oefeningen, sets en reps</div></div>${I.next}</button>
        <button class="setrow" data-a="toggleSetting" data-v="progressTips"><div class="grow"><div class="strong">Zwaarder/lichter-tip</div>
        <div class="sub">Tip om het gewicht aan te passen als je de range haalt of mist</div></div><span class="switch ${s.progressTips ? 'on' : ''}"><i></i></span></button>`;
    } else {
      h += `<button class="setrow" data-a="fiveProgress"><div class="grow"><div class="strong">Voortgang aanpassen</div>
        <div class="sub">${fiveDoneCount()} van ${FIVE_TOTAL} gedaan${fiveCurrentWeek() ? ` · nu week ${fiveCurrentWeek()}` : ''}</div></div>${I.next}</button>`;
    }
    h += '</div>';
  }
  h += `<button class="btn dashed" data-a="newProg">+ Eigen programma maken</button>`;
  const other = mine.filter((p) => p.id !== cur);
  if (other.length) h += '<div class="label">Ander programma bewerken</div>' + other.map((p) => `<button class="list-item" data-a="editProg" data-v="${p.id}"><span class="strong">${esc(p.name)}</span>${I.next}</button>`).join('');
  return h + '</main>';
}
function viewProgEdit() {
  const p = progById(ui.pe.pid);
  const di = Math.min(ui.pe.day, p.days.length - 1); ui.pe.day = di;
  const d = p.days[di];
  let h = `<main class="page no-tabs-page"><button class="back" data-a="programs">${I.back} Programma</button>
    <label class="field">Naam programma<input data-f="pname" value="${esc(p.name)}" autocomplete="off"></label>
    <div class="chips">${p.days.map((x, i) => `<button class="chip ${i === di ? 'on' : ''}" data-a="peDay" data-v="${i}">Dag ${i + 1}</button>`).join('')}
      <button class="chip outline" data-a="peAddDay">+ Dag</button></div>
    <label class="field">Naam van dag ${di + 1} (optioneel)<input data-f="dname" value="${esc(d.name)}" placeholder="bv. Squat & pull" autocomplete="off"></label>
    <label class="field">Focus (optioneel)<input data-f="dfocus" value="${esc(d.focus)}" placeholder="bv. benen, rug en schouders" autocomplete="off"></label>`;
  h += d.items.length ? '<div class="group">' + d.items.map((pi, i) => {
    const e = exById(pi.exId);
    const sub = [e && e.pattern, e && e.perSide ? 'per kant' : ''].filter(Boolean).join(' · ');
    return `<button class="setrow" data-a="peItem" data-i="${i}"><div class="grow"><div class="strong">${esc(exName(pi.exId))}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>
      <span class="badge">${pi.sets} × ${rangeTxt(pi.min, pi.max)}${e ? UNIT[unitOf(e)].short : ''}</span></button>`;
  }).join('') + '</div>' : '<div class="empty">Nog geen oefeningen op deze dag.</div>';
  h += `<button class="btn dashed" data-a="peAddEx">+ Oefening toevoegen</button>
    <div class="sub">Tik op een oefening om sets en range te wijzigen (bv. 4 × 5 of 3 × 30 m). Wijzigingen gelden vanaf je volgende training; oude trainingen blijven zoals ze waren.</div>
    ${p.days.length > 1 ? `<button class="btn danger small" data-a="peDelDay">Dag ${di + 1} verwijderen</button>` : ''}
    <button class="btn danger small" data-a="delProg">Programma verwijderen</button>`;
  return h + '</main>';
}

// ---------- Panelen onderin ----------
function renderSheet() {
  const root = document.getElementById('sheet-root');
  const s = ui.sheet;
  if (!s) { root.innerHTML = ''; return; }
  const body = { set: sheetSet, ex: sheetEx, addItem: sheetAddItem, finish: sheetFinish, type: sheetType, types: sheetTypes, five: sheetFive, tpl: sheetTpl,
    swap: sheetSwap, pitem: sheetPItem, pickEx: sheetPickEx }[s.type](s);
  root.innerHTML = `<div class="backdrop" data-a="closeSheet" data-self="1"><div class="sheet" role="dialog"><div class="grab"></div>${body}</div></div>`;
  const f = root.querySelector('[data-autofocus]');
  if (f) setTimeout(() => f.focus(), 60);
}

function sheetSet(s) {
  const w = currentW(), it = w.items[s.i], ex = exById(it.exId);
  const set = s.s != null ? it.sets[s.s] : null;
  const prev = lastFor(it.exId, w.id);
  const idx = s.s != null ? s.s : it.sets.length;
  const prevSet = prev ? prev.sets[idx] || null : null;
  const title = `<div><h2>${esc(exName(it.exId))} · ${esc((set && set.label) || 'set ' + (idx + 1))}</h2>
    <div class="sub">${prevSet ? `Vorige keer deze set: <span class="strong">${esc(fmtSet(ex, prevSet))}</span>` : prev ? `Vorige keer: ${esc(fmtSets(it.exId, prev.sets))}` : 'Nog niet eerder gedaan'}</div></div>`;
  const buttons = `<button class="btn primary block" data-a="saveSet" data-v="done">Gedaan ✓</button>
    ${set ? `<div class="two"><button class="btn grey" data-a="saveSet" data-v="keep">Alleen aanpassen</button><button class="btn danger" data-a="deleteSet">Verwijderen</button></div>` : ''}`;
  if (isCardio(ex)) {
    return title + `<div class="two"><label class="field">Minuten<input id="in-min" type="text" inputmode="decimal" value="${esc(fmtNum(s.min))}" autocomplete="off"></label>
      <label class="field">Afstand (km)<input id="in-km" type="text" inputmode="decimal" value="${esc(fmtNum(s.km))}" autocomplete="off"></label></div>
      <label class="field">Notitie (bv. incline, weerstand)<input id="in-note" type="text" value="${esc(s.note || '')}" autocomplete="off"></label>` + buttons;
  }
  const step = (ex && ex.step) || 2.5;
  return title + `<div class="label">Gewicht (kg)${ex && ex.dumbbell ? ' per hand' : ''} · leeg = eigen gewicht</div>
    <div class="stepper"><button data-a="bump" data-f="kg" data-d="-1" aria-label="Gewicht omlaag">−</button>
      <input id="in-kg" type="text" inputmode="decimal" autocomplete="off" value="${esc(fmtNum(s.kg))}" placeholder="–">
      <button data-a="bump" data-f="kg" data-d="1" aria-label="Gewicht omhoog">+</button></div>
    <div class="chips center">${STEPS.map((v) => `<button class="chip ${v === step ? 'on' : ''}" data-a="step" data-v="${v}">stap ${fmtNum(v)}</button>`).join('')}</div>
    <div class="label">${UNIT[unitOf(ex)].label}${ex && ex.perSide ? ' per kant' : ''}</div>
    <div class="stepper"><button data-a="bump" data-f="reps" data-d="-1" aria-label="Reps omlaag">−</button>
      <input id="in-reps" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" value="${s.reps ?? ''}" placeholder="0">
      <button data-a="bump" data-f="reps" data-d="1" aria-label="Reps omhoog">+</button></div>` + buttons;
}

function sheetEx(s) {
  const e = s.id ? exById(s.id) : null;
  const groups = s.groups, primary = groups[0] || 'Overig', cardio = primary === 'Cardio';
  const sw = (a, label, sub, on) => `<button class="setrow plain" data-a="${a}"><div class="grow"><div class="strong">${label}</div><div class="sub">${sub}</div></div><span class="switch ${on ? 'on' : ''}"><i></i></span></button>`;
  let h = `<h2>${e ? 'Oefening wijzigen' : 'Nieuwe oefening'}</h2>
    <label class="field">Naam<input id="ex-name" value="${esc(s.name || '')}" placeholder="bv. Supinated press" autocomplete="off" ${e || s.name ? '' : 'data-autofocus'}></label>
    <div class="field">Spiergroepen<div class="chips">${groupsInUse().map((g) => `<button class="chip ${groups.includes(g) ? 'on' : ''}" data-a="exGroup" data-v="${esc(g)}">${esc(g)}${groups.length > 1 && g === primary ? ' · hoofd' : ''}</button>`).join('')}</div>`;
  if (groups.length > 1) {
    h += `<span class="sub">Hoofdgroep (bepaalt Push/Pull/Legs):</span><div class="chips">${groups.map((g) => `<button class="chip small ${g === primary ? 'on' : ''}" data-a="exPrimary" data-v="${esc(g)}">${esc(g)}</button>`).join('')}</div>`;
  }
  h += `<span class="sub">${cardio ? 'Cardio logt minuten, afstand en een notitie' : 'Telt als ' + pplOf(primary) + (groups.length > 1 ? '; alle gekozen groepen tellen mee in de muscle split' : '')}</span></div>`;
  if (!cardio) {
    h += `<div class="field">Bewegingspatroon<div class="chips">${['Geen'].concat(PATTERNS).map((pt) => `<button class="chip small ${(s.pattern || 'Geen') === pt ? 'on' : ''}" data-a="exPattern" data-v="${esc(pt)}">${esc(pt)}</button>`).join('')}</div>
      <span class="sub">Bepaalt welke oefeningen je tijdens een training kunt wisselen</span></div>
      <div class="field">Wat log je<div class="chips">${[['reps', 'kg × reps'], ['m', 'kg × meters'], ['sec', 'kg × seconden']].map(([u, l]) => `<button class="chip small ${s.unit === u ? 'on' : ''}" data-a="exUnit" data-v="${u}">${l}</button>`).join('')}</div></div>
      ${sw('exSide', 'Per kant', 'Reps of meters per been/kant, telt 1× in volume', s.perSide)}
      ${sw('exDumbbell', 'Dumbbells', 'Gewicht per hand, telt dubbel in volume', s.dumbbell)}`;
  }
  return h + `<label class="field">Notitie (optioneel)<input id="ex-note" value="${esc(s.note || '')}" placeholder="bv. stoel op stand 4" autocomplete="off"></label>
    <button class="btn primary block" data-a="saveEx">Opslaan</button>
    ${e ? '<button class="btn danger small" data-a="deleteEx">Oefening verwijderen</button>' : ''}`;
}

function sheetSwap(s) {
  const w = currentW(), it = w.items[s.i], ex = exById(it.exId);
  const own = alternatives(it.exId);
  const showAll = s.all || !own.length;
  const list = showAll ? db.exercises.filter((e) => !e.archived && e.id !== it.exId).sort((a, b) => a.name.localeCompare(b.name)).map((e) => ({ exId: e.id, name: e.name })) : own;
  const key = (a) => a.exId || 'lib:' + a.lib;
  const chosen = list.find((a) => key(a) === s.pick) || own.find((a) => key(a) === s.pick);
  const canAlways = w.program && w.program.pid && progById(w.program.pid);
  let h = `<div><h2>${esc(ex.name)} wisselen</h2><div class="sub">${showAll ? 'Alle oefeningen' : 'Zelfde patroon: ' + esc(ex.pattern)}${it.plan ? ` · sets blijven ${it.plan.sets} × ${rangeTxt(it.plan.min, it.plan.max)}` : ''}</div></div>`;
  h += list.map((a) => {
    const l = a.exId ? lastFor(a.exId) : null;
    return `<button class="list-item col ${key(a) === s.pick ? 'on' : ''}" data-a="swapPick" data-v="${esc(key(a))}"><span class="strong">${esc(a.name)}</span>
      <span class="sub">${l ? `Laatst ${esc(fmtDate(l.date))} · ${esc(fmtSets(a.exId, l.sets))}` : 'Nog nooit gedaan'}</span></button>`;
  }).join('') || '<div class="empty">Geen andere oefeningen.</div>';
  if (own.length) h += `<button class="linkbtn" data-a="swapAll">${showAll ? 'Alleen zelfde patroon tonen' : '+ Andere oefening kiezen'}</button>`;
  if (canAlways) h += `<div class="seg"><button class="${s.scope === 'once' ? 'on' : ''}" data-a="swapScope" data-v="once">Alleen vandaag</button>
    <button class="${s.scope === 'always' ? 'on' : ''}" data-a="swapScope" data-v="always">Altijd in programma</button></div>`;
  h += `<button class="btn primary block" data-a="swapDo" ${chosen ? '' : 'disabled'}>${chosen ? 'Wissel naar ' + esc(chosen.name) : 'Kies een oefening'}</button>
    <div class="sub center">Je oude ${esc(ex.name)}-sets en records blijven gewoon bewaard</div>`;
  return h;
}

function peDayObj() { const p = progById(ui.pe.pid); return p.days[ui.pe.day]; }
function sheetPItem(s) {
  const pi = peDayObj().items[s.i], e = exById(pi.exId);
  const u = e ? UNIT[unitOf(e)].label.toLowerCase() : 'reps';
  return `<div><h2>${esc(exName(pi.exId))}</h2><div class="sub">${esc([e && e.pattern, e && e.perSide ? 'per kant' : ''].filter(Boolean).join(' · ') || 'Sets en range')}</div></div>
    <div class="three"><label class="field">Sets<input id="pi-sets" type="text" inputmode="numeric" value="${pi.sets}"></label>
      <label class="field">Min ${esc(u)}<input id="pi-min" type="text" inputmode="numeric" value="${pi.min}"></label>
      <label class="field">Max ${esc(u)}<input id="pi-max" type="text" inputmode="numeric" value="${pi.max}"></label></div>
    <div class="sub">Zelfde min en max = vast aantal (bv. 3 × 5).</div>
    <button class="btn primary block" data-a="peSaveItem">Opslaan</button>
    <div class="two"><button class="btn grey" data-a="peSwapItem">Andere oefening</button>
      <button class="btn grey" data-a="peUp" ${s.i ? '' : 'disabled'}>Omhoog</button></div>
    <button class="btn danger small" data-a="peDelItem">Verwijderen van deze dag</button>`;
}
function pickExList(s) {
  const q = exKey(s.search || '');
  const match = (n) => !q || exKey(n).includes(q);
  const own = db.exercises.filter((e) => !e.archived && match(e.name)).map((e) => ({ v: e.id, name: e.name, pattern: e.pattern }));
  const lib = EX_LIBRARY.filter(([n]) => match(n) && !findExercise(n)).map(([n, pt]) => ({ v: 'lib:' + n, name: n, pattern: pt }));
  const all = own.concat(lib).sort((a, b) => a.name.localeCompare(b.name));
  const cur = s.mode === 'swap' ? exById(peDayObj().items[s.i].exId) : null;
  const same = cur && cur.pattern ? all.filter((a) => a.pattern === cur.pattern && a.v !== cur.id) : [];
  const row = (a) => `<button class="list-item" data-a="pePick" data-v="${esc(a.v)}"><span class="strong">${esc(a.name)}</span><span class="b">${esc(a.pattern || '')}</span></button>`;
  let h = '';
  if (same.length) h += '<div class="label">Zelfde patroon</div>' + same.map(row).join('') + '<div class="label">Alle oefeningen</div>';
  return h + (all.map(row).join('') || '<div class="empty">Niets gevonden.</div>');
}
function sheetPickEx(s) {
  return `<h2>${s.mode === 'swap' ? 'Andere oefening' : 'Oefening toevoegen'}</h2>
    <label class="search">${I.search}<input id="pe-search" type="search" placeholder="Zoek oefening…" value="${esc(s.search || '')}" autocomplete="off"></label>
    <button class="btn soft block" data-a="newEx" data-v="pe">+ Nieuwe oefening</button>
    <div id="pe-list" class="stack">${pickExList(s)}</div>`;
}

function sheetAddItem() {
  const w = currentW();
  const used = new Set(w.items.map((i) => i.exId));
  const list = db.exercises.filter((e) => !e.archived && !used.has(e.id)).sort((a, b) => a.name.localeCompare(b.name));
  return `<h2>Oefening toevoegen</h2><button class="btn soft block" data-a="newEx" data-v="addItem">+ Nieuwe oefening</button>
    ${list.length ? list.map((e) => { const l = lastFor(e.id); return `<button class="list-item" data-a="pickItem" data-v="${e.id}"><span class="strong">${esc(e.name)}</span><span class="b">${l ? esc(fmtSets(e.id, l.sets)) : ''}</span></button>`; }).join('')
      : '<div class="empty">Alle oefeningen zitten al in deze training.</div>'}`;
}

function sheetFinish(s) {
  const w = wById(db.activeId);
  const tmp = JSON.parse(JSON.stringify(w));
  tmp.items = tmp.items.map((it) => ({ ...it, sets: it.sets.filter((x) => x.done) }));
  tmp.finished = true; tmp.durationMs = s.min * 60000;
  const st = workoutStats(tmp, true);
  const undone = w.items.reduce((n, it) => n + it.sets.filter((x) => !x.done).length, 0);
  const prs = newRecords(tmp);
  return `<div><h2>${prs.length ? 'Sterk gedaan!' : 'Goed bezig!'}</h2><div class="sub">${esc(workoutTitle(w))}</div></div>
    <div class="three"><label class="field">Datum<input type="date" id="f-date" value="${toDateInput(s.date)}"></label>
      <label class="field">Begintijd<input type="time" id="f-time" value="${toTimeInput(s.date)}"></label>
      <label class="field">Duur (min)<input type="text" inputmode="numeric" id="f-dur" value="${s.min}"></label></div>
    <div class="tiles four"><div><span>Sets</span><b>${st.sets}</b></div><div><span>Reps</span><b>${fmtThousands(st.reps)}</b></div>
      <div><span>Volume</span><b>${fmtVolume(st.volume)}</b></div><div><span>${st.km ? 'Afstand' : 'Tijd'}</span><b>${st.km ? fmtNum(round1(st.km)) + ' km' : s.min + ' min'}</b></div></div>
    ${prs.length ? `<div class="card hl prs">${I.trophy}<div>${prs.map((p) => `<div>Nieuw record · ${esc(p)}</div>`).join('')}</div></div>` : ''}
    ${undone ? `<div class="sub">${plural(undone, 'geplande set is', 'geplande sets zijn')} niet afgevinkt en ${undone === 1 ? 'wordt' : 'worden'} niet opgeslagen.</div>` : ''}
    <div class="label">Hoe voelde het? (optioneel)</div>${feelPicker(s.feel, 'ffeel')}
    <label class="field">Notitie (optioneel)<textarea class="textarea" id="f-note" rows="2" placeholder="bv. schouder stijf, volgende keer langer opwarmen">${esc(s.note || '')}</textarea></label>
    <label class="field">Bewaar als vaste training (optioneel)<input id="f-tpl" type="text" placeholder="bv. Push-dag" value="${esc(s.tpl || '')}" autocomplete="off"></label>
    <button class="btn primary block" data-a="saveWorkout">Training opslaan</button>
    <button class="btn plain small" data-a="closeSheet">Terug naar training</button>`;
}

function sheetType(s) {
  const t = s.id ? typeById(s.id) : null;
  return `<h2>${t ? 'Soort wijzigen' : 'Nieuwe soort training'}</h2>
    <label class="field">Naam<input id="type-name" value="${esc(t ? t.name : '')}" placeholder="bv. Spinning, Yoga, Padel" autocomplete="off" data-autofocus></label>
    <button class="btn primary block" data-a="saveType">Opslaan</button>
    ${t ? '<button class="btn danger small" data-a="deleteType">Verwijderen</button>' : ''}`;
}
function sheetTypes() {
  return `<h2>Soorten training</h2>` + db.types.filter((t) => !t.program && !t.archived)
    .map((t) => `<button class="list-item" data-a="editType" data-v="${t.id}"><span class="strong">${esc(t.name)}</span><span class="b">${finished().filter((w) => w.typeId === t.id).length}×</span></button>`).join('') +
    '<button class="btn soft block" data-a="newType">+ Nieuwe soort</button>';
}
function sheetFive() {
  return `<h2>5x5 voortgang</h2><div class="sub">Tik om een training op klaar of open te zetten.</div>
    <div class="five-grid">` + PROGRAM_5X5.weeks.map((w) => `<span class="wk">W${w.week}</span>` + w.days.map((d) => {
      const k = fiveKey(w.week, d.id);
      return `<button class="${db.five.done[k] ? 'done' : ''}" data-a="toggleFive" data-v="${k}">${d.id}</button>`;
    }).join('')).join('') + '</div>';
}
function sheetTpl(s) {
  return `<h2>Bewaar als vaste training</h2>
    <label class="field">Naam<input id="tpl-name" placeholder="bv. Push-dag" autocomplete="off" data-autofocus></label>
    <button class="btn primary block" data-a="saveTplFromW" data-v="${s.wId}">Opslaan</button>`;
}

// ---------- Acties ----------
const val = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
const vibrate = () => { if (navigator.vibrate) navigator.vibrate(15); };

function readSetInputs() {
  const s = ui.sheet;
  if (document.getElementById('in-kg')) { s.kg = parseNum(val('in-kg')); s.reps = parseNum(val('in-reps')); }
  if (document.getElementById('in-min')) { s.min = parseNum(val('in-min')); s.km = parseNum(val('in-km')); s.note = val('in-note'); }
}
function readExInputs() { ui.sheet.name = val('ex-name'); ui.sheet.note = val('ex-note'); }
function readFinishInputs() {
  const s = ui.sheet;
  s.date = fromInputs(val('f-date'), val('f-time'), s.date);
  const m = parseNum(val('f-dur')); s.min = Number.isNaN(m) || m == null ? s.min : Math.round(m);
  s.note = val('f-note'); s.tpl = val('f-tpl');
}
/** Set afgevinkt in een lopende training: rust-stopwatch begint opnieuw. */
function autoRest(w) {
  if (!w || !w.live || w.finished || ui.overlay !== 'workout') return;
  w.rest = { acc: 0, since: Date.now() };
}
function scrollToNextOpen() {
  const w = wById(db.activeId);
  if (!w) return;
  for (let i = 0; i < w.items.length; i++) {
    const j = w.items[i].sets.findIndex((s) => !s.done);
    if (j !== -1) { const el = document.getElementById(`set-${i}-${j}`); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  }
}

const A = {
  tab(d) { ui.tab = d.v; ui.overlay = null; render(); window.scrollTo(0, 0); },
  settings() { go('settings'); },
  closeOverlay() { const back = ui.overlay === 'wdetail' && ui.fromEx ? 'exdetail' : null; ui.fromEx = false; go(back); },
  toHome() { ui.tab = 'home'; go(null); },
  resume() { go('workout'); },
  compose() {
    if (db.activeId) { go('workout'); return; }
    const types = typeUsage();
    ui.c = { typeId: (types[0] || {}).id, five: null, prog: null, fiveWeek: null, pick: [], search: '', ppl: 'Alles', text: '', showText: false, textReps: {} };
    go('compose');
  },
  pickFive(d) {
    if (db.activeId) { go('workout'); return; }
    if (ui.overlay !== 'compose') A.compose();
    const c = ui.c; const w = +d.w;
    c.five = c.five && c.five.week === w && c.five.day === d.v ? null : { week: w, day: d.v };
    c.fiveWeek = w; c.prog = null;
    render();
  },
  pickProg(d) {
    if (db.activeId) { go('workout'); return; }
    const p = activeProg(); if (!p) return;
    if (ui.overlay !== 'compose') A.compose();
    const c = ui.c;
    c.prog = c.prog && c.prog.day === d.v ? null : { pid: p.id, day: d.v };
    c.five = null;
    render();
  },
  fiveWeek(d) { const c = ui.c; c.fiveWeek = Math.min(PROGRAM_5X5.weeks.length, Math.max(1, (c.fiveWeek || fiveCurrentWeek()) + +d.v)); render(); },
  pickType(d) { ui.c.typeId = d.v; ui.c.templateId = null; render(); },
  ppl(d) { ui.c.ppl = d.v; render(); },
  togglePick(d) { const p = ui.c.pick; const i = p.indexOf(d.v); if (i === -1) p.push(d.v); else p.splice(i, 1); ui.c.templateId = null; render(); },
  toggleText() { ui.c.showText = !ui.c.showText; render(); },
  useTemplate(d) {
    const t = db.templates.find((x) => x.id === d.v);
    ui.c.pick = t.exIds.filter((id) => exById(id) && !exById(id).archived);
    ui.c.typeId = t.typeId; ui.c.templateId = t.id; render();
  },
  delTemplate(d) { withUndo('Vaste training verwijderd', () => { db.templates = db.templates.filter((t) => t.id !== d.v); }); },
  newType() { ui.sheet = { type: 'type', id: null, from: ui.sheet && ui.sheet.type }; renderSheet(); },
  editType(d) { ui.sheet = { type: 'type', id: d.v, from: 'types' }; renderSheet(); },
  saveType() {
    const name = val('type-name').trim();
    if (!name) { toast('Geef de soort een naam'); return; }
    const s = ui.sheet;
    if (s.id) typeById(s.id).name = name;
    else {
      const ex = db.types.find((t) => t.name.toLowerCase() === name.toLowerCase() && !t.program);
      const t = ex || { id: uid(), name };
      if (ex) ex.archived = false; else db.types.push(t);
      if (ui.c && ui.overlay === 'compose') { ui.c.typeId = t.id; ui.c.five = null; }
    }
    ui.sheet = s.from === 'types' ? { type: 'types' } : null;
    save(); render();
  },
  deleteType() { const id = ui.sheet.id; ui.sheet = { type: 'types' }; withUndo('Soort verwijderd', () => { typeById(id).archived = true; }); },
  manageTypes() { ui.sheet = { type: 'types' }; renderSheet(); },
  startLive() { startWorkout(true); },
  startLater() { startWorkout(false); },

  restRestart() { const w = wById(db.activeId); w.rest = { acc: 0, since: Date.now() }; save(); render(); vibrate(); },
  restToggle() {
    const w = wById(db.activeId);
    if (w.rest.since) { w.rest.acc += Date.now() - w.rest.since; w.rest.since = null; } else w.rest.since = Date.now();
    save(); render();
  },
  tickSet(d) {
    const w = currentW(); const s = w.items[+d.i].sets[+d.s];
    s.done = !s.done;
    if (s.done) autoRest(w);
    save(); render();
    if (s.done) { vibrate(); if (ui.overlay === 'workout') scrollToNextOpen(); }
  },
  tickAll(d) { const w = currentW(); w.items[+d.i].sets.forEach((s) => { s.done = true; }); autoRest(w); save(); render(); vibrate(); },
  editSet(d) {
    const s = currentW().items[+d.i].sets[+d.s];
    ui.sheet = { type: 'set', i: +d.i, s: +d.s, kg: s.kg, reps: s.reps, min: s.min, km: s.km, note: s.note };
    renderSheet();
  },
  addSet(d) {
    const w = currentW(), it = w.items[+d.i];
    const prev = lastFor(it.exId, w.id);
    const base = it.sets[it.sets.length - 1] || (prev && (prev.sets[it.sets.length] || prev.sets[prev.sets.length - 1])) || {};
    ui.sheet = { type: 'set', i: +d.i, s: null, kg: base.kg ?? null, reps: base.reps ?? null, min: base.min ?? null, km: base.km ?? null, note: base.note || '' };
    renderSheet();
  },
  bump(d) {
    const input = document.getElementById(d.f === 'kg' ? 'in-kg' : 'in-reps');
    const ex = exById(currentW().items[ui.sheet.i].exId);
    const step = d.f === 'kg' ? ((ex && ex.step) || 2.5) : UNIT[unitOf(ex)].step;
    let v = parseNum(input.value); if (v == null || Number.isNaN(v)) v = 0;
    v = Math.max(0, Math.round((v + step * +d.d) * 100) / 100);
    input.value = d.f === 'kg' ? fmtNum(v) : String(Math.round(v));
  },
  step(d) { readSetInputs(); const ex = exById(currentW().items[ui.sheet.i].exId); if (ex) { ex.step = +d.v; save(); } renderSheet(); },
  saveSet(d) {
    readSetInputs();
    const s = ui.sheet; const w = currentW(); const it = w.items[s.i]; const ex = exById(it.exId);
    let set;
    if (isCardio(ex)) {
      if ([s.min, s.km].some((x) => Number.isNaN(x))) { toast('Vul geldige getallen in'); return; }
      if (s.min == null && s.km == null) { toast('Vul minuten of afstand in'); return; }
      set = { min: s.min, km: s.km, note: (s.note || '').trim() };
    } else {
      if (Number.isNaN(s.kg)) { toast('Gewicht is geen geldig getal'); return; }
      if (s.reps == null || Number.isNaN(s.reps) || s.reps < 1) { toast('Vul het aantal herhalingen in'); return; }
      set = { kg: s.kg, reps: Math.round(s.reps) };
    }
    if (s.s == null) it.sets.push({ ...set, done: true });
    else { const old = it.sets[s.s]; it.sets[s.s] = { ...old, ...set, done: d.v === 'done' ? true : old.done }; delete it.sets[s.s].fresh; }
    if (d.v === 'done' || s.s == null) autoRest(w);
    ui.sheet = null; save(); render();
    if (d.v === 'done') { vibrate(); if (ui.overlay === 'workout') scrollToNextOpen(); }
  },
  deleteSet() { const s = ui.sheet; ui.sheet = null; withUndo('Set verwijderd', () => { currentW().items[s.i].sets.splice(s.s, 1); }); },
  removeItem(d) { withUndo(`${exName(currentW().items[+d.i].exId)} verwijderd`, () => { currentW().items.splice(+d.i, 1); }); },
  moveUp(d) { const it = currentW().items, i = +d.i; [it[i - 1], it[i]] = [it[i], it[i - 1]]; save(); render(); },
  addItem() { ui.sheet = { type: 'addItem' }; renderSheet(); },
  pickItem(d) { currentW().items.push({ exId: d.v, sets: plannedFromLast(d.v) }); ui.sheet = null; save(); render(); },
  feel(d) {
    const n = +d.v;
    if (d.f === 'ffeel') { readFinishInputs(); ui.sheet.feel = ui.sheet.feel === n ? null : n; renderSheet(); }
    else { const w = currentW(); w.feel = w.feel === n ? null : n; save(); render(); }
  },
  finish() {
    const w = wById(db.activeId);
    const min = w.live ? Math.max(1, Math.round(elapsed(w.timer) / 60000)) : Math.round((w.durationMs || 0) / 60000);
    ui.sheet = { type: 'finish', date: w.date, min, feel: null, note: '', tpl: '' };
    renderSheet();
  },
  saveWorkout() {
    readFinishInputs();
    const s = ui.sheet, w = wById(db.activeId);
    w.date = s.date; w.durationMs = s.min * 60000; w.feel = s.feel; w.note = (s.note || '').trim();
    w.timer = { acc: w.durationMs, since: null }; w.rest = { acc: 0, since: null };
    w.items = w.items.map((it) => ({ ...it, sets: it.sets.filter((x) => x.done).map((x) => { const y = { ...x }; delete y.fresh; return y; }) })).filter((it) => it.sets.length);
    const prs = newRecords(w);
    w.finished = true;
    if (isFive(w)) db.five.done[fiveKey(w.program.week, w.program.day)] = true;
    if (s.tpl && s.tpl.trim()) db.templates.push({ id: uid(), name: s.tpl.trim(), typeId: w.program ? 'tgym' : w.typeId, exIds: w.items.map((i) => i.exId) });
    db.activeId = null; ui.sheet = null; ui.tab = 'home';
    save(); go(null);
    toast(prs.length ? `Opgeslagen · ${plural(prs.length, 'nieuw record', 'nieuwe records')}!` : `Opgeslagen · ${fmtMin(w.durationMs)}`);
  },
  cancelWorkout() {
    if (!confirm('Training annuleren? Alles van deze training wordt gewist.')) return;
    db.workouts = db.workouts.filter((w) => w.id !== db.activeId); db.activeId = null; save(); go(null);
  },
  openWorkout(d) { ui.fromEx = ui.overlay === 'exdetail'; go('wdetail', { wId: d.v }); },
  repeat(d) {
    if (db.activeId) { toast('Rond eerst je huidige training af'); go('workout'); return; }
    const src = wById(d.v);
    ui.c = { typeId: src.typeId, five: null, prog: null, fiveWeek: null, pick: src.items.map((i) => i.exId).filter((id) => exById(id)), search: '', ppl: 'Alles', text: src.text || '', showText: false, textReps: {} };
    if (src.program && src.program.pid) {
      ui.c.typeId = (typeUsage()[0] || {}).id;
      const p = activeProg();
      if (p && p.id === src.program.pid && p.days.some((x) => x.id === src.program.day)) ui.c.prog = { pid: p.id, day: src.program.day };
    } else if (src.program) {
      ui.c.typeId = (typeUsage()[0] || {}).id;
      const cur = fiveCurrentWeek();
      if (cur) { ui.c.five = { week: cur, day: src.program.day }; ui.c.fiveWeek = cur; }
    }
    go('compose');
  },
  saveTemplate(d) { ui.sheet = { type: 'tpl', wId: d.v }; renderSheet(); },
  saveTplFromW(d) {
    const name = val('tpl-name').trim(); if (!name) { toast('Geef een naam'); return; }
    const w = wById(d.v); db.templates.push({ id: uid(), name, typeId: w.program ? 'tgym' : w.typeId, exIds: w.items.map((i) => i.exId) });
    ui.sheet = null; save(); render(); toast('Vaste training bewaard');
  },
  deleteWorkout(d) {
    const w = wById(d.v);
    go(null);
    withUndo('Training verwijderd', () => {
      db.workouts = db.workouts.filter((x) => x.id !== d.v);
      if (isFive(w) && !finished().some((o) => isFive(o) && o.program.week === w.program.week && o.program.day === w.program.day)) delete db.five.done[fiveKey(w.program.week, w.program.day)];
    });
  },
  histType(d) { ui.histType = d.v; render(); },
  month(d) { const { y, m } = ui.month; const nd = new Date(y, m + +d.v, 1); ui.month = { y: nd.getFullYear(), m: nd.getMonth() }; render(); },
  chart(d) { ui.chart = d.v; render(); },
  openEx(d) { ui.showChart = false; go('exdetail', { exId: d.v }); },
  toggleChart() { ui.showChart = !ui.showChart; render(); },
  exChart(d) { ui.exChart = d.v; render(); },
  newEx(d) {
    const name = d.name || null;
    const search = ui.sheet && ui.sheet.type === 'pickEx' ? ui.sheet : null;
    ui.sheet = { type: 'ex', id: null, from: d.v, back: search, name: name || (search && search.search) || '', note: '', groups: [], pattern: null, unit: 'reps', perSide: false,
      dumbbell: name ? /\b(db|dumbbells?)\b/i.test(name) : false };
    renderSheet();
  },
  editEx(d) {
    const e = exById(d.v);
    ui.sheet = { type: 'ex', id: e.id, name: e.name, note: e.note || '', groups: exGroups(e).slice(), pattern: e.pattern || null,
      unit: e.unit || 'reps', perSide: !!e.perSide, dumbbell: !!e.dumbbell };
    renderSheet();
  },
  exGroup(d) {
    readExInputs(); const g = ui.sheet.groups; const i = g.indexOf(d.v);
    if (i === -1) g.push(d.v); else g.splice(i, 1);
    renderSheet();
  },
  exPrimary(d) { readExInputs(); const g = ui.sheet.groups; g.splice(g.indexOf(d.v), 1); g.unshift(d.v); renderSheet(); },
  exPattern(d) { readExInputs(); ui.sheet.pattern = d.v === 'Geen' ? null : d.v; renderSheet(); },
  exUnit(d) { readExInputs(); ui.sheet.unit = d.v; renderSheet(); },
  exSide() { readExInputs(); ui.sheet.perSide = !ui.sheet.perSide; renderSheet(); },
  exDumbbell() { readExInputs(); ui.sheet.dumbbell = !ui.sheet.dumbbell; renderSheet(); },
  saveEx() {
    readExInputs();
    const s = ui.sheet; const name = (s.name || '').trim();
    if (!name) { toast('Geef de oefening een naam'); return; }
    if (db.exercises.find((e) => !e.archived && e.id !== s.id && e.name.toLowerCase() === name.toLowerCase())) { toast('Die oefening bestaat al'); return; }
    const groups = s.groups.length ? s.groups.slice() : ['Overig'];
    const cardio = groups[0] === 'Cardio';
    const props = { name, note: (s.note || '').trim(), groups, group: groups[0], pattern: cardio ? null : s.pattern,
      unit: cardio ? 'reps' : s.unit, perSide: !cardio && s.perSide, dumbbell: !cardio && s.dumbbell };
    ui.sheet = null;
    if (s.id) Object.assign(exById(s.id), props);
    else {
      const e = fixExercise({ id: uid(), step: 2.5, ...props });
      db.exercises.push(e);
      if (s.from === 'compose') ui.c.pick.push(e.id);
      if (s.from === 'addItem') currentW().items.push({ exId: e.id, sets: [] });
      if (s.from === 'pe' && s.back) { ui.sheet = s.back; save(); A.pePick({ v: e.id }); return; }
      toast('Oefening toegevoegd');
    }
    save(); render();
  },
  deleteEx() {
    const id = ui.sheet.id; ui.sheet = null;
    if (ui.overlay === 'exdetail') ui.overlay = null;
    withUndo('Oefening verwijderd (geschiedenis blijft bewaard)', () => { exById(id).archived = true; if (ui.c) ui.c.pick = ui.c.pick.filter((x) => x !== id); });
  },
  applyTip(d) {
    const w = currentW(), it = w.items[+d.i], tip = progressTip(it, w.id);
    if (!tip || tip.kg == null) return;
    for (const x of it.sets) { if (x.done) continue; x.kg = tip.kg; if (tip.dir === 'up') x.reps = it.plan.min; delete x.fresh; }
    save(); render(); toast(`${exName(it.exId)}: ${fmtNum(tip.kg)} kg ingevuld`);
  },
  swapEx(d) { ui.sheet = { type: 'swap', i: +d.i, pick: null, scope: 'once', all: false }; renderSheet(); },
  swapPick(d) { ui.sheet.pick = d.v; renderSheet(); },
  swapAll() { ui.sheet.all = !ui.sheet.all; renderSheet(); },
  swapScope(d) { ui.sheet.scope = d.v; renderSheet(); },
  swapDo() {
    const s = ui.sheet, w = currentW(), it = w.items[s.i];
    if (!s.pick) return;
    const newId = s.pick.startsWith('lib:') ? ensureLibExercise(s.pick.slice(4)).id : s.pick;
    const oldId = it.exId, plan = it.plan || null;
    const open = it.sets.filter((x) => !x.done).length || (plan ? plan.sets : it.sets.length);
    const sets = plan ? plannedSets(newId, { ...plan, sets: open }) : plannedFromLast(newId);
    if (it.sets.some((x) => x.done)) {
      it.sets = it.sets.filter((x) => x.done);
      w.items.splice(s.i + 1, 0, { exId: newId, ...(plan ? { plan } : {}), sets });
    } else { it.exId = newId; it.sets = sets; }
    if (s.scope === 'always' && w.program && w.program.pid) {
      const p = progById(w.program.pid), day = p && p.days.find((x) => x.id === w.program.day);
      if (day) day.items.forEach((pi) => { if (pi.exId === oldId) pi.exId = newId; });
    }
    ui.sheet = null; save(); render();
    toast(`Gewisseld naar ${exName(newId)}${s.scope === 'always' ? ' (ook in programma)' : ''}`);
  },
  programs() { go('programs'); },
  setProgram(d) {
    const s = db.settings; const prev = s.activeProgram;
    let v = d.v || null;
    if (v && v.startsWith('cat:')) v = installCatalog(v.slice(4)).id;
    // 5x5 Ultra verdwijnt uit de lijst bij wie er nooit mee getraind heeft (het is Sanders eigen schema).
    if (prev === FIVE_TYPE && v !== FIVE_TYPE && !db.workouts.some(isFive)) s.has5x5 = false;
    s.activeProgram = v;
    save(); render();
    toast(v ? `${activeProgName()} staat aan` : 'Geen programma actief');
  },
  newProg() { const p = newProgram(); save(); go('progedit', { pe: { pid: p.id, day: 0 } }); },
  editProg(d) { go('progedit', { pe: { pid: d.v, day: 0 } }); },
  peDay(d) { ui.pe.day = +d.v; render(); },
  peAddDay() { const p = progById(ui.pe.pid); p.days.push({ id: uid(), name: '', focus: '', items: [] }); ui.pe.day = p.days.length - 1; save(); render(); },
  peDelDay() {
    const p = progById(ui.pe.pid), i = ui.pe.day;
    withUndo(`Dag ${i + 1} verwijderd`, () => { p.days.splice(i, 1); ui.pe.day = Math.max(0, i - 1); });
  },
  delProg() {
    const p = progById(ui.pe.pid);
    ui.overlay = 'programs';
    withUndo(`${p.name} verwijderd (trainingen blijven bewaard)`, () => {
      progById(p.id).archived = true;
      if (db.settings.activeProgram === p.id) db.settings.activeProgram = null;
    });
  },
  peItem(d) { ui.sheet = { type: 'pitem', i: +d.i }; renderSheet(); },
  peSaveItem() {
    const pi = peDayObj().items[ui.sheet.i];
    const sets = parseNum(val('pi-sets')), min = parseNum(val('pi-min')); let max = parseNum(val('pi-max'));
    if (!sets || Number.isNaN(sets) || !min || Number.isNaN(min)) { toast('Vul sets en minimum in'); return; }
    if (max == null || Number.isNaN(max) || max < min) max = min;
    Object.assign(pi, { sets: Math.round(sets), min: Math.round(min), max: Math.round(max) });
    ui.sheet = null; save(); render();
  },
  peUp() { const it = peDayObj().items, i = ui.sheet.i; if (!i) return; [it[i - 1], it[i]] = [it[i], it[i - 1]]; ui.sheet = null; save(); render(); },
  peDelItem() { const i = ui.sheet.i; ui.sheet = null; withUndo('Oefening van deze dag gehaald', () => { peDayObj().items.splice(i, 1); }); },
  peSwapItem() { ui.sheet = { type: 'pickEx', mode: 'swap', i: ui.sheet.i, search: '' }; renderSheet(); },
  peAddEx() { ui.sheet = { type: 'pickEx', mode: 'add', search: '' }; renderSheet(); },
  pePick(d) {
    const s = ui.sheet;
    const id = d.v.startsWith('lib:') ? ensureLibExercise(d.v.slice(4)).id : d.v;
    const items = peDayObj().items;
    if (s.mode === 'swap') items[s.i].exId = id;
    else {
      const e = exById(id), u = unitOf(e);
      items.push(u === 'm' ? { exId: id, sets: 3, min: 30, max: 40 } : u === 'sec' ? { exId: id, sets: 3, min: 30, max: 45 } : { exId: id, sets: 3, min: 8, max: 12 });
    }
    ui.sheet = null; save(); render();
  },
  toggleSetting(d) { db.settings[d.v] = !db.settings[d.v]; save(); render(); },
  fiveProgress() { ui.sheet = { type: 'five' }; renderSheet(); },
  toggleFive(d) { if (db.five.done[d.v]) delete db.five.done[d.v]; else db.five.done[d.v] = true; save(); renderSheet(); },
  snoozeBackup() { db.settings.reminderSnooze = Date.now(); save(); render(); },
  closeSheet() { const back = ui.sheet && ui.sheet.type === 'five' && ['settings', 'programs'].includes(ui.overlay); ui.sheet = null; if (back) render(); else renderSheet(); },
  undo() { const f = undoFn; undoFn = null; const t = document.querySelector('.toast'); if (t) t.remove(); if (f) f(); },
  async exportData() {
    const { name, blob } = backupFile();
    let file = null;
    try { file = new File([blob], name, { type: 'application/json' }); } catch (e) { file = null; }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Sport Fatoe backup' }); markBackup(); toast('Backup gemaakt'); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    A.downloadData();
  },
  downloadData() {
    const { name, blob } = backupFile();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    markBackup();
    toast('Backup gedownload');
  },
};
function backupFile() {
  const name = `sport-fatoe-backup-${toDateInput(new Date().toISOString())}.json`;
  return { name, blob: new Blob([JSON.stringify(db)], { type: 'application/json' }) };
}
function markBackup() { db.settings.lastBackup = Date.now(); db.settings.reminderSnooze = null; save(); render(); }

async function importFile(file) {
  try {
    const d = JSON.parse(await file.text());
    if (!d || !Array.isArray(d.exercises) || !Array.isArray(d.workouts)) throw new Error('vorm');
    if (!confirm(`Backup met ${d.exercises.length} oefeningen en ${d.workouts.length} trainingen terugzetten? Alles wat nu in de app staat wordt vervangen.`)) return;
    localStorage.setItem(KEY + '.voor-import', JSON.stringify(db));
    db = migrate(d); save(); ui.sheet = null; go(null); toast('Backup teruggezet');
  } catch (e) { toast('Dit is geen geldige Sport Fatoe-backup'); }
}

// ---------- Invoer ----------
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]');
  if (!el) return;
  if (el.dataset.self && ev.target !== el) return;
  const fn = A[el.dataset.a];
  if (fn) { ev.preventDefault(); fn(el.dataset); }
});
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.id === 'search') { ui.c.search = t.value; const box = document.getElementById('pick-list'); if (box) box.innerHTML = pickList(); }
  if (t.id === 'pe-search' && ui.sheet) { ui.sheet.search = t.value; const box = document.getElementById('pe-list'); if (box) box.innerHTML = pickExList(ui.sheet); }
  if (t.id === 'wod-text') {
    ui.c.text = t.value;
    const p = applyWodText();
    document.getElementById('wod-result').innerHTML = wodResult(p);
    const box = document.getElementById('pick-list'); if (box) box.innerHTML = pickList();
  }
});
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.id === 'import-file' && t.files[0]) { importFile(t.files[0]); t.value = ''; return; }
  const f = t.dataset && t.dataset.f; if (!f) return;
  if (['pname', 'dname', 'dfocus'].includes(f) && ui.pe) {
    const p = progById(ui.pe.pid); if (!p) return;
    const v = t.value.trim();
    if (f === 'pname' && v) { p.name = v; const ty = typeById(p.typeId); if (ty) ty.name = v; }
    if (f === 'dname') p.days[ui.pe.day].name = v;
    if (f === 'dfocus') p.days[ui.pe.day].focus = v;
    save(); return;
  }
  const w = currentW(); if (!w) return;
  if (f === 'wdate' || f === 'wtime') {
    const card = t.closest('.card');
    w.date = fromInputs(card.querySelector('[data-f=wdate]').value, card.querySelector('[data-f=wtime]').value, w.date);
  }
  if (f === 'wdur') { const m = parseNum(t.value); if (m != null && !Number.isNaN(m)) { w.durationMs = Math.round(m) * 60000; if (w.finished) w.timer = { acc: w.durationMs, since: null }; } }
  if (f === 'wnote') w.note = t.value.trim();
  save();
});
document.addEventListener('focusin', (ev) => {
  if (['in-kg', 'in-reps', 'in-min', 'in-km'].includes(ev.target.id)) setTimeout(() => ev.target.select(), 0);
});
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || !ui.sheet || ev.target.tagName === 'TEXTAREA') return;
  const map = { set: () => A.saveSet({ v: 'done' }), ex: A.saveEx, type: A.saveType };
  if (map[ui.sheet.type]) { ev.preventDefault(); map[ui.sheet.type](); }
});

// Klokken: tijd wordt berekend uit tijdstippen, dus ze lopen door met scherm uit of app dicht.
function tick() {
  const w = db.activeId && wById(db.activeId);
  if (!w || !w.live) return;
  document.querySelectorAll('.clock-total').forEach((el) => { el.textContent = fmtClock(elapsed(w.timer)); });
  document.querySelectorAll('.clock-rest').forEach((el) => { el.textContent = fmtClock(elapsed(w.rest)); });
}
setInterval(tick, 500);

let wakeLock = null;
async function updateWakeLock() {
  const w = db.activeId && wById(db.activeId);
  const want = !!(w && w.live && db.settings.keepAwake && document.visibilityState === 'visible');
  try {
    if (want && !wakeLock && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!want && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => { updateWakeLock(); tick(); });

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});

if (db.activeId && wById(db.activeId)) ui.overlay = 'workout';
render();
