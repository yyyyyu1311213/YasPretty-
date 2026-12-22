import { publicProducts, categoryOptions, skinOptions, finishOptions, quickFilters } from '../../src/data/products.js'
import { purchase } from '../../src/data/product-policy.js'
import { productVerificationRecords } from '../../src/data/product-verification.js'
import { productExpansionRecords } from '../../src/data/product-expansion.js'
import origins from '../../src/features/catalog/data/productDetailOrigins.json' with {type:'json'}

// Vite projects the same public rows without serializing the private verification exports.
const approved = new Set(publicProducts.map(p=>purchase(p,productVerificationRecords[p.id])).filter(Boolean))
const serialize = value => JSON.stringify(value, (key,v)=>{
  if (/^(?:workbookPath|sourceWorkbook|onlineVerification|shadeVerification|recommendationReview|images|originEvidence|path|evidencePath)$/.test(key)) return undefined
  if (key==='productUrl' && typeof v==='string' && approved.has(v)) return v
  if (typeof v==='string' && /e\.tb\.cn\/|\.xlsx|\/verification\/|产品核验信息/.test(v)) return null
  return v
})
const declarations = values => Object.entries(values).map(([name,value])=>'export const '+name+'='+serialize(value)).join('\n')
export function browserProjection() {
  const verification={}
  for (const p of publicProducts) {
    const record=productVerificationRecords[p.id]
    const {productName,reviewStatus,verifiedAt,officialStoreName,origin,specification}=record.reviewedFacts
    const productUrl=purchase(p,record)
    const {officialMarkerType,officialStoreFlag,status}=record.commerce
    verification[p.id]={productId:p.id,commerce:{officialStoreFlag,officialMarkerType,officialStoreName,verifiedAt,status,productUrl},
      reviewedFacts:{productName,reviewStatus,verifiedAt,officialStoreName,origin,specification,productUrl}}
  }
  const modules={
    'data/products.js':declarations({publicProducts,categoryOptions,skinOptions,finishOptions,quickFilters})+'\nexport const products=publicProducts',
    'data/product-verification.js':declarations({verification})+'\nexport const getProductVerification=id=>verification[id] || null',
    'data/product-expansion.js':declarations({productExpansionRecords:productExpansionRecords.map(({id,parameterFacts,dataIssues})=>
      ({id,parameterFacts:(parameterFacts || []).map(({label,value})=>({label,value})),dataIssues:dataIssues?.length ? [true] : []}))}),
  }
  return {
    name:'project-public-catalog',enforce:'pre',
    load(id) {
      const file=id.replaceAll('\\','/').split('/src/').at(-1)
      if (file==='features/catalog/data/productDetailOrigins.json') return serialize({records:origins.records.map(({id,brandRegion,origin,originNote})=>({id,brandRegion,origin,originNote}))})
      return modules[file]
    },
  }
}
