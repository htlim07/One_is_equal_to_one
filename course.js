'use strict'
// Pure curriculum rules, shared by the browser and the solution replay tests.
function createCourse(data,engine){
 const {chapters,questions,special,unlockByStepKey:gates}=data
 const byId=new Map(questions.map(q=>[q.id,q]))
 const tracks=[0,1].map(k=>questions.filter(q=>q.course===k))
 const groupId=q=>q.id.slice(0,3)
 const groups=new Map()
 for(const q of questions){
   const id=groupId(q)
   if(!groups.has(id))groups.set(id,[])
   groups.get(id).push(q)
 }
 const title=q=>chapters[q.ch-1][q.course?'x':'n']
 const name=q=>(q.course?'x=a':'1=1')+' '+q.ch+'단원 · '+title(q)
 const done=(id,p)=>!!p.cleared[id]
 const complete=(id,p)=>groups.get(id).every(q=>done(q.id,p))
 function requirements(id,p){
   const first=groups.get(id)[0],needs=[]
   for(let i=1;i<=first.ch;i++){
     const n=String(i).padStart(2,'0')
     if(first.course)needs.push('N'+n)
     if(i<first.ch)needs.push(id[0]+n)
   }
   return needs.filter(key=>!complete(key,p))
 }
 function available(q,p){
   const list=groups.get(groupId(q))
   return !requirements(groupId(q),p).length&&list.slice(0,list.indexOf(q)).every(a=>done(a.id,p))
 }
 function next(q,p){
   const list=tracks[q.course],candidate=list[list.indexOf(q)+1]
   return candidate&&available(candidate,p)?candidate:null
 }
 // Some engine titles depend on the current operand, root or block indices.
 const titles=new Map()
 for(const q of questions)for(const step of q.steps)titles.set(step.title,step.key)
 function classify(m,t){
   const a=m.title
   if(a==='계산'||a==='x로 병합')return t[0]==='²'?'qc':'계산'+t[0]
   if(/^양변 . .* 제거$/.test(a))return '제거'+a[3]
   if(/^x → -?\d+$|^-?\d+ → x$/.test(a))return 'x'
   if(/^-?\d+x로 병합$/.test(a))return 'ax'
   if(m.block)return m.block.whole?'all':m.block.from===m.block.to?'flat':'g'
   if(m.swap)return a.includes('블록')?'block':'s'
   if(/^[0-9(].*²$/.test(a))return 'sq'
   if(titles.has(a))return titles.get(a)
   if(['1 × 해','계수와 x로 치환','동류항 × 정수','0 × 동류항','동류항 × 0'].includes(a))return 'ax'
   if(['동류항 + x','x − 동류항','동류항 − x'].includes(a))return 'xl'
   if(a==='x + x'||a==='x − x')return t[0]==='ax'?'xl':a==='x + x'?'분할+':'분할−'
   if(a==='x × x')return '분할×'
   throw Error('분류되지 않은 조작 '+a)
 }
 function describe(m,t){
   const key=classify(m,t)
   let label=m.title
   if(label==='계산')label=['덧셈','뺄셈','곱셈','나눗셈']['+−×÷'.indexOf(t[0])]+' 병합'
   if(key==='x')label=label.startsWith('x')?'x → 정수':'정수 → x'
   if(key==='ax'&&label.endsWith('로 병합'))label='계수 병합'
   if(key==='s')label='교환'
   if(key==='sq')label='제곱 분할'
   if(key.startsWith('제거'))label='양변 '+key.slice(-1)+' 제거'
   return {key,label,ch:gates[key]}
 }
 function status(q,session){
   const counts=Object.create(null)
   let via=0
   for(const step of session.history.slice(1,session.pos+1)){
     if(via<q.via.length){
       if(engine.same(step.e,q.via[via]))via++
     }else if(step.skill)counts[step.skill]=(counts[step.skill]||0)+1
   }
   const goals=Object.entries(q.goals).map(([label,total])=>({label,total,n:counts[label]||0}))
   const reached=engine.same(session.history[session.pos].e,q.target)
   const star=reached&&via===q.via.length&&goals.every(g=>g.n>=g.total)
   return {via,goals,win:reached,star}
 }
 return {chapters,questions,special,byId,tracks,groupId,groups,name,title,done,complete,requirements,available,next,describe,status}
}
if(typeof module!=='undefined')module.exports=createCourse
