const lab=(()=>{
const db=examDB.items.filter(a=>a.verification_status==='Verified'),by=db.reduce((o,a)=>(o[a.question_id]=a,o),{}),key='hx-written-exam.v1',past='Past Exam Question'
let state={log:{},papers:[]},clock,live
try{state=JSON.parse(localStorage.getItem(key))||state}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{toast('无法保存本机进度，请检查存储空间')}}
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s.,;:()'’‐‑–—-]/g,'')
const exact=(a,v)=>!!norm(v)&&a.acceptable_answers.some(s=>norm(s)===norm(v))
const bad=a=>(state.log[a.question_id]||{}).wrong
const levels=['基础','标准','提高','综合']
const modes=['综合模拟考试','历年真题原题','真题变式训练','高频考点训练','真题错题重练','真题综合模拟','课程模拟','全部错题重练','切片练习 · 器官英文']
const select=(id,label,list,sel=0)=>`<label>${label}<select id="x${id}">${list.map((s,i)=>`<option value="${i}" ${i===sel?'selected':''}>${enc(s)}</option>`).join('')}</select></label>`
const modeName=a=>a.kind==='真题变式'?'AI Generated Practice · 真题变式':a.kind
const jump=(id,text,cls='soft')=>`<button class="${cls}" data-ex="${id}">${enc(text)}</button>`
const entry=()=>link('exam',state.open?'继续识图考试 →':'开始考试 →','primary examEntry')
function setup(){
 const errors=db.filter(bad)
 el.innerHTML=`<section class="paperX panel"><div class="line"><h1>组胚识图考试</h1>${link('today','返回复习','bare')}</div>
 <p class="muted">英文作答 · 交卷后看解析。原题保留卷面标记，变式和模拟题另行标明。</p>
 ${state.open?'<div class="line">'+jump('resume','继续上次考试','primary')+'<small>交卷前保留当前试卷</small></div>':''}
 <div class="examOpts">
 ${select('mode','组卷方式',modes,params[0]==='wrong'?7:0)}
 ${select('chapter','章节',['全部章节',...names])}
 ${select('scope','图像',['光镜＋电镜','仅光镜 LM','仅电镜 EM'])}
 ${select('type','考查层次',['全部类型','Cell','Tissue','Structure','Organ'])}
 ${select('level','难度',levels,1)}
 ${select('num','题量',['5','10','20','30','50'],1)}
 ${select('time','限时',['不限时','15 分钟','30 分钟','45 分钟'])}
 ${select('wrong','以前做错的题',['加入并优先练习','排除未掌握题'])}
 </div><label>指定考点<input id="xfocus" placeholder="输入中文或英文，如 Podocyte" list="xterms"></label>
 <datalist id="xterms">${[...new Set(db.map(a=>a.target_name_en))].map(s=>'<option>'+enc(s)+'</option>').join('')}</datalist>
 <p id="xavail"></p><small>基础以典型光镜图为主，标准加入电镜，提高优先多标记及形态判断，综合混合各层次。题量按图计，独立视野不足时只出可用题。切片练习用光镜图模拟。</small>
 <div class="line">${jump('start','开始考试','primary')}${jump('wrong','错题本 · '+errors.length)}</div>
 <div id="xhistory"></div></section>`
 $('xmode').onchange=()=>{}
 for(const e of el.querySelectorAll('select,input'))e.oninput=refresh
 refresh()
 $('xhistory').innerHTML='<h3>最近试卷</h3>'+state.papers.map((r,i)=>jump('report:'+i,new Date(r.at).toLocaleString()+' · '+r.score+' 分','chip')).join('')
}
function options(){
 const get=s=>+$('x'+s).value,m=get('mode'),c=get('chapter'),t=get('type'),l=get('level'),f=norm($('xfocus').value.trim()),s=get('scope')
 const list=db.filter(a=>(!c||c===a.chapter+1)&&(!t||a.question_type===$('xtype').selectedOptions[0].text)&&(!s||a.image_type===(s===1?'LM':'EM'))&&
 (!f||[a.target_name_cn,...a.acceptable_answers].some(x=>norm(x).includes(f)))&&(l!==0||a.difficulty===1)&&
 (m===4||m===7||!get('wrong')||!bad(a))&&
 [true,a.kind===past,a.kind==='真题变式',a.frequency>=3,a.kind===past&&bad(a),a.kind===past,a.kind==='AI Generated Practice',bad(a),a.question_type==='Organ'][m])
 return {list,m,l,n:[5,10,20,30,50][get('num')],min:15*get('time')}
}
function refresh(){
 const {list,m,n}=options(),num=new Set(list.map(a=>a.field)).size
 $('xavail').textContent='符合条件 '+list.length+' 个考点 · 本次最多 '+Math.min(num,n)+' 张图'+(m===5?' · 按原卷 75∶45 配光镜与电镜，受筛选限制':'')+(m===3?' · 至少出现 3 次':'')
 el.querySelector('[data-ex=start]').disabled=!num||!!state.open
}
function make({list,m,l,n,min}){
 const weakness=new Set(db.filter(bad).map(a=>a.target_name_en))
 const rank=list.map(a=>[Math.random()+(state.log[a.question_id]?0:.35)+(weakness.has(a.target_name_en)?1:0)+(bad(a)?0.35:0)+(l===2&&a.difficulty===3?0.6:0)+(l>=2&&a.group?0.38:0)+(m===3?0.1*a.frequency:0),a]).sort((a,b)=>b[0]-a[0]).map(v=>v[1])
 const used=new Set(),terms=new Set(),paper=[]
 function take(a){
  if(paper.length>=n||used.has(a.field))return
  let part=a.group&&l>=2?list.filter(b=>b.group===a.group):[a]
  used.add(a.field);part.forEach(q=>terms.add(q.target_name_en))
  paper.push(part.map(q=>q.question_id))
 }
 if(m===0&&l>=2&&Math.random()<.45&&['B6','QD7'].every(k=>list.some(a=>a.image_id===k)))for(const k of ['QD7','B6'])take(rank.find(a=>a.image_id===k))
 if(m===5){
  const total=Math.min(n,new Set(list.map(a=>a.field)).size)
  for(const a of rank.filter(a=>a.image_type==='EM'))if(paper.length<Math.round(total*45/120))take(a)
  for(const a of rank.filter(a=>a.image_type==='LM'))take(a)
 }else{
  if(m===0&&l>=2){const multi=rank.find(a=>a.group);if(multi)take(multi)}
  for(const a of rank)if(!terms.has(a.target_name_en))take(a)
 }
 rank.forEach(take)
 const shuffled=shuffle(paper)
 if((l===2||l===3)&&m===0){
  const ii=shuffled.findIndex(p=>by[p[0]].image_id==='B6'),jj=shuffled.findIndex(p=>by[p[0]].image_id==='QD7')
  if(ii>=0&&jj>=0){const lm=shuffled.splice(jj,1)[0];shuffled.splice(shuffled.findIndex(p=>by[p[0]].image_id==='B6'),0,lm)}
 }
 return {paper:shuffled,answers:{},i:0,end:min?Date.now()+60000*min:0,mode:m}
}
function photo(part,graded=false){
 const a=by[part[0]],src=a.source_url,area=$('xpic')
 area.innerHTML=stageHTML(a.image_id,true)
 setupStage()
 const img=$('micro'),orig=new Image()
 orig.onload=()=>{
  if(!img.isConnected)return; if(a.image_id!=='B6'&&!part.some(id=>by[id].annotation_coordinates.length)){img.dataset.ready='1';return}
  const canvas=document.createElement('canvas'),w=canvas.width=orig.naturalWidth,h=canvas.height=orig.naturalHeight,ctx=canvas.getContext('2d')
  ctx.drawImage(orig,0,0);if(a.image_id==='B6'){ctx.fillStyle='#fff';ctx.fillRect(0,h*.74,w,h*.1)}if(a.image_id==='A32'&&!graded){ctx.fillStyle='#fff';ctx.fillRect(w*.72,h*.82,w*.28,h*.18)}
  const u=Math.min(w,h)/420
  part.forEach((id,i)=>{
   const q=by[id],p=q.annotation_coordinates
   if(!p.length)return
   const [x,y,b,d]=p.map((n,j)=>n*(j%2?h:w)),color=graded?'#00745e':'#ed172c'
   ctx.lineWidth=3*u;ctx.strokeStyle=color;ctx.fillStyle=color;ctx.shadowColor='white';ctx.shadowBlur=3*u
   ctx.beginPath()
   if(q.annotation_type==='arrow'){
    const r=Math.atan2(d-y,b-x)
    ctx.moveTo(x,y);ctx.lineTo(b,d);ctx.stroke();ctx.beginPath();ctx.moveTo(b,d)
    for(let sign of [-1,1])ctx.lineTo(b-15*u*Math.cos(r+sign*.43),d-15*u*Math.sin(r+sign*.43))
    ctx.closePath();ctx.fill()
   }else if(q.annotation_type==='circle')ctx.ellipse(x,y,b,d,0,0,7)
   else ctx.rect(x-b,y-d,2*b,2*d)
   ctx.stroke()
   if(part.length>1){
    let X=q.annotation_type==='arrow'?x:x+b,Y=q.annotation_type==='arrow'?y:y-d
    ctx.beginPath();ctx.arc(X,Y,12*u,0,7);ctx.fill();ctx.font='bold '+16*u+'px sans-serif';ctx.textAlign='center';ctx.fillStyle='white';ctx.fillText(i+1,X,Y+5*u)
   }
   if(q.annotation_type==='crop'){
    const size=.34*Math.min(w,h),left=x>w/2?8:w-size-8
    ctx.drawImage(orig,x-b,y-d,2*b,2*d,left,8,size,size*d/b);ctx.strokeRect(left,8,size,size*d/b)
   }
  })
  if(a.image_id==='L13'&&part.some(id=>by[id].annotation_type==='arrow')){
   ctx.drawImage(canvas,.59*w,.535*h,.1*w,.35*h,.787*w,.04*h,.2*w,.7*h);ctx.strokeRect(.787*w,.04*h,.2*w,.7*h)
  }
  if(a.image_id==='B6'||part.some(id=>by[id].annotation_coordinates.length)){canvas.style.cssText='position:absolute;inset:0;top:0;left:0;width:100%;height:100%;object-fit:contain;pointer-events:none';img.style.opacity=0;img.parentElement.appendChild(canvas);new MutationObserver(()=>canvas.style.transform=img.style.transform).observe(img,{attributes:true,attributeFilter:['style']});canvas.style.transform=img.style.transform}
  img.dataset.ready='1'
 }
 if(a.image_id==='B6'||a.image_id==='A32'&&!graded)img.style.opacity=0;orig.src=src
}
function tick(){
 const r=state.open;if(!r||!r.end)return
 const s=Math.ceil((r.end-Date.now())/1000)
 if(s<=0){finish();return}
 if($('xclock'))$('xclock').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}
function show(r=state.open,graded=false){
 clearInterval(clock);live=r
 let part=r.paper[r.i],a=by[part[0]]
 el.innerHTML=`<div class="line quizhead"><b>${graded?'解析':'识图考试'}　${r.i+1} / ${r.paper.length}</b><b id="xclock">${graded?r.score+' 分':r.end?'':'不限时'}</b>${jump(graded?'summary':'pause',graded?'成绩报告':'离开 · 计时继续','bare')}</div>
 <div class="studygrid"><div class="left" id="xpic"></div><div class="panel paperX"><small>${modeName(a)} · ${a.image_type}</small>
 ${part.map((id,i)=>{
 const q=by[id]
 return `<section><b>${part.length>1?(i+1)+' · ':''}${q.question_type}</b><h3>${enc(q.question_text)}</h3>
 ${graded?explainQ(r,q):`<input aria-label="英文答案 ${i+1}" data-xid="${id}" autocomplete="off" spellcheck="false" autocorrect="off" placeholder="English answer" value="${enc(r.answers[id]||'')}">`}</section>`
 }).join('')}
 <div class="line">${r.i?jump('go:'+(r.i-1),'上一题'):''}${r.i+1<r.paper.length?jump('go:'+(r.i+1),'下一题','primary'):''}${graded?jump('summary','返回报告'):jump('submit','交卷','lite')}</div>
 <div id="xnav" class="chips"></div></div></div>`
 photo(part,graded)
 const nav=()=>$('xnav').innerHTML=r.paper.map((p,i)=>jump('go:'+i,(i+1)+(graded?p.every(id=>exact(by[id],r.answers[id]||''))?' ✓':' ×':p.every(id=>(r.answers[id]||'').trim())?' •':''),i===r.i?'chip selected':'chip')).join('')
 nav()
 for(const e of el.querySelectorAll('[data-xid]'))e.oninput=()=>{r.answers[e.dataset.xid]=e.value;save();nav()}
 if(!graded&&r.end){clock=setInterval(tick,500);tick()}
 window.scrollTo(0,0)
}
function explainQ(r,a){
 const val=r.answers[a.question_id]||'',t=rev.topics[a.topic],right=exact(a,val)
 return `<p class="${right?'':'warn'}">${right?'✓':'×'} ${enc(val||'未作答')}</p><b>${enc(a.target_name_cn)} · ${enc(a.target_name_en)}</b><p>${enc(a.explanation_cn)}。${enc(a.explanation_en)}</p>
 <small>构词　${enc(a.root_breakdown)}</small><p>基础　${enc(t[1])}</p><p>鉴别　${enc(t[4])}</p><p>光镜与电镜　${enc(t[3])}</p>
 <small>来源　${enc(a.image_source)}</small>${a.original?'<small>收录题干　'+enc(a.original[0])+'<br>资料答案　'+enc(a.original[2]+' · '+a.original[3])+'</small>':''}
 <div class="chips">${a.word?link('lex/'+a.chapter+'/'+a.word,'词表','chip'):''}${a.related_terms.map(k=>libraryLink(k,k,'chip')).join('')}${jump('focus:'+a.question_id,'同考点训练','chip')}</div>`
}
function finish(){
 const r=state.open;if(!r)return
 clearInterval(clock);closeModal();let n=0,ok=0
 for(const id of r.paper.flatMap? r.paper.flatMap(x=>x):[].concat(...r.paper)){
  const hit=exact(by[id],r.answers[id]||''),s=state.log[id]||(state.log[id]={miss:0})
  n++;if(hit)ok++;else s.miss++;s.wrong=!hit
 }
 r.at=Date.now();r.score=Math.round(ok/n*100);r.ok=ok;r.n=n
 state.papers.unshift(r);state.papers.length=Math.min(15,state.papers.length);delete state.open;save();report(r)
}
function report(r){
 live=r;let rows=[].concat(...r.paper).map(id=>by[id]),wrong=rows.filter(a=>!exact(a,r.answers[a.question_id]||''))
 function breakdown(key){
  const names=[...new Set(rows.map(key))]
  return names.map(k=>{const all=rows.filter(a=>key(a)===k),n=all.filter(a=>!wrong.includes(a)).length;return '<div class="line">'+enc(k)+'<b>'+n+' / '+all.length+' · '+Math.round(n/all.length*100)+'%</b></div>'}).join('')
 }
 function rank(type){
  let count=new Map()
  for(const a of db.filter(a=>a.question_type===type)){let n=(state.log[a.question_id]||{}).miss||0;if(n)count.set(a.target_name_en,(count.get(a.target_name_en)||0)+n)}
  return [...count].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>k+' ×'+v).join('、')||'暂无'
 }
 const near=wrong.filter(a=>{
  const x=norm(r.answers[a.question_id]||'')
  return x.length>=4&&a.acceptable_answers.some(s=>{const y=norm(s)
   const drop=(u,v)=>Array.from(u).some((_,i)=>u.slice(0,i)+u.slice(i+1)===v)
   return drop(x,y)||drop(y,x)||(x.length===y.length&&Array.from(x).filter((c,i)=>c!==y[i]).length===1)
  })
 })
 const repeat=Object.keys(state.log).filter(id=>state.log[id].miss>1).map(id=>by[id].target_name_en)
 el.innerHTML=`<article class="panel paperX"><h1>${r.score} / 100</h1><p>答对 ${r.ok} / ${r.n} 小问 · 正确率 ${(100*r.ok/r.n).toFixed(1)}% · 每小问等分</p>
 <div class="line">${jump('go:0','逐题看解析','primary')}${jump('wrong','错题重练')}${jump('pause','再组一卷')}</div>
 <h3>章节</h3>${breakdown(a=>names[a.chapter])}<h3>考查层次与图像</h3>${breakdown(a=>a.question_type)}${breakdown(a=>a.image_type)}
 <h3>累计易错</h3><p>Cell　${enc(rank('Cell'))}</p><p>Structure　${enc(rank('Structure'))}</p><p>反复出错　${enc(repeat.join('、')||'暂无')}</p>
 <h3>疑似拼写错误 · 仍按错答计</h3><p>${near.map(a=>enc(r.answers[a.question_id]+' → '+a.target_name_en)).join('、')||'暂无'}</p><h3>错答与英文拼写核对</h3>${wrong.map(a=>jump('go:'+r.paper.findIndex(p=>p.includes(a.question_id)),(r.answers[a.question_id]||'未答')+' → '+a.target_name_en,'chip')).join('')||'全部正确'}</article>`;window.scrollTo(0,0)
}
function book(){
 el.innerHTML=`<div class="panel paperX"><h1>识图考试错题本</h1><p>按章节、术语或题源筛选重做，答对后移出。</p>${jump('retry','只考错题','primary')} ${jump('pause','组卷设置')}
 ${db.filter(bad).map(a=>`<p>${enc(names[a.chapter])} · ${enc(a.target_name_cn)} · ${enc(a.target_name_en)} ×${state.log[a.question_id].miss} ${jump('focus:'+a.question_id,'练同类','chip')}</p>`).join('')||'<p>暂无错题</p>'}</div>`
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-ex]');if(!b)return
 const [act,x]=b.dataset.ex.split(':')
 if(act==='start'&&!state.open){let cfg=options();if(!cfg.list.length)return;state.open=make(cfg);save();show()}
 if(act==='resume')show()
 if(act==='wrong')book()
 if(act==='pause'||act==='retry'||act==='focus'){clearInterval(clock);
  setup()
  if(act==='retry')$('xmode').value='7'
  if(act==='focus')$('xfocus').value=by[x].target_name_en
  refresh();window.scrollTo(0,0)
 }
 if(act==='go'){live.i=+x;save();show(live,!!live.at)}
 if(act==='report')report(state.papers[+x])
 if(act==='summary')report(live)
 if(act==='submit')modal('<h2>确认交卷？</h2><p>还有 '+[].concat(...state.open.paper).filter(id=>!(state.open.answers[id]||'').trim()).length+' 个小问未填。交卷后显示答案。</p>'+jump('finish','确认交卷','primary'))
 if(act==='finish')finish()
})
return {entry,page(){if((state.open||{}).end&&state.open.end<=Date.now())return finish();params[0]==='wrong'?book():setup()},leave(){clearInterval(clock)},exact,make,show}
})();
