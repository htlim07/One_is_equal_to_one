'use strict'
// Integers are decimal strings. Squares are unary nodes ['²', base].
const Engine = (() => {
  const initial = ['=', '1', '1']
  const atom = x => typeof x === 'string'
  const integer = x => atom(x)&&x!=='x'
  const is = (x,op) => Array.isArray(x) && x[0] === op
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b)
  const ops = ['+','−','×','÷']
  const sum = x => is(x,'+') || is(x,'−')
  const opposite = op => op==='+'?'−':'+'
  const coeff = t => t==='x'?1n:is(t,'ax')?BigInt(t[1]):null
  const term = n => ['ax',String(n),'x']
  const signedPair = t => sum(t)&&t.length===3
  const hasX = t => atom(t)?t==='x':t.slice(1).some(hasX)
  const associative = t => is(t,'+')||is(t,'×')
  // Keep old binary paths intact. Wider sums and products need one key per term.
  const key = i => i<10?String(i):String.fromCharCode(256+i)
  const slot = k => k.charCodeAt(0)>=256?k.charCodeAt(0)-256:Number(k)
  const at = (e,p) => [...p].reduce((x,k)=>x[slot(k)],e)
  const indices = t => atom(t)||is(t,'ax')?[]:t.slice(1).map((_,i)=>i+1)
  // Expand display-only notation for numeric and polynomial evaluation.
  function binary(t){
    if(atom(t))return t
    const op=t[0]==='ax'?'×':t[0]
    const children=t.slice(1).map(binary)
    return op==='²'?['²',children[0]]:children.reduce((a,b)=>[op,a,b])
  }
  function replace(e,p,x) {
    if (!p) return x
    const out = e.slice()
    const i=slot(p[0])
    out[i] = replace(e[i],p.slice(1),x)
    return out
  }
  function check(ok,msg) { if (!ok) throw Error(msg) }
  function squareRoot(n){
    if(n<0n)return null
    if(n<2n)return n
    let a=1n<<BigInt(Math.ceil(n.toString(2).length/2))
    for(;;){
      const b=(a+n/a)/2n
      if(b>=a)return a*a===n?a:null
      a=b
    }
  }
  // Exact fractions keep sign checks valid even for negative denominators.
  function fraction(t,root){
    if(atom(t))return [BigInt(t==='x'?root:t),1n]
    const [op,l,r]=t,[a,b]=fraction(l,root)
    if(op==='²')return [a*a,b*b]
    const [c,d]=fraction(r,root)
    if(op==='÷'){
      check(c!==0n,'0으로 나눌 수 없어요.')
      return [a*d,b*c]
    }
    if(op==='×')return [a*c,b*d]
    return [a*d+(op==='+'?b*c:-b*c),b*d]
  }
  function holds(e,root){
    return fraction(binary(e),root)[0]===0n
  }
  function brackets(t){
    if(!associative(t))return []
    const op=t[0],choices=[]
    for(let i=1;i<t.length;i++){
      if(is(t[i],op))choices.push({from:i,to:i,title:i+'번째 괄호 풀기'})
      for(let j=i+1;j<t.length;j++){
        if(i===1&&j===t.length-1)continue
        choices.push({from:i,to:j,title:i+'~'+j+'번째 묶기'})
      }
    }
    return choices
  }
  function regroup(t,{from,to}){
    const group=from===to?t[from].slice(1):[[t[0],...t.slice(from,to+1)]]
    return [...t.slice(0,from),...group,...t.slice(to+1)]
  }
  // Only descend through the same operation. A sum inside a product is one factor.
  function termPaths(t){
    const paths=[]
    function collect(node,p){
      if(is(node,t[0]))for(const i of indices(node))collect(node[i],p+key(i))
      else paths.push(p)
    }
    collect(t,'')
    return paths
  }
  // Keep bare x and explicit 1x distinct so each merge has an exact inverse.
  function splitCoefficient(k,add,fixed){
    add('동류항 덧셈 분할',n=>['+',term(n),term(k-n)],'첫 계수')
    add('동류항 뺄셈 분할',n=>['−',term(n),term(n-k)],'첫 계수')
    fixed('x + 동류항',['+','x',term(k-1n)])
    fixed('동류항 + x',['+',term(k-1n),'x'])
    fixed('x − 동류항',['−','x',term(1n-k)])
    fixed('동류항 − x',['−',term(k+1n),'x'])
    if(k===2n)fixed('x + x',['+','x','x'])
    if(k===0n)fixed('x − x',['−','x','x'])
    for(const left of [true,false]){
      const product=(s,v)=>left?['×',s,term(v)]:['×',term(v),s]
      add(left?'정수 × 동류항':'동류항 × 정수',(n,s)=>{
        check(n!==0n&&k%n===0n,'계수의 0이 아닌 약수를 입력하세요.')
        return product(s,k/n)
      },'정수 인수')
      if(k===0n)add(left?'0 × 동류항':'동류항 × 0',n=>product('0',n),'계수')
    }
    add('계수 나눗셈 분할',(n,s)=>{
      check(n!==0n,'분모는 0이 될 수 없어요.')
      return ['÷',term(k*n),s]
    },'분모')
  }
  function mergeCoefficients(op,a,b,fixed){
    const left=coeff(a),right=coeff(b)
    if((op==='+'||op==='−')&&left!==null&&right!==null)
      fixed('동류항 병합',term(op==='+'?left+right:left-right))
    if(op==='×'&&is(a,'ax')&&integer(b))fixed('계수 곱하기',term(left*BigInt(b)))
    if(op==='×'&&integer(a)&&is(b,'ax'))fixed('계수 곱하기',term(BigInt(a)*right))
    if(op==='÷'&&is(a,'ax')&&integer(b)&&b!=='0'&&left%BigInt(b)===0n)
      fixed('계수 나누기',term(left/BigInt(b)))
  }
  function scaleFraction(a,b,mode,add){
    const scalable=t=>integer(t)||is(t,'ax')
    if(!scalable(a)||!scalable(b)||integer(a)&&integer(b))return
    const read=t=>integer(t)?BigInt(t):coeff(t)
    const make=(t,n)=>integer(t)?String(n):term(n)
    const reduce=mode===2
    add(reduce?'계수 약분':'계수 통분',n=>{
      check(n!==0n,'0은 사용할 수 없어요.')
      const scale=t=>{
        const value=read(t)
        if(reduce)check(value%n===0n,'두 계수의 공약수를 입력하세요.')
        return make(t,reduce?value/n:value*n)
      }
      return ['÷',scale(a),scale(b)]
    },reduce?'공약수':'배수')
  }
  function factor(t,fixed){
    const [op,...items]=t
    if(items.every(x=>is(x,'×')&&x.length===3)){
      if(items.every(x=>same(x[1],items[0][1])))
        fixed('왼쪽 묶기',['×',items[0][1],[op,...items.map(x=>x[2])]])
      if(items.every(x=>same(x[2],items[0][2])))
        fixed('오른쪽 묶기',['×',[op,...items.map(x=>x[1])],items[0][2]])
    }
    if(items.every(x=>is(x,'÷')&&same(x[2],items[0][2])))
      fixed('분수 합치기',['÷',[op,...items.map(x=>x[1])],items[0][2]])
  }
  function reassociate(t,root,fixed){
    const [op,a,b]=t
    if(signedPair(t)){
      // A minus before a group reverses the second sign when flattening.
      if(signedPair(b)&&!(op==='+'&&b[0]==='+'))
        fixed('오른쪽 괄호 전개',[op==='−'?opposite(b[0]):b[0],[op,a,b[1]],b[2]])
      if(signedPair(a)&&!(op==='+'&&a[0]==='+'))
        fixed('오른쪽 괄호 묶기',[a[0],a[1],[a[0]==='−'?opposite(op):op,a[2],b]])
      if(integer(b)&&b!=='0')fixed('덧셈·뺄셈 전환',[opposite(op),a,String(-BigInt(b))])
    }
    if(op==='÷'){
      if(is(a,'÷'))fixed('분모끼리 곱하기',['÷',a[1],['×',a[2],b]])
      if(is(b,'×')&&b.length===3)fixed('두 번 나누기',['÷',['÷',a,b[1]],b[2]])
      if(is(b,'÷')){
        fixed('복분수 정리',['÷',['×',a,b[2]],b[1]])
        fixed('역수 곱하기',['×',a,['÷',b[2],b[1]]])
      }
      if(is(a,'×')&&a.length===3&&fraction(binary(a[2]),root)[0]!==0n)
        fixed('복분수 만들기',['÷',a[1],['÷',b,a[2]]])
      if(integer(a)&&integer(b)&&a!=='0')
        fixed('분수 부호 이동',['÷',String(-BigInt(a)),String(-BigInt(b))])
    }
    if(op==='×'&&is(b,'÷')&&fraction(binary(b[1]),root)[0]!==0n)
      fixed('역수로 나누기',['÷',a,['÷',b[2],b[1]]])
  }
  function moves(e,p,mode,root) {
    const algebra=root!==undefined
    const acceptsX=algebra
    const number=x=>BigInt(x==='x'?root:x)
    const t = at(e,p), list = []
    if(p&&is(at(e,p.slice(0,-1)),'ax'))return list
    const add = (title,fn,input='',symbol='',allowX=false) => list.push({title,input,symbol,allowX:acceptsX&&allowX,run(value) {
      const variable=acceptsX&&allowX&&value==='x'
      if(input&&!variable) check(/^-?\d+$/.test(value),'정수를 입력하세요.')
      const n = input ? number(value) : 0n
      const after=replace(e,p,fn(n,variable?'x':String(n)))
      if(algebra){
        check(hasX(after),'방정식에는 x가 하나 이상 남아야 해요.')
        check(holds(after,root),'처음 정한 해를 유지해야 해요.')
      }
      return after
    }})
    const fixed = (label,x) => add(label,()=>x)
    const nonzero = n => check(n!==0n,'0은 사용할 수 없어요.')
    const [op,a,b] = atom(t)?[]:t
    if(mode===0 && !p) {
      ops.forEach(o=>add('양변 '+o,(n,s)=>{
        if(o==='÷') check(n!==0n,'0으로 나눌 수 없어요.')
        return ['=',[o,a,s],[o,b,s]]
      },'정수',o,o!=='÷'||root!=='0'))
      add('양변 제곱',()=>['=',['²',a],['²',b]],'','□²')
      if(is(a,'²')&&is(b,'²')){
        const bases=['=',a[1],b[1]]
        if(holds(bases,root))fixed('양변 제곱 제거',bases)
      }
      if(!atom(a)&&a.length===3&&a[0]!=='ax'&&is(b,a[0])&&b.length===3&&atom(a[2])&&a[2]===b[2]&&
        (sum(a)||number(a[2])!==0n)) fixed('양변 '+a[0]+' '+a[2]+' 제거',['=',a[1],b[1]])
      if(!same(a,b))fixed('양변 교환',['=',b,a])
      if(signedPair(a))fixed('우변으로 이항',['=',a[1],[opposite(a[0]),b,a[2]]])
      if(signedPair(b))fixed('좌변으로 이항',['=',[opposite(b[0]),a,b[2]],b[1]])
    }
    if(!p) return list
    if(op==='÷'&&(mode===1||mode===2))scaleFraction(a,b,mode,add)
    const parent=at(e,p.slice(0,-1))[0]
    if(mode===3&&op==='()')fixed('전체 괄호 풀기',a)
    if(mode===3&&associative(t)){
      for(const block of brackets(t)){
        add(block.title,()=>regroup(t,block))
        list.at(-1).block=block
      }
      function swaps(paths,label){
        for(let i=0;i<paths.length;i++)for(let j=i+1;j<paths.length;j++){
          const l=paths[i],r=paths[j]
          add((i+1)+' ↔ '+(j+1)+' '+label,()=>
            replace(replace(t,l,at(t,r)),r,at(t,l)))
          list.at(-1).swap=[l,r]
        }
      }
      const terms=termPaths(t)
      if((parent==='='||parent==='÷')&&terms.length>=3){
        fixed('전체 괄호 묶기',['()',t])
        list.at(-1).block={from:1,to:t.length-1,whole:true}
      }
      if(terms.length>2)swaps(terms,'교환')
      if(t.length>3&&terms.length>t.length-1)swaps(indices(t).map(key),'블록 교환')
    }
    if(mode===2&&sum(t))factor(t,fixed)
    if(mode===2&&(op==='×'||op==='÷')&&t.slice(1).every(x=>is(x,'²')))
      fixed('제곱 묶기',['²',[op,...t.slice(1).map(x=>x[1])]])
    if(t.length>3&&!atom(t))return list
    if(algebra&&t==='x'&&mode===3)fixed('x → 1x',['ax','1','x'])
    if(op==='ax'&&a==='1'&&(mode===2||mode===3))fixed('1x → x','x')
    if(algebra&&mode===4){
      if(t==='x')fixed('x → '+root,root)
      if(t==='x')fixed('x → 1x',['ax','1','x'])
      if(t===root&&acceptsX)fixed(root+' → x','x')
      if(op==='ax')fixed('x → '+root,['×',a,root])
      if(op==='ax'&&a==='1')fixed('1x → x','x')
      if(op==='×'&&integer(a)&&b===root)fixed('계수와 x로 치환',['ax',a,'x'])
    }
    if(op==='ax'){
      if(mode===1){
        fixed('계수 × x',['×',a,'x'])
        fixed('x × 계수',['×','x',a])
        splitCoefficient(BigInt(a),add,fixed)
      }
      return list
    }
    if(mode===1) {
      if(atom(t)) {
        const v=number(t)
        add('덧셈 분할',(n,s)=>['+',s,String(v-n)],'첫째 수','+',true)
        add('뺄셈 분할',(n,s)=>['−',s,String(n-v)],'첫째 수','−',true)
        add('곱셈 분할',(n,s)=>{
          if(t==='x'&&n===1n)return ['ax','1','x']
          if(!v) return ['×',s,'0']
          nonzero(n)
          check(v%n===0n,'선택한 수의 약수를 입력하세요.')
          return ['×',s,String(v/n)]
        },'첫째 수','×')
        add('나눗셈 분할',(n,s)=>{nonzero(n);return ['÷',String(v*n),s]},'분모','÷',root!=='0')
        const base=squareRoot(v)
        if(base!==null){
          fixed(base+'²',['²',String(base)])
          if(base>0n)fixed('(−'+base+')²',['²',String(-base)])
        }
        if(!v) add('0 × 정수',(_,s)=>['×','0',s],'둘째 수')
        if(acceptsX){
          if(t==='x'){
            fixed('x → 1x',['ax','1','x'])
            fixed('1 × 해',['×','1',root])
          }
          const r=BigInt(root)
          if(v===r*r){
            fixed('x²',['²','x'])
            fixed('x × x',['×','x','x'])
          }
          if(r&&v===1n)fixed('x ÷ x',['÷','x','x'])
          fixed('정수 + x',['+',String(v-r),'x'])
          fixed('정수 − x',['−',String(v+r),'x'])
          if(v===r+r)fixed('x + x',['+','x','x'])
          if(!v)fixed('x − x',['−','x','x'])
          if(v&&r&&r%v===0n)fixed('x ÷ 정수',['÷','x',String(r/v)])
          if(!r&&!v)add('x ÷ 정수',(n,s)=>{nonzero(n);return ['÷','x',s]},'분모')
        }
      }
      if(op==='²'){
        fixed('제곱 펼치기',['×',a,a])
        if(is(a,'×')||is(a,'÷'))fixed('제곱 분배',[a[0],...a.slice(1).map(x=>['²',x])])
      }
      if((op==='×'||op==='÷')&&sum(a))
        fixed(op==='÷'?'분자 분배':'왼쪽 분배',[a[0],...a.slice(1).map(x=>[op,x,b])])
      if(op==='×'&&sum(b))fixed('오른쪽 분배',[b[0],...b.slice(1).map(x=>[op,a,x])])
      if(op==='÷') {
        if(integer(a)&&integer(b)) add('정수 통분',n=>{
          nonzero(n);return ['÷',String(BigInt(a)*n),String(BigInt(b)*n)]
        },'배수')
        add('공통인수 추가',(n,s)=>{nonzero(n);return ['÷',['×',a,s],['×',b,s]]},'인수','',root!=='0')
        if(is(a,'×')&&a.length===3) {
          if(is(b,'×')&&b.length===3) fixed('두 분수로 분할',['×',['÷',a[1],b[1]],['÷',a[2],b[2]]])
          fixed('왼쪽 인수 꺼내기',['×',a[1],['÷',a[2],b]])
          fixed('오른쪽 인수 꺼내기',['×',['÷',a[1],b],a[2]])
        }
      }
    }
    if(mode===2&&!atom(t)) {
      if(algebra)mergeCoefficients(op,a,b,fixed)
      if(op==='×'&&((a==='x'&&integer(b))||(b==='x'&&integer(a)))){
        const coefficient=a==='x'?b:a
        fixed(coefficient+'x로 병합',['ax',coefficient,'x'])
        return list
      }
      // Only explicit integers can be evaluated. x must be substituted first.
      if(op==='²'&&integer(a)){
        const result=String(number(a)**2n)
        fixed('제곱 계산',result)
        if(result===root)fixed('x로 병합','x')
      }
      if(op==='×'&&same(a,b))fixed('제곱으로 묶기',['²',a])
      if(integer(a)&&integer(b)) {
        const x=number(a),y=number(b)
        if(op!=='÷'||x%y===0n){
          const result=String(op==='+'?x+y:op==='−'?x-y:op==='×'?x*y:x/y)
          fixed('계산',result)
          if(result===root&&acceptsX)fixed('x로 병합','x')
        }
        if(op==='÷') add('정수 약분',n=>{
          nonzero(n);check(x%n===0n&&y%n===0n,'분자와 분모의 공약수를 입력하세요.')
          return ['÷',String(x/n),String(y/n)]
        },'공약수')
      }
      if(op==='÷'&&is(a,'×')&&is(b,'×')&&a.length===3&&b.length===3&&atom(a[2])&&a[2]===b[2]&&a[2]!=='0')
        fixed('공통인수 소거',['÷',a[1],b[1]])
      if(op==='×'){
        if(is(a,'÷')&&is(b,'÷')) fixed('분수 곱셈',['÷',['×',a[1],b[1]],['×',a[2],b[2]]])
        if(is(a,'÷')) fixed('왼쪽 분수에 곱하기',['÷',['×',a[1],b],a[2]])
        if(is(b,'÷')) fixed('오른쪽 분수에 곱하기',['÷',['×',a,b[1]],b[2]])
      }
    }
    if(mode===3&&(op==='+'||op==='×')){
      fixed('교환',[op,b,a])
      if(is(a,op)&&a.length===3) fixed('오른쪽 결합',[op,a[1],[op,a[2],b]])
      if(is(b,op)&&b.length===3) fixed('왼쪽 결합',[op,[op,a,b[1]],b[2]])
    }
    if(mode===3)reassociate(t,root,fixed)
    return list
  }
  return {initial,atom,same,at,moves,holds,hasX,binary,indices,key,slot,associative,brackets,termPaths}
})()
if(typeof module!=='undefined') module.exports=Engine
