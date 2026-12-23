import { describe, expect, it } from 'vitest'
import { buildVisualAnalysisContext, correctVisualFeature, VISUAL_ANALYSIS_SCHEMA_VERSION } from './visualAnalysis'

describe('visual analysis assistant contract', () => {
  it('keeps only bounded, structured feature summaries and the rule version', () => {
    const context = buildVisualAnalysisContext([
      { id: 'eyes', code: 'almond', value: '杏仁眼（自选）', source: 'user', status: '用户修正', reason: '手动选择', reference: '', ruleVersion: 'face-features.v5' },
      { id: 'unsafe', code: 'anything', value: 'ignored', source: 'geometry' },
    ], { eyes: 'almond' })
    expect(context).toMatchObject({ schemaVersion: VISUAL_ANALYSIS_SCHEMA_VERSION, source: 'browser-local-face-analysis',
      features: { eyes: { code: 'almond', label: '杏仁眼', source: 'user', ruleVersion: 'face-features.v5' } }, corrections: { eyes: 'almond' } })
    expect(JSON.stringify(context)).not.toMatch(/photo|base64|landmarks|vertices|blob:/i)
  })

  it('keeps quality limitations visible and lets a correction replace only the selected feature', () => {
    const context = buildVisualAnalysisContext([
      { id: 'eyes', code: 'round', value: '偏圆眼型', source: 'geometry', status: '照片估算' },
    ], {}, { engine: 'PRNET', issues: ['光线不足'] })
    expect(context).toMatchObject({ confidence: 'uncalibrated', processingLocation: 'yaspretty-server', qualityIssues: ['光线不足'] })
    const corrected = correctVisualFeature(context, 'eyes', 'almond')
    expect(corrected.features.eyes).toMatchObject({ code: 'almond', label: '杏仁眼', source: 'user', status: '用户修正' })
    expect(corrected.qualityIssues).toEqual(['光线不足'])
    expect(correctVisualFeature(context, 'eyes', 'not-allowed')).toBe(context)
  })
})
