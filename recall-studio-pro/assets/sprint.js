// Additional study data stays in the same deck-local browser record as the ratings.
S.activity??={}; S.errors??={}; S.lastDay??={};
const hour=3600000;
function dayKey(d=new Date()){
 const pad=n=>String(n).padStart(2,'0');
 return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
}
function recordStudy(card,mark){
 dropRestoreUndo();
 const id=card.id,day=dayKey(),before={day,last:S.lastDay[id],errors:S.errors[id],review:S.reviews[id]};
 scheduleReview(card,mark);
 S.activity[day]=(S.activity[day]||0)+1;
 S.lastDay[id]=day;
 if(mark<3)S.errors[id]=(S.errors[id]||0)+1;
 return before
}
function undoStudy(id,before){
 if(before.review)S.reviews[id]=before.review;else delete S.reviews[id];
 S.activity[before.day]=Math.max(0,(S.activity[before.day]||0)-1);
 if(before.last)S.lastDay[id]=before.last;else delete S.lastDay[id];
 if(before.errors)S.errors[id]=before.errors;else delete S.errors[id]
}
function node(tag,text,cls=''){
 const n=document.createElement(tag);n.className=cls;n.textContent=text;return n
}
function chaptersOf(items){
 const map=new Map();
 for(const c of items){
  if(!map.has(c.u))map.set(c.u,[]);
  map.get(c.u).push(c)
 }
 return map
}
function daySummary(){
 const week=$('week'),mastery=$('mastery');
 week.replaceChildren();mastery.replaceChildren();
 for(let i=6;i>=0;i--){
  const date=new Date();date.setDate(date.getDate()-i);
  const n=S.activity[dayKey(date)]||0;
  const slot=node('div',i?(date.getMonth()+1)+'/'+date.getDate():'今天',n?'studied':'');
  slot.append(node('b',String(n)));week.append(slot)
 }
 for(const [name,set] of chaptersOf(cards)){
  const passed=set.filter(c=>S.marks[c.id]===3).length;
  const row=node('div','','row'),bar=node('progress','');
  bar.max=set.length;bar.value=passed;bar.setAttribute('aria-label',name);
  row.append(node('span',name),bar,node('small',passed+' / '+set.length));
  mastery.append(row)
 }
}
function countdown(){
 if(!S.deadline)return '冲刺计划';
 const mins=Math.ceil((S.deadline-Date.now())/60000);
 if(mins<=0)return '考试时间已到';
 if(mins<60)return '剩 '+mins+' 分';
 if(mins<=1440)return '剩 '+Math.floor(mins/60)+'时'+(mins%60||'')+(mins%60?'分':'');
 const days=Math.floor(mins/1440),hours=Math.floor(mins/60)%24;
 return '剩 '+days+'天'+(hours?hours+'时':'')
}
function priorities(){
 const left=S.deadline?(S.deadline-Date.now())/hour:Infinity;
 const today=dayKey(),recent=c=>S.lastDay[c.id]===today;
 const fresh=c=>!S.marks[c.id],flag=c=>!!S.stars[c.id];
 const due=isDue;
 const pool=cards.filter(c=>due(c)||weak(c)||flag(c)||fresh(c));
 const order=pool.length?pool:cards;
 const rank=c=>Number(weak(c))*4+Number(flag(c))*2+Number(fresh(c));
 const highFirst=items=>[...items].sort((a,b)=>Number(due(b))-Number(due(a))||Number(recent(a))-Number(recent(b))||rank(b)-rank(a));
 if(left<=0)return {title:'考试时间已到',tip:'可清除时间，或设置下一次考试。',items:[]};
 if(left<=2){
  const key=cards.filter(c=>weak(c)||flag(c)||due(c));
  return {title:'最后两小时 · 过一遍速记表',tip:'先看薄弱和星标题。还没有标记时，优先挑未背题。',items:highFirst(key.length?key:order).slice(0,12)}
 }
 if(left<=24)return {title:'考前一天 · 先补薄弱点',tip:'先看没练过的薄弱题和星标题，再用剩余时间补新题。',items:highFirst(order).slice(0,20)};
 if(left<=72)return {title:'三天冲刺 · 重点穿插新题',tip:'优先复习薄弱题和星标题。今天练过的放在后面。',items:highFirst(order).slice(0,30)};
 const days=Number.isFinite(left)?Math.ceil(left/24):7;
 const open=cards.filter(c=>due(c)||(!recent(c)&&S.marks[c.id]!==3));
 const review=highFirst(open.filter(c=>due(c)||weak(c))).slice(0,5);
 const newSet=open.filter(fresh);
 const quota=Math.ceil(newSet.length/Math.max(1,days-1));
 const items=[...review,...newSet.slice(0,quota)];
 return {title:S.deadline?'分章复习 · 留出最后一天回顾':'先试一轮 · 按 7 天安排',
  tip:items.length?'先看 '+review.length+' 道到期或薄弱题，再按章节背 '+(items.length-review.length)+' 道新题。':'已没有待分配的新题。可以回顾星标和已学内容。',
  items:items.length?items:highFirst(order).slice(0,10)}
}
function planView(){
 updateQueue();
 $('timeLeft').textContent=countdown();
 if(!$('plan').open)return;
 const next=priorities(),box=$('advice');
 $('clearDate').hidden=!S.deadline;
 $('deadlineText').textContent=S.deadline?countdown()+' · '+new Date(S.deadline).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'请选择考试时间，也可直接试练。';
 box.querySelector('h3').textContent=next.title;
 box.querySelector('p').textContent=next.tip;
 $('launch').textContent='开始练习 · '+next.items.length+' 题';
 $('launch').hidden=$('quickNotes').hidden=!next.items.length;
 $('launch').onclick=()=>{
  $('plan').close();S.tab=0;S.kind=S.unit=S.query='';pool=cards;
  practice(next.items,'考前冲刺')
 };
 daySummary()
}
function dateInput(){
 $('deadline').value=S.deadline?new Date(S.deadline-new Date(S.deadline).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
 $('deadline').setCustomValidity('')
}
function changeDeadline(t){
 dropRestoreUndo();
 S.deadline=t;dateInput();save();planView()
}
$('dateForm').onsubmit=e=>{
 e.preventDefault();
 const t=new Date($('deadline').value).getTime();
 if(!Number.isFinite(t)||t<=Date.now()){
  $('deadline').setCustomValidity('请选择未来的考试时间');$('deadline').reportValidity();return
 }
 changeDeadline(t)
};
$('deadline').oninput=()=>$('deadline').setCustomValidity('');
$('clearDate').onclick=()=>changeDeadline(0);
for(const b of $('shortcuts').children)b.onclick=()=>changeDeadline(Date.now()+Number(b.dataset.hours)*hour);
$('planBtn').onclick=()=>{cancelUndo();dateInput();$('plan').showModal();planView()};
$('warm').onclick=()=>{S.warm=!S.warm;S.dark=false;theme();save()};
planView();setInterval(planView,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)planView()});

// Each occurrence is a separate control. Only insert a word when it is revealed.
$('gapBtn').onclick=()=>{
 if(exercise==='关键词挖空')refresh(true);
 else practice(pool.filter(c=>c.gaps),'关键词挖空')
};
function drawGaps(card){
 const box=$('gaps');box.replaceChildren();
 box.hidden=exercise!=='关键词挖空'||!!shown||!card.gaps;
 if(box.hidden)return;
 let index=0;
 for(const row of card.gaps){
  const line=node('p','');
  row.forEach((word,i)=>{
   if(i%2===0){line.append(word);return}
   const b=btn('第 '+(++index)+' 空',()=>{
    b.replaceWith(node('mark',word));
    if(!box.querySelector('button'))answer(card.a.length)
   });
   line.append(b)
  });box.append(line)
 }
}
function revealOne(card){
 const b=$('gaps').querySelector('button');
 if(b)b.click();else answer(card.a.length)
}

// A separate print root avoids printing navigation, hidden answers or exam drafts.
function notesItems(){
 switch($('sheetRange').value){
  case 'current':return group;
  case 'sprint':return priorities().items;
  case 'stars':return subset(3);
  case 'weak':return subset(4);
  case 'due':return dueCards();
  case 'often':return cards.filter(c=>S.errors[c.id]>=2);
  default:return cards
 }
}
let layout='study';
function setLayout(name){
 layout=name;
 for(const b of $('layouts').children)b.setAttribute('aria-pressed',b.dataset.layout===name);
 $('sheetHeading').textContent={study:'考前速记表',paper:'空白试卷',answers:'参考答案',both:'空白试卷与答案'}[name];
 fillSheet()
}
for(const b of $('layouts').children)b.onclick=()=>setLayout(b.dataset.layout);
function sheetSection(page,list,mode){
 let number=0;
 if(mode==='paper')page.append(node('div','姓名 ____________　日期 ____________','paperName'));
 if(mode==='answers'){
  page.append(node('h2','参考答案',layout==='both'?'answerPage':'answerTitle'))
 }
 for(const [name,items] of chaptersOf(list)){
  page.append(node('h3',name));
  for(const c of items){
   const block=node('div','','noteItem');
   const title=(++number)+'. '+c.q+(c.target>=0?'（标注 '+(c.target+1)+'）':'');
   block.append(node('b',title));
   if(c.ctx&&mode!=='answers')block.append(node('p',c.ctx,'sheetContext'));
   if(c.choices&&mode!=='answers'){
    const opts=node('div','','printedChoices');
    c.choices.forEach((value,i)=>opts.append(node('p',letter(i)+'. '+value)));
    block.append(opts)
   }
   if(c.s===2){
    const figure=node('span','','sheetFigure'),img=node('img','');
    img.src=images[c.img];img.alt='练习图';figure.append(img);
    cover(figure,c,mode!=='paper');block.append(figure)
   }
   if(mode==='paper'){
    const lines=c.choices?1:Math.max(2,Math.min(6,c.a.length+1));
    for(let i=0;i<lines;i++)block.append(node('div','','ruleLine'))
   }else{
    for(const line of c.a)block.append(node('p',line));
    if(c.note)block.append(node('small',c.note));
    block.append(node('small',c.k+' · '+c.ref))
   }
   page.append(block)
  }
 }
}
function fillSheet(){
 const scope=notesItems(),kind=$('sheetKind');
 options('sheetKind','全部题型','k',scope,kind.value);
 const list=scope.filter(c=>!kind.value||c.k===kind.value);
 const page=$('sheetBody');page.replaceChildren();
 $('sheetCount').textContent=list.length?deckTitle+' · '+list.length+' 题':'此范围暂无题目，试试其他范围。';
 $('printSheet').disabled=!list.length;
 if(!list.length)return;
 if(layout==='both'){
  sheetSection(page,list,'paper');sheetSection(page,list,'answers')
 }else sheetSection(page,list,layout)
}
function showSheet(range){
 const field=$('sheetRange');field.replaceChildren();
 for(const [id,label] of Object.entries({all:'整套题库',current:'当前列表',sprint:'冲刺清单',stars:'我的重点',weak:'薄弱题',due:'到期复习',often:'薄弱累计 ≥ 2 次'}))
  field.add(new Option(label,id));
 field.value=range;$('sheetKind').replaceChildren();setLayout('study');$('sheet').showModal()
}
$('sheetRange').onchange=()=>{$('sheetKind').replaceChildren();fillSheet()};
$('sheetKind').onchange=fillSheet;
$('notesBtn').onclick=()=>showSheet(group.length?'current':'all');
$('quickNotes').onclick=()=>{$('plan').close();showSheet('sprint')};
$('sheet').addEventListener('close',()=>{if(!$('sheet').open)$('sheetBody').replaceChildren()});
window.addEventListener('beforeprint',()=>{
 if(!$('sheet').open||$('printSheet').disabled||$('printed'))return;
 const paper=node('div','','printOnly');paper.id='printed';
 paper.append(node('h2',$('sheetCount').textContent+(layout==='paper'||layout==='both'?' · 自测试卷':'')));
 for(const child of $('sheetBody').children)paper.append(child.cloneNode(true));
 document.body.append(paper)
});
window.addEventListener('afterprint',()=>$('printed')?.remove());
$('printSheet').onclick=()=>window.print();
