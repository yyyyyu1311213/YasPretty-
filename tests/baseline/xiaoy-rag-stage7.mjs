import claims from './xiaoy-rag-stage7-claims.json' with { type: 'json' }

// Frozen on 3239309. One row per reviewed relationship, never paraphrase augmentation.
// Split by whole document or business scenario. The transfer labels have no independent review.
export const provenance = { origin: 'synthetic + transferred repository relationships at 3239309', review: 'pending' }
export const relationships = claims.map(([id, evidence, hash]) => ({
  id, evidence, hash, split: /:(?:lash|lip|look|touch|brush|sponge|remove|mascara|eye|liner|shadow|skin)-/.test(id) ? 'validation' : 'development',
}))
export const scenarios = {
  development: {
    knowledge: ['registration-only', 'second-method', 'title-only', 'wrong-document', 'missing-source', 'expired',
      'withdrawn', 'lost-claim', 'snapshot', 'wrong-key', 'wrong-url', 'conflict', 'stale-version', 'invalid-number'],
    products: ['specification', 'old-price', 'ingredients', 'pending-wear', 'variant', 'unknown-sku', 'same-amount-wrong-label',
      'wrong-product', 'quantity-as-duration', 'guarantee', 'field-swap', 'forged-link', 'comparison', 'version-link'],
    plan: ['invalid', 'unknown-id', 'altered-fact', 'fake-source', 'unsupported-effect', 'valid', 'timeout', 'no-key'],
  },
  validation: {
    research: ['recall', 'title', 'missing', 'timeout', 'injection', 'quote-swap', 'conflicting', 'incomplete',
      'malformed', 'invented-link', 'foreign-quote', 'date-missing', 'no-key', 'stale', 'denied'],
    dialogue: ['liner-switch', 'partial', 'self-report', 'visual', 'correction', 'weather', 'rejected', 'diagnosis',
      'outside', 'model-failure', 'forged-marker', 'medical', 'unsupported-statistic', 'fake-citation'],
  },
}
export const prompts = [
  "化妆品功效宣称能当疗效吗",
  "粉底怎么涂才自然？",
  "遮瑕应该在粉底前还是粉底后？",
  "鼻翼卡粉怎么补救？",
  "妆前保湿会不会搓泥？",
  "眼线怎么画？",
  "粉底色号怎么试色？",
  "教我怎么遮黑眼圈，再推荐一款合适的遮瑕。",
  "现在有哪些化妆品召回公告",
  "给我一套日常通勤妆容方案"
]
