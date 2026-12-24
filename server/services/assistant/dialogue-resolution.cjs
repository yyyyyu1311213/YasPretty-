const { outsideScope, changesCatalog, planEdit, deniesVisual } = require('../../../src/features/assistant/dialogue-policy.js')
const { isKnownWeatherCity } = require('../../providers/external-provider.cjs')

function effectiveText(text) {
  return text.replace(/(?:不(?:要|用|必|想|需要)|别|禁止)(?:再)?(?:联网)?(?:查询?|看|参考|搜|考虑|获取)(?:一下)?(?:今天的?)?天气了?[，,；;。 ]*/g,'')
    .replace(/(?:不(?:要|用|必|想|需要)|别|禁止)(?:再)?(?:联网|上网|搜索|检索|搜|查网络|调用外部)(?:了)?[，,；;。 ]*/g,'')
    .replace(/^(?:不推荐产品了|我不想听产品推荐)[，,]/,'')
    .trim()
}
function contextualIntent(text, state) {
  if(state?.goal?.intent==='catalog_recommendation' && /^(?:同条件)?换成(?:气垫|粉底液?)|^给我[两二2]款比较|^只留最符合要求的一款/.test(text))return 'catalog_recommendation'
  if (outsideScope(text)) return 'off_topic'
  if (/^(?:你能(?:做|帮我)|这个网站怎么用|我不知道从哪里开始|小Y能)/i.test(text)) return 'greeting_help'
  if (/化妆品.{0,8}召回|召回.{0,8}化妆品/.test(text)) return 'external_research'
  if (planEdit(text) || state?.dialogue?.planSteps?.length && /^(?:预算|只改|其他地方|第[一二三四五六七1-7]个?步骤|刚才的方案|我只有.*分钟)/.test(text)) return 'plan_adjustment'
  if (/整套.{0,12}妆|全套妆|快手妆|设计.{0,14}妆|完成全妆|参加婚礼.{0,12}妆/.test(text)) return 'makeup_plan'
  if (/照片.*(?:测肤色|偏暖|测色|可靠吗|准确)/.test(text)) return 'beauty_knowledge'
  if (/^这(?:款|个).*怎么(?:涂|用)/.test(text)) return 'beauty_knowledge'
  if (/快速化妆|化妆基础|奶油肌.*意思|妆效和质地|遮瑕顺序|睫毛夹怎么用|新手.{0,8}哪一步|鼻子.{0,10}修饰|鼻头.{0,10}擦掉|眼皮.{0,10}黑线|嘴上.{0,10}起屑|化妆刷.*洗|遮瑕.{0,8}哪一步/.test(text)) return 'beauty_knowledge'
  if (/脸颊.{0,8}一块一块|精神点.{0,6}浓|先买点啥/.test(text)) return 'clarification'
  if (/哪家公司生产|(?:另一个|其他|另外一个)版本.{0,10}(?:规格|备案|吗|$)/.test(text) && !/最新|近期|改版/.test(text)) return 'product_fact'
  if (/第.款.*包装/.test(text)) return 'product_fact'
  if (/(?:对比|比较|区别|一样吗|哪一款更)/.test(text) && /前两|后两|这两|第一款|哪一款更/.test(text)) return 'product_comparison'
  if (state?.goal?.intent==='catalog_recommendation' && changesCatalog(text) && !/查|天气|成分|怎么用|哪家|教程|购买链接|最新/.test(text)) return 'catalog_recommendation'
  if (/(?:^选|给.{0,9}选|想买|有没有适合).{0,12}(?:腮红|眼线|粉底|气垫|眉笔)|以内的.{0,6}有哪些/.test(text) && !/还是|怎么|教程|比较|对比|成分|最新|规格/.test(text)) return 'catalog_recommendation'
}
const rewrite = [
  [/奶油肌.*意思/,'奶油肌 妆效和质地'],
  [/快手妆/,'快速化妆'],
  [/教我画眉毛/,'眉毛怎么画'],
  [/遮瑕.{0,6}哪一步/,'遮瑕顺序'],
  [/睫毛怎么夹/,'睫毛夹怎么用'],
  [/新手.{0,8}哪一步/, '化妆基础'],
  [/鼻子.{0,10}修饰/, '鼻翼修容教程'],
  [/鼻头.{0,10}擦掉/, '鼻翼脱妆怎么补妆'],
  [/眼皮.{0,10}黑线/,'眼线晕染怎么办'],
  [/嘴上.{0,10}起屑/,'口红起皮怎么涂'],
  [/^其实我更想要自然眉/,'自然眉毛怎么画'],
]
function resolveTurn(text, prepared) {
  const {taskState:state,act,resume,noWeather,localOnly}=prepared
  const d=state?.dialogue
  const result={query:effectiveText(text)}
  if (prepared.subject==='unknown') return {control:'这是为你自己选，还是为其他人选？'}
  if (state?.status==='paused' && !resume && /继续|再说|详细|下一步/.test(text)) return {control:'要恢复哪项任务？请说出想继续的主题。'}
  if (outsideScope(text)) return {query:text,direct:true}
  if (prepared.restart) return {control:'已重新开始。想先解决哪个美妆问题？'}
  if (act==='pause') return {control:'好的，已暂停。可以问新问题，或说“回到刚才的任务”。'}
  if (act==='cancel'||act==='reject') return {control:'已取消当前选择。你想改哪一项？'}
  if (act==='confirm' && (!state?.pending || state.continuation?.question)) return {control:'你想确认哪一项？'}
  if (!result.query || deniesVisual(text) && !/推荐|怎么|如何|设计/.test(text)) return {control:'好的，已按你的要求停用相关参考。你可以直接说新的需求。'}
  if (localOnly && /最新|实时|今天.*价格|召回|在售|促销/.test(text) || (noWeather||localOnly) && /天气|下雨|气温/.test(result.query))
    return {control:'已按要求跳过外部查询，无法核实实时信息。可以继续询问站内资料。'}
  if (/^(?:还是)?给我自己推荐|^(?:现在)?给.{0,6}选[吧。！!]*$|不是给我自己用|这些是我.{0,6}的情况|她的情况和我不一样|我帮她问/.test(text)) return {control:'这次想选什么品类？我会单独使用这次提供的条件。'}
  if (/脸颊.{0,8}一块一块/.test(text)) return {control:'你说的是上妆后粉底斑驳，还是素颜时的情况？'}
  if (/精神点.{0,6}浓|先买点啥/.test(text)) return {control:'你想先学自然妆的步骤，还是先选一件产品？'}
  if (resume && /刚才那个/.test(text) && state?.goal?.intent && state.suspended) return {control:'你想继续哪项任务？可以直接说推荐、教程或妆容方案。'}
  if (resume && state?.goal?.intent==='makeup_plan') return {query:'设计'+(state.conditions.scene||'日常')+'妆',direct:true}
  if (planEdit(text) || contextualIntent(text,state)==='plan_adjustment') return {query:text,direct:true}
  if (prepared.subject==='other' && /推荐|想买/.test(text) && (state?.conditions?.skin || /干皮|油皮/.test(text))) return {query:text,direct:true}
  const activeWeather=d?.city && ['external_question','external_research'].includes(state.goal?.intent) && state.status==='active'
  if (activeWeather && !noWeather && !localOnly) {
    const city=text.match(/^(?:那|换成|刚才是.+现在换成)([\p{Script=Han}]{2,8})呢?[？?。]*$/u)?.[1]?.replace(/呢$/,'')
    if (city && isKnownWeatherCity(city) || /^(?:今天|明天|后天|下午|上午|晚上)(?:呢|会下雨吗|的天气呢)[？?。]*$/.test(text)) {
      return {query:(city && isKnownWeatherCity(city)?city:d.city)+(text.match(/今天|明天|后天/)?.[0]||d.day||'今天')+'天气'+(/下雨/.test(text)?'会下雨吗':'如何'),direct:true}
    }
  }
  const option=text.match(/^(?:我选)?第([一二三四五六1-6])个[。！!]*$/)?.[1]
  if (option && state?.continuation?.question) {
    const choice=state.continuation.question.options[(Number(option)||'零一二三四五六'.indexOf(option))-1]
    return choice ? {query:choice.value} : {control:'没有这个选项，请按当前问题选择。'}
  }
  if (state?.goal?.intent==='catalog_recommendation') {
    if (/^(?:同条件)?换成(?:气垫|粉底液?)/.test(text)) return {query:'推荐'+text.replace(/^(?:同条件)?换成/,''),direct:true}
    if (/^给我[两二2]款比较/.test(text))return {query:'推荐两款'+(state.goal.category||'粉底液'),direct:true}
    if (resume && /推荐/.test(text) && /预算|改成|换成/.test(text)) return {query:text.replace(/^.*?推荐[，,]?/,'继续推荐，'),direct:true}
    if (state.pending && /^(?:她是|他是).*(?:干皮|油皮)/.test(text)) return {query:'推荐'+state.goal.category+'，'+text,direct:true}
    if (!state.continuation?.question && changesCatalog(text) && !/推荐|想选|想买|问|帮朋友/.test(text)) return {query:text,direct:true}
  }
  if (/^(?:给|为).{0,8}选(?:粉底|气垫)/.test(text)) return {query:text.replace('选','推荐')}
  if (/^(?:她|他)是.*皮/.test(text) && !state?.goal?.category) return {control:'已记下这次的肤质。想选什么品类？'}
  if (/^(?:直接回答|我只有.{1,4}分钟|哪些步骤可以简化)/.test(text) && (state?.goal?.intent==='beauty_knowledge'||state?.continuation?.beginnerContext) && !state?.continuation?.question)
    return {query:/分钟|简化/.test(text)?'快速化妆 '+(text.match(/(?:十|五|\d+)分钟/)?.[0]||(state.conditions.minutes ? state.conditions.minutes+'分钟' : '')):'日常妆教程',direct:true}
  if (activeWeather && /这种天气|这个天气/.test(text) && /底妆|妆容/.test(text) && !noWeather && !localOnly) return {query:d.city+d.day+'天气，'+text,direct:true}
  if (d?.topic==='眼影' && act==='next_step' && /^(?:然后呢|下一步呢|接下来呢)/.test(text)
      && state.progress?.completed?.includes('eye-color')) return {query:'眼影外眼角怎么晕染',direct:true,withinTutorial:true}
  if (d?.topic && act==='next_step' && /^(?:然后呢|下一步呢|接下来呢)/.test(text) && state.progress?.completed?.includes('after-eyes')) return {query:'腮红怎么画',direct:true}
  if (d?.topic && act==='next_step' && /^然后呢/.test(text) && /眼影|眼线/.test(d.topic)) return {query:'眼妆眉毛画完了还可以画什么',direct:true}
  if (d?.topic && !state?.continuation && ['elaborate','simplify','follow_up'].includes(act) && !/再帮我选|再展开说说|把步骤说清楚|继续给我|风格/.test(text)) {
    const topic=d.topic
    if (topic==='眼影' && /颜色|先用/.test(text)) return {query:'眼影浅色怎么画',direct:true}
    if (/画歪|失败|晕染脏/.test(text)) return {query:topic+(/眼线/.test(topic)?'画歪怎么补救':'晕染脏了怎么办'),direct:true}
    const topicQuery={遮瑕:'遮瑕顺序',睫毛:'睫毛夹怎么用',妆前:'妆前怎么保湿',试色:'粉底怎么试色',黑眼圈:'黑眼圈怎么遮瑕',化妆:'化妆基础'}[topic]
    if(topicQuery) return {query:topicQuery,direct:true}
    return {query:topic+(/刷|粉扑/.test(topic)?'怎么清洗':topic==='眼影'?'怎么晕染':/粉底|口红/.test(topic)?'怎么涂':'怎么画')+' '+text,direct:true}
  }
  const match=rewrite.find(([pattern])=>pattern.test(result.query))
  return match && !/推荐|预算|；|不要|只教/.test(result.query)?{query:match[1],direct:true}:result
}
module.exports={contextualIntent,resolveTurn,effectiveText}
