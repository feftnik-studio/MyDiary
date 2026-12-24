import { Browser } from '@capacitor/browser';

const grades = [
  {subject:'Математика', detail:'Контрольная работа · 18 декабря', value:5, date:'18 дек'},
  {subject:'Русский язык', detail:'Диктант · 17 декабря', value:4, date:'17 дек'},
  {subject:'История', detail:'Ответ у доски · 16 декабря', value:5, date:'16 дек'},
  {subject:'Английский язык', detail:'Словарный диктант · 15 декабря', value:4, date:'15 дек'},
  {subject:'Физика', detail:'Самостоятельная работа · 14 декабря', value:5, date:'14 дек'},
  {subject:'Математика', detail:'Домашняя работа · 13 декабря', value:4, date:'13 дек'},
  {subject:'Биология', detail:'Практическая работа · 12 декабря', value:5, date:'12 дек'},
  {subject:'Русский язык', detail:'Упражнение · 11 декабря', value:5, date:'11 дек'},
  {subject:'История', detail:'Тест · 10 декабря', value:4, date:'10 дек'},
  {subject:'География', detail:'Контурная карта · 9 декабря', value:5, date:'9 дек'},
  {subject:'Математика', detail:'Самостоятельная работа · 8 декабря', value:4, date:'8 дек'},
  {subject:'Физкультура', detail:'Нормативы · 7 декабря', value:5, date:'7 дек'}
];
const week = [
  [{time:'08:30',name:'Математика',teacher:'Алгебра',room:'214'},{time:'09:25',name:'Русский язык',teacher:'Практика',room:'108'},{time:'10:25',name:'История',teacher:'Новая история',room:'305'},{time:'11:20',name:'Английский',teacher:'Группа 1',room:'212'},{time:'12:15',name:'Физкультура',teacher:'Спортзал',room:'Зал'}],
  [{time:'08:30',name:'Физика',teacher:'Механика',room:'310'},{time:'09:25',name:'Математика',teacher:'Геометрия',room:'214'},{time:'10:25',name:'Биология',teacher:'Практика',room:'117'},{time:'11:20',name:'Литература',teacher:'Чтение',room:'108'}],
  [{time:'08:30',name:'Русский язык',teacher:'Грамматика',room:'108'},{time:'09:25',name:'География',teacher:'Материки',room:'205'},{time:'10:25',name:'Математика',teacher:'Алгебра',room:'214'},{time:'11:20',name:'Химия',teacher:'Лабораторная',room:'312'}],
  [{time:'08:30',name:'История',teacher:'История России',room:'305'},{time:'09:25',name:'Физика',teacher:'Оптика',room:'310'},{time:'10:25',name:'Английский',teacher:'Группа 1',room:'212'},{time:'11:20',name:'Информатика',teacher:'Практика',room:'19'}],
  [{time:'08:30',name:'Математика',teacher:'Геометрия',room:'214'},{time:'09:25',name:'Литература',teacher:'Анализ текста',room:'108'},{time:'10:25',name:'Биология',teacher:'Экология',room:'117'},{time:'11:20',name:'Физкультура',teacher:'Спортзал',room:'Зал'}],
  [],[]
];
const tasks = [
  {id:1,subject:'Математика',title:'Номера 245, 247 на странице 86',due:'Завтра · до урока'},
  {id:2,subject:'Русский язык',title:'Выучить правило о причастии',due:'Завтра · до урока'},
  {id:3,subject:'История',title:'Подготовить сообщение по теме',due:'Пятница'},
  {id:4,subject:'Английский язык',title:'Workbook, page 42',due:'Пятница'}
];
const $ = s => document.querySelector(s);
const avg = (grades.reduce((s,g)=>s+g.value,0)/grades.length).toFixed(1);
$('#average').textContent=avg; $('#grades-average').textContent=avg;
$('#grade-count').textContent=`${grades.length} оценок`; $('#grades-count').textContent=grades.length;
$('#fives-count').textContent=grades.filter(g=>g.value===5).length;
$('#average-bar').style.width=`${Number(avg)*20}%`;
const calcSubject=$('#calc-subject'),calcMarks=$('#calc-marks'),calcTarget=$('#calc-target'),calcResult=$('#calc-result');
function fillSubjectMarks(){const subject=calcSubject.value;const values=grades.filter(g=>g.subject===subject).map(g=>g.value);calcMarks.value=values.length?values.join(', '):'';calcResult.className='calc-result';calcResult.innerHTML='<span class="result-orb">✦</span><div><b>Готов посчитать!</b><small>Проверь оценки и нажми «Рассчитать»</small></div>'}
calcSubject.addEventListener('change',fillSubjectMarks);
$('#calc-button').addEventListener('click',()=>{
 const raw=calcMarks.value.split(/[;,\\s]+/).filter(Boolean);
 const marks=raw.map(Number);
 if(!marks.length||marks.some(n=>!Number.isInteger(n)||n<2||n>5)){
  calcResult.className='calc-result warning';
  calcResult.innerHTML='<span class="result-orb">!</span><div><b>Проверь оценки</b><small>Введи числа от 2 до 5 через запятую, например 5, 4, 3</small></div>';return;
 }
 const target=Number(calcTarget.value),sum=marks.reduce((a,b)=>a+b,0),current=sum/marks.length;
 const needed=Math.ceil(target*(marks.length+1)-sum-1e-9);
 calcResult.className='calc-result '+(needed<=5?'success':'warning');
 let title,detail;
 if(current>=target){title='Цель уже достигнута! 🎉';detail='Текущий средний балл: '+current.toFixed(2).replace('.',',')+'. Можно продолжать в том же духе.'}
 else if(needed<=2){title='Хватит даже тройки';detail='Чтобы сохранить средний балл '+target.toFixed(1).replace('.',',')+', следующая оценка может быть 2 или выше.'}
 else if(needed<=5){title='Нужна оценка: '+needed;detail='Сейчас средний балл '+current.toFixed(2).replace('.',',')+'. Для цели '+target.toFixed(1).replace('.',',')+' следующая оценка должна быть не ниже '+needed+'.'}
 else{title='Одной оценки не хватит';detail='Для среднего '+target.toFixed(1).replace('.',',')+' одной следующей оценки недостаточно. Продолжай получать хорошие оценки — средний балл будет расти.'}
 calcResult.innerHTML='<span class="result-orb">✦</span><div><b>'+title+'</b><small>'+detail+'</small></div>';
});

function gradeCard(g){return `<div class="grade"><div class="grade-subject"><b>${g.subject}</b><small>${g.detail}</small></div><small class="muted">${g.date}</small><div class="grade-value ${g.value===4?'four':g.value===3?'three':''}">${g.value}</div></div>`}
function lessonCard(l){return `<div class="lesson"><div class="lesson-time">${l.time}</div><div class="lesson-color"></div><div class="lesson-info"><b>${l.name}</b><small>${l.teacher}</small></div><span class="room">${l.room}</span></div>`}
$('#recent-grades').innerHTML=grades.slice(0,3).map(gradeCard).join('');
$('#all-grades').innerHTML=grades.map(gradeCard).join('');
$('#today-lessons').innerHTML=week[0].slice(0,3).map(lessonCard).join('');
let selectedDay=0;
const dayNames=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const dateBase=new Date();
function renderWeek(){
 const monday=new Date(dateBase); monday.setDate(dateBase.getDate()-((dateBase.getDay()+6)%7));
 $('#week-strip').innerHTML=dayNames.map((d,i)=>{let dt=new Date(monday);dt.setDate(monday.getDate()+i);return `<button class="day ${i===selectedDay?'active':''}" data-day="${i}"><small>${d}</small><b>${dt.getDate()}</b></button>`}).join('');
 const dt=new Date(monday);dt.setDate(monday.getDate()+selectedDay);
 $('#schedule-date').textContent=dt.toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
 $('#schedule-lessons').innerHTML=week[selectedDay].length?week[selectedDay].map(lessonCard).join():'<div class="lesson"><div class="lesson-info"><b>Уроков нет 🎉</b><small>Можно отдохнуть!</small></div></div>';
}
renderWeek();
$('#week-strip').addEventListener('click',e=>{const b=e.target.closest('[data-day]');if(!b)return;selectedDay=Number(b.dataset.day);renderWeek()});
$('#grade-filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));const f=b.dataset.filter;$('#all-grades').innerHTML=grades.filter(g=>f==='Все'||g.subject.startsWith(f)).map(gradeCard).join('')||'<p class="muted">Оценок пока нет</p>'});
function renderTasks(){const done=tasks.filter(t=>localStorage.getItem('task-'+t.id)==='1').length;$('#done-count').textContent=`${done} из ${tasks.length}`;$('#homework-bar').style.width=`${done/tasks.length*100}%`;$('#homework-list').innerHTML=tasks.map(t=>{const checked=localStorage.getItem('task-'+t.id)==='1';return `<label class="task ${checked?'done':''}"><input type="checkbox" data-task="${t.id}" ${checked?'checked':''}><div><b>${t.subject}</b><small>${t.title} · ${t.due}</small></div></label>`}).join()}
renderTasks();
$('#homework-list').addEventListener('change',e=>{if(!e.target.matches('[data-task]'))return;localStorage.setItem('task-'+e.target.dataset.task,e.target.checked?'1':'0');renderTasks()});
function showTab(tab){document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===tab));document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));window.scrollTo({top:0,behavior:'smooth'})}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tab)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.go)));
$('#today-label').textContent=new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'}).toUpperCase();
$('#portal-login').addEventListener('click',async()=>{const url='https://eschool.gov45.ru/';try{await Browser.open({url})}catch{window.open(url,'_blank')}});
if('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
