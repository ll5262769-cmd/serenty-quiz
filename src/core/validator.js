(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  const COURSE_ID_RE = /^[a-z0-9][a-z0-9_-]{1,47}$/;
  const Q_ID_RE = /^[A-Za-z0-9._-]{1,40}$/;
  const OPT_KEY_RE = /^[A-H]$/;
  const VALID_KINDS = new Set(['single', 'multi', 'judge', 'flashcard', 'calc', 'cloze']);

  function checkHardcodedLetter(text) {
    if (!text) return false;
    const stripped = String(text)
      .replace(/\{\{opt:[A-H]\}\}/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&[a-zA-Z0-9#]+;/g, ' ');
    if (/(?<![A-Za-z0-9_])[A-D]\s*(?:项|选项|错|对|正确|错误)/.test(stripped)) return true;
    if (/(?:故选|应选|正确答案为|答案为|选|排除)\s*[A-D](?![A-Za-z0-9_·\.\u00B7\-])/.test(stripped)) return true;
    return false;
  }

  function checkUnclosedDollar(text) {
    if (!text) return false;
    const stripped = String(text).replace(/\\\$/g, '').replace(/\$\$/g, '');
    const m = stripped.match(/\$/g);
    return !!(m && m.length % 2 === 1);
  }

  function validateCoursePack(pack) {
    const errors = [];
    const warnings = [];
    const addErr = (code, msg, ref) => errors.push({ code, msg, ref: ref || '' });
    const addWarn = (code, msg, ref) => warnings.push({ code, msg, ref: ref || '' });

    if (!pack || typeof pack !== 'object') {
      addErr('E01', '课程包不是合法的 JSON 对象');
      return { ok: false, errors, warnings, stats: {} };
    }
    if (pack.schemaVersion !== 1) {
      addErr('E01', `不支持的 schemaVersion：${pack.schemaVersion}（要求为 1）`);
    }
    const meta = pack.courseMeta;
    if (!meta || typeof meta !== 'object') {
      addErr('E01', '缺少 courseMeta 字段');
      return { ok: false, errors, warnings, stats: {} };
    }
    if (!COURSE_ID_RE.test(String(meta.courseId || ''))) {
      addErr('E01', `courseId 不合规：${meta.courseId}（须为 2–48 位小写字母/数字/-/_）`);
    }
    if (!meta.title || typeof meta.title !== 'string') {
      addErr('E01', '缺少有效的课程标题 courseMeta.title');
    }

    const topicSet = new Set();
    if (!Array.isArray(meta.topics) || meta.topics.length === 0) {
      addErr('E01', 'courseMeta.topics 必须为非空数组');
    } else {
      meta.topics.forEach((t, idx) => {
        if (!t || !t.id || !t.name) addErr('E01', `topics[${idx}] 缺少 id 或 name`);
        else topicSet.add(String(t.id));
      });
    }

    const groupSet = new Set();
    if (Array.isArray(meta.groups)) {
      meta.groups.forEach((g, idx) => {
        if (!g || !g.id || !g.name) addErr('E01', `groups[${idx}] 缺少 id 或 name`);
        else groupSet.add(String(g.id));
      });
    }

    const assets = pack.assets && typeof pack.assets === 'object' ? pack.assets : {};
    const qs = pack.questions;
    if (!Array.isArray(qs) || qs.length === 0) {
      addErr('E01', 'questions 必须为非空数组');
      return { ok: false, errors, warnings, stats: {} };
    }

    const seenIds = new Set();
    let singleCnt = 0, multiCnt = 0, judgeCnt = 0, flashCnt = 0, calcCnt = 0, clozeCnt = 0;
    let teachCnt = 0, missingTopicCnt = 0, svgAssetCnt = 0, imgAssetCnt = 0;

    Object.keys(assets).forEach(aid => {
      if (assets[aid] && assets[aid].type === 'svg') svgAssetCnt++;
      else if (assets[aid] && assets[aid].type && assets[aid].type.startsWith('image/')) imgAssetCnt++;
    });

    const hasUnsafe = (UQ.sanitizer && UQ.sanitizer.hasUnsafeMarkup) || (() => false);

    qs.forEach((q, idx) => {
      const ref = (q && q.id) ? String(q.id) : `questions[${idx}]`;
      if (!q || typeof q !== 'object') {
        addErr('E01', '题目条目不是对象', ref);
        return;
      }
      if (!Q_ID_RE.test(String(q.id || ''))) {
        addErr('E01', `题目 id 不合规：${q.id}`, ref);
      }
      if (seenIds.has(q.id)) addErr('E02', `存在重复题号 id：${q.id}`, ref);
      else seenIds.add(q.id);

      if (!VALID_KINDS.has(q.kind)) addErr('E01', `不支持的题型 kind：${q.kind}`, ref);
      if (typeof q.stem !== 'string' || !q.stem.trim()) addErr('E01', '缺少题干 stem', ref);

      if (!q.topicId) {
        missingTopicCnt++;
        addWarn('W03', '缺少 topicId（将不计入专题薄弱诊断）', ref);
      } else if (!topicSet.has(String(q.topicId))) {
        addErr('E05', `悬空 topicId 引用：${q.topicId}`, ref);
      }

      if (q.groupId && groupSet.size > 0 && !groupSet.has(String(q.groupId))) {
        addErr('E05', `悬空 groupId 引用：${q.groupId}`, ref);
      }

      ['stemMedia', 'answerMedia'].forEach(field => {
        if (Array.isArray(q[field])) {
          q[field].forEach(m => {
            if (!m || !m.assetId || !assets[m.assetId]) {
              addErr('E05', `${field} 引用了未定义资产：${m ? m.assetId : 'null'}`, ref);
            }
          });
        }
      });

      if (q.kind === 'single' || q.kind === 'multi') {
        if (q.kind === 'single') singleCnt++; else multiCnt++;
        if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 8) {
          addErr('E03', '选择题 options 数量须在 2–8 之间', ref);
        } else {
          const optKeys = new Set();
          q.options.forEach(o => {
            if (!o || !OPT_KEY_RE.test(String(o.key || ''))) {
              addErr('E03', `选项 key 不合规：${o ? o.key : ''}`, ref);
            } else if (optKeys.has(o.key)) {
              addErr('E02', `选项 key 重复：${o.key}`, ref);
            } else {
              optKeys.add(o.key);
            }
          });
          if (!Array.isArray(q.answer)) {
            addErr('E03', '选择题 answer 必须为字符串数组', ref);
          } else {
            if (q.kind === 'single' && q.answer.length !== 1) {
              addErr('E03', `单选题 answer 长度须为 1（当前 ${q.answer.length}）`, ref);
            }
            if (q.kind === 'multi' && q.answer.length < 2) {
              addErr('E03', `多选题 answer 长度须 >= 2（当前 ${q.answer.length}）`, ref);
            }
            q.answer.forEach(aKey => {
              if (!optKeys.has(aKey)) addErr('E03', `答案 key "${aKey}" 不存在于 options 中`, ref);
            });
          }
        }
        if (q.allowOptionShuffle !== false) {
          if (checkHardcodedLetter(q.expBrief) || (q.expTeach && (checkHardcodedLetter(q.expTeach.derivation) || checkHardcodedLetter(q.expTeach.pitfall)))) {
            addWarn('W01', '允许打乱选项，但解析含疑似硬编码选项字母（建议用 {{opt:A}} 或 options[].note）', ref);
          }
        }
      } else if (q.kind === 'judge') {
        judgeCnt++;
        if (typeof q.answer !== 'boolean') {
          addErr('E04', '判断题 answer 必须为布尔值 true/false', ref);
        }
      } else if (q.kind === 'flashcard') {
        flashCnt++;
        if (typeof q.answerHtml !== 'string' || !q.answerHtml.trim()) {
          addErr('E04', '抽背题缺少 answerHtml', ref);
        }
      } else if (q.kind === 'calc') {
        calcCnt++;
        if (!Array.isArray(q.steps) || q.steps.length === 0) {
          addErr('E04', '计算/推导大题缺少非空 steps 数组', ref);
        }
      } else if (q.kind === 'cloze') {
        clozeCnt++;
        if (!Array.isArray(q.blanks) || q.blanks.length === 0) {
          addErr('E04', '填空题缺少非空 blanks 数组', ref);
        }
      }

      if (q.expTeach && typeof q.expTeach === 'object' && (q.expTeach.intuition || q.expTeach.derivation || q.expTeach.pitfall)) {
        teachCnt++;
      }

      if (checkUnclosedDollar(q.stem) || checkUnclosedDollar(q.expBrief)) {
        addWarn('W02', '检测到奇数个 $ 符号，疑似 LaTeX 公式未闭合', ref);
      }
      if (hasUnsafe(q.stem) || hasUnsafe(q.expBrief) || hasUnsafe(q.answerHtml)) {
        addWarn('W02', '检测到潜在不安全 HTML 标签或事件属性，渲染时将自动清洗', ref);
      }
    });

    const stats = {
      total: qs.length,
      single: singleCnt,
      multi: multiCnt,
      judge: judgeCnt,
      flashcard: flashCnt,
      calc: calcCnt,
      cloze: clozeCnt,
      assets: Object.keys(assets).length,
      svgAssets: svgAssetCnt,
      imgAssets: imgAssetCnt,
      expTeach: teachCnt,
      missingTopic: missingTopicCnt,
      cheatSheets: Array.isArray(pack.cheatSheets) ? pack.cheatSheets.length : 0
    };

    return { ok: errors.length === 0, errors, warnings, stats };
  }

  UQ.validator = { validateCoursePack };
})(window);
