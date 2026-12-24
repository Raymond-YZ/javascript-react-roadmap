'use strict';
/*
 * The pages, as HTML strings. Each view returns { title, html }.
 *
 * Views only build the page. Everything that depends on progress is marked with
 * a data attribute (data-house, data-marks, data-live …) and filled in by
 * showProgress(), which runs after every render and after every change. That is
 * why marking something complete never re-renders the page: scroll position,
 * keyboard focus and open hints all stay as they are.
 *
 * Both read `state` from app.js.
 */

const trackModules = (track) => state.curriculum.modules.filter((m) => m.track === track);
const findModule = (id) => state.curriculum.modules.find((m) => m.id === id) || null;
const moduleNumber = (mod) => trackModules(mod.track).findIndex((m) => m.id === mod.id) + 1;
const href = (kind, id) => '#/' + kind + '/' + escapeHtml(encodeURIComponent(id));
const plural = (n, word) => escapeHtml(n) + ' ' + word + (n === 1 ? '' : 's');

function duration(mins) {
  if (mins < 90) return 'about ' + mins + ' minutes';
  return 'about ' + plural(Math.round(mins / 60), 'hour');
}

/* ---------------- small parts ---------------- */

const tree = (style, cls = '') => `<div data-scenery="tree" class="${cls}" style="${style}"></div>`;
const house = (mod, style, cls = '') =>
  `<div data-scenery="${houseKind(mod)}" data-house="${escapeHtml(mod.id)}" class="${cls}" style="${style}"></div>`;

/** A row of small windows, one per lesson. Words always stand beside it. */
const lessonMarks = (mod) =>
  `<span class="marks" data-marks="${escapeHtml(mod.id)}" aria-hidden="true">${'<i></i>'.repeat(mod.lessons.length)}</span>`;

/** A square for JavaScript and a circle for React, always with the name. */
const trackSign = (track) => `<span class="sign sign-${track}">${TRACKS[track].name}</span>`;

/** A part of the page that LIVE below fills in from the progress. */
const live = (name, tag = 'div', moduleId = '') =>
  `<${tag} data-live="${name}" data-module="${escapeHtml(moduleId)}"></${tag}>`;

const itemRow = (kind, item) =>
  `<li><a href="${href(kind, item.id)}"><span class="tick" data-tick="${escapeHtml(item.id)}" data-kind="${kind}"></span>` +
  `<span class="row-name">${escapeHtml(item.title)}</span>` +
  `<span class="row-note">${kind === 'lesson' ? (item.minutes ? escapeHtml(item.minutes) + ' min' : '') : escapeHtml(item.difficulty || '')}</span></a></li>`;
const itemList = (kind, items) => `<ul class="rows">${items.map((item) => itemRow(kind, item)).join('')}</ul>`;

const toggleButton = (kind, id) =>
  `<button type="button" class="button" data-action="toggle-${kind}" data-id="${escapeHtml(id)}"></button>`;

/** The house and its name plate, as one link. */
const place = (mod, size, style = '') =>
  `<a class="place" href="${href('module', mod.id)}" data-place="${escapeHtml(mod.id)}" style="${style}">${house(mod, `--size: ${size}px`)}` +
  `<span class="plate">${moduleNumber(mod)}. ${escapeHtml(mod.title)}<br>${lessonMarks(mod)}` +
  `<span class="visually-hidden" data-live="place-note" data-module="${escapeHtml(mod.id)}"></span></span></a>`;

function pager(label, prev, next, kind) {
  const link = (item, words, cls) =>
    item ? `<a class="${cls}" href="${href(kind, item.id)}"><span>${words} ${kind}</span>${escapeHtml(item.title)}</a>` : '<span></span>';
  return `<nav class="pager" aria-label="${label}">${link(prev, 'Previous', 'previous')}${link(next, 'Next', 'next')}</nav>`;
}

/* ---------------- scenery around the pages ---------------- */

/** One or two houses and some firs in their own strip of snow, beside or under a page's heading. */
const strip = (mods) =>
  '<div class="strip">' +
  (mods[0] ? house(mods[0], '--size: 27%; left: 6%; bottom: 6%') : '') +
  tree('--size: 15%; left: 36%; bottom: 16%') +
  (mods[1] ? house(mods[1], '--size: 23%; left: 56%; bottom: 24%') : tree('--size: 13%; left: 54%; bottom: 4%')) +
  tree('--size: 17%; left: 82%; bottom: 3%') +
  '</div>';

/** The village before the last panel: chapel, cabins and cottages, with their real windows. */
function grove() {
  const js = trackModules('javascript'), react = trackModules('react');
  // [module, x and size on wide screens, x and size on phones, bottom]. No phone spot: wide screens only.
  const homes = [
    [react[react.length - 1], '9%', 108, '3%', 80, '9%'],
    [js[0], '25%', 116, '', 0, '22%'],
    [react[0], '47%', 104, '37%', 84, '14%'],
    [js[1], '61%', 122, '71%', 92, '9%'],
    [react[1], '86%', 100, '', 0, '26%'],
  ];
  const trees = [['19%', 70, '27%', 48, '34%'], ['37%', 80, '', 0, '6%'], ['56%', 58, '62%', 54, '44%'], ['74%', 76, '', 0, '30%'], ['80.5%', 60, '', 0, '8%']];
  const spot = ([x, size, phoneX, phoneSize, bottom]) =>
    [`--x: ${x}; --size: ${size}px; --phone-x: ${phoneX || 0}; --phone-size: ${phoneSize}px; bottom: ${bottom}`, phoneX ? '' : 'wide-only'];
  return '<div class="grove">' +
    homes.filter(([mod]) => mod).map(([mod, ...rest]) => house(mod, ...spot(rest))).join('') +
    trees.map((t) => tree(...spot(t))).join('') + '</div>';
}

const pageHero = (heading, text, mods) =>
  `<section class="page-hero"><div data-day-ends><h1 tabindex="-1">${heading}</h1>${text}</div>${strip(mods)}</section>`;

/* ---------------- roadmap ---------------- */

function viewRoadmap(track) {
  const mods = trackModules(track);
  const stats = statsOf(mods, state.progress);
  const map = layoutMap(track, mods);
  const tabs = Object.keys(TRACKS).map((t) =>
    `<a href="#/track/${t}"${t === track ? ' aria-current="true"' : ''}>${trackSign(t)}</a>`).join('');
  const places = mods.map((mod) => {
    const { x, y, size } = map.spots[mod.id];
    return `<li>${place(mod, size, `--x: ${x}%; --y: ${y}px`)}</li>`;
  }).join('');
  return {
    title: TRACKS[track].name,
    html: `
      <section class="stage" style="--map-height: ${map.height}px">
        <div class="intro" data-day-ends>
          <nav class="track-switch" aria-label="Tracks">${tabs}</nav>
          <h1 tabindex="-1">${TRACKS[track].name}</h1>
          <p>${plural(stats.modules, 'module')}, ${plural(stats.lessonsTotal, 'lesson')} and ${plural(stats.exTotal, 'exercise')},
            ${duration(stats.mins)}. Pick a house to see what is inside. Each finished lesson lights a window.</p>
          ${live('continue')}
        </div>
        <ol class="places">${places}</ol>
        ${map.trees.map((t) => tree(`--size: ${t.size}px; left: ${t.x}%; top: ${t.y}px`)).join('')}
      </section>
      <section class="sheet" id="sheet" aria-labelledby="sheet-title" hidden></section>
      <section class="last">
        ${tree('--size: 70px; left: 15%; top: 6px')}
        ${tree('--size: 56px; left: 37%; top: 34px', 'list-only')}
        <div class="panel warm" data-night-by>${live('next-up')}</div>
      </section>`,
  };
}

/* ---------------- module ---------------- */

const moduleLists = (mod, tag) =>
  `<${tag}>Lessons</${tag}>${itemList('lesson', mod.lessons)}<${tag}>Exercises</${tag}>${itemList('exercise', mod.exercises)}`;

function moduleFinish(mod) {
  const mods = trackModules(mod.track);
  const i = mods.findIndex((m) => m.id === mod.id);
  return `<button type="button" class="button" data-action="toggle-module" data-id="${escapeHtml(mod.id)}"></button>` +
    pager('Modules', mods[i - 1], mods[i + 1], 'module');
}

/** The module beside its house, on the map. */
const moduleSheet = (mod) =>
  `<p class="soft">${trackSign(mod.track)}, module ${moduleNumber(mod)}, ${duration(mod.estimatedMinutes)}</p>` +
  `<h2 id="sheet-title" tabindex="-1">${escapeHtml(mod.title)}</h2>` +
  `<button type="button" class="close" data-action="close-module" aria-label="Close ${escapeHtml(mod.title)}">×</button>` +
  `<p>${escapeHtml(mod.tagline || '')}</p>${live('module-note', 'div', mod.id)}${live('module-continue', 'div', mod.id)}` +
  moduleLists(mod, 'h3') + moduleFinish(mod);

/** The module as a page of its own, on narrow screens. */
function viewModule(mod) {
  return {
    title: mod.title,
    html: `
      <section class="item-hero">
        <div data-day-ends>
          <p class="crumb"><a href="#/">Roadmap</a>, ${trackSign(mod.track)}, module ${moduleNumber(mod)}</p>
          <h1 class="item-title" tabindex="-1">${escapeHtml(mod.title)}</h1>
          <p class="tagline">${escapeHtml(mod.tagline || '')}</p>
        </div>
        ${strip([mod])}
      </section>
      <div class="panel paper module-page">${live('module-note', 'div', mod.id)}${live('module-continue', 'div', mod.id)}${moduleLists(mod, 'h2')}</div>
      <div class="panel warm finish" data-night-by><h2>Know it already?</h2>${moduleFinish(mod)}</div>
      ${nextDoor(mod)}`,
  };
}

/* ---------------- lesson and exercise ---------------- */

/** The module's own house between its neighbours, under a lesson or an exercise. */
function nextDoor(mod) {
  const mods = trackModules(mod.track);
  const i = mods.findIndex((m) => m.id === mod.id);
  const around = [mods[i - 1], mod, mods[i + 1]].filter(Boolean);
  return `<nav class="next-door" aria-label="Modules nearby">${around.map((m) => place(m, m === mod ? 128 : 100)).join('')}</nav>`;
}

const itemPage = (mod, title, crumb, body, finish) => `
  <section class="item-hero">
    <div data-day-ends>
      <p class="crumb">${crumb}</p>
      <h1 class="item-title" tabindex="-1">${escapeHtml(title)}</h1>
    </div>
    ${strip([mod])}
  </section>
  <div class="around">
    ${house(mod, '--size: 118px; left: 5%; top: 70px', 'side')}
    ${tree('--size: 74px; left: 15%; top: 20px', 'side')}
    ${tree('--size: 82px; right: 6%; top: 210px', 'side')}
    ${tree('--size: 60px; right: 14%; top: 270px', 'side')}
    ${tree('--size: 78px; left: 9%; top: 62%', 'side')}
    ${tree('--size: 70px; right: 9%; bottom: 6%', 'side')}
    <div class="panel paper prose">${body}</div>
  </div>
  <div class="panel warm finish" data-night-by>${finish}</div>
  ${nextDoor(mod)}`;

const moduleLink = (mod) => `<a href="${href('module', mod.id)}">${escapeHtml(mod.title)}</a>`;

function viewLesson(mod, lesson) {
  const { prev, next } = neighbours(trackModules(mod.track), 'lesson', lesson.id);
  const comparison = (lesson.comparisonNote || '').trim()
    ? `<aside class="java"><h2>Java comparison</h2>${renderMarkdown(lesson.comparisonNote)}</aside>` : '';
  const takeaways = lesson.keyPoints && lesson.keyPoints.length
    ? `<h2>Key takeaways</h2><ul class="takeaways">${lesson.keyPoints.map((k) => `<li>${renderInline(k)}</li>`).join('')}</ul>` : '';
  return {
    title: lesson.title,
    html: itemPage(mod, lesson.title,
      moduleLink(mod) + (lesson.minutes ? `, about ${plural(lesson.minutes, 'minute')}` : ''),
      renderLessonBody(lesson) + comparison,
      takeaways + toggleButton('lesson', lesson.id) + live('module-note', 'div', mod.id) + pager('Lessons', prev, next, 'lesson')),
  };
}

function viewExercise(mod, exercise) {
  const { prev, next } = neighbours(trackModules(mod.track), 'exercise', exercise.id);
  const hints = exercise.hints || [];
  const starter = exercise.starterCode ? `<h2>Starter code</h2>${codeHtml(exercise.starterCode, 'javascript')}` : '';
  const fold = (name, label, content) =>
    `<div class="fold"><button type="button" class="button quiet" data-action="toggle-fold" data-label="${label}" aria-expanded="false" aria-controls="${name}">Show ${label}</button>` +
    `<div id="${name}" hidden>${content}</div></div>`;
  return {
    title: exercise.title,
    html: itemPage(mod, exercise.title,
      `${moduleLink(mod)}, ${escapeHtml(exercise.difficulty ? exercise.difficulty + ' exercise' : 'exercise')}`,
      renderMarkdown(exercise.prompt) + starter +
        (hints.length ? fold('hints', `hints (${hints.length})`, `<ul>${hints.map((h) => `<li>${renderInline(h)}</li>`).join('')}</ul>`) : '') +
        fold('solution', 'solution', codeHtml(exercise.solution || '', 'javascript')),
      '<h2>Finished?</h2><p>Try it in your own editor first. The solution is there when you need it.</p>' +
        toggleButton('exercise', exercise.id) + live('module-note', 'div', mod.id) + pager('Exercises', prev, next, 'exercise')),
  };
}

/* ---------------- practice and progress ---------------- */

function viewPractice() {
  const groups = Object.keys(TRACKS).map((t) =>
    `<section class="panel"><h2>${trackSign(t)}</h2>` + trackModules(t).map((mod) =>
      `<h3>${moduleNumber(mod)}. ${escapeHtml(mod.title)}</h3>${itemList('exercise', mod.exercises)}`).join('') + '</section>').join('');
  return {
    title: 'Practice',
    html: pageHero('Practice', live('practice-count', 'p'), [trackModules('javascript')[0], trackModules('react')[0]].filter(Boolean)) +
      `<div class="columns">${groups}</div>${grove()}<div class="panel warm finish" data-night-by>${live('next-exercise')}</div>`,
  };
}

function viewProgress() {
  const checklist = Object.keys(TRACKS).map((t) =>
    `<section class="panel">${live('track-bar', 'div', t)}<ul class="rows">` + trackModules(t).map((mod) =>
      `<li><a href="${href('module', mod.id)}">${lessonMarks(mod)}<span class="row-name">${moduleNumber(mod)}. ${escapeHtml(mod.title)}</span>` +
      `${live('module-count', 'span', mod.id)}</a></li>`).join('') + '</ul></section>').join('');
  return {
    title: 'Progress',
    html: pageHero('Your progress', live('progress-count', 'p'), [trackModules('react')[0], trackModules('javascript')[0]].filter(Boolean)) +
      `<div class="columns">${checklist}</div>${grove()}
      <div class="panel warm finish" data-night-by>
        <h2>Backup</h2>
        <p>Download your progress as a file, or restore it from one. A backup helps if you ever clear your browser's site data.</p>
        <div class="buttons">
          <button type="button" class="button" data-action="export-progress">Export progress</button>
          <button type="button" class="button quiet" data-action="import-progress">Import backup</button>
          <input type="file" id="import-file" accept=".json,application/json" aria-label="Backup file" hidden>
        </div>
        <p id="import-msg" role="status"></p>
        <h2>Start over</h2>
        <p>This clears every finished lesson and exercise in this browser. It can't be undone.</p>
        <button type="button" class="button quiet" data-action="reset">Reset all progress</button>
      </div>`,
  };
}

/* ---------------- problems ---------------- */

const problemPage = (title, content) => ({
  title,
  html: `
    <section class="problem">
      <div class="panel warm"><h1 tabindex="-1">${title}</h1>${content}</div>
      <div class="strip">
        <div data-scenery="cabin" style="--size: 27%; left: 14%; bottom: 8%"></div>
        ${tree('--size: 16%; left: 48%; bottom: 20%')}${tree('--size: 13%; left: 67%; bottom: 4%')}
      </div>
    </section>`,
});

const viewNotFound = (what) =>
  problemPage('Not found', `<p>${escapeHtml(what)}</p><p><a class="button" href="#/">Back to the roadmap</a></p>`);

const viewLoadError = (what, message) =>
  problemPage(what, `<p>Start the app with <code>python3 run.py</code> so the curriculum files can load, then try again.</p>` +
    `<p class="soft">${escapeHtml(message)}</p><button type="button" class="button" data-action="retry">Try again</button>`);

/* ---------------- progress on the page ---------------- */

const itemButton = (next, words) => `<a class="button" href="${href(next.kind, next.item.id)}">${words}: ${escapeHtml(next.item.title)}</a>`;
const nextOnTrack = () => firstIncomplete(trackModules(state.progress.ui.track), state.progress);

function nextUp(next, done) {
  if (!next) return `<h2>${done}</h2><p><a class="button" href="#/progress">Review your progress</a></p>`;
  const time = next.item.minutes ? ` About ${plural(next.item.minutes, 'minute')}.` : '';
  return `<h2>Next ${next.kind}</h2><p>${escapeHtml(next.item.title)}, in ${escapeHtml(next.module.title)}.${time}</p>` +
    `<p><a class="button" href="${href(next.kind, next.item.id)}">Open the ${next.kind}</a></p>`;
}

/** What each data-live part of a page says. `id` is its data-module. */
const LIVE = {
  'continue': () => {
    const s = statsOf(trackModules(state.progress.ui.track), state.progress);
    const next = nextOnTrack();
    return (next ? itemButton(next, s.done ? 'Continue' : 'Start') : '<a class="button" href="#/progress">Review your progress</a>') +
      `<p class="track-count">${s.done} of ${s.total} done on this track</p>`;
  },
  'next-up': () => nextUp(nextOnTrack(), 'This track is done'),
  'next-exercise': () => nextUp(firstIncomplete(state.curriculum.modules, state.progress, ['exercise']), 'Every exercise is done'),
  'place-note': (id) => {
    const s = moduleStats(findModule(id), state.progress);
    return s.complete ? ', complete' : `, ${s.lessonsDone} of ${s.lessonsTotal} lessons and ${s.exDone} of ${s.exTotal} exercises done`;
  },
  'module-note': (id) => {
    const mod = findModule(id);
    const s = moduleStats(mod, state.progress);
    const spare = WINDOWS_PER_HOUSE - s.lessonsTotal;
    // Houses with fewer lessons than windows light the rest when the exercises are done.
    const rest = spare > 0 && s.exTotal > 0 && s.exDone < s.exTotal
      ? `<br>The ${houseKind(mod) === 'chapel' ? 'tower window lights' : spare === 1 ? 'last window lights' : 'other windows light'} when all ${s.exTotal} exercises are done.` : '';
    return `<p>${lessonMarks(mod)} ${s.lessonsDone} of ${plural(s.lessonsTotal, 'lesson')} and ${s.exDone} of ${plural(s.exTotal, 'exercise')} done.${rest}</p>`;
  },
  'module-continue': (id) => {
    const next = firstIncomplete([findModule(id)], state.progress);
    return next ? `<p>${itemButton(next, moduleStats(findModule(id), state.progress).done ? 'Continue' : 'Start')}</p>` : '';
  },
  'module-count': (id) => {
    const s = moduleStats(findModule(id), state.progress);
    return `${s.done} of ${s.total}`;
  },
  'track-bar': (track) => {
    const s = statsOf(trackModules(track), state.progress);
    return `<h2>${trackSign(track)}</h2><p class="bar-words"><span>${s.pct}% done</span><span>${s.done} of ${s.total}</span></p>` +
      `<div class="bar bar-${track}" aria-hidden="true"><i style="width: ${s.pct}%"></i></div>`;
  },
  'practice-count': () => {
    const s = statsOf(state.curriculum.modules, state.progress);
    return `${s.exDone} of ${s.exTotal} exercises done. Work through them in order, or start with any you like.`;
  },
  'progress-count': () => {
    const s = statsOf(state.curriculum.modules, state.progress);
    return `${s.pct}% done: ${s.lessonsDone} of ${s.lessonsTotal} lessons and ${s.exDone} of ${s.exTotal} exercises. It is saved in this browser, so you can close the app and come back.`;
  },
};

/** Writes only what changed, so live regions stay quiet and transitions run once. */
function setHtml(el, html) {
  if (el.lastHtml === html) return;
  el.lastHtml = html;
  el.innerHTML = html;
}

/** Brings every house, window, tick, count and button in line with the progress. */
function showProgress() {
  const p = state.progress;
  const each = (name, run) => document.querySelectorAll(`[data-${name}]`).forEach((el) => run(el, el.getAttribute('data-' + name)));

  each('live', (el, name) => setHtml(el, LIVE[name](el.dataset.module)));
  each('house', (el, id) => {
    const mod = findModule(id);
    windowsLit(mod, p, houseKind(mod) === 'chapel').forEach((lit, i) => el.classList.toggle('lit-' + (i + 1), lit));
    el.toggleAttribute('data-full', moduleStats(mod, p).complete);
  });
  each('marks', (el, id) => {
    findModule(id).lessons.forEach((l, i) => el.children[i].classList.toggle('on', isDone(p, 'lesson', l.id)));
  });
  each('tick', (el, id) => {
    const done = isDone(p, el.dataset.kind, id);
    el.classList.toggle('on', done);
    setHtml(el, done ? '<span class="visually-hidden">Done: </span>' : '');
  });
  each('action', (el, action) => {
    const kind = action.replace('toggle-', '');
    if (kind !== 'lesson' && kind !== 'exercise' && kind !== 'module') return;
    const done = kind === 'module' ? moduleStats(findModule(el.dataset.id), p).complete : isDone(p, kind, el.dataset.id);
    const todo = kind === 'module' ? 'I already know this, mark it complete' : `Mark ${kind} complete`;
    setHtml(el, done ? `✓ ${kind[0].toUpperCase() + kind.slice(1)} complete` : todo);
    el.classList.toggle('is-done', done);
  });

  if (!state.curriculum) return;
  // The plate of the current module, or on the map of the one to continue with.
  const next = nextOnTrack();
  const here = state.view.moduleId || (next && next.module.id);
  each('place', (el, id) => el.classList.toggle('is-here', id === here));

  const all = statsOf(state.curriculum.modules, p);
  setHtml(document.getElementById('overall'), `${all.pct}% done`);
  setHtml(document.getElementById('houses-lit'), `${all.modulesDone} of ${all.modules} houses lit`);
}
