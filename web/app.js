'use strict';

const $ = id => document.getElementById(id);
const storageKey = 'medlex.study.v1';
const native = window.MedlexNative;
const groupTitles = { daily: '今日学习', extra: '加练一组', due: '到期复习', scheduled: '重点复习' };
const tiers = { all: '全部', core: '必背', extra: '拓展' };
const grades = { good: '认识', hard: '提示后想起', bad: '不认识' };
const errorLabels = { recognition: '认词与回忆', spelling: '拼写', context: '全英题干' };
const wordById = new Map(words.map(word => [word.id, word]));
specimenStudyWords().forEach(word => wordById.set(word.id, word));
const groupsByWord = new Map();
associations.forEach(group => group.rows.forEach(([id]) => {
  if (!groupsByWord.has(id)) groupsByWord.set(id, []);
  groupsByWord.get(id).push(group);
}));
const screens = ['today', 'books', 'practice', 'mistakes', 'settings', 'study', 'answer-spell', 'results', 'exam', 'roots', 'specimens', 'specimen',
  'arrow-topic', 'arrow-words', 'arrow-study', 'arrow-exam-setup', 'arrow-exam', 'arrow-exam-results', 'arrow-exam-history', 'arrow-exam-records',
  'arrow-drill-setup', 'arrow-drill', 'arrow-drill-results', 'arrow-drill-history'];
const newPlan = { book: 'anatomy', chapter: '', tier: 'core' };
const allWords = { book: 'all', chapter: '', tier: 'all' };
const pageHeadings = { today: 'today-heading', books: 'books-heading', practice: 'practice-heading',
  mistakes: 'mistakes-heading', settings: 'settings-heading', study: 'round-title', 'answer-spell': 'answer-spell-heading', results: 'results-heading',
  exam: 'exam-heading', roots: 'roots-heading', specimens: 'specimens-heading', specimen: 'specimen-heading',
  'arrow-topic': 'arrow-topic-heading', 'arrow-words': 'arrow-words-heading', 'arrow-study': 'arrow-study-heading', 'arrow-exam-setup': 'arrow-exam-setup-heading',
  'arrow-exam': 'arrow-exam-heading', 'arrow-exam-results': 'arrow-exam-results-heading', 'arrow-exam-history': 'arrow-exam-history-heading',
  'arrow-exam-records': 'arrow-exam-records-heading',
  'arrow-drill-setup': 'arrow-drill-setup-heading', 'arrow-drill': 'arrow-drill-heading',
  'arrow-drill-results': 'arrow-drill-results-heading', 'arrow-drill-history': 'arrow-drill-history-heading' };
const reviewDays = [0, 1, 3, 7, 14, 30];
const reviewModes = ['en', 'cn', 'spell'];

function message(text) {
  $('warning').textContent = text;
  $('warning').hidden = !text;
}

function validPlan(plan, fallback) {
  if (!plan || (plan.book !== 'all' && !Object.prototype.hasOwnProperty.call(books, plan.book))) return Object.assign({}, fallback);
  const chapter = plan.book !== 'all' && books[plan.book][1].includes(plan.chapter) ? plan.chapter : '';
  const tier = Object.prototype.hasOwnProperty.call(tiers, plan.tier) ? plan.tier : 'all';
  return { book: plan.book, chapter, tier };
}

function errorModes(record) {
  if (!record) return {};
  if (record.errors) return record.errors;
  return record.last === 'bad' ? { recognition: true } : {};
}

function normalizeRecord(record) {
  if (!record || !Number.isFinite(record.due) || !Number.isInteger(record.level) || record.level < 0 || record.level > 5 ||
      !Object.prototype.hasOwnProperty.call(grades, record.last) || typeof record.first !== 'string') return null;
  const errors = {};
  Object.keys(errorLabels).forEach(kind => { if (errorModes(record)[kind]) errors[kind] = true; });
  const normalized = { first: record.first, due: record.due, last: record.last, level: record.level,
    lapses: Math.max(0, Number(record.lapses) || 0), updated: Number(record.updated) || 0, errors };
  const recovery = {};
  Object.keys(errors).forEach(kind => {
    const entry = record.recovery && record.recovery[kind];
    if (entry && /^\d{4}-\d{2}-\d{2}$/.test(entry.after) && (entry.passes === 0 || entry.passes === 1)) {
      recovery[kind] = { after: entry.after, passes: entry.passes };
    }
  });
  if (Object.keys(recovery).length) normalized.recovery = recovery;
  return normalized;
}

function resumableRound(round) {
  return Object.prototype.hasOwnProperty.call(groupTitles, round.kind) ||
    (round.kind === 'relearn' && round.source === 'today' && round.mode === 'en');
}

function reviewKey(id, mode) {
  return (mode === 'choice' ? 'en' : mode) + ':' + id;
}

function normalizedTicket(ticket) {
  return ticket && /^\d{4}-\d{2}-\d{2}$/.test(ticket.day) && Number.isFinite(ticket.due) &&
    typeof ticket.repeated === 'boolean' ? { day: ticket.day, due: ticket.due, repeated: ticket.repeated } : null;
}

function freshTicket(now = new Date()) {
  return { day: dateKey(now),
    due: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime(), repeated: false };
}

function validCount(value, minimum = 0) {
  return Number.isInteger(value) && value >= minimum && value <= words.length;
}

function normalizeState(source) {
  if (!source || !source.records || typeof source.records !== 'object' || Array.isArray(source.records) || !validCount(source.limit)) {
    throw new Error('Invalid progress');
  }
  const records = {};
  const notes = {};
  wordById.forEach(word => {
    const record = normalizeRecord(source.records[word.id]);
    if (record) records[word.id] = record;
    const note = source.notes && source.notes[word.id];
    if (typeof note === 'string' && note.trim()) notes[word.id] = note.slice(0, 4000);
  });
  const arrowExamLog = normalizeArrowExamLog(source.arrowExamLog);
  const examProgress = arrowExamLog ? deriveArrowExamLog(arrowExamLog) : {
    history: normalizeArrowExamHistory(source.arrowExamHistory), stats: normalizeArrowExamRegionStats(source.arrowExamRegionStats)
  };
  const result = { records, notes, limit: source.limit, reviewLimit: validCount(source.reviewLimit) ? source.reviewLimit : 40,
    groupSize: validCount(source.groupSize, 1) ? source.groupSize : 10, plan: validPlan(source.plan, allWords), session: null,
    autoSpeak: source.autoSpeak !== false, reviewQueue: {}, arrowDrillHistory: normalizeArrowDrillHistory(source.arrowDrillHistory),
    arrowExamHistory: examProgress.history, arrowExamLog,
    arrowExamHistoryRegions: normalizeArrowExamHistoryRegions(source.arrowExamHistoryRegions),
    arrowExamRegionStats: examProgress.stats };
  for (const key of Object.keys(source.reviewQueue || {})) {
    const split = key.indexOf(':');
    const ticket = normalizedTicket(source.reviewQueue[key]);
    if (reviewModes.includes(key.slice(0, split)) && wordById.has(key.slice(split + 1)) && ticket) result.reviewQueue[key] = ticket;
  }
  if (!source.reviewQueue) {
    Object.keys(records).forEach(id => {
      const record = records[id];
      if (record.last === 'good' || record.updated <= 0) return;
      const mode = record.errors.spelling && !record.errors.recognition && !record.errors.context ? 'spell' : 'en';
      result.reviewQueue[reviewKey(id, mode)] = freshTicket(new Date(record.updated));
    });
  }
  const saved = source.session;
  if (saved && resumableRound(saved) && Array.isArray(saved.ids) && saved.ids.every(id => wordById.has(id)) &&
      Number.isInteger(saved.index) && saved.index >= 0 && saved.index < saved.ids.length) {
    const firstPass = saved.firstPass === undefined ? saved.ids.length : saved.firstPass;
    if (!Number.isInteger(firstPass) || firstPass < 1 || firstPass > saved.ids.length) return result;
    const initial = new Set(saved.ids.slice(0, firstPass));
    const repeats = saved.ids.slice(firstPass);
    if (initial.size !== firstPass || new Set(repeats).size !== repeats.length || repeats.some(id => !initial.has(id)) ||
        (repeats.length && saved.index < firstPass)) return result;
    const completed = new Set(saved.ids.slice(0, saved.index));
    const validIds = ids => Array.isArray(ids) ? Array.from(new Set(ids.filter(id => completed.has(id)))) : [];
    result.session = {
      kind: saved.kind, mode: saved.kind === 'scheduled' && reviewModes.includes(saved.mode) ? saved.mode : 'en',
      title: groupTitles[saved.kind] || '重点回练', source: 'today', ids: saved.ids, firstPass,
      index: saved.index, flow: saved.flow === true || (saved.flow === undefined && saved.kind === 'daily'),
      summary: { good: 0, hard: 0, bad: 0 },
      badIds: validIds(saved.badIds), hardIds: validIds(saved.hardIds), lastAnswer: null
    };
    Object.keys(grades).forEach(grade => {
      result.session.summary[grade] = Math.min(saved.index, Math.max(0, Math.floor(Number(saved.summary && saved.summary[grade]) || 0)));
    });
    const last = saved.lastAnswer;
    const previous = last && normalizeRecord(last.previous);
    if (last && Object.prototype.hasOwnProperty.call(grades, last.grade) && result.session.summary[last.grade] &&
        last.id === saved.ids[saved.index - 1] &&
        Number.isFinite(last.updated) && (previous || last.previous === null)) {
      result.session.lastAnswer = { id: last.id, grade: last.grade, previous, updated: last.updated,
        previousWeak: ['bad', 'hard'].includes(last.previousWeak) ? last.previousWeak : null };
      if (Object.prototype.hasOwnProperty.call(last, 'previousTicket')) {
        result.session.lastAnswer.previousTicket = normalizedTicket(last.previousTicket);
      }
    }
  }
  return result;
}

let state = { records: {}, notes: {}, limit: 20, reviewLimit: 40, groupSize: 10,
  plan: Object.assign({}, newPlan), session: null, autoSpeak: true, reviewQueue: {}, arrowDrillHistory: {}, arrowExamHistory: {},
  arrowExamHistoryRegions: normalizeArrowExamHistoryRegions(), arrowExamRegionStats: {}, arrowExamLog: null };
let noteTimer = null;
try {
  const stored = (native && native.loadProgress()) || localStorage.getItem(storageKey);
  if (stored) state = normalizeState(JSON.parse(stored));
} catch (error) {
  message('无法读取本地进度，可在设置中导入备份。');
}

function save() {
  if (noteTimer !== null) { clearTimeout(noteTimer); noteTimer = null; }
  try {
    const json = JSON.stringify(state);
    if (native) {
      if (!native.saveProgress(json)) throw new Error('Unable to save progress');
    } else {
      localStorage.setItem(storageKey, json);
    }
    message('');
  } catch (error) {
    message('进度未能保存，请在设置中导出备份。');
    return;
  }
  syncStudyWidget();
}

function dateKey(now = new Date()) {
  const two = number => ('0' + number).slice(-2);
  return now.getFullYear() + '-' + two(now.getMonth() + 1) + '-' + two(now.getDate());
}

function scopeWords(scope) {
  return words.filter(word => (scope.book === 'all' || word.book === scope.book) &&
    (!scope.chapter || word.chapter === scope.chapter) &&
    (scope.tier === 'all' || word.core === (scope.tier === 'core')));
}

function bookName(book) {
  return book === 'all' ? '全部词书' : books[book][0];
}

function dueWords(pool) {
  const now = Date.now();
  return pool.filter(word => state.records[word.id] && state.records[word.id].due <= now)
    .sort((a, b) => state.records[a.id].due - state.records[b.id].due);
}

function mixedReviews(due) {
  const weak = [];
  const familiar = [];
  due.forEach(word => {
    const record = state.records[word.id];
    (record.last === 'good' && !Object.keys(errorModes(record)).length ? familiar : weak).push(word);
  });
  const mixed = [];
  // Interleave two weaker cards with each familiar card, keeping due order within each group.
  while (weak.length && familiar.length) {
    mixed.push(weak.shift(), familiar.shift());
    if (weak.length) mixed.push(weak.shift());
  }
  return mixed.concat(weak, familiar);
}

function reviewedOn(record, today) {
  return record.first !== today && record.updated > 0 && dateKey(new Date(record.updated)) === today;
}

function dailyWork() {
  const today = dateKey();
  const records = words.map(word => state.records[word.id]).filter(Boolean);
  const learned = records.filter(record => record.first === today).length;
  const reviewed = records.filter(record => reviewedOn(record, today)).length;
  const scope = scopeWords(state.plan);
  const due = mixedReviews(dueWords(scope)).filter(word => !state.reviewQueue[reviewKey(word.id, 'en')]);
  const fresh = scope.filter(word => !state.records[word.id]);
  const pending = due.filter(word => !reviewedOn(state.records[word.id], today) && state.records[word.id].first !== today);
  return { learned, reviewed, due, fresh, dailyNew: fresh.slice(0, Math.max(0, state.limit - learned)),
    dailyReview: pending.slice(0, Math.max(0, state.reviewLimit - reviewed)) };
}

function reviewTasks() {
  const today = dateKey();
  const now = Date.now();
  const sameDay = [];
  const later = [];
  Object.keys(state.reviewQueue).forEach(key => {
    const ticket = state.reviewQueue[key];
    const split = key.indexOf(':');
    const word = wordById.get(key.slice(split + 1));
    if (!word) return;
    const task = { word, mode: key.slice(0, split), due: ticket.due };
    if (ticket.day === today && !ticket.repeated) sameDay.push(task);
    else if (ticket.day < today && ticket.due <= now) later.push(task);
  });
  later.sort((a, b) => a.due - b.due);
  return { sameDay, later };
}

function nextReviewGroup(dueOnly = false) {
  const tasks = reviewTasks();
  // Mix available directions over successive groups while keeping each set of prompts consistent.
  const pool = !dueOnly && tasks.sameDay.length ? shuffled(tasks.sameDay) : tasks.later;
  if (!pool.length) return null;
  const mode = pool[0].mode;
  return { pool: pool.filter(task => task.mode === mode).slice(0, state.groupSize).map(task => task.word),
    kind: 'scheduled', mode };
}

function trackReview(id, mode, rating, previous) {
  const key = reviewKey(id, mode);
  const ticket = freshTicket();
  if (previous && previous.day === ticket.day) {
    state.reviewQueue[key] = Object.assign({}, previous, { repeated: true });
  } else if (rating !== 'good') {
    state.reviewQueue[key] = ticket;
  } else {
    delete state.reviewQueue[key];
  }
}

function pickGroup(fresh, review, preferenceNew, preferenceReview) {
  const amount = Math.min(state.groupSize, fresh.length + review.length);
  if (!amount) return [];
  const newShare = preferenceNew + preferenceReview ? preferenceNew / (preferenceNew + preferenceReview) : .5;
  const target = Math.round(amount * newShare);
  const minimum = Math.max(0, amount - review.length);
  const maximum = Math.min(amount, fresh.length);
  const pickedNew = Math.min(maximum, Math.max(minimum, target));
  return review.slice(0, amount - pickedNew).concat(fresh.slice(0, pickedNew));
}

function nextDailyGroup(work) {
  if (work.dailyNew.length) return { pool: work.dailyNew.slice(0, state.groupSize), kind: 'daily' };
  return nextReviewGroup() || (work.dailyReview.length ? { pool: work.dailyReview.slice(0, state.groupSize), kind: 'due' } : null);
}

function syncStudyWidget() {
  if (!native || typeof native.updateStudyWidget !== 'function') return;
  const day = dateKey();
  const work = dailyWork();
  const tasks = reviewTasks();
  const hasWork = work.dailyNew.length || work.dailyReview.length || tasks.sameDay.length || tasks.later.length ||
    (state.session && state.session.flow);
  const studied = work.learned + work.reviewed > 0 || Object.values(state.records).some(record => reviewedOn(record, day) || record.first === day);
  const status = hasWork ? (studied ? 'active' : 'pending') : (studied ? 'done' : 'empty');
  try {
    native.updateStudyWidget(day, status, work.learned, work.reviewed);
  } catch (error) {
    console.warn('Unable to update the study widget', error);
  }
}

function nextStudyGroup(work, dueOnly = false) {
  if (dueOnly) return nextReviewGroup(true) || (work.due.length ? { pool: work.due.slice(0, state.groupSize), kind: 'due' } : null);
  const planned = nextDailyGroup(work);
  if (planned) return planned;
  const extra = pickGroup(state.limit ? work.fresh : [], state.reviewLimit ? work.due : [], state.limit, state.reviewLimit);
  return extra.length ? { pool: extra, kind: 'extra' } : null;
}

function recordGrade(word, grade, kind) {
  const now = new Date();
  const today = dateKey(now);
  const prior = state.records[word.id] || { first: today, level: 0, lapses: 0 };
  const errors = Object.assign({}, errorModes(prior));
  const recovery = Object.assign({}, prior.recovery);
  if (grade === 'bad') errors[kind] = true;
  if (errors[kind]) {
    const entry = recovery[kind] || { after: prior.updated ? dateKey(new Date(prior.updated)) : prior.first, passes: 0 };
    if (grade !== 'good') {
      recovery[kind] = { after: today, passes: 0 };
    } else if (today > entry.after) {
      if (entry.passes === 1) {
        delete errors[kind];
        delete recovery[kind];
      } else {
        recovery[kind] = { after: today, passes: 1 };
      }
    } else {
      recovery[kind] = entry;
    }
  }

  const nextReview = days => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).getTime();
  let level = prior.level;
  let due = prior.due;
  if (grade !== 'good') {
    level = grade === 'bad' ? 0 : Math.max(0, level - 1);
    due = nextReview(1);
  } else if (Object.keys(errors).length) {
    level = 1;
    due = nextReview(1);
  } else if (!level || (due <= now.getTime() && (!prior.updated || dateKey(new Date(prior.updated)) !== today))) {
    level = Math.min(reviewDays.length - 1, level + 1);
    due = nextReview(reviewDays[level]);
  }
  const record = { first: prior.first, last: grade, level, due, updated: now.getTime(),
    lapses: prior.lapses + (grade === 'bad' ? 1 : 0), errors };
  if (Object.keys(recovery).length) record.recovery = recovery;
  state.records[word.id] = record;
}

function shuffled(items) {
  const result = items.slice();
  for (let index = result.length - 1; index > 0; index--) {
    const selected = Math.floor(Math.random() * (index + 1));
    [result[index], result[selected]] = [result[selected], result[index]];
  }
  return result;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function stopSpeech() {
  if (native && typeof native.stopSpeaking === 'function') native.stopSpeaking();
  if (!native && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}

function speak(text, automatic) {
  if (native) {
    if (automatic && typeof native.speakAutomatically === 'function') native.speakAutomatically(text);
    else native.speak(text);
    return;
  }
  if (!('speechSynthesis' in window)) {
    if (!automatic) alert('当前浏览器不支持语音');
    return;
  }
  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = 'en-US';
  speech.rate = .85;
  stopSpeech();
  window.speechSynthesis.speak(speech);
}

let current = 'today';
let library = Object.assign({}, state.plan);
let visibleWords = 48;
let round = null;
let phase = 'prompt';
let grade = null;
let feedback = '';
let answerReviewBefore = null;
let results = null;
let answerSpelling = null;
const scrollableRoutes = new Set(['today', 'practice', 'specimens', 'arrow-topic', 'arrow-words', 'arrow-exam-results', 'arrow-drill-history', 'arrow-exam-records']);
const routeScroll = new Map();
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

function go(page, replace) {
  if (location.hash === '#' + page) { renderRoute(); return; }
  if (replace) {
    history.replaceState(null, '', '#' + page);
    renderRoute();
  } else {
    location.hash = page;
  }
}

function renderRoute() {
  const requested = location.hash.slice(1);
  if (scrollableRoutes.has(current) && !$('screen-' + current).hidden) {
    routeScroll.set(current, window.pageYOffset);
  }
  if (['study', 'specimen', 'arrow-study'].includes(current) && requested !== current) stopSpeech();
  if (noteTimer !== null) save();
  current = screens.includes(requested) ? requested : 'today';
  if (current === 'answer-spell' && (!answerSpelling || !round || phase !== 'answer' ||
      answerSpelling.round !== round || answerSpelling.word.id !== round.ids[round.index])) {
    go('study', true);
    return;
  }
  const restoredRound = current === 'study' && !round && state.session;
  if (restoredRound) round = state.session;
  if ((current === 'study' && !round) || (current === 'results' && !results)) {
    go('today', true);
    return;
  }
  if (current === 'specimen' && !specimenCard()) {
    go('specimens', true);
    return;
  }
  if (current === 'arrow-study' && !arrowTopic.figure) {
    go('arrow-topic', true);
    return;
  }
  if (current === 'arrow-exam' && (!arrowExam.session || arrowExam.session.done)) {
    go('arrow-exam-setup', true);
    return;
  }
  if (current === 'arrow-exam-results' && !arrowExam.result) {
    go('arrow-exam-setup', true);
    return;
  }
  if ((current === 'arrow-drill' && !arrowDrillQuestion()) ||
      (current === 'arrow-drill-results' && !arrowDrill.result)) {
    go('arrow-drill-setup', true);
    return;
  }
  if (current !== 'arrow-exam') stopArrowExamTimer();
  screens.forEach(page => { $('screen-' + page).hidden = page !== current; });
  const focus = ['study', 'answer-spell', 'results', 'specimen', 'arrow-study', 'arrow-exam', 'arrow-drill'].includes(current);
  $('app-header').hidden = focus;
  $('nav').hidden = focus;
  const practiceRoutes = ['specimens', 'arrow-topic', 'arrow-words', 'arrow-exam-setup', 'arrow-exam-results', 'arrow-drill-setup'];
  const historyRoute = current === 'arrow-drill-history' || current === 'arrow-exam-history' || current === 'arrow-exam-records' ||
    (current === 'arrow-drill-results' && arrowDrill.result.historyIds) ||
    (current === 'arrow-exam-results' && arrowExam.result.history);
  const tab = historyRoute ? 'mistakes' : practiceRoutes.includes(current) || current === 'arrow-drill-results' ? 'practice' : current;
  $('nav').querySelectorAll('a').forEach(link => {
    if (link.hash === '#' + tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (current === 'today') renderToday();
  if (current === 'books') renderLibrary();
  if (current === 'practice') $('practice-scope').textContent = '当前范围 · ' + bookName(state.plan.book) + ' · ' + (state.plan.chapter || '全部章节') + ' · ' + tiers[state.plan.tier];
  if (current === 'mistakes') renderMistakes();
  if (current === 'settings') {
    renderSettings();
  }
  if (current === 'study') {
    renderStudy();
    if (restoredRound && native) pronounceCard();
  }
  if (current === 'results') renderResults();
  if (current === 'specimens') renderSpecimenLibrary();
  if (current === 'specimen') renderSpecimenCard();
  if (current === 'arrow-topic') renderArrowLibrary();
  if (current === 'arrow-words') renderArrowWords();
  if (current === 'arrow-study') renderArrowFigure();
  if (current === 'arrow-exam-setup') renderArrowExamSetup();
  if (current === 'arrow-exam') renderArrowExam();
  if (current === 'arrow-exam-results') renderArrowExamResults();
  if (current === 'arrow-exam-history') renderArrowExamHistory();
  if (current === 'arrow-exam-records') renderArrowExamRecords();
  if (current === 'arrow-drill-setup') renderArrowDrillSetup();
  if (current === 'arrow-drill') renderArrowDrill();
  if (current === 'arrow-drill-results') renderArrowDrillResults();
  if (current === 'arrow-drill-history') renderArrowDrillHistory();
  if (current === 'answer-spell' && !$('answer-spell-input').readOnly) {
    window.scrollTo(0, 0);
    $('answer-spell-input').focus();
  } else {
    $(pageHeadings[current]).focus({ preventScroll: true });
    window.scrollTo(0, routeScroll.get(current) || 0);
  }
}

function renderToday() {
  const pool = scopeWords(state.plan);
  const work = dailyWork();
  const studied = pool.filter(word => state.records[word.id]).length;
  $('today-date').textContent = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
  $('learned-total').textContent = words.filter(word => state.records[word.id]).length;
  $('plan-book').textContent = bookName(state.plan.book);
  $('plan-scope').textContent = (state.plan.chapter || '全部章节') + ' · ' + tiers[state.plan.tier];
  $('book-progress').max = Math.max(1, pool.length);
  $('book-progress').value = studied;
  const completion = pool.length ? Math.round(studied * 100 / pool.length) : 0;
  $('book-ring').style.setProperty('--completion', completion + '%');
  $('book-percent').textContent = completion + '%';
  $('book-progress-text').textContent = '已学 ' + studied + ' / ' + pool.length + ' 词';
  $('daily-new').textContent = work.learned + ' / ' + state.limit;
  $('daily-due').textContent = work.reviewed + ' / ' + state.reviewLimit;
  const tasks = reviewTasks();
  const dueCount = work.due.length + tasks.later.length;
  $('due-available').textContent = ' · ' + dueCount + ' 词';
  const next = nextStudyGroup(work);
  $('start-label').textContent = state.session ? '继续学习' : next && next.kind === 'extra' ? '加练一组' : '开始学习';
  $('start-due').disabled = Boolean(state.session) || !dueCount;
  const focus = $('focus-review-count');
  focus.hidden = !tasks.sameDay.length && !tasks.later.length;
  focus.textContent = '待回练 ' + tasks.sameDay.length + ' · 重点到期 ' + tasks.later.length;
}

function scopeLabel(word) {
  if (word.figure) return '解剖标本 · ' + word.chapter + ' · 图 ' + word.figure.id;
  return bookName(word.book) + ' · ' + word.chapter;
}

function wordRow(word, detail) {
  return '<article class="word-row"><strong lang="en">' + escapeHtml(word.en) + '</strong><span>' + escapeHtml(word.cn) +
    '</span><small>' + escapeHtml(detail) + '</small><button type="button" class="quiet" data-word-spell="' +
    escapeHtml(word.id) + '">练习拼写</button></article>';
}

function setLibrary(scope) {
  library = Object.assign({}, scope);
  visibleWords = 48;
  $('search').value = '';
  $('definitions-only').checked = false;
  go('books');
}

function renderLibrary() {
  $('book-picks').innerHTML = Object.keys(books).map(key => {
    const count = words.filter(word => word.book === key).length;
    return '<button type="button" data-book="' + key + '" aria-pressed="' + (key === library.book) + '"><strong>' +
      books[key][0] + '</strong><small>' + count + ' 词</small></button>';
  }).join('');
  $('book-chapter').innerHTML = '<option value="">全部章节</option>';
  if (library.book !== 'all') books[library.book][1].forEach(chapter => $('book-chapter').add(new Option(chapter, chapter)));
  $('book-chapter').value = library.chapter;
  $('book-tier').value = library.tier;
  $('library-title').textContent = bookName(library.book);
  renderWordList();
}

function libraryMatches() {
  const query = $('search').value.trim().toLowerCase();
  const definitionsOnly = $('definitions-only').checked;
  return scopeWords(library).filter(word => (!definitionsOnly || hasExamDefinition(word)) &&
    [word.en, word.cn, word.note].concat(aliasesFor(word))
    .some(value => value.toLowerCase().includes(query)));
}

function renderWordList() {
  const matched = libraryMatches();
  $('library-count').textContent = matched.length + ' 词';
  $('word-list').innerHTML = matched.slice(0, visibleWords).map(word => wordRow(word,
    word.chapter + ' · ' + (word.core ? '必背' : '拓展') + (state.records[word.id] ? ' · 已学' : '') +
    (hasExamDefinition(word) ? ' · 名词解释' : '') + ' · ' + word.note)).join('') ||
    '<p class="empty">没有找到匹配的词条。</p>';
  $('more-words').hidden = visibleWords >= matched.length;
  $('start-chapter').disabled = !matched.length;
}

function missedWords() {
  const kind = $('mistake-kind').value;
  return words.filter(word => {
    const errors = errorModes(state.records[word.id]);
    return kind === 'all' ? Object.keys(errors).length : errors[kind];
  });
}

function renderMistakes() {
  renderArrowDrillHistoryCount('arrow-drill-mistakes-count');
  renderArrowExamHistoryCount('arrow-exam-mistakes-count');
  const pool = missedWords();
  $('start-mistakes').disabled = !pool.length;
  $('mistake-list').innerHTML = pool.map(word => wordRow(word, scopeLabel(word) + ' · ' +
    Object.keys(errorModes(state.records[word.id])).map(key => errorLabels[key]).join('、'))).join('') ||
    '<p class="empty">这一类还没有错词。</p>';
}

function resetCard() {
  phase = 'prompt';
  grade = null;
  feedback = '';
  answerReviewBefore = null;
}

function begin(pool, kind, mode, title, source, flow = false) {
  round = { kind, mode, title, source, flow, ids: pool.map(word => word.id), index: 0,
    firstPass: pool.length, summary: { good: 0, hard: 0, bad: 0 }, badIds: [], hardIds: [], lastAnswer: null };
  resetCard();
  if (!round.ids.length) { finish(); return; }
  if (resumableRound(round)) {
    state.session = round;
    save();
  }
  go('study', current === 'results');
  pronounceCard();
}

function startToday() {
  if (state.session) {
    round = state.session;
    resetCard();
    go('study');
    pronounceCard();
    return;
  }
  const next = nextStudyGroup(dailyWork());
  if (next) begin(next.pool, next.kind, next.mode || 'en', groupTitles[next.kind], 'today', next.kind !== 'extra');
  else begin([], 'daily', 'en', groupTitles.daily, 'today');
}

function setContent(html, actions) {
  $('screen-study').dataset.phase = phase;
  $('screen-study').dataset.mode = round.mode;
  $('study-body').dataset.phase = phase;
  $('study-body').dataset.mode = round.mode;
  $('study-body').innerHTML = html;
  $('study-actions').classList.toggle('split-answer', phase === 'answer' && (round.mode === 'en' || round.mode === 'cn') && grade !== 'bad');
  $('study-actions').innerHTML = actions;
  fitSpellingViewport();
}

function fitSpellingViewport() {
  const screen = $('screen-study');
  const viewport = window.visualViewport;
  const resized = viewport && screen.dataset.mode === 'spell' && screen.dataset.phase !== 'answer' &&
    viewport.scale === 1 && innerHeight - viewport.height > 80;
  screen.style.minHeight = resized ? Math.floor(viewport.height) + 'px' : '';
  screen.classList.toggle('keyboard-visible', Boolean(resized));
}

function pronounceCard() {
  if (!state.autoSpeak || !round || ((round.mode === 'cn' || round.mode === 'spell') && phase !== 'answer')) return;
  speak(wordById.get(round.ids[round.index]).en, true);
}

function showAnswer(rating, caption) {
  const firstReveal = phase !== 'answer';
  const key = reviewKey(round.ids[round.index], round.mode);
  if (firstReveal) answerReviewBefore = state.reviewQueue[key] || null;
  if (rating !== 'good' && (!answerReviewBefore || answerReviewBefore.day !== dateKey())) {
    state.reviewQueue[key] = freshTicket();
    save();
  }
  grade = rating;
  feedback = caption || grades[rating];
  phase = 'answer';
  renderStudy();
  if (firstReveal) pronounceCard();
  window.scrollTo(0, 0);
}

function spellingKey(value) {
  return value.toLowerCase().trim().replace(/[’']/g, '').replace(/[-–…]/g, ' ').replace(/\s+/g, ' ');
}

function spellingResult(word, value, assisted) {
  const match = [word.en].concat(aliasesFor(word)).some(term => spellingKey(value) === spellingKey(term));
  return match ? (assisted ? 'hard' : 'good') : 'bad';
}

const spellingInputAttrs = ' type="text" lang="en" inputmode="text" placeholder="写出对应英文" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="done"';

function openAnswerSpelling() {
  if (current !== 'study' || !round || phase !== 'answer' || round.mode === 'spell') return;
  const word = wordById.get(round.ids[round.index]);
  answerSpelling = { word, round, assisted: false };
  $('answer-spell-prompt').textContent = word.cn;
  $('answer-spell-input').value = '';
  $('answer-spell-input').readOnly = false;
  $('answer-spell-hint').disabled = false;
  $('answer-spell-check').hidden = false;
  $('answer-spell-done').hidden = true;
  $('answer-spell-status').textContent = '';
  $('answer-spell-solution').textContent = '';
  $('answer-spell-solution').hidden = true;
  go('answer-spell');
}

function bindSpellingSwipe() {
  const body = $('study-body');
  let start = null;
  body.addEventListener('touchstart', event => {
    start = null;
    const entry = $('open-answer-spell');
    if (event.touches.length !== 1 || !entry ||
        event.target.closest('button, a, input, textarea, select, summary, [contenteditable]')) return;
    const touch = event.touches[0];
    if (touch.clientX < 24 || touch.clientX > window.innerWidth - 24) return;
    start = { entry, finger: touch.identifier, x: touch.clientX, y: touch.clientY };
  }, { passive: true });

  body.addEventListener('touchcancel', () => { start = null; }, { passive: true });

  body.addEventListener('touchend', event => {
    const gesture = start;
    start = null;
    if (!gesture || event.touches.length || !body.contains(gesture.entry) ||
        (window.getSelection() && !window.getSelection().isCollapsed)) return;
    const touch = event.changedTouches[0];
    if (!touch || touch.identifier !== gesture.finger) return;
    const left = gesture.x - touch.clientX;
    const vertical = Math.abs(gesture.y - touch.clientY);
    if (left < 64 || left < vertical * 1.7) return;
    openAnswerSpelling();
  }, { passive: true });
}

function bindAnswerSpelling() {
  const form = $('answer-spell-form');
  const input = $('answer-spell-input');
  const hint = $('answer-spell-hint');
  const status = $('answer-spell-status');
  const solution = $('answer-spell-solution');
  $('exit-answer-spell').onclick = $('answer-spell-done').onclick = () => history.back();
  hint.onclick = () => {
    if (!answerSpelling || input.readOnly) return;
    answerSpelling.assisted = true;
    status.textContent = '首字母 ' + answerSpelling.word.en.charAt(0);
    input.focus();
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (!answerSpelling || input.readOnly || !input.value.trim()) return;
    const { word, assisted } = answerSpelling;
    const rating = spellingResult(word, input.value, assisted);
    recordGrade(word, rating, 'spelling');
    const key = reviewKey(word.id, 'spell');
    trackReview(word.id, 'spell', rating, state.reviewQueue[key]);
    status.textContent = rating === 'good' ? '拼写正确' : rating === 'hard' ? '拼写正确（使用提示），已安排回练' :
      '拼写有误，已安排回练。';
    solution.textContent = word.en;
    solution.hidden = false;
    input.readOnly = true;
    hint.disabled = true;
    $('answer-spell-check').hidden = true;
    $('answer-spell-done').hidden = false;
    save();
    $('answer-spell-done').focus();
  };
}

function specimenStudyImage(word, revealed) {
  if (!word.figure || (!revealed && word.figure.labelledOnly)) return '';
  const file = specimenAssetPath + encodeURIComponent(word.figure.id) + (revealed ? '' : '-quiz') + '.jpg';
  return '<figure class="study-specimen"><img src="' + escapeHtml(file) + '" alt="' +
    (revealed ? '标本图及原图标注' : '标本图，已遮住名称') + '"></figure>';
}

function choiceItems(word) {
  const byChapter = shuffled(words.filter(item => item.chapter === word.chapter && item.book === word.book));
  const seen = new Set([word.cn]);
  const others = byChapter.filter(item => {
    if (seen.has(item.cn)) return false;
    seen.add(item.cn);
    return true;
  }).slice(0, 3);
  return shuffled([word].concat(others));
}

function bilingualDefinition(word) {
  const curated = wordDetails[word.id];
  return examDefinitions[word.id] || (curated && curated[3] ? [curated[0], curated[3]] : null);
}

function hasExamDefinition(word) {
  return word.book !== 'exam' && Boolean(bilingualDefinition(word));
}

function explainWord(word) {
  const curated = wordDetails[word.id];
  const bilingual = bilingualDefinition(word);
  const parts = wordParts[word.id] || roots.filter(root => root[2].split(',').some(example =>
    word.en.toLowerCase().split(' ').includes(example.trim().toLowerCase()))).map(root => root.slice(0, 2));
  const literal = word.book === 'exam' && word.note.match(/(?:^|；)\s*([A-Z][A-Za-z0-9 ,’'()\-]+\.)/);
  return { definition: bilingual ? bilingual[0] : curated ? curated[0] : word.note,
    englishDefinition: bilingual ? bilingual[1] : '',
    heading: word.book === 'exam' ? '用法说明' : bilingual ? '名词解释' : '释义要点', parts,
    example: curated ? curated[1] : word.example || (literal ? literal[1] : ''),
    translation: curated ? curated[2] : '' };
}

function aliasesFor(word) {
  return Array.from(new Set((word.aliases || []).concat(courseAliases[word.id] || [])));
}

function courseReview(word) {
  const groups = groupsByWord.get(word.id) || [];
  return groups.map(group => '<details class="answer-module course-module" open><summary>' + escapeHtml(group.title) +
    '</summary><p>' + escapeHtml(group.cue) + '</p><dl>' + group.rows.map(([id, clue]) => {
      const item = wordById.get(id);
      return '<div' + (id === word.id ? ' class="current-term"' : '') + '><dt><span lang="en">' +
        escapeHtml(item.en) + '</span> <span>' + escapeHtml(item.cn) + '</span></dt><dd>' + escapeHtml(clue) + '</dd></div>';
    }).join('') + '</dl></details>').join('');
}

function personalNoteMarkup(word) {
  return '<details class="answer-module personal-note"><summary>个人课程笔记</summary>' +
    '<label for="personal-note">可摘录讲义或记录自己的记忆提示</label><textarea id="personal-note" rows="4" maxlength="4000">' +
    escapeHtml(state.notes[word.id] || '') + '</textarea><button id="save-note" type="button" class="secondary">保存笔记</button> ' +
    '<small id="note-status" class="muted" role="status"></small></details>';
}

function bindPersonalNote(word) {
  const input = $('personal-note');
  const status = $('note-status');
  function saveNote() {
    save();
    status.textContent = $('warning').hidden ? '已保存到本机' : '保存失败';
  }
  input.oninput = () => {
    if (input.value.trim()) state.notes[word.id] = input.value;
    else delete state.notes[word.id];
    status.textContent = '正在保存…';
    clearTimeout(noteTimer);
    noteTimer = setTimeout(saveNote, 350);
  };
  $('save-note').onclick = saveNote;
}

function highlightTerm(sentence, term) {
  const pattern = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return sentence.split(new RegExp('(' + pattern + ')', 'ig')).map((piece, index) =>
    index % 2 ? '<mark>' + escapeHtml(piece) + '</mark>' : escapeHtml(piece)).join('');
}

function renderStudy() {
  const word = wordById.get(round.ids[round.index]);
  const work = dailyWork();
  const isRepeat = round.index >= round.firstPass;
  const stageIndex = isRepeat ? round.index - round.firstPass : round.index;
  const stageLength = isRepeat ? round.ids.length - round.firstPass : round.firstPass;
  const ticket = state.reviewQueue[reviewKey(word.id, round.mode)];
  const kind = round.kind === 'scheduled' ? (ticket && ticket.day === dateKey() ? '今日回练' : '跨日复习') :
    (round.kind === 'relearn' || isRepeat ? '本组回练' : !state.records[word.id] ? '新词' :
      (round.kind === 'daily' || round.kind === 'due') ? '到期复习' : '已学词');
  const context = '<p class="study-context">' + escapeHtml(scopeLabel(word)) +
    (word.figure ? '' : ' · ' + (word.core ? '必背' : '拓展')) + '</p>';
  const term = '<h2 class="study-term" lang="en">' + escapeHtml(word.en) + '</h2>';
  const audio = '<button type="button" id="play-word" class="voice-button" aria-label="播放发音"><span class="voice-icon" aria-hidden="true"></span></button>';
  const row = (left, right) => '<div class="action-row">' + left + right + '</div>';
  const action = (id, label, style) => '<button type="button" id="' + id + '" class="' + style + '">' + label + '</button>';
  const forward = round.mode === 'en' || round.mode === 'choice';
  $('round-title').textContent = round.title;
  $('study-progress-label').textContent = isRepeat || round.kind === 'relearn' ? '回练进度' : '本组进度';
  $('round-progress').max = stageLength;
  $('round-progress').value = stageIndex;
  $('round-progress-text').textContent = (stageIndex + 1) + ' / ' + stageLength;
  $('study-new').textContent = work.learned + ' / ' + state.limit;
  $('study-review').textContent = work.reviewed + ' / ' + state.reviewLimit;
  $('study-undo').hidden = !canUndo(round);

  if (phase === 'answer') {
    const reference = explainWord(word);
    const definition = reference.englishDefinition ?
      '<div class="definition-body"><div><h4>中文作答</h4><p lang="zh-CN">' + escapeHtml(reference.definition) +
      '</p></div><div lang="en"><h4>English answer</h4><p lang="en">' + escapeHtml(reference.englishDefinition) + '</p></div></div>' :
      '<p>' + escapeHtml(reference.definition) + '</p>';
    const example = reference.example ? '<section class="answer-module example"><div class="module-heading">' +
      '<h3>例句</h3><button type="button" class="quiet" id="play-example">朗读例句</button></div><p lang="en">' +
      highlightTerm(reference.example, word.en) + '</p>' + (reference.translation ? '<p class="translation">' +
      escapeHtml(reference.translation) + '</p>' : '') + '</section>' : '';
    const parts = reference.parts.length ? '<section class="answer-module"><h3>词根拆解</h3><dl class="word-parts">' +
      reference.parts.map(part => '<div><dt lang="en">' + escapeHtml(part[0]) + '</dt><dd>' +
        escapeHtml(part[1]) + '</dd></div>').join('') + '</dl></section>' : '';
    const synonyms = aliasesFor(word);
    const aliases = synonyms.length ? '<p class="muted">同义词 <span lang="en">' + escapeHtml(synonyms.join(' / ')) + '</span></p>' : '';
    const correction = (round.mode === 'en' || round.mode === 'cn') && grade !== 'bad' ?
      action('mark-missed', '改为没记住', 'quiet correction') : '';
    const more = round.flow || round.index + 1 < round.ids.length ||
      (round.kind !== 'relearn' && round.index < round.firstPass && (grade !== 'good' || pendingRepeats(round).length));
    setContent('<div class="answer-head">' + context + '<div class="term-and-audio">' + term + audio + '</div><div class="answer-summary">' +
      '<p class="answer-meaning">' + escapeHtml(word.cn) + '</p><p class="answer-label" data-grade="' + grade + '">' +
      escapeHtml(feedback) + '</p></div></div><section class="answer-module definition-module"><h3>' +
      reference.heading + '</h3>' + definition + aliases + '</section>' + specimenStudyImage(word, true) +
      (round.mode !== 'spell' ? action('open-answer-spell', '练习拼写 <small>也可左滑</small>', 'secondary answer-spell-entry') : '') +
      parts + example + courseReview(word) + personalNoteMarkup(word),
      correction + action('next-word', more ? '下一词' : '结束本轮', 'primary wide'));
    $('next-word').onclick = advance;
    if ($('mark-missed')) $('mark-missed').onclick = () => showAnswer('bad');
    if ($('play-example')) $('play-example').onclick = () => speak(reference.example);
    if ($('open-answer-spell')) $('open-answer-spell').onclick = openAnswerSpelling;
    bindPersonalNote(word);
  } else if (round.mode === 'spell') {
    setContent('<div class="spell-stage">' + context + '<h2 class="study-term">' + escapeHtml(word.cn) + '</h2>' +
      '<form id="spell-form"><label for="typed" class="sr-only">写出对应英文</label>' +
      '<input id="typed"' + spellingInputAttrs + '>' +
      '<p id="spell-clue" role="status" hidden></p></form></div>',
      '<div class="spell-controls">' + action('spell-hint', '提示', 'secondary') + audio +
      action('spell-check', '核对拼写', 'primary') + '</div>' +
      action('spell-skip', '想不起来', 'quiet spell-skip'));
    $('spell-hint').onclick = () => {
      const clue = $('spell-clue');
      clue.textContent = '首字母 ' + word.en.charAt(0);
      clue.hidden = false;
    };
    [$('spell-hint'), $('play-word')].forEach(button => {
      button.onmousedown = event => { if (document.activeElement === $('typed')) event.preventDefault(); };
    });
    function checkSpelling() {
      const value = $('typed').value.trim();
      if (!value) { $('typed').focus(); return; }
      const assisted = !$('spell-clue').hidden || $('spell-clue').dataset.assisted === 'true';
      const rating = spellingResult(word, value, assisted);
      showAnswer(rating, rating === 'good' ? '拼写正确' : rating === 'hard' ? '拼写正确（使用提示）' : '你的答案：' + value);
    }
    $('spell-form').onsubmit = event => { event.preventDefault(); checkSpelling(); };
    $('spell-check').onclick = checkSpelling;
    $('spell-skip').onclick = () => showAnswer('bad', '本词加入拼写错词');
  } else if (round.mode === 'choice') {
    const options = choiceItems(word);
    setContent('<div class="exercise-card">' + context + '<div class="term-and-audio">' + term + audio + '</div></div>' + options.map((item, index) =>
      action('choice-' + index, escapeHtml(item.cn), 'secondary choice')).join(''),
      action('choice-skip', '想不起来', 'secondary wide wrong'));
    options.forEach((item, index) => { $('choice-' + index).onclick = () =>
      showAnswer(item === word ? 'good' : 'bad', item === word ? '选择正确' : '你的选择：' + item.cn); });
    $('choice-skip').onclick = () => showAnswer('bad');
  } else {
    const prompt = '<div class="recall-focus"><p class="study-kind">' + kind + '</p>' +
      (forward ? term : '<h2 class="study-term">' + escapeHtml(word.cn) + '</h2>') +
      '<div class="recall-details">' + context + (forward ? audio : '') + '</div>' +
      specimenStudyImage(word, false) + '</div>';
    if (phase === 'hint') {
      const example = forward && explainWord(word).example;
      const cue = forward ? (word.figure ? '中文名称以「' + word.cn.charAt(0) + '」开头。' :
        (example || word.note).split(word.cn).join('…')) : '以 ' + word.en.charAt(0) + ' 开头。';
      setContent('<div class="recall-stage">' + prompt + '<div class="note"><div class="module-heading"><strong>' +
        (example ? '例句提示' : '回忆提示') + '</strong>' +
        (example ? action('play-hint', '朗读例句', 'quiet') : '') + '</div><p>' +
        (example ? highlightTerm(cue, word.en) : escapeHtml(cue)) + '</p></div></div>',
        row(action('not-recalled', '还没想起', 'secondary wrong'), action('recalled', '想起来了', 'primary')));
      if (example) $('play-hint').onclick = () => speak(example);
      $('not-recalled').onclick = () => showAnswer('bad');
      $('recalled').onclick = () => showAnswer('hard');
    } else {
      setContent('<div class="recall-stage">' + prompt + '<div class="recall-footer"><p class="instruction">' +
        (forward ? '试着回想中文释义' : '试着回想英文术语') + '</p>' + action('show-hint', '查看提示', 'quiet') + '</div></div>',
        row(action('unknown', '不认识', 'secondary wrong'), action('known', '我认识', 'primary')));
      function hint() { phase = 'hint'; renderStudy(); }
      $('known').onclick = () => showAnswer('good');
      $('unknown').onclick = hint;
      $('show-hint').onclick = hint;
    }
  }
  if ($('play-word')) $('play-word').onclick = () => {
    if (round.mode === 'spell' && $('spell-clue')) $('spell-clue').dataset.assisted = 'true';
    speak(word.en);
  };
}

function advance() {
  stopSpeech();
  const word = wordById.get(round.ids[round.index]);
  const previous = state.records[word.id] || null;
  const errors = errorModes(previous);
  let errorKind = round.mode === 'spell' ? 'spelling' : 'recognition';
  if (['missed', 'relearn', 'scheduled'].includes(round.kind) && round.mode === 'en' && errors.context && !errors.recognition) errorKind = 'context';
  recordGrade(word, grade, errorKind);
  trackReview(word.id, round.mode, grade, answerReviewBefore);
  const previousWeak = round.badIds.includes(word.id) ? 'bad' : round.hardIds.includes(word.id) ? 'hard' : null;
  round.lastAnswer = { id: word.id, grade, previous, previousWeak, previousTicket: answerReviewBefore,
    updated: state.records[word.id].updated };
  round.summary[grade]++;
  round.badIds = round.badIds.filter(id => id !== word.id);
  round.hardIds = round.hardIds.filter(id => id !== word.id);
  if (grade === 'bad') round.badIds.push(word.id);
  if (grade === 'hard') round.hardIds.push(word.id);
  round.index++;
  if (round.index === round.firstPass && !round.flow && round.kind !== 'relearn') {
    const repeats = shuffled(pendingRepeats(round));
    if (repeats.length > 1 && repeats[0] === word.id) repeats.push(repeats.shift());
    round.ids.push(...repeats);
  }
  if (round.index === round.ids.length) { finish(); return; }
  resetCard();
  save();
  renderStudy();
  pronounceCard();
  window.scrollTo(0, 0);
}

function canUndo(study) {
  const last = study && study.lastAnswer;
  const record = last && state.records[last.id];
  return Boolean(record && record.updated === last.updated && record.last === last.grade &&
    study.ids[study.index - 1] === last.id && study.summary[last.grade] > 0);
}

function undoAnswer(study) {
  if (!canUndo(study)) return;
  const last = study.lastAnswer;
  if (last.previous) state.records[last.id] = last.previous;
  else delete state.records[last.id];
  if (Object.prototype.hasOwnProperty.call(last, 'previousTicket')) {
    const key = reviewKey(last.id, study.mode);
    if (last.previousTicket) state.reviewQueue[key] = last.previousTicket;
    else delete state.reviewQueue[key];
  }
  study.index--;
  study.summary[last.grade]--;
  study.badIds = study.badIds.filter(id => id !== last.id);
  study.hardIds = study.hardIds.filter(id => id !== last.id);
  if (last.previousWeak === 'bad') study.badIds.push(last.id);
  if (last.previousWeak === 'hard') study.hardIds.push(last.id);
  if (study.index < study.firstPass) study.ids = study.ids.slice(0, study.firstPass);
  study.lastAnswer = null;
  if (resumableRound(study)) state.session = study;
  round = study;
  results = null;
  resetCard();
  save();
  stopSpeech();
  go('study', current === 'results');
  pronounceCard();
}

function finish() {
  if (round.flow && round.ids.length) {
    const next = nextDailyGroup(dailyWork());
    if (next) {
      begin(next.pool, next.kind, next.mode || 'en', groupTitles[next.kind], 'today', true);
      return;
    }
  }
  results = round;
  if (state.session === round) state.session = null;
  round = null;
  save();
  go('results', current === 'study');
}

function relearnIds(study) {
  return study.badIds.concat(study.hardIds);
}

function pendingRepeats(study) {
  return relearnIds(study).filter(id => {
    const ticket = state.reviewQueue[reviewKey(id, study.mode)];
    return ticket && ticket.day === dateKey() && !ticket.repeated;
  });
}

function renderResults() {
  $('results-heading').textContent = results.ids.length ? '本轮完成' : '暂时没有待学词';
  $('result-note').textContent = results.ids.length ? '已完成 ' + results.firstPass + ' 个词' +
    (results.ids.length > results.firstPass ? '，另回练 ' + (results.ids.length - results.firstPass) + ' 次。' : '。') :
    '可以稍后复习，或在词书里选择其他章节。';
  $('result-counts').innerHTML = results.ids.length ? Object.keys(grades).map(key => '<div><strong>' + results.summary[key] +
    '</strong><span>' + grades[key] + '</span></div>').join('') : '';
  $('result-counts').hidden = !results.ids.length;
  const count = relearnIds(results).length;
  const next = results.source === 'today' && nextStudyGroup(dailyWork(), results.kind === 'due');
  const continuing = next && next.kind !== 'extra';
  $('result-continue').hidden = !next;
  $('result-continue').textContent = next ? (continuing ? '继续下一组' : '加练一组') + ' · ' + next.pool.length + ' 词' : '';
  $('result-continue').classList.toggle('primary', Boolean(next) && (continuing || !count));
  $('result-continue').classList.toggle('secondary', Boolean(next) && !continuing && count > 0);
  $('result-retry').hidden = !count;
  $('result-retry').textContent = '立即回练 ' + count + ' 词';
  $('result-retry').classList.toggle('primary', count > 0 && !continuing);
  $('result-retry').classList.toggle('secondary', count > 0 && Boolean(continuing));
  $('result-done').classList.toggle('primary', !count && !next);
  $('result-done').classList.toggle('secondary', Boolean(count || next));
  $('result-undo').hidden = !canUndo(results);
}

let examRound = null;
function renderExam() {
  $('exam-card').hidden = false;
  const question = examRound.items[examRound.index];
  if (!question) {
    $('exam-card').innerHTML = '<h2>训练完成</h2><p>正确 ' + examRound.correct + ' / ' + examRound.items.length + '</p>';
    return;
  }
  const options = shuffled(question.slice(1, 5));
  $('exam-card').innerHTML = '<p class="muted">' + (examRound.index + 1) + ' / ' + examRound.items.length +
    '</p><h2 class="exam-question" lang="en">' + escapeHtml(question[0]) + '</h2>' +
    options.map((option, index) => '<button class="secondary choice" type="button" id="exam-option-' + index + '">' +
      escapeHtml(option) + '</button>').join('') + '<div id="exam-feedback"></div>';
  options.forEach((option, index) => {
    $('exam-option-' + index).onclick = () => {
      const right = option === question[1];
      options.forEach((value, other) => {
        const button = $('exam-option-' + other);
        button.disabled = true;
        if (value === question[1]) button.classList.add('correct');
        else if (other === index) button.classList.add('incorrect');
      });
      if (right) examRound.correct++;
      const word = wordById.get(question[1].toLowerCase());
      if (word && (!right || errorModes(state.records[word.id]).context)) {
        recordGrade(word, right ? 'good' : 'bad', 'context');
        trackReview(word.id, 'en', right ? 'good' : 'bad', state.reviewQueue[reviewKey(word.id, 'en')]);
        save();
      }
      $('exam-feedback').innerHTML = '<p>' + (right ? '正确。' : '回答错误。') + escapeHtml(question[5]) +
        '</p><button type="button" class="primary wide" id="exam-next">下一题</button>';
      $('exam-next').onclick = () => { examRound.index++; renderExam(); $('exam-card').scrollIntoView(); };
    };
  });
}

function exportProgress() {
  const data = JSON.stringify(state, null, 2);
  if (native) { native.exportProgress(data); return; }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'medlex-progress.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ratioLabel() {
  const fresh = Number($('limit').value);
  const reviews = Number($('review-limit').value);
  $('quota-ratio').textContent = '新词 ∶ 复习 = ' + fresh + ' ∶ ' + reviews;
}

function renderSettings() {
  $('limit').value = String(state.limit);
  $('review-limit').value = String(state.reviewLimit);
  $('group-size').value = String(state.groupSize);
  $('auto-speak').checked = state.autoSpeak;
  ratioLabel();
}

function importProgress() {
  const input = $('file');
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onerror = () => alert('无法读取进度文件');
  reader.onloadend = () => { input.value = ''; };
  reader.onload = () => {
    try {
      const restored = normalizeState(JSON.parse(reader.result));
      if (!confirm('用导入文件替换当前学习进度？')) return;
      state = restored;
      library = Object.assign({}, state.plan);
      round = null;
      renderSettings();
      save();
      if ($('warning').hidden) alert('已导入');
    } catch (error) {
      alert('无法读取进度文件');
    }
  };
  reader.readAsText(file);
}

$('open-settings').onclick = () => go('settings');
$('plan-settings').onclick = () => go('settings');
$('start').onclick = startToday;
$('start-due').onclick = () => {
  const next = nextStudyGroup(dailyWork(), true);
  if (!state.session && next) begin(next.pool, next.kind, next.mode || 'en', groupTitles[next.kind], 'today');
};
$('change-book').onclick = () => setLibrary(state.plan);
$('open-active-book').onclick = () => setLibrary(state.plan);
$('open-search').onclick = () => { setLibrary(allWords); setTimeout(() => $('search').focus(), 0); };
$('book-picks').onclick = event => {
  const choice = event.target.closest('[data-book]');
  if (!choice) return;
  library.book = choice.dataset.book;
  library.chapter = '';
  visibleWords = 48;
  renderLibrary();
  $('book-picks').querySelector('[aria-pressed="true"]').focus();
};
function refilter() { visibleWords = 48; renderWordList(); }
$('book-chapter').onchange = () => { library.chapter = $('book-chapter').value; refilter(); };
$('book-tier').onchange = () => { library.tier = $('book-tier').value; refilter(); };
$('definitions-only').onchange = refilter;
$('search').oninput = refilter;
$('more-words').onclick = () => { visibleWords += 48; renderWordList(); };
$('use-book').onclick = () => {
  const changed = Object.keys(library).some(key => library[key] !== state.plan[key]);
  if (changed) state.session = null;
  state.plan = Object.assign({}, library);
  save();
  go('today');
};
$('start-chapter').onclick = () => begin(shuffled(libraryMatches()).slice(0, 30), 'chapter', 'en', library.chapter || bookName(library.book), 'books');
document.addEventListener('click', event => {
  const button = event.target.closest('[data-word-spell]');
  const word = button && wordById.get(button.dataset.wordSpell);
  if (word) begin([word], 'word-spell', 'spell', '单词拼写', current);
});
$('mistake-kind').onchange = renderMistakes;
$('start-mistakes').onclick = () => {
  const pool = missedWords();
  const kind = $('mistake-kind').value;
  const spelling = kind === 'spelling' || (kind === 'all' && pool.length && pool.every(word =>
    Object.keys(errorModes(state.records[word.id])).every(key => key === 'spelling')));
  begin(shuffled(pool).slice(0, 40), 'missed', spelling ? 'spell' : 'en', '错词复习', 'mistakes');
};
$('exit-study').onclick = () => go(round.source, true);
$('exit-results').onclick = $('result-done').onclick = () => go(results.source, true);
$('study-undo').onclick = () => undoAnswer(round);
$('result-undo').onclick = () => undoAnswer(results);
$('result-continue').onclick = () => {
  const next = nextStudyGroup(dailyWork(), results.kind === 'due');
  if (next) begin(next.pool, next.kind, next.mode || 'en', groupTitles[next.kind], 'today', !results.flow && results.kind !== 'due' && next.kind !== 'extra');
  else renderResults();
};
$('result-retry').onclick = () => begin(shuffled(relearnIds(results)).map(id => wordById.get(id)), 'relearn', results.mode, '重点回练', results.source);
$('limit').oninput = $('review-limit').oninput = ratioLabel;
['limit', 'review-limit', 'group-size'].forEach(id => { $(id).max = words.length; });
$('quota-form').onsubmit = event => {
  event.preventDefault();
  const fresh = $('limit').valueAsNumber;
  const review = $('review-limit').valueAsNumber;
  const size = $('group-size').valueAsNumber;
  if (!validCount(fresh) || !validCount(review) || !validCount(size, 1)) return;
  state.limit = fresh;
  state.reviewLimit = review;
  state.groupSize = size;
  save();
  go('today');
};
$('auto-speak').onchange = () => { state.autoSpeak = $('auto-speak').checked; save(); };
$('export').onclick = exportProgress;
$('import').onclick = () => $('file').click();
$('file').onchange = importProgress;
document.querySelectorAll('[data-route]').forEach(button => { button.onclick = () => go(button.dataset.route); });
bindSpecimens();
bindArrowTopic();
bindArrowWords();
bindArrowExam();
bindArrowExamHistory();
bindArrowExamRecords();
bindArrowDrill();
bindUpdates();
if (native && typeof native.addStudyWidget === 'function') {
  $('study-widget-settings').hidden = false;
  $('add-study-widget').onclick = () => native.addStudyWidget();
  window.medlexOpenToday = () => go('today', true);
}
bindSpellingSwipe();
bindAnswerSpelling();
document.querySelectorAll('[data-practice]').forEach(button => { button.onclick = () =>
  begin(shuffled(scopeWords(state.plan)).slice(0, 30), 'practice', button.dataset.practice, button.querySelector('strong').textContent, 'practice'); });
$('exam-start').onclick = () => { examRound = { items: shuffled(questions), index: 0, correct: 0 }; renderExam(); };
$('exam-info').textContent = questions.length + ' 道自编医学题';
$('root-info').textContent = roots.length + ' 组常用构词线索';
$('root-list').innerHTML = roots.map(root => '<article class="word-row"><strong>' + escapeHtml(root[0]) + ' · ' +
  escapeHtml(root[1]) + '</strong><span>' + escapeHtml(root[2]) + '</span></article>').join('');
document.addEventListener('keydown', event => {
  if (!['study', 'results'].includes(current) || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
      event.target.closest('input, select, textarea, [contenteditable]')) return;
  const key = event.key.toLowerCase();
  if (key === ' ' && event.target.closest('button, a')) return;
  const buttons = {
    '1': $('unknown') || $('not-recalled'), '2': $('known') || $('recalled'),
    ' ': $('next-word') || $('show-hint'), 'z': current === 'study' ? $('study-undo') : $('result-undo')
  };
  const button = buttons[key];
  if (!button || button.hidden) return;
  event.preventDefault();
  button.click();
});
window.addEventListener('hashchange', renderRoute);
if (window.visualViewport) window.visualViewport.addEventListener('resize', fitSpellingViewport);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && noteTimer !== null) save();
  if (!document.hidden) {
    if (current === 'today') renderToday();
    syncStudyWidget();
  }
});
renderRoute();
syncStudyWidget();

if (!native && (location.protocol === 'https:' || location.protocol === 'http:') && window.isSecureContext && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(console.warn);
}
