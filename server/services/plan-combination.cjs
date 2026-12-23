const { moneyCents } = require('../../src/features/recommendation/engine.js')
const MAX_NODES=100000
function chooseCombination(groups, budget, {locked={},maxNodes=MAX_NODES}={}) {
  let best=null,nodes=0,truncated=false
  const better=x=>!best || x.coverage>best.coverage || x.coverage===best.coverage && (x.priority>best.priority || x.priority===best.priority && (x.score>best.score || x.score===best.score && (x.personal>best.personal || x.personal===best.personal && (x.cost<best.cost || x.cost===best.cost && JSON.stringify(x.ids)<JSON.stringify(best.ids)))))
  const visit=(index,state)=>{
    if(nodes>=maxNodes){truncated=true;return}
    nodes++
    if(index===groups.length){if(better(state))best=state;return}
    if(best && state.coverage+groups.length-index<best.coverage)return
    const group=groups[index]
    const values=Object.hasOwn(locked,group.id)?group.candidates.filter(x=>x.product.id===locked[group.id]):[...group.candidates,null]
    if(Object.hasOwn(locked,group.id)&&locked[group.id]===null)values.push(null)
    for(const item of values){
      const id=item?.product.id,price=id?moneyCents(item.product.price):0
      if(price===null)continue
      const extra=id&&!state.bought.includes(id)?price:0,cost=state.cost+extra
      if(budget!==null && cost>budget)continue
      visit(index+1,{ids:{...state.ids,[group.id]:id||null},bought:id?[...new Set([...state.bought,id])]:state.bought,cost,
        coverage:state.coverage+(id?1:0),priority:state.priority+(id?(group.priority||0):0),score:state.score+(item?.evidence?.score??item?.score??0),personal:state.personal+(item?.evidence?.personalPreference??item?.personalPreference??0)})
      if(truncated)break
    }
  }
  // A cheap complete seed protects coverage when the bounded traversal terminates.
  const cheap=groups.map(g=>({...g,candidates:[...g.candidates].sort((a,b)=>a.product.price-b.product.price || a.product.id.localeCompare(b.product.id))}))
  const original=groups
  groups=cheap;visit(0,{ids:{},bought:[],cost:0,coverage:0,priority:0,score:0,personal:0})
  const seedNodes=nodes,seedTruncated=truncated;nodes=0;truncated=false;groups=original
  visit(0,{ids:{},bought:[],cost:0,coverage:0,priority:0,score:0,personal:0})
  return { ...best,nodes:nodes+seedNodes,truncated:truncated||seedTruncated,algorithm:'bounded-enumeration.v1',maxNodes:maxNodes*2,feasible:!!best }
}
module.exports={chooseCombination,MAX_NODES}
