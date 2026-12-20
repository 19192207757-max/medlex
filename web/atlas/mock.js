function mockStart(cs=[],n=10,type='mix'){
 const ids=choose(type,cs,n);
 if(!ids.length)return toast('暂无可用试题，请换个范围');
 if(st.round&&st.round.i<st.round.ids.length&&!confirm('结束未完成的练习，开始模拟？已核对的题目会保留。'))return;
 st.round={ids,title:'考前模拟',kind:'mock',at:Date.now(),i:0,answers:[],inputs:ids.map(()=>''),scope:cs,form:type};
 save();navigate('quiz')
}
function mockPage(){
 const r=st.round,j=r.i,total=r.ids.length;
 if(j>=total)return mockReport();
 const card=cards[r.ids[j]],last=j+1===total;
 const dots=r.ids.map((id,i)=>btn('jump:'+i,i+1,'dot'+(j===i?' selected':r.inputs[i].trim()?' filled':''),'aria-label="第 '+(i+1)+' 题"')).join('');
 el.innerHTML=`<div class="line quizhead">${link('today','← 暂停','bare')}<b>考前模拟　${j+1} / ${total}</b><span>交卷后核对</span></div>
 <div class="progress"><i style="width:${100*(j+1)/total}%"></i></div>
 <div class="${card.k?'studygrid':'solo'}">${card.k?'<div class="left">'+stageHTML(card.k,true)+'</div>':''}
 <section class="panel qa"><small>${card.k?'观察标记，写出英文':'请写出对应的英文名称'}</small><h2>${promptFor(card)}</h2>
 <form id="mockForm"><input id="entry" aria-label="英文答案" placeholder="写英文，可先跳过" maxlength="150" lang="en" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" value="${enc(r.inputs[j])}">
 <div class="line">${btn('mback','上一题','lite','type="button" '+(j?'':'disabled'))}<button type="submit" class="primary">${last?'检查并交卷':'下一题 →'}</button></div></form>
 <div class="sheet">${dots}</div><div class="line"><small id="finished"></small>${btn('finish','交卷','bare')}</div></section></div>`;
 setupStage();
 if(r.ids[j+1]&&cards[r.ids[j+1]].k){const preload=new Image();preload.src=cards[r.ids[j+1]].k+'.jpg'}
 function count(){$('finished').textContent='已填 '+r.inputs.filter(v=>v.trim()).length+' / '+total+' 题'}
 count();
 $('entry').oninput=e=>{
  r.inputs[j]=e.target.value;count();save();
 };
 $('mockForm').onsubmit=e=>{e.preventDefault();last?confirmMock():jump(j+1)};
 if(innerWidth>=880)$('entry').focus()
}
function jump(n){
 const r=st.round;if(!r||n<0||n>=r.ids.length||r.i>=r.ids.length)return;
 r.i=n;save();window.scrollTo(0,0);mockPage()
}
function confirmMock(){
 const r=st.round,empty=r.inputs.filter(s=>!s.trim()).length;
 modal(`<h2>确认交卷？</h2><p>${empty?'还有 '+empty+' 题未填，交卷后会加入复练。':'全部已填写，交卷后可核对原图和拼写。'}</p><div class="line">
 ${empty?btn('jump:'+r.inputs.findIndex(s=>!s.trim()),'去补答','soft'):btn('close','再检查','soft')}
 ${btn('submitmock','交卷并查看结果','primary')}</div>`)
}
function submitMock(){
 const r=st.round;
 if(!r||r.kind!=='mock'||r.i>=r.ids.length)return;
 closeModal();r.i=r.ids.length;
 r.answers=r.ids.map((id,j)=>{
  const card=cards[id],answer=r.inputs[j].trim(),exact=variants(card).has(norm(answer));
  const reason=exact?'right':answer||!card.k?'spell':'shape',prev=st.log[id]||null;
  record(id,reason,prev);
  return {answer,id,exact,reason,prev,gradedAt:st.log[id].at};
 });
 r.finished=Date.now();
 st.history.unshift({title:r.title,at:r.finished,n:r.ids.length,ok:r.answers.filter(f=>f.exact).length});st.history=st.history.slice(0,100);
 save();render()
}
function mockRate(j,reason){
 const r=st.round,f=r.answers[j],item=st.log[f.id];
 if(!item||item.at!==f.gradedAt)return toast('该题已有新记录，保留新结果');
 if(f.reason===reason)return;
 f.reason=reason;record(f.id,reason,f.prev);f.gradedAt=st.log[f.id].at;
 const h=st.history.find(x=>x.at===r.finished);if(h)h.ok=r.answers.filter(a=>a.reason==='right').length;
 save();const y=window.scrollY;mockReport();window.scrollTo(0,y);
}
function mockReport(){
 const r=st.round,n=r.ids.length,miss=r.answers.filter(f=>f.reason!=='right').length;
 el.innerHTML=`<div class="solo"><section class="panel"><small>模拟结果 · 含自行改判</small><h1>${n-miss} / ${n} 答对</h1>
 <p>${miss?miss+' 题已列入复练。请区分识图和拼写问题，合理别名可改判。':'全部答对，继续下一组或回到今日计划。'}</p>
 <div class="chips">${miss?btn('redo','重练本组错题','primary'):''}${btn('another','下一组模拟','soft')}${link('today','回到今日','bare')}</div></section>
 ${r.answers.map((f,j)=>{
  const card=cards[f.id];
  return `<section class="panel reviewitem"><small>第 ${j+1} 题 · ${card.k||'默写'} · ${reasons[f.reason]}</small>
  <h3>${promptFor(card)}</h3>
  ${card.k?`<details><summary>看原图</summary><img src="${card.k}.jpg" loading="lazy" alt="题图 ${card.k}"></details>`:''}
  ${f.exact?'<p>作答　'+enc(f.answer)+'</p>':f.answer?diff(f.answer,card.en):'<p>未作答</p>'}
  ${termCard([card.label,card.zh,card.en,card.alt],card.c)}
  <div class="chips">${(card.k?['shape','spell','right']:['again','spell','right']).map(k=>btn('revise:'+j+':'+k,reasons[k],'chip'+(k===f.reason?' selected':''))).join('')}</div>
  ${card.k?libraryLink(card.k,'看讲解 →','bare'):''}</section>`
 }).join('')}</div>`
}
