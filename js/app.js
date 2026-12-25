/* ============================================================
 * 我的日程 · 应用逻辑（纯原生 JavaScript，无需任何依赖）
 * 数据保存在浏览器 localStorage，可导出 / 导入 JSON 备份
 * ============================================================ */
(function () {
  'use strict';

  /* ---------- 常量 ---------- */
  var STORAGE_KEY = 'myschedule.events.v1';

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

  /* ---------- 状态 ---------- */
  var events = loadEvents();
  var now = new Date();
  var viewYear = now.getFullYear();
  var viewMonth = now.getMonth();
  var selectedDate = todayStr();
  var editingId = null;
  var selectedCat = 'work';
  var searchQuery = '';
  var deferredInstallPrompt = null;
  var toastTimer = null;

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

    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : genId(),
      title: title.slice(0, 60),
      date: date,
      allDay: allDay,
      start: start,
      end: end,
      category: catId,
      repeat: repeat,
      note: typeof raw.note === 'string' ? raw.note.slice(0, 300) : '',
      createdAt: Number(raw.createdAt) || Date.now(),
      updatedAt: Number(raw.updatedAt) || Date.now()
    };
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

      var cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'day-cell';
      cell.dataset.date = ds;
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
        var dots = document.createElement('span');
        dots.className = 'dots';
        dayEvents.slice(0, 3).forEach(function (ev) {
          var dot = document.createElement('i');
          dot.className = 'dot';
          dot.style.background = catColor(ev.category);
          dots.appendChild(dot);
        });
        if (dayEvents.length > 3) {
          var more = document.createElement('span');
          more.className = 'more';
          more.textContent = '+' + (dayEvents.length - 3);
          dots.appendChild(more);
        }
        cell.appendChild(dots);
      }

      (function (dateStr) {
        cell.addEventListener('click', function () { selectDate(dateStr); });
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
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'event-item';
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

    btn.addEventListener('click', function () { openModal(ev.id); });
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

  function showFormError(msg) {
    formError.textContent = msg;
    formError.classList.remove('hidden');
  }

  function clearFormError() {
    formError.textContent = '';
    formError.classList.add('hidden');
  }

  function openModal(id, presetDate) {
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
    fAllDay.checked = ev ? ev.allDay : false;
    fStart.value = ev && !ev.allDay ? ev.start : '';
    fEnd.value = ev && !ev.allDay ? ev.end : '';
    fRepeat.value = ev ? ev.repeat : 'none';
    fNote.value = ev ? ev.note : '';
    selectedCat = ev ? ev.category : 'work';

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
    fAllDay.addEventListener('change', syncTimeRow);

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
    importFile.addEventListener('change', handleImportFile);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!modal.classList.contains('hidden')) closeModal();
        toggleMenu(false);
      }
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
    renderLegend();
    bindEvents();
    renderAll();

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
