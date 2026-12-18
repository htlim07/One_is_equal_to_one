'use strict'

const difficulties={
  easy:{name:'이지',min:5,max:9},
  normal:{name:'노말',min:10,max:14},
  hard:{name:'하드',min:15,max:20}
}
function difficultyFor(steps){
  return Object.keys(difficulties).find(id=>{
    const {min,max}=difficulties[id]
    return steps>=min&&steps<=max
  })
}

// Certify a single real solution for generated goals. Coefficients are in
// ascending order. A rejected candidate can simply be regenerated.
function singleSolution(e,root){
  function product(a,b){
    const out=Array(a.length+b.length-1).fill(0n)
    a.forEach((x,i)=>b.forEach((y,j)=>out[i+j]+=x*y))
    return out
  }
  function rational(t){
    if(typeof t==='string')return [t==='x'?[0n,1n]:[BigInt(t)],[1n]]
    const [op,l,r]=t,[a,b]=rational(l)
    if(op==='²')return [product(a,a),product(b,b)]
    const [c,d]=rational(r)
    if(op==='×')return [product(a,c),product(b,d)]
    if(op==='÷')return [product(a,d),product(b,c)]
    const u=product(a,d),v=product(b,c)
    const diff=Array.from({length:Math.max(u.length,v.length)},(_,i)=>
      (u[i]??0n)+(op==='+'?1n:-1n)*(v[i]??0n))
    return [diff,product(b,d)]
  }
  // The generator already checked that the starting value is defined.
  const [poly,den]=rational(e)
  while(poly.at(-1)===0n)poly.pop()
  if(poly.length<2)return false
  if(den[0]===0n)while(poly[0]===0n)poly.shift()
  let found=false
  const x=BigInt(root)
  while(poly.length>1){
    const q=poly.slice(1)
    for(let i=q.length-2;i>=0;i--)q[i]+=q[i+1]*x
    if(poly[0]+q[0]*x!==0n)break
    found=true
    poly.splice(0,poly.length,...q)
  }
  return found&&(poly.length===1||poly.length===3&&poly[1]**2n<4n*poly[0]*poly[2])
}

// Keep the actual moves as the hint path, including the selected subtree.
function randomPuzzle(E, random=Math.random, root, difficulty) {
  const algebra=root!==undefined
  const initial=algebra?['=','x',root]:E.initial
  const {min,max}=difficulty===undefined?{min:difficulties.easy.min,max:difficulties.hard.max}:difficulties[difficulty]
  const count=min+Math.floor(random()*(max-min+1))
  function* shuffled(items) {
    while(items.length){
      const i=Math.floor(random()*items.length)
      const item=items[i]
      items[i]=items[items.length-1]
      items.pop()
      yield item
    }
  }
  function paths(t,p='',out=[]){
    if(p)out.push(p)
    for(const i of E.indices(t))paths(t[i],p+E.key(i),out)
    return out
  }
  function readable(t,depth=0,fractions=0){
    if(E.atom(t))return t.length<=3
    if(t[0]==='÷')fractions++
    return depth<5 && fractions<=2 && t.slice(1).every(child=>readable(child,depth+1,fractions))
  }
  function step(before,seen){
    const nodes=paths(before)
    for(const mode of shuffled(algebra?[0,1,2,3,4]:[0,1,2,3])){
      const choices=[]
      for(const p of mode?nodes:['']){
        for(const m of E.moves(before,p,mode,root)){
          // Use the substitution tab for coefficient changes in hints.
          if(mode!==4&&['x → 1x','1x → x'].includes(m.title))continue
          if(m.block?.whole)continue
          choices.push({p,m})
        }
      }
      for(const {p,m} of shuffled(choices)){
        const inputs=[2,3,4,5,6,7,8,9]
        // Multiplication by zero is playable but has no cancellation step.
        if(m.allowX&&!(root==='0'&&m.title==='양변 ×'))inputs.push('x')
        for(const n of shuffled(m.input?inputs:[undefined])){
          let after
          try { after=m.run(n) } catch { continue } // Non-divisor, for example.
          // A numeric split introducing x can no longer be reversed by
          // evaluating x directly. Keep generated paths one-step reversible.
          if(algebra&&mode===1&&E.atom(E.at(before,p))){
            const part=E.at(after,p)
            if(part[0]!=='ax'&&E.hasX(part))continue
          }
          if(!readable(after)||paths(after).length>14)continue
          const key=JSON.stringify(after)
          if(seen.has(key))continue
          seen.add(key)
          return {before,after,p,mode,m:{title:m.title},n}
        }
      }
    }
  }
  // Retry a dead end with the same requested length.
  for(let attempt=0;attempt<32;attempt++){
    let target=initial
    const seen=new Set([JSON.stringify(target)]),guide=[]
    while(guide.length<count){
      const move=step(target,seen)
      if(!move)break
      guide.push(move)
      target=move.after
    }
    if(guide.length===count&&paths(target).length>=6&&(!algebra||singleSolution(E.binary(target),root)))return {guide,target}
  }
  // A bounded fallback alternates a random addition and two single-side merges.
  const guide=[]
  let target=initial
  while(guide.length<count){
    const mode=guide.length%(algebra?2:3)?2:0
    const p=mode?(algebra?'2':String(guide.length%3)):''
    const m=E.moves(target,p,mode,root)[0]
    const n=mode?undefined:2+Math.floor(random()*8)
    const after=m.run(n)
    guide.push({before:target,after,p,mode,m:{title:m.title},n})
    target=after
  }
  return {guide,target}
}
if(typeof module!=='undefined')module.exports=Object.assign(randomPuzzle,{singleSolution,difficulties,difficultyFor})
