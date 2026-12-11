'use strict';

const arrowDrill = { bank: null, session: null, result: null, activePhoto: null, historyFrom: 'arrow-drill-setup' };
const arrowDrillGap = 2;

function indexArrowDrill() {
  if (arrowDrill.bank) return arrowDrill.bank;
  const { groups } = indexArrowWords();
  const marks = new Map(arrowPracticeAllMarks.map(mark => [arrowExamHistoryId(mark), mark]));
  const entries = new Map();
  const pools = new Map();
  const rootEntries = new Set();
  const allGroups = new Set();
  groups.forEach(group => {
    const ids = [];
    group.terms.forEach(term => {
      if (!entries.has(term.id)) {
        const photos = new Map();
        term.references.forEach(({ figure, index }) => {
          const mark = marks.get(figure.id + ':' + index);
          if (!mark) return;
          const family = arrowPracticePhotoFamily(mark.photo);
          if (!photos.has(family)) photos.set(family, { mark, family, point: figure.points[index] });
        });
        entries.set(term.id, { term, photos: Array.from(photos.values()) });
      }
      if (!entries.get(term.id).photos.length) return;
      ids.push(term.id);
      if (group.kind === 'root') rootEntries.add(term.id);
      if (group.kind !== 'repeat') allGroups.add(term.id);
    });
    pools.set(group.id, ids);
  });
  pools.set('roots', Array.from(rootEntries));
  pools.set('all', Array.from(allGroups));
  arrowDrill.bank = { entries, pools, groups };
  return arrowDrill.bank;
}

function arrowDrillPool(groupId) {
  return indexArrowDrill().pools.get(groupId) || [];
}

function normalizeArrowDrillHistory(source) {
  const history = {};
  if (!source || typeof source !== 'object' || Array.isArray(source)) return history;
  Object.keys(source).forEach(id => {
    const record = source[id];
    if (!record || !Number.isSafeInteger(record.misses) || record.misses < 1 ||
        !Number.isFinite(record.lastMissed) || record.lastMissed < 0) return;
    const entry = indexArrowDrill().entries.get(id);
    if (!entry || !entry.photos.length) return;
    const family = arrowPracticePhotoFamily(record.lastPhoto);
    const photo = entry.photos.find(item => item.family === family);
    const lastPhoto = photo ? photo.mark.photo : '';
    history[id] = { misses: record.misses, lastMissed: record.lastMissed, lastPhoto, pending: record.pending !== false };
  });
  return history;
}

function recordArrowDrillOutcome(question) {
  const history = state.arrowDrillHistory;
  const previous = history[question.id];
  if (question.outcome === 'correct') {
    if (question.level || !previous || !previous.pending) return;
    previous.pending = false;
    previous.lastPhoto = question.photo.mark.photo;
  } else {
    history[question.id] = {
      misses: previous ? previous.misses + 1 : 1,
      lastMissed: Date.now(),
      lastPhoto: question.photo.mark.photo,
      pending: true
    };
  }
  save();
}

function renderArrowDrillHistoryCount(elementId) {
  const records = Object.values(state.arrowDrillHistory);
  const pending = records.filter(record => record.pending).length;
  $(elementId).textContent = pending + ' 个待复习 · ' + records.length + ' 个历史词';
}

function arrowDrillHistoryIds() {
  const all = $('arrow-drill-history-scope').value === 'all';
  const history = state.arrowDrillHistory;
  return Object.keys(history).filter(id => all || history[id].pending)
    .sort((a, b) => Number(history[b].pending) - Number(history[a].pending) ||
      history[b].lastMissed - history[a].lastMissed);
}

function renderArrowDrillHistory() {
  renderArrowDrillHistoryCount('arrow-drill-history-count');
  const ids = arrowDrillHistoryIds();
  const active = Boolean(arrowDrillQuestion());
  $('arrow-drill-history-resume').hidden = !active;
  $('arrow-drill-history-config').hidden = active;
  const amount = $('arrow-drill-history-amount');
  amount.disabled = !ids.length;
  amount.max = String(ids.length);
  if (ids.length && Number(amount.value) > ids.length) amount.value = String(ids.length);
  $('arrow-drill-history-config').querySelector('button').disabled = !ids.length;
  const list = $('arrow-drill-history-list');
  list.textContent = '';
  if (!ids.length) {
    const hasHistory = Object.keys(state.arrowDrillHistory).length > 0;
    list.appendChild(arrowWordsText('p', hasHistory ? '待复习的词都练对了。仍可选「全部历史」再练。' :
      '还没有标本拼写错词。练习中答错后，这里会自动出现。', 'empty'));
    return;
  }
  const { entries } = indexArrowDrill();
  const fragment = document.createDocumentFragment();
  ids.forEach(id => {
    const record = state.arrowDrillHistory[id];
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = active;
    button.append(arrowWordsText('strong', entries.get(id).term.cn),
      arrowWordsText('span', (record.pending ? '待复习' : '已练对') + ' · 记错 ' + record.misses + ' 次'));
    button.onclick = () => { if (!arrowDrillQuestion()) beginArrowDrill([id], 'history', { history: true }); };
    fragment.appendChild(button);
  });
  list.appendChild(fragment);
}

function setupArrowDrillOptions() {
  const select = $('arrow-drill-group');
  if (select.options.length) return;
  select.add(new Option('词根与组合词混合', 'roots'));
  select.add(new Option('所有词块混合', 'all'));
  const { groups } = indexArrowDrill();
  ['root', 'structure', 'modifier', 'repeat'].forEach(kind => {
    const choices = document.createElement('optgroup');
    choices.label = arrowWordCategories[kind];
    groups.filter(group => group.kind === kind && arrowDrillPool(group.id).length).forEach(group => {
      choices.appendChild(new Option(group.label + ' · ' + group.meaning, group.id));
    });
    select.appendChild(choices);
  });
}

function openArrowDrillSetup(groupId) {
  setupArrowDrillOptions();
  $('arrow-drill-group').value = groupId;
  go('arrow-drill-setup');
}

function renderArrowDrillSetup() {
  setupArrowDrillOptions();
  renderArrowDrillHistoryCount('arrow-drill-setup-history-count');
  const active = Boolean(arrowDrillQuestion());
  $('arrow-drill-resume').hidden = !active;
  $('arrow-drill-config').hidden = active;
  const count = $('arrow-drill-count');
  const pool = arrowDrillPool($('arrow-drill-group').value);
  count.max = String(pool.length);
  if (Number(count.value) > pool.length) count.value = String(pool.length);
  const capacity = $('arrow-drill-capacity');
  capacity.textContent = '当前范围有 ' + pool.length + ' 道新题。错题和穿插的复习题会另外出现。';
}

function arrowDrillQuestion() {
  return arrowDrill.session && arrowDrill.session.question;
}

function beginArrowDrill(ids, groupId, { previousPhotos = new Map(), history = false } = {}) {
  if (!ids.length) return;
  arrowDrill.session = {
    groupId, fresh: ids.slice(), later: [], lastPhotos: previousPhotos, lastId: null, question: null,
    historyIds: history ? ids.slice() : null,
    missed: new Map(), recovered: new Set(), answered: 0, unaided: 0, aided: 0
  };
  arrowDrill.activePhoto = null;
  nextArrowDrillQuestion();
  go('arrow-drill');
}

function pickArrowDrillPhoto(photos, previous) {
  if (!previous) return shuffled(photos)[0];
  const changedPhoto = photos.filter(photo => photo.family !== previous.family);
  const changedFigure = changedPhoto.filter(photo => photo.mark.figure !== previous.mark.figure);
  return shuffled(changedFigure.length ? changedFigure : changedPhoto.length ? changedPhoto : photos)[0];
}

function fillArrowDrillGap(session) {
  const waiting = new Set(session.later.map(item => item.id));
  const available = ids => ids.filter(id => !waiting.has(id) && id !== session.lastId);
  if (session.historyIds) return shuffled(available(session.historyIds))[0];
  const inGroup = available(arrowDrillPool(session.groupId));
  if (inGroup.length) return shuffled(inGroup)[0];
  const related = [];
  const { byWord } = indexArrowWords();
  const { entries, pools } = indexArrowDrill();
  arrowWordTokens(entries.get(session.later[0].id).term.en).forEach(token => {
    (byWord.get(token) || []).forEach(({ group }) => related.push(...pools.get(group.id)));
  });
  const alternatives = available(Array.from(new Set(related)));
  return shuffled(alternatives.length ? alternatives : available(arrowDrillPool('all')))[0];
}

function nextArrowDrillQuestion() {
  const session = arrowDrill.session;
  const eligible = session.later.findIndex(item => item.after <= session.answered);
  let id;
  let retry = false;
  if (eligible >= 0) {
    id = session.later.splice(eligible, 1)[0].id;
    retry = true;
  } else if (session.fresh.length) {
    id = session.fresh.shift();
  } else if (session.later.length) {
    id = fillArrowDrillGap(session);
  }
  if (!id) {
    finishArrowDrill();
    return;
  }
  const { photos } = indexArrowDrill().entries.get(id);
  const record = state.arrowDrillHistory[id];
  const previous = session.lastPhotos.get(id) || (record && photos.find(photo => photo.mark.photo === record.lastPhoto));
  const photo = pickArrowDrillPhoto(photos, previous);
  session.lastPhotos.set(id, photo);
  session.lastId = id;
  session.question = { id, photo, retry, changed: Boolean(previous && photo.family !== previous.family),
    draft: '', level: 0, outcome: null, zoom: false };
  if (current === 'arrow-drill') {
    renderArrowDrill();
    $('arrow-drill-cn').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function finishArrowDrill() {
  const session = arrowDrill.session;
  if (!session) return;
  session.question = null;
  arrowDrill.result = session;
  arrowDrill.session = null;
  arrowDrill.activePhoto = null;
  go('arrow-drill-results', true);
}

function markArrowDrillAnswer(peek = false) {
  const session = arrowDrill.session;
  const question = arrowDrillQuestion();
  if (!question || question.outcome) return;
  const rating = peek ? 'peek' : scoreArrowAnswer(question.draft, question.photo.point.check);
  if (rating === 'blank') {
    $('arrow-drill-answer').focus();
    return;
  }
  question.outcome = rating;
  session.answered++;
  recordArrowDrillOutcome(question);
  if (rating === 'correct') {
    if (question.level) session.aided++;
    else session.unaided++;
    if (session.missed.delete(question.id)) session.recovered.add(question.id);
  } else {
    session.recovered.delete(question.id);
    session.missed.set(question.id, question);
    session.later.push({ id: question.id, after: session.answered + arrowDrillGap });
  }
  renderArrowDrillControls(question);
  $('arrow-drill-answer').blur();
  $('arrow-drill-next').focus();
}

function paintArrowDrill() {
  const active = arrowDrill.activePhoto;
  if (current !== 'arrow-drill' || !active || !active.image) return;
  const { question, image } = active;
  if (paintArrowQuestionPhoto($('arrow-drill-canvas'), $('arrow-drill-image'), image, question.photo.mark.at, question.zoom ? 2.15 : 1)) {
    $('arrow-drill-loading').hidden = true;
    $('arrow-drill-zoom').hidden = false;
    const record = state.arrowDrillHistory[question.id];
    const shown = question.photo.mark.photo;
    if (record && record.lastPhoto !== shown) {
      record.lastPhoto = shown;
      save();
    }
  }
}

function renderArrowDrill() {
  const question = arrowDrillQuestion();
  const history = Boolean(arrowDrill.session.historyIds);
  $('arrow-drill-back').textContent = history ? '← 错词' : '← 设置';
  $('arrow-drill-heading').textContent = history ? '标本错词复习' : '按词根练拼写';
  $('arrow-drill-cn').textContent = question.photo.point.cn;
  $('arrow-drill-answer').value = question.draft;
  $('arrow-drill-zoom').setAttribute('aria-pressed', String(question.zoom));
  $('arrow-drill-zoom').textContent = question.zoom ? '显示整图' : '放大箭头处';
  renderArrowDrillControls(question);

  if (arrowDrill.activePhoto && arrowDrill.activePhoto.question === question) {
    paintArrowDrill();
    return;
  }
  const active = { question, image: null };
  arrowDrill.activePhoto = active;
  const loading = $('arrow-drill-loading');
  loading.textContent = '正在打开标本图…';
  loading.hidden = false;
  $('arrow-drill-canvas').hidden = true;
  $('arrow-drill-zoom').hidden = true;
  loadArrowQuestionPhoto(question.photo.mark.photo).then(image => {
    if (arrowDrill.activePhoto !== active) return;
    if (!image) {
      loading.textContent = '题图未能打开，仍可根据中文作答。';
      return;
    }
    active.image = image;
    paintArrowDrill();
  });
}

function arrowDrillHints(question) {
  const words = arrowWordTokens(question.photo.point.en);
  const { byWord } = indexArrowWords();
  const parts = words.map(token => {
    const matches = byWord.get(token) || [];
    const match = matches.find(item => item.breakdown) || matches[0];
    const segment = match && /^([a-z]+)-（([^）]+)）/.exec(match.breakdown);
    const meaning = segment ? match.breakdown.match(/（[^）]+）/g).slice(0, 3).map(bit => bit.slice(1, -1)).join('＋') :
      arrowWordMeanings[token] || (match && match.group.meaning);
    return { token, meaning, prefix: segment ? segment[1] : '', kind: match && match.group.kind };
  });
  const lengths = parts.map(({ token }) => token.length + ' 个字母').join(' · ');
  const meanings = parts.map(part => part.meaning).filter(Boolean).join(' → ');
  const mask = (token, size) => token.slice(0, size) + '＿'.repeat(token.length - size);
  const firstLetters = parts.map(({ token, prefix }) => mask(token, Math.min(token.length - 1, prefix.length || 1))).join(' ');
  const structure = parts.findIndex((part, index) => index > 0 && part.kind === 'structure' && part.token.length > 2);
  const moreLetters = parts.map(({ token, prefix }, index) => mask(token, index === structure ? token.length :
    Math.min(token.length - 1, Math.max(prefix.length + 1, Math.ceil(token.length / 2))))).join(' ');
  return [
    '词块顺序 ' + lengths + (meanings ? '。已知词义 ' + meanings : ''),
    '开头字母 ' + firstLetters,
    '更多字母 ' + moreLetters
  ];
}

function renderArrowDrillControls(question) {
  const session = arrowDrill.session;
  const finished = Boolean(question.outcome);
  const counter = finished ? session.answered : session.answered + 1;
  const history = Boolean(session.historyIds);
  const feedback = history ? '已保存到标本错词。' : '隔两题再练。';
  $('arrow-drill-position').textContent = '第 ' + counter + ' 题 · 还剩 ' + session.fresh.length + (history ? ' 个错词' : ' 道新题') +
    (question.retry ? ' · 隔题重练' : '') + (question.changed ? ' · 已换图' : question.retry ? ' · 同一张图' : '');
  $('arrow-drill-answer').readOnly = finished;
  $('arrow-drill-check').disabled = finished;
  $('arrow-drill-actions').hidden = finished;
  const hintButton = $('arrow-drill-hint');
  hintButton.disabled = question.level >= 3;
  hintButton.textContent = ['词块提示', '给开头字母', '再给一些字母', '已看完提示'][question.level];
  const hints = $('arrow-drill-hints');
  hints.textContent = '';
  hints.hidden = !question.level;
  if (question.level) arrowDrillHints(question).slice(0, question.level)
    .forEach(hint => hints.appendChild(arrowWordsText('li', hint)));
  $('arrow-drill-feedback').hidden = !finished;
  $('arrow-drill-next').hidden = !finished;
  const right = question.outcome === 'correct';
  const outcome = $('arrow-drill-outcome');
  outcome.className = right ? 'arrow-correct' : 'arrow-retry';
  outcome.textContent = {
    correct: question.level ? '用提示写对了。' : '拼写正确。',
    incorrect: '拼写或名称有误。' + feedback,
    direction: '检查方向或侧别。' + feedback,
    peek: '先记住这个拼法。' + feedback
  }[question.outcome] || '';
  $('arrow-drill-solution').textContent = finished ? question.photo.point.en : '';
  $('arrow-drill-next').textContent = !session.fresh.length && !session.later.length ? '查看小结' : '下一题 →';
}

function renderArrowDrillResults() {
  const result = arrowDrill.result;
  $('arrow-drill-results-back').textContent = result.historyIds ? '← 标本拼写错词' : '← 练习设置';
  const missed = result.missed.size;
  $('arrow-drill-score').textContent = '已答 ' + result.answered + ' 题 · 无提示写对 ' + result.unaided +
    ' 次 · 用提示写对 ' + result.aided + ' 次 · 重练写对 ' + result.recovered.size + ' 个词';
  const retry = $('arrow-drill-retry');
  retry.hidden = !missed;
  retry.textContent = '继续练未写对的 ' + missed + ' 个词';
  const list = $('arrow-drill-review');
  list.textContent = '';
  result.missed.forEach(question => {
    const { point } = question.photo;
    const card = arrowWordsText('article', '', 'surface arrow-drill-mistake');
    const english = arrowWordsText('p', point.en);
    english.lang = 'en';
    card.append(arrowWordsText('strong', point.cn), english);
    if (question.draft) card.appendChild(arrowWordsText('p', '你的拼写 ' + question.draft.trim(), 'muted'));
    list.appendChild(card);
  });
}

function bindArrowDrill() {
  function openHistory(from) {
    arrowDrill.historyFrom = from;
    go('arrow-drill-history');
  }
  $('arrow-drill-mistakes-entry').onclick = () => openHistory('mistakes');
  $('arrow-drill-history-entry').onclick = () => openHistory('arrow-drill-setup');
  $('arrow-drill-history-back').onclick = () => go(arrowDrill.historyFrom);
  $('arrow-drill-back').onclick = () => go(arrowDrill.session.historyIds ? 'arrow-drill-history' : 'arrow-drill-setup');
  $('arrow-drill-results-back').onclick = () => go(arrowDrill.result.historyIds ? 'arrow-drill-history' : 'arrow-drill-setup');
  $('arrow-drill-history-scope').onchange = renderArrowDrillHistory;
  $('arrow-drill-history-config').onsubmit = event => {
    event.preventDefault();
    if (arrowDrillQuestion()) return;
    const ids = arrowDrillHistoryIds();
    const count = Number($('arrow-drill-history-amount').value);
    if (Number.isInteger(count) && count > 0 && count <= ids.length)
      beginArrowDrill(shuffled(ids.slice(0, count)), 'history', { history: true });
  };
  $('arrow-drill-group').onchange = renderArrowDrillSetup;
  $('arrow-drill-config').onsubmit = event => {
    event.preventDefault();
    if (arrowDrillQuestion()) return;
    const groupId = $('arrow-drill-group').value;
    const count = Number($('arrow-drill-count').value);
    const pool = arrowDrillPool(groupId);
    if (Number.isInteger(count) && count > 0 && count <= pool.length)
      beginArrowDrill(shuffled(pool).slice(0, count), groupId);
  };
  $('arrow-drill-answer').oninput = event => {
    const question = arrowDrillQuestion();
    if (question && !question.outcome) question.draft = event.target.value;
  };
  $('arrow-drill-answer-form').onsubmit = event => {
    event.preventDefault();
    markArrowDrillAnswer();
  };
  $('arrow-drill-peek').onclick = () => markArrowDrillAnswer(true);
  $('arrow-drill-hint').onclick = () => {
    const question = arrowDrillQuestion();
    if (!question || question.outcome || question.level >= 3) return;
    question.level++;
    renderArrowDrillControls(question);
  };
  $('arrow-drill-zoom').onclick = () => {
    const question = arrowDrillQuestion();
    if (!question) return;
    question.zoom = !question.zoom;
    $('arrow-drill-zoom').setAttribute('aria-pressed', String(question.zoom));
    $('arrow-drill-zoom').textContent = question.zoom ? '显示整图' : '放大箭头处';
    paintArrowDrill();
  };
  $('arrow-drill-next').onclick = () => {
    if (arrowDrillQuestion() && arrowDrillQuestion().outcome) nextArrowDrillQuestion();
  };
  $('arrow-drill-end').onclick = finishArrowDrill;
  $('arrow-drill-retry').onclick = () => {
    const { groupId, missed, lastPhotos, historyIds } = arrowDrill.result;
    beginArrowDrill(shuffled(Array.from(missed.keys())), groupId, { previousPhotos: new Map(lastPhotos), history: Boolean(historyIds) });
  };
  window.addEventListener('resize', paintArrowDrill);
}
