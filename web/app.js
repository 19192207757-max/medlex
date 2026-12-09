'use strict';

const $ = id => document.getElementById(id);
const storageKey = 'medlex.study.v1';
const native = window.MedlexNative;
const limits = [10, 15, 20, 30, 40];
const tiers = { all: '全部', core: '必背', extra: '拓展' };
const grades = { good: '认识', hard: '提示后想起', bad: '不认识' };
const errorLabels = { recognition: '认词与回忆', spelling: '拼写', context: '全英题干' };
const wordById = new Map(words.map(word => [word.id, word]));
const screens = ['today', 'books', 'practice', 'mistakes', 'settings', 'study', 'results', 'exam', 'roots'];
const newPlan = { book: 'anatomy', chapter: '', tier: 'core' };
const allWords = { book: 'all', chapter: '', tier: 'all' };
const pageHeadings = { today: 'today-heading', books: 'books-heading', practice: 'practice-heading',
  mistakes: 'mistakes-heading', settings: 'settings-heading', study: 'round-title', results: 'results-heading',
  exam: 'exam-heading', roots: 'roots-heading' };
const day = 86400000;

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
  return { first: record.first, due: record.due, last: record.last, level: record.level,
    lapses: Math.max(0, Number(record.lapses) || 0), updated: Number(record.updated) || 0, errors };
}

function normalizeState(source) {
  if (!source || !source.records || typeof source.records !== 'object' || Array.isArray(source.records) || !limits.includes(source.limit)) {
    throw new Error('Invalid progress');
  }
  const records = {};
  words.forEach(word => {
    const record = normalizeRecord(source.records[word.id]);
    if (record) records[word.id] = record;
  });
  const result = { records, limit: source.limit, plan: validPlan(source.plan, allWords), session: null,
    autoSpeak: source.autoSpeak !== false };
  const saved = source.session;
  if (saved && saved.kind === 'daily' && Array.isArray(saved.ids) && saved.ids.every(id => wordById.has(id)) &&
      new Set(saved.ids).size === saved.ids.length && Number.isInteger(saved.index) && saved.index >= 0 && saved.index < saved.ids.length) {
    const completed = new Set(saved.ids.slice(0, saved.index));
    const validIds = ids => Array.isArray(ids) ? Array.from(new Set(ids.filter(id => completed.has(id)))) : [];
    result.session = {
      kind: 'daily', mode: 'en', title: '今日学习', source: 'today', ids: saved.ids,
      index: saved.index, summary: { good: 0, hard: 0, bad: 0 },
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
      result.session.lastAnswer = { id: last.id, grade: last.grade, previous, updated: last.updated };
    }
  }
  return result;
}

let state = { records: {}, limit: 20, plan: Object.assign({}, newPlan), session: null, autoSpeak: true };
try {
  const stored = (native && native.loadProgress()) || localStorage.getItem(storageKey);
  if (stored) state = normalizeState(JSON.parse(stored));
} catch (error) {
  message('无法读取本地进度，可在设置中导入备份。');
}

function save() {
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
  }
}

function dateKey() {
  const now = new Date();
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

function newWords(pool) {
  const today = dateKey();
  const already = Object.values(state.records).filter(record => record.first === today).length;
  return pool.filter(word => !state.records[word.id]).slice(0, Math.max(0, state.limit - already));
}

function recordGrade(word, grade, kind) {
  const prior = state.records[word.id] || { first: dateKey(), level: 0, lapses: 0 };
  const errors = Object.assign({}, errorModes(prior));
  const level = grade === 'bad' ? 0 : grade === 'hard' ? Math.max(0, prior.level - 1) : Math.min(5, prior.level + 1);
  const delay = grade === 'bad' ? 600000 : grade === 'hard' ? day : [0, 1, 3, 7, 14, 30][level] * day;
  if (grade === 'bad') errors[kind] = true;
  if (grade === 'good') delete errors[kind];
  const now = Date.now();
  state.records[word.id] = { first: prior.first, last: grade, level, due: now + delay, updated: now,
    lapses: prior.lapses + (grade === 'bad' ? 1 : 0), errors };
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
let results = null;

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
  if (current === 'study' && requested !== 'study') stopSpeech();
  current = screens.includes(requested) ? requested : 'today';
  const restoredRound = current === 'study' && !round && state.session;
  if (restoredRound) round = state.session;
  if ((current === 'study' && !round) || (current === 'results' && !results)) {
    go('today', true);
    return;
  }
  screens.forEach(page => { $('screen-' + page).hidden = page !== current; });
  const focus = current === 'study' || current === 'results';
  $('app-header').hidden = focus;
  $('nav').hidden = focus;
  $('nav').querySelectorAll('a').forEach(link => {
    if (link.hash === '#' + current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (current === 'today') renderToday();
  if (current === 'books') renderLibrary();
  if (current === 'practice') $('practice-scope').textContent = '当前范围 · ' + bookName(state.plan.book) + ' · ' + (state.plan.chapter || '全部章节') + ' · ' + tiers[state.plan.tier];
  if (current === 'mistakes') renderMistakes();
  if (current === 'settings') {
    $('limit').value = String(state.limit);
    $('auto-speak').checked = state.autoSpeak;
  }
  if (current === 'study') {
    renderStudy();
    if (restoredRound && native) pronounceCard();
  }
  if (current === 'results') renderResults();
  window.scrollTo(0, 0);
  $(pageHeadings[current]).focus();
}

function renderToday() {
  const pool = scopeWords(state.plan);
  const today = dateKey();
  const studied = pool.filter(word => state.records[word.id]).length;
  const fresh = pool.filter(word => state.records[word.id] && state.records[word.id].first === today).length;
  $('today-date').textContent = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
  $('plan-book').textContent = bookName(state.plan.book);
  $('plan-scope').textContent = (state.plan.chapter || '全部章节') + ' · ' + tiers[state.plan.tier];
  $('book-progress').max = Math.max(1, pool.length);
  $('book-progress').value = studied;
  $('book-progress-text').textContent = '已学 ' + studied + ' / ' + pool.length + ' 词';
  $('daily-new').textContent = fresh + ' / ' + (fresh + newWords(pool).length);
  $('daily-due').textContent = String(dueWords(pool).length);
  $('start').firstChild.nodeValue = state.session ? '继续学习 ' : '开始学习 ';
}

function scopeLabel(word) {
  return bookName(word.book) + ' · ' + word.chapter;
}

function wordRow(word, detail) {
  return '<article class="word-row"><strong lang="en">' + escapeHtml(word.en) + '</strong><span>' + escapeHtml(word.cn) +
    '</span><small>' + escapeHtml(detail) + '</small></article>';
}

function setLibrary(scope) {
  library = Object.assign({}, scope);
  visibleWords = 48;
  $('search').value = '';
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
  return scopeWords(library).filter(word => [word.en, word.cn, word.note].concat(word.aliases || [])
    .some(value => value.toLowerCase().includes(query)));
}

function renderWordList() {
  const matched = libraryMatches();
  $('library-count').textContent = matched.length + ' 词';
  $('word-list').innerHTML = matched.slice(0, visibleWords).map(word => wordRow(word,
    word.chapter + ' · ' + (word.core ? '必背' : '拓展') + (state.records[word.id] ? ' · 已学' : '') + ' · ' + word.note)).join('') ||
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
}

function begin(pool, kind, mode, title, source) {
  round = { kind, mode, title, source, ids: pool.map(word => word.id), index: 0,
    summary: { good: 0, hard: 0, bad: 0 }, badIds: [], hardIds: [], lastAnswer: null };
  resetCard();
  if (!round.ids.length) { finish(); return; }
  if (kind === 'daily') {
    state.session = round;
    save();
  }
  go('study');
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
  const pool = scopeWords(state.plan);
  begin(dueWords(pool).slice(0, 40).concat(newWords(pool)), 'daily', 'en', '今日学习', 'today');
}

function setContent(html, actions) {
  $('study-body').dataset.phase = phase;
  $('study-body').dataset.mode = round.mode;
  $('study-body').innerHTML = html;
  $('study-actions').innerHTML = actions;
}

function pronounceCard() {
  if (!state.autoSpeak || !round || ((round.mode === 'cn' || round.mode === 'spell') && phase !== 'answer')) return;
  speak(wordById.get(round.ids[round.index]).en, true);
}

function showAnswer(rating, caption) {
  const firstReveal = phase !== 'answer';
  grade = rating;
  feedback = caption || grades[rating];
  phase = 'answer';
  renderStudy();
  if (firstReveal && (round.mode === 'cn' || round.mode === 'spell')) pronounceCard();
  window.scrollTo(0, 0);
}

function spellingKey(value) {
  return value.toLowerCase().trim().replace(/[’']/g, '').replace(/[-–…]/g, ' ').replace(/\s+/g, ' ');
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

function explainWord(word) {
  const curated = wordDetails[word.id];
  const parts = wordParts[word.id] || roots.filter(root => root[2].split(',').some(example =>
    word.en.toLowerCase().split(' ').includes(example.trim().toLowerCase()))).map(root => root.slice(0, 2));
  const literal = word.book === 'exam' && word.note.match(/(?:^|；)\s*([A-Z][A-Za-z0-9 ,’'()\-]+\.)/);
  return { definition: curated ? curated[0] : word.note, englishDefinition: curated ? curated[3] : '',
    heading: word.book === 'exam' ? '用法说明' : curated ? '名词解释' : '释义要点', parts,
    example: curated ? curated[1] : word.example || (literal ? literal[1] : ''),
    translation: curated ? curated[2] : '' };
}

function highlightTerm(sentence, term) {
  const pattern = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return sentence.split(new RegExp('(' + pattern + ')', 'ig')).map((piece, index) =>
    index % 2 ? '<mark>' + escapeHtml(piece) + '</mark>' : escapeHtml(piece)).join('');
}

function renderStudy() {
  const word = wordById.get(round.ids[round.index]);
  const context = '<p class="study-context">' + escapeHtml(scopeLabel(word)) + ' · ' + (word.core ? '必背' : '拓展') + '</p>';
  const term = '<h2 class="study-term" lang="en">' + escapeHtml(word.en) + '</h2>';
  const audio = '<button type="button" id="play-word" class="voice-button">播放发音</button>';
  const row = (left, right) => '<div class="action-row">' + left + right + '</div>';
  const action = (id, label, style) => '<button type="button" id="' + id + '" class="' + style + '">' + label + '</button>';
  const forward = round.mode === 'en' || round.mode === 'choice';
  $('round-title').textContent = round.title;
  $('round-progress').max = round.ids.length;
  $('round-progress').value = round.index;
  $('round-progress-text').textContent = (round.index + 1) + ' / ' + round.ids.length;
  $('study-undo').hidden = !canUndo(round);
  $('study-kind').textContent = round.kind === 'relearn' ? '本轮回练' : !state.records[word.id] ? '新词' :
    (round.kind === 'daily' || round.kind === 'due') ? '到期复习' : '已学词';

  if (phase === 'answer') {
    const reference = explainWord(word);
    const example = reference.example ? '<section class="answer-module example"><div class="module-heading">' +
      '<h3>例句</h3><button type="button" class="quiet" id="play-example">朗读例句</button></div><p lang="en">' +
      highlightTerm(reference.example, word.en) + '</p>' + (reference.translation ? '<p class="translation">' +
      escapeHtml(reference.translation) + '</p>' : '') + '</section>' : '';
    const parts = reference.parts.length ? '<section class="answer-module"><h3>词根拆解</h3><dl class="word-parts">' +
      reference.parts.map(part => '<div><dt lang="en">' + escapeHtml(part[0]) + '</dt><dd>' +
        escapeHtml(part[1]) + '</dd></div>').join('') + '</dl></section>' : '';
    const aliases = word.aliases ? '<p>同义名：<span lang="en">' + escapeHtml(word.aliases.join(' / ')) + '</span></p>' : '';
    const correction = (round.mode === 'en' || round.mode === 'cn') && grade !== 'bad' ?
      action('mark-missed', '改为没记住', 'quiet correction') : '';
    setContent(context + term + '<p class="answer-label" data-grade="' + grade + '">' + escapeHtml(feedback) + '</p>' +
      '<p class="answer-meaning">' + escapeHtml(word.cn) + '</p>' + audio + '<section class="answer-module"><h3>' +
      reference.heading + '</h3><p' + (reference.englishDefinition ? ' lang="zh-CN"' : '') + '>' + escapeHtml(reference.definition) + '</p>' +
      (reference.englishDefinition ? '<p class="definition-en" lang="en">' + escapeHtml(reference.englishDefinition) + '</p>' : '') +
      aliases + '</section>' + parts + example,
      correction + action('next-word', round.index + 1 === round.ids.length ? '结束本轮' : '下一词', 'primary wide'));
    $('next-word').onclick = advance;
    if ($('mark-missed')) $('mark-missed').onclick = () => showAnswer('bad');
    if ($('play-example')) $('play-example').onclick = () => speak(reference.example);
  } else if (round.mode === 'spell') {
    setContent(context + '<h2 class="study-term">' + escapeHtml(word.cn) + '</h2>' +
      '<form id="spell-form"><label for="typed">写出对应英文</label><input id="typed" type="text" lang="en" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="done"></form>',
      row(action('spell-skip', '想不起来', 'secondary wrong'), action('spell-check', '核对拼写', 'primary')));
    function checkSpelling() {
      const value = $('typed').value.trim();
      if (!value) { $('typed').focus(); return; }
      const match = [word.en].concat(word.aliases || []).some(term => spellingKey(value) === spellingKey(term));
      showAnswer(match ? 'good' : 'bad', match ? '拼写正确' : '你的答案：' + value);
    }
    $('spell-form').onsubmit = event => { event.preventDefault(); checkSpelling(); };
    $('spell-check').onclick = checkSpelling;
    $('spell-skip').onclick = () => showAnswer('bad', '本词加入拼写错词');
  } else if (round.mode === 'choice') {
    const options = choiceItems(word);
    setContent(context + term + audio + options.map((item, index) =>
      action('choice-' + index, escapeHtml(item.cn), 'secondary choice')).join(''),
      action('choice-skip', '想不起来', 'secondary wide wrong'));
    options.forEach((item, index) => { $('choice-' + index).onclick = () =>
      showAnswer(item === word ? 'good' : 'bad', item === word ? '选择正确' : '你的选择：' + item.cn); });
    $('choice-skip').onclick = () => showAnswer('bad');
  } else {
    const prompt = forward ? term + audio : '<h2 class="study-term">' + escapeHtml(word.cn) + '</h2>';
    if (phase === 'hint') {
      const example = forward && explainWord(word).example;
      const cue = forward ? (example || word.note).split(word.cn).join('…') : '以 ' + word.en.charAt(0) + ' 开头。';
      setContent(context + prompt + '<div class="note"><strong>' + (example ? '例句提示' : '回忆提示') +
        '</strong><p>' + escapeHtml(cue) + '</p></div>',
        row(action('not-recalled', '还没想起', 'secondary wrong'), action('recalled', '想起来了', 'primary')));
      $('not-recalled').onclick = () => showAnswer('bad');
      $('recalled').onclick = () => showAnswer('hard');
    } else {
      setContent(context + prompt + '<p class="instruction">' + (forward ? '试着回想中文释义' : '试着回想英文术语') +
        '</p>' + action('show-hint', '查看提示', 'quiet'),
        row(action('unknown', '不认识', 'secondary wrong'), action('known', '我认识', 'primary')));
      function hint() { phase = 'hint'; renderStudy(); }
      $('known').onclick = () => showAnswer('good');
      $('unknown').onclick = hint;
      $('show-hint').onclick = hint;
    }
  }
  if ($('play-word')) $('play-word').onclick = () => speak(word.en);
}

function advance() {
  stopSpeech();
  const word = wordById.get(round.ids[round.index]);
  const previous = state.records[word.id] || null;
  const errors = errorModes(previous);
  let errorKind = round.mode === 'spell' ? 'spelling' : 'recognition';
  if (['missed', 'relearn'].includes(round.kind) && round.mode === 'en' && errors.context && !errors.recognition) errorKind = 'context';
  recordGrade(word, grade, errorKind);
  round.lastAnswer = { id: word.id, grade, previous, updated: state.records[word.id].updated };
  round.summary[grade]++;
  if (grade === 'bad') round.badIds.push(word.id);
  if (grade === 'hard') round.hardIds.push(word.id);
  round.index++;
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
  study.index--;
  study.summary[last.grade]--;
  study.badIds = study.badIds.filter(id => id !== last.id);
  study.hardIds = study.hardIds.filter(id => id !== last.id);
  study.lastAnswer = null;
  if (study.kind === 'daily') state.session = study;
  round = study;
  results = null;
  resetCard();
  save();
  stopSpeech();
  go('study', current === 'results');
  pronounceCard();
}

function finish() {
  results = round;
  if (round.kind === 'daily') state.session = null;
  round = null;
  save();
  go('results', current === 'study');
}

function relearnIds() {
  return Array.from(new Set(results.badIds.concat(results.hardIds)));
}

function renderResults() {
  $('results-heading').textContent = results.ids.length ? '本轮完成' : '暂时没有待学词';
  $('result-note').textContent = results.ids.length ? '已记录 ' + results.index + ' 个词的学习结果。' :
    '可以稍后复习，或在词书里选择其他章节。';
  $('result-counts').innerHTML = results.ids.length ? Object.keys(grades).map(key => '<div><strong>' + results.summary[key] +
    '</strong><span>' + grades[key] + '</span></div>').join('') : '';
  $('result-counts').hidden = !results.ids.length;
  const count = relearnIds().length;
  $('result-retry').hidden = !count;
  $('result-retry').textContent = '立即回练 ' + count + ' 词';
  $('result-done').classList.toggle('primary', count === 0);
  $('result-done').classList.toggle('secondary', count > 0);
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
      $('limit').value = String(state.limit);
      save();
      if ($('warning').hidden) alert('已导入');
    } catch (error) {
      alert('无法读取进度文件');
    }
  };
  reader.readAsText(file);
}

$('open-settings').onclick = () => go('settings');
$('start').onclick = startToday;
$('start-due').onclick = () => begin(dueWords(scopeWords(state.plan)).slice(0, 40), 'due', 'en', '到期复习', 'today');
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
$('result-retry').onclick = () => begin(relearnIds().map(id => wordById.get(id)), 'relearn', results.mode, '重点回练', results.source);
$('limit').onchange = () => { state.limit = Number($('limit').value); state.session = null; save(); };
$('auto-speak').onchange = () => { state.autoSpeak = $('auto-speak').checked; save(); };
$('export').onclick = exportProgress;
$('import').onclick = () => $('file').click();
$('file').onchange = importProgress;
document.querySelectorAll('[data-route]').forEach(button => { button.onclick = () => go(button.dataset.route); });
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
renderRoute();

if (!native && (location.protocol === 'https:' || location.protocol === 'http:') && window.isSecureContext && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(console.warn);
}
