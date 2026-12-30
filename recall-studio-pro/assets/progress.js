// One schedule per stable card ID. No timers or network access outside this page.

const cardIds=new Set(cards.map(c=>c.id));
let previousProgress=null;
S.reviews??={};
function scheduleReview(c,mark){
 const old=S.reviews[c.id],now=Date.now();
 let step=0,delay=mark===1?600000:3600000;
 if(mark===3){
  const prior=old?.step||0;
  step=prior&&old.due>now?prior:Math.min(prior+1,daysBetween.length);
  delay=daysBetween[step-1]*86400000
 }
 const due=mark===3&&old?.step&&old.due>now?old.due:now+delay;
 S.reviews[c.id]={due,step,at:now}
}
function isDue(c){return !!S.reviews[c.id]&&S.reviews[c.id].due<=Date.now()}
function dueCards(){
 return cards.filter(isDue).sort((a,b)=>S.reviews[a.id].due-S.reviews[b.id].due)
}
function updateQueue(){
 const list=dueCards(),b=$('dueNow');
 b.hidden=!list.length||exercise==='到期复习'&&!done;
 b.textContent='有 '+list.length+' 题到复习时间了，点这里再练';
 if(!$('plan').open)return;
 let first=Infinity;
 for(const c of cards){
  const due=S.reviews[c.id]?.due;
  if(due>Date.now()&&due<first)first=due
 }
 $('queueStart').hidden=!list.length;
 $('queueDetail').hidden=!list.length&&!Number.isFinite(first);
 const next=Number.isFinite(first)?'下一次 · '+new Date(first).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
 $('queueInfo').textContent=[list.length?'已到期 '+list.length+' 题':'',next].filter(Boolean).join('，')
}
$('dueNow').onclick=$('queueStart').onclick=()=>{
 const items=dueCards();
 if(!items.length){updateQueue();return}
 if($('plan').open)$('plan').close();
 S.tab=0;S.unit=S.kind=S.query='';pool=cards;practice(items,'到期复习')
};

const {snapshot,checkedProgress,mergeProgress}=progressCore(deckId,cardIds);
function dropRestoreUndo(){
 previousProgress=null;$('restoreUndo').hidden=true
}
function displayProgress(message){
 theme();planView();refresh(true);
 $('progressMessage').textContent=message+(stored?'':' 本次只在当前窗口有效，请及时导出。')
}
$('restoreUndo').onclick=()=>{
 if(!previousProgress)return;
 S=previousProgress;dropRestoreUndo();displayProgress('已恢复导入前的记录。')
};
$('export').onclick=()=>{
 const blob=new Blob([JSON.stringify(snapshot(S,(!done&&group[at])?.id||null))],{type:'application/json'});
 const a=document.createElement('a');a.download=deckId+'-progress.json';a.href=URL.createObjectURL(blob);
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
};
$('import').onclick=()=>$('progressFile').click();
$('progressFile').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>32*1024*1024)throw Error('文件过大，请选择进度 JSON。');
  const raw=JSON.parse(await file.text());
  const replace=$('restoreMode').value==='replace',data=checkedProgress(raw,replace);
  const n=Object.keys(data.marks).length,m=Object.keys(data.stars).length;
  const action=replace?'整份恢复将替换本机记录和设置。':raw.pro?'合并星标，保留较新的自评。相同日期或题号的累计次数取较大值。':'合并星标，同题自评采用旧版文件中的值。';
  if(!confirm('备份含 '+n+' 条自评和 '+m+' 个重点。'+action+'继续吗？'))return;
  previousProgress=JSON.parse(JSON.stringify(S));
  if(replace)S=data;else mergeProgress(S,data,!raw.pro);
  $('restoreUndo').hidden=false;$('restoreMode').value='merge';
  displayProgress(replace?'已恢复备份。':'已合并进度。')
 }catch(err){$('progressMessage').textContent=err instanceof SyntaxError?'文件格式不正确，请选择进度 JSON。':err.message}
 finally{e.target.value=''}
};
