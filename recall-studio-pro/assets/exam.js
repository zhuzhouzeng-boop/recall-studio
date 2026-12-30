// Draft answers live only in this page. Commit ratings once, at the end of review.
(()=>{
 const modal=$('exam'), panel=$('examPanel'), controls=$('examButtons');
 if(deck.overview){
  const box=$('overview'), lines=box.querySelectorAll('span');
  box.querySelector('summary').textContent=deck.overview.title;
  lines[0].textContent=deck.overview.before;
  lines[1].textContent=deck.overview.after;
  box.hidden=false
 }
 const chapters=new Map();
 for(const card of cards){
  if(!chapters.has(card.u))chapters.set(card.u,[]);
  chapters.get(card.u).push(card);
 }
 const selected=new Set(chapters.keys());
 let onlyStars=false, limit=10, round=null, type='';
 const hasChoices=cards.some(c=>c.choices);
 function el(tag,txt='',cls=''){
  const node=document.createElement(tag);
  node.className=cls;
  node.textContent=txt;
  return node
 }
 function frame(title,hint){
  panel.replaceChildren();
  panel.scrollTop=0;
  controls.replaceChildren();
  $('examTitle').textContent=title;
  $('examTip').textContent=hint;
  $('examDiscard').hidden=!round||round.phase==='result';
  $('examLabel').textContent=!round?'模拟自测':round.phase==='result'?'自测结果':'继续自测';
  modal.scrollTop=0;
  $('examTitle').focus({preventScroll:true})
 }
 function toggle(text,checked,fn){
  const label=el('label'), input=el('input');
  input.type='checkbox';input.checked=checked;
  input.onchange=()=>fn(input.checked);
  label.append(input,el('span',text));return label
 }
 function settings(){
  frame('选择自测范围',hasChoices?'交卷后核对选择题，漏选、多选或未选记入重练。问答题由你自评。':'可默答或写关键词。交卷后逐题自评。');
  const list=el('div','','chapterList'), rows=[];
  const heading=el('div','','row'), all=btn('',()=>{
   const check=selected.size!==chapters.size;
   rows.forEach(([name,input])=>{
    input.checked=check;
    if(check)selected.add(name);else selected.delete(name)
   });
   update()
  });
  heading.append(el('span','从整套题库选章，不受页面筛选影响。','subtle'),all);
  for(const [name,items] of chapters){
   const label=toggle(name,selected.has(name),v=>{
    if(v)selected.add(name);else selected.delete(name);
    update()
   });
   const count=el('small');
   rows.push([name,label.firstChild,count,items]);
   label.append(count);list.append(label)
  }
  const line=el('div','','row rangeLine');
  const amount=el('select');
  amount.setAttribute('aria-label','抽题数量');
  for(const n of [5,10,20,0])amount.add(new Option(n?'最多 '+n+' 题':'全部题目',String(n)));
  amount.value=String(limit);amount.onchange=()=>{limit=Number(amount.value);update()};
  line.append(toggle('只练重点',onlyStars,v=>{onlyStars=v;update()}),amount);
  const kind=el('select');kind.id='examKind';kind.setAttribute('aria-label','自测题型');
  kind.add(new Option('全部题型',''));
  if(hasChoices)kind.add(new Option('只练客观题','@objective'));
  for(const label of new Set(cards.map(c=>c.k)))kind.add(new Option(label,'kind-'+label));
  kind.value=type;kind.onchange=()=>{type=kind.value;update()};
  function eligible(c){
   return (!onlyStars||S.stars[c.id])&&(!type||(type==='@objective'?!!c.choices:type==='kind-'+c.k))
  }
  const candidates=()=>cards.filter(c=>selected.has(c.u)&&eligible(c));
  const go=btn('',()=>{const pool=shuffled(candidates());begin(pool.slice(0,limit||pool.length))},'primary');
  go.id='examStart';
  function update(){
   all.textContent=selected.size===chapters.size?'清空':'全选';
   for(const [,input,count,items] of rows){
    count.textContent=items.filter(eligible).length+' 题';
   }
   const total=candidates().length;
   go.disabled=!total;
   go.textContent=total?'开始自测 · '+Math.min(total,limit||total)+' 题':selected.size?'当前条件没有匹配题目':'请至少选一章'
  }
  panel.append(heading,list,line);
  if(kind.options.length>2)panel.append(kind);
  controls.append(go);update()
 }
 function begin(items){
  if(!items.length)return;
  round={items,at:0,phase:'write',draft:items.map(()=>''),scores:items.map(()=>0)};
  draw()
 }
 function picture(card,reveal){
  const button=btn('',()=>{
   $('large').src=images[card.img];cover('largeCanvas',card,reveal);
   $('largeCanvas').classList.remove('big');$('zoom').showModal();
   $('zoomBox').scrollLeft=$('zoomBox').scrollTop=0
  },'examPic');
  button.setAttribute('aria-label','放大自测图');
  const box=el('span','','canvas'),img=el('img');
  box.id='examCanvas';img.alt='自测图';img.src=images[card.img];
  box.append(img);button.append(box);panel.append(button);cover(box.id,card,reveal)
 }
 function draw(){
  if(!round)return settings();
  const {items,at,phase,draft,scores}=round;
  if(phase==='result')return result();
  const card=items[at], review=phase==='review', last=at===items.length-1;
  frame((review?'核对答案':'模拟自测')+' · '+(at+1)+' / '+items.length,
   review?'全部核对后才更新薄弱题。':'收起可继续。刷新或关闭网页会丢失草稿。');
  const meter=el('div','','meter'), fill=el('i');
  fill.style.width=100*(at+1)/items.length+'%';meter.append(fill);
  const heading=el('div','','row examHead');
  const jump=btn('答题卡',()=>answerMap(),'answerMap');
  heading.append(el('p',card.u+'  /  '+card.k+(card.target>=0?' · 标注 '+(card.target+1):''),'eyebrow'),jump);
  function answerMap(){
   frame('答题卡 · '+items.length+' 题',review?'选题号返回核对。':'选题号可返回修改。默答的文字题会显示为空白。');
   const list=el('div','','itemIndex');
   const completed=items.map((c,i)=>review?!!scores[i]:!!draft[i].trim());
   const count=completed.filter(Boolean).length;
   panel.append(el('p',(review?'已核对 ':'已填写 ')+count+' 题 · 尚余 '+(items.length-count)+' 题','eyebrow'));
   completed.forEach((done,i)=>{
    const cell=btn(String(i+1),()=>move(i),done?'filled':'');
    cell.setAttribute('aria-label','第 '+(i+1)+' 题 · '+(done?'已完成':'未完成'));
    if(i===at)cell.setAttribute('aria-current','true');list.append(cell)
   });
   panel.append(list);controls.append(btn('回到第 '+(at+1)+' 题',draw,'primary'));
   if(count<items.length)controls.prepend(btn('首个未完成',()=>move(completed.indexOf(false))))
  }
  panel.append(meter,heading);
  if(card.ctx)panel.append(el('p',card.ctx,'scenario'));
  panel.append(el('h3',card.q));
  if(card.s===2)picture(card,review);
  function move(i){round.at=i;draw()}
  const prev=btn('上一题',()=>move(at-1));prev.disabled=at===0;
  if(!review){
   if(card.choices){
    panel.append(choicesUI(card,draft[at],value=>{draft[at]=value}));
    if(card.k==='多选')panel.append(el('p','可选多项，全部选对才算正确。','pickHint'))
   }else{
    const input=el('textarea');
    input.placeholder='写下关键词，也可以直接默答…';input.rows=3;
    input.setAttribute('aria-label','我的答案');input.value=draft[at];
    input.oninput=()=>{draft[at]=input.value};
    panel.append(input)
   }
   controls.append(prev,btn(last?'交卷核对':'下一题',()=>{
    if(!last)return move(at+1);
    const missing=items.findIndex((c,i)=>c.choices&&!draft[i]);
    if(missing>=0&&!confirm('第 '+(missing+1)+' 题还有选项未作答。确定交卷并将空题记入重练吗？取消可返回该题。'))return move(missing);
    round.phase='review';move(0)
   },'primary'));
   return
  }
  const answer=el('div','','solutionBox'), points=el('ol');
  for(const line of card.a)points.append(el('li',line));
  answer.append(el('b','参考要点'),points);
  if(card.note)answer.append(el('p',card.note));
  answer.append(el('p','来源 · '+card.ref,'subtle'));
  if(card.choices){
   panel.append(choicesUI(card,draft[at],null,true),
    el('p',outcome(card,draft[at])+' · 我的选择 '+(draft[at]||'无')+' · 正确选项 '+card.correct,'myDraft'),answer)
  }else panel.append(el('p','我的回答 · '+(draft[at].trim()||'默答 / 未填写'),'myDraft'),answer);
  function rateExam(score){
   scores[at]=score;
   if(scores.includes(0)){
    const next=scores.indexOf(0,at+1);
    return move(next<0?scores.indexOf(0):next)
   }
   items.forEach((c,i)=>{recordStudy(c,scores[i]);S.marks[c.id]=scores[i]});
   round.phase='result';round.draft=[];
   if(batch){stats();save()}else refresh(true);
   result()
  }
  if(card.choices){
   if(items.some((c,i)=>c.choices&&!scores[i])&&items.filter(c=>c.choices).length>1){
    const check=btn('一次核对全部客观题',()=>{
     items.forEach((c,i)=>{if(c.choices)scores[i]=draft[i]===c.correct?3:1});
     rateExam(scores[at])
    },'bulkCheck');panel.append(check)
   }
   controls.append(prev,btn(last?'查看结果':'继续核对',()=>rateExam(draft[at]===card.correct?3:1),'primary'))
  }else controls.append(prev,btn('需重练',()=>rateExam(1),'repeatBtn'),btn('答对了',()=>rateExam(3),'primary'))
 }
 function result(){
  const {items,scores}=round, misses=items.filter((_,i)=>scores[i]===1);
  const objective=items.filter(c=>c.choices).length;
  frame(objective?'本轮结果':'本轮自评',stored?'已写入背诵进度。':'浏览器无法保存进度，请在关闭前导出。');
  const summary=el('div','','examResult');
  summary.append(el('strong',(items.length-misses.length)+' / '+items.length),el('p',misses.length?'答对 · 还有 '+misses.length+' 题需重练':'全部答对，休息一下吧！'));
  panel.append(summary);
  if(objective){
   const right=items.filter((c,i)=>c.choices&&scores[i]===3).length;
   summary.append(el('small','客观题答对 '+right+' / '+objective+(items.length>objective?' · 自评题 '+(items.length-objective)+' 道':'')))
  }
  const summaryByUnit=new Map();
  items.forEach((c,i)=>{
   if(!summaryByUnit.has(c.u))summaryByUnit.set(c.u,{total:0,good:0});
   const info=summaryByUnit.get(c.u);info.total++;if(scores[i]===3)info.good++
  });
  if(summaryByUnit.size>1){
   const report=el('div','','examChapters');
   for(const [title,v] of [...summaryByUnit].sort((a,b)=>a[1].good/a[1].total-b[1].good/b[1].total)){
    const row=el('div','','row'),bar=el('div','','meter'),fill=el('i');
    fill.style.width=v.good/v.total*100+'%';bar.append(fill);
    row.append(el('span',title),bar,el('small',v.good+' / '+v.total));report.append(row)
   }
   panel.append(report)
  }
  if(misses.length){
   const list=el('ol','','redoList');
   for(const c of misses){
    const li=el('li',c.q+(c.target>=0?'（标注 '+(c.target+1)+'）':''));
    const detail=el('details',''),title=el('summary','查看参考答案');
    detail.append(title);
    for(const line of c.a)detail.append(el('p',line));
    if(c.note)detail.append(el('p',c.note));
    li.append(el('small',c.u+' · '+c.ref),detail);list.append(li)
   }
   panel.append(list)
  }
  controls.append(btn('重新选章',()=>{round=null;settings()}));
  controls.append(misses.length?btn('重练 '+misses.length+' 题',()=>begin(shuffled(misses)),'primary'):btn('回到题库',()=>{round=null;$('examLabel').textContent='模拟自测';modal.close()},'primary'))
 }
 $('examOpen').onclick=()=>{cancelUndo();if(shown&&!done)answer(0);modal.showModal();draw()};
 $('examDiscard').onclick=()=>{
  if(confirm('放弃本轮草稿和未完成的自评？之前的背诵进度会保留。')){round=null;settings()}
 };
 modal.addEventListener('close',()=>{if(!modal.open){panel.replaceChildren();controls.replaceChildren()}})
})();
