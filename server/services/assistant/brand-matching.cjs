const brandAliases = new Map([
  ['esteelauder', '雅诗兰黛'],
  ['estéelauder', '雅诗兰黛'],
  ['雅诗兰黛', '雅诗兰黛'],
])

const aliasesByCanonical = new Map([
  ['雅诗兰黛', ['雅诗兰黛', 'Estee Lauder', 'Estée Lauder']],
])

function normalizedBrand(value) {
  const normalized = String(value || '').normalize('NFKC').toLowerCase().replace(/[.\s·'’]/g, '')
  return brandAliases.get(normalized) || normalized
}

function brandMatches(left, right) {
  const a = normalizedBrand(left)
  const b = normalizedBrand(right)
  return Boolean(a && b && a === b)
}

function canonicalBrand(value) {
  const raw = String(value || '').trim()
  const normalized = normalizedBrand(raw)
  return brandAliases.has(normalized) ? brandAliases.get(normalized) : raw
}

function brandMentioned(text, brand) {
  const value = String(text || '').normalize('NFKC')
  const normalized = normalizedBrand(brand)
  const aliases = [...new Set([String(brand || ''), ...(aliasesByCanonical.get(normalized) || [])])]
    .filter(Boolean).sort((a, b) => b.length - a.length)
  return aliases.some((alias) => {
    const escaped = alias.normalize('NFKC').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[.\s·'’]/g, '[.\s·\u2019’]*')
    return new RegExp(escaped, 'i').test(value)
  })
}

function findBrandMention(text, brand) {
  const value = String(text || '').normalize('NFKC')
  const normalized = normalizedBrand(brand)
  const aliases = [...new Set([String(brand || ''), ...(aliasesByCanonical.get(normalized) || [])])]
    .filter(Boolean).sort((a, b) => b.length - a.length)
  for (const alias of aliases) {
    const escaped = alias.normalize('NFKC').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[.\s·'’]/g, '[.\s·\u2019’]*')
    const match = new RegExp(escaped, 'i').exec(value)
    if (match) return { index: match.index, text: match[0] }
  }
  return null
}

module.exports = { brandMatches, brandMentioned, findBrandMention, canonicalBrand }
