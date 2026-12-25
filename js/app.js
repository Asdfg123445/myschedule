/* ============================================================
 * 我的日程 · 应用逻辑（纯原生 JavaScript，无需任何依赖）
 * 数据保存在浏览器 localStorage，可导出 / 导入 JSON 备份
 * ============================================================ */
(function () {
  'use strict';

  /* ---------- 常量 ---------- */
  var STORAGE_KEY = 'myschedule.events.v1';
  var FIRED_KEY = 'myschedule.fired.v1';     // 已响过的提醒（避免重复响）
  var SNOOZE_KEY = 'myschedule.snooze.v1';   // "稍后提醒"的待响时间
  var BG_KEY = 'myschedule.bg.v1';           // 背景设置（壁纸、模糊、压暗）

  // 内置壁纸（CSS 渐变，浅色/深色各一套，不依赖网络图片）
  var BG_PRESETS = [
    {
      id: 'mist', name: '雾蓝',
      light: 'radial-gradient(1100px 760px at 8% -6%, #cfe0ff 0%, rgba(207,224,255,0) 60%), radial-gradient(900px 700px at 96% 4%, #ecdcff 0%, rgba(236,220,255,0) 55%), radial-gradient(900px 720px at 50% 106%, #d3f0ff 0%, rgba(211,240,255,0) 60%), linear-gradient(180deg, #f4f7fd 0%, #edf1fa 100%)',
      dark: 'radial-gradient(1100px 760px at 8% -6%, #1b2a4d 0%, rgba(27,42,77,0) 60%), radial-gradient(900px 700px at 96% 4%, #2a1f4d 0%, rgba(42,31,77,0) 55%), radial-gradient(900px 720px at 50% 106%, #12324a 0%, rgba(18,50,74,0) 60%), linear-gradient(180deg, #0d1220 0%, #0a0f1a 100%)'
    },
    {
      id: 'sunset', name: '暮光橙',
      light: 'radial-gradient(1000px 720px at 12% 0%, #ffd9c2 0%, rgba(255,217,194,0) 60%), radial-gradient(900px 700px at 92% 8%, #ffc9e0 0%, rgba(255,201,224,0) 55%), radial-gradient(900px 700px at 50% 105%, #e2d4ff 0%, rgba(226,212,255,0) 60%), linear-gradient(180deg, #fff6f0 0%, #fdf1f6 100%)',
      dark: 'radial-gradient(1000px 720px at 12% 0%, #4a2436 0%, rgba(74,36,54,0) 60%), radial-gradient(900px 700px at 92% 8%, #3b2145 0%, rgba(59,33,69,0) 55%), radial-gradient(900px 700px at 50% 105%, #2a1c3d 0%, rgba(42,28,61,0) 60%), linear-gradient(180deg, #170f1c 0%, #120d17 100%)'
    },
    {
      id: 'forest', name: '森野绿',
      light: 'radial-gradient(1000px 720px at 10% -4%, #cdeedd 0%, rgba(205,238,221,0) 60%), radial-gradient(900px 700px at 95% 6%, #d8f3c9 0%, rgba(216,243,201,0) 55%), radial-gradient(900px 700px at 50% 105%, #c9e9f0 0%, rgba(201,233,240,0) 60%), linear-gradient(180deg, #f2fbf6 0%, #eef7f1 100%)',
      dark: 'radial-gradient(1000px 720px at 10% -4%, #163a30 0%, rgba(22,58,48,0) 60%), radial-gradient(900px 700px at 95% 6%, #1c3a26 0%, rgba(28,58,38,0) 55%), radial-gradient(900px 700px at 50% 105%, #122f3a 0%, rgba(18,47,58,0) 60%), linear-gradient(180deg, #0b1614 0%, #0a1310 100%)'
    },
    {
      id: 'ocean', name: '海岸蓝',
      light: 'radial-gradient(1000px 720px at 10% 0%, #c7e6ff 0%, rgba(199,230,255,0) 60%), radial-gradient(900px 700px at 94% 6%, #d6f3ff 0%, rgba(214,243,255,0) 55%), radial-gradient(900px 700px at 50% 105%, #bfd4ff 0%, rgba(191,212,255,0) 60%), linear-gradient(180deg, #f1f9ff 0%, #edf4fd 100%)',
      dark: 'radial-gradient(1000px 720px at 10% 0%, #10314f 0%, rgba(16,49,79,0) 60%), radial-gradient(900px 700px at 94% 6%, #122b4a 0%, rgba(18,43,74,0) 55%), radial-gradient(900px 700px at 50% 105%, #1a2447 0%, rgba(26,36,71,0) 60%), linear-gradient(180deg, #0a1420 0%, #0a111c 100%)'
    },
    {
      id: 'plum', name: '紫雾',
      light: 'radial-gradient(1000px 720px at 10% -4%, #e4d9ff 0%, rgba(228,217,255,0) 60%), radial-gradient(900px 700px at 94% 6%, #ffd9ee 0%, rgba(255,217,238,0) 55%), radial-gradient(900px 700px at 50% 105%, #cfe0ff 0%, rgba(207,224,255,0) 60%), linear-gradient(180deg, #f8f4ff 0%, #f2f0fc 100%)',
      dark: 'radial-gradient(1000px 720px at 10% -4%, #2e2050 0%, rgba(46,32,80,0) 60%), radial-gradient(900px 700px at 94% 6%, #3d1f42 0%, rgba(61,31,66,0) 55%), radial-gradient(900px 700px at 50% 105%, #1a2445 0%, rgba(26,36,69,0) 60%), linear-gradient(180deg, #120f1e 0%, #0e0c18 100%)'
    }
  ];

  // 提醒选项（值 = 提前多少分钟，-1 = 不提醒；全天日程固定当天 09:00）
  var REMIND_OPTIONS_TIMED = [
    { v: -1, t: '不提醒' },
    { v: 0, t: '准时提醒' },
    { v: 5, t: '提前 5 分钟' },
    { v: 15, t: '提前 15 分钟' },
    { v: 30, t: '提前 30 分钟' },
    { v: 60, t: '提前 1 小时' },
    { v: 1440, t: '提前 1 天' }
  ];
  var REMIND_OPTIONS_ALLDAY = [
    { v: -1, t: '不提醒' },
    { v: 0, t: '当天 09:00 提醒' }
  ];
  var REMIND_CATCHUP_MS = 15 * 60 * 1000;    // 打开页面时补响 15 分钟内错过的提醒
  var REMIND_CHECK_MS = 20000;               // 每 20 秒检查一次
  var ALLDAY_REMIND_HOUR = 9;

  var CATEGORIES = [
    { id: 'work',   name: '工作', color: '#3b6ef6' },
    { id: 'life',   name: '生活', color: '#16a34a' },
    { id: 'study',  name: '学习', color: '#8b5cf6' },
    { id: 'health', name: '健康', color: '#f59e0b' },
    { id: 'other',  name: '其他', color: '#64748b' }
  ];

  var REPEAT_NAMES = {
    none: '不重复', daily: '每天', weekly: '每周', monthly: '每月', yearly: '每年'
  };

  var WEEKDAY_CN = ['日', '一', '二', '三', '四', '五', '六'];

  // 月历格子里最多显示几条日程（窄屏 1 条，宽屏 2 条），其余折叠成 +N
  var MAX_CHIPS_WIDE = 2;
  var MAX_CHIPS_NARROW = 1;

  // 触屏设备（手机/平板）：不用拖拽，改用"点「移动」按钮 → 点目标日期"，避免误触
  var IS_TOUCH = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  // 原生壳（安卓 APK，Capacitor）：在 WebView 中运行，可调用系统闹钟 / 本地通知
  var NATIVE = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());

  /* ---------- 日期工具 ---------- */
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function toDateStr(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function fromDateStr(s) {
    var p = String(s).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function todayStr() { return toDateStr(new Date()); }

  function addDays(d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  }

  function isValidDateStr(s) {
    return /^\d{4}-\d{2}-\d{2}$/.test(s) && toDateStr(fromDateStr(s)) === s;
  }

  function formatDateCN(dateStr) {
    var d = fromDateStr(dateStr);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function formatDateWithWeek(dateStr) {
    var d = fromDateStr(dateStr);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 周' + WEEKDAY_CN[d.getDay()];
  }

  function genId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'ev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }

  /* ---------- 元素引用 ---------- */
  var $ = function (id) { return document.getElementById(id); };

  var monthLabel = $('monthLabel');
  var calGrid = $('calGrid');
  var legend = $('legend');
  var agendaTitle = $('agendaTitle');
  var agendaSub = $('agendaSub');
  var agendaList = $('agendaList');
  var upcomingSection = $('upcomingSection');
  var upcomingList = $('upcomingList');
  var searchInput = $('searchInput');
  var menu = $('menu');
  var menuBtn = $('menuBtn');
  var modal = $('modal');
  var modalTitle = $('modalTitle');
  var eventForm = $('eventForm');
  var fTitle = $('fTitle');
  var fDate = $('fDate');
  var fAllDay = $('fAllDay');
  var fStart = $('fStart');
  var fEnd = $('fEnd');
  var fRepeat = $('fRepeat');
  var fNote = $('fNote');
  var timeRow = $('timeRow');
  var catPicker = $('catPicker');
  var formError = $('formError');
  var deleteBtn = $('deleteBtn');
  var toastEl = $('toast');
  var importFile = $('importFile');
  var moveBanner = $('moveBanner');
  var moveBannerText = $('moveBannerText');
  var fRemind = $('fRemind');
  var reminderAlert = $('reminderAlert');
  var reminderTitle = $('reminderTitle');
  var reminderInfo = $('reminderInfo');
  var reminderSnooze = $('reminderSnooze');
  var reminderOk = $('reminderOk');
  var bgModal = $('bgModal');
  var bgPresets = $('bgPresets');
  var bgUploadBtn = $('bgUploadBtn');
  var bgClearBtn = $('bgClearBtn');
  var bgFile = $('bgFile');
  var bgBlur = $('bgBlur');
  var bgDim = $('bgDim');
  var bgBlurVal = $('bgBlurVal');
  var bgDimVal = $('bgDimVal');
  var bgSliders = $('bgSliders');

  /* ---------- 状态 ---------- */
  var events = loadEvents();
  var now = new Date();
  var viewYear = now.getFullYear();
  var viewMonth = now.getMonth();
  var selectedDate = todayStr();
  var editingId = null;
  var movingEventId = null;   // 手机端"移动模式"下正在移动的日程
  var selectedCat = 'work';
  var searchQuery = '';
  var deferredInstallPrompt = null;
  var toastTimer = null;
  var bg = loadBg();

  /* ---------- 数据读写 ---------- */
  function normalizeEvent(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var title = typeof raw.title === 'string' ? raw.title.trim() : '';
    var date = typeof raw.date === 'string' ? raw.date : '';
    if (!title || !isValidDateStr(date)) return null;

    var allDay = !!raw.allDay;
    var start = allDay ? '' : normalizeTime(raw.start);
    var end = allDay ? '' : normalizeTime(raw.end);
    if (!start) { allDay = true; end = ''; }
    if (end && start && end <= start) end = '';

    var catId = catExists(raw.category) ? raw.category : 'other';
    var repeat = REPEAT_NAMES.hasOwnProperty(raw.repeat) ? raw.repeat : 'none';

    var remind = Number(raw.remind);
    if (!isFinite(remind) || remind < -1 || !isValidRemind(remind)) remind = -1;
    if (allDay && remind >= 0) remind = 0; // 全天日程只在当天 09:00 提醒

    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : genId(),
      title: title.slice(0, 60),
      date: date,
      allDay: allDay,
      start: start,
      end: end,
      category: catId,
      repeat: repeat,
      remind: remind,
      note: typeof raw.note === 'string' ? raw.note.slice(0, 300) : '',
      createdAt: Number(raw.createdAt) || Date.now(),
      updatedAt: Number(raw.updatedAt) || Date.now()
    };
  }

  function isValidRemind(v) {
    for (var i = 0; i < REMIND_OPTIONS_TIMED.length; i++) {
      if (REMIND_OPTIONS_TIMED[i].v === v) return true;
    }
    return false;
  }

  function normalizeTime(t) {
    if (typeof t !== 'string') return '';
    var m = t.match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return '';
    var h = Number(m[1]), mi = Number(m[2]);
    if (h > 23 || mi > 59) return '';
    return pad2(h) + ':' + pad2(mi);
  }

  function catExists(id) {
    return CATEGORIES.some(function (c) { return c.id === id; });
  }

  function loadEvents() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      return list.map(normalizeEvent).filter(Boolean);
    } catch (e) {
      return [];
    }
  }

  function saveEvents() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    } catch (e) {
      alert('保存失败：浏览器存储空间不足或被禁用，请先导出备份。');
    }
    // 安卓 APK：日程有变化时，把未来 60 天的提醒同步到系统闹钟（关掉 App 也会准时响）
    if (NATIVE) syncNativeNotifications();
  }

  /* ---------- 重复规则 ---------- */
  function occursOn(ev, dateStr) {
    if (dateStr < ev.date) return false;
    if (ev.repeat === 'none') return dateStr === ev.date;

    var base = fromDateStr(ev.date);
    var cur = fromDateStr(dateStr);

    if (ev.repeat === 'daily') return true;
    if (ev.repeat === 'weekly') return base.getDay() === cur.getDay();
    if (ev.repeat === 'monthly') return base.getDate() === cur.getDate();
    if (ev.repeat === 'yearly') {
      return base.getMonth() === cur.getMonth() && base.getDate() === cur.getDate();
    }
    return false;
  }

  function eventsOn(dateStr) {
    var list = events.filter(function (ev) { return occursOn(ev, dateStr); });
    list.sort(compareEvents);
    return list;
  }

  function compareEvents(a, b) {
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    if (a.start !== b.start) return a.start < b.start ? -1 : 1;
    return a.title.localeCompare(b.title, 'zh-CN');
  }

  function nextOccurrenceDate(ev) {
    var today = todayStr();
    if (ev.repeat === 'none') return ev.date;
    if (ev.date >= today) return ev.date;
    var start = fromDateStr(today);
    for (var i = 0; i < 366; i++) {
      var ds = toDateStr(addDays(start, i));
      if (occursOn(ev, ds)) return ds;
    }
    return ev.date;
  }

  /* ---------- 展示辅助 ---------- */
  function catColor(id) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i].color;
    }
    return '#64748b';
  }

  function catName(id) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i].name;
    }
    return '其他';
  }

  function formatTime(ev) {
    if (ev.allDay || !ev.start) return '全天';
    if (ev.end) return ev.start + ' – ' + ev.end;
    return ev.start;
  }

  function hexToRgba(hex, alpha) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
  }

  /* ---------- 月历里的小日程条（可拖动改期） ---------- */
  function buildChip(ev) {
    var chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.eventId = ev.id;
    chip.style.setProperty('--cat', catColor(ev.category));
    chip.style.setProperty('--cat-soft', hexToRgba(catColor(ev.category), 0.16));
    chip.title = ev.title + ' · ' + formatTime(ev) + (IS_TOUCH ? '（长按可拖动改期）' : '（拖动可改期）');

    var txt = document.createElement('span');
    txt.className = 'chip-text';
    txt.textContent = ev.title;
    chip.appendChild(txt);

    chip.addEventListener('click', function (e) {
      if (Date.now() < suppressClickUntil) return;
      if (IS_TOUCH) return; // 手机上轻点日程条 = 选中当天（不弹编辑框，避免误触）；长按才拖动
      e.stopPropagation();
      openModal(ev.id);
    });
    return chip;
  }

  /* ---------- 渲染：月历 ---------- */
  function renderCalendar() {
    monthLabel.textContent = viewYear + '年' + (viewMonth + 1) + '月';

    var firstDay = new Date(viewYear, viewMonth, 1);
    var offset = (firstDay.getDay() + 6) % 7; // 周一作为一周的开始
    var daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    var totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;
    var gridStart = new Date(viewYear, viewMonth, 1 - offset);
    var today = todayStr();

    var frag = document.createDocumentFragment();

    for (var i = 0; i < totalCells; i++) {
      var d = addDays(gridStart, i);
      var ds = toDateStr(d);

      var cell = document.createElement('div');
      cell.className = 'day-cell';
      cell.dataset.date = ds;
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('tabindex', '0');
      cell.setAttribute('aria-label', formatDateWithWeek(ds));

      if (d.getMonth() !== viewMonth) cell.classList.add('other-month');
      if (ds === today) cell.classList.add('today');
      if (ds === selectedDate) cell.classList.add('selected');

      var num = document.createElement('span');
      num.className = 'day-num';
      num.textContent = String(d.getDate());
      cell.appendChild(num);

      var dayEvents = eventsOn(ds);
      if (dayEvents.length) {
        var maxChips = window.innerWidth <= 860 ? MAX_CHIPS_NARROW : MAX_CHIPS_WIDE;
        var chips = document.createElement('span');
        chips.className = 'chips';
        dayEvents.slice(0, maxChips).forEach(function (ev) {
          chips.appendChild(buildChip(ev));
        });
        if (dayEvents.length > maxChips) {
          var more = document.createElement('span');
          more.className = 'more';
          more.textContent = '+' + (dayEvents.length - maxChips);
          chips.appendChild(more);
        }
        cell.appendChild(chips);
      }

      (function (dateStr) {
        cell.addEventListener('click', function () {
          if (movingEventId) {
            applyMove(movingEventId, dateStr);
            return;
          }
          selectDate(dateStr);
        });
        cell.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            cell.click();
          }
        });
      })(ds);

      frag.appendChild(cell);
    }

    calGrid.replaceChildren(frag);
  }

  function renderLegend() {
    var frag = document.createDocumentFragment();
    CATEGORIES.forEach(function (c) {
      var item = document.createElement('span');
      var dot = document.createElement('i');
      dot.style.background = c.color;
      item.appendChild(dot);
      item.appendChild(document.createTextNode(c.name));
      frag.appendChild(item);
    });
    legend.replaceChildren(frag);
  }

  /* ---------- 渲染：日程列表 ---------- */
  function buildEventItem(ev, dateLabel) {
    var btn = document.createElement('div');
    btn.className = 'event-item';
    btn.dataset.eventId = ev.id;
    btn.setAttribute('role', 'button');
    btn.setAttribute('tabindex', '0');
    btn.style.setProperty('--cat', catColor(ev.category));

    var bar = document.createElement('span');
    bar.className = 'event-bar';

    var main = document.createElement('span');
    main.className = 'event-main';

    var title = document.createElement('span');
    title.className = 'event-title';
    title.textContent = ev.title;

    var meta = document.createElement('span');
    meta.className = 'event-meta';
    var parts = [formatTime(ev), catName(ev.category)];
    if (ev.repeat !== 'none') parts.push('重复：' + REPEAT_NAMES[ev.repeat]);
    meta.textContent = parts.join(' · ');

    main.appendChild(title);
    main.appendChild(meta);

    if (ev.note) {
      var note = document.createElement('span');
      note.className = 'event-note';
      note.textContent = ev.note;
      main.appendChild(note);
    }

    btn.appendChild(bar);
    btn.appendChild(main);

    if (dateLabel) {
      var dl = document.createElement('span');
      dl.className = 'event-date';
      dl.textContent = dateLabel;
      btn.appendChild(dl);
    }

    // 手机端：当天列表里的日程带一个"移动"按钮（不拖拽，点它再点目标日期）
    if (!dateLabel && IS_TOUCH) {
      var moveBtn = document.createElement('button');
      moveBtn.type = 'button';
      moveBtn.className = 'event-move-btn';
      moveBtn.textContent = '移动';
      moveBtn.setAttribute('aria-label', '移动日程到其他日期');
      moveBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        startMove(ev.id);
      });
      moveBtn.addEventListener('keydown', function (e) { e.stopPropagation(); });
      btn.appendChild(moveBtn);
    }

    btn.addEventListener('click', function () { openModal(ev.id); });
    btn.addEventListener('keydown', function (e) {
      if (e.target !== btn) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openModal(ev.id);
      }
    });
    return btn;
  }

  function buildEmpty(text, addDate) {
    var box = document.createElement('div');
    box.className = 'empty';

    var p = document.createElement('p');
    p.textContent = text;
    box.appendChild(p);

    if (addDate) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ghost small';
      b.textContent = '＋ 添加日程';
      b.addEventListener('click', function () { openModal(null, addDate); });
      box.appendChild(b);
    }
    return box;
  }

  function renderAgenda() {
    if (searchQuery) {
      renderSearchResults();
      return;
    }

    var today = todayStr();
    var evs = eventsOn(selectedDate);

    agendaTitle.textContent = (selectedDate === today ? '今天 · ' : '') + formatDateWithWeek(selectedDate);
    agendaSub.textContent = evs.length ? evs.length + ' 项安排' : '';

    agendaList.replaceChildren();
    if (evs.length === 0) {
      agendaList.appendChild(buildEmpty('这一天还没有安排', selectedDate));
    } else {
      evs.forEach(function (ev) { agendaList.appendChild(buildEventItem(ev)); });
    }

    renderUpcoming();
  }

  function renderSearchResults() {
    agendaTitle.textContent = '搜索结果';
    agendaSub.textContent = '';
    upcomingSection.classList.add('hidden');

    var q = searchQuery;
    var results = events.filter(function (ev) {
      return ev.title.toLowerCase().indexOf(q) !== -1 ||
             ev.note.toLowerCase().indexOf(q) !== -1 ||
             catName(ev.category).toLowerCase().indexOf(q) !== -1;
    }).map(function (ev) {
      return { ev: ev, date: nextOccurrenceDate(ev) };
    }).sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return compareEvents(a.ev, b.ev);
    });

    agendaSub.textContent = results.length ? results.length + ' 条' : '';
    agendaList.replaceChildren();

    if (results.length === 0) {
      agendaList.appendChild(buildEmpty('没有找到匹配“' + searchQuery + '”的日程', null));
      return;
    }

    results.forEach(function (r) {
      agendaList.appendChild(buildEventItem(r.ev, formatDateWithWeek(r.date)));
    });
  }

  function renderUpcoming() {
    upcomingSection.classList.remove('hidden');

    var today = todayStr();
    var start = selectedDate === today ? addDays(new Date(), 1) : new Date();
    var items = [];
    var seenSeries = {};   // 重复日程只展示最近的一次，避免刷屏

    for (var i = 0; i < 30 && items.length < 8; i++) {
      var ds = toDateStr(addDays(start, i));
      if (ds === selectedDate) continue;
      var evs = eventsOn(ds);
      for (var j = 0; j < evs.length && items.length < 8; j++) {
        var ev = evs[j];
        if (ev.repeat !== 'none') {
          if (seenSeries[ev.id]) continue;
          seenSeries[ev.id] = true;
        }
        items.push({ ev: ev, date: ds });
      }
    }

    upcomingList.replaceChildren();
    if (items.length === 0) {
      var p = document.createElement('p');
      p.className = 'muted';
      p.style.margin = '0';
      p.style.fontSize = '13px';
      p.textContent = '未来 30 天暂无其他安排';
      upcomingList.appendChild(p);
      return;
    }

    items.forEach(function (it) {
      upcomingList.appendChild(buildEventItem(it.ev, formatDateCN(it.date) + ' 周' + WEEKDAY_CN[fromDateStr(it.date).getDay()]));
    });
  }

  function renderAll() {
    renderCalendar();
    renderAgenda();
  }

  /* ============================================================
   * 移动日程（改期）
   * - 电脑：按住月历里的日程条（或右侧列表里的日程）拖到目标日期松开
   * - 手机：长按日程条约 0.3 秒后拖动；也可以点日程右侧「移动」按钮再点目标日期
   * ============================================================ */
  var dragState = null;        // 当前拖拽状态
  var dropCell = null;         // 当前高亮的落点格子
  var suppressClickUntil = 0;  // 拖拽结束后短暂屏蔽 click，避免误触打开弹窗

  function findEvent(id) {
    for (var i = 0; i < events.length; i++) {
      if (events[i].id === id) return events[i];
    }
    return null;
  }

  function startGhost(x, y) {
    var ev = findEvent(dragState.id);
    if (!ev) return;
    var ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    ghost.textContent = ev.title;
    ghost.style.background = catColor(ev.category);
    document.body.appendChild(ghost);
    dragState.ghost = ghost;
    if (dragState.el) dragState.el.classList.add('dragging');
    document.body.classList.add('is-dragging');
    updateGhost(x, y);
  }

  function updateGhost(x, y) {
    if (!dragState || !dragState.ghost) return;
    dragState.ghost.style.left = x + 'px';
    dragState.ghost.style.top = y + 'px';

    var under = document.elementFromPoint(x, y);
    var cell = under ? under.closest('.day-cell') : null;
    if (cell === dropCell) return;

    if (dropCell) dropCell.classList.remove('drop-target');
    dropCell = cell;
    if (cell) cell.classList.add('drop-target');
  }

  function cleanupDrag() {
    if (!dragState) return;
    if (dragState.timer) clearTimeout(dragState.timer);
    if (dragState.ghost && dragState.ghost.parentNode) {
      dragState.ghost.parentNode.removeChild(dragState.ghost);
    }
    if (dragState.el) dragState.el.classList.remove('dragging');
    if (dropCell) {
      dropCell.classList.remove('drop-target');
      dropCell = null;
    }
    document.body.classList.remove('is-dragging');
    dragState = null;
  }

  /* 把日程移动到目标日期，并刷新界面、给出提示（拖拽和手机"移动"按钮共用） */
  function applyMove(id, target) {
    var ev = findEvent(id);
    if (!ev) { cancelMove(); return; }

    if (ev.date !== target) {
      ev.date = target;
      ev.updatedAt = Date.now();
      saveEvents();

      var tip = '已改期到 ' + formatDateWithWeek(target);
      if (ev.repeat !== 'none') tip += '（重复日程整个系列一起移动）';
      toast(tip);
    }

    cancelMove();
    suppressClickUntil = Date.now() + 350;
    selectDate(target);
  }

  /* 手机端：进入 / 退出"移动模式" */
  function startMove(id) {
    var ev = findEvent(id);
    if (!ev) return;
    movingEventId = id;
    document.body.classList.add('moving-mode');
    moveBannerText.textContent = '把「' + ev.title + '」移到哪一天？';
    moveBanner.classList.remove('hidden');
  }

  function cancelMove() {
    if (!movingEventId) return;
    movingEventId = null;
    document.body.classList.remove('moving-mode');
    moveBanner.classList.add('hidden');
  }

  function finishDrag(x, y) {
    if (!dragState) return;
    var id = dragState.id;

    var under = document.elementFromPoint(x, y);
    var cell = under ? under.closest('.day-cell') : null;
    var target = cell ? cell.dataset.date : null;

    cleanupDrag();
    if (!target) return;

    applyMove(id, target);
  }

  /* ----- 鼠标拖拽（电脑） ----- */
  function onDragMouseDown(e) {
    if (e.button !== 0) return;
    var el = e.target.closest('.chip') || e.target.closest('.event-item');
    if (!el) return;
    var id = el.dataset.eventId;
    if (!id || !findEvent(id)) return;

    cleanupDrag();
    dragState = {
      id: id, el: el, type: 'mouse', moved: false,
      startX: e.clientX, startY: e.clientY, ghost: null, timer: null
    };
    document.addEventListener('mousemove', onDragMouseMove);
    document.addEventListener('mouseup', onDragMouseUp);
  }

  function onDragMouseMove(e) {
    if (!dragState || dragState.type !== 'mouse') return;
    if (!dragState.moved) {
      var dist = Math.abs(e.clientX - dragState.startX) + Math.abs(e.clientY - dragState.startY);
      if (dist < 7) return; // 还没拖起来，先当作普通点击
      dragState.moved = true;
      startGhost(e.clientX, e.clientY);
    }
    e.preventDefault();
    updateGhost(e.clientX, e.clientY);
  }

  function onDragMouseUp(e) {
    document.removeEventListener('mousemove', onDragMouseMove);
    document.removeEventListener('mouseup', onDragMouseUp);
    if (!dragState || dragState.type !== 'mouse') return;
    if (dragState.moved) {
      finishDrag(e.clientX, e.clientY);
    } else {
      cleanupDrag(); // 没移动，交给 click 事件打开编辑弹窗
    }
  }

  /* ----- 触摸拖拽（手机：长按日程条 0.3 秒后拖动） ----- */
  function onDragTouchStart(e) {
    if (e.touches.length !== 1) return;
    var chip = e.target.closest('.chip');
    if (!chip) return;
    var id = chip.dataset.eventId;
    if (!id || !findEvent(id)) return;

    cleanupDrag();
    var t = e.touches[0];
    dragState = {
      id: id, el: chip, type: 'touch', moved: false,
      startX: t.clientX, startY: t.clientY, ghost: null, timer: null
    };

    dragState.timer = setTimeout(function () {
      if (!dragState || dragState.type !== 'touch' || dragState.moved) return;
      dragState.moved = true;
      startGhost(dragState.startX, dragState.startY);
      if (navigator.vibrate) { try { navigator.vibrate(15); } catch (err) { /* 忽略 */ } }
    }, 300);

    document.addEventListener('touchmove', onDragTouchMove, { passive: false });
    document.addEventListener('touchend', onDragTouchEnd);
    document.addEventListener('touchcancel', onDragTouchCancel);
  }

  function onDragTouchMove(e) {
    if (!dragState || dragState.type !== 'touch') return;
    var t = e.touches[0];
    if (!t) return;

    if (!dragState.moved) {
      var dist = Math.abs(t.clientX - dragState.startX) + Math.abs(t.clientY - dragState.startY);
      if (dist > 9) {
        // 还没长按就移动了：放弃拖拽（页面正常滚动由 touch-action 控制）
        removeTouchDragListeners();
        cleanupDrag();
        return;
      }
      e.preventDefault(); // 长按等待期间不滚动
      return;
    }

    e.preventDefault();
    updateGhost(t.clientX, t.clientY);
  }

  function onDragTouchEnd(e) {
    removeTouchDragListeners();
    if (!dragState || dragState.type !== 'touch') return;
    if (dragState.moved) {
      var t = e.changedTouches && e.changedTouches[0];
      if (t) finishDrag(t.clientX, t.clientY); else cleanupDrag();
    } else {
      cleanupDrag(); // 只是轻点，交给 click 事件
    }
  }

  function onDragTouchCancel() {
    removeTouchDragListeners();
    cleanupDrag();
  }

  function removeTouchDragListeners() {
    document.removeEventListener('touchmove', onDragTouchMove);
    document.removeEventListener('touchend', onDragTouchEnd);
    document.removeEventListener('touchcancel', onDragTouchCancel);
  }

  function initDrag() {
    document.addEventListener('mousedown', onDragMouseDown);
    document.addEventListener('touchstart', onDragTouchStart, { passive: true });

    // 拖拽刚结束时屏蔽掉紧随其后的 click，避免误打开编辑弹窗
    document.addEventListener('click', function (e) {
      if (Date.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    // 长按/右键时不弹出浏览器自带菜单（手机上容易误触）
    document.addEventListener('contextmenu', function (e) {
      if (e.target.closest('.chip, .day-cell, .event-item, .drag-ghost')) {
        e.preventDefault();
      }
    });
  }

  /* ---------- 交互：选择日期 / 切换月份 ---------- */
  function selectDate(dateStr) {
    selectedDate = dateStr;
    var d = fromDateStr(dateStr);
    viewYear = d.getFullYear();
    viewMonth = d.getMonth();
    renderCalendar();
    renderAgenda();
  }

  function shiftMonth(delta) {
    var d = new Date(viewYear, viewMonth + delta, 1);
    viewYear = d.getFullYear();
    viewMonth = d.getMonth();
    renderCalendar();
  }

  /* ---------- 弹窗 ---------- */
  function renderCatPicker() {
    catPicker.replaceChildren();
    CATEGORIES.forEach(function (c) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'cat-chip';
      chip.style.setProperty('--chip', c.color);
      chip.setAttribute('aria-pressed', c.id === selectedCat ? 'true' : 'false');

      var dot = document.createElement('span');
      dot.className = 'cat-dot';
      chip.appendChild(dot);
      chip.appendChild(document.createTextNode(c.name));

      chip.addEventListener('click', function () {
        selectedCat = c.id;
        renderCatPicker();
      });
      catPicker.appendChild(chip);
    });
  }

  function syncTimeRow() {
    var allDay = fAllDay.checked;
    timeRow.classList.toggle('disabled', allDay);
    fStart.disabled = allDay;
    fEnd.disabled = allDay;
  }

  function renderRemindOptions(allDay, value) {
    var list = allDay ? REMIND_OPTIONS_ALLDAY : REMIND_OPTIONS_TIMED;
    fRemind.replaceChildren();
    list.forEach(function (o) {
      var opt = document.createElement('option');
      opt.value = String(o.v);
      opt.textContent = o.t;
      fRemind.appendChild(opt);
    });
    var str = String(value);
    fRemind.value = list.some(function (o) { return String(o.v) === str; }) ? str : '-1';
  }

  function syncRemindSelect() {
    var prev = Number(fRemind.value);
    if (isNaN(prev)) prev = -1;
    renderRemindOptions(fAllDay.checked, fAllDay.checked ? (prev >= 0 ? 0 : -1) : prev);
  }

  function showFormError(msg) {
    formError.textContent = msg;
    formError.classList.remove('hidden');
  }

  function clearFormError() {
    formError.textContent = '';
    formError.classList.add('hidden');
  }

  function openModal(id, presetDate) {
    cancelMove();
    editingId = id || null;
    var ev = null;
    if (editingId) {
      ev = events.filter(function (e) { return e.id === editingId; })[0] || null;
      if (!ev) { editingId = null; }
    }

    modalTitle.textContent = ev ? '编辑日程' : '新建日程';
    deleteBtn.classList.toggle('hidden', !ev);

    fTitle.value = ev ? ev.title : '';
    fDate.value = ev ? ev.date : (presetDate || selectedDate || todayStr());
    fAllDay.checked = ev ? ev.allDay : true;   // 新建日程默认"全天"
    fStart.value = ev && !ev.allDay ? ev.start : '';
    fEnd.value = ev && !ev.allDay ? ev.end : '';
    fRepeat.value = ev ? ev.repeat : 'none';
    fNote.value = ev ? ev.note : '';
    selectedCat = ev ? ev.category : 'work';
    renderRemindOptions(fAllDay.checked, ev ? ev.remind : -1);

    renderCatPicker();
    syncTimeRow();
    clearFormError();

    modal.classList.remove('hidden');
    document.body.classList.add('modal-open');

    setTimeout(function () { fTitle.focus(); }, 40);
  }

  function closeModal() {
    modal.classList.add('hidden');
    document.body.classList.remove('modal-open');
    editingId = null;
    clearFormError();
  }

  function submitForm(e) {
    e.preventDefault();

    var title = fTitle.value.trim();
    var date = fDate.value;
    var allDay = fAllDay.checked;
    var start = allDay ? '' : fStart.value;
    var end = allDay ? '' : fEnd.value;

    if (!title) { showFormError('请填写日程标题'); fTitle.focus(); return; }
    if (!isValidDateStr(date)) { showFormError('请选择正确的日期'); fDate.focus(); return; }
    if (!allDay) {
      if (!start) { showFormError('请填写开始时间，或勾选“全天”'); fStart.focus(); return; }
      if (end && end <= start) { showFormError('结束时间需要晚于开始时间'); fEnd.focus(); return; }
    }

    var data = {
      title: title,
      date: date,
      allDay: allDay,
      start: start,
      end: end,
      category: selectedCat,
      repeat: fRepeat.value,
      remind: Number(fRemind.value) >= 0 ? Number(fRemind.value) : -1,
      note: fNote.value.trim()
    };

    if (editingId) {
      for (var i = 0; i < events.length; i++) {
        if (events[i].id === editingId) {
          Object.assign(events[i], data, { updatedAt: Date.now() });
          break;
        }
      }
      toast('已保存修改');
    } else {
      events.push(Object.assign({ id: genId(), createdAt: Date.now(), updatedAt: Date.now() }, data));
      toast('已添加日程');
    }

    saveEvents();
    closeModal();
    selectDate(date);

    if (data.remind >= 0) {
      ensureNotifyPermission();            // 用户主动设置提醒时，顺便申请系统通知权限
      setTimeout(checkReminders, 300);     // 如果到点时间已到，马上响
      if (NATIVE && !localStorage.getItem(NATIVE_EXACT_ASKED)) {
        var LN = nativePlugin('LocalNotifications');
        if (LN && LN.checkExactNotificationSetting) {
          LN.checkExactNotificationSetting().then(function (s) {
            if (s && s.exact_alarm !== 'granted' && LN.changeExactNotificationSetting) {
              localStorage.setItem(NATIVE_EXACT_ASKED, '1');
              return LN.changeExactNotificationSetting();
            }
          }).catch(function () { /* 忽略 */ });
        }
      }
    }
  }

  function deleteEditing() {
    if (!editingId) return;
    var ev = events.filter(function (e) { return e.id === editingId; })[0];
    if (!ev) return;
    var tip = '确定删除「' + ev.title + '」吗？';
    if (ev.repeat !== 'none') tip += '\n这是重复日程，会删除整个系列。';
    if (!window.confirm(tip)) return;

    events = events.filter(function (e) { return e.id !== editingId; });
    saveEvents();
    closeModal();
    renderAll();
    toast('已删除');
  }

  /* ---------- 备份 ---------- */
  function exportData() {
    var payload = {
      app: 'myschedule',
      version: 1,
      exportedAt: new Date().toISOString(),
      events: events
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '我的日程备份-' + todayStr() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('已导出备份文件');
  }

  function handleImportFile() {
    var file = importFile.files && importFile.files[0];
    importFile.value = '';
    if (!file) return;

    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        var list = Array.isArray(data) ? data : (data && Array.isArray(data.events) ? data.events : null);
        if (!list) throw new Error('文件格式不正确');

        var incoming = list.map(normalizeEvent).filter(Boolean);
        if (incoming.length === 0) throw new Error('没有找到可导入的日程');

        var msg = '将导入 ' + incoming.length + ' 条日程，并覆盖当前已有的 ' + events.length + ' 条日程。\n确定继续吗？';
        if (!window.confirm(msg)) return;

        events = incoming;
        saveEvents();
        renderAll();
        toast('已导入 ' + incoming.length + ' 条日程');
      } catch (err) {
        alert('导入失败：' + (err && err.message ? err.message : '文件格式不正确'));
      }
    };
    reader.onerror = function () { alert('读取文件失败，请重试'); };
    reader.readAsText(file);
  }

  function clearAll() {
    if (events.length === 0) { toast('当前没有日程'); return; }
    if (!window.confirm('确定清空全部 ' + events.length + ' 条日程吗？此操作不可恢复。\n建议先导出备份。')) return;
    if (!window.confirm('再确认一次：真的要清空所有日程吗？')) return;
    events = [];
    saveEvents();
    renderAll();
    toast('已清空');
  }

  /* ============================================================
   * 闹钟提醒
   * 说明：网页应用在"打开着"的时候才会准时响（切到后台但没被杀掉也行）；
   * 完全关闭后也要准时响，需要打包成 APK 使用系统闹钟（见操作手册）。
   * ============================================================ */
  var reminderQueue = [];
  var currentSnoozeKey = null;
  var audioCtx = null;

  function loadMap(key) {
    try {
      var raw = localStorage.getItem(key);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }

  function saveMap(key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) { /* 忽略 */ }
  }

  function pruneFired(map) {
    var cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    Object.keys(map).forEach(function (k) {
      if (typeof map[k] !== 'number' || map[k] < cutoff) delete map[k];
    });
    return map;
  }

  // 某条日程在某个日期应该响铃的时间戳（毫秒）；不需要提醒返回 null
  function reminderTime(ev, dateStr) {
    if (ev.remind < 0) return null;
    var base = fromDateStr(dateStr);
    if (ev.allDay) {
      base.setHours(ALLDAY_REMIND_HOUR, 0, 0, 0);
      return base.getTime();
    }
    if (!ev.start) return null;
    var p = ev.start.split(':');
    base.setHours(Number(p[0]), Number(p[1]), 0, 0);
    return base.getTime() - ev.remind * 60 * 1000;
  }

  function checkReminders() {
    var now = Date.now();
    var fired = pruneFired(loadMap(FIRED_KEY));
    var snooze = loadMap(SNOOZE_KEY);
    var firedChanged = false;
    var snoozeChanged = false;
    var due = [];

    // 检查今天前后几天（覆盖"提前 1 天"以及打开页面时的补响）
    var startD = addDays(new Date(), -2);
    var endD = addDays(new Date(), 1);

    events.forEach(function (ev) {
      if (ev.remind < 0) return;
      for (var cur = new Date(startD.getFullYear(), startD.getMonth(), startD.getDate()); cur <= endD; cur = addDays(cur, 1)) {
        var ds = toDateStr(cur);
        if (!occursOn(ev, ds)) continue;
        var fireAt = reminderTime(ev, ds);
        if (fireAt === null) continue;
        var key = ev.id + '|' + ds + '|' + fireAt;

        // 设置了"稍后提醒"：到点再响
        if (snooze[key]) {
          if (now >= snooze[key]) {
            delete snooze[key];
            snoozeChanged = true;
            due.push({ ev: ev, date: ds });
          }
          continue;
        }
        if (fired[key]) continue;

        if (now >= fireAt) {
          fired[key] = fireAt;
          firedChanged = true;
          if (now - fireAt <= REMIND_CATCHUP_MS) {
            due.push({ ev: ev, date: ds });
          }
        }
      }
    });

    if (firedChanged) saveMap(FIRED_KEY, fired);
    if (snoozeChanged) saveMap(SNOOZE_KEY, snooze);

    due.forEach(function (item) { fireReminder(item.ev, item.date); });
  }

  function fireReminder(ev, dateStr) {
    var info = formatTime(ev) + ' · ' + formatDateWithWeek(dateStr) + (ev.note ? ' · ' + ev.note : '');
    var key = ev.id + '|' + dateStr + '|' + reminderTime(ev, dateStr);

    // 安卓 APK：到点提醒已经由系统通知发出（带铃声和震动），App 在前台时只弹应用内提醒框，避免响两遍
    if (NATIVE) {
      if (!document.hidden) enqueueReminder(ev.title, info, null);
      return;
    }

    playAlarmSound();
    if (navigator.vibrate) { try { navigator.vibrate([300, 120, 300, 120, 300]); } catch (e) { /* 忽略 */ } }
    showSystemNotification('日程提醒：' + ev.title, info, key);
    toast('⏰ ' + ev.title);
    enqueueReminder(ev.title, info, key);
  }

  function enqueueReminder(title, info, snoozeKey) {
    reminderQueue.push({ title: title, info: info, snoozeKey: snoozeKey || null });
    if (reminderAlert.classList.contains('hidden')) showNextReminder();
  }

  function showNextReminder() {
    var item = reminderQueue.shift();
    if (!item) {
      reminderAlert.classList.add('hidden');
      currentSnoozeKey = null;
      return;
    }
    currentSnoozeKey = item.snoozeKey;
    reminderTitle.textContent = item.title;
    reminderInfo.textContent = item.info;
    reminderSnooze.classList.toggle('hidden', !item.snoozeKey);
    reminderAlert.classList.remove('hidden');
  }

  function dismissReminder(snooze) {
    if (snooze && currentSnoozeKey) snoozeReminder(currentSnoozeKey);
    currentSnoozeKey = null;
    if (reminderQueue.length) showNextReminder();
    else reminderAlert.classList.add('hidden');
  }

  function snoozeReminder(key) {
    var s = loadMap(SNOOZE_KEY);
    s[key] = Date.now() + 10 * 60 * 1000;
    saveMap(SNOOZE_KEY, s);
    toast('10 分钟后再提醒');
  }

  /* ============================================================
   * 安卓 APK 原生能力（Capacitor 插件）：系统本地通知（关掉 App 也会响）、返回键、状态栏
   * 网页版 / 电脑版不执行这里的任何代码
   * ============================================================ */
  var NATIVE_WINDOW_DAYS = 60;      // 每次同步未来多少天的提醒到系统闹钟
  var NATIVE_CHANNEL_ID = 'reminders';
  var NATIVE_EXACT_ASKED = 'myschedule.nativeExactAsked';
  var nativePendingMap = {};        // 系统通知 ID -> { title, body }
  var nativeReady = false;

  function nativePlugin(name) {
    var caps = window.Capacitor;
    if (!caps || !caps.Plugins) return null;
    return caps.Plugins[name] || null;
  }

  // 网页 Date -> 系统通知 ID（正整数，同一条提醒每次生成同一个 ID，方便覆盖 / 取消）
  function nativeNotifId(key) {
    var h = 2166136261;
    for (var i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return (h % 2000000000) + 1;
  }

  function nativeBody(ev, dateStr) {
    return formatTime(ev) + ' · ' + formatDateWithWeek(dateStr) + (ev.note ? ' · ' + ev.note : '');
  }

  // 未来 NATIVE_WINDOW_DAYS 天内所有到点时间还没过的提醒（含 10 分钟内的"稍后提醒"）
  function collectNativeReminders() {
    var now = Date.now();
    var snooze = loadMap(SNOOZE_KEY);
    var endD = addDays(new Date(), NATIVE_WINDOW_DAYS);
    var list = [];
    events.forEach(function (ev) {
      if (ev.remind < 0) return;
      for (var cur = new Date(); cur <= endD; cur = addDays(cur, 1)) {
        var ds = toDateStr(cur);
        if (!occursOn(ev, ds)) continue;
        var fireAt = reminderTime(ev, ds);
        if (fireAt === null) continue;
        var key = ev.id + '|' + ds + '|' + fireAt;
        if (snooze[key]) {
          if (snooze[key] > now) list.push({ key: key + '|snooze', at: snooze[key], title: ev.title, body: nativeBody(ev, ds) });
          continue;
        }
        if (fireAt <= now) continue;
        list.push({ key: key, at: fireAt, title: ev.title, body: nativeBody(ev, ds) });
      }
    });
    list.sort(function (a, b) { return a.at - b.at; });
    return list;
  }

  // 把日程提醒同步到系统：先取消旧的，再按当前日程重新安排
  function syncNativeNotifications() {
    if (!NATIVE || !nativeReady) return;
    var LN = nativePlugin('LocalNotifications');
    if (!LN) return;
    var list = collectNativeReminders();
    var map = {};
    var notifs = list.map(function (item) {
      var id = nativeNotifId(item.key);
      map[id] = { title: item.title, body: item.body, at: item.at };
      return {
        id: id,
        title: '⏰ ' + item.title,
        body: item.body,
        largeBody: item.body,
        channelId: NATIVE_CHANNEL_ID,
        smallIcon: 'ic_stat_schedule',
        iconColor: '#4f6df5',
        autoCancel: true,
        schedule: { at: new Date(item.at), allowWhileIdle: true }
      };
    });
    nativePendingMap = map;
    LN.cancelAll().then(function () {
      if (!notifs.length) return null;
      return LN.schedule({ notifications: notifs }).catch(function () { /* 没有通知权限等情况：忽略，前台提醒仍可用 */ });
    }).catch(function () { /* 忽略 */ });
  }

  function setupNative() {
    if (!NATIVE) return;
    document.documentElement.classList.add('native');

    var LN = nativePlugin('LocalNotifications');
    var App = nativePlugin('App');
    var SB = nativePlugin('StatusBar');

    // 状态栏 / 导航栏：沉浸到壁纸里（页面顶部已留安全区）
    try {
      if (SB) {
        var dark = prefersDark();
        SB.setStyle({ style: dark ? 'DARK' : 'LIGHT' });
        SB.setOverlaysWebView({ overlay: true });
        if (typeof SB.setBackgroundColor === 'function') SB.setBackgroundColor({ color: '#00000000' });
      }
    } catch (e) { /* 忽略 */ }

    // 安卓返回键：有弹窗先关弹窗，没有弹窗时退到桌面（不直接杀进程）
    try {
      if (App && App.addListener) {
        App.addListener('backButton', function () {
          if (bgModal && !bgModal.classList.contains('hidden')) { closeBgModal(); return; }
          if (!reminderAlert.classList.contains('hidden')) { dismissReminder(false); return; }
          if (!modal.classList.contains('hidden')) { closeModal(); return; }
          if (movingEventId) { cancelMove(); return; }
          if (menu && !menu.classList.contains('hidden')) { toggleMenu(false); return; }
          if (document.activeElement && document.activeElement.tagName === 'INPUT') { document.activeElement.blur(); return; }
          if (App.exitApp) App.exitApp();
        });
      }
    } catch (e) { /* 忽略 */ }

    if (!LN) return;

    // 通知通道：重要级别（横幅 + 声音 + 震动），使用应用内铃声
    try {
      LN.createChannel({
        id: NATIVE_CHANNEL_ID,
        name: '日程提醒',
        description: '日程到点时的闹钟提醒',
        importance: 4,
        visibility: 1,
        sound: 'reminder.wav',
        vibration: true,
        lights: true,
        lightColor: '#4f6df5'
      }).catch(function () { /* 忽略 */ });
    } catch (e) { /* 忽略 */ }

    // 点击系统通知 → 打开对应的提醒弹窗（App 在后台或被杀掉后由系统拉起）
    try {
      LN.addListener('localNotificationActionPerformed', function (ev) {
        var n = ev && ev.notification;
        if (!n) return;
        var item = nativePendingMap[n.id];
        if (item) enqueueReminder(item.title, item.body, null);
        else enqueueReminder(String(n.title || '日程提醒').replace(/^⏰\s*/, ''), n.body || '', null);
      });
    } catch (e) { /* 忽略 */ }

    // 回到 App 时：同步一次提醒，并确认通知 / 精确闹钟权限
    function onResume() {
      syncNativeNotifications();
      ensureNativePermissions(false);
    }

    // 申请通知权限；首次有提醒时顺带引导开启"闹钟和提醒"（精确闹钟）
    function ensureNativePermissions(askExact) {
      LN.checkPermissions().then(function (st) {
        if (st && st.display === 'granted') return st;
        return LN.requestPermissions();
      }).then(function () {
        if (!askExact || localStorage.getItem(NATIVE_EXACT_ASKED)) return;
        return LN.checkExactNotificationSetting().then(function (s) {
          if (s && s.exact_alarm !== 'granted') {
            localStorage.setItem(NATIVE_EXACT_ASKED, '1');
            return LN.changeExactNotificationSetting();
          }
        });
      }).then(function () {
        syncNativeNotifications();
      }).catch(function () { /* 忽略 */ });
    }

    nativeReady = true;
    var hasReminders = events.some(function (e) { return e.remind >= 0; });
    if (hasReminders) ensureNativePermissions(true);
    else ensureNativePermissions(false);
    syncNativeNotifications();

    try {
      if (App && App.addListener) {
        App.addListener('appStateChange', function (state) { if (state && state.isActive) onResume(); });
      }
    } catch (e) { /* 忽略 */ }
  }

  /* ----- 铃声（用 Web Audio 生成，不需要音频文件） ----- */
  function ensureAudio() {
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (e) { return null; }
  }

  function beep(ctx, time, freq, dur) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.25, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  function playAlarmSound() {
    var ctx = ensureAudio();
    if (!ctx) return;
    try {
      var t = ctx.currentTime + 0.05;
      for (var i = 0; i < 3; i++) {
        beep(ctx, t + i * 0.55, 880, 0.18);
        beep(ctx, t + i * 0.55 + 0.2, 1174.66, 0.18);
      }
    } catch (e) { /* 忽略 */ }
  }

  /* ----- 系统通知 ----- */
  function ensureNotifyPermission() {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') {
      try {
        var p = Notification.requestPermission();
        if (p && p.catch) p.catch(function () { /* 忽略 */ });
      } catch (e) { /* 忽略 */ }
    }
  }

  function showSystemNotification(title, body, tag) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    var opts = { body: body, tag: tag, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', lang: 'zh-CN' };
    function fallback() {
      try { new Notification(title, opts); } catch (e) { /* 忽略 */ }
    }
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(function (reg) {
        if (reg && typeof reg.showNotification === 'function') {
          reg.showNotification(title, opts).catch(fallback);
        } else {
          fallback();
        }
      }).catch(fallback);
    } else {
      fallback();
    }
  }

  function testReminder() {
    ensureNotifyPermission();
    playAlarmSound();
    if (navigator.vibrate) { try { navigator.vibrate([300, 120, 300]); } catch (e) { /* 忽略 */ } }
    showSystemNotification('日程提醒（测试）', '听到铃声并看到这条提醒，说明闹钟功能正常', 'myschedule-test');
    enqueueReminder('测试提醒', '听到铃声并看到这条提醒，说明闹钟功能正常', null);
  }

  /* ============================================================
   * 背景设置（壁纸 / 自定义图片 / 模糊 / 压暗）
   * ============================================================ */
  function prefersDark() {
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function defaultBg() {
    return { mode: 'preset', preset: 'mist', image: null, blur: 6, dim: 30 };
  }

  function findPreset(id) {
    for (var i = 0; i < BG_PRESETS.length; i++) {
      if (BG_PRESETS[i].id === id) return BG_PRESETS[i];
    }
    return null;
  }

  function loadBg() {
    var d = defaultBg();
    try {
      var raw = localStorage.getItem(BG_KEY);
      if (!raw) return d;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return d;
      if (o.mode === 'image' && typeof o.image === 'string' && o.image.indexOf('data:image/') === 0) {
        d.mode = 'image';
        d.image = o.image;
      } else {
        d.mode = 'preset';
        d.preset = findPreset(o.preset) ? o.preset : 'mist';
        d.image = (typeof o.image === 'string' && o.image.indexOf('data:image/') === 0) ? o.image : null;
      }
      d.blur = Math.min(16, Math.max(0, Number(o.blur) || 0));
      d.dim = Math.min(60, Math.max(0, Number(o.dim) || 0));
      return d;
    } catch (e) {
      return d;
    }
  }

  function saveBg() {
    try {
      localStorage.setItem(BG_KEY, JSON.stringify(bg));
      return true;
    } catch (e) {
      return false;
    }
  }

  function applyBackground() {
    var root = document.documentElement;
    var isImage = bg.mode === 'image' && !!bg.image;
    var preset = findPreset(bg.preset) || BG_PRESETS[0];
    var css = isImage ? 'url("' + bg.image + '")' : (prefersDark() ? preset.dark : preset.light);
    root.style.setProperty('--bg-image', css);
    root.style.setProperty('--bg-blur', (isImage ? bg.blur : 0) + 'px');
    root.style.setProperty('--bg-dim', (isImage ? (bg.dim / 100) : 0).toFixed(2));
  }

  function makeBgSwatch(id, name, css, selected) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'bg-swatch';
    b.dataset.bgId = id;
    b.setAttribute('aria-pressed', selected ? 'true' : 'false');

    var thumb = document.createElement('span');
    thumb.className = 'bg-swatch-thumb';
    thumb.style.backgroundImage = css;

    var label = document.createElement('span');
    label.className = 'bg-swatch-name';
    label.textContent = name;

    b.appendChild(thumb);
    b.appendChild(label);
    b.addEventListener('click', function () {
      if (id === 'custom') {
        bg.mode = 'image';
      } else {
        bg.mode = 'preset';
        bg.preset = id;
      }
      saveBg();
      applyBackground();
      renderBgPresets();
      syncBgControls();
    });
    return b;
  }

  function renderBgPresets() {
    var dark = prefersDark();
    var frag = document.createDocumentFragment();
    if (bg.image) {
      frag.appendChild(makeBgSwatch('custom', '我的图片', 'url("' + bg.image + '")', bg.mode === 'image'));
    }
    BG_PRESETS.forEach(function (p) {
      frag.appendChild(makeBgSwatch(p.id, p.name, dark ? p.dark : p.light, bg.mode === 'preset' && bg.preset === p.id));
    });
    bgPresets.replaceChildren(frag);
  }

  function syncBgControls() {
    var isImage = bg.mode === 'image' && !!bg.image;
    bgSliders.classList.toggle('disabled', !isImage);
    bgSliders.classList.toggle('hidden', !isImage);
    bgBlur.disabled = !isImage;
    bgDim.disabled = !isImage;
    bgBlur.value = String(bg.blur);
    bgDim.value = String(bg.dim);
    bgBlurVal.textContent = bg.blur + 'px';
    bgDimVal.textContent = bg.dim + '%';
  }

  function openBgModal() {
    renderBgPresets();
    syncBgControls();
    bgModal.classList.remove('hidden');
    document.body.classList.add('modal-open');
  }

  function closeBgModal() {
    bgModal.classList.add('hidden');
    if (modal.classList.contains('hidden')) document.body.classList.remove('modal-open');
  }

  function encodeBgImage(img) {
    var steps = [
      { max: 1920, q: 0.82 },
      { max: 1600, q: 0.76 },
      { max: 1280, q: 0.7 },
      { max: 1024, q: 0.62 }
    ];
    var limit = 2.4 * 1024 * 1024; // dataURL 字符数上限，给 localStorage 留余量
    for (var i = 0; i < steps.length; i++) {
      var s = steps[i];
      var scale = Math.min(1, s.max / Math.max(img.width, img.height));
      var w = Math.max(1, Math.round(img.width * scale));
      var h = Math.max(1, Math.round(img.height * scale));
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      var url = canvas.toDataURL('image/jpeg', s.q);
      if (url.length <= limit) return url;
    }
    return null;
  }

  function handleBgFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { alert('请选择图片文件（JPG / PNG / WebP）'); return; }

    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var dataUrl = encodeBgImage(img);
          if (!dataUrl) { alert('这张图片太大了，请换一张小一点的图片'); return; }
          var prev = { mode: bg.mode, preset: bg.preset, image: bg.image };
          bg.image = dataUrl;
          bg.mode = 'image';
          if (!saveBg()) {
            bg.mode = prev.mode; bg.preset = prev.preset; bg.image = prev.image;
            alert('图片太大，浏览器存储空间不够，保存失败了，请换一张小一点的图片');
            return;
          }
          applyBackground();
          renderBgPresets();
          syncBgControls();
          toast('背景已更新');
        } catch (e) {
          alert('图片处理失败，请换一张图片试试');
        }
      };
      img.onerror = function () { alert('这个图片格式浏览器不支持，请换成 JPG / PNG'); };
      img.src = reader.result;
    };
    reader.onerror = function () { alert('读取图片失败，请重试'); };
    reader.readAsDataURL(file);
  }

  function clearBg() {
    bg = defaultBg();
    saveBg();
    applyBackground();
    renderBgPresets();
    syncBgControls();
    toast('已恢复默认背景');
  }

  /* ---------- 提示条 ---------- */
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.add('hidden'); }, 2000);
  }

  /* ---------- 菜单 ---------- */
  function toggleMenu(show) {
    var willShow = typeof show === 'boolean' ? show : menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !willShow);
    menuBtn.setAttribute('aria-expanded', willShow ? 'true' : 'false');
  }

  /* ---------- 事件绑定 ---------- */
  function bindEvents() {
    $('prevMonth').addEventListener('click', function () { shiftMonth(-1); });
    $('nextMonth').addEventListener('click', function () { shiftMonth(1); });
    $('todayBtn').addEventListener('click', function () { selectDate(todayStr()); });
    $('newBtn').addEventListener('click', function () { openModal(null, selectedDate); });
    $('fab').addEventListener('click', function () { openModal(null, selectedDate); });

    searchInput.addEventListener('input', function () {
      searchQuery = searchInput.value.trim().toLowerCase();
      renderAgenda();
    });

    eventForm.addEventListener('submit', submitForm);
    eventForm.addEventListener('input', clearFormError);
    $('closeModal').addEventListener('click', closeModal);
    $('cancelBtn').addEventListener('click', closeModal);
    deleteBtn.addEventListener('click', deleteEditing);

    modal.addEventListener('mousedown', function (e) {
      if (e.target === modal) closeModal();
    });

    menuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleMenu();
    });
    document.addEventListener('click', function (e) {
      if (!menu.classList.contains('hidden') && !menu.contains(e.target)) toggleMenu(false);
    });

    $('exportBtn').addEventListener('click', function () { toggleMenu(false); exportData(); });
    $('importBtn').addEventListener('click', function () { toggleMenu(false); importFile.click(); });
    $('clearBtn').addEventListener('click', function () { toggleMenu(false); clearAll(); });
    $('testRemindBtn').addEventListener('click', function () { toggleMenu(false); testReminder(); });
    $('moveCancel').addEventListener('click', cancelMove);
    importFile.addEventListener('change', handleImportFile);

    // 背景设置
    $('bgMenuBtn').addEventListener('click', function () { toggleMenu(false); openBgModal(); });
    $('closeBgModal').addEventListener('click', closeBgModal);
    $('bgDone').addEventListener('click', closeBgModal);
    bgModal.addEventListener('mousedown', function (e) {
      if (e.target === bgModal) closeBgModal();
    });
    bgUploadBtn.addEventListener('click', function () { bgFile.click(); });
    bgFile.addEventListener('change', function () {
      var f = bgFile.files && bgFile.files[0];
      bgFile.value = '';
      handleBgFile(f);
    });
    bgClearBtn.addEventListener('click', clearBg);
    bgBlur.addEventListener('input', function () {
      bg.blur = Number(bgBlur.value) || 0;
      bgBlurVal.textContent = bg.blur + 'px';
      applyBackground();
      saveBg();
    });
    bgDim.addEventListener('input', function () {
      bg.dim = Number(bgDim.value) || 0;
      bgDimVal.textContent = bg.dim + '%';
      applyBackground();
      saveBg();
    });

    // 提醒弹窗按钮
    reminderOk.addEventListener('click', function () { dismissReminder(false); });
    reminderSnooze.addEventListener('click', function () { dismissReminder(true); });

    // 全天 / 定时切换时，提醒选项跟着变
    fAllDay.addEventListener('change', function () {
      syncTimeRow();
      syncRemindSelect();
    });

    // 第一次点屏幕时解锁声音（浏览器要求先有用户操作才能播放声音）
    document.addEventListener('pointerdown', function () { ensureAudio(); }, { passive: true });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!reminderAlert.classList.contains('hidden')) { dismissReminder(false); return; }
        if (!bgModal.classList.contains('hidden')) { closeBgModal(); return; }
        if (!modal.classList.contains('hidden')) closeModal();
        cancelMove();
        toggleMenu(false);
      }
    });

    // 拖拽改期（鼠标 + 触摸）
    initDrag();

    // 窗口宽度变化时重算月历里显示几条日程
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (!dragState) renderCalendar();
      }, 150);
    });

    // 安装到桌面（PWA）
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      $('installBtn').classList.remove('hidden');
    });
    $('installBtn').addEventListener('click', function () {
      toggleMenu(false);
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(function () {
        deferredInstallPrompt = null;
        $('installBtn').classList.add('hidden');
      });
    });
  }

  /* ---------- 启动 ---------- */
  function init() {
    if (IS_TOUCH) document.body.classList.add('is-touch');
    applyBackground();
    if (window.matchMedia) {
      var darkMq = window.matchMedia('(prefers-color-scheme: dark)');
      var onSchemeChange = function () {
        applyBackground();
        if (!bgModal.classList.contains('hidden')) renderBgPresets();
      };
      if (darkMq.addEventListener) darkMq.addEventListener('change', onSchemeChange);
      else if (darkMq.addListener) darkMq.addListener(onSchemeChange);
    }
    renderLegend();
    bindEvents();
    renderAll();
    if (NATIVE) setupNative();

    // 闹钟提醒：启动时检查一次，之后每 20 秒检查一次；回到页面时也检查
    checkReminders();
    setInterval(checkReminders, REMIND_CHECK_MS);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) checkReminders();
    });
    window.addEventListener('focus', checkReminders);

    // 注册离线缓存（仅 http/https 环境生效）
    if ('serviceWorker' in navigator &&
        (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () { /* 忽略，不影响使用 */ });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
