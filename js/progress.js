'use strict';
/*
 * Progress: reading it from storage and backups, changing it, and counting it.
 * No DOM, so Node can load it too. A progress object looks like
 * { lessons: { id: true }, exercises: { id: true }, ui: { track }, updatedAt }.
 */

const STORAGE_KEY = 'jsreact.progress.v1';
const TRACKS = {
  javascript: { name: 'JavaScript' },
  react: { name: 'React' },
};
const WINDOWS_PER_HOUSE = 4;

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isTrack = (name) => typeof name === 'string' && has(TRACKS, name);

/* ---------------- reading ---------------- */

function emptyProgress(track) {
  return { lessons: {}, exercises: {}, ui: { track: isTrack(track) ? track : 'javascript' }, updatedAt: null };
}

// Saved progress and backups can hold anything, so only known fields with the
// right shape are copied out. Ids the curriculum no longer has are kept.
function cleanProgress(value) {
  const doneIds = (record) => {
    const out = {};
    if (isRecord(record)) for (const id of Object.keys(record)) if (record[id]) out[id] = true;
    return out;
  };
  const p = isRecord(value) ? value : {};
  const clean = emptyProgress(isRecord(p.ui) ? p.ui.track : null);
  clean.lessons = doneIds(p.lessons);
  clean.exercises = doneIds(p.exercises);
  if (typeof p.updatedAt === 'string') clean.updatedAt = p.updatedAt;
  return clean;
}

// Storage never fails to load: anything unreadable counts as no progress.
function parseStored(text) {
  try {
    return cleanProgress(JSON.parse(text));
  } catch (e) {
    return emptyProgress();
  }
}

// A backup must look like one, or it would silently wipe the current progress.
function parseBackup(text) {
  const value = JSON.parse(text);
  if (!isRecord(value) || !isRecord(value.lessons) || !isRecord(value.exercises)) throw new Error('Not a progress backup');
  return cleanProgress(value);
}

/* ---------------- changing ---------------- */

// `kind` is 'lesson' or 'exercise' everywhere in the app.
const recordFor = (progress, kind) => (kind === 'lesson' ? progress.lessons : progress.exercises);
const itemsOf = (mod, kind) => (kind === 'lesson' ? mod.lessons : mod.exercises);

function isDone(progress, kind, id) {
  return has(recordFor(progress, kind), id);
}

function setDone(progress, kind, id, done) {
  if (done) recordFor(progress, kind)[id] = true;
  else delete recordFor(progress, kind)[id];
}

function setModuleDone(progress, mod, done) {
  for (const l of mod.lessons) setDone(progress, 'lesson', l.id, done);
  for (const e of mod.exercises) setDone(progress, 'exercise', e.id, done);
}

/* ---------------- counting ---------------- */

function moduleStats(mod, progress) {
  const lessonsTotal = mod.lessons.length, exTotal = mod.exercises.length;
  const lessonsDone = mod.lessons.filter((l) => isDone(progress, 'lesson', l.id)).length;
  const exDone = mod.exercises.filter((e) => isDone(progress, 'exercise', e.id)).length;
  const total = lessonsTotal + exTotal, done = lessonsDone + exDone;
  return { total, done, lessonsTotal, lessonsDone, exTotal, exDone, complete: total > 0 && done === total };
}

function statsOf(mods, progress) {
  const sum = { modules: mods.length, modulesDone: 0, total: 0, done: 0, lessonsTotal: 0, lessonsDone: 0, exTotal: 0, exDone: 0, mins: 0 };
  for (const mod of mods) {
    const s = moduleStats(mod, progress);
    for (const key of ['total', 'done', 'lessonsTotal', 'lessonsDone', 'exTotal', 'exDone']) sum[key] += s[key];
    if (s.complete) sum.modulesDone++;
    sum.mins += mod.estimatedMinutes || 0;
  }
  sum.pct = sum.total === 0 ? 0 : Math.round((sum.done / sum.total) * 100);
  if (sum.pct === 100 && sum.done < sum.total) sum.pct = 99;
  return sum;
}

// The first unfinished lesson or exercise, module by module.
function firstIncomplete(mods, progress, kinds = ['lesson', 'exercise']) {
  for (const mod of mods)
    for (const kind of kinds)
      for (const item of itemsOf(mod, kind)) if (!isDone(progress, kind, item.id)) return { kind, module: mod, item };
  return null;
}

// The items before and after `id`, across all of `mods`.
function neighbours(mods, kind, id) {
  const all = mods.flatMap((mod) => itemsOf(mod, kind));
  const i = all.findIndex((item) => item.id === id);
  return i < 0 ? { prev: null, next: null } : { prev: all[i - 1] || null, next: all[i + 1] || null };
}

/**
 * Which of a house's four windows are lit. Lessons take the windows in order,
 * one each when there are four. With more than four, they share windows and a
 * window lights when its share is done. With fewer, the spare windows light
 * together when every exercise is done. `spareFirst` puts those at the front,
 * which is the chapel's tower.
 */
function windowsLit(mod, progress, spareFirst = false) {
  const s = moduleStats(mod, progress);
  const count = mod.lessons.length;
  const forLessons = Math.min(count, WINDOWS_PER_HOUSE);
  const lessonWindows = Array.from({ length: forLessons }, (_, w) =>
    mod.lessons.every((l, i) => Math.floor((i * forLessons) / count) !== w || isDone(progress, 'lesson', l.id)));
  const spare = Array(WINDOWS_PER_HOUSE - forLessons).fill(s.exTotal > 0 ? s.exDone === s.exTotal : s.complete);
  return spareFirst ? [...spare, ...lessonWindows] : [...lessonWindows, ...spare];
}

if (typeof module !== 'undefined') {
  module.exports = {
    STORAGE_KEY, TRACKS, WINDOWS_PER_HOUSE, isTrack, emptyProgress, parseStored, parseBackup, itemsOf, isDone, setDone,
    setModuleDone, moduleStats, statsOf, firstIncomplete, neighbours, windowsLit,
  };
}
