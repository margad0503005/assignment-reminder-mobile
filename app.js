'use strict';

// Version 3.0 mobile web app. Data is stored only in this browser.
// Python-compatible assignment format: id, platform, course, name, deadline, done.
const STORE_KEY = 'university-assignment-reminder-v3';
const $ = id => document.getElementById(id);
const state = {
  tasks: [], filter: 'all', search: '', view: 'home', editingId: null,
  year: new Date().getFullYear(), month: new Date().getMonth(),
  selectedDay: null
};
let toastTimer;

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
}
function idValue() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
function pad(n) { return String(n).padStart(2, '0'); }
function dateString(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function datetimeString(d) {
  return `${dateString(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromDeadline(value) {
  const normalized = String(value ?? '').trim().replace('T', ' ');
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(normalized);
  if (!match) return null;
  const [y, m, day, h, min] = match.slice(1).map(Number);
  const result = new Date(y, m - 1, day, h, min);
  if (result.getFullYear() !== y || result.getMonth() !== m - 1 || result.getDate() !== day ||
      result.getHours() !== h || result.getMinutes() !== min) return null;
  return result;
}
function cleanTask(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const platform = String(raw.platform ?? '其他').trim().slice(0, 80) || '其他';
  const course = String(raw.course ?? '').trim().slice(0, 100);
  const name = String(raw.name ?? '').trim().slice(0, 140);
  const deadline = String(raw.deadline ?? '').trim().replace('T', ' ');
  if (!course || !name || !fromDeadline(deadline)) return null;
  const done = raw.done === true || String(raw.done).toLowerCase() === 'true' || raw.done === 1;
  return {id: String(raw.id ?? idValue()).slice(0, 140), platform, course, name, deadline, done};
}
function taskSignature(t) { return [t.platform, t.course, t.name, t.deadline].join('\u0001'); }
function getStatus(task, now = new Date()) {
  const milliseconds = fromDeadline(task.deadline).getTime() - now.getTime();
  if (task.done) return {label: '已完成', tone: 'success', milliseconds};
  if (milliseconds < 0) return {label: '已逾期', tone: 'danger', milliseconds};
  if (milliseconds <= 3 * 3600000) return {label: '3小时内截止', tone: 'danger', milliseconds};
  if (milliseconds <= 24 * 3600000) return {label: '24小时内截止', tone: 'warning', milliseconds};
  if (milliseconds <= 3 * 24 * 3600000) return {label: '3天内截止', tone: 'info', milliseconds};
  return {label: '未截止', tone: 'neutral', milliseconds};
}
function timeRemaining(milliseconds) {
  const minutes = Math.floor(Math.abs(milliseconds) / 60000);
  const days = Math.floor(minutes / 1440);
  const hrs = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  return `${milliseconds < 0 ? '已逾期 ' : '还剩 '}${days ? days + '天' : ''}${hrs ? hrs + '小时' : ''}${mins || (!days && !hrs) ? mins + '分钟' : ''}`;
}
function orderedTasks() {
  const now = Date.now();
  return [...state.tasks].sort((a, b) => {
    const da = fromDeadline(a.deadline).getTime();
    const db = fromDeadline(b.deadline).getTime();
    const group = t => t.done ? 2 : fromDeadline(t.deadline).getTime() < now ? 1 : 0;
    const ga = group(a), gb = group(b);
    if (ga !== gb) return ga - gb;
    return ga === 1 ? db - da : da - db;
  });
}
function loadTasks() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    state.tasks = Array.isArray(raw) ? raw.map(cleanTask).filter(Boolean) : [];
  } catch (error) {
    console.warn('Unable to load local records', error);
    state.tasks = [];
    showToast('原有浏览器数据读取失败；请使用备份 JSON 恢复。');
  }
}
function saveTasks() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state.tasks));
    return true;
  } catch (error) {
    console.error(error);
    showToast('保存失败：设备存储不可用。请导出备份，或检查浏览器设置。');
    return false;
  }
}
function showToast(message) {
  const box = $('toast');
  box.textContent = message;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 6500);
}
function updateStats() {
  const now = new Date();
  const unfinished = state.tasks.filter(t => !t.done);
  const urgent = unfinished.filter(t => { const ms = getStatus(t, now).milliseconds; return ms >= 0 && ms <= 86400000; });
  const overdue = unfinished.filter(t => getStatus(t, now).milliseconds < 0);
  $('count-open').textContent = unfinished.length;
  $('count-urgent').textContent = urgent.length;
  $('count-overdue').textContent = overdue.length;
  $('count-done').textContent = state.tasks.filter(t => t.done).length;
  $('task-total').textContent = `(${state.tasks.length})`;
  $('today-label').textContent = new Intl.DateTimeFormat('zh-CN', {year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'}).format(now);
  const alert = $('alert-bar');
  alert.className = 'alert-bar';
  if (overdue.length) {
    alert.classList.add('danger');
    alert.textContent = `注意：${overdue.length} 项作业已逾期，别忘记查看是否还能补交。`;
  } else if (urgent.length) {
    alert.classList.add('warning');
    alert.textContent = `提醒：${urgent.length} 项作业将在 24 小时内截止。`;
  } else {
    alert.textContent = '当前没有逾期或24小时内截止的作业。';
  }
}
function renderTask(task, priority = false) {
  const st = getStatus(task);
  const countdown = task.done ? '已标记完成' : timeRemaining(st.milliseconds);
  return `<article class="task-card${priority ? ' priority' : ''}" data-id="${escapeHTML(task.id)}">
    <div class="task-card-top"><div class="platform">${escapeHTML(task.platform)} · ${escapeHTML(task.course)}</div>
      <span class="status-badge tone-${st.tone}">${escapeHTML(st.label)}</span></div>
    <h4>${escapeHTML(task.name)}</h4>
    <p class="task-deadline">◷ 截止：${escapeHTML(task.deadline)} · ${escapeHTML(countdown)}</p>
    <div class="task-actions"><button class="${task.done ? 'complete done' : 'complete'}" data-action="toggle" data-id="${escapeHTML(task.id)}">${task.done ? '☑ 已完成（点击取消）' : '☐ 标记为已完成'}</button>
      <div class="task-actions-group"><button data-action="edit" data-id="${escapeHTML(task.id)}">编辑</button><button class="delete" data-action="delete" data-id="${escapeHTML(task.id)}">删除</button></div></div>
  </article>`;
}
function renderHome() {
  updateStats();
  document.querySelectorAll('[data-filter]').forEach(button => {
    const active = button.dataset.filter === state.filter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  let items = orderedTasks();
  const now = Date.now();
  items = items.filter(t => {
    const past = fromDeadline(t.deadline).getTime() < now;
    if (state.filter === 'upcoming' && (t.done || past)) return false;
    if (state.filter === 'overdue' && (t.done || !past)) return false;
    if (state.filter === 'done' && !t.done) return false;
    return !state.search || `${t.platform} ${t.course} ${t.name}`.toLowerCase().includes(state.search);
  });
  if (!items.length) {
    const noTasks = state.tasks.length === 0;
    $('task-list').innerHTML = `<div class="empty"><div class="empty-icon">${noTasks ? '📚' : '🔎'}</div>
      <h3>${noTasks ? '还没有作业记录' : '没有符合条件的作业'}</h3>
      <p>${noTasks ? '点“添加作业”，或者在“工具”中导入电脑的 assignments.json 文件。' : '可以换一个筛选条件或搜索词。'}</p>
      ${noTasks ? '<button class="primary-button" data-action="add">＋ 添加第一项作业</button>' : ''}</div>`;
    return;
  }
  const firstUpcoming = items.find(t => !t.done && fromDeadline(t.deadline).getTime() >= now);
  $('task-list').innerHTML = items.map(t => renderTask(t, firstUpcoming?.id === t.id)).join('');
}
function monthTasks() {
  return state.tasks.filter(task => {
    const date = fromDeadline(task.deadline);
    return date.getFullYear() === state.year && date.getMonth() === state.month;
  }).sort((a, b) => a.deadline.localeCompare(b.deadline));
}
function monthMarkup(task) {
  const st = getStatus(task);
  return `<div class="agenda-entry"><div class="agenda-entry-top"><strong>${escapeHTML(task.name)}</strong><span class="status-badge tone-${st.tone}">${escapeHTML(st.label)}</span></div>
    <p>${escapeHTML(task.deadline.slice(11))} · ${escapeHTML(task.course)} · ${escapeHTML(task.platform)}</p></div>`;
}
function renderCalendar() {
  const year = state.year, month = state.month;
  $('month-name').textContent = `${year} 年 ${month + 1} 月`;
  const grouped = new Map();
  for (const task of monthTasks()) {
    const day = Number(task.deadline.slice(8, 10));
    if (!grouped.has(day)) grouped.set(day, []);
    grouped.get(day).push(task);
  }
  const firstOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({length: firstOffset}, () => '<div class="cal-day no-date" aria-hidden="true"></div>');
  for (let day = 1; day <= daysInMonth; day++) {
    const dayDate = `${year}-${pad(month + 1)}-${pad(day)}`;
    const matches = grouped.get(day) || [];
    const labels = matches.slice(0, 2).map(task => {
      const st = getStatus(task);
      return `<span class="cal-chip ${st.tone === 'danger' ? 'danger' : st.tone === 'success' ? 'success' : ''}" title="${escapeHTML(task.name)}">${escapeHTML(task.deadline.slice(11))} ${escapeHTML(task.name)}</span>`;
    }).join('');
    cells.push(`<button class="cal-day ${dayDate === dateString(new Date()) ? 'today' : ''} ${state.selectedDay === day ? 'selected' : ''}"
       data-caldate="${day}" aria-label="${day}日，共${matches.length}项作业"><span class="day-number">${day}</span>${labels}${matches.length > 2 ? `<span class="cal-extra">+ ${matches.length - 2} 项更多</span>` : ''}</button>`);
  }
  $('month-grid').innerHTML = cells.join('');
  const all = monthTasks();
  if (!all.length) {
    $('month-agenda').innerHTML = '<div class="empty"><h3>这个月没有作业</h3><p>添加作业后会自动显示在这里。</p></div>';
  } else {
    $('month-agenda').innerHTML = [...grouped.entries()].map(([day, tasks]) =>
      `<section class="agenda-day"><h4 class="agenda-date">${month + 1}月${day}日 · ${tasks.length} 项</h4>${tasks.map(monthMarkup).join('')}</section>`).join('');
  }
  const selected = state.selectedDay && grouped.get(state.selectedDay);
  $('date-details').innerHTML = `<h3>${month + 1}月${state.selectedDay || 1}日的作业</h3>` +
    (selected?.length ? selected.map(t => `<div class="detail-row"><strong>${escapeHTML(t.name)}</strong><p>${escapeHTML(t.deadline.slice(11))} · ${escapeHTML(t.course)} · ${escapeHTML(t.platform)} · ${escapeHTML(getStatus(t).label)}</p></div>`).join('') : '<p class="muted">当天没有作业，日历上有任务的日期会显示名称。</p>');
}
function switchView(view) {
  state.view = view;
  for (const name of ['home', 'calendar', 'tools']) {
    const element = $(`${name}-view`);
    element.hidden = name !== view;
    element.classList.toggle('is-active', name === view);
  }
  document.querySelectorAll('[data-view]').forEach(button => {
    const selected = button.dataset.view === view;
    button.classList.toggle('selected', selected);
    if (selected) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (view === 'home') renderHome();
  if (view === 'calendar') renderCalendar();
  window.scrollTo({top: 0, behavior: 'auto'});
}
function openEditor(task = null) {
  state.editingId = task?.id ?? null;
  $('dialog-title').textContent = task ? '编辑作业' : '添加作业';
  $('form-platform').value = task?.platform && ['中国大学MOOC', '超星学习通', '其他'].includes(task.platform) ? task.platform : '其他';
  if (!task) $('form-platform').value = '中国大学MOOC';
  $('form-course').value = task?.course || '';
  $('form-name').value = task?.name || '';
  const nextDay = new Date(Date.now() + 24 * 3600000);
  $('form-deadline').value = task ? task.deadline.replace(' ', 'T') : datetimeString(nextDay).replace(' ', 'T');
  $('form-error').textContent = '';
  $('task-dialog').showModal();
}
function submitTask(event) {
  event.preventDefault();
  const deadline = $('form-deadline').value.trim().replace('T', ' ');
  const course = $('form-course').value.trim(), name = $('form-name').value.trim();
  if (!course || !name || !fromDeadline(deadline)) {
    $('form-error').textContent = '请填写课程、作业名称和正确的截止时间。';
    return;
  }
  const platform = $('form-platform').value;
  if (state.editingId) {
    const task = state.tasks.find(t => t.id === state.editingId);
    if (!task) { showToast('作业不存在，请重新打开。'); return; }
    Object.assign(task, {platform, course, name, deadline});
  } else {
    state.tasks.push({id: idValue(), platform, course, name, deadline, done: false});
  }
  saveTasks();
  $('task-dialog').close();
  renderHome();
  showToast(state.editingId ? '作业修改成功' : '作业添加成功');
}
function download(name, content, mime) {
  const blob = new Blob([content], {type: mime});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
function importRecords(records) {
  const signatures = new Set(state.tasks.map(taskSignature));
  let added = 0, skipped = 0;
  for (const raw of records) {
    const task = cleanTask(raw);
    if (!task || signatures.has(taskSignature(task))) { skipped++; continue; }
    while (state.tasks.some(t => t.id === task.id)) task.id = idValue();
    state.tasks.push(task);
    signatures.add(taskSignature(task));
    added++;
  }
  if (added) saveTasks();
  renderHome();
  return {added, skipped};
}
function parseCSV(input) {
  // Quoted CSV parser: handles UTF-8 BOM, commas and newlines inside quoted cells.
  const text = input.replace(/^\ufeff/, '');
  let inQuotes = false, cell = '', row = [], rows = [];
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (inQuotes && text[i + 1] === '"') { cell += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      row.push(cell); cell = '';
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(value => value.trim() !== '')) rows.push(row);
      row = [];
    } else cell += char;
  }
  if (inQuotes) throw new Error('CSV 引号未正确关闭。');
  row.push(cell);
  if (row.some(value => value.trim() !== '')) rows.push(row);
  if (!rows.length) return [];
  const headers = rows.shift().map(value => value.trim().toLowerCase());
  const field = (row, ...names) => {
    for (const name of names) {
      const index = headers.indexOf(name.toLowerCase());
      if (index >= 0) return (row[index] || '').trim();
    }
    return '';
  };
  if (!headers.some(v => ['name','作业名称'].includes(v)) || !headers.some(v => ['deadline','截止时间'].includes(v))) {
    throw new Error('CSV 第一行需要包含 name、deadline（或者 作业名称、截止时间）。');
  }
  return rows.map(row => ({
    platform: field(row, 'platform', '平台') || '其他',
    course: field(row, 'course', '课程'),
    name: field(row, 'name', '作业名称'),
    deadline: field(row, 'deadline', '截止时间'),
    done: ['true','1','yes','是'].includes(field(row, 'done', '已完成').toLowerCase())
  }));
}
async function fileSelected(event, type) {
  const input = event.currentTarget;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { showToast('文件过大：请选择 5MB 以下的作业数据文件。'); return; }
  try {
    const text = await file.text();
    let data;
    if (type === 'json') {
      const payload = JSON.parse(text.replace(/^\ufeff/, ''));
      data = Array.isArray(payload) ? payload : payload.tasks;
      if (!Array.isArray(data)) throw new Error('JSON 须为作业列表，或包含 tasks 列表。');
    } else data = parseCSV(text);
    const result = importRecords(data);
    showToast(`导入完成：新增 ${result.added} 项，跳过重复或无效记录 ${result.skipped} 项。`);
  } catch (error) { showToast(`导入失败：${error.message}`); }
}
function escapeCSV(value) { return `"${String(value ?? '').replace(/"/g, '""')}"`; }
function exportCSV() {
  const headers = ['platform','course','name','deadline','done'];
  const rows = [headers.join(',')];
  for (const task of state.tasks) rows.push(headers.map(key => escapeCSV(task[key])).join(','));
  download('assignments_export.csv', '\ufeff' + rows.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
  showToast('CSV 已下载。');
}
function exportJSON() {
  download('assignments.json', JSON.stringify(state.tasks, null, 2), 'application/json;charset=utf-8');
  showToast('JSON 已下载，可备份或导入 Python 版本。');
}
function escapeICS(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}
function utcStamp(date) {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}
function foldICS(line) {
  // Fold at 75 UTF-8 octets, keeping Unicode code points intact.
  const result = [];
  const encoder = new TextEncoder();
  let current = '', size = 0;
  for (const c of line) {
    const length = encoder.encode(c).length;
    if (size + length > 75) { result.push(current); current = ' '; size = 1; }
    current += c; size += length;
  }
  result.push(current);
  return result.join('\r\n');
}
function buildICS(tasks) {
  const now = new Date();
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Assignment Reminder PWA//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const task of tasks) {
    const due = fromDeadline(task.deadline);
    if (task.done || due <= now) continue;
    lines.push('BEGIN:VEVENT', `UID:${task.id.replace(/[^\w-]/g, '_')}@assignment-reminder.local`,
      `DTSTAMP:${utcStamp(now)}`, `DTSTART:${utcStamp(due)}`,
      `DTEND:${utcStamp(new Date(due.getTime() + 15 * 60000))}`,
      `SUMMARY:${escapeICS('作业截止：' + task.course + ' - ' + task.name)}`,
      `DESCRIPTION:${escapeICS('平台：' + task.platform + '\n截止前请提交作业。')}`);
    for (const trigger of ['-P3D', '-P1D', '-PT3H']) {
      lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:作业即将截止', `TRIGGER:${trigger}`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldICS).join('\r\n') + '\r\n';
}
function exportICS() {
  const now = new Date();
  const upcoming = state.tasks.filter(task => !task.done && fromDeadline(task.deadline) > now);
  if (!upcoming.length) { showToast('没有尚未完成、且未截止的作业可导出。'); return; }
  download('assignment_deadlines.ics', buildICS(upcoming), 'text/calendar;charset=utf-8');
  showToast(`已导出 ${upcoming.length} 项。请从 iPhone 的“邮件”打开 .ics 附件，或在 Mac 日历中导入，并确认提醒已开启。`);
}
function addDemo() {
  const now = new Date();
  const sample = [
    ['中国大学MOOC','程序设计基础','第九周 Python 练习', 19, false],
    ['超星学习通','行为金融','小组讨论报告', 44, false],
    ['超星学习通','宏观经济学','第六章课后习题', 48, false],
    ['中国大学MOOC','概率论','第五章练习', -27, true],
    ['其他','程序设计基础','课程大作业汇报', 48, false]
  ].map(([platform, course, name, offset, done]) => {
    const end = new Date(now.getTime() + offset * 3600000);
    return {id: idValue(), platform, course, name, deadline: datetimeString(end), done};
  });
  const result = importRecords(sample);
  showToast(`已添加 ${result.added} 条演示作业。`);
  switchView('home');
}
function handleAction(action, id) {
  if (action === 'add') { openEditor(); return; }
  if (action === 'close-dialog') { $('task-dialog').close(); return; }
  if (action === 'edit') { const task = state.tasks.find(t => t.id === id); if (task) openEditor(task); return; }
  if (action === 'toggle') {
    const task = state.tasks.find(t => t.id === id);
    if (task) { task.done = !task.done; saveTasks(); renderHome(); }
    return;
  }
  if (action === 'delete') {
    const task = state.tasks.find(t => t.id === id);
    if (task && confirm(`确认删除“${task.name}”？`)) {
      state.tasks = state.tasks.filter(t => t.id !== id);
      saveTasks(); renderHome(); showToast('作业已删除');
    }
    return;
  }
  if (action === 'import-json') $('json-file').click();
  if (action === 'import-csv') $('csv-file').click();
  if (action === 'export-json') exportJSON();
  if (action === 'export-csv') exportCSV();
  if (action === 'export-ics') exportICS();
  if (action === 'demo') addDemo();
}
function init() {
  loadTasks();
  document.addEventListener('click', event => {
    const action = event.target.closest('[data-action]');
    if (action) { handleAction(action.dataset.action, action.dataset.id); return; }
    const nav = event.target.closest('[data-view]');
    if (nav) { switchView(nav.dataset.view); return; }
    const filter = event.target.closest('[data-filter]');
    if (filter) { state.filter = filter.dataset.filter; renderHome(); return; }
    const day = event.target.closest('[data-caldate]');
    if (day) { state.selectedDay = Number(day.dataset.caldate); renderCalendar(); }
  });
  $('task-form').addEventListener('submit', submitTask);
  $('search-box').addEventListener('input', event => { state.search = event.target.value.toLowerCase().trim(); renderHome(); });
  $('json-file').addEventListener('change', event => fileSelected(event, 'json'));
  $('csv-file').addEventListener('change', event => fileSelected(event, 'csv'));
  $('prev-month').addEventListener('click', () => {
    const d = new Date(state.year, state.month - 1, 1);
    state.year = d.getFullYear(); state.month = d.getMonth(); state.selectedDay = 1; renderCalendar();
  });
  $('next-month').addEventListener('click', () => {
    const d = new Date(state.year, state.month + 1, 1);
    state.year = d.getFullYear(); state.month = d.getMonth(); state.selectedDay = 1; renderCalendar();
  });
  state.selectedDay = new Date().getDate();
  switchView('home');
  window.setInterval(() => { if (state.view === 'home') renderHome(); else if (state.view === 'calendar') renderCalendar(); }, 30000);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(err => console.warn('Offline caching unavailable:', err)));
  }
}
init();
