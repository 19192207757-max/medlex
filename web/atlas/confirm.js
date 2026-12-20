// Group scans of the same field. Drafts stay on the device, separate from scored cards.
const atlasFeedback=(()=>{
 const prompts={
  A38:'红框内是什么结构？如果只指 NE，英文写什么？',
  A46:'蓝虚线圈出的血窦属于哪个器官？老师是否要求写具体类型？',
  L38:'蓝箭头指哪一型星形胶质细胞？',
  L39:'这张图的星形胶质细胞是哪一型？知道染色方法也可以写上。',
  T38:'右上图 7-6 的取材部位是什么？老师怎样解释图注中的“交感神经节”？',
  B4:'两支红箭头分别指哪一级突起？请按左、右写。',
  T106:'右下图 81 的中英文图注不一致。这段小管按课上怎么答？',
  F4:'这张扫描图能确定卵泡分期吗？球面上的小圆细胞是什么？',
  F7:'卵泡处在哪个阶段？左侧的上、下箭头和下方三角尖各指什么？',
  F11:'红线指向哪种细胞器？如果老师说过黄体细胞的亚型，也请写上。'
 };
 const groups=new Map();
 for(const k of pending.concat(Object.keys(rev.localCheck))){
  const id=duplicates[k]||k;
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(k);
 }
 const ids=[...groups.keys()],label=id=>groups.get(id).join(' / ');
 const question=id=>prompts[id]||rev.audit[id].issue;
 const key=id=>'hx-atlas.confirm.v1.'+id;
 const memory=new Map(),unsaved=new Set();
 function value(id){
  if(!unsaved.has(id)){
   try{return localStorage.getItem(key(id))||''}catch(e){}
  }
  return memory.get(id)||''
 }
 function entry(k=''){
  const id=duplicates[k]||k,here=groups.has(id),n=ids.filter(i=>value(i).trim()).length;
  return link('confirm'+(here?'/'+id:''),here?'填写这张图的答案 →':'待我确认 · '+n+'/'+ids.length+' 组 →','confirmEntry')
 }
 function count(){
  const filled=ids.filter(id=>value(id).trim()).length;
  $('confirmCount').textContent='已填 '+filled+' / '+ids.length;
  $('confirmMeter').value=filled;
  $('confirmSave').textContent=unsaved.size?'草稿未保存，请先复制':'草稿保存在本机';
  $('confirmCopy').disabled=$('confirmPreview').disabled=!filled;
  $('confirmNext').disabled=filled===ids.length;
  ids.forEach(id=>{
   const done=!!value(id).trim();
   $('jump'+id).classList.toggle('filled',done);
   $('jump'+id).textContent=(done?'✓ ':'')+id;
   $('state'+id).textContent=done?'已填写':'未填'
  })
 }
 function jump(id){
  const node=$('reply'+id);
  if(!node)return;
  node.focus({preventScroll:true});
  window.scrollBy(0,node.getBoundingClientRect().top-$('confirmCount').closest('.confirmTools').offsetHeight-10)
 }
 function summary(){
  return ['组胚识图全册 · 我的补充答案','请按以下图号核对网页和软件。未填写的图保留原状态。','',
   ...ids.filter(id=>value(id).trim()).map(id=>label(id)+'　'+question(id)+'\n我的回答　'+value(id).trim()+'\n')
  ].join('\n')
 }
 function preview(manual=false){
  modal(`<h2>汇总已填答案</h2><p>${manual?'请长按或全选下方内容，复制后粘贴回原对话。':'只包含已填的图号、问题和回答。复制后粘贴回原对话。'}</p>
  <textarea id="confirmText" readonly aria-label="已填答案汇总" rows="10"></textarea>
  <div class="line">${btn('copyReplies','复制答案','primary')}${!nativeApp?btn('fileReplies','下载文本','soft'):''}</div>`);
  $('confirmText').value=summary();
  if(manual){$('confirmText').focus();$('confirmText').select()}
 }
 async function copy(){
  const text=summary();
  if(navigator.clipboard&&navigator.clipboard.writeText){
   try{await navigator.clipboard.writeText(text);toast('已复制，请粘贴回原对话');return}catch(e){}
  }
  const box=document.createElement('textarea');
  box.value=text;box.style.cssText='position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(box);
  let ok=false;
  try{box.focus();box.select();ok=document.execCommand('copy')}catch(e){}finally{box.remove()}
  if(ok)return toast('已复制，请粘贴回原对话');
  if(!$('overlay').hidden)closeModal();
  preview(true)
 }
 function page(){
  el.innerHTML=`<div class="confirmPage">
   <header class="confirmIntro"><div class="line"><h1>待我确认</h1>${link('learn/A31/audit','回到逐图讲解','bare')}</div>
   <p>${pending.length+Object.keys(rev.localCheck).length} 页原图合为 ${ids.length} 组。同一视野只填一次，可用中文或英文，没把握的先跳过。</p>
   <small>填写后点「复制答案」，粘贴回原对话发给我。网页不会自动发送，草稿不计入自测和错题本。</small></header>
   <div class="confirmTools">
    <div><b id="confirmCount"></b><progress id="confirmMeter" max="${ids.length}"></progress><small id="confirmSave"></small></div>
    ${btn('nextReply','找未填','soft','id="confirmNext"')}
    ${btn('copyReplies','复制答案','primary','id="confirmCopy"')}
   </div>
   <div class="confirmIndex">${ids.map(id=>btn('gotoReply:'+id,id,'chip','id="jump'+id+'"')).join('')}</div>
   <div class="confirmList">${ids.map((id,n)=>{
    const keys=groups.get(id),a=rev.audit[id];
    return `<article class="panel confirmItem" id="reply${id}" tabindex="-1">
     <div class="confirmPic">
      <button type="button" class="confirmZoom" data-do="viewReply:${id}" aria-label="放大 ${id} 原图"><img src="${id}.jpg" loading="lazy" decoding="async" alt="${id} 原图"><span>${icon('zoom')} 放大</span></button>
      ${keys.length>1?'<div class="line"><small>两页为同一视野</small>'+btn('viewReply:'+keys[1],'看 '+keys[1]+' 原图','bare')+'</div>':''}
     </div>
     <div class="confirmForm">
      <div class="line"><strong>${String(n+1).padStart(2,'0')}　${label(id)}</strong><small id="state${id}"></small></div>
      <label for="answer${id}">${enc(question(id))}</label>
      <textarea rows="3" id="answer${id}" data-answer="${id}" placeholder="写下答案、老师原话或需要改的地方"></textarea>
      <details><summary>查看现有依据与推测</summary><p>${enc(a.source)}</p><p><b>目前推测　</b>${enc(a.guess)}</p>
       <div class="refs">${a.refs.split(' ').filter(k=>rowMap[k]&&!keys.includes(k)).map(k=>btn('viewReply:'+k,'对照 '+k,'chip')).join('')}</div>
      </details>
      ${n+1<ids.length?btn('gotoReply:'+ids[n+1],'下一组 ↓','bare'):'<small>已到最后一组，可以汇总答案了。</small>'}
     </div>
    </article>`
   }).join('')}</div>
   <footer class="line confirmFoot">${btn('previewReplies','查看汇总','soft','id="confirmPreview"')}${link('today','回到今日复习','bare')}</footer>
  </div>`;
  ids.forEach(id=>{const input=$('answer'+id);input.value=value(id);
   input.oninput=()=>{
    memory.set(id,input.value);
    try{
     if(input.value)localStorage.setItem(key(id),input.value);else localStorage.removeItem(key(id));
     unsaved.delete(id)
    }catch(e){unsaved.add(id)}
    count()
   }
  });
  count();
  if(groups.has(params[0]))jump(params[0])
 }
 document.addEventListener('click',e=>{
  if(route!=='confirm')return;
  const control=e.target.closest('[data-do]');
  if(!control||control.disabled)return;
  const [act,id]=control.dataset.do.split(':');
  if(act==='gotoReply')jump(id);
  if(act==='nextReply'){
   const current=ids.findIndex(k=>$('reply'+k).getBoundingClientRect().bottom>140);
   const start=current<0||$('reply'+ids[current]).getBoundingClientRect().top>100?0:current+1;
   jump(ids.slice(start).concat(ids.slice(0,start)).find(k=>!value(k).trim()))
  }
  if(act==='viewReply'&&rowMap[id]){
   modal('<h3>'+id+' · 原图</h3>'+stageHTML(id));
   $('overlay').firstElementChild.classList.add('large');setupStage()
  }
  if(act==='previewReplies')preview();
  if(act==='copyReplies')copy();
  if(act==='fileReplies'){
   const url=URL.createObjectURL(new Blob(['\ufeff'+summary()],{type:'text/plain;charset=utf-8'}));
   const a=document.createElement('a');a.href=url;a.download='组胚识图补充答案.txt';
   document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
 });
 window.addEventListener('storage',e=>{
  if(route!=='confirm'||!$('confirmCount'))return;
  ids.forEach(id=>{const field=$('answer'+id);if(field!==document.activeElement&&e.key===key(id))field.value=value(id)});
  count()
 });
 return {page,entry}
})();
