import { Browser } from '@capacitor/browser';
import { CapacitorHttp, registerPlugin } from '@capacitor/core';

const EsiaAuth = registerPlugin('EsiaAuth');

const API = 'https://eschool.gov45.ru/apiv3/';
const DEVKEY = '0b1bcb679735c13cedc1d9dd86c69529';
const $ = s => document.querySelector(s);
const SESSION_KEY = 'mydiary_esia_session_v1';
const state = { authToken: '', vendor: '', studentId: '', studentName: '', periods: [], grades: [], lessonsByDay: {}, homework: [], selectedDay: 0 };
function saveSession() {
  if (!state.authToken || !state.vendor) return;
  localStorage.setItem(SESSION_KEY, JSON.stringify({ authToken: state.authToken, vendor: state.vendor }));
}
function clearSession() { localStorage.removeItem(SESSION_KEY); }
function restoreSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (!saved?.authToken || !saved?.vendor) return false;
    state.authToken = saved.authToken;
    state.vendor = saved.vendor;
    return true;
  } catch { clearSession(); return false; }
}

function showMessage(message, type = 'error') {
  const box = $('#login-message');
  box.textContent = message;
  box.className = 'login-message ' + type;
}
function queryUrl(path, params = {}) {
  const url = new URL(path, API);
  url.searchParams.set('devkey', DEVKEY);
  url.searchParams.set('out_format', 'json');
  if (state.authToken) url.searchParams.set('auth_token', state.authToken);
  if (state.vendor && path !== 'auth' && path !== 'getusersvendors') url.searchParams.set('vendor', state.vendor);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      if (Array.isArray(value)) value.forEach(v => url.searchParams.append(key, String(v)));
      else url.searchParams.set(key, String(value));
    }
  });
  return url.toString();
}
async function request(path, params = {}, method = 'GET', body = {}) {
  const url = queryUrl(path, params);
  const headers = { Accept: 'application/json' };
  let data;
  if (method === 'POST') {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    data = new URLSearchParams(body).toString();
  }
  let response;
  try {
    response = await CapacitorHttp.request({ url, method, headers, data, connectTimeout: 20000, readTimeout: 25000 });
  } catch (nativeError) {
    const res = await fetch(url, { method, headers, body: data });
    const text = await res.text();
    if (!res.ok) throw new Error('Сервер ответил ' + res.status);
    return parseResponse(text);
  }
  if (response.status < 200 || response.status >= 300) throw new Error('Сервер ответил ' + response.status);
  const payload = typeof response.data === 'string' ? parseResponse(response.data) : response.data;
  return payload;
}
function parseResponse(text) {
  try { return JSON.parse(text); } catch { throw new Error('Сервер вернул непонятный ответ. Проверь подключение.'); }
}
function resultOf(data) {
  if (data?.response?.state && Number(data.response.state) !== 200) {
    throw new Error(data.response.error || data.response.message || 'ElJur отклонил запрос (код ' + data.response.state + ')');
  }
  return data?.response?.result ?? data?.result ?? data;
}
function formatDateKey(key) {
  const s = String(key || '');
  if (/^\d{8}$/.test(s)) return s.slice(6,8) + '.' + s.slice(4,6) + '.' + s.slice(0,4);
  return s;
}
function prettyDate(key) {
  const s = String(key || '');
  if (/^\d{8}$/.test(s)) return new Date(Number(s.slice(0,4)), Number(s.slice(4,6))-1, Number(s.slice(6,8))).toLocaleDateString('ru-RU', { weekday:'short', day:'numeric', month:'short' });
  return s;
}
function safeText(value, fallback = '') { return value == null || value === '' ? fallback : String(value); }
function normalizeMarks(data) {
  const student = getStudentBlock(data);
  const found = [];
  const seen = new Set();
  const numberOf = value => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const match = value.replace(',', '.').match(/(?:^|[^\\d])([2-5](?:\\.\\d+)?)(?:$|[^\\d])/);
      return match ? Number(match[1]) : NaN;
    }
    return NaN;
  };
  const dateOf = value => {
    if (!value) return '';
    const raw = String(value);
    if (/^\\d{8}$/.test(raw)) return new Date(Number(raw.slice(0,4)), Number(raw.slice(4,6))-1, Number(raw.slice(6,8))).toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? raw : parsed.toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
  };
  function visit(node, subjectName = 'Предмет', inMarks = false) {
    if (Array.isArray(node)) { node.forEach(item => visit(item, subjectName, inMarks)); return; }
    if (!node || typeof node !== 'object') return;
    const ownSubject = node.subject_name || node.subject_title || node.discipline || node.subject || node.name || node.title;
    const subject = typeof ownSubject === 'string' && ownSubject.length < 100 ? ownSubject : subjectName;
    const keys = Object.keys(node);
    const marksContext = inMarks || keys.some(k => /^(marks?|mark_list|grades|estimates|rating)$/i.test(k));
    const rawValue = node.value ?? node.mark_value ?? node.markValue ?? node.convert ?? node.mark;
    const value = numberOf(rawValue);
    const hasMarkMetadata = node.date || node.mark_date || node.control_type || node.controlType || node.comment || marksContext;
    if (Number.isFinite(value) && value >= 2 && value <= 5 && hasMarkMetadata) {
      const date = dateOf(node.date || node.mark_date || node.lesson_date || node.created);
      const detail = [node.control_type || node.controlType || node.control_type_short, node.comment || node.lesson_comment || node.description].filter(Boolean).join(' · ') || 'Оценка';
      const identity = [subject, value, date, detail].join('|');
      if (!seen.has(identity)) {
        seen.add(identity);
        found.push({ subject: safeText(subject, 'Предмет'), detail, value, date });
      }
    }
    for (const [key, child] of Object.entries(node)) {
      if (['name','title','subject','subject_name','subject_title','discipline'].includes(key) && typeof child === 'string') continue;
      visit(child, subject, marksContext || /mark|grade|estimate/i.test(key));
    }
  }
  visit(student);
  if (!found.length) visit(data);
  return found.sort((a,b) => {
    const parse = s => { const d = new Date(s); return Number.isNaN(d.getTime()) ? 0 : d.getTime(); };
    return parse(b.date) - parse(a.date);
  });
}
function getStudentBlock(data) {
  const students = data?.students;
  if (Array.isArray(students)) return students.find(s => String(s.name || s.studentId || s.id) === state.studentId) || students[0] || {};
  if (students && typeof students === 'object') return students[state.studentId] || Object.values(students)[0] || {};
  return data?.student || data || {};
}
function getDayEntries(source) {
  const days = source?.days || source?.schedule?.days || source?.schedule || {};
  if (Array.isArray(days)) return days.map((day, i) => [String(day.date || day.day || i), day]);
  return Object.entries(days || {});
}
function normalizeSchedule(data) {
  const student = getStudentBlock(data);
  const out = {};
  getDayEntries(student.days ? student : data).forEach(([date, day]) => {
    const raw = day?.lessons || day?.items || day?.lesson || [];
    const items = Array.isArray(raw) ? raw : Object.values(raw || {});
    const key = String(day?.date || date).replace(/-/g, '');
    out[key] = items.map((lesson, index) => ({
      time: safeText(lesson.starttime || lesson.start_time || lesson.time, ''),
      name: safeText(lesson.name || lesson.subject || lesson.title, 'Урок'),
      teacher: safeText(lesson.teacher || lesson.topic || lesson.room_name, ''),
      room: safeText(lesson.room || lesson.num || lesson.classroom, String(index + 1))
    })).sort((a,b) => a.time.localeCompare(b.time));
  });
  return out;
}
function normalizeHomework(data) {
  const student = getStudentBlock(data);
  const list = [];
  getDayEntries(student.days ? student : data).forEach(([date, day]) => {
    const raw = day?.lessons || day?.items || [];
    const lessons = Array.isArray(raw) ? raw : Object.values(raw || {});
    lessons.forEach(lesson => {
      const homework = lesson?.homework || lesson?.tasks || [];
      (Array.isArray(homework) ? homework : Object.values(homework || {})).forEach(hw => {
        const value = hw?.value || hw?.text || hw?.description;
        if (value) list.push({ id: String(hw.id || (date + '-' + list.length)), subject: lesson.name || lesson.subject || 'Предмет', title: value, due: prettyDate(date) });
      });
    });
  });
  return list;
}
function gradeCard(g) {
  return `<div class="grade"><div class="grade-subject"><b>${escapeHtml(g.subject)}</b><small>${escapeHtml(g.detail)}</small></div><small class="muted">${escapeHtml(g.date)}</small><div class="grade-value ${g.value===4?'four':g.value===3?'three':''}">${g.value}</div></div>`;
}
function lessonCard(l) {
  return `<div class="lesson"><div class="lesson-time">${escapeHtml(l.time)}</div><div class="lesson-color"></div><div class="lesson-info"><b>${escapeHtml(l.name)}</b><small>${escapeHtml(l.teacher)}</small></div><span class="room">${escapeHtml(l.room)}</span></div>`;
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function renderGrades() {
  const grades = state.grades;
  const avg = grades.length ? (grades.reduce((sum,g)=>sum+g.value,0)/grades.length).toFixed(2).replace('.', ',') : '—';
  $('#average').textContent = avg; $('#grades-average').textContent = avg;
  $('#grade-count').textContent = grades.length + ' оценок'; $('#grades-count').textContent = grades.length;
  $('#fives-count').textContent = grades.filter(g=>g.value===5).length;
  $('#average-bar').style.width = grades.length ? (grades.reduce((s,g)=>s+g.value,0)/grades.length*20)+'%' : '0%';
  $('#recent-grades').innerHTML = grades.slice(0,3).map(gradeCard).join('') || '<p class="muted">Оценок за выбранный период нет</p>';
  $('#all-grades').innerHTML = grades.map(gradeCard).join('') || '<p class="muted">Оценок за выбранный период нет</p>';
  const subjects = [...new Set(grades.map(g=>g.subject))];
  const select = $('#calc-subject');
  select.innerHTML = subjects.map(s=>'<option>'+escapeHtml(s)+'</option>').join('');
  $('#grade-filters').innerHTML = ['Все', ...subjects].map(s=>'<button class="filter '+(s==='Все'?'active':'')+'" data-filter="'+escapeHtml(s)+'">'+escapeHtml(s)+'</button>').join('');
  fillSubjectMarks();
}
function renderSchedule() {
  const dates = Object.keys(state.lessonsByDay).sort();
  const monday = new Date(); monday.setDate(monday.getDate()-((monday.getDay()+6)%7)); monday.setHours(0,0,0,0);
  const weekDates = Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(monday.getDate()+i);return d;});
  const keys = weekDates.map(d=>String(d.getFullYear())+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0'));
  const dayNames = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  $('#week-strip').innerHTML = weekDates.map((d,i)=>`<button class="day ${i===state.selectedDay?'active':''}" data-day="${i}"><small>${dayNames[i]}</small><b>${d.getDate()}</b></button>`).join('');
  const key = keys[state.selectedDay];
  $('#schedule-date').textContent = weekDates[state.selectedDay].toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
  const lessons = state.lessonsByDay[key] || state.lessonsByDay[dates[state.selectedDay]] || [];
  $('#schedule-lessons').innerHTML = lessons.length ? lessons.map(lessonCard).join('') : '<div class="lesson"><div class="lesson-info"><b>Расписание не найдено</b><small>На этот день уроки не опубликованы</small></div></div>';
  $('#today-lessons').innerHTML = (state.lessonsByDay[key] || []).slice(0,3).map(lessonCard).join('') || '<div class="lesson"><div class="lesson-info"><b>На сегодня уроков нет</b><small>Данные загружены из дневника</small></div></div>';
}
function renderHomework() {
  const tasks = state.homework;
  const done = tasks.filter(t=>localStorage.getItem('task-'+t.id)==='1').length;
  $('#done-count').textContent = done + ' из ' + tasks.length;
  $('#homework-bar').style.width = tasks.length ? (done/tasks.length*100)+'%' : '0%';
  $('#homework-list').innerHTML = tasks.map(t=>{
    const checked = localStorage.getItem('task-'+t.id)==='1';
    return `<label class="task ${checked?'done':''}"><input type="checkbox" data-task="${escapeHtml(t.id)}" ${checked?'checked':''}><div><b>${escapeHtml(t.subject)}</b><small>${escapeHtml(t.title)} · ${escapeHtml(t.due)}</small></div></label>`;
  }).join('') || '<p class="muted">Домашних заданий пока нет</p>';
}
async function loadStudentData() {
  showMessage('Загружаю оценки и расписание…', 'info');
  const periodsPayload = await request('getperiods', { weeks: true, show_disabled: true });
  const periodsResult = resultOf(periodsPayload);
  const students = periodsResult?.students || [];
  if (!students.length) throw new Error('ElJur не вернул список учеников для этого аккаунта.');
  const student = students[0];
  state.studentId = String(student.name || student.studentId || student.id || '');
  state.studentName = student.title || student.fullname || 'Ученик';
  state.periods = student.periods || [];
  if (!state.studentId) throw new Error('Не удалось определить ID ученика в ответе ElJur.');
  const period = state.periods.filter(p=>p.start && p.end).slice(-1)[0];
  const days = period ? String(period.start) + '-' + String(period.end) : '';
  const [marksPayload, schedulePayload, diaryPayload] = await Promise.all([
    request('getmarks', { student: state.studentId, days }),
    request('getschedule', { student: state.studentId, days, rings: true }),
    request('getdiary', { student: state.studentId, days, rings: true })
  ]);
  state.grades = normalizeMarks(resultOf(marksPayload));
  state.lessonsByDay = normalizeSchedule(resultOf(schedulePayload));
  state.homework = normalizeHomework(resultOf(diaryPayload));
  renderGrades(); renderSchedule(); renderHomework();
  $('#student-name').textContent = state.studentName;
  $('#student-status').textContent = 'Подключено к ElJur';
  $('#demo-note').textContent = 'Данные загружены из электронного дневника';
  $('#login-screen').classList.add('hidden');
  showTab('home');
  showMessage('', 'info');
}
async function loginWithEsia() {
  const button = $('#esia-login-button');
  button.disabled = true;
  button.textContent = 'Открываем Госуслуги…';
  showMessage('Сейчас откроется защищённая авторизация ЕСИА. Пароль вводится только на официальной странице Госуслуг.', 'info');
  try {
    if (!CapacitorHttp || !EsiaAuth?.start) throw new Error('Вход через ЕСИА доступен в Android-приложении.');
    const auth = await EsiaAuth.start();
    if (!auth?.url) throw new Error('ЕСИА не вернула результат авторизации. Попробуй ещё раз.');
    const callback = new URL(auth.url);
    const token = callback.searchParams.get('token') || '';
    const vendor = callback.searchParams.get('vendor') || '';
    const login = callback.searchParams.get('login') || '';
    const vToken = callback.searchParams.get('v_token') || '';
    state.authToken = '';
    state.vendor = '';
    if (token && vendor) {
      state.authToken = token;
      state.vendor = vendor;
    } else if (vToken) {
      const vendorsPayload = await request('getusersvendors', { v_token: vToken });
      const vendorsResult = resultOf(vendorsPayload);
      const vendors = Array.isArray(vendorsResult) ? vendorsResult : (vendorsResult?.vendors || vendorsResult?.result || []);
      if (!vendors.length) throw new Error('ЕСИА подтвердила вход, но ElJur не вернул список школ.');
      const chosen = vendors[0];
      state.authToken = chosen.token || '';
      state.vendor = chosen.vendor || '';
      if (!state.authToken || !state.vendor) throw new Error('ElJur не вернул токен выбранной школы.');
    } else {
      throw new Error('ElJur вернул неполный ответ после входа через ЕСИА.');
    }
    saveSession();
    await loadStudentData();
  } catch (error) {
    showMessage(error.message || 'Не удалось войти через Госуслуги. Попробуй ещё раз.');
  } finally {
    button.disabled = false;
    button.textContent = 'Войти через Госуслуги';
  }
}

function showTab(tab) {
  document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===tab));
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
  window.scrollTo({top:0,behavior:'smooth'});
}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tab)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.go)));
$('#week-strip').addEventListener('click',e=>{const b=e.target.closest('[data-day]');if(!b)return;state.selectedDay=Number(b.dataset.day);renderSchedule();});
$('#grade-filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));const f=b.dataset.filter;$('#all-grades').innerHTML=state.grades.filter(g=>f==='Все'||g.subject===f).map(gradeCard).join('')||'<p class="muted">Оценок нет</p>';});
$('#homework-list').addEventListener('change',e=>{if(!e.target.matches('[data-task]'))return;localStorage.setItem('task-'+e.target.dataset.task,e.target.checked?'1':'0');renderHomework();});
$('#esia-login-button').addEventListener('click',loginWithEsia);
$('#logout-button').addEventListener('click',()=>{clearSession();state.authToken='';state.vendor='';state.studentId='';state.grades=[];state.lessonsByDay={};state.homework=[];$('#login-screen').classList.remove('hidden');showTab('home');});
$('#portal-login').addEventListener('click',async()=>{try{await Browser.open({url:'https://eschool.gov45.ru/'})}catch{window.open('https://eschool.gov45.ru/','_blank')}});
$('#today-label').textContent = new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'}).toUpperCase();

// Restore the ESIA session after the app is reopened or Android recreates the WebView.
(async function resumeSavedSession() {
  if (!restoreSession()) return;
  const button = $('#esia-login-button');
  button.disabled = true;
  button.textContent = 'Подключаем дневник…';
  showMessage('Восстанавливаю вход и загружаю дневник…', 'info');
  try {
    await loadStudentData();
  } catch (error) {
    // Keep credentials for temporary network/server errors; the user can retry without logging in again.
    showMessage('Не удалось загрузить дневник: ' + (error.message || 'ошибка соединения') + '. Нажми «Войти через Госуслуги», если сессия истекла.');
    $('#login-screen').classList.remove('hidden');
  } finally {
    button.disabled = false;
    button.textContent = 'Войти через Госуслуги';
  }
})();

// Grade calculator works on real marks loaded from ElJur.
const calcSubject=$('#calc-subject'),calcMarks=$('#calc-marks'),calcTarget=$('#calc-target'),calcResult=$('#calc-result');
function fillSubjectMarks(){const subject=calcSubject.value;const values=state.grades.filter(g=>g.subject===subject).map(g=>g.value);calcMarks.value=values.length?values.join(', '):'';calcResult.className='calc-result';calcResult.innerHTML='<span class="result-orb">✦</span><div><b>Готов посчитать!</b><small>Проверь оценки и нажми «Рассчитать»</small></div>'}
calcSubject.addEventListener('change',fillSubjectMarks);
$('#calc-button').addEventListener('click',()=>{
 const marks=calcMarks.value.split(/[;,\s]+/).filter(Boolean).map(Number);
 if(!marks.length||marks.some(n=>!Number.isInteger(n)||n<2||n>5)){calcResult.className='calc-result warning';calcResult.innerHTML='<span class="result-orb">!</span><div><b>Проверь оценки</b><small>Введи числа от 2 до 5 через запятую</small></div>';return;}
 const target=Number(calcTarget.value),sum=marks.reduce((a,b)=>a+b,0),current=sum/marks.length,needed=Math.ceil(target*(marks.length+1)-sum-1e-9);
 calcResult.className='calc-result '+(needed<=5?'success':'warning');
 let title,detail;
 if(current>=target){title='Цель уже достигнута! 🎉';detail='Текущий средний балл: '+current.toFixed(2).replace('.',',');}
 else if(needed<=5){title='Нужна оценка: '+Math.max(2,needed);detail='Чтобы получить средний балл '+target.toFixed(1).replace('.',',')+', следующая оценка должна быть не ниже '+Math.max(2,needed)+'.';}
 else{title='Одной оценки не хватит';detail='Для такой цели понадобится несколько хороших оценок.';}
 calcResult.innerHTML='<span class="result-orb">✦</span><div><b>'+title+'</b><small>'+detail+'</small></div>';
});
