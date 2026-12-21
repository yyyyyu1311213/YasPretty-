// The snapshot is an editorial input, never derived from the running index.
// IDs, digests and locations must be reconsidered together after a revision.
const pins = require('./support.json')

function unpack({ documentHash, links }) {
  const evidence = links.map(({ chunkId, sourceId, sourceVersion, locator, claimId, scope, academic }) => ({
    id: 'support:' + chunkId + ':' + sourceId, documentId: chunkId.split(':')[0],
    sourceId, sourceVersion, locator, supportScope: scope, chunkIds: [chunkId],
    evidenceType: academic ? 'observation' : 'excerpt', supportLevel: claimId ? 'claim' : 'chunk',
    supportedClaimIds: claimId ? [claimId] : [], supportedFields: [], excerpt: null,
    verificationStatus: 'verified', verifiedAt: '2026-12-21', lifecycleStatus: 'available',
    limitations: [academic ? '仅限原研究条件，不能推断个人效果。' : '仅支持定位范围，不确认整篇建议或商品效果。'],
    productId: null, productVersion: null, sku: null, validFrom: null, validUntil: null,
  }))
  return { documentHash, evidence, chunkHashes: Object.fromEntries(links.map(link => [link.chunkId, link.chunkHash])) }
}

module.exports = Object.fromEntries(Object.entries(pins).map(([id, review]) => [id, unpack(review)]))
