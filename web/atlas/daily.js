const plan=window.REVIEW_PLAN,dates=Object.keys(plan);
const defaultC=()=>{const t=plan[day()]&&plan[day()].tasks.find(t=>t.action==='study');return t?t.chapters[0]-1:0};
const currentC=()=>rowMap[st.bookmark.k]?rowMap[st.bookmark.k][0]:defaultC();
const courseBase='https://19192207757-max.github.io/histology-embryology-review/';
const parentUrl=local?'../index.html#today':'../review/';
const mainTabs=['today','learn','lex','practice','book'],tabNames=['今日','看图','词表','自测','错题本'];

const bannerPics=['L2','L11','L19','L21','L36','L37','L45','L52'];
function nav(){
 const places=['today',bookmark(),'lex/'+currentC(),'practice','book'];
 const activeTab=route==='confirm'?'learn':['quiz','exam'].includes(route)?'practice':route;
 $('bar').innerHTML=`<div class="wrap line"><a class="brand" href="#today"><span>${icon('scope')}</span>组胚识图全册</a>
 <a class="back" href="${parentUrl}">${icon('back')} ${local?'返回医词':'五科复习室'}</a></div>`;
 $('tabs').innerHTML=mainTabs.map((k,i)=>link(places[i],icon(k)+tabNames[i]+(k==='book'&&due().length?'<i></i>':''),k===activeTab?'on':'')).join('');
 document.title=(tabNames[mainTabs.indexOf(activeTab)]||'组胚')+' · 组胚识图全册';
}
const seenIn=c=>pages(c).filter(r=>st.seen[r[1]]||Object.keys(duplicates).some(k=>duplicates[k]===r[1]&&st.seen[k])).length;
function chapters(){
 return `<section id="chapters"><div class="sectionhd"><h2>按章学习</h2><small>进度只记录浏览，重复扫描合并计数</small></div><div class="chapgrid">
 ${names.map((n,c)=>{
  const list=pages(c),seen=seenIn(c),photo=bannerPics[c]||list.find(r=>r[1].startsWith('T'))&&list.find(r=>r[1].startsWith('T'))[1]||list[0][1];
  return `<article class="unit"><a href="#${bookmark(c)}" class="unitmain"><img decoding="async" loading="lazy" fetchpriority="low" src="${photo}.jpg" alt=""><div><small>第 ${c+1} 章　·　已看 ${seen}/${list.length}</small><strong>${n}</strong>
  <div class="progress"><i style="width:${100*seen/list.length}%"></i></div></div></a><div class="line">
  ${link('lex/'+c,words[c].length+' 个词','bare') }${link('practice/'+(c+1),'自测 →','bare')}</div></article>`
 }).join('')}</div></section>`
}
function tagDate(k){
 const t=new Date(k+'T12:00:00');return dateLabel(k)+'　周'+'日一二三四五六'[t.getDay()]
}
let planDate;
function home(){
 const d=plan[params[0]]?params[0]:day(), agenda=plan[d];planDate=d;
 const c=currentC(),k=st.bookmark.k||chapterFirst(c),seen=seenIn(c),count=pages(c).length;
 const dd=due().length,w=waiting().length,rest=agenda&&!agenda.tasks.length;
 const total=agenda?agenda.tasks.length:0,done=agenda?agenda.tasks.filter((t,i)=>active(st.tasks,d+'_'+i)).length:0;
 const preview=d!==day(),exam=Math.round((Date.parse('2026-12-24T12:00:00')-Date.parse(day()+'T12:00:00'))/86400000);
 const first=d===day()&&agenda&&agenda.tasks.find(t=>t.action==='words');
 const photo=bannerPics[c]||k;
 const choice=st.bookmark.k?'上次看到 '+k:'第 '+(c+1)+' 章';
 el.innerHTML=`<div class="sectionhd datehd"><h1>${preview?'计划预览':'今日复习'}</h1><span>${tagDate(d)}</span></div>
 ${resumePanel()}
 ${lab.entry()}${atlasFeedback.entry()}
 <div class="dashboard">
 <div class="quick">
 <section class="hero">
 <div class="lens" aria-hidden="true"><img src="${photo}.jpg" alt=""></div>
 <div class="heroText"><small>${choice}${exam>=0&&exam<10?'　·　'+(exam?'识图考前 '+exam+' 天':'识图考试日'):''}</small>
 <h2>${names[c]}</h2><p>已看 ${seen} / ${count} 张</p>
 ${link(bookmark(),(st.bookmark.k?'接着看图':'开始看图')+' '+icon('arrow'),'ivory')}</div></section>
 <div class="quicklinks">
 ${first?btn('task:'+agenda.tasks.indexOf(first),'<strong>遮词默写</strong><small>前四章 · 10 词</small>','tile'):link('practice/'+(c+1)+'/words','<strong>遮词默写</strong><small>本章主要词</small>','tile')}
 ${btn('quickmix','<strong>混合盲测</strong><small>全册 · 10 张图</small>','tile')}
 ${btn(dd?'retry:due':'notebook','<strong>错题复练</strong><small id="dueNum">'+(dd?dd+' 项到期':w?w+' 项待巩固':'暂无错题')+'</small>','tile')}
 </div>
 <div class="line shortcuts">${btn('directory','全部 12 章 '+icon('arrow'),'bare') }${link('lex/all',icon('search')+' 搜词和词根','bare')}</div>
 ${!dd&&w?`<p class="nextdue">下次复练 · ${when(st.log[waiting()[0]].due)}</p>`:''}
 </div>
 <div class="panel plan">
 <div class="line"><h2>${preview?'当日安排':'五科计划'}</h2>
 ${btn('calendar',icon('today')+' 换日期','soft')}</div>
 ${preview?link('today','回到今天','bare'):''}
 ${agenda?`<div class="line"><p class="agenda">${enc(agenda.title)}</p><small>${total?done+' / '+total:''}</small></div>
 ${rest?'<p>今天没有必做任务。想学时，随时可以接着看图。</p>':`<div class="progress"><i style="width:${100*done/total}%"></i></div>
 <div class="tasks">${agenda.tasks.map((task,j)=>{
 const checked=active(st.tasks,d+'_'+j);
 return `<div class="task ${checked?'checked':''}">${btn('done:'+j,checked?icon('tick'):'','check',`aria-label="完成 ${enc(task.title)}" aria-pressed="${!!checked}"`)}
 <details><summary><span class="subject">${task.subject}</span>${enc(task.title)}</summary>
 <p>${enc(task.detail)}</p>${task.url&&local?'<small>课程网页需联网。</small>':''}
 ${task.subject==='解剖'&&local?'<a class="bare" href="../index.html#arrow-topic">打开离线标本 →</a>':''}
 ${task.chapters&&task.chapters.length>1&&task.action==='study'?task.chapters.map(n=>link(bookmark(n-1),names[n-1],'chip')).join(''):''}
 </details>${task.action==='exam'?'':btn('task:'+j,icon('arrow'),'taskgo',`aria-label="开始 ${enc(task.title)}"`)}</div>`
 }).join('')}</div><small>点任务名看要点，点箭头开始。完成后自行勾选。</small>`}`:'<p>本期日程为 12 月 19 日至 1 月 11 日。你可以查看往日计划，或按自己的进度练习。</p>'}
 </div></div>
 ${chapters()}
 <div class="endline"><a href="classic.html">打开原版全册</a>${link('book','备份与导入')}<small>本机保存 · 练习按已有资料编排，日程仅供参考</small></div>`
}
function calendar(){
 modal(`<h2>期末复习日历</h2><p>2026 年 12 月 19 日至 2027 年 1 月 11 日</p><div class="dates">${dates.map(k=>{
 const tasks=plan[k].tasks,n=tasks.filter((t,i)=>active(st.tasks,k+'_'+i)).length;
 return btn('date:'+k,`<b>${k.slice(5).replace('-','/')}</b><small>${tasks.length?n+'/'+tasks.length:'休息'}</small>`,k===planDate?'selected':'lite')
 }).join('')}</div><p class="muted">进度按手动勾选的任务统计。切换日期可预习或补做，不会清空记录。</p>`)
}
function openTask(j){
 const task=plan[planDate].tasks[j],cs=task.chapters||[];
 if(task.action==='study')return navigate(bookmark(cs[0]-1));
 if(planDate==='2026-12-23'&&task.action==='mix')return mockStart(cs);
 if(task.action==='words'||task.action==='mix')return startRound(choose(task.action,cs,10),task.action==='words'?'遮词默写':'混合盲测');
 if(task.action==='due')return waiting().length?retry(due().length?'due':'all'):navigate('book');
 if(task.url){
  if(local&&task.action==='anatomy')return modal(`<h2>${task.title}</h2><p>${task.detail}</p><div class="stack"><a class="primary" href="../index.html#arrow-topic">标本与英文 · 离线</a>${btn('course:'+j,'打开对应课程 · 联网','soft')}</div>`);
  openCourse(task.url)
 }
}
function openCourse(path){
 const url=new URL(path,courseBase).href;
 if(!url.startsWith(courseBase))return;
 if(nativeApp)MedlexNative.openCourse(url);else location.href=url
}
function book(){
 const ids=waiting(),d=due(),favorites=rows.filter(r=>active(st.stars,r[1])),pins=Object.keys(st.pins).filter(id=>active(st.pins,id));
 const item=id=>{
  const card=cards[id],s=st.log[id];
  return `<div class="mistake"><div><small>${card.k?card.k+' · ':''}${names[card.c]}　·　${reasons[s.issue]}　·　${when(s.due)}</small><b>${card.label||''} ${enc(card.zh)}</b>
  <details><summary>核对英文</summary>${termCard([card.label,card.zh,card.en,card.alt],card.c)}
  ${(card.k?[card.k]:card.refs).filter(k=>rowMap[k]).map(k=>libraryLink(k,'原图 '+k,'chip')).join('')}</details></div>
  ${btn('single:'+id,'再练','soft')}</div>`
 };
 el.innerHTML=`<div class="sectionhd"><h1>错题本</h1>${link('exam/wrong','识图考试错题 →','soft')}${btn('backup','进度备份','soft')}</div>
 <div class="columns"><section class="panel">
 <div class="line"><h2>待巩固 · ${ids.length}</h2>${ids.length?btn('retry:all','按顺序复练','primary'):link('practice','去自测 →','primary')}</div>
 <p class="muted">答错后隔 10 分钟再练。到期答对后，分别隔 1 天、3 天再测。提前练对不会跳过下一轮。</p>
 ${ids.length?ids.map(item).join(''):'<div class="empty">暂无待巩固项。自测时可分别记下没认出的图和拼错的词。</div>'}
 </section><div>
 <section class="panel"><h3>分类复练</h3>${shortcuts()}</section>
 <section class="panel"><h3>我的标记 · ${favorites.length} 张图</h3>
 ${favorites.length?link('learn/'+favorites[0][1]+'/star','逐张看标记图 →','bare'):'<small>看图时点 ☆ 标记，随时回到这里。</small>'}
 <div class="refs">${favorites.map(r=>libraryLink(r[1],r[1],'chip')).join('')}</div>
 ${pins.length?'<details><summary>已收藏 '+pins.length+' 个词</summary>'+pins.map(id=>`<div class="line shelf">${enc(cards[id].zh)}${btn('pin:'+id,'取消收藏','bare')}</div>`).join('')+'</details>':''}
 </section>
 <section class="panel"><h3>最近完成</h3>${st.history.slice(0,8).map(h=>`<div class="line shelf"><span>${enc(h.title)}<small>${dateLabel(day(new Date(h.at)))}</small></span><b>${h.ok} / ${h.n}</b></div>`).join('')||'<small>完成一组练习后显示结果。</small>'}</section>
 <small>记录只保存在本机。网页和安卓可用「进度备份」手动合并。</small></div></div>`
}
function backup(){
 modal(`<h2>组胚进度备份</h2><p>在另一台设备导入 JSON，合并勾选、看图位置、标记、收藏、练习历史和错题。同一项以最近一次操作为准，未做完的练习只留在当前设备。</p><p class="muted">文件仅含组胚模块的本地进度。和医词主程序的备份分开保存。</p><div class="stack">${btn('export','导出进度','primary')}<label class="soft">导入并合并<input id="importFile" type="file" accept=".json,application/json" hidden></label></div><p id="importState" role="status"></p>`);
 $('importFile').onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  if(f.size>5000000){$('importState').textContent='备份文件太大，请选择组胚进度文件。';return}
  const reader=new FileReader();
  reader.onload=()=>{
   try{
    const data=JSON.parse(reader.result);if(data.atlasBackup!==1)throw Error();
    const next=JSON.parse(JSON.stringify(st)),isTime=n=>Number.isSafeInteger(n)&&n>0&&n<1e13;
    const check={tasks:k=>dates.some(d=>plan[d].tasks.some((t,j)=>k===d+'_'+j)),stars:k=>!!rowMap[k],pins:k=>!!wordMap[k],log:k=>!!cards[k]};
    for(let group of Object.keys(check)){
     for(let k of Object.keys(data[group])){
      const x=data[group][k];if(!/^[a-zA-Z0-9_-]+$/.test(k)||k==='__proto__'||!Object.prototype.hasOwnProperty.call(group==='log'?cards:group==='stars'?rowMap:group==='pins'?wordMap:data.tasks,k)||!check[group](k)||!isTime(x.at))throw Error();
      if(group==='log'){
       if(!['tries','hits','step','misses','due'].every(p=>Number.isSafeInteger(x[p])&&x[p]>=0&&x[p]<1e13)||!Object.keys(reasons).includes(x.last)||(x.due&&!['shape','spell','again'].includes(x.issue)))throw Error();
      }else if(typeof x.on!=='boolean')throw Error();
      if(!next[group][k]||next[group][k].at<x.at)next[group][k]=x
     }
    }
    for(let k of Object.keys(data.seen))if(Object.prototype.hasOwnProperty.call(rowMap,k)&&isTime(data.seen[k]))next.seen[k]=Math.max(next.seen[k]||0,data.seen[k]);
    const b=data.bookmark;
    if(isTime(b.at)&&b.at>(st.bookmark.at||0)&&Object.keys(rowMap).includes(b.k)&&Object.keys(labels).includes(b.f))next.bookmark={at:b.at,k:b.k,f:b.f};
    data.history.forEach(h=>{if(isTime(h.at)&&typeof h.title==='string'&&Number.isInteger(h.n)&&Number.isInteger(h.ok)&&!next.history.some(x=>x.at===h.at))next.history.push(h)});
    next.history=next.history.sort((a,b)=>b.at-a.at).slice(0,100);
    if(confirm('合并此文件中的组胚记录？同一项保留最近操作。')){st=next;save();render();toast('已合并组胚进度')}
   }catch(e){$('importState').textContent='未导入，请选择本模块导出的有效 JSON 文件。'}
  };
  reader.onerror=()=>$('importState').textContent='无法读取文件';reader.readAsText(f)
 }
}
function exportData(){
 const data=JSON.stringify(Object.assign({atlasBackup:1},st,{round:undefined}));
 if(nativeApp)return MedlexNative.exportProgress(data);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download='medlex-atlas-'+day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function render(){lab.leave();
 document.body.classList.remove('typing');closeModal();window.scrollTo(0,0);$('toast').hidden=true;
 [route,...params]=location.hash.slice(1).split('/');
 if(route==='learn'&&!params[0])return navigate(bookmark(),true);
 if(!mainTabs.concat('quiz','confirm','exam').includes(route))route='today';
 turn=()=>{};document.body.dataset.view=route;
 ({exam:lab.page,confirm:atlasFeedback.page,today:home,learn:study,lex:lexicon,practice,book,quiz})[route]();nav()
}
document.addEventListener('click',e=>{
 const action=e.target.closest('[data-do]');
 if(e.target===$('overlay'))return closeModal();
 if(!action||action.disabled)return;
 const [act,arg,value]=action.dataset.do.split(':');
 switch(act){
  case 'badimage':return skipHint();
  case 'mback':return jump(st.round.i-1);
  case 'jump':closeModal();return jump(+arg);
  case 'finish':return confirmMock();
  case 'submitmock':return submitMock();
  case 'revise':return mockRate(+arg,value);
  case 'another':return mockStart(st.round.scope,st.round.ids.length,st.round.form);
  case 'calendar':return calendar();
  case 'date':closeModal();return navigate('today/'+arg,true);
  case 'task':return openTask(+arg);
  case 'course':return openCourse(plan[planDate].tasks[+arg].url);
  case 'done':toggle('tasks',planDate+'_'+arg);{let y=window.scrollY;home();window.scrollTo(0,y)}return;
  case 'directory':return $('chapters').scrollIntoView();
  case 'notebook':return navigate('book');
  case 'star':return star(arg,action);
  case 'pin':toggle('pins',arg);if(route==='book')return render();action.textContent=active(st.pins,arg)?'★':'☆';return;
  case 'prev':return turn(-1);
  case 'next':return turn(1);
  case 'plus':case 'minus':case 'reset':case 'expand':case 'retryImg':return zoomControl(act);
  case 'cover':st.cover=!st.cover;save();$('expl').open=!st.cover;
   Array.from($('choose').options).forEach((o,j)=>o.textContent=(j+1)+' · '+o.value+(st.cover?'':'  '+rowMap[o.value][3]));action.textContent=st.cover?'默认先想':'默认展开';return toast(st.cover?'以后先看图，再手动展开答案':'以后看图时自动展开讲解');
  case 'compare':return compare(arg);
  case 'scheme':{
   const key=Object.keys(schemes).find(x=>x.split(' ').includes(arg));
   modal(`<img class="scheme" alt="对照示意图" src="${schemes[key]}">`);$('overlay').firstElementChild.classList.add('large');return
  }
  case 'close':return closeModal();
  case 'say':return say(action.dataset.text);
  case 'hide':{
   const on=$('results').classList.toggle('masked');
   el.querySelectorAll('.revealed').forEach(e=>e.classList.remove('revealed'));
   action.textContent=on?'显示英文':'遮住英文';return
  }
  case 'reveal':action.parentElement.classList.add('revealed');return;
  case 'this':return startRound(shuffle(Object.keys(cards).filter(id=>cards[id].k===arg)),'单图自测');
  case 'quickmix':return startRound(choose('mix',[],10),'混合盲测');
  case 'single':return startRound([arg],'错题复练');
  case 'retry':return retry(arg);
  case 'oral':case 'skip':return submitAnswer(act);
  case 'rate':return rate(arg);
  case 'advance':return advance();
  case 'redo':return startRound(st.round.answers.filter(f=>f.reason!=='right').map(f=>f.id),'本组错题',true);
  case 'backup':return backup();
  case 'export':return exportData();
 }
});
document.addEventListener('keydown',e=>{
 if(!$('overlay').hidden){if(e.key==='Escape')closeModal();return}
 if(e.key==='Escape'&&$('frame')&&$('frame').classList.contains('max'))zoomControl('expand');
 if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.isComposing)return;
 if(route==='learn'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();turn(e.key==='ArrowLeft'?-1:1)}
});
window.addEventListener('hashchange',render);
window.addEventListener('pageshow',e=>{if(e.persisted){st=readState();render()}});
window.addEventListener('storage',e=>{if(e.key===key||e.key==='histoStars'){st=readState();render()}});
let fieldTimer;
function keepInputVisible(){
 const input=document.activeElement;
 if(!input||!(['entry','find'].includes(input.id)||input.matches('textarea[data-answer],[data-xid]'))||innerWidth>=880)return;
 const vv=window.visualViewport,limit=vv?Math.min(innerHeight,vv.height+vv.offsetTop):innerHeight;
 const rect=input.getBoundingClientRect();
 const offset=rect.bottom+Math.min(80,limit*.2)-limit;
 if(offset>0)window.scrollBy(0,offset);
}
function handleField(){
 const input=document.activeElement;
 document.body.classList.toggle('typing',!!input&&(['entry','find'].includes(input.id)||input.matches('textarea[data-answer],[data-xid]')));
 clearTimeout(fieldTimer);fieldTimer=setTimeout(keepInputVisible,220);
}
window.addEventListener('resize',handleField);
if(window.visualViewport)visualViewport.addEventListener('resize',handleField);
document.addEventListener('focusin',handleField);
document.addEventListener('focusout',()=>setTimeout(handleField,0));
let lastDay=day(),lastDue=due().length;
setInterval(()=>{
 let d=day(),n=due().length;
 if((d!==lastDay||n!==lastDue)&&$('overlay').hidden){
  lastDay=d;lastDue=n;nav();
  if(route==='today'||route==='book'){let y=window.scrollY;render();window.scrollTo(0,y)}
 }
},30000);
render();
