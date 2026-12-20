'use strict';
const $=id=>document.getElementById(id), el=$('screen'), nativeApp=!!window.MedlexNative, local=location.protocol==='file:';
const info = {L:'光镜 PPT',A:'电镜复习',B:'电镜扫描',T:'华西图谱',M:'男性生殖',F:'女性生殖'};
const labels={all:'合并重复页',L:'光镜 PPT',AB:'电镜',T:'华西图谱',MF:'生殖课件',LABFM:'课程资料',ok:'已核题',full:'全部原页',star:'我的标记',pending:'待核页'};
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
 const w=pool.find(w=>w[1].toLowerCase()===en.toLowerCase())||pool.find(w=>w[0]===zh);
 return `<div class="pair"><div class="line"><strong>${label?'<em>'+enc(label)+'</em> ':''}${enc(zh)}</strong>${voice(en)}</div><div class="english" lang="en">${enc(en)}</div>${alt?'<small>'+enc(alt)+'</small>':''}<small>构词记忆　${enc(w&&w[5]||'整体记忆')}</small></div>`
}
function explain(r){
 const [c,k,t,cn,en,desc,q,pairs,count]=r, id=duplicates[k]||k, g=guides[id], scheme=Object.keys(schemes).find(s=>s.split(' ').includes(id)), extra=pairs.slice(count).filter(v=>!/^(rRNA|DNA|RNA|HE|H&E|PAS)$/i.test(v[2]));
 return `${pending.includes(k)?'<p class="warn">此页标记待核，仅供鉴别，暂不用于判分。</p>':''}
 <h2>${enc(cn)}</h2>
 ${count?pairs.slice(0,count).map(v=>termCard(v,c)).join(''):'<small>按原图图例学习，暂无已核箭头答案。</small>'}
 <p class="desc">${enc(desc)}</p>
 ${g?`<div class="observe"><h3>观察顺序与鉴别</h3><p>${enc(g[0])}</p>${g[2]?'<p class="warn">'+enc(g[2])+'</p>':''}<small>关联页 ${enc(g[4])} · 同组知识不一定都在本图可见</small></div>`:''}
 ${scheme?btn('scheme:'+id,'看对照示意图 '+icon('zoom'),'light wide'):''}
 ${extra.length?`<details open><summary>本页讲解术语 · ${extra.length}</summary>${extra.map(v=>termCard(v,c)).join('')}</details>`:''}
 <details><summary>${names[c]} · 基础回顾</summary><p>${enc(foundations[c])}</p></details>
 ${audioNotes[t]?`<details><summary>课堂转写 · ${enc(t)}</summary><small>时间对应相关话题，机器转写可能有同音错误。</small><p>${enc(audioNotes[t])}</p></details>`:''}`;
}
function stageHTML(k,blind=false){
 return `<div id="frame"><div id="stage"><img id="micro" alt="${blind?'待辨认的原图':'图源 '+k}" src="${k}.jpg" draggable="false"></div><div class="glass">${btn('minus','−','','aria-label="缩小"')}${btn('reset','100%','','id="factor" aria-label="复位"')}${btn('plus','＋','','aria-label="放大"')}${btn('expand',icon('zoom'),'','aria-label="全屏看图"')}</div><button hidden id="retryImg" data-do="retryImg">图片未载入，点此重试</button></div>`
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
 const match={L34:'L36',L35:'L36',L36:'L34',A21:'A22',A22:'A21',A23:'A24',A24:'A23',L45:'L48',L46:'L48',L48:'L45',L52:'L59',L59:'L52',A40:'A43',A43:'A40'};
 const other=match[k]||(group.find(x=>x[1]!==k&&x[1]!==duplicates[k])||group[0])[1];
 const pane=(side,r)=>`<div><small>${names[r[0]]} · ${r[1]}</small>
 <img src="${r[1]}.jpg" alt="${r[1]} 原图"><details><summary>看名称与鉴别</summary>${explain(r)}</details></div>`;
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
 <div class="studygrid">
 <div class="left">
 ${stageHTML(k)}
 <div class="pager line">${btn('prev','← 上一张','lite',n?'':'disabled')}<div><b>${n+1} / ${list.length}</b><small>${info[k[0]]} · ${k}</small></div>${btn('next',n===list.length-1?'章末词表 →':'下一张 →','primary')}</div>
 <div class="progress"><i style="width:${100*(n+1)/list.length}%"></i></div>
 <div class="line under">${btn('compare:'+k,'双图对照','bare')}<small>双击放大</small>${btn('cover',st.cover?'默认先想':'默认展开','bare')}</div>
 </div>
 <article class="panel answer">
 <div class="line"><span class="tag">${pending.includes(k)?'待核':checkedKeys.includes(k)?'已核题干':'主题参考'}</span>
 ${valid(r)?btn('this:'+k,risky[k]?'单图练习 · 图内有提示':'自测这张图 →','bare'):link('practice/'+(c+1),'本章自测 →','bare')}</div>
 <h3>${enc(r[6]||'先定位，再说出结构、依据和英文名。')}</h3>
 <details id="expl" ${st.cover?'':'open'}><summary>查看答案与鉴别</summary>${explain(r)}</details>
 <div class="line">${link('practice/'+(c+1),'本章盲测','primary') }${link('lex/'+c,'看词表','soft')}</div>
 </article></div>`;
 $('chap').onchange=e=>launchChapter(+e.target.value);
 $('source').onchange=e=>{launchChapter(c,e.target.value);e.target.value=f};
 $('choose').onchange=e=>navigate('learn/'+e.target.value+'/'+f,true);
 setupStage();
 if(list[n+1]){let next=new Image();next.src=list[n+1][1]+'.jpg'}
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
 <input id="find" type="search" placeholder="搜中英文、别名或词根" aria-label="搜索词表">
 ${btn('hide','遮住英文','soft','id="hide"')}<label><input type="checkbox" id="mainOnly"> 只看主要答案</label></div><p id="count" class="muted"></p><div id="results"></div></section>
 <p class="muted">图号可回到原页。补充术语用于理解，不一定在本图可见。构词提示供记忆参考。</p>`;
 const filterWords=()=>{
  const q=$('find').value.trim().toLowerCase(), ids=Object.keys(wordMap).filter(id=>{
   const w=wordMap[id];return (c==='all'||id.startsWith('w'+c+'_'))&&(!$('mainOnly').checked||w[4])&&w.join(' ').toLowerCase().includes(q)
  });
  $('count').textContent=ids.length+' 项 · '+ids.filter(id=>wordMap[id][4]).length+' 项主要答案';
  $('results').innerHTML=ids.map(id=>{
   let [zh,en,alt,refs,main,root]=wordMap[id];
   return `<div class="wordrow"><div><b>${enc(zh)}</b><small>${main?'主要答案':'补充术语'}</small></div>
   <div class="meaning">${btn('reveal','点此核对','mask')}<div><strong class="english">${enc(en)}</strong>${voice(en)}<small>${enc(alt)}</small><small>${enc(root)}</small></div></div>
   <div class="refs">${refs.filter(k=>rowMap[k]).map(k=>libraryLink(k,k,'chip')).join('')}${btn('pin:'+id,active(st.pins,id)?'★':'☆','bare','aria-label="收藏词条"')}</div></div>`
  }).join('')||'<p>没有匹配词条，试试换个词或切到全部章节。</p>';
  el.querySelector('[data-do=lexquiz]').onclick=()=>ids.length?startRound(shuffle(ids).sort((a,b)=>Number(!!st.log[a])-Number(!!st.log[b])).slice(0,10),'词表默写'):toast('没有可练的词条');
 };
 $('find').oninput=filterWords;$('mainOnly').onchange=filterWords;
 $('lexChap').onchange=e=>navigate('lex/'+e.target.value,true);filterWords();
}
