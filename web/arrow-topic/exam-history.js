'use strict';

const arrowExamHistoryCatalog = new Map();
const arrowExamHistoryRegionChoices = [];
let arrowExamHistoryFrom = 'arrow-exam-setup';
let arrowExamHistoryPreferredAmount;
for (const region of arrowExamRegions) {
  for (const { figure, marks } of region.figures.values()) {
    marks.forEach(mark => arrowExamHistoryCatalog.set(arrowExamHistoryId(mark), { figure, mark }));
  }
}

function arrowExamHistoryId(mark) {
  return mark.figure + ':' + mark.index;
}

function arrowExamMissType(question) {
  if (question.outcome === 'correct') return null;
  return !question.outcome || question.outcome === 'blank' ? 'blank' : 'wrong';
}

function normalizeArrowExamHistory(source) {
  const history = {};
  if (!source || typeof source !== 'object' || Array.isArray(source)) return history;
  Object.keys(source).forEach(id => {
    const record = source[id];
    if (!arrowExamHistoryCatalog.has(id) || !record || !Number.isSafeInteger(record.misses) || record.misses < 1 ||
        !Number.isFinite(record.lastMissed) || record.lastMissed < 0 || !['blank', 'wrong'].includes(record.kind)) return;
    history[id] = { misses: record.misses, lastMissed: record.lastMissed, kind: record.kind, pending: record.pending !== false };
  });
  return history;
}

function normalizeArrowExamHistoryRegions(source) {
  const selected = Array.isArray(source) ? new Set(source) : null;
  return arrowExamRegions.filter(region => !selected || selected.has(region.index)).map(region => region.index);
}

function normalizeArrowExamRegionStats(source) {
  const stats = {};
  if (!source || typeof source !== 'object' || Array.isArray(source)) return stats;
  arrowExamRegions.forEach(({ index }) => {
    const tally = source[index];
    if (!tally || !Number.isSafeInteger(tally.total) || tally.total < 1 ||
        !Number.isSafeInteger(tally.correct) || tally.correct < 0 || tally.correct > tally.total) return;
    stats[index] = { total: tally.total, correct: tally.correct };
  });
  return stats;
}

function recordArrowExamResults(questions) {
  const history = state.arrowExamHistory;
  const stats = state.arrowExamRegionStats;
  const now = Date.now();
  questions.forEach(question => {
    const id = arrowExamHistoryId(question.mark);
    const kind = arrowExamMissType(question);
    const previous = history[id];
    const region = question.figure.region;
    const tally = stats[region] || (stats[region] = { total: 0, correct: 0 });
    tally.total++;
    if (kind) {
      history[id] = { misses: previous ? previous.misses + 1 : 1, lastMissed: now, kind, pending: true };
    } else {
      tally.correct++;
      if (previous && previous.pending) previous.pending = false;
    }
  });
  save();
}

function renderArrowExamHistoryCount(id) {
  const records = Object.values(state.arrowExamHistory);
  const pending = records.filter(record => record.pending);
  const blanks = pending.filter(record => record.kind === 'blank').length;
  $(id).textContent = pending.length + ' 题待重练（答错 ' + (pending.length - blanks) + '，未作答 ' + blanks +
    '） · ' + records.length + ' 题历史';
}

function arrowExamHistoryScopeIds() {
  const history = state.arrowExamHistory;
  const scope = $('arrow-exam-history-scope').value;
  return Object.keys(history).filter(id => scope === 'all' ||
    (history[id].pending && (scope === 'pending' || history[id].kind === scope)));
}

function arrowExamHistoryIds() {
  const history = state.arrowExamHistory;
  const selected = new Set(state.arrowExamHistoryRegions);
  return arrowExamHistoryScopeIds().filter(id => selected.has(arrowExamHistoryCatalog.get(id).figure.region))
    .sort((a, b) => Number(history[b].pending) - Number(history[a].pending) || history[b].lastMissed - history[a].lastMissed);
}

function renderArrowExamRegionChoices(selected, counts) {
  const stats = state.arrowExamRegionStats;
  const rate = index => stats[index] ? stats[index].correct / stats[index].total : Infinity;
  const ordered = arrowExamHistoryRegionChoices.slice().sort((a, b) => {
    const left = rate(a.index);
    const right = rate(b.index);
    return left === right ? a.index - b.index : left - right;
  });
  const list = $('arrow-exam-history-regions');
  let next = list.firstElementChild;
  let available = 0;
  ordered.forEach(({ index, label, checkbox, accuracy, count }) => {
    if (label === next) next = next.nextElementSibling;
    else list.insertBefore(label, next);
    const tally = stats[index];
    const quantity = counts.get(index) || 0;
    checkbox.checked = selected.has(index);
    accuracy.classList.toggle('muted', !tally);
    accuracy.textContent = tally ? Math.round(rate(index) * 1000) / 10 + '%（' + tally.correct + '/' + tally.total + '）' : '暂无统计';
    count.textContent = quantity + ' 题';
    if (checkbox.checked) available += quantity;
  });
  return available;
}

function renderArrowExamHistory() {
  renderArrowExamHistoryCount('arrow-exam-history-count');
  const active = Boolean(arrowExamQuestion());
  $('arrow-exam-history-config').hidden = active;
  $('arrow-exam-history-resume').hidden = !active;
  const selected = new Set(state.arrowExamHistoryRegions);
  const counts = new Map();
  arrowExamHistoryScopeIds().forEach(id => {
    const region = arrowExamHistoryCatalog.get(id).figure.region;
    counts.set(region, (counts.get(region) || 0) + 1);
  });
  const available = renderArrowExamRegionChoices(selected, counts);
  const amount = $('arrow-exam-history-amount');
  amount.max = String(available);
  amount.disabled = !available;
  if (available) amount.value = String(Math.min(arrowExamHistoryPreferredAmount, available));
  $('arrow-exam-history-start').disabled = !available;
  const status = $('arrow-exam-history-status');
  if (!Object.keys(state.arrowExamHistory).length) {
    status.textContent = '还没有历史错题。完成一次限时识图并交卷后会自动记录。';
  } else if (!selected.size) {
    status.textContent = '请选择要练的板块。';
  } else if (!available) {
    status.textContent = '所选板块在当前范围下没有可练题。';
  } else {
    status.textContent = '所选 ' + selected.size + ' 个板块，共 ' + available + ' 题可练。';
  }
}

function setArrowExamHistoryRegions(indices) {
  state.arrowExamHistoryRegions = indices;
  save();
  renderArrowExamHistory();
}

function bindArrowExamHistory() {
  const time = $('arrow-exam-history-limit');
  const examTime = $('arrow-exam-limit');
  Array.from(examTime.options).forEach(option => time.add(new Option(option.text, option.value)));
  time.value = examTime.value;
  const amount = $('arrow-exam-history-amount');
  arrowExamHistoryPreferredAmount = amount.valueAsNumber;
  amount.oninput = () => {
    if (Number.isInteger(amount.valueAsNumber) && amount.valueAsNumber > 0) arrowExamHistoryPreferredAmount = amount.valueAsNumber;
  };
  const regions = $('arrow-exam-history-regions');
  arrowExamRegions.forEach(region => {
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = String(region.index);
    const text = document.createElement('span');
    const accuracy = document.createElement('span');
    accuracy.className = 'arrow-exam-history-region-accuracy';
    const count = document.createElement('small');
    count.className = 'muted arrow-exam-history-region-count';
    text.append(document.createTextNode(region.name), accuracy, count);
    label.append(checkbox, text);
    regions.appendChild(label);
    arrowExamHistoryRegionChoices.push({ index: region.index, label, checkbox, accuracy, count });
  });
  regions.onchange = () => setArrowExamHistoryRegions(arrowExamHistoryRegionChoices.filter(row => row.checkbox.checked).map(row => row.index));
  $('arrow-exam-history-all-regions').onclick = () => setArrowExamHistoryRegions(arrowExamRegions.map(region => region.index));
  $('arrow-exam-history-clear-regions').onclick = () => setArrowExamHistoryRegions([]);

  function openHistory(from) {
    arrowExamHistoryFrom = from;
    go('arrow-exam-history');
  }

  $('arrow-exam-history-entry').onclick = () => openHistory('arrow-exam-setup');
  $('arrow-exam-open-history').onclick = () => openHistory('arrow-exam-setup');
  $('arrow-exam-mistakes-entry').onclick = () => openHistory('mistakes');
  $('arrow-exam-history-back').onclick = () => go(arrowExamHistoryFrom);
  $('arrow-exam-results-back').onclick = () => go(arrowExam.result.history ? 'arrow-exam-history' : 'arrow-exam-setup');
  $('arrow-exam-history-scope').onchange = renderArrowExamHistory;
  $('arrow-exam-history-config').onsubmit = event => {
    event.preventDefault();
    if (arrowExamQuestion()) return;
    const ids = arrowExamHistoryIds();
    const count = amount.valueAsNumber;
    if (!Number.isInteger(count) || count < 1 || count > ids.length) return;
    const queue = shuffled(ids.slice(0, count)).map(id => {
      const { figure, mark } = arrowExamHistoryCatalog.get(id);
      return newArrowExamQuestion(figure, mark);
    });
    startArrowExam(queue, Number(time.value) * 1000, { history: true });
  };
}
