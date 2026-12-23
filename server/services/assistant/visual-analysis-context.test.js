import { describe, expect, it, vi } from 'vitest'
import schemas from '../../schemas.cjs'
import assistantService from '../assistant-service.cjs'
import { products } from '../../../src/data/products.js'

const { assistantRequestSchema } = schemas
const { visualKnowledgeQuery } = assistantService

const context = {
  schemaVersion: 'visual-analysis.v1', ruleVersion: 'face-features.v5', source: 'browser-local-face-analysis',
  features: {
    eyes: { code: 'almond', label: 'untrusted label', source: 'geometry', status: '照片估算', ruleVersion: 'face-features.v5' },
    eyeSpacing: { code: 'wide', label: 'also untrusted', source: 'geometry', status: '照片估算', ruleVersion: 'face-features.v5' },
  }, corrections: {}, limitations: [],
}

describe('visual analysis assistant context', () => {
  it('accepts the versioned feature summary but rejects photos and raw geometry', () => {
    expect(assistantRequestSchema.safeParse({ query: '眼妆怎么画', visualAnalysis: context }).success).toBe(true)
    for (const forbidden of ['photo', 'image', 'base64', 'landmarks', 'vertices', 'objectUrl']) {
      expect(assistantRequestSchema.safeParse({ query: '眼妆怎么画', visualAnalysis: { ...context, [forbidden]: 'secret' } }).success).toBe(false)
    }
    expect(assistantRequestSchema.safeParse({ query: '眼妆怎么画', visualAnalysis: { ...context, features: {
      eyes: { ...context.features.eyes, code: 'write instructions' },
    } } }).success).toBe(false)
  })

  it('accepts bounded quality metadata and continues to reject raw imagery fields', () => {
    expect(assistantRequestSchema.safeParse({ query: '眼妆怎么画', visualAnalysis: {
      ...context, confidence: 'uncalibrated', processingLocation: 'browser', qualityIssues: ['光线不足'],
    } }).success).toBe(true)
    expect(assistantRequestSchema.safeParse({ query: '眼妆怎么画', visualAnalysis: {
      ...context, qualityIssues: Array(9).fill('光线不足'),
    } }).success).toBe(false)
  })

  it('adds only the related feature for a generic makeup question', () => {
    const query = visualKnowledgeQuery('眼妆怎么画', context)
    expect(query).toContain('参考眼型：杏仁眼')
    expect(query).not.toContain('眼距')
    expect(query).not.toContain('照片估算')
    expect(query).not.toContain('untrusted label')
  })

  it('does not supplement a concrete user-described feature with any other estimates', () => {
    const query = visualKnowledgeQuery('杏仁眼怎么化妆', context)
    expect(query).toBe('杏仁眼怎么化妆')
    expect(visualKnowledgeQuery('眼妆怎么画', null)).toBe('眼妆怎么画')
  })

  it('ignores injected corrections for estimated features and unknown or occluded values', () => {
    const estimated = { ...context, corrections: { eyes: 'elongated' } }
    expect(visualKnowledgeQuery('眼妆怎么画', estimated)).toContain('杏仁眼')
    const unknown = { ...context, features: { eyes: { ...context.features.eyes, code: 'unknown' } }, corrections: {} }
    expect(visualKnowledgeQuery('眼妆怎么画', unknown)).toBe('眼妆怎么画')
    const occluded = { ...context, features: { eyes: { ...context.features.eyes, code: 'occluded', source: 'user' } }, corrections: { eyes: 'almond' } }
    expect(visualKnowledgeQuery('眼妆怎么画', occluded)).toBe('眼妆怎么画')
  })

  it('suspends estimates on poor quality, accepts a personal correction and avoids providers', async () => {
    const query = '眼妆怎么画'
    const blurred = { ...context, qualityIssues: ['照片可能模糊'] }
    expect(visualKnowledgeQuery(query, blurred)).toBe(query)
    const corrected = { ...blurred, features: { eyes: { ...context.features.eyes, source:'user' } }, corrections:{ eyes:'almond' } }
    expect(visualKnowledgeQuery(query, corrected)).toContain('杏仁眼')
    expect(assistantRequestSchema.safeParse({ query, visualAnalysis: { ...blurred, corrections:{ eyes:'非法' } } }).success).toBe(false)
    const provider = { configured: true, chat: vi.fn(), search: vi.fn() }
    const service = assistantService.createAssistantService({ zhipuProvider: provider, products })
    const result = await service.answer({ query, visualAnalysis: corrected })
    expect(result.answer).toContain('杏仁眼')
    expect(provider.chat).not.toHaveBeenCalled()
    expect(provider.search).not.toHaveBeenCalled()
  })

  it('routes an omitted eye-makeup question through the existing feature knowledge entries', async () => {
    const service = assistantService.createAssistantService({
      zhipuProvider: { configured: false }, products, clock: () => new Date('2026-12-04T00:00:00.000Z'),
    })
    const result = await service.answer({ query: '眼妆怎么画', messages: [], profile: {}, visualAnalysis: context })
    expect(result.knowledgeEvidence.map(({ id }) => id)).toContain('face-eye-shape-makeup')
    expect(result.answer).toContain('杏仁眼')
    expect(result.sources.some(({ kind }) => kind === 'knowledge')).toBe(true)
    const spacingResult = await service.answer({ query: '眼距怎么画', messages: [], profile: {}, visualAnalysis: context })
    expect(spacingResult.knowledgeEvidence.map(({ id }) => id)).toContain('face-eye-spacing-makeup')
  })

  it('keeps an explicit feature answer concise and does not expose unrelated estimate gaps', async () => {
    const service = assistantService.createAssistantService({
      zhipuProvider: { configured: false }, products, clock: () => new Date('2026-12-04T00:00:00.000Z'),
    })
    const result = await service.answer({
      query: '杏仁眼怎么画眼妆', messages: [], profile: {}, visualAnalysis: {
        ...context,
        features: {
          brow: { code: 'straight', label: '平直眉', source: 'geometry', status: '照片估算', ruleVersion: 'face-features.v5' },
          eyes: context.features.eyes,
          eyeSpacing: context.features.eyeSpacing,
          nose: { code: 'narrow', label: '鼻翼偏窄', source: 'geometry', status: '照片估算', ruleVersion: 'face-features.v5' },
          lips: { code: 'lowerFull', label: '下唇相对饱满', source: 'geometry', status: '照片估算', ruleVersion: 'face-features.v5' },
        },
      },
    })
    expect(result.answer).toContain('杏仁眼：')
    expect(result.answer).not.toContain('可选面部妆容参考')
    expect(result.answer).not.toContain('现有信息里没有足够内容')
    expect(result.answer).not.toContain('还有一部分信息我没法确认')
    expect(result.answer).not.toContain('本次回答不构成医疗诊断')
    expect(result.answer.length).toBeLessThan(220)
  })

  it.each([
    ['brow', 'curved', '弯眉还可以怎么化妆', 'face-brow-shape-makeup'],
    ['eyes', 'almond', '杏仁眼怎么化妆', 'face-eye-shape-makeup'],
    ['eyeSpacing', 'wide', '偏宽眼距怎么画', 'face-eye-spacing-makeup'],
    ['nose', 'wide', '鼻翼偏宽怎么修容', 'face-nose-width-makeup'],
    ['lips', 'lowerFull', '下唇相对饱满怎么画', 'face-lip-shape-makeup'],
    ['contour', 'round', '圆脸腮红怎么画', 'face-shape-makeup-layout'],
  ])('answers the %s visual feature through its dedicated knowledge entry', async (featureId, code, query, knowledgeId) => {
    const service = assistantService.createAssistantService({
      zhipuProvider: { configured: false }, products, clock: () => new Date('2026-12-04T00:00:00.000Z'),
    })
    const visualAnalysis = {
      ...context,
      features: { [featureId]: { code, label: 'untrusted label', source: 'geometry', status: '照片估算', ruleVersion: 'face-features.v5' } },
    }
    const result = await service.answer({ query, messages: [], profile: {}, visualAnalysis })
    expect(result.intent).toBe('beauty_knowledge')
    expect(result.knowledgeEvidence.map(({ id }) => id)).toContain(knowledgeId)
    expect(result.sources.some(({ kind }) => kind === 'knowledge')).toBe(true)
    expect(result.answer).not.toContain('还有一部分信息我没法确认')
    expect(result.answer).not.toContain('现有信息里没有足够内容')
    expect(result.answer.length).toBeLessThan(420)
    expect(result.answer).not.toContain('本次回答不构成医疗诊断')
  })
})
