// Combine the unchanged migration inputs with reviewed material before normalization.
const legacy = require('./beauty-entries.cjs')
const { referenceSites } = require('./reference-sites.cjs')
const { entries } = require('./entries/index.cjs')
const { additions, revisits } = require('./references/reviewed.cjs')
const reviews = require('./references/support.cjs')

const sites = [...referenceSites.map(site => ({ ...site, ...revisits[site.id] })), ...additions]
const documents = [...legacy, ...entries]
const reviewedEntries = documents.map(entry => {
  const supportReview = reviews[entry.id]
  return supportReview ? { ...entry, supportReview } : entry
})
module.exports = { sites, documents, reviewedEntries }
