(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  const DISP_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const DAY_MS = 86400000;
  const CONSOLIDATION_DAYS = [1, 3, 7, 15];

  function shuffleArr(arr) {
    const res = arr.slice();
    for (let i = res.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = res[i]; res[i] = res[j]; res[j] = t;
    }
    return res;
  }

  function shuffleDifferent(arr) {
    if (!arr || arr.length <= 1) return (arr || []).slice();
    for (let k = 0; k < 8; k++) {
      const res = shuffleArr(arr);
      for (let i = 0; i < arr.length; i++) {
        if (res[i] !== arr[i]) return res;
      }
    }
    const res = arr.slice();
    const t = res[0]; res[0] = res[1]; res[1] = t;
    return res;
  }

  function indexCourse(pack) {
    const qMap = new Map();
    const topicMap = new Map();
    const groupMap = new Map();
    const metaTabs = (pack.courseMeta && Array.isArray(pack.courseMeta.tabs) && pack.courseMeta.tabs.length > 0)
      ? pack.courseMeta.tabs
      : null;

    ((pack.courseMeta && pack.courseMeta.groups) || []).forEach(g => groupMap.set(g.id, g));
    ((pack.courseMeta && pack.courseMeta.topics) || []).forEach(t => topicMap.set(t.id, t));

    const kindSet = new Set();
    (pack.questions || []).forEach(q => {
      qMap.set(q.id, q);
      kindSet.add(q.kind);
    });

    let tabs;
    if (metaTabs) {
      tabs = metaTabs.map(t => ({
        id: t.id,
        label: t.label,
        kinds: Array.isArray(t.kinds) ? t.kinds : []
      }));
    } else {
      tabs = [];
      if (kindSet.has('single') || kindSet.has('multi')) tabs.push({ id: 'exam', label: '选择题', kinds: ['single', 'multi'] });
      if (kindSet.has('judge')) tabs.push({ id: 'judge', label: '判断题', kinds: ['judge'] });
      if (kindSet.has('cloze')) tabs.push({ id: 'cloze', label: '填空题', kinds: ['cloze'] });
      if (kindSet.has('flashcard')) tabs.push({ id: 'bank', label: '抽背库', kinds: ['flashcard'] });
      if (kindSet.has('calc')) tabs.push({ id: 'major', label: '简答计算', kinds: ['calc'] });
    }

    const byTab = {};
    const kindToTab = new Map();
    const searchIndex = new Map();
    const strip = UQ.sanitizer.stripHtml;
    tabs.forEach(t => {
      byTab[t.id] = [];
      t.kinds.forEach(k => kindToTab.set(k, t.id));
    });
    (pack.questions || []).forEach(q => {
      const tid = kindToTab.get(q.kind);
      if (tid && byTab[tid]) byTab[tid].push(q.id);
    });
    function indexText(q){
      if(searchIndex.has(q.id))return searchIndex.get(q.id);
      const optsText = (q.options || []).map(o => strip(o.html) + ' ' + strip(o.note || '')).join(' ');
      const teachText = q.expTeach
        ? [q.expTeach.intuition, q.expTeach.derivation, q.expTeach.pitfall].join(' ')
        : '';
      const blanksText = Array.isArray(q.blanks) ? q.blanks.map(b => (b.accept || []).join(' ')).join(' ') : '';
      const stepsText = Array.isArray(q.steps) ? q.steps.map(s => (s.title || '') + ' ' + strip(s.content || '')).join(' ') : '';
      const hay = strip([q.stem, optsText, q.expBrief, q.answerHtml, teachText, blanksText, stepsText, q.source, q.num].join(' '));
      const entry={hay,hayLower:hay.toLowerCase(),title:strip(q.stem).slice(0,62)};
      searchIndex.set(q.id,entry);return entry;
    }
    if(qMap.size<=1200)qMap.forEach(indexText);
    else{
      const pending=qMap.values();
      const schedule=fn=>global.requestIdleCallback?global.requestIdleCallback(fn,{timeout:350}):setTimeout(fn,25);
      function fill(){
        const start=performance.now();
        do{
          const item=pending.next();if(item.done)return;
          indexText(item.value);
        }while(performance.now()-start<3);
        schedule(fill);
      }
      schedule(fill);
    }
    return { pack, qMap, topicMap, groupMap, tabs, byTab, kindToTab, searchIndex, indexText, total: qMap.size };
  }

  function getOptOrder(q, progress) {
    const orig = (q.options || []).map(o => o.key);
    if (q.allowOptionShuffle === false) return orig;
    const saved = progress && progress.optOrder && progress.optOrder[q.id];
    if (Array.isArray(saved) && saved.length === orig.length && orig.every(k => saved.includes(k))) {
      return saved;
    }
    return orig;
  }

  function resolveOptPlaceholders(html, q, optOrder) {
    if (!html || typeof html !== 'string' || html.indexOf('{{opt:') === -1) return html || '';
    const map = {};
    (optOrder || []).forEach((origKey, idx) => {
      map[origKey] = DISP_KEYS[idx] || origKey;
    });
    return html.replace(/\{\{opt:([A-H])\}\}/g, (_, k) => map[k] || k);
  }

  function formatDispAnswer(q, keys, optOrder) {
    const list = Array.isArray(keys) ? keys : (keys ? [String(keys)] : []);
    const disp = [];
    (optOrder || []).forEach((origKey, idx) => {
      if (list.includes(origKey)) disp.push(DISP_KEYS[idx] || origKey);
    });
    return disp.sort().join('');
  }

  function stepMastery(prevMastery, isOk) {
    const cur = (typeof prevMastery === 'number' && !isNaN(prevMastery))
      ? Math.max(-3, Math.min(3, Math.trunc(prevMastery)))
      : 0;
    if (isOk) {
      if (cur === 0 || cur === -1) return 1;
      return Math.min(3, cur + 1);
    }
    if (cur === 3) return 1;
    if (cur >= 0) return -1;
    return Math.max(-3, cur - 2);
  }

  function evaluateAnswer(idx, q, rec, isOk, choice, opts) {
    const now = (opts && opts.now) || Date.now();
    const cooldownMs = ((opts && opts.cooldownSec) !== undefined ? opts.cooldownSec : 600) * 1000;
    const inRetestRound = !!(opts && opts.inRetestRound);
    const inConsolidation = !!(opts && opts.inConsolidation);
    const roundNum = Math.max(1, Number(opts && opts.round) || 1);

    const next = Object.assign({}, UQ.merge.normRec(rec));
    const wasInWrongBook = next.inWrongBook;
    next.choice = choice;
    next.updatedAt = now;
    next.mastery = stepMastery(next.mastery, isOk);
    next.answeredRound = roundNum;

    let feedback = {
      movedOut: false,
      conquered: false,
      antiFakeBlocked: false,
      streakNow: next.streak,
      mastery: next.mastery,
      consolidationAdvanced: false,
      consolidationGraduated: false,
      nextConsolidationDays: 0
    };

    if (isOk) {
      next.status = 'correct';
      if (wasInWrongBook) {
        if (inRetestRound) {
          // Scheme B: only retest round conquest extinguishes the flame & archives into "已攻克"
          // After conquest, enter cross-day anti-forgetting ladder stage 1 (1d -> 3d -> 7d -> 15d).
          next.inWrongBook = false;
          next.conqueredAt = now;
          next.wrongBookUpdatedAt = now;
          next.streak = (next.streak || 0) + 1;
          next.lastValidCorrectAt = now;
          next.nextReviewAt = 0;
          next.reviewStage = 1;
          next.consolidationDueAt = now + CONSOLIDATION_DAYS[0] * DAY_MS;
          feedback.movedOut = true;
          feedback.conquered = true;
          feedback.nextConsolidationDays = CONSOLIDATION_DAYS[0];
        } else {
          // Normal practice answer right does NOT extinguish flame or leave active wrong book
          next.lastValidCorrectAt = now;
          feedback.antiFakeBlocked = false;
        }
      } else {
        next.streak = (next.streak || 0) + 1;
        next.lastValidCorrectAt = now;
        next.nextReviewAt = 0;
        // Advance ONLY questions already inside the consolidation ladder (never enqueue first-try correct items).
        if (next.reviewStage >= 1 && next.reviewStage <= 4 && (inConsolidation || (next.consolidationDueAt > 0 && now >= next.consolidationDueAt))) {
          if (next.reviewStage < 4) {
            next.reviewStage += 1;
            const days = CONSOLIDATION_DAYS[next.reviewStage - 1];
            next.consolidationDueAt = now + days * DAY_MS;
            feedback.consolidationAdvanced = true;
            feedback.nextConsolidationDays = days;
          } else {
            next.reviewStage = 5;
            next.consolidationDueAt = 0;
            feedback.consolidationGraduated = true;
          }
        }
      }
      feedback.streakNow = next.streak;
    } else {
      next.status = 'wrong';
      next.wrongCount = (next.wrongCount || 0) + 1;
      next.lastWrongAt = now;
      next.streak = 0;
      next.inWrongBook = true;
      next.conqueredAt = 0;
      next.wrongBookUpdatedAt = now;
      next.nextReviewAt = now + cooldownMs;
      next.reviewStage = 0;
      next.consolidationDueAt = 0;
      feedback.streakNow = 0;
    }
    return { record: next, feedback };
  }

  function computeTopicDiagnostics(idx, progress) {
    const recs = (progress && progress.records) || {};
    const stats = [];
    ((idx.pack.courseMeta && idx.pack.courseMeta.topics) || []).forEach(topic => {
      let total = 0, done = 0, ok = 0, wrong = 0;
      idx.qMap.forEach(q => {
        if (q.topicId !== topic.id) return;
        total++;
        const r = recs[q.id];
        if (!r) return;
        if (q.kind === 'flashcard' || q.kind === 'calc' || q.kind === 'cloze') {
          if (r.inWrongBook) { done++; wrong++; }
          else if (r.status === 'mastered') { done++; ok++; }
        } else {
          if (r.status === 'correct') { done++; ok++; }
          else if (r.status === 'wrong') { done++; wrong++; }
        }
      });
      const acc = done > 0 ? Math.round((ok / done) * 100) : null;
      stats.push({
        topicId: topic.id,
        name: topic.name,
        shortName: topic.shortName || topic.name,
        groupId: topic.groupId || '',
        total, done, ok, wrong, acc,
        isWeak: acc !== null && acc < 75
      });
    });

    const ranked = stats
      .filter(s => s.done >= 1 && s.acc !== null && s.acc < 85)
      .sort((a, b) => a.acc - b.acc || b.wrong - a.wrong);
    const weakestIds = new Set(ranked.slice(0, 2).map(s => s.topicId));
    stats.forEach(s => { s.isTopWeak = weakestIds.has(s.topicId); });
    return { stats, weakest: ranked.slice(0, 2) };
  }

  function getStubbornObjectiveCandidates(idx, progress) {
    const recs = (progress && progress.records) || {};
    const cands = [];
    idx.qMap.forEach(q => {
      if (q.kind !== 'single' && q.kind !== 'multi' && q.kind !== 'judge') return;
      const r = recs[q.id];
      if (!r) return;
      const wc = Number(r.wrongCount) || 0;
      if (!r.inWrongBook && wc <= 0) return;
      cands.push({
        id: q.id,
        inWb: !!r.inWrongBook,
        wrongCount: wc,
        lastWrongAt: Number(r.lastWrongAt) || 0
      });
    });
    cands.sort((a, b) => (Number(b.inWb) - Number(a.inWb)) || (b.wrongCount - a.wrongCount) || (b.lastWrongAt - a.lastWrongAt));
    return cands.map(x => x.id);
  }

  function buildMockPaper(idx, presetId, progress) {
    if (presetId === '__stubborn_wrong__') {
      const cands = getStubbornObjectiveCandidates(idx, progress);
      const takeIds = shuffleArr(cands.slice(0, 20));
      const perScore = takeIds.length > 0 ? Math.max(2, Math.round(100 / takeIds.length)) : 5;
      const picked = takeIds.map(id => ({ id, score: perScore }));
      return {
        preset: { id: '__stubborn_wrong__', name: '顽固错题冲刺卷', durationMin: 15 },
        items: picked,
        maxScore: picked.length * perScore,
        durationSec: 15 * 60,
        startedAt: Date.now()
      };
    }
    const presets = (idx.pack.courseMeta && idx.pack.courseMeta.mockPresets) || [];
    const preset = presets.find(p => p.id === presetId) || presets[0] || {
      id: 'default25',
      name: '25 题仿真模考',
      durationMin: 30,
      poolGroupIds: [],
      rules: [{ kind: 'single', count: 20, score: 2 }, { kind: 'multi', count: 5, score: 2 }]
    };
    const poolSet = Array.isArray(preset.poolGroupIds) && preset.poolGroupIds.length > 0
      ? new Set(preset.poolGroupIds) : null;

    const picked = [];
    const used = new Set();
    let maxScore = 0;

    (preset.rules || []).forEach(rule => {
      const cands = [];
      idx.qMap.forEach(q => {
        if (q.kind !== rule.kind) return;
        if (poolSet && !poolSet.has(q.groupId)) return;
        if (!used.has(q.id)) cands.push(q.id);
      });
      const take = shuffleArr(cands).slice(0, Math.min(rule.count, cands.length));
      take.forEach(id => {
        used.add(id);
        picked.push({ id, score: Number(rule.score) || 2 });
        maxScore += Number(rule.score) || 2;
      });
    });

    return {
      preset,
      items: picked,
      maxScore,
      durationSec: (Number(preset.durationMin) || 30) * 60,
      startedAt: Date.now()
    };
  }

  function globalSearch(idx, progress, query, limit) {
    const kw = String(query || '').trim().toLowerCase();
    if (!kw) return { questions: [], cheatHits: [] };
    const strip = UQ.sanitizer.stripHtml;
    const recs = (progress && progress.records) || {};
    const maxN = limit || 60;
    const qHits = [];

    idx.qMap.forEach(q => {
      if (qHits.length >= maxN) return;
      const pre = idx.searchIndex?.get(q.id) || idx.indexText?.(q);
      const noteText = (recs[q.id] && recs[q.id].note) || '';
      let hay = pre ? pre.hay : '';
      let hayLower = pre ? pre.hayLower : '';
      if (noteText) {
        hay = hay + ' ' + noteText;
        hayLower = hayLower + ' ' + noteText.toLowerCase();
      }
      const pos = hayLower.indexOf(kw);
      if (pos >= 0) {
        const snippetStart = Math.max(0, pos - 18);
        const snippet = hay.slice(snippetStart, Math.min(hay.length, pos + kw.length + 34));
        const t = idx.topicMap.get(q.topicId);
        qHits.push({
          id: q.id,
          kind: q.kind,
          num: q.num || q.id,
          source: q.source || '',
          topicName: t ? (t.shortName || t.name) : '',
          title: pre ? pre.title : strip(q.stem).slice(0, 62),
          snippet: (snippetStart > 0 ? '…' : '') + snippet + (pos + kw.length + 34 < hay.length ? '…' : '')
        });
      }
    });

    const cheatHits = [];
    (idx.pack.cheatSheets || []).forEach(cs => {
      (cs.blocks || []).forEach(b => {
        if (b.type === 'list' && Array.isArray(b.items)) {
          b.items.forEach(it => {
            const plain = strip(it);
            if (plain.toLowerCase().indexOf(kw) >= 0) {
              cheatHits.push({ sheetTitle: cs.title, text: plain.slice(0, 110) });
            }
          });
        } else if (b.type === 'table' && Array.isArray(b.rows)) {
          if (b.rows.length > 0 && !Array.isArray(b.rows[0])) {
            const plain = b.rows.map(c => strip(c)).join(' · ');
            if (plain.toLowerCase().indexOf(kw) >= 0) {
              cheatHits.push({ sheetTitle: cs.title, text: plain.slice(0, 110) });
            }
          } else {
            b.rows.forEach(row => {
              if (!Array.isArray(row)) return;
              const plain = row.map(c => strip(c)).join(' → ');
              if (plain.toLowerCase().indexOf(kw) >= 0) {
                cheatHits.push({ sheetTitle: cs.title, text: plain.slice(0, 110) });
              }
            });
          }
        }
      });
    });

    return { questions: qHits, cheatHits };
  }

  function highlightText(plain, kw) {
    const safe = UQ.sanitizer.escapeHtml(plain);
    const q = String(kw || '').trim();
    if (!q) return safe;
    const escQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return safe.replace(new RegExp('(' + escQ + ')', 'gi'), '<mark class="hl">$1</mark>');
  }

  function getWrongBookIds(idx, progress, filterKind, pinStubborn) {
    const recs = (progress && progress.records) || {};
    const now = Date.now();
    const out = [];
    idx.qMap.forEach(q => {
      const r = recs[q.id];
      if (!r || !r.inWrongBook) return;
      if (filterKind === 'choice' && !(q.kind === 'single' || q.kind === 'multi')) return;
      if (filterKind === 'judge' && q.kind !== 'judge') return;
      if (filterKind === 'bank' && !['flashcard', 'calc', 'cloze'].includes(q.kind)) return;
      if (filterKind === 'due' && (Number(r.nextReviewAt) || 0) > now) return;
      out.push({
        id: q.id,
        wrongCount: Number(r.wrongCount) || 1,
        lastWrongAt: Number(r.lastWrongAt) || 0,
        nextReviewAt: Number(r.nextReviewAt) || 0
      });
    });
    if (filterKind === 'due') {
      out.sort((a, b) => a.nextReviewAt - b.nextReviewAt || b.wrongCount - a.wrongCount);
    } else if (pinStubborn) {
      out.sort((a, b) => b.wrongCount - a.wrongCount || b.lastWrongAt - a.lastWrongAt);
    } else {
      out.sort((a, b) => b.lastWrongAt - a.lastWrongAt);
    }
    return out.map(x => x.id);
  }

  function getConqueredWrongIds(idx, progress, filterKind) {
    const recs = (progress && progress.records) || {};
    const out = [];
    idx.qMap.forEach(q => {
      const r = recs[q.id];
      if (!r || r.inWrongBook || !(Number(r.conqueredAt) > 0)) return;
      if (filterKind === 'choice' && !(q.kind === 'single' || q.kind === 'multi')) return;
      if (filterKind === 'judge' && q.kind !== 'judge') return;
      if (filterKind === 'bank' && !['flashcard', 'calc', 'cloze'].includes(q.kind)) return;
      out.push({ id: q.id, conqueredAt: Number(r.conqueredAt) || 0 });
    });
    out.sort((a, b) => b.conqueredAt - a.conqueredAt);
    return out.map(x => x.id);
  }

  function countDueWrong(idx, progress, now) {
    if (!idx) return 0;
    const recs = (progress && progress.records) || {};
    const ts = Number(now) || Date.now();
    let cnt = 0;
    idx.qMap.forEach(q => {
      const r = recs[q.id];
      if (r && r.inWrongBook && (Number(r.nextReviewAt) || 0) <= ts) cnt++;
    });
    return cnt;
  }

  function getDueConsolidationIds(idx, progress, now) {
    if (!idx) return [];
    const recs = (progress && progress.records) || {};
    const ts = Number(now) || Date.now();
    const out = [];
    idx.qMap.forEach(q => {
      const r = recs[q.id];
      if (!r || r.inWrongBook) return;
      const st = Number(r.reviewStage) || 0;
      const dueAt = Number(r.consolidationDueAt) || 0;
      if (st >= 1 && st <= 4 && dueAt > 0 && dueAt <= ts) {
        out.push({ id: q.id, dueAt, stage: st });
      }
    });
    out.sort((a, b) => (a.dueAt - b.dueAt) || (a.stage - b.stage));
    return out.map(x => x.id);
  }

  function getDueReviewIds(idx, progress, now) {
    if (!idx) return [];
    const recs = (progress && progress.records) || {};
    const ts = Number(now) || Date.now();
    const seen = new Set();
    const out = [];
    idx.qMap.forEach(q => {
      const r = recs[q.id];
      if (!r || !r.inWrongBook) return;
      if ((Number(r.nextReviewAt) || 0) <= ts) {
        seen.add(q.id);
        out.push(q.id);
      }
    });
    getDueConsolidationIds(idx, progress, ts).forEach(id => {
      if (!seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    });
    return out;
  }

  function computeOverallStats(idx, progress, exemptTopicSet) {
    const recs = (progress && progress.records) || {};
    const exempt = (exemptTopicSet instanceof Set && exemptTopicSet.size > 0) ? exemptTopicSet : null;
    let total = 0, done = 0, objDone = 0, objOk = 0, mastered = 0, wrongBook = 0, starred = 0, exemptCount = 0;
    idx.qMap.forEach(q => {
      if (exempt && exempt.has(q.topicId)) { exemptCount++; return; }
      total++;
      const r = recs[q.id];
      if (!r) return;
      if (r.inWrongBook) wrongBook++;
      if (r.starred) starred++;
      if (q.kind === 'flashcard' || q.kind === 'calc' || q.kind === 'cloze') {
        if (r.status === 'mastered') { mastered++; done++; }
      } else {
        if (r.status === 'correct') { objDone++; objOk++; done++; }
        else if (r.status === 'wrong') { objDone++; done++; }
      }
    });
    return {
      total,
      exemptCount,
      done,
      pct: total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0,
      objDone,
      objAcc: objDone > 0 ? Math.round((objOk / objDone) * 100) : null,
      mastered,
      wrongBook,
      starred
    };
  }

  UQ.engine = {
    DISP_KEYS,
    DAY_MS,
    CONSOLIDATION_DAYS,
    shuffleArr,
    shuffleDifferent,
    indexCourse,
    getOptOrder,
    resolveOptPlaceholders,
    formatDispAnswer,
    stepMastery,
    evaluateAnswer,
    computeTopicDiagnostics,
    getStubbornObjectiveCandidates,
    buildMockPaper,
    globalSearch,
    highlightText,
    getWrongBookIds,
    getConqueredWrongIds,
    countDueWrong,
    getDueConsolidationIds,
    getDueReviewIds,
    computeOverallStats
  };
})(window);
