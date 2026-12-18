'use strict'
const assert=require('node:assert/strict')
const engine=require('./engine')
const course=require('./course')(require('./교육과정/문제은행.json'),engine)
const p={cleared:{}}
let total=0
assert(!course.available(course.byId.get('X01-01'),p))
assert(!course.available(course.byId.get('N01-02'),p))
assert.equal(course.special.flatMap(q=>q.items).length,14)
assert.deepEqual(require('node:vm').runInNewContext(require('node:fs').readFileSync(__dirname+'/lessons.js','utf8')+';JSON.stringify(LessonData.questions.map(q=>q.id))'),JSON.stringify(course.questions.map(q=>q.id)))
assert.deepEqual(course.tracks.map(t=>t.length),[124,134])
for(const q of course.questions){

 assert.equal(course.available(q,p),true,q.id)
 const s={pos:0,history:[{e:q.start}]}
 let e=q.start
 for(const step of q.steps){
   assert(!course.status(q,s).win,q.id)
   if(q.via.length&&course.status(q,s).via===0)assert(course.status(q,s).goals.every(g=>!g.n))
   const moves=engine.moves(e,step.p,step.mode,q.root)
   const t=engine.at(e,step.p)
   for(const option of moves)assert(course.describe(option,t).ch,option.title)
   const m=moves.find(a=>a.title===step.title)
   const rule=course.describe(m,t)
   assert(rule.ch<=q.ch,q.id+' '+m.title)
   e=m.run(step.n)
   assert.deepEqual(e,step.after)
   assert(engine.holds(e,q.root))
   if(q.course)assert(engine.hasX(e))
   s.history.push({e,skill:rule.label})
   s.pos++
   total++
 }
 assert(course.status(q,s).win,q.id+' '+JSON.stringify(course.status(q,s)))
 assert(course.status(q,s).star,q.id)
 s.pos--
 assert(!course.status(q,s).win)
 assert(!course.status(q,s).star)
 const direct=course.status(q,{history:[{e:q.start},{e:q.target}],pos:1})
 assert(direct.win)
 assert.equal(direct.star,!q.via.length&&!Object.keys(q.goals).length)
 p.cleared[q.id]=true
}
console.log(course.questions.length,'lessons and',total,'moves passed')

delete p.cleared['N01-01']
assert(!course.available(course.byId.get('X15-01'),p))
assert(!course.available(course.byId.get('N15-01'),p))
