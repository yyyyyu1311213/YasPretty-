import { extractSpendingLimit } from './profileUtils.js'
import { deniesNetwork, deniesProducts, deniesVisual, deniesWeather, planEdit } from './dialogue-policy.js'

const unique = list => [...new Set(list)].slice(-12)
export function conditionChanges(text, previous = {}) {
  const changes = {}
  const clear = []
  if (deniesNetwork(text)) changes.networkDenied=true
  else if (/允许联网|可以联网/.test(text)) changes.networkDenied=false
  if (deniesWeather(text)) changes.weatherDenied=true
  else if (/允许查天气|可以查天气/.test(text)) changes.weatherDenied=false
  if (deniesVisual(text) || /其实我更想要.{0,8}眉|不是.{0,6}眉.{0,6}按我说/.test(text)) changes.visualDenied=true
  if (deniesProducts(text)) changes.productsDenied=true
  else if (/推荐|想买/.test(text)) changes.productsDenied=false
  if (/什么是|是什么意思|为什么有人|假如|假设/.test(text)) return {changes,clear}
  if (/品牌不限|不限品牌/.test(text)) clear.push('brands')
  const whole=text.match(/(?:整套|全套)(?:总)?预算\s*(?:为|是)?\s*(\d+(?:\.\d{1,2})?)/)
  const base = text.match(/底妆(?:单件|单品)?(?:预算|不要超过|不超过|最多)\s*(\d+(?:\.\d{1,2})?)/)
  const limit = whole ? Number(whole[1]) : extractSpendingLimit(base ? text.replace(base[0],'') : text)
  if (/预算(?:没有限制|不限|不限制|无上限)|取消预算/.test(text)) {
    clear.push('budget','itemBudget','baseBudget','totalBudget','zeroBudget')
    changes.budgetCleared=true
  } else if (limit!==undefined) {
    changes.budget=limit
    changes.zeroBudget=limit===0
    clear.push('budgetCleared')
    if (/整套|全套/.test(text) || previous.totalBudget!==undefined && !/单件|单品/.test(text)) changes.totalBudget=limit
    const item=(base ? text.replace(base[0],'') : text).match(/(?:单件|粉底液?|气垫|单品)(?:预算|不要超过|不超过|最多)\s*(\d+(?:\.\d{1,2})?)/)
    if(item) changes.itemBudget=Number(item[1])
  }
  if (base) changes.baseBudget=Number(base[1])
  const skin = [...text.matchAll(/混油皮|混干皮|干皮|油皮|敏感肌/g)].at(-1)
  if(skin && !/不是$/.test(text.slice(0,skin.index)) && !/不确定|不知道|可能|适合.*吗/.test(text)) changes.skin=skin[0]
  if (changes.skin) clear.push('skinCleared','skinSkipped','skinLabel','skinValues')
  if (/脸颊偏干|两颊偏干/.test(text)) changes.cheek='偏干'
  if (/T区.{0,4}出油/i.test(text)) changes.tZone='出油'
  if (/跳过肤质/.test(text)) {
    clear.push('skin','skinLabel','skinValues')
    changes.skinSkipped=true
  }
  const tone = text.match(/(?:我是|我的肤色是|我的色调是|色调改为)(冷调|暖调|中性调)/)
  if (tone) {
    changes.tone = tone[1]
    clear.push('toneCleared')
  }
  if (/想要自然一点/.test(text)) changes.finish='自然光泽'
  if (/清透|轻薄/.test(text)) changes.finish=text.match(/清透|轻薄/)[0]
  const excluded = /(?:不要|不想要|不喜欢|避开|不接受)(?:特别)?(哑光|半哑光|柔雾|水光|厚重|黏腻)/.exec(text)
  const released = /(?:不用避开|可以接受)(哑光|半哑光|柔雾|水光|厚重|黏腻)/.exec(text)
  if (excluded || released) {
    const value=(released||excluded)[1]
    changes.excludedFinishes=released?(previous.excludedFinishes||[]).filter(v=>v!==value):unique([...(previous.excludedFinishes||[]),value])
    if (!released && (!previous.finish || previous.finish===value)) clear.push('finish')
  }
  const ingredient=text.match(/(?:不含|不要|排除|避开|不能有)(酒精|乙醇|香精|香料|硅油|水杨酸|防腐剂|烟酰胺|视黄醇|矿物油)/)
  if(ingredient) changes.excludedIngredients=unique([...(previous.excludedIngredients||[]),ingredient[1]])
  const action=text.match(/(?:不要|不想|不接受|不用|不画|跳过|省略)(?:画|用)?(眼线|眼影|腮红|气垫|粉底液|散粉|底妆|唇妆|定妆|局部遮瑕|眉妆)/)
  if(action) changes.rejectedActions=unique([...(previous.rejectedActions||[]),action[1]])
  const allow=text.match(/(?:现在想画|取消排除)(眼线|眼影|腮红|气垫)|(?:现在)?(眼线|眼影|腮红|气垫)也可以/)
  if(allow) changes.rejectedActions=(previous.rejectedActions||[]).filter(v=>v!==(allow[1]||allow[2]))
  const time=text.match(/(\d+|十五|十|五)分钟/)
  if(time) changes.minutes=Number(time[1])||({十五:15,十:10,五:5})[time[1]]
  const wear=text.match(/(\d+)(?:个)?小时/)
  if(wear) changes.wearHours=Math.min(24,Number(wear[1]))
  if(/新手/.test(text)) changes.skill='新手'
  if(/持妆/.test(text)) changes.longWear=true
  if(/早上|上午|下午|晚上/.test(text)) changes.period=text.match(/早上|上午|下午|晚上/)[0]
  if(/黑色|棕色|裸色|豆沙色|橘色/.test(text)) changes.color=text.match(/黑色|棕色|裸色|豆沙色|橘色/)[0]
  const form=text.match(/眉笔|眉粉|眼线胶笔|眼线液|遮瑕膏|遮瑕液|唇釉|唇泥|修容笔|修容盘/)
  if(form) changes.form=form[0]
  else if(/换成|改成|改为/.test(text)&&/粉底|气垫|散粉|遮瑕|眼影|腮红/.test(text)) clear.push('form','color')
  if (planEdit(text)) {
    const target=text.match(/(?:只改|只调整)(眼妆|眉毛|眼影|底妆|腮红)/)?.[1] || text.match(/眼影|眼线|唇色|腮红|眉毛|底妆|第[一二三四五六七1-7]个?步(?:骤)?/)?.[0]
    if(target) changes.targetStep=target
    if(/别改底妆/.test(text)) changes.preserveStep='底妆'
  }
  return {changes,clear}
}
export function applyChanges(target,{changes,clear}) {
  Object.assign(target,changes)
  for(const key of clear) delete target[key]
  return target
}
export function allowedByTask(product,conditions) {
  if(conditions.brands?.length && !conditions.brands.includes(product.brand)) return false
  if(conditions.zeroBudget || conditions.productsDenied || conditions.excludedIngredients?.length) return false
  if(conditions.itemBudget!==undefined && (!Number.isFinite(product.price)||product.price>conditions.itemBudget)) return false
  if(conditions.excludedFinishes?.some(v=>[product.name,product.texture,product.finish].some(x=>x?.includes(v)))) return false
  return !conditions.rejectedActions?.includes(product.category)
}
