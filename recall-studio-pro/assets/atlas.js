// Local diagrams. Entered text is always rendered as text, never as markup.
const triangle='data:image/svg+xml;base64,@@SAMPLE_IMAGE@@';
const figures=[];
const maxImages=20,maxBytes=24*1024*1024;
let active=-1,selected=-1,zoom=1,pan=false,gesture=null,historyStack=[],moving=-1;
function switchEditor(imageMode){
 $('textEditor').hidden=$('sample').hidden=imageMode;
 $('imageEditor').hidden=$('sampleFig').hidden=!imageMode;
 $('textMode').setAttribute('aria-pressed',!imageMode);$('picMode').setAttribute('aria-pressed',imageMode)
}
$('picMode').onclick=()=>switchEditor(true);
$('textMode').onclick=()=>switchEditor(false);
function imageMessage(text,warn=false){
 $('imageHint').textContent=text;$('imageHint').classList.toggle('warning',warn)
}
function appendFigures(){
 figures.forEach((fig,i)=>{
  const issue=(msg,box)=>state.issues.push({fig:i,box,msg});
  if(!fig.stem.trim()||!fig.chapter.trim())issue('请补全章节和提问。');
  if(!fig.boxes.length)issue('请拖出一个遮挡框，或移除此图。');
  const positions=fig.boxes.map(b=>b.rect);
  fig.boxes.forEach((b,j)=>{
   if(!b.answer.trim()){issue('第 '+(j+1)+' 个标注还没有答案。',j);return}
   const c={id:'img-'+fig.id+'-'+b.id,u:fig.chapter.trim(),k:'识图',q:fig.stem.trim(),s:2,img:i,
    boxes:positions,target:j,hide:[],ref:'自制图 '+(i+1),a:[b.answer.trim()]};
   state.list.push({figure:true,c})
  })
 })
}
function positionBox(el,box){
 ['left','top','width','height'].forEach((prop,i)=>el.style[prop]=box[i]+'%')
}
function highlight(index){
 selected=index;
 Array.from($('masks').children).forEach((n,i)=>n.classList.toggle('active',i===index))
}
function revealOriginal(v){
 $('masks').hidden=v;$('peek').setAttribute('aria-pressed',v);$('peek').textContent=v?'恢复遮挡':'看原图'
}
function remember(){
 historyStack.push(figures[active].boxes.map(b=>({...b})));
 if(historyStack.length>24)historyStack.shift()
}
function centerBox(i){
 const n=$('masks').children[i];if(!n)return;
 highlight(i);revealOriginal(false);n.scrollIntoView({block:'center',inline:'center'})
}
function redraw(index){
 moving=index;
 $('cancelMove').hidden=index<0;
 Array.from($('masks').children).forEach((n,i)=>n.classList.toggle('relocate',i===index));
 Array.from($('answerFields').querySelectorAll('[data-redraw]')).forEach((b,i)=>{
  b.setAttribute('aria-pressed',i===index);
  b.textContent=i===index?'取消':'重画'
 });
 if(index>=0){
  centerBox(index);setPan(false);imageMessage('为第 '+(index+1)+' 个标注重新画框，答案和题号会保留。')
 }else imageMessage('拖出矩形添加标注，点下方「重画」可以调整位置。')
}
$('cancelMove').onclick=()=>redraw(-1);
function renderBoxes(){
 moving=-1;$('cancelMove').hidden=true;
 $('masks').replaceChildren();$('answerFields').replaceChildren();
 $('undoBox').disabled=!historyStack.length;
 if(active<0)return;
 figures[active].boxes.forEach((b,i)=>{
  const mask=create('span',String(i+1),'box');
  positionBox(mask,b.rect);$('masks').append(mask);
  const label=create('button',String(i+1));
  label.title='定位这个标注';label.onclick=()=>{redraw(-1);centerBox(i)};
  const input=create('input','');
  input.value=b.answer;input.placeholder='填写第 '+(i+1)+' 个答案';input.maxLength=500;
  input.setAttribute('aria-label',input.placeholder);
  input.oninput=()=>{b.answer=input.value;update()};
  input.onfocus=()=>highlight(i);
  const edit=create('button','重画');edit.dataset.redraw=String(i);edit.setAttribute('aria-pressed','false');
  edit.onclick=()=>redraw(moving===i?-1:i);
  const del=create('button','删除','textBtn');
  del.setAttribute('aria-label','删除标注 '+(i+1));
  del.onclick=()=>{
   remember();figures[active].boxes.splice(i,1);selected=-1;renderBoxes();update()
  };
  const row=create('div','','answerRow');
  row.append(label,input,edit,del);$('answerFields').append(row)
 });
 highlight(selected)
}
function setPan(enabled){
 pan=enabled;$('drawMode').setAttribute('aria-pressed',!pan);
 $('moveMode').setAttribute('aria-pressed',pan);$('board').classList.toggle('moving',pan)
}
function setZoom(value){
 zoom=Math.min(4,Math.max(1,value));
 $('board').style.width=zoom*100+'%';$('ratio').textContent=zoom+'×';
 $('zoomOut').disabled=zoom===1;$('zoomIn').disabled=zoom===4;
 if(zoom===1)setPan(false)
}
function selectFigure(i){
 active=i;selected=-1;gesture=null;historyStack=[];
 const known=i>=0;
 $('figFields').hidden=$('figureList').hidden=$('removePic').hidden=!known;
 $('figureList').replaceChildren();
 $('addPic').disabled=figures.length>=maxImages;
 figures.forEach((f,k)=>$('figureList').add(new Option('图 '+(k+1)+' · '+f.chapter,String(k))));
 if(known){
  const f=figures[i];$('figureList').value=String(i);
  $('baseImage').src=f.src;$('chapterName').value=f.chapter;$('stem').value=f.stem;
  setZoom(1);revealOriginal(false);
  $('viewport').scrollTop=$('viewport').scrollLeft=0;
  imageMessage('拖出矩形盖住答案，点框或下方编号核对。放大后切到「拖动画面」定位。')
 }else{
  $('baseImage').removeAttribute('src');imageMessage('选择带标注的图片，拖出矩形遮住结构名。支持 PNG、JPEG、WebP。')
 }
 renderBoxes();update()
}
function focusBox(fig,box){
 switchEditor(true);if(active!==fig)selectFigure(fig);
 if(box!==undefined){
  const input=$('answerFields').children[box].querySelector('input');
  input.focus();input.scrollIntoView({block:'center'})
 }else $('imageEditor').scrollIntoView({block:'start'})
}
function addFigure(src,chapter='识图复习',stem='高亮框中是什么？',boxes=[]){
 if(figures.length>=maxImages)throw Error('每套最多放 20 张图，请按章分册。');
 if(figures.some(f=>f.src===src))throw Error('这张图已经添加过，请切换到已有图片继续标注。');
 if(figures.reduce((sum,f)=>sum+f.src.length,src.length)>maxBytes*4/3)throw Error('本套图片合计超过 24 MiB，请分册。');
 const id=key(src);figures.push({id,src,chapter,stem,boxes});
 selectFigure(figures.length-1)
}
$('sampleFig').onclick=()=>{
 try{
  addFigure(triangle,'边与角','以角 C 为参考，高亮框是哪条边？',[
   {id:'ab',rect:[6,42,15,17],answer:'AB，对边。'},
   {id:'bc',rect:[41,83,19,14],answer:'BC，邻边。'},
   {id:'ac',rect:[52,33,17,14],answer:'AC，斜边。'}]);
  if(!$('name').value.trim())$('name').value='识图自测';update()
 }catch(e){imageMessage(e.message,true)}
};
$('figureList').onchange=e=>selectFigure(Number(e.target.value));
$('chapterName').oninput=e=>{
 figures[active].chapter=e.target.value;
 $('figureList').options[active].text='图 '+(active+1)+' · '+e.target.value;update()
};
$('stem').oninput=e=>{figures[active].stem=e.target.value;update()};
$('removePic').onclick=()=>{
 if(!confirm('从编辑区移除当前图片和全部标注？不会删除原文件。'))return;
 figures.splice(active,1);selectFigure(Math.min(active,figures.length-1))
};
$('peek').onclick=()=>revealOriginal(!$('masks').hidden);
$('undoBox').onclick=()=>{
 if(!historyStack.length)return;
 figures[active].boxes=historyStack.pop();selected=-1;renderBoxes();update()
};
$('drawMode').onclick=()=>setPan(false);$('moveMode').onclick=()=>setPan(true);
$('zoomIn').onclick=()=>setZoom(zoom+.5);$('zoomOut').onclick=()=>setZoom(zoom-.5);
const board=$('board');
function point(e){
 const r=board.getBoundingClientRect(),bound=n=>Math.min(100,Math.max(0,n));
 return [bound((e.clientX-r.left)*100/r.width),bound((e.clientY-r.top)*100/r.height)]
}
board.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0||gesture||!$('baseImage').naturalWidth)return;
 const sketch=create('span','','box sketch');board.setPointerCapture(e.pointerId);
 if(!pan){revealOriginal(false);$('masks').append(sketch)}
 gesture={id:e.pointerId,from:point(e),x:e.clientX,y:e.clientY,sketch}
};
function movePointer(e){
 if(!gesture||gesture.id!==e.pointerId)return;
 if(pan){
  if(e.pointerType==='mouse'){
   $('viewport').scrollLeft+=gesture.x-e.clientX;$('viewport').scrollTop+=gesture.y-e.clientY;
   gesture.x=e.clientX;gesture.y=e.clientY
  }
  return
 }
 const [x,y]=point(e),[a,b]=gesture.from;
 gesture.rect=[Math.min(x,a),Math.min(y,b),Math.abs(x-a),Math.abs(y-b)];
 positionBox(gesture.sketch,gesture.rect)
}
board.onpointermove=movePointer;
board.onpointercancel=board.onlostpointercapture=e=>{
 if(gesture?.id===e.pointerId){gesture.sketch.remove();gesture=null}
};
board.onpointerup=e=>{
 if(!gesture||gesture.id!==e.pointerId)return;
 movePointer(e);
 const {rect,from,sketch}=gesture;gesture=null;sketch.remove();
 if(!rect||active<0)return;
 const boxes=figures[active].boxes;
 if(rect[2]*board.clientWidth<400||rect[3]*board.clientHeight<400){
  const [x,y]=from;
  const idx=boxes.findIndex(({rect:[l,t,w,h]})=>x>=l&&x<=l+w&&y>=t&&y<=t+h);
  if(idx>=0)focusBox(active,idx);else imageMessage('请拖动手指或鼠标画出一个框。',true);
  return
 }
 const overlap=boxes.findIndex(({rect:[x,y,w,h]},i)=>i!==moving&&
  Math.min(x+w,rect[0]+rect[2])-Math.max(x,rect[0])>0.001&&
  Math.min(y+h,rect[1]+rect[3])-Math.max(y,rect[1])>0.001);
 if(overlap>=0){imageMessage('与第 '+(overlap+1)+' 个框重叠，请缩小范围，避免遮住答案。',true);return}
 if(moving>=0){
  remember();selected=moving;boxes[selected].rect=rect;
  renderBoxes();update();imageMessage('已更新第 '+(selected+1)+' 个位置，答案和题号均保留。');return
 }
 if(boxes.length>=80){imageMessage('每张图最多标注 80 处，请拆图。',true);return}
 remember();
 const id='b'+key(rect.join(',')+'-'+Date.now());
 boxes.push({id,rect,answer:''});selected=boxes.length-1;
 renderBoxes();update();imageMessage('已添加第 '+boxes.length+' 个框。可继续画框，最后一起填答案。')
};
function dataURL(file){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(Error('读取图片失败。'));reader.readAsDataURL(file)
 })
}
async function inspect(src){
 if(typeof src!=='string'||src.length>17*1024*1024||
    !(src===triangle||/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(src)))throw Error('只支持本机 PNG、JPEG、WebP 图片。');
 const img=new Image();img.src=src;
 try{await img.decode()}catch{throw Error('无法解码图片，请重新导出原图。')}
 if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>30000000)
  throw Error('图片尺寸过大或为空，请先缩小尺寸。')
}
$('addPic').onclick=()=>$('newImage').click();
$('newImage').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>12*1024*1024)throw Error('单张图片请控制在 12 MiB 内。');
  const src=await dataURL(file);await inspect(src);addFigure(src)
 }catch(err){imageMessage(err.message,true)}
 finally{e.target.value=''}
};
$('writeDraft').onclick=()=>download(JSON.stringify({
 format:'recall-draft-v1',title:$('name').value,source:$('source').value,figures
} ),'.json','application/json');
$('readDraft').onclick=()=>$('draftFile').click();
async function loadProject(data){
 const fits=(s,n)=>typeof s==='string'&&s.length<=n;
 const fail=()=>{throw Error('这份草稿无法识别，请用制卡页保存的 JSON 文件。')};
 if(!data||data.format!=='recall-draft-v1'||!fits(data.title,100)||!fits(data.source,1500000)||
  !Array.isArray(data.figures)||data.figures.length>maxImages)fail();
 const checked=[],ids=new Set();let bytes=0;
 for(const f of data.figures){
  if(!f||!fits(f.chapter,100)||!fits(f.stem,220)||!Array.isArray(f.boxes)||f.boxes.length>80)fail();
  await inspect(f.src);bytes+=f.src.length;if(bytes>maxBytes*4/3)fail();
  const id=key(f.src);if(ids.has(id))fail();ids.add(id);
  const used=new Set(),boxes=f.boxes.map(b=>{
   if(!b||!fits(b.answer,500)||!fits(b.id,64)||!/^[a-zA-Z0-9-]+$/.test(b.id)||used.has(b.id)||
      !Array.isArray(b.rect)||b.rect.length!==4||!b.rect.every(Number.isFinite))fail();
   const [x,y,w,h]=b.rect;
   if(x<0||y<0||w<=0||h<=0||x+w>100.00001||y+h>100.00001)fail();
   used.add(b.id);return {id:b.id,answer:b.answer,rect:b.rect}
  });
  checked.push({id,src:f.src,chapter:f.chapter,stem:f.stem,boxes})
 }
 if((figures.length||$('source').value||$('name').value)&&!confirm('打开草稿会替换当前问答和图片。确认已保存需要的内容吗？'))return;
 $('name').value=data.title;$('source').value=data.source;
 figures.splice(0,figures.length,...checked);switchEditor(!!figures.length);selectFigure(figures.length?0:-1)
}
$('draftFile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  if(f.size>40*1024*1024)throw Error('草稿超过 40 MiB，请分册整理。');
  await loadProject(JSON.parse(await f.text()))
 }catch(err){$('message').textContent=err instanceof SyntaxError?'无效的 JSON 文件。':err.message;$('message').scrollIntoView({block:'center'})}
 finally{e.target.value=''}
};
