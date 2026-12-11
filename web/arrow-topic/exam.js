'use strict';

const arrowExam = { session: null, result: null, timer: null, active: null, photos: new Map() };

function renderArrowExamSetup() {
  const count = $('arrow-exam-regions').querySelectorAll('input:checked').length;
  $('arrow-exam-start').disabled = !count;
  $('arrow-exam-start').textContent = count ? '开始答题 · ' + count * 2 + ' 题' : '请选择板块';
  $('arrow-exam-resume').hidden = !arrowExam.session || arrowExam.session.done;
  $('arrow-exam-last').hidden = !arrowExam.result;
}

function chooseArrowExamRegions(test) {
  $('arrow-exam-regions').querySelectorAll('input').forEach((input, index) => { input.checked = test(index); });
  renderArrowExamSetup();
}

function createArrowExam() {
  const figures = window.medlexYhzFigures;
  const bank = window.medlexYhzExam;
  const byFigure = new Map();
  for (const question of bank) {
    if (!byFigure.has(question.figure)) byFigure.set(question.figure, []);
    byFigure.get(question.figure).push(question);
  }
  const queue = [];
  $('arrow-exam-regions').querySelectorAll('input:checked').forEach(input => {
    const region = Number(input.value);
    const pool = figures.filter(figure => figure.region === region && byFigure.has(figure.id));
    const usedNames = new Set();
    for (const figure of shuffled(pool).slice(0, 2)) {
      const questions = byFigure.get(figure.id);
      const unused = questions.filter(q => !usedNames.has(figure.points[q.index].cn));
      const pick = shuffled(unused.length ? unused : questions)[0];
      const target = figure.points[pick.index];
      usedNames.add(target.cn);
      queue.push({ figure, target, mark: pick, draft: '', answer: '', deadline: 0, outcome: null, reason: '' });
    }
  });
  if (!queue.length) return;
  stopArrowExamTimer();
  arrowExam.active = null;
  arrowExam.photos.clear();
  arrowExam.session = { queue, index: 0, limit: Number($('arrow-exam-limit').value) * 1000, done: false };
  go('arrow-exam');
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

function getArrowExamPhoto(name) {
  if (!arrowExam.photos.has(name)) {
    const image = new Image();
    const ready = new Promise(resolve => {
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = 'arrow-topic/exam-figures/' + name + '.webp';
    });
    arrowExam.photos.set(name, ready);
  }
  return arrowExam.photos.get(name);
}

function paintArrowExam() {
  const active = arrowExam.active;
  const photo = active && active.image;
  if (!photo || !arrowExamIsVisible()) return false;
  const box = $('arrow-exam-image');
  const canvas = $('arrow-exam-canvas');
  const w = box.clientWidth;
  const h = box.clientHeight;
  if (!w || !h) return false;
  const ratio = Math.min(w / photo.naturalWidth, h / photo.naturalHeight);
  const width = photo.naturalWidth * ratio;
  const height = photo.naturalHeight * ratio;
  const left = (w - width) / 2;
  const top = (h - height) / 2;
  const [rx, ry] = active.question.mark.at;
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
  if (arrowExam.active && arrowExam.active.question === question) {
    resumeArrowExamClock();
    return;
  }
  const active = { question, image: null };
  arrowExam.active = active;
  $('arrow-exam-position').textContent = (session.index + 1) + ' / ' + session.queue.length;
  $('arrow-exam-region-name').textContent = window.medlexArrowTopic.regions[question.figure.region];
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
  getArrowExamPhoto(question.mark.photo).then(photo => {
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
  const next = session.queue[session.index + 1];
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
    arrowExam.result = arrowExam.session.queue;
    routeScroll.delete('arrow-exam-results');
    $('arrow-exam-answer').blur();
    go('arrow-exam-results', true);
    return;
  }
  renderArrowExam();
}

function renderArrowExamResults() {
  const results = arrowExam.result;
  const correct = results.filter(question => question.outcome === 'correct').length;
  const unanswered = results.filter(question => !question.answer).length;
  $('arrow-exam-score').textContent = correct + ' / ' + results.length + ' 题答对 · ' +
    (results.length - correct - unanswered) + ' 题答错 · ' + unanswered + ' 题未作答';
  const list = $('arrow-exam-results-list');
  list.textContent = '';
  results.forEach((question, index) => {
    const right = question.outcome === 'correct';
    const caption = right ? '正确' : !question.answer ? '未作答' :
      question.outcome === 'direction' ? '方向或侧别有误' : '需复习';
    const card = document.createElement('details');
    card.className = 'arrow-exam-result';
    card.open = !right;
    card.innerHTML = '<summary><span>第 ' + (index + 1) + ' 题 · ' +
      escapeHtml(window.medlexArrowTopic.regions[question.figure.region]) + '</span><strong class="' +
      (right ? 'arrow-correct' : 'arrow-retry') + '">' + caption + '</strong></summary>' +
      '<p>你的答案 <span lang="en">' + (question.answer ? escapeHtml(question.answer) : '—') + '</span>' +
      (question.reason === 'time' ? ' <small>时间到</small>' : '') + '</p>' +
      '<p>正确答案 <strong lang="en">' + escapeHtml(question.target.en) + '</strong> · ' +
      escapeHtml(question.target.cn) + '</p>' +
      '<button type="button" class="secondary" data-arrow-exam-review="' + index + '">回到对应箭头</button>';
    list.appendChild(card);
  });
}

function bindArrowExam() {
  const checks = $('arrow-exam-regions');
  window.medlexArrowTopic.regions.forEach((name, index) => {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = index;
    box.checked = true;
    label.append(box, document.createTextNode(name));
    checks.appendChild(label);
  });
  checks.onchange = renderArrowExamSetup;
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
  $('arrow-exam-results-list').onclick = event => {
    const button = event.target.closest('[data-arrow-exam-review]');
    if (!button) return;
    const question = arrowExam.result[Number(button.dataset.arrowExamReview)];
    openArrowFigure(question.figure, [], { index: question.mark.index });
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopArrowExamTimer();
    else if (current === 'arrow-exam') resumeArrowExamClock();
  });
  window.addEventListener('resize', paintArrowExam);
}
