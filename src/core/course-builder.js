(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  function stripCodeFences(raw) {
    const t = String(raw || '').trim();
    const m = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (m && m[1]) return m[1].trim();
    return t;
  }

  function repairLooseJson(str) {
    return String(str || '')
      .replace(/^\uFEFF/, '')
      .replace(/,\s*([}\]])/g, '$1')
      .trim();
  }

  function parseAnswerLetters(rawAns) {
    const s = String(rawAns || '').toUpperCase().replace(/[^A-H]/g, '');
    return Array.from(new Set(s.split('')));
  }

  function slugId(raw) {
    const clean = String(raw || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return clean ? clean.slice(0, 28) : ('course-' + Date.now().toString(36));
  }

  function buildMetaScaffold(opts, totalQuestions, hasChoices, hasJudge, hasCloze, hasFlash) {
    const title = String((opts && opts.title) || '新建专业课').trim().slice(0, 48);
    const courseId = String((opts && opts.courseId) || slugId(title)).trim();
    const subtitle = String((opts && opts.subtitle) || '离线速导题库').trim().slice(0, 60);
    const tabs = [];
    if (hasChoices) tabs.push({ id: 'exam', label: '选择题', kinds: ['single', 'multi'] });
    if (hasJudge) tabs.push({ id: 'judge', label: '判断题', kinds: ['judge'] });
    if (hasCloze) tabs.push({ id: 'cloze', label: '填空题', kinds: ['cloze'] });
    if (hasFlash) tabs.push({ id: 'bank', label: '问答背诵', kinds: ['flashcard'] });
    if (tabs.length === 0) tabs.push({ id: 'exam', label: '选择题', kinds: ['single', 'multi'] });
    return {
      courseId,
      title,
      subtitle,
      version: '1.0',
      accent: 'navy',
      groups: [{ id: 'g-default', name: '导入题库', accent: 'navy' }],
      topics: [{ id: 't-default', name: '默认专题', shortName: '综合', groupId: 'g-default' }],
      tabs,
      mockPresets: hasChoices ? [{
        id: 'quick20',
        name: '快速随机练 20 题',
        durationMin: 20,
        poolGroupIds: [],
        rules: [{ kind: 'single', count: Math.min(20, totalQuestions), score: 5 }]
      }] : []
    };
  }

  function parseSingleBlock(blockText, idx) {
    const lines = blockText.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) return null;

    let answerRaw = '';
    let expRaw = '';
    const optMap = new Map();
    const stemLines = [];
    let mode = 'stem'; // 'stem' | 'opt' | 'ans' | 'exp'

    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const expMatch = ln.match(/^(?:【\s*(?:解析|详解|解答|说明)\s*】|(?:参考)?(?:解析|详解)\s*[:：])\s*(.*)$/);
      if (expMatch) {
        mode = 'exp';
        expRaw += (expRaw ? '\n' : '') + expMatch[1].trim();
        continue;
      }
      const ansMatch = ln.match(/^(?:【\s*(?:参考)?答案\s*】|(?:参考|标准)?答案\s*[:：])\s*(.*)$/);
      if (ansMatch) {
        mode = 'ans';
        answerRaw += (answerRaw ? ' ' : '') + ansMatch[1].trim();
        continue;
      }
      // Inline multiple options on one line e.g. "A. xxx  B. yyy  C. zzz  D. www"
      const inlineOpts = ln.match(/(?:^|\s)[A-H][\.、\)\.．]\s*[^]+?(?=(?:\s+[A-H][\.、\)\.．]\s)|$)/g);
      if (mode !== 'ans' && mode !== 'exp' && inlineOpts && inlineOpts.length >= 2 && /^\s*A[\.、\)\.．]/.test(ln)) {
        inlineOpts.forEach(tok => {
          const om = tok.trim().match(/^([A-H])[\.、\)\.．]\s*(.+)$/);
          if (om) optMap.set(om[1], om[2].trim());
        });
        mode = 'opt';
        continue;
      }
      const optMatch = ln.match(/^([A-H])[\.、\)\.．\s]\s*(.+)$/);
      if (mode !== 'ans' && mode !== 'exp' && optMatch && (optMap.size > 0 || optMatch[1] === 'A' || /^([A-H])[\.、\)\.．]/.test(ln))) {
        optMap.set(optMatch[1], optMatch[2].trim());
        mode = 'opt';
        continue;
      }
      if (mode === 'exp') { expRaw += (expRaw ? '\n' : '') + ln; continue; }
      if (mode === 'ans') { answerRaw += (answerRaw ? '\n' : '') + ln; continue; }
      if (mode === 'opt' && optMap.size > 0) {
        const lastKey = Array.from(optMap.keys()).pop();
        optMap.set(lastKey, optMap.get(lastKey) + ' ' + ln);
        continue;
      }
      stemLines.push(ln);
    }

    let stem = stemLines.join(' ')
      .replace(/^(?:第\s*\d+\s*题[\.、:：\s]*|[\(（]\d+[\)）][\.、\s]*|\d+[\.、\)）]\s*)/, '')
      .trim();
    if (!stem) return null;

    const num = `Q${idx + 1}`;
    const qid = `Q-${idx + 1}`;
    const expBrief = expRaw.trim();

    // Case 1: Choice question (single / multi)
    if (optMap.size >= 2) {
      const options = Array.from(optMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([key, html]) => ({ key, html, note: '' }));
      let ansKeys = parseAnswerLetters(answerRaw);
      if (ansKeys.length === 0) {
        // Inline answer inside parentheses in stem e.g. "( B )"
        const inStem = stem.match(/[（(]\s*([A-H]{1,4})\s*[）)]\s*[。．.]?$/);
        if (inStem) {
          ansKeys = parseAnswerLetters(inStem[1]);
          stem = stem.replace(/[（(]\s*[A-H]{1,4}\s*[）)](\s*[。．.]?)$/, '（ ）$1');
        }
      }
      ansKeys = ansKeys.filter(k => options.some(o => o.key === k));
      if (ansKeys.length === 0) ansKeys = [options[0].key];
      const kind = ansKeys.length > 1 ? 'multi' : 'single';
      return {
        id: qid,
        num,
        kind,
        groupId: 'g-default',
        topicId: 't-default',
        source: '离线导入',
        stem,
        options,
        answer: ansKeys,
        expBrief,
        tags: [],
        allowOptionShuffle: true
      };
    }

    // Case 2: Judge question
    const ansTrim = answerRaw.trim();
    if (/^(?:√|✓|对|正确|true|t|y|yes|是)$/i.test(ansTrim) || /^(?:×|✗|x|错|错误|false|f|n|no|否)$/i.test(ansTrim)) {
      const isTrue = /^(?:√|✓|对|正确|true|t|y|yes|是)$/i.test(ansTrim);
      return {
        id: qid,
        num,
        kind: 'judge',
        groupId: 'g-default',
        topicId: 't-default',
        source: '离线导入',
        stem,
        answer: isTrue,
        expBrief,
        tags: []
      };
    }

    // Case 3: Cloze question (contains ____ or （ ） with short answer)
    if (/(?:_{2,}|（\s*）|\(\s*\))/.test(stem) && ansTrim && ansTrim.length <= 60 && !/[。；\n].{20,}/.test(ansTrim)) {
      const parts = ansTrim.split(/[、,，;；|\/]+/).map(s => s.trim()).filter(Boolean);
      const blankCount = (stem.match(/(?:_{2,}|（\s*）|\(\s*\))/g) || []).length || 1;
      const blanks = [];
      for (let bi = 0; bi < Math.min(blankCount, Math.max(1, parts.length)); bi++) {
        const val = parts[bi] || parts[0] || ansTrim;
        blanks.push({ accept: [val], hint: '' });
      }
      return {
        id: qid,
        num,
        kind: 'cloze',
        groupId: 'g-default',
        topicId: 't-default',
        source: '离线导入',
        stem,
        blanks,
        expBrief,
        tags: []
      };
    }

    // Case 4: Flashcard / QA
    if (ansTrim || expBrief) {
      return {
        id: qid,
        num,
        kind: 'flashcard',
        groupId: 'g-default',
        topicId: 't-default',
        source: '离线导入',
        stem,
        answerHtml: ansTrim || expBrief,
        expBrief: ansTrim ? expBrief : '',
        tags: []
      };
    }
    return null;
  }

  function parseRawQuizText(rawText, opts) {
    const normalized = String(rawText || '').replace(/\r\n/g, '\n').trim();
    if (!normalized) {
      return {
        ok: false, pack: null, validation: { ok: false, errors: ['内容为空'], warnings: [] },
        stats: { total: 0, single: 0, multi: 0, judge: 0, cloze: 0, flashcard: 0, warnings: 0 }
      };
    }

    // Split by question headers: "1.", "1、", "(1)", "第1题" or blank lines
    const rawBlocks = normalized
      .split(/\n(?=\s*(?:第\s*\d+\s*题|[\(（]\d+[\)）]|\d+\s*[\.、\)）]))/)
      .map(b => b.trim())
      .filter(Boolean);

    const blocks = rawBlocks.length > 1
      ? rawBlocks
      : normalized.split(/\n{2,}/).map(b => b.trim()).filter(Boolean);

    const questions = [];
    const warnings = [];
    blocks.forEach((b, i) => {
      const q = parseSingleBlock(b, questions.length);
      if (q) questions.push(q);
      else warnings.push(`第 ${i + 1} 段未能识别为有效题目`);
    });

    const stats = { total: questions.length, single: 0, multi: 0, judge: 0, cloze: 0, flashcard: 0, warnings: warnings.length };
    questions.forEach(q => {
      if (stats[q.kind] !== undefined) stats[q.kind]++;
    });

    const hasChoices = (stats.single + stats.multi) > 0;
    const hasJudge = stats.judge > 0;
    const hasCloze = stats.cloze > 0;
    const hasFlash = stats.flashcard > 0;

    const pack = {
      schemaVersion: 1,
      courseMeta: buildMetaScaffold(opts, questions.length, hasChoices, hasJudge, hasCloze, hasFlash),
      cheatSheets: [],
      questions
    };
    const validation = UQ.validator ? UQ.validator.validateCoursePack(pack) : { ok: questions.length > 0, errors: [], warnings: [] };
    return { ok: questions.length > 0 && validation.ok, pack, validation, stats };
  }

  async function extractDocxTextFromArrayBuffer(arrayBuffer) {
    if (!arrayBuffer || arrayBuffer.byteLength < 30) {
      throw new Error('文件为空或损坏，请改用复制文本直接粘贴');
    }
    const bytes = new Uint8Array(arrayBuffer);
    const dv = new DataView(arrayBuffer);
    let offset = 0;
    let xmlBytes = null;

    while (offset + 30 <= bytes.length) {
      const sig = dv.getUint32(offset, true);
      if (sig !== 0x04034b50) break;
      const compression = dv.getUint16(offset + 8, true);
      const compSize = dv.getUint32(offset + 18, true);
      const nameLen = dv.getUint16(offset + 26, true);
      const extraLen = dv.getUint16(offset + 28, true);
      const nameStart = offset + 30;
      const nameBytes = bytes.subarray(nameStart, nameStart + nameLen);
      const entryName = new TextDecoder('utf-8').decode(nameBytes);
      const dataStart = nameStart + nameLen + extraLen;
      const dataEnd = dataStart + compSize;

      if (entryName === 'word/document.xml' && compSize > 0 && dataEnd <= bytes.length) {
        const compSlice = bytes.subarray(dataStart, dataEnd);
        if (compression === 0) {
          xmlBytes = compSlice;
        } else if (compression === 8 && typeof global.DecompressionStream === 'function') {
          const ds = new global.DecompressionStream('deflate-raw');
          const writer = ds.writable.getWriter();
          writer.write(compSlice);
          writer.close();
          const outBuf = await new Response(ds.readable).arrayBuffer();
          xmlBytes = new Uint8Array(outBuf);
        } else {
          throw new Error('当前运行环境不支持解压 .docx，请在 Word 中全选复制文本后粘贴导入');
        }
        break;
      }
      offset = dataEnd > offset ? dataEnd : (offset + 30);
    }

    if (!xmlBytes) {
      throw new Error('未在 .docx 中找到正文（word/document.xml），建议全选复制文本粘贴');
    }
    const xmlStr = new TextDecoder('utf-8').decode(xmlBytes);
    const doc = new DOMParser().parseFromString(xmlStr, 'application/xml');
    const paras = Array.from(doc.getElementsByTagName('w:p'));
    if (paras.length === 0) {
      // Fallback: strip tags
      return xmlStr.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').trim();
    }
    const lines = paras.map(p => {
      const ts = Array.from(p.getElementsByTagName('w:t'));
      return ts.map(t => t.textContent || '').join('').trim();
    }).filter(Boolean);
    return lines.join('\n');
  }

  function splitDocumentChunks(rawText, maxChars) {
    const maxLen = Math.max(600, Math.min(8000, Number(maxChars) || 2200));
    const paras = String(rawText || '').replace(/\r\n/g, '\n').split(/\n+/).map(p => p.trim()).filter(Boolean);
    if (paras.length === 0) return [];
    const chunks = [];
    let buf = '';
    paras.forEach(p => {
      if (buf && (buf.length + p.length + 1) > maxLen) {
        chunks.push(buf);
        buf = p;
      } else {
        buf = buf ? (buf + '\n' + p) : p;
      }
    });
    if (buf) chunks.push(buf);
    const total = chunks.length;
    return chunks.map((text, idx) => {
      const prefix = `P${idx + 1}-`;
      const prompt = [
        `你是一名高校专业课出题助教。请严格依据下方第 ${idx + 1}/${total} 段资料，提取全部考点并输出纯 JSON 数组（仅包含 questions 数组，不要额外解释）。`,
        `每题 id 请统一使用前缀 "${prefix}"（如 ${prefix}1、${prefix}2）。`,
        `支持题型字段：single/multi（含 options:[{key,html}] 与 answer:["A"]）、judge（answer:true/false）、flashcard（answerHtml）。每题尽量附 expBrief。`,
        `--- 资料正文 (${idx + 1}/${total}) ---`,
        text
      ].join('\n');
      return { idx: idx + 1, total, text, prompt };
    });
  }

  function mergePartialJsonChunks(rawChunks, meta) {
    const arr = Array.isArray(rawChunks) ? rawChunks : [rawChunks];
    const allQs = [];
    const seenIds = new Set();
    const failedIndices = [];
    let parsedCount = 0;

    arr.forEach((rawItem, idx) => {
      const txt = repairLooseJson(stripCodeFences(rawItem));
      if (!txt) return;
      try {
        const obj = JSON.parse(txt);
        const qs = Array.isArray(obj) ? obj : (obj && Array.isArray(obj.questions) ? obj.questions : null);
        if (!qs) { failedIndices.push(idx); return; }
        parsedCount++;
        qs.forEach((q, qi) => {
          if (!q || typeof q !== 'object' || !q.stem) return;
          const copy = Object.assign({}, q);
          let id = String(copy.id || `P${idx + 1}-${qi + 1}`).trim();
          while (seenIds.has(id)) id = `${id}_${qi}`;
          seenIds.add(id);
          copy.id = id;
          copy.num = String(copy.num || id);
          copy.groupId = copy.groupId || 'g-default';
          copy.topicId = copy.topicId || 't-default';
          copy.source = copy.source || `分段${idx + 1}`;
          if (typeof copy.answerBool === 'boolean' && copy.answer === undefined) {
            copy.answer = copy.answerBool;
            delete copy.answerBool;
          }
          copy.kind = copy.kind || (Array.isArray(copy.options) ? 'single' : (typeof copy.answer === 'boolean' ? 'judge' : 'flashcard'));
          allQs.push(copy);
        });
      } catch (e) {
        failedIndices.push(idx);
      }
    });

    const hasChoices = allQs.some(q => q.kind === 'single' || q.kind === 'multi');
    const hasJudge = allQs.some(q => q.kind === 'judge');
    const hasCloze = allQs.some(q => q.kind === 'cloze');
    const hasFlash = allQs.some(q => q.kind === 'flashcard');
    const pack = {
      schemaVersion: 1,
      courseMeta: buildMetaScaffold(meta, allQs.length, hasChoices, hasJudge, hasCloze, hasFlash),
      cheatSheets: [],
      questions: allQs
    };
    const validation = UQ.validator ? UQ.validator.validateCoursePack(pack) : { ok: allQs.length > 0, errors: [], warnings: [] };
    return {
      ok: allQs.length > 0,
      pack,
      validation,
      parsedChunks: parsedCount,
      failedIndices
    };
  }

  function applyCoursePatches(basePack, coursePatches) {
    if (!basePack || !basePack.courseMeta) return basePack;
    const cid = basePack.courseMeta.courseId;
    const pMap = coursePatches && cid && coursePatches[cid];
    if (!pMap || typeof pMap !== 'object' || Object.keys(pMap).length === 0) return basePack;

    let anyApplied = false;
    const nextQuestions = (basePack.questions || []).map(q => {
      const patch = pMap[q.id];
      if (!patch || typeof patch !== 'object') return q;
      anyApplied = true;
      const merged = Object.assign({}, q);
      if (typeof patch.stem === 'string') merged.stem = patch.stem;
      if (Array.isArray(patch.options)) merged.options = patch.options.map(o => Object.assign({}, o));
      if (Array.isArray(patch.answer) || typeof patch.answer === 'boolean') merged.answer = Array.isArray(patch.answer) ? patch.answer.slice() : patch.answer;
      if (typeof patch.answerHtml === 'string') merged.answerHtml = patch.answerHtml;
      if (typeof patch.expBrief === 'string') merged.expBrief = patch.expBrief;
      if (Array.isArray(patch.steps)) merged.steps = patch.steps.map(s => Object.assign({}, s));
      if (Array.isArray(patch.rubric)) merged.rubric = patch.rubric.map(r => Object.assign({}, r));
      merged._patched = true;
      return merged;
    });
    if (!anyApplied) return basePack;
    return Object.assign({}, basePack, { questions: nextQuestions });
  }

  function applyCourseVariants(basePack, courseVariants) {
    if (!basePack || !basePack.courseMeta) return basePack;
    const cid = basePack.courseMeta.courseId;
    const list = courseVariants && cid && courseVariants[cid];
    if (!Array.isArray(list) || list.length === 0) return basePack;
    const existingIds = new Set((basePack.questions || []).map(q => q.id));
    const additions = [];
    list.forEach(vq => {
      if (!vq || typeof vq !== 'object' || !vq.id || !vq.stem) return;
      if (existingIds.has(vq.id)) return;
      existingIds.add(vq.id);
      const copy = Object.assign({}, vq);
      copy._isVariant = true;
      additions.push(copy);
    });
    if (additions.length === 0) return basePack;
    return Object.assign({}, basePack, {
      questions: (basePack.questions || []).concat(additions)
    });
  }

  function cloneCleanQuestion(q) {
    const out = {
      id: q.id,
      num: q.num || q.id,
      kind: q.kind,
      groupId: q.groupId,
      topicId: q.topicId,
      source: q.source || '',
      stem: q.stem
    };
    if (Array.isArray(q.tags) && q.tags.length > 0) out.tags = q.tags.slice();
    if (q.stemMedia) out.stemMedia = JSON.parse(JSON.stringify(q.stemMedia));
    if (q.answerMedia) out.answerMedia = JSON.parse(JSON.stringify(q.answerMedia));
    if (q.allowOptionShuffle !== undefined) out.allowOptionShuffle = q.allowOptionShuffle;
    if (Array.isArray(q.options)) out.options = q.options.map(o => ({ key: o.key, html: o.html, note: o.note || '' }));
    if (Array.isArray(q.answer) || typeof q.answer === 'boolean') out.answer = Array.isArray(q.answer) ? q.answer.slice() : q.answer;
    if (typeof q.answerHtml === 'string') out.answerHtml = q.answerHtml;
    if (Array.isArray(q.blanks)) out.blanks = JSON.parse(JSON.stringify(q.blanks));
    if (Array.isArray(q.steps)) out.steps = JSON.parse(JSON.stringify(q.steps));
    if (Array.isArray(q.rubric)) out.rubric = JSON.parse(JSON.stringify(q.rubric));
    if (typeof q.expBrief === 'string') out.expBrief = q.expBrief;
    if (q.expTeach && typeof q.expTeach === 'object') out.expTeach = JSON.parse(JSON.stringify(q.expTeach));
    return out;
  }

  function buildPureShareCoursePack(basePack, coursePatches, opts) {
    if (!basePack || !basePack.courseMeta) return null;
    const includeVariants = !!(opts && opts.includeVariants);
    let hydrated = applyCoursePatches(basePack, coursePatches);
    if (includeVariants && opts && opts.courseVariants) {
      hydrated = applyCourseVariants(hydrated, opts.courseVariants);
    }
    const cleanQuestions = (hydrated.questions || [])
      .filter(q => includeVariants || !q._isVariant)
      .map(cloneCleanQuestion);

    // Whitelist-only deep copy: zero records, notes, stars, gradesArchive, exemptTopics, _isVariant, or _patched flags.
    return {
      schemaVersion: hydrated.schemaVersion || 1,
      courseMeta: JSON.parse(JSON.stringify(hydrated.courseMeta)),
      cheatSheets: Array.isArray(hydrated.cheatSheets) ? JSON.parse(JSON.stringify(hydrated.cheatSheets)) : [],
      questions: cleanQuestions
    };
  }

  UQ.courseBuilder = {
    parseRawQuizText,
    extractDocxTextFromArrayBuffer,
    splitDocumentChunks,
    mergePartialJsonChunks,
    applyCoursePatches,
    applyCourseVariants,
    buildPureShareCoursePack
  };
})(window);
