'use strict';

const specimen = { loading: null, atlas: null, queue: [], index: -1, testing: false, revealed: true,
  view: 'term', termIndex: 0, termRevealed: false, termSide: 'cn' };
const specimenAssetPath = 'specimen-pack/';

function specimenCard() {
  return specimen.queue[specimen.index];
}

function loadSpecimenAtlas() {
  if (window.medlexSpecimenAtlas) return Promise.resolve(window.medlexSpecimenAtlas);
  if (!specimen.loading) {
    specimen.loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = specimenAssetPath + 'atlas.js';
      script.onload = () => window.medlexSpecimenAtlas ? resolve(window.medlexSpecimenAtlas) : reject();
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  return specimen.loading;
}

function specimenTermId(figure, index) {
  return 'specimen:' + figure.id + ':' + index;
}

function specimenStudyWords() {
  const atlas = window.medlexSpecimenAtlas;
  const entries = [];
  if (!atlas) return entries;
  atlas.figures.forEach(figure => figure.terms.forEach(([en, cn, , original, note], index) => {
    entries.push({ id: specimenTermId(figure, index), en, cn, note: note || '原图标注：' + original,
      chapter: atlas.regions[figure.region], figure });
  }));
  return entries;
}

function matchesSpecimenTerm(term, query) {
  return [term[0], term[1], term[3]].some(value => value.toLowerCase().includes(query));
}

function specimenMatches() {
  const region = $('specimen-region').value;
  const query = $('specimen-search').value.trim().toLowerCase();
  return specimen.atlas.figures.filter(figure => {
    if (region && figure.region !== Number(region)) return false;
    return !query || ('图 ' + figure.id + ' fig ' + figure.id + ' ' + figure.title).toLowerCase().includes(query) ||
      figure.terms.some(term => matchesSpecimenTerm(term, query));
  });
}

function specimenWordMatches() {
  const query = $('specimen-search').value.trim().toLowerCase();
  const seen = new Set();
  const pool = [];
  specimenMatches().forEach(figure => {
    const matchesFigure = !query || ('图 ' + figure.id + ' fig ' + figure.id + ' ' + figure.title).toLowerCase().includes(query);
    figure.terms.forEach((term, index) => {
      if (!matchesFigure && !matchesSpecimenTerm(term, query)) return;
      const key = term[0] + '|' + term[1];
      if (seen.has(key)) return;
      seen.add(key);
      pool.push(wordById.get(specimenTermId(figure, index)));
    });
  });
  return pool;
}

function updateSpecimenLibrary() {
  const figures = specimenMatches();
  const query = $('specimen-search').value.trim().toLowerCase();
  $('specimen-count').textContent = figures.length + ' 张图';
  $('specimen-start').disabled = !figures.some(figure => !figure.labelledOnly);
  $('specimen-words-cn').disabled = $('specimen-words-en').disabled = !figures.length;
  $('specimen-list').innerHTML = figures.map(figure => {
    const matches = query && figure.terms.filter(term => matchesSpecimenTerm(term, query));
    const sample = (matches && matches.length ? matches : figure.terms).slice(0, 4).map(term => term[1]).join(' · ');
    return '<button type="button" class="specimen-list-item" data-figure="' + escapeHtml(figure.id) + '">' +
      '<span class="specimen-number">' + escapeHtml(figure.id) + '</span><span><strong>' +
      escapeHtml(specimen.atlas.regions[figure.region]) + '</strong><span lang="' + (figure.labelledOnly ? 'zh-CN' : 'en') + '">' +
      escapeHtml(figure.title) + '</span><small>' + escapeHtml(sample) + '</small></span></button>';
  }).join('') || '<p class="empty">没有找到这项结构。</p>';
}

function renderSpecimenLibrary() {
  if (specimen.atlas) {
    updateSpecimenLibrary();
    return;
  }
  $('specimens-status').textContent = '正在加载标本图册…';
  loadSpecimenAtlas().then(atlas => {
    if (specimen.atlas) return;
    specimen.atlas = atlas;
    atlas.regions.forEach((region, index) => $('specimen-region').add(new Option(region, String(index))));
    const terms = new Set();
    atlas.figures.forEach(figure => figure.terms.forEach(term => terms.add(term[0] + '|' + term[1])));
    $('specimens-status').textContent = atlas.figures.length + ' 张图 · ' + terms.size + ' 组中英文术语';
    $('specimen-library').hidden = false;
    updateSpecimenLibrary();
  }).catch(() => { $('specimens-status').textContent = '请使用附带标本图册的 MEDLEX 专题版。'; });
}

function openSpecimen(queue, index, testing) {
  specimen.queue = queue;
  specimen.index = index;
  specimen.testing = testing;
  specimen.revealed = !testing;
  specimen.view = testing ? 'figure' : 'term';
  resetSpecimenTerm();
  go('specimen');
}

function resetSpecimenTerm() {
  const query = $('specimen-search').value.trim().toLowerCase();
  specimen.termIndex = Math.max(0, specimenCard().terms.findIndex(term => matchesSpecimenTerm(term, query)));
  specimen.termRevealed = false;
}

function specimenTermRow(figure, index, showAnswer, side) {
  const [en, zh, , original, note] = figure.terms[index];
  const chinese = '<strong lang="zh-CN">' + escapeHtml(zh) + '</strong>';
  const english = '<p lang="en">' + escapeHtml(en) + '</p>';
  const labels = side === 'en' ? english + (showAnswer ? chinese : '') : chinese + (showAnswer ? english : '');
  const extra = (en !== original.toLowerCase() ? '<small>原文 <span lang="en">' + escapeHtml(original) + '</span></small>' : '') +
    (note ? '<small class="specimen-note">' + escapeHtml(note) + '</small>' : '');
  const controls = '<div class="specimen-term-actions"><button type="button" class="quiet" data-specimen-audio="' + index +
    '">朗读</button><button type="button" class="quiet" data-word-spell="' + escapeHtml(specimenTermId(figure, index)) +
    '">练习拼写</button></div>';
  return '<li><div>' + labels + (showAnswer ? extra + '</div>' + controls : '</div>') + '</li>';
}

function renderSpecimenTerm(figure) {
  const index = specimen.termIndex;
  const revealed = specimen.termRevealed;
  const side = specimen.termSide;
  $('specimen-term-progress').textContent = '第 ' + (index + 1) + ' / ' + figure.terms.length + ' 词';
  $('specimen-term-side').value = side;
  $('specimen-term-prev').disabled = index === 0;
  $('specimen-term-next').disabled = index + 1 === figure.terms.length;
  const language = side === 'cn' ? '英文' : '中文';
  $('specimen-term-reveal').textContent = (revealed ? '遮住' : '显示') + language;
  $('specimen-term-reveal').setAttribute('aria-expanded', String(revealed));
  $('specimen-answers').innerHTML = '<ul>' + specimenTermRow(figure, index, revealed, side) + '</ul>';
}

function renderSpecimenAnswer(figure) {
  const single = specimen.view === 'term';
  const revealed = !single && (specimen.revealed || figure.labelledOnly);
  const hasImage = !single || !figure.labelledOnly;
  const image = $('specimen-image');
  $('screen-specimen').dataset.view = specimen.view;
  $('specimen-mode-term').setAttribute('aria-pressed', String(single));
  $('specimen-mode-figure').setAttribute('aria-pressed', String(!single));
  $('specimen-image-frame').hidden = $('specimen-zoom').hidden = !hasImage;
  if (hasImage) image.src = specimenAssetPath + encodeURIComponent(figure.id) + (revealed ? '' : '-quiz') + '.jpg';
  image.alt = '标本图 ' + figure.id + (revealed ? '，含原图标注' : '，已遮住图上可分离的术语名称');
  $('specimen-title').hidden = !revealed;
  $('specimen-instruction').textContent = single ? (hasImage ? '' : '原图标注可在整图模式查看。') :
    revealed ? (figure.labelledOnly ? '附录图含原印英文标注。' : '') :
    '沿箭头或编号回忆图中结构，然后展开核对。';
  $('specimen-reveal').hidden = single || Boolean(figure.labelledOnly);
  $('specimen-reveal').textContent = revealed ? '遮住名称' : '核对答案';
  $('specimen-reveal').setAttribute('aria-expanded', String(revealed));
  $('specimen-answers').hidden = !single && !revealed;
  $('specimen-term-tools').hidden = $('specimen-term-nav').hidden = !single;
  if (single) renderSpecimenTerm(figure);
  else $('specimen-answers').innerHTML = revealed ? '<h2>图中术语</h2><ul>' +
    figure.terms.map((term, index) => specimenTermRow(figure, index, true, 'cn')).join('') + '</ul>' : '';
}

function renderSpecimenCard() {
  const figure = specimenCard();
  $('specimen-heading').textContent = '图 ' + figure.id;
  $('specimen-position').textContent = (specimen.index + 1) + ' / ' + specimen.queue.length;
  $('specimen-context').textContent = specimen.atlas.regions[figure.region];
  $('specimen-title').textContent = figure.title;
  $('specimen-title').lang = figure.labelledOnly ? 'zh-CN' : 'en';
  const glossaryPages = [...new Set(figure.terms.map(term => term[2]))].join('、');
  $('specimen-source').textContent = '原 PDF 第 ' + figure.page + ' 页' +
    (figure.labelledOnly ? '' : ' · 术语表第 ' + glossaryPages + ' 页');
  const frame = $('specimen-image-frame');
  frame.classList.remove('zoomed');
  frame.scrollLeft = 0;
  frame.scrollTop = 0;
  $('specimen-zoom').textContent = '放大图片';
  $('specimen-zoom').setAttribute('aria-pressed', 'false');
  $('specimen-prev').disabled = specimen.index === 0;
  $('specimen-next').disabled = specimen.index === specimen.queue.length - 1;
  renderSpecimenAnswer(figure);
}

function moveSpecimen(direction) {
  const next = specimen.index + direction;
  if (next < 0 || next >= specimen.queue.length) return;
  stopSpeech();
  specimen.index = next;
  specimen.revealed = !specimen.testing;
  resetSpecimenTerm();
  renderSpecimenCard();
  window.scrollTo(0, 0);
}

function bindSpecimens() {
  $('specimen-region').onchange = $('specimen-search').oninput = updateSpecimenLibrary;
  $('specimen-start').onclick = () => openSpecimen(shuffled(specimenMatches().filter(figure => !figure.labelledOnly)), 0, true);
  $('specimen-words-cn').onclick = () => begin(shuffled(specimenWordMatches()),
    'specimen', 'cn', '标本 · 中译英', 'specimens');
  $('specimen-words-en').onclick = () => begin(shuffled(specimenWordMatches()),
    'specimen', 'en', '标本 · 英译中', 'specimens');
  $('specimen-list').onclick = event => {
    const button = event.target.closest('[data-figure]');
    if (!button) return;
    const figures = specimenMatches();
    openSpecimen(figures, figures.findIndex(figure => figure.id === button.dataset.figure), false);
  };
  $('specimen-answers').onclick = event => {
    const button = event.target.closest('[data-specimen-audio]');
    if (button) speak(specimenCard().terms[Number(button.dataset.specimenAudio)][0]);
  };
  $('specimen-reveal').onclick = () => {
    specimen.revealed = !specimen.revealed;
    specimen.testing = !specimen.revealed || specimen.testing;
    renderSpecimenAnswer(specimenCard());
  };
  function changeView(view) {
    specimen.view = view;
    stopSpeech();
    renderSpecimenAnswer(specimenCard());
  }
  function moveTerm(direction) {
    const figure = specimenCard();
    const next = specimen.termIndex + direction;
    if (next < 0 || next >= figure.terms.length) return;
    stopSpeech();
    specimen.termIndex = next;
    specimen.termRevealed = false;
    renderSpecimenTerm(figure);
  }
  $('specimen-mode-term').onclick = () => changeView('term');
  $('specimen-mode-figure').onclick = () => changeView('figure');
  $('specimen-term-prev').onclick = () => moveTerm(-1);
  $('specimen-term-next').onclick = () => moveTerm(1);
  $('specimen-term-side').onchange = event => {
    specimen.termSide = event.target.value;
    specimen.termRevealed = false;
    renderSpecimenTerm(specimenCard());
  };
  $('specimen-term-reveal').onclick = () => {
    specimen.termRevealed = !specimen.termRevealed;
    renderSpecimenTerm(specimenCard());
  };
  $('specimen-prev').onclick = () => moveSpecimen(-1);
  $('specimen-next').onclick = () => moveSpecimen(1);
  $('specimen-zoom').onclick = () => {
    const zoomed = $('specimen-image-frame').classList.toggle('zoomed');
    $('specimen-zoom').textContent = zoomed ? '还原图片' : '放大图片';
    $('specimen-zoom').setAttribute('aria-pressed', String(zoomed));
  };
}
