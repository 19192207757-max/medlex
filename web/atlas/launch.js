(function(){
 function launch(path){
  const d=new Date(),today=[d.getFullYear(),('0'+(d.getMonth()+1)).slice(-2),('0'+d.getDate()).slice(-2)].join('-');
  const plan=window.REVIEW_PLAN&&window.REVIEW_PLAN[today];
  let s={};try{s=JSON.parse(localStorage.getItem('hx-atlas.v4')||'{}')}catch(e){}
  const due=Object.keys(s.log||{}).filter(id=>s.log[id].due&&s.log[id].due<=Date.now()).length;
  const n=plan?plan.tasks.filter((t,i)=>s.tasks&&s.tasks[today+'_'+i]&&s.tasks[today+'_'+i].on).length:0;
  const status=plan?(plan.tasks.length?'今日 '+n+'/'+plan.tasks.length:'今日休息'):'五科复习计划';
  const hint=s.round&&s.round.i<s.round.ids.length?'继续自测':due?due+' 项到期':s.bookmark&&s.bookmark.k?'继续看图':'混合盲测';
  const hash=s.round&&s.round.i<s.round.ids.length?'quiz':due?'book':s.bookmark&&s.bookmark.k?'learn':'practice';
  return `<div style="display:flex;align-items:center;justify-content:space-between;background:#e1f1e9;color:#164d43;margin:14px 0 0;border-radius:16px;padding:13px 16px;font-size:15px;line-height:1.65">
  <a style="color:inherit;flex:1;text-decoration:none" href="${path}"><strong>组胚识图全册</strong><small style="display:block;color:#35675e;font-size:13px">${status} · 查看日程</small></a>
  <a style="font-size:14px;font-weight:600;text-decoration:none;color:#164d43" href="${path}#${hash}">${hint} →</a></div>`
 }
 window.atlasLaunch=launch;
 const host=document.getElementById('study-atlas');
 if(host){
  function update(){host.innerHTML=launch('atlas/index.html')}
  update();window.addEventListener('pageshow',update);window.addEventListener('focus',update)
 }
})();
