'use strict'
const assert=require('node:assert/strict')
const E=require('./engine'), levels=require('./levels')
function value(t){
 if(E.atom(t))return [BigInt(t),1n]
 if(t[0]==='()')return value(t[1])
 if(t.length>3||t[0]==='ax')return value(E.binary(t))
 if(t[0]==='²'){const [a,b]=value(t[1]);return [a*a,b*b]}
 const [op,l,r]=t,[a,b]=value(l),[c,d]=value(r)
 if(op==='÷')assert.notEqual(c,0n)
 return op==='+'?[a*d+b*c,b*d]:op==='−'?[a*d-b*c,b*d]:op==='×'?[a*c,b*d]:[a*d,b*c]
}
function* paths(t,p=''){
 yield p
 for(const i of E.indices(t))yield* paths(t[i],p+E.key(i))
}
function* candidates(e,p,inputs,root){
 for(let mode=0;mode<(root===undefined?4:5);mode++)for(const m of E.moves(e,p,mode,root)){
   for(const n of m.input?inputs:[0]){
     let out
     try{out=m.run(n)}catch{continue}
     yield out
   }
 }
}
let count=0
function verify(e,out,p){
 const [a,b]=value(out[1]),[c,d]=value(out[2])
 assert.equal(a*d,b*c)
 const values=new Set(['1','-1','0'])
 for(const k of paths(e))if(E.atom(E.at(e,k)))values.add(E.at(e,k))
 for(const n of ['2','3','4','5','7','-2'])values.add(n)
 for(const back of candidates(out,p,values)){
   if(E.same(e,back)){count++;return}
 }
 assert.fail('No inverse: '+JSON.stringify([e,out,p]))
}
const samples=[]
for(const level of levels){
 for(const {before,after,p} of level.guide)verify(before,after,p)
 samples.push(level.target)
}
for(const t of ['0',['×','0','0'],['×','0','-3'],['÷','0','-3'],['−',['÷','1','2'],['÷','1','2']],
 ['×',['×','3','2'],['×','3','4']],['×',['−','3','2'],['+','1','2']],
 ['+',['×','2','3'],['×','2','4']],['÷',['×','2','3'],['×','3','3']]])
 samples.push(['=',t,t])
for(const e of samples)for(const p of paths(e))
 for(const out of candidates(e,p,[-2,0,2,3])){
   if(!p&&E.same(out,['=',['×',e[1],'0'],['×',e[2],'0']]))continue
   verify(e,out,p)
 }
for(const [root,input] of [[undefined,'0'],['3','0'],['0','0'],['0','x']]){
 const e=root===undefined?E.initial:['=','x',root]
 const out=E.moves(e,'',0,root).find(m=>m.title==='양변 ×').run(input)
 assert.deepEqual(out,['=',['×',e[1],input],['×',e[2],input]])
 assert(E.holds(out,root))
 assert(!E.moves(out,'',0,root).some(m=>m.title.endsWith('제거')))
}
assert.throws(()=>E.moves(E.initial,'',0)[3].run('0'))
assert.throws(()=>E.moves(E.initial,'1',1)[2].run('2'))
assert.equal(E.moves(['=',['÷','2','3'],'1'],'1',2).some(m=>m.title==='계산'),false)
console.log(levels.length+' levels, '+count+' reversible moves passed')

const randomPuzzle=require('./endless')
let seed=23
function random(){
 seed=(Math.imul(1664525,seed)+1013904223)>>>0
 return seed/2**32
}
const modes=new Set()
for(let i=0;i<320;i++){
 const size=5+i%16
 let first=true
 const {guide,target}=randomPuzzle(E,()=>{
   if(!first)return random()
   first=false
   return (size-5)/16
 })
 assert.equal(guide.length,size)
 let state=E.initial
 const seen=new Set([JSON.stringify(state)])
 for(const {before,after,p,mode,m,n} of guide){
   modes.add(mode)
   assert.deepEqual(before,state)
   const move=E.moves(state,p,mode).find(x=>x.title===m.title)
   state=move.run(n)
   assert.deepEqual(state,after)
   assert(!seen.has(JSON.stringify(state)))
   seen.add(JSON.stringify(state))
   const [a,b]=value(state[1]),[c,d]=value(state[2])
   assert.equal(a*d,b*c)
 }
 assert.deepEqual(state,target)
}
assert.equal(modes.size,4)
console.log('320 endless puzzles replayed, lengths 5 through 20')

function holds(e,r){
 const substitute=t=>E.atom(t)?(t==='x'?String(r):t):[t[0],...t.slice(1).map(substitute)]
 const [a,b]=value(substitute(e[1])),[c,d]=value(substitute(e[2]))
 return a*d===b*c
}
const linearModes=new Set()
let steps=0
for(let r=-9;r<=9;r++)for(let size=5;size<=20;size++){
 const root=String(r)
 let first=true
 const {target,guide}=randomPuzzle(E,()=>{
   if(!first)return random()
   first=false
   return (size-5)/16
 },root)
 assert.equal(guide.length,size)
 let state=['=','x',root]
 for(const {before,after,p,mode,m,n} of guide){
   linearModes.add(mode)
   assert.deepEqual(before,state)
   state=E.moves(state,p,mode,root).find(x=>x.title===m.title).run(n)
   assert.deepEqual(state,after)
   assert(holds(after,r))
   assert(E.hasX(after))
   const inputs=new Set(['x',root,'1',n])
   const expanded=E.binary(before)
   for(const k of paths(expanded))if(E.atom(E.at(expanded,k)))inputs.add(E.at(expanded,k))
   let restored=false
   for(const inverse of candidates(after,p,inputs,root)){
     if(E.same(inverse,before)){restored=true;break}
   }
   assert(restored,JSON.stringify({before,after,p,m,n}))
   steps++
 }
 assert.deepEqual(state,target)
 assert(randomPuzzle.singleSolution(E.binary(target),root))
 for(const other of [r-1,r+1,-r]){
   if(other===r)continue
   let valid
   try{valid=E.holds(target,String(other))}catch(err){assert.match(err.message,/0으로/);continue}
   assert(!valid)
 }
}
assert.equal(linearModes.size,5)
const start=['=','x','3']
assert.deepEqual(E.moves(start,'',0,'3')[2].run('x'),['=',['×','x','x'],['×','3','x']])
assert.deepEqual(E.moves(start,'',0,'3')[3].run('x'),['=',['÷','x','x'],['÷','3','x']])
assert(!randomPuzzle.singleSolution(['=','x','x'],'3'))
assert(!randomPuzzle.singleSolution(['=',['²','x'],'9'],'3'))
assert(randomPuzzle.singleSolution(['=',['²',['−','x','3']],'0'],'3'))
assert(randomPuzzle.singleSolution(['=',['÷','9','x'],'3'],'3'))
assert.throws(()=>E.moves(['=','x','0'],'',0,'0')[3].run('x'))
assert.throws(()=>E.holds(['=',['÷','1','x'],'3'],'0'))
assert.equal(E.moves(start,'2',4,'3')[0].run()[2],'x')
console.log('304 equation puzzles, '+steps+' steps replayed and reversed')

const nine=['=','9','9']
for(const base of ['3','-3']){
 const square=['=',['²',base],'9']
 assert(E.moves(nine,'1',1).some(m=>!m.input&&E.same(m.run(),square)))
 assert.deepEqual(E.moves(square,'1',2)[0].run(),nine)
 const product=E.moves(square,'1',1)[0].run()
 assert.deepEqual(product[1],['×',base,base])
 assert(E.moves(product,'1',2).some(m=>E.same(m.run(),square)))
}
const opposite=['=',['²','3'],['²','-3']]
assert(!E.moves(opposite,'',0).some(m=>m.title==='양변 제곱 제거'))
const both=E.moves(nine,'',0).find(m=>m.title==='양변 제곱').run()
assert.deepEqual(E.moves(both,'',0).find(m=>m.title==='양변 제곱 제거').run(),nine)
const compound=['=',['²',['+','2','1']],'9']
assert.equal(E.moves(compound,'1',2).length,0)
verify(compound,E.moves(compound,'1',1)[0].run(),'1')
const large=12345678901234567890123456789n
const exact=String(large**2n)
assert(E.moves(['=',exact,exact],'1',1).some(m=>!m.input&&E.same(m.run()[1],['²',String(large)])))
const denominator=['=',['÷','9','x'],'x']
assert.equal(E.moves(denominator,'1',2,'3').length,0)
assert.deepEqual(E.moves(['=','3','x'],'1',1,'3')[3].run('x'),denominator)
assert(!E.moves(['=',['÷','2','x'],['÷','2','3']],'1',2,'3').some(m=>m.title==='계산'))
console.log('Square and variable denominator cases passed')

assert.throws(()=>E.moves(start,'1',4,'3')[0].run(),/x가 하나/)
assert.throws(()=>E.moves(start,'1',1,'3')[0].run(1),/x가 하나/)
const doubleX=['=','x','x']
for(const root of ['-4','0','1','6']){
 const original=['=','x',root]
 const withUnit=['=',['ax','1','x'],root]
 assert.deepEqual(E.moves(original,'1',1,root).find(o=>o.symbol==='×').run('1'),withUnit)
 for(const mode of [1,3,4]){
   const add=E.moves(original,'1',mode,root).find(o=>o.title==='x → 1x')
   assert.deepEqual(add.run(),withUnit)
   assert.deepEqual(E.moves(withUnit,'1',mode===1?2:mode,root).find(o=>o.title==='1x → x').run(),original)
 }
}
assert.deepEqual(E.moves(doubleX,'2',4,'3')[0].run(),start)
for(const k of ['-3','0','1','5']){
 for(const factors of [[k,'x'],['x',k]]){
   const original=['=',['×',...factors],['×',k,'x']]
   const choices=E.moves(original,'1',2,'3')
   assert.equal(choices.length,1)
   const combined=choices[0].run()
   assert.deepEqual(combined[1],['ax',k,'x'])
   assert(E.moves(combined,'1',1,'3').some(m=>E.same(m.run(),original)))
   assert.deepEqual(E.moves(combined,'1',2,'3').map(m=>m.title),k==='1'?['1x → x']:[])
   const replaced=E.moves(combined,'1',4,'3')[0].run()
   assert.deepEqual(replaced[1],['×',k,'3'])
   assert(E.moves(replaced,'1',2,'3').some(m=>m.title==='계산'&&m.run()[1]===String(Number(k)*3)))
   assert.throws(()=>E.moves(replaced,'22',4,'3')[0].run(),/x가 하나/)
 }
}
for(const op of ['+','×']){
 const flat=['=',[op,'1','2','3','4'],op==='+'?'10':'24']
 for(const action of E.moves(flat,'1',3)){
   const grouped=action.run()
   assert(E.holds(grouped))
   assert(E.moves(grouped,'1',3).some(m=>E.same(m.run(),flat)))
 }
 const middle=E.moves(flat,'1',3).find(m=>m.block?.from===2&&m.block.to===3).run()
 assert.deepEqual(middle[1],[op,'1',[op,'2','3'],'4'])
 const merged=E.moves(middle,'12',2).find(m=>m.title==='계산').run()
 assert.deepEqual(merged[1],[op,'1',op==='+'?'5':'6','4'])
 const wide=['=',[op,...Array(12).fill('1')],op==='+'?'12':'1']
 assert.equal(E.at(wide,'1'+E.key(12)),'1')
 assert(E.holds(E.moves(wide,'1'+E.key(10),1)[0].run(2)))
 for(const shape of [[op,'2','3','4'],[op,[op,'2','3'],'4'],[op,'2',[op,'3','4']]]){
   const eq=['=',shape,op==='+'?'9':'24']
   const wrapped=E.moves(eq,'1',3).find(o=>o.block?.whole).run()
   assert.deepEqual(wrapped[1],['()',shape])
   assert.deepEqual(E.moves(wrapped,'1',3)[0].run(),eq)
   assert(E.holds(wrapped))
   const swaps=E.moves(eq,'1',3).filter(m=>m.swap)
   assert.equal(swaps.length,3)
   for(const m of swaps){
     const out=m.run()
     assert(E.holds(out))
     assert.deepEqual(E.moves(out,'1',3).find(o=>o.title===m.title).run(),eq)
   }
   const changed=swaps.find(m=>m.title==='1 ↔ 3 교환').run()[1]
   assert.deepEqual(E.termPaths(changed).map(p=>E.at(changed,p)),['4','3','2'])
 }
}
const mixed=['=',['×','2',['+','3','4'],'x'], '28']
assert.deepEqual(E.moves(mixed,'1',3,'2').find(m=>m.title==='1 ↔ 3 교환').run()[1],['×','x',['+','3','4'],'2'])
for(const t of [['−','1',['−','2','3']],['÷','2',['÷','1','3']],['×','2',['+','1','2']],['+','1',['−','2','3']]]){
 assert.equal(E.brackets(t).length,0)
}
console.log('Variable retention, coefficient substitution and grouping passed')

// Round-trip each shape, including representation differences such as x vs 1x.
const ax=n=>['ax',String(n),'x']
let pairs=0
function pair(left,right,mode,inverse,input){
 const root=E.hasX(left)?'3':undefined
 const before=['=',left,left],after=['=',right,left]
 function reaches(from,to,tab){
   return E.moves(from,'1',tab,root).some(m=>{
     if(m.input&&input===undefined)return false
     try{return E.same(m.run(input),to)}catch{return false}
   })
 }
 assert(E.holds(after,root))
 assert(reaches(before,after,mode),JSON.stringify(before))
 assert(reaches(after,before,inverse),JSON.stringify(after))
 pairs++
}
for(const a of ['x',ax(1),ax(-3),ax(0),ax(7)])
 for(const b of ['x',ax(1),ax(-3),ax(0),ax(7)]){
   const k=a==='x'?1:Number(a[1]),n=b==='x'?1:Number(b[1])
   pair(['+',a,b],ax(k+n),2,1,k)
   pair(['−',a,b],ax(k-n),2,1,k)
 }
for(const n of [-3,0,2]){
 pair(['×',ax(4),String(n)],ax(4*n),2,1,n||4)
 pair(['×',String(n),ax(4)],ax(4*n),2,1,n||4)
 if(n)pair(['÷',ax(4*n),String(n)],ax(4),2,1,n)
}
pair(['÷',ax(6),'9'],['÷',ax(2),'3'],2,1,3)
pair(['÷','6',ax(9)],['÷','2',ax(3)],2,1,3)
pair(['÷',ax(6),ax(9)],['÷',ax(2),ax(3)],2,1,3)
const terms=['1','x',ax(2),'4']
pair(['×','2',['+',...terms]],['+',...terms.map(x=>['×','2',x])],1,2)
for(const op of ['×','÷']){
 pair([op,['+',...terms],'2'],['+',...terms.map(x=>[op,x,'2'])],1,2)
 pair(['²',[op,'x','3']],[op,['²','x'],['²','3']],1,2)
}
pair(['²',['×','2','x','3']],['×',['²','2'],['²','x'],['²','3']],1,2)
pair(['−','7',['−','3','x']],['+',['−','7','3'],'x'],3,3)
pair(['−','7',['+','3','x']],['−',['−','7','3'],'x'],3,3)
pair(['+','7',['−','3','x']],['−',['+','7','3'],'x'],3,3)
pair(['−','x','-5'],['+','x','5'],3,3)
pair(['÷','-4','7'],['÷','4','-7'],3,3)
pair(['÷',['÷','x','2'],'3'],['÷','x',['×','2','3']],3,3)
pair(['÷','x',['÷','2','3']],['÷',['×','x','3'],'2'],3,3)
pair(['÷','x',['÷','2','3']],['×','x',['÷','3','2']],3,3)
const eq=['=',['+','x','2'],'5']
const transposed=['=','x',['−','5','2']]
assert(E.moves(eq,'',0,'3').some(m=>!m.input&&E.same(m.run(),transposed)))
assert(E.moves(transposed,'',0,'3').some(m=>!m.input&&E.same(m.run(),eq)))
assert(E.moves(eq,'',0,'3').some(m=>!m.input&&E.same(m.run(),['=',eq[2],eq[1]])))
for(const zero of ['0',['−','x','3']]){
 assert(!E.moves(['=',['×','x',['÷',zero,'2']],'0'],'1',3,'3').some(m=>m.title==='역수로 나누기'))
 assert(!E.moves(['=',['÷',['×','x',zero],'2'],'0'],'1',3,'3').some(m=>m.title==='복분수 만들기'))
}
assert(!E.moves(['=',['÷',ax(5),'3'],'5'],'1',2,'3').some(m=>m.title==='계수 나누기'))
for(const part of [['+','x','2'],['−','x','x'],['²','x'],['×','x','x'],['+','x','x'],['÷','x','1'],['÷','9','x']]){
 const moves=E.moves(['=',part,part],'1',2,'3')
 assert(!moves.some(m=>['계산','제곱 계산','x로 병합'].includes(m.title)))
}
const symbolic=['=',['+','x','x'],['×','2','x']]
const merges=E.moves(symbolic,'1',2,'3')
assert.deepEqual(merges.map(m=>m.title),['동류항 병합'])
assert.deepEqual(merges[0].run()[1],ax(2))
const once=E.moves(symbolic,'11',4,'3')[0].run()
assert.equal(E.moves(once,'1',2,'3').length,0)
const twice=E.moves(once,'12',4,'3')[0].run()
assert.deepEqual(E.moves(twice,'1',2,'3')[0].run()[1],'6')
console.log(pairs+' algebraic transformations and inverses passed')

let difficultyCases=0
for(const [id,min,max] of [['easy',5,9],['normal',10,14],['hard',15,20]]){
 for(const root of [undefined,'0','-4','7']){
   for(let size=min;size<=max;size++){
     assert.equal(randomPuzzle.difficultyFor(size),id)
     let first=true
     const puzzle=randomPuzzle(E,()=>{
       if(!first)return random()
       first=false
       return size===max?1-Number.EPSILON:(size-min)/(max-min+1)
     },root,id)
     assert.equal(puzzle.guide.length,size)
     assert.deepEqual(puzzle.guide.at(-1).after,puzzle.target)
     if(root!==undefined)assert(randomPuzzle.singleSolution(E.binary(puzzle.target),root))
     difficultyCases++
   }
 }
}
console.log(difficultyCases+' difficulty cases passed')
