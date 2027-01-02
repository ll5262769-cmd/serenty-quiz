(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  const FIVE_LEVEL_MAP = {
    '优': 95, '优秀': 95, 'a': 95, 'a+': 98, 'a-': 92,
    '良': 85, '良好': 85, 'b': 85, 'b+': 88, 'b-': 82,
    '中': 75, '中等': 75, 'c': 75, 'c+': 78, 'c-': 72,
    '及格': 65, 'd': 65, 'd+': 68, 'd-': 62,
    '不及格': 0, '未通过': 0, 'f': 0
  };
  const PASS_WORDS = ['合格', '通过', '免修', 'p', 'pass'];
  const FAIL_WORDS = ['不合格', '不通过', '缺考', '作弊', '旷考', 'np', 'fail'];

  function createEmptyArchive() {
    return {
      records: [],
      gpaScale: 'hrbust', // 'hrbust' | 'std4' | 'pku4'
      scopeFilter: 'all', // 'all' | 'core'
      privacyBlur: false,
      lastSyncedAt: 0,
      lastNewCount: 0
    };
  }

  function normCourseKey(name, code) {
    const normalizedCode=String(code||'').replace(/\s+/g,'').toLowerCase();
    if(normalizedCode)return 'code:'+normalizedCode;
    const cleanName = String(name || '')
      .replace(/[（(][^）)]*[）)]/g, '')
      .replace(/[\s·\-_:：,，.。/]/g, '')
      .toLowerCase();
    if (cleanName) return cleanName;
    return String(code || '').replace(/\s+/g, '').toLowerCase();
  }

  function normTerm(raw) {
    const s = String(raw || '').trim();
    if (!s) return { termKey: '0000-0', termLabel: '未分学期' };

    let m = s.match(/(\d{4})\s*[-–~\/年]\s*(\d{4})[^\d]*?([123一二三秋春夏])/);
    if (m) {
      const y1 = m[1];
      const y2 = m[2];
      const tRaw = m[3];
      const sem = (tRaw === '2' || tRaw === '二' || tRaw === '春') ? 2 : ((tRaw === '3' || tRaw === '三' || tRaw === '夏') ? 3 : 1);
      const season = sem === 1 ? '秋' : (sem === 2 ? '春' : '夏');
      return { termKey: `${y1}-${y2}-${sem}`, termLabel: `${sem === 1 ? y1 : y2}${season}` };
    }
    m = s.match(/(\d{4})\s*(秋|春|夏|上|下)/);
    if (m) {
      const yr = parseInt(m[1], 10);
      const ch = m[2];
      if (ch === '秋' || ch === '上') {
        return { termKey: `${yr}-${yr + 1}-1`, termLabel: `${yr}秋` };
      }
      if (ch === '夏') {
        return { termKey: `${yr - 1}-${yr}-3`, termLabel: `${yr}夏` };
      }
      return { termKey: `${yr - 1}-${yr}-2`, termLabel: `${yr}春` };
    }
    m = s.match(/(\d{4})[^\d](\d)/);
    if (m) {
      const yr = parseInt(m[1], 10);
      const sem = parseInt(m[2], 10) >= 2 ? 2 : 1;
      return { termKey: `${yr}-${yr + 1}-${sem}`, termLabel: `${sem === 1 ? yr : yr + 1}${sem === 1 ? '秋' : '春'}` };
    }
    return { termKey: s, termLabel: s.slice(0, 14) };
  }

  function normCategory(raw) {
    const s = String(raw || '').trim();
    if (/必修/.test(s)) return 'required';
    if (/限选/.test(s)) return 'limited';
    if (/任选|公选|选修|通识/.test(s)) return 'elective';
    return 'other';
  }

  function parseScoreValue(rawScore) {
    const s = String(rawScore == null ? '' : rawScore).trim();
    if (!s) return { numeric: null, passed: false, isPassFail: false, isEmpty: true, display: '—' };
    const low = s.toLowerCase();
    if (PASS_WORDS.indexOf(low) >= 0) {
      return { numeric: null, passed: true, isPassFail: true, isEmpty: false, display: s };
    }
    if (FAIL_WORDS.indexOf(low) >= 0) {
      return { numeric: null, passed: false, isPassFail: true, isEmpty: false, display: s };
    }
    if (Object.prototype.hasOwnProperty.call(FIVE_LEVEL_MAP, low)) {
      const num = FIVE_LEVEL_MAP[low];
      return { numeric: num, passed: num >= 60, isPassFail: false, isEmpty: false, display: s };
    }
    const match=s.match(/^(\d+(?:\.\d+)?)\s*(?:分|%)?$/);
    if(match&&Number(match[1])<=100){
      const numeric=Number(match[1]);
      return {numeric,passed:numeric>=60,isPassFail:false,isEmpty:false,display:s};
    }
    return {numeric:null,passed:false,isPassFail:false,isEmpty:true,needsReview:true,display:s};
  }

  function scoreToGpa(scoreNum, scale) {
    if (scoreNum === null || scoreNum === undefined || isNaN(scoreNum)) return null;
    const n = Math.max(0, Math.min(100, Number(scoreNum)));
    const sc = scale || 'hrbust';
    if (n < 60) return 0;
    if (sc === 'std4') {
      if (n >= 90) return 4;
      if (n >= 80) return 3;
      if (n >= 70) return 2;
      return 1;
    }
    if (sc === 'pku4') {
      return Number(Math.max(0, 4 - 3 * Math.pow(100 - n, 2) / 1600).toFixed(3));
    }
    // hrbust 5-point scale: (score - 50) / 10
    return Number(Math.min(5, Math.max(0, (n - 50) / 10)).toFixed(3));
  }

  function normRecord(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const courseName = String(raw.courseName || raw.name || '').trim().slice(0, 80);
    if (!courseName) return null;
    const courseCode = String(raw.courseCode || raw.code || '').trim().slice(0, 32);
    const termObj = normTerm(raw.term || raw.termKey || raw.termLabel || '');
    const credit = Math.max(0, Number(raw.credit) || 0);
    const rawScore = raw.rawScore !== undefined ? String(raw.rawScore).trim() : (raw.score !== undefined ? String(raw.score).trim() : '');
    const categoryRaw = String(raw.category || '').trim();
    const category = (categoryRaw === 'required' || categoryRaw === 'limited' || categoryRaw === 'elective' || categoryRaw === 'other')
      ? categoryRaw
      : normCategory(categoryRaw);
    const examType = String(raw.examType || '正常').trim().slice(0, 20);
    const id = (typeof raw.id === 'string' && raw.id.trim())
      ? raw.id.trim()
      : ('gr_' + Math.random().toString(36).slice(2, 10));
    return {
      id,
      term: termObj.termKey,
      termLabel: termObj.termLabel,
      courseCode,
      independent:raw.independent===true,
      courseName,
      credit: Number(credit.toFixed(2)),
      rawScore,
      category,
      categoryLabel: categoryRaw || (category === 'required' ? '必修' : (category === 'limited' ? '限选' : (category === 'elective' ? '任选' : '其他'))),
      examType,
      source: String(raw.source || 'manual').trim(),
      isNew: !!raw.isNew,
      updatedAt: Number(raw.updatedAt) || Date.now()
    };
  }

  function normArchive(raw) {
    const base = createEmptyArchive();
    if (!raw || typeof raw !== 'object') return base;
    base.records = Array.isArray(raw.records) ? raw.records.map(normRecord).filter(Boolean) : [];
    base.gpaScale = (raw.gpaScale === 'std4' || raw.gpaScale === 'pku4') ? raw.gpaScale : 'hrbust';
    base.scopeFilter = raw.scopeFilter === 'core' ? 'core' : 'all';
    base.privacyBlur = !!raw.privacyBlur;
    base.lastSyncedAt = Number(raw.lastSyncedAt) || 0;
    base.lastNewCount = Number(raw.lastNewCount) || 0;
    return base;
  }

  function dedupeEffectiveRecords(records) {
    const list = (Array.isArray(records) ? records : []).map(normRecord).filter(Boolean);
    const byCourse = new Map();
    list.forEach(r => {
      const key = r.independent?'independent:'+r.id:normCourseKey(r.courseName, r.courseCode);
      if (!byCourse.has(key)) byCourse.set(key, []);
      byCourse.get(key).push(r);
    });
    const supersededIds = new Set();
    const effectiveRecords = [];
    byCourse.forEach(group => {
      if (group.length === 1) {
        effectiveRecords.push(group[0]);
        return;
      }
      // Keep the highest effective score (retake/makeup credit counted ONLY once)
      const ranked = group.slice().sort((a, b) => {
        const pa = parseScoreValue(a.rawScore);
        const pb = parseScoreValue(b.rawScore);
        const aVal = pa.isEmpty ? -2 : (pa.isPassFail ? (pa.passed ? 60 : -1) : pa.numeric);
        const bVal = pb.isEmpty ? -2 : (pb.isPassFail ? (pb.passed ? 60 : -1) : pb.numeric);
        if (bVal !== aVal) return bVal - aVal;
        return b.term.localeCompare(a.term);
      });
      effectiveRecords.push(ranked[0]);
      for (let i = 1; i < ranked.length; i++) supersededIds.add(ranked[i].id);
    });
    return { effectiveRecords, supersededIds };
  }

  function computeSummary(records, opts) {
    const o = opts || {};
    const scale = (o.gpaScale === 'std4' || o.gpaScale === 'pku4') ? o.gpaScale : 'hrbust';
    const scope = o.scopeFilter === 'core' ? 'core' : 'all';
    const all = (Array.isArray(records) ? records : []).map(normRecord).filter(Boolean);
    const scoped = scope === 'core'
      ? all.filter(r => r.category === 'required' || r.category === 'limited')
      : all;

    const { effectiveRecords, supersededIds } = dedupeEffectiveRecords(scoped);
    let weightedSum = 0;
    let gpaSum = 0;
    let numericCredits = 0;
    let totalCredits = 0;
    let passedCount = 0;
    let failedCount = 0;
    let courseCount = 0;

    const termMap = new Map();
    effectiveRecords.forEach(r => {
      const sv = parseScoreValue(r.rawScore);
      if (sv.isEmpty) return;
      courseCount++;
      const cr = Number(r.credit) || 0;
      if (sv.passed) {
        passedCount++;
        totalCredits += cr;
      } else {
        failedCount++;
      }
      if (!sv.isPassFail && sv.numeric !== null && cr > 0) {
        const gp = scoreToGpa(sv.numeric, scale);
        weightedSum += sv.numeric * cr;
        gpaSum += gp * cr;
        numericCredits += cr;
      }
      if (!termMap.has(r.term)) {
        termMap.set(r.term, { term: r.term, label: r.termLabel || r.term, wSum: 0, gSum: 0, nCr: 0, cr: 0, count: 0 });
      }
      const tb = termMap.get(r.term);
      tb.count++;
      if (sv.passed) tb.cr += cr;
      if (!sv.isPassFail && sv.numeric !== null && cr > 0) {
        tb.wSum += sv.numeric * cr;
        tb.gSum += scoreToGpa(sv.numeric, scale) * cr;
        tb.nCr += cr;
      }
    });

    const termSeries = Array.from(termMap.values())
      .sort((a, b) => a.term.localeCompare(b.term))
      .map(tb => ({
        term: tb.term,
        label: tb.label,
        weightedAvg: tb.nCr > 0 ? Number((tb.wSum / tb.nCr).toFixed(2)) : null,
        gpa: tb.nCr > 0 ? Number((tb.gSum / tb.nCr).toFixed(3)) : null,
        credits: Number(tb.cr.toFixed(2)),
        count: tb.count
      }));

    return {
      gpaScale: scale,
      scopeFilter: scope,
      weightedAvg: numericCredits > 0 ? Number((weightedSum / numericCredits).toFixed(2)) : null,
      gpa: numericCredits > 0 ? Number((gpaSum / numericCredits).toFixed(3)) : null,
      weightedSum:Number(weightedSum.toFixed(4)),gpaSum:Number(gpaSum.toFixed(4)),
      numericCredits: Number(numericCredits.toFixed(2)),
      totalCredits: Number(totalCredits.toFixed(2)),
      courseCount,
      passedCount,
      failedCount,
      effectiveRecords,
      supersededIds,
      termSeries
    };
  }

  function simulateWhatIf(records, opts) {
    const o = opts || {};
    const scale = (o.gpaScale === 'std4' || o.gpaScale === 'pku4') ? o.gpaScale : 'hrbust';
    const scope = o.scopeFilter === 'core' ? 'core' : 'all';
    const overrides = (o.overrides && typeof o.overrides === 'object') ? o.overrides : {};
    const extraCourses = Array.isArray(o.extraCourses) ? o.extraCourses : [];
    const base = computeSummary(records, { gpaScale: scale, scopeFilter: scope });

    const simList = (Array.isArray(records) ? records : []).map(r => {
      if (!r) return null;
      const copy = Object.assign({}, r);
      if (Object.prototype.hasOwnProperty.call(overrides, copy.id)) {
        const val = overrides[copy.id];
        if (val !== '' && val !== null && val !== undefined && !isNaN(Number(val))) {
          copy.rawScore = String(Math.max(0, Math.min(100, Number(val))));
        }
      }
      return copy;
    }).filter(Boolean);

    extraCourses.forEach((ex, i) => {
      if (!ex || !(Number(ex.credit) > 0)) return;
      simList.push({
        id: 'sim_ex_' + i,
        term: '9999-1',
        termLabel: '目标模拟',
        courseCode: 'SIM' + i,
        courseName: String(ex.name || `模拟课程${i + 1}`),
        credit: Number(ex.credit),
        rawScore: String(Math.max(0, Math.min(100, Number(ex.score) || 0))),
        category: 'required',
        examType: '模拟'
      });
    });

    const next = computeSummary(simList, { gpaScale: scale, scopeFilter: scope });
    const deltaAvg = (base.weightedAvg !== null && next.weightedAvg !== null)
      ? Number((next.weightedAvg - base.weightedAvg).toFixed(2)) : 0;
    const deltaGpa = (base.gpa !== null && next.gpa !== null)
      ? Number((next.gpa - base.gpa).toFixed(3)) : 0;

    let neededAvg = null;
    let achievable = null;
    const targetAvg = Number(o.targetAvg);
    const futureCr = Number(o.futureCredits);
    if (!isNaN(targetAvg) && targetAvg > 0 && !isNaN(futureCr) && futureCr > 0) {
      const curCr = base.numericCredits || 0;
      const curSum = curCr * (base.weightedAvg || 0);
      const rawNeed = (targetAvg * (curCr + futureCr) - curSum) / futureCr;
      neededAvg = Number(rawNeed.toFixed(2));
      achievable = rawNeed <= 100;
    }

    return { base, next, deltaAvg, deltaGpa, neededAvg, achievable };
  }

  function parsePastedGradesText(rawText) {
    const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) return { ok: false, records: [], skippedLines: 0 };

    const splitCols = (ln) => {
      if (ln.indexOf('\t') >= 0) return ln.split('\t').map(c => c.trim());
      return ln.split(/\s{2,}/).map(c => c.trim());
    };

    let headerIdx = -1;
    let colMap = null;
    for (let i = 0; i < Math.min(5, lines.length); i++) {
      const cols = splitCols(lines[i]);
      const joined = cols.join(' ');
      if (/课程|科目/.test(joined) && /成绩|分数/.test(joined)) {
        headerIdx = i;
        colMap = {};
        cols.forEach((c, ci) => {
          if (/学年|学期/.test(c) && colMap.term === undefined) colMap.term = ci;
          else if (/课程号|课程代码|编号/.test(c) && colMap.code === undefined) colMap.code = ci;
          else if (/课程名|课程名称|科目/.test(c) && colMap.name === undefined) colMap.name = ci;
          else if (/学分/.test(c) && colMap.credit === undefined) colMap.credit = ci;
          else if (/^(?:总评|最终|有效)?成绩$|^分数$/.test(c) && colMap.score === undefined) colMap.score = ci;
          else if (/成绩|分数/.test(c) && colMap.score === undefined) colMap.score = ci;
          else if (/属性|性质|类别|课程类型/.test(c) && colMap.category === undefined) colMap.category = ci;
          else if (/修读|考试性质|考试类型|方式/.test(c) && colMap.examType === undefined) colMap.examType = ci;
        });
        break;
      }
    }

    const records = [];
    let skippedLines = 0;
    const startIdx = headerIdx >= 0 ? headerIdx + 1 : 0;

    for (let i = startIdx; i < lines.length; i++) {
      const cols = splitCols(lines[i]);
      if (cols.length < 3) { skippedLines++; continue; }
      let term = '', code = '', name = '', credit = 0, rawScore = '', category = '', examType = '正常';
      if (colMap && colMap.name !== undefined && colMap.score !== undefined) {
        term = colMap.term !== undefined ? (cols[colMap.term] || '') : '';
        code = colMap.code !== undefined ? (cols[colMap.code] || '') : '';
        name = cols[colMap.name] || '';
        credit = colMap.credit !== undefined ? (parseFloat(cols[colMap.credit]) || 0) : 0;
        rawScore = cols[colMap.score] || '';
        category = colMap.category !== undefined ? (cols[colMap.category] || '') : '';
        examType = colMap.examType !== undefined ? (cols[colMap.examType] || '正常') : '正常';
      } else {
        // Heuristic fallback for headerless pasted rows
        const termHit = cols.find(c => /\d{4}[-–~\/年]\d{4}|\d{4}[秋春夏]/.test(c));
        if (termHit) term = termHit;
        const scoreCandidates = cols.filter(c => /^(?:优|优秀|良|良好|中|中等|及格|不及格|合格|不合格|通过|不通过)$/.test(c) || (/^\d{1,3}(?:\.\d+)?$/.test(c) && parseFloat(c) >= 0 && parseFloat(c) <= 100));
        if (scoreCandidates.length >= 1) {
          // Pick credit (usually <= 12 with decimals) vs score (usually >= 10 or five-level word)
          const nonTerm = cols.filter(c => c !== termHit);
          const textCols = nonTerm.filter(c => /[\u4e00-\u9fa5A-Za-z]/.test(c) && !/^(?:优|优秀|良|良好|中|中等|及格|不及格|合格|不合格|通过|不通过|必修|限选|任选|选修|公选|通识|正常|补考|重修)$/.test(c) && !/^[A-Za-z0-9\-_]{5,}$/.test(c));
          name = textCols[0] || '';
          const catCol = nonTerm.find(c => /^(?:必修|限选|任选|选修|公选|通识|学科基础|专业必修|公共必修)/.test(c));
          if (catCol) category = catCol;
          const etCol = nonTerm.find(c => /补考|重修|缓考/.test(c));
          if (etCol) examType = etCol;
          const nums = nonTerm.filter(c => /^\d+(?:\.\d+)?$/.test(c)).map(c => ({ raw: c, val: parseFloat(c) }));
          const fiveCol = nonTerm.find(c => /^(?:优|优秀|良|良好|中|中等|及格|不及格|合格|不合格|通过|不通过)$/.test(c));
          if (fiveCol) {
            rawScore = fiveCol;
            const crObj = nums.find(n => n.val > 0 && n.val <= 15);
            if (crObj) credit = crObj.val;
          } else if (nums.length >= 2) {
            const crIdx = nums.findIndex(n => n.val > 0 && n.val <= 15 && n.val % 0.5 === 0);
            if (crIdx >= 0) {
              credit = nums[crIdx].val;
              const scCandidates = nums.filter((_, idx) => idx !== crIdx && nums[idx].val <= 100);
              rawScore = scCandidates.length > 0 ? scCandidates[scCandidates.length - 1].raw : '';
            } else {
              credit = nums[0].val <= 15 ? nums[0].val : 0;
              rawScore = nums[nums.length - 1].raw;
            }
          } else if (nums.length === 1) {
            rawScore = nums[0].raw;
          }
        }
      }
      if (!name || !rawScore) { skippedLines++; continue; }
      const rec = normRecord({ term, courseCode: code, courseName: name, credit, rawScore, category, examType, source: 'paste' });
      if (rec) records.push(rec);
      else skippedLines++;
    }
    return { ok: records.length > 0, records, skippedLines };
  }

  function mergeGradesArchive(prevArchive, incomingRecords, source) {
    const base = normArchive(prevArchive);
    const incoming = (Array.isArray(incomingRecords) ? incomingRecords : []).map(normRecord).filter(Boolean);
    const byKey = new Map();
    const out = base.records.map(r => Object.assign({}, r));
    out.forEach((r, idx) => {
      const k = r.independent?'separate:'+r.id:`${r.term}|${normCourseKey(r.courseName, r.courseCode)}|${r.examType || '正常'}`;
      byKey.set(k, idx);
    });
    let newCount = 0;
    let updatedCount = 0;
    incoming.forEach(inc => {
      const k = inc.independent?'separate:'+inc.id:`${inc.term}|${normCourseKey(inc.courseName, inc.courseCode)}|${inc.examType || '正常'}`;
      if (byKey.has(k)) {
        const idx = byKey.get(k);
        const old = out[idx];
        const oldEmpty = parseScoreValue(old.rawScore).isEmpty;
        const incEmpty = parseScoreValue(inc.rawScore).isEmpty;
        if (!incEmpty && (oldEmpty || old.rawScore !== inc.rawScore)) {
          out[idx] = Object.assign({}, old, inc, {
            id: old.id,
            source: source || inc.source || old.source,
            isNew: oldEmpty ? true : old.isNew,
            updatedAt: Date.now()
          });
          if (oldEmpty) newCount++;
          else updatedCount++;
        } else if (inc.credit > 0 && !(old.credit > 0)) {
          out[idx].credit = inc.credit;
          out[idx].updatedAt = Date.now();
          updatedCount++;
        }
      } else {
        out.push(Object.assign({}, inc, {
          source: source || inc.source || 'campus',
          isNew: !parseScoreValue(inc.rawScore).isEmpty,
          updatedAt: Date.now()
        }));
        byKey.set(k, out.length - 1);
        newCount++;
      }
    });
    return {
      archive: Object.assign({}, base, {
        records: out,
        lastSyncedAt: Date.now(),
        lastNewCount: newCount
      }),
      newCount,
      updatedCount
    };
  }

  UQ.grades = {
    createEmptyArchive,
    normTerm,
    normCourseKey,
    normCategory,
    normRecord,
    normArchive,
    parseScoreValue,
    scoreToGpa,
    dedupeEffectiveRecords,
    computeSummary,
    simulateWhatIf,
    parsePastedGradesText,
    mergeGradesArchive
  };
})(window);
