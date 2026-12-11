'use strict';

const arrowWordCategories = {
  structure: '结构名词',
  modifier: '方向与修饰',
  root: '词根与组合词',
  repeat: '重复完整术语'
};
let arrowWordIndex;
let arrowWordFilter = null;
let queuedArrowWordGroup = null;

const arrowWordMeanings = {
  greater: '大', lesser: '小', major: '大', minor: '小',
  tubercle: '结节', tubercles: '结节', tuberosity: '粗隆、粗面',
  cerebral: '大脑的', cerebrum: '大脑', cerebellar: '小脑的', cerebellum: '小脑',
  ureter: '输尿管', ureteric: '输尿管的', urethra: '尿道', urethral: '尿道的',
  hypoglossal: '舌下的', glossopharyngeal: '舌咽的',
  sternocleidomastoid: '胸锁乳突肌', brachiocephalic: '头臂的',
  intervertebral: '椎间的', intercostal: '肋间的', interventricular: '室间的',
  supraorbital: '眶上的', infraorbital: '眶下的', suprarenal: '肾上腺的',
  subclavian: '锁骨下的', sublingual: '舌下的', submandibular: '下颌下的'
};

function normalizeArrowWords(text) {
  return text.toLowerCase().replace(/[‐‑–—]/g, '-').replace(/\s+/g, ' ').trim();
}

function arrowWordTokens(text) {
  return normalizeArrowWords(text).match(/[a-z]+/g) || [];
}

function indexArrowWords() {
  if (arrowWordIndex) return arrowWordIndex;
  const terms = new Map();
  const byWord = new Map();
  let groups = [];
  Object.keys(arrowWordFamilyData).forEach(kind => {
    arrowWordFamilyData[kind].forEach(([label, meaning, written, note], position) => {
      const forms = typeof written === 'string' ? written.split(' ') : Object.keys(written);
      const group = { id: kind + '-' + position, kind, label, meaning, forms, note, terms: new Set() };
      groups.push(group);
      forms.forEach(form => {
        if (!byWord.has(form)) byWord.set(form, []);
        byWord.get(form).push({ group, breakdown: arrowCompoundNotes[form] || (typeof written === 'object' ? written[form] : '') });
      });
    });
  });
  window.medlexYhzFigures.forEach(figure => {
    figure.points.forEach((point, index) => {
      if (point.unverified) return;
      const key = normalizeArrowWords(point.en) + '\t' + point.cn;
      if (!terms.has(key)) {
        const term = { id: key, en: point.en, cn: point.cn, references: [], aliases: new Set(), figures: new Map() };
        terms.set(key, term);
        new Set(arrowWordTokens(point.en)).forEach(word => {
          (byWord.get(word) || []).forEach(match => match.group.terms.add(term));
        });
      }
      const term = terms.get(key);
      point.aliases.forEach(alias => term.aliases.add(alias));
      term.references.push({ figure, index });
      if (!term.figures.has(figure.id)) term.figures.set(figure.id, { figure, index });
    });
  });

  function termOrder(a, b) {
    return b.figures.size - a.figures.size || a.en.localeCompare(b.en);
  }

  groups = groups.filter(group => group.terms.size).map(group => {
    group.terms = Array.from(group.terms).sort(termOrder);
    const figures = new Set();
    group.terms.forEach(term => term.figures.forEach((ref, id) => figures.add(id)));
    group.count = figures.size;
    return group;
  });
  Array.from(terms.values()).filter(term => term.figures.size > 1).sort(termOrder).forEach((term, index) => {
    groups.push({
      id: 'repeat-' + index, kind: 'repeat', label: term.en, meaning: term.cn,
      forms: [], terms: [term], count: term.figures.size
    });
  });
  groups.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  arrowWordIndex = { groups, byWord };
  return arrowWordIndex;
}

function arrowWordsText(tag, value, className) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value;
  return element;
}

function arrowWordTermRow(term, showTitle) {
  const row = document.createElement('div');
  row.className = 'arrow-word-term';
  if (showTitle) {
    const title = arrowWordsText('strong', term.en);
    title.lang = 'en';
    row.append(title, arrowWordsText('span', term.cn + ' · ' + term.figures.size + ' 图', 'muted'));
  }
  const buttons = document.createElement('div');
  buttons.className = 'arrow-word-figures';
  term.references.forEach(({ figure, index }) => {
    const duplicate = term.references.length > term.figures.size &&
      term.references.filter(ref => ref.figure === figure).length > 1;
    const label = '图 ' + figure.plate + ' · ' + figure.title + (duplicate ? ' · 第 ' + (index + 1) + ' 处' : '');
    const button = arrowWordsText('button', label, 'secondary');
    button.type = 'button';
    button.setAttribute('aria-label', label + '，' + term.cn + '，看图默写');
    button.onclick = () => openArrowFigure(figure, Array.from(term.figures.values(), ref => ref.figure), {
      source: 'arrow-words', index, hideEnglish: true, references: term.figures
    });
    buttons.appendChild(button);
  });
  row.appendChild(buttons);
  return row;
}

function arrowWordCard(group, terms) {
  const card = document.createElement('details');
  card.id = 'arrow-words-' + group.id;
  card.className = 'arrow-word-card';
  const summary = document.createElement('summary');
  const title = arrowWordsText('strong', group.label);
  title.lang = 'en';
  const info = arrowWordsText('span', group.meaning + ' · ' + group.count + ' 图', 'muted');
  summary.append(title, info);
  card.appendChild(summary);
  card.addEventListener('toggle', () => {
    if (!card.open || card.childElementCount > 1) return;
    const body = document.createElement('div');
    body.className = 'arrow-word-card-body';
    if (group.note) body.appendChild(arrowWordsText('p', group.note));
    if (arrowDrillPool(group.id).length) {
      const practise = arrowWordsText('button', '练这一组', 'secondary arrow-drill-group-link');
      practise.type = 'button';
      practise.onclick = () => openArrowDrillSetup(group.id);
      body.appendChild(practise);
    }
    terms.forEach(term => body.appendChild(arrowWordTermRow(term, group.kind !== 'repeat')));
    card.appendChild(body);
  });
  return card;
}

function renderArrowWords() {
  if (queuedArrowWordGroup) {
    const group = queuedArrowWordGroup;
    queuedArrowWordGroup = null;
    requestAnimationFrame(() => {
      if (current !== 'arrow-words') return;
      const card = $('arrow-words-' + group.id);
      if (!card) return;
      card.open = true;
      card.scrollIntoView();
      card.firstElementChild.focus({ preventScroll: true });
    });
  }
  const kind = $('arrow-words-kind').value;
  const query = normalizeArrowWords($('arrow-words-query').value);
  if (arrowWordFilter === kind + '\t' + query) return;
  arrowWordFilter = kind + '\t' + query;
  const list = $('arrow-words-list');
  const groups = indexArrowWords().groups.filter(group => kind === 'all' || group.kind === kind);
  list.textContent = '';
  let count = 0;
  const fragment = document.createDocumentFragment();
  Object.keys(arrowWordCategories).forEach(category => {
    const section = document.createElement('section');
    const matches = groups.filter(group => group.kind === category);
    matches.forEach(group => {
      const groupMatch = !query || [group.label, group.meaning].concat(group.forms)
        .some(text => normalizeArrowWords(text).includes(query));
      const terms = groupMatch ? group.terms : group.terms.filter(term =>
        [term.en, term.cn].concat(Array.from(term.aliases)).some(text => normalizeArrowWords(text).includes(query)));
      if (!terms.length) return;
      section.appendChild(arrowWordCard(group, terms));
      count++;
    });
    if (!section.childElementCount) return;
    section.className = 'arrow-word-category';
    section.insertBefore(arrowWordsText('h2', arrowWordCategories[category]), section.firstChild);
    fragment.appendChild(section);
  });
  list.appendChild(fragment);
  $('arrow-words-count').textContent = count ? count + ' 组 · 同一组内每张标本图只计一次' : '没找到，试试英文的一部分或中文名。';
}

function bindArrowWords() {
  $('arrow-words-query').oninput = renderArrowWords;
  $('arrow-words-kind').onchange = renderArrowWords;
}

function openArrowWordGroup(group) {
  const kind = $('arrow-words-kind');
  const input = $('arrow-words-query');
  kind.value = group.kind;
  input.value = '';
  queuedArrowWordGroup = group;
  go('arrow-words');
}

function renderArrowWordParts(point) {
  const box = $('arrow-word-parts');
  box.textContent = '';
  box.hidden = true;
  if (point.unverified) return;
  const { byWord } = indexArrowWords();
  const parts = document.createElement('ul');
  const breakdowns = new Map();
  arrowWordTokens(point.en).forEach(token => {
    const matches = byWord.get(token) || [];
    const primary = matches.find(match => match.breakdown) || matches[0];
    if (!primary) return;
    const { group, breakdown } = primary;
    const item = document.createElement('li');
    const button = arrowWordsText('button', token, 'secondary');
    button.type = 'button';
    button.lang = 'en';
    button.setAttribute('aria-label', token + '，查看同词块标本');
    button.onclick = () => openArrowWordGroup(group);
    item.append(button, arrowWordsText('span', arrowWordMeanings[token] || group.meaning));
    parts.appendChild(item);
    if (breakdown) breakdowns.set(token, breakdown);
  });
  if (!parts.childElementCount) return;
  box.append(arrowWordsText('strong', '拆词记拼写'), parts);
  breakdowns.forEach((detail, token) => {
    const line = document.createElement('p');
    const word = arrowWordsText('b', token + '  ');
    word.lang = 'en';
    line.append(word, document.createTextNode(detail));
    box.appendChild(line);
  });
  box.hidden = false;
}
