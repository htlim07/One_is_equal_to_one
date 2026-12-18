'use strict'
function makeStudy(){
 const c=createCourse(LessonData,Engine), storage='one-equals-one-school-v1'
 const empty=()=>({cleared:{},sessions:{},seen:{},special:{},last:'',page:''})
 let p=empty(),active=null,coaching=false,goalShown=null,unlocks=[],storageError=false
 try{Object.assign(p,JSON.parse(localStorage.getItem(storage)))}catch{}
 // Earlier saves could only clear a lesson by meeting every condition.
 for(const record of Object.values(p.cleared))record.star??=true
 const panel=$('academy'),main=document.querySelector('main')
 const group=()=>c.groupId(active)
 const chapter=q=>c.chapters[q.ch-1]
 const note=q=>chapter(q)[q.course?'note2':'note1']
 const unlocked=q=>chapter(q).common+(q.course&&chapter(q).extra?' · '+chapter(q).extra:'')
 const count=qs=>qs.filter(q=>c.done(q.id,p)).length
 const progressText=qs=>count(qs)+' / '+qs.length+'　★ '+qs.filter(q=>p.cleared[q.id]?.star).length
 const trackName=k=>k?'x = a':'1 = 1'
 const locked=id=>c.requirements(id,p).length>0
 const inStudy=()=>!!active||!panel.hidden
 function save(){
   try{localStorage.setItem(storage,JSON.stringify(p))}
   catch{
     if(!storageError){
       storageError=true
       openModal('저장할 수 없어요','<p>브라우저의 로컬 저장 공간을 확인하세요. 현재 탭에서는 계속 풀 수 있어요.</p>')
     }
   }
 }
 function boot(){
   const page=p.page,q=c.byId.get(page)
   if(q&&c.available(q,p))return play(q)
   start(index,endless,algebra)
   if(page==='home'||page==='special'||c.groups.has(page))menu(page)
 }
 function toggleStudy(on){
   document.body.classList.toggle('learning',on)
   $('learn').setAttribute('aria-pressed',on)
   panel.hidden=true
   main.hidden=false
 }
 function enter(q){
   active=q
   goalShown=null
   unlocks=[]
   coaching=false
   toggleStudy(!!q)
   for(const id of ['lessonList','review','retry','backList','summary'])$(id).hidden=!q
   for(const id of ['destination','tasks','coach'])$(id).hidden=true
   $('goalTitle').textContent='목표 등식'
   $('hint').lastChild.textContent='힌트 보기'
   document.querySelectorAll('.guided').forEach(el=>el.classList.remove('guided'))
   for(const el of [...tabs,$('editBlocks')])markLock(el,0)
   p.page=q?.id||''
   if(q){
     p.last=q.id
     markLock(tabs[3],q.ch<3?3:0)
     markLock($('editBlocks'),q.ch<8?8:0)
   }else save()
 }
 function session(){
   return p.sessions[active.id]??=fresh(active.start)
 }
 function heading(){
   const list=c.groups.get(group())
   $('name').textContent=active.unit
   $('stage').textContent=trackName(active.course)+'　·　'+active.ch+'단원 '+c.title(active)+'　/　'+(list.indexOf(active)+1)+' / '+list.length
 }
 function play(q){
   if(!q||!c.available(q,p))return
   dialog.close()
   start(index,false,!!q.course,q)
   window.scrollTo(0,0)
   const id=group()+q.unit
   if(!p.seen[id]){
     p.seen[id]=true
     save()
     introduce()
   }
 }
 function restart(confirmReset){
   if(confirmReset&&!confirm('이 문제의 현재 풀이를 처음부터 다시 시작할까요? 완료 기록은 유지돼요.'))return
   delete p.sessions[active.id]
   play(active)
 }
 function advance(){
   const q=c.next(active,p)
   if(q)play(q)
   else menu()
 }
 function continueLabel(){
   const q=c.next(active,p)
   return q?(q.ch===active.ch?'다음 문제 →':'다음 단원 →'):'단원 목록 →'
 }
 function evaluate(){
   const state=c.status(active,s)
   const shown=state.win?active.via.length:state.via
   if(goalShown!==shown){
     goalShown=shown
     const via=active.via[shown]
     $('goalTitle').textContent=via?'별 경유식 '+(shown+1)+' / '+active.via.length:'목표 등식'
     showGoal(via||active.target,false,true)
     $('destination').hidden=!via
     $('destination').innerHTML=via?'최종 목표　'+math(active.target):''
   }
   const goals=state.goals.map(g=>(g.n>=g.total?'✓ ':'○ ')+g.label+(g.total>1?' '+Math.min(g.n,g.total)+'/'+g.total:''))
   if(active.via.length)goals.unshift(state.via===active.via.length?'✓ 경유식 통과':'○ 경유식 먼저 통과')
   $('tasks').hidden=false
   $('tasks').textContent=goals.length?'★ 별 조건　'+goals.join('　'):'★ 목표 등식 완성'
   if(state.win){
     if(!c.done(active.id,p)){
       const before=[...c.groups.keys()].filter(locked)
       p.cleared[active.id]={date:Date.now(),history:s.history.slice(0,s.pos+1),star:state.star}
       unlocks=before.filter(id=>!locked(id)).map(id=>c.name(c.groups.get(id)[0]))
     }
     const record=p.cleared[active.id]
     if(state.star)record.star=true
     const qs=c.groups.get(group())
     const reward=state.star?'별 획득!':record.star?'이번 풀이는 조건 미달 · 획득한 별은 유지돼요.':'별 없이 완료 · 다시 풀어서 별을 받을 수 있어요.'
     $('summary').innerHTML='<div class="reward">'+(state.star?'<b>★</b>':'☆')+' '+reward+'</div>'+
       '<strong>'+active.ch+'단원 '+(c.complete(group(),p)?'완료 · ':'')+progressText(qs)+'</strong>'+
       (goals.length?'<p>'+goals.join('　')+'</p>':'')+
       (unlocks.length?'<p>새로 열린 단원<br>'+unlocks.join('<br>')+'</p>':'')
   }
   return state.win
 }
 function afterRender(win){
   if(win){coaching=false;$('coach').hidden=true;return}
 }
 function markLock(el,ch){
   if(ch){
     el.dataset.unlock=ch
     el.setAttribute('aria-disabled','true')
     el.dataset.originalTitle??=el.title
     el.title=(el.dataset.originalTitle||el.textContent)+' · '+ch+'단원에서 해금'
   }else{
     delete el.dataset.unlock
     el.removeAttribute('aria-disabled')
     if(el.dataset.originalTitle!==undefined)el.title=el.dataset.originalTitle
   }
 }
 function explainLock(ch){
   $('message').textContent=ch+'단원 ‘'+c.chapters[ch-1][active.course?'x':'n']+'’에서 열려요.'
 }
 function lockedTab(i){
   if(!active||!tabs[i].dataset.unlock)return false
   explainLock(+tabs[i].dataset.unlock)
   return true
 }
 function blockGrouping(){
   if(!active||active.ch>=8)return false
   explainLock(8)
   return true
 }
 function classify(){
   const t=Engine.at(current(),mode?path:'')
   for(const m of options){
     m.rule=c.describe(m,t)
     m.locked=m.rule.ch>active.ch?m.rule.ch:0
   }
 }
 function decorate(){
   for(const b of $('choices').children)markLock(b,options[b.dataset.choice].locked)
   if(choice<0&&options.length&&options.every(o=>o.locked))explainLock(Math.min(...options.map(o=>o.locked)))
   if(mode===2&&path){
     const t=Engine.at(current(),path)
     if(t[0]==='÷'&&t.slice(1).every(x=>typeof x==='string'&&x!=='x')&&BigInt(t[1])%BigInt(t[2])!==0n)
       $('message').textContent='나누어떨어지지 않아 정수로 병합할 수 없어요.'+(active.ch<11?' 약분은 11단원에서 열려요.':'')
     if(!options.some(m=>!m.locked)&&Engine.hasX(t)&&Array.isArray(t))$('message').textContent='숫자로 계산하려면 먼저 x를 치환하세요. 식 전체에 x가 하나 이상 남아야 해요.'+(options[0]?.locked?' '+options[0].locked+'단원에서 추가 조작이 열려요.':'')
     if(t[0]==='²'&&t[1]==='x')$('message').textContent='수치 계산은 밑의 x를 정수로 치환한 뒤에 할 수 있어요.'
   }
   guide()
 }
 function example(q){
   const step=q.steps.find(a=>a.required)||q.steps.at(-1)
   const i=q.steps.indexOf(step)
   const before=i?q.steps[i-1].after:q.start
   return '<div class="scroll">'+math(before)+'</div><p>↓ '+step.instruction+'</p><div class="scroll">'+math(step.after)+'</div>'
 }
 function introduce(){
   const idea=active.hints[0]
   const detail=note(active).includes(idea)||active.unit==='양변 곱셈'?'':'<p>'+idea+'</p>'
   openModal(active.id+' · '+active.unit,
    '<p>'+note(active)+'</p>'+detail+'<b>조작 예시</b>'+example(active)+
    '<p>다른 방법으로 풀어도 돼요. 조작 안내는 언제든 끌 수 있어요.</p>'+
    '<button class="primary" id="guidedStart">조작 안내 시작</button><button id="skipStart">직접 풀기</button>')
   $('guidedStart').onclick=()=>{dialog.close();coaching=true;guide()}
   $('skipStart').onclick=()=>dialog.close()
 }
 function guide(){
   document.querySelectorAll('.guided').forEach(el=>el.classList.remove('guided'))
   $('coach').hidden=!coaching
   if(!coaching)return
   // A waypoint can lead back to an equation seen before the waypoint.
   const route=active.steps
   let min=0
   for(const via of active.via.slice(0,goalShown)){
     min=route.findIndex((a,i)=>i>=min&&Engine.same(a.after,via))+1
   }
   const matches=i=>i>=min&&i<route.length&&Engine.same(i?route[i-1].after:active.start,current())
   const idx=matches(s.pos)?s.pos:route.findIndex((a,i)=>matches(i))
   const step=active.steps[idx]
   let text='예시와 다른 경로예요. 자유롭게 풀거나 힌트를 확인하세요.',el
   if(step){
     text=step.instruction+' → 적용'
     if(mode!==step.mode)el=tabs[step.mode]
     else if(mode===3&&step.p.length===1&&path!==step.p&&!$('wholeSide').hidden)el=$('wholeSide').querySelector('[data-side="'+step.p+'"]')
     else if(mode&&path!==step.p)el=$('eq').querySelector('[data-p="'+step.p+'"]')
     else if(options[choice]?.title!==step.title)el=$('choices').children[options.findIndex(o=>o.title===step.title)]
     else el=step.n&&$('number').value!==step.n?$('number'):$('apply')
   }
   el?.classList.add('guided')
   $('coach').innerHTML='<span>'+text+'</span><button type="button">안내 종료</button>'
   $('coach').querySelector('button').onclick=()=>{coaching=false;guide()}
 }
 $('number').addEventListener('input',()=>{if(coaching)guide()})
 $('useX').addEventListener('click',()=>queueMicrotask(()=>{if(coaching)guide()}))
 function hints(n=1){
   const body=active.hints.slice(0,Math.min(n,3)).map((text,i)=>'<p><b>'+['발상','전략','조작'][i]+'</b>　'+text+'</p>').join('')
   openModal('풀이 힌트 · '+n+' / 4',body+(n===4?'<h3>모범 풀이</h3><div class="scroll">'+math(active.start)+'</div>'+active.steps.map((a,i)=>'<p>'+pad(i+1)+'　'+a.instruction+'</p><div class="scroll">'+math(a.after)+'</div>').join(''):'<button class="primary" id="moreHint">'+(n===3?'모범 풀이 보기':'다음 힌트')+'</button>'))
   if(n<4)$('moreHint').onclick=()=>hints(n+1)
 }

 function review(){
   const ids=[...c.groups.keys()].filter(id=>!locked(id)&&(!active||!panel.hidden||c.groups.get(id)[0].ch<=active.ch))
   if(active&&panel.hidden)ids.sort((a,b)=>Number(b===group())-Number(a===group()))
   const first=active&&panel.hidden&&p.cleared[active.id]
   openModal('학습 내용',(first?'<button id="firstClear">내 첫 완료 풀이 보기</button>':'')+(active&&panel.hidden?'<button id="repeatIntro" class="active">현재 문제 조작 안내 다시 보기</button>':'')+ids.map(id=>{
     const list=c.groups.get(id),q=list[0]
     const examples=list.filter((a,i)=>!i||a.unit!==list[i-1].unit)
     return '<details '+(id===ids[0]?'open':'')+'><summary>'+c.name(q)+'</summary><p>'+note(q)+'</p><p>해금　'+unlocked(q)+'</p>'+examples.map(a=>{
       return '<h4>'+a.unit+'</h4><p>'+a.hints[1]+'</p>'+example(a)
     }).join('')+'</details>'
   }).join(''))
   if(first)$('firstClear').onclick=()=>openModal('내 첫 완료 풀이 · '+active.id,first.history.map((a,i)=>'<p>'+pad(i)+'　'+a.label+'</p><div class="scroll">'+math(a.e)+'</div>').join(''))
   if($('repeatIntro'))$('repeatIntro').onclick=introduce
 }
 const link=(id,label,cls='')=>'<button class="'+cls+'" data-route="'+id+'">'+label+'</button>'
 const lockIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-label="잠금"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'
 function home(){
   const last=c.byId.get(p.last)
   const resume=last&&c.available(last,p)&&(!c.done(last.id,p)||!Engine.same(p.sessions[last.id]?.history[p.sessions[last.id]?.pos]?.e,last.target))?last:
     (last&&c.available(last,p)&&c.next(last,p))||c.questions.find(q=>!c.done(q.id,p)&&c.available(q,p))
   let html='<div class="schoolHead"><div><small>교육 모드　/　15개 단원</small><h1>등식 학습</h1></div>'+link('review','학습 내용')+link('special','특별 교육')+'</div>'
   if(resume)html+='<div class="resume"><div><small>'+c.name(resume)+'</small><h2>'+resume.id+'　'+resume.unit+'</h2></div>'+link(resume.id,(p.sessions[resume.id]?'이어하기':p.last?'다음 학습':'학습 시작')+'　→')+'</div>'
   html+='<div class="paths">'
   for(const [k,track] of c.tracks.entries()){
     html+='<div class="pathHead"><strong>'+trackName(k)+'</strong><span>'+progressText(track)+'</span><progress max="'+track.length+'" value="'+count(track)+'"></progress></div>'
   }
   for(const [id,qs] of c.groups){
     const q=qs[0],isLocked=locked(id),done=c.complete(id,p)
     html+=link(id,'<small>'+id.slice(1)+'</small><span>'+c.title(q)+'<small>'+progressText(qs)+'</small></span>'+(isLocked?lockIcon:done?'✓':'→'),isLocked?'waiting':done?'complete':'ready')
   }
   return html+'</div><p>1=1 단원을 마치면 같은 번호의 x=a 단원에 도전할 수 있어요. 별이 없어도 다음 문제로 넘어갈 수 있어요.</p>'+link('clear','교육 진도 전체 초기화','danger')
 }
 function chapterPage(id){
   const list=c.groups.get(id),q=list[0]
   let html='<div class="schoolHead">'+link('home','← 전체 단원')+link('review','학습 내용')+'</div><div class="resume"><div><small>'+trackName(q.course)+'　·　'+progressText(list)+'</small><h1>'+q.ch+'. '+c.title(q)+'</h1><p>'+note(q)+'</p></div></div><p class="availability"><b>이 단원의 조작</b>　'+unlocked(q)+'</p>'
   let unit=''
   for(const a of list){
     if(a.unit!==unit){
       if(unit)html+='</div>'
       unit=a.unit
       html+='<h2>'+unit+'</h2><div class="tiles">'
     }
     const open=c.available(a,p),finished=c.done(a.id,p)
     const badge=p.cleared[a.id]?.star?'<b class="earned" aria-label="별 획득">★</b>':'<b aria-label="별 미획득">☆</b>'
     html+=link(a.id,'<span>'+a.id.slice(-2)+'번</span>'+(open?finished?'완료 '+badge:p.sessions[a.id]?'이어하기':'시작 →':lockIcon),!open?'waiting':finished?'complete':'ready')
   }
   return html+'</div>'+link('clear-'+id,'이 단원 진도 초기화','danger')
 }
 function menu(page='home'){
   dialog.close()
   if(c.groups.has(page)&&locked(page)){
     openModal('아직 잠긴 단원이에요','<p>다음 단원을 먼저 완료하세요.</p>'+c.requirements(page,p).map(id=>'<p>'+c.name(c.groups.get(id)[0])+'</p>').join(''))
     return
   }
   toggleStudy(true)
   $('linear').setAttribute('aria-pressed','false')
   $('endless').setAttribute('aria-pressed','false')
   main.hidden=true
   panel.hidden=false
   p.page=page
   panel.innerHTML=page==='home'?home():page==='special'?specialPage():chapterPage(page)
   save()
   window.scrollTo(0,0)
 }
 const distractors=[
   '아니다. 등호 양쪽에 같은 수가 같은 순서로 있어야 한다.','오른쪽도 자동으로 바뀌어 3 = 3이 된다.','값이 같으므로 바로 끝난다.',
   '두 식 모두 계산하면 0이다.','분자와 분모가 같으므로 항상 1이다.','알 수 있어요. 양변의 0을 지우면 x = 3이 돼요.',
   '두 식 모두 차이가 5이므로 같다.','두 수의 순서만 달라져서 값이 같다.','어느 쪽이든 2다.','(9 − 4) − 1 = 4이다.',
   '3뿐이다.','0을 대입하면 등식이 성립하지 않는다.','어떤 해도 잃지 않는다.','치환을 되돌릴 수 있으므로 반드시 동치다.'
 ]
 const quizzes=c.special.flatMap(a=>a.items)
 function specialPage(){
   return '<div class="schoolHead">'+link('home','← 전체 단원')+'<h1>특별 교육</h1></div><p>정규 진도와 별도로 원하는 주제를 골라 보세요.</p>'+c.special.map(unit=>
     '<h2>'+unit.id+'　'+unit.title+'</h2><p>'+c.name(c.groups.get(unit.after)[0])+' 이후 권장</p><div class="tiles">'+unit.items.map((item,i)=>link(item.id,(i+1)+'번　'+(p.special[item.id]?'✓ 완료':'풀기 →'),p.special[item.id]?'complete':'ready')).join('')+'</div>').join('')
 }
 function quiz(i){
   const item=quizzes[i],answers=[item.answer,distractors[i]]
   if(Math.random()<.5)answers.reverse()
   openModal('특별 교육 · '+item.id,'<h3>'+item.prompt+'</h3>'+answers.map((a,j)=>'<button class="quiz" data-answer="'+j+'">'+a+'</button>').join('')+'<div id="feedback" role="status"></div>')
   for(const el of document.querySelectorAll('.quiz'))el.onclick=()=>{
     const correct=el.textContent===item.answer
     if(correct){
       p.special[item.id]=true
       save()
       panel.innerHTML=specialPage()
       document.querySelectorAll('.quiz').forEach(b=>b.disabled=true)
       el.classList.add('active')
     }
     $('feedback').innerHTML='<p><b>'+(correct?'정답이에요.':'다시 생각해 보세요.')+'</b> '+item.why+'</p>'+(correct?'<button class="primary" id="nextQuiz">'+(i+1<quizzes.length?'다음 문제':'목록')+'</button>':'')
     if(correct)$('nextQuiz').onclick=()=>i+1<quizzes.length?quiz(i+1):dialog.close()
   }
 }
 panel.onclick=e=>{
   const id=e.target.closest('[data-route]')?.dataset.route
   if(!id)return
   if(id==='review')return review()
   if(id.startsWith('clear')){
     const gid=id.slice(6)
     if(!confirm((gid?'이 단원':'교육 모드 전체')+'의 풀이와 완료 기록을 삭제할까요? 무한 모드는 유지돼요.'+(gid?' 이후 단원 기록은 남지만 다시 해금해야 해요.':'')))return
     if(!gid)p=empty()
     else for(const q of c.groups.get(gid)){
       delete p.cleared[q.id]
       delete p.sessions[q.id]
       delete p.seen[gid+q.unit]
     }
     active=null
     return menu(gid||'home')
   }
   const q=c.byId.get(id)
   if(q){
     if(c.available(q,p))return play(q)
     return openModal('잠긴 문제','<p>이 단원의 앞 문제를 순서대로 완료하세요.</p>')
   }
   const i=quizzes.findIndex(a=>a.id===id)
   if(i>=0)return quiz(i)
   menu(id)
 }
 $('learn').onclick=()=>menu()
 $('lessonList').onclick=$('backList').onclick=()=>menu(group())
 $('review').onclick=review
 $('retry').onclick=()=>restart(false)
 return {get active(){return active},boot,save,enter,inStudy,session,heading,evaluate,afterRender,advance,continueLabel,restart,lockedTab,blockGrouping,explainLock,classify,decorate,hints}
}
