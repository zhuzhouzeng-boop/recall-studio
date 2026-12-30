// Personal desks never include the example decks in a progress transfer.
const syncIds=()=>mine().length?mine():Object.keys(files).filter(k=>k!=='editor');
const syncNote=text=>{$('syncMessage').textContent=text};
let undoBatch=null;
function clearSyncUndo(){
 undoBatch=null;$('syncUndo').hidden=true;syncNote('')
}
function studyFields(data){
 const {marks={},stars={},reviews={},lastDay={},activity={},errors={},deadline=0}=data;
 return {marks,stars,reviews,lastDay,activity,errors,deadline}
}
function prepared(id){
 const file=files[id],core=progressCore(file.key,new Set(file.ids));
 const raw=readRecord(id);
 const copy={...studyFields(raw),dark:!!raw.dark,warm:!!raw.warm};
 const checked=core.checkedProgress(core.snapshot(copy),false);
 return {core,checked,raw}
}
$('syncExport').onclick=()=>{
 try{
  const items=[];
  for(const id of syncIds()){
   const {core,checked:s}=prepared(id);
   if(Object.keys(s.marks).length||Object.keys(s.stars).length||s.deadline||Object.keys(s.activity).length)
    items.push(core.snapshot(s))
  }
  if(!items.length){syncNote('还没有进度。先试着给一道题加星或自评。');return}
  sendFile(JSON.stringify({format:'recall-desk-progress-v1',items}),'application/json','期末书桌-学习进度.json');
  syncNote('已请求导出 '+items.length+' 门课的进度。请确认下载成功。')
 }catch{syncNote('有课程的进度格式异常，请在该课内单独备份并检查。')}
};
function writeRecord(key,value){
 if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)
}
function commitBatch(rows){
 for(const r of rows)if(localStorage.getItem(r.key)!==r.before)
  throw Error('进度已在其他页面变更。请先保存当前进度再重试。');
 const written=[];
 try{
  for(const r of rows){writeRecord(r.key,r.after);written.push(r)}
 }catch{
  for(const r of written.reverse())writeRecord(r.key,r.before);
  throw Error('浏览器存储空间不足或不可用，已取消合并。')
 }
 for(const r of rows)pages.get(r.id)?.contentWindow?.deskApply?.(r.next);
 update()
}
$('syncImport').onclick=()=>$('syncFile').click();
$('syncFile').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>32*1024*1024)throw Error('请选择 32 MiB 以内的书桌进度文件。');
  const data=JSON.parse(await file.text());
  if(data?.format!=='recall-desk-progress-v1'||!Array.isArray(data.items)||!data.items.length||data.items.length>20)
   throw Error('请选择从书桌导出的进度 JSON。单科进度请在课程内导入。');
  const names=new Set(),rows=[];
  for(const item of data.items){
   if(!item?.pro||typeof item.deck!=='string'||names.has(item.deck))throw Error('备份格式异常或课程重复。');
   names.add(item.deck);
   const id=syncIds().find(k=>files[k].key===item.deck);
   if(!id)continue;
   const {core,checked,raw}=prepared(id);
   let incoming;
   try{incoming=core.checkedProgress(item,true)}
   catch(err){
    if(err.message.includes('题号'))throw Error('题号与当前版本不一致。请打开导出时的书桌，或在单科内合并该科进度文件。');
    throw err
   }
   const previous=studyFields(raw);
   core.mergeProgress(checked,incoming,false);
   const next=studyFields(checked),key='recall-studio-pro:v1:'+item.deck;
   const before=localStorage.getItem(key);
   const old=JSON.parse(before||'{}');
   if(JSON.stringify(studyFields(old))!==JSON.stringify(previous))
    throw Error('当前窗口和本机记录不一致，请先导出进度，并在重新打开的书桌中合并。');
   rows.push({id,key,previous,next,before,after:JSON.stringify({...old,...next})})
  }
  if(!rows.length)throw Error('这份进度里没有与当前书桌匹配的课程。');
  const skipped=data.items.length-rows.length;
  if(!confirm('合并 '+rows.length+' 门课的进度，跳过 '+skipped+' 门未匹配的课。保留两边的星标和较新的自评。继续吗？'))return;
  commitBatch(rows);
  undoBatch=rows.map(r=>({id:r.id,key:r.key,before:r.after,after:r.before,next:r.previous}));
  $('syncUndo').hidden=false;
  syncNote('已合并 '+rows.length+' 门。进入课程、制卡或变更书桌前，可以撤销。')
 }catch(err){
  syncNote(err instanceof SyntaxError?'无法读取该 JSON 文件。':err.name==='SecurityError'?'浏览器禁止保存进度，请在能使用本地存储的浏览器打开。':err.message)
 }finally{e.target.value=''}
};
$('syncUndo').onclick=()=>{
 if(!undoBatch)return;
 try{commitBatch(undoBatch);clearSyncUndo();syncNote('已撤销合并。')}
 catch(err){syncNote(err.message)}
};
