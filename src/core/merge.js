(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  function createEmptyProgress(courseId, deviceId) {
    return {
      schemaVersion: 1,
      courseId: String(courseId || ''),
      deviceId: deviceId || generateDeviceId(),
      updatedAt: Date.now(),
      resume: { tab: 'exam', groupId: 'all', questionId: '', updatedAt: 0 },
      resumeByTab: {},
      rounds: {},
      records: {},
      mockHistory: [],
      qOrder: {},
      optOrder: {},
      easterEggUnlockedAt: 0,
      tabEggs: {},
      dailyActivity: {}
    };
  }

  function generateDeviceId() {
    try {
      const saved = global.localStorage && global.localStorage.getItem('uq_device_id');
      if (saved) return saved;
      const id = 'dev_' + Math.random().toString(36).slice(2, 10);
      if (global.localStorage) global.localStorage.setItem('uq_device_id', id);
      return id;
    } catch (e) {
      return 'dev_' + Math.random().toString(36).slice(2, 10);
    }
  }

  function normRec(r) {
    if (!r || typeof r !== 'object') {
      return {
        status: 'unseen',
        choice: null,
        selfScore: null,
        updatedAt: 0,
        wrongCount: 0,
        lastWrongAt: 0,
        streak: 0,
        lastValidCorrectAt: 0,
        inWrongBook: false,
        wrongBookUpdatedAt: 0,
        starred: false,
        starredUpdatedAt: 0,
        note: '',
        noteUpdatedAt: 0,
        nextReviewAt: 0,
        mastery: 0,
        conqueredAt: 0,
        answeredRound: 0,
        reviewStage: 0,
        consolidationDueAt: 0
      };
    }
    const status = r.status || 'unseen';
    const inWb = !!r.inWrongBook;
    const wCnt = Number(r.wrongCount) || 0;
    const streak = Number(r.streak) || 0;
    let mastery = 0;
    if (typeof r.mastery === 'number' && !isNaN(r.mastery)) {
      mastery = Math.max(-3, Math.min(3, Math.trunc(r.mastery)));
    } else if (status === 'correct' || status === 'mastered') {
      mastery = Math.min(3, Math.max(1, streak || 1));
    } else if (status === 'wrong' || inWb) {
      mastery = -Math.min(3, Math.max(1, wCnt || 1));
    }
    const conqueredAt = inWb ? 0 : (Number(r.conqueredAt) || 0);
    const answeredRound = Number(r.answeredRound) || ((status && status !== 'unseen') ? 1 : 0);
    const rawStage = Number(r.reviewStage);
    const reviewStage = inWb ? 0 : ((typeof rawStage === 'number' && !isNaN(rawStage)) ? Math.max(0, Math.min(5, Math.trunc(rawStage))) : 0);
    const consolidationDueAt = (inWb || reviewStage < 1 || reviewStage > 4) ? 0 : (Number(r.consolidationDueAt) || 0);
    return {
      status,
      choice: r.choice === undefined ? null : r.choice,
      selfScore: typeof r.selfScore === 'number' ? r.selfScore : null,
      updatedAt: Number(r.updatedAt) || 0,
      wrongCount: wCnt,
      lastWrongAt: Number(r.lastWrongAt) || 0,
      streak,
      lastValidCorrectAt: Number(r.lastValidCorrectAt) || 0,
      inWrongBook: inWb,
      wrongBookUpdatedAt: Number(r.wrongBookUpdatedAt) || 0,
      starred: !!r.starred,
      starredUpdatedAt: Number(r.starredUpdatedAt) || 0,
      note: typeof r.note === 'string' ? r.note : '',
      noteUpdatedAt: Number(r.noteUpdatedAt) || 0,
      nextReviewAt: Number(r.nextReviewAt) || 0,
      mastery,
      conqueredAt,
      answeredRound,
      reviewStage,
      consolidationDueAt
    };
  }

  function mergeRecord(localRaw, remoteRaw) {
    const a = normRec(localRaw);
    const b = normRec(remoteRaw);
    const main = b.updatedAt > a.updatedAt ? b : a;
    const aWbTs = Math.max(a.wrongBookUpdatedAt || 0, a.conqueredAt || 0);
    const bWbTs = Math.max(b.wrongBookUpdatedAt || 0, b.conqueredAt || 0);
    const wbSrc = bWbTs > aWbTs ? b : a;
    const starSrc = b.starredUpdatedAt > a.starredUpdatedAt ? b : a;
    const noteSrc = b.noteUpdatedAt > a.noteUpdatedAt ? b : a;

    let wrongCount = Math.max(a.wrongCount, b.wrongCount);
    if (a.lastWrongAt > 0 && b.lastWrongAt > 0 && Math.abs(a.lastWrongAt - b.lastWrongAt) > 60000) {
      wrongCount = Math.max(wrongCount, a.wrongCount + b.wrongCount);
    }

    const mergedInWb = wbSrc.inWrongBook;
    const mergedConqueredAt = mergedInWb ? 0 : Math.max(wbSrc.conqueredAt || 0, 0);
    const stageSrc = (b.updatedAt >= a.updatedAt ? b : a);
    const mergedReviewStage = mergedInWb ? 0 : Math.max(0, Math.min(5, stageSrc.reviewStage || wbSrc.reviewStage || 0));
    const mergedConsDue = (mergedInWb || mergedReviewStage < 1 || mergedReviewStage > 4)
      ? 0
      : (stageSrc.consolidationDueAt || wbSrc.consolidationDueAt || 0);

    return {
      status: main.status,
      choice: main.choice,
      selfScore: main.selfScore,
      updatedAt: Math.max(a.updatedAt, b.updatedAt),
      wrongCount,
      lastWrongAt: Math.max(a.lastWrongAt, b.lastWrongAt),
      streak: main.streak,
      lastValidCorrectAt: Math.max(a.lastValidCorrectAt, b.lastValidCorrectAt),
      inWrongBook: mergedInWb,
      wrongBookUpdatedAt: wbSrc.wrongBookUpdatedAt,
      starred: starSrc.starred,
      starredUpdatedAt: starSrc.starredUpdatedAt,
      note: noteSrc.note,
      noteUpdatedAt: noteSrc.noteUpdatedAt,
      nextReviewAt: main.nextReviewAt,
      mastery: main.mastery,
      conqueredAt: mergedConqueredAt,
      answeredRound: Math.max(a.answeredRound || 0, b.answeredRound || 0),
      reviewStage: mergedReviewStage,
      consolidationDueAt: mergedConsDue
    };
  }

  function mergeProgress(localProg, remoteProg) {
    const base = createEmptyProgress((localProg && localProg.courseId) || (remoteProg && remoteProg.courseId) || '');
    const lRecs = (localProg && localProg.records) || {};
    const rRecs = (remoteProg && remoteProg.records) || {};
    const allIds = new Set(Object.keys(lRecs).concat(Object.keys(rRecs)));
    allIds.forEach(qid => {
      if (lRecs[qid] && rRecs[qid]) base.records[qid] = mergeRecord(lRecs[qid], rRecs[qid]);
      else base.records[qid] = normRec(lRecs[qid] || rRecs[qid]);
    });

    const lHist = (localProg && Array.isArray(localProg.mockHistory)) ? localProg.mockHistory : [];
    const rHist = (remoteProg && Array.isArray(remoteProg.mockHistory)) ? remoteProg.mockHistory : [];
    const hMap = new Map();
    lHist.concat(rHist).forEach(h => { if (h && h.id) hMap.set(h.id, h); });
    base.mockHistory = Array.from(hMap.values())
      .sort((x, y) => (Number(y.finishedAt) || 0) - (Number(x.finishedAt) || 0))
      .slice(0, 50);

    const lr = (localProg && localProg.resume) || { updatedAt: 0 };
    const rr = (remoteProg && remoteProg.resume) || { updatedAt: 0 };
    base.resume = (Number(rr.updatedAt) || 0) > (Number(lr.updatedAt) || 0) ? rr : lr;
    const lRbt = (localProg && localProg.resumeByTab && typeof localProg.resumeByTab === 'object') ? localProg.resumeByTab : {};
    const rRbt = (remoteProg && remoteProg.resumeByTab && typeof remoteProg.resumeByTab === 'object') ? remoteProg.resumeByTab : {};
    base.resumeByTab = Object.assign({}, rRbt, lRbt);
    const lRnd = (localProg && localProg.rounds && typeof localProg.rounds === 'object') ? localProg.rounds : {};
    const rRnd = (remoteProg && remoteProg.rounds && typeof remoteProg.rounds === 'object') ? remoteProg.rounds : {};
    const rndKeys = new Set(Object.keys(lRnd).concat(Object.keys(rRnd)));
    base.rounds = {};
    rndKeys.forEach(rk => {
      const a = lRnd[rk] || {};
      const b = rRnd[rk] || {};
      base.rounds[rk] = {
        round: Math.max(1, Number(a.round) || 1, Number(b.round) || 1),
        orderMode: ((Number(b.round) || 1) > (Number(a.round) || 1) ? b.orderMode : a.orderMode) === 'random' ? 'random' : 'orig'
      };
    });
    base.qOrder = (localProg && localProg.qOrder) || (remoteProg && remoteProg.qOrder) || {};
    base.easterEggUnlockedAt = Math.max(
      Number(localProg && localProg.easterEggUnlockedAt) || 0,
      Number(remoteProg && remoteProg.easterEggUnlockedAt) || 0
    );
    const lEggs = (localProg && localProg.tabEggs && typeof localProg.tabEggs === 'object') ? localProg.tabEggs : {};
    const rEggs = (remoteProg && remoteProg.tabEggs && typeof remoteProg.tabEggs === 'object') ? remoteProg.tabEggs : {};
    const eggKeys = new Set(Object.keys(lEggs).concat(Object.keys(rEggs)));
    base.tabEggs = {};
    eggKeys.forEach(k => {
      const a = lEggs[k] || {};
      const b = rEggs[k] || {};
      const newer = (Number(b.updatedAt) || Math.max(Number(b.kingAt) || 0, Number(b.grubAt) || 0))
        >= (Number(a.updatedAt) || Math.max(Number(a.kingAt) || 0, Number(a.grubAt) || 0)) ? b : a;
      base.tabEggs[k] = {
        kingAt: Math.max(Number(a.kingAt) || 0, Number(b.kingAt) || 0),
        grubAt: Math.max(Number(a.grubAt) || 0, Number(b.grubAt) || 0),
        lastAcc: typeof newer.lastAcc === 'number' ? newer.lastAcc : 0,
        lastTotal: Number(newer.lastTotal) || 0,
        lastLabel: typeof newer.lastLabel === 'string' ? newer.lastLabel : '',
        updatedAt: Math.max(Number(a.updatedAt) || 0, Number(b.updatedAt) || 0)
      };
    });
    const lDaily = (localProg && localProg.dailyActivity && typeof localProg.dailyActivity === 'object') ? localProg.dailyActivity : {};
    const rDaily = (remoteProg && remoteProg.dailyActivity && typeof remoteProg.dailyActivity === 'object') ? remoteProg.dailyActivity : {};
    const dayKeys = new Set(Object.keys(lDaily).concat(Object.keys(rDaily)));
    base.dailyActivity = {};
    dayKeys.forEach(dk => {
      const v = Math.max(Number(lDaily[dk]) || 0, Number(rDaily[dk]) || 0);
      if (v > 0) base.dailyActivity[dk] = v;
    });
    base.optOrder = (localProg && localProg.optOrder) || (remoteProg && remoteProg.optOrder) || {};
    base.updatedAt = Math.max(Date.now(), (localProg && localProg.updatedAt) || 0, (remoteProg && remoteProg.updatedAt) || 0);
    return base;
  }

  function b64EncodeUtf8(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function b64DecodeUtf8(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function encodeProgressCode(progress) {
    const compactRecs = {};
    Object.keys((progress && progress.records) || {}).forEach(qid => {
      const r = normRec(progress.records[qid]);
      if (r.status === 'unseen' && !r.inWrongBook && !r.starred && !r.note && r.wrongCount === 0 && !r.conqueredAt && r.mastery === 0) return;
      compactRecs[qid] = [
        r.status,
        r.choice,
        r.updatedAt,
        r.wrongCount,
        r.lastWrongAt,
        r.streak,
        r.lastValidCorrectAt,
        r.inWrongBook ? 1 : 0,
        r.wrongBookUpdatedAt,
        r.starred ? 1 : 0,
        r.starredUpdatedAt,
        r.note,
        r.noteUpdatedAt,
        r.mastery,
        r.conqueredAt,
        r.reviewStage || 0,
        r.consolidationDueAt || 0
      ];
    });
    const payload = {
      v: 1,
      c: progress.courseId || '',
      u: progress.updatedAt || Date.now(),
      r: compactRecs,
      h: (progress.mockHistory || []).slice(0, 20),
      d: (progress && progress.dailyActivity && typeof progress.dailyActivity === 'object') ? progress.dailyActivity : {}
    };
    return 'UQZ1:' + b64EncodeUtf8(JSON.stringify(payload));
  }

  function decodeProgressCode(rawText, coursePack) {
    const raw = String(rawText || '').trim();
    const validIds = new Set(((coursePack && coursePack.questions) || []).map(q => q.id));
    const qMap = new Map(((coursePack && coursePack.questions) || []).map(q => [q.id, q]));
    const courseId = (coursePack && coursePack.courseMeta && coursePack.courseMeta.courseId) || '';

    if (raw.startsWith('UQZ1:')) {
      const data = JSON.parse(b64DecodeUtf8(raw.slice(5)));
      if (!data || typeof data !== 'object') throw new Error('UQZ1 载荷无效');
      const prog = createEmptyProgress(courseId || data.c);
      prog.updatedAt = Number(data.u) || Date.now();
      let importedCount = 0;
      if (data.r && typeof data.r === 'object') {
        Object.keys(data.r).forEach(qid => {
          if (validIds.size > 0 && !validIds.has(qid)) return;
          const a = data.r[qid];
          if (!Array.isArray(a) || a.length < 13) return;
          prog.records[qid] = normRec({
            status: a[0], choice: a[1], updatedAt: a[2],
            wrongCount: a[3], lastWrongAt: a[4], streak: a[5], lastValidCorrectAt: a[6],
            inWrongBook: !!a[7], wrongBookUpdatedAt: a[8],
            starred: !!a[9], starredUpdatedAt: a[10],
            note: a[11] || '', noteUpdatedAt: a[12],
            mastery: a.length >= 14 ? a[13] : undefined,
            conqueredAt: a.length >= 15 ? a[14] : 0,
            reviewStage: a.length >= 16 ? a[15] : 0,
            consolidationDueAt: a.length >= 17 ? a[16] : 0
          });
          importedCount++;
        });
      }
      if (Array.isArray(data.h)) prog.mockHistory = data.h;
      if (data.d && typeof data.d === 'object' && !Array.isArray(data.d)) {
        Object.keys(data.d).forEach(dk => {
          const n = Number(data.d[dk]) || 0;
          if (/^\d{4}-\d{2}-\d{2}$/.test(dk) && n > 0) prog.dailyActivity[dk] = n;
        });
      }
      return { format: 'UQZ1', progress: prog, count: importedCount, prefs: null };
    }

    if (raw.startsWith('HVI1:')) {
      const data = JSON.parse(b64DecodeUtf8(raw.slice(5)));
      if (!data || typeof data !== 'object') throw new Error('HVI1 载荷无效');
      const prog = createEmptyProgress(courseId);
      const ts = Date.now() - 1000;
      let importedCount = 0;

      if (data.e && typeof data.e === 'object') {
        Object.keys(data.e).forEach(qid => {
          const q = qMap.get(qid);
          const arr = data.e[qid];
          if (!q || !Array.isArray(arr) || arr.length !== 2) return;
          const choiceStr = String(arr[0] || '');
          const isOk = !!arr[1];
          prog.records[qid] = normRec({
            status: isOk ? 'correct' : 'wrong',
            choice: choiceStr ? choiceStr.split('') : [],
            updatedAt: ts,
            wrongCount: isOk ? 0 : 1,
            lastWrongAt: isOk ? 0 : ts,
            streak: isOk ? 1 : 0,
            lastValidCorrectAt: isOk ? ts : 0,
            inWrongBook: !isOk,
            wrongBookUpdatedAt: ts
          });
          importedCount++;
        });
      }

      if (data.j && typeof data.j === 'object') {
        Object.keys(data.j).forEach(qid => {
          const q = qMap.get(qid);
          const arr = data.j[qid];
          if (!q || !Array.isArray(arr) || arr.length !== 2) return;
          const isTrue = String(arr[0]) === '√';
          const isOk = !!arr[1];
          prog.records[qid] = normRec({
            status: isOk ? 'correct' : 'wrong',
            choice: isTrue,
            updatedAt: ts,
            wrongCount: isOk ? 0 : 1,
            lastWrongAt: isOk ? 0 : ts,
            streak: isOk ? 1 : 0,
            lastValidCorrectAt: isOk ? ts : 0,
            inWrongBook: !isOk,
            wrongBookUpdatedAt: ts
          });
          importedCount++;
        });
      }

      if (Array.isArray(data.m)) {
        data.m.forEach(qid => {
          if (validIds.size > 0 && !validIds.has(qid)) return;
          const cur = normRec(prog.records[qid]);
          cur.status = 'mastered';
          cur.updatedAt = ts;
          cur.inWrongBook = false;
          cur.wrongBookUpdatedAt = ts;
          prog.records[qid] = cur;
          importedCount++;
        });
      }

      if (Array.isArray(data.w)) {
        data.w.forEach(qid => {
          if (validIds.size > 0 && !validIds.has(qid)) return;
          const cur = normRec(prog.records[qid]);
          cur.inWrongBook = true;
          cur.wrongBookUpdatedAt = ts;
          cur.wrongCount = Math.max(1, cur.wrongCount);
          cur.lastWrongAt = Math.max(cur.lastWrongAt, ts);
          prog.records[qid] = cur;
          importedCount++;
        });
      }

      if (importedCount === 0 && (Object.keys(data.e || {}).length + Object.keys(data.j || {}).length + (data.m || []).length + (data.w || []).length) > 0) {
        throw new Error('该进度码属于其他课程，请先切换到对应课程再导入');
      }
      const prefs = {};
      if (data.t === 'd' || data.t === 'l') prefs.theme = data.t === 'd' ? 'dark' : 'light';
      if (data.i === 0 || data.i === 1) prefs.imgAlwaysShow = !!data.i;
      return { format: 'HVI1', progress: prog, count: importedCount, prefs };
    }

    if (raw.startsWith('PS1:')) {
      const data = JSON.parse(atob(raw.slice(4)));
      if (!data || typeof data !== 'object') throw new Error('PS1 载荷无效');
      const prog = createEmptyProgress(courseId);
      const ts = Date.now() - 1000;
      let importedCount = 0;
      let rawTotal = Object.keys(data.c || {}).length + Object.keys(data.j || {}).length + (data.m || []).length + (data.w || []).length;
      if (data.c && typeof data.c === 'object') {
        Object.keys(data.c).forEach(qid => {
          const arr = data.c[qid];
          if (!qMap.get(qid) || !Array.isArray(arr) || arr.length !== 2) return;
          const choiceStr = String(arr[0] || '');
          const isOk = !!arr[1];
          prog.records[qid] = normRec({ status: isOk ? 'correct' : 'wrong', choice: choiceStr ? choiceStr.split('') : [], updatedAt: ts, wrongCount: isOk ? 0 : 1, lastWrongAt: isOk ? 0 : ts, streak: isOk ? 1 : 0, lastValidCorrectAt: isOk ? ts : 0, inWrongBook: !isOk, wrongBookUpdatedAt: ts });
          importedCount++;
        });
      }
      if (data.j && typeof data.j === 'object') {
        Object.keys(data.j).forEach(qid => {
          const arr = data.j[qid];
          if (!qMap.get(qid) || !Array.isArray(arr) || arr.length !== 2) return;
          const isTrue = String(arr[0]) === 'T' || String(arr[0]) === '√';
          const isOk = !!arr[1];
          prog.records[qid] = normRec({ status: isOk ? 'correct' : 'wrong', choice: isTrue, updatedAt: ts, wrongCount: isOk ? 0 : 1, lastWrongAt: isOk ? 0 : ts, streak: isOk ? 1 : 0, lastValidCorrectAt: isOk ? ts : 0, inWrongBook: !isOk, wrongBookUpdatedAt: ts });
          importedCount++;
        });
      }
      if (Array.isArray(data.m)) {
        data.m.forEach(qid => { if (validIds.has(qid)) { const c = normRec(prog.records[qid]); c.status = 'mastered'; c.updatedAt = ts; c.inWrongBook = false; c.wrongBookUpdatedAt = ts; prog.records[qid] = c; importedCount++; } });
      }
      if (Array.isArray(data.w)) {
        data.w.forEach(qid => { if (validIds.has(qid)) { const c = normRec(prog.records[qid]); c.inWrongBook = true; c.wrongBookUpdatedAt = ts; c.wrongCount = Math.max(1, c.wrongCount); c.lastWrongAt = Math.max(c.lastWrongAt, ts); prog.records[qid] = c; importedCount++; } });
      }
      if (importedCount === 0 && rawTotal > 0) throw new Error('该 PS1 进度码属于《电力工程》，请先切换到对应课程再导入');
      const prefs = (data.t === 'd' || data.t === 'l') ? { theme: data.t === 'd' ? 'dark' : 'light' } : null;
      return { format: 'PS1', progress: prog, count: importedCount, prefs };
    }

    if (raw.startsWith('EM1:')) {
      const data = JSON.parse(atob(raw.slice(4)));
      if (!data || typeof data !== 'object') throw new Error('EM1 载荷无效');
      const prog = createEmptyProgress(courseId);
      const ts = Date.now() - 1000;
      let importedCount = 0;
      let rawTotal = Object.keys(data.e || {}).length + (data.m || []).length + (data.w || []).length;
      if (data.e && typeof data.e === 'object') {
        Object.keys(data.e).forEach(qid => {
          const arr = data.e[qid];
          if (!qMap.get(qid) || !Array.isArray(arr) || arr.length !== 2) return;
          const choiceStr = String(arr[0] || '');
          const isOk = !!arr[1];
          prog.records[qid] = normRec({ status: isOk ? 'correct' : 'wrong', choice: choiceStr ? choiceStr.split('') : [], updatedAt: ts, wrongCount: isOk ? 0 : 1, lastWrongAt: isOk ? 0 : ts, streak: isOk ? 1 : 0, lastValidCorrectAt: isOk ? ts : 0, inWrongBook: !isOk, wrongBookUpdatedAt: ts });
          importedCount++;
        });
      }
      if (Array.isArray(data.m)) {
        data.m.forEach(qid => { if (validIds.has(qid)) { const c = normRec(prog.records[qid]); c.status = 'mastered'; c.updatedAt = ts; c.inWrongBook = false; c.wrongBookUpdatedAt = ts; prog.records[qid] = c; importedCount++; } });
      }
      if (Array.isArray(data.w)) {
        data.w.forEach(qid => { if (validIds.has(qid)) { const c = normRec(prog.records[qid]); c.inWrongBook = true; c.wrongBookUpdatedAt = ts; c.wrongCount = Math.max(1, c.wrongCount); c.lastWrongAt = Math.max(c.lastWrongAt, ts); prog.records[qid] = c; importedCount++; } });
      }
      if (importedCount === 0 && rawTotal > 0) throw new Error('该 EM1 进度码属于《电工材料基础》，请先切换到对应课程再导入');
      const prefs = {};
      if (data.t === 'd' || data.t === 'l') prefs.theme = data.t === 'd' ? 'dark' : 'light';
      if (data.i === 0 || data.i === 1) prefs.imgAlwaysShow = !!data.i;
      return { format: 'EM1', progress: prog, count: importedCount, prefs };
    }

    throw new Error('格式不支持：请粘贴 UQZ1: / HVI1: / PS1: / EM1: 开头的进度码');
  }

  UQ.merge = {
    createEmptyProgress,
    generateDeviceId,
    normRec,
    mergeRecord,
    mergeProgress,
    encodeProgressCode,
    decodeProgressCode
  };
})(window);
