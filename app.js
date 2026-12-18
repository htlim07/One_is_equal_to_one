'use strict'
const $=id=>document.getElementById(id)
const icons={
 book:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
 infinity:'M12 12C8 5 2 5 2 12S8 19 12 12 22 5 22 12 16 19 12 12Z',
 shuffle:'M3 6h3c5 0 7 12 12 12h3l-3-3m3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3l-3-3m3 3-3 3',
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2.2Q12 12 12 14M12 17h.1',
 left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',arrow:'M4 12h16m-6-6 6 6-6 6',
 close:'M6 6l12 12M18 6 6 18',flag:'M5 21V4Q9 2 13 4T21 4V14Q17 16 13 14T5 14',
 undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',redo:'M15 5l6 6-6 6M21 11H10q-7 0-7 8',
 reset:'M3 10a9 9 0 1 1 2 8M3 4v6h6',
 history:'M3 10a9 9 0 1 1 2 8M3 4v6h6M12 7v6l4 2',
 equal:'M4 8h16M4 16h16',swap:'M3 7h17l-4-4M21 17H4l4 4',
 split:'M3 12h4c5 0 5-6 10-6h4l-3-3m3 3-3 3M7 12c5 0 5 6 10 6h4l-3-3m3 3-3 3',
 merge:'M3 6h3c5 0 5 6 10 6h5l-4-4m4 4-4 4M3 18h3c5 0 5-6 10-6',
 bulb:'M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9zM10 21h4'
}
document.querySelectorAll('[data-icon]').forEach(el=>{
  el.setAttribute('aria-label',el.title||el.textContent)
  el.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[el.dataset.icon]+'"/></svg>')
})
const tabs=[...document.querySelectorAll('.tabs button')]
const dialog=document.querySelector('dialog')
let index=0,mode=0,path='',choice=0,options=[],done=[],sessions={},s
let endless=false,level,algebra=false
const progress={
  numbers:{selected:'normal',rounds:{}},
  equations:{selected:'normal',rounds:{}}
}
const track=withX=>withX?progress.equations:progress.numbers
let anchor=null,drag=null,preferGrouping=false
let migrated=false
const key='one-equals-one-v3'
try {
 const latest=localStorage.getItem(key)??localStorage.getItem('one-equals-one-v2')
 const saved=JSON.parse(latest??localStorage.getItem('one-equals-one-v1'))
 if(saved){
   index=saved.index;done=saved.done;sessions=saved.sessions
   let linearRound=saved.linearRound
   if(!latest&&linearRound){
     // Keep the original save untouched if the old solution no longer replays.
     const {guide,root,session}=linearRound
     const valid=guide.every(({before,p,mode,m,n,after})=>{
       try{
         const move=Engine.moves(before,p,mode,root).find(o=>o.title===m.title)
         return move&&Engine.same(move.run(n),after)
       }catch{return false}
     })
     if(!valid){
       const puzzle=randomPuzzle(Engine,Math.random,root)
       linearRound={...puzzle,number:linearRound.number,root,session:fresh(puzzle.guide[0].before)}
       migrated=true
     }else{
       const invalid=session.history.findIndex(record=>!Engine.hasX(record.e))
       if(invalid>=0){
         session.history.length=invalid
         session.pos=Math.min(session.pos,invalid-1)
         migrated=true
       }
     }
   }
   if(saved.progress)Object.assign(progress,saved.progress)
   else {
     // Existing problems already contain an exact generation path.
     for(const [group,old] of [[progress.numbers,saved.round],[progress.equations,linearRound]]){
       if(!old)continue
       group.selected=difficultyFor(old.guide.length)||'normal'
       group.rounds[group.selected]=old
     }
   }
   algebra=Boolean(saved.algebra)
   endless=algebra||Boolean(saved.endless)
 }
} catch {}
function save(){
 if(study.active)return study.save()
 try{localStorage.setItem(key,JSON.stringify({index,done,sessions,endless,algebra,progress}))}catch{}
}
const current=()=>s.history[s.pos].e
const pad=n=>String(n).padStart(2,'0')
function math(e,interactive=false) {
 function draw(t,p,parent) {
   const num=Engine.atom(t), op=num?'':t[0], fraction=op==='÷'
   const add=op==='+'||op==='−'
   const coefficient=op==='ax'
   const grouped=op==='()'||parent && parent!=='÷' && parent!=='=' &&
     (num?t.startsWith('-'):parent==='²'||(coefficient?t[1].startsWith('-'):!fraction&&(add||parent==='×'&&op!=='²')))
   let html
   if(num) html=t==='x'?'<i>x</i>':t.replace('-','−')
   else if(op==='()')html=draw(t[1],p+'1','=')
   else if(coefficient)html=t[1].replace('-','−')+'<i>x</i>'
   else if(op==='²')html=draw(t[1],p+'1',op)+'<sup title="제곱">2</sup>'
   else {
     html=Engine.indices(t).map(i=>{
       const gap=interactive&&t.length>3?' data-gap="'+(i-1)+'"':''
       const operator=fraction?'<span class="line"></span>':'<span'+gap+'>'+op+'</span>'
       return (i===1?'':operator)+draw(t[i],p+Engine.key(i),op)
     }).join('')
   }
   const bracket=interactive&&(op==='()'||parent===op&&Engine.associative(t))?' class="bracket" title="괄호 풀기"':''
   // Only the numerator, rule and denominator belong in the vertical stack.
   if(grouped&&fraction)html='<span class="frac">'+html+'</span>'
   if(grouped) html='<span'+bracket+'>(</span>'+html+'<span'+bracket+'>)</span>'
   const attrs=interactive&&p?' data-p="'+p+'" tabindex="0" role="button"':''
   const range=interactive&&Engine.associative(t)&&t.length>3?' data-range="true"':''
   const fractionClass=fraction?(grouped?' fraction-base':' frac'):''
   return '<span class="'+(p?'part':'expr')+fractionClass+(coefficient?' coeff':'')+(op==='²'?' square-term':'')+'"'+attrs+range+'>'+html+'</span>'
 }
 return '<span class="math">'+draw(e,'','')+'</span>'
}
function openModal(title,body){
 $('title').textContent=title;$('body').innerHTML=body
 if(!dialog.open) if(!dialog.open)dialog.showModal()
 $('body').parentElement.scrollTop=0
}
$('close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
function list(){
 openModal('스테이지 · '+done.length+' / '+Levels.length,Levels.map((l,i)=>
  '<button class="'+(!study.active&&!endless&&index===i?'active':'')+'" data-index="'+i+'">'+pad(i+1)+'　'+l.name+(done.includes(i)?'　✓':'')+'</button>').join(''))
}
$('levels').onclick=list
$('body').onclick=e=>{
 const b=e.target.closest('[data-index]')
 if(b){dialog.close();start(+b.dataset.index)}
}
$('help').onclick=()=>openModal('게임 방법',`
 <p>시작 식에서 출발해 목표와 양쪽 수식의 모양을 똑같이 만드세요. 괄호와 순서도 중요해요. 횟수 제한은 없어요.</p>
 <p><b>긴 등식</b>　왼쪽으로 밀거나 양옆 화살표를 눌러 나머지 식을 볼 수 있어요. 마우스로도 밀 수 있고, 괄호 편집 중에는 항을 드래그해 묶을 수 있어요.</p>
 <p><b>방정식 무한 모드</b>　−9부터 9 사이에서 정한 해로 시작해요. 수식에서 항을 선택해도 현재 탭은 유지돼요. x가 들어간 식을 숫자로 계산하려면 치환 탭에서 x를 정수로 바꾼 뒤 병합하세요. 분모가 0이 되면 안 돼요.</p>
 <p><b>계수와 치환</b>　식 전체에 x가 하나 이상 남아야 해요. x와 1x를 누르면 계수 1을 붙이거나 뗄 수 있어요. 3 × x 또는 x × 3을 병합하면 3x가 돼요. 3x를 눌러 x를 치환한 뒤 곱셈을 병합하세요.</p>
 <p><b>동류항</b>　2x + 3x의 +를 눌러 5x로 병합하세요. 5x에서 분할을 누르면 계수를 다시 나눌 수 있어요. 정수와 동류항의 곱셈, 나눗셈, 분수의 계수 약분도 지원해요.</p>
 <p><b>제곱</b>　양변조작에서 □²을 누르거나, 9 같은 수를 분할해 3² 또는 (−3)²을 만드세요. 같은 두 식의 곱은 병합에서 제곱으로 묶을 수 있어요.</p>
 <p>위첨자 ²을 선택하면 분할에서 곱셈으로 펼치고 병합에서 계산해요. 괄호 안은 먼저 계산하세요. 양변의 제곱은 밑의 값이 같을 때만 제거할 수 있어요.</p>
 <p><b>무한 모드 난이도</b>　일반과 방정식 모두 목표를 만들 때 사용한 조작 횟수로 나눠요. ${Object.values(difficulties).map(d=>d.name+' '+d.min+'~'+d.max+'회').join(', ')}입니다. 생성 스텝은 풀이 제한이나 최소 횟수를 뜻하지 않아요. 모드와 난이도별로 풀던 문제가 저장돼요.</p>
 <p><b>양변조작</b>　양변에 같은 수를 더하거나 빼고, 곱하거나 나눌 수 있어요. 양변 교환은 등호 양쪽을 통째로 바꿔요. 이항은 맨 바깥 덧셈이나 뺄셈의 마지막 항을 부호를 바꿔 반대편으로 옮겨요.</p>
 <p><b>0을 곱하면</b>　x = 3에서 양변에 0을 곱하면 x × 0 = 3 × 0이 돼요. 어떤 수를 x에 넣어도 양쪽 값이 0이라서 이 식만으로는 원래 해를 알 수 없어요. 0으로 나눌 수 없으므로 ‘제거’는 불가능해요. 이전 식으로 돌아가려면 ‘실행 취소’를 누르세요.</p>
 <p><b>분할</b>　숫자를 눌러 둘로 나누세요. 첫째 수를 입력하면 나머지는 자동으로 정해져요. 나눗셈은 분모를 입력해요. 연산자를 고르면 분배나 통분도 가능해요.</p>
 <p><b>병합</b>　계산할 연산자나 분수선을 누르세요. 나눗셈은 나누어떨어져야 해요. 묶기와 약분도 여기서 해요.</p>
 <p><b>식변형</b>　같은 연산이 세 항 이상 이어지면 바꿀 두 항을 누르세요. 예를 들어 2 × 3 × 4에서 2와 4를 누르고 1 ↔ 3 교환을 적용하면 4 × 3 × 2가 돼요. 괄호 위치는 그대로예요.</p>
 <p>뺄셈 앞뒤의 괄호를 바꾸려면 바깥 연산자를, 복분수를 정리하거나 역수를 곱하려면 큰 분수선을 선택하세요. 식변형 탭에서 가능한 변환을 볼 수 있어요.</p>
 <p><b>괄호 편집</b>　덧셈끼리 또는 곱셈끼리 이어진 청록색 괄호를 눌러 풀 수 있어요. 괄호 편집에서 밑줄이 있는 첫 항과 끝 항을 차례로 누르거나 드래그한 뒤 적용하세요. 묶은 블록의 연산자를 누르면 병합 등 다른 조작도 할 수 있어요.</p>
 <p>음수는 - 기호로 입력하세요. 실행 취소는 Ctrl+Z, 다시 실행은 Ctrl+Shift+Z로도 가능해요.</p>`)
function fresh(e=Engine.initial){return {history:[{e,label:'시작'}],pos:0}}
// Each equation scrolls independently. Leave touch gestures to the browser.
function scroller(box){
 const left=box.previousElementSibling,right=box.nextElementSibling
 function edges(){
   left.hidden=box.scrollLeft<1
   right.hidden=box.scrollLeft+box.clientWidth>=box.scrollWidth-1
 }
 function measure(){
   const wide=box.firstElementChild.offsetWidth+36>box.parentElement.clientWidth
   box.classList.toggle('wide',wide)
   box.tabIndex=wide?0:-1
   edges()
 }
 const sizes=new ResizeObserver(measure)
 box.addEventListener('scroll',edges,{passive:true})
 for(const [button,direction] of [[left,-1],[right,1]]){
   button.onclick=()=>box.scrollBy({left:direction*Math.max(80,box.clientWidth-55),
     behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
 let origin=null,moved=false
 box.addEventListener('pointerdown',e=>{
   origin=null
   moved=false
   if(e.pointerType!=='mouse'||e.button||!box.classList.contains('wide'))return
   if(box.classList.contains('editing')&&e.target.closest('[data-range]'))return
   origin={x:e.clientX,offset:box.scrollLeft}
 })
 box.addEventListener('pointermove',e=>{
   if(!origin||!(e.buttons&1))return
   const delta=origin.x-e.clientX
   if(!moved&&Math.abs(delta)<5)return
   if(!moved){
     moved=true
     drag=null
     box.setPointerCapture(e.pointerId)
     box.classList.add('panning')
   }
   box.scrollLeft=origin.offset+delta
 })
 const finish=()=>{origin=null;box.classList.remove('panning')}
 box.addEventListener('pointerup',finish)
 box.addEventListener('pointercancel',finish)
 box.addEventListener('click',e=>{
   if(moved&&e.detail){e.stopImmediatePropagation();moved=false}
 },true)
 return (e,interactive=false,reset=false)=>{
   const previous=reset?0:box.scrollLeft
   sizes.disconnect()
   box.innerHTML=math(e,interactive)
   sizes.observe(box.parentElement)
   sizes.observe(box.firstElementChild)
   measure()
   box.scrollLeft=previous
   edges()
 }
}
const showGoal=scroller($('goal')),showCurrent=scroller($('eq'))
$('difficulty').innerHTML=Object.entries(difficulties).map(([id,d])=>
  '<button data-difficulty="'+id+'">'+d.name+'<small>'+d.min+'~'+d.max+'회</small></button>').join('')
$('difficulty').onclick=e=>{
 const button=e.target.closest('[data-difficulty]')
 if(!button||!endless)return
 const group=track(algebra)
 if(group.selected===button.dataset.difficulty)return
 group.selected=button.dataset.difficulty
 start(index,true,algebra)
}
function newRound(withX=algebra){
 const {rounds,selected}=track(withX)
 const root=withX?String(Math.floor(Math.random()*19)-9):undefined
 const puzzle=randomPuzzle(Engine,Math.random,root,selected)
 rounds[selected]={...puzzle,root,number:(rounds[selected]?.number||0)+1,session:fresh(puzzle.guide[0].before)}
 start(index,true,withX)
}
function start(i,infinite=false,withX=false,lesson=null){
 study.enter(lesson)
 const {rounds,selected}=track(withX)
 if(infinite&&!rounds[selected])return newRound(withX)
 endless=infinite
 algebra=withX
 index=i
 level=lesson||(endless?rounds[selected]:Levels[i])
 s=lesson?study.session():(endless?level.session:(sessions[i]??=fresh()))
 document.body.classList.toggle('algebra',algebra)
 $('substitute').hidden=$('solution').hidden=!algebra
 $('solution').textContent=algebra?'x = '+level.root.replace('-','−'):''
 $('linear').setAttribute('aria-pressed',algebra&&!lesson)
 $('endless').setAttribute('aria-pressed',endless&&!algebra)
 $('prev').hidden=$('next').hidden=endless||!!lesson
 $('shuffle').hidden=!endless
 $('difficulty').hidden=$('generated').hidden=!endless
 for(const button of $('difficulty').children)button.setAttribute('aria-pressed',button.dataset.difficulty===selected)
 $('generated').textContent=endless?'생성 '+level.guide.length+'회':''
 $('name').textContent=algebra?'방정식':endless?'무한 모드':level.name
 $('stage').textContent=endless?(algebra?'∞ 무한 모드 · ':'')+'ROUND '+pad(level.number):'STAGE '+pad(i+1)+' / '+Levels.length
 if(lesson)study.heading()
 else showGoal(level.target,false,true)
 $('eq').scrollLeft=0
 $('prev').disabled=!i;$('next').disabled=i===Levels.length-1
 render()
}
$('endless').onclick=()=>start(index,study.inStudy()||!endless||algebra)
$('linear').onclick=()=>start(index,study.inStudy()||!algebra,study.inStudy()||!algebra)
$('shuffle').onclick=()=>{
 if(!s.pos||Engine.same(current(),level.target)||confirm('현재 풀이를 지우고 새 문제를 만들까요?'))newRound()
}
$('prev').onclick=()=>start(index-1)
$('next').onclick=()=>start(index+1)
$('continue').onclick=()=>study.active?study.advance():endless?newRound():index+1<Levels.length?start(index+1):list()
$('reset').onclick=()=>{if(study.active)return study.restart(true)
 if(s.pos){s.pos=0;render()}}
$('undo').onclick=()=>{if(s.pos){s.pos--;render()}}
$('redo').onclick=()=>{if(s.pos+1<s.history.length){s.pos++;render()}}
document.addEventListener('keydown',e=>{
 if(!dialog.open&&$('academy').hidden&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&e.target!==$('number')){
   e.preventDefault();$(e.shiftKey?'redo':'undo').click()
 }
})
function render(){
 const e=current(),win=study.active?study.evaluate():Engine.same(e,level.target)
 if(win&&!study.active&&!endless&&!done.includes(index))done.push(index)
 $('step').textContent='STEP '+s.pos
 showCurrent(e,!win,!s.pos)
 $('blocks').hidden=win||!$('eq').querySelector('.bracket,[data-range]')
 $('undo').disabled=$('reset').disabled=!s.pos
 $('redo').disabled=s.pos===s.history.length-1
 $('history').innerHTML=s.history.slice(0,s.pos+1).map(({label,e},i)=>
  '<div class="record">'+(i?pad(i)+'　':'')+label+'<div class="scroll">'+math(e)+'</div></div>').join('')
 $('history').scrollTop=$('history').scrollHeight
 $('controls').hidden=win;$('win').hidden=!win;$('hint').disabled=win
 $('continue').textContent=study.active?study.continueLabel():endless?'다음 문제 →':index+1<Levels.length?'다음 스테이지 →':'스테이지 목록'
 select(0,'')
 if(study.active)study.afterRender(win)
 save()
}
$('wholeSide').onclick=e=>{
 if(e.target.dataset.side&&mode===3&&study.active)select(3,e.target.dataset.side)
}
function select(i,p){
 if(study.lockedTab(i))return
 $('wholeSide').hidden=!(study.active&&i===3&&current().slice(1).some(t=>Engine.associative(t)&&Engine.termPaths(t).length>2))
 mode=i;path=p;choice=0
 if(mode!==3)preferGrouping=false
 anchor=null
 $('eq').classList.toggle('editing',i===3)
 $('editBlocks').setAttribute('aria-pressed',preferGrouping)
 $('blockHelp').textContent=preferGrouping?'묶을 첫 항과 끝 항을 선택하세요. 괄호를 누르면 풀 수 있어요.':i===3?'교환할 두 항을 선택하세요. 묶으려면 괄호 편집을 누르세요.':'식변형에서 두 항을 교환하거나 괄호를 편집할 수 있어요.'
 $('eq').querySelectorAll('.in-range').forEach(el=>el.classList.remove('in-range'))
 tabs.forEach((tab,j)=>{tab.classList.toggle('active',i===j);tab.setAttribute('aria-pressed',i===j)})
 $('eq').querySelectorAll('[data-p]').forEach(el=>el.classList.toggle('picked',el.dataset.p===p))
 options=i&&!p?[]:Engine.moves(current(),i?p:'',mode,level.root)
 if(study.active)study.classify()
 const unit=options.findIndex(o=>o.title==='x → 1x'||o.title==='1x → x')
 choose(unit>=0&&i===4&&!options[unit].locked?unit:options.findIndex(o=>!o.locked))
}
tabs.forEach((tab,i)=>tab.onclick=()=>{
 preferGrouping=false
 select(i,i===0&&mode===0?'':path)
})
$('editBlocks').onclick=()=>{
 if(study.blockGrouping())return
 preferGrouping=!preferGrouping
 select(preferGrouping?3:0,'')
}
function previewBlock(p,first,last,preferSwap=false){
 const from=Math.min(first,last),to=Math.max(first,last)
 select(3,p)
 const block=options.findIndex(o=>o.block?.from===from&&o.block.to===to)
 const swap=options.findIndex(o=>o.swap?.[0]===Engine.key(from)&&o.swap[1]===Engine.key(to))
 const idx=(preferSwap&&swap>=0)||block<0?swap:block
 if(idx<0){
   options=[]
   choose(0)
   $('message').textContent='이미 묶인 범위예요. 다른 두 항을 선택하세요.'
   return
 }
 choose(idx)
}
function termAt(node){
 if(mode!==3)return null
 const group=node.closest('[data-range]')
 if(group&&group!==node){
   const p=group.dataset.p
   return {p,i:Engine.slot(node.dataset.p[p.length])}
 }
 const selected=node.dataset.p
 let p=selected.slice(0,-1)
 const parent=Engine.at(current(),p)
 if(!Engine.associative(parent))return null
 while(p.length>1&&Engine.at(current(),p.slice(0,-1))[0]===parent[0])p=p.slice(0,-1)
 const terms=Engine.termPaths(Engine.at(current(),p))
 if(terms.length>2)return {p,part:selected.slice(p.length)}
 return null
}
function pair(first,last,preferSwap){
 if(!first.part&&!last.part)return previewBlock(first.p,first.i,last.i,preferSwap)
 select(3,first.p)
 const swap=options.findIndex(o=>o.swap?.includes(first.part)&&o.swap.includes(last.part))
 const terms=Engine.termPaths(Engine.at(current(),first.p))
 const a=terms.indexOf(first.part),b=terms.indexOf(last.part)
 const from=Math.min(a,b),to=Math.max(a,b)
 let group=-1
 if(from===0&&to===terms.length-1)group=options.findIndex(o=>o.block?.whole)
 else if(terms.length===3&&from>=0&&to-from===1){
   group=options.findIndex(o=>o.title===(from===0?'왼쪽 결합':'오른쪽 결합'))
 }
 const idx=preferSwap?swap:group
 if(idx>=0)return choose(idx)
 options=[]
 choose(0)
 $('message').textContent='이미 묶여 있거나 다른 괄호와 겹쳐요. 안쪽 괄호를 먼저 풀어 주세요.'
}
function beginRange(term){
 select(3,'')
 anchor=term
 const part=$('eq').querySelector('[data-p="'+term.p+(term.part||Engine.key(term.i))+'"]')
 part.classList.add('in-range')
 $('blockHelp').textContent='교환할 다른 항이나 묶을 범위의 끝을 선택하세요.'
 $('message').textContent='다시 누르면 선택이 취소돼요.'
}
function blockedTransfer(move){
 return mode===0&&path&&move?.title===(path[0]==='1'?'좌변으로 이항':'우변으로 이항')
}
function updateTransferButtons(){
 for(const button of $('choices').children){
   button.disabled=!!blockedTransfer(options[button.dataset.choice])
 }
}
function pick(event){
 const node=event.target.closest('[data-p]')
 if(!node)return
 const p=node.dataset.p
 // Both-side moves always act on the whole equation. Keep the pending
 // operation and input intact, and remember the selection for the next tab.
 if(mode===0){
   path=p
   $('eq').querySelectorAll('[data-p]').forEach(el=>el.classList.toggle('picked',el===node))
   if(blockedTransfer(options[choice]))choose(-1)
   else updateTransferButtons()
   return
 }
 if(mode!==3)return select(mode,p)
 if(event.target.dataset.gap){
   const i=Number(event.target.dataset.gap)
   return previewBlock(p,i,i+1)
 }
 if(event.target.classList.contains('bracket')){
   if(Engine.at(current(),p)[0]==='()')return select(3,p)
   const i=Engine.slot(p.at(-1))
   return previewBlock(p.slice(0,-1),i,i)
 }
 if(anchor||!Engine.associative(Engine.at(current(),p))){
   const term=termAt(node)
   if(term){
     if(!anchor||anchor.p!==term.p)return beginRange(term)
     if(anchor.i===term.i&&anchor.part===term.part)return select(3,'')
     return pair(anchor,term,!preferGrouping)
   }
 }
 select(mode,p)
}
$('eq').onpointerdown=e=>{
 drag=null
 if(e.button!==0||e.target.classList.contains('bracket'))return
 const node=e.target.closest('[data-p]')
 if(node)drag=termAt(node)
}
$('eq').onpointerup=e=>{
 if(!drag)return
 const node=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-p]')
 const end=node&&termAt(node)
 if(end&&drag.p===end.p&&(drag.i!==end.i||drag.part!==end.part)){
   pair(drag,end,false)
   drag.completed=true
 }
}
$('eq').onpointercancel=()=>{drag=null}
$('eq').onclick=e=>{if(!drag?.completed)pick(e);drag=null}
$('eq').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(e)}}
function choose(i){
 if(options[i]?.locked){
   const ch=options[i].locked
   choose(-1)
   study.explainLock(ch)
   return
 }
 choice=i
 const m=options[i]
 $('eq').querySelectorAll('.in-range').forEach(el=>el.classList.remove('in-range'))
 const selected=$('eq').querySelector('[data-p="'+path+'"]')
 if(selected){
   selected.classList.toggle('picked',!m?.block&&!m?.swap)
   if(m?.swap)for(const suffix of m.swap){
     $('eq').querySelector('[data-p="'+path+suffix+'"]').classList.add('in-range')
   }
   if(m?.block){
     const terms=[...selected.children].filter(el=>el.hasAttribute('data-p'))
     for(const el of terms.slice(m.block.from-1,m.block.to))el.classList.add('in-range')
     for(const el of selected.children){
       const gap=Number(el.dataset.gap)
       if(gap>=m.block.from&&gap<m.block.to)el.classList.add('in-range')
     }
   }
 }
 $('choices').innerHTML=options.map((o,j)=>'<button type="button" data-choice="'+j+'" title="'+o.title+'" aria-pressed="'+(j===i)+'" class="'+(o.symbol?'symbol ':'')+(j===i?'active':'')+'">'+(o.symbol||o.title)+'</button>').join('')
 if(mode===0)updateTransferButtons()
 if(!study.active&&mode===3&&selected?.hasAttribute('data-range')&&options.length>8){
   for(const button of $('choices').children){
     const option=options[+button.dataset.choice]
     const related=option.block&&m?.swap&&m.swap[0]===Engine.key(option.block.from)&&m.swap[1]===Engine.key(option.block.to)
     const paired=option.swap&&m?.block&&option.swap[0]===Engine.key(m.block.from)&&option.swap[1]===Engine.key(m.block.to)
     button.hidden=option!==m&&!related&&!paired&&!(option.swap&&options.length<=12)
   }
 }
 $('entry').hidden=!m?.input;$('apply').hidden=!m
 $('useX').hidden=!m?.allowX
 $('number').value='1'
 $('number').setAttribute('aria-label',m?.input||'정수')
 $('message').textContent=i===-1&&mode===0?'선택한 항은 반대편으로만 이항할 수 있어요.':!m?(path?'선택한 부분에는 이 조작을 사용할 수 없어요. 다른 부분이나 탭을 골라 주세요.':
  ['','분할할 숫자나 연산자, 분수선을 선택하세요.','병합할 연산자나 분수선을 선택하세요.','교환할 두 항 또는 연산자 +, ×를 선택하세요.','x 또는 처음 해와 같은 정수를 선택하세요.'][mode]):
  m.allowX?m.title+' · 정수 또는 x를 입력하세요.':
  !mode&&m.input?'양변에 적용할 연산과 정수를 선택하세요.':
  m.title+(m.input?' · '+m.input+' 입력':' · 적용을 누르면 식이 바뀝니다.')
 if(study.active)study.decorate()
 explainProduct()
}
function explainProduct(){
 if(mode!==0||options[choice]?.title!=='양변 ×')return
 const v=$('number').value.trim().toLowerCase()
 const zero=/^-?0+$/.test(v)||(v==='x'&&level.root==='0')
 $('message').textContent=zero?'양변의 값이 모두 0이 돼요. 0은 나눠서 지울 수 없으니 이전 식으로 돌아가려면 실행 취소를 누르세요.':
   '양변에 곱할 '+(algebra?'정수 또는 x를':'정수를')+' 입력하세요.'
}
$('number').addEventListener('input',explainProduct)
$('choices').onclick=e=>{
 if(e.target.dataset.unlock)return study.explainLock(+e.target.dataset.unlock)
 if(e.target.dataset.choice!==undefined)choose(+e.target.dataset.choice)
}
$('useX').onclick=()=>{$('number').value='x';explainProduct()}
$('number').onfocus=e=>e.target.select()
$('form').onsubmit=e=>{
 e.preventDefault()
 const m=options[choice],v=$('number').value.trim().toLowerCase()
 if(!m||m.locked||blockedTransfer(m))return
 let after
 try{after=m.run(v)}catch(err){$('message').textContent=err.message;return}
 if(Engine.same(current(),after)){$('message').textContent='식이 그대로예요. 다른 값이나 조작을 선택하세요.';return}
 const label=(mode&&path?(path[0]==='1'?'좌변 ':'우변 '):'')+m.title+(m.input?' '+(v==='x'?'x':BigInt(v)):'')
 s.history.splice(++s.pos,Infinity,{e:after,label,...(study.active?{skill:m.rule.label}: {})})
 render()
}
// Older saved puzzles could use a numeric merge on x. Expand only the hint
// for that step, leaving the saved target, generation count and history intact.
function hintSteps({guide,root}){
 if(root===undefined)return guide
 return guide.flatMap(step=>{
   const {p,mode,m,before,after}=step
   if(mode!==2||!['계산','제곱 계산','x로 병합'].includes(m.title))return step
   const part=Engine.at(before,p)
   if(!Engine.hasX(part))return step
   let state=before
   const steps=[]
   function use(path,tab,title,n){
     const move=Engine.moves(state,path,tab,root).find(o=>o.title===title)
     const next=move.run(n)
     steps.push({before:state,after:next,p:path,mode:tab,m:move,n})
     state=next
   }
   // If the output itself is x, keep an extra x during substitution.
   const keep=Engine.at(after,p)==='x'
   const target=keep?p[0]+'1'+p.slice(1):p
   if(keep)use('',0,'양변 +','x')
   for(const i of Engine.indices(part)){
     if(part[i]==='x')use(target+Engine.key(i),4,'x → '+root)
   }
   use(target,2,m.title)
   if(keep)use('',0,'양변 + x 제거')
   return steps
 })
}
$('hint').onclick=()=>{
 if(study.active)return study.hints()
 const g=hintSteps(level)
 let i=g.findIndex(x=>Engine.same(x.before,current()))
 const off=i<0
 if(off)i=0
 function show(){
  const {p,m,n,before,after,mode}=g[i]
  openModal('풀이 힌트 · '+(i+1)+' / '+g.length,
   (off?'<p>시작 등식부터 보는 예시 풀이예요. 현재 식은 유지돼요.</p>':'')+
   '<div class="scroll">'+math(before)+'</div><p>'+tabs[mode].textContent+'　'+
   (p?(p[0]==='1'?'좌변 ':'우변 '):'')+m.title+(n!=null?' · 입력 '+n:'')+'</p><div class="scroll">'+math(after)+'</div>'+
   '<div class="row"><button id="backHint">이전</button><button id="moreHint">다음</button></div>')
  $('backHint').disabled=!i;$('moreHint').disabled=i===g.length-1
  $('backHint').onclick=()=>{i--;show()};$('moreHint').onclick=()=>{i++;show()}
 }
 show()
}
const study=makeStudy()
study.boot()
if(migrated)openModal('방정식 모드 업데이트','<p>이전 풀이에 새 규칙으로 진행할 수 없는 단계가 있어 방정식 문제나 기록을 조정했어요. 기존 저장본은 별도로 보관했어요.</p>')
