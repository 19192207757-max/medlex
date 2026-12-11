'use strict';

const arrowExam = { session: null, result: null, timer: null, active: null, photos: new Map() };
const arrowPracticeFigures = window.medlexYhzFigures.concat(window.medlexSupplementFigures);
const arrowPracticeAllMarks = window.medlexYhzExam.concat(window.medlexSupplementExam);
const arrowPracticeDedup = window.medlexPracticeDedup;
const arrowPracticeMarks = arrowPracticeAllMarks.filter(mark => !arrowPracticeDedup.aliases[arrowExamHistoryId(mark)]);
const arrowPracticeFigureById = new Map(arrowPracticeFigures.map(figure => [figure.id, figure]));
const arrowExamRegions = buildArrowExamRegions();

function arrowExamHistoryId(mark) {
  return mark.figure + ':' + mark.index;
}

function arrowPracticePhotoFamily(photo) {
  return arrowPracticeDedup.photos[photo] || photo;
}

function arrowPracticeRepeatCount(id) {
  return arrowPracticeDedup.repeats[canonicalArrowExamId(id)] || 1;
}

function buildArrowExamRegions() {
  const regions = window.medlexArrowTopic.regions.map((name, index) => ({
    index, name, capacity: 0, figures: new Map()
  }));
  for (const mark of arrowPracticeMarks) {
    const figure = arrowPracticeFigureById.get(mark.figure);
    const region = regions[figure.region];
    const key = figure.id + ':' + mark.photo;
    if (!region.figures.has(key)) {
      region.figures.set(key, { figure, family: arrowPracticePhotoFamily(mark.photo), marks: [] });
    }
    region.figures.get(key).marks.push(mark);
    region.capacity++;
  }
  return regions;
}

function arrowExamSourceRegions() {
  const source = $('arrow-exam-source').value;
  if (source === 'mixed') return arrowExamRegions;
  const supplemental = source === 'supplement';
  return arrowExamRegions.map(region => {
    const figures = new Map();
    let capacity = 0;
    region.figures.forEach((entry, id) => {
      if (Boolean(entry.figure.supplemental) !== supplemental) return;
      figures.set(id, entry);
      capacity += entry.marks.length;
    });
    return Object.assign({}, region, { figures, capacity });
  });
}

function distributeArrowExamTotal(total, regions) {
  const counts = new Map(regions.map(region => [region.index, 0]));
  const order = shuffled(regions);
  while (total > 0) {
    for (const region of order) {
      if (counts.get(region.index) >= region.capacity) continue;
      counts.set(region.index, counts.get(region.index) + 1);
      if (--total === 0) break;
    }
  }
  return regions.map(region => ({ region, count: counts.get(region.index) }));
}

function arrowExamPlan(sourceRegions = arrowExamSourceRegions()) {
  const regions = sourceRegions.filter(region => region.checkbox.checked && region.capacity);
  if (!regions.length) return { total: 0, error: '请选择板块。' };
  const mode = $('arrow-exam-quantity-mode').value;
  const totalCapacity = regions.reduce((sum, region) => sum + region.capacity, 0);
  if (mode === 'total') {
    const total = $('arrow-exam-total-count').valueAsNumber;
    if (!Number.isInteger(total) || total < 1 || total > totalCapacity) {
      return { total: 0, error: '请输入 1 到 ' + totalCapacity + ' 之间的整数。' };
    }
    return { total, regions, hint: '共可抽 ' + totalCapacity + ' 题，会尽量均分到所选板块。' };
  }
  const uniform = $('arrow-exam-uniform-count').valueAsNumber;
  const allocation = regions.map(region => ({ region, count: mode === 'custom' ? region.quota.valueAsNumber : uniform }));
  for (const { region, count } of allocation) {
    if (!Number.isInteger(count) || count < 1 || count > region.capacity) {
      const min = Math.min(...regions.map(item => item.capacity));
      const error = mode === 'custom' ? region.name + '可设 1 到 ' + region.capacity + ' 题。' :
        '所选板块的统一题量可设 1 到 ' + min + ' 题。';
      return { total: 0, error };
    }
  }
  return { total: allocation.reduce((sum, item) => sum + item.count, 0), allocation };
}

function renderArrowExamSetup() {
  renderArrowExamHistoryCount('arrow-exam-history-setup-count');
  const mode = $('arrow-exam-quantity-mode').value;
  const sourceRegions = arrowExamSourceRegions();
  const regions = sourceRegions.filter(region => region.checkbox.checked && region.capacity);
  $('arrow-exam-uniform-row').hidden = mode !== 'uniform';
  $('arrow-exam-total-row').hidden = mode !== 'total';
  $('arrow-exam-custom-counts').hidden = mode !== 'custom';
  $('arrow-exam-uniform-count').max = regions.length ? Math.min(...regions.map(region => region.capacity)) : 0;
  $('arrow-exam-total-count').max = regions.reduce((sum, region) => sum + region.capacity, 0);
  for (const region of sourceRegions) {
    region.checkbox.disabled = !region.capacity;
    region.quota.max = String(region.capacity);
    region.quota.parentElement.hidden = !region.checkbox.checked || !region.capacity;
  }
  const plan = arrowExamPlan(sourceRegions);
  const status = $('arrow-exam-quota-status');
  status.textContent = plan.error || plan.hint || '';
  status.hidden = !status.textContent;
  status.classList.toggle('arrow-quota-error', Boolean(plan.error));
  $('arrow-exam-start').disabled = !plan.total;
  $('arrow-exam-start').textContent = plan.total ? '开始答题 · ' + plan.total + ' 题' : '开始答题';
  $('arrow-exam-resume').hidden = !arrowExam.session || arrowExam.session.done;
  $('arrow-exam-last').hidden = !arrowExam.result;
}

function chooseArrowExamRegions(test) {
  arrowExamRegions.forEach(region => { region.checkbox.checked = test(region.index); });
  renderArrowExamSetup();
}

function newArrowExamQuestion(figure, mark) {
  return { figure, target: figure.points[mark.index], mark, draft: '', answer: '', deadline: 0, outcome: null, reason: '' };
}

function drawArrowExamQuestions(region, count, photoCounts = new Map(), preferRepeated = false) {
  const questions = [];
  const usedNames = new Set();
  const repetition = mark => arrowPracticeRepeatCount(arrowExamHistoryId(mark));
  const entries = shuffled(Array.from(region.figures.values())).map(({ figure, family, marks }) => {
    const pool = shuffled(marks);
    if (preferRepeated) pool.sort((first, second) => repetition(second) - repetition(first));
    return { figure, family, marks: pool };
  });
  const usage = entry => photoCounts.get(entry.family) || 0;
  let previousSource = null;
  while (questions.length < count && entries.length) {
    const minUsage = Math.min(...entries.map(usage));
    const leastSeen = entries.filter(entry => usage(entry) === minUsage);
    const otherSource = leastSeen.filter(entry => Boolean(entry.figure.supplemental) !== previousSource);
    let candidates = leastSeen;
    if (preferRepeated) {
      const mostRepeated = Math.max(...candidates.map(entry => repetition(entry.marks[0])));
      candidates = candidates.filter(entry => repetition(entry.marks[0]) === mostRepeated);
    }
    const entry = candidates.find(item => otherSource.includes(item)) || candidates[0];
    entries.splice(entries.indexOf(entry), 1);
    const { figure, family, marks } = entry;
    const unused = marks.findIndex(mark => !usedNames.has(figure.points[mark.index].cn));
    const [mark] = marks.splice(preferRepeated || unused < 0 ? 0 : unused, 1);
    const question = newArrowExamQuestion(figure, mark);
    usedNames.add(question.target.cn);
    questions.push(question);
    photoCounts.set(family, minUsage + 1);
    previousSource = Boolean(figure.supplemental);
    if (marks.length) entries.push(entry);
  }
  return questions;
}

function createArrowExam() {
  const plan = arrowExamPlan();
  if (!plan.total) return;
  const allocation = plan.allocation || distributeArrowExamTotal(plan.total, plan.regions);
  const photoCounts = new Map();
  const preferRepeated = $('arrow-exam-priority').value === 'repeated';
  const queue = [].concat(...allocation.map(({ region, count }) => drawArrowExamQuestions(region, count, photoCounts, preferRepeated)));
  startArrowExam(queue, Number($('arrow-exam-limit').value) * 1000);
}

function startArrowExam(queue, limit, { retry = false, history = false } = {}) {
  stopArrowExamTimer();
  arrowExam.active = null;
  arrowExam.photos.clear();
  arrowExam.session = { queue, index: 0, limit, retry, history, done: false };
  $('arrow-exam-results-list').textContent = '';
  go('arrow-exam', retry);
}

function missedArrowExamQuestions() {
  return arrowExam.result.queue.filter(question => question.outcome !== 'correct' && !question.removedFromHistory);
}

function retryArrowExam() {
  if (current !== 'arrow-exam-results') return;
  const queue = missedArrowExamQuestions().map(({ figure, mark }) => newArrowExamQuestion(figure, mark));
  if (queue.length) startArrowExam(queue, arrowExam.result.limit, { retry: true, history: arrowExam.result.history });
}

function stopArrowExamTimer() {
  clearTimeout(arrowExam.timer);
  arrowExam.timer = null;
}

function arrowExamIsVisible() {
  return current === 'arrow-exam' && location.hash === '#arrow-exam' && !document.hidden;
}

function arrowExamQuestion() {
  const session = arrowExam.session;
  return session && !session.done ? session.queue[session.index] : null;
}

function loadArrowQuestionPhoto(name) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = 'arrow-topic/exam-figures/' + name + '.webp';
  });
}

function getArrowExamPhoto(name) {
  if (!arrowExam.photos.has(name)) arrowExam.photos.set(name, loadArrowQuestionPhoto(name));
  return arrowExam.photos.get(name);
}

function paintArrowQuestionPhoto(canvas, box, photo, at, zoom = 1) {
  const w = box.clientWidth;
  const h = box.clientHeight;
  if (!w || !h) return false;
  const ratio = Math.min(w / photo.naturalWidth, h / photo.naturalHeight) * zoom;
  const width = photo.naturalWidth * ratio;
  const height = photo.naturalHeight * ratio;
  const [rx, ry] = at;
  const offset = (viewport, size, anchor) => size <= viewport ? (viewport - size) / 2 :
    Math.min(0, Math.max(viewport - size, viewport / 2 - anchor * size));
  const left = offset(w, width, rx);
  const top = offset(h, height, ry);
  const x = left + rx * width;
  const y = top + ry * height;
  const dx = x + 40 <= w - 6 ? 34 : -34;
  const dy = y >= 43 ? -29 : 29;
  const direction = Math.atan2(dy, dx);
  const density = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(w * density);
  canvas.height = Math.round(h * density);
  const context = canvas.getContext('2d');
  context.scale(canvas.width / w, canvas.height / h);
  context.imageSmoothingQuality = 'high';
  context.drawImage(photo, left, top, width, height);
  context.translate(x, y);
  context.rotate(direction);
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(12, -7);
  context.lineTo(12, -2.5);
  context.lineTo(43, -2.5);
  context.lineTo(43, 2.5);
  context.lineTo(12, 2.5);
  context.lineTo(12, 7);
  context.closePath();
  context.lineJoin = 'round';
  context.fillStyle = '#ffe052';
  context.strokeStyle = '#241c38';
  context.lineWidth = 2;
  context.stroke();
  context.fill();
  canvas.hidden = false;
  return true;
}

function paintArrowExam() {
  const active = arrowExam.active;
  if (!active || !active.image || !arrowExamIsVisible()) return false;
  if (!paintArrowQuestionPhoto($('arrow-exam-canvas'), $('arrow-exam-image'), active.image, active.question.mark.at)) return false;
  $('arrow-exam-load').hidden = true;
  return true;
}

function showArrowExamClock(remaining) {
  const clock = $('arrow-exam-clock');
  clock.textContent = Math.ceil(remaining / 1000) + ' 秒';
  clock.classList.toggle('arrow-exam-urgent', remaining <= 5000);
  $('arrow-exam-progress').value = remaining;
}

function stepArrowExamClock() {
  stopArrowExamTimer();
  const question = arrowExamQuestion();
  if (!question || !question.deadline || !arrowExamIsVisible()) return;
  const remaining = Math.max(0, question.deadline - Date.now());
  showArrowExamClock(remaining);
  if (!remaining) {
    submitArrowExamQuestion('time');
    return;
  }
  arrowExam.timer = setTimeout(stepArrowExamClock, Math.min(remaining, 125));
}

function resumeArrowExamClock() {
  const active = arrowExam.active;
  if (!active || active.question !== arrowExamQuestion() || !paintArrowExam()) return;
  const question = active.question;
  if (!question.deadline) question.deadline = Date.now() + arrowExam.session.limit;
  $('arrow-exam-answer').readOnly = false;
  $('arrow-exam-next').disabled = false;
  stepArrowExamClock();
}

function renderArrowExam() {
  const session = arrowExam.session;
  const question = arrowExamQuestion();
  if (!question) return;
  $('arrow-exam-heading').textContent = session.history ? '历史错题重练' : session.retry ? '错题重练' : '限时识图';
  if (arrowExam.active && arrowExam.active.question === question) {
    resumeArrowExamClock();
    return;
  }
  const active = { question, image: null };
  arrowExam.active = active;
  const next = session.queue[session.index + 1];
  const currentPhoto = question.mark.photo;
  for (const name of arrowExam.photos.keys()) {
    if (name !== currentPhoto && (!next || name !== next.mark.photo)) arrowExam.photos.delete(name);
  }
  $('arrow-exam-position').textContent = (session.index + 1) + ' / ' + session.queue.length;
  $('arrow-exam-region-name').hidden = session.history;
  $('arrow-exam-region-name').textContent = session.history ? '' : window.medlexArrowTopic.regions[question.figure.region];
  $('arrow-exam-answer').value = question.draft;
  $('arrow-exam-answer').readOnly = true;
  $('arrow-exam-next').disabled = true;
  $('arrow-exam-next').textContent = session.index === session.queue.length - 1 ? '交卷看答案' : '下一题 →';
  $('arrow-exam-confirm').hidden = true;
  $('arrow-exam-canvas').hidden = true;
  const status = $('arrow-exam-load');
  status.hidden = false;
  status.textContent = '正在打开题图…';
  $('arrow-exam-progress').max = session.limit;
  showArrowExamClock(session.limit);
  getArrowExamPhoto(currentPhoto).then(photo => {
    if (active !== arrowExam.active || question !== arrowExamQuestion()) return;
    if (photo) {
      active.image = photo;
      resumeArrowExamClock();
    } else {
      status.textContent = '题图未能打开，可以跳过此题。';
      $('arrow-exam-next').disabled = false;
      $('arrow-exam-next').textContent = '跳过此题';
    }
  });
  if (next) getArrowExamPhoto(next.mark.photo);
}

function submitArrowExamQuestion(reason) {
  const question = arrowExamQuestion();
  if (!question) return;
  stopArrowExamTimer();
  question.answer = question.draft.trim();
  question.outcome = scoreArrowAnswer(question.answer, question.target.check);
  question.reason = reason;
  arrowExam.session.index++;
  arrowExam.active = null;
  if (arrowExam.session.index >= arrowExam.session.queue.length || reason === 'finish') {
    arrowExam.session.done = true;
    arrowExam.result = arrowExam.session;
    arrowExam.result.historyBatch = recordArrowExamResults(arrowExam.result);
    routeScroll.delete('arrow-exam-results');
    $('arrow-exam-answer').blur();
    go('arrow-exam-results', true);
    return;
  }
  renderArrowExam();
}

function renderArrowExamResults() {
  const results = arrowExam.result.queue;
  const retryCount = missedArrowExamQuestions().length;
  const correct = results.filter(question => question.outcome === 'correct').length;
  const unanswered = results.filter(question => arrowExamMissType(question) === 'blank').length;
  $('arrow-exam-results-heading').textContent = arrowExam.result.history ? '历史错题重练成绩' :
    arrowExam.result.retry ? '错题重练成绩' : '限时识图成绩';
  $('arrow-exam-results-back').textContent = arrowExam.result.history ? '← 历史错题' : '← 限时设置';
  $('arrow-exam-open-history').hidden = arrowExam.result.history;
  $('arrow-exam-records-current').hidden = !retryCount;
  $('arrow-exam-score').textContent = correct + ' / ' + results.length + ' 题答对 · ' +
    (results.length - correct - unanswered) + ' 题答错 · ' + unanswered + ' 题未作答';
  const retry = $('arrow-exam-retry');
  retry.hidden = !retryCount;
  retry.textContent = '重练错题和漏答题 · ' + retryCount + ' 题';
  const list = $('arrow-exam-results-list');
  list.textContent = '';
  results.forEach((question, index) => {
    const right = question.outcome === 'correct';
    const caption = right ? '正确' : question.removedFromHistory ? '已移出错题' : arrowExamMissType(question) === 'blank' ? '未作答' :
      question.outcome === 'direction' ? '方向或侧别有误' : '需复习';
    const card = document.createElement('details');
    card.className = 'arrow-exam-result';
    card.open = !right;
    const sourceCount = arrowPracticeRepeatCount(arrowExamHistoryId(question.mark));
    card.innerHTML = '<summary><span>第 ' + (index + 1) + ' 题 · ' +
      escapeHtml(window.medlexArrowTopic.regions[question.figure.region]) + '</span><strong class="' +
      (right ? 'arrow-correct' : 'arrow-retry') + '">' + caption + '</strong></summary>' +
      '<p>你的答案 <span lang="en">' + (question.answer ? escapeHtml(question.answer) : '—') + '</span>' +
      (question.reason === 'time' ? ' <small>时间到</small>' : '') + '</p>' +
      '<p>正确答案 <strong lang="en">' + escapeHtml(question.target.en) + '</strong> · ' +
      escapeHtml(question.target.cn) + '</p>' +
      (sourceCount > 1 ? '<p class="muted">这道题在 ' + sourceCount + ' 份资料里出现过。</p>' : '') +
      '<button type="button" class="secondary" data-arrow-exam-review="' + index + '">回到对应箭头</button>';
    list.appendChild(card);
  });
}

function bindArrowExam() {
  const checks = $('arrow-exam-regions');
  arrowExamRegions.forEach(region => {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = region.index;
    box.checked = true;
    region.checkbox = box;
    label.append(box, document.createTextNode(region.name));
    checks.appendChild(label);
    const quotaLabel = document.createElement('label');
    const quota = document.createElement('input');
    quota.type = 'number';
    quota.inputMode = 'numeric';
    quota.min = 1;
    quota.max = region.capacity;
    quota.step = 1;
    quota.value = 2;
    quota.dataset.arrowQuota = region.index;
    quotaLabel.append(document.createTextNode(region.name + '题数'), quota);
    $('arrow-exam-custom-counts').appendChild(quotaLabel);
    region.quota = quota;
  });
  checks.onchange = renderArrowExamSetup;
  $('arrow-exam-source').onchange = renderArrowExamSetup;
  $('arrow-exam-quantity-mode').onchange = renderArrowExamSetup;
  $('arrow-exam-uniform-count').oninput = renderArrowExamSetup;
  $('arrow-exam-total-count').oninput = renderArrowExamSetup;
  $('arrow-exam-custom-counts').oninput = renderArrowExamSetup;
  $('arrow-exam-all').onclick = () => chooseArrowExamRegions(() => true);
  $('arrow-exam-six').onclick = () => chooseArrowExamRegions(index => index < 6);
  $('arrow-exam-none').onclick = () => chooseArrowExamRegions(() => false);
  $('arrow-exam-config').onsubmit = event => {
    event.preventDefault();
    createArrowExam();
  };
  $('arrow-exam-answer').oninput = event => {
    const question = arrowExamQuestion();
    if (question) question.draft = event.target.value;
  };
  $('arrow-exam-submit').onsubmit = event => {
    event.preventDefault();
    if (!$('arrow-exam-next').disabled) submitArrowExamQuestion('next');
  };
  $('arrow-exam-end').onclick = () => { $('arrow-exam-confirm').hidden = false; };
  $('arrow-exam-continue').onclick = () => { $('arrow-exam-confirm').hidden = true; };
  $('arrow-exam-finalize').onclick = () => submitArrowExamQuestion('finish');
  $('arrow-exam-retry').onclick = retryArrowExam;
  $('arrow-exam-results-list').onclick = event => {
    const button = event.target.closest('[data-arrow-exam-review]');
    if (!button) return;
    const question = arrowExam.result.queue[Number(button.dataset.arrowExamReview)];
    openArrowFigure(question.figure, [], { index: question.mark.index });
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopArrowExamTimer();
    else if (current === 'arrow-exam') resumeArrowExamClock();
  });
  window.addEventListener('resize', paintArrowExam);
}
