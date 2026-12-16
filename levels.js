'use strict'
const Levels = (function(E){
  const base = n => [['',0,'+',n-1],['1',2,'계산'],['2',2,'계산']]
  const split = (p,o,n)=>[p,1,o,n]
  const data = [
    ['덧셈의 시작',...base(5),split('1','+',2)],
    ['음수 만들기',...base(-2),split('1','−',3)],
    ['괄호 속 덧셈',...base(21),split('1','×',3),split('12','+',2)],
    ['양쪽의 균형',...base(12),split('1','×',3),split('2','+',5)],
    ['두 개의 괄호',...base(6),split('1','−',5),split('11','+',3),split('12','−',3)],
    ['곱셈의 분배',...base(15),split('1','×',3),split('12','+',2),['1',1,'오른쪽 분배']],
    ['분수로 나누기',...base(2),split('1','÷',3),split('11','+',2),['1',1,'분자 분배']],
    ['같은 크기의 분수',...base(2),['',0,'÷',3],['1',1,'정수 통분',4]],
    ['공통인수',...base(3),['',0,'÷',5],['1',1,'공통인수 추가',2]],
    ['분수의 곱',...base(8),['',0,'÷',15],split('11','×',2),split('12','×',3),['1',1,'두 분수로 분할']],
    ['결합의 방향', ...base(6),split('1','+',3),split('11','+',1),split('2','+',1),split('22','+',2)],
    ['분수의 차',...base(1),split('1','÷',7),split('11','−',10),['1',1,'분자 분배'],split('2','÷',3)]
  ]
  return data.map(([name,...steps])=>{
    let e=E.initial
    const guide=steps.map(([p,mode,id,n])=>{
      const m=E.moves(e,p,mode).find(x=>x.symbol===id||x.title===id)
      const before=e
      e=m.run(n)
      return {before,after:e,p,mode,m,n}
    })
    return {name,guide,target:e}
  })
})(typeof module!=='undefined'?require('./engine'):Engine)
if(typeof module!=='undefined') module.exports=Levels
