const daysBetween=[1,3,7,14,30];
function progressCore(deckId,cardIds){
// Keep the legacy fields so free and earlier editions can import basic progress.
const dict=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const validDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&
 Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const validTime=v=>Number.isSafeInteger(v)&&v>=0&&v<253402300800000;
function positive(v){return Number.isSafeInteger(v)&&v>=0&&v<100000000}
function snapshot(S,current=null){
 const {marks,stars,activity,errors,lastDay,reviews,deadline=0,dark,warm=false}=S;
 return {format:'recall-v1',deck:deckId,marks,stars,pro:{version:1,activity,errors,lastDay,reviews,deadline,dark,warm,current}}
}
function checkedProgress(raw,replace){
 if(!dict(raw)||raw.format!=='recall-v1'||raw.deck!==deckId||!dict(raw.stars)||!dict(raw.marks))
  throw Error('请选择同一题库的进度文件。');
 const extra=raw.pro;
 if(extra===undefined&&replace)throw Error('旧版进度仅支持合并，请切换导入方式。');
 const fail=()=>{throw Error('进度数据格式异常，未修改本机记录。')};
 const out={stars:{},marks:{},activity:{},errors:{},lastDay:{},reviews:{}};
 if(extra!==undefined){
  if(!dict(extra)||extra.version!==1||!validTime(extra.deadline)||typeof extra.dark!=='boolean'||typeof extra.warm!=='boolean'||
     ![extra.activity,extra.errors,extra.lastDay,extra.reviews].every(dict))fail();
  for(const [d,v] of Object.entries(extra.activity)){
   if(!validDay(d)||!positive(v))fail();
   out.activity[d]=v
  }
  Object.assign(out,{deadline:extra.deadline,dark:extra.dark,warm:extra.warm})
 }
 for(const id of cardIds){
  if(Object.hasOwn(raw.stars,id)&&raw.stars[id]===true)out.stars[id]=true;
  if(Object.hasOwn(raw.marks,id)){
   if(![1,2,3].includes(raw.marks[id]))fail();
   out.marks[id]=raw.marks[id]
  }
  if(!extra)continue;
  if(Object.hasOwn(extra.errors,id)){
   if(!positive(extra.errors[id]))fail();
   out.errors[id]=extra.errors[id]
  }
  if(Object.hasOwn(extra.lastDay,id)){
   if(!validDay(extra.lastDay[id]))fail();
   out.lastDay[id]=extra.lastDay[id]
  }
  if(!Object.hasOwn(extra.reviews,id))continue;
  const item=extra.reviews[id];
  if(!dict(item)||!validTime(item.due)||!validTime(item.at)||item.due<item.at||
     !positive(item.step)||item.step>daysBetween.length||!out.marks[id])fail();
  out.reviews[id]={step:item.step,due:item.due,at:item.at}
 }
 if(!extra&&!Object.keys(out.stars).length&&!Object.keys(out.marks).length)throw Error('没有可合并的记录。');
 if(replace){
  const unknown=Object.keys(raw.marks).concat(Object.keys(raw.stars)).some(id=>!cardIds.has(id));
  if(unknown)throw Error('题号与当前版本不一致，请改用合并方式。');
  Object.assign(out,{pos:{},query:'',unit:'',kind:'',tab:0});
  if(cardIds.has(extra.current))out.pos[JSON.stringify([0,'','',''])]=extra.current
 }
 return out
}
function mergeProgress(S,data,legacy){
 Object.assign(S.stars,data.stars);
 for(const [id,mark] of Object.entries(data.marks)){
  const prev=S.reviews[id],entry=data.reviews[id];
  if(!legacy&&prev&&(!entry||prev.at>entry.at))continue;
  S.marks[id]=mark;
  if(entry)S.reviews[id]=entry;else delete S.reviews[id];
  if(data.lastDay[id])S.lastDay[id]=data.lastDay[id];else delete S.lastDay[id]
 }
 for(const key of ['activity','errors']){
  for(const [id,value] of Object.entries(data[key]))S[key][id]=Math.max(S[key][id]||0,value)
 }
 if(!S.deadline&&data.deadline)S.deadline=data.deadline
}
 return {snapshot,checkedProgress,mergeProgress}
}
