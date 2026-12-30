(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  const BASE_URL = 'http://jwzx.hrbust.edu.cn/academic/';
  const ROOM_WEEK_URL = BASE_URL + 'teacher/teachresource/roomschedule_week.jsdo';
  const DEFAULT_EXAMS_URL = BASE_URL + 'manager/examstu/studentQueryAllExam.do?sortColumnVLID=s.examRoom.exam.endTime&pagingPageVLID=1&sortDirectionVLID=-1&pagingNumberPerVLID=100';
  const DEFAULT_CURRICULUM_URL = BASE_URL + 'student/currcourse/currcourse.jsdo';
  const DEFAULT_TIMETABLE_URL = BASE_URL + 'manager/coursearrange/showTimetable.do';
  const DEFAULT_EVA_FALLBACKS = [
    BASE_URL + 'eva/index/resultlist.jsdo',
    BASE_URL + 'accessModule.do?moduleId=506'
  ];

  // Harbin University of Science and Technology standard 6-period bell schedule (reference)
  const PERIOD_SLOTS = [
    { idx: 0, label: '1-2节', short: '第1大节', start: '08:00', end: '09:35' },
    { idx: 1, label: '3-4节', short: '第2大节', start: '10:10', end: '11:45' },
    { idx: 2, label: '5-6节', short: '第3大节', start: '13:30', end: '15:05' },
    { idx: 3, label: '7-8节', short: '第4大节', start: '15:30', end: '17:05' },
    { idx: 4, label: '9-10节', short: '第5大节', start: '18:10', end: '19:45' },
    { idx: 5, label: '11-12节', short: '第6大节', start: '19:50', end: '21:25' }
  ];

  const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

  const EVA_COMMENT_BANK = {
    approve: [
      '备课认真扎实，讲授条理清晰，重点难点把握准确，善于结合工程实例帮助理解核心概念。',
      '课堂节奏把握得当，概念推导严谨，板书与课件配合良好，能耐心解答同学提出的专业疑问。',
      '教学态度端正，对学科前沿与实际应用联系紧密，课后答疑及时，学习收获明显。',
      '内容组织层次分明，关键公式与物理意义讲解透彻，能够有效调动课堂思考氛围。',
      '注重基础原理与综合应用的衔接，作业难度适中，能够及时反馈典型易错问题。'
    ],
    improve: [
      '建议在重难点章节适当增加典型例题的分步拆解，并预留更多课堂互动讨论时间。',
      '部分推导节奏略快，建议课后适当补充配套练习提示或小结提纲，便于巩固复习。',
      '可适当结合更多工程实际案例进行对照讲解，帮助同学建立更直观的知识框架。',
      '建议进一步优化课件中的关键图表标注细节，提升复习回看时的清晰度。',
      '希望后续能适当增加阶段性小测或要点梳理，帮助及时检查学习掌握情况。'
    ],
    advice: [
      '选用教材内容体系完整、逻辑清晰，建议适当补充与近年工程技术发展相关的参考资料。',
      '教材实用性较强，建议搭配少量习题解析指引或拓展阅读清单，方便自主预习与复习。',
      '教材整体编排合理，难度梯度适中，如能注明重点章节对应的核心公式总结会更有帮助。',
      '教材质量良好，理论严谨，建议适当增加思考题的参考提示以便课后自查。'
    ],
    other: [
      '整体教学安排合理有序，感谢老师的辛勤付出。',
      '希望课程能继续保持严谨务实的学风，暂无其他意见。',
      '总体体验良好，期待后续能有更多贴近工程实践的研讨机会。',
      '感谢老师一学期的悉心指导，无其他补充建议。'
    ]
  };

  function getTransport() {
    if (global.__CAMPUS_MOCK_TRANSPORT__ && typeof global.__CAMPUS_MOCK_TRANSPORT__.campusHttp === 'function') {
      return global.__CAMPUS_MOCK_TRANSPORT__;
    }
    const b = global.__QUIZ_BRIDGE__;
    if (b && b.capabilities && b.capabilities.canCampusProxy && typeof b.campusHttp === 'function') {
      return b;
    }
    return null;
  }

  function isSupported() {
    return !!getTransport();
  }

  function base64ToBytes(b64) {
    if (!b64) return new Uint8Array(0);
    const bin = global.atob(b64);
    const len = bin.length;
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function decodeBytes(b64, contentType) {
    const bytes = base64ToBytes(b64);
    const ct = String(contentType || '').toLowerCase();
    const declaresGbk = /charset\s*=\s*(?:gbk|gb2312|gb18030)/.test(ct);
    if (declaresGbk) {
      try {
        return { text: new TextDecoder('gb18030').decode(bytes), charset: 'gbk' };
      } catch (e) {}
    }
    if (/charset\s*=\s*utf-?8/.test(ct)) {
      try {
        return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), charset: 'utf-8' };
      } catch (e) {
        try {
          return { text: new TextDecoder('gb18030').decode(bytes), charset: 'gbk' };
        } catch (e2) {}
      }
    }
    try {
      return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), charset: 'utf-8' };
    } catch (e) {
      try {
        return { text: new TextDecoder('gb18030').decode(bytes), charset: 'gbk' };
      } catch (e2) {
        return { text: new TextDecoder('utf-8').decode(bytes), charset: 'utf-8' };
      }
    }
  }

  function parseHtml(html) {
    return new DOMParser().parseFromString(String(html || ''), 'text/html');
  }

  function resolveUrl(rel, base) {
    const raw = String(rel || '').trim();
    if (!raw) return base || BASE_URL;
    try {
      return new URL(raw, base || BASE_URL).toString();
    } catch (e) {
      return raw;
    }
  }

  function withCacheBuster(url) {
    const sep = url.indexOf('?') >= 0 ? '&' : '?';
    return `${url}${sep}_t=${Date.now()}`;
  }

  function cleanText(s) {
    return String(s || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function isLoginPage(html, finalUrl) {
    const u = String(finalUrl || '').toLowerCase();
    if (u.includes('login.jsp') || u.includes('homepage/index.do')) return true;
    const h = String(html || '');
    if (h.includes('j_acegi_security_check') && h.includes('j_username')) return true;
    return false;
  }

  function cancelActiveHttp(reqId) {
    const tr = getTransport();
    if (tr && typeof tr.campusCancelHttp === 'function') {
      try { tr.campusCancelHttp(reqId || ''); } catch (e) {}
    }
  }

  async function requestRaw(req) {
    const tr = getTransport();
    if (!tr) throw new Error('当前环境为浏览器/PWA，受跨域安全策略限制，请在 Windows 客户端 (.exe) 或 Android 客户端 (.apk) 中使用教务直连。');
    const resp = await tr.campusHttp(Object.assign({ noCache: true }, req));
    if (!resp) throw new Error('原生教务代理未返回响应');
    if (resp.error && !resp.status) throw new Error(resp.error);
    return resp;
  }

  async function requestHtml(req) {
    const resp = await requestRaw(req);
    const decoded = decodeBytes(resp.bodyBase64, resp.contentType);
    const doc = parseHtml(decoded.text);
    const expired = isLoginPage(decoded.text, resp.finalUrl);
    return {
      ok: !!resp.ok,
      status: resp.status,
      finalUrl: resp.finalUrl || req.url,
      contentType: resp.contentType || '',
      elapsedMs: resp.elapsedMs || 0,
      html: decoded.text,
      charset: decoded.charset,
      doc,
      loginRequired: expired
    };
  }

  function getCurrentPeriodIndex(dateObj) {
    const d = dateObj || new Date();
    const hm = d.getHours() * 60 + d.getMinutes();
    const toMin = (str) => {
      const p = str.split(':');
      return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
    };
    for (let i = 0; i < PERIOD_SLOTS.length; i++) {
      if (hm <= toMin(PERIOD_SLOTS[i].end) + 5) return i;
    }
    return 5;
  }

  // ===== 1. Session & Login (No CAPTCHA bypass) =====
  async function probeSession() {
    const res = await requestHtml({
      method: 'GET',
      url: withCacheBuster(BASE_URL + 'listLeft.do'),
      noCache: true
    });
    const doc = res.doc;
    const dateP = doc.querySelector('#date p');
    const dateRaw = dateP ? cleanText(dateP.textContent) : '';
    let dateText = '';
    let termLabel = '';
    let currentWeek = null;
    const mDate = dateRaw.match(/(\d{4}年\d{1,2}月\d{1,2}日(?:\s*周[一二三四五六日天])?)/);
    if (mDate) dateText = mDate[1];
    const mTerm = dateRaw.match(/(\d{4}[春秋夏冬])/);
    if (mTerm) termLabel = mTerm[1];
    const mWeek = dateRaw.match(/第\s*(\d{1,2})\s*周/);
    if (mWeek) currentWeek = parseInt(mWeek[1], 10);

    const menuUrls = {};
    const anchors = Array.from(doc.querySelectorAll('#menu a'));
    anchors.forEach(a => {
      const label = cleanText(a.textContent);
      const href = a.getAttribute('href') || '';
      if (!href || href.startsWith('#') || href.toLowerCase().startsWith('javascript:')) return;
      const abs = resolveUrl(href, res.finalUrl);
      if (label.includes('考试安排') && !menuUrls.exams) menuUrls.exams = abs;
      else if (label.includes('课表') && !menuUrls.timetable) menuUrls.timetable = abs;
      else if (label.includes('教室查询') && !menuUrls.rooms) menuUrls.rooms = abs;
      else if (label.includes('教学评价') && !menuUrls.eva) menuUrls.eva = abs;
      else if (label.includes('评估课程') && !menuUrls.evaCourse) menuUrls.evaCourse = abs;
      else if (label.includes('成绩') && !menuUrls.score) menuUrls.score = abs;
    });

    const loggedIn = !res.loginRequired && anchors.length >= 3;
    return {
      loggedIn,
      dateText,
      termLabel,
      currentWeek,
      menuUrls,
      menuCount: anchors.length,
      elapsedMs: res.elapsedMs
    };
  }

  async function fetchCaptcha() {
    const resp = await requestRaw({
      method: 'GET',
      url: `${BASE_URL}getCaptcha.do?${Math.random()}`,
      referer: 'http://jwzx.hrbust.edu.cn/homepage/index.do',
      noCache: true
    });
    const ct = (resp.contentType || 'image/jpeg').split(';')[0].trim() || 'image/jpeg';
    if (!resp.bodyBase64) throw new Error('验证码图片为空，请检查校园网连接');
    if (ct.includes('text/html')) throw new Error('教务系统当前未返回验证码图片，可能处于维护或需校园网环境');
    return `data:${ct};base64,${resp.bodyBase64}`;
  }

  async function login(username, password, captchaCode) {
    const u = String(username || '').trim();
    const p = String(password || '');
    const c = String(captchaCode || '').trim();
    if (!u || !p) return { ok: false, reason: 'missing', message: '请输入学号与教务密码' };
    if (!c) return { ok: false, reason: 'captcha_empty', message: '请输入图中 4 位验证码' };

    // Optional pre-check (same flow as HrbustDoggy)
    try {
      const checkResp = await requestRaw({
        method: 'POST',
        url: `${BASE_URL}checkCaptcha.do?captchaCode=${encodeURIComponent(c)}`,
        referer: 'http://jwzx.hrbust.edu.cn/homepage/index.do',
        noCache: true
      });
      const checkTxt = decodeBytes(checkResp.bodyBase64, checkResp.contentType).text.trim().toLowerCase();
      if (checkTxt === 'false') {
        return { ok: false, reason: 'captcha', message: '验证码错误，请点击图片刷新后重新输入' };
      }
    } catch (e) {
      // Ignore pre-check failures and let j_acegi_security_check decide
    }

    const postRes = await requestHtml({
      method: 'POST',
      url: BASE_URL + 'j_acegi_security_check',
      form: [
        ['j_username', u],
        ['j_password', p],
        ['j_captcha', c]
      ],
      formCharset: 'UTF-8',
      referer: 'http://jwzx.hrbust.edu.cn/homepage/index.do',
      noCache: true
    });

    const probe = await probeSession();
    if (probe.loggedIn) {
      return { ok: true, session: probe };
    }
    const lowerHtml = (postRes.html || '').toLowerCase();
    if (lowerHtml.includes('验证码') || postRes.finalUrl.toLowerCase().includes('captcha')) {
      return { ok: false, reason: 'captcha', message: '验证码错误或已过期，请刷新后重试' };
    }
    return { ok: false, reason: 'credentials', message: '学号、密码或验证码有误，请核对后重试' };
  }

  async function logout() {
    const tr = getTransport();
    if (!tr) return;
    try {
      await requestRaw({ method: 'GET', url: BASE_URL + 'logout_security_check', noCache: true });
    } catch (e) {}
    if (typeof tr.campusClearCookies === 'function') {
      try { await tr.campusClearCookies(); } catch (e) {}
    }
  }

  async function vaultGet() {
    const tr = getTransport();
    if (!tr || typeof tr.campusVaultGet !== 'function') return null;
    try { return await tr.campusVaultGet(); } catch (e) { return null; }
  }

  async function vaultSet(obj) {
    const tr = getTransport();
    if (!tr || typeof tr.campusVaultSet !== 'function') return;
    try { await tr.campusVaultSet(obj); } catch (e) {}
  }

  async function vaultClear() {
    const tr = getTransport();
    if (!tr || typeof tr.campusVaultClear !== 'function') return;
    try { await tr.campusVaultClear(); } catch (e) {}
  }

  // ===== 2. Exams Fetching & Smart Course Matching =====
  function parseExamTimeRange(raw) {
    const s = cleanText(raw).replace(/：/g, ':');
    // Match YYYY-MM-DD HH:MM--HH:MM or YYYY-MM-DD HH:MM-HH:MM
    const m = s.match(/(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})\s*[-–—~]+\s*(\d{1,2}:\d{2})/);
    if (m) {
      const pad = (hm) => hm.length === 4 ? '0' + hm : hm;
      return { date: m[1], time: pad(m[2]), endTime: pad(m[3]) };
    }
    const mSingle = s.match(/(\d{4}-\d{2}-\d{2})(?:\s+(\d{1,2}:\d{2}))?/);
    if (mSingle) {
      return { date: mSingle[1], time: mSingle[2] || '', endTime: '' };
    }
    return { date: '', time: '', endTime: '' };
  }

  function cleanExamLocation(raw) {
    const txt = String(raw || '').replace(/\u00a0/g, ' ').trim();
    if (!txt) return '';
    // Often formatted as "校区 教学楼 教室" or "西-新J407（直播）"
    const parts = txt.split(/\s{2,}|\t/).map(x => x.trim()).filter(Boolean);
    if (parts.length >= 3) return parts[2];
    return cleanText(txt);
  }

  function parseExamsDoc(doc) {
    const tables = Array.from(doc.querySelectorAll('table'));
    let targetRows = [];
    for (let ti = 0; ti < tables.length; ti++) {
      const trs = Array.from(tables[ti].querySelectorAll(':scope > tbody > tr, :scope > tr'));
      if (trs.length < 2) continue;
      const hdText = cleanText(trs[0].textContent);
      if (hdText.includes('课程名称') && (hdText.includes('考试时间') || hdText.includes('考试地点'))) {
        targetRows = trs.slice(1);
        break;
      }
    }
    const exams = [];
    targetRows.forEach(tr => {
      const tds = Array.from(tr.querySelectorAll('td'));
      if (tds.length < 4) return;
      const code = cleanText(tds[0].textContent);
      const name = cleanText(tds[1].textContent);
      const rawTime = cleanText(tds[2].textContent);
      const loc = cleanExamLocation(tds[3].textContent);
      const type = tds[4] ? cleanText(tds[4].textContent) : '';
      if (!name) return;
      const parsedT = parseExamTimeRange(rawTime);
      exams.push({
        courseCode: code,
        courseName: name,
        rawTime,
        date: parsedT.date,
        time: parsedT.time,
        endTime: parsedT.endTime,
        location: loc,
        examType: type
      });
    });
    exams.sort((a, b) => {
      const ka = (a.date || '9999-99-99') + ' ' + (a.time || '99:99');
      const kb = (b.date || '9999-99-99') + ' ' + (b.time || '99:99');
      return ka.localeCompare(kb);
    });
    return exams;
  }

  async function fetchExams(menuUrls, opts) {
    const candidates = [withCacheBuster(DEFAULT_EXAMS_URL)];
    if (menuUrls && menuUrls.exams) candidates.push(withCacheBuster(menuUrls.exams));
    const reqId = (opts && opts.reqId) ? String(opts.reqId) : '';
    let lastErr = null;
    for (let i = 0; i < candidates.length; i++) {
      try {
        const res = await requestHtml({ method: 'GET', url: candidates[i], noCache: true, reqId: reqId || undefined });
        if (res.loginRequired) return { ok: false, loginRequired: true, exams: [] };
        const exams = parseExamsDoc(res.doc);
        if (exams.length > 0 || i === candidates.length - 1) {
          return { ok: true, exams, fetchedAt: Date.now(), elapsedMs: res.elapsedMs, sourceUrl: res.finalUrl };
        }
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('无法拉取考试安排');
  }

  function normCourseName(name) {
    return String(name || '')
      .replace(/[（(][^）)]*[）)]/g, '')
      .replace(/[\s·\-_:：,，.。]/g, '')
      .toLowerCase();
  }

  function matchExamsToCourses(exams, coursesList, currentSchedules) {
    const updated = Object.assign({}, currentSchedules || {});
    const changes = [];
    const list = Array.isArray(coursesList) ? coursesList : [];
    const exArr = Array.isArray(exams) ? exams : [];

    list.forEach(c => {
      const cNorm = normCourseName(c.title);
      if (!cNorm) return;
      const hit = exArr.find(ex => {
        const eNorm = normCourseName(ex.courseName);
        return eNorm && (eNorm === cNorm || eNorm.includes(cNorm) || cNorm.includes(eNorm));
      });
      if (!hit || !hit.date) return;
      const next = {
        date: hit.date,
        time: hit.time || '',
        endTime: hit.endTime || '',
        location: hit.location || ''
      };
      const prev = updated[c.courseId];
      const prevStr = prev ? `${prev.date || ''} ${prev.time || ''}-${prev.endTime || ''} ${prev.location || ''}`.trim() : '';
      const nextStr = `${next.date} ${next.time}-${next.endTime} ${next.location}`.trim();
      if (prevStr !== nextStr) {
        changes.push({ courseId: c.courseId, title: c.title, oldVal: prevStr || '未设置', newVal: nextStr });
        updated[c.courseId] = next;
      }
    });
    return { updatedSchedules: updated, changes };
  }

  // ===== 3. Timetable Fetching & Multi-Format Parsing =====
  function isActiveInWeek(weekSpec, weekNum) {
    const w = parseInt(weekNum, 10);
    if (!w || isNaN(w)) return true;
    const raw = String(weekSpec || '').replace(/\s+/g, '');
    if (!raw) return true;
    const segments = raw.split(/[,，、;；]+/).filter(Boolean);
    let anyRule = false;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const isOdd = seg.includes('单');
      const isEven = seg.includes('双');
      const mRange = seg.match(/(\d{1,2})\s*[-–~]\s*(\d{1,2})/);
      if (mRange) {
        anyRule = true;
        const s = parseInt(mRange[1], 10);
        const e = parseInt(mRange[2], 10);
        if (w >= s && w <= e) {
          if (isOdd && w % 2 === 0) continue;
          if (isEven && w % 2 === 1) continue;
          return true;
        }
        continue;
      }
      const mSingle = seg.match(/(\d{1,2})/);
      if (mSingle) {
        anyRule = true;
        if (parseInt(mSingle[1], 10) === w) return true;
      }
    }
    return !anyRule;
  }

  function weekdayTextToIdx(s) {
    const txt = String(s || '');
    if (txt.includes('一')) return 0;
    if (txt.includes('二')) return 1;
    if (txt.includes('三')) return 2;
    if (txt.includes('四')) return 3;
    if (txt.includes('五')) return 4;
    if (txt.includes('六')) return 5;
    if (txt.includes('日') || txt.includes('天')) return 6;
    return -1;
  }

  function periodTextToIdx(s) {
    const txt = String(s || '');
    if (txt.includes('第一大节') || txt.includes('1-2')) return 0;
    if (txt.includes('第二大节') || txt.includes('3-4')) return 1;
    if (txt.includes('第三大节') || txt.includes('5-6')) return 2;
    if (txt.includes('第四大节') || txt.includes('7-8')) return 3;
    if (txt.includes('第五大节') || txt.includes('9-10')) return 4;
    if (txt.includes('第六大节') || txt.includes('11-12')) return 5;
    return -1;
  }

  function parseCurrCourseDoc(doc, html) {
    const years = [];
    const terms = [];
    let selectedYear = '';
    let selectedTerm = '';

    doc.querySelectorAll('select').forEach(sel => {
      const nm = (sel.getAttribute('name') || sel.getAttribute('id') || '').toLowerCase();
      const opts = Array.from(sel.querySelectorAll('option')).map(o => ({
        value: o.getAttribute('value') || cleanText(o.textContent),
        label: cleanText(o.textContent),
        selected: o.hasAttribute('selected') || o.selected
      }));
      if (nm.includes('year') && years.length === 0) {
        opts.forEach(o => { years.push(o); if (o.selected) selectedYear = o.value; });
        if (!selectedYear && opts[0]) selectedYear = opts[0].value;
      } else if (nm.includes('term') && terms.length === 0) {
        opts.forEach(o => { terms.push(o); if (o.selected) selectedTerm = o.value; });
        if (!selectedTerm && opts[0]) selectedTerm = opts[0].value;
      }
    });

    // Extract <eduaffair:... studentId="..." year="..." term="...">
    // Note: HTML5 DOMParser lowercases attribute names, so inspect raw HTML carefully
    let studentId = '';
    let yearId = selectedYear;
    let termId = selectedTerm;
    const mEdu = String(html || '').match(/<eduaffair:[^>]*>/i);
    if (mEdu) {
      const tag = mEdu[0];
      const ms = tag.match(/studentId\s*=\s*["']([^"']+)["']/i);
      const my = tag.match(/year\s*=\s*["']([^"']+)["']/i);
      const mt = tag.match(/term\s*=\s*["']([^"']+)["']/i);
      if (ms) studentId = ms[1];
      if (my && !yearId) yearId = my[1];
      if (mt && !termId) termId = mt[1];
    }

    // Parse course list table (handles both full courses & non-grid courses like 课程设计)
    const courseList = [];
    const fallbackEntries = [];
    const tables = Array.from(doc.querySelectorAll('table'));
    for (let ti = 0; ti < tables.length; ti++) {
      const trs = Array.from(tables[ti].querySelectorAll('tr'));
      if (trs.length < 2) continue;
      const hd = cleanText(trs[0].textContent);
      if (hd.includes('课程名称') && (hd.includes('任课教师') || hd.includes('上课时间'))) {
        const hdrCells = Array.from(trs[0].querySelectorAll('th,td')).map(c => cleanText(c.textContent));
        const idxName = hdrCells.findIndex(x => x.includes('课程名称'));
        const idxTeacher = hdrCells.findIndex(x => x.includes('教师'));
        const idxCredit = hdrCells.findIndex(x => x.includes('学分'));
        const idxProp = hdrCells.findIndex(x => x.includes('属性'));
        const idxTime = hdrCells.findIndex(x => x.includes('上课时间') || x.includes('时间'));
        for (let r = 1; r < trs.length; r++) {
          const tds = Array.from(trs[r].querySelectorAll('td'));
          if (tds.length < 3) continue;
          const name = cleanText(tds[idxName >= 0 ? idxName : 2] ? tds[idxName >= 0 ? idxName : 2].textContent : '');
          if (!name) continue;
          const teacher = idxTeacher >= 0 && tds[idxTeacher] ? cleanText(tds[idxTeacher].textContent) : '';
          const credit = idxCredit >= 0 && tds[idxCredit] ? cleanText(tds[idxCredit].textContent) : '';
          const prop = idxProp >= 0 && tds[idxProp] ? cleanText(tds[idxProp].textContent) : '';
          const timeCell = idxTime >= 0 && tds[idxTime] ? tds[idxTime] : null;
          const timeLines = timeCell
            ? timeCell.innerHTML.split(/<br\s*\/?>/i).map(x => cleanText(parseHtml(x).body.textContent)).filter(Boolean)
            : [];
          courseList.push({
            name,
            teacher,
            credit,
            prop,
            timeSummary: timeLines.join('；')
          });
          timeLines.forEach(line => {
            const dIdx = weekdayTextToIdx(line);
            const pIdx = periodTextToIdx(line);
            if (dIdx >= 0 && pIdx >= 0) {
              const mW = line.match(/((?:\d{1,2}(?:-\d{1,2})?[单双]?周|第\d{1,2}周)(?:[,，]\s*\d{1,2}(?:-\d{1,2})?[单双]?周)*)/);
              const wSpec = mW ? mW[1] : '';
              const locPart = cleanText(
                line.replace(/.*第[一二三四五六]大节/, '')
                  .replace(/.*\d{1,2}-\d{1,2}节/, '')
              );
              fallbackEntries.push({
                title: name,
                teacher,
                location: locPart,
                weekSpec: wSpec,
                dayIdx: dIdx,
                periodIdx: pIdx,
                extra: [prop, credit ? credit + '学分' : ''].filter(Boolean).join(' · ')
              });
            }
          });
        }
        break;
      }
    }

    return { years, terms, selectedYear: yearId, selectedTerm: termId, studentId, courseList, fallbackEntries };
  }

  function parseShowTimetableDoc(doc) {
    const table = doc.querySelector('table#timetable');
    if (!table) return [];
    const entries = [];
    const rows = Array.from(table.querySelectorAll('tr.infolist_hr_common'));
    rows.forEach((tr, pIdx) => {
      if (pIdx >= 6) return;
      const tds = Array.from(tr.querySelectorAll(':scope > td'));
      // Note: some tables put period label in td[0] (8 cols) while others have 7 day cols directly
      const offset = tds.length >= 8 ? 1 : 0;
      for (let d = 0; d < 7; d++) {
        const td = tds[d + offset];
        if (!td) continue;
        const inner = td.innerHTML.trim();
        if (!inner) continue;
        const chunks = inner.replace(/&lt;&lt;/g, '<<').replace(/&gt;&gt;/g, '>>').replace(/>>/g, '').split('<<').map(s => s.trim()).filter(Boolean);
        chunks.forEach(chunk => {
          const decodedChunk = chunk.replace(/&lt;/g, '<').replace(/&gt;/g, '>');
          const lines = decodedChunk.split(/<br\s*\/?>/i).map(x => cleanText(parseHtml(x).body.textContent)).filter(Boolean);
          if (lines.length < 1) return;
          const titleRaw = lines[0].split(';')[0] || lines[0];
          entries.push({
            title: cleanText(titleRaw),
            location: lines[1] || '',
            teacher: lines[2] || '',
            weekSpec: lines[3] || '',
            dayIdx: d,
            periodIdx: pIdx,
            extra: lines.slice(4).join(' · ')
          });
        });
      }
    });
    return entries;
  }

  async function fetchTimetable(menuUrls, optYear, optTerm, opts) {
    const currUrl = (menuUrls && menuUrls.timetable) ? menuUrls.timetable : DEFAULT_CURRICULUM_URL;
    const reqId = (opts && opts.reqId) ? String(opts.reqId) : '';
    const reqOpts = (optYear || optTerm)
      ? {
          method: 'POST',
          url: withCacheBuster(currUrl),
          form: [['year', String(optYear || '')], ['term', String(optTerm || '')]],
          formCharset: 'UTF-8',
          noCache: true,
          reqId: reqId || undefined
        }
      : { method: 'GET', url: withCacheBuster(currUrl), noCache: true, reqId: reqId || undefined };

    const currRes = await requestHtml(reqOpts);
    if (currRes.loginRequired) return { ok: false, loginRequired: true };
    const parsed = parseCurrCourseDoc(currRes.doc, currRes.html);

    let gridEntries = [];
    if (parsed.studentId && parsed.selectedYear && parsed.selectedTerm) {
      try {
        const ttUrl = `${DEFAULT_TIMETABLE_URL}?id=${encodeURIComponent(parsed.studentId)}&yearid=${encodeURIComponent(parsed.selectedYear)}&termid=${encodeURIComponent(parsed.selectedTerm)}&timetableType=STUDENT&sectionType=COMBINE&_t=${Date.now()}`;
        const ttRes = await requestHtml({ method: 'GET', url: ttUrl, noCache: true, reqId: reqId ? `${reqId}_tt` : undefined });
        if (!ttRes.loginRequired) {
          gridEntries = parseShowTimetableDoc(ttRes.doc);
        }
      } catch (e) {}
    }

    const usedFallback = gridEntries.length === 0 && parsed.fallbackEntries.length > 0;
    if (usedFallback) gridEntries = parsed.fallbackEntries;

    return {
      ok: true,
      fetchedAt: Date.now(),
      elapsedMs: currRes.elapsedMs,
      years: parsed.years,
      terms: parsed.terms,
      selectedYear: parsed.selectedYear,
      selectedTerm: parsed.selectedTerm,
      studentId: parsed.studentId,
      entries: gridEntries,
      courseList: parsed.courseList,
      usedFallback
    };
  }

  // ===== 4. Live Empty Classroom Query (STRICT ZERO CACHE) =====
  function classifySelectField(sel, doc) {
    const nm = ((sel.getAttribute('name') || '') + ' ' + (sel.getAttribute('id') || '')).toLowerCase();
    let nearLabel = '';
    const td = sel.closest('td');
    if (td && td.previousElementSibling) nearLabel = cleanText(td.previousElementSibling.textContent);
    const key = nearLabel + ' ' + nm;
    if (key.includes('教学区') || key.includes('校区') || nm.includes('campus') || nm.includes('area') || nm.includes('aid')) return 'area';
    if (key.includes('教学楼') || key.includes('楼') || nm.includes('build') || nm.includes('bid')) return 'building';
    if (key.includes('教室') || nm.includes('room') || nm.includes('rid')) return 'room';
    if (nm.includes('whichweek') || nm.includes('weekno') || nm.includes('weeknum') || (key.includes('周') && !key.includes('星期') && !key.includes('周几') && !key.includes('weekday') && !key.includes('dayofweek') && !key.includes('weekofday'))) return 'week';
    if (key.includes('星期') || key.includes('周几') || nm.includes('weekday') || nm.includes('weekofday') || nm.includes('dayofweek') || nm.includes('day')) return 'weekday';
    if (doc && sel.options.length > 0) {
      const sample = cleanText(Array.from(sel.options).slice(0, 3).map(o => o.textContent).join(' '));
      if (sample.includes('周一') || sample.includes('星期一') || sample.includes('周日') || sample.includes('星期日')) return 'weekday';
      if (/第?\s*\d{1,2}\s*周/.test(sample)) return 'week';
    }
    return nm.trim() || 'other';
  }

  function extractFormMeta(res) {
    const doc = res.doc;
    const allSelects = Array.from(doc.querySelectorAll('select[name], select[id]'));
    // Prefer the form that actually wraps the room/week selects instead of blindly picking top nav form
    let form = null;
    for (let i = 0; i < allSelects.length; i++) {
      const nm = ((allSelects[i].getAttribute('name') || '') + ' ' + (allSelects[i].getAttribute('id') || '')).toLowerCase();
      if (/whichweek|room|build|area|campus|day/.test(nm)) {
        const pf = allSelects[i].closest('form');
        if (pf) { form = pf; break; }
      }
    }
    if (!form) {
      form = doc.querySelector('form[action], form') || null;
    }
    const action = form ? resolveUrl(form.getAttribute('action') || res.finalUrl, res.finalUrl) : res.finalUrl;
    const method = form ? ((form.getAttribute('method') || 'POST').toUpperCase() === 'GET' ? 'GET' : 'POST') : 'POST';
    const hidden = [];
    const extraInputs = [];
    const submitButtons = [];
    let queryAction = '';
    let submitPair = null;

    if (form) {
      form.querySelectorAll('input[type="hidden"][name]').forEach(inp => {
        hidden.push([inp.getAttribute('name'), inp.getAttribute('value') || '']);
      });
      form.querySelectorAll('input[type="radio"]:checked[name], input[type="checkbox"]:checked[name]').forEach(inp => {
        extraInputs.push([inp.getAttribute('name'), inp.getAttribute('value') || 'on']);
      });
      form.querySelectorAll('input[type="text"][name], input:not([type])[name]').forEach(inp => {
        const nm = inp.getAttribute('name') || '';
        if (!nm || /pass|pwd/i.test(nm)) return;
        extraInputs.push([nm, inp.getAttribute('value') || '']);
      });
      form.querySelectorAll('input[type="submit"], button[type="submit"], input[type="button"], button').forEach(btn => {
        const bName = btn.getAttribute('name') || '';
        const bVal = btn.getAttribute('value') !== null ? btn.getAttribute('value') : cleanText(btn.textContent);
        const bType = (btn.getAttribute('type') || btn.tagName || '').toLowerCase();
        const oc = btn.getAttribute('onclick') || '';
        const actMatch = oc.match(/(?:action\s*=\s*['"]([^'"]+\.(?:jsdo|do)(?:\?[^'"]*)?)['"]|['"]([^'"]*(?:room|schedule|query)[^'"]*\.(?:jsdo|do)(?:\?[^'"]*)?)['"])/i);
        const ocAction = actMatch ? resolveUrl(actMatch[1] || actMatch[2], res.finalUrl) : '';
        if (/查询|搜索|检索|提交|search|query/i.test(bVal + ' ' + bName + ' ' + oc)) {
          if (ocAction && !queryAction) queryAction = ocAction;
          if (bName && !submitPair) submitPair = [bName, bVal || ''];
        }
        submitButtons.push({
          type: bType.slice(0, 12),
          name: bName.slice(0, 24),
          label: cleanText(bVal).slice(0, 14),
          hasOnclickAction: !!ocAction
        });
      });
    }

    const iframes = [];
    doc.querySelectorAll('iframe[src], frame[src]').forEach(fr => {
      const src = fr.getAttribute('src') || '';
      if (!src || /^javascript:/i.test(src.trim())) return;
      const abs = resolveUrl(src, res.finalUrl);
      try {
        const u = new URL(abs);
        if (u.host && u.host.toLowerCase() === ALLOWED_HOST) {
          iframes.push({ url: abs, path: u.pathname });
        }
      } catch (e) {}
    });

    const selects = [];
    (form || doc).querySelectorAll('select[name], select[id]').forEach(sel => {
      const name = sel.getAttribute('name') || sel.getAttribute('id') || '';
      if (!name) return;
      const role = classifySelectField(sel, doc);
      const options = Array.from(sel.querySelectorAll('option')).map(o => ({
        value: o.getAttribute('value') !== null ? o.getAttribute('value') : cleanText(o.textContent),
        label: cleanText(o.textContent),
        selected: o.hasAttribute('selected') || o.selected
      }));
      const selOpt = options.find(o => o.selected) || options[0] || { value: '' };
      selects.push({
        name,
        id: sel.getAttribute('id') || '',
        role,
        onchange: sel.getAttribute('onchange') || '',
        value: selOpt.value,
        options
      });
    });
    return {
      sourceUrl: res.finalUrl,
      action,
      queryAction,
      method,
      charset: res.charset || 'utf-8',
      hidden,
      extraInputs,
      submitPair,
      submitButtons: submitButtons.slice(0, 8),
      iframes: iframes.slice(0, 6),
      selects
    };
  }

  function sanitizeRawTableHtml(tableEl) {
    if (!tableEl) return '';
    const san = UQ.sanitizer && UQ.sanitizer.sanitizeHtml ? UQ.sanitizer.sanitizeHtml : (s => s);
    return san(tableEl.outerHTML);
  }

  function expandTableMatrix(tableEl) {
    const trs = Array.from(tableEl.querySelectorAll('tr'));
    const grid = [];
    for (let r = 0; r < trs.length; r++) {
      if (!grid[r]) grid[r] = [];
      const cells = Array.from(trs[r].querySelectorAll('th,td'));
      let c = 0;
      for (let i = 0; i < cells.length; i++) {
        while (grid[r][c] !== undefined) c++;
        const cell = cells[i];
        const rs = Math.min(20, Math.max(1, parseInt(cell.getAttribute('rowspan') || '1', 10) || 1));
        const cs = Math.min(20, Math.max(1, parseInt(cell.getAttribute('colspan') || '1', 10) || 1));
        const txt = cleanText(cell.textContent);
        const bg = (cell.getAttribute('bgcolor') || cell.getAttribute('style') || '').toLowerCase();
        const busyHint = bg.includes('red') || bg.includes('#f') || bg.includes('yellow') || bg.includes('orange') || bg.includes('occupied') || cell.classList.contains('occupied') || cell.classList.contains('busy');
        const info = { text: txt, busyHint };
        for (let dr = 0; dr < rs; dr++) {
          if (!grid[r + dr]) grid[r + dr] = [];
          for (let dc = 0; dc < cs; dc++) {
            grid[r + dr][c + dc] = info;
          }
        }
        c += cs;
      }
    }
    return grid;
  }

  function decodeScheduleHtmlText(html) {
    let s = String(html || '')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]*>/g, ' ');
    s = s.replace(/&(#x[0-9a-f]+|#\d+|nbsp|amp|lt|gt|quot|apos);/gi, (m, ent) => {
      const k = String(ent).toLowerCase();
      if (k === 'nbsp') return ' ';
      if (k === 'amp') return '&';
      if (k === 'lt') return '<';
      if (k === 'gt') return '>';
      if (k === 'quot') return '"';
      if (k === 'apos') return "'";
      const code = k.startsWith('#x') ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    });
    return cleanText(s);
  }

  function parseRoomWeekScheduleHtml(html) {
    const source = String(html || '');
    const rooms = [];
    let rowsSeen = 0;
    const rowRe = /<tr\b[^>]*\bid\s*=\s*["']?tr(\d+)["']?[^>]*>([\s\S]*?)(?=<tr\b[^>]*\bid\s*=\s*["']?tr\d+|<\/table>\s*<\/body>|$)/gi;
    let m;
    while ((m = rowRe.exec(source)) !== null) {
      const seg = m[2] || '';
      const firstNested = seg.search(/<table\b/i);
      if (firstNested < 0) continue;
      rowsSeen++;
      const preHead = seg.slice(0, firstNested);
      const info = [];
      const infoRe = /<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi;
      let im;
      while ((im = infoRe.exec(preHead)) !== null) info.push(decodeScheduleHtmlText(im[1]));
      const rName = (info[0] || '').trim();
      if (!rName) continue;

      const nested = seg.slice(firstNested);
      const rawCells = [];
      const cellRe = /<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi;
      let cm;
      while ((cm = cellRe.exec(nested)) !== null) rawCells.push(cm[1]);
      const slotCells = [];
      for (let i = 0; i < rawCells.length; i++) {
        const raw = rawCells[i];
        const text = decodeScheduleHtmlText(raw);
        const hasBusyMark = /[●•◉🔴]/.test(text);
        if (!hasBusyMark && (/第\s*\d+\s*节/.test(text) || /^\s*\d+\s*[-~—]\s*\d+\s*节/.test(text) || /座位数|排课|考试|桌椅|教室名|星期|节次/.test(text))) continue;
        const busy = hasBusyMark || (/occupied|busy/i.test(raw)) || (!!text && !/^(空|空闲|无|○|〇|◯|-|—)$/.test(text));
        slotCells.push({ busy, text });
      }
      if (slotCells.length === 0) continue;

      let perBigSlot;
      if (slotCells.length <= 6) {
        perBigSlot = slotCells.map(c => c.busy);
      } else {
        perBigSlot = [];
        for (let k = 0; k < 6; k++) {
          const idxs = [k * 2, k * 2 + 1].filter(idx => idx < slotCells.length);
          perBigSlot.push(idxs.some(idx => slotCells[idx].busy));
        }
      }
      const slots = [];
      for (let k = 0; k < perBigSlot.length && k < 6; k++) {
        const free = !perBigSlot[k];
        slots.push({
          periodIdx: k,
          period: (PERIOD_SLOTS[k] && PERIOD_SLOTS[k].label) || `第${k + 1}大节`,
          free,
          detail: free ? '空闲' : '占用'
        });
      }
      if (slots.length > 0) rooms.push({ name: rName, slots, allFree: slots.every(s => s.free) });
    }
    return { rooms, rowsSeen };
  }

  function parseRoomOccupancyDoc(doc, sourceHtml) {
    const tables = Array.from(doc.querySelectorAll('table'));
    const tableSummaries = [];
    let bestTable = null;
    let bestMatrix = null;
    let bestHeaderRow = 0;
    let bestScore = -1;
    let fallbackRawTable = null;
    let fallbackRawScore = -1;

    const roomKwRe = /教室|房间|场地|课室|编号|名称/;
    const slotKwRe = /大节|节次|1-2|3-4|5-6|7-8|9-10|11-12|01-02|第一|第二|第三|第1|第2|第3|上午|下午|晚上|周一|星期一|周二|星期二/;
    const periodRowRe = /1-2|3-4|5-6|7-8|9-10|11-12|01-02|第一大节|第二大节|第三大节|第1节|第2节|第1大节|上午|下午|晚上/;
    const weekdayHeaderRe = /周一|周二|周三|周四|周五|周六|周日|星期一|星期二|星期三|星期四|星期五|星期六|星期日/;
    const cnWeekShort = ['一', '二', '三', '四', '五', '六', '日'];

    // roomschedule_week.jsdo returns one outer <tr id="trNNN"> per room with a nested
    // period table (11~12 small periods, occupied cells marked ●). Parse that layout
    // before the older flat-table heuristics and collapse small periods into 6 big slots.
    const weekLayout = parseRoomWeekScheduleHtml(sourceHtml || '');
    if (weekLayout.rooms.length > 0) {
      return {
        rooms: weekLayout.rooms,
        rawTableHtml: sanitizeRawTableHtml(tables.find(t => /schedule|room/i.test((t.id || '') + ' ' + (t.className || ''))) || tables[0] || null),
        diagMeta: {
          tableCount: tables.length,
          matchedHeaderRow: -1,
          headers: [],
          firstRowSample: [],
          layout: 'room-week-nested',
          rowsSeen: weekLayout.rowsSeen,
          roomCount: weekLayout.rooms.length
        }
      };
    }

    for (let i = 0; i < tables.length; i++) {
      const t = tables[i];
      const matrix = expandTableMatrix(t);
      const selNames = Array.from(t.querySelectorAll('select')).map(s => ((s.getAttribute('name') || '') + ' ' + (s.getAttribute('id') || '')).toLowerCase()).join(' ');
      const hasQuerySelect = /whichweek|room|build|area|campus|aid|bid|rid/.test(selNames);
      const cls = (t.getAttribute('class') || '').trim().slice(0, 32);
      const idAttr = (t.getAttribute('id') || '').trim().slice(0, 24);
      const maxCols = matrix.reduce((m, row) => Math.max(m, (row || []).length), 0);

      tableSummaries.push({
        id: idAttr,
        cls,
        rows: matrix.length,
        cols: maxCols,
        hasSelect: hasQuerySelect,
        headRows: matrix.slice(0, 2).map(row => (row || []).map(x => cleanText((x && x.text) || '').slice(0, 12)).slice(0, 10))
      });

      if (hasQuerySelect) continue;
      if (matrix.length < 2) continue;

      const isKnownListCls = /infolist_tab|datalist|roomtable|schedule/i.test(cls);
      const rawScore = (isKnownListCls ? 100 : 0) + matrix.length * 2 + maxCols;
      if (rawScore > fallbackRawScore) {
        fallbackRawScore = rawScore;
        fallbackRawTable = t;
      }

      const scanLimit = Math.min(4, matrix.length);
      for (let hr = 0; hr < scanLimit; hr++) {
        const row = matrix[hr] || [];
        if (row.length < 3) continue;
        const hd = row.map(x => (x && x.text) || '').join(' ');
        const prevHd = hr > 0 ? (matrix[hr - 1] || []).map(x => (x && x.text) || '').join(' ') : '';
        const combinedHd = prevHd + ' ' + hd;
        const hits = (roomKwRe.test(combinedHd) ? 2 : 0) +
          (slotKwRe.test(hd) ? 3 : (slotKwRe.test(combinedHd) ? 2 : 0)) +
          (isKnownListCls ? 2 : 0);
        const totalScore = hits * 10 + matrix.length;
        if (hits >= 2 && totalScore > bestScore) {
          bestScore = totalScore;
          bestTable = t;
          bestMatrix = matrix;
          bestHeaderRow = hr;
        }
      }
    }

    const rooms = [];
    if (bestTable && bestMatrix) {
      const hdrRow = bestMatrix[bestHeaderRow] || [];
      const prevRow = bestHeaderRow > 0 ? (bestMatrix[bestHeaderRow - 1] || []) : [];
      const headerCells = hdrRow.map((x, idx) => {
        const t = cleanText((x && x.text) || '');
        const p = cleanText((prevRow[idx] && prevRow[idx].text) || '');
        if (!t) return p;
        if (p && p !== t && /上午|下午|晚上/.test(p) && !/上午|下午|晚上/.test(t)) return `${p}${t}`;
        return t;
      });
      const hdrJoin = headerCells.join(' ');
      const weekdayColCount = headerCells.filter(h => weekdayHeaderRe.test(h)).length;
      const firstColIsPeriod = !/1-2|3-4|01-02|第一大节|第1大节/.test(hdrJoin) &&
        bestMatrix.slice(bestHeaderRow + 1, bestHeaderRow + 6).some(row => {
          const t0 = (row && row[0] && row[0].text) || '';
          return periodRowRe.test(t0);
        });

      const isSlotFree = (cell) => {
        if (!cell) return true;
        const txt = cleanText(cell.text || '');
        return !cell.busyHint && (!txt || txt === '空' || txt === '空闲' || txt === '-' || txt === '无' || txt === '○');
      };

      if (firstColIsPeriod && weekdayColCount >= 5) {
        // Case C: single-room weekly matrix (rows = periods, cols = Mon..Sun)
        const periodRows = bestMatrix.slice(bestHeaderRow + 1).filter(row => {
          const p0 = (row && row[0] && row[0].text) || '';
          return /节|上午|下午|晚上|^[1-6一二三四五六]$/.test(p0.trim());
        });
        const labelPrefix = cleanText((prevRow[0] && prevRow[0].text) || '');
        for (let c = 1; c < headerCells.length; c++) {
          const dayLbl = headerCells[c];
          if (!weekdayHeaderRe.test(dayLbl)) continue;
          const slots = periodRows.slice(0, 6).map((row, rIdx) => {
            const cell = row[c] || { text: '', busyHint: false };
            const free = isSlotFree(cell);
            return {
              periodIdx: rIdx,
              period: (row[0] && row[0].text) || (PERIOD_SLOTS[rIdx] && PERIOD_SLOTS[rIdx].label) || `第${rIdx + 1}节`,
              free,
              detail: free ? '空闲' : (cell.text || '占用')
            };
          });
          if (slots.length > 0) {
            const name = labelPrefix && labelPrefix !== '节次' && labelPrefix !== '时间' ? `${labelPrefix} · ${dayLbl}` : dayLbl;
            rooms.push({ name, slots, allFree: slots.every(s => s.free), isWeeklyDay: true });
          }
        }
      } else if (firstColIsPeriod && headerCells.length >= 3) {
        // Case B: transposed matrix (rows = periods, cols = rooms)
        const periodRows = bestMatrix.slice(bestHeaderRow + 1).filter(row => {
          const p0 = (row && row[0] && row[0].text) || '';
          return /节|上午|下午|晚上|^[1-6一二三四五六]$/.test(p0.trim());
        });
        for (let c = 1; c < headerCells.length; c++) {
          const rName = headerCells[c];
          if (!rName || rName === '教室' || rName === '节次' || cnWeekShort.includes(rName)) continue;
          const slots = periodRows.slice(0, 6).map((row, rIdx) => {
            const cell = row[c] || { text: '', busyHint: false };
            const free = isSlotFree(cell);
            return {
              periodIdx: rIdx,
              period: (row[0] && row[0].text) || (PERIOD_SLOTS[rIdx] && PERIOD_SLOTS[rIdx].label) || `第${rIdx + 1}节`,
              free,
              detail: free ? '空闲' : (cell.text || '占用')
            };
          });
          if (slots.length > 0) rooms.push({ name: rName, slots, allFree: slots.every(s => s.free) });
        }
      } else {
        // Case A: rows = rooms, cols = periods
        for (let r = bestHeaderRow + 1; r < bestMatrix.length; r++) {
          const row = bestMatrix[r];
          if (!row || row.length < 3) continue;
          const rName = (row[0] && row[0].text) || '';
          if (!rName || rName === '教室' || rName === '房间号' || /共\s*\d+\s*条|上一页|下一页/.test(rName)) continue;
          const slots = [];
          for (let c = 1; c < Math.min(row.length, 7); c++) {
            const cell = row[c] || { text: '', busyHint: false };
            const free = isSlotFree(cell);
            slots.push({
              periodIdx: c - 1,
              period: headerCells[c] || (PERIOD_SLOTS[c - 1] && PERIOD_SLOTS[c - 1].label) || `第${c}节`,
              free,
              detail: free ? '空闲' : (cell.text || '占用')
            });
          }
          if (slots.length > 0) {
            rooms.push({ name: rName, slots, allFree: slots.every(s => s.free) });
          }
        }
      }
    }

    const rawTarget = bestTable || fallbackRawTable;
    return {
      rooms,
      rawTableHtml: sanitizeRawTableHtml(rawTarget),
      diagMeta: {
        tableCount: tables.length,
        matchedHeaderRow: bestTable ? bestHeaderRow : -1,
        headers: bestTable ? (bestMatrix[bestHeaderRow] || []).map(x => (x && x.text) || '').slice(0, 10) : [],
        firstRowSample: bestTable ? (bestMatrix[bestHeaderRow + 1] || []).map(x => ((x && x.text) || '').slice(0, 6)).slice(0, 8) : [],
        tableSummaries: tableSummaries.slice(0, 6)
      }
    };
  }

  function safeUrlPath(rawUrl) {
    try {
      const u = new URL(String(rawUrl || ''), BASE_URL);
      return u.pathname;
    } catch (e) {
      return '';
    }
  }

  function buildRoomDiagnosticSummary(res, formMeta) {
    const safeFields = ((formMeta && formMeta.selects) || []).map(s => ({
      name: s.name,
      role: s.role,
      optionCount: (s.options || []).length,
      selectedIsPlaceholder: /请选择|全部/.test(String(((s.options || []).find(o => String(o.value) === String(s.value)) || {}).label || ''))
    }));
    const d = (res && res.diagMeta) || {};
    return JSON.stringify({
      status: res ? res.status : 0,
      bytes: res ? res.byteLen : 0,
      elapsedMs: res ? res.elapsedMs : 0,
      charset: res ? res.charset : '',
      tableCount: d.tableCount || 0,
      matchedHeaderRow: d.matchedHeaderRow !== undefined ? d.matchedHeaderRow : -1,
      headers: d.headers || [],
      firstRowCols: (d.firstRowSample || []).length,
      tableSummaries: d.tableSummaries || [],
      formMethod: formMeta ? formMeta.method : '',
      formActionPath: formMeta ? safeUrlPath(formMeta.action) : '',
      finalUrlPath: res ? safeUrlPath(res.finalUrl || (formMeta && formMeta.sourceUrl)) : '',
      hiddenNames: ((formMeta && formMeta.hidden) || []).map(p => String(p[0] || '')).slice(0, 12),
      submitButtons: (formMeta && formMeta.submitButtons) || [],
      iframes: ((formMeta && formMeta.iframes) || []).map(f => f.path).slice(0, 6),
      fields: safeFields
    }, null, 2);
  }

  function sanitizeRoomParamValue(sel, rawVal) {
    const v = String(rawVal !== undefined && rawVal !== null ? rawVal : '');
    // Preserve server-native option values (e.g. "-1", "0", ""); only scrub literal Chinese placeholder values
    if (/^[-—\s]*请选择[-—\s]*$/.test(v)) {
      return '';
    }
    return v;
  }

  function preselectCurrentWeekAndDay(formMeta, currentWeek) {
    if (!formMeta || !Array.isArray(formMeta.selects)) return;
    if (currentWeek) {
      const wSel = formMeta.selects.find(s => s.role === 'week');
      if (wSel) {
        const hit = (wSel.options || []).find(o =>
          String(o.value) === String(currentWeek) ||
          new RegExp(`^第?\\s*${currentWeek}\\s*周?$`).test(String(o.label || '').trim())
        );
        if (hit) wSel.value = hit.value;
      }
    }
    const todayIdx = (new Date().getDay() + 6) % 7; // 0=周一 .. 6=周日
    const dayNum = todayIdx + 1;
    const dayNames = ['一', '二', '三', '四', '五', '六', '日'];
    const dSel = formMeta.selects.find(s => s.role === 'weekday');
    if (dSel) {
      const hit = (dSel.options || []).find(o => {
        const lbl = String(o.label || '');
        if (dayIdxMatch(lbl, dayNum, dayNames[todayIdx])) return true;
        return String(o.value) === String(dayNum);
      });
      if (hit) dSel.value = hit.value;
    }
  }

  function dayIdxMatch(lbl, dayNum, cnChar) {
    if (lbl.includes('周' + cnChar) || lbl.includes('星期' + cnChar)) return true;
    if (cnChar === '日' && (lbl.includes('周天') || lbl.includes('星期天'))) return true;
    return false;
  }

  async function loadRoomQueryForm(menuUrls, currentWeek, opts) {
    const candidates = [];
    if (menuUrls && menuUrls.rooms) candidates.push(menuUrls.rooms);
    candidates.push(
      BASE_URL + 'teacher/teachresource/roomschedulequery.jsdo',
      BASE_URL + 'manager/roomschedule/roomschedulequery.jsdo'
    );
    const reqId = (opts && opts.reqId) ? String(opts.reqId) : '';
    let lastErr = null;
    for (let i = 0; i < candidates.length; i++) {
      try {
        const res = await requestHtml({ method: 'GET', url: withCacheBuster(candidates[i]), noCache: true, reqId: reqId || undefined });
        if (res.loginRequired) return { ok: false, loginRequired: true };
        const formMeta = extractFormMeta(res);
        if (formMeta.selects.length > 0) {
          preselectCurrentWeekAndDay(formMeta, currentWeek);
          return { ok: true, formMeta, fetchedAt: Date.now(), elapsedMs: res.elapsedMs };
        }
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('未在当前教务菜单中找到教室查询入口');
  }

  async function loadRoomCascade(formMeta, selectedValues, opts) {
    const pairs = (formMeta.hidden || []).slice();
    (formMeta.selects || []).forEach(s => {
      const raw = (selectedValues && selectedValues[s.name] !== undefined) ? selectedValues[s.name] : s.value;
      pairs.push([s.name, sanitizeRoomParamValue(s, raw)]);
    });
    const reqId = (opts && opts.reqId) ? String(opts.reqId) : '';
    const res = await requestHtml({
      method: formMeta.method || 'POST',
      url: withCacheBuster(formMeta.sourceUrl),
      form: formMeta.method === 'GET' ? null : pairs,
      formCharset: formMeta.charset || 'utf-8',
      referer: formMeta.sourceUrl,
      noCache: true,
      reqId: reqId || undefined
    });
    if (res.loginRequired) return { ok: false, loginRequired: true };
    const nextMeta = extractFormMeta(res);
    nextMeta.selects.forEach(s => {
      if (selectedValues && selectedValues[s.name] !== undefined && s.options.some(o => o.value === String(selectedValues[s.name]))) {
        s.value = String(selectedValues[s.name]);
      }
    });
    return { ok: true, formMeta: nextMeta, fetchedAt: Date.now(), elapsedMs: res.elapsedMs };
  }

  async function queryRoomsLive(formMeta, selectedValues, opts) {
    const pickSelected = (role, nameRe, fallback) => {
      let sel = (formMeta.selects || []).find(s => s.role === role) || (formMeta.selects || []).find(s => nameRe.test(s.name || ''));
      if (!sel) return fallback || '';
      const raw = (selectedValues && selectedValues[sel.name] !== undefined) ? selectedValues[sel.name] : sel.value;
      const clean = sanitizeRoomParamValue(sel, raw);
      return clean === '' ? (fallback || '') : clean;
    };
    const aid = pickSelected('area', /^(aid|area|campus|campusid)$/i, '');
    const buildingId = pickSelected('building', /^(buildingid|buildid|bid)$/i, '');
    const whichWeek = pickSelected('week', /^(whichweek|weekno|weeknum)$/i, '');
    const weekday = pickSelected('weekday', /^(week|weekday|day|dayofweek)$/i, '');
    const weekParams = [
      ['aid', aid],
      ['buildingid', buildingId],
      ['room', '-1'],
      ['whichweek', whichWeek],
      ['week', weekday]
    ];
    let directError = null;

    // The page at roomschedulequery.jsdo is only the filter form; submitting it to
    // itself just returns the same form. The real occupancy endpoint is
    // roomschedule_week.jsdo with room=-1, which returns the whole building's matrix.
    if (aid && buildingId && whichWeek && weekday) {
      try {
        const directReq = {
          method: 'POST',
          url: withCacheBuster(ROOM_WEEK_URL),
          form: weekParams,
          formCharset: formMeta.charset || 'gbk',
          referer: formMeta.sourceUrl,
          noCache: true
        };
        if (opts && opts.reqId) directReq.reqId = opts.reqId;
        const directRes = await requestHtml(directReq);
        if (directRes.loginRequired) return { ok: false, loginRequired: true };
        const directParsed = parseRoomOccupancyDoc(directRes.doc, directRes.html);
        if (directParsed.rooms.length > 0) {
          const directMeta = extractFormMeta(directRes);
          return {
            ok: true,
            status: directRes.status,
            byteLen: (directRes.html || '').length,
            charset: directRes.charset || '',
            finalUrl: directRes.finalUrl || ROOM_WEEK_URL,
            fetchedAt: Date.now(),
            elapsedMs: directRes.elapsedMs,
            rooms: directParsed.rooms,
            rawTableHtml: directParsed.rawTableHtml,
            diagMeta: Object.assign({ requestMode: 'week', formFields: weekParams.map(p => p[0]) }, directParsed.diagMeta),
            formMeta: directMeta.selects.length > 0 ? directMeta : formMeta
          };
        }
      } catch (e) {
        directError = e;
      }
    }

    const pairs = (formMeta.hidden || []).slice();
    (formMeta.extraInputs || []).forEach(p => {
      if (p && p[0]) pairs.push([p[0], p[1]]);
    });
    (formMeta.selects || []).forEach(s => {
      const raw = (selectedValues && selectedValues[s.name] !== undefined) ? selectedValues[s.name] : s.value;
      pairs.push([s.name, sanitizeRoomParamValue(s, raw)]);
    });
    if (formMeta.submitPair && formMeta.submitPair[0]) {
      pairs.push([formMeta.submitPair[0], formMeta.submitPair[1]]);
    }

    const doSubmit = async (rawAction) => {
      let targetUrl = rawAction || formMeta.sourceUrl;
      const method = formMeta.method || 'POST';
      let form = pairs;
      if (method === 'GET') {
        const qs = pairs.concat([['_t', String(Date.now())]]).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
        targetUrl = targetUrl + (targetUrl.includes('?') ? '&' : '?') + qs;
        form = null;
      } else {
        targetUrl = withCacheBuster(targetUrl);
      }
      const reqObj = {
        method,
        url: targetUrl,
        form,
        formCharset: formMeta.charset || 'utf-8',
        referer: formMeta.sourceUrl,
        noCache: true
      };
      if (opts && opts.reqId) reqObj.reqId = opts.reqId;
      return await requestHtml(reqObj);
    };

    let res = await doSubmit(formMeta.action || formMeta.sourceUrl);
    if (res.loginRequired) return { ok: false, loginRequired: true };
    let parsed = parseRoomOccupancyDoc(res.doc);
    let nextMeta = extractFormMeta(res);

    // Follow same-host result iframe automatically if initial response embeds results inside an iframe
    if (parsed.rooms.length === 0) {
      const iframeList = (nextMeta.iframes && nextMeta.iframes.length > 0) ? nextMeta.iframes : (formMeta.iframes || []);
      const hitFrame = iframeList.find(f => /room|schedule|jsdo/i.test(f.path || ''));
      if (hitFrame && hitFrame.url) {
        try {
          const frRes = await requestHtml({
            method: 'GET',
            url: withCacheBuster(hitFrame.url),
            referer: res.finalUrl || formMeta.sourceUrl,
            noCache: true
          });
          if (!frRes.loginRequired) {
            const frParsed = parseRoomOccupancyDoc(frRes.doc);
            if (frParsed.rooms.length > 0 || (frParsed.rawTableHtml && !parsed.rawTableHtml)) {
              res = frRes;
              parsed = frParsed;
            }
          }
        } catch (e) {}
      }
    }

    // Retry once against button onclick queryAction if primary form action yielded 0 rooms
    if (parsed.rooms.length === 0 && formMeta.queryAction && formMeta.queryAction !== formMeta.action) {
      try {
        const retryRes = await doSubmit(formMeta.queryAction);
        if (!retryRes.loginRequired) {
          const retryParsed = parseRoomOccupancyDoc(retryRes.doc);
          if (retryParsed.rooms.length > 0 || (retryParsed.rawTableHtml && !parsed.rawTableHtml)) {
            res = retryRes;
            parsed = retryParsed;
            const rm = extractFormMeta(retryRes);
            if (rm.selects.length > 0) nextMeta = rm;
          }
        }
      } catch (e) {}
    }

    return {
      ok: true,
      status: res.status,
      byteLen: (res.html || '').length,
      charset: res.charset || '',
      finalUrl: res.finalUrl || formMeta.sourceUrl,
      fetchedAt: Date.now(),
      elapsedMs: res.elapsedMs,
      rooms: parsed.rooms,
      rawTableHtml: parsed.rawTableHtml,
      diagMeta: Object.assign({ requestMode: 'legacy' }, parsed.diagMeta),
      formMeta: nextMeta.selects.length > 0 ? nextMeta : formMeta
    };
  }

  async function queryAllBuildingsRoomsLive(formMeta, selectedValues, opts) {
    const o = opts || {};
    const bSel = (formMeta.selects || []).find(s => s.role === 'building');
    if (!bSel) return await queryRoomsLive(formMeta, selectedValues, o);
    const buildings = (bSel.options || []).filter(opt => {
      const clean = sanitizeRoomParamValue(bSel, opt.value);
      const label = String(opt.label || '').trim();
      if (!clean || clean === '__ALL__' || clean === '-1' || clean === '0') return false;
      return !/请选择|全部|所有|^--/.test(label);
    });
    if (buildings.length === 0) return await queryRoomsLive(formMeta, selectedValues, o);

    const started = Date.now();
    const groups = [];
    const allRooms = [];
    let cursor = 0;
    const concurrency = Math.min(2, buildings.length);

    async function worker() {
      while (cursor < buildings.length) {
        if (o.isCancelled && o.isCancelled()) return;
        const b = buildings[cursor++];
        const selCopy = Object.assign({}, selectedValues);
        selCopy[bSel.name] = b.value;
        try {
          const r = await queryRoomsLive(formMeta, selCopy, { reqId: (o.reqIdPrefix || 'allb_') + b.value });
          if (o.isCancelled && o.isCancelled()) return;
          if (r.loginRequired) throw Object.assign(new Error('LOGIN_REQUIRED'), { loginRequired: true });
          const tagged = (r.rooms || []).map(rm => Object.assign({}, rm, { building: b.label }));
          groups.push({ building: b.label, rooms: tagged, count: tagged.length });
          tagged.forEach(rm => allRooms.push(rm));
          if (typeof o.onProgress === 'function') o.onProgress(b.label, groups.length, buildings.length, allRooms.slice(), groups.slice());
        } catch (err) {
          if (err && err.loginRequired) throw err;
        }
      }
    }
    try {
      await Promise.all(Array.from({ length: concurrency }, () => worker()));
    } catch (err) {
      if (err && err.loginRequired) return { ok: false, loginRequired: true };
      throw err;
    }
    return {
      ok: true,
      status: 200,
      fetchedAt: Date.now(),
      elapsedMs: Date.now() - started,
      rooms: allRooms,
      groups,
      isAllBuildings: true,
      rawTableHtml: '',
      formMeta
    };
  }

  // ===== 5. Compliant Teaching Evaluation Assistant (25% / 50% / 25% + Confirm) =====
  function parseEvaListDoc(doc, finalUrl) {
    const tables = Array.from(doc.querySelectorAll('table'));
    const items = [];
    for (let ti = 0; ti < tables.length; ti++) {
      const trs = Array.from(tables[ti].querySelectorAll('tr'));
      if (trs.length < 2) continue;
      const hd = cleanText(trs[0].textContent);
      if (hd.includes('评估状态') || (hd.includes('教师') && hd.includes('操作'))) {
        for (let r = 1; r < trs.length; r++) {
          const tds = Array.from(trs[r].querySelectorAll('td'));
          if (tds.length < 3) continue;
          const teacher = cleanText(tds[0].textContent);
          const courseName = cleanText(tds[1].textContent);
          const statusTxt = cleanText(tds[2].textContent);
          const done = statusTxt.includes('已评估') || statusTxt.includes('已评');
          let evaUrl = '';
          const opCell = tds[3] || trs[r];
          const links = Array.from(opCell.querySelectorAll('a[href]'));
          const hit = links.find(a => cleanText(a.textContent).includes('评估') && !cleanText(a.textContent).includes('查看'));
          if (hit) evaUrl = resolveUrl(hit.getAttribute('href'), finalUrl);
          if (!courseName) continue;
          items.push({
            id: `eva_${r}_${courseName.slice(0, 12)}`,
            teacher,
            courseName,
            status: done ? 'done' : 'pending',
            evaUrl
          });
        }
        break;
      }
    }
    return items;
  }

  async function fetchEvaList(menuUrls, opts) {
    const candidates = [];
    if (menuUrls && menuUrls.eva) candidates.push(menuUrls.eva);
    if (menuUrls && menuUrls.evaCourse) candidates.push(menuUrls.evaCourse);
    DEFAULT_EVA_FALLBACKS.forEach(u => candidates.push(u));
    const reqId = (opts && opts.reqId) ? String(opts.reqId) : '';
    let lastErr = null;
    for (let i = 0; i < candidates.length; i++) {
      try {
        const res = await requestHtml({ method: 'GET', url: withCacheBuster(candidates[i]), noCache: true, reqId: reqId || undefined });
        if (res.loginRequired) return { ok: false, loginRequired: true, items: [] };
        const items = parseEvaListDoc(res.doc, res.finalUrl);
        if (items.length > 0 || i === candidates.length - 1) {
          return { ok: true, items, fetchedAt: Date.now(), elapsedMs: res.elapsedMs, sourceUrl: res.finalUrl };
        }
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('无法拉取教学评价列表');
  }

  function pickText(arr, seed) {
    return arr[Math.abs(seed) % arr.length];
  }

  function getInnerMix(tier, rowCount) {
    const n = Math.max(1, rowCount | 0 || 13);
    const sel = buildItemRadioSelection(n, tier || 'excellent');
    let exc = 0, good = 0, mid = 0, poor = 0;
    for (let i = 0; i < sel.length; i++) {
      if (sel[i] === 0) exc++;
      else if (sel[i] === 1) good++;
      else if (sel[i] === 2) mid++;
      else poor++;
    }
    const parts = [];
    if (exc) parts.push(`${exc} 优`);
    if (good) parts.push(`${good} 良`);
    if (mid) parts.push(`${mid} 中`);
    if (poor) parts.push(`${poor} 差`);
    const nonIdentical = new Set(sel).size >= 2;
    const score = n > 0 ? Math.round((exc * 96 + good * 86 + mid * 74 + poor * 54) / n) : 95;
    const suffix = (tier === 'excellent' && exc < n) ? '（非全优）' : (nonIdentical ? '（非全同）' : '');
    return {
      exc, good, mid, poor,
      total: n,
      nonIdentical,
      scoreHint: `约 ${score} 分`,
      label: parts.join(' + ') + suffix
    };
  }

  function makeDefaultEvaComments(idx) {
    return [
      pickText(EVA_COMMENT_BANK.approve, idx),
      pickText(EVA_COMMENT_BANK.improve, idx + 1),
      pickText(EVA_COMMENT_BANK.advice, idx + 2),
      pickText(EVA_COMMENT_BANK.other, idx + 3)
    ];
  }

  // Default plan: every pending course is targeted at tier "excellent" (拟评「优」),
  // while its 13 inner items automatically mix 11 优 + 2 良 so it is never all-excellent / all-identical.
  function buildCompliantPlan(items) {
    const arr = Array.isArray(items) ? items : [];
    if (arr.length === 0) return [];
    return arr.map((it, idx) => ({
      id: it.id,
      teacher: it.teacher,
      courseName: it.courseName,
      status: it.status,
      evaUrl: it.evaUrl,
      tier: it.status === 'done' ? (it.tier || 'excellent') : 'excellent',
      comments: it.comments || makeDefaultEvaComments(idx),
      submitMsg: ''
    }));
  }

  // Optional 25% / 50% / 25% batch quota distribution
  function buildQuotaPlan(items) {
    const arr = Array.isArray(items) ? items : [];
    const total = arr.length;
    if (total === 0) return [];
    const targetExc = total >= 2 ? Math.max(1, Math.round(total * 0.25)) : 0;
    const targetMidPoor = total >= 2 ? Math.max(1, Math.round(total * 0.25)) : 1;
    let excLeft = Math.min(targetExc, total - targetMidPoor);
    let midLeft = Math.min(targetMidPoor, Math.max(1, total - excLeft));

    const pendingIdx = [];
    arr.forEach((it, idx) => { if (it.status !== 'done') pendingIdx.push(idx); });

    const assignedTiers = {};
    pendingIdx.forEach((origIdx, k) => {
      let tier = 'good';
      if (excLeft > 0 && k % 4 === 0) {
        tier = 'excellent';
        excLeft--;
      } else if (midLeft > 0 && k % 4 === 2) {
        tier = 'mid';
        midLeft--;
      }
      assignedTiers[origIdx] = tier;
    });
    pendingIdx.forEach(origIdx => {
      if (assignedTiers[origIdx] === 'good' && excLeft > 0) {
        assignedTiers[origIdx] = 'excellent';
        excLeft--;
      } else if (assignedTiers[origIdx] === 'good' && midLeft > 0) {
        assignedTiers[origIdx] = 'mid';
        midLeft--;
      }
    });

    return arr.map((it, idx) => ({
      id: it.id,
      teacher: it.teacher,
      courseName: it.courseName,
      status: it.status,
      evaUrl: it.evaUrl,
      tier: it.status === 'done' ? (it.tier || 'excellent') : (assignedTiers[idx] || 'good'),
      comments: it.comments || makeDefaultEvaComments(idx),
      submitMsg: ''
    }));
  }

  function computePlanRatios(plan) {
    const arr = Array.isArray(plan) ? plan : [];
    const total = arr.length;
    const c = { excellent: 0, good: 0, mid: 0, poor: 0 };
    arr.forEach(it => {
      const t = it.tier || 'excellent';
      if (c[t] !== undefined) c[t]++;
    });
    const pct = (n) => total > 0 ? Math.round((n / total) * 100) : 0;
    const midPoor = c.mid + c.poor;
    const allExcellent = total >= 1 && c.excellent === total;
    // Per user policy: every course defaults to final tier "优" with 11 优 + 2 良 inside (never all-uniform)
    const innerNonUniform = true;
    const compliant = total > 0 && innerNonUniform;
    return {
      total,
      excellent: c.excellent,
      good: c.good,
      mid: c.mid,
      poor: c.poor,
      midPoor,
      pctExc: pct(c.excellent),
      pctGood: pct(c.good),
      pctMidPoor: pct(midPoor),
      allExcellent,
      innerNonUniform,
      compliant
    };
  }

  // Ensures no row-set is ever 100% identical options (avoids portal validation rejection)
  function buildItemRadioSelection(rowCount, tier) {
    const n = Math.max(0, rowCount | 0);
    const out = [];
    for (let i = 0; i < n; i++) {
      if (tier === 'excellent') {
        out.push((i === Math.floor(n / 2) || (n >= 10 && i === n - 2)) ? 1 : 0);
      } else if (tier === 'good') {
        if (i === 1 || i === 5 || i === 9) out.push(0);
        else if (i === n - 3) out.push(2);
        else out.push(1);
      } else if (tier === 'mid') {
        out.push((i === 0 || i === 4 || i === 8) ? 1 : 2);
      } else {
        out.push((i === 2 || i === 7) ? 2 : 3);
      }
    }
    return out;
  }

  async function fetchEvaFormPreview(evaUrl, opts) {
    if (!evaUrl) throw new Error('该课程缺少评估链接');
    const reqId = (opts && opts.reqId) ? String(opts.reqId) : '';
    const res = await requestHtml({ method: 'GET', url: withCacheBuster(evaUrl), noCache: true, reqId: reqId || undefined });
    if (res.loginRequired) return { ok: false, loginRequired: true };
    const doc = res.doc;
    const form = doc.querySelector('form[name="form1"]') || doc.querySelector('form[action]') || doc.querySelector('form');
    if (!form) throw new Error('未在评估页面找到评价表单');

    const action = resolveUrl(form.getAttribute('action') || res.finalUrl, res.finalUrl);
    const hidden = [];
    form.querySelectorAll('input[type="hidden"][name]').forEach(inp => {
      hidden.push([inp.getAttribute('name'), inp.getAttribute('value') || '']);
    });

    // Group radio inputs by name preserving DOM order
    const radioGroups = [];
    const groupMap = new Map();
    form.querySelectorAll('input[type="radio"][name]').forEach(r => {
      const nm = r.getAttribute('name');
      if (!groupMap.has(nm)) {
        const g = { name: nm, options: [] };
        groupMap.set(nm, g);
        radioGroups.push(g);
      }
      groupMap.get(nm).options.push(r.getAttribute('value') || '');
    });

    const textareas = Array.from(form.querySelectorAll('textarea[name]')).map(ta => ta.getAttribute('name'));
    return {
      ok: true,
      sourceUrl: res.finalUrl,
      action,
      charset: res.charset || 'gbk',
      hidden,
      radioGroups,
      textareas
    };
  }

  async function submitSingleEva(evaUrl, tier, comments, opts) {
    const reqId = (opts && opts.reqId) ? String(opts.reqId) : '';
    const preview = await fetchEvaFormPreview(evaUrl, reqId ? { reqId: `${reqId}_pre` } : undefined);
    if (preview.loginRequired) return { ok: false, loginRequired: true, message: '登录已过期，请重新登录' };

    const fields = preview.hidden.slice();
    const selIndices = buildItemRadioSelection(preview.radioGroups.length, tier);
    preview.radioGroups.forEach((g, idx) => {
      const pick = Math.min(selIndices[idx] || 0, Math.max(0, g.options.length - 1));
      const val = g.options[pick] !== undefined ? g.options[pick] : '';
      fields.push([g.name, val]);
    });
    const cm = Array.isArray(comments) ? comments : [];
    preview.textareas.forEach((name, idx) => {
      fields.push([name, String(cm[idx] || '')]);
    });

    const postRes = await requestHtml({
      method: 'POST',
      url: preview.action,
      form: fields,
      formCharset: preview.charset || 'gbk',
      referer: preview.sourceUrl,
      noCache: true,
      reqId: reqId ? `${reqId}_post` : undefined
    });
    if (postRes.loginRequired) return { ok: false, loginRequired: true, message: '登录已过期，请重新登录' };
    const txt = postRes.html || '';
    const bad = txt.includes('不能完全相同') || txt.includes('评估失败') || txt.includes('请填写') || postRes.status >= 400;
    if (bad) {
      return { ok: false, message: '教务系统未接受本次评价，请核查选项或评语' };
    }
    return { ok: true, message: '已提交成功', elapsedMs: postRes.elapsedMs };
  }

  // ===== 6. Universal RFC 5545 .ics Timetable Parser (Offline, Zero-Dep) =====
  function unescapeIcsValue(val) {
    return String(val || '')
      .replace(/\\n/gi, '\n')
      .replace(/\\,/g, ',')
      .replace(/\\;/g, ';')
      .replace(/\\\\/g, '\\')
      .trim();
  }

  function parseIcsDateTime(raw) {
    const s = String(raw || '').trim();
    const m = s.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
    if (!m) return null;
    const yr = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10) - 1;
    const dy = parseInt(m[3], 10);
    const hh = m[4] ? parseInt(m[4], 10) : 8;
    const mm = m[5] ? parseInt(m[5], 10) : 0;
    const ss = m[6] ? parseInt(m[6], 10) : 0;
    const isUtc = !!m[7];
    const dt = isUtc ? new Date(Date.UTC(yr, mo, dy, hh, mm, ss)) : new Date(yr, mo, dy, hh, mm, ss);
    if (isNaN(dt.getTime())) return null;
    return dt;
  }

  function inferPeriodSlotIdx(dt) {
    const mins = dt.getHours() * 60 + dt.getMinutes();
    const targets = [480, 610, 810, 930, 1090, 1190]; // 08:00, 10:10, 13:30, 15:30, 18:10, 19:50
    let best = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < targets.length; i++) {
      const diff = Math.abs(mins - targets[i]);
      if (diff < bestDiff) { bestDiff = diff; best = i; }
    }
    return best;
  }

  function parseIcsTimetable(icsText) {
    const raw = String(icsText || '').replace(/^\uFEFF/, '');
    if (!raw.includes('BEGIN:VEVENT')) {
      throw new Error('未在文件中检测到有效日程事件（BEGIN:VEVENT），请确认导出为标准 .ics 格式。');
    }
    // RFC 5545 line unfolding
    const unfolded = raw.replace(/\r?\n[ \t]/g, '');
    const lines = unfolded.split(/\r?\n/);

    const events = [];
    let cur = null;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      if (line === 'BEGIN:VEVENT') { cur = {}; continue; }
      if (line === 'END:VEVENT') { if (cur) events.push(cur); cur = null; continue; }
      if (!cur) continue;
      const colonIdx = line.indexOf(':');
      if (colonIdx <= 0) continue;
      const keyPart = line.slice(0, colonIdx);
      const valPart = line.slice(colonIdx + 1);
      const prop = keyPart.split(';')[0].toUpperCase();
      if (prop === 'SUMMARY') cur.summary = unescapeIcsValue(valPart);
      else if (prop === 'LOCATION') cur.location = unescapeIcsValue(valPart);
      else if (prop === 'DESCRIPTION') cur.description = unescapeIcsValue(valPart);
      else if (prop === 'DTSTART') cur.dtStart = parseIcsDateTime(valPart);
      else if (prop === 'DTEND') cur.dtEnd = parseIcsDateTime(valPart);
      else if (prop === 'RRULE') cur.rrule = valPart;
    }

    if (events.length === 0) {
      throw new Error('未解析出任何课程事件。');
    }

    // Determine semester anchor Monday (earliest event week Monday) for week numbering
    const validStarts = events.filter(e => e.dtStart && e.summary).map(e => e.dtStart);
    if (validStarts.length === 0) {
      throw new Error('日程事件缺少有效的开始时间（DTSTART）或课程标题（SUMMARY）。');
    }
    validStarts.sort((a, b) => a.getTime() - b.getTime());
    const earliest = validStarts[0];
    const anchorMonday = new Date(earliest.getFullYear(), earliest.getMonth(), earliest.getDate());
    anchorMonday.setDate(anchorMonday.getDate() - ((anchorMonday.getDay() + 6) % 7));
    const weekOf = (dt) => Math.max(1, Math.floor((new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime() - anchorMonday.getTime()) / (7 * 86400000)) + 1);

    const bucketMap = new Map();
    let skippedCount = 0;

    events.forEach(ev => {
      if (!ev.summary || !ev.dtStart) { skippedCount++; return; }
      const courseName = cleanText(ev.summary);
      if (!courseName) { skippedCount++; return; }
      const location = cleanText(ev.location || '');
      let teacher = '';
      if (ev.description) {
        const tm = ev.description.match(/(?:教师|老师|任课|Teacher)\s*[:：]\s*([^\n,，;；]+)/i);
        if (tm) teacher = cleanText(tm[1]);
        else {
          const firstLine = ev.description.split('\n').map(x => cleanText(x)).find(Boolean) || '';
          if (firstLine && firstLine.length <= 18 && !firstLine.includes('http')) teacher = firstLine;
        }
      }
      const weekday = (ev.dtStart.getDay() + 6) % 7;
      const periodIdx = inferPeriodSlotIdx(ev.dtStart);
      const startW = weekOf(ev.dtStart);
      const key = `${courseName}|${weekday}|${periodIdx}|${location}`;
      if (!bucketMap.has(key)) {
        bucketMap.set(key, {
          courseName,
          teacher,
          location,
          weekday,
          periodIdx,
          weekSet: new Set(),
          parity: ''
        });
      }
      const b = bucketMap.get(key);
      if (!b.teacher && teacher) b.teacher = teacher;

      if (ev.rrule && /FREQ=WEEKLY/i.test(ev.rrule)) {
        const mInt = ev.rrule.match(/INTERVAL=(\d+)/i);
        const interval = mInt ? Math.max(1, parseInt(mInt[1], 10)) : 1;
        const mCnt = ev.rrule.match(/COUNT=(\d+)/i);
        const mUntil = ev.rrule.match(/UNTIL=(\d{8}(?:T\d{6}Z?)?)/i);
        let endW = startW + 15;
        if (mCnt) {
          const cnt = Math.max(1, Math.min(40, parseInt(mCnt[1], 10)));
          endW = startW + (cnt - 1) * interval;
        } else if (mUntil) {
          const ud = parseIcsDateTime(mUntil[1]);
          if (ud) endW = Math.max(startW, Math.min(startW + 40, weekOf(ud)));
        }
        for (let w = startW; w <= endW; w += interval) {
          if (w <= 30) b.weekSet.add(w);
        }
        if (interval === 2 && !b.parity) b.parity = (startW % 2 === 1) ? '单' : '双';
      } else {
        if (startW <= 30) b.weekSet.add(startW);
      }
    });

    function formatWeekRanges(weekSet) {
      const arr = Array.from(weekSet).sort((a, b) => a - b);
      if (arr.length === 0) return '1-16周';
      if (arr.length === 1) return `${arr[0]}周`;
      const diffs = new Set();
      for (let i = 1; i < arr.length; i++) diffs.add(arr[i] - arr[i - 1]);
      if (diffs.size === 1 && diffs.has(2)) {
        const tag = (arr[0] % 2 === 1) ? '单' : '双';
        return `${arr[0]}-${arr[arr.length - 1]}${tag}周`;
      }
      const parts = [];
      let s = arr[0], prev = arr[0];
      for (let i = 1; i < arr.length; i++) {
        if (arr[i] === prev + 1) { prev = arr[i]; continue; }
        parts.push(s === prev ? `${s}` : `${s}-${prev}`);
        s = prev = arr[i];
      }
      parts.push(s === prev ? `${s}` : `${s}-${prev}`);
      return parts.join(',') + '周';
    }

    const entries = [];
    let idx = 1;
    bucketMap.forEach(b => {
      entries.push({
        id: `ics_${Date.now()}_${idx++}`,
        courseName: b.courseName,
        teacher: b.teacher,
        location: b.location,
        weekday: b.weekday,
        periodIdx: b.periodIdx,
        weeks: formatWeekRanges(b.weekSet),
        source: 'ics'
      });
    });

    entries.sort((a, b) => (a.weekday - b.weekday) || (a.periodIdx - b.periodIdx) || a.courseName.localeCompare(b.courseName));
    return { entries, skippedCount };
  }

  // ===== 6. Grades Fetching & Adaptive Table Parsing =====
  const DEFAULT_GRADES_URLS = [
    BASE_URL + 'manager/score/studentOwnScore.do',
    BASE_URL + 'student/score/studentOwnScore.do'
  ];

  function parseGradesDoc(doc) {
    if (!doc) return { records: [], formMeta: null, tableCount: 0 };
    const tables = Array.from(doc.querySelectorAll('table'));
    const records = [];
    let bestRows = [];
    let bestColMap = null;

    tables.forEach(tb => {
      const trs = Array.from(tb.querySelectorAll('tr'));
      if (trs.length < 2) return;
      for (let hi = 0; hi < Math.min(3, trs.length); hi++) {
        const hCells = Array.from(trs[hi].querySelectorAll('th, td')).map(c => (c.textContent || '').replace(/\s+/g, '').trim());
        const joined = hCells.join('|');
        if (!(/课程名|课程名称/.test(joined) && /成绩|总评/.test(joined))) continue;
        const cm = {};
        hCells.forEach((txt, ci) => {
          if (/学年/.test(txt) && cm.year === undefined) cm.year = ci;
          else if (/学期/.test(txt) && cm.term === undefined) cm.term = ci;
          else if (/课程号|课程代码/.test(txt) && cm.code === undefined) cm.code = ci;
          else if (/课程名|课程名称/.test(txt) && cm.name === undefined) cm.name = ci;
          else if (/学分/.test(txt) && cm.credit === undefined) cm.credit = ci;
          else if (/^(总评|最终|有效)?成绩$/.test(txt) && cm.score === undefined) cm.score = ci;
          else if (/成绩/.test(txt) && cm.score === undefined) cm.score = ci;
          else if (/课程属性|性质|类别/.test(txt) && cm.category === undefined) cm.category = ci;
          else if (/考试性质|修读方式|考试类型/.test(txt) && cm.examType === undefined) cm.examType = ci;
        });
        const dataTrs = trs.slice(hi + 1);
        if (cm.name !== undefined && cm.score !== undefined && dataTrs.length > bestRows.length) {
          bestRows = dataTrs;
          bestColMap = cm;
        }
        break;
      }
    });

    if (bestColMap && bestRows.length > 0) {
      bestRows.forEach(tr => {
        const cells = Array.from(tr.querySelectorAll('td')).map(td => (td.textContent || '').replace(/\s+/g, ' ').trim());
        if (cells.length < 3) return;
        const name = cells[bestColMap.name] || '';
        const rawScore = cells[bestColMap.score] || '';
        if (!name || name === '课程名' || name === '课程名称') return;
        const yr = bestColMap.year !== undefined ? (cells[bestColMap.year] || '') : '';
        const tm = bestColMap.term !== undefined ? (cells[bestColMap.term] || '') : '';
        const term = (yr && tm && tm.indexOf(yr) === -1) ? `${yr}-${tm}` : (tm || yr);
        const code = bestColMap.code !== undefined ? (cells[bestColMap.code] || '') : '';
        const credit = bestColMap.credit !== undefined ? (parseFloat(cells[bestColMap.credit]) || 0) : 0;
        const category = bestColMap.category !== undefined ? (cells[bestColMap.category] || '') : '';
        const examType = bestColMap.examType !== undefined ? (cells[bestColMap.examType] || '正常') : '正常';
        if (global.UQ && global.UQ.grades && typeof global.UQ.grades.normRecord === 'function') {
          const rec = global.UQ.grades.normRecord({ term, courseCode: code, courseName: name, credit, rawScore, category, examType, source: 'campus' });
          if (rec) records.push(rec);
        } else {
          records.push({ term, courseCode: code, courseName: name, credit, rawScore, category, examType, source: 'campus' });
        }
      });
    }

    let formMeta = null;
    if (records.length === 0) {
      const forms = Array.from(doc.querySelectorAll('form'));
      const gForm = forms.find(f => /year|term|score|para/i.test(f.innerHTML || '')) || forms[0];
      if (gForm) {
        const hidden = [];
        Array.from(gForm.querySelectorAll('input[type="hidden"]')).forEach(inp => {
          if (inp.name) hidden.push([inp.name, inp.value || '']);
        });
        const fields = Array.from(gForm.querySelectorAll('select')).map(s => s.name).filter(Boolean);
        formMeta = {
          action: gForm.getAttribute('action') || '',
          method: String(gForm.getAttribute('method') || 'POST').toUpperCase(),
          hidden,
          fields
        };
      }
    }
    return { records, formMeta, tableCount: tables.length };
  }

  function buildGradesDiagnosticSummary(res) {
    return JSON.stringify({
      ok: !!(res && res.ok),
      status: res && res.status,
      tableCount: (res && res.tableCount) || 0,
      recordCount: (res && res.records && res.records.length) || 0,
      hasForm: !!(res && res.formMeta),
      sourcePath: (() => {
        try { return new URL((res && res.sourceUrl) || '').pathname; } catch (e) { return ''; }
      })()
    }, null, 2);
  }

  async function fetchGrades(menuUrls, opts) {
    const reqId = (opts && opts.reqId) ? String(opts.reqId) : '';
    const candidates = [];
    if (menuUrls && menuUrls.score) candidates.push(withCacheBuster(menuUrls.score));
    DEFAULT_GRADES_URLS.forEach(u => candidates.push(withCacheBuster(u)));

    let lastErr = null;
    let lastMeta = null;
    for (let i = 0; i < candidates.length; i++) {
      try {
        const res = await requestHtml({ method: 'GET', url: candidates[i], noCache: true, reqId: reqId || undefined });
        if (res.loginRequired) return { ok: false, loginRequired: true, records: [] };
        let parsed = parseGradesDoc(res.doc);
        lastMeta = { status: res.status, tableCount: parsed.tableCount, sourceUrl: res.finalUrl, formMeta: parsed.formMeta };
        if (parsed.records.length === 0 && parsed.formMeta) {
          // Query all terms by posting empty year/term filter
          const postUrl = absUrl(parsed.formMeta.action || res.finalUrl, res.finalUrl);
          const params = [];
          (parsed.formMeta.hidden || []).forEach(([k, v]) => params.push([k, v]));
          (parsed.formMeta.fields || []).forEach(fn => {
            if (/year|term/i.test(fn)) params.push([fn, '']);
          });
          if (!params.some(([k]) => k === 'para')) params.push(['para', '0']);
          const pRes = await requestHtml({
            method: parsed.formMeta.method || 'POST',
            url: postUrl,
            body: params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&'),
            noCache: true,
            reqId: reqId || undefined
          });
          if (pRes.loginRequired) return { ok: false, loginRequired: true, records: [] };
          parsed = parseGradesDoc(pRes.doc);
          lastMeta = { status: pRes.status, tableCount: parsed.tableCount, sourceUrl: pRes.finalUrl, formMeta: parsed.formMeta };
        }
        if (parsed.records.length > 0 || i === candidates.length - 1) {
          return {
            ok: true,
            records: parsed.records,
            tableCount: parsed.tableCount,
            status: lastMeta.status,
            formMeta: parsed.formMeta,
            fetchedAt: Date.now(),
            elapsedMs: res.elapsedMs,
            sourceUrl: lastMeta.sourceUrl
          };
        }
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('无法拉取教务成绩');
  }

  UQ.campus = {
    BASE_URL,
    PERIOD_SLOTS,
    WEEKDAYS,
    EVA_COMMENT_BANK,
    isSupported,
    getTransport,
    decodeBytes,
    getCurrentPeriodIndex,
    isActiveInWeek,
    normCourseName,
    probeSession,
    fetchCaptcha,
    login,
    logout,
    vaultGet,
    vaultSet,
    vaultClear,
    fetchExams,
    matchExamsToCourses,
    fetchTimetable,
    parseIcsTimetable,
    loadRoomQueryForm,
    loadRoomCascade,
    queryRoomsLive,
    queryAllBuildingsRoomsLive,
    parseRoomOccupancyDoc,
    buildRoomDiagnosticSummary,
    cancelActiveHttp,
    fetchEvaList,
    buildCompliantPlan,
    buildQuotaPlan,
    getInnerMix,
    computePlanRatios,
    buildItemRadioSelection,
    fetchEvaFormPreview,
    submitSingleEva,
    parseGradesDoc,
    fetchGrades,
    buildGradesDiagnosticSummary
  };
})(window);
