'use strict';

const arrowTopic = { figure: null, sequence: [], index: -1, closeUp: false, hideEnglish: false, resume: null };
const arrowLibraryChapters = [];
let arrowLibraryFilter = null;
let arrowLibraryUnfilteredOpen = null;

function arrowLibraryMatches() {
  const { regions } = window.medlexArrowTopic;
  const figures = window.medlexYhzFigures;
  const region = $('arrow-region').value;
  const query = $('arrow-query').value.trim().toLowerCase();
  const pageQuery = /^(?:p\.?\s*|第\s*)(\d+)\s*页?$/.exec(query) || /^(\d+)\s*页$/.exec(query);
  const figureQuery = query.replace(/^(?:图|fig(?:ure)?\.?)[\s]*/, '');
  return figures.filter(figure =>
    (region === '' || Number(region) === figure.region) &&
    (pageQuery ? figure.page === Number(pageQuery[1]) :
      (!query || figure.plate.toLowerCase() === figureQuery ||
        [figure.title, regions[figure.region]].some(text => text.toLowerCase().includes(query)) ||
        figure.points.some(point => point.cn.includes(query) || point.check.toLowerCase().includes(query)))));
}

function renderArrowLibrary() {
  const region = $('arrow-region').value;
  const query = $('arrow-query').value.trim().toLowerCase();
  const filter = region + '\t' + query;
  if (filter === arrowLibraryFilter) return;
  arrowLibraryFilter = filter;
  const filtered = Boolean(region || query);
  if (filtered && !arrowLibraryUnfilteredOpen) {
    arrowLibraryUnfilteredOpen = arrowLibraryChapters.map(chapter => chapter.details.open);
  }
  const matches = arrowLibraryMatches();
  $('arrow-topic-count').textContent = matches.length ? matches.length + ' 张图' : '没有符合条件的标本图。';
  const matchedIds = new Set(matches.map(figure => figure.id));
  arrowLibraryChapters.forEach(({ details, count, buttons }, index) => {
    let visible = 0;
    buttons.forEach((button, id) => {
      button.hidden = !matchedIds.has(id);
      if (!button.hidden) visible++;
    });
    count.textContent = visible + ' 张图';
    details.hidden = !visible;
    if (filtered) details.open = Boolean(visible);
    else if (arrowLibraryUnfilteredOpen) details.open = arrowLibraryUnfilteredOpen[index];
  });
  if (!filtered) arrowLibraryUnfilteredOpen = null;
}

function buildArrowLibraryChapters() {
  const { regions } = window.medlexArrowTopic;
  const list = $('arrow-topic-list');
  regions.forEach((name, index) => {
    const details = document.createElement('details');
    details.className = 'arrow-library-chapter';
    const summary = document.createElement('summary');
    const title = document.createElement('strong');
    title.textContent = '第 ' + (index + 1) + ' 章 · ' + name;
    const count = document.createElement('span');
    count.className = 'muted';
    summary.append(title, count);
    const figures = document.createElement('div');
    figures.className = 'practice-list arrow-library-chapter-figures';
    details.append(summary, figures);
    list.appendChild(details);
    arrowLibraryChapters.push({ details, count, figures, buttons: new Map() });
  });
  window.medlexYhzFigures.forEach(figure => {
    const button = document.createElement('button');
    const title = document.createElement('strong');
    const info = document.createElement('span');
    button.type = 'button';
    button.dataset.arrowFigure = figure.id;
    title.textContent = '图 ' + figure.plate + ' · ' + figure.title;
    info.textContent = 'PDF 第 ' + figure.page + ' 页 · ' + figure.points.filter(point => point.at).length + ' 处可点';
    button.append(title, info);
    const chapter = arrowLibraryChapters[figure.region];
    chapter.buttons.set(figure.id, button);
    chapter.figures.appendChild(button);
  });
}

function openArrowFigure(figure, matches, resume = null) {
  arrowTopic.figure = figure;
  arrowTopic.sequence = matches.length > 1 || (resume && resume.references) ? matches :
    figure.supplemental ? [figure] : window.medlexYhzFigures.filter(card => card.region === figure.region);
  arrowTopic.resume = resume;
  const select = $('arrow-figure-select');
  select.textContent = '';
  arrowTopic.sequence.forEach(card => select.add(new Option('图 ' + card.plate + ' · ' + card.title, String(card.id))));
  go('arrow-study');
}

function showNearbyArrowFigure(index) {
  const figure = arrowTopic.sequence[index];
  if (!figure || arrowTopic.figure === figure) return;
  stopSpeech();
  arrowTopic.figure = figure;
  if (arrowTopic.resume) {
    const ref = arrowTopic.resume.references && arrowTopic.resume.references.get(figure.id);
    arrowTopic.resume = Object.assign({}, arrowTopic.resume, {
      index: ref ? ref.index : null,
      hideEnglish: arrowTopic.hideEnglish
    });
  }
  renderArrowFigure();
  window.scrollTo(0, 0);
}

function scrollBelowArrowHeader(element) {
  const y = window.pageYOffset + element.getBoundingClientRect().top - $('arrow-study-top').offsetHeight - 8;
  window.scrollTo(0, Math.max(0, y));
}

function renderArrowFigure() {
  const figure = arrowTopic.figure;
  const resume = arrowTopic.resume;
  $('arrow-study-library').hidden = Boolean(resume);
  const fromWords = resume && resume.source === 'arrow-words';
  $('arrow-study-words').hidden = !fromWords;
  $('arrow-study-results').hidden = !resume || fromWords;
  $('arrow-figure-select').value = String(figure.id);
  $('arrow-figure-prev').disabled = figure === arrowTopic.sequence[0];
  $('arrow-figure-next').disabled = figure === arrowTopic.sequence[arrowTopic.sequence.length - 1];
  $('arrow-figure-title').textContent = figure.title;
  const source = $('arrow-figure-source');
  source.hidden = !figure.page && !figure.supplemental;
  source.textContent = figure.supplemental ? '补充题图' : figure.page ? '图 ' + figure.plate + ' · PDF 第 ' + figure.page + ' 页' : '';
  $('arrow-picture-error').hidden = true;
  $('arrow-details').hidden = true;
  $('arrow-directory').open = false;
  arrowTopic.index = -1;
  const image = $('arrow-full');
  image.alt = figure.title + '标本图';
  const folder = figure.supplemental ? 'exam-figures/' : figure.page ? 'yhz-figures/' : 'figures/';
  const path = 'arrow-topic/' + folder + figure.image;
  if (image.getAttribute('src') !== path) image.src = path;
  $('arrow-picture').setAttribute('aria-busy', String(!image.complete));
  const pins = [];
  const choices = figure.points.map((point, index) => {
    if (point.at) {
      const marker = document.createElement('span');
      marker.className = point.number !== null && !point.path.length ? 'arrow-pin arrow-pin-number' : 'arrow-pin';
      marker.dataset.arrowMarker = index;
      marker.style.left = (point.at[0] * 100) + '%';
      marker.style.top = (point.at[1] * 100) + '%';
      pins.push(marker);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.dataset.arrowChoice = index;
    button.textContent = point.number === null ? point.label : point.number + ' · ' + point.label;
    if (!point.at) button.textContent += '（文字讲解）';
    return button;
  });
  $('arrow-pins').textContent = '';
  $('arrow-choices').textContent = '';
  pins.forEach(pin => $('arrow-pins').appendChild(pin));
  choices.forEach(choice => $('arrow-choices').appendChild(choice));
  $('arrow-directory-count').textContent = pins.length + ' 处';
  if (resume && Number.isInteger(resume.index)) requestAnimationFrame(() => {
    if (current !== 'arrow-study' || arrowTopic.resume !== resume) return;
    arrowTopic.hideEnglish = Boolean(resume.hideEnglish);
    selectArrow(resume.index);
  });
}

function arrowSegmentDistance(x, y, a, b, width, height) {
  const ax = a[0] * width;
  const ay = a[1] * height;
  const dx = b[0] * width - ax;
  const dy = b[1] * height - ay;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

function arrowHit(event) {
  const image = $('arrow-full');
  const box = image.getBoundingClientRect();
  if (!image.complete || !image.naturalWidth || !box.width || !box.height) return -1;
  const x = event.clientX - box.left;
  const y = event.clientY - box.top;
  let target = -1;
  let best = 13;
  for (const [index, point] of arrowTopic.figure.points.entries()) {
    if (!point.at) continue;
    const distance = Math.hypot(x - point.at[0] * box.width, y - point.at[1] * box.height);
    if (distance < best) {
      target = index;
      best = distance;
    }
  }
  if (target >= 0) return target;
  best = 8;
  for (const [index, point] of arrowTopic.figure.points.entries()) {
    for (let i = 1; i < point.path.length; i++) {
      const distance = arrowSegmentDistance(x, y, point.path[i - 1], point.path[i], box.width, box.height);
      if (distance < best) {
        target = index;
        best = distance;
      }
    }
  }
  return target;
}

function currentArrow() {
  return arrowTopic.figure && arrowTopic.figure.points[arrowTopic.index];
}

function drawArrowCrop() {
  const point = currentArrow();
  const image = $('arrow-full');
  const canvas = $('arrow-canvas');
  const status = $('arrow-crop-status');
  if (!point || !point.at || $('arrow-details').hidden) return;
  if (!image.complete || !image.naturalWidth) {
    canvas.hidden = true;
    status.hidden = false;
    status.textContent = image.complete ? '局部图未能加载。请先看文字讲解。' : '正在打开局部图…';
    return;
  }
  const frame = $('arrow-crop-frame');
  const w = frame.clientWidth;
  const h = frame.clientHeight;
  if (!w || !h) return;
  const iw = image.naturalWidth;
  const ih = image.naturalHeight;
  const zoom = arrowTopic.closeUp ? .18 : .34;
  const width = Math.min(iw, ih * w / h, Math.min(iw, ih) * zoom * Math.max(1, w / h));
  const height = width * h / w;
  const x = point.at[0] * iw;
  const y = point.at[1] * ih;
  const left = Math.max(0, Math.min(iw - width, x - width / 2));
  const top = Math.max(0, Math.min(ih - height, y - height / 2));
  const density = Math.min(devicePixelRatio || 1, 3);
  canvas.width = Math.round(w * density);
  canvas.height = Math.round(h * density);
  const context = canvas.getContext('2d');
  context.scale(canvas.width / w, canvas.height / h);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, left, top, width, height, 0, 0, w, h);
  context.beginPath();
  context.arc((x - left) * w / width, (y - top) * h / height, arrowTopic.closeUp ? 15 : 11, 0, 2 * Math.PI);
  context.lineWidth = 4;
  context.strokeStyle = '#231c33';
  context.stroke();
  context.lineWidth = 2;
  context.strokeStyle = '#ffdc60';
  context.stroke();
  canvas.hidden = false;
  status.hidden = true;
}

function setArrowZoom(closeUp) {
  arrowTopic.closeUp = closeUp;
  $('arrow-magnify').setAttribute('aria-pressed', String(closeUp));
  $('arrow-magnify').textContent = closeUp ? '缩回一点' : '再放大';
  drawArrowCrop();
}

function showArrowAnswer() {
  const unverified = Boolean(currentArrow().unverified);
  $('arrow-answer').hidden = !unverified && arrowTopic.hideEnglish;
  $('arrow-explanation').hidden = !unverified && arrowTopic.hideEnglish;
  $('arrow-unverified').hidden = !unverified;
  $('arrow-spell-head').hidden = unverified;
  $('arrow-spell-form').hidden = unverified;
  $('arrow-speak').hidden = unverified;
  $('arrow-reveal').setAttribute('aria-pressed', String(arrowTopic.hideEnglish));
  $('arrow-reveal').textContent = arrowTopic.hideEnglish ? '显示英文和讲解' : '遮住英文';
}

function resetArrowFeedback() {
  $('arrow-feedback').textContent = '';
  $('arrow-feedback').className = '';
  $('arrow-input').removeAttribute('aria-invalid');
}

function selectArrow(index) {
  const points = arrowTopic.figure.points;
  if (index < 0 || index >= points.length) return;
  stopSpeech();
  arrowTopic.index = index;
  const point = points[index];
  const article = $('arrow-details');
  $('arrow-name').textContent = point.label;
  $('arrow-position').textContent = (index + 1) + ' / ' + points.length;
  ['find', 'compare', 'side'].forEach(key => {
    const item = $('arrow-' + key);
    item.textContent = point[key];
    item.hidden = !point[key];
    item.previousElementSibling.hidden = item.hidden;
  });
  $('arrow-English').textContent = point.en;
  const sourceCount = arrowPracticeRepeatCount(arrowExamHistoryId({ figure: arrowTopic.figure.id, index }));
  const repeatNote = $('arrow-repeat-note');
  repeatNote.hidden = sourceCount < 2;
  repeatNote.textContent = sourceCount > 1 ? '这道题在 ' + sourceCount + ' 份资料里出现过。' : '';
  $('arrow-aliases').textContent = point.aliases.length ? '也可写 ' + point.aliases.join(' ／ ') : '';
  $('arrow-aliases').hidden = !point.aliases.length;
  renderArrowWordParts(point);
  $('arrow-crop-figure').hidden = !point.at;
  $('arrow-canvas').setAttribute('aria-label', point.cn + '的放大局部，黄色圈标出落点');
  $('arrow-input').value = '';
  resetArrowFeedback();
  $('arrow-prev').disabled = index === 0;
  $('arrow-next').disabled = index === points.length - 1;
  document.querySelectorAll('[data-arrow-marker]').forEach(marker => {
    marker.classList.toggle('arrow-pin-active', Number(marker.dataset.arrowMarker) === index);
  });
  article.hidden = false;
  showArrowAnswer();
  setArrowZoom(false);
  $('arrow-name').focus({ preventScroll: true });
  scrollBelowArrowHeader(article);
}

function scoreArrowAnswer(value, key) {
  const normalize = value => value.normalize('NFKC').toLowerCase()
    .replace(/\(\s*(?:cn|cranial nerve)\s+[ivx0-9]+\s*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').replace(/\bthe\b/g, ' ').trim().replace(/\s+/g, ' ');
  const answer = normalize(value);
  if (!answer) return 'blank';
  const accepted = key.split(' / ').map(normalize);
  if (accepted.includes(answer)) return 'correct';
  const stripDirection = phrase => phrase
    .replace(/\b(left|right|medial|lateral|anterior|posterior|proximal|distal|superior|inferior|internal|external|upper|lower|middle)\b/g, ' ')
    .trim().replace(/\s+/g, ' ');
  return accepted.some(phrase => stripDirection(phrase) === stripDirection(answer)) ? 'direction' : 'incorrect';
}

function gradeArrow(event) {
  event.preventDefault();
  if (currentArrow().unverified) return;
  const input = $('arrow-input');
  const rating = scoreArrowAnswer(input.value, currentArrow().check);
  if (rating === 'blank') return;
  const correct = rating === 'correct';
  const feedback = $('arrow-feedback');
  input.setAttribute('aria-invalid', String(!correct));
  feedback.className = correct ? 'arrow-correct' : 'arrow-retry';
  feedback.textContent = correct ? '拼写正确。' : rating === 'direction' ? '检查方向或侧别。' : '检查拼写或结构名称。';
}

function bindArrowTopic() {
  window.medlexArrowTopic.regions.forEach((name, i) => $('arrow-region').add(new Option((i + 1) + '. ' + name, String(i))));
  buildArrowLibraryChapters();
  $('arrow-region').onchange = $('arrow-query').oninput = renderArrowLibrary;
  $('arrow-topic-list').onclick = event => {
    const button = event.target.closest('[data-arrow-figure]');
    if (!button) return;
    const matches = arrowLibraryMatches();
    const figure = matches.find(card => card.id === Number(button.dataset.arrowFigure));
    if (figure) openArrowFigure(figure, matches);
  };
  const selector = $('arrow-figure-select');
  selector.onchange = () => showNearbyArrowFigure(selector.selectedIndex);
  $('arrow-figure-prev').onclick = () => showNearbyArrowFigure(selector.selectedIndex - 1);
  $('arrow-figure-next').onclick = () => showNearbyArrowFigure(selector.selectedIndex + 1);
  $('arrow-picture').onclick = event => selectArrow(arrowHit(event));
  $('arrow-choices').onclick = event => {
    const button = event.target.closest('[data-arrow-choice]');
    if (button) selectArrow(Number(button.dataset.arrowChoice));
  };
  $('arrow-full').onload = () => {
    $('arrow-picture').setAttribute('aria-busy', 'false');
    drawArrowCrop();
  };
  $('arrow-full').onerror = () => {
    $('arrow-picture').setAttribute('aria-busy', 'false');
    $('arrow-picture-error').hidden = false;
    drawArrowCrop();
  };
  $('arrow-back-picture').onclick = () => {
    $('arrow-directory').querySelector('summary').focus({ preventScroll: true });
    scrollBelowArrowHeader($('arrow-picture'));
  };
  $('arrow-magnify').onclick = () => setArrowZoom(!arrowTopic.closeUp);
  $('arrow-reveal').onclick = () => {
    arrowTopic.hideEnglish = !arrowTopic.hideEnglish;
    showArrowAnswer();
  };
  $('arrow-speak').onclick = () => speak(currentArrow().en, false);
  $('arrow-prev').onclick = () => selectArrow(arrowTopic.index - 1);
  $('arrow-next').onclick = () => selectArrow(arrowTopic.index + 1);
  $('arrow-input').oninput = resetArrowFeedback;
  $('arrow-spell-form').onsubmit = gradeArrow;
  if ('ResizeObserver' in window) new ResizeObserver(drawArrowCrop).observe($('arrow-crop-frame'));
  else window.addEventListener('resize', drawArrowCrop);
}
