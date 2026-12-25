const { moneyCents } = require('../../src/features/recommendation/engine.js')
const MAX_NODES=100000
function chooseCombination(groups, budget, {locked={},maxNodes=MAX_NODES}={}) {
  let best=null,nodes=0,truncated=false
  const better=x=>!best || x.coverage>best.coverage || x.coverage===best.coverage && (x.priority>best.priority || x.priority===best.priority && (x.score>best.score || x.score===best.score && (x.personal>best.personal || x.personal===best.personal && (x.cost<best.cost || x.cost===best.cost && JSON.stringify(x.ids)<JSON.stringify(best.ids)))))
  // Retain both traversal orders and the original node cap. Only winning paths need copies.
  function search(order) {
    const levels=order.map(group=>{
      const fixed=Object.hasOwn(locked,group.id)
      const values=group.candidates.filter(item=>!fixed || item.product.id===locked[group.id])
      if(!fixed || locked[group.id]===null)values.push(null)
      return values.map(item=>({
        id:item?.product.id || null, price:item ? moneyCents(item.product.price) : 0,
        priority:item ? group.priority||0 : 0, score:item?.evidence?.score??item?.score??0,
        personal:item?.evidence?.personalPreference??item?.personalPreference??0,
      }))
    })
    const ids={}, bought=[]
    function visit(index,cost,coverage,priority,score,personal) {
      if(nodes>=maxNodes){truncated=true;return}
      nodes++
      if(best && coverage+levels.length-index<best.coverage)return
      if(index===levels.length){
        const state={ids,cost,coverage,priority,score,personal}
        if(better(state))best={...state,ids:{...ids},bought:[...bought]}
        return
      }
      for(const item of levels[index]){
        if(item.price===null)continue
        const add=item.id && !bought.includes(item.id)
        const nextCost=cost+(add?item.price:0)
        if(budget!==null && nextCost>budget)continue
        ids[order[index].id]=item.id
        if(add)bought.push(item.id)
        visit(index+1,nextCost,coverage+(item.id?1:0),priority+item.priority,score+item.score,personal+item.personal)
        if(add)bought.pop()
        if(truncated)break
      }
    }
    visit(0,0,0,0,0,0)
  }
  search(groups.map(g=>({...g,candidates:[...g.candidates].sort((a,b)=>a.product.price-b.product.price || a.product.id.localeCompare(b.product.id))})))
  const seedNodes=nodes,seedTruncated=truncated
  nodes=0
  truncated=false
  search(groups)
  return { ...best,nodes:nodes+seedNodes,truncated:truncated||seedTruncated,algorithm:'bounded-enumeration.v1',maxNodes:maxNodes*2,feasible:!!best }
}
module.exports={chooseCombination,MAX_NODES}
