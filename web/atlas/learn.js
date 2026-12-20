'use strict';
const $=id=>document.getElementById(id), el=$('screen'), nativeApp=!!window.MedlexNative, local=location.protocol==='file:';
const info = {L:'光镜 PPT',A:'电镜复习',B:'电镜扫描',T:'华西图谱',M:'男性生殖',F:'女性生殖'};
const labels={all:'合并重复页',L:'光镜 PPT',AB:'电镜',T:'华西图谱',MF:'生殖课件',LABFM:'课程资料',ok:'已核题',full:'全部原页',star:'我的标记',replies:'补答复习 · 12 页',audit:'本轮核对 · 23 页',partial:'局部待核'};
const enc=t=>String(t==null?'':t).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const icons={scope:'M3 21h18 M8 17a7 7 0 1 0 8-11 M5 13h8 M10 2l6 2-3 8-6-2z M11 17v4',today:'M3 6h18v15H3z M3 11h18 M7 3v5 M17 3v5 M7 15h3',learn:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',practice:'M5 19l1-5L17 3l4 4-11 11-5 1z M14 6l4 4 M3 22h18',book:'M6 3h12v18l-6-4-6 4z',lex:'M3 18l6-14 6 14 M5 14h8 M15 9h6 M18 9v11',speak:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',close:'M6 6l12 12M6 18L18 6',arrow:'M4 12h16m-6-6 6 6-6 6',back:'M19 12H4m6-6-6 6 6 6',zoom:'M4 9V4h5 M15 4h5v5 M4 15v5h5 M15 20h5v-5',tick:'M4 12l5 5L20 6',search:'M21 21l-6-6m2-6a7 7 0 1 1-14 0 7 7 0 1 1 14 0'};
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`;
const btn=(act,label,cl='',more='')=>`<button class="${cl}" data-do="${enc(act)}" ${more}>${label}</button>`;
const link=(hash,label,cl='')=>`<a class="${cl}" href="#${hash}">${label}</a>`;
const select=(id,options,val,label)=>`<select id="${id}" aria-label="${label}">${Object.keys(options).map(k=>`<option value="${enc(k)}" ${String(val)===k?'selected':''}>${enc(options[k])}</option>`).join('')}</select>`;
const pad=n=>('0'+n).slice(-2), day=(d=new Date())=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dateLabel=k=>Number(k.slice(5,7))+' 月 '+Number(k.slice(-2))+' 日';
const key='hx-atlas.v4', rowMap={}, wordMap={}, chapterMap={}, terms=[].concat(...words);
rows.forEach(r=>rowMap[r[1]]=r);
words.forEach((group,c)=>{chapterMap[c]=(c+1)+'　'+names[c];group.forEach((w,j)=>wordMap['w'+c+'_'+j]=w)});
const valid=r=>checkedKeys.includes(r[1])&&!pending.includes(r[1])&&!duplicates[r[1]]&&r[8]>0;
const canonical=rows.filter(r=>!duplicates[r[1]]), verified=rows.filter(valid);
const baseState=()=>({seen:{},tasks:{},log:{},stars:{},pins:{},history:[],bookmark:{},round:null});
const warn=()=>{$('notice').hidden=false;$('notice').textContent='当前无法保存学习记录。请导出进度，或检查设备存储空间。'};
function readState(){
 let s=baseState();
 try{
  Object.assign(s,JSON.parse(localStorage.getItem(key)||'{}'));
  const old=JSON.parse(localStorage.getItem('histoStars')||'[]');
  old.filter(k=>rowMap[k]).forEach(k=>{if(!s.stars[k]||!s.stars[k].on)s.stars[k]={at:Date.now(),on:true}});
  Object.keys(s.stars).forEach(k=>{if(s.stars[k].on&&!old.includes(k))s.stars[k]={on:false,at:Date.now()}});
 }catch(e){warn()}
 return s;
}
let st=readState(), route='', params=[], timer, overlayFocus;
const active=(obj,k)=>obj[k]&&obj[k].on;
function save(){
 try{
  localStorage.setItem(key,JSON.stringify(st));
  localStorage.setItem('histoStars',JSON.stringify(Object.keys(st.stars).filter(k=>active(st.stars,k))));
 }catch(e){warn()}
}
function toast(t){clearTimeout(timer);$('toast').textContent=t;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,2800)}
function toggle(group,k){st[group][k]={on:!active(st[group],k),at:Date.now()};save()}
function navigate(hash,replace=false){
 if(location.hash==='#'+hash)return render();
 if(replace){location.replace('#'+hash)}else location.hash=hash
}
function modal(html){
 overlayFocus=document.activeElement;
 $('overlay').innerHTML=`<div class="pane"><div class="end">${btn('close',icon('close'),'bare','aria-label="关闭"')}</div>${html}</div>`;
 $('overlay').hidden=false;document.body.classList.add('locked');
 $('overlay').querySelector('button').focus()
}
function closeModal(){
 $('overlay').hidden=true;$('overlay').innerHTML='';document.body.classList.remove('locked');
 if(overlayFocus&&document.contains(overlayFocus))overlayFocus.focus();
 overlayFocus=null;
}
function say(text){
 try{
  if(nativeApp)return MedlexNative.speak(text);
  const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.84;u.onerror=()=>toast('请启用系统英文语音');speechSynthesis.cancel();speechSynthesis.speak(u);
 }catch(e){toast('当前设备没有可用的英语朗读')}
}
const voice=en=>btn('say',icon('speak'),'audio',`aria-label="朗读 ${enc(en)}" data-text="${enc(en)}"`);

function termCard(v,c){
 const [label,zh,en,alt]=v, pool=words[c].concat(terms);
 const w=pool.find(w=>w[0]===zh&&w[1]===en)||pool.find(w=>w[1].toLowerCase()===en.toLowerCase())||pool.find(w=>w[0]===zh);
 return `<div class="pair"><div class="line"><strong>${label?'<em>'+enc(label)+'</em> ':''}${enc(zh)}</strong>${voice(en)}</div><div class="english" lang="en">${enc(en)}</div>${alt?'<small>'+enc(alt)+'</small>':''}<small>构词记忆　${enc(w&&w[5]||({淋巴结:'lymph 淋巴 + node 结',胸腺:'thymus 胸腺，相关词根 thym- 胸腺'})[zh]||'原词记忆，不推断词源')}</small></div>`
}
const revLabel={astro:'两型星形胶质细胞',myelin:'周围神经髓鞘怎样形成',sheaths:'横切与纵切看三层被膜',muscle:'一个肌节的条带与横桥',kidney:'从血侧到尿侧'};
const revGroup={
 astro:'L38 L39 T39',myelin:'A31 A32 A33 A34 A35 A36 A37 T41 T98',sheaths:'L40 L41 L42 T40',
 muscle:'A21 A22 A23 A25 L34 T34 T97',kidney:'B1 B3 B4 B5 B6 B7 T81 T106 A42'
};
function revLinks(keys){return keys.split(' ').filter(k=>rowMap[k]).map(k=>libraryLink(k,k,'chip')).join(' ')}
function revStatus(id){
 const w=wordMap[id],c=+id.slice(1).split('_')[0];
 return enc(names[c])+' · '+(rev.marks[id]?'原图考点 · 已核题':rev.figs[id]?'原图图例相关 · 非判分依据':w[4]?'原课主词 · 箭头未单核':'基础补充 · 非指定箭头')
}
function revBtn(z,id,show,inline){
 const w=wordMap[id];
 if(inline){
  const name=z==='神经元胞体'?'Neuronal cell body':w[1];
  return `<a class="revword" data-revword="${id}" href="#lex/${id.slice(1).split('_')[0]}/${id}">${enc(z)}${show?'<span lang="en">（'+enc(name)+'）</span>':''}</a>`
 }
 return `<button type="button" class="revword" data-revword="${id}" aria-label="${enc(z+' '+w[1]+' 查看词根')}">${enc(z)}${show?' <span lang="en">'+enc(w[1])+'</span>':''}</button>`
}
function revText(s,map,english,done){
 const zs=Object.keys(map).sort((a,b)=>b.length-a.length);
 if(!zs.length)return enc(s);
 const re=new RegExp(zs.map(z=>z.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')).join('|'),'g');
 let start=0,out='',match,seen={};
 while((match=re.exec(s))){
  let z=match[0], id=map[z];
  if(seen[z]||z==='白质'&&s[match.index-1]==='蛋'||z==='内膜'&&s[match.index-1]==='宫')continue;
  const supplied=s.slice(re.lastIndex).trim().toLowerCase().startsWith(wordMap[id][1].toLowerCase());
  out+=enc(s.slice(start,match.index))+revBtn(z,id,english&&!supplied&&(!done||!done[id]),true);seen[z]=1;start=re.lastIndex;
  if(done)done[id]=1;
 }
 return out+enc(s.slice(start))
}
function revDiagram(key){
 return `<div class="revfig"><button type="button" data-revfig="${key}" aria-label="放大${revLabel[key]}">${rev.figures[key]}<span>${icon('zoom')} ${revLabel[key]} · 放大示意图</span></button>
 <small>教学示意 · 非真实切片，颜色与比例仅用于定位</small></div>`
}
function revBrain(id){
 let direct=Object.keys(revGroup).find(a=>revGroup[a].split(' ').includes(id));
 let html=direct?revDiagram(direct):'';
 if(!rowMap[id]||rowMap[id][0]!==5)return html;
 let tabs=`<div class="revtable"><table><thead><tr><th>对照</th><th>原浆性<br>Protoplasmic</th><th>纤维性<br>Fibrous</th></tr></thead>
 <tbody><tr><th>位置</th><td>以灰质 Gray matter 为主</td><td>以白质 White matter 为主</td></tr>
 <tr><th>外形</th><td>灌木状，主支较粗短，细分支密</td><td>放射状，突起长而细，分叉较少，可顺纤维走行</td></tr>
 <tr><th>GFAP</th><td>许多区域信号较弱或不均，细分支易漏显</td><td>中间丝通常较丰富，主支信号多较明显</td></tr>
 <tr><th>普通 HE</th><td>在神经元胞体间找核</td><td>在纤维束间找核</td></tr>
 <tr><th>特殊染色</th><td>银浸看短而密的树丛样分支</td><td>银浸看长主支，GFAP 免疫染色看纤维走向</td></tr></tbody></table></div>
 <small>两型都有血管周足。HE 单看核不能分型，GFAP 强弱没有固定阈值。</small>`
 if(direct==='astro')html+=tabs;
 html+=`<details class="revplus"><summary>神经组织基础 · 神经元与六类胶质细胞</summary><small>按功能和位置归类。下列知识跨图对照，不代表本页全部可见。</small>`;
 rev.extras.forEach(([refs,title,p,q,m],i)=>{
  html+=`<details ${refs.split(' ').includes(id)?'open':''}><summary>${title}</summary><p>${revText(p,m,true)}</p><p>${revText(q,m,true)}</p>
  ${i===1&&direct!=='astro'?revDiagram('astro')+tabs:''}
  ${i===4?['myelin','sheaths'].filter(k=>direct!==k).map(revDiagram).join(''):''}
  <div class="refs">对照原图 ${revLinks(refs)}</div></details>`
 });
 return html+'</details>'
}
function explain(r){
 const [c,k,t,cn,en,desc,q,pairs,count]=r,id=duplicates[k]||k;
 const [index,obs,m,focus]=rev.data[id], [title,base,rel,em,diff,answer]=rev.topics[index];
 const audit=rev.audit[k];
 const auditLines=s=>(s.match(/[^。]+。?/g)||[]).filter(Boolean).map(line=>'<span class="auditLine">'+txt(line,true)+'</span>').join('');
 const pendingHere=pending.includes(k),ok=checkedKeys.includes(k)&&!pendingHere, scheme=Object.keys(schemes).find(s=>s.split(' ').includes(id));
 const step=(n,z,s)=>`<section class="revstep"><h3><span>0${n}</span>${z}</h3>${s}</section>`;
 const shown={};
 const txt=(s,b)=>revText(s,m,true,b?null:shown);
 const same=rev.data, refs=Object.keys(same).filter(x=>x!==id&&same[x][0]===index);
 const more={T38:'T44',T39:'T44 T45',T40:'T41 A32',T41:'T40 A33',T98:'A26 T37 A33',T99:'A28 A39',T100:'L55 A45 T49',T101:'T49 T56 T65',T102:'T68',T103:'B12 B15 B17',T104:'T75 B19 B21',T105:'T74 T77 B10',T106:'T82 B3 B4',T107:'M5 F6 M9',T90:'F17 F13',T86:'M7',T74:'T75',T68:'T69',T94:'L16',T95:'A18 A15',T96:'L28 L29 L30',T97:'A23 A24',T93:'A8',T43:'A38',T59:'L59',T66:'T67',L37:'A28 T45 T39',L41:'A34',L42:'A33',T45:'T39',B5:'B3',T81:'B3 B4 T82',A42:'B3 B5',T82:'T106 L7',L7:'T82 A12',L34:'A21',L36:'A26',L10:'B17',L17:'A15',L25:'A20',L45:'T52'};
 const sameRefs=Array.from(new Set(((more[id]||'')+' '+refs.join(' ')).trim().split(' '))).filter(x=>rowMap[x]&&x!==id);
 const all=Array.from(new Set(focus.concat(Object.values(m))));
 const primary=ok?pairs.slice(0,count):[];
 const groups=[[],[],[]];
 all.forEach(wid=>{
  const w=wordMap[wid];
  const match=primary.find(v=>w[0]===v[1]||w[1].toLowerCase()===v[2].toLowerCase());
  const label=match?(match[0]||'原题'):'';
  const row=`<div class="revline" data-term="${wid}">
   <div class="revhead"><div>${label?'<em>'+enc(label)+'</em> ':''}${revBtn(w[0],wid,true)}</div>${voice(w[1])}</div>
   <small class="revroot">${enc(w[5])}</small>
   ${w[2]?'<small class="revalt">又称或缩写　'+enc(w[2])+'</small>':''}
   </div>`;
  groups[match?0:focus.includes(wid)?1:2].push(row)
 });
 const list=(i,title)=>groups[i].length?`<div class="revkeys"><div class="revcap">${title}<b>${groups[i].length}</b></div>${groups[i].join('')}</div>`:'';
 const guide=audit||['T66','T68','T98','T48','T100'].includes(id)?null:guides[id];
 const legacy=!audit&&desc!==obs&&!pendingHere&&id!=='T66'&&id!=='T68'&&!/用原图下方的双语图例/.test(desc);
 return `<article class="rev">
 ${pendingHere?'<p class="warn">本页标记待核。只练观察和鉴别，不给唯一答案，不参与判分。</p>':''}
 ${rev.localCheck[k]?'<p class="warn">局部待核 · '+enc(rev.localCheck[k])+'。这一点不作为唯一答案。</p>':''}
 <h2>${enc(cn)}</h2>${audit?'<small lang="en">'+enc(audit.en)+'</small>':''}${cn.indexOf(title)<0?'<small>'+enc(title)+'</small>':''}
 <div class="revshort"><button type="button" data-revjump="4">本图考词 ↓</button><button type="button" data-revjump="6">箭头怎么答 ↓</button></div>
 ${step(1,'基础知识','<p>'+txt(base)+'</p>')}
 ${step(2,'结构关系','<p>'+txt(rel)+'</p><div class="revmicro"><b>放大对照</b> '+txt(em)+'</div>')}
 ${step(3,'图片观察 · '+k,(k!==id?'<small>与 '+id+' 同源，按本页实际标记位置读图。</small>':'')+'<p class="revobs">'+txt(obs,true)+'</p>'+
 (audit?'<div class="auditSource"><b>核对依据</b> '+enc(audit.source)+'<div class="refs">对照原图 '+revLinks(audit.refs)+'</div></div>':''))}
 ${step(4,'中英文对应',list(0,'原题指认')+list(1,pendingHere?'同类图辨认 · 本页待核':'本图与换位识别')+'<small>换位词用于辨认其他可能的指向，具体落点以原图为准。</small>')}
 ${step(5,'识图鉴别','<p>'+txt(diff,true)+'</p>')}
 ${step(6,'考试答案',(ok?'<b>原题 · 按所指范围</b>'+pairs.slice(0,count).map(v=>termCard(v,c)).join(''):'')+
 (rev.org[id]?'<p><b>实物片问器官</b> '+enc(rev.org[id])+'</p>':'')+
 (pendingHere?'<p class="warn">当前箭头待核。下面只作同类图练习。</p>':'')+
 (audit?'<div class="revcase"><small>'+(pendingHere?'能辨认的结构与条件式答法':'本图指认 · 按所问范围作答')+'</small><p>'+auditLines(audit.answer)+'</p></div>'+
 (audit.guess||audit.tip?'<div class="auditGuess"><b>'+(audit.guess?'待核推测':'超出图例的推测')+' · 不参与判分</b><p>'+txt(audit.guess||audit.tip,true)+'</p></div>':''):
 '<div class="revcase"><small>换位练习 · 条件成立时才这样答</small><p>'+txt(rev.keyed[id]||answer,true)+'</p></div>'))}
 ${revBrain(id)}
 ${list(2,'基础与鉴别用词 · 不一定在图中可见')}
 ${scheme?btn('scheme:'+id,'看原有对照示意图 '+icon('zoom'),'light wide'):''}
 ${sameRefs.length&&!audit?'<div class="refs revrefs">原图对照 '+revLinks(sameRefs.join(' '))+'</div>':''}
 ${legacy||guide||audioNotes[t]?`<details><summary>原课笔记与老师提示 ${enc(t)}</summary>${legacy?'<p class="desc">'+enc(desc)+'</p>':''}${guide?'<p>'+enc(guide[0])+'</p><small>'+enc(guide[2])+'</small>':''}
 ${audioNotes[t]?'<h3>课堂转写 · '+enc(t)+'</h3><small>机器转写可能有同音错误，时间对应相关话题。</small><p>'+enc(audioNotes[t])+'</p>':''}</details>`:''}
 <details><summary>${names[c]} · 基础回顾</summary><p>${enc(foundations[c])}</p></details>
 ${link('lex/'+c,'去本章词表 · '+words[c].length+' 项 →','chip')}
 </article>`
}
document.addEventListener('click',e=>{
 const jump=e.target.closest('[data-revjump]');
 if(jump){
  const el=jump.closest('.rev').querySelectorAll('.revstep')[+jump.dataset.revjump-1];
  el.scrollIntoView({block:'start'});return
 }
 const b=e.target.closest('[data-revword],[data-revfig],[data-revclose]');
 if(!b)return;
 const id=b.dataset.revword,f=b.dataset.revfig;
 if(id)e.preventDefault();
 if(b.hasAttribute('data-revclose'))return b.closest('.revpop').remove();
 const scope=b.closest('.rev');
 if(!scope)return;
 const prior=scope.querySelector('.revpop');
 if(prior)prior.remove();
 const pop=document.createElement('div');pop.className='revpop';
 pop.innerHTML='<button type="button" class="bare" data-revclose>收起 ×</button>';
 if(id){
  const [z,en,a,refs]=wordMap[id],c=+id.slice(1).split('_')[0];
  pop.innerHTML+=termCard(['',z,en,a],c)+`<small>${revStatus(id)}</small><div class="refs">${revLinks(refs.join(' '))}</div>${link('lex/'+c+'/'+id,'定位章末词条 →','chip')}`;
  (b.closest('.revline,p,.revmicro')||b).insertAdjacentElement('afterend',pop);
 }else{
  const html=`<h3>${revLabel[f]} · 教学示意</h3><label>放大 <input class="revsize" type="range" min="100" max="400" value="165" step="5"></label><div class="revpan">${rev.figures[f]}</div><small>拖动滑块缩放，横向滑动查看细节。</small>`;
  if($('overlay').hidden){modal(html);$('overlay').firstElementChild.classList.add('large');return}
  pop.innerHTML+=html;b.closest('.revfig').insertAdjacentElement('afterend',pop)
 }
 pop.scrollIntoView({block:'nearest'})
});
document.addEventListener('input',e=>{
 if(e.target.classList.contains('revsize'))e.target.parentNode.nextElementSibling.firstElementChild.style.width=e.target.value+'%';
});

function stageHTML(k,blind=false){
 return `<div id="frame"><div id="stage"><img decoding="async" fetchpriority="high" id="micro" alt="${blind?'待辨认的原图':'图源 '+k}" src="${k}.jpg" draggable="false"></div><div class="glass">${btn('minus','−','','aria-label="缩小"')}${btn('reset','100%','','id="factor" aria-label="复位"')}${btn('plus','＋','','aria-label="放大"')}${btn('expand',icon('zoom'),'','aria-label="全屏看图"')}</div><button hidden id="retryImg" data-do="retryImg">图片未载入，点此重试</button></div>`
}
let zoomControl=()=>{};
function setupStage(){
 const img=$('micro'),stg=$('stage');
 if(!img)return;
 let scale=1,x=0,y=0,pts=new Map(),last,travel=0,tap=0;
 const draw=()=>{
  let maxX=stg.clientWidth*(scale-1)/2,maxY=stg.clientHeight*(scale-1)/2;
  x=Math.min(maxX,Math.max(-maxX,x));y=Math.min(maxY,Math.max(-maxY,y));
  img.style.transform=`translate(${x}px,${y}px) scale(${scale})`;$('factor').textContent=Math.round(scale*100)+'%';
 };
 function zoom(f,px=0,py=0){
  const sc=Math.max(1,Math.min(8,scale*f));x=px+(x-px)*sc/scale;y=py+(y-py)*sc/scale;scale=sc;draw();
 }
 zoomControl=act=>{
  if(act==='expand'){
   let full=$('frame').classList.toggle('max');
   document.body.classList.toggle('locked',full);
   $('frame').querySelector('[data-do=expand]').innerHTML=full?'退出':icon('zoom');
   $('frame').querySelector('[data-do=expand]').setAttribute('aria-label',full?'退出全屏':'全屏看图');
   zoom(0);
  }else if(act==='retryImg'){img.src=img.src.split('?')[0]+'?retry='+Date.now()}
  else zoom(act==='plus'?1.45:act==='minus'?1/1.45:0)
 };
 const retry=$('retryImg');
 img.onerror=()=>{retry.hidden=false;stg.classList.remove('loading')};
 img.onload=()=>{retry.hidden=true;stg.classList.remove('loading')};
 if(!img.complete)stg.classList.add('loading');
 if(img.complete&&!img.naturalWidth)img.onerror();
 function point(e){const rect=stg.getBoundingClientRect();return [e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2]}
 function pos(){
  let [u,v]=Array.from(pts.values());if(!u)return null;
  return !v?[u[0],u[1],0]:[(u[0]+v[0])/2,(u[1]+v[1])/2,Math.hypot(u[0]-v[0],u[1]-v[1])];
 }
 stg.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.16:1/1.16,...point(e))};
 stg.onpointerdown=e=>{stg.setPointerCapture(e.pointerId);pts.set(e.pointerId,point(e));last=pos();travel=pts.size>1?100:0};
 stg.onpointermove=e=>{
  if(!pts.has(e.pointerId))return;
  pts.set(e.pointerId,point(e));let p=pos(),dx=p[0]-last[0],dy=p[1]-last[1];
  travel+=Math.abs(dx)+Math.abs(dy);x+=dx;y+=dy;zoom(last[2]&&p[2]?p[2]/last[2]:1,p[0],p[1]);last=p;
 };
 stg.onpointerup=e=>{
  if(pts.size===1&&travel<8){let now=Date.now();if(now-tap<340){zoom(scale>1?0:2.5,...point(e));tap=0}else tap=now}
  pts.delete(e.pointerId);last=pos();
 };
 stg.onpointercancel=stg.onlostpointercapture=e=>{pts.delete(e.pointerId);last=pos()};
}
function pages(c,f='all'){
 return rows.filter(r=>{
  const k=r[1];
  if(f==='replies')return rev.review30.includes(k);
  if(f==='audit')return !!rev.audit[k];
  if(f==='partial')return !!rev.localCheck[k];
  if(f==='pending')return pending.includes(k);
  if(f==='star')return active(st.stars,k);
  return r[0]===c&&(f==='full'||!duplicates[k]&&(f==='all'||(f==='ok'?valid(r):f.includes(k[0]))));
 })
}
const chapterFirst=c=>pages(c)[0][1];
function bookmark(c){
 const item=st.bookmark, r=rowMap[item.k];
 if(r&&(c===undefined||c===r[0]))return 'learn/'+item.k+'/'+item.f;
 if(c!==undefined){
  const latest=rows.filter(x=>x[0]===c&&st.seen[x[1]]).sort((a,b)=>st.seen[b[1]]-st.seen[a[1]])[0];
  if(latest)return 'learn/'+latest[1]+'/'+(duplicates[latest[1]]?'full':'all')
 }
 return 'learn/'+chapterFirst(c===undefined?defaultC():c)+'/all'
}
const libraryLink=(k,title,cl)=>link('learn/'+k+'/'+(duplicates[k]?'full':'all'),title,cl);
function launchChapter(c,filter='all'){
 let list=pages(c,filter);
 if(!list.length){toast('此范围暂无图片，请选择其他来源');return}
 navigate('learn/'+list[0][1]+'/'+filter,true)
}
let turn=()=>{};
function compare(k){
 const r=rowMap[k],c=r[0],group=pages(c);
 const match={L38:'T39',L39:'T39',T39:'L39',T40:'T41',T41:'T40',L40:'L42',L41:'A34',L42:'L40',A33:'A34',A34:'A33',A32:'T40',T44:'T45',A28:'T99',L37:'T39',L13:'T20',A31:'A32',A38:'T43',B33:'T43',B14:'B15',A46:'A45',B26:'A45',M4:'T85',F4:'T88',F5:'T88',F7:'T89',F9:'T89',F10:'T90',F11:'T107',L55:'T61',B4:'T106',B6:'T106',B5:'B3',T81:'T106',T82:'T106',T106:'T82',L7:'T82',L10:'B17',L17:'A15',L34:'L36',L35:'L36',L36:'L34',A21:'A22',A22:'A21',A23:'A24',A24:'A23',L45:'L48',L46:'L48',L48:'L45',L52:'L59',L59:'L52',A40:'A43',A43:'A40'};
 const other=match[k]||(group.find(x=>x[1]!==k&&x[1]!==duplicates[k])||group[0])[1];
 const pane=(side,r)=>`<div><small>${names[r[0]]} · ${r[1]}</small>
 <img decoding="async" loading="lazy" src="${r[1]}.jpg" alt="${r[1]} 原图"><details><summary>看名称与鉴别</summary>${explain(r)}</details></div>`;
 const opts={};group.concat(canonical.filter(x=>x[0]!==c)).forEach(x=>{if(x[1]!==k)opts[x[1]]=x[1]+' · '+x[3]});
 modal(`<h2>双图对照</h2><p class="muted">先找共同点，再各说出一个能区分它们的特征。</p>
 <label>对照图　${select('against',opts,other,'选择对照图')}</label>
 <div class="compare">${pane('left',r)}<section id="rightPhoto">${pane('right',rowMap[other])}</section></div>`);
 $('overlay').firstElementChild.classList.add('large');
 $('against').onchange=e=>$('rightPhoto').innerHTML=pane('right',rowMap[e.target.value])
}
function study(){
 const r=rowMap[params[0]]||rowMap[chapterFirst(defaultC())], c=r[0],k=r[1];
 let f=labels[params[1]]?params[1]:'all';
 if(!pages(c,f).includes(r))f=duplicates[k]?'full':'all';
 const list=pages(c,f), n=list.indexOf(r);
 st.bookmark={k,f,at:Date.now()};st.seen[k]=Date.now();save();
 turn=delta=>{
  if(!list[n+delta])return navigate('lex/'+c);
  navigate('learn/'+list[n+delta][1]+'/'+f,true);
 };
 let options={};list.forEach((x,i)=>options[x[1]]=(i+1)+' · '+x[1]+(st.cover?'':'  '+x[3]));
 el.innerHTML=`<section class="toolbar line">
 ${select('chap',chapterMap,c,'章节') }${select('source',labels,f,'图源') }${select('choose',options,k,'选图')}
 ${btn('star:'+k,active(st.stars,k)?'★ 已标记':'☆ 标记','star')}${link('lex/'+c,'章末词表','soft')}
 </section>
 ${(rev.review30.includes(k)||f==="audit"||f==="partial"||f==="pending")?atlasFeedback.entry(k):""}
 <div class="studygrid">
 <div class="left">
 ${stageHTML(k)}
 <div class="pager line">${btn('prev','← 上一张','lite',n?'':'disabled')}<div><b>${n+1} / ${list.length}</b><small>${info[k[0]]} · ${k}</small></div>${btn('next',n===list.length-1?'章末词表 →':'下一张 →','primary')}</div>
 <div class="progress"><i style="width:${100*(n+1)/list.length}%"></i></div>
 <div class="line under">${btn('compare:'+k,'双图对照','bare')}<small>双击放大</small>${btn('cover',st.cover?'默认先想':'默认展开','bare')}</div>
 </div>
 <article class="panel answer">
 <div class="line"><span class="tag">${pending.includes(k)?'待核':rev.localCheck[k]?'局部待核':rev.audit[k]?(rev.audit[k].status==='已核'?'已核图示':rev.audit[k].status):checkedKeys.includes(k)?'已核题干':'主题参考'}</span>
 ${valid(r)?btn('this:'+k,risky[k]?'单图练习 · 图内有提示':'自测这张图 →','bare'):link('practice/'+(c+1),'本章自测 →','bare')}</div>
 <h3>${enc(r[6]||'先定位，再说出结构、依据和英文名。')}</h3>
 <details id="expl" ${st.cover?'':'open'}><summary>查看答案与鉴别</summary>${explain(r)}</details>
 <div class="line">${link('practice/'+(c+1),'本章盲测','primary') }${link('lex/'+c,'看词表','soft')}</div>
 </article></div>`;
 $('chap').onchange=e=>launchChapter(+e.target.value);
 $('source').onchange=e=>{launchChapter(c,e.target.value);e.target.value=f};
 $('choose').onchange=e=>navigate('learn/'+e.target.value+'/'+f,true);
 setupStage();
 if(list[n+1]&&!(navigator.connection&&navigator.connection.saveData)){
  const shown=$('micro'),later=()=>{if(shown.isConnected){let next=new Image();next.fetchPriority='low';next.decoding='async';next.src=list[n+1][1]+'.jpg'}};
  if(shown.complete)later();else shown.addEventListener('load',later,{once:true})
 }
}
function star(k,node){
 toggle('stars',k);node.textContent=active(st.stars,k)?'★ 已标记':'☆ 标记';
 if(route==='learn'&&params[1]==='star'&&!active(st.stars,k)){
  let r=pages(0,'star')[0];navigate(r?'learn/'+r[1]+'/star':'book',true)
 }
 if(route==='book')render()
}
function lexicon(){
 let c=params[0]==='all'?'all':String(Number(params[0]) in chapterMap?Number(params[0]):currentC());
 el.innerHTML=`<div class="sectionhd"><h1>章末词表</h1>${btn('lexquiz','默写这一组 →','primary')}</div>
 <section class="panel"><div class="line filters">${select('lexChap',Object.assign({all:'全部章节'},chapterMap),c,'词表章节')}
 <input id="find" type="search" placeholder="搜中英文、别名、词根或图号" aria-label="搜索词表">
 ${btn('hide','遮住英文','soft','id="hide"')}<label><input type="checkbox" id="mainOnly"> 只看主要答案</label></div><p id="count" class="muted"></p><div id="results"></div></section>
 <p class="muted">图号可回到原页。补充术语用于理解，不一定在本图可见。构词提示供记忆参考。</p>`;
 const filterWords=()=>{
  const q=$('find').value.trim().toLowerCase(), ids=Object.keys(wordMap).filter(id=>{
   const w=wordMap[id];return (c==='all'||id.startsWith('w'+c+'_'))&&(!$('mainOnly').checked||w[4])&&(w.join(' ')+' '+revStatus(id)).toLowerCase().includes(q)
  });
  $('count').textContent=ids.length+' 项 · '+ids.filter(id=>wordMap[id][4]).length+' 项主要答案';
  $('results').innerHTML=ids.map(id=>{
   let [zh,en,alt,refs,main,root]=wordMap[id];
   return `<div class="wordrow"><div><b>${enc(zh)}</b><small>${main?'主要答案 · ':''}${revStatus(id)}</small></div>
   <div class="meaning">${btn('reveal','点此核对','mask')}<div><strong class="english">${enc(en)}</strong>${voice(en)}<small>别名或缩写　${enc(alt||'—')}</small><small>构词　${enc(root)}</small></div></div>
   <div class="refs">${refs.filter(k=>rowMap[k]).map(k=>libraryLink(k,((rev.marks[id]||[]).includes(k)?'✓ ':'')+k,'chip')).join('')}${btn('pin:'+id,active(st.pins,id)?'★':'☆','bare','aria-label="收藏词条"')}</div></div>`
  }).join('')||'<p>没有匹配词条，试试换个词或切到全部章节。</p>';
  el.querySelector('[data-do=lexquiz]').onclick=()=>ids.length?startRound(shuffle(ids).sort((a,b)=>Number(!!st.log[a])-Number(!!st.log[b])).slice(0,10),'词表默写'):toast('没有可练的词条');
 };
 if(wordMap[params[1]])$('find').value=wordMap[params[1]][0];$('find').oninput=filterWords;$('mainOnly').onchange=filterWords;
 $('lexChap').onchange=e=>navigate('lex/'+e.target.value,true);filterWords();
}
