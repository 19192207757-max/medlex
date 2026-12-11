'use strict';

const arrowExamBatchNames = { exam: '限时识图', retry: '错题重练', history: '历史错题重练' };
const arrowExamLegacyGroup = 'legacy';
const arrowExamRecordOpen = new WeakSet();
let arrowExamLegacyOpen = false;
let arrowExamRecordsFrom = 'arrow-exam-history';
let arrowExamRecordsFocus = null;

function normalizeArrowExamLog(source) {
  if (!source || !Array.isArray(source.batches)) return null;
  const log = {
    legacy: normalizeArrowExamHistory(source.legacy),
    baseStats: normalizeArrowExamRegionStats(source.baseStats),
    batches: []
  };
  source.batches.forEach(batch => {
    if (!batch || !Number.isFinite(batch.at) || batch.at < 0 || batch.at > 8640000000000000 ||
        !Object.prototype.hasOwnProperty.call(arrowExamBatchNames, batch.mode) || !Array.isArray(batch.entries)) return;
    const seen = new Set();
    const entries = batch.entries.filter(entry => {
      if (!Array.isArray(entry)) return false;
      const [id, outcome] = entry;
      if (typeof id !== 'string' || !arrowExamHistoryCatalog.has(canonicalArrowExamId(id)) || !['correct', 'blank', 'wrong'].includes(outcome) || seen.has(id)) return false;
      seen.add(id);
      return true;
    }).map(([id, outcome]) => [id, outcome]);
    if (entries.length) log.batches.push({ at: batch.at, mode: batch.mode, entries });
  });
  return log;
}

function applyArrowExamBatch(batch, history, stats) {
  batch.entries.forEach(([id, outcome]) => {
    const canonical = canonicalArrowExamId(id);
    const region = arrowPracticeFigureById.get(Number(id.split(':')[0])).region;
    const tally = stats[region] || (stats[region] = { total: 0, correct: 0 });
    const previous = history[canonical];
    tally.total++;
    if (outcome === 'correct') {
      tally.correct++;
      if (previous) previous.pending = false;
    } else {
      history[canonical] = { misses: previous ? previous.misses + 1 : 1, lastMissed: batch.at, kind: outcome, pending: true };
    }
  });
}

function deriveArrowExamLog(log) {
  const history = normalizeArrowExamHistory(log.legacy);
  const stats = normalizeArrowExamRegionStats(log.baseStats);
  log.batches.forEach(batch => applyArrowExamBatch(batch, history, stats));
  return { history, stats };
}

function ensureArrowExamLog() {
  if (!state.arrowExamLog) {
    state.arrowExamLog = {
      legacy: normalizeArrowExamHistory(state.arrowExamHistory),
      baseStats: normalizeArrowExamRegionStats(state.arrowExamRegionStats),
      batches: []
    };
  }
  return state.arrowExamLog;
}

function recordArrowExamResults(result) {
  const log = ensureArrowExamLog();
  const batch = {
    at: Date.now(),
    mode: result.history ? 'history' : result.retry ? 'retry' : 'exam',
    entries: result.queue.map(question => [arrowExamHistoryId(question.mark), arrowExamMissType(question) || 'correct'])
  };
  log.batches.push(batch);
  applyArrowExamBatch(batch, state.arrowExamHistory, state.arrowExamRegionStats);
  save();
  return batch;
}

function removeArrowExamRecords(group, id) {
  const log = ensureArrowExamLog();
  let removed;
  if (group === arrowExamLegacyGroup) {
    removed = Object.keys(log.legacy).filter(key => !id || key === id);
    removed.forEach(key => delete log.legacy[key]);
  } else {
    const index = log.batches.indexOf(group);
    if (index < 0) return 0;
    const removedIds = new Set(group.entries.filter(([key, outcome]) => outcome !== 'correct' && (!id || key === id))
      .map(([key]) => key));
    removed = Array.from(removedIds);
    group.entries = group.entries.filter(([key]) => !removedIds.has(key));
    if (!group.entries.length) log.batches.splice(index, 1);
    if (arrowExam.result && arrowExam.result.historyBatch === group) {
      arrowExam.result.queue.forEach(question => {
        if (removedIds.has(arrowExamHistoryId(question.mark))) question.removedFromHistory = true;
      });
    }
  }
  if (removed.length) {
    const { history, stats } = deriveArrowExamLog(log);
    state.arrowExamHistory = history;
    state.arrowExamRegionStats = stats;
    save();
  }
  return removed.length;
}

function arrowExamRecordDate(at) {
  const date = new Date(at);
  const pad = number => String(number).padStart(2, '0');
  return date.getFullYear() + '/' + pad(date.getMonth() + 1) + '/' + pad(date.getDate()) +
    ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds());
}

function confirmArrowExamRecordRemoval(group, id) {
  const legacy = group === arrowExamLegacyGroup;
  const confirmation = id ? '删除这条错题记录？' : legacy ? '删除这组旧版错题记录？' : '删除本场答错和未作答的记录？';
  const extra = legacy ? '旧版正确率按当时的汇总保留。' : '删除的题次会从板块正确率里扣除。';
  if (!window.confirm(confirmation + '\n' + extra)) return;
  const removed = removeArrowExamRecords(group, id);
  if (!removed) return;
  renderArrowExamRecords();
  $('arrow-exam-records-message').textContent = '已删除 ' + removed + ' 条错题记录。';
}

function makeArrowExamRecordGroup(title, entries, group) {
  const card = document.createElement('details');
  card.className = 'arrow-exam-record-group';
  const summary = document.createElement('summary');
  const label = document.createElement('strong');
  const metadata = document.createElement('span');
  const skipped = entries.filter(([, outcome]) => outcome === 'blank').length;
  label.textContent = title;
  metadata.className = 'muted';
  metadata.textContent = (entries.length - skipped) + ' 条答错 · ' + skipped + ' 条未作答';
  summary.append(label, metadata);
  card.appendChild(summary);
  const legacy = group === arrowExamLegacyGroup;
  function populate() {
    if (card.childElementCount > 1) return;
    const body = document.createElement('div');
    body.className = 'arrow-exam-record-body';
    const removeGroup = document.createElement('button');
    removeGroup.type = 'button';
    removeGroup.className = 'secondary arrow-exam-record-delete';
    removeGroup.textContent = legacy ? '删除这组旧记录' : '删除本场错题';
    removeGroup.onclick = () => confirmArrowExamRecordRemoval(group);
    body.appendChild(removeGroup);
    entries.forEach(([id, outcome]) => {
      const { figure, mark } = arrowExamHistoryCatalog.get(canonicalArrowExamId(id));
      const point = figure.points[mark.index];
      const row = document.createElement('div');
      const name = document.createElement('div');
      const details = document.createElement('small');
      const remove = document.createElement('button');
      row.className = 'arrow-exam-record-row';
      name.textContent = point.cn;
      details.className = 'muted';
      details.textContent = arrowExamRegions[figure.region].name + ' · ' + (outcome === 'blank' ? '未作答' : '答错') + ' · 图 ' + figure.plate;
      name.appendChild(details);
      remove.type = 'button';
      remove.className = 'quiet arrow-exam-record-delete';
      remove.textContent = '删除';
      remove.setAttribute('aria-label', '删除「' + point.cn + '」这条记录');
      remove.onclick = () => confirmArrowExamRecordRemoval(group, id);
      row.append(name, remove);
      body.appendChild(row);
    });
    card.appendChild(body);
  }
  card.open = legacy ? arrowExamLegacyOpen : arrowExamRecordOpen.has(group) || group === arrowExamRecordsFocus;
  if (card.open) {
    if (!legacy) arrowExamRecordOpen.add(group);
    populate();
  }
  card.ontoggle = () => {
    if (legacy) arrowExamLegacyOpen = card.open;
    else if (card.open) arrowExamRecordOpen.add(group);
    else arrowExamRecordOpen.delete(group);
    if (card.open) populate();
  };
  return card;
}

function renderArrowExamRecords() {
  const log = state.arrowExamLog;
  const list = $('arrow-exam-records-list');
  list.textContent = '';
  $('arrow-exam-records-message').textContent = '';
  $('arrow-exam-records-back').textContent = arrowExamRecordsFrom === 'arrow-exam-results' ? '← 本轮成绩' : '← 历史错题';
  const groups = log ? log.batches.slice().reverse() : [];
  groups.forEach(batch => {
    const misses = batch.entries.filter(([, outcome]) => outcome !== 'correct');
    if (misses.length) list.appendChild(makeArrowExamRecordGroup(arrowExamRecordDate(batch.at) + ' · ' + arrowExamBatchNames[batch.mode], misses, batch));
  });
  const legacy = log ? log.legacy : state.arrowExamHistory;
  const old = Object.keys(legacy).sort((a, b) => legacy[b].lastMissed - legacy[a].lastMissed).map(id => [id, legacy[id].kind]);
  if (old.length) list.appendChild(makeArrowExamRecordGroup('旧版汇总记录', old, arrowExamLegacyGroup));
  $('arrow-exam-records-empty').hidden = Boolean(list.childElementCount);
  arrowExamRecordsFocus = null;
}

function bindArrowExamRecords() {
  $('arrow-exam-records-entry').onclick = () => {
    arrowExamRecordsFrom = 'arrow-exam-history';
    go('arrow-exam-records');
  };
  $('arrow-exam-records-current').onclick = () => {
    arrowExamRecordsFrom = 'arrow-exam-results';
    arrowExamRecordsFocus = arrowExam.result.historyBatch;
    go('arrow-exam-records');
  };
  $('arrow-exam-records-back').onclick = () => go(arrowExamRecordsFrom);
}
