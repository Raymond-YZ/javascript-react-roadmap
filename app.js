'use strict';
/*
 * JS + React Learning Roadmap: state, routing and events. No dependencies.
 * The pages themselves are in js/views.js, and the files beside it hold the
 * logic and the scenery. Curriculum JSON is fetched at runtime. Progress
 * (lessons, exercises, active track) lives in localStorage under a fixed key,
 * so closing and reopening the app, served from the same origin by run.py on
 * its fixed port, keeps everything.
 */

const INDEX_URL = 'curriculum/index.json';
const APP_NAME = 'JS + React Roadmap';
const moduleUrl = (id) => 'curriculum/modules/' + encodeURIComponent(id) + '.json';

const state = {
  curriculum: null, // { version, modules: [...] }: titles and ids, enough for every page but lessons and exercises
  moduleCache: {}, // id -> full module object
  progress: emptyProgress(),
  track: 'javascript', // the track this tab shows. Another tab can save a different one.
  view: {}, // what is on screen: { name, track, moduleId }
  openModule: null, // the module whose sheet is open on the map
};

const view = document.getElementById('view');
// Below this width the map is a list and a module is a page of its own (see styles.css).
const listScreen = window.matchMedia('(max-width: 1180px)');
let village = null;
let trail = null;

async function loadJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status + ' loading ' + url);
  return r.json();
}

/** The full module, with lesson and exercise text. */
async function ensureModule(mod) {
  if (!state.moduleCache[mod.id]) {
    // Full module JSON omits `track`, so it comes from the index entry.
    state.moduleCache[mod.id] = { ...(await loadJson(moduleUrl(mod.id))), track: mod.track };
  }
  return state.moduleCache[mod.id];
}

/* ---------------- progress store ---------------- */

let unsaved = false; // the last save failed, so memory is ahead of storage

/** Reads what is saved, which another tab may have changed. */
function loadProgress() {
  if (unsaved) return;
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    state.progress = text === null ? emptyProgress(state.track) : parseStored(text);
  } catch (e) {
    /* storage unavailable: keep what is in memory */
  }
}

function saveProgress() {
  state.progress.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
    unsaved = false;
  } catch (e) {
    unsaved = true; // storage unavailable: progress lasts until the page closes
  }
}

/** Every change goes through here, so it is made to the newest progress and never undoes another tab's. */
function changeProgress(change) {
  loadProgress();
  change(state.progress);
  saveProgress();
  showChanges();
}

function resetProgress() {
  state.progress = emptyProgress(state.track);
  try {
    localStorage.removeItem(STORAGE_KEY);
    unsaved = false;
  } catch (e) {
    unsaved = true;
  }
}

function setTrack(track) {
  if (!isTrack(track)) return;
  loadProgress(); // before the new track is set, because empty storage takes the current one
  state.track = track;
  if (state.progress.ui.track === track) return;
  state.progress.ui.track = track;
  saveProgress();
}

/* ---------------- messages ---------------- */

let messageTimer = 0;
/** Tells screen readers what just happened, and shows it too when nothing else on the page does. */
function say(text, visible = false) {
  const el = document.getElementById('message');
  clearTimeout(messageTimer);
  el.textContent = text;
  el.classList.toggle('visible', visible);
  messageTimer = setTimeout(clearMessage, 5000);
}

function clearMessage() {
  const el = document.getElementById('message');
  el.textContent = '';
  el.classList.remove('visible');
}

/* ---------------- rendering ---------------- */

function render(page, next) {
  if (trail) trail.destroy();
  if (village) village.destroy();
  trail = null;
  clearMessage();
  state.view = next;
  state.openModule = null;
  view.removeAttribute('style'); // the night so far
  view.className = 'village view-' + next.name;
  view.innerHTML = page.html;
  document.title = page.title + ' · ' + APP_NAME;
  const topbar = document.getElementById('topbar');
  village = mountVillage(view, {
    // How much of the window's top edge the top bar covers.
    topCover: () => (getComputedStyle(topbar).position === 'sticky' ? topbar.offsetHeight : 0),
    onHouseHit(house) {
      const mod = house.dataset.house && findModule(house.dataset.house);
      say(mod ? `The windows of ${mod.title} glow for a moment. Your progress is unchanged.` : 'The windows glow for a moment.');
    },
    onNoTarget: () => say('No house or tree in view. Scroll to one and throw again.', true),
  });
  if (next.name === 'roadmap') {
    const mods = trackModules(next.track);
    const stage = view.querySelector('.stage');
    trail = mountTrail(stage, layoutMap(next.track, mods).lake, () => {
      const unfinished = mods.findIndex((m) => !moduleStats(m, state.progress).complete);
      return {
        reached: unfinished < 0 ? Math.max(0, mods.length - 1) : unfinished, // all done: the last house
        target: mods.findIndex((m) => m.id === state.openModule),
      };
    });
  }
  showProgress();
  for (const a of document.querySelectorAll('.sections a')) {
    if (a.dataset.tab === next.tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

/* ---------------- the module sheet ---------------- */

const placeLink = (id) => [...view.querySelectorAll('.places [data-place]')].find((a) => a.dataset.place === id);

function markOpenPlace() {
  for (const a of view.querySelectorAll('.places [data-place]')) {
    if (a.dataset.place === state.openModule) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
}

/** Where the part of the window starts that the top bar leaves free. */
const topEdge = () => Math.max(0, document.getElementById('topbar').getBoundingClientRect().bottom);

/** Puts the sheet on the side away from its house, so the house stays in view. */
function placeSheet() {
  if (!state.openModule) return;
  const sheet = document.getElementById('sheet');
  const house = placeLink(state.openModule).getBoundingClientRect();
  sheet.classList.toggle('on-left', house.right > window.innerWidth - sheet.offsetWidth - 40);
  skipCovered();
}

/**
 * Tab skips links on the map that the open sheet hides. The sheet stays put while the page
 * scrolls, so a link out of view counts as hidden too when it would scroll in behind the sheet.
 */
function skipCovered() {
  const sheet = document.getElementById('sheet');
  if (!sheet) return;
  const cover = sheet.getBoundingClientRect(); // empty while the sheet is hidden
  const top = topEdge();
  for (const a of view.querySelectorAll('.places a, .last a')) {
    const box = a.getBoundingClientRect();
    const beside = box.left < cover.left || box.right > cover.right;
    const inWindow = box.bottom > top && box.top < window.innerHeight;
    const above = box.top < cover.top, below = box.bottom > cover.bottom;
    if (beside || (inWindow && (above || below))) a.removeAttribute('tabindex');
    else a.tabIndex = -1;
  }
}

/** Scrolls a house into the window, unless it is there already. */
function showPlace(link) {
  const box = link.getBoundingClientRect();
  if (box.top < topEdge() || box.bottom > window.innerHeight) link.scrollIntoView({ block: 'center', behavior: 'instant' });
}

function openSheet(mod) {
  const sheet = document.getElementById('sheet');
  state.openModule = mod.id;
  sheet.innerHTML = moduleSheet(mod);
  sheet.hidden = false;
  sheet.scrollTop = 0;
  showProgress();
  markOpenPlace();
  document.title = mod.title + ' · ' + APP_NAME;

  showPlace(placeLink(mod.id));
  placeSheet();
  sheet.querySelector('h2').focus({ preventScroll: true });
}

function closeSheet() {
  const link = placeLink(state.openModule);
  state.openModule = null;
  document.getElementById('sheet').hidden = true;
  document.title = TRACKS[state.view.track].name + ' · ' + APP_NAME;
  markOpenPlace();
  skipCovered();
  if (!link) return;
  showPlace(link);
  link.focus({ preventScroll: true });
}

/* ---------------- router ---------------- */

let routeToken = 0;
let toTop = false; // the next navigation came from the top bar, so the map starts at the top

function toPageTop(focusHeading) {
  window.scrollTo({ top: 0, behavior: 'instant' });
  const heading = view.querySelector('h1');
  if (focusHeading && heading) heading.focus({ preventScroll: true });
}

function showRoadmap(mod, isFirst) {
  const track = state.track;
  const isFresh = state.view.name !== 'roadmap' || state.view.track !== track;
  const wasOpen = state.openModule !== null;
  if (isFresh) render(viewRoadmap(track), { name: 'roadmap', tab: 'roadmap', track });
  if (mod) {
    // Coming from another page, the map starts at the top unless the house is further down.
    if (isFresh) toPageTop(false);
    openSheet(mod);
  } else {
    if (wasOpen && !isFresh) closeSheet();
    if (isFresh || !wasOpen || toTop) toPageTop(!isFirst);
  }
  if (!isFresh) trail.draw();
}

async function showItem(kind, id, token) {
  const mod = state.curriculum.modules.find((m) => itemsOf(m, kind).some((x) => x.id === id));
  if (!mod) return { page: viewNotFound(`There is no ${kind} at this address.`), next: { name: 'problem' } };
  const full = await ensureModule(mod);
  if (token !== routeToken) return null; // a newer navigation already won
  const item = itemsOf(full, kind).find((x) => x.id === id);
  if (!item) throw new Error(`${kind} ${id} is missing from ${moduleUrl(mod.id)}`);
  setTrack(mod.track);
  return {
    page: kind === 'lesson' ? viewLesson(full, item) : viewExercise(full, item),
    next: { name: 'item', tab: kind === 'lesson' ? 'roadmap' : 'practice', moduleId: mod.id },
  };
}

async function route(isFirst = false) {
  const token = ++routeToken;
  const show = (page, next) => {
    render(page, next);
    toPageTop(!isFirst);
  };
  const [, name = '', rawId = ''] = (location.hash || '#/').match(/^#\/([^/]*)\/?(.*)$/) || [null, '?'];
  let id = rawId;
  try {
    id = decodeURIComponent(rawId);
  } catch (e) {
    /* a broken escape matches nothing below */
  }
  try {
    if (name === '' || name === 'track') {
      if (id) setTrack(id);
      showRoadmap(null, isFirst);
    } else if (name === 'module') {
      const mod = findModule(id);
      if (!mod) return show(viewNotFound('There is no module at this address.'), { name: 'problem' });
      setTrack(mod.track);
      if (listScreen.matches) show(viewModule(mod), { name: 'module', tab: 'roadmap', moduleId: mod.id });
      else showRoadmap(mod, isFirst);
    } else if (name === 'lesson' || name === 'exercise') {
      const result = await showItem(name, id, token);
      if (result) show(result.page, result.next);
    } else if (name === 'practice') {
      show(viewPractice(), { name: 'practice', tab: 'practice' });
    } else if (name === 'progress') {
      show(viewProgress(), { name: 'progress', tab: 'progress' });
    } else {
      show(viewNotFound('There is no page at this address.'), { name: 'problem' });
    }
  } catch (err) {
    if (token === routeToken) show(viewLoadError("This page couldn't load", (err && err.message) || String(err)), { name: 'problem' });
  } finally {
    if (token === routeToken) toTop = false;
  }
}

/* ---------------- events ---------------- */

function toggleItem(kind, id) {
  const mod = state.curriculum.modules.find((m) => itemsOf(m, kind).some((x) => x.id === id));
  const done = !isDone(state.progress, kind, id);
  changeProgress((p) => setDone(p, kind, id, done));
  const s = moduleStats(mod, state.progress);
  const count = kind === 'lesson' ? `${s.lessonsDone} of ${s.lessonsTotal} lessons` : `${s.exDone} of ${s.exTotal} exercises`;
  say(`${done ? 'Marked complete' : 'No longer marked complete'}. ${count} done in ${mod.title}.`);
}

function toggleModule(id) {
  const mod = findModule(id);
  const done = !moduleStats(mod, state.progress).complete;
  changeProgress((p) => setModuleDone(p, mod, done));
  say(done ? `${mod.title} is complete.` : `${mod.title} is no longer marked complete.`);
}

/** Updates the open page in place. */
function showChanges() {
  if (!state.curriculum) return;
  showProgress();
  if (trail) trail.draw();
}

function copyCode(button) {
  const code = button.closest('.code').querySelector('code');
  const report = (words) => {
    button.textContent = words;
    say(words);
    setTimeout(() => { button.textContent = 'Copy'; }, 1600);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code.textContent).then(() => report('Copied'), () => report('Copy failed'));
    return;
  }
  // The clipboard API needs a secure address, such as localhost.
  const range = document.createRange();
  range.selectNodeContents(code);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  let copied = false;
  try { copied = document.execCommand('copy'); } catch (e) {}
  selection.removeAllRanges();
  report(copied ? 'Copied' : 'Copy failed');
}

function exportProgress() {
  const stamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(state.progress, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'js-react-roadmap-progress-' + stamp + '.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

async function importProgress(file) {
  const msg = document.getElementById('import-msg');
  try {
    state.progress = parseBackup(await file.text());
    state.track = state.progress.ui.track;
    saveProgress();
    showChanges();
    msg.textContent = 'Backup restored.';
  } catch (e) {
    msg.textContent = 'That file doesn\'t look like a progress backup. Nothing was changed.';
  }
}

const ACTIONS = {
  'toggle-lesson': (el) => toggleItem('lesson', el.dataset.id),
  'toggle-exercise': (el) => toggleItem('exercise', el.dataset.id),
  'toggle-module': (el) => toggleModule(el.dataset.id),
  'toggle-fold': (el) => {
    const block = document.getElementById(el.getAttribute('aria-controls'));
    block.hidden = !block.hidden;
    el.setAttribute('aria-expanded', String(!block.hidden));
    el.textContent = (block.hidden ? 'Show ' : 'Hide ') + el.dataset.label;
  },
  'close-module': () => { location.hash = '#/'; },
  'copy': copyCode,
  'export-progress': exportProgress,
  'import-progress': () => document.getElementById('import-file').click(),
  'reset': () => {
    if (!window.confirm('Reset all progress? This clears every lesson and exercise in this browser.')) return;
    resetProgress();
    showChanges();
    document.getElementById('import-msg').textContent = '';
    say('All progress was reset.', true);
  },
  'retry': () => location.reload(),
};

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (el) ACTIONS[el.dataset.action](el);

  const link = ev.target.closest('#topbar a, #footer a');
  if (!link || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
  if (link.hash === (location.hash || '#/')) toPageTop(true); // already here, so there is no navigation
  else toTop = true;
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && state.openModule) ACTIONS['close-module']();
});

document.addEventListener('change', (ev) => {
  if (ev.target.id !== 'import-file') return;
  const file = ev.target.files[0];
  if (file) importProgress(file).then(() => { ev.target.value = ''; });
});

document.getElementById('throw').addEventListener('click', () => { if (village) village.throwAtHouse(); });

/* ---------------- boot ---------------- */

loadProgress();
state.track = state.progress.ui.track;

/** Another tab saved something, or this page was frozen and may have missed it. */
function catchUp() {
  loadProgress();
  showChanges();
}
window.addEventListener('storage', (ev) => { if (ev.key === STORAGE_KEY || ev.key === null) catchUp(); });
window.addEventListener('pageshow', (ev) => { if (ev.persisted) catchUp(); });

loadJson(INDEX_URL).then((data) => {
  state.curriculum = data;
  route(true);
  window.addEventListener('hashchange', () => route());
  window.addEventListener('resize', placeSheet);
  window.addEventListener('scroll', () => { if (state.openModule) skipCovered(); }, { passive: true });
  // A module moves between the map and its own page when the window crosses the list width.
  listScreen.addEventListener('change', () => {
    if (state.openModule || state.view.name === 'module') route();
  });
}).catch((err) => {
  render(viewLoadError("The curriculum couldn't load", (err && err.message) || String(err)), { name: 'problem' });
});
