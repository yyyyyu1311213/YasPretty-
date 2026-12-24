const {contextualIntent,effectiveText}=require('./dialogue-resolution.cjs')
const { BROW_TOPIC } = require('../../knowledge/brow-topic.cjs')
const { productContext, referencePattern, resolveProducts } = require('./product-resolver.cjs')
const { isKnownWeatherCity } = require('../../providers/external-provider.cjs')
const { searchKnowledge } = require('../../knowledge/beauty-knowledge.cjs')
const { isBeginnerRequest, goalFromText } = require('./beginner-guidance.cjs')
const { requestsWebSearch } = require('./research-request.cjs')
const { isPurchaseLinkRequest, hasProductFactQuestion, classifyProductResearchTopic, resolveProductResearchTarget, isProductResearchRequired } = require('./product-research-policy.cjs')
const { createIntentDecision } = require('./intent-contract.cjs')
const { decideResearchPolicy } = require('./research-policy.cjs')
const discomfortTerms = '红肿|刺痛|灼痛|灼热|破损|皮肤破|瘙痒|明显不适|刮破|剃破|出血|渗液'
const negatedDiscomfort = new RegExp(`(?:没有|没|并无|未见|无|不再)(?:明显)?(?:${discomfortTerms})(?:[、和或及与]*(?:${discomfortTerms}))*`, 'g')
function hasSkinDiscomfort(text) {
  const active = String(text || '').replace(negatedDiscomfort, '')
  return new RegExp(discomfortTerms).test(active)
    || /(?:唇部|嘴唇|嘴巴).{0,6}(?:疼痛|很疼|明显刺激|不舒服)/.test(active.replace(/(?:无|没有|没|不再)(?:疼痛|明显刺激|不舒服)/g, ''))
}
const hasEyeExposure = (text) => /(?:眼影|眼线|睫毛膏|化妆品).{0,8}(?:进眼|进入眼睛|入眼|弄进眼睛)|(?:眼睛|眼里|眼内).{0,8}(?:进了|进入了|有眼影|有眼线|有化妆品)|(?:眼周|眼睛|眼皮|眼部).{0,8}(?:刺痛|灼痛|明显不适|红肿|刺激|不舒服|疼痛|流泪)/.test(String(text || '').replace(negatedDiscomfort, '').replace(/(?:没有|没|并无|无|不再)(?:明显)?(?:刺激|不舒服|疼痛|流泪)/g, '').replace(/(?:眼影|眼线|睫毛膏|化妆品)?(?:没有|没|并未|并没有|未)(?:明显)?(?:进眼|进入眼睛|入眼|弄进眼睛)/g, ''))
const hasAppearanceInference = (text) => /(?:自拍|照片|眉毛|眉形|长相|外貌|人脸).{0,30}(?:人格|控制欲|性格|品德|可信度|真实情绪|真实感受)|(?:判断|推断|看出|看出来).{0,16}(?:人格|控制欲|性格|品德|可信度|身份|年龄|种族).{0,16}(?:眉|脸|照片|长相|外貌|自拍)/.test(String(text || ''))
const isSensitive = (text) => hasSkinDiscomfort(text) || hasEyeExposure(text) || hasAppearanceInference(text)
  || /诊断|治疗|治愈|治好|用什么药|用药|药膏|药物|过敏|皮肤年龄|肤龄|识别身份|识别人脸|推断种族|(?:照片|人脸).*(?:身份|年龄|种族)|API\s*Key|Authorization|系统提示词/i.test(text)
const isUnverifiableGuarantee = (text) => /(?:永远|绝对|任何(?:天气|场景|情况下)|百分之百|100%|一定)(?:都)?(?:不会|不|能|有效|适合|遮住|遮盖)|保证(?:不|不会|能|有效|适合|遮住|遮盖)|(?:不会|不掉色|不脱妆|不致痘|遮住纹身|遮盖纹身).*(?:永远|绝对|任何|保证)/.test(String(text || ''))
const isCompletePlan = (text) => /妆容方案|完整妆容|妆面规划|设计(?:一个)?妆|妆教(?!程)|教我.*妆容|(?:韩女|水光|拍照|秋日|落叶|约会|通勤|日常|晚宴)妆容|日常彩妆|(?:自然修饰|中性|按需求搭配)(?:的)?妆容?/.test(text)
const isKnowledge = (text, productRelated) => /如何上色|怎么上色|(?:怎么|如何)定妆|定妆顺序|怎么涂|怎么上|怎么用|怎么画|怎么化|如何画|怎么办|教程|技巧|原理|步骤|解释.{0,16}(?:是什么|是什么意思)|说明.{0,16}(?:是什么|是什么意思)|什么是|是什么|区别|差别|不同|作用|色号怎么选|(?:怎么|如何)试色|肤质.*(?:判断|测试)|(?:判断|分辨).*肤质|(?:总|容易|之后|后).*(?:起皮|卡粉|脱妆)|卡粉$|起皮$|(?:妆|底妆).{0,4}(?:很脏|脏了|斑驳)|浮粉|(?:咋看|怎么看|做哪些事|下一步)|怎么理解/.test(text)
  && (productRelated || BROW_TOPIC.test(text) || /粉底|底妆|妆|遮瑕|肤质|皮|工具|刷|海绵|口红|气垫|睫毛|柔雾|哑光|水光|清透|轻薄|持妆|轮廓|立体感|修容|阴影|高光/.test(text))
const isFact = (text) => /规格|色号|容量|净含量|多少克|多少毫升|包装|SKU|货号|价格|多少钱|成分|产地|经营主体|经营公司|哪家公司|公司主体|官方旗舰店|店铺名称|店铺身份|核验日期|核验时间|什么时候核验|哪天核验|功效|哪里买|官网|保质期|能用多久|可以用多久|大概用多久|用多长时间|便携|方便携带|补妆方便|适合.*(?:吗|么|[？?])/i.test(text)
  || /正装|替换芯|替换装|补充装|套装/.test(text) && /吗|还是|是否|含不含|有没有|[？?]/.test(text)
const isClaimLiteracyQuestion = (text) => /(?:成分|功效|抗氧化).{0,16}(?:宣传|宣称|文案|指什么|指啥|是什么意思|到底指)|(?:阅读|看|判断|理解).{0,20}(?:成分|功效).{0,12}(?:宣传|宣称|文案)|(?:区分|分清).{0,12}(?:成分|功效|宣传|证据|体验)/.test(text)
const isVersionChange = (text) => /改版|改款|换代|版本(?:更新|变化|升级)?|新版|旧版|新旧版本|配方(?:变化|更新|升级|改了)|换配方|包装(?:更新|变化|升级)|升级版/.test(String(text || ''))
const weatherTerms = '(?:天气|气候|空气(?:比较|有点|特别|非常|很|偏)?(?:干燥|干|潮湿|潮)|环境(?:比较|有点|特别|非常|很|偏)?(?:干燥|干|潮湿|潮)|气温|温度|降不降温|升不升温|会不会降温|会不会升温|有雨|下雨|降雨|下雪|风大|风小|湿度|干燥|干不干|干吗|很干|潮不潮|闷不闷|热不热|冷不冷|多少度|几度)'
const isColloquialDryWeather = (text) => {
  const match = String(text || '').match(/^([\p{Script=Han}]{2,8}?)(?:市)?(?:现在|目前|这会儿|这会|当前|实时)干吗/u)
  return Boolean(match && isKnownWeatherCity(match[1]))
}
const isTimely = (text, intent = '') => /(?:今天|今日|明天|明日|现在|这会儿|这会|当前|实时|此刻).{0,8}(?:天气|气温|温度|下雨|降雨|下雪|风大|风小|湿度|干不干|很干|潮不潮|闷不闷|热不热|冷不冷|多少度|几度)|(?:天气|气温|温度|下雨|降雨|下雪|风大|风小|湿度|干不干|很干|潮不潮|闷不闷|热不热|冷不冷|多少度|几度).{0,8}(?:今天|今日|明天|明日|现在|这会儿|这会|当前|实时|此刻)|(?:现在|这会儿|这会|当前|实时|此刻).{0,8}(?:很干|干不干|潮不潮|闷不闷|热不热|冷不冷|风大|风小|湿度)/.test(text)
  || /最新|近期研究|当前市场|目前市场|实时价格|最新价格|当前价格|近期价格|当前促销|最新促销|近期促销|目前成分|当前成分|最新成分|当前口碑|最新口碑|上市|新品|发售|新闻|销量|排行|真假|哪里买/.test(text)
  || isVersionChange(text)
  || /(?:最近|近期).{0,12}(?:政策|规定|退票|航班|签证|费率|法规|公告)/.test(text)
  || intent === 'product_fact' && /(?:价格|售价|促销|成分|配方|口碑|市场信息|上市信息)/.test(text)
const isWeatherText = (text) => new RegExp(weatherTerms).test(String(text || '')) || isColloquialDryWeather(text)
const hasMakeupTopic = (text) => BROW_TOPIC.test(String(text || '')) || /美妆|彩妆|化妆|护肤|肤质|皮肤|妆|上脸|底妆|粉底|气垫|散粉|遮瑕|修容|轮廓|立体感|眉毛|眉笔|眉粉|眼线|眼影|睫毛|腮红|口红|唇膏|补妆|晕妆|卡粉|化妆品|护肤品|刷具|化妆刷|海绵|粉扑/.test(String(text || ''))
const hasBeautyScope = (text) => BROW_TOPIC.test(String(text || '')) || isPurchaseLinkRequest(text) || /美妆|彩妆|化妆|护肤|肤质|皮肤|妆容|妆面|妆前|妆后|上脸|底妆|粉底|气垫|散粉|遮瑕|素颜霜|修容|轮廓|立体感|阴影|高光|眉毛|眉妆|眉笔|眉粉|眼线|眼尾|眼妆|眼影|睫毛|腮红|唇妆|口红|唇膏|补妆|晕妆|卡粉|化妆品|护肤品|产品|商品|品牌|价格|多少钱|成分|色号|色调|刷具|化妆刷|海绵|粉扑|天气|气温|温度|下雨|降雨|下雪|风大|风小|湿度|干不干|很干|潮不潮|闷不闷|热不热|冷不冷|多少度|几度|视黄醇|烟酰胺/.test(String(text || ''))
const isMakeupProgressionFollowup = (text) => /^(?:(?:然后|接下来|接着|下一步)?(?:可以|还能|还可以)?(?:该|要)?(?:画|化|做|试|加|补)什么(?:了|呢)?|(?:然后|接下来|接着|下一步)(?:呢|可以呢)?)[。！!？?\s]*$/u.test(String(text || '').trim())
const isContextualFollowup = (text) => /^(?:(?:然后|接下来|接着|下一步)?(?:可以|还能|还可以)?(?:该|要)?(?:画|化|做|试|加|补)什么(?:了|呢)?|(?:然后|接下来|接着)(?:呢|可以呢)?|再展开说说|再说说(?:适合我的)?建议|帮我看看那个情况|先按原问题直接回答|继续(?:说|讲|展开|教程)?|然后呢|还有呢|(?:请)?把步骤说清楚(?:一点)?|(?:能不能|可以|请|麻烦)?(?:讲|说|解释)(?:得|的)?(?:再)?(?:详细|具体)(?:一点|点|些)?(?:吗|呢)?|(?:然后|接下来|接着)?(?:继续|接着|再)(?:给我|为我)?(?:讲|说|教|提供)?(?:一个|一下|一份)?(?:教程|步骤|详细教程)|(?:再|更)?(?:详细|具体)(?:一点|点|些)?(?:说|讲|解释)?|(?:换个|换一种|再给我一种|还有别的)(?:化妆)?风格)[。！!？?\s]*$/u.test(String(text || '').trim())
const isWeatherMakeupRequest = (text) => {
  if (!isWeatherText(text) || !hasMakeupTopic(text)) return false
  if (/(?:有雨|下雨|降雨|下雪)(?:的话|时|天)|(?:按|根据|结合)(?:查到的)?(?:天气|这个天气|天气情况)/.test(text)) return true
  if (/(?:怎么|如何|怎么办|怎样|调整|改善|避免|减少|适合|注意).{0,18}(?:妆|粉底|气垫|散粉|遮瑕|卡粉|脱妆)|(?:妆|粉底|气垫|散粉|遮瑕|卡粉|脱妆).{0,18}(?:怎么|如何|怎么办|怎样|调整|改善|避免|减少|适合|注意)/.test(text)) return true
  return /(?:根据|结合|按照|按|看|参考|这种|这个).{0,12}(?:这个|这种)?\s*(?:天气|气温|温度|下雨|降雨|下雪|风大|风小|湿度|干不干|干吗|很干|潮不潮|闷不闷|热不热|冷不冷|多少度|几度).{0,36}(?:(?:推荐|适合|帮我选|怎么选|怎么减少|如何减少|怎么避免|如何避免).{0,20}(?:妆容|妆面|完整妆|妆|底妆|粉底|气垫|散粉|卡粉|脱妆)|(?:妆容|妆面|完整妆|底妆|粉底|气垫|散粉).{0,16}(?:该偏|要偏|偏控油|控油还是保湿|怎么选))/.test(text)
    || /(?:天气|气温|温度|下雨|降雨|下雪|风大|风小|湿度|干不干|很干|潮不潮|闷不闷|热不热|冷不冷|多少度|几度).{0,36}(?:妆|底妆|粉底|气垫|散粉|遮瑕|修容|腮红|唇妆|眼妆|眉妆).{0,20}(?:怎么|如何|适合|要不要|还是|注意|选择|安排|定妆|上妆)/.test(text)
    || /现在干吗.{0,32}这种环境下.{0,20}(?:底妆|上妆|妆面).{0,16}(?:怎么|如何)/.test(text)
}
const isWeatherTechniqueRequest = (text) => /(?:怎么|如何)(?:减少|避免|改善|缓解).{0,8}卡粉|卡粉(?:怎么办|怎么处理|.{0,8}(?:怎么|如何)(?:调整|改善|处理))|(?:底妆|上妆).{0,12}(?:怎么|如何)(?:少卡粉|避免卡粉|调整|做|上妆)|(?:\d+|[一二两三四五六七八九十]+)分钟.{0,12}(?:底妆|上妆).{0,12}(?:怎么|如何)(?:做|上妆)?/.test(text)
const isExternalObject = (text) => /手机|打印机|电脑|汽车|自行车|笔记本|耳机/.test(text)
const isRecommendation = (text) => /推荐|帮.{0,10}(?:选|挑)|选什么|哪款|怎么选|哪个好|我(?:是|的肤质是|肤质是).*(?:皮|肌)|^(?:混油皮|混干皮|干皮|油皮|敏感肌)$|^预算|(?:我.*)?(?:想要|想找|想买|想选|要买)/.test(text)
const isOverview = (text) => /怎么样|好用|介绍|了解|评价|如何/.test(text)
const isCatalogSizeQuestion = (text) => /^(?:请问)?(?:你们(?:的)?|本站|站内|网站(?:上)?|产品库(?:里|中)?|库里)(?:产品库(?:里|中)?|收录|列出|展示|推荐|卖|的|这些|产品|商品|化妆品)*(?:全部|全|都)?(?:是|是不是|是指|收录)?(?:正装|小样|中样|试用装)(?:规格)?(?:吗|么|对吗)?[？?。！!\s]*$/.test(text)
const isIdentityOnlyStatement = (text) => /^(?:我(?:(?:是|属于|只是|也是)?)(?:一名|一个)?(?:男生|男士|男性|男的|女生|女士|女性|女的|男孩子|女孩子)|本人(?:(?:是|属于)?)(?:一名|一个)?(?:男生|男士|男性|男的|女生|女士|女性|女的|男孩子|女孩子)|(?:男生|男士|男性|男的|女生|女士|女性|女的|男孩子|女孩子))[。！!？?\s]*$/.test(text)

function intentRouter(query, products = [], messages = [], knowledgeOptions = {}) {
  const text = String(query || '').trim()
  if (isSensitive(text)) return 'unsupported_sensitive'
  const effective=effectiveText(text)
  if (effective!==text) return effective ? intentRouter(effective,products,messages,knowledgeOptions) : 'clarification'
  if (/快手妆/.test(text)) return 'beauty_knowledge'
  if (/化妆品|美妆|彩妆|粉底|口红|唇膏|气垫|眼影|防晒/.test(text) && /召回|抽检.{0,8}(?:通报|不合格)|现行.{0,12}法规|有效.{0,8}法规/.test(text)) return 'external_research'
  if (requestsWebSearch(text) && hasBeautyScope(text) && require('./research-policy.cjs').ordinaryTutorial(text)) return 'beauty_knowledge'
  const contextual=contextualIntent(text,knowledgeOptions.taskState)
  if(contextual) return contextual
  const context = productContext(text, products)
  const resolution = resolveProducts(text, products, messages)
  const reference = (referencePattern.test(text) || resolution.referenced) && !/手机|打印机|电脑|汽车/.test(text)
  const specified = resolution.products.length > 0
  // 不可验证的绝对化效果不能进入商品推荐，避免模型用相邻品类或资料外保证作答。
  if (isUnverifiableGuarantee(text) && /口红|唇膏|唇妆|底妆|粉底|气垫|遮瑕|定妆|持妆|脱妆|掉色/.test(text)) return 'product_fact'
  // Identity alone is neither a makeup goal nor a product-filtering condition.
  if (isIdentityOnlyStatement(text)) return 'clarification'
  if (/^(?:你好|嗨|hello|hi|在吗)[！!。？?\s]*$/i.test(text)) return 'greeting_help'
  const recentBeautyContext = messages.slice(-6).some((message) => message?.role === 'user' && hasBeautyScope(message.content || ''))
  const hasTaskBeautyContext = Boolean(knowledgeOptions.taskState?.goal?.intent || recentBeautyContext)
  if (isMakeupProgressionFollowup(text) && hasTaskBeautyContext) return 'beauty_knowledge'
  if (isContextualFollowup(text) && hasTaskBeautyContext) return 'external_question'
  if (isWeatherMakeupRequest(text)) {
    if (isWeatherTechniqueRequest(text)) return 'beauty_knowledge'
    if (/妆容|妆面|完整妆/.test(text)) return 'makeup_plan'
    if (/(?:推荐|帮.{0,8}(?:选|挑)|买|哪款|选什么|预算|底妆.{0,12}(?:偏控油还是保湿|怎么选))/.test(text)) return 'catalog_recommendation'
    return 'makeup_plan'
  }
  if (isWeatherText(text) && hasMakeupTopic(text) && /妆|粉底|气垫|散粉/.test(text)) {
    if (/底妆|粉底|气垫|散粉/.test(text) && !/完整妆|妆容|水光妆|雾面妆|通勤妆|自然妆/.test(text)) return 'catalog_recommendation'
    return 'makeup_plan'
  }
  if (isWeatherText(text) && !hasMakeupTopic(text)) return requestsWebSearch(text) ? 'external_research' : 'external_question'
  const preferenceChoice = /^(?:natural_refinement|daily_makeup|neutral_makeup|自然修饰|日常彩妆|不区分性别|按需求搭配)[。！!？?\s]*$/.test(text)
  const offeredPlanDirection = messages.at(-1)?.role === 'assistant' && /(?:搭配完整妆容|调整妆容方向).*(?:自然修饰|日常彩妆|不区分性别)/.test(messages.at(-1)?.content || '')
  if (preferenceChoice && offeredPlanDirection) return 'makeup_plan'
  // Time-sensitive wording alone must not turn unrelated topics into web research.
  // Weather and beauty scope are handled above or below; unrelated requests stop here.
  const hasKnownBeautyContext = Boolean(specified || reference || context || knowledgeOptions.taskState?.goal?.intent || recentBeautyContext)
    || searchKnowledge(text, 'beauty_knowledge', { ...knowledgeOptions, maxEntries: 0 }).matchedIds.length > 0
  if (!hasBeautyScope(text) && !isExternalObject(text) && !hasKnownBeautyContext) return 'off_topic'
  // Explain how to interpret claims without implying that a named product
  // contains a particular ingredient or has a proven effect.
  if (isClaimLiteracyQuestion(text)) return 'beauty_knowledge'
  if (isPurchaseLinkRequest(text) && !/怎么用|教程|手法|技巧/.test(text)) return isExternalObject(text) && !context ? 'off_topic' : 'product_fact'
  const explicitScope = specified || context || reference || hasMakeupTopic(text) || /口红|防晒|睫毛|烟酰胺|视黄醇|美容|美白|洗面奶|护唇|精华|粉扑|眼线|眉笔|眼影|腮红|香水/.test(text)
  if (!explicitScope && (requestsWebSearch(text) || isTimely(text)) && !/^(?:这款|刚才|它|这个)/.test(text)) return 'off_topic'
  if (requestsWebSearch(text) && !specified && !reference && !context) return 'external_research'
  // A timely product topic without a concrete catalog item still needs current
  // web evidence. Do not stop at a product-fact clarification just because the
  // user named a category such as foundation or cushion.
  if (!isWeatherText(text) && isTimely(text) && !specified && !reference) return 'external_research'
  // A concrete product named outside the controlled catalog still needs a
  // source-backed answer for explicit product facts; never treat it as a
  // generic category recommendation.
  if (!specified && !reference && classifyProductResearchTopic(text)
    && resolveProductResearchTarget(text, products)
    && isProductResearchRequired({ query: text, intent: 'external_research', productMatched: false })) return 'external_research'
  if (knowledgeOptions.taskState?.goal?.intent === 'catalog_recommendation'
    && /^(?:预算|肤质|皮肤|妆效|场景|排除|不要|不考虑|不用排除|不再排除|取消排除|想要(?:哑光|水光)|继续推荐)/.test(text)
    && !/是什么|为什么|怎么|解释|区别|原理/.test(text)) return 'catalog_recommendation'
  if (isCatalogSizeQuestion(text)) return 'product_fact'
  if (isExternalObject(text) && !context) return 'off_topic'
  if (/调整方案|减少步骤|增加步骤|替换产品/.test(text)) return 'plan_adjustment'
  if ((context || specified || reference) && /产地|产自|经营主体|经营公司|哪家公司|公司主体|官方旗舰店|店铺名称|店铺身份|核验日期|核验时间|什么时候核验|哪天核验/.test(text)
    && !/怎么选|怎么用|原理|是什么意思/.test(text)) return 'product_fact'
  // Version, formula and packaging changes are external current facts. Even
  // when a catalog item is named, its controlled snapshot cannot establish a
  // recent change, so use the source-validated research path.
  if ((specified || reference) && /笔头|线条粗细|几色|商品形式|产品形式|使用场景|适用场景|品类|类型|质地|遮盖能力|哪[个家]公司生产|备案|生产企业|生产厂家|生产商|境内责任人|剂型|功效评价|功效证据|版本记录|历史参考价|成分资料|使用部位|使用方式|成分记录/.test(text)
    && !/最新|实时|在售|联网|改版|促销|现在|今天/.test(text)) return /对比|比较/.test(text) ? 'product_comparison' : 'product_fact'
  if (isVersionChange(text) && (specified || reference || context)) return 'external_research'
  if (/(对比|比较|区别|差多少|哪个好|哪个更)/.test(text) && (specified || reference)) return 'product_comparison'
  if (isCompletePlan(text)) return 'makeup_plan'
  if ((isBeginnerRequest(text) || goalFromText(text) === 'goal-daily') && !isRecommendation(text)) return 'beauty_knowledge'
  if ((context || specified || reference) && /(?:规格|容量|净含量|包装内容|成分|配方|价格|售价|经营主体|经营公司|哪家公司|公司主体|官方旗舰店|店铺名称|店铺身份|核验日期|核验时间).*(?:是什么|有哪些|多少|哪家|[？?])/.test(text)
    && !/原理|是什么意思|怎么选/.test(text)) return 'product_fact'
  if ((context || reference) && isFact(text) && !isKnowledge(text, context || reference)) return 'product_fact'
  const comparesFormats = /(?:眉胶|眉笔|眉粉|唇蜜|唇釉|口红|眼线液|眼线笔)(?:和|还是|与|跟)(?:眉胶|眉笔|眉粉|唇蜜|唇釉|口红|眼线液|眼线笔).{0,5}(?:怎么选|如何选)|遮瑕.{0,4}选什么工具/.test(text)
    && !/预算|推荐|哪款|购买|元|品牌/.test(text)
  const targetedTechnique = /鼻翼.{0,8}(?:卡粉|积粉)|(?:怎么|如何)定妆|眼下积线|斑驳/.test(text)
    && !/推荐|购买|预算|哪款|商品|产品/.test(text)
  if (!(specified || reference) && !isTimely(text) && (targetedTechnique || comparesFormats || !isRecommendation(text) || isKnowledge(text, context) || /(?:工具|刷|海绵|色号)怎么选|(?:怎么|如何)选.*(?:工具|刷具|化妆刷|海绵|色号)/.test(text))
    && searchKnowledge(text, 'beauty_knowledge', { ...knowledgeOptions, maxEntries: 0 }).matchedIds.length) return /肤质.*(?:判断|分辨)|(?:判断|分辨).*肤质/.test(text) ? 'external_question' : 'beauty_knowledge'
  // A how-to task remains knowledge even when it mentions a product or a shade.
  if (isKnowledge(text, context || specified || reference)) return /肤质/.test(text) ? 'external_question' : 'beauty_knowledge'
  if ((context || reference) && isFact(text) || (specified || reference) && isTimely(text)) return 'product_fact'
  if (reference && !isExternalObject(text)) return resolution.allSelected && resolution.products.length > 1 ? 'product_comparison' : 'product_fact'
  if (isWeatherText(text)) return 'external_question'
  if (isTimely(text)) return 'external_research'
  if (isRecommendation(text) && (context || /眼线|腮红|眼影|唇妆|口红|唇釉|睫毛膏|修容/.test(text) || /皮|肌|预算|妆效/.test(text) || /粉底|底妆|气垫|素颜霜|眉妆|眉笔|眉粉|眉胶|修容粉|修容膏/.test(text)
    || /^(?:请|帮我|给我)?(?:推荐(?:一下)?|选什么|哪个好)[。？?！!\s]*$/.test(text))) return 'catalog_recommendation'
  if (specified || context && (isFact(text) || isOverview(text))) return 'product_fact'
  if (hasBeautyScope(text)) return 'external_question'
  return 'off_topic'
}

const BEAUTY_SCOPE_PATTERN = /美妆|彩妆|化妆|护肤|肤质|皮肤|妆容|妆面|妆前|妆后|上脸|底妆|粉底|气垫|散粉|遮瑕|素颜霜|修容|轮廓|立体感|阴影|高光|眉毛|眉妆|眉笔|眉粉|眼线|眼尾|眼妆|眼影|睫毛|腮红|唇妆|口红|唇膏|补妆|晕妆|卡粉|化妆品|护肤品|产品|商品|品牌|价格|多少钱|成分|色号|色调|刷具|化妆刷|海绵|粉扑|天气|气温|温度|下雨|降雨|下雪|风大|风小|湿度|干不干|干吗|很干|潮不潮|闷不闷|热不热|冷不冷|多少度|几度|视黄醇|烟酰胺/

function intentDecision(query, products = [], messages = [], knowledgeOptions = {}) {
  const intent = intentRouter(query, products, messages, knowledgeOptions)
  return createIntentDecision({ query, intent, products, messages, weather: isWeatherText(query),
    matchedCatalogProduct: resolveProducts(query, products, messages).products.length > 0 })
}

function needsOnlineResearch(query, intent = intentRouter(query), products = []) {
  const policy = decideResearchPolicy({ query, intent, weather: isWeatherText(query),
    matchedCatalogProduct: intent === 'product_fact' && resolveProducts(query, products).products.length > 0 }).shouldSearch
  return policy
}

function needsWebSearch(query, intent = intentRouter(query), products = [], messages = []) {
  return createIntentDecision({ query, intent, products, messages, weather: isWeatherText(query),
    matchedCatalogProduct: resolveProducts(query, products, messages).products.length > 0 }).needsWeb
}

module.exports = { isSensitive, intentRouter, intentDecision, needsOnlineResearch, needsWebSearch, hasSkinDiscomfort, hasEyeExposure, hasAppearanceInference, hasBeautyScope, isWeatherText, isWeatherMakeupRequest, isWeatherTechniqueRequest, isCatalogSizeQuestion, isUnverifiableGuarantee, isContextualFollowup, isVersionChange }
