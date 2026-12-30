(function (global) {
  'use strict';
  const UQ = (global.UQ = global.UQ || {});

  // Low-saturation editorial Morandi palette (zero legacy 4-color hex)
  const COURSE_PALETTE = ['#C96442', '#4A6B8A', '#3F7D63', '#B67B2E', '#7B5C7E', '#3B7A75'];
  const DAY_MS = 86400000;

  function pad2(n) {
    return String(Math.trunc(n)).padStart(2, '0');
  }

  function toIsoDate(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function parseHmMin(hm) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || '').trim());
    if (!m) return -1;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  }

  function getSlots() {
    const c = UQ.campus;
    if (c && Array.isArray(c.PERIOD_SLOTS) && c.PERIOD_SLOTS.length > 0) return c.PERIOD_SLOTS;
    return [
      { idx: 0, label: '1-2节', short: '第1大节', start: '08:00', end: '09:35' },
      { idx: 1, label: '3-4节', short: '第2大节', start: '10:10', end: '11:45' },
      { idx: 2, label: '5-6节', short: '第3大节', start: '13:30', end: '15:05' },
      { idx: 3, label: '7-8节', short: '第4大节', start: '15:30', end: '17:05' },
      { idx: 4, label: '9-10节', short: '第5大节', start: '18:10', end: '19:45' },
      { idx: 5, label: '11-12节', short: '第6大节', start: '19:50', end: '21:25' }
    ];
  }

  function getCourseColor(courseName) {
    const norm = (UQ.campus && typeof UQ.campus.normCourseName === 'function')
      ? UQ.campus.normCourseName(courseName)
      : String(courseName || '').replace(/\s+/g, '').toLowerCase();
    if (!norm) return COURSE_PALETTE[0];
    let h = 2166136261;
    for (let i = 0; i < norm.length; i++) {
      h ^= norm.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return COURSE_PALETTE[h % COURSE_PALETTE.length];
  }

  function formatDurationShort(mins) {
    const m = Math.max(0, Math.round(Number(mins) || 0));
    if (m < 60) return m + 'm';
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem === 0 ? (h + 'h') : (h + 'h' + rem + 'm');
  }

  function getNowDate(optNow) {
    if (optNow instanceof Date && !isNaN(optNow.getTime())) return optNow;
    if (typeof optNow === 'number' && !isNaN(optNow)) return new Date(optNow);
    if (global.__SERENTY_NOW_OVERRIDE__) {
      const ov = new Date(global.__SERENTY_NOW_OVERRIDE__);
      if (!isNaN(ov.getTime())) return ov;
    }
    return new Date();
  }

  function normalizeBaseEntries(hrbustMode, campusTimetable, customTimetable) {
    const out = [];
    if (hrbustMode && campusTimetable && Array.isArray(campusTimetable.entries)) {
      campusTimetable.entries.forEach((en, idx) => {
        if (!en) return;
        const dIdx = (en.dayIdx !== undefined) ? parseInt(en.dayIdx, 10) : parseInt(en.weekday, 10);
        const pIdx = parseInt(en.periodIdx, 10);
        if (isNaN(dIdx) || isNaN(pIdx) || dIdx < 0 || dIdx > 6 || pIdx < 0 || pIdx > 5) return;
        out.push({
          id: en.id || ('ce_' + idx),
          title: String(en.title || en.courseName || '').trim(),
          location: String(en.location || '').trim(),
          teacher: String(en.teacher || '').trim(),
          weekSpec: String(en.weekSpec || en.weeks || '').trim(),
          dayIdx: dIdx,
          periodIdx: pIdx,
          extra: String(en.extra || '').trim(),
          isOverride: false,
          overrideAction: ''
        });
      });
    } else if (!hrbustMode && Array.isArray(customTimetable)) {
      customTimetable.forEach((en, idx) => {
        if (!en) return;
        const dIdx = (en.weekday !== undefined) ? parseInt(en.weekday, 10) : parseInt(en.dayIdx, 10);
        const pIdx = parseInt(en.periodIdx, 10);
        if (isNaN(dIdx) || isNaN(pIdx) || dIdx < 0 || dIdx > 6 || pIdx < 0 || pIdx > 5) return;
        out.push({
          id: en.id || ('ge_' + idx),
          title: String(en.courseName || en.title || '').trim(),
          location: String(en.location || '').trim(),
          teacher: String(en.teacher || '').trim(),
          weekSpec: String(en.weeks || en.weekSpec || '1-16周').trim(),
          dayIdx: dIdx,
          periodIdx: pIdx,
          extra: '',
          isOverride: false,
          overrideAction: ''
        });
      });
    }
    return out.filter(x => !!x.title);
  }

  function enrichClassItem(raw, slots) {
    const slot = slots[raw.periodIdx] || slots[0];
    return Object.assign({}, raw, {
      slotLabel: slot.label,
      start: slot.start,
      end: slot.end,
      startMin: parseHmMin(slot.start),
      endMin: parseHmMin(slot.end),
      color: getCourseColor(raw.title)
    });
  }

  function getDayClasses(opts) {
    const o = opts || {};
    const weekNum = Math.max(1, parseInt(o.weekNum, 10) || 1);
    const dayIdx = parseInt(o.dayIdx, 10);
    if (isNaN(dayIdx) || dayIdx < 0 || dayIdx > 6) return [];
    const slots = getSlots();
    const isActive = (UQ.campus && typeof UQ.campus.isActiveInWeek === 'function')
      ? UQ.campus.isActiveInWeek
      : (() => true);

    const base = normalizeBaseEntries(!!o.hrbustMode, o.campusTimetable, o.customTimetable)
      .filter(en => en.dayIdx === dayIdx && isActive(en.weekSpec, weekNum));

    const overrides = (Array.isArray(o.customOverrides) ? o.customOverrides : [])
      .filter(ov => ov && parseInt(ov.week, 10) === weekNum && parseInt(ov.dayIdx, 10) === dayIdx);

    let list = base.slice();
    const cancelledSlots = new Set();

    overrides.forEach(ov => {
      const pIdx = parseInt(ov.periodIdx, 10);
      if (isNaN(pIdx) || pIdx < 0 || pIdx > 5) return;
      if (ov.action === 'cancel') {
        cancelledSlots.add(pIdx);
        list = list.filter(en => en.periodIdx !== pIdx);
      } else if (ov.action === 'replace') {
        list = list.filter(en => en.periodIdx !== pIdx);
        list.push({
          id: ov.id || ('ov_' + pIdx),
          title: String(ov.title || '临时调课').trim(),
          location: String(ov.location || '').trim(),
          teacher: String(ov.teacher || '').trim(),
          weekSpec: '第' + weekNum + '周(调课)',
          dayIdx,
          periodIdx: pIdx,
          extra: String(ov.note || '临时调课').trim(),
          isOverride: true,
          overrideAction: 'replace',
          overrideId: ov.id || ''
        });
      } else {
        list.push({
          id: ov.id || ('ov_add_' + pIdx),
          title: String(ov.title || '临时课程').trim(),
          location: String(ov.location || '').trim(),
          teacher: String(ov.teacher || '').trim(),
          weekSpec: '第' + weekNum + '周(临时)',
          dayIdx,
          periodIdx: pIdx,
          extra: String(ov.note || '临时安排').trim(),
          isOverride: true,
          overrideAction: 'add',
          overrideId: ov.id || ''
        });
      }
    });

    list.sort((a, b) => (a.periodIdx - b.periodIdx) || (Number(a.isOverride) - Number(b.isOverride)));
    return list.map(item => enrichClassItem(item, slots));
  }

  function getWeekSchedule(opts) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      days.push(getDayClasses(Object.assign({}, opts, { dayIdx: d })));
    }
    return days;
  }

  function resolveNextClass(opts) {
    const o = opts || {};
    const now = getNowDate(o.nowDate);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const todayIdx = (now.getDay() + 6) % 7;
    const weekNum = Math.max(1, parseInt(o.weekNum, 10) || 1);

    const todayClasses = getDayClasses(Object.assign({}, o, { weekNum, dayIdx: todayIdx }));
    const finished = [];
    const ongoing = [];
    const upcoming = [];

    todayClasses.forEach(cls => {
      if (cls.endMin <= nowMin) finished.push(cls);
      else if (cls.startMin <= nowMin && nowMin < cls.endMin) ongoing.push(cls);
      else upcoming.push(cls);
    });

    if (upcoming.length > 0) {
      const next = upcoming[0];
      const minutesUntil = Math.max(0, next.startMin - nowMin);
      return {
        state: 'today_upcoming',
        cls: next,
        minutesUntil,
        minutesLeft: 0,
        countdownLabel: formatDurationShort(minutesUntil) + '后',
        showReminderPill: minutesUntil <= 45,
        isUrgent: minutesUntil <= 15,
        todayFinished: finished,
        todayOngoing: ongoing,
        todayUpcoming: upcoming,
        todayAll: todayClasses,
        weekNum,
        dayIdx: todayIdx
      };
    }

    if (ongoing.length > 0) {
      const cur = ongoing[0];
      const minutesLeft = Math.max(0, cur.endMin - nowMin);
      return {
        state: 'ongoing',
        cls: cur,
        minutesUntil: 0,
        minutesLeft,
        countdownLabel: '余' + formatDurationShort(minutesLeft),
        showReminderPill: false,
        isUrgent: false,
        todayFinished: finished,
        todayOngoing: ongoing,
        todayUpcoming: upcoming,
        todayAll: todayClasses,
        weekNum,
        dayIdx: todayIdx
      };
    }

    const tomDayIdx = (todayIdx + 1) % 7;
    const tomWeek = todayIdx === 6 ? weekNum + 1 : weekNum;
    const tomClasses = getDayClasses(Object.assign({}, o, { weekNum: tomWeek, dayIdx: tomDayIdx }));
    if (tomClasses.length > 0) {
      return {
        state: 'tomorrow_first',
        cls: tomClasses[0],
        minutesUntil: 0,
        minutesLeft: 0,
        countdownLabel: '明日首节',
        showReminderPill: false,
        isUrgent: false,
        todayFinished: finished,
        todayOngoing: ongoing,
        todayUpcoming: upcoming,
        todayAll: todayClasses,
        weekNum,
        dayIdx: todayIdx
      };
    }

    return {
      state: 'none',
      cls: null,
      minutesUntil: 0,
      minutesLeft: 0,
      countdownLabel: '',
      showReminderPill: false,
      isUrgent: false,
      todayFinished: finished,
      todayOngoing: ongoing,
      todayUpcoming: upcoming,
      todayAll: todayClasses,
      weekNum,
      dayIdx: todayIdx
    };
  }

  function formatDueTag(dueDate, dueTime, nowDate) {
    const now = getNowDate(nowDate);
    const dStr = String(dueDate || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) {
      return { label: '待排期', tone: 'later', sortMs: Number.MAX_SAFE_INTEGER };
    }
    const p = dStr.split('-').map(n => parseInt(n, 10));
    const tStr = /^\d{1,2}:\d{2}$/.test(String(dueTime || '').trim()) ? String(dueTime).trim() : '23:59';
    const tp = tStr.split(':').map(n => parseInt(n, 10));
    const dueDt = new Date(p[0], p[1] - 1, p[2], tp[0] || 23, tp[1] || 59, 0);
    const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const due0 = new Date(p[0], p[1] - 1, p[2]).getTime();
    const dayDiff = Math.round((due0 - today0) / DAY_MS);
    const timeSuffix = /^\d{1,2}:\d{2}$/.test(String(dueTime || '').trim()) ? (' ' + pad2(tp[0]) + ':' + pad2(tp[1])) : '';

    if (dueDt.getTime() < now.getTime()) {
      const ovDays = Math.max(0, Math.abs(dayDiff));
      return {
        label: ovDays === 0 ? ('已逾期' + timeSuffix) : ('逾期' + ovDays + '天'),
        tone: 'overdue',
        sortMs: dueDt.getTime()
      };
    }
    if (dayDiff === 0) {
      return {
        label: (tStr >= '18:00' ? '今晚' : '今天') + timeSuffix,
        tone: 'soon',
        sortMs: dueDt.getTime()
      };
    }
    if (dayDiff === 1) {
      return {
        label: (tStr >= '18:00' ? '明晚' : '明天') + timeSuffix,
        tone: 'soon',
        sortMs: dueDt.getTime()
      };
    }
    if (dayDiff <= 7) {
      return {
        label: dayDiff + '天后',
        tone: 'week',
        sortMs: dueDt.getTime()
      };
    }
    return {
      label: p[1] + '/' + p[2],
      tone: 'later',
      sortMs: dueDt.getTime()
    };
  }

  function cnWeekdayToNum(ch) {
    return { '一': 0, '二': 1, '三': 2, '四': 3, '五': 4, '六': 5, '日': 6, '天': 6 }[ch];
  }

  function parseNoticeToTodoDraft(rawText, knownCourses, nowDate) {
    const now = getNowDate(nowDate);
    const raw = String(rawText || '').replace(/\r/g, ' ').replace(/\n+/g, ' ').trim();
    if (!raw) return null;

    let dueDate = '';
    let dueTime = '';
    const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // 1. Absolute dates
    const mIso = raw.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    const mCnDate = raw.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/);
    const mSlash = !mIso ? raw.match(/(?:^|[^\d])(\d{1,2})\/(\d{1,2})(?:[^\d]|$)/) : null;
    if (mIso) {
      dueDate = mIso[1] + '-' + pad2(mIso[2]) + '-' + pad2(mIso[3]);
    } else if (mCnDate) {
      const mo = parseInt(mCnDate[1], 10);
      const dy = parseInt(mCnDate[2], 10);
      const dt = new Date(now.getFullYear(), mo - 1, dy);
      if (dt.getTime() < today0.getTime() - 30 * DAY_MS) dt.setFullYear(now.getFullYear() + 1);
      dueDate = toIsoDate(dt);
    } else if (mSlash) {
      const mo = parseInt(mSlash[1], 10);
      const dy = parseInt(mSlash[2], 10);
      if (mo >= 1 && mo <= 12 && dy >= 1 && dy <= 31) {
        const dt = new Date(now.getFullYear(), mo - 1, dy);
        if (dt.getTime() < today0.getTime() - 30 * DAY_MS) dt.setFullYear(now.getFullYear() + 1);
        dueDate = toIsoDate(dt);
      }
    }

    // 2. Relative dates
    if (!dueDate) {
      const todayDow = (now.getDay() + 6) % 7;
      if (/今晚|今夜|今天|今日/.test(raw)) {
        dueDate = toIsoDate(today0);
      } else if (/明晚|明天|明日/.test(raw)) {
        dueDate = toIsoDate(new Date(today0.getTime() + DAY_MS));
      } else if (/后天|后晚/.test(raw)) {
        dueDate = toIsoDate(new Date(today0.getTime() + 2 * DAY_MS));
      } else {
        const mWk = raw.match(/(下周|本周|这周|周|星期)([一二三四五六日天])/);
        if (mWk) {
          const targetDow = cnWeekdayToNum(mWk[2]);
          if (targetDow !== undefined) {
            let delta = targetDow - todayDow;
            if (mWk[1] === '下周') delta += 7;
            else if (mWk[1] === '周' || mWk[1] === '星期') {
              if (delta < 0) delta += 7;
            }
            dueDate = toIsoDate(new Date(today0.getTime() + delta * DAY_MS));
          }
        }
      }
    }

    // 3. Time parsing
    const mHm = raw.match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
    const mCnT = raw.match(/(上午|下午|晚上|晚|早|早上|中午)?\s*(\d{1,2})\s*点(?:\s*(\d{1,2})\s*分?|(\s*半))?/);
    if (mHm) {
      let hh = parseInt(mHm[1], 10);
      const mm = parseInt(mHm[2], 10);
      if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) dueTime = pad2(hh) + ':' + pad2(mm);
    } else if (mCnT) {
      const per = mCnT[1] || '';
      let hh = parseInt(mCnT[2], 10);
      const mm = mCnT[4] ? 30 : (mCnT[3] ? parseInt(mCnT[3], 10) : 0);
      if ((per === '下午' || per === '晚上' || per === '晚') && hh >= 1 && hh <= 11) hh += 12;
      if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) dueTime = pad2(hh) + ':' + pad2(mm);
    }
    if (!dueTime && (/今晚|明晚|后晚|截止|前交|前提交|DDL/i.test(raw) || dueDate)) {
      dueTime = '23:59';
    }

    // 4. Course name matching
    let courseName = '';
    const mBook = raw.match(/《([^》]{1,24})》/);
    if (mBook) courseName = mBook[1].trim();
    if (!courseName && Array.isArray(knownCourses)) {
      const hits = knownCourses
        .filter(n => typeof n === 'string' && n.trim().length >= 2)
        .sort((a, b) => b.length - a.length);
      for (let i = 0; i < hits.length; i++) {
        const cn = hits[i].trim();
        const shortCn = cn.replace(/[（(][^）)]*[）)]/g, '').trim();
        if (raw.includes(cn) || (shortCn.length >= 2 && raw.includes(shortCn))) {
          courseName = shortCn || cn;
          break;
        }
      }
    }

    // 5. Clean title extraction
    let title = raw
      .replace(/@所有人|@全体成员/g, '')
      .replace(/^[\s【\[]*(?:重要)?(?:通知|提醒|公告|作业)[\s】\][:：\-]*/i, '')
      .replace(/(?:请)?(?:各位同学|大家|同学们)\s*/g, '')
      .replace(/于?\s*\d{4}[-/.]\d{1,2}[-/.]\d{1,2}(?:\s*\d{1,2}[:：]\d{2})?\s*(?:前|之前|截止)?/g, ' ')
      .replace(/于?\s*\d{1,2}\s*月\s*\d{1,2}\s*[日号](?:\s*(?:上午|下午|晚上|晚)?\s*\d{1,2}(?:点(?:\d{1,2}分?|半)?|[:：]\d{2}))?\s*(?:前|之前|截止)?/g, ' ')
      .replace(/(?:在|于)?\s*(?:今晚|明晚|后晚|今天|明天|后天|本周[一二三四五六日天]|下周[一二三四五六日天]|周[一二三四五六日天]|星期[一二三四五六日天])(?:\s*(?:上午|下午|晚上|晚)?\s*\d{1,2}(?:点(?:\d{1,2}分?|半)?|[:：]\d{2}))?\s*(?:前|之前|截止)?/g, ' ')
      .replace(/[，,。；;！!]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!title) title = raw.slice(0, 36);
    if (title.length > 36) title = title.slice(0, 36).trim();

    return {
      title,
      dueDate: dueDate || toIsoDate(today0),
      dueTime: dueTime || '23:59',
      courseName
    };
  }

  // ===== Live Zero-Cache Study Room Recommender (Progressive Scan) =====
  function extractBuildingHint(locationText) {
    const raw = String(locationText || '').trim();
    if (!raw) return { areaHint: '', buildingKey: '', floorNum: -1 };
    let areaHint = '';
    if (raw.includes('西') || raw.startsWith('W')) areaHint = '西';
    else if (raw.includes('南')) areaHint = '南';
    else if (raw.includes('东') || raw.startsWith('E')) areaHint = '东';
    else if (raw.includes('荣成')) areaHint = '荣成';

    let buildingKey = '';
    const mLetter = raw.match(/新?\s*([A-Z])\s*(\d)/i);
    if (mLetter) {
      buildingKey = mLetter[1].toUpperCase();
      return { areaHint, buildingKey, floorNum: parseInt(mLetter[2], 10) };
    }
    const mCn = raw.match(/(新教学楼[A-Z]|主楼|教学[一二三四五六]号?楼|[A-Z0-9]+号?楼)/i);
    if (mCn) buildingKey = mCn[1];
    const mFl = raw.match(/(\d)\d{2}/);
    return { areaHint, buildingKey, floorNum: mFl ? parseInt(mFl[1], 10) : -1 };
  }

  function rankStudyRooms(rooms, opts) {
    const o = opts || {};
    const now = getNowDate(o.nowDate);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const limit = Math.max(1, Math.min(5, o.limit || 3));
    const slots = getSlots();
    const nextCls = (o.nextClass && o.nextClass.state === 'today_upcoming') ? o.nextClass.cls : null;
    const hint = nextCls ? extractBuildingHint(nextCls.location) : { areaHint: '', buildingKey: '', floorNum: -1 };

    let startSlotIdx = 0;
    for (let i = 0; i < slots.length; i++) {
      if (nowMin <= parseHmMin(slots[i].end) - 10) {
        startSlotIdx = i;
        break;
      }
      startSlotIdx = slots.length;
    }
    if (startSlotIdx >= slots.length) return [];

    const maxSlotIdx = nextCls ? Math.min(slots.length - 1, Math.max(startSlotIdx, nextCls.periodIdx - 1)) : (slots.length - 1);
    const ranked = [];

    (Array.isArray(rooms) ? rooms : []).forEach(rm => {
      if (!rm || !Array.isArray(rm.slots) || rm.slots.length === 0) return;
      let freeCount = 0;
      let freeEndIdx = -1;
      for (let p = startSlotIdx; p < rm.slots.length; p++) {
        if (rm.slots[p] && rm.slots[p].free) {
          freeCount++;
          freeEndIdx = p;
        } else {
          break;
        }
      }
      if (freeCount <= 0 || freeEndIdx < startSlotIdx) return;
      const roomEndMin = parseHmMin(slots[freeEndIdx].end);
      const effectiveStartMin = Math.max(nowMin, parseHmMin(slots[startSlotIdx].start));
      const continuousMin = Math.max(0, (nextCls ? Math.min(roomEndMin, nextCls.startMin) : roomEndMin) - effectiveStartMin);
      if (continuousMin < 20) return;

      const rHint = extractBuildingHint((rm.building || '') + ' ' + (rm.name || ''));
      let proxScore = 0;
      let proxLabel = '当前空闲';
      if (nextCls && hint.buildingKey && rHint.buildingKey && rHint.buildingKey.includes(hint.buildingKey)) {
        if (hint.floorNum >= 0 && rHint.floorNum === hint.floorNum) {
          proxScore = 40;
          proxLabel = '下节课同楼层';
        } else {
          proxScore = 26;
          proxLabel = '下节课同栋楼';
        }
      } else if (nextCls && hint.areaHint && rHint.areaHint && hint.areaHint === rHint.areaHint) {
        proxScore = 12;
        proxLabel = '同校区顺路';
      }

      const durScore = Math.min(60, Math.round(continuousMin / 4)) + (continuousMin >= 95 ? 18 : 0);
      const untilLabel = nextCls && roomEndMin >= nextCls.startMin
        ? ('可坐至 ' + nextCls.start)
        : ('可坐至 ' + slots[freeEndIdx].end);
      const isBeforeNext = nextCls ? (freeEndIdx >= maxSlotIdx) : false;

      ranked.push({
        roomName: rm.name || '空教室',
        building: rm.building || '',
        continuousMin,
        continuousLabel: '可连坐 ' + formatDurationShort(continuousMin),
        untilLabel,
        proximityLabel: proxLabel,
        freePeriodCount: freeCount,
        isBeforeNext,
        score: proxScore + durScore
      });
    });

    ranked.sort((a, b) => (b.score - a.score) || (b.continuousMin - a.continuousMin) || a.roomName.localeCompare(b.roomName));
    return ranked.slice(0, limit);
  }

  async function recommendStudyRoomsLive(opts) {
    const o = opts || {};
    const formMeta = o.formMeta;
    const baseSel = Object.assign({}, o.selections || {});
    const campusApi = UQ.campus;
    if (!campusApi || !formMeta || !Array.isArray(formMeta.selects)) {
      return { ok: false, scannedBuildings: [], recommendations: [], totalRequests: 0 };
    }
    const bSel = formMeta.selects.find(s => s.role === 'building');
    const validBuildings = bSel
      ? (bSel.options || []).filter(opt => {
          const val = String(opt.value || '').trim();
          const lbl = String(opt.label || '').trim();
          return val && val !== '__ALL__' && val !== '-1' && val !== '0' && !/请选择|全部|所有|^--/.test(lbl);
        })
      : [];

    const nextCls = (o.nextClass && o.nextClass.state === 'today_upcoming') ? o.nextClass.cls : null;
    const hint = nextCls ? extractBuildingHint(nextCls.location) : { areaHint: '', buildingKey: '', floorNum: -1 };

    // Order buildings: matched next-class building first, then same-campus up to 3 extra (max 4 requests total)
    const ordered = [];
    const seen = new Set();
    const pushBld = (b) => {
      if (!b || seen.has(b.value)) return;
      seen.add(b.value);
      ordered.push(b);
    };
    if (hint.buildingKey) {
      validBuildings.forEach(b => {
        if (String(b.label || '').toUpperCase().includes(hint.buildingKey.toUpperCase())) pushBld(b);
      });
    }
    if (hint.areaHint) {
      validBuildings.forEach(b => {
        if (String(b.label || '').includes(hint.areaHint)) pushBld(b);
      });
    }
    validBuildings.forEach(pushBld);

    const targets = ordered.length > 0 ? ordered.slice(0, 4) : [null];
    const allRooms = [];
    const scannedBuildings = [];
    let totalRequests = 0;

    for (let i = 0; i < targets.length; i++) {
      if (o.isCancelled && o.isCancelled()) break;
      const b = targets[i];
      const selCopy = Object.assign({}, baseSel);
      if (b && bSel) selCopy[bSel.name] = b.value;
      const wSel = formMeta.selects.find(s => s.role === 'week');
      if (wSel && o.currentWeek) {
        const hitW = (wSel.options || []).find(op => String(op.label || '').includes(String(o.currentWeek)) || String(op.value) === String(o.currentWeek));
        if (hitW) selCopy[wSel.name] = hitW.value;
      }
      const dSel = formMeta.selects.find(s => s.role === 'weekday');
      if (dSel) {
        const now = getNowDate(o.nowDate);
        const dowNum = now.getDay() === 0 ? 7 : now.getDay();
        const names = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
        const hitD = (dSel.options || []).find(op => String(op.value) === String(dowNum) || String(op.label || '').includes(names[dowNum - 1]));
        if (hitD) selCopy[dSel.name] = hitD.value;
      }
      totalRequests++;
      const res = await campusApi.queryRoomsLive(formMeta, selCopy, { reqId: (o.reqIdPrefix || 'rec_') + i });
      if (res && res.loginRequired) {
        return { ok: false, loginRequired: true, scannedBuildings, recommendations: [], totalRequests };
      }
      const label = b ? b.label : '当前楼栋';
      scannedBuildings.push(label);
      const tagged = ((res && res.rooms) || []).map(rm => Object.assign({}, rm, { building: label }));
      tagged.forEach(rm => allRooms.push(rm));

      const recs = rankStudyRooms(allRooms, { nowDate: o.nowDate, nextClass: o.nextClass, limit: 3 });
      // Stop immediately after 1st building if we already have >=2 good continuous (>=95m) options
      const longCount = recs.filter(r => r.continuousMin >= 95).length;
      if (i === 0 && longCount >= 2) {
        return { ok: true, scannedBuildings, recommendations: recs, totalRequests };
      }
      if (i >= 1 && recs.length >= 3 && longCount >= 2) {
        return { ok: true, scannedBuildings, recommendations: recs, totalRequests };
      }
    }

    const finalRecs = rankStudyRooms(allRooms, { nowDate: o.nowDate, nextClass: o.nextClass, limit: 3 });
    return { ok: true, scannedBuildings, recommendations: finalRecs, totalRequests };
  }

  // ===== 0ms Rule-Based Today Insights (Strictly capped at 3) =====
  function buildTodayInsights(ctx) {
    const c = ctx || {};
    const now = getNowDate(c.nowDate);
    const items = [];

    // 1. Recommended study room (when live recs fetched and user is before class or free)
    if (Array.isArray(c.studyRecs) && c.studyRecs.length > 0) {
      const top = c.studyRecs[0];
      items.push({
        id: 'ins_room',
        icon: 'door',
        text: top.roomName + ' ' + top.continuousLabel + '（' + top.proximityLabel + '）',
        tag: '去自习',
        tagTone: 'week',
        action: 'go-schedule-rooms',
        payload: top
      });
    }

    // 2. Nearest exam within 14 days
    if (c.nearestExam && c.nearestExam.daysLeft >= 0 && c.nearestExam.daysLeft <= 14) {
      const ex = c.nearestExam;
      const lbl = ex.daysLeft === 0 ? '今日考试' : ('剩 ' + ex.daysLeft + ' 天');
      items.push({
        id: 'ins_exam',
        icon: 'target',
        text: ex.title + (ex.hasQuiz ? ' · 建议优先过一遍顽固错题' : ' · 提前核对考场与时间'),
        tag: lbl,
        tagTone: ex.daysLeft <= 3 ? 'soon' : 'week',
        action: ex.hasQuiz ? 'open-course-study' : 'go-campus-exams',
        payload: ex.courseId || ''
      });
    }

    // 3. Overdue / today / tomorrow DDL
    const pendingTodos = (Array.isArray(c.todos) ? c.todos : [])
      .filter(td => td && !td.done)
      .map(td => ({ td, tag: formatDueTag(td.dueDate, td.dueTime, now) }))
      .sort((a, b) => a.tag.sortMs - b.tag.sortMs);
    const urgentTodo = pendingTodos.find(x => x.tag.tone === 'overdue' || x.tag.tone === 'soon');
    if (urgentTodo && items.length < 3) {
      items.push({
        id: 'ins_todo_' + urgentTodo.td.id,
        icon: 'clock',
        text: urgentTodo.td.title + (urgentTodo.td.courseName ? (' · ' + urgentTodo.td.courseName) : ''),
        tag: urgentTodo.tag.label,
        tagTone: urgentTodo.tag.tone,
        action: 'go-schedule-todos',
        payload: urgentTodo.td.id
      });
    }

    // 4. Cross-day consolidation due queue
    const dueCons = c.dueConsolidation || { total: 0, courseId: '' };
    if (dueCons.total > 0 && items.length < 3) {
      const estMin = Math.max(1, Math.ceil(dueCons.total / 3));
      items.push({
        id: 'ins_cons',
        icon: 'rotate',
        text: '清理 ' + dueCons.total + ' 道到期巩固错题（约 ' + estMin + ' 分钟防复忘）',
        tag: '去巩固',
        tagTone: 'week',
        action: 'start-consolidation',
        payload: dueCons.courseId || ''
      });
    }

    // 5. Active wrong book fallback when slots remain
    const activeWrong = c.activeWrong || { total: 0, courseId: '' };
    if (activeWrong.total >= 3 && items.length < 3) {
      items.push({
        id: 'ins_wrong',
        icon: 'bookmarkX',
        text: '错题本有 ' + activeWrong.total + ' 道待重测攻克',
        tag: '去重测',
        tagTone: 'week',
        action: 'open-course-wrong',
        payload: activeWrong.courseId || ''
      });
    }

    const capped = items.slice(0, 3);
    if (capped.length === 0) return { summary: '', items: [] };
    return {
      summary: capped.length === 1 ? '此刻优先关注 1 项' : ('此刻优先关注 ' + capped.length + ' 项'),
      items: capped
    };
  }

  UQ.today = {
    COURSE_PALETTE,
    getCourseColor,
    formatDurationShort,
    getNowDate,
    getDayClasses,
    getWeekSchedule,
    resolveNextClass,
    formatDueTag,
    parseNoticeToTodoDraft,
    extractBuildingHint,
    rankStudyRooms,
    recommendStudyRoomsLive,
    buildTodayInsights
  };
})(window);
