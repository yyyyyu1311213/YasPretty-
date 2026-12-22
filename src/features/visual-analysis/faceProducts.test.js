import { describe, it, expect } from 'vitest'
import { getCatalogProducts } from '../catalog/catalogService'
import { buildFaceProductOverview, matchFaceProducts } from './faceProducts'

describe('face technique product matching', () => {
  const feature = { source: 'geometry', limited: false, code: 'round' }
  const step = { id: 'eyes', title: '眼妆' }
  it('reuses real catalog objects and changes tools with the technique', () => {
    const products = getCatalogProducts()
    const round = matchFaceProducts(step, feature, products)
    expect(round.map(x => x.product.category)).toEqual(['眼线', '眼影', '睫毛膏'])
    const elongated = matchFaceProducts(step, { ...feature, code: 'elongated' }, products)
    expect(elongated.map(x => x.product.category)).toEqual(['睫毛膏', '眼影', '眼线'])
    expect(round.every(x => products.includes(x.product) && x.reason)).toBe(true)
    for (const id of ['brow','nose','cheeks','contour']) {
      const picks = matchFaceProducts({ id, categories: ['修容','腮红'] }, feature, products)
      expect(new Set(picks.map(m => m.product.id)).size).toBe(['nose','contour'].includes(id) ? 2 : 3)
      expect(picks.some(m=>m.product.id==='catalog-110')).toBe(false)
    }
    expect(matchFaceProducts({ id: 'lips' }, { ...feature, code: 'balanced' }, products).length).toBeGreaterThan(0)
  })
  it('matches eye spacing guidance to verified eye makeup products', () => {
    for (const code of ['narrow', 'wide']) {
      const picks = matchFaceProducts({ id: 'eyeSpacing' }, { ...feature, code }, getCatalogProducts())
      expect(picks).toHaveLength(3)
      expect(picks.map(({ product }) => product.category)).toEqual(['眼线', '眼影', '睫毛膏'])
      expect(picks.every(({ reason }) => reason)).toBe(true)
    }
  })
  it('does not recommend for uncertain/occluded observations or unsuitable data', () => {
    const base = { id: 'test', category: '眼影', recommendationReady: true, factVerificationStatus: 'verified', publicStatus: 'public_with_source_notice_authorization_pending', informationSources: [{}] }
    expect(matchFaceProducts(step, { ...feature, source: 'user', limited: true }, [base])).toEqual([])
    expect(matchFaceProducts(step, { source: 'unknown', limited: true }, [base])).toHaveLength(1)
    for (const bad of [{ recommendationReady: false }, { factVerificationStatus: 'pending' }, { publicStatus: 'blocked_pending_product_evidence' }, { informationSources: [] }]) {
      expect(matchFaceProducts(step, feature, [{ ...base, ...bad }])).toEqual([])
    }
    expect(matchFaceProducts(step, feature, [])).toEqual([])
  })
  it('summarizes only matched catalog products, removes duplicates and keeps the list concise', () => {
    const features = [
      { id: 'brow', source: 'geometry', limited: false, code: 'straight', title: '眉形' },
      { id: 'eyes', source: 'geometry', limited: false, code: 'almond', title: '眼型' },
      { id: 'eyeSpacing', source: 'geometry', limited: false, code: 'wide', title: '眼距' },
      { id: 'nose', source: 'geometry', limited: false, code: 'wide', title: '鼻翼宽度' },
      { id: 'lips', source: 'geometry', limited: false, code: 'balanced', title: '唇形' },
      { id: 'cheeks', source: 'unknown', limited: true, code: 'unknown', title: '腮红布局' },
      { id: 'contour', source: 'user', limited: true, code: 'unknown', title: '脸型自选' },
    ]
    const overview = buildFaceProductOverview(features, getCatalogProducts())
    expect(overview).toHaveLength(6)
    expect(new Set(overview.map(({ product }) => product.id)).size).toBe(overview.length)
    expect(overview.every(({ product, reason }) => getCatalogProducts().includes(product) && reason.length > 0)).toBe(true)
    expect(overview.every(({ reason }) => reason.startsWith('用于') && !reason.includes('对应'))).toBe(true)
    expect(overview.some(({ product }) => product.category === '唇妆')).toBe(true)
    expect(buildFaceProductOverview(features, [], 6)).toEqual([])
  })
})
