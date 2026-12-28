import { facts, notices } from './assistant/profile.js';
import { checkedPlan, guard, localSearch, language } from './assistant/policy.js';

const api = 'https://thienvu-assistant.thiennvu1914.workers.dev';
const ui = {
  vi: {
    title:'Hỏi về Thiên Vũ', input:'Hỏi về Thiên Vũ…', send:'Gửi câu hỏi', reset:'Xóa cuộc trò chuyện',
    hello:'Chào bạn! Mình là trợ lý của Thiên Vũ. Bạn muốn biết Vũ đã làm gì với AI, từng làm ở đâu hay đang có những kỹ năng nào?',
    quick:[['Kinh nghiệm','Vũ từng làm việc ở đâu?'],['Dự án AI','Vũ có những dự án AI nào?'],['Kỹ năng','Thế mạnh kỹ thuật của Vũ là gì?'],['Liên hệ','Làm sao để liên hệ với Vũ?']],
    follow:[['ViMUNCH','Vũ làm gì trong ViMUNCH?'],['Trợ lý y tế','Vũ ứng dụng RAG trong dự án y tế thế nào?'],['Nhận diện món ăn','Dự án nhận diện món ăn có kết quả gì?']],
    sections:{about:'Giới thiệu',education:'Học vấn',experience:'Kinh nghiệm',projects:'Dự án',skills:'Kỹ năng',publication:'Bài báo',contact:'Liên hệ',resume:'Tải CV'},
    pending:'Đang tìm trong hồ sơ…', basic:'Hồ sơ', ai:'Claude',
    local:'Tra cứu trên thiết bị từ hồ sơ công khai. Chưa kết nối Claude.',
    online:'Câu hỏi được gửi tới Claude để tra cứu hồ sơ công khai. Đừng nhập thông tin nhạy cảm.',
    limited:'Đã đến giới hạn lượt hỏi Claude. Câu trả lời này dùng tra cứu trên thiết bị.',
    failed:'Claude tạm thời chưa phản hồi. Câu trả lời này dùng tra cứu trên thiết bị.'
  },
  en: {
    title:'Ask about Thien Vu', input:'Ask about Thien Vu…', send:'Send question', reset:'Clear conversation',
    hello:'Hi! I’m Thien Vu’s portfolio assistant. What would you like to know about his work, AI projects or skills?',
    quick:[['Experience','Where has Vu worked?'],['AI projects','What AI projects has Vu built?'],['Skills','What are his technical skills?'],['Contact','How can I contact Vu?']],
    follow:[['ViMUNCH','What did Vu do on ViMUNCH?'],['Healthcare','How did Vu use RAG in healthcare?'],['Food detection','What results did Vu get with food detection?']],
    sections:{about:'About',education:'Education',experience:'Experience',projects:'Projects',skills:'Skills',publication:'Publication',contact:'Contact',resume:'Download CV'},
    pending:'Checking the portfolio…',basic:'Profile',ai:'Claude',
    local:'Searching the public profile on this device. Claude is not connected.',
    online:'Questions are sent to Claude to search this public profile. Please omit sensitive information.',
    limited:'Claude’s request limit was reached. This answer uses local profile search.',
    failed:'Claude is unavailable. This answer uses local profile search.'
  }
};

const $ = selector => document.querySelector(selector);
const form = $('#askVu'), input = $('#question'), send = form.querySelector('button');
const log = $('#conversation'), actions = $('#chatActions'), clear = $('#clearChat');
const lang = () => document.documentElement.lang === 'vi' ? 'vi' : 'en';
let connected = false, previous = [], current = null, greeting, warning = '';
function mode() {
  const t = ui[lang()];
  $('#chatMode').textContent = connected ? t.ai : t.basic;
  $('#chatNote').textContent = warning ? t[warning] + (connected ? ' ' + t.online : '') : connected ? t.online : t.local;
}
function controls() {
  const t = ui[lang()];
  send.disabled = Boolean(current) || !input.value.trim();
  input.readOnly = Boolean(current);
  actions.replaceChildren();
  for (const [label,question] of (previous.includes('projects') ? t.follow : t.quick)) {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = label;
    button.disabled = Boolean(current);
    button.addEventListener('click', () => ask(question));
    actions.append(button);
  }
}
function sync() {
  const t = ui[lang()];
  greeting.textContent = t.hello; input.placeholder = t.input;
  for (const [node,label] of [[input,t.title],[log,t.title],[send,t.send],[clear,t.reset]]) node.setAttribute('aria-label',label);
  clear.title = t.reset;
  controls(); mode();
}
function message(text, type='') {
  const node = document.createElement('div');
  node.className = 'chat-msg ' + type;
  node.textContent = text;
  log.append(node);
  log.scrollTop = log.scrollHeight;
  return node;
}
function reset() {
  current?.abort(); current = null;
  input.disabled = false; input.value = ''; warning = ''; previous = [];
  log.replaceChildren(); greeting = message('');
  sync();
}
function show(plan,locale) {
  const {kind,ids} = plan;
  const text = kind==='answer' ? ids.map(id=>facts[id][locale]).join('\n\n') : notices[kind][locale];
  const node = message(text);
  const links = ids.map(id=>id==='resume'?'resume':facts[id].section);
  if (kind==='unknown') links.push('contact');
  if (links.length) node.append(document.createElement('br'));
  for (const name of new Set(links)) {
    const a = document.createElement('a');
    a.textContent = ui[locale].sections[name] + ' ↗';
    a.href = name==='resume' ? $('#resumeBtn').href : '#' + name;
    if (name==='resume') { a.target='_blank'; a.rel='noopener'; }
    node.append(a);
  }
  if (ids.length) previous = ids;
  while (log.children.length>31) log.children[1].remove();
  log.scrollTop = Math.min(log.scrollHeight - log.clientHeight,
    log.scrollTop + node.getBoundingClientRect().top - log.getBoundingClientRect().top - 10);
}
async function ask(value) {
  const question = value.trim();
  if (!question || current || question.length>500) return;
  const locale = language(question,lang());
  input.value = ''; warning = ''; mode();
  const controller = new AbortController();
  current = controller; controls();
  message(question,'user');
  const waiting = message(ui[locale].pending,'pending');
  const timer = setTimeout(()=>controller.abort(),20000);
  let plan = guard(question);
  try {
    if (!plan && connected) {
      const response = await fetch(api+'/chat',{
        method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
        headers:{'Content-Type':'application/json'}, signal:controller.signal,
        body:JSON.stringify({question,previous})
      });
      if (!response.ok) throw new Error(response.status===429?'limited':'failed');
      plan = checkedPlan(await response.json());
      if (!plan) throw new Error('failed');
    }
  } catch (err) {
    if (current===controller) warning = err.message==='limited' ? 'limited' : 'failed';
  } finally { clearTimeout(timer); }
  if (current!==controller) return;
  waiting.remove();
  show(plan || localSearch(question,previous),locale);
  current=null; controls(); mode();
  if (matchMedia('(pointer:fine)').matches) input.focus({preventScroll:true});
}
clear.addEventListener('click',()=>{ reset(); input.focus({preventScroll:true}); });
form.addEventListener('submit',e=>{e.preventDefault();ask(input.value);});
input.addEventListener('input',()=>{send.disabled=Boolean(current)||!input.value.trim();});
document.addEventListener('portfolio-language', sync);
reset();

// Only check configuration when the visitor approaches the chat. No paid call here.
const observer = new IntersectionObserver(async ([entry])=>{
  if (!entry.isIntersecting) return;
  observer.disconnect();
  const check = new AbortController();
  const timer = setTimeout(()=>check.abort(),4500);
  try {
    const response = await fetch(api+'/health',{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:check.signal});
    if (!response.ok) return;
    const state = await response.json();
    connected = state.service==='thienvu.assistant' && state.version===1 && state.configured===true;
    mode();
  } catch { /* The local profile remains available. */ }
  finally { clearTimeout(timer); }
},{rootMargin:'300px'});
observer.observe($('#chat'));
