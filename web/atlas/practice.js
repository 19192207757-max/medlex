const risky={
  "L2": "多个箭头旁写有中文结构名称",
  "L4": "黑箭头旁有上皮名称笔记",
  "L5": "箭头旁有手写结构名",
  "L6": "上沿有滤泡名称笔记",
  "L8": "腔面旁有上皮名称笔记",
  "L11": "黑箭头旁写有上皮类型",
  "L14": "蓝框间有上皮类型笔记",
  "L16": "多个箭头旁有英文标注",
  "L17": "黄箭头旁有英文标注",
  "L18": "黑、绿箭头旁有英文标注",
  "L19": "纵切图上方写有中英文答案",
  "L20": "顶栏有英文组织类型笔记",
  "L21": "顶栏有软骨类型笔记",
  "A20": "原图印有细胞器英文名称",
  "A18": "原图标题标出细胞英文名称",
  "A19": "原图标题标出细胞英文名称",
  "L27": "黑箭头旁有细胞名称笔记",
  "L28": "四幅图之间写有细胞类型",
  "L29": "上沿写有细胞类型",
  "L30": "上沿写有细胞类型",
  "L36": "左侧黑边写有组织名称",
  "A25": "蓝框旁有带区笔记",
  "L38": "右上角有细胞类型笔记",
  "F11": "图侧有细胞类型的笔记",
  "L42": "上方有结构名称笔记",
  "A32": "右下角写有英文答案",
  "L47": "管腔内写有血管名称",
  "L51": "箭头旁写有纤维名称",
  "A42": "原图标出多项英文结构名称",
  "L61": "左下角有结构名称笔记",
  "B22": "原图英文标出了间隙名称",
  "B15": "左下角写有整细胞名称",
  "M3": "图侧有结构名称笔记",
  "M9": "左侧有多处结构名称笔记",
  "M10": "图侧有管道名称笔记",
  "F3": "黑星旁有卵泡分期笔记",
  "F6": "右上方写有卵泡分期",
  "F8": "左侧写有卵泡分期"
};
const cards={}, reasons={shape:'没认出来',spell:'拼写不熟',again:'10 分钟后再练',right:'已答对'};
for(const r of verified){
 r[7].slice(0,r[8]).forEach(([label,zh,en,alt],j)=>{
  const id=r[1]+'_'+j;
  cards[id]={id,k:r[1],c:r[0],label,zh,en,alt,r,root:(words[r[0]].concat(terms).find(w=>w[1].toLowerCase()===en.toLowerCase())||words[r[0]].find(w=>w[0]===zh)||[])[5]};
 })
}
Object.keys(wordMap).forEach(id=>{
 const [zh,en,alt,refs,main,root]=wordMap[id];
 cards[id]={id,zh,en,alt,refs,main,root,c:+id.slice(1).split('_')[0]};
});
const shuffle=arr=>{
 let a=arr.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a;
};
const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/[’‘']/g,'').replace(/[\s‐‑‒–—-]/g,'').replace(/fibre/g,'fiber').replace(/centre/g,'center').replace(/haemo/g,'hemo');
function variants(card){
 let list=[card.en,card.alt||''];
 const w=words[card.c].find(w=>norm(w[1])===norm(card.en));
 if(w)list.push(w[2]||'');
 let result=new Set();
 for(const value of list){
  for(let piece of value.split(/[·/;；、，|]/)){
   piece=piece.replace(/（[^）]*）/g,'').replace(/[\u3400-\u9fff：]+/g,' ').trim();
   if(!/[a-z]/i.test(piece))continue;
   result.add(norm(piece));
   let suffix=piece.match(/^(.+?)\s*\(([A-Za-z0-9-]+)\)$/);
   if(suffix){result.add(norm(suffix[1]));if(/^[A-Z][A-Z\d-]+$/.test(suffix[2]))result.add(norm(suffix[2]))}
  }
 }
 if(['L38_0','L39_0'].includes(card.id))result.add(norm(rev.audit[card.k].en));result.add(norm(card.en));result.delete('');return result
}
function diff(answer,correct){
 let a=answer.trim(),b=correct;
 if(!a)return '';
 let p=0,q=0;
 while(p<Math.min(a.length,b.length)&&a[p].toLowerCase()===b[p].toLowerCase())p++;
 while(q<Math.min(a.length,b.length)-p&&a[a.length-1-q].toLowerCase()===b[b.length-1-q].toLowerCase())q++;
 const paint=s=>enc(s.slice(0,p))+'<mark>'+enc(s.slice(p,s.length-q)||' ▯ ')+'</mark>'+enc(s.slice(s.length-q));
 return `<div class="diff">你写的　${paint(a)}<br>参考词　${paint(b)}</div>`
}
const waiting=()=>Object.keys(st.log).filter(id=>cards[id]&&st.log[id].due>0).sort((a,b)=>st.log[a].due-st.log[b].due);
const due=()=>waiting().filter(id=>st.log[id].due<=Date.now());
function when(t){
 if(!t)return '已巩固';
 const mins=Math.ceil((t-Date.now())/60000);
 if(mins<=0)return '现在复习';
 if(mins<60)return mins+' 分钟后';
 const d=new Date(t);return (day(d)===day()?'今天':(d.getMonth()+1)+'/'+d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes())
}
function record(id,reason,prev){
 const now=Date.now(),old=prev||{},ok=reason==='right';
 const data=Object.assign({tries:0,hits:0,step:0,misses:0,due:0},old);
 data.at=now;data.tries++;data.last=reason;
 if(!ok){
  data.issue=reason;data.misses++;data.step=0;data.due=now+600000;
 }else{
  data.hits++;
  if(data.due&&now>=data.due){
   data.step++;data.due=data.step>=3?0:now+(data.step===1?1:3)*86400000;
  }
 }
 st.log[id]=data;return data;
}
function choose(type,cs,n){
 const inScope=card=>!cs.length||cs.includes(card.c+1);
 const pool=Object.keys(cards).filter(id=>{
  const card=cards[id];
  if(!inScope(card))return false;
  if(type==='words'||type==='vocab')return !card.k&&(type==='vocab'||card.main);
  return card.k&&!risky[card.k]&&(type==='mix'||type.includes(card.k[0]))
 });
 const seenPhotos=new Set(Object.keys(st.log).map(id=>cards[id]&&cards[id].k).filter(Boolean));
 const score=id=>{
  const item=st.log[id];if(!item)return seenPhotos.has(cards[id].k) ? 0.5:0;
  return item.due&&item.due<=Date.now()?-1:item.due?3:1+Math.min(item.hits,10)/10
 };
 let sorted=shuffle(pool).sort((a,b)=>score(a)-score(b));
 if(type==='mix'){
  const lm=sorted.filter(id=>/^L/.test(id)),em=sorted.filter(id=>/^[AB]/.test(id)),rest=sorted.filter(id=>/^[MF]/.test(id));
  sorted=[];let altern=shuffle([lm,em]);
  while(lm.length||em.length||rest.length){
   for(let a of altern)if(a.length)sorted.push(a.shift());
   if(rest.length&&(sorted.length%5===4||!lm.length&&!em.length))sorted.push(rest.shift())
  }
 }
 let keys=new Set(),out=[];
 for(let id of sorted){
  const k=cards[id].k==="B59"?"A10":cards[id].k||norm(cards[id].en);if(keys.has(k))continue;
  keys.add(k);out.push(id);if(out.length>=n)break
 }
 return out
}
function startRound(ids,title,replace=false){
 if(!ids.length){toast('这个范围没有合适的题目，请扩大范围或换一种练法');return}
 if(st.round&&st.round.i<st.round.ids.length&&!confirm('开始新练习会结束上次未完成的一组，已核对的记录会保留。继续吗？'))return;
 st.round={ids,title,i:0,answers:[],at:Date.now(),from:location.hash||'#today'};
 save();navigate('quiz',replace)
}
function practice(){
 const ch=params[0]&&params[0].split(',').map(Number).filter(n=>n>=1&&n<=12)||[];
 const forms={mix:'混合识图',L:'光镜',AB:'电镜',MF:'生殖课件',words:'主要词默写',vocab:'全部词默写'};
 let form=forms[params[1]]?params[1]:'mix';
 el.innerHTML=`<div class="sectionhd"><h1>练习室</h1>${link('book','错题本 '+icon('arrow'),'bare')}</div>
 ${resumePanel()}
 <div class="columns"><section class="panel">
 <h2>今天练什么？</h2>
 <div id="types" class="chips">${Object.keys(forms).map(k=>btn('form:'+k,forms[k],'chip'+(k===form?' selected':''))).join('')}</div>
 <div class="line"><h3>选择章节</h3>${btn('allchap','全部章节','bare')}</div>
 <div id="chaplist">${names.map((name,c)=>`<label><input type="checkbox" value="${c+1}" ${ch.includes(c+1)?'checked':''}>${pad(c+1)}　${name}</label>`).join('')}</div>
 <div class="line"><label>每组 ${select('quantity',{5:'5 题',10:'10 题',20:'20 题',40:'40 题'},10,'每组题量')}</label>${btn('begin','开始练习 →','primary','id="begin"')}</div>
 <p id="scope" class="muted"></p><button class="soft wide" id="mockStart">考前模拟 · 交卷后核对</button></section>
 <div><section class="panel"><h3>先练薄弱项</h3>${shortcuts()}
 </section><section class="panel"><h3>怎样核对</h3><p>每张图只问一个标记，混合练习交替抽取光镜和电镜。只收已核题，排除重复扫描与已发现的答案提示。原图仍可能带字。</p><p>忽略大小写、空格和连字符，接受收录的别名。其他合理写法可以自评改判。</p><small>练习结果仅用于复习，不能代替考试评分。</small></section></div></div>`;
 const choices=()=>Array.from($('chaplist').querySelectorAll(':checked')).map(x=>+x.value);
 const preview=()=>{
  const scope=choices(),len=choose(form,scope,+$('quantity').value).length;
  $('begin').disabled=$('mockStart').disabled=!len;$('scope').textContent=(scope.length?'选中 '+scope.length+' 章':'未勾选时练全部章节')+' · '+(len?'本组 '+len+' 题，同一张图或同一个词只出一次。':'暂无可抽题目，请换个范围。')
 };
 $('types').onclick=e=>{
  const t=e.target.closest('button');if(!t)return;
  form=t.dataset.do.split(':')[1];Array.from($('types').children).forEach(x=>x.classList.toggle('selected',x===t));preview()
 };
 $('chaplist').onchange=$('quantity').onchange=preview;
 el.querySelector('[data-do=allchap]').onclick=()=>{el.querySelectorAll('#chaplist input').forEach(x=>x.checked=false);preview()};
 $('mockStart').onclick=()=>mockStart(choices(),+$('quantity').value,form);
 $('begin').onclick=()=>startRound(choose(form,choices(),+$('quantity').value),forms[form]);
 preview()
}
function resumePanel(){
 const r=st.round;
 return r&&r.i<r.ids.length?link('quiz',`<strong>继续上次的${enc(r.title)}</strong><span>第 ${r.i+1} / ${r.ids.length} 题 →</span>`,'resume line'):''
}
function shortcuts(){
 let w=waiting(),d=due();
 return [['due','已到时间',d],['shape','识图薄弱项',w.filter(id=>st.log[id].issue==='shape')],['spell','易错拼写',w.filter(id=>st.log[id].issue==='spell')],['pin','收藏词条',Object.keys(st.pins).filter(id=>active(st.pins,id))]].map(([k,label,list])=>btn('retry:'+k,`<span>${label}</span><b>${list.length}　→</b>`,'line shelf',list.length?'':'disabled')).join('')
}
function retry(kind){
 let ids=kind==='pin'?Object.keys(st.pins).filter(id=>active(st.pins,id)):kind==='due'?due():waiting().filter(id=>kind==='all'||st.log[id].issue===kind);
 if(!ids.length){toast('暂时没有这类题');return}
 startRound(ids.slice(0,20),kind==='pin'?'收藏词默写':'错题复练')
}
const shortPrompts={
  A8:'右图中成组的横切结构叫什么？',A15:'辨认图中细胞。',A16:'辨认图中细胞。',L23:'蓝色虚线框内的完整结构叫什么？',L24:'蓝圈内的完整结构叫什么？',
  A23:'箭头处这组结构合称什么？',A24:'红圈内这组结构合称什么？',A26:'图中标出的细胞交界叫什么？',A27:'图中标出的细胞交界叫什么？',
  L45:'图中是哪一类动脉？',L46:'图中是哪一类动脉？',L48:'判断血管类型。',L52:'辨认整个器官。',L53:'辨认整个器官。',L59:'辨认整个器官。',
  A47:'判断图中细胞的分泌类型。',B24:'判断图中细胞的分泌类型。',B9:'辨认图中的肺泡细胞类型。',B8:'辨认图中的肺泡细胞类型。'
};
function promptFor(card){
 if(!card.k)return enc(card.zh);
 if(card.label)return '请写出「'+enc(card.label)+'」所指的英文名称';
 if(['L38','L39'].includes(card.k))return '蓝箭头指向哪种胶质细胞？本问只写大类。';
 return enc(shortPrompts[card.k]||card.r[6]||'请辨认图中标记，写出英文。')
}
function quiz(){
 const r=st.round;
 if(!r)return practice();
 if(r.kind==='mock')return mockPage();
 if(r.i>=r.ids.length)return summary();
 const id=r.ids[r.i],card=cards[id],feedback=r.answers[r.i];
 el.innerHTML=`<div class="line quizhead">${link('today','← 暂停','bare')}<b>${enc(r.title)}　${r.i+1} / ${r.ids.length}</b><span>${card.k?'看图写英文':'写英文'}</span></div>
 <div class="progress"><i style="width:${100*(r.i+(feedback?1:0))/r.ids.length}%"></i></div>
 <div class="${card.k?'studygrid':'solo'}">
 ${card.k?'<div class="left">'+stageHTML(card.k,true)+'</div>':''}
 <section class="panel qa">
 <small>${card.k?'只回答下方所问的一处':'请写出对应的英文名称'}</small><h2>${promptFor(card)}</h2>
 ${feedback?feedbackHTML(card,feedback,r):`<form id="response"><input id="entry" aria-label="英文答案" placeholder="输入英文，回车核对" lang="en" maxlength="150" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" value="${enc(r.draft||'')}">
 <div class="line"><button class="primary" type="submit">核对答案</button>${btn('skip','想不起来','bare','type="button"')}</div></form>
 <p class="muted">先口述或写在纸上？${btn('oral','自行核对','bare')}</p>${card.k?btn('badimage','图上有答案，跳过且不计分','bare'):''}`}
 </section></div>`;
 setupStage();
 if(r.ids[r.i+1]&&cards[r.ids[r.i+1]].k){const preload=new Image();preload.src=cards[r.ids[r.i+1]].k+'.jpg'}
 if(!feedback){
  $('entry').oninput=e=>{r.draft=e.target.value;save()};
  $('response').onsubmit=e=>{e.preventDefault();submitAnswer('typed')};
  if(window.innerWidth>=880)$('entry').focus()
 }else if(window.innerWidth>=880)$('advance').focus()
}
function skipHint(){
 const r=st.round;if(!r||r.answers[r.i])return;
 if(r.ids.length===1){st.round=null;save();navigate('practice',true);return}
 r.ids.splice(r.i,1);r.draft='';
 if(r.i===r.ids.length){
  st.history.unshift({at:Date.now(),title:r.title,n:r.i,ok:r.answers.filter(f=>f.reason==='right').length});
  st.history=st.history.slice(0,100)
 }
 save();window.scrollTo(0,0);quiz()
}
function submitAnswer(mode){
 const r=st.round;if(!r||r.answers[r.i])return;
 const id=r.ids[r.i],card=cards[id],answer=mode==='typed'?$('entry').value.trim():'';
 if(mode==='typed'&&!answer){$('entry').focus();toast('请输入英文，或选择自行核对');return}
 const exact=mode==='typed'&&variants(card).has(norm(answer));
 const reason=mode==='oral'?null:exact?'right':mode==='skip'&&card.k?'shape':'spell';
 const f={id,answer,mode,exact,reason,prev:st.log[id]||null};
 r.answers.push(f);r.draft='';if(reason)record(id,reason,f.prev);
 save();quiz();if(innerWidth<880)el.querySelector('.qa').scrollIntoView()
}
function feedbackHTML(card,f,r){
 const right=f.reason==='right',log=st.log[card.id],self=f.mode==='oral';
 let msg=self?'口述自评':f.exact?'拼写匹配':f.answer?'与收录写法不同':'再看一遍';
 return `<div class="result ${right?'ok':''}"><strong>${msg}</strong>
 ${f.answer&&!f.exact?diff(f.answer,card.en):f.answer?'<p>'+enc(f.answer)+'</p>':''}
 ${termCard([card.label,card.zh,card.en,card.alt],card.c)}
 </div><div class="ratings"><small>这次属于哪种情况？可自行改判</small><div class="chips">
 ${(card.k?['shape','spell','again','right']:['spell','again','right']).map(k=>btn('rate:'+k,reasons[k],'chip'+(f.reason===k?' selected':''))).join('')}</div></div>
 <small id="scheduled">${!f.reason?'选择一项，再继续。':log.due?'下次复练 · '+when(log.due)+(right?'（提前答对仍保留复练）':''):'已记录 · 暂无待复练安排'}</small>
 ${btn('advance',r.i+1===r.ids.length?'查看本组结果 →':'下一题 →','primary wide',`id="advance" ${f.reason?'':'disabled'}`)}
 ${card.k?`<details><summary>回看原图讲解 · ${card.k}</summary>${explain(card.r)}</details>`:`<div class="refs">${card.refs.filter(k=>rowMap[k]).map(k=>libraryLink(k,'看图 '+k,'chip')).join('')}</div>`}`
}
function rate(reason){
 const r=st.round,f=r.answers[r.i];
 if(!f||reason===f.reason)return;
 f.reason=reason;record(f.id,reason,f.prev);save();
 const card=cards[f.id],a=el.querySelector('.qa');a.innerHTML=`<h2>${promptFor(card)}</h2>`+feedbackHTML(card,f,r);
}
function advance(){
 const r=st.round;
 if(!r||!r.answers[r.i]||!r.answers[r.i].reason)return;
 r.i++;
 if(r.i===r.ids.length){
  st.history.unshift({at:Date.now(),title:r.title,n:r.ids.length,ok:r.answers.filter(f=>f.reason==='right').length});
  st.history=st.history.slice(0,100)
 }
 save();window.scrollTo(0,0);quiz()
}
function summary(){
 const r=st.round,missed=r.answers.filter(f=>f.reason!=='right');
 el.innerHTML=`<div class="solo"><article class="panel"><small>${enc(r.title)} · 本组结果（含自评）</small><h1>${r.i-missed.length} / ${r.i} 答对</h1>
 <p>${missed.length?`${missed.filter(f=>f.reason==='shape').length} 处识图、${missed.filter(f=>f.reason==='spell').length} 处拼写、${missed.filter(f=>f.reason==='again').length} 处主动加练。已放入错题本。`:'这一组已经完成。'}</p>
 <div class="chips">${link('today','返回今日计划','primary')}${missed.length?btn('redo','再练错题','soft'):link('practice','换一组','soft')}</div>
 ${r.answers.map(f=>`<div class="line shelf"><div>${enc(cards[f.id].zh)}<small>${enc(cards[f.id].en)}</small></div><b>${reasons[f.reason]}</b></div>`).join('')}</article></div>`;
}
