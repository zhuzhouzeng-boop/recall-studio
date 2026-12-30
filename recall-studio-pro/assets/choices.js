function letter(i){return String.fromCharCode(65+i)}
function outcome(card,value){
 if(!value)return '未作答';
 if(value===card.correct)return '回答正确';
 if([...value].every(k=>card.correct.includes(k)))return '有漏选';
 return '选项有误'
}
function choicesUI(card,chosen,onSelect,locked=false){
 const area=node('div','','choices');
 area.setAttribute('role','group');area.setAttribute('aria-label',card.k+'选项');
 const many=card.k==='多选';
 const buttons=card.choices.map((value,index)=>{
  const key=letter(index);
  const button=btn('',()=>{
   if(locked)return;
   if(chosen.includes(key))chosen=chosen.replace(key,'');
   else chosen=many?[...chosen,key].sort().join(''):key;
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',chosen.includes(letter(i))));
   onSelect(chosen)
  },'option');
  const marked=chosen.includes(key),right=card.correct.includes(key);
  button.setAttribute('aria-pressed',marked);
  button.append(node('b',key),node('span',value));
  if(locked){
   button.disabled=true;
   button.classList.toggle('right',right);
   button.classList.toggle('wrong',marked&&!right);
   if(right||marked)button.append(node('small',right?marked?'选对':'漏选':'错选'))
  }
  area.append(button);return button
 });
 return area
}
let flashPick='';
function drawFlashChoices(card,show){
 const box=$('flashChoices');
 box.hidden=!card.choices;box.replaceChildren();
 if(!show)flashPick='';
 if(box.hidden)return;
 const feedback=node('p',show?outcome(card,flashPick):card.k==='多选'?'可选多项，全部选对才算正确。':'请选择一项。','pickHint');
 feedback.setAttribute('role','status');
 box.append(choicesUI(card,flashPick,v=>{flashPick=v;feedback.textContent=v?'已选 '+v:'尚未选择'},show),feedback)
}
