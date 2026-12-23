const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const TIMELINE_START_HOUR = 8;
const TIMELINE_END_HOUR = 22;
const HOUR_HEIGHT = 44;

const CSS_VAR_MAP = {
  bg: '--bg',
  surface: '--surface',
  card: '--card',
  border: '--border',
  accent: '--accent',
  accentSoft: '--accent-soft',
  headerBg: '--header-bg',
  headerText: '--header-text',
  text: '--text',
  muted: '--muted'
};

const DEFAULT_CUSTOM_THEMES = [
  {
    id: 'preset_lavender',
    name: '라벤더',
    colors: {
      bg: '#faf7ff',
      surface: '#ffffff',
      card: '#f1e8ff',
      border: '#dcc9f7',
      accent: '#8f63d2',
      accentSoft: '#e9ddfc',
      headerBg: '#f3ebff',
      headerText: '#3e2d5c',
      text: '#3e2d5c',
      muted: '#8b79a8'
    }
  },
  {
    id: 'preset_sky',
    name: '소다스카이',
    colors: {
      bg: '#f5fbff',
      surface: '#ffffff',
      card: '#e3f3ff',
      border: '#bddff7',
      accent: '#4a96d6',
      accentSoft: '#d6ecff',
      headerBg: '#e5f4ff',
      headerText: '#233f59',
      text: '#233f59',
      muted: '#6e8ca6'
    }
  },
  {
    id: 'preset_dark',
    name: '다크모카',
    colors: {
      bg: '#231f24',
      surface: '#2e2930',
      card: '#3a333d',
      border: '#504654',
      accent: '#e38ca9',
      accentSoft: '#4a3642',
      headerBg: '#2b252d',
      headerText: '#f5edf0',
      text: '#f5edf0',
      muted: '#b3a3ad'
    }
  }
];

const DEFAULT_STICKER_SVG = `
<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <circle cx="28" cy="26" r="14" fill="#fff" stroke="#5a424a" stroke-width="4"/>
  <circle cx="72" cy="26" r="14" fill="#fff" stroke="#5a424a" stroke-width="4"/>
  <circle cx="28" cy="26" r="7" fill="#ffd1dc"/>
  <circle cx="72" cy="26" r="7" fill="#ffd1dc"/>
  <ellipse cx="50" cy="58" rx="34" ry="30" fill="#fff" stroke="#5a424a" stroke-width="4"/>
  <circle cx="38" cy="54" r="3.5" fill="#5a424a"/>
  <circle cx="62" cy="54" r="3.5" fill="#5a424a"/>
  <ellipse cx="30" cy="61" rx="5.5" ry="3.2" fill="#ffb3c6"/>
  <ellipse cx="70" cy="61" rx="5.5" ry="3.2" fill="#ffb3c6"/>
  <path d="M44 61 Q50 67 56 61" fill="none" stroke="#5a424a" stroke-width="3" stroke-linecap="round"/>
</svg>`;

const DEFAULT_AVATAR_SVG = DEFAULT_STICKER_SVG;

function hexToRgb(hex) {
  const clean = (hex || '#ffffff').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function mixHex(hexA, hexB, weightB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const wA = 1 - weightB;
  return rgbToHex(a.r * wA + b.r * weightB, a.g * wA + b.g * weightB, a.b * wA + b.b * weightB);
}

function getLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function derivePaletteFromSimple(accent, bg, text) {
  const isDark = getLuminance(bg) < 0.45;
  return {
    bg,
    surface: isDark ? mixHex(bg, '#ffffff', 0.08) : '#ffffff',
    card: mixHex(bg, accent, isDark ? 0.18 : 0.12),
    border: mixHex(bg, accent, isDark ? 0.34 : 0.28),
    accent,
    accentSoft: mixHex(bg, accent, isDark ? 0.26 : 0.18),
    headerBg: mixHex(bg, accent, isDark ? 0.14 : 0.10),
    headerText: text,
    text,
    muted: mixHex(text, bg, 0.48)
  };
}

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatKoreanDate(key) {
  const dt = parseDateKey(key);
  return `${dt.getMonth() + 1}월 ${dt.getDate()}일 (${WEEKDAYS[dt.getDay()]})`;
}

function formatShortDate(key) {
  const dt = parseDateKey(key);
  return `${dt.getMonth() + 1}/${dt.getDate()} (${WEEKDAYS[dt.getDay()]})`;
}

function addDays(key, delta) {
  const dt = parseDateKey(key);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

function timeToMinutes(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function addMinutesToHHMM(hhmm, deltaMin) {
  const base = timeToMinutes(hhmm);
  if (base === null) return '10:00';
  const clamped = Math.max(0, Math.min(23 * 60 + 59, base + deltaMin));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function calcDDayDiff(targetKey) {
  const today = parseDateKey(toDateKey(new Date()));
  const target = parseDateKey(targetKey);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function formatDDay(diff) {
  if (diff === 0) return 'D-Day';
  return diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`;
}

const defaultState = {
  settings: {
    theme: 'chiikawa',
    activeCustomThemeId: null,
    draftCustomColors: structuredClone(DEFAULT_CUSTOM_THEMES[0].colors),
    charName: '치이카와',
    charQuote: '작은 일도 해낸 거야, 대단해! ★',
    rightCardMode: 'countdown',
    targetLabel: '목표 시간까지',
    targetTime: '18:00',
    pinned: true,
    compactMode: false,
    topCollapsed: false,
    noteStyle: 'plain',
    opacity: 100,
    hideToTray: true,
    gcalAutoSync: true
  },
  customThemes: structuredClone(DEFAULT_CUSTOM_THEMES),
  motto: '나는 할 수 있다..!',
  quickMemo: '중요한 일정을 여기에 적어두세요.',
  freeMemo: '자유 메모장입니다.\n오늘 떠오른 아이디어를 적어보세요.',
  dailyMemos: {},
  todos: {},
  repeatRules: [],
  ddays: [
    { id: 'd1', title: '크리스마스', date: `${new Date().getFullYear()}-12-25`, pinned: true }
  ]
};

let state = structuredClone(defaultState);
let currentDateKey = toDateKey(new Date());
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let selectedCalKey = currentDateKey;
let calSubView = 'month'; // 'month' | 'timeline'
let compactTab = 'all'; // 'all' | 'memo' | 'calc'
let memoMode = 'free';
let ddayTabMode = 'upcoming';
let editingTodoId = null;
let colorEditMode = 'simple';
let saveTimer = null;

// Google Calendar MCP 상태
let gcalStatus = { connected: false, hasCredentials: false, clientId: '', hasClientSecret: false };
let gcalMonthCache = {};
let gcalLastSyncAt = 0;
let gcalLastSyncText = '';
let isSyncingGcal = false;
let isWindowVisible = true;
let confirmingDeleteEventId = null;
let gcalAutoSyncTimer = null;

const calc = { current: '0', prev: null, op: null, resetNext: false };

function scheduleSave() {
  clearTimeout(saveTimer);
  const statusEl = document.getElementById('save-status');
  if (statusEl) statusEl.textContent = '● 저장 중...';
  saveTimer = setTimeout(async () => {
    const res = await window.deskAPI.saveData(state);
    if (res.ok && statusEl) {
      statusEl.textContent = `● 저장됨 · ${res.savedAt}`;
    }
  }, 250);
}

function setCurrentDate(newKey) {
  if (!newKey || !/^\d{4}-\d{2}-\d{2}$/.test(newKey)) return;
  currentDateKey = newKey;
  editingTodoId = null;
  renderTodos();
  renderMemo();
  renderCompactView();
  if (gcalStatus.connected) {
    const [y, m] = newKey.split('-').map(Number);
    if (!gcalMonthCache[getMonthKey(y, m - 1)]) {
      syncGoogleCalendar({ silent: true, year: y, month: m - 1 });
    }
  }
}

function ensureRepeatingTodos(dateKey) {
  if (!state.todos[dateKey]) state.todos[dateKey] = [];
  const list = state.todos[dateKey];
  const dayOfWeek = parseDateKey(dateKey).getDay();

  state.repeatRules.forEach((rule) => {
    if (dateKey < rule.createdDate) return;
    const match = rule.repeat === 'daily' || (rule.repeat === 'weekly' && rule.weekday === dayOfWeek);
    if (!match) return;
    const exists = list.some((t) => t.ruleId === rule.id);
    if (!exists) {
      list.push({
        id: `${rule.id}_${dateKey}`,
        ruleId: rule.id,
        text: rule.text,
        done: false,
        repeat: rule.repeat
      });
    }
  });
}

async function refreshImages() {
  const imgs = await window.deskAPI.getImages();
  const stickerBox = document.getElementById('sticker-box');
  const avatarBox = document.getElementById('avatar-box');

  stickerBox.innerHTML = imgs.sticker
    ? `<img src="${imgs.sticker}" alt="sticker" />`
    : DEFAULT_STICKER_SVG;
  avatarBox.innerHTML = imgs.avatar
    ? `<img src="${imgs.avatar}" alt="avatar" />`
    : DEFAULT_AVATAR_SVG;
}

function sortDDays(items) {
  return [...items].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) {
      return a.pinned ? -1 : 1;
    }
    const diffA = calcDDayDiff(a.date);
    const diffB = calcDDayDiff(b.date);

    const isPastA = diffA < 0;
    const isPastB = diffB < 0;
    if (isPastA !== isPastB) return isPastA ? 1 : -1;

    return Math.abs(diffA) - Math.abs(diffB);
  });
}

function renderSummaryCards() {
  const pinnedDDays = sortDDays(state.ddays.filter((d) => d.pinned));

  const summaryWrap = document.getElementById('summary-cards');
  const ddayCardWrap = document.getElementById('card-dday-wrap');
  const ddayBody = document.getElementById('card-dday-body');

  if (pinnedDDays.length === 0) {
    ddayCardWrap.classList.add('hidden');
    summaryWrap.classList.add('single-card');
  } else {
    ddayCardWrap.classList.remove('hidden');
    summaryWrap.classList.remove('single-card');
    ddayBody.innerHTML = '';

    if (pinnedDDays.length === 1) {
      const only = pinnedDDays[0];
      const label = document.createElement('div');
      label.className = 'mini-label';
      label.textContent = only.title;
      const val = document.createElement('div');
      val.className = 'mini-value';
      val.textContent = formatDDay(calcDDayDiff(only.date));
      ddayBody.append(label, val);
    } else {
      const listEl = document.createElement('div');
      listEl.className = 'dday-mini-list';
      pinnedDDays.forEach((d) => {
        const row = document.createElement('div');
        row.className = 'dday-mini-row';
        const titleEl = document.createElement('span');
        titleEl.className = 'dday-mini-title';
        titleEl.textContent = d.title;
        const valEl = document.createElement('span');
        valEl.className = 'dday-mini-val';
        valEl.textContent = formatDDay(calcDDayDiff(d.date));
        row.append(titleEl, valEl);
        listEl.appendChild(row);
      });
      ddayBody.appendChild(listEl);
    }
  }

  const mode = state.settings.rightCardMode;
  const labelEl = document.getElementById('card-right-label');
  const contentEl = document.getElementById('card-right-content');
  const quickMemoEl = document.getElementById('card-quick-memo');

  if (mode === 'quickmemo') {
    labelEl.textContent = '고정 메모';
    contentEl.classList.add('hidden');
    quickMemoEl.classList.remove('hidden');
    if (document.activeElement !== quickMemoEl) quickMemoEl.value = state.quickMemo;
  } else {
    labelEl.textContent = state.settings.targetLabel || '목표 시간까지';
    contentEl.classList.remove('hidden');
    quickMemoEl.classList.add('hidden');
    const [th, tm] = (state.settings.targetTime || '18:00').split(':').map(Number);
    const now = new Date();
    const target = new Date();
    target.setHours(th, tm, 0, 0);
    const diffMin = Math.ceil((target - now) / 60000);
    if (diffMin <= 0) {
      contentEl.textContent = '목표 시각 달성! 🎉';
    } else {
      const h = Math.floor(diffMin / 60);
      const m = diffMin % 60;
      contentEl.textContent = h > 0 ? `${h}시간 ${m}분 남음` : `${m}분 남음`;
    }
  }
}

function applyTopCollapsed() {
  const topEl = document.getElementById('todo-top-collapsible');
  if (topEl) topEl.classList.toggle('collapsed', Boolean(state.settings.topCollapsed));
}

function renderWeekStrip() {
  const dt = parseDateKey(currentDateKey);
  document.getElementById('todo-month-label').textContent = `${dt.getFullYear()}년 ${dt.getMonth() + 1}월`;

  // 월요일 시작 주간 계산
  const dow = dt.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const mondayKey = addDays(currentDateKey, mondayOffset);
  const todayKey = toDateKey(new Date());

  const grid = document.getElementById('todo-week-grid');
  grid.innerHTML = '';

  for (let i = 0; i < 7; i++) {
    const key = addDays(mondayKey, i);
    const dObj = parseDateKey(key);
    const wd = dObj.getDay();

    const btn = document.createElement('button');
    btn.className = 'week-day-btn';
    if (wd === 0) btn.classList.add('sun');
    if (wd === 6) btn.classList.add('sat');
    if (key === todayKey) btn.classList.add('today');
    if (key === currentDateKey) btn.classList.add('selected');

    const hasTodo = (state.todos[key] || []).length > 0;
    const hasDDay = state.ddays.some((item) => item.date === key);
    const hasGcal = gcalStatus.connected && getEventsForDate(key).length > 0;

    btn.innerHTML = `
      <span class="wd-name">${WEEKDAYS[wd]}</span>
      <span class="wd-num">${dObj.getDate()}</span>
      <div class="wd-dots">
        ${hasTodo ? '<span class="dot todo"></span>' : ''}
        ${hasDDay ? '<span class="dot dday"></span>' : ''}
        ${hasGcal ? '<span class="dot gcal"></span>' : ''}
      </div>
    `;
    btn.onclick = () => setCurrentDate(key);
    grid.appendChild(btn);
  }
}

function commitTodoEdit(item, rawText) {
  const nextText = rawText.trim();
  if (!nextText) {
    editingTodoId = null;
    renderTodos();
    return;
  }

  if (item.ruleId) {
    const rule = state.repeatRules.find((r) => r.id === item.ruleId);
    if (rule) rule.text = nextText;
    Object.values(state.todos).forEach((dayList) => {
      dayList.forEach((t) => {
        if (t.ruleId === item.ruleId) t.text = nextText;
      });
    });
  } else {
    item.text = nextText;
  }

  editingTodoId = null;
  renderTodos();
  renderCalendar();
  renderCompactView();
  scheduleSave();
}

function deleteTodoItem(dateKey, item) {
  if (item.ruleId) {
    state.repeatRules = state.repeatRules.filter((r) => r.id !== item.ruleId);
    Object.keys(state.todos).forEach((k) => {
      state.todos[k] = (state.todos[k] || []).filter((t) => t.ruleId !== item.ruleId);
      if (state.todos[k].length === 0) delete state.todos[k];
    });
  } else {
    state.todos[dateKey] = (state.todos[dateKey] || []).filter((t) => t.id !== item.id);
    if (state.todos[dateKey].length === 0) delete state.todos[dateKey];
  }
  renderTodos();
  renderCalendar();
  renderCompactView();
  scheduleSave();
}

function renderTodoGoogleEvents() {
  const box = document.getElementById('todo-gcal-box');
  const listEl = document.getElementById('todo-gcal-list');
  if (!box || !listEl) return;

  if (!gcalStatus.connected) {
    box.classList.add('hidden');
    listEl.innerHTML = '';
    return;
  }

  const events = getEventsForDate(currentDateKey);
  if (!events.length) {
    box.classList.add('hidden');
    listEl.innerHTML = '';
    return;
  }

  box.classList.remove('hidden');
  listEl.innerHTML = '';

  events.forEach((ev) => {
    const row = document.createElement('div');
    row.className = 'gcal-event-row';

    const info = document.createElement('div');
    info.className = 'gcal-event-info';

    const badge = document.createElement('span');
    badge.className = 'gcal-badge';
    if (ev.allDay) {
      badge.textContent = '종일';
    } else if (ev.startTime && ev.endTime && ev.startDate === ev.endDate) {
      badge.textContent = `${ev.startTime}~${ev.endTime}`;
    } else {
      badge.textContent = ev.startTime || '시간';
    }

    const title = document.createElement('span');
    title.className = 'gcal-event-title';
    title.textContent = ev.summary;
    title.title = ev.location ? `${ev.summary} (${ev.location})` : ev.summary;

    info.append(badge, title);
    row.appendChild(info);
    listEl.appendChild(row);
  });
}

function renderTodos() {
  ensureRepeatingTodos(currentDateKey);
  const list = state.todos[currentDateKey] || [];
  const todayKey = toDateKey(new Date());

  renderWeekStrip();
  document.getElementById('todo-date-label').textContent = formatKoreanDate(currentDateKey);
  document.getElementById('todo-today-badge').classList.toggle('hidden', currentDateKey !== todayKey);

  renderTodoGoogleEvents();

  const doneCount = list.filter((t) => t.done).length;
  document.getElementById('todo-progress-text').textContent = `${list.length}개 중 ${doneCount}개 완료`;
  const pct = list.length ? Math.round((doneCount / list.length) * 100) : 0;
  document.getElementById('todo-progress-fill').style.width = `${pct}%`;

  const ul = document.getElementById('todo-list');
  ul.innerHTML = '';

  if (!list.length) {
    ul.innerHTML = '<li class="empty-msg">등록된 할 일이 없습니다. 아래에서 추가해 보세요!</li>';
    return;
  }

  list.forEach((item) => {
    const li = document.createElement('li');
    li.className = `todo-item ${item.done ? 'done' : ''}`;
    const repeatLabel = item.repeat === 'daily' ? '매일' : item.repeat === 'weekly' ? '매주' : '';
    const timeLabel = item.startTime
      ? (item.endTime ? `${item.startTime}~${item.endTime}` : item.startTime)
      : '';

    if (editingTodoId === item.id) {
      const checkBtn = document.createElement('button');
      checkBtn.className = 'todo-check';
      checkBtn.textContent = item.done ? '★' : '';
      checkBtn.disabled = true;

      const editInput = document.createElement('input');
      editInput.type = 'text';
      editInput.className = 'todo-edit-input';
      editInput.value = item.text;
      editInput.placeholder = item.ruleId ? '반복 할 일 전체 수정' : '할 일 수정';

      const actions = document.createElement('div');
      actions.className = 'item-actions';

      const saveBtn = document.createElement('button');
      saveBtn.className = 'mini-act save-act';
      saveBtn.title = '저장 (Enter)';
      saveBtn.textContent = '✓';
      saveBtn.onclick = () => commitTodoEdit(item, editInput.value);

      const cancelBtn = document.createElement('button');
      cancelBtn.className = 'mini-act';
      cancelBtn.title = '취소 (Esc)';
      cancelBtn.textContent = '✕';
      cancelBtn.onclick = () => {
        editingTodoId = null;
        renderTodos();
      };

      editInput.addEventListener('keydown', (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          commitTodoEdit(item, editInput.value);
        } else if (e.key === 'Escape') {
          editingTodoId = null;
          renderTodos();
        }
      });

      actions.append(saveBtn, cancelBtn);
      li.append(checkBtn, editInput);
      if (repeatLabel) {
        const pill = document.createElement('span');
        pill.className = 'repeat-pill';
        pill.textContent = repeatLabel;
        li.appendChild(pill);
      }
      li.appendChild(actions);
      ul.appendChild(li);

      setTimeout(() => {
        editInput.focus();
        editInput.setSelectionRange(editInput.value.length, editInput.value.length);
      }, 0);
      return;
    }

    li.innerHTML = `
      <button class="todo-check">${item.done ? '★' : ''}</button>
      <span class="todo-text"></span>
      ${timeLabel ? `<span class="todo-time-pill">${timeLabel}</span>` : ''}
      ${repeatLabel ? `<span class="repeat-pill">${repeatLabel}</span>` : ''}
      <div class="item-actions">
        <button class="mini-act act-next" title="내일로 미루기">»</button>
        <button class="mini-act act-edit" title="수정">✎</button>
        <button class="mini-act act-del" title="${item.ruleId ? '반복 할 일 전체 삭제' : '삭제'}">🗑</button>
      </div>
    `;
    li.querySelector('.todo-text').textContent = item.text;

    li.querySelector('.todo-check').onclick = () => {
      item.done = !item.done;
      renderTodos();
      renderCalendar();
      renderCompactView();
      scheduleSave();
    };

    li.querySelector('.act-next').onclick = () => {
      const tomorrow = addDays(currentDateKey, 1);
      if (!state.todos[tomorrow]) state.todos[tomorrow] = [];
      state.todos[tomorrow].push({
        id: `t_${Date.now()}`,
        text: item.text,
        done: false,
        repeat: 'once',
        ...(item.startTime ? { startTime: item.startTime, endTime: item.endTime, location: item.location } : {})
      });
      state.todos[currentDateKey] = list.filter((t) => t.id !== item.id);
      renderTodos();
      renderCalendar();
      renderCompactView();
      scheduleSave();
    };

    li.querySelector('.act-edit').onclick = () => {
      editingTodoId = item.id;
      renderTodos();
    };

    li.querySelector('.act-del').onclick = () => deleteTodoItem(currentDateKey, item);

    ul.appendChild(li);
  });
}

/* ==================== 컴팩트 미니 모드 ==================== */
async function setCompactMode(nextVal, { fromTray = false } = {}) {
  const desired = Boolean(nextVal);
  state.settings.compactMode = fromTray ? desired : await window.deskAPI.setCompact(desired);
  applyCompactModeUI();
  scheduleSave();
}

function applyCompactModeUI() {
  const isCompact = Boolean(state.settings.compactMode);
  document.body.classList.toggle('compact-mode', isCompact);
  document.getElementById('compact-view').classList.toggle('hidden', !isCompact);
  document.getElementById('btn-compact').classList.toggle('active', isCompact);
  document.getElementById('btn-compact-pin').classList.toggle('active', Boolean(state.settings.pinned));
  const setCompactEl = document.getElementById('set-compact');
  if (setCompactEl) setCompactEl.checked = isCompact;
  if (isCompact) renderCompactView();
}

function switchCompactTab(tab) {
  compactTab = tab;
  document.querySelectorAll('.compact-tab-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.ctab === tab);
  });
  document.querySelectorAll('.compact-panel').forEach((p) => {
    p.classList.toggle('active', p.id === `ctab-${tab}`);
  });
  renderCompactView();
}

function renderCompactView() {
  document.getElementById('compact-date-label').textContent = formatShortDate(currentDateKey);
  document.getElementById('btn-compact-pin').classList.toggle('active', Boolean(state.settings.pinned));

  const pinnedDDays = sortDDays(state.ddays.filter((d) => d.pinned));
  const pillEl = document.getElementById('compact-dday-pill');
  if (pinnedDDays.length > 0) {
    pillEl.textContent = `${pinnedDDays[0].title} ${formatDDay(calcDDayDiff(pinnedDDays[0].date))}`;
    pillEl.classList.remove('hidden');
  } else {
    pillEl.classList.add('hidden');
  }

  // 구글 일정
  const gcalWrap = document.getElementById('compact-gcal-wrap');
  const gcalList = document.getElementById('compact-gcal-list');
  const dayEvents = gcalStatus.connected ? getEventsForDate(currentDateKey) : [];
  if (dayEvents.length) {
    gcalWrap.classList.remove('hidden');
    gcalList.innerHTML = '';
    dayEvents.forEach((ev) => {
      const row = document.createElement('div');
      row.className = 'gcal-event-row';
      const info = document.createElement('div');
      info.className = 'gcal-event-info';
      const badge = document.createElement('span');
      badge.className = 'gcal-badge';
      badge.textContent = ev.allDay ? '종일' : (ev.startTime || '시간');
      const title = document.createElement('span');
      title.className = 'gcal-event-title';
      title.textContent = ev.summary;
      info.append(badge, title);
      row.appendChild(info);
      gcalList.appendChild(row);
    });
  } else {
    gcalWrap.classList.add('hidden');
    gcalList.innerHTML = '';
  }

  // 할 일 목록
  ensureRepeatingTodos(currentDateKey);
  const list = state.todos[currentDateKey] || [];
  const doneCount = list.filter((t) => t.done).length;
  document.getElementById('compact-todo-progress').textContent = `${list.length}개 중 ${doneCount}개 완료`;

  const ul = document.getElementById('compact-todo-list');
  ul.innerHTML = '';
  if (!list.length) {
    ul.innerHTML = '<li class="empty-msg">할 일이 없습니다.</li>';
  } else {
    list.forEach((item) => {
      const li = document.createElement('li');
      li.className = `todo-item ${item.done ? 'done' : ''}`;
      li.innerHTML = `
        <button class="todo-check">${item.done ? '★' : ''}</button>
        <span class="todo-text"></span>
        <button class="mini-act act-del" title="삭제">🗑</button>
      `;
      li.querySelector('.todo-text').textContent = item.text;
      li.querySelector('.todo-check').onclick = () => {
        item.done = !item.done;
        renderTodos();
        renderCalendar();
        renderCompactView();
        scheduleSave();
      };
      li.querySelector('.act-del').onclick = () => deleteTodoItem(currentDateKey, item);
      ul.appendChild(li);
    });
  }

  // 퀵 메모 & 컴팩트 메모
  const qm = document.getElementById('compact-quick-memo');
  if (document.activeElement !== qm) qm.value = state.quickMemo || '';

  const isDaily = memoMode === 'daily';
  document.getElementById('btn-cmemo-free').classList.toggle('active', !isDaily);
  document.getElementById('btn-cmemo-daily').classList.toggle('active', isDaily);
  const cmTa = document.getElementById('compact-memo-textarea');
  const nextVal = isDaily ? (state.dailyMemos[currentDateKey] || '') : state.freeMemo;
  if (document.activeElement !== cmTa && cmTa.value !== nextVal) cmTa.value = nextVal;
  document.getElementById('cmemo-char-count').textContent = `${(nextVal || '').length}자`;
}

/* ==================== 구글 캘린더 MCP ==================== */
function getMonthKey(year, month) {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

function getEventsForMonth(year, month) {
  return gcalMonthCache[getMonthKey(year, month)] || [];
}

function getEventsForDate(dateKey) {
  const [y, m] = dateKey.split('-').map(Number);
  const events = getEventsForMonth(y, m - 1);
  return events.filter((ev) => ev.startDate <= dateKey && dateKey <= ev.endDate);
}

function setGcalFeedback(msg, isOk = false) {
  const el = document.getElementById('gcal-settings-msg');
  if (!el) return;
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
    return;
  }
  el.textContent = msg;
  el.classList.toggle('ok', isOk);
  el.classList.remove('hidden');
}

function updateGcalSettingsUI() {
  const statusEl = document.getElementById('gcal-status-text');
  const loginBtn = document.getElementById('btn-gcal-login');
  const logoutBtn = document.getElementById('btn-gcal-logout');
  const syncBtn = document.getElementById('btn-gcal-sync-now');
  const idInput = document.getElementById('set-gcal-client-id');
  const secretInput = document.getElementById('set-gcal-client-secret');

  if (gcalStatus.connected) {
    statusEl.textContent = gcalLastSyncText
      ? `● 연결됨 · 최근 동기화 ${gcalLastSyncText}`
      : '● 구글 캘린더 연결됨';
    statusEl.classList.add('connected');
    loginBtn.textContent = '다시 로그인';
    logoutBtn.classList.remove('hidden');
    syncBtn.classList.remove('hidden');
  } else {
    statusEl.textContent = '○ 연결 안 됨 (Client ID 입력 후 로그인)';
    statusEl.classList.remove('connected');
    loginBtn.textContent = '구글 로그인 연결';
    logoutBtn.classList.add('hidden');
    syncBtn.classList.add('hidden');
  }

  if (document.activeElement !== idInput && gcalStatus.clientId) {
    idInput.value = gcalStatus.clientId;
  }
  if (gcalStatus.hasClientSecret && !secretInput.value) {
    secretInput.placeholder = '저장됨 (변경 시에만 새로 입력)';
  }
  document.getElementById('set-gcal-autosync').checked = Boolean(state.settings.gcalAutoSync);
}

async function syncGoogleCalendar({ silent = false, year = calYear, month = calMonth } = {}) {
  if (!gcalStatus.connected || isSyncingGcal) return;
  isSyncingGcal = true;

  const syncBtn = document.getElementById('btn-cal-sync');
  const metaEl = document.getElementById('cal-sync-meta');
  if (syncBtn) syncBtn.classList.add('syncing');
  if (metaEl && !silent) metaEl.textContent = '동기화 중...';

  try {
    const res = await window.deskAPI.gcalListEvents(year, month);
    if (!res.ok) {
      if (!silent) setGcalFeedback(res.error || '동기화에 실패했습니다.');
      if (metaEl) metaEl.textContent = '동기화 오류';
      return;
    }
    gcalMonthCache[getMonthKey(year, month)] = res.events || [];
    gcalLastSyncAt = Date.now();
    const now = new Date();
    gcalLastSyncText = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (!silent) setGcalFeedback('');
    updateGcalSettingsUI();
    renderCalendar();
    renderWeekStrip();
    renderTodoGoogleEvents();
    renderCompactView();
  } finally {
    isSyncingGcal = false;
    if (syncBtn) syncBtn.classList.remove('syncing');
  }
}

function startGcalAutoSyncLoop() {
  if (gcalAutoSyncTimer) clearInterval(gcalAutoSyncTimer);
  gcalAutoSyncTimer = setInterval(() => {
    if (!gcalStatus.connected) return;
    if (!state.settings.gcalAutoSync) return;
    if (!isWindowVisible || document.hidden) return;
    syncGoogleCalendar({ silent: true });
  }, 5 * 60 * 1000);
}

/* ==================== 달력 & 타임라인 ==================== */
function setCalendarSubView(mode) {
  calSubView = mode;
  document.getElementById('btn-cal-mode-month').classList.toggle('active', mode === 'month');
  document.getElementById('btn-cal-mode-timeline').classList.toggle('active', mode === 'timeline');
  document.getElementById('cal-month-view').classList.toggle('hidden', mode !== 'month');
  document.getElementById('cal-timeline-view').classList.toggle('hidden', mode !== 'timeline');
  renderCalendar();
}

function openTimedQuickForm(startHHMM = '10:00') {
  const form = document.getElementById('timeline-quick-form');
  form.classList.remove('hidden');
  document.getElementById('timed-start-input').value = startHHMM;
  document.getElementById('timed-end-input').value = addMinutesToHHMM(startHHMM, 60);
  const typeSelect = document.getElementById('timed-type-select');
  const gcalOpt = typeSelect.querySelector('option[value="gcal"]');
  if (gcalOpt) gcalOpt.disabled = !gcalStatus.connected;
  if (!gcalStatus.connected && typeSelect.value === 'gcal') {
    typeSelect.value = 'todo';
  }
  document.getElementById('timed-title-input').focus();
}

function renderCalendarTimeline() {
  document.getElementById('tl-date-label').textContent = formatKoreanDate(selectedCalKey);
  ensureRepeatingTodos(selectedCalKey);

  const dayTodos = state.todos[selectedCalKey] || [];
  const dayGcal = gcalStatus.connected ? getEventsForDate(selectedCalKey) : [];

  const untimedTodos = dayTodos.filter((t) => !t.startTime);
  const timedTodos = dayTodos.filter((t) => Boolean(t.startTime));
  const allDayGcal = dayGcal.filter((ev) => ev.allDay || !ev.startTime);
  const timedGcal = dayGcal.filter((ev) => !ev.allDay && Boolean(ev.startTime));

  // 상단 종일 일정 & 미지정 할 일 체크 트레이
  const tray = document.getElementById('timeline-untimed-tray');
  tray.innerHTML = '';

  allDayGcal.forEach((ev) => {
    const chip = document.createElement('span');
    chip.className = 'tl-untimed-chip gcal';
    chip.textContent = `종일 · ${ev.summary}`;
    tray.appendChild(chip);
  });

  untimedTodos.forEach((item) => {
    const btn = document.createElement('button');
    btn.className = `tl-untimed-chip todo ${item.done ? 'done' : ''}`;
    btn.title = '클릭하여 완료 체크';
    btn.textContent = `${item.done ? '☑' : '☐'} ${item.text}`;
    btn.onclick = () => {
      item.done = !item.done;
      renderTodos();
      renderCalendar();
      renderCompactView();
      scheduleSave();
    };
    tray.appendChild(btn);
  });

  tray.classList.toggle('hidden', tray.childElementCount === 0);

  // 08:00 ~ 22:00 시간표 그리드
  const grid = document.getElementById('timeline-grid');
  grid.innerHTML = '';
  const totalHours = TIMELINE_END_HOUR - TIMELINE_START_HOUR + 1;
  grid.style.height = `${totalHours * HOUR_HEIGHT}px`;

  for (let h = TIMELINE_START_HOUR; h <= TIMELINE_END_HOUR; h++) {
    const row = document.createElement('div');
    row.className = 'tl-hour-row';
    row.style.top = `${(h - TIMELINE_START_HOUR) * HOUR_HEIGHT}px`;
    const hhStr = `${String(h).padStart(2, '0')}:00`;
    row.innerHTML = `<span class="tl-hour-label">${hhStr}</span><div class="tl-hour-line"></div>`;
    row.onclick = () => openTimedQuickForm(hhStr);
    grid.appendChild(row);
  }

  // 오늘인 경우 현재 시각 선 표시
  if (selectedCalKey === toDateKey(new Date())) {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const minStart = TIMELINE_START_HOUR * 60;
    const maxEnd = (TIMELINE_END_HOUR + 1) * 60;
    if (nowMin >= minStart && nowMin <= maxEnd) {
      const nowLine = document.createElement('div');
      nowLine.className = 'tl-now-line';
      nowLine.style.top = `${((nowMin - minStart) / 60) * HOUR_HEIGHT}px`;
      grid.appendChild(nowLine);
    }
  }

  // 시간표 블록 구성 (구글 일정 + 시간 지정 할 일)
  const blocks = [];
  timedGcal.forEach((ev) => {
    const sMin = timeToMinutes(ev.startTime);
    const eMin = timeToMinutes(ev.endTime) || (sMin !== null ? sMin + 60 : null);
    if (sMin === null) return;
    blocks.push({
      kind: 'gcal',
      title: ev.summary,
      startTime: ev.startTime,
      endTime: ev.endTime || addMinutesToHHMM(ev.startTime, 60),
      location: ev.location || '',
      startMin: sMin,
      endMin: Math.max(sMin + 30, eMin)
    });
  });

  timedTodos.forEach((item) => {
    const sMin = timeToMinutes(item.startTime);
    const eMin = timeToMinutes(item.endTime) || (sMin !== null ? sMin + 60 : null);
    if (sMin === null) return;
    blocks.push({
      kind: 'todo',
      item,
      title: item.text,
      startTime: item.startTime,
      endTime: item.endTime || addMinutesToHHMM(item.startTime, 60),
      location: item.location || '',
      startMin: sMin,
      endMin: Math.max(sMin + 30, eMin)
    });
  });

  blocks.sort((a, b) => a.startMin - b.startMin);

  const minBound = TIMELINE_START_HOUR * 60;
  const maxBound = (TIMELINE_END_HOUR + 1) * 60;

  blocks.forEach((b, idx) => {
    const clampedStart = Math.max(minBound, Math.min(maxBound - 30, b.startMin));
    const clampedEnd = Math.max(clampedStart + 30, Math.min(maxBound, b.endMin));
    const topPx = ((clampedStart - minBound) / 60) * HOUR_HEIGHT;
    const heightPx = Math.max(26, ((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT - 2);

    // 간단한 겹침 오프셋 처리
    const overlapsPrev = idx > 0 && blocks[idx - 1].endMin > b.startMin;
    const el = document.createElement('div');
    el.className = `tl-event-block ${b.kind} ${b.kind === 'todo' && b.item.done ? 'done' : ''}`;
    el.style.top = `${topPx}px`;
    el.style.height = `${heightPx}px`;
    el.style.left = overlapsPrev ? '52%' : '44px';
    el.style.right = '6px';

    const head = document.createElement('div');
    head.className = 'tl-block-head';

    if (b.kind === 'todo') {
      const chk = document.createElement('button');
      chk.className = 'tl-block-check';
      chk.textContent = b.item.done ? '☑' : '☐';
      chk.title = '완료 체크';
      chk.onclick = (e) => {
        e.stopPropagation();
        b.item.done = !b.item.done;
        renderTodos();
        renderCalendar();
        renderCompactView();
        scheduleSave();
      };
      head.appendChild(chk);
    }

    const titleEl = document.createElement('span');
    titleEl.className = 'tl-block-title';
    titleEl.textContent = b.title;
    head.appendChild(titleEl);
    el.appendChild(head);

    if (heightPx >= 36) {
      const meta = document.createElement('div');
      meta.className = 'tl-block-meta';
      meta.textContent = b.location
        ? `${b.startTime}~${b.endTime} · ${b.location}`
        : `${b.startTime}~${b.endTime}`;
      el.appendChild(meta);
    }

    el.onclick = (e) => e.stopPropagation();
    grid.appendChild(el);
  });
}

function renderCalendar() {
  const metaEl = document.getElementById('cal-sync-meta');
  if (metaEl) {
    metaEl.textContent = gcalStatus.connected
      ? (gcalLastSyncText ? `구글 동기화 ${gcalLastSyncText}` : '구글 연결됨')
      : '';
  }

  if (calSubView === 'timeline') {
    renderCalendarTimeline();
    return;
  }

  document.getElementById('cal-month-label').textContent = `${calYear}년 ${calMonth + 1}월`;

  const grid = document.getElementById('cal-grid');
  grid.innerHTML = '';

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const lastDate = new Date(calYear, calMonth + 1, 0).getDate();
  const todayKey = toDateKey(new Date());
  const monthEvents = getEventsForMonth(calYear, calMonth);

  for (let i = 0; i < firstDay; i++) {
    const empty = document.createElement('div');
    empty.className = 'cal-cell empty';
    grid.appendChild(empty);
  }

  for (let d = 1; d <= lastDate; d++) {
    const key = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const cell = document.createElement('div');
    cell.className = 'cal-cell';
    if (key === todayKey) cell.classList.add('today');
    if (key === selectedCalKey) cell.classList.add('selected');

    const hasTodo = (state.todos[key] || []).length > 0;
    const hasDDay = state.ddays.some((item) => item.date === key);
    const hasGcal = monthEvents.some((ev) => ev.startDate <= key && key <= ev.endDate);

    cell.innerHTML = `
      <span>${d}</span>
      <div class="cal-dots">
        ${hasTodo ? '<span class="dot todo"></span>' : ''}
        ${hasDDay ? '<span class="dot dday"></span>' : ''}
        ${hasGcal ? '<span class="dot gcal"></span>' : ''}
      </div>
    `;
    cell.onclick = () => {
      selectedCalKey = key;
      confirmingDeleteEventId = null;
      renderCalendar();
    };
    grid.appendChild(cell);
  }

  document.getElementById('cal-selected-title').textContent = formatKoreanDate(selectedCalKey);

  // 구역 1: 구글 캘린더 일정
  const addBtn = document.getElementById('btn-gcal-toggle-add');
  const gcalList = document.getElementById('cal-gcal-list');
  gcalList.innerHTML = '';
  addBtn.classList.toggle('hidden', !gcalStatus.connected);

  if (!gcalStatus.connected) {
    const hint = document.createElement('div');
    hint.className = 'gcal-connect-hint';
    hint.innerHTML = '<span>구글 캘린더가 연결되지 않았습니다.</span>';
    const goBtn = document.createElement('button');
    goBtn.className = 'chip-btn';
    goBtn.textContent = '설정에서 연결';
    goBtn.onclick = () => switchTab('settings');
    hint.appendChild(goBtn);
    gcalList.appendChild(hint);
  } else {
    const dayGcalEvents = getEventsForDate(selectedCalKey);
    if (!dayGcalEvents.length) {
      gcalList.innerHTML = '<span class="progress-text">등록된 구글 일정이 없습니다.</span>';
    } else {
      dayGcalEvents.forEach((ev) => {
        const row = document.createElement('div');
        row.className = 'gcal-event-row';

        const info = document.createElement('div');
        info.className = 'gcal-event-info';

        const badge = document.createElement('span');
        badge.className = 'gcal-badge';
        badge.textContent = ev.allDay ? '종일' : (ev.startTime || '시간');

        const title = document.createElement('span');
        title.className = 'gcal-event-title';
        title.textContent = ev.summary;
        title.title = ev.location ? `${ev.summary} (${ev.location})` : ev.summary;
        info.append(badge, title);

        row.appendChild(info);

        if (confirmingDeleteEventId === ev.id) {
          const confirmWrap = document.createElement('div');
          confirmWrap.className = 'gcal-del-confirm';

          const yesBtn = document.createElement('button');
          yesBtn.className = 'gcal-del-yes';
          yesBtn.textContent = '삭제';
          yesBtn.onclick = async () => {
            yesBtn.disabled = true;
            yesBtn.textContent = '...';
            const res = await window.deskAPI.gcalDeleteEvent(ev.id);
            confirmingDeleteEventId = null;
            if (!res.ok) {
              setGcalFeedback(res.error || '일정 삭제 실패');
              renderCalendar();
              return;
            }
            await syncGoogleCalendar({ silent: true });
          };

          const noBtn = document.createElement('button');
          noBtn.className = 'mini-act';
          noBtn.textContent = '취소';
          noBtn.onclick = () => {
            confirmingDeleteEventId = null;
            renderCalendar();
          };

          confirmWrap.append(yesBtn, noBtn);
          row.appendChild(confirmWrap);
        } else {
          const delBtn = document.createElement('button');
          delBtn.className = 'mini-act';
          delBtn.title = '구글 캘린더에서 삭제';
          delBtn.textContent = '🗑';
          delBtn.onclick = () => {
            confirmingDeleteEventId = ev.id;
            renderCalendar();
          };
          row.appendChild(delBtn);
        }

        gcalList.appendChild(row);
      });
    }
  }

  // 구역 2: 내 할 일 · D-day
  const detail = document.getElementById('cal-day-detail');
  detail.innerHTML = '';

  const dayTodos = state.todos[selectedCalKey] || [];
  const dayDDays = state.ddays.filter((d) => d.date === selectedCalKey);

  if (!dayDDays.length && !dayTodos.length) {
    detail.innerHTML = '<span class="progress-text">등록된 할 일 · D-day가 없습니다.</span>';
    return;
  }

  dayDDays.forEach((d) => {
    const row = document.createElement('div');
    row.textContent = `★ [D-day] ${d.title}`;
    detail.appendChild(row);
  });
  dayTodos.forEach((t) => {
    const row = document.createElement('div');
    row.textContent = `${t.done ? '☑' : '☐'} ${t.text}`;
    detail.appendChild(row);
  });
}

/* ==================== 메모 & 노트 스타일 ==================== */
function applyNoteStyle() {
  const style = state.settings.noteStyle || 'plain';
  document.querySelectorAll('.note-surface').forEach((el) => {
    el.dataset.noteStyle = style;
  });
  document.querySelectorAll('.memo-style-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.style === style);
  });
  const sel = document.getElementById('set-note-style');
  if (sel) sel.value = style;
}

function renderMemo() {
  const isDaily = memoMode === 'daily';
  document.getElementById('btn-memo-free').classList.toggle('active', !isDaily);
  document.getElementById('btn-memo-daily').classList.toggle('active', isDaily);
  document.getElementById('memo-date-bar').classList.toggle('hidden', !isDaily);

  const picker = document.getElementById('memo-date-picker');
  picker.value = currentDateKey;
  const weekday = WEEKDAYS[parseDateKey(currentDateKey).getDay()];
  document.getElementById('memo-date-weekday').textContent = `(${weekday})`;

  const ta = document.getElementById('memo-textarea');
  const nextVal = isDaily ? (state.dailyMemos[currentDateKey] || '') : state.freeMemo;
  if (ta.value !== nextVal) ta.value = nextVal;
  document.getElementById('memo-char-count').textContent = `${ta.value.length}자`;
  applyNoteStyle();
}

/* ==================== D-day & 계산기 ==================== */
function renderDDays() {
  const upcoming = state.ddays.filter((d) => calcDDayDiff(d.date) >= 0);
  const past = state.ddays.filter((d) => calcDDayDiff(d.date) < 0);

  const btnUpcoming = document.getElementById('btn-dday-upcoming');
  const btnPast = document.getElementById('btn-dday-past');
  btnUpcoming.textContent = `진행 중 (${upcoming.length})`;
  btnPast.textContent = `지난 D-day (${past.length})`;
  btnUpcoming.classList.toggle('active', ddayTabMode === 'upcoming');
  btnPast.classList.toggle('active', ddayTabMode === 'past');

  const targetList = ddayTabMode === 'past' ? sortDDays(past) : sortDDays(upcoming);
  const ul = document.getElementById('dday-list');
  ul.innerHTML = '';

  if (!targetList.length) {
    ul.innerHTML = `<li class="empty-msg">${
      ddayTabMode === 'past' ? '지난 D-day가 없습니다.' : '진행 중인 D-day가 없습니다.'
    }</li>`;
    return;
  }

  targetList.forEach((item) => {
    const li = document.createElement('li');
    li.className = `dday-item ${item.pinned ? 'pinned-item' : ''}`;

    const left = document.createElement('div');
    const badge = document.createElement('span');
    badge.className = 'dday-badge';
    badge.textContent = formatDDay(calcDDayDiff(item.date));
    const title = document.createElement('strong');
    title.textContent = item.title;
    const meta = document.createElement('div');
    meta.className = 'dday-meta';
    meta.textContent = item.date;
    left.append(badge, title, meta);

    const actions = document.createElement('div');
    actions.className = 'item-actions';

    const pinBtn = document.createElement('button');
    pinBtn.className = `chip-btn ${item.pinned ? 'active' : ''}`;
    pinBtn.textContent = item.pinned ? '고정됨' : '상단고정';
    pinBtn.title = item.pinned ? '다시 클릭하면 고정이 해제됩니다' : '할 일 탭 상단에 고정';
    pinBtn.onclick = () => {
      item.pinned = !item.pinned;
      renderDDays();
      renderSummaryCards();
      renderCompactView();
      scheduleSave();
    };

    const delBtn = document.createElement('button');
    delBtn.className = 'mini-act';
    delBtn.title = '삭제';
    delBtn.textContent = '🗑';
    delBtn.onclick = () => {
      state.ddays = state.ddays.filter((d) => d.id !== item.id);
      renderDDays();
      renderSummaryCards();
      renderCalendar();
      renderWeekStrip();
      renderCompactView();
      scheduleSave();
    };

    actions.append(pinBtn, delBtn);
    li.append(left, actions);
    ul.appendChild(li);
  });
}

function updateCalcDisplay() {
  const opMap = { '+': '+', '-': '−', '*': '×', '/': '÷' };
  const expr = calc.prev !== null && calc.op ? `${calc.prev} ${opMap[calc.op]}` : '';
  document.getElementById('calc-expr').textContent = expr;
  document.getElementById('calc-display').textContent = calc.current;
  document.getElementById('compact-calc-expr').textContent = expr;
  document.getElementById('compact-calc-display').textContent = calc.current;
}

function runCalcOperation(a, b, op) {
  if (op === '+') return a + b;
  if (op === '-') return a - b;
  if (op === '*') return a * b;
  if (op === '/') return b === 0 ? '오류' : a / b;
  return b;
}

/* ==================== 테마 & 설정 ==================== */
function applyThemeColors() {
  const s = state.settings;
  if (s.theme === 'custom') {
    document.body.dataset.theme = 'custom';
    const colors = s.draftCustomColors || DEFAULT_CUSTOM_THEMES[0].colors;
    Object.entries(CSS_VAR_MAP).forEach(([key, cssVar]) => {
      if (colors[key]) document.body.style.setProperty(cssVar, colors[key]);
    });
  } else {
    Object.values(CSS_VAR_MAP).forEach((cssVar) => {
      document.body.style.removeProperty(cssVar);
    });
    document.body.dataset.theme = s.theme;
  }
}

function syncColorInputs() {
  const c = state.settings.draftCustomColors || DEFAULT_CUSTOM_THEMES[0].colors;
  document.getElementById('col-simple-accent').value = c.accent;
  document.getElementById('col-simple-bg').value = c.bg;
  document.getElementById('col-simple-text').value = c.text;

  Object.keys(CSS_VAR_MAP).forEach((key) => {
    const el = document.getElementById(`col-${key}`);
    if (el && c[key]) el.value = c[key];
  });

  document.getElementById('btn-color-simple').classList.toggle('active', colorEditMode === 'simple');
  document.getElementById('btn-color-detail').classList.toggle('active', colorEditMode === 'detail');
  document.getElementById('color-simple-panel').classList.toggle('hidden', colorEditMode !== 'simple');
  document.getElementById('color-detail-panel').classList.toggle('hidden', colorEditMode !== 'detail');

  const activePreset = state.customThemes.find((t) => t.id === state.settings.activeCustomThemeId);
  document.getElementById('btn-update-theme').classList.toggle(
    'hidden',
    !(state.settings.theme === 'custom' && activePreset)
  );
}

function renderCustomPresets() {
  const wrap = document.getElementById('custom-preset-list');
  wrap.innerHTML = '';

  if (!state.customThemes.length) {
    wrap.innerHTML = '<span class="progress-text">저장된 커스텀 테마가 없습니다.</span>';
    return;
  }

  state.customThemes.forEach((preset) => {
    const isActive = state.settings.theme === 'custom' && state.settings.activeCustomThemeId === preset.id;
    const chip = document.createElement('div');
    chip.className = `preset-chip ${isActive ? 'active' : ''}`;

    const dot = document.createElement('span');
    dot.className = 'preset-dot';
    dot.style.background = preset.colors.accent;

    const label = document.createElement('span');
    label.textContent = preset.name;

    const del = document.createElement('button');
    del.className = 'preset-del';
    del.title = '프리셋 삭제';
    del.textContent = '✕';
    del.onclick = (e) => {
      e.stopPropagation();
      state.customThemes = state.customThemes.filter((t) => t.id !== preset.id);
      if (state.settings.activeCustomThemeId === preset.id) {
        state.settings.activeCustomThemeId = null;
      }
      renderCustomPresets();
      syncColorInputs();
      scheduleSave();
    };

    chip.onclick = () => {
      state.settings.theme = 'custom';
      state.settings.activeCustomThemeId = preset.id;
      state.settings.draftCustomColors = structuredClone(preset.colors);
      document.getElementById('custom-theme-name').value = preset.name;
      applySettingsToUI();
      scheduleSave();
    };

    chip.append(dot, label, del);
    wrap.appendChild(chip);
  });
}

function applySettingsToUI() {
  const s = state.settings;
  applyThemeColors();
  applyNoteStyle();
  applyTopCollapsed();
  applyCompactModeUI();

  document.getElementById('header-name').textContent = s.charName;
  document.getElementById('header-quote').textContent = s.charQuote;
  document.getElementById('btn-pin').classList.toggle('active', s.pinned);

  document.querySelectorAll('.theme-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.theme === s.theme);
  });

  renderCustomPresets();
  syncColorInputs();
  updateGcalSettingsUI();

  document.getElementById('set-char-name').value = s.charName;
  document.getElementById('set-char-quote').value = s.charQuote;
  document.getElementById('set-right-mode').value = s.rightCardMode;
  document.getElementById('set-target-label').value = s.targetLabel;
  document.getElementById('set-target-time').value = s.targetTime;
  document.getElementById('set-pin').checked = s.pinned;
  document.getElementById('set-hide-tray').checked = s.hideToTray;
  document.getElementById('set-opacity').value = s.opacity;
  document.getElementById('set-opacity-val').textContent = `${s.opacity}%`;

  window.deskAPI.setOpacity(s.opacity / 100);
  renderSummaryCards();
}

function switchTab(tabName) {
  editingTodoId = null;
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
  if (tabName === 'todo') {
    renderTodos();
    if (gcalStatus.connected) {
      const [y, m] = currentDateKey.split('-').map(Number);
      if (!gcalMonthCache[getMonthKey(y, m - 1)]) {
        syncGoogleCalendar({ silent: true, year: y, month: m - 1 });
      }
    }
  }
  if (tabName === 'calendar') {
    renderCalendar();
    if (gcalStatus.connected && (!gcalMonthCache[getMonthKey(calYear, calMonth)] || Date.now() - gcalLastSyncAt > 60000)) {
      syncGoogleCalendar({ silent: true });
    }
  }
  if (tabName === 'memo') renderMemo();
  if (tabName === 'dday') renderDDays();
}

function bindEvents() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  document.getElementById('card-dday-wrap').onclick = () => switchTab('dday');

  // 컴팩트 모드 전환 & 컨트롤
  document.getElementById('btn-compact').onclick = () => setCompactMode(!state.settings.compactMode);
  document.getElementById('btn-compact-expand').onclick = () => setCompactMode(false);
  document.getElementById('btn-compact-pin').onclick = async () => {
    state.settings.pinned = await window.deskAPI.setPin(!state.settings.pinned);
    applySettingsToUI();
    scheduleSave();
  };
  document.getElementById('btn-compact-min').onclick = () => window.deskAPI.minimize();
  document.getElementById('btn-compact-close').onclick = () => window.deskAPI.closeWindow(state.settings.hideToTray);

  document.querySelectorAll('.compact-tab-btn').forEach((btn) => {
    btn.onclick = () => switchCompactTab(btn.dataset.ctab);
  });

  document.getElementById('btn-compact-prev-day').onclick = () => setCurrentDate(addDays(currentDateKey, -1));
  document.getElementById('btn-compact-next-day').onclick = () => setCurrentDate(addDays(currentDateKey, 1));
  document.getElementById('btn-compact-today').onclick = () => setCurrentDate(toDateKey(new Date()));

  const addCompactTodo = () => {
    const input = document.getElementById('compact-todo-input');
    const text = input.value.trim();
    if (!text) return;
    if (!state.todos[currentDateKey]) state.todos[currentDateKey] = [];
    state.todos[currentDateKey].push({ id: `t_${Date.now()}`, text, done: false, repeat: 'once' });
    input.value = '';
    renderTodos();
    renderCalendar();
    renderCompactView();
    scheduleSave();
  };
  document.getElementById('btn-compact-add-todo').onclick = addCompactTodo;
  document.getElementById('compact-todo-input').addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') addCompactTodo();
  });

  document.getElementById('compact-quick-memo').oninput = (e) => {
    state.quickMemo = e.target.value;
    const mainQm = document.getElementById('card-quick-memo');
    if (mainQm) mainQm.value = state.quickMemo;
    scheduleSave();
  };

  document.getElementById('btn-cmemo-free').onclick = () => { memoMode = 'free'; renderMemo(); renderCompactView(); };
  document.getElementById('btn-cmemo-daily').onclick = () => { memoMode = 'daily'; renderMemo(); renderCompactView(); };
  document.getElementById('compact-memo-textarea').oninput = (e) => {
    const val = e.target.value;
    if (memoMode === 'daily') state.dailyMemos[currentDateKey] = val;
    else state.freeMemo = val;
    document.getElementById('cmemo-char-count').textContent = `${val.length}자`;
    renderMemo();
    scheduleSave();
  };

  // 할 일 주간 스트립 & 요약 접기
  document.getElementById('btn-prev-week').onclick = () => setCurrentDate(addDays(currentDateKey, -7));
  document.getElementById('btn-next-week').onclick = () => setCurrentDate(addDays(currentDateKey, 7));
  document.getElementById('btn-todo-today').onclick = () => setCurrentDate(toDateKey(new Date()));
  document.getElementById('btn-todo-open-cal').onclick = () => {
    const [y, m] = currentDateKey.split('-').map(Number);
    calYear = y;
    calMonth = m - 1;
    selectedCalKey = currentDateKey;
    switchTab('calendar');
  };
  document.getElementById('btn-toggle-top-summary').onclick = () => {
    state.settings.topCollapsed = !state.settings.topCollapsed;
    applyTopCollapsed();
    scheduleSave();
  };

  document.getElementById('btn-todo-gcal-manage').onclick = () => {
    const [y, m] = currentDateKey.split('-').map(Number);
    calYear = y;
    calMonth = m - 1;
    selectedCalKey = currentDateKey;
    calSubView = 'timeline';
    setCalendarSubView('timeline');
    switchTab('calendar');
  };

  // 기본 헤더 컨트롤
  document.getElementById('btn-pin').onclick = async () => {
    state.settings.pinned = await window.deskAPI.setPin(!state.settings.pinned);
    applySettingsToUI();
    scheduleSave();
  };
  document.getElementById('btn-min').onclick = () => window.deskAPI.minimize();
  document.getElementById('btn-close').onclick = () => window.deskAPI.closeWindow(state.settings.hideToTray);

  document.getElementById('motto-input').oninput = (e) => {
    state.motto = e.target.value;
    scheduleSave();
  };
  document.getElementById('card-quick-memo').oninput = (e) => {
    state.quickMemo = e.target.value;
    renderCompactView();
    scheduleSave();
  };

  document.getElementById('btn-prev-day').onclick = () => setCurrentDate(addDays(currentDateKey, -1));
  document.getElementById('btn-next-day').onclick = () => setCurrentDate(addDays(currentDateKey, 1));

  const addTodo = () => {
    const input = document.getElementById('todo-input');
    const text = input.value.trim();
    if (!text) return;
    const repeat = document.getElementById('todo-repeat-select').value;
    if (!state.todos[currentDateKey]) state.todos[currentDateKey] = [];

    if (repeat !== 'once') {
      const ruleId = `r_${Date.now()}`;
      state.repeatRules.push({
        id: ruleId,
        text,
        repeat,
        weekday: parseDateKey(currentDateKey).getDay(),
        createdDate: currentDateKey
      });
    } else {
      state.todos[currentDateKey].push({ id: `t_${Date.now()}`, text, done: false, repeat: 'once' });
    }
    input.value = '';
    renderTodos();
    renderCalendar();
    renderCompactView();
    scheduleSave();
  };
  document.getElementById('btn-add-todo').onclick = addTodo;
  document.getElementById('todo-input').addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') addTodo();
  });

  document.getElementById('btn-move-undone').onclick = () => {
    const list = state.todos[currentDateKey] || [];
    const undone = list.filter((t) => !t.done);
    if (!undone.length) return;
    const tomorrow = addDays(currentDateKey, 1);
    if (!state.todos[tomorrow]) state.todos[tomorrow] = [];
    undone.forEach((t) => {
      state.todos[tomorrow].push({
        id: `t_${Date.now()}_${Math.random()}`,
        text: t.text,
        done: false,
        repeat: 'once',
        ...(t.startTime ? { startTime: t.startTime, endTime: t.endTime, location: t.location } : {})
      });
    });
    state.todos[currentDateKey] = list.filter((t) => t.done);
    renderTodos();
    renderCalendar();
    renderCompactView();
    scheduleSave();
  };

  document.getElementById('btn-clear-done').onclick = () => {
    state.todos[currentDateKey] = (state.todos[currentDateKey] || []).filter((t) => !t.done);
    renderTodos();
    renderCalendar();
    renderCompactView();
    scheduleSave();
  };

  // 달력 서브뷰 전환 & 네비게이션
  document.getElementById('btn-cal-mode-month').onclick = () => setCalendarSubView('month');
  document.getElementById('btn-cal-mode-timeline').onclick = () => setCalendarSubView('timeline');
  document.getElementById('btn-cal-open-tl').onclick = () => setCalendarSubView('timeline');

  document.getElementById('btn-prev-month').onclick = () => {
    calMonth -= 1;
    if (calMonth < 0) { calMonth = 11; calYear -= 1; }
    renderCalendar();
    if (gcalStatus.connected) syncGoogleCalendar({ silent: true });
  };
  document.getElementById('btn-next-month').onclick = () => {
    calMonth += 1;
    if (calMonth > 11) { calMonth = 0; calYear += 1; }
    renderCalendar();
    if (gcalStatus.connected) syncGoogleCalendar({ silent: true });
  };
  document.getElementById('btn-cal-today').onclick = () => {
    const now = new Date();
    calYear = now.getFullYear();
    calMonth = now.getMonth();
    selectedCalKey = toDateKey(now);
    renderCalendar();
    if (gcalStatus.connected) syncGoogleCalendar({ silent: true });
  };
  document.getElementById('btn-cal-jump-todo').onclick = () => {
    setCurrentDate(selectedCalKey);
    switchTab('todo');
  };

  // 타임라인 날짜 이동 & 빠른 추가
  const moveTimelineDate = (nextKey) => {
    selectedCalKey = nextKey;
    const [y, m] = nextKey.split('-').map(Number);
    calYear = y;
    calMonth = m - 1;
    renderCalendar();
    if (gcalStatus.connected && !gcalMonthCache[getMonthKey(y, m - 1)]) {
      syncGoogleCalendar({ silent: true, year: y, month: m - 1 });
    }
  };
  document.getElementById('btn-tl-prev-day').onclick = () => moveTimelineDate(addDays(selectedCalKey, -1));
  document.getElementById('btn-tl-next-day').onclick = () => moveTimelineDate(addDays(selectedCalKey, 1));
  document.getElementById('btn-tl-today').onclick = () => moveTimelineDate(toDateKey(new Date()));

  document.getElementById('btn-open-timed-add').onclick = () => {
    const form = document.getElementById('timeline-quick-form');
    if (form.classList.contains('hidden')) openTimedQuickForm('10:00');
    else form.classList.add('hidden');
  };
  document.getElementById('btn-timed-cancel').onclick = () => {
    document.getElementById('timeline-quick-form').classList.add('hidden');
    document.getElementById('timed-title-input').value = '';
    document.getElementById('timed-loc-input').value = '';
  };

  const submitTimedItem = async () => {
    const titleEl = document.getElementById('timed-title-input');
    const title = titleEl.value.trim();
    if (!title) return;

    const type = document.getElementById('timed-type-select').value;
    const startTime = document.getElementById('timed-start-input').value || '10:00';
    const endTime = document.getElementById('timed-end-input').value || addMinutesToHHMM(startTime, 60);
    const location = document.getElementById('timed-loc-input').value.trim();

    if (type === 'gcal') {
      if (!gcalStatus.connected) {
        switchTab('settings');
        return;
      }
      const btn = document.getElementById('btn-timed-submit');
      btn.disabled = true;
      btn.textContent = '저장 중...';
      const res = await window.deskAPI.gcalCreateEvent({
        summary: title,
        date: selectedCalKey,
        allDay: false,
        startTime,
        endTime,
        location
      });
      btn.disabled = false;
      btn.textContent = '저장';
      if (!res.ok) {
        setGcalFeedback(res.error || '구글 일정 등록 실패');
        return;
      }
      titleEl.value = '';
      document.getElementById('timed-loc-input').value = '';
      document.getElementById('timeline-quick-form').classList.add('hidden');
      await syncGoogleCalendar({ silent: true, year: calYear, month: calMonth });
      return;
    }

    if (!state.todos[selectedCalKey]) state.todos[selectedCalKey] = [];
    state.todos[selectedCalKey].push({
      id: `t_${Date.now()}`,
      text: title,
      done: false,
      repeat: 'once',
      startTime,
      endTime,
      location
    });
    titleEl.value = '';
    document.getElementById('timed-loc-input').value = '';
    document.getElementById('timeline-quick-form').classList.add('hidden');
    renderTodos();
    renderCalendar();
    renderCompactView();
    scheduleSave();
  };

  document.getElementById('btn-timed-submit').onclick = submitTimedItem;
  document.getElementById('timed-title-input').addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') submitTimedItem();
  });

  // 구글 캘린더 수동 새로고침 & 월간 일정 추가 폼
  document.getElementById('btn-cal-sync').onclick = () => {
    if (!gcalStatus.connected) {
      switchTab('settings');
      return;
    }
    syncGoogleCalendar({ silent: false });
  };

  document.getElementById('btn-gcal-toggle-add').onclick = () => {
    const form = document.getElementById('cal-gcal-form');
    form.classList.toggle('hidden');
    if (!form.classList.contains('hidden')) {
      document.getElementById('gcal-title-input').focus();
    }
  };

  document.getElementById('gcal-allday-input').onchange = (e) => {
    const disabled = e.target.checked;
    document.getElementById('gcal-start-input').disabled = disabled;
    document.getElementById('gcal-end-input').disabled = disabled;
  };

  document.getElementById('btn-gcal-cancel').onclick = () => {
    document.getElementById('cal-gcal-form').classList.add('hidden');
    document.getElementById('gcal-title-input').value = '';
  };

  const submitGcalEvent = async () => {
    const titleInput = document.getElementById('gcal-title-input');
    const summary = titleInput.value.trim();
    if (!summary) return;

    const btn = document.getElementById('btn-gcal-submit');
    btn.disabled = true;
    btn.textContent = '저장 중...';

    const res = await window.deskAPI.gcalCreateEvent({
      summary,
      date: selectedCalKey,
      allDay: document.getElementById('gcal-allday-input').checked,
      startTime: document.getElementById('gcal-start-input').value,
      endTime: document.getElementById('gcal-end-input').value
    });

    btn.disabled = false;
    btn.textContent = '구글에 저장';

    if (!res.ok) {
      setGcalFeedback(res.error || '일정 등록에 실패했습니다.');
      return;
    }
    titleInput.value = '';
    document.getElementById('cal-gcal-form').classList.add('hidden');
    await syncGoogleCalendar({ silent: true });
  };

  document.getElementById('btn-gcal-submit').onclick = submitGcalEvent;
  document.getElementById('gcal-title-input').addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') submitGcalEvent();
  });

  // 메모 & 노트 스타일
  document.getElementById('btn-memo-free').onclick = () => { memoMode = 'free'; renderMemo(); renderCompactView(); };
  document.getElementById('btn-memo-daily').onclick = () => { memoMode = 'daily'; renderMemo(); renderCompactView(); };
  document.getElementById('btn-memo-prev-day').onclick = () => setCurrentDate(addDays(currentDateKey, -1));
  document.getElementById('btn-memo-next-day').onclick = () => setCurrentDate(addDays(currentDateKey, 1));
  document.getElementById('btn-memo-today').onclick = () => setCurrentDate(toDateKey(new Date()));
  document.getElementById('memo-date-picker').onchange = (e) => {
    if (e.target.value) setCurrentDate(e.target.value);
  };

  document.querySelectorAll('.memo-style-btn').forEach((btn) => {
    btn.onclick = () => {
      state.settings.noteStyle = btn.dataset.style;
      applyNoteStyle();
      scheduleSave();
    };
  });
  document.getElementById('set-note-style').onchange = (e) => {
    state.settings.noteStyle = e.target.value;
    applyNoteStyle();
    scheduleSave();
  };

  document.getElementById('memo-textarea').oninput = (e) => {
    const val = e.target.value;
    if (memoMode === 'daily') state.dailyMemos[currentDateKey] = val;
    else state.freeMemo = val;
    document.getElementById('memo-char-count').textContent = `${val.length}자`;
    renderCompactView();
    scheduleSave();
  };

  // D-day
  document.getElementById('btn-dday-upcoming').onclick = () => { ddayTabMode = 'upcoming'; renderDDays(); };
  document.getElementById('btn-dday-past').onclick = () => { ddayTabMode = 'past'; renderDDays(); };

  document.getElementById('btn-add-dday').onclick = () => {
    const title = document.getElementById('dday-title-input').value.trim();
    const date = document.getElementById('dday-date-input').value;
    if (!title || !date) return;
    state.ddays.push({ id: `d_${Date.now()}`, title, date, pinned: state.ddays.length === 0 });
    ddayTabMode = calcDDayDiff(date) < 0 ? 'past' : 'upcoming';
    document.getElementById('dday-title-input').value = '';
    renderDDays();
    renderSummaryCards();
    renderCalendar();
    renderWeekStrip();
    renderCompactView();
    scheduleSave();
  };

  // 계산기 (기본 + 컴팩트 공용)
  const handleCalcClick = (e) => {
    const btn = e.target.closest('.calc-btn');
    if (!btn) return;
    const { num, op, act } = btn.dataset;

    if (num !== undefined) {
      if (calc.resetNext) { calc.current = num === '.' ? '0.' : num; calc.resetNext = false; }
      else if (num === '.' && calc.current.includes('.')) return;
      else calc.current = calc.current === '0' && num !== '.' ? num : calc.current + num;
    } else if (op) {
      if (calc.prev !== null && calc.op && !calc.resetNext) {
        const res = runCalcOperation(Number(calc.prev), Number(calc.current), calc.op);
        calc.current = String(res === '오류' ? '오류' : Number(res.toFixed(8)));
      }
      calc.prev = calc.current;
      calc.op = op;
      calc.resetNext = true;
    } else if (act === 'equal') {
      if (calc.prev !== null && calc.op) {
        const res = runCalcOperation(Number(calc.prev), Number(calc.current), calc.op);
        calc.current = String(res === '오류' ? '오류' : Number(res.toFixed(8)));
        calc.prev = null;
        calc.op = null;
        calc.resetNext = true;
      }
    } else if (act === 'clear') {
      calc.current = '0'; calc.prev = null; calc.op = null; calc.resetNext = false;
    } else if (act === 'back') {
      calc.current = calc.current.length > 1 ? calc.current.slice(0, -1) : '0';
    } else if (act === 'percent') {
      calc.current = String(Number(calc.current) / 100);
    }
    updateCalcDisplay();
  };
  document.querySelector('#tab-calc .calc-grid').onclick = handleCalcClick;
  document.getElementById('compact-calc-grid').onclick = handleCalcClick;

  // 테마 & 커스텀 색상
  document.querySelectorAll('.theme-btn').forEach((btn) => {
    btn.onclick = () => {
      state.settings.theme = btn.dataset.theme;
      state.settings.activeCustomThemeId = null;
      applySettingsToUI();
      scheduleSave();
    };
  });

  document.getElementById('btn-color-simple').onclick = () => { colorEditMode = 'simple'; syncColorInputs(); };
  document.getElementById('btn-color-detail').onclick = () => { colorEditMode = 'detail'; syncColorInputs(); };

  const onSimpleColorChange = () => {
    const accent = document.getElementById('col-simple-accent').value;
    const bg = document.getElementById('col-simple-bg').value;
    const text = document.getElementById('col-simple-text').value;
    state.settings.theme = 'custom';
    state.settings.draftCustomColors = derivePaletteFromSimple(accent, bg, text);
    applySettingsToUI();
    scheduleSave();
  };
  document.getElementById('col-simple-accent').oninput = onSimpleColorChange;
  document.getElementById('col-simple-bg').oninput = onSimpleColorChange;
  document.getElementById('col-simple-text').oninput = onSimpleColorChange;

  Object.keys(CSS_VAR_MAP).forEach((key) => {
    const el = document.getElementById(`col-${key}`);
    if (!el) return;
    el.oninput = (e) => {
      state.settings.theme = 'custom';
      state.settings.draftCustomColors = {
        ...(state.settings.draftCustomColors || DEFAULT_CUSTOM_THEMES[0].colors),
        [key]: e.target.value
      };
      applySettingsToUI();
      scheduleSave();
    };
  });

  document.getElementById('btn-save-new-theme').onclick = () => {
    const nameInput = document.getElementById('custom-theme-name');
    const name = nameInput.value.trim() || `내 테마 ${state.customThemes.length + 1}`;
    const newId = `custom_${Date.now()}`;
    state.customThemes.push({
      id: newId,
      name,
      colors: structuredClone(state.settings.draftCustomColors)
    });
    state.settings.theme = 'custom';
    state.settings.activeCustomThemeId = newId;
    nameInput.value = name;
    applySettingsToUI();
    scheduleSave();
  };

  document.getElementById('btn-update-theme').onclick = () => {
    const preset = state.customThemes.find((t) => t.id === state.settings.activeCustomThemeId);
    if (!preset) return;
    const name = document.getElementById('custom-theme-name').value.trim();
    if (name) preset.name = name;
    preset.colors = structuredClone(state.settings.draftCustomColors);
    applySettingsToUI();
    scheduleSave();
  };

  // 캐릭터 이미지 & 문구 설정
  document.getElementById('btn-pick-sticker').onclick = async () => { await window.deskAPI.pickImage('sticker'); refreshImages(); };
  document.getElementById('btn-reset-sticker').onclick = async () => { await window.deskAPI.resetImage('sticker'); refreshImages(); };
  document.getElementById('btn-pick-avatar').onclick = async () => { await window.deskAPI.pickImage('avatar'); refreshImages(); };
  document.getElementById('btn-reset-avatar').onclick = async () => { await window.deskAPI.resetImage('avatar'); refreshImages(); };
  document.getElementById('btn-open-assets').onclick = () => window.deskAPI.openAssetsFolder();
  document.getElementById('btn-reload-assets').onclick = () => refreshImages();

  document.getElementById('set-char-name').oninput = (e) => { state.settings.charName = e.target.value; applySettingsToUI(); scheduleSave(); };
  document.getElementById('set-char-quote').oninput = (e) => { state.settings.charQuote = e.target.value; applySettingsToUI(); scheduleSave(); };
  document.getElementById('set-right-mode').onchange = (e) => { state.settings.rightCardMode = e.target.value; applySettingsToUI(); scheduleSave(); };
  document.getElementById('set-target-label').oninput = (e) => { state.settings.targetLabel = e.target.value; applySettingsToUI(); scheduleSave(); };
  document.getElementById('set-target-time').oninput = (e) => { state.settings.targetTime = e.target.value; applySettingsToUI(); scheduleSave(); };

  // 설정 탭: 구글 캘린더 MCP
  document.getElementById('btn-gcal-login').onclick = async () => {
    const clientId = document.getElementById('set-gcal-client-id').value.trim();
    const clientSecret = document.getElementById('set-gcal-client-secret').value.trim();
    const btn = document.getElementById('btn-gcal-login');

    btn.disabled = true;
    btn.textContent = '브라우저 로그인 대기 중...';
    setGcalFeedback('열린 브라우저에서 구글 계정 로그인과 권한 허용을 완료해 주세요.', true);

    const res = await window.deskAPI.gcalLogin({ clientId, clientSecret });
    btn.disabled = false;

    if (!res.ok) {
      setGcalFeedback(res.error || '구글 로그인에 실패했습니다.');
      updateGcalSettingsUI();
      return;
    }

    gcalStatus = res.status;
    document.getElementById('set-gcal-client-secret').value = '';
    setGcalFeedback('연결되었습니다! 이번 달 일정을 불러옵니다.', true);
    updateGcalSettingsUI();
    await syncGoogleCalendar({ silent: false });
  };

  document.getElementById('btn-gcal-logout').onclick = async () => {
    const res = await window.deskAPI.gcalLogout();
    gcalStatus = res.status;
    gcalMonthCache = {};
    gcalLastSyncAt = 0;
    gcalLastSyncText = '';
    setGcalFeedback('구글 캘린더 연결이 해제되었습니다.', true);
    updateGcalSettingsUI();
    renderCalendar();
    renderWeekStrip();
    renderTodoGoogleEvents();
    renderCompactView();
  };

  document.getElementById('btn-gcal-sync-now').onclick = () => syncGoogleCalendar({ silent: false });

  document.getElementById('set-gcal-autosync').onchange = (e) => {
    state.settings.gcalAutoSync = e.target.checked;
    scheduleSave();
  };

  // 윈도우 설정
  document.getElementById('set-compact').onchange = (e) => setCompactMode(e.target.checked);
  document.getElementById('set-pin').onchange = async (e) => {
    state.settings.pinned = await window.deskAPI.setPin(e.target.checked);
    applySettingsToUI();
    scheduleSave();
  };
  document.getElementById('set-autostart').onchange = async (e) => {
    await window.deskAPI.setAutoStart(e.target.checked);
  };
  document.getElementById('set-hide-tray').onchange = (e) => {
    state.settings.hideToTray = e.target.checked;
    scheduleSave();
  };
  document.getElementById('set-opacity').oninput = (e) => {
    state.settings.opacity = Number(e.target.value);
    applySettingsToUI();
    scheduleSave();
  };

  window.deskAPI.onPinChanged((val) => {
    state.settings.pinned = val;
    applySettingsToUI();
    scheduleSave();
  });
  window.deskAPI.onCompactChanged((val) => {
    setCompactMode(val, { fromTray: true });
  });
  window.deskAPI.onAutoStartChanged((val) => {
    document.getElementById('set-autostart').checked = val;
  });
  window.deskAPI.onVisibilityChanged((visible) => {
    isWindowVisible = visible;
    if (visible && gcalStatus.connected && state.settings.gcalAutoSync && Date.now() - gcalLastSyncAt >= 5 * 60 * 1000) {
      syncGoogleCalendar({ silent: true });
    }
  });
}

async function init() {
  const saved = await window.deskAPI.loadData();
  if (saved) {
    state = {
      ...defaultState,
      ...saved,
      customThemes: Array.isArray(saved.customThemes)
        ? saved.customThemes
        : structuredClone(DEFAULT_CUSTOM_THEMES),
      settings: {
        ...defaultState.settings,
        ...(saved.settings || {}),
        draftCustomColors: {
          ...defaultState.settings.draftCustomColors,
          ...(saved.settings?.draftCustomColors || {})
        }
      }
    };
  }
  document.getElementById('motto-input').value = state.motto || '';
  document.getElementById('set-autostart').checked = await window.deskAPI.getAutoStart();

  await window.deskAPI.setPin(state.settings.pinned);
  await window.deskAPI.setCompact(Boolean(state.settings.compactMode));
  bindEvents();
  applySettingsToUI();
  await refreshImages();

  gcalStatus = await window.deskAPI.gcalGetStatus();
  updateGcalSettingsUI();
  startGcalAutoSyncLoop();
  if (gcalStatus.connected) {
    syncGoogleCalendar({ silent: true });
  }

  renderTodos();
  renderCalendar();
  renderMemo();
  renderDDays();
  renderCompactView();
  updateCalcDisplay();

  setInterval(renderSummaryCards, 30000);
}

init();