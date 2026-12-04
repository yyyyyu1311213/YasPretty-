import { describe, expect, it } from 'vitest'
import { buildVisualAnalysisContext, VISUAL_ANALYSIS_SCHEMA_VERSION } from './visualAnalysis'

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
})
