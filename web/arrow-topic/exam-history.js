'use strict';

const arrowExamHistoryCatalog = new Map();
let arrowExamHistoryFrom = 'arrow-exam-setup';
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

function recordArrowExamHistory(questions) {
  const history = state.arrowExamHistory;
  const now = Date.now();
  let changed = false;
  questions.forEach(question => {
    const id = arrowExamHistoryId(question.mark);
    const kind = arrowExamMissType(question);
    const previous = history[id];
    if (kind) {
      history[id] = { misses: previous ? previous.misses + 1 : 1, lastMissed: now, kind, pending: true };
      changed = true;
    } else if (previous && previous.pending) {
      previous.pending = false;
      changed = true;
    }
  });
  if (changed) save();
}

function renderArrowExamHistoryCount(id) {
  const records = Object.values(state.arrowExamHistory);
  const pending = records.filter(record => record.pending);
  const blanks = pending.filter(record => record.kind === 'blank').length;
  $(id).textContent = pending.length + ' 题待重练（答错 ' + (pending.length - blanks) + '，未作答 ' + blanks +
    '） · ' + records.length + ' 题历史';
}

function arrowExamHistoryIds() {
  const history = state.arrowExamHistory;
  const scope = $('arrow-exam-history-scope').value;
  return Object.keys(history).filter(id => scope === 'all' ||
    (history[id].pending && (scope === 'pending' || history[id].kind === scope)))
    .sort((a, b) => Number(history[b].pending) - Number(history[a].pending) || history[b].lastMissed - history[a].lastMissed);
}

function renderArrowExamHistory() {
  renderArrowExamHistoryCount('arrow-exam-history-count');
  const active = Boolean(arrowExamQuestion());
  $('arrow-exam-history-config').hidden = active;
  $('arrow-exam-history-resume').hidden = !active;
  const available = arrowExamHistoryIds().length;
  const amount = $('arrow-exam-history-amount');
  amount.max = String(available);
  amount.disabled = !available;
  if (available && amount.valueAsNumber > available) amount.value = String(available);
  $('arrow-exam-history-start').disabled = !available;
  $('arrow-exam-history-status').textContent = available ? '此范围有 ' + available + ' 题可练。答对后仍可从「全部历史」再练。' :
    Object.keys(state.arrowExamHistory).length ? '这个范围里没有待练题，可切换范围。' : '还没有历史错题。完成一次限时识图并交卷后会自动记录。';
}

function bindArrowExamHistory() {
  const time = $('arrow-exam-history-limit');
  const examTime = $('arrow-exam-limit');
  Array.from(examTime.options).forEach(option => time.add(new Option(option.text, option.value)));
  time.value = examTime.value;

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
    const count = $('arrow-exam-history-amount').valueAsNumber;
    if (!Number.isInteger(count) || count < 1 || count > ids.length) return;
    const queue = shuffled(ids.slice(0, count)).map(id => {
      const { figure, mark } = arrowExamHistoryCatalog.get(id);
      return newArrowExamQuestion(figure, mark);
    });
    startArrowExam(queue, Number(time.value) * 1000, { history: true });
  };
}
