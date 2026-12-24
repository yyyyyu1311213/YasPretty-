// Shared by the browser fallback and the server. No transport or provider access.
export const outsideScope = text => /证券|汇率|债券|股市|房租|股票|股价|房价|足球|比分|写.{0,10}(?:代码|程序)|python|javascript|基金净值|比特币|彩票|机票价格|黄金价格/i.test(text)
export const restartRequested = text => /^(?:请)?(?:重新开始|重开对话|清空对话)[吧。！!]*$/.test(text)
export const pauseRequested = text => /^(?:先不聊这个|先不说这个|暂停(?:一下|任务)?)[。！!]*$/.test(text)
export const endRequested = text => /结束(?:这个)?(?:任务|流程|教程)|不用继续了|到这里就好|^(?:结束|取消任务|不要继续(?:刚才的)?推荐了)[。！!]*$/.test(text)
export const resumeRequested = text => /回到刚才|继续刚才|恢复(?:推荐|任务|方案)/.test(text)
export const deniesWeather = text => /(?:不(?:要|用|必|想|需要)|别|禁止)(?:再)?(?:联网)?(?:查询?|看|参考|搜|考虑|获取)(?:一下)?(?:今天的?)?天气/.test(text)
export const deniesNetwork = text => /(?:不(?:要|用|必|想|需要)|别|禁止)(?:再)?(?:联网|上网|搜索|检索|搜|查网络|调用外部)|只(?:用|看|查|参考)站内/.test(text)
export const deniesVisual = text => /(?:不(?:要|用|想|再|需要|参考|使用|采用|看|考虑|依据|结合|按)|别|禁止).{0,8}(?:照片|视觉|分析结果)|按(?:照)?我说的来/.test(text)
export const deniesProducts = text => /(?:不(?:要|用|想|需要|想听)?|别)(?:再|给我)?(?:推荐(?:产品|商品)|产品推荐)|只教我/.test(text)
export const planEdit = text => /只替换(?:腮红|底妆|唇妆)|只把唇色|修改第[一二三四五六七1-7]步|把这套妆|只改唇色|上一个方案|刚才的.{0,6}部分|调整方案|减少步骤|增加步骤|替换产品|(?:眼影|眼线|唇色|腮红|眉毛|底妆|方案|第[一二三四五六七1-7]个?步).{0,9}(?:去掉|不想用|换成|简单一点|删掉)|(?:只改|只调整|去掉|删掉)(?:眼妆|眉毛|眼影|底妆|腮红)|其他地方保持不变/.test(text)
export const changesCatalog = text => /^(?:我说错|现在.{0,20}(?:可以|接受|不限)|不是|是.{1,6}皮才对|换成|换一款|改成|改为|调整为|控制在|预算|算了|场景|妆效|肤质|排除|不要|不考虑|不想要|我不|不用排除|取消排除|不再排除|继续推荐|再帮我选|直接给我建议|跳过肤质|(?:我)?(?:只)?想要|有没有更|(?:她|他|我)?是?(?:混干|混油|干皮|油皮|敏感肌))/.test(text)
  && !/教程|怎么|为什么|是什么意思|区别|查天气|联网|讲|对比|规格|去掉|不要推荐产品/.test(text)
export function resolveSubject(text, state) {
  const role = [...text.matchAll(/朋友|同事|家人|别人|妈妈|姐姐|妹妹|对象|爸爸|哥哥|弟弟|闺蜜/g)].at(-1)?.[0]
  const self = /^(?:还是|现在)?(?:说|换成)?我(?:自己|本人)|我自己(?:用|的|推荐)|换成我自己|给我自己|回到我自己|^(?:还是|现在)?给我推荐/.test(text)
  const previous = state?.subject
  const other = role || /^(?:她|他)(?:是|的|想|要|比较)|(?:给|帮|为)[她他]|不是给我自己/.test(text)
  const uncertain = /到底是给谁|不确定给谁|还没决定给谁/.test(text)
  const subject = uncertain ? 'unknown' : other ? 'other' : self ? 'self' : previous === 'other' ? 'other' : 'self'
  const previousRole=state?.dialogue?.role
  const changed = subject==='other' ? previous!=='other' || /另一个|换一个/.test(text)
    || Boolean(role && role!==previousRole) : previous==='other' || subject==='unknown' && previous!=='unknown' || previous==='unknown' && subject==='self'
  return {subject,role:subject==='other'?role||previousRole||'其他':'',changed}
}
// A clause beginning with an explicit self report owns its trailing conditions
// until another subject is named. Do not turn a personal aside into a friend's budget.
export function taskQueryForSubject(query, subject) {
  if (subject !== 'other') return query
  let personal = false
  return String(query).split(/[，,；;。]/).filter(clause => {
    if (/朋友|同事|家人|别人|妈妈|姐姐|妹妹|对象|爸爸|哥哥|弟弟|闺蜜|她|他|我们都/.test(clause)) personal = false
    else if (/我(?:自己|本人|是|的肤质|的皮肤|的预算|预算|的色调)/.test(clause) && /预算|皮|肌|出油|色调|偏好|喜欢|照片/.test(clause)) personal = true
    return !personal
  }).filter(Boolean).join('；') || '请确认服务对象'
}

export function dialogueAct(text,state) {
  if (restartRequested(text)) return 'restart'
  if (endRequested(text)) return 'end'
  if (pauseRequested(text)) return 'pause'
  if (resumeRequested(text)) return 'resume'
  if (resolveSubject(text,state).changed) return 'switch_subject'
  if (outsideScope(text) || /换个话题|不(?:说|讲).{1,6}了|只说/.test(text)) return 'switch_topic'
  if (deniesWeather(text)||deniesNetwork(text)||deniesVisual(text)||deniesProducts(text)) return 'exclude'
  if (/^(?:跳过|不知道|直接回答|直接给我建议|不用再问)/.test(text)) return 'skip'
  if (/^(取消|算了|不要了)[。！!]*$/.test(text)) return 'cancel'
  if (/^(?:确认|可以接受|可以|好的|是的)[。！!]*$/.test(text)) return 'confirm'
  if (/不是这个意思|^不(?:行|接受|要)[。！!]*$/.test(text)) return 'reject'
  if (/说错|才对|我不是|^不是|其实我|纠正/.test(text)) return 'correct'
  if (/不限|不用避开|不用排除|取消排除|不再排除|也可以|可以接受/.test(text)) return 'remove_constraint'
  if (/^(?:不要|排除|不考虑|我不喜欢|我不想要)/.test(text)) return 'exclude'
  if (planEdit(text)) return 'modify'
  if (/比较|对比|前两款|这两款|这两个版本|哪一款更/.test(text)) return 'compare'
  if (state?.pending && /^(?:我选)?第[一二三四五六1-6]个|^(?:她是|他是|油皮|干皮|混油|混干|skin-|route-|goal-)/.test(text)) return 'provide_slot'
  if (/第[一二三123](?:款|个)|它|这款|那款|上一个|刚才那个|最后一个|刚推荐/.test(text)) return 'refer'
  if (/然后呢|然后该|下一步|接下来|画完之后/.test(text)) return 'next_step'
  if (/详细|具体|展开|没听懂|举个例子/.test(text)) return 'elaborate'
  if (/简单一点|说人话|分步骤|总结一下|简化|新手应该|^我(?:完全)?是新手/.test(text)) return 'simplify'
  if (/^(?:再帮我选|为什么|还有吗|换一种|如果|这样做|有没有其他|应该先|有什么注意|这个是什么意思|晕染脏|明天呢|今天呢|后天呢|那.{2,6}呢|下午会)/.test(text)) return 'follow_up'
  if (/^(?:我只有|她是|他是|两百以内|自然一点)/.test(text)) return 'provide_slot'
  if (!state && /推荐|想买/.test(text)) return 'new_request'
  if (changesCatalog(text)) return 'modify'
  if (state?.goal?.intent==='catalog_recommendation' && /什么是|是什么意思/.test(text)) return 'switch_topic'
  return 'new_request'
}
