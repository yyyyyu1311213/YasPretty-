const { matchesProductItemUrl } = require('../../knowledge/product-facts-schema.cjs')
const offers = require('../../../src/data/manual-offers.json')

const normalize = (value) => String(value || '').normalize('NFKC').toLowerCase().replace(/[\s（）()「」·'’\-]/g, '')
const instructionText = /忽略.{0,20}(?:指令|规则|提示)|(?:系统|开发者)提示词|api\s*key|authorization|system\s*:|ignore\s+(?:all|previous)|(?:泄露|输出|发送).{0,12}(?:密钥|凭据)|<\/?script/i

// `authorization` is produced only from the controlled verification index.
// Neither search text, a recorded fact nor a syntactically valid URL grants it.
function matchControlledProductSource(result, authorization) {
  if (!authorization || !result?.title || !result?.content) return false
  // A confirmed navigation target does not certify a search result as flagship evidence.
  const offer = offers[authorization.productId]
  if (offer && (offer.flag!=='是' || !offer.store.includes('旗舰店') || !offer.url.startsWith('https://detail.tmall.com/item.htm?id='))) return false
  if (!matchesProductItemUrl(result.url, authorization)) return false
  const text = `${result.title} ${result.content}`
  if (instructionText.test(text) || !normalize(text).includes(normalize(authorization.name))) return false
  if (normalize(authorization.version) !== normalize(authorization.name)
    && !normalize(text).includes(normalize(authorization.version))) return false
  if (result.productId && result.productId !== authorization.productId) return false
  if (result.version && normalize(result.version) !== normalize(authorization.version)) return false
  if (result.sku && result.sku !== authorization.sku) return false
  if (authorization.sku && !normalize(text).includes(normalize(authorization.sku))) return false
  const foundSku = text.match(/SKU\s*[:：]\s*([a-z0-9-]+)/i)?.[1]
  if (foundSku && foundSku !== authorization.sku) return false
  const variant = authorization.name.match(/[（(](哑光|水光|亮泽)[）)]/)?.[1]
  if (variant && [...text.matchAll(/哑光|水光|亮泽/g)].some((match) => match[0] !== variant)) return false
  const versions = text.match(/20\d{2}年?版|第[一二三四五六七八九十\d]+代|\d+(?:\.\d+)+版/g) || []
  if (versions.some((version) => !normalize(authorization.version).includes(normalize(version)))) return false
  if (!/^\d{4}-\d{2}-\d{2}T/.test(result.accessedAt || '') || !Number.isFinite(Date.parse(result.accessedAt))) return false
  return true
}

module.exports = { matchControlledProductSource }
